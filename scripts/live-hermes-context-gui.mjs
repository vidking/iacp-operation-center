#!/usr/bin/env node
/* global console, process, URL, setTimeout */

// Read-only LIVE product audit through IACoC GUI. Credentials arrive through stdin; no trace, HAR, or screenshot is saved.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = (process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5183').replace(/\/$/u, '');
const product = process.env.IACOC_GUI_PRODUCT ?? 'hermes';
const productPatterns = {
  hermes: /hermes/i,
  openclaw: /openclaw/i,
  n8n: /n8n/i,
  nextcloud: /nextcloud/i,
};
const productPattern = productPatterns[product];
if (!productPattern)
  throw new Error('IACOC_GUI_PRODUCT debe ser hermes, openclaw, n8n o nextcloud.');
if (new URL(baseUrl).hostname === 'iacoc.cyberfuel.com')
  throw new Error('PROD está fuera de alcance.');
const [username, password] = (await readFile('/dev/stdin', 'utf8')).split(/\r?\n/u);
if (!username?.trim() || !password) throw new Error('Se requieren credenciales locales por stdin.');

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const apiReads = {};
    let blockedWrites = 0;
    let allowedReadCommands = 0;
    const blockedRequestRoutes = {};
    const readCommandCounts = {};
    const operationEvidence = {};
    let policySummary;
    let environmentSummary;
    let projectsSummary;
    let inventorySummary;
    let selectedSourceId;
    let latestInventoryConnectionId;
    page.on('response', async (response) => {
      const path = new URL(response.url()).pathname;
      const operationRoute = path.match(
        /^\/api\/v2\/(?:service-instances|instances)\/[^/]+\/manage\/operation\/[^/]+$/u,
      );
      if (operationRoute && response.ok()) {
        const envelope = await response.json().catch(() => undefined);
        const item = envelope?.item ?? envelope;
        if (item && typeof item === 'object') {
          const action =
            typeof item.action === 'string' && /^[a-z][a-z0-9_-]{0,63}$/u.test(item.action)
              ? item.action
              : 'unknown';
          const result = item.result && typeof item.result === 'object' ? item.result : {};
          const inventory =
            result.inventory && typeof result.inventory === 'object' ? result.inventory : result;
          const count = (value) => (Array.isArray(value) ? value.length : null);
          let logs;
          if (typeof result.logs === 'string') {
            const lines = result.logs.split(/\r?\n/u).filter(Boolean);
            let jsonLines = 0;
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                if (parsed && typeof parsed === 'object') jsonLines += 1;
              } catch {
                // Log content stays ephemeral; only structural counts are retained.
              }
            }
            logs = {
              lineCount: lines.length,
              jsonLines,
              timestampedLines: lines.filter((line) =>
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/u.test(line),
              ).length,
            };
          }
          operationEvidence[action] = {
            status:
              typeof item.status === 'string' && /^[a-z][a-z0-9_-]{0,31}$/u.test(item.status)
                ? item.status
                : 'unknown',
            applied: result.applied === true,
            revision:
              Number.isSafeInteger(result.revision) && result.revision >= 0
                ? result.revision
                : undefined,
            inventory: {
              projects: count(inventory.projects),
              containers: count(inventory.containers),
              images: count(inventory.images),
              networks: count(inventory.networks),
              volumes: count(inventory.volumes),
            },
            ...(logs ? { logs } : {}),
          };
        }
        return;
      }
      const commandRoute = path.match(
        /^\/api\/v2\/(?:service-instances|instances)\/[^/]+\/manage\/(application|docker)$/u,
      );
      if (commandRoute && response.request().method() === 'POST') {
        let body;
        try {
          body = response.request().postDataJSON();
        } catch {
          body = undefined;
        }
        const action =
          typeof body?.action === 'string' && /^[a-z][a-z0-9_-]{0,63}$/u.test(body.action)
            ? body.action
            : 'unknown';
        const key = `${commandRoute[1]}:${action}`;
        readCommandCounts[key] = (readCommandCounts[key] ?? 0) + 1;
      }
      if (path === '/api/v2/service-instances') {
        const url = new URL(response.url());
        latestInventoryConnectionId = url.searchParams.get('connectionId');
        const body = await response.json().catch(() => undefined);
        const items = Array.isArray(body?.items) ? body.items : [];
        const applicationCounts = {};
        const statusCounts = {};
        for (const item of items) {
          const application =
            typeof item?.application_id === 'string' &&
            ['hermes', 'openclaw', 'n8n', 'nextcloud'].includes(item.application_id.toLowerCase())
              ? item.application_id.toLowerCase()
              : 'other';
          applicationCounts[application] = (applicationCounts[application] ?? 0) + 1;
          const job = item?.latest_job ?? item?.job ?? {};
          const status = String(job.status ?? item?.job_status ?? item?.status ?? 'unknown')
            .toLowerCase()
            .replace(/[^a-z0-9_-]/gu, '')
            .slice(0, 32);
          statusCounts[status || 'unknown'] = (statusCounts[status || 'unknown'] ?? 0) + 1;
        }
        inventorySummary = {
          http: response.status(),
          count: items.length,
          total:
            typeof body?.page?.total === 'number' && Number.isFinite(body.page.total)
              ? body.page.total
              : null,
          nextPage: body?.page?.nextOffset !== null && body?.page?.nextOffset !== undefined,
          connectionMatches: body?.connectionId === url.searchParams.get('connectionId'),
          apiErrorCode:
            typeof (body?.error?.code ?? body?.code) === 'string' &&
            /^[A-Z][A-Z0-9_]{2,95}$/u.test(body.error?.code ?? body.code)
              ? (body.error?.code ?? body.code)
              : undefined,
          byApplication: applicationCounts,
          byStatus: statusCounts,
        };
        apiReads.serviceInstances = response.status();
        return;
      }
      const endpoint = /\/manage\/management$/u.test(path)
        ? 'management'
        : /\/manage\/environment$/u.test(path)
          ? 'environment'
          : /\/manage\/projects$/u.test(path)
            ? 'projects'
            : undefined;
      if (!endpoint) return;
      apiReads[endpoint] = response.status();
      if (!response.ok()) return;
      const envelope = await response.json().catch(() => undefined);
      const item = envelope?.item ?? envelope;
      if (!item || typeof item !== 'object') return;
      if (endpoint === 'environment') {
        const variables = Array.isArray(item.variables) ? item.variables : [];
        environmentSummary = {
          http: response.status(),
          available: item.available === true,
          reason:
            typeof item.unavailable_reason === 'string' &&
            /^[A-Z][A-Z0-9_]+$/u.test(item.unavailable_reason)
              ? item.unavailable_reason
              : undefined,
          revision: typeof item.revision === 'number' ? item.revision : null,
          variableCount: variables.length,
          sensitiveCount: variables.filter((variable) => variable?.sensitive === true).length,
        };
        return;
      }
      if (endpoint === 'projects') {
        const projects = Array.isArray(item.projects)
          ? item.projects
          : Array.isArray(item.items)
            ? item.items
            : Array.isArray(item)
              ? item
              : [];
        projectsSummary = {
          http: response.status(),
          available: item.available === true,
          reason:
            typeof item.unavailable_reason === 'string' &&
            /^[A-Z][A-Z0-9_]+$/u.test(item.unavailable_reason)
              ? item.unavailable_reason
              : undefined,
          projectCount: projects.length,
        };
        return;
      }
      const capabilities = item.capabilities;
      policySummary = {
        status: response.status(),
        mode: typeof item.mode === 'string' ? item.mode : undefined,
        available: typeof item.available === 'boolean' ? item.available : undefined,
        reason:
          typeof item.unavailable_reason === 'string' &&
          /^[A-Z][A-Z0-9_]+$/u.test(item.unavailable_reason)
            ? item.unavailable_reason
            : undefined,
        scope: Array.isArray(item.scope)
          ? item.scope.filter((value) => typeof value === 'string')
          : undefined,
        docker: capabilities?.docker === true,
        application: capabilities?.application === true,
        environment: capabilities?.environment === true,
        logsAction: Array.isArray(item.actions) && item.actions.includes('logs'),
        projects: capabilities?.projects === true,
      };
    });

    await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.getByLabel('Usuario').fill(username.trim());
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.waitForURL('**/app/overview', { timeout: 45_000 });
    console.log('LOCAL_AUTH_PASS route=/app/overview');

    // Fail closed if any unexpected mutating IACoC request is attempted after login.
    await page.route('**/api/v2/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      let body;
      if (request.method() === 'POST') {
        try {
          body = request.postDataJSON();
        } catch {
          body = undefined;
        }
      }
      const isPublishedReadCommand =
        (path.endsWith('/manage/docker') &&
          ['inventory', 'logs', 'inspect', 'compose'].includes(body?.action)) ||
        (path.endsWith('/manage/application') && ['logs', 'status'].includes(body?.action));
      if (
        ['GET', 'HEAD', 'OPTIONS'].includes(request.method()) ||
        (request.method() === 'POST' && isPublishedReadCommand)
      ) {
        if (request.method() === 'POST') allowedReadCommands += 1;
        await route.continue();
        return;
      }
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        blockedWrites += 1;
        const safePath = path
          .replace(/\/service-instances\/[^/]+/gu, '/service-instances/:serviceId')
          .replace(/\/instances\/[^/]+/gu, '/instances/:instanceId')
          .replace(/\/guest-operations\/[^/]+/gu, '/guest-operations/:operationId')
          .replace(/\/service-jobs\/[^/]+/gu, '/service-jobs/:jobId');
        const key = `${request.method()} ${safePath}`;
        blockedRequestRoutes[key] = (blockedRequestRoutes[key] ?? 0) + 1;
        await route.abort();
        return;
      }
    });

    await page.goto(`${baseUrl}/app/applications`, {
      waitUntil: 'domcontentloaded',
      timeout: 60_000,
    });
    const source = page.getByLabel('Fuente activa');
    const devOption = source.locator('option').filter({ hasText: 'dev-iac.cyberfuel.com' }).first();
    await devOption.waitFor({ state: 'attached', timeout: 45_000 });
    const selectedSourceLabel = (await devOption.textContent())?.replace(/\s+/gu, ' ').trim();
    selectedSourceId = await devOption.getAttribute('value');
    await source.selectOption(selectedSourceId ?? '');

    // Do not filter by status: installing/awaiting services are part of the actual inventory.
    const productButton = page
      .locator('.service-instance-main')
      .filter({ hasText: productPattern })
      .first();
    try {
      await productButton.waitFor({ state: 'visible', timeout: 45_000 });
    } catch {
      const count = await page.locator('.service-instance-main').count();
      console.log(
        `LIVE_GUI_PRODUCT_BLOCKED source=DEV product=${product} ` +
          `label=${selectedSourceLabel ?? 'unpublished'} applicationRows=${count} ` +
          `productRows=0 inventory=${JSON.stringify({
            ...inventorySummary,
            connectionMatchesSelection:
              inventorySummary?.connectionMatches === true &&
              latestInventoryConnectionId === selectedSourceId,
          })}`,
      );
      process.exitCode = 2;
      return;
    }
    const applicationRowText = await page
      .locator('.service-instance-row')
      .allTextContents()
      .catch(() => []);
    const applicationRows = applicationRowText.length;
    const applicationUiCounts = Object.fromEntries(
      ['hermes', 'openclaw', 'n8n', 'nextcloud'].map((product) => [
        product,
        applicationRowText.filter((value) => value.toLowerCase().includes(product)).length,
      ]),
    );
    await productButton.click();
    await page.waitForURL('**/app/resources/service/**', { timeout: 30_000 });
    const resourceNav = page.getByRole('navigation', { name: 'Navegación del VPS' });
    await resourceNav.waitFor({ state: 'visible', timeout: 30_000 });

    for (let attempt = 0; attempt < 30 && !policySummary; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!policySummary)
      throw new Error('IACP no publicó la respuesta de administración en la GUI.');

    const expectedDocker =
      policySummary.mode === 'managed' &&
      policySummary.docker === true &&
      (policySummary.scope === undefined || policySummary.scope.includes('docker-management'));
    const expectedEnvironment =
      policySummary.mode === 'managed' &&
      policySummary.environment === true &&
      (policySummary.scope === undefined || policySummary.scope.includes('environment-management'));
    const expectedLogs =
      expectedDocker ||
      (policySummary.mode === 'managed' && policySummary.application && policySummary.logsAction);

    const dockerGroup = resourceNav
      .locator('details')
      .filter({ hasText: 'Administrador de Docker' });
    const dockerGroupCount = await dockerGroup.count();
    if (
      expectedDocker &&
      dockerGroupCount > 0 &&
      !(await dockerGroup.evaluate((node) => node.open))
    ) {
      await dockerGroup.locator('summary').click();
    }
    const applicationGroup = resourceNav
      .locator('details')
      .filter({ hasText: 'Sistema operativo y software' });
    if (
      (expectedEnvironment || expectedLogs) &&
      (await applicationGroup.count()) > 0 &&
      !(await applicationGroup.evaluate((node) => node.open))
    ) {
      await applicationGroup.locator('summary').click();
    }
    const dockerNavigationCount = await resourceNav
      .getByRole('link', { name: 'Proyectos Docker' })
      .count();
    const environmentNavigationCount = await resourceNav
      .getByRole('link', { name: 'Variables y secretos' })
      .count();
    const logsNavigationCount = await resourceNav.getByRole('link', { name: 'Registros' }).count();

    if (
      (expectedDocker && dockerNavigationCount === 0) ||
      (expectedEnvironment && environmentNavigationCount === 0) ||
      (expectedLogs && logsNavigationCount === 0)
    ) {
      console.log(
        `LIVE_GUI_NAV_MISMATCH source=DEV product=${product} applicationRows=${applicationRows} ` +
          `applications=${JSON.stringify(applicationUiCounts)} ` +
          `inventory=${JSON.stringify(inventorySummary)} policy=${JSON.stringify(policySummary)} ` +
          `dockerGroup=${dockerGroupCount} dockerNav=${dockerNavigationCount} ` +
          `environmentNav=${environmentNavigationCount} logsNav=${logsNavigationCount} ` +
          `readStatuses=${JSON.stringify(apiReads)} blockedWrites=${blockedWrites}`,
      );
      process.exitCode = 3;
      return;
    }

    let unavailableEnvironmentEmptyClaim = false;
    let unavailableDockerEmptyClaim = false;
    if (expectedEnvironment) {
      await resourceNav.getByRole('link', { name: 'Variables y secretos' }).click();
      await page
        .getByRole('heading', { name: 'Variables y secretos' })
        .waitFor({ timeout: 30_000 });
      await page
        .getByRole('region', { name: 'Entorno de la aplicación' })
        .waitFor({ timeout: 30_000 });
      unavailableEnvironmentEmptyClaim = await page
        .getByText('IACP no registra variables administradas en este ámbito.', { exact: false })
        .isVisible()
        .catch(() => false);
    }
    if (expectedDocker && policySummary.projects) {
      await resourceNav.getByRole('link', { name: 'Proyectos Docker' }).click();
      await page.getByRole('heading', { name: 'Proyectos de Docker' }).waitFor({ timeout: 30_000 });
      for (
        let attempt = 0;
        attempt < 40 && (apiReads.projects === undefined || !operationEvidence.docker_inventory);
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      unavailableDockerEmptyClaim = Boolean(
        projectsSummary?.http === 200 &&
        projectsSummary.available === true &&
        projectsSummary.projectCount === 0 &&
        policySummary.available !== false &&
        (await page
          .getByText(
            'IACP confirma que este servidor no tiene proyectos Docker administrados registrados.',
          )
          .isVisible()
          .catch(() => false)),
      );
    }
    if (expectedLogs) {
      await resourceNav.getByRole('link', { name: 'Registros' }).click();
      await page.getByRole('heading', { name: 'Registros' }).waitFor({ timeout: 30_000 });
      for (
        let attempt = 0;
        attempt < 40 && !operationEvidence.logs && !operationEvidence.docker_logs;
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    if (unavailableEnvironmentEmptyClaim || unavailableDockerEmptyClaim) {
      throw new Error(
        'La GUI presentó una respuesta temporalmente no disponible como inventario vacío.',
      );
    }
    if (blockedWrites !== 0) {
      console.log(
        `LIVE_GUI_READ_INCOMPLETE source=DEV product=${product} ` +
          `blockedWriteRequests=${blockedWrites} routes=${JSON.stringify(blockedRequestRoutes)} ` +
          `inventory=${JSON.stringify(inventorySummary)} policy=${JSON.stringify(policySummary)} ` +
          `environment=${JSON.stringify(environmentSummary ?? null)} ` +
          `dockerProjects=${JSON.stringify(projectsSummary ?? null)} ` +
          `readCommands=${JSON.stringify(readCommandCounts)} ` +
          `readOperationEvidence=${JSON.stringify(operationEvidence)} ` +
          `readStatuses=${JSON.stringify(apiReads)} ` +
          `allowedReadCommands=${allowedReadCommands}`,
      );
      process.exitCode = 4;
      return;
    }

    console.log(
      `LIVE_GUI_READ_PASS source=DEV product=${product} applicationRows=${applicationRows} ` +
        `policyStatus=${policySummary.status} mode=${policySummary.mode ?? 'unpublished'} ` +
        `available=${policySummary.available ?? 'unpublished'} reason=${policySummary.reason ?? 'none'} ` +
        `docker=${policySummary.docker} environment=${policySummary.environment} ` +
        `logs=${policySummary.logsAction} projects=${policySummary.projects} ` +
        `dockerNav=${expectedDocker}/${dockerNavigationCount} ` +
        `environmentNav=${expectedEnvironment}/${environmentNavigationCount} ` +
        `logsNav=${expectedLogs}/${logsNavigationCount} dockerGroup=${dockerGroupCount} ` +
        `policyScope=${JSON.stringify(policySummary.scope ?? null)} ` +
        `environment=${JSON.stringify(environmentSummary ?? null)} ` +
        `dockerProjects=${JSON.stringify(projectsSummary ?? null)} ` +
        `readCommands=${JSON.stringify(readCommandCounts)} ` +
        `readOperationEvidence=${JSON.stringify(operationEvidence)} ` +
        `inventory=${JSON.stringify(inventorySummary ?? null)} ` +
        `readStatuses=${JSON.stringify(apiReads)} blockedWrites=${blockedWrites} ` +
        `allowedReadCommands=${allowedReadCommands}`,
    );
  } finally {
    await browser.close();
  }
}

await main();
