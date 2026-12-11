import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { readServerConfig } from '@iacoc/config';
import { createUser, replaceUserGrants } from './auth';
import { activateConnection, createConnection, validateConnection } from './connections';
import { openDatabase } from './db';
import { assignResource } from './resources';
import { createApp } from './server';

it('gestiona dominios existentes mediante autoridad IACP, con alcance y consentimiento explícitos', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'iacoc-domains-'));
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
  const database = openDatabase(':memory:');
  const config = readServerConfig({
    NODE_ENV: 'test',
    LIVE_ENABLED: 'true',
    IACOC_KEYRING_FILE: keyring,
    IACP_ALLOWED_TARGETS: JSON.stringify([
      { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
    ]),
  });
  const app = await createApp({ database, config });
  const bearer = 'fixture-bearer-value';
  const domain = 'customer.example.net';
  const serviceId = randomUUID();
  const domainId = randomUUID();
  const grantId = randomUUID();
  const foreignDomainId = randomUUID();
  const foreignGrantId = randomUUID();
  const pairingCode = 'c'.repeat(43);
  const remoteService = '/v1/service-instances/' + serviceId;
  const remoteDomain = remoteService + '/domains/' + domainId;
  const webService = '/api/v2/service-instances/' + serviceId;
  const webDomain = webService + '/domains/' + domainId;
  const requests: { path: string; method: string; body?: unknown; key: string | null }[] = [];
  const expiresAt = '2030-01-01T00:00:00+00:00';
  const grant = {
    grant_id: grantId,
    service_id: serviceId,
    domain_id: domainId,
    action: 'rollback',
    state: 'offered',
    expires_at: expiresAt,
  };
  const stub = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, options) => {
    const url = new URL(String(input));
    const method = options?.method ?? 'GET';
    const headers = new Headers(options?.headers);
    const path = url.pathname;
    if (path === '/health/live' || path === '/health/ready')
      return Response.json({ status: path.endsWith('live') ? 'live' : 'ready' });
    if (path === '/v1/plans') return Response.json({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] });
    if (path === '/v1/observability')
      return Response.json({ tenant_id: 'remote-fixture', dependencies: {} });
    requests.push({ path, method, body: options?.body, key: headers.get('Idempotency-Key') });
    expect(headers.get('Authorization')).toBe('Bearer ' + bearer);
    if (path === '/v1/domains/availability') {
      expect(url.search).toBe('?subdomain=sample');
      return Response.json({
        fqdn: 'dev-sample.cyberfuel.org',
        available: false,
        provisional: true,
      });
    }
    if (path === remoteService + '/domains' && method === 'POST')
      return Response.json({ domain_id: domainId, domain, secret: 'discard-me' }, { status: 201 });
    if (path === remoteService + '/domains') {
      const item = {
        domain_id: domainId,
        fqdn: domain,
        mode: 'external',
        primary: true,
        status: 'public_dns_verified',
        tls_status: 'verified',
        access_url: 'https://' + domain + '/',
        redirect_target: null,
        expires_at: expiresAt,
        generation: 1,
        credentials: { x: bearer },
        challenge: 'discard-me',
        records: [
          { type: 'TXT', name: '_iacp-verification.' + domain, value: 'public-proof', ttl: 300 },
        ],
        guest_action: {
          application: 'hermes',
          authorization_after_handoff: 'guest_signature_required',
          operations: [
            {
              action: 'rollback',
              label: 'Restaurar el dominio administrado',
              verification_path: 'verify-redirect',
            },
          ],
        },
        publication_verification: 'verify-primary',
      };
      return Response.json({ primary: null, active_primary: item, domains: [item] });
    }
    if (path === remoteDomain + '/verify')
      return Response.json({
        domain_id: domainId,
        status: 'public_dns_verified',
        tls_status: 'verified',
      });
    if (path === remoteDomain + '/verify-primary')
      return Response.json({ detail: 'sensitive diagnostic: ' + bearer }, { status: 409 });
    if (path === remoteDomain + '/delegations')
      return Response.json(
        { ...grant, pairing_code: pairingCode, private_key: 'not-returned' },
        { status: 201 },
      );
    if (path === remoteService + '/delegations')
      return Response.json({
        delegations: [
          { ...grant, pairing_code: pairingCode },
          { ...grant, grant_id: foreignGrantId, domain_id: foreignDomainId },
          { action: 'restore-backup', state: 'unknown', domain_id: null },
        ],
      });
    if (path === remoteService + '/delegations/' + grantId)
      return Response.json({ state: 'revoked' });
    if (path === remoteDomain && method === 'DELETE')
      return Response.json({
        domain_id: domainId,
        status: 'retired',
        remove_external_records: true,
      });
    if (path === remoteService)
      return Response.json({ service_id: serviceId, instance_id: 'domain-instance' });
    if (path.endsWith('/domains') || /^\/v1\/service-instances\/[^/]+$/.test(path))
      return Response.json({ detail: 'SERVICE_NOT_FOUND' }, { status: 404 });
    return Response.json({ detail: 'UNEXPECTED_REQUEST' }, { status: 404 });
  });

  try {
    const connection = createConnection(database, keyring, {
      name: 'domains-fixture',
      endpoint: 'https://fixture.invalid',
      bearer,
    });
    const query = '?connectionId=' + connection.id;
    expect((await validateConnection(database, config, connection.id)).ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const password = 'domain-fixture-password';
    const admin = 'admin.domains';
    const operator = 'operator.domains';
    const reader = 'reader.domains';
    await createUser(database, admin, password, 'Administrador', 'tenant');
    const operatorId = await createUser(database, operator, password, 'Operador', 'tenant');
    await createUser(database, reader, password, 'Lector', 'other-tenant');
    replaceUserGrants(database, operatorId, [
      { connectionId: connection.id, canRead: true, canOperate: true },
    ]);
    async function session(username: string) {
      const result = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        payload: { username, password },
        headers: { origin: config.publicOrigin },
      });
      expect(result.statusCode).toBe(200);
      return {
        cookie: result.cookies.map(({ name, value }) => name + '=' + value).join('; '),
        origin: config.publicOrigin,
        'x-csrf-token': result.json().csrfToken as string,
      };
    }
    const operation = await session(operator);
    const administration = await session(admin);
    const noGrant = await session(reader);
    const beforeDenied = requests.length;
    expect(
      (await app.inject({ method: 'GET', url: webService + '/domains' + query })).statusCode,
    ).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url: webService + '/domains' + query, headers: noGrant }))
        .statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ method: 'POST', url: webDomain + '/verify' + query, headers: operation }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: webDomain + '/verify' + query,
          headers: { cookie: administration.cookie },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: webDomain + query,
          payload: { confirm: false },
          headers: administration,
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: webDomain + '/delegations' + query,
          payload: { action: 'invented' },
          headers: administration,
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: webDomain + '/verify' + query,
          payload: { url: 'https://forbidden.invalid' },
          headers: administration,
        })
      ).statusCode,
    ).toBe(400);
    expect(requests).toHaveLength(beforeDenied);

    const availability = await app.inject({
      method: 'GET',
      url: '/api/v2/domains/availability' + query + '&subdomain=sample',
      headers: operation,
    });
    expect(availability.json()).toMatchObject({ item: { available: false, provisional: true } });
    // Sin la instancia asignada, el permiso del conector no basta para ver sus dominios.
    const unassigned = await app.inject({
      method: 'GET',
      url: webService + '/domains' + query,
      headers: operation,
    });
    expect(unassigned.statusCode).toBe(403);
    expect(unassigned.json()).toMatchObject({ code: 'RESOURCE_ACCESS_DENIED' });
    assignResource(database, {
      connectionId: connection.id,
      instanceId: 'domain-instance',
      userId: operatorId,
      canRead: true,
      canOperate: false,
    });
    const added = await app.inject({
      method: 'POST',
      url: webService + '/domains' + query,
      payload: { domain },
      headers: administration,
    });
    expect(added.statusCode).toBe(201);
    expect(added.json().result).toEqual({ domain_id: domainId, domain });
    expect(requests.at(-1)).toMatchObject({ method: 'POST', key: added.json().idempotencyKey });
    const list = await app.inject({
      method: 'GET',
      url: webService + '/domains' + query,
      headers: operation,
    });
    expect(list.statusCode).toBe(200);
    expect(list.json()).toMatchObject({
      item: {
        domains: [
          {
            records: [{ value: 'public-proof' }],
            guest_action: {
              operations: [{ action: 'rollback', verification_path: 'verify-redirect' }],
            },
          },
        ],
      },
    });
    expect(list.body).not.toContain('discard-me');

    const verified = await app.inject({
      method: 'POST',
      url: webDomain + '/verify' + query,
      headers: administration,
    });
    expect(verified.json().result.status).toBe('public_dns_verified');
    const failure = await app.inject({
      method: 'POST',
      url: webDomain + '/verify-primary' + query,
      headers: administration,
    });
    expect(failure.statusCode).toBe(409);
    expect(failure.body).not.toContain(bearer);
    // Código observado en la API real de DEV para un servicio inexistente.
    const absent = await app.inject({
      method: 'GET',
      url: '/api/v2/service-instances/' + randomUUID() + '/domains' + query,
      headers: operation,
    });
    expect(absent.statusCode).toBe(404);
    expect(absent.body).toContain('SERVICE_NOT_FOUND');
    const offered = await app.inject({
      method: 'POST',
      url: webDomain + '/delegations' + query,
      payload: { action: 'rollback', ttl_seconds: 180 },
      headers: administration,
    });
    expect(offered.statusCode).toBe(201);
    expect(offered.headers['cache-control']).toBe('no-store');
    expect(offered.json().result).toEqual({ ...grant, pairing_code: pairingCode });
    const grants = await app.inject({
      method: 'GET',
      url: webDomain + '/delegations' + query,
      headers: operation,
    });
    expect(grants.json().items).toEqual([grant]);
    const foreign = await app.inject({
      method: 'DELETE',
      url: webDomain + '/delegations/' + foreignGrantId + query,
      payload: { confirm: true },
      headers: administration,
    });
    expect(foreign.statusCode).toBe(404);
    expect(requests.some((request) => request.path.endsWith(foreignGrantId))).toBe(false);
    const revoked = await app.inject({
      method: 'DELETE',
      url: webDomain + '/delegations/' + grantId + query,
      payload: { confirm: true },
      headers: administration,
    });
    expect(revoked.json().result).toEqual({ state: 'revoked' });
    const removed = await app.inject({
      method: 'DELETE',
      url: webDomain + query,
      payload: { confirm: true },
      headers: administration,
    });
    expect(removed.json().result).toEqual({
      domain_id: domainId,
      status: 'retired',
      remove_external_records: true,
    });
    const writes = requests.filter(({ method }) => method !== 'GET');
    expect(writes.every(({ key }) => Boolean(key))).toBe(true);
    expect(new Set(writes.map(({ key }) => key)).size).toBe(writes.length);
    expect(
      writes.filter(({ method }) => method === 'DELETE').every(({ body }) => body === undefined),
    ).toBe(true);
    expect(JSON.stringify(database.prepare('SELECT * FROM audit_events').all())).not.toContain(
      pairingCode,
    );
  } finally {
    stub.mockRestore();
    await app.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
