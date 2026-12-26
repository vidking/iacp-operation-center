import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readServerConfig } from '@iacoc/config';
import {
  serviceCreateRequestSchema,
  publishedServiceManagement,
  agentConnectionsSchema,
  agentReauthenticationSchema,
} from '@iacoc/contracts';
import { activateConnection, createConnection, validateConnection } from './connections';
import { openDatabase } from './db';
import {
  createServiceInstance,
  retrieveServiceCredentials,
  credentialsWereClaimed,
  discoverProviderModels,
  configureAgent,
  getServiceProvisioning,
  getInstance,
  getOperation,
  changeInstancePower,
  listEnvironments,
  listApplications,
  listImages,
  listInstances,
  listPlans,
  listServiceInstances,
  listServiceWorkers,
  listWorkers,
  provisionInstance,
  getInstanceNetwork,
  isIacpCleanupCandidate,
  listIncidents,
  listEvents,
  getApiExplorerDocument,
  executeApiExplorerRead,
  reconcileInstanceDns,
  createTestCampaign,
  getTestCampaign,
  heartbeatTestCampaign,
  finishTestCampaign,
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
  it('recupera únicamente los campos de credenciales publicados para la entrega del servicio', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'credentials-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const snapshot = JSON.parse(
      readFileSync(
        new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_RC26.json', import.meta.url),
        'utf8',
      ),
    );
    const calls: Array<{ path: string; method: string; idempotencyKey: string | null }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      calls.push({
        path: url.pathname,
        method: init?.method ?? 'GET',
        idempotencyKey: new Headers(init?.headers).get('Idempotency-Key'),
      });
      if (url.pathname === '/health/live') return Response.json({ status: 'live' });
      if (url.pathname === '/health/ready') return Response.json({ status: 'ready' });
      if (url.pathname === '/v1/observability')
        return Response.json({ tenant_id: 'fixture-tenant', dependencies: { api: 'healthy' } });
      if (url.pathname === '/openapi.json') return Response.json(snapshot);
      if (url.pathname === '/v1/service-instances/service-fixture')
        return Response.json({
          service_id: 'service-fixture',
          application_id: 'hermes',
          status: 'awaiting_customer',
          credentials_available: true,
          credentials_recovery_possible: false,
        });
      if (url.pathname === '/v1/provisioning-catalog')
        return Response.json({
          version: 1,
          applications: [
            {
              application_id: 'hermes',
              delivery_schema: {
                method: 'POST',
                path: '/v1/service-instances/{service_id}/credentials',
                idempotency_key_required: true,
                receipt_field: 'credential_receipt',
                web_fields: ['access_url', 'web_username', 'web_password', 'gateway_token'],
              },
            },
          ],
        });
      if (url.pathname === '/v1/service-instances/service-fixture/credentials') {
        expect(init?.method).toBe('POST');
        return Response.json({
          access_url: 'https://agent.example.test/',
          web_username: 'admin-fixture',
          web_password: 'web-password-fixture',
          gateway_token: 'gateway-token-fixture',
          credential_receipt: 'credential-receipt-fixture-1234',
          provider_api_key: 'must-not-be-forwarded',
          unrelated_debug_value: 'must-not-be-forwarded',
        });
      }
      throw new Error('Unexpected IACP request: ' + url.pathname);
    });

    const now = new Date().toISOString();
    database
      .prepare(
        "UPDATE connections SET status='active', scope_confirmed=1, mode='LIVE', active=1, tenant_id='fixture-tenant', tenant_published=1, last_validation_at=?, evidence_at=?, contract_fingerprint='fixture-contract' WHERE id=?",
      )
      .run(now, now, connection.id);
    const key = randomUUID();
    const response = await retrieveServiceCredentials(
      database,
      serverConfig,
      connection.id,
      'service-fixture',
      key,
    );
    expect(response).toEqual({
      serviceId: 'service-fixture',
      applicationId: 'hermes',
      fields: {
        access_url: 'https://agent.example.test/',
        web_username: 'admin-fixture',
        web_password: 'web-password-fixture',
        gateway_token: 'gateway-token-fixture',
      },
      receipt: 'credential-receipt-fixture-1234',
    });
    expect(calls).toContainEqual({
      path: '/v1/service-instances/service-fixture/credentials',
      method: 'POST',
      idempotencyKey: key,
    });
    expect(JSON.stringify(response.fields)).not.toContain('must-not-be-forwarded');
    database.close();
  });

  it('reconoce la recogida aunque IACP siga publicando las credenciales disponibles', () => {
    expect(
      credentialsWereClaimed({ credentials_retrieved: true, credentials_available: true }),
    ).toBe(true);
    expect(credentialsWereClaimed({ credentials_available: false })).toBe(true);
    expect(
      credentialsWereClaimed({ credentials_retrieved: false, credentials_available: true }),
    ).toBe(false);
    expect(credentialsWereClaimed({})).toBe(false);
  });

  it('solo reconoce los candidatos de cleanup sin energía que IACP admite', () => {
    expect(isIacpCleanupCandidate({ status: 'failed', vmid: null })).toBe(true);
    expect(isIacpCleanupCandidate({ status: 'uncertain', vmid: null })).toBe(true);
    expect(isIacpCleanupCandidate({ status: 'planned', vmid: 40001 })).toBe(true);
    expect(isIacpCleanupCandidate({ status: 'pending', vmid: null })).toBe(false);
    expect(isIacpCleanupCandidate({ status: 'failed', vmid: 40002 })).toBe(false);
    expect(isIacpCleanupCandidate({ status: 'failed' })).toBe(false);
  });

  it('explora el OpenAPI conectado y permite únicamente lecturas GET publicadas', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'api-explorer-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const calls: string[] = [];
    const ownerContract = JSON.parse(
      readFileSync(
        new URL(
          '../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_OWNER_ADMIN.json',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input));
      calls.push(url.pathname + url.search);
      if (url.pathname === '/health/live') return Response.json({ status: 'live' });
      if (url.pathname === '/health/ready') return Response.json({ status: 'ready' });
      if (url.pathname === '/v1/observability')
        return Response.json({ tenant_id: 'fixture-tenant', dependencies: { api: 'healthy' } });
      if (url.pathname === '/openapi.json')
        return Response.json({
          openapi: '3.1.0',
          info: { title: 'IACP fixture', version: 'test' },
          paths: {
            '/v1/application-schemas': ownerContract.paths['/v1/application-schemas'],
            '/v1/service-instances/{service_id}/tls-ca':
              ownerContract.paths['/v1/service-instances/{service_id}/tls-ca'],
            '/v1/service-instances': ownerContract.paths['/v1/service-instances'],
            '/v1/plans': {
              get: {
                operationId: 'listPlans',
                parameters: [
                  { name: 'limit', in: 'query', schema: { type: 'integer' } },
                  { name: 'api_key', in: 'query', schema: { type: 'string' } },
                ],
              },
            },
            '/v1/service-jobs/{job_id}/device-login': {
              get: {
                operationId: 'getServiceDeviceLogin',
                parameters: [{ name: 'job_id', in: 'path', required: true }],
              },
            },
          },
          components: {
            schemas: {
              ServiceCreateRequest: ownerContract.components.schemas.ServiceCreateRequest,
              ManagementConfiguration: ownerContract.components.schemas.ManagementConfiguration,
              Credentials: {
                properties: {
                  provider_api_key: {
                    type: 'string',
                    default: 'schema-secret-sentinel',
                    example: 'schema-example-secret-sentinel',
                  },
                },
              },
            },
          },
        });
      if (url.pathname === '/v1/application-schemas')
        return Response.json({ items: [{ application_id: 'n8n' }] });
      if (url.pathname === '/v1/plans')
        return Response.json({ plans: [{ plan_id: 'kvm-1', bearer: 'response-secret' }] });
      if (url.pathname === '/v1/service-jobs/job-1/device-login')
        return Response.json({ device_code: 'device-code-secret', user_code: 'IA-BCDE' });
      return Response.json({}, { status: 404 });
    });

    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const document = await getApiExplorerDocument(database, serverConfig, connection.id);
    expect(publishedServiceManagement(document).ownerAdministrationDefault).toBe(true);
    expect(document.paths).toMatchObject({
      '/v1/application-schemas': { get: { 'x-iacoc-explorer-read': true } },
      '/v1/service-instances/{service_id}/tls-ca': { get: { 'x-iacoc-explorer-read': false } },
    });
    expect(
      (
        await executeApiExplorerRead(database, serverConfig, {
          connectionId: connection.id,
          operationId: 'application_schemas_v1_application_schemas_get',
          pathParams: {},
          queryParams: {},
        })
      ).result,
    ).toEqual({ items: [{ application_id: 'n8n' }] });
    expect(document.info).toMatchObject({ title: 'IACP fixture', version: 'test' });
    expect(JSON.stringify(document)).not.toContain('schema-secret-sentinel');
    expect(JSON.stringify(document)).not.toContain('schema-example-secret-sentinel');
    const result = await executeApiExplorerRead(database, serverConfig, {
      connectionId: connection.id,
      operationId: 'listPlans',
      pathParams: {},
      queryParams: { limit: '10' },
    });
    expect(result.status).toBe(200);
    expect(result.result).toEqual({ plans: [{ plan_id: 'kvm-1' }] });
    expect(calls).toContain('/v1/plans?limit=10');
    const deviceLogin = await executeApiExplorerRead(database, serverConfig, {
      connectionId: connection.id,
      operationId: 'getServiceDeviceLogin',
      pathParams: { job_id: 'job-1' },
      queryParams: {},
    });
    expect(deviceLogin.result).toEqual({ user_code: 'IA-BCDE' });
    expect(calls).toContain('/v1/service-jobs/job-1/device-login');
    await expect(
      executeApiExplorerRead(database, serverConfig, {
        connectionId: connection.id,
        operationId: 'listPlans',
        pathParams: {},
        queryParams: { api_key: 'must-not-enter-url' },
      }),
    ).rejects.toThrow('parámetro de consulta');
    await expect(
      executeApiExplorerRead(database, serverConfig, {
        connectionId: connection.id,
        operationId: 'createInstance',
        pathParams: {},
        queryParams: {},
      }),
    ).rejects.toThrow('no existe en el OpenAPI');
    database.close();
  });

  it('reconcilia DNS por la ruta declarada y no agrega headers de idempotencia no publicados', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'dns-reconcile-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const requests: Array<{ path: string; method: string; headers: Headers; body: unknown }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = new URL(String(input));
      requests.push({
        path: url.pathname,
        method: String(init?.method ?? 'GET'),
        headers: new Headers(init?.headers),
        body: init?.body,
      });
      if (url.pathname === '/health/live') return Response.json({ status: 'live' });
      if (url.pathname === '/health/ready') return Response.json({ status: 'ready' });
      if (url.pathname === '/v1/plans') return Response.json({ plans: [] });
      if (url.pathname === '/v1/observability') return Response.json({ tenant_id: 'tenant' });
      if (url.pathname === '/v1/instances/instance-dns/dns/reconcile')
        return Response.json({ status: 'completed' });
      return Response.json({}, { status: 404 });
    });

    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    requests.length = 0;
    await expect(
      reconcileInstanceDns(database, serverConfig, connection.id, 'instance-dns'),
    ).resolves.toMatchObject({ status: 200, result: { status: 'completed' } });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      path: '/v1/instances/instance-dns/dns/reconcile',
      method: 'POST',
      body: undefined,
    });
    expect(requests[0]?.headers.has('idempotency-key')).toBe(false);
    database.close();
  });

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
      if (url.pathname === '/v1/environments')
        return Response.json({
          default_environment: 'lab',
          environments: [{ environment: 'lab', label: 'Laboratorio' }],
        });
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
      if (url.pathname === '/v1/environments')
        return Response.json({
          default_environment: 'lab',
          environments: [{ environment: 'lab', label: 'Laboratorio' }],
        });
      if (url.pathname === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant' }));
      if (url.pathname === '/v1/provisioning-catalog')
        return new Response(
          JSON.stringify({
            version: 1,
            applications: [
              {
                application_id: 'nextcloud',
                enabled: true,
                images: ['ubuntu-2404'],
                plans: ['kvm-1'],
                network_profiles: ['lab_dhcp'],
              },
              {
                application_id: 'hermes',
                enabled: true,
                images: ['ubuntu-2404'],
                plans: ['kvm-1'],
                network_profiles: ['prod_static'],
                auth_modes: [
                  { id: 'api_key', enabled: true },
                  { id: 'later', enabled: true, label: 'Lo haré después' },
                ],
                providers: [
                  {
                    provider_id: 'openai-compatible',
                    api_provider_id: 'openai-compatible',
                    enabled: true,
                    auth_modes: ['api_key'],
                  },
                ],
                input_schema: {
                  properties: {
                    provider_api_key: { type: 'string', default: 'catalog-secret-sentinel' },
                  },
                },
              },
            ],
          }),
        );
      if (url.pathname === '/v1/agent-providers/models') {
        const request = JSON.parse(String(init?.body));
        if (request.provider_api_key === 'rejected-test-credential')
          return Response.json(
            {
              detail: {
                code: 'SERVICE_AGENT_PROVIDER_CREDENTIAL_REJECTED',
                message: request.provider_api_key,
              },
            },
            { status: 422 },
          );
        return Response.json({
          provider: request.provider,
          verified: true,
          available_models: [
            'vendor/model',
            request.provider_api_key,
            'fixture-token',
            'vendor/model',
          ],
          recommended_models: ['vendor/model'],
        });
      }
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
    expect(await listApplications(database, serverConfig, connection.id)).toMatchObject({
      version: 1,
      applications: [
        { application_id: 'nextcloud' },
        {
          application_id: 'hermes',
          input_schema: { properties: { provider_api_key: { type: 'string' } } },
        },
      ],
    });
    expect(
      JSON.stringify(await listApplications(database, serverConfig, connection.id)),
    ).not.toContain('catalog-secret-sentinel');
    expect(await listEnvironments(database, serverConfig, connection.id)).toMatchObject({
      default_environment: 'lab',
      environments: [{ environment: 'lab', label: 'Laboratorio' }],
    });
    expect(
      await listServiceInstances(database, serverConfig, connection.id, '?limit=20&offset=0'),
    ).toMatchObject({ items: [{ service_id: 'service-1' }], page: { limit: 20, offset: 0 } });
    expect(await listServiceWorkers(database, serverConfig, connection.id)).toMatchObject({
      max_concurrent: 2,
      workers: [{ worker_id: 'service-worker-1' }],
    });
    const discovery = {
      connectionId: connection.id,
      applicationId: 'hermes',
      provider: 'openai-compatible',
      apiKey: 'valid-test-credential',
      baseUrl: 'https://provider.example/v1',
    };
    expect(await discoverProviderModels(database, serverConfig, discovery)).toEqual({
      verified: true,
      models: ['vendor/model'],
      recommended: ['vendor/model'],
    });
    expect(
      JSON.parse(calls.find((call) => call.path === '/v1/agent-providers/models')?.body ?? '{}'),
    ).toEqual({
      provider: discovery.provider,
      provider_api_key: discovery.apiKey,
      base_url: discovery.baseUrl,
    });
    await expect(
      discoverProviderModels(database, serverConfig, {
        ...discovery,
        apiKey: 'rejected-test-credential',
      }),
    ).rejects.toMatchObject({ body: { detail: 'PROVIDER_CREDENTIAL_REJECTED' } });
    await expect(
      discoverProviderModels(database, serverConfig, {
        ...discovery,
        provider: 'unauthorized',
      }),
    ).rejects.toMatchObject({ body: { detail: 'PROVIDER_NOT_AVAILABLE' } });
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
    const intentKey = '9db06f89-57b1-4eac-8bd9-ade6ebff6ed1';
    const result = await createServiceInstance(
      database,
      serverConfig,
      connection.id,
      input,
      intentKey,
      '123456789',
    );
    expect(result.status).toBe(202);
    expect(JSON.stringify(result)).not.toContain('redact-me');
    const post = calls.find((call) => call.path === '/v1/service-instances' && call.body);
    expect(JSON.parse(post?.body ?? '{}')).toEqual(input);
    expect(post?.headers).toMatchObject({
      'Idempotency-Key': intentKey,
      'X-IACP-Test-Campaign': '123456789',
    });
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
    // «Lo haré después»: el catálogo lo publica como objeto y no exige proveedor ni clave.
    const deferred = serviceCreateRequestSchema.parse({
      connectionId: connection.id,
      ...advanced,
      configuration: {
        ...advanced.configuration,
        agent_bootstrap: {
          model: { auth_mode: 'later' },
          agent: advanced.configuration.agent_bootstrap.agent,
        },
      },
      secrets: undefined,
    });
    const { connectionId: deferredConnection, ...deferredInput } = deferred;
    await expect(
      createServiceInstance(database, serverConfig, deferredConnection, deferredInput),
    ).resolves.toMatchObject({ status: 202 });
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

  it('recorre la paginación real de operaciones, eventos e instancias fallidas', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'incident-pagination',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
      kind: 'controlplane-v2',
    });
    const oldOperations = Array.from({ length: 100 }, (_, index) => ({
      operation_id: `operation-${index}`,
      instance_id: 'old-instance',
      kind: 'instance.create',
      status: index === 0 ? 'failed' : 'completed',
      created_at: '2026-10-01T10:00:00.000Z',
    }));
    const oldEvents = Array.from({ length: 500 }, (_, index) => ({
      event_id: index + 1,
      operation_id: 'old-operation',
      instance_id: 'old-instance',
      status: 'completed',
      occurred_at: '2026-10-01T10:00:00.000Z',
    }));
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (url.pathname === '/health/ready')
        return new Response(JSON.stringify({ status: 'ready' }));
      if (url.pathname === '/v1/plans') return Response.json({ plans: [] });
      if (url.pathname === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (url.pathname === '/v1/operations') {
        const offset = Number(url.searchParams.get('offset') ?? 0);
        const page =
          offset === 0
            ? oldOperations
            : offset === 100
              ? [
                  {
                    operation_id: 'current-operation',
                    instance_id: 'current-instance',
                    kind: 'instance.create',
                    status: 'failed',
                    error_code: 'PROVISIONING_FAILED',
                    error_message: 'La intención de laboratorio falló.',
                    created_at: '2026-11-02T12:00:00.000Z',
                  },
                ]
              : [];
        return new Response(JSON.stringify(page));
      }
      if (url.pathname === '/v1/events') {
        const after = Number(url.searchParams.get('after') ?? 0);
        const page =
          after === 0
            ? oldEvents
            : after === 500
              ? [
                  {
                    event_id: 501,
                    operation_id: 'current-event-operation',
                    instance_id: 'current-event-instance',
                    status: 'failed',
                    code: 'PROVISIONING_FAILED',
                    actor: 'worker:provisioning',
                    occurred_at: '2026-11-02T12:04:00.000Z',
                  },
                ]
              : [];
        return new Response(
          JSON.stringify({ events: page, next_after: page.at(-1)?.event_id ?? after }),
        );
      }
      if (url.pathname === '/v1/instances') {
        return new Response(
          JSON.stringify({
            instances: [
              {
                instance_id: 'failed-instance',
                name: 'provisioning-failed-vm',
                status: 'failed',
                error_message: 'No completó el aprovisionamiento.',
                created_at: '2026-11-02T12:05:00.000Z',
              },
            ],
          }),
        );
      }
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

    const incidents = await listIncidents(
      database,
      serverConfig,
      connection.id,
      '?limit=100&offset=0&sort=desc&refresh=test-refresh-1',
    );

    expect(incidents.slice(0, 3).map((incident) => incident.incidentId)).toEqual([
      'failed-instance',
      '501',
      'current-operation',
    ]);
    expect(incidents.some((incident) => incident.incidentId === 'operation-0')).toBe(true);
    await expect(
      listEvents(
        database,
        serverConfig,
        connection.id,
        '?limit=1&offset=0&sort=desc&refresh=test-refresh-1',
      ),
    ).resolves.toMatchObject([{ event_id: 501, actor: 'worker:provisioning' }]);
    expect(
      fetchMock.mock.calls
        .filter(([input]) => new URL(String(input)).pathname === '/v1/operations')
        .map(([input]) => new URL(String(input)).searchParams.get('offset')),
    ).toEqual(['0', '100']);
    expect(
      fetchMock.mock.calls
        .filter(([input]) => new URL(String(input)).pathname === '/v1/events')
        .map(([input]) => new URL(String(input)).searchParams.get('after')),
    ).toEqual(['0', '500', '501']);
    expect(
      fetchMock.mock.calls.some(([input]) => {
        const url = new URL(String(input));
        return url.pathname === '/v1/instances' && url.searchParams.get('status') === 'failed';
      }),
    ).toBe(true);
    database.close();
  });

  it('consume el inventario de producción y desarrollo con el mismo flujo', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const productionConnection = createConnection(database, keyring, {
      name: 'production-inventory',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token-production',
      kind: 'controlplane',
    });
    const developmentConnection = createConnection(database, keyring, {
      name: 'development-inventory',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token-development',
      kind: 'controlplane-v2',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (url.pathname === '/health/ready')
        return new Response(JSON.stringify({ status: 'ready' }));
      if (url.pathname === '/v1/plans') return Response.json({ plans: [] });
      if (url.pathname === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (url.pathname === '/v1/instances') {
        return new Response(
          JSON.stringify({
            instances: [
              { instance_id: 'shared-instance', name: 'shared-instance', status: 'ready' },
            ],
            total: 1,
            limit: 100,
            offset: 0,
          }),
        );
      }
      return new Response('{}');
    });
    for (const connection of [productionConnection, developmentConnection]) {
      const validation = await validateConnection(database, serverConfig, connection.id);
      expect(validation.ok).toBe(true);
      expect(
        activateConnection(
          database,
          connection.id,
          { action: 'activate', confirmSingleTenant: true },
          true,
        ),
      ).toMatchObject({ connection: { active: true, mode: 'LIVE' } });
    }
    await expect(
      listInstances(database, serverConfig, productionConnection.id, '?limit=100'),
    ).resolves.toMatchObject({
      items: [{ instance_id: 'shared-instance', name: 'shared-instance', status: 'ready' }],
      page: { total: 1 },
    });
    await expect(
      listInstances(database, serverConfig, developmentConnection.id, '?limit=100'),
    ).resolves.toMatchObject({
      items: [{ instance_id: 'shared-instance', name: 'shared-instance', status: 'ready' }],
      page: { total: 1 },
    });
    expect(
      fetchMock.mock.calls.filter(([input]) => {
        const url = new URL(String(input));
        return url.pathname === '/v1/instances';
      }),
    ).toHaveLength(2);
    expect(
      fetchMock.mock.calls
        .filter(([input]) => new URL(String(input)).pathname === '/v1/instances')
        .every(([input]) => new URL(String(input)).searchParams.get('include_deleted') === 'false'),
    ).toBe(true);
    await listInstances(
      database,
      serverConfig,
      productionConnection.id,
      '?limit=100&include_deleted=true',
    );
    const lastInstanceRequest = fetchMock.mock.calls
      .filter(([input]) => new URL(String(input)).pathname === '/v1/instances')
      .at(-1);
    expect(lastInstanceRequest).toBeDefined();
    expect(new URL(String(lastInstanceRequest?.[0])).searchParams.get('include_deleted')).toBe(
      'true',
    );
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
        return new Response(
          JSON.stringify([
            {
              image_id: 'ubuntu-2404',
              display_name: 'Ubuntu 24.04 LTS Noble Numbat',
              authorized: true,
            },
          ]),
        );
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
    expect(image).toMatchObject({
      image_id: 'ubuntu-2404',
      display_name: 'Ubuntu 24.04 LTS Noble Numbat',
    });
    expect(fetchMock).toHaveBeenCalled();
    expect(
      database.prepare('SELECT COUNT(*) AS count FROM connections WHERE active = 1').get(),
    ).toMatchObject({ count: 2 });
    database.close();
  });

  it('consulta la red de la API de producción con su conexión independiente', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'network-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
      kind: 'controlplane',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (path === '/v1/instances/network-instance/network')
        return new Response(
          JSON.stringify({
            instance_id: 'network-instance',
            observed_ipv4: ['192.0.2.10'],
            source: 'guest_agent',
            status: 'observed',
            network_mode: 'dhcp',
            network_profile: 'lab_dhcp',
            network_observation: { guest_ready: true },
            node: 'mng01',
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
    await expect(
      getInstanceNetwork(database, serverConfig, connection.id, 'network-instance'),
    ).resolves.toMatchObject({
      instance_id: 'network-instance',
      status: 'published',
      ip_addresses: ['192.0.2.10'],
      observed_ipv4: ['192.0.2.10'],
      source: 'guest_agent',
      remote_status: 'observed',
      network_mode: 'dhcp',
      network_profile: 'lab_dhcp',
      network_observation: { guest_ready: true },
      network_allocation: null,
      node: 'mng01',
    });
    expect(
      fetchMock.mock.calls.some(
        ([input]) => new URL(String(input)).pathname === '/v1/instances/network-instance/network',
      ),
    ).toBe(true);
    database.close();
  });

  it('consulta la red de la API de desarrollo con su conexión independiente', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'nested-network-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
      kind: 'controlplane-v2',
    });
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (path === '/v1/instances/nested-network-instance/network')
        return new Response(
          JSON.stringify({
            instance_id: 'nested-network-instance',
            observed_ipv4: ['192.0.2.22'],
            source: 'guest_agent',
            status: 'observed',
            network_profile: 'lab_dhcp',
            network_allocation: null,
            node: 'mng01',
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
    await expect(
      getInstanceNetwork(database, serverConfig, connection.id, 'nested-network-instance'),
    ).resolves.toMatchObject({
      status: 'published',
      ip_addresses: ['192.0.2.22'],
      observed_ipv4: ['192.0.2.22'],
      source: 'guest_agent',
      network_profile: 'lab_dhcp',
    });
    expect(
      fetchMock.mock.calls.some(
        ([input]) =>
          new URL(String(input)).pathname === '/v1/instances/nested-network-instance/network',
      ),
    ).toBe(true);
    database.close();
  });

  it('publica la IP asignada de una reserva estática', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'static-network-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
      kind: 'controlplane-v2',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      if (path === '/v1/instances/static-network-instance/network')
        return new Response(
          JSON.stringify({
            instance_id: 'static-network-instance',
            observed_ipv4: [],
            status: 'unavailable',
            network_allocation: {
              status: 'allocated',
              address: '192.0.2.30',
              gateway: '192.0.2.1',
            },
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
    await expect(
      getInstanceNetwork(database, serverConfig, connection.id, 'static-network-instance'),
    ).resolves.toMatchObject({
      status: 'published',
      ip_addresses: ['192.0.2.30'],
      network_allocation: { status: 'allocated', address: '192.0.2.30' },
    });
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
      kind: 'controlplane',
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
      expect(init?.headers).toMatchObject({
        'Idempotency-Key': '123e4567-e89b-12d3-a456-426614174000',
      });
      expect(init?.headers).toMatchObject({ 'X-IACP-Test-Campaign': '123456789' });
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
      idempotencyKey: '123e4567-e89b-12d3-a456-426614174000',
      name: 'iacoc-v2-smoke',
      planId: 'kvm-1',
      imageId: 'ubuntu-2404',
      networkProfile: 'lab_dhcp',
      rootPassword: 'Acceso-Temporal-Seguro',
      sshPublicKey: 'ssh-ed25519 AAAATEST clave-operacion',
      startOnCreate: true,
      testCampaignRunId: '123456789',
    });
    expect(result.status).toBe(202);
    expect(result.idempotencyKey).toBe('123e4567-e89b-12d3-a456-426614174000');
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

  it('consume las cuatro rutas publicadas de test campaigns sin reintentos', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'campaign-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const calls: Array<{ path: string; method: string; body?: string; headers: Headers }> = [];
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const path = new URL(String(url)).pathname;
      const method = String(init?.method ?? 'GET');
      calls.push({
        path,
        method,
        body: typeof init?.body === 'string' ? init.body : undefined,
        headers: new Headers(init?.headers),
      });
      if (path === '/health/live') return Response.json({ status: 'alive' });
      if (path === '/health/ready') return Response.json({ status: 'ready' });
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/observability') return Response.json({ dependencies: {} });
      if (method === 'POST' && path === '/v1/test-campaigns')
        return Response.json({ run_id: '123456789', status: 'active' }, { status: 201 });
      if (method === 'GET' && path === '/v1/test-campaigns/123456789')
        return Response.json({ run_id: '123456789', status: 'active' });
      if (method === 'POST' && path.endsWith('/heartbeat'))
        return Response.json({ run_id: '123456789', heartbeat: 'accepted' });
      if (method === 'POST' && path.endsWith('/finish'))
        return Response.json({ run_id: '123456789', result: 'PASS' });
      throw new Error(`Unexpected test campaign request: ${method} ${path}`);
    });

    expect((await validateConnection(database, serverConfig, connection.id)).ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const input = {
      run_id: '123456789',
      duration_seconds: 300,
      cases: [{ name: 'kvm-prueba-123', application: 'kvm' as const, isolated_bootstrap: true }],
    };
    expect(await createTestCampaign(database, serverConfig, connection.id, input)).toMatchObject({
      status: 201,
      result: { run_id: '123456789', status: 'active' },
    });
    expect(await getTestCampaign(database, serverConfig, connection.id, '123456789')).toMatchObject(
      {
        status: 200,
        result: { run_id: '123456789', status: 'active' },
      },
    );
    await heartbeatTestCampaign(database, serverConfig, connection.id, '123456789');
    await finishTestCampaign(database, serverConfig, connection.id, '123456789', {
      result: 'PASS',
    });

    expect(calls.filter((call) => call.path.startsWith('/v1/test-campaigns'))).toMatchObject([
      { path: '/v1/test-campaigns', method: 'POST', body: JSON.stringify(input) },
      { path: '/v1/test-campaigns/123456789', method: 'GET' },
      { path: '/v1/test-campaigns/123456789/heartbeat', method: 'POST' },
      {
        path: '/v1/test-campaigns/123456789/finish',
        method: 'POST',
        body: JSON.stringify({ result: 'PASS' }),
      },
    ]);
    expect(
      calls
        .filter((call) => call.path.includes('/heartbeat') || call.path.includes('/finish'))[0]
        ?.headers.get('idempotency-key'),
    ).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(calls.length);
    database.close();
  });

  it('envía una contraseña efímera y una idempotency key sin persistirla', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
      kind: 'controlplane',
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return new Response(JSON.stringify({ status: 'live' }));
      if (path === '/health/ready') return new Response(JSON.stringify({ status: 'ready' }));
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/observability')
        return new Response(JSON.stringify({ tenant_id: 'tenant', dependencies: {} }));
      expect(path).toBe('/v1/instances');
      const body = JSON.parse(String(init?.body)) as {
        access: { root_password: string };
        network_profile?: string;
        network?: unknown;
      };
      expect(body.access.root_password.length).toBeGreaterThan(20);
      expect(body.network_profile).toBe('lab_dhcp');
      expect(body.network).toBeUndefined();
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
      networkProfile: 'lab-dhcp',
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

  it('valida cada permiso Managed contra el OpenAPI de la conexión antes de enviar el aprovisionamiento', async () => {
    const database = openDatabase(':memory:');
    const keyring = keyringFile();
    const serverConfig = config(keyring);
    const connection = createConnection(database, keyring, {
      name: 'managed-scope-fixture',
      endpoint: 'https://fixture.invalid',
      bearer: 'fixture-token',
    });
    const document = {
      paths: {
        '/v1/service-instances': {
          post: {
            requestBody: {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ServiceCreateRequest' },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          ServiceCreateRequest: {
            properties: {
              management: { anyOf: [{ $ref: '#/components/schemas/ManagementConfiguration' }] },
            },
          },
          ManagementConfiguration: {
            properties: {
              mode: { enum: ['managed', 'self_managed'] },
              scope: { items: { enum: ['restart', 'docker-management'] } },
            },
          },
        },
      },
    };
    const posted: Record<string, unknown>[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const path = new URL(String(input)).pathname;
      if (path === '/health/live') return Response.json({ status: 'live' });
      if (path === '/health/ready') return Response.json({ status: 'ready' });
      if (path === '/v1/plans') return Response.json({ plans: [] });
      if (path === '/v1/environments')
        return Response.json({ environments: [{ environment: 'lab', label: 'Laboratorio' }] });
      if (path === '/v1/observability') return Response.json({ tenant_id: 'tenant-fixture' });
      if (path === '/openapi.json') return Response.json(document);
      if (path === '/v1/provisioning-catalog')
        return Response.json({
          version: 1,
          applications: [{ application_id: 'n8n', enabled: true, images: ['ubuntu-2404'] }],
        });
      if (path === '/v1/service-instances' && init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>);
        return Response.json(
          { service_id: 'service-managed-scope', status: 'queued' },
          { status: 202 },
        );
      }
      return Response.json({}, { status: 404 });
    });
    const validation = await validateConnection(database, serverConfig, connection.id);
    expect(validation.ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const input = {
      application_id: 'n8n' as const,
      instance: {
        name: 'scope-fixture',
        plan_id: 'kvm-1',
        image_id: 'ubuntu-2404',
        environment: 'lab' as const,
        access: { ssh_public_keys: ['ssh-ed25519 fixture'] },
        tags: [],
        start_on_create: true,
      },
      configuration: { access_mode: 'domain' as const, domain: 'n8n.example.test' },
      management: { mode: 'managed' as const, scope: ['docker-management'] },
    };
    await createServiceInstance(database, serverConfig, connection.id, input);
    expect(posted[0]?.management).toEqual(input.management);
    await expect(
      createServiceInstance(database, serverConfig, connection.id, {
        ...input,
        management: { mode: 'managed', scope: ['restart', 'firewall'] },
      }),
    ).rejects.toThrow('no publica todos los permisos');
    expect(posted).toHaveLength(1);
    database.close();
  });
});
