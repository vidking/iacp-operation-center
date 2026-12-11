import { expect, test } from '@playwright/test';

const devConnection = {
  id: 'dev-api-tools-e2e',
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

const prodConnection = {
  ...devConnection,
  id: 'prod-api-tools-e2e',
  name: 'Control Plane PROD fixture',
  endpoint: 'https://prod-iac.fixture.invalid',
  kind: 'controlplane',
  tenantId: 'prod-tenant',
};

const openApi = {
  openapi: '3.1.0',
  info: { title: 'IACP Control Plane', version: 'fixture-live-contract' },
  paths: {
    '/v1/instances': {
      post: {
        operationId: 'createInstance',
        summary: 'Create instance',
        responses: { '202': { description: 'Accepted' } },
      },
    },
    '/v1/plans': {
      get: {
        operationId: 'listPlans',
        summary: 'List plans',
        parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer' } }],
        responses: { '200': { description: 'Plans' } },
      },
    },
  },
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'graphite', fontScale: 'normal', density: 'comfortable' } }),
  );
});

test('explora OpenAPI, ejecuta GET protegido y deja mutaciones fuera del Explorer', async ({
  page,
}) => {
  await page.route('**/api/v2/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        user: { id: 'operator', username: 'operator.test', role: 'Operador', tenant: 'dev-tenant' },
        csrfToken: 'fixture-csrf',
      },
    }),
  );
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({ json: [devConnection, prodConnection] }),
  );
  await page.route('**/api/v2/openapi**', (route) =>
    route.fulfill({ json: { connectionId: devConnection.id, document: openApi } }),
  );

  let submittedOperation = '';
  await page.route('**/api/v2/api-explorer/read', async (route) => {
    const payload = route.request().postDataJSON() as { operationId: string; queryParams: object };
    submittedOperation = payload.operationId;
    expect(payload.queryParams).toEqual({});
    await route.fulfill({
      json: {
        connectionId: devConnection.id,
        status: 200,
        latencyMs: 17,
        result: { plans: [{ plan_id: 'lab-small', name: 'Laboratorio pequeño' }] },
      },
    });
  });

  await page.goto('/app/api-explorer');
  await expect(page.getByRole('heading', { name: 'API Explorer' })).toBeVisible();
  await expect(page.getByText(/fixture-live-contract/)).toBeVisible();
  await expect(page.getByLabel('Fuente')).toContainText('DEV · Control Plane DEV fixture');
  await page.getByRole('button', { name: /GET.*\/v1\/plans/ }).click();
  await page.getByRole('button', { name: 'Ejecutar GET allowlisted' }).click();
  await expect(page.getByRole('region', { name: 'Respuesta HTTP' })).toContainText('lab-small');
  await expect(page.getByRole('region', { name: 'Respuesta HTTP' })).toContainText('17 ms');
  expect(submittedOperation).toBe('listPlans');

  await page.getByRole('button', { name: /POST.*\/v1\/instances/ }).click();
  await expect(page.getByText('Solicitud mutativa no ejecutable desde Explorer')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ejecutar GET allowlisted' })).toHaveCount(0);
});

test('CRM Simulator limita la fuente a DEV y ofrece ambos modos sobre el wizard compartido', async ({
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
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({ json: [prodConnection, devConnection] }),
  );
  await page.route('**/api/v2/environments**', (route) =>
    route.fulfill({
      json: {
        connectionId: devConnection.id,
        default_environment: 'lab',
        environments: [{ environment: 'lab', label: 'Laboratorio' }],
      },
    }),
  );
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({ json: { connectionId: devConnection.id, catalogVersion: 1, items: [] } }),
  );
  await page.route('**/api/v2/plans**', (route) =>
    route.fulfill({ json: { connectionId: devConnection.id, items: [] } }),
  );
  await page.route('**/api/v2/images**', (route) =>
    route.fulfill({ json: { connectionId: devConnection.id, items: [] } }),
  );
  await page.route('**/api/v2/network-profiles**', (route) =>
    route.fulfill({ json: { connectionId: devConnection.id, items: [] } }),
  );
  await page.route('**/api/v2/service-workers**', (route) =>
    route.fulfill({
      json: { connectionId: devConnection.id, items: [], evidence: { available: true } },
    }),
  );
  await page.route('**/api/v2/service-instances**', (route) =>
    route.fulfill({
      json: {
        connectionId: devConnection.id,
        items: [],
        page: { total: 0, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );

  await page.goto('/app/crm-simulator');
  await expect(page.getByRole('heading', { name: 'Provisioning Simulator' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Customer Experience' })).toHaveClass(/selected/);
  await page.getByRole('button', { name: 'Technical Integration' }).click();
  await expect(page.getByText('Technical Integration', { exact: true }).last()).toBeVisible();
  const source = page.getByLabel('IACP connection');
  await expect(source.locator('option')).toHaveCount(2);
  await expect(source.locator('option').nth(1)).toContainText('Control Plane DEV fixture · DEV');
  await expect(source.locator('option').nth(1)).not.toContainText('PROD');
});
