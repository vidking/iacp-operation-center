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
// Conversación real: la respuesta no está escrita en la pregunta.
await page
  .getByText(/^Return IACP-/)
  .first()
  .click();
await page.waitForTimeout(6000);
if (process.env.PERSIST) {
  const kept = await page.getByText('221', { exact: true }).count();
  console.log(JSON.stringify({ persisted: kept > 0 }));
  await page.screenshot({ path: `${stateDir}/hermes.png` });
  await browser.close();
  process.exit(0);
}
const editors = page.locator('textarea:visible, [contenteditable="true"]:visible');
console.log(JSON.stringify({ editors: await editors.count() }));
await editors.last().focus();
// Factores nuevos en cada ejecución: el resultado no puede venir del historial.
const a = 100 + Math.floor(Math.random() * 800);
const b = 100 + Math.floor(Math.random() * 800);
const expected = new RegExp(`(^|\\D)${a * b}(\\D|$)`);
const before = await page.getByText(expected).count();
await page.keyboard.type(
  `Multiplica ${a} por ${b} y responde solo con el número, sin separadores.`,
);
// El botón de envío está al final del compositor; Enter solo no envía.
await page.waitForTimeout(1500);
await page.mouse.click(1390, 819);
const answered = await page
  .getByText(expected)
  .first()
  .waitFor({ timeout: 90_000 })
  .then(() => true)
  .catch(() => false);
console.log(JSON.stringify({ answered, before, product: `${a}x${b}` }));
await page.screenshot({ path: `${stateDir}/hermes.png` });
await browser.close();
