#!/usr/bin/env node
/* global console, process, URL */

import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = (process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5182').replace(/\/$/u, '');
if (new URL(baseUrl).hostname === 'iacoc.cyberfuel.com') {
  throw new Error('La conexión DEV debe registrarse en un IACoC aislado, nunca en producción.');
}
const input = await readFile('/dev/stdin', 'utf8');
const [username, password, bearer] = input.split(/\r?\n/u);
if (!username?.trim() || !password) {
  throw new Error('stdin requiere usuario y contraseña local.');
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
await page.getByLabel('Usuario').fill(username.trim());
await page.getByLabel('Contraseña').fill(password);
const loginResponse = page.waitForResponse(
  (response) => new URL(response.url()).pathname === '/api/v2/auth/login',
  { timeout: 45_000 },
);
await page.getByRole('button', { name: 'Continuar', exact: true }).click();
const login = await loginResponse;
if (!login.ok()) throw new Error(`La sesión local rechazó el login (HTTP ${login.status()}).`);
// TanStack Router changes the URL with client-side navigation; waiting for a
// document load can time out even though authentication succeeded.
await page.waitForFunction(() => globalThis.location.pathname === '/app/overview', undefined, {
  timeout: 45_000,
});
await page.goto(`${baseUrl}/app/connectors`, {
  waitUntil: 'domcontentloaded',
  timeout: 60_000,
});
await page.getByRole('heading', { name: 'Conexiones', exact: true }).first().waitFor({
  state: 'visible',
  timeout: 45_000,
});
await page.waitForTimeout(3_000);
const connectorRows = page.locator('.connector-row');
if ((await connectorRows.count()) > 0) {
  const existingDev = connectorRows.filter({ hasText: 'https://dev-iac.cyberfuel.com' });
  if ((await connectorRows.count()) !== 1 || (await existingDev.count()) !== 1) {
    throw new Error('Hay conectores previos distintos. Revísalos desde la GUI antes de continuar.');
  }
} else {
  if (!bearer?.trim())
    throw new Error('Se requiere Bearer DEV autorizado para registrar el conector.');
  await page.getByRole('button', { name: 'Preparar conexión de laboratorio', exact: true }).click();
  const form = page.locator('.connector-form');
  await form.getByLabel('Nombre').waitFor({ state: 'visible' });
  await form.getByLabel('Nombre').fill('IACP DEV · MNG');
  await form.getByLabel('Entorno de despliegue').selectOption('controlplane-v2');
  const endpoint = form.getByLabel('Dirección HTTPS');
  if ((await endpoint.inputValue()) !== 'https://dev-iac.cyberfuel.com') {
    throw new Error('La preparación de DEV no preconfiguró el endpoint esperado.');
  }
  await form.getByLabel('Token de acceso').fill(bearer.trim());
  await page.getByRole('button', { name: 'Agregar y validar', exact: true }).click();
  await page.getByText('Confirma el único alcance remoto autorizado', { exact: false }).waitFor({
    state: 'visible',
    timeout: 90_000,
  });
  await page.locator('#single-tenant-confirmation-checkbox').check();
  await page.getByRole('button', { name: 'Confirmar y conectar', exact: true }).click();
  await page
    .getByText('Alcance confirmado. La conexión quedó activa', { exact: false })
    .waitFor({ state: 'visible', timeout: 90_000 });
}
const activeRow = page
  .locator('.connector-row')
  .filter({ hasText: 'https://dev-iac.cyberfuel.com' });
await activeRow.locator('.status-chip').waitFor({ state: 'visible', timeout: 30_000 });
const activeStatus = (await activeRow.locator('.status-chip').innerText()).trim();
if (!/^(activa|conectad[ao])/iu.test(activeStatus)) {
  throw new Error(`La conexión DEV no quedó activa (estado: ${activeStatus}).`);
}
console.log(`LIVE_GUI_CONNECTOR_PASS environment=lab status=${activeStatus}`);
await browser.close();
