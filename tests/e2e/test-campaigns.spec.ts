import { expect, test } from '@playwright/test';

const adminSession = {
  authenticated: true,
  user: { id: 'campaign-admin', username: 'campaign.admin', role: 'Administrador', tenant: 'test' },
  csrfToken: 'csrf-test',
};

const connection = {
  id: 'campaign-connection',
  name: 'IACP DEV fixture',
  endpoint: 'https://fixture.invalid',
  kind: 'controlplane-v2',
  status: 'active',
  scopeConfirmed: true,
  mode: 'LIVE',
  active: true,
  tenantId: null,
  tenantPublished: false,
  dependencies: 'unknown',
  lastValidationAt: '2026-12-11T10:00:00.000Z',
  evidenceAt: null,
  credentialVersion: 1,
  contractFingerprint: 'fixture-contract',
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/session', (route) => route.fulfill({ json: adminSession }));
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'graphite', fontScale: 'normal' } }),
  );
  await page.route('**/api/v2/test-campaigns?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [],
        evidence: { source: 'local-intent', available: true, count: 0, reason: 'Sin campañas.' },
      },
    }),
  );
});

test('registra una campaña y recupera su estado remoto desde el run_id persistido', async ({
  page,
}) => {
  let createPayload: Record<string, unknown> | null = null;
  let heartbeatSent = false;
  await page.unroute('**/api/v2/test-campaigns?**');
  await page.route('**/api/v2/test-campaigns?**', async (route) => {
    if (route.request().method() === 'POST') {
      createPayload = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({
        status: 201,
        json: {
          connectionId: connection.id,
          status: 201,
          result: { run_id: '123456789', state: 'active' },
          tracking: {
            connectionId: connection.id,
            runId: '123456789',
            submissionStatus: 'accepted',
            lastAction: 'create',
            createdAt: '2026-12-11T10:00:00.000Z',
            updatedAt: '2026-12-11T10:00:00.000Z',
            evidence: 'local-intent',
          },
        },
      });
    }
    return route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          {
            connectionId: connection.id,
            runId: '123456789',
            submissionStatus: 'accepted',
            lastAction: heartbeatSent ? 'heartbeat' : 'create',
            createdAt: '2026-12-11T10:00:00.000Z',
            updatedAt: '2026-12-11T10:00:00.000Z',
            evidence: 'local-intent',
          },
        ],
        evidence: { source: 'local-intent', available: true, count: 1, reason: null },
      },
    });
  });
  await page.route('**/api/v2/test-campaigns/123456789?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        status: 200,
        result: { run_id: '123456789', state: 'active', cases: [{ name: 'kvm-prueba-123' }] },
      },
    }),
  );
  await page.route('**/api/v2/test-campaigns/123456789/heartbeat?**', (route) => {
    heartbeatSent = true;
    return route.fulfill({
      json: { connectionId: connection.id, status: 200, result: { accepted: true } },
    });
  });
  await page.goto('/app/test-campaigns');
  await expect(page.getByRole('heading', { name: 'Test Campaigns' })).toBeVisible();
  await page.getByLabel('run_id numérico').fill('123456789');
  await page.getByLabel('Nombre de instancia').fill('kvm-prueba-123');
  await page.getByRole('button', { name: 'Registrar campaña en IACP' }).click();
  await expect(page.getByText('IACP aceptó la solicitud de campaña 123456789.')).toBeVisible();
  expect(createPayload).toMatchObject({
    run_id: '123456789',
    duration_seconds: 14400,
    cases: [{ name: 'kvm-prueba-123', application: 'kvm', isolated_bootstrap: false }],
  });
  await expect(page.getByText('Estado publicado por IACP')).toBeVisible();
  await page.getByRole('button', { name: 'Enviar heartbeat' }).click();
  await expect(page.getByText(/Heartbeat enviado para 123456789/)).toBeVisible();
  expect(heartbeatSent).toBe(true);
});

test('oculta las acciones de campaña a los roles de observación', async ({ page }) => {
  await page.unroute('**/api/v2/session');
  await page.route('**/api/v2/session', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        user: {
          id: 'campaign-viewer',
          username: 'campaign.viewer',
          role: 'Lector',
          tenant: 'test',
        },
        csrfToken: null,
      },
    }),
  );
  await page.goto('/app/test-campaigns');
  await expect(page.getByText('Solo Administrador puede crear o cerrar campañas.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar campaña en IACP' })).toBeDisabled();
});

test('envía el ensayo Multi-CA por caso usando los campos publicados por DEV', async ({
  page,
}, testInfo) => {
  let createPayload: Record<string, unknown> | null = null;
  await page.unroute('**/api/v2/test-campaigns?**');
  await page.route('**/api/v2/test-campaigns?**', async (route) => {
    if (route.request().method() === 'POST') {
      createPayload = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({
        status: 201,
        json: {
          connectionId: connection.id,
          status: 201,
          result: { run_id: '987654321', state: 'active' },
          tracking: {
            connectionId: connection.id,
            runId: '987654321',
            submissionStatus: 'accepted',
            lastAction: 'create',
            evidence: 'local-intent',
          },
        },
      });
    }
    return route.fulfill({ json: { connectionId: connection.id, items: [] } });
  });

  await page.goto('/app/test-campaigns');
  await page.getByLabel('run_id numérico').fill('987654321');
  await page.getByLabel('Nombre de instancia').fill('kvm-service-n8n-123');
  await page.getByLabel('Aplicación').selectOption('n8n');
  await page.getByLabel('Emisor staging preferido').selectOption('google-staging');
  await page.getByLabel('Simular indisponibilidad de google-staging').check();
  await page.getByLabel('Simular indisponibilidad de letsencrypt-staging').check();
  await page.getByLabel('Duración de interrupción del caso 1').fill('120');
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({
    path: testInfo.outputPath('campaign-multica-light-fixture.png'),
    fullPage: true,
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.screenshot({
    path: testInfo.outputPath('campaign-multica-dark-fixture.png'),
    fullPage: true,
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.getByLabel('Autoridad TLS de campaña').selectOption('public');
  await expect(page.getByRole('alert')).toContainText('solo acepta campañas staging');
  await expect(page.getByRole('button', { name: 'Registrar campaña en IACP' })).toBeDisabled();
  await page.getByLabel('Autoridad TLS de campaña').selectOption('staging');
  await page.getByRole('button', { name: 'Registrar campaña en IACP' }).click();

  await expect(page.getByText('IACP aceptó la solicitud de campaña 987654321.')).toBeVisible();
  expect(createPayload).toMatchObject({
    tls_mode: 'staging',
    cases: [
      {
        name: 'kvm-service-n8n-123',
        application: 'n8n',
        acme_issuer: 'google-staging',
        acme_outage_issuers: ['google-staging', 'letsencrypt-staging'],
        acme_outage_seconds: 120,
      },
    ],
  });
});
