import { expect, test, type Page } from '@playwright/test';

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

const lifecycleContract = {
  document: {
    paths: {
      '/v1/instances/{instance_id}': { delete: {} },
      '/v1/instances/{instance_id}/power/start': { post: {} },
      '/v1/instances/{instance_id}/power/shutdown': { post: {} },
      '/v1/instances/{instance_id}/power/reboot': { post: {} },
    },
  },
};

/** En móvil el menú contextual se pliega tras cada elección. */
async function openContextNav(page: Page) {
  const toggle = page.getByRole('button', { name: 'Mostrar navegación del VPS' });
  if (await toggle.isVisible()) await toggle.click();
}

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
  await page.route('**/api/v2/openapi?**', (route) => route.fulfill({ json: lifecycleContract }));
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        items: [],
        page: { total: 0, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**/api/v2/environments**', (route) =>
    route.fulfill({
      json: {
        default_environment: 'lab',
        environments: [{ environment: 'lab', label: 'Laboratorio' }],
      },
    }),
  );
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'graphite', fontScale: 'normal' } }),
  );
});

test('cambia de sección al primer clic aunque el upstream sea lento', async ({ page }) => {
  await page.goto('/app/overview');
  await expect(page.getByRole('heading', { name: 'Tu espacio cloud' })).toBeVisible();
  if (await page.getByRole('button', { name: 'Abrir navegación' }).isVisible()) {
    await page.getByRole('button', { name: 'Abrir navegación' }).click();
  }
  const elapsed = await page.evaluate(() => {
    const link = document.querySelector('a[href="/app/instances"]');
    if (!(link instanceof HTMLElement)) throw new Error('VPS link is not available');
    const started = performance.now();
    link.click();
    return new Promise<number>((resolve, reject) => {
      const check = () => {
        if (window.location.pathname === '/app/instances') {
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
  // Keep the assertion below the perceptible transition budget while allowing
  // the container scheduler a small amount of jitter on the largest viewport.
  expect(elapsed).toBeLessThan(300);
  await expect(page).toHaveURL(/\/app\/instances$/);
});

test('abre el módulo AI Agents desde la navegación', async ({ page }) => {
  await page.goto('/app/overview');
  if (await page.getByRole('button', { name: 'Abrir navegación' }).isVisible()) {
    await page.getByRole('button', { name: 'Abrir navegación' }).click();
  }
  await page.getByRole('link', { name: 'Agentes IA' }).click();
  await expect(page).toHaveURL(/\/app\/agents$/);
  await expect(page.getByRole('heading', { name: 'AI Agents' })).toBeVisible();
});

test('abre command palette y cambia tema con teclado y menú', async ({ page }) => {
  await page.goto('/app/overview');
  await page.keyboard.press('Control+K');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByPlaceholder('Ir a un módulo...').fill('Events');
  await page.getByRole('button', { name: /Events/ }).click();
  await expect(page).toHaveURL(/\/app\/events$/);
  await page.locator('.profile-menu summary').click();
  await page.getByRole('button', { name: /modo (claro|oscuro)/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', /light|graphite/);
});

test('captura el shell responsive con datos de prueba identificados', async ({
  page,
}, testInfo) => {
  await page.goto('/app/overview');
  await expect(page.getByText('Sin fuentes activas', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('overview-fixture.png'), fullPage: true });
  const connectionId = 'portal-home-fixture';
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [{ id: connectionId, name: 'Laboratorio', kind: 'controlplane-v2', active: true }],
    }),
  );
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [
          {
            instance_id: 'portal-server-fixture',
            name: 'Atlas VPS',
            plan_id: 'KVM 2',
            status: 'ready',
          },
        ],
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [
          {
            service_id: 'portal-app-fixture',
            name: 'Automatización',
            application_id: 'n8n',
            status: 'ready',
            publication: { fqdn: 'automation.example.test' },
          },
          {
            service_id: 'portal-agent-fixture',
            name: 'Asistente',
            application_id: 'openclaw',
            status: 'ready',
          },
        ],
      },
    }),
  );
  await page.reload();
  await expect(page.getByRole('link', { name: /Atlas VPS/ })).toHaveAttribute(
    'href',
    /resources\/instance\/portal-server-fixture/,
  );
  await expect(page.getByRole('link', { name: /Automatización/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Asistente/ })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Navegación principal' }).getByText('Operations'),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('portal-home-populated-fixture.png'),
    fullPage: true,
  });
});

test('presenta el resumen del VPS con aplicaciones y acciones en contexto', async ({
  page,
}, testInfo) => {
  const connectionId = 'resource-summary-fixture-connection';
  const instanceId = 'resource-summary-fixture-vps';
  const serviceId = 'resource-summary-fixture-service';
  const connection = {
    id: connectionId,
    name: 'Laboratorio de interfaz',
    endpoint: 'https://dev.fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'fixture-tenant',
    tenantPublished: true,
    credentialVersion: 1,
  };
  const instance = {
    instance_id: instanceId,
    name: 'qa-kvm-referencia',
    status: 'ready',
    power_state: 'running',
    vmid: 42002,
    plan_id: 'kvm-2',
    image_id: 'ubuntu-2404',
    image: 'Ubuntu 24.04',
    spec: { vcpus: 2, memory_mb: 4096, disk_gb: 100 },
    network_allocation: { status: 'allocated', address: '192.0.2.42' },
    access: { username: 'root', ssh_authenticated: true },
  };
  const application = {
    service_id: serviceId,
    instance_id: instanceId,
    application_id: 'n8n',
    display_name: 'Automatización',
    name: 'Automatización',
    status: 'ready',
    normalized_status: 'ready',
    container_count: 1,
    publication: { fqdn: 'automation.fixture.invalid' },
    access_url: 'https://automation.fixture.invalid',
  };

  await page.route('**/api/v2/**', (route) =>
    route.fulfill({
      json: { item: {}, items: [], page: { total: 0, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/session', (route) => route.fulfill({ json: session }));
  await page.route('**/api/v2/settings**', (route) =>
    route.fulfill({ json: { theme: 'light', fontScale: 'normal' } }),
  );
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances/resource-summary-fixture-vps?**', (route) =>
    route.fulfill({ json: { item: instance } }),
  );
  await page.route('**/api/v2/instances/resource-summary-fixture-vps/power?**', (route) =>
    route.fulfill({ json: { item: { power_state: 'running', mutations_available: true } } }),
  );
  await page.route('**/api/v2/instances/resource-summary-fixture-vps/network?**', (route) =>
    route.fulfill({
      json: {
        item: {
          status: 'published',
          remote_status: 'observed',
          observed_ipv4: ['192.0.2.42'],
          observed_at: '2026-12-22T18:00:00Z',
        },
      },
    }),
  );
  await page.route(
    '**/api/v2/instances/resource-summary-fixture-vps/maintenance/capabilities?**',
    (route) => route.fulfill({ json: { item: { metrics: true } } }),
  );
  await page.route(
    '**/api/v2/instances/resource-summary-fixture-vps/maintenance/metrics?**',
    (route) =>
      route.fulfill({
        json: {
          item: {
            current: {
              cpu_percent: 12,
              memory_used_bytes: 1073741824,
              memory_total_bytes: 4294967296,
              root_filesystem_used_bytes: 21474836480,
              root_filesystem_size_bytes: 107374182400,
              network_in_bytes: 12_000_000_000,
              network_out_bytes: 8_000_000_000,
            },
          },
        },
      }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: { items: [application], page: { total: 1, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/service-instances/resource-summary-fixture-service?**', (route) =>
    route.fulfill({ json: { item: application } }),
  );
  await page.route(
    '**/api/v2/service-instances/resource-summary-fixture-service/provisioning?**',
    (route) => route.fulfill({ json: { item: {} } }),
  );
  await page.route(
    '**/api/v2/service-instances/resource-summary-fixture-service/manage/management?**',
    (route) =>
      route.fulfill({
        json: {
          item: {
            mode: 'managed',
            available: true,
            scope: ['console-vps'],
            capabilities: {},
            actions: [],
          },
        },
      }),
  );
  await page.route('**/api/v2/openapi?**', (route) =>
    route.fulfill({
      json: {
        document: {
          paths: {
            '/v1/instances/{instance_id}': { delete: {} },
            '/v1/instances/{instance_id}/power/start': { post: {} },
            '/v1/instances/{instance_id}/power/shutdown': { post: {} },
            '/v1/instances/{instance_id}/power/reboot': { post: {} },
            '/v1/instances/{instance_id}/console-sessions': { post: {} },
          },
        },
      },
    }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { items: [{ plan_id: 'kvm-2', name: 'KVM 2', vcpus: 2 }] } }),
  );
  await page.route('**/api/v2/images?**', (route) =>
    route.fulfill({ json: { items: [{ image_id: 'ubuntu-2404', display_name: 'Ubuntu 24.04' }] } }),
  );
  await page.addInitScript(() => window.localStorage.setItem('iacoc-v2-theme', 'light'));

  await page.goto(
    `/app/resources/instance/${instanceId}?connection=${connectionId}&section=Overview`,
  );
  await expect(page.getByRole('navigation', { name: 'Navegación del VPS' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Resumen', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mis aplicaciones' })).toBeVisible();
  await expect(page.getByText('Automatización', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Abrir app/ })).toHaveAttribute(
    'href',
    'https://automation.fixture.invalid',
  );
  await expect(page.getByRole('region', { name: 'Servidor', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Más acciones de energía' }).click();
  await expect(page.getByRole('button', { name: 'Apagar' })).toBeVisible();
  const startAction = page.getByRole('button', { name: 'Encender' });
  await expect(startAction).toBeDisabled();
  await expect(startAction).toHaveCSS('opacity', '0.76');
  const disabledActionBackground = await startAction.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  );
  const metricSurfaceBackground = await page
    .locator('.portal-usage-grid > div')
    .first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(disabledActionBackground).toBe(metricSurfaceBackground);
  const columns = await page
    .locator('.portal-resource-app-grid')
    .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(testInfo.project.name === 'mobile' ? 1 : 2);
  const appGridWidth = await page
    .locator('.portal-resource-app-grid')
    .evaluate((element) => element.getBoundingClientRect().width);
  const applicationSectionWidth = await page
    .locator('.portal-resource-apps')
    .evaluate((element) => element.getBoundingClientRect().width);
  expect(appGridWidth / applicationSectionWidth).toBeGreaterThan(0.95);

  if (testInfo.project.name === 'desktop') {
    await page.screenshot({
      path: testInfo.outputPath('vps-summary-light-fixture.png'),
      fullPage: true,
    });
    await page.locator('.profile-menu summary').click();
    await page.getByRole('button', { name: /modo (claro|oscuro)/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite');
    await page.locator('.profile-menu summary').click();
    await page.screenshot({
      path: testInfo.outputPath('vps-summary-dark-fixture.png'),
      fullPage: true,
    });
  }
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
    return route.fulfill({
      status: 202,
      json: { status: 202, result: { operation_id: 'fixture-power-shutdown' } },
    });
  });
  await page.route('**/api/v2/operations/fixture-power-shutdown?**', (route) =>
    route.fulfill({ json: { item: { status: 'succeeded' } } }),
  );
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
  const fleet = page.getByRole('region', { name: 'Mis servidores' });
  await fleet.locator('.instance-ip').scrollIntoViewIfNeeded();
  await expect(fleet.getByText('192.0.2.24')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Páginas de instancias' })).toHaveCount(0);
  await fleet.getByRole('button', { name: 'Detalles y acciones' }).click();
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
    expect(confirmation.message()).toContain(instance.name);
    await confirmation.accept();
  });
  await detail.getByRole('button', { name: 'Apagar' }).click();
  await expect(detail.getByRole('button', { name: 'Encender' })).toBeEnabled();
  const remove = detail.getByRole('button', { name: 'Eliminar' });
  await expect(remove).toBeEnabled();
  await remove.click();
  const deleteDialog = page.getByRole('dialog', { name: 'Eliminar VPS' });
  await expect(deleteDialog).toContainText('IACP elimina este VPS.');
  const confirmRemoval = deleteDialog.getByRole('button', { name: 'Confirmar eliminación' });
  await expect(confirmRemoval).toBeDisabled();
  await deleteDialog.getByLabel('Para confirmar, escribe el nombre del VPS').fill(instance.name);
  await expect(confirmRemoval).toBeEnabled();
  await expect.poll(() => deletion).toBeNull();
  await confirmRemoval.click();
  await expect.poll(() => deletion).toEqual({ confirm: true });
});

test('muestra una sola confirmación y no reinicia el alcance pendiente', async ({
  page,
}, testInfo) => {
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

  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { items: [{ plan_id: 'fixture-kvm' }] } }),
  );
  await page.goto('/app/connectors');
  await expect(page.getByText('Conector existente')).toBeVisible();
  await page.getByRole('button', { name: 'Preparar conexión DEV' }).click();
  await expect(page.getByLabel('Endpoint HTTPS permitido')).toHaveValue(
    'https://dev-iac.cyberfuel.com',
  );
  await expect(page.getByLabel('Bearer temporal')).toHaveValue('');
  await page.screenshot({
    path: testInfo.outputPath('dev-onboarding-fixture.png'),
    fullPage: true,
  });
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
  const discovery = page.getByRole('region', { name: 'Descubrimiento DEV' });
  await expect(discovery.getByText('Ambientes: lab')).toBeVisible();
  await expect(discovery.getByText('Planes publicados: 1')).toBeVisible();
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
}, testInfo) => {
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

  await page.route('**/api/v2/network/retained-addresses?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [
          {
            address: '192.0.2.10',
            instance_id: 'instance-card-1',
            name: 'fixture-retirada',
            domains: ['cliente.example.test'],
            reason: 'external_dns_pointing',
            escalated: false,
            next_check_at: null,
          },
        ],
      },
    }),
  );
  await page.goto('/app/operations');
  await expect(page.locator('.remote-record-card')).toHaveCount(1);
  await page.getByText('Direcciones pendientes de liberación', { exact: true }).click();
  await expect(page.getByRole('cell', { name: '192.0.2.10' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('retained-addresses-fixture.png'),
    fullPage: true,
  });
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

test('abre el workspace contextual desde el inventario de aplicaciones', async ({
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
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        catalogVersion: 1,
        items: [{ application_id: 'n8n', category: 'web_app', enabled: true, managed_dns: true }],
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [service] } }),
  );
  await page.route('**/api/v2/service-instances/fixture-service?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: service } }),
  );
  await page.route('**/api/v2/service-instances/fixture-service/manage/management?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { mode: 'managed', available: true, actions: [], capabilities: {} },
      },
    }),
  );
  await page.goto('/app/applications');
  await page.locator('.service-instance-main').click();
  await expect(page).toHaveURL(/\/app\/resources\/service\/fixture-service/);
  await expect(
    page.getByRole('heading', { name: 'Administración de n8n', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Centro de n8n' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'n8n', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('application-workspace-dark-fixture.png') });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
    window.localStorage.setItem('iacoc-v2-theme', 'light');
  });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.screenshot({ path: testInfo.outputPath('application-workspace-light-fixture.png') });
});

test('correlaciona el VMID del inventario en eventos sin VMID duplicado', async ({ page }) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-events-test',
    name: 'ControlPlaneV2 dev',
    endpoint: 'https://dev-iac.fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'tenant-events',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const event = {
    event_id: 'event-trace-1',
    operation_id: 'operation-trace-1',
    instance_id: 'instance-trace-1',
    instance_name: 'trace-vm-01',
    code: 'instance.create.started',
    status: 'running',
    occurred_at: '2026-10-31T00:01:00.000Z',
    worker_id: 'worker-5',
  };
  const operation = {
    operation_id: 'operation-trace-1',
    instance_id: 'instance-trace-1',
    kind: 'instance.create',
    status: 'running',
    normalized_status: 'running',
  };
  const instance = {
    instance_id: 'instance-trace-1',
    name: 'trace-vm-01',
    status: 'ready',
    vmid: 40042,
    node: 'mng01',
  };
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/events**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [event],
        evidence: { source: 'published', available: true, count: 1, reason: null },
      },
    }),
  );
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [instance],
        evidence: { source: 'published', available: true, count: 1, reason: null },
      },
    }),
  );
  await page.route('**/api/v2/instances/instance-trace-1**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: instance } }),
  );
  await page.route('**/api/v2/operations/operation-trace-1**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: operation } }),
  );

  await page.goto('/app/events');
  await expect(page.locator('select').first()).toHaveValue(connection.id);
  await expect(page.locator('.remote-record-card')).toHaveCount(1);
  await page.locator('.remote-record-card').click();
  const eventDialog = page.getByRole('dialog');
  await expect(eventDialog).toBeVisible();
  await expect(eventDialog.getByText('40042', { exact: true })).toBeVisible();
  await expect(
    eventDialog.locator('.detail-fact').filter({ hasText: 'Solicitado por' }).locator('strong'),
  ).toHaveText('ControlPlaneV2 dev');
});

test('completa nodo e IP de aplicaciones solo mediante instance_id publicado', async ({
  page,
}, testInfo) => {
  const connectionId = 'service-inventory-exact-link-test';
  await page.unroute('**/api/v2/connections');
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [
        {
          id: connectionId,
          name: 'Laboratorio DEV',
          endpoint: 'https://dev-iac.fixture.invalid',
          kind: 'controlplane-v2',
          status: 'active',
          active: true,
          scopeConfirmed: true,
        },
      ],
    }),
  );
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [
          {
            instance_id: 'instance-exact-1',
            name: 'orion-managed',
            status: 'ready',
            power_state: 'running',
            node: 'mng01',
            vmid: 40087,
            ip_addresses: ['203.0.113.82'],
          },
          {
            instance_id: 'instance-same-name-only',
            name: 'legacy-guess',
            status: 'ready',
            power_state: 'running',
            node: 'mng02',
            vmid: 40088,
            ip_addresses: ['203.0.113.83'],
          },
        ],
        page: { limit: 25, offset: 0, total: 2, hasMore: false },
      },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [
          {
            service_id: 'service-exact-1',
            instance_id: 'instance-exact-1',
            name: 'orion-managed',
            application_id: 'n8n',
            status: 'ready',
            infrastructure_status: 'ready',
          },
          {
            service_id: 'service-no-relation',
            name: 'legacy-guess',
            application_id: 'hermes',
            status: 'ready',
            infrastructure_status: 'ready',
          },
          {
            service_id: 'service-detail-only',
            instance_id: 'instance-detail-only',
            name: 'files-managed',
            application_id: 'nextcloud',
            status: 'ready',
            infrastructure_status: 'ready',
          },
        ],
        page: { limit: 25, offset: 0, total: 3, hasMore: false },
      },
    }),
  );
  await page.route('**/api/v2/instances/instance-detail-only**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        item: {
          instance_id: 'instance-detail-only',
          name: 'files-managed-vps',
          status: 'ready',
          power_state: 'running',
          node: 'mng03',
          vmid: 40089,
          ip_addresses: ['203.0.113.84'],
        },
      },
    }),
  );
  await page.route('**/api/v2/images?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [{ image_id: 'ubuntu-2404', display_name: 'Ubuntu 24.04 LTS' }],
      },
    }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [{ plan_id: 'kvm-2', display_name: 'KVM 2' }],
      },
    }),
  );

  await page.goto('/app/instances');
  await expect(page.getByRole('heading', { name: 'Mis servidores' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mis aplicaciones' })).toBeVisible();
  await expect(page.locator('.fleet-table')).toHaveCount(0);
  const cards = page.locator('.hpanel-application-grid .hpanel-service-card');
  await expect(cards).toHaveCount(3);
  const exactRelation = cards.filter({ hasText: 'orion-managed' });
  await expect(exactRelation).toContainText('mng01');
  await expect(exactRelation).toContainText('40087');
  await expect(exactRelation).toContainText('203.0.113.82');
  await expect(exactRelation).toContainText('Encendida');

  const nameOnly = cards.filter({ hasText: 'legacy-guess' });
  await expect(nameOnly).not.toContainText('mng02');
  await expect(nameOnly).not.toContainText('40088');
  await expect(nameOnly).not.toContainText('203.0.113.83');
  await expect(nameOnly).toContainText('IACP no publicó una asociación de servidor');

  const detailRelation = cards.filter({ hasText: 'files-managed' });
  await expect(detailRelation).toContainText('mng03');
  await expect(detailRelation).toContainText('40089');
  await expect(detailRelation).toContainText('203.0.113.84');
  await expect(exactRelation).toContainText('Infraestructura');
  await expect(exactRelation).toContainText('IP pública');
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    if (viewport.width <= 760) {
      expect(
        await page
          .locator('.hpanel-application-grid')
          .evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBeTruthy();
      await expect(cards.first()).toBeVisible();
    }
    await page.screenshot({
      path: testInfo.outputPath(
        `applications-with-associated-vps-${viewport.width}x${viewport.height}-fixture.png`,
      ),
      fullPage: true,
    });
  }
});

test('bloquea energía y eliminación mientras IACP publica una operación activa', async ({
  page,
}) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-active-operation-test',
    name: 'ControlPlaneV2 dev',
    endpoint: 'https://dev-iac.fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active-partial',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'tenant-active-operation',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const instance = {
    instance_id: 'instance-active-operation-1',
    name: 'active-operation-vm',
    status: 'ready',
    power_state: 'running',
    vmid: 40043,
    node: 'mng01',
    plan_id: 'kvm-1',
    image_id: 'ubuntu-2404',
  };
  const operation = {
    operation_id: 'operation-active-1',
    instance_id: instance.instance_id,
    kind: 'instance.provision',
    status: 'running',
    normalized_status: 'running',
    created_at: '2026-10-31T00:00:00.000Z',
    updated_at: '2026-10-31T00:01:00.000Z',
  };
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, items: [instance], evidence: { source: 'published' } },
    }),
  );
  await page.route('**/api/v2/instances/instance-active-operation-1', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: instance } }),
  );
  await page.route('**/api/v2/instances/instance-active-operation-1/power**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { power_state: 'running', mutations_available: false },
      },
    }),
  );
  await page.route('**/api/v2/instances/instance-active-operation-1/network**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, item: { ip_addresses: [], status: 'not-published' } },
    }),
  );
  await page.route('**/api/v2/plans**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        items: [{ plan_id: 'kvm-1', vcpus: 1, memory_mb: 2048, disk_gb: 50 }],
      },
    }),
  );
  await page.route('**/api/v2/operations**', (route) =>
    route.fulfill({
      json: { connectionId: connection.id, items: [operation], evidence: { source: 'published' } },
    }),
  );

  await page.goto('/app/instances');
  await page.getByRole('button', { name: 'Detalles y acciones' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('group', { name: 'Encender no disponible' }).focus();
  await expect(dialog.getByText(/IACP informa que hay una operación activa/).first()).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Apagar', exact: true })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Reiniciar', exact: true })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Eliminar VPS', exact: true })).toBeDisabled();
});

test('muestra eliminadas solo en el historial explícito', async ({ page }) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-history-test',
    name: 'ControlPlaneV2 history fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'test-tenant',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const requests: URL[] = [];
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const deleted = url.searchParams.get('include_deleted') === 'true';
    await route.fulfill({
      json: {
        connectionId: connection.id,
        items: deleted
          ? [{ instance_id: 'deleted-history-1', name: 'deleted-history-vm', status: 'deleted' }]
          : [{ instance_id: 'active-history-1', name: 'active-history-vm', status: 'ready' }],
        evidence: { source: 'published', available: true, count: 1, reason: null },
      },
    });
  });
  await page.goto('/app/instances');
  await expect(page.getByText('active-history-vm', { exact: true })).toBeVisible();
  await page.locator('select').nth(1).selectOption('deleted');
  await expect(page.getByText('deleted-history-vm', { exact: true })).toBeVisible();
  expect(requests.some((url) => url.searchParams.get('include_deleted') === 'true')).toBe(true);
});

test('incluye fallidas apagadas en el filtro de apagadas y excluye eliminadas', async ({
  page,
}) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-stopped-test',
    name: 'ControlPlaneV2 stopped fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'test-tenant',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const requests: URL[] = [];
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', async (route) => {
    const url = new URL(route.request().url());
    requests.push(url);
    const includeDeleted = url.searchParams.get('include_deleted') === 'true';
    await route.fulfill({
      json: {
        connectionId: connection.id,
        items: includeDeleted
          ? [
              {
                instance_id: 'failed-stopped-1',
                name: 'failed-stopped-vm',
                status: 'failed',
                power_state: 'stopped',
                vmid: 40005,
              },
              {
                instance_id: 'deleted-stopped-1',
                name: 'deleted-stopped-vm',
                status: 'deleted',
                power_state: 'stopped',
                vmid: 40006,
              },
            ]
          : [{ instance_id: 'ready-1', name: 'ready-vm', status: 'ready', power_state: 'running' }],
        evidence: {
          source: 'published',
          available: true,
          count: includeDeleted ? 2 : 1,
          reason: null,
        },
      },
    });
  });
  await page.goto('/app/instances');
  await expect(page.getByText('ready-vm', { exact: true })).toBeVisible();
  await page.locator('select').nth(1).selectOption('stopped');
  await expect(page.getByText('failed-stopped-vm', { exact: true })).toBeVisible();
  await expect(page.getByText('deleted-stopped-vm', { exact: true })).toHaveCount(0);
  expect(requests.some((url) => url.searchParams.get('include_deleted') === 'true')).toBe(true);
});

test('permite a IACP limpiar una provisión fallida sin VMID y exige confirmar el nombre', async ({
  page,
}) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-failed-cleanup-test',
    name: 'ControlPlaneV2 failed fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'test-tenant',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const failed = {
    instance_id: 'failed-no-vmid-1',
    name: 'failed-without-vmid',
    status: 'failed',
    power_state: null,
    vmid: null,
  };
  let deleteRequest: { method: string; body: unknown } | null = null;
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [failed] } }),
  );
  await page.route('**/api/v2/instances/failed-no-vmid-1?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: failed } }),
  );
  await page.route('**/api/v2/instances/failed-no-vmid-1/power?**', (route) =>
    route.fulfill({ status: 404, json: { error: 'POWER_NOT_PUBLISHED' } }),
  );
  await page.route('**/api/v2/instances/failed-no-vmid-1/network?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { status: 'unavailable' } } }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/operations?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/instances/failed-no-vmid-1?**', async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    deleteRequest = { method: route.request().method(), body: route.request().postDataJSON() };
    await route.fulfill({
      status: 202,
      json: { status: 202, result: { operation_id: 'delete-1' } },
    });
  });
  await page.route('**/api/v2/operations/delete-1?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { status: 'succeeded' } } }),
  );
  await page.goto('/app/instances');
  await page.locator('select').nth(1).selectOption('failed');
  const target = page.getByRole('article').filter({ hasText: 'failed-without-vmid' });
  await target.locator('.instance-ip').scrollIntoViewIfNeeded();
  await target.getByRole('button', { name: 'Detalles y acciones' }).click();
  const detail = page.getByRole('dialog', { name: 'failed-without-vmid' });
  const deleteButton = detail.getByRole('button', { name: 'Eliminar VPS', exact: true });
  await expect(deleteButton).toBeEnabled();
  await deleteButton.click();
  const confirmation = page.getByRole('dialog', { name: 'Limpiar provisión' });
  await expect(confirmation).toContainText('IACP verificará la provisión fallida');
  await expect(confirmation).toContainText('reservas o recursos físicos pendientes');
  const confirm = confirmation.getByRole('button', { name: 'Confirmar limpieza' });
  await expect(confirm).toBeDisabled();
  await confirmation.getByLabel('Para confirmar, escribe el nombre del VPS').fill(failed.name);
  await expect(confirm).toBeEnabled();
  expect(deleteRequest).toBeNull();
  await confirm.click();
  await expect.poll(() => deleteRequest).not.toBeNull();
  expect(deleteRequest).toEqual({ method: 'DELETE', body: { confirm: true } });
});

test('bloquea la limpieza de un registro pendiente mientras IACP no publique elegibilidad', async ({
  page,
}) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-pending-cleanup-test',
    name: 'ControlPlaneV2 pending cleanup fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'test-tenant',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const pending = {
    instance_id: 'pending-no-vmid-1',
    name: 'pending-without-vmid',
    status: 'pending',
    power_state: null,
    vmid: null,
  };
  let deleteRequest: { method: string; body: unknown } | null = null;
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [pending] } }),
  );
  await page.route('**/api/v2/instances/pending-no-vmid-1?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: pending } }),
  );
  await page.route('**/api/v2/instances/pending-no-vmid-1/power?**', (route) =>
    route.fulfill({ status: 404, json: { error: 'POWER_NOT_PUBLISHED' } }),
  );
  await page.route('**/api/v2/instances/pending-no-vmid-1/network?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { status: 'unavailable' } } }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/operations?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/instances/pending-no-vmid-1?**', async (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    deleteRequest = { method: route.request().method(), body: route.request().postDataJSON() };
    await route.fulfill({
      status: 202,
      json: { status: 202, result: { operation_id: 'delete-pending-1' } },
    });
  });
  await page.goto('/app/instances');
  await page.locator('select').nth(1).selectOption('pending');
  const target = page.getByRole('article').filter({ hasText: 'pending-without-vmid' });
  await target.locator('.instance-ip').scrollIntoViewIfNeeded();
  await target.getByRole('button', { name: 'Detalles y acciones' }).click();
  const detail = page.getByRole('dialog', { name: 'pending-without-vmid' });
  const deleteButton = detail.getByRole('button', { name: 'Eliminar VPS', exact: true });
  await expect(deleteButton).toBeDisabled();
  const unavailable = detail.getByRole('group', { name: 'Eliminar VPS no disponible' });
  await unavailable.focus();
  await expect(unavailable.getByRole('tooltip')).toContainText(
    'IACP todavía no confirma que el VPS esté listo',
  );
  expect(deleteRequest).toBeNull();
});

test('reintenta una consulta de red temporalmente no disponible', async ({ page }) => {
  await page.unroute('**/api/v2/connections');
  const connection = {
    id: 'controlplane-v2-network-retry-test',
    name: 'ControlPlaneV2 network retry fixture',
    endpoint: 'https://fixture.invalid',
    kind: 'controlplane-v2',
    status: 'active',
    scopeConfirmed: true,
    mode: 'LIVE',
    active: true,
    tenantId: 'test-tenant',
    tenantPublished: true,
    dependencies: 'published',
    lastValidationAt: '2026-10-31T00:00:00.000Z',
    evidenceAt: '2026-10-31T00:00:00.000Z',
    credentialVersion: 1,
    contractFingerprint: 'fixture-contract',
  };
  const instance = {
    instance_id: 'network-retry-1',
    name: 'network-retry-vm',
    status: 'ready',
    power_state: 'running',
    vmid: 40099,
    ip_addresses: [],
  };
  let networkRequests = 0;
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [instance] } }),
  );
  await page.route('**/api/v2/instances/network-retry-1?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: instance } }),
  );
  await page.route('**/api/v2/instances/network-retry-1/power?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { power_state: 'running' } } }),
  );
  await page.route('**/api/v2/instances/network-retry-1/network?**', async (route) => {
    networkRequests += 1;
    if (networkRequests === 1) {
      await route.fulfill({ status: 502, json: { code: 'UPSTREAM_UNAVAILABLE' } });
      return;
    }
    await route.fulfill({
      json: {
        connectionId: connection.id,
        item: { status: 'published', observed_ipv4: ['192.168.3.222'] },
      },
    });
  });
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.route('**/api/v2/operations?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, items: [] } }),
  );
  await page.goto('/app/instances');
  const target = page.getByRole('article').filter({ hasText: 'network-retry-vm' });
  await target.locator('.instance-ip').scrollIntoViewIfNeeded();
  await target.getByRole('button', { name: 'Detalles y acciones' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('192.168.3.222').first()).toBeVisible();
  expect(networkRequests).toBeGreaterThanOrEqual(2);
});

test('administra un servicio desde el espacio contextual con evidencia de IACP', async ({
  page,
}, testInfo) => {
  // This journey exercises multiple mutations, evidence refreshes and screens.
  test.setTimeout(90_000);
  const connection = {
    id: 'workspace-fixture',
    kind: 'controlplane-v2',
    mode: 'LIVE',
    scopeConfirmed: true,
    active: true,
    status: 'active-partial',
    name: 'DEV fixture',
    endpoint: 'https://dev.fixture.invalid',
  };
  const service = {
    service_id: 'qa-resource',
    instance_id: 'qa-resource-instance',
    name: 'Automation Lab',
    application_id: 'n8n',
    status: 'ready',
    publication: {
      fqdn: 'automation.example.test',
      dns_status: 'published',
      tls_status: 'verified',
      tls_observation: { valid_until: '2027-01-12T00:00:00Z' },
    },
  };
  await page.route('**/api/v2/service-instances/qa-resource/provisioning?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { status: 'ready' } } }),
  );
  await page.route('**/api/v2/service-instances/qa-resource/domains?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          primary: null,
          active_primary: null,
          domains: [
            {
              domain_id: 'fixture-domain',
              fqdn: 'alias.example.test',
              status: 'public_dns_verified',
              tls_status: 'not_configured',
              primary: false,
              records: [],
              access_url: null,
              redirect_target: null,
              guest_action: { operations: [{ action: 'activate-alias', label: 'Activar alias' }] },
            },
          ],
        },
      },
    }),
  );
  let managed = true;
  let commands = 0;
  let projectRevision = 2;
  let publishedRevision = 2;
  let emptyInstanceMaintenanceRequests = 0;
  await page.route('**/api/v2/instances//maintenance/capabilities?**', (route) => {
    emptyInstanceMaintenanceRequests += 1;
    return route.fulfill({ status: 400, json: { code: 'INSTANCE_ID_REQUIRED' } });
  });
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances/qa-resource-instance?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: {
          instance_id: 'qa-resource-instance',
          name: 'qa-automation-vps',
          status: 'ready',
          normalized_status: 'ready',
          vmid: 42003,
        },
      },
    }),
  );
  await page.route('**/api/v2/instances/qa-resource-instance/power?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { power_state: 'running', mutations_available: true },
      },
    }),
  );
  await page.route('**/api/v2/instances/qa-resource-instance/network?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { status: 'published', observed_ipv4: ['192.0.2.43'] },
      },
    }),
  );
  await page.route(
    '**/api/v2/instances/qa-resource-instance/maintenance/capabilities?**',
    (route) => route.fulfill({ json: { connectionId: connection.id, item: { metrics: false } } }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({
      json: { items: [], page: { total: 0, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/images?**', (route) =>
    route.fulfill({
      json: { items: [], page: { total: 0, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: { items: [service], page: { total: 1, limit: 100, offset: 0, nextOffset: null } },
    }),
  );
  await page.route('**/api/v2/openapi?**', (route) =>
    route.fulfill({
      json: {
        document: {
          paths: {
            '/v1/instances/{instance_id}': { delete: {} },
            '/v1/instances/{instance_id}/power/start': { post: {} },
            '/v1/instances/{instance_id}/power/shutdown': { post: {} },
            '/v1/instances/{instance_id}/power/reboot': { post: {} },
            '/v1/instances/{instance_id}/console-sessions': { post: {} },
          },
        },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/qa-resource?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: service } }),
  );
  await page.route('**/api/v2/service-instances/qa-resource/delegations?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { delegations: [], capabilities: {} },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/qa-resource/manage/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let item: Record<string, unknown>;
    if (path.endsWith('/management'))
      item = {
        mode: managed ? 'managed' : 'self_managed',
        available: managed,
        actions: ['status', 'logs'],
        capabilities: {
          docker: true,
          projects: true,
          operation: true,
          application: true,
          environment: true,
          applicationSchema: true,
          validateEnvironment: true,
          applyEnvironment: true,
          applyDomain: true,
          revokeManagement: true,
          validateProject: true,
          createProject: true,
          updateProject: true,
          projectVariables: true,
          applyProjectVariables: true,
        },
      };
    else if (path.endsWith('/projects'))
      item = { projects: [{ name: 'automation-tools', revision: publishedRevision }] };
    else if (path.endsWith('/projectVariables/automation-tools'))
      item = {
        name: 'automation-tools',
        revision: publishedRevision,
        variables: [{ name: 'PROJECT_TOKEN', masked: true, sensitive: true, value: null }],
      };
    else if (path.endsWith('/applyProjectVariables')) {
      expect(route.request().postDataJSON()).toEqual({
        name: 'automation-tools',
        expected_revision: 2,
        set: [{ name: 'PROJECT_TOKEN', sensitive: true, generate: true }],
        unset: [],
      });
      projectRevision = 3;
      item = { guest_operation_id: 'fixture-project-operation', status: 'queued' };
    } else if (path.endsWith('/fixture-project-operation')) {
      item = {
        guest_operation_id: 'fixture-project-operation',
        status: 'succeeded',
        action: 'docker_apply',
      };
    } else if (path.endsWith('/applicationSchema'))
      item = {
        application_id: 'n8n',
        schema_version: '1',
        recreated_services: ['app'],
        fields: [
          {
            name: 'N8N_LOG_LEVEL',
            description: 'Nivel de registro',
            editable: true,
            enum: ['info', 'debug'],
          },
        ],
      };
    else if (path.endsWith('/validateProject')) {
      const body = route.request().postDataJSON();
      expect(body.name).toBe('automation-tools');
      item =
        body.compose === 'services: {}'
          ? { valid: false, code: 'COMPOSE_SERVICE_REQUIRED', path: 'services' }
          : { valid: true };
    } else if (path.endsWith('/updateProject')) {
      expect(route.request().postDataJSON()).toEqual({
        name: 'automation-tools',
        expected_revision: 3,
        compose: 'services:\n  worker:\n    image: redis:7.4\n',
      });
      item = { guest_operation_id: 'fixture-compose-apply', status: 'queued' };
    } else if (path.endsWith('/fixture-compose-apply')) {
      item = {
        guest_operation_id: 'fixture-compose-apply',
        status: 'succeeded',
        action: 'docker_apply',
        result: { applied: true },
      };
    } else if (path.endsWith('/revokeManagement')) {
      expect(route.request().postDataJSON()).toEqual({ confirm: true });
      managed = false;
      item = { service_id: service.service_id, mode: 'self_managed' };
    } else if (path.endsWith('/applyDomain')) {
      expect(route.request().postDataJSON()).toEqual({
        domainId: 'fixture-domain',
        change: 'activate-alias',
      });
      item = { guest_operation_id: 'fixture-domain-operation', status: 'queued' };
    } else if (path.endsWith('/fixture-domain-operation')) {
      item = {
        guest_operation_id: 'fixture-domain-operation',
        status: 'succeeded',
        action: 'domain',
      };
    } else if (path.endsWith('/environment'))
      item = {
        revision: 3,
        available: true,
        variables: [{ name: 'APP_TOKEN', masked: true, sensitive: true, value: null }],
      };
    else if (path.endsWith('/application')) {
      expect(route.request().postDataJSON()).toEqual({ action: 'logs', tail: 200 });
      item = { guest_operation_id: 'fixture-application-logs', status: 'queued' };
    } else if (path.endsWith('/fixture-application-logs')) {
      item = {
        status: 'succeeded',
        action: 'logs',
        result: {
          logs: '{"level":"warn","msg":"Registro de aplicación","timestamp":"2026-12-15T10:00:00Z"}',
        },
      };
    } else if (path.endsWith('/docker')) {
      const body = route.request().postDataJSON();
      expect(route.request().headers()['idempotency-key']).toBeTruthy();
      if (body.action === 'inventory') {
        commands++;
        item = { guest_operation_id: 'fixture-inventory', status: 'queued' };
      } else if (body.action === 'compose') {
        expect(body.project).toBe('automation-tools');
        item = { guest_operation_id: 'fixture-compose', status: 'queued' };
      } else if (body.action === 'inspect') {
        expect(body.container).toBe('automation-1');
        item = { guest_operation_id: 'fixture-inspect', status: 'queued' };
      } else {
        expect(body).toEqual({ action: 'logs', container: 'automation-1', tail: 200 });
        item = { guest_operation_id: 'fixture-logs', status: 'queued' };
      }
    } else if (path.endsWith('/fixture-compose')) {
      item = {
        action: 'docker_compose',
        status: 'succeeded',
        result: {
          kind: 'custom',
          files: [{ name: 'compose.json', content: '{"services":{"app":{"image":"n8nio/n8n"}}}' }],
        },
      };
    } else if (path.endsWith('/fixture-inspect')) {
      item = {
        status: 'succeeded',
        action: 'docker_inspect',
        result: { name: 'automation-1', ports: { '5678/tcp': [{ HostPort: '15678' }] } },
      };
    } else if (path.endsWith('/fixture-logs')) {
      item = {
        status: 'succeeded',
        action: 'docker_logs',
        result: {
          logs: 'automation-1 | 2026-12-15T10:00:00Z {"level":"info","msg":"Started fixture","logger":"qa","token":"fixture-secret"}\nautomation-1 | 2026-12-15T10:00:01Z Error: fixture\nautomation-1 |     at worker (fixture.js:7:2)',
        },
      };
    } else {
      item = {
        status: 'succeeded',
        action: 'docker_inventory',
        result: {
          projects: [
            {
              name: 'iacp-custom-automation-tools',
              project: 'automation-tools',
              kind: 'custom',
              status: 'running',
            },
          ],
          containers: [
            {
              name: 'automation-1',
              image: 'n8nio/n8n',
              state: 'running',
              project: 'iacp-custom-automation-tools',
              service: 'app',
            },
          ],
          usage: [
            {
              name: 'automation-1',
              cpu: '0%',
              memory: '42 MiB',
              network: '1 kB / 3 kB',
              disk: '0 B',
            },
          ],
          images: [],
          networks: [],
          volumes: [],
        },
      };
    }
    await route.fulfill({ json: { connectionId: connection.id, item } });
  });

  await page.goto('/app/resources/service/qa-resource?connection=' + connection.id);
  await expect(page.getByRole('heading', { name: 'Automation Lab', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Mis aplicaciones' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reiniciar' })).toBeEnabled();
  expect(emptyInstanceMaintenanceRequests).toBe(0);
  await page.screenshot({
    path: testInfo.outputPath('resource-overview-fixture.png'),
  });
  const nav = page.getByRole('navigation', { name: 'Navegación del VPS' });
  const mobileNavToggle = nav.getByRole('button', { name: /navegación del VPS/i });
  if (await mobileNavToggle.isVisible()) {
    await mobileNavToggle.click();
    await expect(mobileNavToggle).toHaveAttribute('aria-expanded', 'true');
  }
  const openMobileNav = async () => {
    if (
      (await mobileNavToggle.isVisible()) &&
      (await mobileNavToggle.getAttribute('aria-expanded')) !== 'true'
    ) {
      await mobileNavToggle.click();
    }
  };
  const clickNavLink = async (name: string) => {
    await openMobileNav();
    await nav.getByRole('link', { name, exact: true }).click();
  };
  const expandGroup = async (title: string) => {
    await openMobileNav();
    const group = nav.locator('details').filter({ hasText: title });
    if (!(await group.evaluate((node) => (node as HTMLDetailsElement).open))) {
      await group.locator('summary').click();
    }
  };
  await expandGroup('Administrador de Docker');
  await clickNavLink('Proyectos');
  await expect(page.getByRole('link', { name: 'Consola web' })).toBeVisible();
  if (await mobileNavToggle.isVisible())
    await expect(mobileNavToggle).toHaveAttribute('aria-expanded', 'false');
  const projectsTable = page.getByRole('table', { name: 'Proyectos de Docker' });
  await expect(projectsTable.getByText('1 contenedor', { exact: false })).toBeVisible();
  const dockerInventory = page.getByRole('region', { name: 'Inventario de Docker' });
  await expect(dockerInventory.getByText('1 contenedor', { exact: true })).toBeVisible();
  await expect(dockerInventory).not.toContainText('1 contenedores');
  await page.screenshot({
    path: testInfo.outputPath('docker-manager-fixture.png'),
  });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'light';
  });
  await page.screenshot({
    path: testInfo.outputPath('docker-manager-light-fixture.png'),
  });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'graphite';
  });
  expect(commands).toBe(1);
  await projectsTable.getByRole('button', { name: /automation-tools/ }).click();
  await expect(projectsTable.getByText('automation-1', { exact: true })).toBeVisible();
  await expect(projectsTable.getByText('42 MiB')).toBeVisible();
  await projectsTable.getByRole('button', { name: 'Inspeccionar' }).click();
  await expect(projectsTable.getByText('15678:5678/tcp')).toBeVisible();
  await expect(projectsTable.getByRole('link', { name: '15678:5678/tcp' })).toHaveCount(0);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('docker-project-expanded-fixture.png'),
  });
  await projectsTable.getByRole('button', { name: 'Administrar', exact: true }).click();
  await expect(page.getByText('n8nio/n8n').last()).toBeVisible();
  await page.getByText(/Compose observado en el invitado/).click();
  await page
    .locator('summary')
    .filter({ hasText: /^compose\.json$/ })
    .click();
  await expect(page.getByLabel('compose.json')).toContainText('n8nio/n8n');
  await expect(page.getByLabel('compose.json')).not.toBeEditable();
  await page.screenshot({
    path: testInfo.outputPath('compose-observed-rebuild.png'),
  });
  await page.getByText(/Compose observado en el invitado/).click();
  await page.getByRole('tab', { name: 'Editor .yaml' }).click();
  await expect(page.getByLabel('Compose YAML')).toContainText('n8nio/n8n');
  await page.getByRole('button', { name: 'Introducir borrador' }).click();
  await page
    .getByLabel('Compose YAML')
    .fill('x-fixture: kept\nservices:\n  app:\n    image: n8nio/n8n');
  await page.getByRole('tab', { name: 'Editor visual' }).click();
  await page.getByLabel('Nombre del servicio').fill('worker');
  await page.locator('.docker-add-service').getByLabel('Imagen Docker').fill('redis:7');
  await page.getByRole('button', { name: '+ Contenedor' }).click();
  await expect(page.getByText('redis:7', { exact: true })).toBeVisible();
  const worker = page.locator('.docker-compose-service-card').filter({ hasText: 'redis:7' });
  await worker.getByRole('button', { name: 'Editar servicio', exact: true }).click();
  await worker.getByLabel('Tag', { exact: true }).fill('7.4');
  await worker.getByLabel('Puertos').fill('127.0.0.1:16379:6379/tcp');
  await worker.getByLabel('Volúmenes').fill('worker-data:/data');
  await worker.getByLabel('Redes').fill('default');
  await worker.getByLabel('Límite de memoria').fill('512m');
  await page.screenshot({
    path: testInfo.outputPath('compose-service-fixture.png'),
  });
  await worker.getByRole('button', { name: 'Guardar en borrador' }).click();
  await expect(page.getByText('redis:7.4', { exact: true })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('rc22-compose-visual-dark-fixture.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({ path: testInfo.outputPath('rc22-compose-visual-light-fixture.png') });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.getByRole('tab', { name: 'Editor .yaml' }).click();
  await expect(page.getByLabel('Compose YAML')).toContainText('x-fixture: kept');
  await expect(page.getByLabel('Compose YAML')).toContainText('redis:7.4');
  await expect(page.getByLabel('Compose YAML')).toContainText('127.0.0.1:16379:6379/tcp');
  await expect(page.getByLabel('Compose YAML')).toContainText('worker-data:/data');
  await expect(page.getByLabel('Compose YAML')).toContainText(/networks:\s*- default/);
  await expect(page.getByLabel('Compose YAML')).toContainText('512m');
  await page.getByLabel('Compose YAML').fill('services: {}');
  await page.getByRole('button', { name: 'Validar Compose', exact: true }).click();
  await expect(page.getByText('COMPOSE_SERVICE_REQUIRED · services')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Implementar', exact: true })).toBeDisabled();
  await page.screenshot({
    path: testInfo.outputPath('rc22-compose-yaml-dark-fixture.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({ path: testInfo.outputPath('rc22-compose-yaml-light-fixture.png') });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.getByRole('tab', { name: 'Registros' }).click();
  await expect(page.getByText('Started fixture', { exact: true })).toBeVisible();
  await page.getByText('Ver JSON', { exact: true }).click();
  await expect(page.getByLabel('Contenido de los registros')).toContainText('[redactado]');
  await expect(page.getByLabel('Contenido de los registros')).not.toContainText('fixture-secret');
  await expect(page.getByLabel('Contenido de los registros')).toContainText(
    'at worker (fixture.js:7:2)',
  );
  await page.getByRole('button', { name: 'Vista original' }).click();
  await expect(page.getByLabel('Contenido de los registros')).toContainText('automation-1 |');
  await page.screenshot({
    path: testInfo.outputPath('rc22-compose-logs-dark-fixture.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({ path: testInfo.outputPath('rc22-compose-logs-light-fixture.png') });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.getByRole('button', { name: 'Vista estructurada' }).click();
  await page.getByText('Ver JSON', { exact: true }).click();
  await page.getByLabel('Buscar en registros').fill('no existe');
  await expect(page.getByText('No hay líneas que coincidan con la búsqueda.')).toBeVisible();
  await page.getByLabel('Buscar en registros').clear();
  await page.screenshot({ path: testInfo.outputPath('compose-logs-fixture.png') });
  await page.getByRole('tab', { name: 'Editor visual' }).click();
  await page.getByText('Variables y secretos del proyecto', { exact: true }).click();
  await expect(page.getByRole('table', { name: 'Variables administradas por IACP' })).toContainText(
    '••••••••',
  );
  const environment = page.getByRole('region', { name: 'Entorno del proyecto' });
  await expect(environment.getByRole('checkbox')).toHaveCount(0);
  await environment.getByRole('button', { name: 'Agregar variable', exact: true }).click();
  await environment.getByLabel('Nombre', { exact: true }).fill('QA_TEMP_TOKEN');
  await environment.getByRole('button', { name: 'Agregar al borrador' }).click();
  await environment.getByLabel('Valor de QA_TEMP_TOKEN').fill('fixture-environment-value');
  await environment.getByText('Vista de texto del borrador', { exact: true }).click();
  await expect(environment.locator('pre')).toHaveText('# Actualizar secreto QA_TEMP_TOKEN');
  await expect(environment.getByLabel('Valor de QA_TEMP_TOKEN')).toHaveAttribute(
    'type',
    'password',
  );
  await environment.getByRole('button', { name: 'Retirar QA_TEMP_TOKEN' }).click();
  await page.screenshot({
    path: testInfo.outputPath('rc22-project-environment-dark-fixture.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({
    path: testInfo.outputPath('rc22-project-environment-light-fixture.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.getByRole('button', { name: 'Rotar PROJECT_TOKEN' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Aplicar y recrear' }).click();
  await expect(page.getByText(/Revisión aplicada 2/)).toBeVisible();
  await expect(
    page.getByText('Operación Docker: aplicar configuración · Completada'),
  ).toBeVisible();
  publishedRevision = projectRevision;
  await page.getByRole('button', { name: 'Actualizar evidencia' }).click();
  await expect(page.getByText(/Revisión aplicada 3/)).toBeVisible();
  await expect(page.getByText(/La revisión cambió en IACP/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validar Compose', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Implementar', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Cancelar cambios' }).click();
  await page.getByRole('tab', { name: 'Editor .yaml' }).click();
  const startDraft = page.getByRole('button', { name: 'Introducir borrador' });
  if (await startDraft.isVisible()) await startDraft.click();
  await page.getByLabel('Compose YAML').fill('services:\n  worker:\n    image: redis:7.4\n');
  await page.getByRole('tab', { name: 'Editor visual' }).click();
  await expect(page.getByText('redis:7.4', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Validar Compose', exact: true }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Implementar', exact: true }).click();
  await expect(page.getByText(/IACP aceptó la solicitud. La revisión aplicada/)).toBeVisible();
  await expect(page.getByText('IACP confirmó la revisión Compose 4.')).toHaveCount(0);
  publishedRevision = 4;
  await page.getByRole('button', { name: 'Actualizar evidencia' }).click();
  await expect(page.getByText('IACP confirmó la revisión Compose 4.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar cambios' }).click();
  await page.getByRole('button', { name: '← Proyectos' }).click();
  await page.getByRole('button', { name: 'Actualizar inventario' }).click();
  await expect(projectsTable.getByText('1 contenedor', { exact: false })).toBeVisible();
  await expandGroup('Sistema operativo y software');
  await clickNavLink('Variables y secretos');
  await expect(page.getByText('APP_TOKEN')).toBeVisible();
  await page.getByRole('button', { name: 'N8N_LOG_LEVEL' }).click();
  await expect(page.getByRole('option', { name: 'debug' })).toBeAttached();
  await expect(
    page.getByRole('region', { name: 'Entorno de la aplicación' }).getByRole('checkbox'),
  ).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('environment-fixture.png'), fullPage: true });
  for (const section of [
    'Application Settings',
    'Domains & TLS',
    'Logs',
    'Monitoring',
    'Security',
    'Activity',
  ]) {
    const label =
      {
        'Application Settings': 'Configuración de la aplicación',
        'Domains & TLS': 'Dominios y TLS',
        Logs: 'Registros',
        Monitoring: 'Uso del servidor',
        Security: 'Firewall',
        Activity: 'Últimas acciones',
      }[section] ?? section;
    const group =
      section === 'Application Settings' || section === 'Logs'
        ? 'Sistema operativo y software'
        : section === 'Domains & TLS' || section === 'Security'
          ? 'Seguridad'
          : section === 'Monitoring' || section === 'Activity'
            ? 'Respaldos y monitorización'
            : undefined;
    if (group) await expandGroup(group);
    await clickNavLink(label);
    const expectedHeading = section === 'Application Settings' ? 'Administración de n8n' : label;
    await expect(page.getByRole('heading', { name: expectedHeading, exact: true })).toBeVisible();
    if (section === 'Application Settings') {
      await expect(page.getByRole('heading', { name: 'Centro de n8n' })).toBeVisible();
    }
    if (section === 'Domains & TLS') {
      await expect(page.getByRole('heading', { name: 'Certificado TLS observado' })).toBeVisible();
      await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
      await page.screenshot({
        path: testInfo.outputPath('rc22-domains-tls-dark-fixture.png'),
      });
      await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
      await page.screenshot({
        path: testInfo.outputPath('rc22-domains-tls-light-fixture.png'),
      });
      await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
      page.once('dialog', (dialog) => dialog.accept());
      await page.getByRole('button', { name: 'Activar alias', exact: true }).click();
      const operationId = page.getByText('fixture-domain-operation', { exact: false });
      await expect(operationId).toBeHidden();
      await page.getByText('Detalles de la operación', { exact: true }).click();
      await expect(operationId).toBeVisible();
    }
    if (section === 'Logs') {
      const viewer = page.getByRole('region', { name: 'Visor de registros' });
      await expect(viewer.getByText('Registro de aplicación', { exact: true })).toBeVisible();
      await viewer.getByLabel('Severidad').selectOption('warn');
      await viewer.getByText('Ver JSON', { exact: true }).click();
    }
    if (section === 'Monitoring')
      await expect(page.getByRole('cell', { name: '0%' })).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(section.toLowerCase().replaceAll(/[^a-z]+/g, '-') + '-fixture.png'),
      fullPage: true,
    });
  }
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  if (testInfo.project.name === 'desktop') {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
    await nav.getByRole('link', { name: 'Resumen' }).click();
    await page.screenshot({
      path: testInfo.outputPath('resource-light-1440x900-fixture.png'),
      fullPage: true,
    });
  }
  await expandGroup('Seguridad');
  await nav.getByRole('link', { name: 'Firewall' }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Traspasar administración al propietario' }).click();
  await expect(
    page.getByText('IACP confirmó el traspaso a administración del propietario.'),
  ).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Proyectos', exact: true })).toHaveCount(0);
  await page.goto(
    '/app/resources/service/qa-resource?connection=' + connection.id + '&section=Docker%20Manager',
  );
  await expect(page.getByText('Capacidad no disponible')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Consultar inventario Docker' })).toHaveCount(0);
});

test('resuelve servicio asociado desde KVM por instance_id y conserva restricciones self-managed', async ({
  page,
}) => {
  const connectionId = 'service-context-fixture';
  const instanceId = 'kvm-context-fixture';
  const serviceId = 'service-context-fixture-id';
  const service = {
    service_id: serviceId,
    instance_id: instanceId,
    name: 'Hermes Context Lab',
    application_id: 'hermes',
    status: 'ready',
    application_status: 'cancelled',
    access_url: 'https://hermes-context.example.test/',
    infrastructure_status: 'ready',
    publication: {
      fqdn: 'hermes-context.example.test',
      dns_status: 'published',
      tls_status: 'unknown',
      authentication_status: 'configured',
    },
  };
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [
        {
          id: connectionId,
          kind: 'controlplane-v2',
          mode: 'LIVE',
          endpoint: 'https://dev-iac.cyberfuel.com',
          active: true,
          scopeConfirmed: true,
        },
      ],
    }),
  );
  await page.route('**/api/v2/service-instances?**', async (route) => {
    const offset = new URL(route.request().url()).searchParams.get('offset');
    if (offset === '0') {
      await route.fulfill({
        json: {
          connectionId,
          items: [{ service_id: 'unrelated', instance_id: 'other-kvm', name: service.name }],
          page: { total: 2, limit: 100, offset: 0, nextOffset: 100 },
        },
      });
      return;
    }
    await route.fulfill({
      json: {
        connectionId,
        items: [service],
        page: { total: 2, limit: 100, offset: 100, nextOffset: null },
      },
    });
  });
  await page.route('**/api/v2/instances/' + instanceId + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        item: {
          instance_id: instanceId,
          name: 'KVM Context Lab',
          status: 'stopped',
          plan_id: 'plan-context',
          image_id: 'ubuntu-2404',
          spec: { vcpus: 4, memory_mb: 8192, disk_gb: 100 },
        },
      },
    }),
  );
  await page.route('**/api/v2/plans?**', (route) =>
    route.fulfill({ json: { connectionId, items: [{ plan_id: 'plan-context', name: 'KVM 4' }] } }),
  );
  await page.route('**/api/v2/images?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [{ image_id: 'ubuntu-2404', display_name: 'Ubuntu 24.04 LTS' }],
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/network?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        item: {
          status: 'published',
          remote_status: 'observed',
          source: 'guest_agent',
          observed_at: '2026-12-14T00:00:00Z',
          observed_ipv4: ['192.0.2.44'],
        },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/power?**', (route) =>
    route.fulfill({
      json: { connectionId, item: { power_state: 'stopped', mutations_available: true } },
    }),
  );
  await page.route('**/api/v2/openapi?**', (route) => route.fulfill({ json: lifecycleContract }));
  await page.route('**/api/v2/instances/' + instanceId + '/maintenance/capabilities?**', (route) =>
    route.fulfill({
      json: { connectionId, item: { metrics: true, snapshots: true, sshKeys: true } },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/maintenance/sshKeys?**', (route) =>
    route.fulfill({ status: 403, json: { code: 'SERVICE_MANAGEMENT_NOT_GRANTED' } }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '?**', (route) =>
    route.fulfill({ json: { connectionId, item: service } }),
  );
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        catalogVersion: 1,
        items: [{ application_id: 'hermes', display_name: 'Hermes Agent', providers: [] }],
      },
    }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '/provisioning?**', (route) =>
    route.fulfill({ json: { connectionId, item: { status: 'blocked', phase: 'recovery' } } }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '/domains?**', (route) =>
    route.fulfill({ json: { connectionId, item: { domains: [] } } }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '/manage/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/management')) {
      return route.fulfill({
        json: {
          connectionId,
          item: {
            mode: 'self_managed',
            available: false,
            unavailable_reason: 'SERVICE_NOT_MANAGED',
            actions: ['status', 'logs', 'restart'],
            capabilities: { application: true, docker: true, environment: true, operation: true },
          },
        },
      });
    }
    return route.fulfill({ status: 403, json: { code: 'SERVICE_MANAGEMENT_NOT_GRANTED' } });
  });

  await page.goto(`/app/resources/instance/${instanceId}?connection=${connectionId}`);
  await expect(page.getByRole('heading', { name: 'KVM Context Lab', level: 1 })).toBeVisible();
  const resourceNav = page.getByRole('navigation', { name: 'Navegación del VPS' });
  const expandResourceGroup = async (title: string) => {
    await openContextNav(page);
    const group = resourceNav.locator('details').filter({ hasText: title });
    if (!(await group.evaluate((node) => (node as HTMLDetailsElement).open))) {
      await group.locator('summary').click();
    }
  };
  const application = page.locator('.portal-resource-apps article');
  await expect(application).toHaveCount(1);
  await expect(application.getByText('Cancelada', { exact: true })).toBeVisible();
  await expect(application.getByRole('link', { name: 'Abrir aplicación' })).toHaveCount(0);

  await expandResourceGroup('Sistema operativo y software');
  await expect(page.getByRole('link', { name: 'Configuración de la aplicación' })).toBeVisible();
  await expandResourceGroup('Seguridad');
  await expect(page.getByRole('link', { name: 'Dominios y TLS' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Proyectos', exact: true })).toHaveCount(0);

  await expandResourceGroup('Ajustes');
  await openContextNav(page);
  await page.getByRole('link', { name: 'Infraestructura', exact: true }).click();
  const facts = page.locator('.resource-facts').first();
  await expect(facts).toContainText('Ubuntu 24.04 LTS');
  await expect(facts).toContainText('192.0.2.44');
  await expect(facts).toContainText('vCPU');
  await expect(facts).toContainText('8192');
  await expect(facts).toContainText('100');

  await expandResourceGroup('Seguridad');
  await openContextNav(page);
  await page.getByRole('link', { name: 'Dominios y TLS', exact: true }).click();
  await expect(page.getByLabel('Estado de la publicación')).toContainText(
    'hermes-context.example.test',
  );
  await expect(page.getByLabel('Estado de la publicación')).toContainText('TLS');
  await expect(page.getByText(/no acredita acceso seguro listo/i)).toBeVisible();

  await expandResourceGroup('Sistema operativo y software');
  await openContextNav(page);
  await page.getByRole('link', { name: 'Configuración de la aplicación', exact: true }).click();
  const agentPanel = page.getByRole('region', { name: 'Agente de IA' });
  await expect(agentPanel).toContainText('En recuperación');
  await expect(agentPanel.getByText('Lista', { exact: true })).toHaveCount(2);
  await expect(agentPanel.getByText('recovery', { exact: true })).toHaveCount(0);
  await expect(
    page.locator('.resource-facts').filter({ hasText: 'Infraestructura' }).first(),
  ).toBeVisible();
  await expect(page.getByText(/Este recurso es autoadministrado/i)).toBeVisible();

  await expandResourceGroup('Ajustes');
  await openContextNav(page);
  await page.getByRole('link', { name: 'Claves SSH', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Claves SSH de root' })).toBeVisible();
  await expect(page.getByText(/La gestión de claves SSH no está autorizada/i)).toBeVisible();
  await page.getByText('Detalles técnicos').click();
  await expect(page.getByText('SERVICE_MANAGEMENT_NOT_GRANTED')).toBeVisible();

  let deletionKey: string | undefined;
  let deletionSent = false;
  await page.route('**/api/v2/instances/' + instanceId + '?**', (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback();
    deletionKey = route.request().headers()['idempotency-key'];
    deletionSent = true;
    return route.fulfill({
      status: 202,
      json: { status: 202, result: { operation_id: 'fixture-destroy' } },
    });
  });
  await page.route('**/api/v2/operations/fixture-destroy?**', (route) =>
    route.fulfill({ json: { connectionId, item: { status: 'succeeded' } } }),
  );
  await openContextNav(page);
  await page
    .getByRole('navigation', { name: 'Navegación del VPS' })
    .getByRole('link', { name: 'Resumen', exact: true })
    .click();
  const instanceActions = page.getByRole('region', { name: 'Acciones principales del VPS' });
  await instanceActions.getByRole('button', { name: 'Más acciones de energía' }).click();
  await expect(
    instanceActions.getByRole('button', { name: 'Encender', exact: true }),
  ).toBeEnabled();
  await expect(
    instanceActions.getByRole('button', { name: 'Eliminar VPS', exact: true }),
  ).toBeEnabled();

  await page.goto(
    `/app/resources/service/${serviceId}?connection=${connectionId}&section=Overview`,
  );
  const applicationActions = page.getByRole('region', { name: 'Acciones principales del VPS' });
  await expect(applicationActions).toContainText('KVM Context Lab');
  await applicationActions.getByRole('button', { name: 'Más acciones de energía' }).click();
  const remove = applicationActions.getByRole('button', { name: 'Eliminar VPS', exact: true });
  await expect(remove).toBeEnabled();
  await remove.click();
  const deleteDialog = page.getByRole('dialog', { name: 'Eliminar VPS y aplicaciones' });
  await expect(deleteDialog).toContainText(
    'IACP elimina conjuntamente este VPS y las aplicaciones asociadas.',
  );
  await expect(
    deleteDialog.getByRole('list', { name: 'Aplicaciones que se eliminarán' }),
  ).toContainText('Hermes Context Lab');
  const confirmRemoval = deleteDialog.getByRole('button', { name: 'Confirmar eliminación' });
  await expect(confirmRemoval).toBeDisabled();
  await deleteDialog
    .getByLabel('Para confirmar, escribe el nombre del VPS')
    .fill('KVM Context Lab');
  await expect(confirmRemoval).toBeEnabled();
  expect(deletionSent).toBe(false);
  await confirmRemoval.click();
  await expect(applicationActions).toContainText('IACP confirmó el resultado de la operación');
  expect(deletionSent).toBe(true);
  expect(deletionKey).toMatch(/^[0-9a-f-]{36}$/i);
});

test('controla energía desde el workspace de KVM y sigue la operación de IACP', async ({
  page,
}, testInfo) => {
  const connection = {
    id: 'dev-kvm-fixture',
    kind: 'controlplane-v2',
    mode: 'LIVE',
    scopeConfirmed: true,
    active: true,
    status: 'active-partial',
    name: 'DEV fixture',
    endpoint: 'https://dev.fixture.invalid',
  };
  const instanceId = 'fixture-kvm-policy';
  let state = 'stopped';
  let submitted = false;
  await page.route('**/api/v2/connections', (route) => route.fulfill({ json: [connection] }));
  await page.route('**/api/v2/instances/' + instanceId + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { instance_id: instanceId, name: 'KVM Certification Lab', status: 'ready' },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/power?**', (route) =>
    route.fulfill({
      json: {
        connectionId: connection.id,
        item: { power_state: state, mutations_available: true },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/power/start?**', (route) => {
    expect(route.request().method()).toBe('POST');
    submitted = true;
    state = 'running';
    return route.fulfill({
      status: 202,
      json: { status: 202, result: { operation_id: 'fixture-kvm-power' } },
    });
  });
  await page.route('**/api/v2/operations/fixture-kvm-power?**', (route) =>
    route.fulfill({ json: { connectionId: connection.id, item: { status: 'succeeded' } } }),
  );
  await page.route('**/api/v2/openapi?**', (route) => route.fulfill({ json: lifecycleContract }));
  await page.goto('/app/resources/instance/' + instanceId + '?connection=' + connection.id);
  const power = page.getByRole('region', { name: 'Acciones principales del VPS' });
  await power.getByRole('button', { name: 'Más acciones de energía' }).click();
  await expect(power.getByRole('button', { name: 'Apagar' })).toBeDisabled();
  page.once('dialog', (dialog) => dialog.accept());
  await power.getByRole('button', { name: 'Encender' }).click();
  await expect(power.getByText(/IACP confirmó el resultado de la operación/i)).toBeVisible();
  await expect(power.locator('details').getByText('Operación Completada')).toBeVisible();
  await expect(power.getByRole('button', { name: 'Apagar' })).toBeEnabled();
  expect(submitted).toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('resource-power-fixture.png'),
    fullPage: true,
  });
});

test('consulta métricas y sigue snapshots en la KVM contextual', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const connectionId = 'dev-kvm-fixture';
  const instanceId = 'kvm-maintenance';
  const base = '/api/v2/instances/' + instanceId + '/maintenance/';
  const snapshot = {
    name: 'iacp_20261214195000',
    description: 'Antes de mantenimiento',
    created_at: '2026-12-14T19:50:00Z',
  };
  let sshPresent = false;
  let present = false;
  let action = '';
  let polls = 0;
  const requests: string[] = [];
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [
        {
          id: connectionId,
          name: 'DEV fixture',
          kind: 'controlplane-v2',
          endpoint: 'https://dev.fixture.invalid',
          active: true,
          mode: 'LIVE',
          scopeConfirmed: true,
        },
      ],
    }),
  );
  await page.route('**/api/v2/applications**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        catalogVersion: 1,
        items: [
          { application_id: 'n8n', display_name: 'n8n', enabled: true, images: ['ubuntu'] },
          {
            application_id: 'nextcloud',
            display_name: 'Nextcloud',
            enabled: true,
            images: ['ubuntu'],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v2/openapi?**', (route) =>
    route.fulfill({
      json: {
        document: {
          paths: {
            ...lifecycleContract.document.paths,
            '/v1/instances/{instance_id}/applications': { post: {} },
          },
        },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        item: {
          instance_id: instanceId,
          name: 'KVM de mantenimiento',
          image_id: 'ubuntu',
          status: 'ready',
          qga_status: 'running',
        },
      },
    }),
  );
  await page.route('**' + base + '**', async (route) => {
    const url = new URL(route.request().url());
    const view = url.pathname.slice(base.length);
    if (view === 'capabilities') {
      await route.fulfill({
        json: {
          connectionId,
          item: { metrics: true, snapshots: true, sshKeys: true, policy: true },
        },
      });
      return;
    }
    if (view === 'policy') {
      await route.fulfill({
        json: {
          connectionId,
          item: {
            instance_id: instanceId,
            provisioning_status: 'ready',
            power_state: 'running',
            guest_restrictions: [],
            reinstall_restrictions: ['INSTANCE_PROTECTED'],
            applications: [],
            guest_agent_checked_at: null,
            guest_agent_seen_at: null,
          },
        },
      });
      return;
    }
    if (view === 'sshKeys') {
      if (route.request().method() === 'POST') {
        const command = route.request().postDataJSON();
        expect(command.confirm).toBe(true);
        sshPresent = command.action === 'addSshKey';
      }
      await route.fulfill({
        json: {
          connectionId,
          item: {
            keys: sshPresent
              ? [
                  {
                    key_id: 'a'.repeat(64),
                    fingerprint: 'SHA256:' + 'a'.repeat(43),
                    type: 'ssh-ed25519',
                    comment: 'Clave de prueba',
                    restricted: false,
                  },
                ]
              : [],
            capabilities: { add: true, remove: true },
          },
        },
      });
      return;
    }
    if (view === 'metrics') {
      const period = url.searchParams.get('timeframe');
      if (period === 'month') {
        await route.fulfill({ status: 502, json: { code: 'METRICS_HYPERVISOR_UNAVAILABLE' } });
        return;
      }
      await route.fulfill({
        json: {
          connectionId,
          item: {
            current: {
              status: 'running',
              cpu_percent: 0,
              memory_used_bytes: 0,
              memory_total_bytes: 0,
              network_in_bytes: 0,
              network_out_bytes: 0,
              disk_total_bytes: 80000000000,
              root_filesystem_used_bytes: null,
              uptime_seconds: 0,
            },
            series:
              period === 'day'
                ? []
                : [
                    {
                      time: '2026-12-14T19:45:00Z',
                      cpu_percent: 0,
                      memory_used_bytes: 2000000,
                      network_in_bytes_per_second: 1000,
                      network_out_bytes_per_second: 0,
                      disk_read_bytes_per_second: null,
                      disk_write_bytes_per_second: 2000,
                    },
                    {
                      time: '2026-12-14T19:50:00Z',
                      cpu_percent: 34,
                      memory_used_bytes: 48000000,
                      network_in_bytes_per_second: 8000,
                      network_out_bytes_per_second: 1000,
                      disk_read_bytes_per_second: 20000,
                      disk_write_bytes_per_second: 28000,
                    },
                  ],
          },
        },
      });
      return;
    }
    const operation = (status: string) => ({
      snapshot_operation_id: 'snapshot-' + action,
      action,
      snapshot_name: snapshot.name,
      status,
      created_at: snapshot.created_at,
    });
    if (view.startsWith('snapshotOperation/')) {
      polls++;
      if (polls > 1) present = action !== 'delete';
      await route.fulfill({
        json: { connectionId, item: operation(polls > 1 ? 'succeeded' : 'running') },
      });
    } else if (route.request().method() === 'POST') {
      expect(route.request().headers()['idempotency-key']).toBeTruthy();
      expect(route.request().postDataJSON().confirm).toBe(true);
      action = route.request().postDataJSON().action as string;
      requests.push(action);
      polls = 0;
      await route.fulfill({ status: 202, json: { connectionId, item: operation('queued') } });
    } else {
      await route.fulfill({
        json: {
          connectionId,
          item: {
            limit: 1,
            snapshots: present ? [snapshot] : [],
            last_operation: action ? operation(polls > 1 ? 'succeeded' : 'running') : null,
            capabilities: { create: true, restore: true, delete: true, operation: true },
          },
        },
      });
    }
  });
  await page.goto(
    '/app/resources/instance/' + instanceId + '?connection=' + connectionId + '&section=Monitoring',
  );
  const metrics = page.getByRole('region', { name: 'Métricas de la KVM' });
  await expect(metrics.locator('dd').getByText('0 %', { exact: true })).toBeVisible();
  await expect(metrics.getByText('80 GB', { exact: true })).toBeVisible();
  await expect(metrics.getByText('Historial del intervalo')).toBeVisible();
  await expect(metrics.getByText('No publicado', { exact: true }).first()).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath('kvm-monitoring-fixture.png'),
    fullPage: true,
  });

  const resourceNav = page.getByRole('navigation', { name: 'Navegación del VPS' });
  await expect(resourceNav.locator('details[open]')).toHaveCount(1);
  await expect(resourceNav.locator('details[open] summary')).toContainText(
    'Respaldos y monitorización',
  );
  await openContextNav(page);
  await resourceNav.getByRole('link', { name: 'Resumen' }).click();
  await expect(page.getByRole('heading', { name: 'Resumen' })).toBeVisible();
  await openContextNav(page);
  await expect(resourceNav.getByRole('link', { name: 'Resumen' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('.portal-usage-grid')).toContainText('0 %');
  await expect(page.locator('.portal-usage-grid [data-metric="memoria"] strong')).toHaveText(
    '0 GB / 0 GB',
  );
  await expect(page.locator('.portal-usage-grid [data-metric="red"] strong')).toHaveText(
    '↓ 0 GB · ↑ 0 GB',
  );
  const serverRegion = page.getByRole('region', { name: 'Servidor', exact: true });
  await expect(serverRegion).toBeVisible();
  const serverInfo = serverRegion.getByRole('region', { name: 'Información del servidor' });
  await serverRegion.getByText('Más información del servidor').click();
  await expect(serverInfo.locator('.resource-facts')).toBeVisible();
  const topActions = page.getByRole('region', { name: 'Acciones principales del VPS' });
  await expect(topActions.getByRole('button', { name: 'Terminal' })).toBeDisabled();
  await expect(topActions).toContainText('IACP no publica sesiones de consola compatibles');
  const viewportWidth = page.viewportSize()?.width ?? 0;
  if (viewportWidth >= 1060) {
    const columns = await page
      .locator('.portal-usage-grid')
      .evaluate((node) => getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/));
    expect(columns).toHaveLength(4);
  }
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.screenshot({ path: testInfo.outputPath('rc22-vps-overview-dark-fixture.png') });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({ path: testInfo.outputPath('rc22-vps-overview-light-fixture.png') });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await openContextNav(page);
  await resourceNav
    .locator('details')
    .filter({ hasText: 'Respaldos y monitorización' })
    .locator('summary')
    .click();
  await openContextNav(page);
  await resourceNav.getByRole('link', { name: 'Uso del servidor' }).click();
  await expect(resourceNav.locator('details[open] summary')).toContainText(
    'Respaldos y monitorización',
  );
  await expect(metrics.getByLabel('Intervalo')).toBeVisible();

  await metrics.getByRole('button', { name: 'Últimas 24 horas' }).click();
  await expect(
    metrics.getByText('IACP no publicó muestras históricas', { exact: false }),
  ).toBeVisible();
  await metrics.getByRole('button', { name: 'Mes pasado' }).click();
  await expect(metrics.getByRole('alert')).toHaveText('METRICS_HYPERVISOR_UNAVAILABLE');
  await expect(metrics.getByText('80 GB')).toHaveCount(0);

  await openContextNav(page);
  await page.getByRole('link', { name: 'Snapshots y respaldos' }).click();
  const snapshots = page.getByRole('region', { name: 'Snapshots de la KVM' });
  await expect(snapshots).toBeVisible();
  await snapshots.getByLabel('Descripción').fill(snapshot.description);
  page.once('dialog', (dialog) => dialog.accept());
  await snapshots.getByRole('button', { name: 'Crear snapshot' }).click();
  await expect(snapshots.getByRole('button', { name: 'Crear snapshot' })).toBeDisabled();
  await expect(snapshots.getByText(snapshot.description, { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('kvm-snapshots-fixture.png'), fullPage: true });
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toContain('cambios posteriores');
    return dialog.accept();
  });
  await snapshots.getByRole('button', { name: 'Restaurar' }).click();
  await expect(snapshots.getByRole('button', { name: 'Eliminar snapshot' })).toBeEnabled();
  page.once('dialog', (dialog) => dialog.accept());
  await snapshots.getByRole('button', { name: 'Eliminar snapshot' }).click();
  await expect(snapshots.getByText('IACP no reporta snapshots', { exact: false })).toBeVisible();
  await openContextNav(page);
  await page.getByRole('link', { name: 'Snapshots y respaldos' }).click();
  await expect(page.getByRole('region', { name: 'Copias de seguridad' })).toContainText(
    'Fuera del alcance actual',
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await openContextNav(page);
  await resourceNav.locator('details').filter({ hasText: 'Ajustes' }).locator('summary').click();
  await openContextNav(page);
  await page.getByRole('link', { name: 'Claves SSH' }).click();
  const sshKeys = page.getByRole('region', { name: 'Claves SSH de root' });
  await expect(page.getByRole('region', { name: 'Acceso al invitado' })).toContainText(
    'Última comprobación de QEMU Guest Agent',
  );
  await sshKeys
    .getByLabel('Clave pública SSH', { exact: true })
    .fill('ssh-ed25519 ' + 'A'.repeat(55));
  page.once('dialog', (dialog) => dialog.accept());
  await sshKeys.getByRole('button', { name: 'Autorizar clave' }).click();
  await expect(sshKeys.getByText('Clave de prueba', { exact: false })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ssh-access-fixture.png'), fullPage: true });
  page.once('dialog', (dialog) => dialog.accept());
  await sshKeys.getByRole('button', { name: 'Retirar clave' }).click();
  await expect(sshKeys.getByText('IACP no reporta claves autorizadas.')).toBeVisible();
  await openContextNav(page);
  await resourceNav
    .locator('details')
    .filter({ has: page.locator('summary').filter({ hasText: 'Sistema operativo y software' }) })
    .locator('summary')
    .click();
  await openContextNav(page);
  await resourceNav.getByRole('link', { name: 'Sistema operativo', exact: true }).click();
  const software = page.getByRole('region', { name: 'Operaciones de sistema y software' });
  await expect(software).toContainText('IACP no publica una operación compatible de reinstalación');
  await expect(
    software.getByRole('heading', { name: 'Reinstalar sistema operativo' }),
  ).toBeVisible();
  await expect(software.getByRole('textbox')).toHaveCount(0);
  await software.getByRole('tab', { name: 'Aplicaciones' }).click();
  await software.getByRole('searchbox', { name: 'Buscar aplicación' }).fill('nextcloud');
  await expect(software.getByText('Nextcloud', { exact: true })).toBeVisible();
  await expect(software.getByText('n8n', { exact: true })).toHaveCount(0);
  await expect(software.getByRole('link', { name: 'Configurar' })).toHaveAttribute(
    'href',
    /product=nextcloud/,
  );
  await software.getByRole('searchbox', { name: 'Buscar aplicación' }).clear();
  const logo = software.locator('.os-available-applications .market-product-logo').first();
  await expect(logo).toBeVisible();
  await expect.poll(async () => (await logo.boundingBox())?.width ?? 0).toBeLessThanOrEqual(60);

  await expect(software).not.toContainText('INSTANCE_PROTECTED');
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'graphite'));
  await page.screenshot({
    path: testInfo.outputPath('rc22-os-reinstall-dark.png'),
  });
  await page.locator('html').evaluate((html) => html.setAttribute('data-theme', 'light'));
  await page.screenshot({
    path: testInfo.outputPath('rc22-os-reinstall-light.png'),
  });
  expect(requests).toEqual(['create', 'restore', 'delete']);
});

test('administra Docker de una KVM mediante su propio contrato DEV', async ({ page }, testInfo) => {
  const connectionId = 'dev-bare-docker-fixture';
  const instanceId = 'bare-kvm-fixture';
  const root = '/api/v2/instances/' + instanceId;
  const dockerActions: string[] = [];
  await page.route('**/api/v2/connections', (route) =>
    route.fulfill({
      json: [
        {
          id: connectionId,
          name: 'DEV',
          kind: 'controlplane-v2',
          endpoint: 'https://dev-iac.cyberfuel.com',
          active: true,
          mode: 'LIVE',
          scopeConfirmed: true,
        },
      ],
    }),
  );
  await page.route('**/api/v2/service-instances?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        items: [],
        page: { total: 0, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**' + root + '?**', (route) =>
    route.fulfill({
      json: {
        connectionId,
        item: {
          instance_id: instanceId,
          name: 'VPS Docker',
          image_id: 'ubuntu-2404',
          status: 'ready',
        },
      },
    }),
  );
  await page.route('**' + root + '/maintenance/capabilities?**', (route) =>
    route.fulfill({
      json: { connectionId, item: { metrics: false, snapshots: false, sshKeys: false } },
    }),
  );
  await page.route('**' + root + '/manage/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let item: Record<string, unknown> = {
      mode: 'managed',
      available: true,
      scope: ['docker-management'],
      actions: ['inventory', 'install'],
      capabilities: { docker: true, operation: true, projects: true },
    };
    if (path.endsWith('/projects')) item = { projects: [] };
    if (path.endsWith('/docker')) {
      const body = route.request().postDataJSON();
      expect(['inventory', 'install']).toContain(body.action);
      expect(body).toEqual({ action: body.action });
      dockerActions.push(body.action);
      expect(route.request().headers()['idempotency-key']).toBeTruthy();
      item = { guest_operation_id: body.action + '-docker-fixture', status: 'queued' };
    }
    if (path.endsWith('/inventory-docker-fixture')) {
      item = {
        instance_id: instanceId,
        guest_operation_id: 'inventory-docker-fixture',
        action: 'docker_inventory',
        status: 'succeeded',
        result: { projects: [], containers: [] },
      };
    }
    if (path.endsWith('/install-docker-fixture')) {
      item = {
        instance_id: instanceId,
        guest_operation_id: 'install-docker-fixture',
        action: 'docker_install',
        status: 'succeeded',
      };
    }
    await route.fulfill({ json: { connectionId, item } });
  });
  await page.goto(
    '/app/resources/instance/' +
      instanceId +
      '?connection=' +
      connectionId +
      '&section=Docker%20Manager',
  );
  await expect(page.getByRole('heading', { name: 'Proyectos de Docker' })).toBeVisible();
  await expect(
    page.getByText(
      'IACP confirma que este servidor no tiene proyectos Docker administrados registrados.',
    ),
  ).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Instalar Docker' }).click();
  await page.getByText('Diagnóstico de IACP', { exact: true }).click();
  await expect(page.getByText('Completada', { exact: false }).first()).toBeVisible();
  expect(dockerActions).toEqual(['inventory', 'install']);
  await page.screenshot({
    path: testInfo.outputPath('bare-kvm-docker-fixture.png'),
    fullPage: true,
  });
});

test('sustituye una aplicación sin perder el seguimiento al desaparecer el servicio', async ({
  page,
}, testInfo) => {
  const connectionId = 'replacement-dev';
  const instanceId = '11111111-1111-4111-8111-111111111111';
  const serviceId = '22222222-2222-4222-8222-222222222222';
  const operationId = '33333333-3333-4333-8333-333333333333';
  const service = {
    service_id: serviceId,
    instance_id: instanceId,
    name: 'n8n anterior',
    application_id: 'n8n',
    status: 'ready',
  };
  const instance = {
    instance_id: instanceId,
    name: 'VPS de campaña',
    status: 'ready',
    image_id: 'ubuntu',
    network_allocation: { status: 'allocated', address: '192.0.2.10' },
  };
  let removed = false;
  let submitted = 0;
  let polls = 0;
  await page.route('**/api/v2/connections', (r) =>
    r.fulfill({
      json: [
        {
          id: connectionId,
          kind: 'controlplane-v2',
          mode: 'LIVE',
          endpoint: 'https://dev-iac.cyberfuel.com',
          active: true,
          scopeConfirmed: true,
          credentialVersion: 1,
        },
      ],
    }),
  );
  await page.route('**/api/v2/openapi?**', (r) =>
    r.fulfill({
      json: {
        document: {
          paths: {
            ...lifecycleContract.document.paths,
            '/v1/instances/{instance_id}/applications': { post: {} },
          },
        },
      },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '?**', (r) =>
    r.fulfill({ json: { connectionId, item: instance } }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/network?**', (r) =>
    r.fulfill({
      json: { connectionId, item: { network_allocation: instance.network_allocation } },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/power?**', (r) =>
    r.fulfill({
      json: { connectionId, item: { power_state: 'running', mutations_available: true } },
    }),
  );
  await page.route('**/api/v2/instances/' + instanceId + '/maintenance/capabilities?**', (r) =>
    r.fulfill({ json: { connectionId, item: { reinstall: false } } }),
  );
  await page.route('**/api/v2/service-instances?**', (r) =>
    r.fulfill({
      json: {
        connectionId,
        items: removed ? [] : [service],
        page: { total: removed ? 0 : 1, limit: 100, offset: 0, nextOffset: null },
      },
    }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '?**', (r) =>
    removed
      ? r.fulfill({ status: 404, json: { code: 'SERVICE_NOT_FOUND' } })
      : r.fulfill({ json: { connectionId, item: service } }),
  );
  await page.route('**/api/v2/applications**', (r) =>
    r.fulfill({
      json: {
        connectionId,
        catalogVersion: 1,
        items: [
          {
            application_id: 'nextcloud',
            display_name: 'Nextcloud',
            enabled: true,
            images: ['ubuntu'],
          },
        ],
      },
    }),
  );
  await page.route('**/api/v2/service-instances/' + serviceId + '/manage/**', async (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith('/management'))
      return r.fulfill({
        json: {
          connectionId,
          item: {
            service_id: serviceId,
            mode: 'managed',
            available: true,
            scope: ['application-lifecycle'],
            capabilities: {
              applicationRemovalImpact: true,
              removeApplication: true,
              operation: true,
            },
            actions: [],
          },
        },
      });
    if (path.endsWith('/applicationRemovalImpact'))
      return r.fulfill({
        json: {
          connectionId,
          item: {
            available: true,
            destroys_vm: false,
            impact: { preserved: ['KVM', 'IP'] },
            options: { delete_data: { default: true } },
          },
        },
      });
    if (path.endsWith('/removeApplication')) {
      expect(r.request().postDataJSON()).toEqual({
        confirm_service_id: serviceId,
        delete_data: true,
      });
      submitted++;
      return r.fulfill({
        status: 202,
        json: { connectionId, item: { guest_operation_id: operationId, status: 'queued' } },
      });
    }
    if (path.endsWith('/operation/' + operationId)) {
      polls++;
      if (polls > 1) removed = true;
      return r.fulfill({
        json: {
          connectionId,
          item: {
            guest_operation_id: operationId,
            service_id: serviceId,
            action: 'application_remove',
            status: removed ? 'succeeded' : 'running',
            ...(removed
              ? { result: { instance_id: instanceId, service_id: serviceId, vm_preserved: true } }
              : {}),
          },
        },
      });
    }
    return r.fulfill({ status: 404, json: { code: 'NOT_PUBLISHED' } });
  });
  await page.goto(
    '/app/resources/instance/' +
      instanceId +
      '?connection=' +
      connectionId +
      '&section=OS%20%26%20Software&service=' +
      serviceId,
  );
  await page.getByRole('tab', { name: 'Aplicaciones' }).click();
  await page.getByRole('button', { name: 'Sustituir por Nextcloud' }).click();
  await expect(page.getByText('Preparar sustitución por nextcloud')).toBeVisible();
  await page.getByLabel('Escribe n8n anterior para confirmar').fill('n8n anterior');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Eliminar aplicación', exact: true }).click();
  const progress = page.getByRole('region', { name: 'Traspaso a una nueva aplicación' });
  await expect(progress).toBeVisible();
  await expect(progress.getByRole('link', { name: 'Configurar nueva aplicación' })).toBeVisible({
    timeout: 15000,
  });
  await expect(progress).toContainText('Conservada: 192.0.2.10');
  await expect(progress).toContainText('Inventario de aplicaciones vacío');
  await expect(progress.getByRole('link', { name: 'Configurar nueva aplicación' })).toHaveAttribute(
    'href',
    new RegExp('replacement=' + operationId),
  );
  expect(submitted).toBe(1);
  await page.reload();
  await expect(progress.getByRole('link', { name: 'Configurar nueva aplicación' })).toBeVisible({
    timeout: 15000,
  });
  expect(submitted).toBe(1);
  await page.screenshot({
    path: testInfo.outputPath('rc28-replacement-fixture.png'),
    fullPage: true,
  });
});
