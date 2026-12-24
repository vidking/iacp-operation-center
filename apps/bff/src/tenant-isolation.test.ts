import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createUser, replaceUserGrants, replaceUserResourceGrants } from './auth';
import { openDatabase } from './db';
import { createApp } from './server';

const password = 'long-test-password';
const origin = 'http://localhost:5174';

async function session(app: Awaited<ReturnType<typeof createApp>>, username: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/v2/auth/login',
    payload: { username, password },
    headers: { origin },
  });
  return {
    origin,
    cookie: response.cookies.map((item) => item.name + '=' + item.value).join('; '),
    'x-csrf-token': response.json().csrfToken as string,
  };
}

describe('aislamiento entre tenants y clientes', () => {
  it('niega a otro Administrador y a un cliente sin asignación cada operación del recurso ajeno', async () => {
    const database = openDatabase(':memory:');
    const connectionId = randomUUID();
    const owner = await createUser(database, 'owner', password, 'Administrador', 'uno');
    await createUser(database, 'other', password, 'Administrador', 'dos');
    const reader = await createUser(database, 'reader', password, 'Lector', 'uno');
    database
      .prepare(
        "INSERT INTO connections (id, name, endpoint, kind, status, scope_confirmed, mode, active, tenant_published, dependencies, credential_version, endpoint_fingerprint, updated_at, owner_tenant) VALUES (?, 'DEV', 'https://fixture.invalid', 'controlplane-v2', 'active-partial', 1, 'LIVE', 1, 0, 'x', 1, 'x', ?, 'uno')",
      )
      .run(connectionId, new Date().toISOString());
    replaceUserGrants(database, reader, [{ connectionId, canRead: true, canOperate: false }]);
    const app = await createApp({ database });
    const other = await session(app, 'other');
    const client = await session(app, 'reader');
    const admin = await session(app, 'owner');

    const q = `?connectionId=${connectionId}`;
    const instance = '/api/v2/instances/11111111-1111-4111-8111-111111111111';
    const service = '/api/v2/service-instances/22222222-2222-4222-8222-222222222222';
    const attempts: Array<['GET' | 'POST' | 'PUT' | 'DELETE', string]> = [
      ['GET', `/api/v2/instances${q}`],
      ['GET', `${instance}${q}`],
      [
        'GET',
        `/api/v2/instances/11111111-1111-4111-8111-111111111111/maintenance/root-password${q}`,
      ],
      [
        'POST',
        `/api/v2/instances/11111111-1111-4111-8111-111111111111/maintenance/console-sessions${q}`,
      ],
      ['POST', `${instance}/power/reboot${q}`],
      ['DELETE', `${instance}${q}`],
      ['POST', `${instance}/manage/docker${q}`],
      ['POST', `${instance}/manage/projectDefinition${q}`],
      ['POST', `${service}/credentials${q}`],
      ['POST', `${service}/manage/revealEnvironmentSecret${q}`],
      ['GET', `/api/v2/operations${q}`],
      ['GET', `/api/v2/events${q}`],
      ['GET', `/api/v2/test-campaigns${q}`],
      ['POST', `/api/v2/connections/${connectionId}/deactivate`],
      ['DELETE', `/api/v2/connections/${connectionId}`],
    ];
    for (const [method, url] of attempts) {
      const response = await app.inject({ method, url, headers: other, payload: {} });
      expect([method, url, response.statusCode]).toEqual([method, url, 403]);
    }
    // El cliente sin asignaciones no accede a recursos ni a registros de toda la conexión.
    for (const url of [`${instance}${q}`, `/api/v2/test-campaigns${q}`]) {
      const response = await app.inject({ method: 'GET', url, headers: client });
      expect([url, response.statusCode]).toEqual([url, 403]);
    }
    expect((await app.inject({ url: '/api/v2/connections', headers: other })).json()).toEqual([]);
    const visible = (await app.inject({ url: '/api/v2/users', headers: other })).json();
    expect(visible.map((user: { username: string }) => user.username)).toEqual(['other']);

    // Ni apropiarse del Administrador ajeno, ni mudarse a su tenant, ni crear otro allí.
    for (const request of [
      { method: 'PATCH', url: `/api/v2/users/${owner}`, payload: { password: 'x'.repeat(16) } },
      { method: 'PATCH', url: `/api/v2/users/${reader}`, payload: { password: 'x'.repeat(16) } },
      {
        method: 'POST',
        url: '/api/v2/users',
        payload: { username: 'intruso', password, role: 'Administrador', tenant: 'uno' },
      },
    ] as const) {
      const response = await app.inject({ ...request, headers: other });
      expect([request.url, response.statusCode]).toEqual([request.url, 403]);
    }
    const self = (await app.inject({ url: '/api/v2/session', headers: other })).json();
    const move = await app.inject({
      method: 'PATCH',
      url: `/api/v2/users/${self.user.id}`,
      headers: other,
      payload: { tenant: 'uno' },
    });
    expect(move.statusCode).toBe(403);
    expect((await app.inject({ url: '/api/v2/connections', headers: admin })).json()).toHaveLength(
      1,
    );
    await app.close();
  });

  it('niega a un cliente con su propio VPS cada recurso de otro cliente de la misma conexión', async () => {
    const database = openDatabase(':memory:');
    const connectionId = randomUUID();
    await createUser(database, 'owner', password, 'Administrador', 'uno');
    const client = await createUser(database, 'cliente', password, 'Lector', 'uno');
    database
      .prepare(
        "INSERT INTO connections (id, name, endpoint, kind, status, scope_confirmed, mode, active, tenant_published, dependencies, credential_version, endpoint_fingerprint, updated_at, owner_tenant) VALUES (?, 'DEV', 'https://fixture.invalid', 'controlplane-v2', 'active-partial', 1, 'LIVE', 1, 0, 'x', 1, 'x', ?, 'uno')",
      )
      .run(connectionId, new Date().toISOString());
    const own = '33333333-3333-4333-8333-333333333333';
    const foreign = '11111111-1111-4111-8111-111111111111';
    replaceUserGrants(database, client, [{ connectionId, canRead: true, canOperate: true }]);
    replaceUserResourceGrants(database, client, [
      { connectionId, instanceId: own, canRead: true, canOperate: true },
    ]);
    const app = await createApp({ database });
    const headers = await session(app, 'cliente');
    const base = `/api/v2/instances/${foreign}`;
    const q = `?connectionId=${connectionId}`;
    const reads = [
      '',
      '/maintenance/metrics',
      '/maintenance/snapshots',
      '/maintenance/activity',
      '/maintenance/sshKeys',
      '/maintenance/root-password',
      '/manage/management',
      '/manage/projects',
      '/manage/projectVariables/web',
      '/manage/operation/44444444-4444-4444-8444-444444444444',
    ];
    const writes = [
      '/maintenance/console-sessions',
      '/power/reboot',
      '/manage/docker',
      '/manage/createProject',
      '/manage/projectDefinition',
      '/manage/dockerRoutes',
    ];
    const attempts = [
      ...reads.map((path) => ['GET', base + path + q] as const),
      ...writes.map((path) => ['POST', base + path + q] as const),
      ...[
        '/applications',
        '/maintenance/snapshots',
        '/maintenance/sshKeys',
        '/maintenance/reinstall',
        '/maintenance/firewall',
      ].map((path) => ['POST', base + path + q] as const),
      ...['/maintenance/root-password', '/maintenance/hostname'].map(
        (path) => ['PUT', base + path + q] as const,
      ),
      [
        'DELETE',
        base + '/maintenance/console-sessions/44444444-4444-4444-8444-444444444444' + q,
      ] as const,
      ['DELETE', base + q] as const,
    ];
    const statuses: unknown[] = [];
    for (const [method, url] of attempts) {
      const response = await app.inject({ method, url, headers, payload: {} });
      // Un 403 por CSRF no probaría nada sobre la autorización.
      expect(response.body).not.toContain('CSRF_REJECTED');
      statuses.push([method, url, response.statusCode]);
    }
    expect(statuses).toEqual(attempts.map(([method, url]) => [method, url, 403]));
    await app.close();
  });

  it('asigna las conexiones existentes al tenant del primer Administrador al migrar', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'iacoc-tenant-'));
    const file = join(directory, 'state.sqlite');
    try {
      const legacy = openDatabase(file);
      legacy.exec('ALTER TABLE connections DROP COLUMN owner_tenant');
      await createUser(legacy, 'first', password, 'Administrador', 'uno');
      legacy
        .prepare(
          "INSERT INTO connections (id, name, endpoint, kind, status, endpoint_fingerprint, updated_at) VALUES ('c1', 'DEV', 'https://fixture.invalid', 'controlplane-v2', 'disconnected', 'x', ?)",
        )
        .run(new Date().toISOString());
      legacy.close();
      const migrated = openDatabase(file);
      expect({ ...migrated.prepare('SELECT owner_tenant FROM connections').get() }).toEqual({
        owner_tenant: 'uno',
      });
      migrated.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
