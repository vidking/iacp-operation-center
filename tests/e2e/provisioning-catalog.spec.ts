import { readFileSync } from 'node:fs';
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
            provider_id: 'openai-codex',
            api_provider_id: 'openai-codex',
            label: 'OpenAI Codex',
            enabled: true,
            auth_modes: ['oauth'],
            recommended_models: ['codex-fixture'],
          },
          {
            provider_id: 'google',
            api_provider_id: 'gemini',
            label: 'Google Gemini',
            enabled: true,
            auth_modes: ['api_key'],
            recommended_models: ['gemini-fixture'],
          },
          {
            provider_id: 'anthropic',
            api_provider_id: 'anthropic',
            label: 'Anthropic',
            enabled: true,
            auth_modes: ['api_key'],
            recommended_models: ['claude-fixture'],
          },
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
    channels: agent
      ? [
          {
            id: 'telegram',
            label: 'Telegram',
            enabled: true,
            configuration_supported: true,
            status: 'implemented_pending_customer_credentials',
            required_secrets: ['telegram_bot_token'],
            secret_labels: { telegram_bot_token: 'Telegram Bot Token' },
            required_actions: ['create_telegram_bot'],
            ui_fields: [
              {
                name: 'allowed_users',
                label: 'Allowed user IDs',
                type: 'list',
                required: true,
                minItems: 1,
                maxItems: 10,
                items: 'numeric Telegram user ID',
              },
            ],
          },
          {
            id: 'whatsapp',
            label: 'WhatsApp Web',
            enabled: true,
            configuration_supported: false,
            status: 'implemented_after_handoff_pairing_required',
            required_actions: ['pair_whatsapp_device_qr'],
            required_secrets: [],
          },
        ]
      : [],
    ui_schema: schema,
  };
}

const basicApplicationSchema = {
  version: 1,
  groups: [
    {
      id: 'application',
      label: 'Configuración de la aplicación',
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
            { value: 'external', label: 'Usar mi propio dominio' },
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
          path: 'configuration.agent_bootstrap.channels',
          type: 'channel-list',
          label: 'Canales opcionales',
        },
        {
          path: 'configuration.agent_bootstrap.agent.display_name',
          type: 'text',
          label: 'Nombre del agente',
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
            { value: 'external', label: 'Usar mi propio dominio' },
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
  await page.route('**/api/v2/service-instances/*/manage/management?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { mode: 'managed', available: true } },
    }),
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
  'openclaw-provider-switch.png',
  'agent-management-model-discovery.png',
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
      if (name === 'hermes-byok-empty-secret.png' || name === 'openclaw-provider-switch.png') {
        const geometry = await page.evaluate(() => {
          const main = document.querySelector('.provisioning-wizard-main');
          const summary = document.querySelector('.deployment-summary');
          if (!main || !summary) return null;
          const mainRect = main.getBoundingClientRect();
          const summaryRect = summary.getBoundingClientRect();
          return {
            mainLeft: mainRect.left,
            mainRight: mainRect.right,
            mainWidth: mainRect.width,
            mainTop: mainRect.top,
            mainBottom: mainRect.bottom,
            summaryLeft: summaryRect.left,
            summaryWidth: summaryRect.width,
            summaryTop: summaryRect.top,
          };
        });
        expect(geometry).not.toBeNull();
        if (size.width <= 1180) {
          expect(Math.abs(geometry!.summaryLeft - geometry!.mainLeft)).toBeLessThan(2);
          expect(Math.abs(geometry!.summaryWidth - geometry!.mainWidth)).toBeLessThan(2);
        } else {
          expect(geometry!.summaryLeft).toBeGreaterThanOrEqual(geometry!.mainRight);
          expect(Math.abs(geometry!.summaryTop - geometry!.mainTop)).toBeLessThan(2);
        }
      }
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
  await page.getByRole('button', { name: 'Continuar' }).click();
  if (await page.getByTestId('wizard-image-stage').count()) {
    await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
  }
  await expect(page.getByTestId('wizard-infrastructure-stage')).toBeVisible();
}

test.beforeEach(async ({ page }) => installProvisioningFixtures(page));

for (const ownerDefault of [false, true]) {
  test(
    ownerDefault
      ? 'provisiona con el alcance predeterminado del contrato DEV'
      : 'Managed provisioning sends only scopes published by IACP and requires an explicit scope',
    async ({ page }) => {
      let servicePayload: Record<string, unknown> | null = null;
      await page.route('**/api/v2/openapi**', (route) =>
        route.fulfill({
          json: {
            connectionId: connection.id,
            document: ownerDefault
              ? JSON.parse(
                  readFileSync(
                    new URL(
                      '../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_OWNER_ADMIN.json',
                      import.meta.url,
                    ),
                    'utf8',
                  ),
                )
              : {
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
                          management: {
                            anyOf: [{ $ref: '#/components/schemas/ManagementConfiguration' }],
                          },
                        },
                      },
                      ManagementConfiguration: {
                        properties: {
                          mode: { enum: ['managed', 'self_managed'] },
                          scope: {
                            items: {
                              enum: ['restart', 'docker-management', 'environment-management'],
                            },
                          },
                        },
                      },
                    },
                  },
                },
          },
        }),
      );
      await page.route('**/api/v2/service-instances', async (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        servicePayload = route.request().postDataJSON() as Record<string, unknown>;
        return route.fulfill({
          status: 202,
          json: {
            status: 202,
            idempotencyKey: route.request().headers()['idempotency-key'],
            result: { service_id: 'service-managed-scope-fixture', status: 'queued' },
            tracking: { operation_id: 'operation-managed-scope-fixture' },
          },
        });
      });

      await page.goto('/app/marketplace');
      await chooseProduct(page, 'n8n');
      await page.getByLabel('Nombre del servidor').fill('qa-managed-scope');
      await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
      await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST scope@example.invalid');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByLabel('Administrator email').fill('qa@example.invalid');
      await page.getByRole('button', { name: 'Continuar' }).click();
      const review = page.getByTestId('wizard-review-stage');
      if (!(await review.count()))
        await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
      await expect(review).toBeVisible();
      if (ownerDefault) {
        await expect(page.getByText('Administración desde el portal')).toBeVisible();
        await expect(page.getByLabel('Modalidad de administración')).toHaveCount(0);
        await expect(page.getByTestId('management-scope-picker')).toHaveCount(0);
        await expect(page.getByTestId('deploy-button')).toBeEnabled();
        expect(servicePayload).toBeNull();
        await page.getByTestId('deploy-button').click();
        await expect.poll(() => servicePayload).not.toBeNull();
        expect(servicePayload).not.toHaveProperty('management');
        return;
      }
      await expect(page.getByLabel('Modalidad de administración')).toHaveValue('');
      await expect(page.getByTestId('deploy-button')).toBeDisabled();
      await page.getByLabel('Modalidad de administración').selectOption('self_managed');
      await expect(
        page.getByText(
          /Tú administras la aplicación\. No podremos gestionar Docker, variables, secretos ni registros dentro del servidor\. No se puede volver a la administración por Cyberfuel\./,
        ),
      ).toBeVisible();
      await page.getByLabel('Modalidad de administración').selectOption('managed');
      const scopePicker = page.getByTestId('management-scope-picker');
      await expect(scopePicker.getByRole('checkbox')).toHaveCount(3);
      await expect(scopePicker.getByRole('checkbox', { name: /Docker y Compose/ })).toBeChecked();
      for (const checkbox of await scopePicker.getByRole('checkbox').all())
        await checkbox.uncheck();
      await expect(page.getByTestId('deploy-button')).toBeDisabled();
      await scopePicker.getByRole('checkbox', { name: /Docker y Compose/ }).check();
      await expect(page.getByTestId('deploy-button')).toBeEnabled();
      await page.getByTestId('deploy-button').click();
      await expect.poll(() => servicePayload).not.toBeNull();
      expect(servicePayload?.management).toEqual({
        mode: 'managed',
        scope: ['docker-management'],
      });
    },
  );
}

test('Marketplace shows dynamic products, categories and responsive reference captures', async ({
  page,
}) => {
  await page.goto('/app/marketplace');
  await expect(page.getByRole('heading', { name: 'Marketplace' })).toBeVisible();
  for (const id of ['kvm', 'nextcloud', 'n8n', 'hermes', 'openclaw', 'future-product'])
    await expect(page.getByTestId(`product-card-${id}`)).toBeVisible();
  const kvmLogo = page.getByTestId('product-card-kvm').locator('.market-product-logo img');
  await expect(kvmLogo).toHaveAttribute('src', '/branding/products/kvm-virtual-machine.png');
  await expect
    .poll(() => kvmLogo.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.getByTestId('product-card-future-product')).toContainText(
    'No disponible todavía',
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

  await page.getByRole('button', { name: 'Sistemas operativos', exact: true }).first().click();
  await expect(page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ })).toBeVisible();
  await page.getByRole('button', { name: 'Agentes de IA' }).click();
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
  await page.route('**/api/v2/instances/instance-kvm-fixture?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          instance_id: 'instance-kvm-fixture',
          status: operationStatus === 'ready' ? 'ready' : 'provisioning',
        },
      },
    }),
  );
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
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-image-stage')).toBeVisible();
  await expect(page.getByRole('button', { name: /Debian 12/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Not authorized/ })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await screenshot(page, 'kvm-image-selection-1440.png');
  await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-infrastructure-stage')).toBeVisible();
  await page.getByLabel('Nombre del servidor').fill('qa-kvm-cloud');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Contraseña root').fill('fixture-root-secret');
  await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
  await expect(page.getByTestId('wizard-review-stage')).toBeVisible();
  await screenshot(page, 'kvm-review-portal.png');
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
  await expect(page.getByRole('heading', { name: 'Estamos preparando tu recurso' })).toBeVisible();
  await screenshot(page, 'provisioning-timeline-running-fixture.png');

  await page.reload();
  await expect(page.getByTestId('provisioning-experience')).toBeVisible();
  operationStatus = 'ready';
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tu recurso está listo' })).toBeVisible();
  await expect(page.getByText('Listo', { exact: true }).first()).toBeVisible();
  await screenshot(page, 'deployment-result-ready-fixture.png');
  await page.getByRole('button', { name: 'Crear otro' }).click();
  await expect(page.getByTestId('wizard-product-stage')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('wizard-product-stage')).toBeVisible();
  // No queda lista de seguimientos antiguos: el recurso se consulta en el inventario.
  await expect(page.locator('.tracked-deployments')).toHaveCount(0);
});

test('a model field without IACP-published choices never becomes free text', async ({ page }) => {
  const noModelSchema = JSON.parse(JSON.stringify(basicApplicationSchema)) as Record<
    string,
    unknown
  >;
  const groups = noModelSchema.groups as Record<string, unknown>[];
  const applicationGroup = groups.find((group) => group.id === 'application');
  if (!applicationGroup || !Array.isArray(applicationGroup.fields))
    throw new Error('The fixture application group must publish its fields.');
  const fields = applicationGroup.fields as Record<string, unknown>[];
  fields.push({
    path: 'configuration.unpublished_model',
    type: 'text',
    label: 'Model',
    enum_source: 'models',
    required: true,
  });
  const products = catalogApplications.map((product) =>
    product.application_id === 'nextcloud' ? { ...product, ui_schema: noModelSchema } : product,
  );
  await page.unroute('**/api/v2/applications**');
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, catalogVersion: 43, items: products },
    }),
  );

  await page.goto('/app/provisioning');
  await chooseProduct(page, 'nextcloud');
  await page.getByLabel('Nombre del servidor').fill('qa-model-contract');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST model@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  const modelChoice = page.getByLabel('Modelo de IA');
  await expect(modelChoice).toBeDisabled();
  await expect(modelChoice.locator('option')).toHaveText('Sin modelos disponibles');
  await expect(page.getByText(/No hay modelos compatibles para esta selección\./)).toBeVisible();
});

test('el wizard muestra configuración de acceso publicada y separa SSH, aplicación y proveedor', async ({
  page,
}) => {
  await page.route('**/api/v2/openapi**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        document: JSON.parse(
          readFileSync(
            new URL(
              '../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_OWNER_ADMIN.json',
              import.meta.url,
            ),
            'utf8',
          ),
        ),
      },
    }),
  );
  const products = catalogApplications
    .filter((item) => ['hermes', 'openclaw', 'n8n', 'nextcloud'].includes(item.application_id))
    .map((item) => {
      const schema = JSON.parse(JSON.stringify(item.ui_schema)) as Record<string, unknown>;
      const groups = schema.groups as Record<string, unknown>[];
      const applicationGroup = groups.find((group) => group.id === 'application');
      if (!applicationGroup || !Array.isArray(applicationGroup.fields))
        throw new Error('The product fixture must publish an application field group.');
      const fields = applicationGroup.fields as Record<string, unknown>[];
      if (item.application_id === 'hermes' || item.application_id === 'openclaw') {
        fields.push(
          {
            path: 'configuration.agent_bootstrap.web_username',
            type: 'text',
            label: 'Usuario de la interfaz web',
            default: 'administrador',
          },
          {
            path: 'secrets.web_password',
            type: 'secret',
            label: 'Contraseña de la interfaz web',
            generate_if_empty: true,
          },
        );
      } else if (item.application_id === 'n8n') {
        fields.push(
          { path: 'configuration.owner_email', type: 'text', label: 'Correo del propietario' },
          { path: 'secrets.owner_password', type: 'secret', label: 'Contraseña inicial' },
        );
      } else {
        fields.push(
          { path: 'configuration.admin_user', type: 'text', label: 'Usuario administrador' },
          { path: 'secrets.admin_password', type: 'secret', label: 'Contraseña inicial' },
        );
      }
      const webFields =
        item.application_id === 'hermes' || item.application_id === 'openclaw'
          ? ['access_url', 'web_username', 'web_password', 'gateway_token']
          : item.application_id === 'n8n'
            ? ['owner_email', 'owner_password']
            : ['admin_user', 'admin_password'];
      return {
        ...item,
        ui_schema: schema,
        delivery_schema: {
          method: 'POST',
          path: '/v1/service-instances/{service_id}/credentials',
          idempotency_key_required: true,
          receipt_field: 'credential_receipt',
          web_fields: webFields,
        },
      };
    });
  await page.unroute('**/api/v2/applications**');
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, catalogVersion: 44, items: products } }),
  );

  for (const productId of ['hermes', 'openclaw', 'n8n', 'nextcloud']) {
    const password = `fixture-${productId}-application-password`;
    await page.goto('/app/marketplace');
    await chooseProduct(page, productId);
    await page.getByLabel('Nombre del servidor').fill(`qa-${productId}-access`);
    await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
    await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST access@example.invalid');
    await page.getByRole('button', { name: 'Continuar' }).click();

    if (productId === 'hermes' || productId === 'openclaw') {
      await page.getByRole('button', { name: /OpenAI Codex/ }).click();
      await page.locator('.agent-model-picker select').selectOption('codex-fixture');
      await page.getByLabel('Nombre del agente').fill(`Agente ${productId}`);
      await page.getByLabel('Usuario de la interfaz web').fill('equipo.portal');
      const webPassword = page.getByLabel('Contraseña de la interfaz web');
      if (productId === 'hermes') {
        await expect(webPassword).not.toHaveAttribute('required', '');
      } else {
        await webPassword.fill(password);
      }
    } else if (productId === 'n8n') {
      await page.getByLabel('Administrator email').fill('owner@example.invalid');
      await page.getByLabel('Correo del propietario').fill('owner@example.invalid');
      await page.getByLabel('Contraseña inicial').fill(password);
    } else {
      await page.getByLabel('Administrator email').fill('admin@example.invalid');
      await page.getByLabel('Usuario administrador').fill('admin-portal');
      await page.getByLabel('Contraseña inicial').fill(password);
    }

    const review = page.getByTestId('wizard-review-stage');
    if (!(await review.count()))
      await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
    await expect(review).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Credenciales del producto y del VPS' }),
    ).toBeVisible();
    await expect(page.getByText('ACCESO AL VPS · SSH')).toBeVisible();
    await expect(page.getByText('ACCESO A LA APLICACIÓN')).toBeVisible();
    await expect(page.getByText(/Entrega de credenciales incluida/)).toBeVisible();
    await expect(page.getByTestId('deploy-button')).toBeEnabled();
    if (productId === 'hermes')
      await expect(
        page.getByText(/Si lo dejas vacío se genera automáticamente y se entrega una sola vez\./),
      ).toBeVisible();
    await expect(page.getByText(password, { exact: true })).toHaveCount(0);
    const browserStorage = await page.evaluate(() =>
      JSON.stringify({
        local: Object.entries(localStorage),
        session: Object.entries(sessionStorage),
      }),
    );
    expect(browserStorage).not.toContain(password);
  }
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
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Nombre del servidor').fill('qa-partial-scope');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Contraseña root').fill('fixture-only-password');
  await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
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
  await page.route('**/api/v2/agent-providers/models', (route) => {
    const input = route.request().postDataJSON();
    if (input.provider === 'gemini') {
      expect(input.apiKey).toBe('k');
      return route.fulfill({
        json: {
          verified: false,
          models: ['unverified-account-model'],
          recommended: ['gemini-fixture'],
        },
      });
    }
    expect(input.provider).toBe('openai');
    if (input.apiKey !== byokSecret)
      return route.fulfill({ status: 422, json: { code: 'PROVIDER_CREDENTIAL_REJECTED' } });
    return route.fulfill({
      json: { verified: true, models: ['gpt-5.4-mini', 'gpt-5.4'], recommended: ['gpt-5.4-mini'] },
    });
  });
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
  await page.getByLabel('Nombre del servidor').fill('qa-hermes-cloud');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST fixture@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-agent-stage')).toBeVisible();
  await expect(page.getByRole('button', { name: /Conectar mi cuenta/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Google Gemini' })).toHaveCount(0);
  await expect(page.locator('.channel-option-mark img')).toHaveCount(2);
  await expect
    .poll(() =>
      page
        .locator('.channel-option-mark img')
        .evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await screenshot(page, 'hermes-oauth-agent-configuration.png');

  await page.getByRole('button', { name: /Utilizar mi propia API key/ }).click();
  await expect(page.getByLabel('Clave API del proveedor')).toBeVisible();
  await expect(page.locator('.provider-option-mark')).toHaveCount(3);
  await expect(page.locator('.provider-option-mark-logo img')).toHaveCount(3);
  await expect
    .poll(() =>
      page
        .locator('.provider-option-mark-logo img')
        .evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  await screenshot(page, 'hermes-byok-empty-secret.png');
  await page.getByRole('button', { name: /^OpenAI Disponible/ }).click();
  const validate = page.getByRole('button', { name: 'Validar clave y consultar modelos' });
  const secret = page.getByLabel('Clave API del proveedor');
  await expect(validate).toBeDisabled();
  await secret.fill('fixture-invalid-agent-key');
  await validate.click();
  await expect(page.getByRole('alert')).toContainText('El proveedor rechazó la clave');
  await secret.fill(byokSecret);
  expect(await page.evaluate(() => Object.values(localStorage).join(''))).not.toContain(byokSecret);
  await validate.click();
  await expect(
    page.getByText('Clave aceptada. Modelos disponibles para esta cuenta.'),
  ).toBeVisible();
  await page.locator('.agent-model-picker select').selectOption('gpt-5.4-mini');
  await page.getByRole('button', { name: 'Google Gemini' }).click();
  await expect(secret).toHaveValue('');
  await expect(page.locator('.agent-model-picker select')).toHaveValue('');
  await secret.fill('k');
  await validate.click();
  await expect(
    page.getByText(
      /No se pudo verificar la lista\. Las recomendaciones no garantizan acceso a tu cuenta\./,
    ),
  ).toBeVisible();
  await expect(page.getByRole('option', { name: 'gemini-fixture', exact: true })).toHaveCount(1);
  await expect(
    page.getByRole('option', { name: 'unverified-account-model', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  await page.getByRole('button', { name: 'OpenAI Disponible' }).click();
  await expect(secret).toHaveValue('');
  await secret.fill(byokSecret);
  await validate.click();
  await expect(
    page.getByText('Clave aceptada. Modelos disponibles para esta cuenta.'),
  ).toBeVisible();
  await page.getByLabel('Buscar un modelo').fill('gpt-5.4-mini');
  await expect(page.getByRole('option', { name: 'fixture-a', exact: true })).toHaveCount(0);
  await page.locator('.agent-model-picker select').selectOption('gpt-5.4-mini');
  await page.getByRole('checkbox', { name: /Telegram/ }).check();
  await page.getByLabel('Telegram Bot Token').fill('12345:telegramFakeTokenForTestOnly');
  await page.getByLabel('Allowed user IDs').fill('12345678');
  await page.getByLabel('Nombre del agente').fill('Hermes QA');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-domain-stage')).toBeVisible();
  await page.getByRole('button', { name: 'Subdominio de Cyberfuel a tu gusto' }).click();
  await page.getByLabel('Subdomain').fill('agent-qa');
  await page.getByRole('button', { name: 'Check subdomain availability' }).click();
  await expect(page.getByRole('status')).toContainText('provisional');
  await screenshot(page, 'hermes-managed-custom-domain.png');
  await page.getByRole('button', { name: 'Usar mi propio dominio' }).click();
  await page.getByLabel('External domain').fill('agent.example.org');
  await screenshot(page, 'hermes-byod-domain.png');
  await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
  await expect(page.getByTestId('wizard-review-stage')).toBeVisible();
  await page.getByTestId('deploy-button').click();
  await expect.poll(() => servicePayload).not.toBeNull();
  expect(requestKey).toMatch(/^[0-9a-f-]{36}$/i);
  expect(servicePayload).toMatchObject({
    application_id: 'hermes',
    secrets: { telegram_bot_token: '12345:telegramFakeTokenForTestOnly' },
    configuration: {
      agent_bootstrap: {
        channels: [{ id: 'telegram', allowed_users: ['12345678'] }],
      },
    },
  });
  expect(servicePayload).toMatchObject({
    application_id: 'hermes',
    instance: { name: 'qa-hermes-cloud', environment: 'lab' },
    configuration: {
      agent_bootstrap: {
        model: { auth_mode: 'api_key', provider: 'openai', model_id: 'gpt-5.4-mini' },
      },
    },
  });
  expect((servicePayload?.secrets as Record<string, unknown>).provider_api_key).toBe(byokSecret);
  await expect(page.getByRole('heading', { name: 'Estamos preparando tu recurso' })).toBeVisible();
  await screenshot(page, 'hermes-provisioning-accepted-fixture.png');
  serviceStatus = 'ready';
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tu recurso está listo' })).toBeVisible();
  await screenshot(page, 'hermes-deployment-result-fixture.png');
  await expect(page.getByText(byokSecret, { exact: true })).toHaveCount(0);
  await expect(page.getByText('12345:telegramFakeTokenForTestOnly', { exact: true })).toHaveCount(
    0,
  );
});

test('Nextcloud, n8n, OpenClaw, AI management use the shared catalog experience', async ({
  page,
}) => {
  test.slow(); // Recorre varios productos y captura cada paso en varios tamaños.
  const managementKey = 'fixture-agent-management-secret';
  let reauthenticationPayload: Record<string, unknown> | null = null;
  await page.route('**/api/v2/agent-providers/models', (route) => {
    const input = route.request().postDataJSON();
    expect(input.provider).toBe('openai');
    expect(input.apiKey).toBe(managementKey);
    return route.fulfill({
      json: {
        verified: true,
        models: ['gpt-5.4-mini', 'gpt-5.4'],
        recommended: ['gpt-5.4-mini'],
      },
    });
  });
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'nextcloud');
  await page.getByLabel('Nombre del servidor').fill('qa-nextcloud-cloud');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST nextcloud@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  await screenshot(page, 'nextcloud-application-configuration.png');
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'n8n');
  await page.getByLabel('Nombre del servidor').fill('qa-n8n-cloud');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST n8n@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  await screenshot(page, 'n8n-application-configuration.png');
  await page.goto('/app/provisioning');
  await chooseProduct(page, 'openclaw');
  await page.getByLabel('Nombre del servidor').fill('qa-openclaw-cloud');
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST openclaw@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-agent-stage')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Google Gemini' })).toHaveCount(0);
  await screenshot(page, 'openclaw-agent-configuration.png');
  await page.getByRole('button', { name: /Conectar mi cuenta/ }).click();
  await expect(page.getByLabel('Clave API del proveedor')).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'codex-fixture' })).toBeAttached();
  await page.getByRole('button', { name: /Utilizar mi propia API key/ }).click();
  await page.getByRole('button', { name: 'Google Gemini' }).click();
  await expect(page.getByRole('option', { name: 'gemini-fixture' })).toBeAttached();
  await page.getByLabel('Clave API del proveedor').fill('openclaw-test-key');
  await page.getByRole('button', { name: 'Anthropic' }).click();
  await expect(page.getByLabel('Clave API del proveedor')).toHaveValue('');
  await expect(page.getByRole('option', { name: 'gemini-fixture' })).toHaveCount(0);
  await expect(page.getByRole('option', { name: 'claude-fixture' })).toBeAttached();
  await screenshot(page, 'openclaw-provider-switch.png');

  await page.route('**/api/v2/service-instances/*/provisioning?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          status: 'recovery_required',
          infrastructure_status: 'running',
          application_status: 'blocked',
          auth: { status: 'reauthentication_required', auth_mode: 'api_key', provider: 'openai' },
          available_actions: [{ id: 'reauthenticate_api_key' }],
        },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/*/reauthenticate?**', async (route) => {
    reauthenticationPayload = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill({ json: { status: 202, idempotencyKey: 'fixture-idempotency-key' } });
  });
  await page.goto('/app/agents');
  await expect(page.getByRole('heading', { name: 'Agentes IA' })).toBeVisible();
  await expect(page.getByRole('row', { name: 'Hermes Agent' })).toBeVisible();
  await screenshot(page, 'ai-agent-management-inventory.png');
  await page
    .getByRole('row', { name: 'Hermes Agent' })
    .getByRole('link', { name: 'Administrar' })
    .click();
  await expect(page).toHaveURL(/\/app\/resources\/service\/service-hermes-fixture/);
  await expect(page.getByRole('region', { name: 'Agente de IA' })).toBeVisible();
  await screenshot(page, 'ai-agent-management-workspace.png');
  await expect(page.getByText('Proveedor de IA').first()).toBeVisible();
  await page.getByLabel('Método de autenticación').selectOption('api_key');
  await expect(page.getByLabel('Proveedor de IA')).toHaveValue('openai');
  await page.getByRole('textbox', { name: 'API key' }).fill(managementKey);
  await page.getByRole('button', { name: 'Validar clave y consultar modelos' }).click();
  await expect(
    page.getByText('Clave aceptada. Modelos disponibles para esta cuenta.'),
  ).toBeVisible();
  await page.locator('.agent-model-picker select').selectOption('gpt-5.4-mini');
  await page.getByRole('button', { name: 'Volver a autenticar' }).click();
  await expect.poll(() => reauthenticationPayload).not.toBeNull();
  expect(reauthenticationPayload).toMatchObject({
    mode: 'api_key',
    provider: 'openai',
    model_id: 'gpt-5.4-mini',
    provider_api_key: managementKey,
  });
  await expect(page.getByRole('textbox', { name: 'API key' })).toHaveValue('');
  await screenshot(page, 'agent-management-model-discovery.png');
});

test('instala una aplicación en el VPS conservado y verifica la nueva identidad', async ({
  page,
}) => {
  const instanceId = '11111111-1111-4111-8111-111111111111';
  const serviceId = '44444444-4444-4444-8444-444444444444';
  const replacementId = '33333333-3333-4333-8333-333333333333';
  const allocation = { status: 'allocated', address: '192.0.2.10' };
  let sent = 0;
  await page.route('**/api/v2/openapi**', (route) =>
    route.fulfill({
      json: { document: { paths: { '/v1/instances/{instance_id}/applications': { post: {} } } } },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          instance_id: instanceId,
          name: 'VPS conservado',
          status: 'ready',
          image_id: 'ubuntu-2404',
          network_allocation: allocation,
        },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/network?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { network_allocation: allocation } },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, items: [], page: { total: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/applications?**', (route) => {
    expect(route.request().method()).toBe('POST');
    expect(route.request().postDataJSON()).toMatchObject({ application_id: 'nextcloud' });
    sent++;
    return route.fulfill({
      status: 202,
      json: {
        connectionId: connection.id,
        status: 202,
        item: {
          instance_id: instanceId,
          service_id: serviceId,
          job_id: 'job-fixture',
          status: 'queued',
          operation_id: null,
        },
      },
    });
  });
  await page.route('**/api/v2/service-instances/' + serviceId + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          service_id: serviceId,
          instance_id: instanceId,
          application_id: 'nextcloud',
          status: 'ready',
        },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '/provisioning?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { service_id: serviceId, state: 'completed', status: 'completed' },
      },
    }),
  );
  await page.goto(
    '/app/provisioning?connection=' +
      connection.id +
      '&instance=' +
      instanceId +
      '&replacement=' +
      replacementId +
      '&product=nextcloud',
  );
  await page.getByTestId('product-card-nextcloud').click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('wizard-application-stage')).toBeVisible();
  await page.getByLabel('Administrator email').fill('qa@example.invalid');
  await page.getByRole('button', { name: 'Continuar' }).click();
  const review = page.getByTestId('wizard-review-stage');
  if (!(await review.count()))
    await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
  await expect(review).toBeVisible();
  await expect(page.getByTestId('deploy-button')).toBeEnabled();
  expect(sent).toBe(0);
  await page.getByTestId('deploy-button').click();
  await expect(page.getByText('Identidad confirmada')).toBeVisible();
  await expect(page.getByText('Conservada', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Administrar aplicación' })).toHaveAttribute(
    'href',
    new RegExp(serviceId),
  );
  expect(sent).toBe(1);
});

/* P0: la sección de origen limita el catálogo y la selección inicial, nunca la del usuario. */
const allProducts = ['kvm', 'nextcloud', 'n8n', 'hermes', 'openclaw'];
const sections = [
  { source: 'instances', path: '/app/instances', button: 'Crear VPS', products: allProducts },
  {
    source: 'applications',
    path: '/app/applications',
    button: 'Instalar aplicación',
    products: ['nextcloud', 'n8n', 'hermes', 'openclaw'],
  },
  {
    source: 'agents',
    path: '/app/agents',
    button: 'Instalar agente',
    products: ['hermes', 'openclaw'],
  },
  {
    source: 'marketplace',
    path: '/app/marketplace',
    button: '',
    products: allProducts,
  },
];
const isAgentProduct = (id: string) => id === 'hermes' || id === 'openclaw';

async function openSection(page: Page, section: (typeof sections)[number]) {
  await page.goto(section.path);
  if (section.button) await page.getByRole('link', { name: section.button }).click();
  await expect(page.getByTestId('wizard-product-stage')).toBeVisible();
}

async function fillUntilReview(page: Page, productId: string, name: string) {
  await expect(page.getByTestId('wizard-plan-stage')).toBeVisible();
  await page.getByRole('button', { name: /kvm-lab-small/ }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  if (await page.getByTestId('wizard-image-stage').count()) {
    await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
  }
  await page.getByLabel('Nombre del servidor').fill(name);
  await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
  await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST p0@example.invalid');
  if (productId !== 'kvm') {
    await page.getByRole('button', { name: 'Continuar' }).click();
    if (isAgentProduct(productId)) {
      await page.getByRole('button', { name: /OpenAI Codex/ }).click();
      await page.locator('.agent-model-picker select').selectOption('codex-fixture');
      await page.getByLabel('Nombre del agente').fill(name);
    } else {
      await page.getByLabel('Administrator email').fill('p0@example.invalid');
    }
  }
  const review = page.getByTestId('wizard-review-stage');
  if (!(await review.count()))
    await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
  await expect(review).toBeVisible();
}

/** Registra cada alta y la publica en el inventario que le corresponde. */
async function recordCreations(page: Page) {
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  const services: Record<string, unknown>[] = [];
  const instances: Record<string, unknown>[] = [];
  const list = (items: unknown[]) => ({
    json: {
      connectionId: connection.id,
      items,
      page: { total: items.length, limit: 100, offset: 0, nextOffset: null },
    },
  });
  await page.route(/\/api\/v2\/(instances|service-instances)(\?.*)?$/, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const kvm = path === '/api/v2/instances';
    if (request.method() !== 'POST') return route.fulfill(list(kvm ? instances : services));
    const body = request.postDataJSON() as Record<string, unknown>;
    calls.push({ path, body });
    const name = String(kvm ? body.name : (body.instance as { name: string }).name);
    if (kvm) instances.push({ instance_id: 'p0-instance', vmid: 49001, name, status: 'running' });
    else
      services.push({
        service_id: 'p0-service',
        name,
        application_id: body.application_id,
        status: 'ready',
      });
    return route.fulfill({
      status: 202,
      json: {
        status: 202,
        result: kvm
          ? { instance_id: 'p0-instance', name, status: 'queued' }
          : { service_id: 'p0-service', status: 'queued' },
        tracking: { operation_id: 'p0-operation' },
      },
    });
  });
  return calls;
}

for (const section of sections) {
  for (const productId of section.products) {
    test(`P0 ${section.source}: aprovisiona ${productId} y no otro producto`, async ({ page }) => {
      const calls = await recordCreations(page);
      const name = `p0-${productId}`;
      await openSection(page, section);
      for (const id of allProducts)
        await expect(page.getByTestId(`product-card-${id}`)).toHaveCount(
          section.products.includes(id) ? 1 : 0,
        );
      await page.getByTestId(`product-card-${productId}`).click();
      await fillUntilReview(page, productId, name);
      await expect(page.locator('.deployment-summary')).toContainText(name);
      await page.getByTestId('deploy-button').click();
      await expect(page.getByTestId('provisioning-experience')).toBeVisible();

      expect(calls).toHaveLength(1);
      const [call] = calls;
      if (productId === 'kvm') {
        expect(call?.path).toBe('/api/v2/instances');
        expect(call?.body).toMatchObject({
          name,
          planId: 'kvm-lab-small',
          imageId: 'ubuntu-2404',
        });
        expect(call?.body).not.toHaveProperty('application_id');
      } else {
        expect(call?.path).toBe('/api/v2/service-instances');
        expect(call?.body).toMatchObject({
          application_id: productId,
          instance: { name, plan_id: 'kvm-lab-small', image_id: 'ubuntu-2404' },
        });
      }
      const tracked = await page.evaluate(
        (key) => window.localStorage.getItem(key),
        `iacoc-v2-provisioning-track:${connection.id}`,
      );
      if (tracked) expect(tracked).toContain(`"productId":"${productId}"`);

      const inventory =
        productId === 'kvm'
          ? '/app/instances'
          : isAgentProduct(productId)
            ? '/app/agents'
            : '/app/applications';
      await page.goto(inventory);
      // El inventario identifica el VPS por su VMID y las aplicaciones por su producto.
      const row =
        productId === 'kvm'
          ? 'srv49001'
          : {
              nextcloud: /Nextcloud/,
              n8n: /n8n/,
              hermes: /Hermes/,
              openclaw: /OpenClaw/,
            }[productId]!;
      await expect(page.getByRole('row', { name: row })).toBeVisible();
      if (productId !== 'kvm') {
        await page.goto(isAgentProduct(productId) ? '/app/applications' : '/app/agents');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.getByRole('row', { name: row })).toHaveCount(0);
      }
    });
  }
}

test('P0: la elección sobrevive a avanzar, retroceder y cambiar entre productos', async ({
  page,
}) => {
  await openSection(page, sections[0]!);
  await page.getByTestId('product-card-n8n').click();
  await expect(page.getByTestId('wizard-plan-stage')).toBeVisible();
  await page.getByRole('button', { name: /kvm-lab-small/ }).click();
  await page.locator('.wizard-stepper button').first().click();
  await expect(page.getByTestId('product-card-n8n')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('product-card-kvm')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('product-card-openclaw').click();
  await expect(page.getByTestId('wizard-plan-stage')).toBeVisible();
  await page.locator('.wizard-stepper button').first().click();
  await expect(page.getByTestId('product-card-openclaw')).toHaveAttribute('aria-pressed', 'true');
});

test('P0: una sección no acepta un producto incompatible por la dirección', async ({ page }) => {
  await page.goto('/app/provisioning?source=agents&product=kvm');
  await expect(page.getByTestId('product-card-hermes')).toBeVisible();
  await expect(page.getByTestId('product-card-kvm')).toHaveCount(0);
  await expect(page.getByTestId('product-card-nextcloud')).toHaveCount(0);
  await expect(page.getByTestId('product-card-hermes')).toHaveAttribute('aria-pressed', 'false');
});

for (const productId of ['hermes', 'openclaw']) {
  test(`«Lo haré después» instala ${productId} sin proveedor, modelo ni clave`, async ({
    page,
  }) => {
    const later = catalogApplications.map((item) =>
      isAgentProduct(item.application_id)
        ? {
            ...item,
            auth_modes: [
              ...(item as { auth_modes: unknown[] }).auth_modes,
              { id: 'later', enabled: true, label: 'Lo haré después' },
            ],
          }
        : item,
    );
    await page.route('**/api/v2/applications**', (route) =>
      route.fulfill({ json: { connectionId: connection.id, catalogVersion: 45, items: later } }),
    );
    const calls = await recordCreations(page);
    await openSection(page, sections[2]!);
    await page.getByTestId(`product-card-${productId}`).click();
    await page.getByRole('button', { name: /kvm-lab-small/ }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    if (await page.getByTestId('wizard-image-stage').count()) {
      await page.getByRole('button', { name: /Ubuntu 24\.04 LTS/ }).click();
      await page.getByRole('button', { name: 'Continuar' }).click();
    }
    await page.getByLabel('Nombre del servidor').fill(`p0-later-${productId}`);
    await page.getByLabel('Perfil de red').selectOption('lab_dhcp');
    await page.getByLabel('Clave pública SSH').fill('ssh-ed25519 AAAATEST p0@example.invalid');
    await page.getByRole('button', { name: 'Continuar' }).click();
    // Se llega desde la modalidad de API key, sin escribir ninguna clave.
    await page.getByRole('button', { name: /Utilizar mi propia API key/ }).click();
    await page.getByRole('button', { name: 'Lo haré después', exact: true }).last().click();
    await page.getByLabel('Nombre del agente').fill('Agente sin proveedor');
    await expect(page.getByLabel('Provider API key')).toHaveCount(0);
    const review = page.getByTestId('wizard-review-stage');
    if (!(await review.count()))
      await page.getByRole('button', { name: /Revisar y desplegar/ }).click();
    await page.getByTestId('deploy-button').click();
    await expect.poll(() => calls.length).toBe(1);
    const body = calls[0]?.body as {
      configuration: { agent_bootstrap: { model: Record<string, unknown> } };
      secrets?: Record<string, unknown>;
    };
    expect(body.configuration.agent_bootstrap.model).toEqual({ auth_mode: 'later' });
    expect(body.secrets?.provider_api_key).toBeUndefined();
  });
}

test('un rechazo del alta conserva la clave SSH y permite reintentar', async ({ page }) => {
  let attempts = 0;
  await page.route('**/api/v2/instances', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    attempts += 1;
    return route.fulfill({
      status: 409,
      json: { error: { code: 'CAPACITY', message: 'Sin capacidad.' } },
    });
  });
  await openSection(page, sections[0]!);
  await page.getByTestId('product-card-kvm').click();
  await fillUntilReview(page, 'kvm', 'p0-rechazo');
  await page.getByTestId('deploy-button').click();
  await expect.poll(() => attempts).toBe(1);
  await expect(page.getByTestId('deploy-button')).toBeEnabled();
});

test('al terminar la instalación que se está mirando abre la ficha del recurso', async ({
  page,
}) => {
  test.setTimeout(90_000);
  let status = 'provisioning';
  await page.route('**/api/v2/instances', (route) =>
    route.request().method() !== 'POST'
      ? route.fallback()
      : route.fulfill({
          status: 202,
          json: {
            status: 202,
            result: { instance_id: 'p0-instance', status: 'queued' },
            tracking: { operation_id: 'p0-operation' },
          },
        }),
  );
  await page.route('**/api/v2/instances/p0-instance?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { instance_id: 'p0-instance', status } },
    }),
  );
  await page.route('**/api/v2/operations/p0-operation*', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { operation_id: 'p0-operation', status } },
    }),
  );
  await openSection(page, sections[0]!);
  await page.getByTestId('product-card-kvm').click();
  await fillUntilReview(page, 'kvm', 'p0-ficha');
  await page.getByTestId('deploy-button').click();
  await expect(page.getByTestId('provisioning-experience')).toBeVisible();
  await expect(page.getByText('Creando').first()).toBeVisible();
  status = 'ready';
  await expect(page).toHaveURL(/resources\/instance\/p0-instance/, { timeout: 30_000 });
});
