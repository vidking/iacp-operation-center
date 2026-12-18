#!/usr/bin/env node
/* global console, process, URL */

// Read-only LIVE GUI check. Credentials arrive through stdin; no trace, HAR, or screenshot is saved.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = (process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5183').replace(/\/$/u, '');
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
    await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.getByLabel('Usuario').fill(username.trim());
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.waitForURL('**/app/overview', { timeout: 45_000 });
    console.log('LOCAL_AUTH_PASS authenticated-route=/app/overview');

    await page.goto(`${baseUrl}/app/instances`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const source = page.locator('select').first();
    const devOption = source.locator('option').filter({ hasText: 'dev-iac.cyberfuel.com' }).first();
    await devOption.waitFor({ state: 'attached', timeout: 45_000 });
    await source.selectOption((await devOption.getAttribute('value')) ?? '');
    await page.getByLabel('Estado').selectOption('active');
    await page.getByPlaceholder('Busca por nombre').fill('hermes-agent');

    const appCard = page
      .locator('.hpanel-service-card')
      .filter({ hasText: 'hermes-agent' })
      .first();
    const noApplications = page.getByText('Sin instancias de aplicaciones publicadas', {
      exact: true,
    });
    try {
      await Promise.race([
        appCard.waitFor({ state: 'visible', timeout: 45_000 }),
        noApplications.waitFor({ state: 'visible', timeout: 45_000 }),
      ]);
    } catch {
      const evidence = await page
        .locator('.evidence-state')
        .allTextContents()
        .catch(() => []);
      console.log(
        `LIVE_GUI_BLOCKED inventory-state=${
          evidence.map((value) => value.replace(/\s+/gu, ' ').slice(0, 220)).join(' | ') ||
          'sin evidencia visible'
        }`,
      );
      process.exitCode = 2;
      return;
    }

    if (!(await appCard.isVisible())) {
      console.log('LIVE_GUI_BLOCKED no-Hermes-service-published-for-selected-DEV-filter');
      process.exitCode = 2;
      return;
    }
    await appCard.getByRole('link', { name: 'Administrar aplicación', exact: true }).click();
    await page.waitForURL('**/app/resources/service/**', { timeout: 30_000 });
    await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor({ timeout: 30_000 });
    console.log('LIVE_GUI_READ_PASS hermes-service-context=opened');
  } finally {
    await browser.close();
  }
}

await main();
