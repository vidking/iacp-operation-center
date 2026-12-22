#!/usr/bin/env node
/* global console, process, URL, window */
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5183';
if (
  !['http://localhost:5183', 'http://localhost:5182', 'https://iacoc.cyberfuel.com'].includes(
    origin,
  )
) {
  throw new Error('El origen debe ser un laboratorio autorizado o el portal empresarial.');
}

const [username, password] = (await readFile('/dev/stdin', 'utf8')).split(/\r?\n/u);
if (!username || !password)
  throw new Error('Se requieren usuario y contraseña por stdin autorizado.');

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  // Allow only the local sign-in write. Even a GET that returns a secret is blocked.
  await page.route('**/*', async (route) => {
    const target = new URL(route.request().url());
    const method = route.request().method();
    const signIn = method === 'POST' && target.pathname === '/api/v2/auth/login';
    const sensitivePath = /\/(?:credentials|reveal|console-sessions)(?:\/|$)/u.test(
      target.pathname,
    );
    if (
      target.origin !== origin ||
      sensitivePath ||
      !(signIn || method === 'GET' || method === 'HEAD')
    ) {
      await route.abort();
      return;
    }
    await route.continue();
  });
  await page.goto(origin + '/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Usuario').fill(username);
  await page.getByLabel('Contraseña').fill(password);
  const loginResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v2/auth/login' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  const login = await loginResponse;
  if (!login.ok()) {
    console.log(JSON.stringify({ authenticated: false, http: login.status() }));
    process.exitCode = 2;
  } else {
    await page.waitForURL('**/app/overview');
    const result = await page.evaluate(async () => {
      async function read(path) {
        const response = await window.fetch(path);
        return { http: response.status, body: await response.json().catch(() => ({})) };
      }

      const connections = await read('/api/v2/connections');
      const connection = Array.isArray(connections.body)
        ? connections.body.find(
            (entry) => entry.active && entry.endpoint === 'https://dev-iac.cyberfuel.com',
          )
        : undefined;
      if (!connection) return { published: { dev: false, connectionsHttp: connections.http } };

      const query = '?connectionId=' + encodeURIComponent(connection.id);
      const overview = await read('/api/v2/observability' + query);
      const inventory = await read('/api/v2/service-instances' + query);
      const campaigns = await read('/api/v2/test-campaigns' + query);
      const observability = overview.body.item ?? {};
      const openclaw = inventory.body.items?.find(
        (entry) =>
          entry.application_id === 'openclaw' &&
          entry.instance_id &&
          !['deleted', 'cancelled'].includes(entry.status),
      );
      const published = {
        dev: true,
        http: [overview.http, inventory.http, campaigns.http],
        activeOperations: observability.active_operations,
        activeJobs: observability.service_provisioning?.active_jobs,
        visibleServices: inventory.body.page?.total ?? inventory.body.items?.length,
        localCampaigns: campaigns.body.items?.length,
      };
      if (!openclaw || typeof openclaw.service_id !== 'string') return { published };

      const resourcePath = '/api/v2/service-instances/' + encodeURIComponent(openclaw.service_id);
      const policy = await read(resourcePath + '/manage/management' + query);
      const environment = await read(resourcePath + '/manage/environment' + query);
      const scope = policy.body.item?.scope;
      const variables = environment.body.item?.variables;
      const remoteStatus = openclaw.status;
      const safeStatus = typeof remoteStatus === 'string' && /^[a-z_]{1,40}$/u.test(remoteStatus);
      return {
        published: {
          ...published,
          openclaw: {
            status: safeStatus ? remoteStatus : undefined,
            receiptAvailable: openclaw.credentials_available === true,
            policyHttp: policy.http,
            policyAvailable: policy.body.item?.available === true,
            consoleScope: Array.isArray(scope) ? scope.includes('console-vps') : undefined,
            environmentSecretScope: Array.isArray(scope)
              ? scope.includes('environment-secret-reveal')
              : undefined,
            environmentHttp: environment.http,
            revision: environment.body.item?.revision,
            variables: Array.isArray(variables) ? variables.length : undefined,
            masked: Array.isArray(variables)
              ? variables.filter((item) => item.masked === true).length
              : undefined,
          },
        },
        route:
          '/app/resources/service/' +
          encodeURIComponent(openclaw.service_id) +
          '?connection=' +
          encodeURIComponent(connection.id),
      };
    });

    console.log(JSON.stringify({ authenticated: true, ...result.published }));
    if (result.route) {
      for (const section of [
        'Overview',
        'Application Settings',
        'Docker Manager',
        'SSH Access',
        'OS & Software',
        'Environment Variables',
        'Logs',
        'Monitoring',
        'Snapshots',
        'Backups',
        'Security',
        'Domains & TLS',
      ]) {
        await page.goto(origin + result.route + '&section=' + encodeURIComponent(section), {
          waitUntil: 'domcontentloaded',
        });
        const panel = page.locator('.resource-workspace-panel');
        const workspace = await panel
          .locator('h2')
          .first()
          .waitFor({ timeout: 5000 })
          .then(
            () => true,
            () => false,
          );
        const rateLimited = (await panel.getByText(/IACP devolvió HTTP 429/u).count()) > 0;
        console.log(JSON.stringify({ section, workspace, rateLimited }));
        if (rateLimited) break;
      }
    }
  }
} catch (cause) {
  console.log(JSON.stringify({ failed: cause instanceof Error ? cause.name : 'UnknownError' }));
  process.exitCode = 1;
} finally {
  await browser.close();
}
