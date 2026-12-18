#!/usr/bin/env node
/* global console, process, URL, document, fetch, TextDecoder, crypto */

// Read-only GUI audit against the selected IACP connector. Credentials arrive on stdin.
// Screenshots are optional and hide form contents, code editors and DNS challenge values.
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = (process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5183').replace(/\/$/u, '');
if (new URL(baseUrl).hostname === 'iacoc.cyberfuel.com')
  throw new Error('PROD está fuera de alcance.');
const evidenceDir = process.env.IACOC_GUI_EVIDENCE_DIR;
const [username, password] = (await readFile('/dev/stdin', 'utf8')).split(/\r?\n/u);
if (!username?.trim() || !password) throw new Error('Se requieren credenciales locales por stdin.');

const routes = [
  ['/app/overview', 'overview'],
  ['/app/instances', 'instances'],
  ['/app/applications', 'applications'],
  ['/app/agents', 'agents'],
  ['/app/domains', 'domains'],
  ['/app/marketplace', 'marketplace'],
  ['/app/provisioning', 'provisioning'],
  ['/app/advanced', 'advanced'],
  ['/app/operations', 'operations'],
  ['/app/events', 'events'],
  ['/app/workers', 'workers'],
  ['/app/incidents', 'incidents'],
  ['/app/connectors', 'connectors'],
  ['/app/users', 'users'],
  ['/app/settings', 'settings'],
  ['/app/test-campaigns', 'test-campaigns'],
  ['/app/api-explorer', 'api-explorer'],
  ['/app/crm-simulator', 'crm-simulator'],
];

const redactCss = `
  input, textarea, pre, code, .cm-editor, .result-block, [data-sensitive], [aria-label*="secret" i],
  [aria-label*="token" i], [class*="secret" i], [class*="token" i] {
    visibility: hidden !important;
  }
`;

async function chooseDevConnection(page) {
  const selects = page.locator('select');
  for (let index = 0; index < (await selects.count()); index += 1) {
    const select = selects.nth(index);
    const options = select.locator('option');
    for (let optionIndex = 0; optionIndex < (await options.count()); optionIndex += 1) {
      const option = options.nth(optionIndex);
      const label = (await option.textContent()) ?? '';
      if (/dev-iac\.cyberfuel\.com/i.test(label)) {
        const value = await option.getAttribute('value');
        if (value) await select.selectOption(value);
        return true;
      }
    }
  }
  return false;
}

async function routeHeading(page) {
  const heading = page.locator('main h1, main h2').first();
  return ((await heading.textContent().catch(() => '')) ?? '')
    .trim()
    .replace(/\s+/gu, ' ')
    .slice(0, 72);
}

async function capture(page, label) {
  if (!evidenceDir) return;
  await page.addStyleTag({ content: redactCss }).catch(() => undefined);
  for (const [theme, value] of [
    ['light', 'light'],
    ['dark', 'graphite'],
  ]) {
    await page.evaluate((selected) => {
      document.documentElement.dataset.theme = selected;
      document.documentElement.style.colorScheme = selected === 'light' ? 'light' : 'dark';
    }, value);
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${evidenceDir}/${theme}-${label}.png`, animations: 'disabled' });
  }
}

async function visit(page, route, label) {
  await page.goto(new URL(route, baseUrl).toString(), {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  await page.locator('.portal-shell').waitFor({ state: 'visible', timeout: 45_000 });
  await chooseDevConnection(page);
  await page.waitForLoadState('networkidle', { timeout: 4500 }).catch(() => undefined);
  const heading = await routeHeading(page);
  console.log(`LIVE_GUI_ROUTE_PASS ${label} heading=${heading || 'no-heading'}`);
  await capture(page, label);
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
try {
  if (evidenceDir) await mkdir(evidenceDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);

  await page.goto('https://dev-iac.cyberfuel.com/docs', {
    waitUntil: 'domcontentloaded',
    timeout: 60_000,
  });
  const contractSummary = await page.evaluate(async () => {
    const response = await fetch('/openapi.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`OpenAPI respondió HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    const body = JSON.parse(new TextDecoder().decode(bytes));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    const paths = Object.entries(body.paths ?? {});
    const operations = paths.flatMap(([path, methods]) =>
      Object.keys(methods ?? {})
        .filter((method) =>
          ['get', 'post', 'put', 'patch', 'delete'].includes(method.toLowerCase()),
        )
        .map((method) => `${method.toUpperCase()} ${path}`),
    );
    return {
      title: document.title,
      version: body.info?.version ?? 'sin versión publicada',
      sha256,
      pathCount: paths.length,
      operationCount: operations.length,
      checks: [
        '/v1/service-instances/{service_id}/tls-ca',
        '/v1/instances/{instance_id}/reinstall',
        '/v1/service-instances/{service_id}/domains',
      ].map((path) => `${path}=${Object.hasOwn(body.paths ?? {}, path)}`),
    };
  });
  console.log(
    `IACP_DOCS_READ_PASS title=${contractSummary.title} version=${contractSummary.version} sha256=${contractSummary.sha256} paths=${contractSummary.pathCount} operations=${contractSummary.operationCount} checks=${contractSummary.checks.join(',')}`,
  );

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Usuario').fill(username.trim());
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.waitForURL('**/app/overview', { timeout: 45_000 });
  console.log('LOCAL_AUTH_PASS');

  for (const [route, label] of routes) await visit(page, route, label);

  await visit(page, '/app/applications', 'application-resource-source');
  const serviceLinks = page.locator('a[href*="/app/resources/service/"]');
  const serviceHrefs = await serviceLinks.evaluateAll((links) => [
    ...new Set(links.map((link) => link.getAttribute('href')).filter(Boolean)),
  ]);
  let serviceHref;
  for (const [index, href] of serviceHrefs.entries()) {
    await visit(page, href, `application-${index + 1}-entry`);
    const nav = page.getByRole('navigation', { name: 'Navegación del VPS' });
    if (!serviceHref || (await nav.locator('a[href*="section=Docker"]').count()))
      serviceHref = href;
  }
  if (!serviceHref) {
    await visit(page, '/app/instances', 'instances-service-source');
    serviceHref = await page
      .locator('a[href*="/app/resources/service/"]')
      .first()
      .getAttribute('href', { timeout: 2000 })
      .catch(() => null);
  }
  if (serviceHref) {
    await visit(page, serviceHref, 'service-entry');
    const resourceNav = page.locator('nav[aria-label="Navegación del VPS"] a[href*="section="]');
    const serviceSections = [];
    for (let index = 0; index < (await resourceNav.count()); index += 1) {
      const link = resourceNav.nth(index);
      const href = await link.getAttribute('href');
      const label = (await link.textContent().catch(() => ''))?.trim().replace(/\s+/gu, '-') ?? '';
      if (href && !serviceSections.some((item) => item.href === href))
        serviceSections.push({ href, label });
    }
    for (const [index, section] of serviceSections.entries()) {
      const route = new URL(section.href, baseUrl);
      const search = route.searchParams.get('section') ?? `section-${index}`;
      await visit(
        page,
        route.pathname + route.search,
        `service-${search.toLowerCase().replace(/[^a-z0-9]+/gu, '-')}`,
      );
    }

    const dockerSection = serviceSections.find(
      (item) => new URL(item.href, baseUrl).searchParams.get('section') === 'Docker Manager',
    );
    if (dockerSection) {
      const route = new URL(dockerSection.href, baseUrl);
      await visit(page, route.pathname + route.search, 'service-docker-inventory-before-read');
      const inventoryButton = page.getByRole('button', {
        name: 'Actualizar inventario',
        exact: true,
      });
      const operation = page
        .locator('.resource-operation strong')
        .filter({ hasText: 'Consulta de inventario Docker' })
        .first();
      const started = await operation.isVisible();
      const canRead = await inventoryButton.isEnabled().catch(() => false);
      if (started || canRead) {
        if (!started && canRead) await inventoryButton.click();
        await operation.waitFor({ state: 'visible', timeout: 45_000 }).catch(() => undefined);
        await page
          .waitForFunction(
            () => {
              const status =
                document.querySelector('.resource-operation strong')?.textContent ?? '';
              return /Completada|Fallida|Desconocida/i.test(status);
            },
            undefined,
            { timeout: 45_000 },
          )
          .catch(() => undefined);
        const state =
          (await operation.textContent().catch(() => ''))
            ?.trim()
            .replace(/\s+/gu, ' ')
            .slice(0, 100) ?? 'sin estado de operación';
        const projectCount = await page.locator('.docker-project-row').count();
        const containerCount = await page.locator('.docker-container-card').count();
        console.log(
          `LIVE_DOCKER_INVENTORY_READ state=${state} visibleProjects=${projectCount} visibleContainers=${containerCount}`,
        );
        await capture(page, 'service-docker-inventory-after-read');
      } else {
        console.log(
          'LIVE_DOCKER_INVENTORY_READ_BLOCKED the published UI did not authorize inventory read',
        );
      }
    }
  } else {
    console.log('LIVE_GUI_RESOURCE_BLOCKED no-associated-service-card-published');
  }

  await visit(page, '/app/instances', 'instances-resource-source');
  const instanceLink = page.locator('a[href*="/app/resources/instance/"]').first();
  const instanceHref = await instanceLink.getAttribute('href').catch(() => null);
  if (instanceHref) {
    await visit(page, instanceHref, 'instance-entry');
    const resourceNav = page.locator('nav[aria-label="Navegación del VPS"] a[href*="section="]');
    const instanceSections = [];
    for (let index = 0; index < (await resourceNav.count()); index += 1) {
      const link = resourceNav.nth(index);
      const href = await link.getAttribute('href');
      if (href && !instanceSections.some((item) => item.href === href))
        instanceSections.push({ href });
    }
    for (const [index, section] of instanceSections.entries()) {
      const route = new URL(section.href, baseUrl);
      const search = route.searchParams.get('section') ?? `section-${index}`;
      await visit(
        page,
        route.pathname + route.search,
        `instance-${search.toLowerCase().replace(/[^a-z0-9]+/gu, '-')}`,
      );
    }
  } else {
    console.log('LIVE_GUI_RESOURCE_BLOCKED no-vps-resource-link-published');
  }

  console.log(
    `LIVE_GUI_ROUTE_SUMMARY top=${routes.length} evidence=${evidenceDir ? 'redacted-light-dark' : 'disabled'}`,
  );
  await context.close();
} finally {
  await browser.close();
}
