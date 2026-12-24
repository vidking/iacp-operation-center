/* Acceso real a Nextcloud. Uso: node nextcloud.mjs <https-url> <create|verify>; contraseña en state/app-pass. */
/* global console, process, window, document, fetch */
import { chromium } from '@playwright/test';
import { secret, stateDir } from './lib.mjs';

const [url, mode] = process.argv.slice(2);
const account = process.env.NC_USER ?? 'admin';
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(`${url}/login`, { waitUntil: 'domcontentloaded' });
await page.locator('input[name="user"]').fill(account, { timeout: 60_000 });
await page.locator('input[name="password"]').fill(secret('app-pass'));
await page.locator('input[name="password"]').press('Enter');
await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(8000);
const result = await page.evaluate(async (create) => {
  const user = window.OC?.currentUser || document.head.dataset.user;
  if (!user) return { login: false, path: window.location.pathname };
  const file = `/remote.php/dav/files/${encodeURIComponent(user)}/qa-persistencia-rc43.txt`;
  const headers = { requesttoken: window.OC.requestToken };
  const put = create
    ? (await fetch(file, { method: 'PUT', headers, body: 'QA-RC43-persistencia' })).status
    : undefined;
  const got = await fetch(file, { headers });
  return {
    login: true,
    user,
    put,
    get: got.status,
    content: got.ok ? await got.text() : undefined,
  };
}, mode === 'create');
console.log(JSON.stringify(result));
await page.screenshot({ path: `${stateDir}/nextcloud-${mode}.png` });
await browser.close();
