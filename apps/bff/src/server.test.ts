import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import type { Connection } from '@iacoc/contracts';
import { readServerConfig } from '@iacoc/config';
import { createUser } from './auth';
import { openDatabase } from './db';
import { createApp } from './server';
import { fingerprintEndpoint } from './scope';
import { createConnection } from './connections';

function insertTestConnection(
  database: ReturnType<typeof openDatabase>,
  values: Partial<Connection> = {},
) {
  const id = values.id ?? randomUUID();
  const endpoint = values.endpoint ?? 'https://fixture.invalid';
  database
    .prepare(
      'INSERT INTO connections (id, name, endpoint, kind, status, scope_confirmed, mode, active, tenant_id, tenant_published, dependencies, last_validation_at, evidence_at, credential_version, contract_fingerprint, endpoint_fingerprint, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      id,
      values.name ?? 'Test connection',
      endpoint,
      values.kind ?? 'controlplane-v2',
      values.status ?? 'pending-confirmation',
      values.scopeConfirmed ? 1 : 0,
      values.mode ?? 'READ_ONLY',
      values.active ? 1 : 0,
      values.tenantId ?? null,
      values.tenantPublished ? 1 : 0,
      values.dependencies ?? 'not-published',
      values.lastValidationAt !== undefined ? values.lastValidationAt : new Date().toISOString(),
      values.evidenceAt ?? null,
      values.credentialVersion ?? 1,
      values.contractFingerprint ?? 'test-contract',
      fingerprintEndpoint(endpoint),
      new Date().toISOString(),
    );
  return id;
}

describe('BFF V2', () => {
  it('delega a IACP el cleanup de una provisión fallida sin VMID y preserva idempotencia', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.cleanup',
      'cleanup-password-long',
      'Administrador',
      'tenant-test',
    );
    const directory = mkdtempSync(join(tmpdir(), 'iacoc-cleanup-test-'));
    const keyring = join(directory, 'keyring.json');
    const keyId = randomUUID();
    writeFileSync(
      keyring,
      JSON.stringify({
        version: 1,
        activeKeyId: keyId,
        keys: { [keyId]: randomBytes(32).toString('base64') },
      }),
    );
    const config = readServerConfig({
      NODE_ENV: 'test',
      LIVE_ENABLED: 'true',
      IACOC_KEYRING_FILE: keyring,
      IACP_ALLOWED_TARGETS: JSON.stringify([
        { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
      ]),
    });
    const connection = createConnection(database, keyring, {
      name: 'cleanup fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-bearer',
    });
    database
      .prepare(
        "UPDATE connections SET status='active', scope_confirmed=1, mode='LIVE', active=1, tenant_id='tenant-test', tenant_published=1, dependencies='published', last_validation_at=?, evidence_at=?, contract_fingerprint='fixture-contract' WHERE id=?",
      )
      .run(new Date().toISOString(), new Date().toISOString(), connection.id);
    const requests: Array<{ path: string; method: string; idempotencyKey?: string }> = [];
    const instanceId = 'failed-without-vmid';
    const idempotencyKey = randomUUID();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      requests.push({
        path: url.pathname,
        method: init?.method ?? 'GET',
        idempotencyKey: new Headers(init?.headers).get('Idempotency-Key') ?? undefined,
      });
      if (url.pathname === '/v1/instances/' + instanceId && init?.method !== 'DELETE')
        return Response.json({
          instance_id: instanceId,
          name: 'failed fixture',
          status: 'failed',
          vmid: null,
        });
      if (url.pathname === '/v1/instances/' + instanceId && init?.method === 'DELETE')
        return Response.json(
          { status: 'queued', operation_id: 'cleanup-operation' },
          { status: 202 },
        );
      throw new Error('Unexpected upstream request');
    });
    const app = await createApp({ database, config });
    try {
      const login = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username: 'administrator.cleanup', password: 'cleanup-password-long' },
        headers: { origin: 'http://localhost:5174' },
      });
      const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
      const response = await app.inject({
        method: 'DELETE',
        url: `/api/v2/instances/${instanceId}?connectionId=${connection.id}`,
        payload: { confirm: true },
        headers: {
          cookie: cookies,
          origin: 'http://localhost:5174',
          'x-csrf-token': login.json().csrfToken,
          'idempotency-key': idempotencyKey,
        },
      });
      expect(response.statusCode).toBe(202);
      expect(response.json()).toMatchObject({ result: { operation_id: 'cleanup-operation' } });
      expect(requests).toEqual([
        { path: '/v1/instances/' + instanceId, method: 'GET' },
        {
          path: '/v1/instances/' + instanceId,
          method: 'DELETE',
          idempotencyKey,
        },
      ]);
    } finally {
      await app.close();
      database.close();
      rmSync(directory, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });

  it('protege el ticket de consola incluso frente a otra sesión del mismo administrador', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.console',
      'console-test-password',
      'Administrador',
      'tenant-test',
    );
    const directory = mkdtempSync(join(tmpdir(), 'iacoc-console-ticket-test-'));
    const keyring = join(directory, 'keyring.json');
    const keyId = randomUUID();
    writeFileSync(
      keyring,
      JSON.stringify({
        version: 1,
        activeKeyId: keyId,
        keys: { [keyId]: randomBytes(32).toString('base64') },
      }),
    );
    const config = readServerConfig({
      NODE_ENV: 'test',
      LIVE_ENABLED: 'true',
      IACOC_KEYRING_FILE: keyring,
      IACP_ALLOWED_TARGETS: JSON.stringify([
        { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
      ]),
    });
    const connection = createConnection(database, keyring, {
      name: 'console fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-bearer',
    });
    database
      .prepare(
        "UPDATE connections SET status='active', scope_confirmed=1, mode='LIVE', active=1, tenant_id='tenant-test', tenant_published=1, dependencies='published', last_validation_at=?, evidence_at=?, contract_fingerprint='test-contract' WHERE id=?",
      )
      .run(new Date().toISOString(), new Date().toISOString(), connection.id);

    const instanceId = randomUUID();
    const sessionId = randomUUID();
    const ticket = 'one-time-console-ticket-not-for-browser-' + randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    const openapi = JSON.parse(
      readFileSync(
        new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-22_RC30.json', import.meta.url),
        'utf8',
      ),
    ) as unknown;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/openapi.json') return Response.json(openapi);
      if (
        url.pathname === `/v1/instances/${instanceId}/console-sessions` &&
        init?.method === 'POST'
      )
        return Response.json(
          {
            session_id: sessionId,
            instance_id: instanceId,
            kind: 'vps',
            container: null,
            return_to_host: false,
            status: 'pending',
            created_at: new Date().toISOString(),
            expires_at: expiresAt,
            connected_at: null,
            closed_at: null,
            close_reason: null,
            bytes_in: 0,
            bytes_out: 0,
            stream_path: `/v1/console-sessions/${sessionId}/stream`,
            ticket,
          },
          { status: 201 },
        );
      throw new Error('Unexpected upstream request');
    });

    const app = await createApp({ database, config });
    try {
      const login = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username: 'administrator.console', password: 'console-test-password' },
        headers: { origin: 'http://localhost:5174' },
      });
      const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
      const response = await app.inject({
        method: 'POST',
        url: `/api/v2/instances/${instanceId}/maintenance/console-sessions?connectionId=${connection.id}`,
        headers: {
          cookie: cookies,
          origin: 'http://localhost:5174',
          'x-csrf-token': login.json().csrfToken,
        },
        payload: { kind: 'vps', ttl_seconds: 300 },
      });
      expect(response.statusCode).toBe(201);
      expect(response.body).not.toContain(ticket);
      expect(response.json().item).toMatchObject({
        session_id: sessionId,
        instance_id: instanceId,
        stream_url: `/api/v2/instances/${instanceId}/maintenance/console-sessions/${sessionId}/stream?connectionId=${connection.id}`,
      });
      expect(response.json().item).not.toHaveProperty('ticket');
      expect(response.headers['cache-control']).toContain('no-store');

      const otherLogin = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username: 'administrator.console', password: 'console-test-password' },
        headers: { origin: 'http://localhost:5174' },
      });
      expect(otherLogin.statusCode).toBe(200);
      const otherCookies = otherLogin.cookies
        .map((item) => item.name + '=' + item.value)
        .join('; ');
      expect(otherCookies).not.toBe(cookies);
      const address = await app.listen({ host: '127.0.0.1', port: 0 });
      const stream = new URL(response.json().item.stream_url, address);
      stream.protocol = 'ws:';
      const denied = await new Promise<number | undefined>((resolve, reject) => {
        const socket = new WebSocket(stream, {
          headers: { cookie: otherCookies, origin: 'http://localhost:5174' },
          handshakeTimeout: 3_000,
        });
        socket.once('unexpected-response', (_request, reply) => {
          reply.resume();
          resolve(reply.statusCode);
        });
        socket.once('error', reject);
        socket.once('open', () => {
          socket.close();
          reject(new Error('Una sesión diferente recibió acceso al stream'));
        });
      });
      expect(denied).toBe(403);

      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(Date.parse(expiresAt) + 1));
      try {
        const expired = await new Promise<number | undefined>((resolve, reject) => {
          const socket = new WebSocket(stream, {
            headers: { cookie: cookies, origin: 'http://localhost:5174' },
            handshakeTimeout: 3_000,
          });
          socket.once('unexpected-response', (_request, reply) => {
            reply.resume();
            resolve(reply.statusCode);
          });
          socket.once('error', reject);
          socket.once('open', () => {
            socket.close();
            reject(new Error('Un ticket vencido recibió acceso al stream'));
          });
        });
        expect(expired).toBe(410);
      } finally {
        vi.useRealTimers();
      }
    } finally {
      await app.close();
      database.close();
      rmSync(directory, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });

  it('retransmite los avisos SSE de IACP solo por la sesión autenticada del Administrador', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.events',
      'event-stream-test-password',
      'Administrador',
      'tenant-test',
    );
    const directory = mkdtempSync(join(tmpdir(), 'iacoc-event-stream-test-'));
    const keyring = join(directory, 'keyring.json');
    const keyId = randomUUID();
    writeFileSync(
      keyring,
      JSON.stringify({
        version: 1,
        activeKeyId: keyId,
        keys: { [keyId]: randomBytes(32).toString('base64') },
      }),
    );
    const config = readServerConfig({
      NODE_ENV: 'test',
      LIVE_ENABLED: 'true',
      IACOC_KEYRING_FILE: keyring,
      IACP_ALLOWED_TARGETS: JSON.stringify([
        { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
      ]),
    });
    const connection = createConnection(database, keyring, {
      name: 'event fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-bearer',
    });
    database
      .prepare(
        "UPDATE connections SET status='active', scope_confirmed=1, mode='LIVE', active=1, tenant_id='tenant-test', tenant_published=1, dependencies='published', last_validation_at=?, evidence_at=?, contract_fingerprint='test-contract' WHERE id=?",
      )
      .run(new Date().toISOString(), new Date().toISOString(), connection.id);
    const openapi = JSON.parse(
      readFileSync(
        new URL(
          '../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_RC26_2b0b6e7.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ) as unknown;
    const eventPayload = JSON.stringify({
      source: 'operation',
      event_id: 1,
      operation_id: randomUUID(),
      kind: 'provision.started',
      status: 'running',
      occurred_at: new Date().toISOString(),
    });
    const authorizationHeaders: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      if (url.pathname === '/openapi.json') return Response.json(openapi);
      if (url.pathname === '/v1/events/head') return Response.json({ cursor: 'o4.s7' });
      if (url.pathname === '/v1/events/feed')
        return Response.json({
          items: [
            {
              source: 'service',
              event_id: 8,
              service_id: 'service-fixture',
              job_id: 'job-fixture',
              kind: 'delivered',
              status: 'succeeded',
              occurred_at: new Date().toISOString(),
            },
          ],
          next: 'o4.s8',
          has_more: false,
        });
      if (url.pathname === '/v1/events/stream') {
        authorizationHeaders.push(new Headers(init?.headers).get('authorization') ?? '');
        return new Response(`id: o1.s0\\nevent: operation\\ndata: ${eventPayload}\\n\\n`, {
          headers: { 'content-type': 'text/event-stream; charset=utf-8' },
        });
      }
      throw new Error('Unexpected upstream request');
    });

    const app = await createApp({ database, config });
    try {
      const login = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username: 'administrator.events', password: 'event-stream-test-password' },
        headers: { origin: 'http://localhost:5174' },
      });
      const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
      const head = await app.inject({
        method: 'GET',
        url: `/api/v2/events/head?connectionId=${connection.id}`,
        headers: { cookie: cookies, origin: 'http://localhost:5174' },
      });
      expect(head.statusCode).toBe(200);
      expect(head.json()).toMatchObject({ connectionId: connection.id, cursor: 'o4.s7' });
      const feed = await app.inject({
        method: 'GET',
        url: `/api/v2/events/feed?connectionId=${connection.id}&after=o4.s7&limit=25`,
        headers: { cookie: cookies, origin: 'http://localhost:5174' },
      });
      expect(feed.statusCode).toBe(200);
      expect(feed.json()).toMatchObject({
        connectionId: connection.id,
        items: [{ source: 'service', kind: 'delivered' }],
        next: 'o4.s8',
        hasMore: false,
      });
      expect(feed.headers['cache-control']).toContain('no-store');
      const response = await app.inject({
        method: 'GET',
        url: `/api/v2/events/stream?connectionId=${connection.id}&seconds=1`,
        headers: {
          cookie: cookies,
          origin: 'http://localhost:5174',
          'last-event-id': 'o0.s0',
        },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain('text/event-stream');
      expect(response.headers['cache-control']).toContain('no-store');
      expect(response.body).toContain('provision.started');
      expect(response.body).not.toContain('fixture-bearer');
      expect(authorizationHeaders).toEqual(['Bearer fixture-bearer']);
    } finally {
      await app.close();
      database.close();
      rmSync(directory, { recursive: true, force: true });
      vi.restoreAllMocks();
    }
  });

  it('arranca desconectado y no crea usuarios predeterminados', async () => {
    const database = openDatabase(':memory:');
    const app = await createApp({
      database,
      config: readServerConfig({ NODE_ENV: 'test', LIVE_ENABLED: 'true' }),
    });
    const response = await app.inject({ method: 'GET', url: '/api/v2/session' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ authenticated: false, user: null });
    await app.close();
    database.close();
  });

  it('protege el descubrimiento BYOK con sesión y respuesta no almacenable', async () => {
    const database = openDatabase(':memory:');
    const app = await createApp({ database });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v2/agent-providers/models',
      payload: {
        connectionId: randomUUID(),
        applicationId: 'hermes',
        provider: 'openai',
        apiKey: 'fixture-only-provider-key',
      },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'AUTH_REQUIRED' });
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).not.toContain('fixture-only-provider-key');
    await app.close();
    database.close();
  });

  it('requiere sesión para descubrir modelos BYOK y evita almacenar la respuesta', async () => {
    const database = openDatabase(':memory:');
    const app = await createApp({ database });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v2/agent-providers/models',
      payload: {
        connectionId: randomUUID(),
        applicationId: 'hermes',
        provider: 'openai',
        apiKey: 'fixture-only-provider-key',
      },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'AUTH_REQUIRED' });
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body).not.toContain('fixture-only-provider-key');
    await app.close();
    database.close();
  });

  it('cambia la contraseña de una identidad y revoca sus sesiones existentes', async () => {
    const database = openDatabase(':memory:');
    const adminId = await createUser(
      database,
      'administrator.password',
      'administrator-password-long',
      'Administrador',
      'tenant-test',
    );
    const userId = await createUser(
      database,
      'laboratory.password',
      'previous-password-long',
      'Administrador',
      'tenant-test',
    );
    const app = await createApp({ database });
    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'administrator.password', password: 'administrator-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    const adminCookies = adminLogin.cookies.map((item) => item.name + '=' + item.value).join('; ');
    const targetLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'laboratory.password', password: 'previous-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    const targetCookies = targetLogin.cookies
      .map((item) => item.name + '=' + item.value)
      .join('; ');

    const changed = await app.inject({
      method: 'PATCH',
      url: '/api/v2/users/' + userId,
      headers: {
        cookie: adminCookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': adminLogin.json().csrfToken,
      },
      payload: { password: 'replacement-password-long' },
    });
    expect(changed.statusCode).toBe(200);
    expect(changed.body).not.toContain('replacement-password-long');
    expect(changed.body).not.toContain('password_hash');

    const staleSession = await app.inject({
      method: 'GET',
      url: '/api/v2/session',
      headers: { cookie: targetCookies },
    });
    expect(staleSession.json()).toMatchObject({ authenticated: false, user: null });
    const oldLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'laboratory.password', password: 'previous-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'laboratory.password', password: 'replacement-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    expect(newLogin.statusCode).toBe(200);

    expect(adminId).toBeTruthy();
    await app.close();
    database.close();
  });

  it('protege overview y permite una activación confirmada idempotente', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.test',
      'not-a-default',
      'Administrador',
      'tenant-test',
    );
    const connectionId = insertTestConnection(database);
    const app = await createApp({
      database,
      config: readServerConfig({ NODE_ENV: 'test', LIVE_ENABLED: 'true' }),
    });
    const unauthenticated = await app.inject({ method: 'GET', url: '/api/v2/overview' });
    expect(unauthenticated.statusCode).toBe(401);

    const login = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'administrator.test', password: 'not-a-default' },
      headers: { origin: 'http://localhost:5174' },
    });
    expect(login.statusCode).toBe(200);
    const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
    const csrf = login.json().csrfToken as string;

    const first = await app.inject({
      method: 'POST',
      url: '/api/v2/connections/' + connectionId + '/activate',
      headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrf },
      payload: { action: 'activate', confirmSingleTenant: true },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toMatchObject({ scopeConfirmed: true, active: true, mode: 'LIVE' });

    const second = await app.inject({
      method: 'POST',
      url: '/api/v2/connections/' + connectionId + '/activate',
      headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrf },
      payload: { action: 'activate', confirmSingleTenant: true },
    });
    expect(second.statusCode).toBe(200);
    expect(second.json().message).toContain('idempotente');
    await app.close();
    database.close();
  });

  it('no pasa a LIVE sin evidencia de validación', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.validation',
      'test-password',
      'Administrador',
      'tenant-test',
    );
    const connectionId = insertTestConnection(database, { lastValidationAt: null });
    const app = await createApp({ database });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'administrator.validation', password: 'test-password' },
      headers: { origin: 'http://localhost:5174' },
    });
    const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
    const response = await app.inject({
      method: 'POST',
      url: '/api/v2/connections/' + connectionId + '/activate',
      headers: {
        cookie: cookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': login.json().csrfToken,
      },
      payload: { action: 'activate', confirmSingleTenant: true },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'VALIDATION_REQUIRED' });
    await app.close();
    database.close();
  });

  it('elimina conexiones solo como Administrator y audita la acción', async () => {
    const database = openDatabase(':memory:');
    const adminId = await createUser(
      database,
      'administrator.delete',
      'admin-password-long',
      'Administrador',
      'tenant-test',
    );
    const viewerId = await createUser(
      database,
      'viewer.delete',
      'viewer-password-long',
      'Lector',
      'tenant-test',
    );
    const connectionId = insertTestConnection(database, { active: true });
    database
      .prepare(
        'INSERT INTO connection_grants (connection_id, user_id, can_read, can_operate, created_at) VALUES (?, ?, 1, 0, ?)',
      )
      .run(connectionId, viewerId, new Date().toISOString());
    const app = await createApp({ database });

    const viewerLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'viewer.delete', password: 'viewer-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    const viewerCookies = viewerLogin.cookies
      .map((item) => item.name + '=' + item.value)
      .join('; ');
    const denied = await app.inject({
      method: 'DELETE',
      url: '/api/v2/connections/' + connectionId,
      headers: {
        cookie: viewerCookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': viewerLogin.json().csrfToken,
      },
    });
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });

    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'administrator.delete', password: 'admin-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    const adminCookies = adminLogin.cookies.map((item) => item.name + '=' + item.value).join('; ');
    const deleted = await app.inject({
      method: 'DELETE',
      url: '/api/v2/connections/' + connectionId,
      headers: {
        cookie: adminCookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': adminLogin.json().csrfToken,
      },
    });
    expect(deleted.statusCode).toBe(200);
    expect(deleted.json()).toEqual({ ok: true });
    expect(database.prepare('SELECT COUNT(*) AS count FROM connections').get()).toMatchObject({
      count: 0,
    });
    expect(database.prepare('SELECT COUNT(*) AS count FROM connection_grants').get()).toMatchObject(
      { count: 0 },
    );
    expect(
      database
        .prepare('SELECT action, resource, actor_id FROM audit_events ORDER BY created_at DESC')
        .get(),
    ).toMatchObject({
      action: 'delete',
      resource: 'connection:' + connectionId,
      actor_id: adminId,
    });

    await app.close();
    database.close();
  });

  it('bloquea solicitudes de aplicación para Viewer y Operator antes de tocar IACP', async () => {
    const database = openDatabase(':memory:');
    await createUser(database, 'viewer.service', 'viewer-password-long', 'Lector', 'tenant-test');
    await createUser(
      database,
      'operator.service',
      'operator-password-long',
      'Operador',
      'tenant-test',
    );
    const app = await createApp({
      database,
      config: readServerConfig({ NODE_ENV: 'test', LIVE_ENABLED: 'true' }),
    });
    for (const [username, password] of [
      ['viewer.service', 'viewer-password-long'],
      ['operator.service', 'operator-password-long'],
    ]) {
      const login = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username, password },
        headers: { origin: 'http://localhost:5174' },
      });
      const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
      const csrfToken = login.json().csrfToken;
      const response = await app.inject({
        method: 'POST',
        url: '/api/v2/service-instances',
        payload: {},
        headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
      });
      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });
      const explorerDenied = await app.inject({
        method: 'POST',
        url: '/api/v2/api-explorer/read',
        payload: {
          connectionId: randomUUID(),
          operationId: 'listPlans',
          pathParams: {},
          queryParams: {},
        },
        headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
      });
      expect(explorerDenied.statusCode).toBe(403);
      expect(explorerDenied.json()).toMatchObject({ code: 'CONNECTION_ACCESS_DENIED' });
      const deviceLoginDenied = await app.inject({
        method: 'POST',
        url: '/api/v2/api-explorer/read',
        payload: {
          connectionId: randomUUID(),
          operationId: 'get_service_device_login_v1_service_jobs__job_id__device_login_get',
          pathParams: { job_id: randomUUID() },
          queryParams: {},
        },
        headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
      });
      expect(deviceLoginDenied.statusCode).toBe(403);
      expect(deviceLoginDenied.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });
      for (const action of ['connections', 'reauthenticate']) {
        const result = await app.inject({
          method: 'POST',
          url: '/api/v2/service-instances/fixture/' + action,
          payload: {},
          headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
        });
        expect(result.statusCode).toBe(403);
        expect(result.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });
      }
      const result = await app.inject({
        method: 'POST',
        url: '/api/v2/instances',
        payload: {},
        headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
      });
      expect(result.statusCode).toBe(403);
      expect(result.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });
      for (const request of [
        { method: 'POST' as const, url: '/api/v2/instances/fixture/power/start' },
        { method: 'POST' as const, url: '/api/v2/instances/fixture/reconcile' },
        { method: 'DELETE' as const, url: '/api/v2/instances/fixture' },
        {
          method: 'POST' as const,
          url: `/api/v2/test-campaigns?connectionId=${randomUUID()}`,
        },
        {
          method: 'POST' as const,
          url: `/api/v2/test-campaigns/123456789/heartbeat?connectionId=${randomUUID()}`,
        },
      ]) {
        const denied = await app.inject({
          ...request,
          payload: {},
          headers: { cookie: cookies, origin: 'http://localhost:5174', 'x-csrf-token': csrfToken },
        });
        expect(denied.statusCode).toBe(403);
        expect(denied.json()).toMatchObject({ code: 'ADMIN_REQUIRED' });
      }
    }
    await app.close();
    database.close();
  });

  it('bloquea acciones mutativas sobre conectores etiquetados como producción en el BFF', async () => {
    const database = openDatabase(':memory:');
    await createUser(
      database,
      'administrator.prod-guard',
      'admin-password-long',
      'Administrador',
      'tenant-test',
    );
    const connectionId = insertTestConnection(database, {
      kind: 'controlplane',
      active: true,
      mode: 'LIVE',
    });
    const app = await createApp({ database });
    const login = await app.inject({
      method: 'POST',
      url: '/api/v2/auth/login',
      payload: { username: 'administrator.prod-guard', password: 'admin-password-long' },
      headers: { origin: 'http://localhost:5174' },
    });
    const cookies = login.cookies.map((item) => item.name + '=' + item.value).join('; ');
    const blocked = await app.inject({
      method: 'POST',
      url: `/api/v2/instances/test-instance/power/start?connectionId=${connectionId}`,
      payload: {},
      headers: {
        cookie: cookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': login.json().csrfToken,
      },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json()).toMatchObject({ code: 'PROD_MUTATIONS_DISABLED' });
    const campaignBlocked = await app.inject({
      method: 'POST',
      url: `/api/v2/test-campaigns?connectionId=${connectionId}`,
      payload: {
        run_id: '123456789',
        cases: [{ name: 'kvm-prueba-123', application: 'kvm' }],
      },
      headers: {
        cookie: cookies,
        origin: 'http://localhost:5174',
        'x-csrf-token': login.json().csrfToken,
      },
    });
    expect(campaignBlocked.statusCode).toBe(403);
    expect(campaignBlocked.json()).toMatchObject({ code: 'PROD_MUTATIONS_DISABLED' });
    await app.close();
    database.close();
  });
});
