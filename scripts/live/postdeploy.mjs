/* Comprobación posterior al despliegue, de solo lectura. Usuario y contraseña por stdin (dos líneas). */
/* global process, console, URL */
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'https://iacoc.cyberfuel.com';
let input = '';
for await (const chunk of process.stdin) input += chunk;
const [user, password] = input.split('\n').map((line) => line.trim());

const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const failures = [];
page.on('pageerror', (error) => failures.push(`script: ${error.message.slice(0, 160)}`));
// Una petición que no llega a responder no aparece como código HTTP.
page.on('requestfailed', (r) => {
  const path = new URL(r.url()).pathname;
  if (path.startsWith('/api/')) console.log('api sin respuesta', path, r.failure()?.errorText);
});
page.on('response', (r) => {
  const path = new URL(r.url()).pathname;
  if (r.status() >= 500) failures.push(`${r.status()} ${path}`);
  // Para diagnosticar: código y motivo de cualquier consulta rechazada.
  if (r.status() >= 400 && path.startsWith('/api/'))
    r.json()
      .then((body) => console.log('api', r.status(), path, body?.code ?? body?.error?.code ?? ''))
      .catch(() => console.log('api', r.status(), path));
});

await page.goto(`${base}/login`);
await page.getByRole('textbox').first().fill(user);
await page.locator('input[type="password"]').fill(password);
await page.locator('form button[type="submit"]').click();
await page.waitForURL(/\/app/, { timeout: 30_000 });
console.log('sesión iniciada');

for (const path of [
  'overview',
  'instances',
  'applications',
  'agents',
  'marketplace',
  'connectors',
]) {
  await page.goto(`${base}/app/${path}`);
  await page.waitForTimeout(6000);
  const main = page.locator('main');
  const title = (await main.getByRole('heading').first().innerText()).trim();
  const alerts = await main.getByRole('alert').allInnerTexts();
  console.log(
    path,
    '|',
    title,
    '|',
    alerts.join(' ').replace(/\s+/g, ' ').slice(0, 160) || 'sin alertas',
  );
  await page.screenshot({ path: `/workspace/state/post-${path}.png` });
}
console.log('fallos', failures.length ? failures.join('; ') : 'ninguno');
await browser.close();
