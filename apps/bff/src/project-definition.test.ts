import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readServerConfig } from '@iacoc/config';
import { afterEach, expect, it, vi } from 'vitest';
import { createConnection } from './connections';
import { openDatabase } from './db';
import { createApp } from './server';
import { readDockerProjectDefinition } from './technical';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '127.0.0.1' }]),
}));

const published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-22_387d3f2.json', import.meta.url),
    'utf8',
  ),
);
let directory = '';

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(directory, { recursive: true, force: true });
});

function fixture(document: unknown = published) {
  directory = mkdtempSync(join(tmpdir(), 'iacoc-definition-'));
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
    name: 'definition-fixture',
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
  const base = `/v1/instances/${instanceId}/docker/projects`;
  const compose = 'services:\n  web:\n    image: nginx:1.27\n';
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const { pathname } = new URL(String(input));
    if (pathname === '/openapi.json') return Response.json(document);
    if (pathname === base)
      return Response.json({
        available: true,
        projects: [{ name: 'sitio', revision: 2, services: ['web'], published_ports: [] }],
      });
    if (pathname === base + '/sitio')
      return Response.json({
        name: 'sitio',
        revision: 2,
        compose,
        variables: [{ name: 'API_KEY', value: null, sensitive: true, masked: true }],
      });
    if (pathname === base + '/sitio/revisions')
      return Response.json({
        project: 'sitio',
        current_revision: 2,
        revisions: [
          { revision: 2, applied_at: now },
          { revision: 1, applied_at: now },
        ],
      });
    if (pathname === base + '/sitio/revisions/1')
      return Response.json({ project: 'sitio', revision: 1, applied_at: now, compose });
    throw new Error('Unexpected IACP request: ' + pathname);
  });
  const read = (input: unknown) =>
    readDockerProjectDefinition(database, config, connection.id, instanceId, input, 'instance');
  return { read, compose };
}

it('entrega solo la definición y las revisiones del proyecto registrado', async () => {
  const { read, compose } = fixture();
  await expect(read({ project: 'sitio' })).resolves.toEqual({
    project: 'sitio',
    revision: 2,
    compose,
  });
  await expect(read({ project: 'sitio', revision: 1 })).resolves.toEqual({
    project: 'sitio',
    revision: 1,
    compose,
  });
  await expect(read({ project: 'sitio', history: true })).resolves.toMatchObject({
    current_revision: 2,
  });
  await expect(read({ project: 'ajeno' })).rejects.toThrow();
  await expect(read({ project: 'sitio', revision: 1, history: true })).rejects.toThrow();
});

it('se niega a leer si IACP cambia el contrato de la definición', async () => {
  const drifted = structuredClone(published);
  drifted.paths['/v1/instances/{instance_id}/docker/projects/{name}/revisions'].get.parameters.push(
    {
      name: 'all',
      in: 'query',
      schema: { type: 'boolean' },
    },
  );
  const { read } = fixture(drifted);
  await expect(read({ project: 'sitio', history: true })).rejects.toMatchObject({ status: 409 });
});

it('no sirve la definición a una petición sin sesión', async () => {
  directory = mkdtempSync(join(tmpdir(), 'iacoc-definition-'));
  const app = await createApp({
    database: openDatabase(':memory:'),
    config: readServerConfig({ NODE_ENV: 'test', LIVE_ENABLED: 'false' }),
  });
  for (const target of ['instances', 'service-instances']) {
    const response = await app.inject({
      method: 'POST',
      url: `/api/v2/${target}/${randomUUID()}/manage/projectDefinition?connectionId=x`,
      payload: { project: 'sitio' },
    });
    expect(response.statusCode).toBe(401);
  }
  await app.close();
});
