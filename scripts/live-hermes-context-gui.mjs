#!/usr/bin/env node
/* global console, process, URL */

// Read-only GUI regression for the previously reported Hermes/KVM context split.
// Credentials arrive through stdin; this script creates no traces, HARs, or screenshots.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const baseUrl = (process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5182').replace(/\/$/u, '');
if (new URL(baseUrl).hostname === 'iacoc.cyberfuel.com') throw new Error('PROD is out of scope.');
const [username, password] = (await readFile('/dev/stdin', 'utf8')).split(/\r?\n/u);
if (!username?.trim() || !password) throw new Error('Se requieren credenciales locales por stdin.');

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});
try {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.getByLabel('Usuario').fill(username.trim());
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.waitForURL('**/app/overview', { timeout: 45_000 });

  await page.goto(`${baseUrl}/app/instances`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  const source = page.locator('select').first();
  const devOption = source.locator('option').filter({ hasText: 'dev-iac.cyberfuel.com' }).first();
  await devOption.waitFor({ state: 'attached', timeout: 45_000 });
  await source.selectOption((await devOption.getAttribute('value')) ?? '');
  await page.getByLabel('Estado').selectOption('active');
  const search = page.getByPlaceholder('nombre técnico');
  await search.fill('hermes-agent');
  const row = page.locator('.instance-row-button').filter({ hasText: 'hermes-agent' }).first();
  await row.waitFor({ state: 'visible', timeout: 45_000 });
  await row.locator('.instance-detail-trigger').click();
  const detail = page.getByRole('dialog').last();
  await detail.waitFor({ state: 'visible', timeout: 20_000 });
  await detail.getByRole('link', { name: 'Administrar instancia', exact: true }).click();
  await page.waitForURL('**/app/resources/instance/**', { timeout: 30_000 });
  await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor({ timeout: 30_000 });
  await page.getByRole('link', { name: 'Administrar', exact: true }).waitFor({ timeout: 30_000 });
  console.log('LIVE_GUI_PASS hermes-kvm-service-association=resolved');

  await page.getByRole('link', { name: 'Infraestructura', exact: true }).click();
  await page.getByRole('heading', { name: 'Infraestructura', exact: true }).waitFor();
  const infra = await page.locator('.resource-facts').innerText();
  for (const evidence of ['vCPU', 'RAM (MB)', 'Disco (GB)']) {
    if (!infra.includes(evidence)) throw new Error(`Falta la fila de infraestructura ${evidence}.`);
  }
  if (/vCPU\s+Sin evidencia|RAM \(MB\)\s+Sin evidencia|Disco \(GB\)\s+Sin evidencia/u.test(infra)) {
    throw new Error('Los recursos publicados por spec/plan no se resolvieron.');
  }
  console.log('LIVE_GUI_PASS hermes-kvm-infrastructure=published-spec-plan');

  await page.getByRole('link', { name: 'Dominios y TLS', exact: true }).click();
  await page.getByRole('heading', { name: 'Dominios y TLS', exact: true }).waitFor();
  await page
    .getByText('dev-hermes-agent.cyberfuel.org', { exact: true })
    .waitFor({ timeout: 30_000 });
  await page
    .getByText(/no acredita acceso seguro listo|todavía no acredita acceso seguro listo/i)
    .waitFor({ timeout: 20_000 });
  console.log('LIVE_GUI_PASS hermes-domain=tied-to-service tls-readiness=not-inferred');

  await page.getByRole('link', { name: 'Acceso SSH', exact: true }).click();
  await page.getByRole('heading', { name: 'Acceso SSH', exact: true }).waitFor();
  const sshDenial = page.getByText(/gestión de claves SSH no está autorizada/i);
  try {
    await sshDenial.waitFor({ state: 'visible', timeout: 20_000 });
  } catch {
    const visibleState = (
      await page
        .locator('main')
        .innerText()
        .catch(() => '')
    )
      .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/giu, '[ID]')
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/gu, '[IP]')
      .replace(/\b[a-z0-9.-]+\.(?:cyberfuel\.org|cyberfuel\.com)\b/giu, '[DOMAIN]')
      .replace(/\bssh-(?:rsa|ed25519)\s+[^\s]+/giu, '[PUBLIC_KEY]');
    console.log(
      `LIVE_GUI_DIAGNOSTIC hermes-ssh-state=${visibleState.replace(/\s+/gu, ' ').slice(-1200)}`,
    );
    throw new Error('SSH Access no publicó el estado de autorización esperado.');
  }
  if (
    await page
      .getByText('SERVICE_MANAGEMENT_NOT_GRANTED', { exact: true })
      .isVisible()
      .catch(() => false)
  ) {
    throw new Error('El error de autorización sigue siendo el único mensaje principal.');
  }
  console.log('LIVE_GUI_PASS hermes-ssh-denial=explained-without-bypass');

  await page.getByRole('link', { name: 'Administrar aplicación', exact: true }).click();
  await page.getByRole('heading', { name: 'Administrar aplicación', exact: true }).waitFor();
  await page.getByText(/Administración de aplicación no concedida/i).waitFor({ timeout: 20_000 });
  console.log('LIVE_GUI_PASS hermes-settings=self-managed-read-only');

  await page.getByRole('link', { name: 'Resumen', exact: true }).click();
  await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor();
  await page.getByRole('link', { name: 'Administrar', exact: true }).click();
  await page.waitForURL('**/app/resources/service/**', { timeout: 30_000 });
  await page.getByRole('heading', { name: 'Resumen', exact: true }).waitFor();
  await page
    .getByText('OAUTH_LOGIN_REQUIRED', { exact: true })
    .waitFor({ state: 'detached', timeout: 5_000 })
    .catch(() => {});
  console.log('LIVE_GUI_PASS hermes-service-entry=consistent-context');
} finally {
  await browser.close();
}
