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
  const domainId = randomUUID();
  let domainWrites = 0;
  let projectRemovals = 0;
  let revoked = false;
  let revocations = 0;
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
    if (path.endsWith('/management') && init?.method === 'DELETE') {
      expect(init.body).toBeUndefined();
      expect(new Headers(init.headers).get('Idempotency-Key')).toBe(intent);
      revocations++;
      revoked = true;
      return Response.json({ service_id: serviceId, mode: 'self_managed' });
    }
    if (path === '/v1/network/retained-addresses')
      return Response.json({
        addresses: [
          {
            address: '192.0.2.10',
            instance_id: serviceId,
            name: 'fixture-retired',
            domains: ['fixture.example.test'],
            reason: 'external_dns_pointing',
            retained_since: null,
            next_check_at: null,
            escalated: false,
            error_code: null,
            token: 'fixture-not-returned',
          },
        ],
      });
    if (path === '/v1/service-instances/' + serviceId)
      return Response.json({
        service_id: serviceId,
        application_id: 'hermes',
        management_mode: 'self_managed',
        status: 'delivered',
      });
    if (path.endsWith('/management'))
      return Response.json({
        service_id: serviceId,
        mode: revoked ? 'self_managed' : 'managed',
        available: !revoked,
        unavailable_reason: revoked ? 'SERVICE_NOT_MANAGED' : null,
        actions: ['restart'],
        operations: [],
      });
    if (path.endsWith('/domains'))
      return Response.json({
        primary: null,
        active_primary: null,
        domains: [
          {
            domain_id: domainId,
            fqdn: 'test.example.net',
            mode: 'external',
            primary: false,
            status: 'public_dns_verified',
            tls_status: 'not_configured',
            access_url: null,
            redirect_target: null,
            expires_at: '2026-12-20T00:00:00Z',
            generation: 1,
            records: [],
            guest_action: {
              application: 'n8n',
              authorization_after_handoff: 'guest_signature_required',
              operations: [
                {
                  action: 'activate-alias',
                  label: 'Activar alias',
                  verification_path: 'verify-alias',
                },
              ],
            },
            publication_verification: null,
          },
        ],
      });
    if (path.endsWith('/domains/' + domainId + '/apply')) {
      expect(JSON.parse(String(init?.body))).toEqual({ change: 'activate-alias' });
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      domainWrites++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path.endsWith('/docker/projects'))
      return Response.json({
        service_id: serviceId,
        available: true,
        projects: [
          { name: 'custom-tools', revision: 2, services: ['app'], published_ports: [8080] },
        ],
      });
    if (path.endsWith('/docker/projects/custom-tools')) {
      expect(init?.method).toBe('DELETE');
      expect(init?.body).toBeUndefined();
      expect(new URL(String(input)).searchParams.has('remove_volumes')).toBe(false);
      projectRemovals++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path.endsWith('/docker/projects/validate'))
      return Response.json(
        {
          detail: {
            code: 'COMPOSE_FIELD_NOT_ALLOWED',
            path: 'services.app.privileged',
            input: 'fixture-not-returned',
          },
        },
        { status: 422 },
      );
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
    const mislabeledProduction = createConnection(database, keyring, {
      name: 'Fixture production mislabeled',
      endpoint: 'https://iac.cyberfuel.com',
      kind: 'controlplane-v2',
      bearer,
    });
    const blocked = await app.inject({
      method: 'POST',
      url:
        '/api/v2/service-instances/' +
        serviceId +
        '/manage/application?connectionId=' +
        mislabeledProduction.id,
      headers: admin,
      payload: { action: 'restart' },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().code).toBe('PROD_MUTATIONS_DISABLED');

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
    const apply = { method: 'POST' as const, url: root + 'applyDomain' + query, headers: admin };
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'promote' } })).statusCode,
    ).toBe(409);
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'activate-alias' } })).statusCode,
    ).toBe(202);
    const cleanup = {
      method: 'POST' as const,
      url: root + 'removeProject' + query,
      headers: admin,
    };
    expect((await app.inject({ ...cleanup, payload: { name: 'iacp-managed' } })).statusCode).toBe(
      409,
    );
    expect((await app.inject({ ...cleanup, payload: { name: 'custom-tools' } })).statusCode).toBe(
      202,
    );
    const validate = await app.inject({
      ...cleanup,
      url: root + 'validateProject' + query,
      payload: { name: 'custom-tools', compose: 'services: {}' },
    });
    expect(validate.statusCode).toBe(200);
    expect(validate.json().item).toEqual({
      valid: false,
      code: 'COMPOSE_FIELD_NOT_ALLOWED',
      path: 'services.app.privileged',
    });
    operationService = randomUUID();
    expect((await app.inject(read)).statusCode).toBe(404);
    const retentionRoute = '/api/v2/network/retained-addresses' + query;
    expect((await app.inject({ url: retentionRoute, headers: operator })).statusCode).toBe(403);
    const retention = await app.inject({ url: retentionRoute, headers: admin });
    expect(retention.statusCode).toBe(200);
    expect(retention.headers['cache-control']).toBe('no-store');
    expect(retention.json().items[0]).toMatchObject({ reason: 'external_dns_pointing' });
    expect(retention.body).not.toContain('fixture-not-returned');

    const dockerCommand = {
      ...cleanup,
      url: root + 'docker' + query,
      payload: { action: 'pull', project: 'iacp-managed' },
    };
    expect((await app.inject(dockerCommand)).json().code).toBe('CUSTOM_PROJECT_NOT_AVAILABLE');
    const transfer = {
      ...cleanup,
      url: root + 'revokeManagement' + query,
      payload: { confirm: true },
    };
    expect((await app.inject({ ...transfer, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...transfer, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect((await app.inject({ ...transfer, payload: { confirm: false } })).statusCode).toBe(400);
    expect((await app.inject(transfer)).json().item).toEqual({
      service_id: serviceId,
      mode: 'self_managed',
    });
    expect((await app.inject(transfer)).statusCode).toBe(200);
    expect(revocations).toBe(1);
    expect((await app.inject(read)).statusCode).toBe(409);
    expect((await app.inject(dockerCommand)).json().code).toBe('MANAGEMENT_UNAVAILABLE');
    expect(
      (
        await app.inject({
          ...command,
          headers: admin,
          url: root + 'applyEnvironment' + query,
          payload: {
            set: [{ name: 'APP_TOKEN', generate: true, sensitive: true }],
            unset: [],
            expected_revision: 2,
          },
        })
      ).json().code,
    ).toBe('MANAGEMENT_UNAVAILABLE');
    expect(
      (
        await app.inject({
          ...command,
          headers: admin,
          url: '/api/v2/service-instances/' + serviceId + '/reauthenticate' + query,
          payload: { mode: 'subscription' },
        })
      ).json().code,
    ).toBe('MANAGEMENT_UNAVAILABLE');
    expect((await app.inject({ ...command, headers: admin })).statusCode).toBe(409);
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'activate-alias' } })).statusCode,
    ).toBe(409);
    expect((await app.inject({ ...cleanup, payload: { name: 'custom-tools' } })).statusCode).toBe(
      409,
    );
    expect({ sent, domainWrites, projectRemovals }).toEqual({
      sent: 1,
      domainWrites: 1,
      projectRemovals: 1,
    });
  } finally {
    stub.mockRestore();
    await app.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
