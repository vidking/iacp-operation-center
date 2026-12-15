import { expect, test, type Page } from '@playwright/test';

const connection = {
  id: 'dev-catalog-e2e',
  name: 'Control Plane DEV · fixture local',
  endpoint: 'https://dev-iac.fixture.invalid',
  kind: 'controlplane-v2',
  status: 'active',
  scopeConfirmed: true,
  mode: 'LIVE',
  active: true,
  tenantId: 'fixture-tenant',
  tenantPublished: true,
  dependencies: 'published',
  credentialVersion: 1,
  contractFingerprint: 'fixture-openapi-sha',
};

const connectionEnvelope = [connection];
const plans = [
  {
    plan_id: 'kvm-lab-small',
    vcpus: 2,
    memory_mb: 4096,
    disk_gb: 80,
    enabled: true,
    authorized: true,
  },
  {
    plan_id: 'kvm-lab-large',
    vcpus: 4,
    memory_mb: 8192,
    disk_gb: 160,
    enabled: true,
    authorized: true,
  },
  { plan_id: 'kvm-disabled', vcpus: 8, memory_mb: 16384, disk_gb: 320, enabled: false },
];
const images = [
  {
    image_id: 'ubuntu-2404',
    tag: 'Ubuntu 24.04 LTS',
    distribution: 'Ubuntu',
    version: '24.04',
    authorized: true,
    compatible_plans: ['kvm-lab-small'],
  },
  {
    image_id: 'debian-12',
    tag: 'Debian 12',
    distribution: 'Debian',
    version: '12',
    authorized: true,
    compatible_plans: ['kvm-lab-large'],
  },
  {
    image_id: 'rocky-9',
    tag: 'Rocky Linux 9',
    distribution: 'Rocky Linux',
    version: '9',
    authorized: true,
    compatible_plans: ['kvm-lab-small'],
  },
  {
    image_id: 'image-forbidden',
    tag: 'Not authorized',
    distribution: 'Other',
    authorized: false,
    compatible_plans: ['kvm-lab-small'],
  },
];

function application(
  id: string,
  displayName: string,
  category: string,
  schema: Record<string, unknown>,
) {
  const agent = category === 'agent';
  return {
    application_id: id,
    display_name: displayName,
    description: `${displayName} service published by the test catalog.`,
    category,
    enabled: true,
    version: 'catalog-published',
    documentation_url: `https://docs.fixture.invalid/${id}`,
    managed_dns: true,
    access_modes: ['domain'],
    plans: ['kvm-lab-small'],
    images: ['ubuntu-2404'],
    network_profiles: ['lab_dhcp'],
    auth_modes: agent
      ? [
          { id: 'oauth', label: 'OAuth subscription', enabled: true, status: 'available' },
          { id: 'api_key', label: 'API key · BYOK', enabled: true, status: 'available' },
        ]
      : [],
    providers: agent
      ? [
          {
            provider_id: 'openai',
            api_provider_id: 'openai',
            label: 'OpenAI',
            enabled: true,
            status: 'available',
            auth_modes: ['api_key'],
            models: ['gpt-5.4-mini', 'gpt-5.4', 'fixture-a', 'fixture-b', 'fixture-c', 'fixture-d'],
          },
        ]
      : [],
    channels: [],
    ui_schema: schema,
  };
}

const basicApplicationSchema = {
  version: 1,
  groups: [
    {
      id: 'application',
      label: 'Application configuration',
      fields: [
        {
          path: 'configuration.admin_email',
          type: 'text',
          label: 'Administrator email',
          required: true,
        },
        {
          path: 'configuration.timezone',
          type: 'text',
          label: 'Timezone',
          default: 'America/Costa_Rica',
        },
      ],
    },
    {
      id: 'publication',
      label: 'Domain and web publication',
      fields: [
        {
          path: 'publication.mode',
          type: 'select',
          label: 'Publication method',
          default: 'managed_auto',
          enum: [
            { value: 'managed_auto', label: 'Automatic subdomain' },
            { value: 'managed_custom', label: 'Custom managed subdomain' },
            { value: 'external', label: 'Bring your own domain' },
          ],
        },
        {
          path: 'publication.use_instance_name',
          type: 'toggle',
          label: 'Use instance name',
          default: false,
          visible_if: { 'publication.mode': 'managed_custom' },
        },
        {
          path: 'publication.subdomain',
          type: 'text',
          label: 'Subdomain',
          required: true,
          visible_if: {
            'publication.mode': 'managed_custom',
            'publication.use_instance_name': false,
          },
        },
        {
          path: 'publication.domain',
          type: 'text',
          label: 'External domain',
          required: true,
          visible_if: { 'publication.mode': 'external' },
        },
      ],
    },
  ],
};

const agentSchema = {
  version: 1,
  groups: [
    {
      id: 'application',
      label: 'Agent configuration',
      fields: [
        {
          path: 'configuration.agent_bootstrap.model.auth_mode',
          type: 'select',
          label: 'Authentication mode',
          enum_source: 'auth_modes',
          default: 'oauth',
          required: true,
        },
        {
          path: 'configuration.agent_bootstrap.model.provider',
          type: 'select',
          label: 'AI provider',
          enum_source: 'providers',
          required: true,
        },
        {
          path: 'configuration.agent_bootstrap.model.model_id',
          type: 'select',
          label: 'Model',
          enum_source: 'models',
          required: true,
        },
        {
          path: 'secrets.provider_api_key',
          type: 'secret',
          label: 'Provider API key',
          required: true,
          visible_if: { 'configuration.agent_bootstrap.model.auth_mode': 'api_key' },
        },
        {
          path: 'configuration.agent_bootstrap.agent.display_name',
          type: 'text',
          label: 'Agent display name',
          required: true,
        },
        {
          path: 'configuration.agent_bootstrap.agent.timezone',
          type: 'text',
          label: 'Timezone',
          default: 'America/Costa_Rica',
        },
      ],
    },
    {
      id: 'publication',
      label: 'Domain and web publication',
      fields: [
        {
          path: 'publication.mode',
          type: 'select',
          label: 'Publication method',
          default: 'managed_auto',
          enum: [
            { value: 'managed_auto', label: 'Automatic subdomain' },
            { value: 'managed_custom', label: 'Custom managed subdomain' },
            { value: 'external', label: 'Bring your own domain' },
          ],
        },
        {
          path: 'publication.use_instance_name',
          type: 'toggle',
          label: 'Use instance name',
          default: false,
          visible_if: { 'publication.mode': 'managed_custom' },
        },
        {
          path: 'publication.subdomain',
          type: 'text',
          label: 'Subdomain',
          required: true,
          visible_if: {
            'publication.mode': 'managed_custom',
            'publication.use_instance_name': false,
          },
        },
        {
          path: 'publication.domain',
          type: 'text',
          label: 'External domain',
          required: true,
          visible_if: { 'publication.mode': 'external' },
        },
      ],
    },
  ],
};

const catalogApplications = [
  application('nextcloud', 'Nextcloud', 'application', basicApplicationSchema),
  application('n8n', 'n8n', 'application', basicApplicationSchema),
  application('hermes', 'Hermes Agent', 'agent', agentSchema),
  application('openclaw', 'OpenClaw', 'agent', agentSchema),
  {
    application_id: 'future-product',
    display_name: 'Future catalog entry',
    description:
      'Visible from the catalog, while its create contract is not supported by this IACoC version.',
    category: 'application',
    enabled: true,
    plans: ['kvm-lab-small'],
    images: ['ubuntu-2404'],
  },
];

const serviceInventory = [
  {
    service_id: 'service-hermes-fixture',
    name: 'qa-hermes-fixture',
    application_id: 'hermes',
    status: 'ready',
    infrastructure_status: 'running',
    instance_id: 'instance-hermes-fixture',
    latest_job: { job_id: 'job-fixture', status: 'completed' },
    auth: { status: 'configured', provider: 'openai', model_id: 'gpt-5.4-mini' },
  },
];

async function installProvisioningFixtures(page: Page) {
  await page.route('**/api/v2/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        user: {
          id: 'admin-fixture',
          username: 'admin.fixture',
          role: 'Administrador',
          tenant: 'fixture-tenant',
        },
        csrfToken: 'csrf-local-fixture',
      },
    }),
  );
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: connectionEnvelope }));
  await page.route('**/api/v2/overview', (route) =>
    route.fulfill({
      json: {
        connectionState: 'connected',
        sources: [],
        source: null,
        evidence: 'fixture-local',
        activeOperations: null,
        incidents: null,
        lastEvidenceAt: null,
      },
    }),
  );
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'graphite', fontScale: 'normal' } }),
  );
  await page.route('**/api/v2/environments**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        default_environment: 'lab',
        environments: [{ environment: 'lab', label: 'Laboratory' }],
      },
    }),
  );
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, catalogVersion: 42, items: catalogApplications },
    }),
  );
  await page.route('**/api/v2/plans**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: plans } }),
  );
  await page.route('**/api/v2/images**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: images } }),
  );
  await page.route('**/api/v2/network-profiles**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [{ profile_id: 'lab_dhcp', label: 'Laboratory DHCP', enabled: true }],
      },
    }),
  );
  await page.route('**/api/v2/provisioning**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/service-workers**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [],
        max_concurrent: 6,
        evidence: { available: true, source: 'fixture-local' },
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: serviceInventory,
        page: { total: 1, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**/api/v2/operations/*', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { status: 'running', operation_id: 'fixture-operation' },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/*?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: serviceInventory[0] } }),
  );
  await page.route('**/api/v2/instances/*?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          instance_id: 'instance-hermes-fixture',
          name: 'qa-hermes-fixture',
          status: 'ready',
        },
      },
    }),
  );
  await page.route('**/api/v2/service-jobs/*?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { job_id: 'job-fixture', status: 'completed' } },
    }),
  );
  await page.route('**/api/v2/service-instances/*/provisioning?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          status: 'ready',
          infrastructure_status: 'running',
          application_status: 'healthy',
          agent_status: 'functional',
          auth: { status: 'configured', provider: 'openai', model_id: 'gpt-5.4-mini' },
          events: [
            {
              event_id: 'fixture-event',
              status: 'ready',
              label: 'Fixture status',
              message: 'Local E2E fixture only.',
              occurred_at: '2026-12-11T12:00:00Z',
            },
          ],
        },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/*/domains?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { domains: [] } } }),
  );
}

const portalVisualSizes = [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 768, height: 900 },
  { width: 390, height: 844 },
];
const responsiveVisuals = new Set([
  'kvm-product-selection.png',
  'kvm-plan-selection-1440.png',
  'kvm-image-selection-1440.png',
  'kvm-review-portal.png',
  'provisioning-timeline-running-fixture.png',
  'deployment-result-ready-fixture.png',
  'hermes-oauth-agent-configuration.png',
  'hermes-byok-empty-secret.png',
  'provider-selection.png',
  'openclaw-agent-configuration.png',
  'hermes-managed-custom-domain.png',
]);

async function screenshot(page: Page, name: string) {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.evaluate(
    () => new Promise<void>((resolveFrame) => requestAnimationFrame(() => resolveFrame())),
  );
  if (!responsiveVisuals.has(name)) {
    await page.screenshot({
      path: test.info().outputPath(name),
      fullPage: true,
      animations: 'disabled',
    });
    return;
  }
  const previous = page.viewportSize();
  try {
    for (const size of portalVisualSizes) {
      await page.setViewportSize(size);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        size.width,
      );
      await page.screenshot({
        path: test.info().outputPath(`${size.width}x${size.height}-${name}`),
        fullPage: true,
        animations: 'disabled',
      });
    }
  } finally {
    if (previous) await page.setViewportSize(previous);
  }
}

async function chooseProduct(page: Page, productId: string) {
  await page.getByTestId(`product-card-${productId}`).click();
  await expect(page.getByTestId('wizard-plan-stage')).toBeVisible();
  await page.getByRole('button', { name: /kvm-lab-small/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  if (await page.getByTestId('wizard-image-stage').count()) {
    await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByTestId('wizard-infrastructure-stage')).toBeVisible();
}

test.beforeEach(async ({ page }) => installProvisioningFixtures(page));

test('Marketplace shows dynamic products, categories and responsive reference captures', async ({
  page,
}) => {
  await page.goto('/app/marketplace');
  await expect(page.getByRole('heading', { name: 'Cloud Marketplace' })).toBeVisible();
  for (const id of ['kvm', 'nextcloud', 'n8n', 'hermes', 'openclaw', 'future-product'])
    await expect(page.getByTestId(`product-card-${id}`)).toBeVisible();
  await expect(page.getByTestId('product-card-future-product')).toContainText(
    'Request contract not supported',
  );

  await page.setViewportSize({ width: 1920, height: 1080 });
  await screenshot(page, 'marketplace-desktop-1920-graphite.png');
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, 'marketplace-desktop-1440-graphite.png');
  await page.setViewportSize({ width: 1280, height: 800 });
  await screenshot(page, 'marketplace-desktop-1280-graphite.png');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('html').evaluate((element) => element.setAttribute('data-theme', 'light'));
  await screenshot(page, 'marketplace-desktop-1440-light.png');
  await page.setViewportSize({ width: 768, height: 1024 });
  await screenshot(page, 'marketplace-tablet-768.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await screenshot(page, 'marketplace-mobile-390.png');

  await page.getByRole('button', { name: 'Operating Systems' }).click();
  await expect(page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ })).toBeVisible();
  await page.getByRole('button', { name: 'AI Agents' }).click();
  await expect(page.getByTestId('product-card-hermes')).toBeVisible();
  await expect(page.getByTestId('product-card-nextcloud')).toHaveCount(0);
});

test('KVM flow filters actual plan images, redacts credentials and tracks a persisted operation', async ({
  page,
}) => {
  test.setTimeout(60_000);
  let operationStatus = 'running';
  let createPayload: Record<string, unknown> | null = null;
  let requestKey = '';
  await page.route('**/api/v2/instances', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    createPayload = route.request().postDataJSON() as Record<string, unknown>;
    requestKey = route.request().headers()['idempotency-key'] ?? '';
    await route.fulfill({
      status: 202,
      json: {
        status: 202,
        idempotencyKey: requestKey,
        result: { instance_id: 'instance-kvm-fixture', name: 'qa-kvm-cloud', status: 'queued' },
        tracking: { operation_id: 'operation-kvm-fixture' },
      },
    });
  });
  await page.route('**/api/v2/operations/operation-kvm-fixture*', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          operation_id: 'operation-kvm-fixture',
          status: operationStatus,
          instance_id: 'instance-kvm-fixture',
          name: 'qa-kvm-cloud',
          vmid: 49001,
          infrastructure_status: operationStatus === 'ready' ? 'ready' : 'provisioning',
          application_status: 'unknown',
          domain_status: 'unknown',
          tls_status: 'unknown',
          events: [
            {
              event_id: 'queued-event',
              status: 'running',
              label: 'Request accepted',
              message: 'Fixture response received from the mocked local BFF.',
              occurred_at: '2026-12-11T12:01:00Z',
            },
          ],
        },
      },
    }),
  );

  await page.goto('/app/provisioning?product=kvm');
  await expect(page.getByTestId('product-card-kvm')).toBeVisible();
  await screenshot(page, 'kvm-product-selection.png');
  await page.getByTestId('product-card-kvm').click();
  await expect(page.getByTestId('wizard-plan-stage')).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, 'kvm-plan-selection-1440.png');
  await page.getByRole('button', { name: /kvm-lab-small/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-image-stage')).toBeVisible();
  await expect(page.getByRole('button', { name: /Debian 12/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Not authorized/ })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, 'kvm-image-selection-1440.png');
  await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-infrastructure-stage')).toBeVisible();
  await page.getByLabel('Instance name').fill('qa-kvm-cloud');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('Root password').fill('fixture-root-secret');
  await page.getByRole('button', { name: /Review & deploy/ }).click();
  await expect(page.getByTestId('wizard-review-stage')).toBeVisible();
  await screenshot(page, 'kvm-review-portal.png');
  await page.locator('.technical-request-preview summary').click();
  await expect(page.locator('.technical-request-preview')).toContainText('[REDACTADO]');
  await expect(page.locator('.technical-request-preview')).not.toContainText('fixture-root-secret');
  await screenshot(page, 'kvm-review-redacted-1440.png');

  await page.getByTestId('deploy-button').click();
  await expect.poll(() => createPayload).not.toBeNull();
  expect(requestKey).toMatch(/^[0-9a-f-]{36}$/i);
  expect(createPayload).toMatchObject({
    name: 'qa-kvm-cloud',
    planId: 'kvm-lab-small',
    imageId: 'ubuntu-2404',
    networkProfile: 'lab_dhcp',
  });
  await expect(page.getByTestId('provisioning-experience')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Your resource is being prepared' }),
  ).toBeVisible();
  await screenshot(page, 'provisioning-timeline-running-fixture.png');

  await page.reload();
  await expect(page.getByTestId('provisioning-experience')).toBeVisible();
  operationStatus = 'ready';
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Deployment confirmed' })).toBeVisible();
  await expect(page.getByText('Ready', { exact: true }).first()).toBeVisible();
  await screenshot(page, 'deployment-result-ready-fixture.png');
  await page.getByRole('button', { name: 'Deploy another' }).click();
  await expect(page.getByTestId('wizard-product-stage')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('wizard-product-stage')).toBeVisible();
  await page.locator('.tracked-deployments > summary').click();
  await expect(page.locator('.tracked-deployment-row')).toContainText('qa-kvm-cloud');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('heading', { name: 'Deployment confirmed' })).toBeVisible();
});

test('confirmed LIVE DEV connection remains usable when IACP does not publish tenant_id', async ({
  page,
}) => {
  let submitted = false;
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [
        {
          ...connection,
          status: 'active-partial',
          tenantId: null,
          tenantPublished: false,
          dependencies: 'not-published',
        },
      ],
    }),
  );
  await page.route('**/api/v2/instances', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    submitted = true;
    await route.fulfill({
      status: 202,
      json: {
        status: 202,
        idempotencyKey: route.request().headers()['idempotency-key'],
        result: { instance_id: 'instance-partial-scope-fixture', status: 'queued' },
        tracking: { operation_id: 'operation-partial-scope-fixture' },
      },
    });
  });

  await page.goto('/app/provisioning?product=kvm');
  await expect(page.getByText('Connection is not ready for LIVE requests')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, 'active-partial-scope-live-ready-fixture.png');
  await page.getByTestId('product-card-kvm').click();
  await page.getByRole('button', { name: /kvm-lab-small/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Instance name').fill('qa-partial-scope');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('Root password').fill('fixture-only-password');
  await page.getByRole('button', { name: /Review & deploy/ }).click();
  await expect(page.getByTestId('deploy-button')).toBeEnabled();
  await page.getByTestId('deploy-button').click();
  await expect.poll(() => submitted).toBe(true);
  await expect(page.getByTestId('provisioning-experience')).toBeVisible();
});

test('application and AI agent flows expose only catalog fields, OAuth, BYOK, domains and technical redaction', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const byokSecret = 'fixture-agent-secret-never-rendered';
  let servicePayload: Record<string, unknown> | null = null;
  let requestKey = '';
  let serviceStatus = 'queued';
  await page.route('**/api/v2/domains/availability?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { fqdn: 'agent-qa.cyberfuel.org', available: true, provisional: true },
      },
    }),
  );
  await page.route('**/api/v2/service-instances', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    servicePayload = route.request().postDataJSON() as Record<string, unknown>;
    requestKey = route.request().headers()['idempotency-key'] ?? '';
    await route.fulfill({
      status: 202,
      json: {
        status: 202,
        idempotencyKey: requestKey,
        result: { service_id: 'service-hermes-new', status: 'queued' },
        tracking: { operation_id: 'operation-hermes-new' },
      },
    });
  });
  await page.route('**/api/v2/service-instances/service-hermes-new/provisioning?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          status: serviceStatus,
          infrastructure_status: 'ready',
          application_status: 'healthy',
          auth_status: serviceStatus === 'ready' ? 'configured' : 'pending',
          domain_status: 'pending',
          tls_status: 'unknown',
          events: [
            {
              event_id: 'agent-fixture-event',
              status: serviceStatus,
              label: 'Service status from local fixture',
              occurred_at: '2026-12-11T12:02:00Z',
            },
          ],
        },
      },
    }),
  );

  await page.goto('/app/marketplace');
  await chooseProduct(page, 'hermes');
  await page.getByLabel('Instance name').fill('qa-hermes-cloud');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('SSH public key').fill('ssh-ed25519 AAAATEST fixture@example.invalid');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-agent-stage')).toBeVisible();
  await expect(page.getByRole('button', { name: /Conectar mi cuenta/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await screenshot(page, 'hermes-oauth-agent-configuration.png');

  await page.getByRole('button', { name: /Utilizar mi propia API key/ }).click();
  await expect(page.getByLabel('Provider API key')).toBeVisible();
  await screenshot(page, 'hermes-byok-empty-secret.png');
  await page.getByRole('button', { name: 'OpenAI' }).click();
  await page.getByLabel('Buscar modelo').fill('gpt-5.4-mini');
  await expect(page.getByRole('button', { name: 'fixture-a' })).toHaveCount(0);
  await screenshot(page, 'provider-selection.png');
  await page.getByRole('button', { name: 'gpt-5.4-mini' }).click();
  await page.getByLabel('Provider API key').fill(byokSecret);
  await page.getByLabel('Agent display name').fill('Hermes QA');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-domain-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Custom Cyberfuel subdomain' }).click();
  await page.getByLabel('Subdomain').fill('agent-qa');
  await page.getByRole('button', { name: 'Check subdomain availability' }).click();
  await expect(page.getByRole('status')).toContainText('provisional');
  await screenshot(page, 'hermes-managed-custom-domain.png');
  await page.getByRole('button', { name: 'Bring your own domain' }).click();
  await page.getByLabel('External domain').fill('agent.example.org');
  await screenshot(page, 'hermes-byod-domain.png');
  await page.getByRole('button', { name: /Review & deploy/ }).click();
  await expect(page.getByTestId('wizard-review-stage')).toBeVisible();
  await page.locator('.technical-request-preview summary').click();
  await expect(page.locator('.technical-request-preview')).toContainText('[REDACTADO]');
  await expect(page.locator('.technical-request-preview')).not.toContainText(byokSecret);
  await page.getByText('Campaña de certificación DEV', { exact: true }).click();
  await page.getByLabel('Identificador de campaña').fill('123456789');
  await page.getByTestId('deploy-button').click();
  await expect.poll(() => servicePayload).not.toBeNull();
  expect(requestKey).toMatch(/^[0-9a-f-]{36}$/i);
  expect(servicePayload).toMatchObject({
    application_id: 'hermes',
    testCampaignRunId: '123456789',
    instance: { name: 'qa-hermes-cloud', environment: 'lab' },
    configuration: {
      agent_bootstrap: {
        model: { auth_mode: 'api_key', provider: 'openai', model_id: 'gpt-5.4-mini' },
      },
    },
  });
  expect((servicePayload?.secrets as Record<string, unknown>).provider_api_key).toBe(byokSecret);
  await expect(
    page.getByRole('heading', { name: 'Your resource is being prepared' }),
  ).toBeVisible();
  await screenshot(page, 'hermes-provisioning-accepted-fixture.png');
  serviceStatus = 'ready';
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Deployment confirmed' })).toBeVisible();
  await screenshot(page, 'hermes-deployment-result-fixture.png');
  await expect(page.getByText(byokSecret, { exact: true })).toHaveCount(0);
});

test('Nextcloud, n8n, OpenClaw, CRM modes and AI management use the shared catalog experience', async ({
  page,
}) => {
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'nextcloud');
  await page.getByLabel('Instance name').fill('qa-nextcloud-cloud');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('SSH public key').fill('ssh-ed25519 AAAATEST nextcloud@example.invalid');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  await screenshot(page, 'nextcloud-application-configuration.png');
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'n8n');
  await page.getByLabel('Instance name').fill('qa-n8n-cloud');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('SSH public key').fill('ssh-ed25519 AAAATEST n8n@example.invalid');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  await screenshot(page, 'n8n-application-configuration.png');
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'openclaw');
  await page.getByLabel('Instance name').fill('qa-openclaw-cloud');
  await page.getByLabel('Network profile').selectOption('lab_dhcp');
  await page.getByLabel('SSH public key').fill('ssh-ed25519 AAAATEST openclaw@example.invalid');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('wizard-agent-stage')).toBeVisible();
  await screenshot(page, 'openclaw-agent-configuration.png');

  await page.goto('/app/crm-simulator');
  await expect(page.getByRole('button', { name: 'Customer Experience' })).toBeVisible();
  await screenshot(page, 'crm-customer-experience.png');
  await page.getByRole('button', { name: 'Technical Integration' }).click();
  await expect(page.locator('.wizard-technical-mode')).toBeVisible();
  await screenshot(page, 'crm-technical-integration.png');

  await page.goto('/app/agents');
  await expect(page.getByRole('heading', { name: 'AI Agents' })).toBeVisible();
  await expect(page.getByText('qa-hermes-fixture')).toBeVisible();
  await screenshot(page, 'ai-agent-management-inventory.png');
  await page.getByRole('button', { name: /qa-hermes-fixture/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await screenshot(page, 'ai-agent-management-detail.png');
});
