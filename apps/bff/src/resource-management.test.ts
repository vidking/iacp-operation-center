import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readServerConfig } from '@iacoc/config';
import { expect, it, vi } from 'vitest';
import { createUser, replaceUserGrants } from './auth';
import { activateConnection, createConnection, validateConnection } from './connections';
import { openDatabase } from './db';
import { createApp } from './server';
import { managementRoutes, operationFingerprint } from './resource-management';
import { managementFingerprints } from './resource-management-fingerprints';

const published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-14.json', import.meta.url),
    'utf8',
  ),
);

it('detecta cambios de contrato en operaciones y en sus schemas referenciados', () => {
  for (const [key, [method, path]] of Object.entries(managementRoutes)) {
    expect(operationFingerprint(published, method, path)).toBe(
      managementFingerprints[key as keyof typeof managementRoutes],
    );
  }
  const incompatible = structuredClone(published);
  incompatible.components.schemas.DockerOperationRequest.properties.action.enum = ['inventory'];
  expect(operationFingerprint(incompatible, ...managementRoutes.docker)).not.toBe(
    managementFingerprints.docker,
  );
  expect(operationFingerprint(incompatible, ...managementRoutes.management)).toBe(
    managementFingerprints.management,
  );
});

it('autoriza comandos fijos, preserva idempotencia y oculta evidencia tras revocación', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'iacoc-management-'));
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
  const serviceId = randomUUID();
  const operationId = randomUUID();
  const intent = randomUUID();
  let revoked = false;
  let operationService = serviceId;
  let sent = 0;
  const bearer = 'fixture-management-bearer';
  const stub = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === '/health/live' || path === '/health/ready')
      return Response.json({ status: path.endsWith('live') ? 'live' : 'ready' });
    if (path === '/v1/plans') return Response.json({ plans: [{ plan_id: 'kvm-1' }] });
    if (path === '/v1/observability')
      return Response.json({ tenant_id: 'remote-fixture', dependencies: {} });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + bearer);
    if (path === '/openapi.json') return Response.json(published);
    if (path.endsWith('/management'))
      return Response.json({
        service_id: serviceId,
        mode: revoked ? 'self_managed' : 'managed',
        available: !revoked,
        unavailable_reason: revoked ? 'SERVICE_NOT_MANAGED' : null,
        actions: ['restart'],
        operations: [],
      });
    if (path.endsWith('/environment'))
      return Response.json({
        service_id: serviceId,
        available: true,
        unavailable_reason: null,
        revision: 2,
        last_change: null,
        variables: [
          {
            name: 'SENSITIVE_TEST',
            value: 'unexpected-upstream-value',
            sensitive: true,
            masked: false,
          },
        ],
      });
    if (path.endsWith('/guest-operations')) {
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'restart' });
      sent++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path === '/v1/guest-operations/' + operationId)
      return Response.json({
        service_id: operationService,
        guest_operation_id: operationId,
        action: 'restart',
        status: 'succeeded',
        result: { status: 'done', token: 'unexpected-operation-value' },
      });
    return Response.json({ detail: 'UNEXPECTED_TEST_PATH' }, { status: 404 });
  });

  try {
    const connection = createConnection(database, keyring, {
      name: 'Fixture DEV',
      endpoint: 'https://fixture.invalid',
      bearer,
    });
    expect((await validateConnection(database, config, connection.id)).ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const password = 'fixture-password-management';
    await createUser(database, 'fixture.admin', password, 'Administrador', 'tenant');
    const operatorId = await createUser(
      database,
      'fixture.operator',
      password,
      'Operador',
      'tenant',
    );
    replaceUserGrants(database, operatorId, [
      { connectionId: connection.id, canRead: true, canOperate: true },
    ]);
    async function login(username: string) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        headers: { origin: config.publicOrigin },
        payload: { username, password },
      });
      expect(response.statusCode).toBe(200);
      return {
        cookie: response.cookies.map(({ name, value }) => name + '=' + value).join('; '),
        origin: config.publicOrigin,
        'x-csrf-token': response.json().csrfToken as string,
        'idempotency-key': intent,
      };
    }
    const admin = await login('fixture.admin');
    const operator = await login('fixture.operator');
    const root = '/api/v2/service-instances/' + serviceId + '/manage/';
    const query = '?connectionId=' + connection.id;
    const command = {
      method: 'POST' as const,
      url: root + 'application' + query,
      payload: { action: 'restart' },
    };
    expect((await app.inject(command)).statusCode).toBe(401);
    expect((await app.inject({ ...command, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...command, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ ...command, headers: admin, payload: { action: 'exec' } })).statusCode,
    ).toBe(400);
    expect(sent).toBe(0);
    const accepted = await app.inject({ ...command, headers: admin });
    expect(accepted.statusCode).toBe(202);
    expect(accepted.json().item.guest_operation_id).toBe(operationId);
    expect(sent).toBe(1);

    const environment = await app.inject({ url: root + 'environment' + query, headers: admin });
    expect(environment.statusCode).toBe(200);
    expect(environment.headers['cache-control']).toBe('no-store');
    expect(environment.json().item.variables[0].value).toBeNull();
    const read = { url: root + 'operation/' + operationId + query, headers: admin };
    expect((await app.inject(read)).json().item.result).toEqual({ status: 'done' });
    operationService = randomUUID();
    expect((await app.inject(read)).statusCode).toBe(404);
    revoked = true;
    expect((await app.inject(read)).statusCode).toBe(409);
    expect((await app.inject({ ...command, headers: admin })).statusCode).toBe(409);
    expect(sent).toBe(1);
  } finally {
    stub.mockRestore();
    await app.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
