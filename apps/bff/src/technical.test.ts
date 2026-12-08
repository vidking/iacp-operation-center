import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readServerConfig } from '@iacoc/config';
import {
  serviceCreateRequestSchema,
  agentConnectionsSchema,
  agentReauthenticationSchema,
} from '@iacoc/contracts';
import { activateConnection, createConnection, validateConnection } from './connections';
import { openDatabase } from './db';
import {
  createServiceInstance,
  configureAgent,
  getServiceProvisioning,
  getInstance,
  getOperation,
  changeInstancePower,
  listApplications,
  listImages,
  listInstances,
  listPlans,
  listServiceInstances,
  listServiceWorkers,
  listWorkers,
  provisionInstance,
} from './technical';

vi.mock('node:dns/promises', () => ({
  lookup: vi.fn(async () => [{ address: '127.0.0.1' }]),
}));

const temporaryDirectories: string[] = [];

function keyringFile(): string {
  const directory = mkdtempSync(join(tmpdir(), 'iacoc-technical-'));
  temporaryDirectories.push(directory);
  const keyId = randomUUID();
  const filename = join(directory, 'keyring.json');
  writeFileSync(
    filename,
    JSON.stringify({
      version: 1,
      activeKeyId: keyId,
      keys: { [keyId]: randomBytes(32).toString('base64') },
    }),
  );
  return filename;
}

function config(keyring: string) {
  return readServerConfig({
    NODE_ENV: 'test',
    LIVE_ENABLED: 'true',
    IACOC_KEYRING_FILE: keyring,
    IACP_ALLOWED_TARGETS: JSON.stringify([
      { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
    ]),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('adaptador técnico ControlPlaneV2', () => {
  it('lee el detalle de operación documentado y elimina cualquier campo secreto', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'job-detail-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans')
        return new Response(JSON.stringify({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] }));
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (path === '/v1/operations/op-1')
        return new Response(
          JSON.stringify({ job_id: 'job-1', status: 'completed', root_password: 'redact-me' }),
        );
      return new Response('{}', { status: 404 });
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    await expect(getOperation(database, serverConfig, connection.id, 'op-1')).resolves.toEqual({
      job_id: 'job-1',
      status: 'completed',
    });
    database.close();
  });

  it('conserva las IPs publicadas en lista y detalle de instancias', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'instance-ips-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (url.pathname === '/health/ready')
        return new Response(JSON.stringify({ status: 'ready' }));
      if (url.pathname === '/v1/plans') return Response.json({ plans: [] });
      if (url.pathname === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (url.pathname === '/v1/instances')
        return new Response(
          JSON.stringify([
            { instance_id: 'instance-1', ip_addresses: ['192.0.2.8'], root_password: 'redact-me' },
          ]),
        );
      if (url.pathname === '/v1/instances/instance-1')
        return new Response(
          JSON.stringify({
            instance_id: 'instance-1',
            ip_addresses: ['192.0.2.8'],
            network_observation: { observed_at: '2026-11-20T09:00:00Z' },
            root_password: 'redact-me',
          }),
        );
      return new Response('{}', { status: 404 });
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );

    const list = await listInstances(database, serverConfig, connection.id, '?limit=20&offset=0');
    const detail = await getInstance(database, serverConfig, connection.id, 'instance-1');
    expect(list.items[0]).toMatchObject({ ip_addresses: ['192.0.2.8'] });
    expect(detail).toMatchObject({ ip_addresses: ['192.0.2.8'] });
    expect(JSON.stringify({ list, detail })).not.toContain('redact-me');
    database.close();
  });

  it('consume catálogo y recursos de aplicaciones, y elimina secretos de respuestas', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'services-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const calls: Array<{ path: string; body?: string; headers?: unknown }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      calls.push({
        path: url.pathname,
        body: typeof init?.body === 'string' ? init.body : undefined,
        headers: init?.headers,
      });
      if (url.pathname === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (url.pathname === '/health/ready')
        return new Response(JSON.stringify({ status: 'ready' }));
      if (url.pathname === '/v1/plans') return Response.json({ plans: [] });
      if (url.pathname === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant' }));
      if (url.pathname === '/v1/applications')
        return new Response(
          JSON.stringify([
            { application_id: 'nextcloud', enabled: true, supported_image_ids: ['ubuntu-2404'] },
            {
              application_id: 'hermes',
              enabled: true,
              supported_image_ids: ['ubuntu-2404'],
              agent_bootstrap: {
                options: [{ provider: 'openai-compatible', auth_mode: 'api_key' }],
              },
            },
          ]),
        );
      if (url.pathname === '/v1/service-instances/agent-fixture')
        return Response.json({ application_id: 'hermes' });
      if (url.pathname === '/v1/service-instances/agent-fixture/provisioning')
        return Response.json({ phase: 'action_required', provider_api_key: 'do-not-return' });
      if (
        url.pathname === '/v1/service-instances/agent-fixture/reauthenticate' ||
        url.pathname === '/v1/service-instances/agent-fixture/connections'
      )
        return Response.json({ job_id: 'agent-job' }, { status: 202 });
      if (url.pathname === '/v1/service-instances') {
        if (init?.method === 'POST') {
          const posted = JSON.parse(String(init.body ?? '{}'));
          const key = posted.secrets?.provider_api_key;
          if (posted.instance.name === 'agent-rejected')
            return Response.json({ detail: 'rejected echoed credential: ' + key }, { status: 422 });
          return Response.json(
            {
              service_id: 'service-1',
              status: 'queued',
              api_key: 'redact-me',
              ...(key ? { hint: 'upstream echoed ' + key } : {}),
            },
            { status: 202 },
          );
        }
        return new Response(
          JSON.stringify({ services: [{ service_id: 'service-1', status: 'installing' }] }),
        );
      }
      if (url.pathname === '/v1/service-workers')
        return new Response(
          JSON.stringify({
            max_concurrent: 2,
            workers: [{ worker_id: 'service-worker-1', status: 'idle' }],
          }),
        );
      return new Response('{}');
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    expect(await listApplications(database, serverConfig, connection.id)).toMatchObject([
      { application_id: 'nextcloud' },
      { application_id: 'hermes' },
    ]);
    expect(
      await listServiceInstances(database, serverConfig, connection.id, '?limit=20&offset=0'),
    ).toMatchObject({ items: [{ service_id: 'service-1' }], page: { limit: 20, offset: 0 } });
    expect(await listServiceWorkers(database, serverConfig, connection.id)).toMatchObject({
      max_concurrent: 2,
      workers: [{ worker_id: 'service-worker-1' }],
    });
    const input = {
      application_id: 'nextcloud' as const,
      instance: {
        name: 'cloud-test',
        plan_id: 'kvm-1',
        image_id: 'ubuntu-2404',
        environment: 'lab' as const,
        access: { ssh_public_keys: ['ssh-ed25519 fixture'] },
        tags: [],
        start_on_create: true,
      },
      configuration: { access_mode: 'domain' as const, domain: 'cloud.example.test' },
    };
    for (const application_id of ['openclaw'] as const) {
      await expect(
        createServiceInstance(database, serverConfig, connection.id, { ...input, application_id }),
      ).rejects.toThrow('imagen elegida');
    }
    await expect(
      createServiceInstance(database, serverConfig, connection.id, {
        ...input,
        instance: { ...input.instance, image_id: 'retired-image' },
      }),
    ).rejects.toThrow('imagen elegida');
    expect(calls.filter((call) => call.path === '/v1/service-instances' && call.body)).toHaveLength(
      0,
    );
    const result = await createServiceInstance(database, serverConfig, connection.id, input);
    expect(result.status).toBe(202);
    expect(JSON.stringify(result)).not.toContain('redact-me');
    const post = calls.find((call) => call.path === '/v1/service-instances' && call.body);
    expect(JSON.parse(post?.body ?? '{}')).toEqual(input);
    expect(post?.headers).toMatchObject({ 'Idempotency-Key': expect.any(String) });
    const advanced = {
      ...input,
      application_id: 'hermes' as const,
      configuration: {
        access_mode: 'domain' as const,
        agent_bootstrap: {
          model: {
            provider: 'openai-compatible' as const,
            auth_mode: 'api_key' as const,
            model_id: 'gpt-5-nano',
            base_url: 'https://provider.example.test/v1',
            credentials_ref: 'secret:provider_api_key' as const,
          },
          agent: { display_name: 'Hermes', language: 'es', timezone: 'UTC' },
        },
      },
      publication: { mode: 'external' as const, domain: 'agent.example.test' },
      secrets: { provider_api_key: 'fixture-byok-only' },
    };
    const { connectionId, ...normalized } = serviceCreateRequestSchema.parse({
      connectionId: connection.id,
      ...advanced,
    });
    const admitted = await createServiceInstance(database, serverConfig, connectionId, normalized);
    expect(JSON.stringify(admitted)).not.toContain(advanced.secrets.provider_api_key);
    expect(admitted.status).toBe(202);
    expect(
      JSON.parse(
        calls.filter((call) => call.path === '/v1/service-instances' && call.body).at(-1)?.body ??
          '{}',
      ),
    ).toEqual(advanced);
    await expect(
      createServiceInstance(database, serverConfig, connection.id, {
        ...advanced,
        configuration: {
          ...advanced.configuration,
          agent_bootstrap: {
            ...advanced.configuration.agent_bootstrap,
            model: { ...advanced.configuration.agent_bootstrap.model, provider: 'anthropic' },
          },
        },
      }),
    ).rejects.toThrow('modo de autenticación');
    const invalid = [
      {
        ...advanced,
        secrets: {
          provider_api_key: advanced.secrets.provider_api_key,
          slack_bot_token: 'xoxb-' + 'x'.repeat(20),
        },
      },
      {
        ...advanced,
        publication: { mode: 'managed_custom', subdomain: 'example', use_instance_name: true },
      },
      { ...advanced, configuration: { ...advanced.configuration, unknown_option: true } },
      { ...advanced, router_reference: randomUUID() },
      { ...advanced, secrets: {} },
    ];
    for (const payload of invalid) {
      expect(serviceCreateRequestSchema.safeParse({ connectionId, ...payload }).success).toBe(
        false,
      );
    }
    await expect(
      createServiceInstance(database, serverConfig, connectionId, {
        ...normalized,
        instance: { ...normalized.instance, name: 'agent-rejected' },
      }),
    ).rejects.toMatchObject({ status: 422, body: null });
    const connections = agentConnectionsSchema.parse({
      channels: [{ id: 'telegram', allowed_users: ['123'] }],
      secrets: { telegram_bot_token: '12345:' + 'x'.repeat(24) },
    });
    const reauth = agentReauthenticationSchema.parse({ mode: 'subscription' });
    expect(
      agentConnectionsSchema.safeParse({ ...connections, remove_channels: ['telegram'] }).success,
    ).toBe(false);
    expect(
      agentReauthenticationSchema.safeParse({ ...reauth, provider_api_key: 'fixture-byok-only' })
        .success,
    ).toBe(false);
    expect(
      await configureAgent(database, serverConfig, connectionId, 'agent-fixture', {
        action: 'reauthenticate',
        input: reauth,
      }),
    ).toMatchObject({ status: 202 });
    expect(
      await configureAgent(database, serverConfig, connectionId, 'agent-fixture', {
        action: 'connections',
        input: connections,
      }),
    ).toMatchObject({ status: 202 });
    expect(
      await getServiceProvisioning(database, serverConfig, connectionId, 'agent-fixture'),
    ).toEqual({ phase: 'action_required' });
    database.close();
  });

  it('normaliza planes e imágenes con las dos formas publicadas', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const first = createConnection(database, keyring, {
      name: 'fixture-one',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token-one',
    });
    const second = createConnection(database, keyring, {
      name: 'fixture-two',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token-two',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (path === '/v1/plans')
        return new Response(JSON.stringify({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] }));
      if (path === '/v1/images')
        return new Response(JSON.stringify([{ image_id: 'ubuntu-2404', authorized: true }]));
      void init;
      return new Response('{}');
    });
    for (const connection of [first, second]) {
      const validation = await validateConnection(database, serverConfig, connection.id);
      expect(validation.ok).toBe(true);
      expect(
        activateConnection(
          database,
          connection.id,
          {
            action: 'activate',
            confirmSingleTenant: true,
          },
          true,
        ),
      ).toMatchObject({ connection: { active: true, mode: 'LIVE' } });
    }
    const [plan] = await listPlans(database, serverConfig, first.id);
    const [image] = await listImages(database, serverConfig, second.id);
    expect(plan?.plan_id).toBe('kvm-1');
    expect(image?.image_id).toBe('ubuntu-2404');
    expect(fetchMock).toHaveBeenCalled();
    expect(
      database.prepare('SELECT COUNT(*) AS count FROM connections WHERE active = 1').get(),
    ).toMatchObject({ count: 2 });
    database.close();
  });

  it('envía las credenciales de acceso solicitadas con una idempotency key', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans')
        return new Response(JSON.stringify({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] }));
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      expect(path).toBe('/v1/instances');
      const body = JSON.parse(String(init?.body)) as {
        access: { root_password: string; ssh_public_keys: string[] };
      };
      expect(body).toMatchObject({
        environment: 'lab',
        plan_id: 'kvm-1',
        image_id: 'ubuntu-2404',
        network_profile: 'lab_dhcp',
      });
      expect(body.access).toEqual({
        root_password: 'Acceso-Temporal-Seguro',
        ssh_public_keys: ['ssh-ed25519 AAAATEST clave-operacion'],
      });
      expect(init?.headers).toMatchObject({ 'Idempotency-Key': expect.any(String) });
      return new Response(
        JSON.stringify({
          status: 'queued',
          operation_id: 'operation',
          root_password: 'must-not-leave-bff',
          nested: { access_token: 'must-not-leave-bff' },
        }),
        {
          status: 202,
        },
      );
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const result = await provisionInstance(database, serverConfig, {
      connectionId: connection.id,
      name: 'iacoc-v2-smoke',
      planId: 'kvm-1',
      imageId: 'ubuntu-2404',
      networkProfile: 'lab_dhcp',
      rootPassword: 'Acceso-Temporal-Seguro',
      sshPublicKey: 'ssh-ed25519 AAAATEST clave-operacion',
      startOnCreate: true,
    });
    expect(result.status).toBe(202);
    expect(result.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.result).toEqual({
      status: 'queued',
      operation_id: 'operation',
      nested: {},
    });
    expect(database.prepare('SELECT COUNT(*) AS count FROM connections').get()).toMatchObject({
      count: 1,
    });
    database.close();
  });

  it('envía cada acción de energía publicada con idempotencia y sin cuerpo', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'energy-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const path = new URL(String(url)).pathname;
      const response =
        path === '/health/live'
          ? { status: 'alive' }
          : path === '/health/ready'
            ? { status: 'ready' }
            : path === '/v1/plans'
              ? { plans: [] }
              : {};
      return new Response(JSON.stringify(response), {
        status: path.includes('/power/') ? 202 : 200,
      });
    });
    expect((await validateConnection(database, serverConfig, connection.id)).ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    for (const action of ['start', 'shutdown', 'reboot'] as const) {
      const result = await changeInstancePower(
        database,
        serverConfig,
        connection.id,
        'instance',
        action,
      );
      expect(result.status).toBe(202);
      expect(fetchMock).toHaveBeenLastCalledWith(
        new URL('https://fixture.invalid/v1/instances/instance/power/' + action),
        expect.objectContaining({
          method: 'POST',
          body: undefined,
          headers: expect.objectContaining({ 'Idempotency-Key': result.idempotencyKey }),
        }),
      );
    }
    database.close();
  });

  it('expone los workers publicados y no los convierte en métricas inventadas', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'workers-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const workers = Array.from({ length: 6 }, (_, index) => ({
      worker_id: 'worker-' + (index + 1),
      status: 'idle',
      liveness: 'healthy',
      last_heartbeat: '2026-10-31T00:00:00.000Z',
    }));
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans')
        return new Response(JSON.stringify({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] }));
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ active_operations: 0, queue_depth: 0 }));
      if (path === '/v1/workers') return new Response(JSON.stringify({ workers }));
      return new Response('{}');
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const result = await listWorkers(database, serverConfig, connection.id);
    expect(result.source).toBe('workers');
    expect(result.items).toHaveLength(6);
    expect(result.items[0]).toMatchObject({ worker_id: 'worker-1', liveness: 'healthy' });
    database.close();
  });

  it('no convierte operaciones históricas en workers publicados', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'historical-workers-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans')
        return new Response(JSON.stringify({ plans: [{ plan_id: 'kvm-1', vcpus: 1 }] }));
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ active_operations: 0, queue_depth: 0 }));
      if (path === '/v1/workers')
        return new Response(JSON.stringify({ detail: 'not published' }), { status: 404 });
      if (path === '/v1/operations')
        return new Response(
          JSON.stringify({
            items: [
              {
                operation_id: 'operation-1',
                worker_id: 'worker-observed',
                command: 'instance.network.discover',
                status: 'completed',
              },
            ],
          }),
        );
      return new Response('{}');
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const result = await listWorkers(database, serverConfig, connection.id);
    expect(result).toMatchObject({ source: 'not-published', available: false, items: [] });
    database.close();
  });
});
