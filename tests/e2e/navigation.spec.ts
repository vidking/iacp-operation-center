import { expect, test } from '@playwright/test';

const session = {
  authenticated: true,
  user: {
    id: 'test-user',
    username: 'operator.test',
    role: 'Administrador',
    tenant: 'test-tenant',
  },
  csrfToken: 'test-csrf',
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v2/session', (route) => route.fulfill({ json: session }));
  await page.route('**/api/v2/overview', (route) =>
    route.fulfill({
      json: {
        connectionState: 'disconnected',
        sources: [],
        source: null,
        evidence: 'not-published',
        activeOperations: null,
        incidents: null,
        lastEvidenceAt: null,
        message: 'Fixture de prueba: el runtime productivo no contiene este dato.',
      },
    }),
  );
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'graphite', fontScale: 'normal' } }),
  );
});

test('cambia de sección al primer clic aunque el upstream sea lento', async ({ page }) => {
  await page.goto('/app/overview');
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  if ((page.viewportSize()?.width ?? 1440) < 700) {
    await page.getByRole('button', { name: 'Abrir navegación' }).click();
  }
  const elapsed = await page.evaluate(() => {
    const link = document.querySelector('a[href="/app/operations"]');
    if (!(link instanceof HTMLElement)) throw new Error('Operations link is not available');
    const started = performance.now();
    link.click();
    return new Promise<number>((resolve, reject) => {
      const check = () => {
        if (window.location.pathname === '/app/operations') {
          resolve(performance.now() - started);
          return;
        }
        if (performance.now() - started > 1000) {
          reject(new Error('La ruta no cambió al primer clic'));
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    });
  });
  expect(elapsed).toBeLessThan(200);
  await expect(page.getByRole('heading', { name: 'Operations' })).toBeVisible();
});

test('abre command palette y cambia tema con teclado y menú', async ({ page }) => {
  await page.goto('/app/overview');
  await page.keyboard.press('Control+K');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByPlaceholder('Ir a un módulo...').fill('Events');
  await page.getByRole('button', { name: /Events/ }).click();
  await expect(page).toHaveURL(/\/app\/events$/);
  await page.locator('.profile-menu summary').click();
  await page.getByRole('button', { name: /Tema/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|graphite/);
});

test('captura el shell responsive con datos de prueba identificados', async ({
  page,
}, testInfo) => {
  await page.goto('/app/overview');
  await expect(page.getByText('Sin fuentes activas', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('overview-fixture.png'), fullPage: true });
});

test('abre el ciclo de vida de una instancia con IP y acceso publicados', async ({
  page,
}, testInfo) => {
  const connection = {
    id: 'controlplane-detail-test',
    name: 'ControlPlane detail fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'fixture-tenant',
    tenantPublished: true,
    dependencies: 'not-published',
    lastValidationAt: '2026-11-20T10:00:00.000Z',
    evidenceAt: '2026-11-20T10:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const instance = {
    instance_id: 'fixture-instance-1',
    name: 'qa-instance-one',
    status: 'ready',
    power_state: 'running',
    vmid: 42001,
    node: 'mng01',
    image: 'ubuntu-2404',
    plan_id: 'kvm-2',
    infrastructure_kind: 'kvm',
    spec: { vcpus: 2, memory_mb: 4096, disk_gb: 100 },
    network_mode: 'static',
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-20T09:30:00.000Z',
    access: {
      status: 'completed',
      username: 'root',
      ssh_authenticated: true,
      cloud_init_complete: true,
      observed_at: '2026-11-20T09:30:00.000Z',
      root_password: 'fixture-password-never-display',
    },
  };
  await page.unroute('**/api/v2/connections');
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  let deletion: unknown = null;
  await page.route('**/api/v2/instances/fixture-instance-1?**', (route) => {
    if (route.request().method() === 'DELETE') {
      deletion = route.request().postDataJSON();
      return route.fulfill({ status: 202, json: { status: 202, result: {} } });
    }
    return route.fulfill({ json: { item: instance } });
  });
  await page.route('**/api/v2/instances/*/power/shutdown?**', (route) => {
    instance.power_state = 'stopped';
    return route.fulfill({ status: 202, json: { status: 202, result: {} } });
  });
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({
      json: {
        items: [instance],
        page: { total: 1, limit: 200, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**/api/v2/workers?**', (route) =>
    route.fulfill({
      json: { items: [], observability: {}, evidence: { state: 'published' } },
    }),
  );
  await page.route('**/api/v2/operations?**', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            operation_id: 'fixture-operation-1',
            instance_id: 'fixture-instance-1',
            kind: 'provision',
            status: 'completed',
            normalized_status: 'completed',
            requested_by: 'qa.operator',
            created_at: '2026-11-20T09:00:00.000Z',
            updated_at: '2026-11-20T09:25:00.000Z',
            events: [],
          },
        ],
        page: { total: 1, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**/api/v2/instances/*/power?**', (route) =>
    route.fulfill({
      json: { item: { power_state: instance.power_state, mutations_available: true } },
    }),
  );
  await page.route('**/api/v2/instances/*/network?**', (route) =>
    route.fulfill({
      json: {
        item: {
          observed_ipv4: ['192.0.2.24'],
          source: 'guest_agent',
          observed_at: '2026-11-20T09:30:00.000Z',
        },
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: { items: [], page: { total: 0, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.goto('/app/instances');
  const fleet = page.getByRole('table', { name: 'Inventario de instancias' });
  await expect(fleet.getByText('192.0.2.24')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Páginas de instancias' })).toHaveCount(0);
  await fleet.getByRole('button', { name: 'Administrar qa-instance-one' }).click();
  const detail = page.getByRole('dialog');
  await expect(detail.getByText('192.0.2.24')).toBeVisible();
  await expect(detail.getByText(/VMID 42001/)).toBeVisible();
  await expect(detail.getByText('4096 MiB')).toBeVisible();
  await expect(detail.getByText('100 GB')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Apagar' })).toBeEnabled();
  await expect(detail.getByRole('button', { name: 'Reiniciar' })).toBeEnabled();
  await expect(detail.getByRole('button', { name: 'Encender' })).toBeDisabled();
  await expect(detail.getByRole('button', { name: 'Eliminar' })).toBeDisabled();
  const scrollRegion = detail.getByRole('region', { name: 'Contenido del detalle' });
  await expect(scrollRegion).toHaveCSS('overflow-y', 'auto');
  await expect(detail.getByText('fixture-operation-1')).toBeVisible();
  await expect(detail.getByText('guest_agent')).toBeVisible();
  await expect(detail.getByText('ssh -p')).toHaveCount(0);
  await expect(detail.getByText('fixture-password-never-display')).toHaveCount(0);
  await detail.screenshot({ path: testInfo.outputPath('instance-detail.png') });
  page.on('dialog', async (confirmation) => {
    expect(confirmation.message()).toContain(instance.instance_id);
    await confirmation.accept();
  });
  await detail.getByRole('button', { name: 'Apagar' }).click();
  await expect(detail.getByRole('button', { name: 'Encender' })).toBeEnabled();
  await detail.getByRole('button', { name: 'Eliminar' }).click();
  await expect.poll(() => deletion).toEqual({ confirm: true });
});

test('muestra una sola confirmación y no reinicia el alcance pendiente', async ({ page }) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-test',
    name: 'ControlPlaneV2 fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'pending-confirmation',
    scopeConfirmed: false,
    mode: 'READ_ONLY',
    active: false,
    tenantId: null,
    tenantPublished: false,
    dependencies: 'not-published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const existing = {
    ...connection,
    id: 'existing-source',
    name: 'Conector existente',
    endpoint: 'https://existing.fixture.invalid',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
  };
  let current = { ...connection };
  let registered = false;
  let activationBody: unknown = null;
  let validationCalls = 0;
  await page.route('**/api/v2/connections', async (route) => {
    if (route.request().method() === 'POST') {
      current = { ...connection };
      registered = true;
      await route.fulfill({ status: 201, json: current });
      return;
    }
    await route.fulfill({ json: registered ? [existing, current] : [existing] });
  });
  await page.route('**/api/v2/connections/*/validate', async (route) => {
    validationCalls += 1;
    await route.fulfill({ json: current });
  });
  await page.route('**/api/v2/connections/*/activate', async (route) => {
    activationBody = route.request().postDataJSON();
    current = {
      ...current,
      status: 'active-partial',
      scopeConfirmed: true,
      mode: 'LIVE',
      active: true,
    };
    await route.fulfill({
      json: {
        ...current,
        message: 'Alcance single-tenant confirmado. La conexión quedó activa',
      },
    });
  });

  await page.goto('/app/connectors');
  await expect(page.getByText('Conector existente')).toBeVisible();
  await page.getByLabel('Nombre').fill('ControlPlaneV2 fixture');
  await page.getByLabel('Endpoint HTTPS permitido').fill('https://fixture.invalid');
  await page.getByLabel('Bearer temporal').fill('fixture-token');
  await page.getByRole('button', { name: 'Agregar y validar' }).click();
  await expect(page.getByText('Confirma el único alcance remoto autorizado')).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(1);

  await page.getByRole('button', { name: 'Conectar', exact: true }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(1);
  expect(validationCalls).toBe(0);

  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Confirmar y conectar' }).click();
  await expect(
    page.getByText('Alcance single-tenant confirmado. La conexión quedó activa'),
  ).toBeVisible();
  expect(activationBody).toEqual({ action: 'activate', confirmSingleTenant: true });
});

test('muestra los seis workers en una grilla uniforme y abre su detalle', async ({ page }) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-workers-test',
    name: 'ControlPlaneV2 dev',
    endpoint: 'https://dev-iac.fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'tenant-workers',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const workers = Array.from({ length: 6 }, (_, index) => ({
    worker_id: `worker-${index + 1}`,
    status: 'idle',
    liveness: 'healthy',
    node: 'mng01',
    queue: 'iacp-operations',
    last_heartbeat: '2026-10-31T00:00:00.000Z',
    heartbeat_age_seconds: index + 1,
    last_operation: {
      operation_id: `operation-${index + 1}`,
      kind: index % 2 === 0 ? 'instance.create' : 'instance.network.discover',
      status: 'completed',
      instance_id: `instance-${index + 1}`,
      vmid: 40000 + index,
      updated_at: '2026-10-31T00:00:00.000Z',
    },
  }));
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/workers**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        available: true,
        source: 'workers',
        items: workers,
        observability: {
          active_operations: 1,
          queue_depth: 0,
          uncertain_operations: 0,
          service_provisioning: {
            dns_status_counts: { published: 2 },
            tls_status_counts: { verified: 1 },
            job_status_counts: { running: 1, uncertain: 1 },
            workers: [
              {
                worker_id: 'service-worker-1',
                status: 'idle',
                last_heartbeat: '2026-10-31T00:00:00.000Z',
              },
            ],
            recent: [
              {
                job_id: 'service-job-fixture',
                is_agent: true,
                application_id: 'openclaw',
                phase: 'recovery',
                state: 'recovery_required',
                error_code: 'SERVICE_EXECUTION_UNCERTAIN',
                auth: {
                  provider: 'openai',
                  mode: 'api_key',
                  model_id: 'fixture-model',
                  status: 'configured',
                },
              },
            ],
          },
        },
        evidence: { source: 'published', available: true, count: 6, reason: null },
      },
    }),
  );
  await page.route('**/api/v2/operations**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: workers.map((worker) => worker.last_operation),
        evidence: { source: 'published', available: true, count: 6, reason: null },
      },
    }),
  );
  await page.route('**/api/v2/events**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [],
        evidence: { source: 'published', available: true, count: 0, reason: null },
      },
    }),
  );

  await page.goto('/app/workers');
  await expect(page.locator('.worker-card')).toHaveCount(6);
  const serviceTelemetry = page.getByRole('region', { name: 'Aprovisionamiento de aplicaciones' });
  const metric = (label: string) =>
    serviceTelemetry.locator('.telemetry-metric').filter({ hasText: label }).locator('strong');
  await expect(metric('Jobs en cola')).toHaveText('0');
  await expect(metric('Jobs inciertos')).toHaveText('1');
  await expect(metric('Esperando API Key')).toHaveText('No publicado');
  await serviceTelemetry.getByText('Workers de aplicaciones').click();
  await expect(serviceTelemetry.getByText('service-worker-1')).toBeVisible();
  await expect(serviceTelemetry.getByText('fixture-model')).toBeVisible();
  await expect(serviceTelemetry.getByText('SERVICE_EXECUTION_UNCERTAIN')).toBeVisible();
  const heights = await page
    .locator('.worker-card')
    .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().height)));
  expect(new Set(heights).size).toBe(1);
  await page.locator('.worker-card').first().click();
  const workerDialog = page.getByRole('dialog');
  await expect(workerDialog).toBeVisible();
  await expect(workerDialog.getByRole('heading', { name: 'worker-1' })).toBeVisible();
  await expect(workerDialog.getByText('Historial de ejecuciones')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('presenta Operations como historial compacto y abre el detalle correlacionado', async ({
  page,
}) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-operations-test',
    name: 'ControlPlaneV2 production',
    endpoint: 'https://iac.fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'tenant-operations',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const operation = {
    operation_id: 'operation-card-1',
    instance_id: 'instance-card-1',
    vmid: 40001,
    kind: 'instance.create',
    status: 'completed',
    normalized_status: 'completed',
    requested_by: 'operator.test',
    created_at: '2026-10-31T00:00:00.000Z',
    updated_at: '2026-10-31T00:02:00.000Z',
  };
  const linkedEvent = {
    event_id: 1,
    operation_id: operation.operation_id,
    kind: 'instance.created',
    status: 'completed',
    occurred_at: '2026-10-31T00:01:00.000Z',
  };
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/operations**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [operation],
        evidence: { source: 'published', available: true, count: 1, reason: null },
      },
    }),
  );
  await page.route('**/api/v2/operations/*', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: operation } }),
  );
  await page.route('**/api/v2/events?**', (route) => {
    const id = new URL(route.request().url()).searchParams.get('operation_id');
    return route.fulfill({
      json: {
        connectionId: connection.id,
        items:
          id === operation.operation_id
            ? Array.from({ length: 24 }, (_, i) => ({ ...linkedEvent, event_id: i + 1 }))
            : [],
        page: {
          total: id === operation.operation_id ? 24 : 0,
          limit: 50,
          offset: 0,
          nextOffset: null,
        },
      },
    });
  });

  await page.goto('/app/operations');
  await expect(page.locator('.remote-record-card')).toHaveCount(1);
  await page.locator('.remote-record-card').click();
  const operationDialog = page.getByRole('dialog');
  await expect(operationDialog).toBeVisible();
  await expect(
    operationDialog.getByRole('heading', { name: 'Aprovisionamiento de instancia' }),
  ).toBeVisible();
  await expect(operationDialog.getByText('Pasos publicados')).toBeVisible();
  const content = operationDialog.getByRole('region', { name: 'Contenido del detalle' });
  await expect
    .poll(() => content.evaluate((node) => node.scrollHeight > node.clientHeight))
    .toBe(true);
  await content.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await expect.poll(() => content.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
});

test('presenta los dominios del servicio y sus registros DNS sin desbordar', async ({
  page,
}, testInfo) => {
  const connection = {
    id: 'controlplane-domains-test',
    name: 'ControlPlane domains fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'fixture-tenant',
    tenantPublished: true,
    dependencies: 'not-published',
    lastValidationAt: '2026-12-07T10:00:00.000Z',
    evidenceAt: '2026-12-07T10:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const service = {
    service_id: 'fixture-service',
    name: 'qa-domains',
    application_id: 'n8n',
    status: 'ready',
  };
  await page.unroute('**/api/v2/connections');
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [service] } }),
  );
  await page.route('**/api/v2/service-instances/fixture-service?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: service } }),
  );
  await page.route('**/api/v2/service-instances/fixture-service/domains?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          primary: null,
          active_primary: null,
          domains: [
            {
              domain_id: 'fixture-domain',
              fqdn: 'automatizaciones.cliente-con-un-nombre-largo.com',
              mode: 'external',
              primary: false,
              status: 'pending_verification',
              tls_status: 'not_configured',
              access_url: null,
              redirect_target: null,
              expires_at: '2026-12-08T10:00:00.000Z',
              generation: 1,
              records: [
                {
                  type: 'TXT',
                  name: '_iacp-verification.automatizaciones.cliente-con-un-nombre-largo.com',
                  value: 'fixture-challenge-value-0123456789-abcdefghi',
                  ttl: 300,
                },
              ],
              guest_action: null,
              publication_verification: null,
            },
          ],
        },
      },
    }),
  );
  await page.goto('/app/applications');
  await page.locator('.service-instance-main').click();
  const panel = page.getByRole('region', { name: 'Dominios del servicio' });
  await expect(panel.getByRole('button', { name: 'Desvincular' })).toBeVisible();
  await panel.getByRole('button', { name: 'Desvincular' }).scrollIntoViewIfNeeded();
  const content = page.getByRole('region', { name: 'Contenido del detalle' });
  expect(await content.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('service-domains-fixture.png') });
});
