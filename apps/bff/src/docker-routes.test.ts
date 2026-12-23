import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readServerConfig } from '@iacoc/config';
import { afterEach, expect, it, vi } from 'vitest';
import { createConnection } from './connections';
import { openDatabase } from './db';

import { dockerProjectRoutes, serviceManagementRequest } from './technical';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '127.0.0.1' }]),
}));

const published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-23_607bc22.json', import.meta.url),
    'utf8',
  ),
);
let directory = '';

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(directory, { recursive: true, force: true });
});

function fixture(document: unknown = published) {
  directory = mkdtempSync(join(tmpdir(), 'iacoc-routes-'));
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
  const connection = createConnection(database, keyring, {
    name: 'routes-fixture',
    endpoint: 'https://fixture.invalid',
    bearer: 'fixture-token',
  });
  const now = new Date().toISOString();
  database
    .prepare(
      "UPDATE connections SET status='active', scope_confirmed=1, mode='LIVE', active=1, tenant_id='t', tenant_published=1, last_validation_at=?, evidence_at=?, contract_fingerprint='fixture' WHERE id=?",
    )
    .run(now, now, connection.id);
  const instanceId = randomUUID();
  const routeId = randomUUID();
  const base = `/v1/instances/${instanceId}/docker/projects`;
  const sent: { method: string; path: string; body?: string; key: string | null }[] = [];
  const route = {
    route_id: routeId,
    project: 'sitio',
    service: 'web',
    port: 80,
    domain: 'mi-app.example.test',
    mode: 'subdomain',
    https: 1,
    status: 'publishing',
    error: null,
    url: null,
    certificate: null,
    created_at: null,
    updated_at: null,
  };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const { pathname } = new URL(String(input));
    if (pathname === '/openapi.json') return Response.json(document);
    sent.push({
      method: init?.method ?? 'GET',
      path: pathname,
      body: typeof init?.body === 'string' ? init.body : undefined,
      key: new Headers(init?.headers).get('idempotency-key'),
    });
    if (pathname === base)
      return Response.json({
        available: true,
        projects: [{ name: 'sitio', revision: 2, services: ['web'], published_ports: [] }],
      });
    if (pathname === base + '/sitio')
      return Response.json({ name: 'sitio', revision: 2, variables: [] });
    if (pathname === base + '/sitio/routes' && init?.method === 'POST')
      return Response.json(
        { route, guest_operation_id: randomUUID(), status: 'publishing' },
        { status: 202 },
      );
    if (pathname === base + '/sitio/routes')
      return Response.json({ project: 'sitio', max_routes: 10, routes: [route] });
    if (pathname === base + '/validate') return Response.json({ valid: true, services: ['web'] });
    throw new Error('Unexpected IACP request: ' + pathname);
  });
  const routes = (input: unknown, key?: string) =>
    dockerProjectRoutes(database, config, connection.id, instanceId, input, key, 'instance');
  return { database, config, connection, instanceId, sent, routes };
}

it('publica un servicio con los campos del contrato y la clave de la intención', async () => {
  const { sent, routes } = fixture();
  const key = randomUUID();
  await routes(
    {
      action: 'create',
      project: 'sitio',
      service: 'web',
      port: 80,
      subdomain: 'mi-app',
      https: true,
    },
    key,
  );
  const post = sent.find((request) => request.method === 'POST')!;
  expect(post.path.endsWith('/sitio/routes')).toBe(true);
  expect(JSON.parse(post.body!)).toEqual({
    service: 'web',
    port: 80,
    https: true,
    subdomain: 'mi-app',
  });
  expect(post.key).toBe(key);
  await expect(routes({ action: 'list', project: 'sitio' })).resolves.toMatchObject({
    max_routes: 10,
    routes: [{ https: true, status: 'publishing' }],
  });
});

it('no envía nada si falta la clave, sobran destinos o el contrato no coincide', async () => {
  const first = fixture();
  await expect(
    first.routes({ action: 'remove', project: 'sitio', route: randomUUID() }),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    first.routes(
      {
        action: 'create',
        project: 'sitio',
        service: 'web',
        port: 80,
        domain: 'a.example.test',
        subdomain: 'b',
        https: true,
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 400 });
  expect(first.sent).toHaveLength(0);
  rmSync(directory, { recursive: true, force: true });
  const altered = structuredClone(published);
  delete altered.paths['/v1/instances/{instance_id}/docker/projects/{name}/routes'];
  const second = fixture(altered);
  await expect(second.routes({ action: 'list', project: 'sitio' })).rejects.toMatchObject({
    status: 409,
  });
});

it.each([
  ['607bc22', '2026-12-23_607bc22'],
  ['anterior', '2026-12-22_482c7ef'],
])('valida proyectos con el contrato %s', async (_label, file) => {
  const contract = JSON.parse(
    readFileSync(
      new URL(`../../../docs/audits/IACP_DEV_OPENAPI_${file}.json`, import.meta.url),
      'utf8',
    ),
  );
  const { database, config, connection, instanceId } = fixture(contract);
  await expect(
    serviceManagementRequest(
      database,
      config,
      connection.id,
      instanceId,
      'validateProject',
      { body: { name: 'sitio', compose: 'services: {}' }, key: randomUUID() },
      undefined,
      'instance',
    ),
  ).resolves.toMatchObject({ valid: true });
});
