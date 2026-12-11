import { expect, test } from '@playwright/test';

const connection = {
  id: 'dev-catalog-e2e',
  name: 'Control Plane DEV fixture',
  endpoint: 'https://dev-iac.fixture.invalid',
  kind: 'controlplane-v2',
  status: 'active',
  scopeConfirmed: true,
  mode: 'LIVE',
  active: true,
  tenantId: 'dev-tenant',
  tenantPublished: true,
  dependencies: 'published',
  credentialVersion: 1,
  contractFingerprint: 'fixture-openapi-sha',
};

const agentCatalogItem = {
  application_id: 'hermes',
  display_name: 'Hermes Agent',
  description: 'Agente de laboratorio',
  category: 'agent',
  enabled: true,
  managed_dns: true,
  access_modes: ['domain'],
  plans: ['kvm-1'],
  images: ['ubuntu-2404'],
  network_profiles: ['prod_static'],
  auth_modes: [
    { id: 'oauth', enabled: true, status: 'available' },
    { id: 'api_key', enabled: true, status: 'available' },
  ],
  providers: [
    {
      provider_id: 'openai',
      api_provider_id: 'openai',
      enabled: true,
      status: 'available',
      auth_modes: ['api_key'],
      models: ['gpt-5.4-mini'],
    },
  ],
  channels: [],
  ui_schema: {
    version: 1,
    groups: [
      {
        id: 'application',
        label: 'Configuración de la aplicación',
        fields: [
          {
            path: 'configuration.agent_bootstrap.model.auth_mode',
            type: 'select',
            label: 'Autenticación',
            enum_source: 'auth_modes',
            required: true,
          },
          {
            path: 'configuration.agent_bootstrap.model.provider',
            type: 'select',
            label: 'Proveedor',
            enum_source: 'providers',
            required: true,
          },
          {
            path: 'configuration.agent_bootstrap.model.model_id',
            type: 'text',
            label: 'Modelo',
            enum_source: 'models',
            required: true,
          },
          {
            path: 'secrets.provider_api_key',
            type: 'secret',
            label: 'Clave del proveedor',
            required: true,
            visible_if: { 'configuration.agent_bootstrap.model.auth_mode': 'api_key' },
          },
          {
            path: 'configuration.agent_bootstrap.agent.display_name',
            type: 'text',
            label: 'Nombre visible',
            required: true,
          },
          {
            path: 'configuration.agent_bootstrap.agent.language',
            type: 'text',
            label: 'Idioma',
            default: 'es-CR',
          },
          {
            path: 'configuration.agent_bootstrap.agent.timezone',
            type: 'text',
            label: 'Zona IANA',
            default: 'America/Costa_Rica',
          },
        ],
      },
      {
        id: 'publication',
        label: 'Dominio y acceso web',
        fields: [
          {
            path: 'publication.mode',
            type: 'select',
            label: 'Publicación',
            default: 'managed_auto',
            enum: [
              { value: 'managed_auto', label: 'Dominio automático' },
              { value: 'managed_custom', label: 'Subdominio propio' },
              { value: 'external', label: 'Dominio externo' },
            ],
          },
          {
            path: 'publication.use_instance_name',
            type: 'toggle',
            label: 'Usar nombre de la instancia',
            default: false,
            visible_if: { 'publication.mode': 'managed_custom' },
          },
          {
            path: 'publication.subdomain',
            type: 'text',
            label: 'Subdominio',
            required: true,
            visible_if: {
              'publication.mode': 'managed_custom',
              'publication.use_instance_name': false,
            },
          },
          {
            path: 'publication.domain',
            type: 'text',
            label: 'Dominio externo',
            required: true,
            visible_if: { 'publication.mode': 'external' },
          },
        ],
      },
    ],
  },
};

test('construye el aprovisionamiento de Hermes desde el catálogo y redacta secretos', async ({
  page,
}) => {
  await page.route('**/api/v2/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        user: { id: 'admin', username: 'admin.test', role: 'Administrador', tenant: 'dev-tenant' },
        csrfToken: 'fixture-csrf',
      },
    }),
  );
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/environments**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        default_environment: 'lab',
        environments: [{ environment: 'lab', label: 'Laboratorio' }],
      },
    }),
  );
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        catalogVersion: 1,
        items: [agentCatalogItem],
      },
    }),
  );
  await page.route('**/api/v2/plans**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [{ plan_id: 'kvm-1', vcpus: 2, memory_mb: 4096, disk_gb: 80 }],
      },
    }),
  );
  await page.route('**/api/v2/images**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          {
            image_id: 'ubuntu-2404',
            tag: 'Ubuntu 24.04',
            authorized: true,
            compatible_plans: ['kvm-1'],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v2/network-profiles**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [{ profile_id: 'prod_static', label: 'WAN administrada', enabled: true }],
      },
    }),
  );
  await page.route('**/api/v2/service-workers**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [],
        max_concurrent: 6,
        evidence: { available: true },
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [],
        page: { total: 0, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );

  const fixtureApiKey = 'fixture-never-persist-this-api-key';
  let posted: Record<string, unknown> | null = null;
  let idempotencyKey = '';
  await page.route('**/api/v2/service-instances', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    posted = route.request().postDataJSON() as Record<string, unknown>;
    idempotencyKey = route.request().headers()['idempotency-key'] ?? '';
    await route.fulfill({
      status: 202,
      json: {
        status: 202,
        idempotencyKey,
        result: { service_id: 'hermes-job-1', status: 'queued' },
      },
    });
  });

  await page.goto('/app/agents');
  await expect(page.getByRole('heading', { name: 'AI Agents' })).toBeVisible();
  await page.getByLabel('Aplicación').selectOption('hermes');
  await page.getByLabel('Nombre de instancia').fill('qa-hermes-agent');
  await page.getByLabel('Plan IACP').selectOption('kvm-1');
  await page.getByLabel('Sistema operativo').selectOption('ubuntu-2404');
  await page.getByLabel('Contraseña root inicial').fill('fixture-root-password-123');
  await page.getByLabel('Autenticación').selectOption('api_key');
  await expect(page.locator('.catalog-dynamic-fields select')).toHaveCount(3);
  await page.locator('.catalog-dynamic-fields select').nth(1).selectOption('openai');
  await page.getByLabel('Modelo').fill('gpt-5.4-mini');
  await page.getByLabel('Clave del proveedor').fill(fixtureApiKey);
  await page.getByLabel('Nombre visible').fill('Hermes QA');
  await page.getByText('Vista previa del payload y cURL').click();
  const preview = page.locator('.advanced-form-section .result-block').first();
  await expect(preview).toContainText('[REDACTADO]');
  await expect(preview).not.toContainText(fixtureApiKey);

  await page.getByRole('button', { name: 'Solicitar aplicación' }).click();
  await expect.poll(() => posted).not.toBeNull();
  const request = posted as Record<string, unknown>;
  const configuration = request.configuration as Record<string, unknown>;
  const bootstrap = configuration.agent_bootstrap as Record<string, unknown>;
  const model = bootstrap.model as Record<string, unknown>;
  const secrets = request.secrets as Record<string, unknown>;
  expect(request.application_id).toBe('hermes');
  expect(request.environment).toBeUndefined();
  expect((request.instance as Record<string, unknown>).environment).toBe('lab');
  expect(model).toMatchObject({
    auth_mode: 'api_key',
    provider: 'openai',
    model_id: 'gpt-5.4-mini',
    credentials_ref: 'secret:provider_api_key',
  });
  expect(secrets.provider_api_key).toBe(fixtureApiKey);
  expect(idempotencyKey).toMatch(/^[0-9a-f-]{36}$/i);
  await expect(page.locator('input[type="password"][value="' + fixtureApiKey + '"]')).toHaveCount(
    0,
  );
  await expect(page.getByText(fixtureApiKey, { exact: true })).toHaveCount(0);
});

test('filtra imágenes KVM por plan publicado y excluye recursos no autorizados', async ({
  page,
}) => {
  await page.route('**/api/v2/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        user: { id: 'admin', username: 'admin.test', role: 'Administrador', tenant: 'dev-tenant' },
        csrfToken: 'fixture-csrf',
      },
    }),
  );
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/environments**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        default_environment: 'lab',
        environments: [{ environment: 'lab', label: 'Laboratorio' }],
      },
    }),
  );
  await page.route('**/api/v2/plans**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          { plan_id: 'kvm-lab-small', enabled: true },
          { plan_id: 'kvm-lab-large', enabled: true },
          { plan_id: 'kvm-disabled', enabled: false },
        ],
      },
    }),
  );
  await page.route('**/api/v2/images**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          {
            image_id: 'ubuntu-lab-small',
            compatible_plans: ['kvm-lab-small'],
            authorized: true,
          },
          {
            image_id: 'debian-lab-large',
            compatible_plans: ['kvm-lab-large'],
            authorized: true,
          },
          {
            image_id: 'image-not-authorized',
            compatible_plans: ['kvm-lab-small'],
            authorized: false,
          },
        ],
      },
    }),
  );
  await page.route('**/api/v2/network-profiles**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [{ profile_id: 'lab_dhcp', label: 'LAN DHCP', enabled: true }],
      },
    }),
  );
  await page.route('**/api/v2/provisioning**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/test-campaigns?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          {
            connectionId: connection.id,
            runId: '123456789',
            submissionStatus: 'accepted',
            lastAction: 'create',
            createdAt: '2026-12-11T10:00:00.000Z',
            updatedAt: '2026-12-11T10:00:00.000Z',
            evidence: 'local-intent',
          },
        ],
        evidence: { source: 'local-intent', available: true, count: 1, reason: null },
      },
    }),
  );

  let provisionPayload: Record<string, unknown> | null = null;
  await page.route('**/api/v2/instances', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    provisionPayload = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 202,
      json: { status: 202, idempotencyKey: 'fixture-idempotency', result: { status: 'queued' } },
    });
  });

  await page.goto('/app/provisioning');
  const plan = page.getByLabel('Plan publicado');
  const image = page.getByLabel('Imagen publicada');
  await expect(plan.locator('option[value="kvm-disabled"]')).toHaveCount(0);
  await plan.selectOption('kvm-lab-small');
  await expect(image.locator('option[value="ubuntu-lab-small"]')).toHaveCount(1);
  await expect(image.locator('option[value="debian-lab-large"]')).toHaveCount(0);
  await expect(image.locator('option[value="image-not-authorized"]')).toHaveCount(0);

  await plan.selectOption('kvm-lab-large');
  await expect(image.locator('option[value="debian-lab-large"]')).toHaveCount(1);
  await expect(image.locator('option[value="ubuntu-lab-small"]')).toHaveCount(0);

  await plan.selectOption('kvm-lab-small');
  await page.getByLabel('Campaña de prueba IACP (opcional)').selectOption('123456789');
  await page.getByLabel('Nombre técnico').fill('kvm-prueba-123');
  await page.getByLabel('Contraseña root').fill('fixture-root-password');
  await page.getByRole('button', { name: 'Solicitar KVM' }).click();
  await expect.poll(() => provisionPayload).not.toBeNull();
  expect(provisionPayload).toMatchObject({
    testCampaignRunId: '123456789',
    name: 'kvm-prueba-123',
  });
});
