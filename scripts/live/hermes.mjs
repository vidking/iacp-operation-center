/* Acceso web a Hermes. Uso: node hermes.mjs <https-url>; usuario «administrador», contraseña en state/app-pass. */
/* global console, process, URL */
import { chromium } from '@playwright/test';
import { secret, stateDir } from './lib.mjs';

const [url] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.locator('input[type="password"]').first().waitFor({ timeout: 60_000 });
const user = page.locator('input[type="text"], input[name="username"], input[name="user"]').first();
if (await user.count()) await user.fill('administrador');
await page.locator('input[type="password"]').first().fill(secret('app-pass'));
await page.locator('input[type="password"]').first().press('Enter');
await page.waitForTimeout(12_000);
const path = new URL(page.url()).pathname;
console.log(JSON.stringify({ path, login: !path.startsWith('/login'), title: await page.title() }));
await page.screenshot({ path: `${stateDir}/hermes.png` });
await browser.close();
