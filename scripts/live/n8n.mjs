/* Acceso real a n8n. Uso: node n8n.mjs <https-url> <create|verify>; contraseña en state/app-pass. */
/* global console, process, document, localStorage, fetch */
import { chromium } from '@playwright/test';
import { secret, stateDir } from './lib.mjs';

const [url, mode] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${url}/signin`, { waitUntil: 'domcontentloaded' });
await page
  .locator('input[type="email"], input[name="emailOrLdapLoginId"]')
  .first()
  .fill('iacoc-lab@example.com', { timeout: 60_000 });
await page.locator('input[type="password"]').first().fill(secret('app-pass'));
const login = page.waitForResponse(
  (r) => r.url().endsWith('/rest/login') && r.request().method() === 'POST',
);
await page.locator('input[type="password"]').first().press('Enter');
console.log('login', (await login).status());
await page.waitForTimeout(6000);
const result = await page.evaluate(async (create) => {
  const headers = {
    'content-type': 'application/json',
    'browser-id': localStorage.getItem('n8n-browserId') ?? '',
  };
  let created;
  if (create)
    created = (
      await fetch('/rest/workflows', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: 'QA persistencia RC43',
          nodes: [],
          connections: {},
          settings: {},
        }),
      })
    ).status;
  const list = await fetch('/rest/workflows', { headers });
  const data = list.ok ? await list.json() : {};
  return {
    created,
    list: list.status,
    names: (data.data ?? []).map((w) => w.name),
    path: location.pathname,
  };
}, mode === 'create');
console.log(JSON.stringify(result));
await page.screenshot({ path: `${stateDir}/n8n-${mode}.png` });
await browser.close();
