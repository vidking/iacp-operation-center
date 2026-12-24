/* Campaña LIVE desde la GUI. La contraseña local llega por stdin; nada sensible se imprime. */
/* global console, process, fetch, URL */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

export const base = process.env.IACOC_GUI_BASE_URL ?? 'http://localhost:5184';
if (new URL(base).hostname === 'iacoc.cyberfuel.com')
  throw new Error('La campaña no corre en producción.');
export const stateDir = '/workspace/state';
export const secret = (name) => readFileSync(`${stateDir}/${name}`, 'utf8').trim();

const stateFile = `${stateDir}/state.json`;
export const state = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : {};
export const save = (values) =>
  writeFileSync(stateFile, JSON.stringify(Object.assign(state, values), null, 2));

const short = (path) => path.replace(/[0-9a-f-]{36}/g, '{id}');

// Línea 1: contraseña local. Línea 2 (opcional): credencial de IA para el paso `provider`.
export const input = readFileSync('/dev/stdin', 'utf8')
  .split('\n')
  .map((line) => line.trim());

export async function session(
  user = 'rc30-lab',
  password = input[0],
) {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('dialog', (dialog) => dialog.accept());
  // Solo ruta y estado: los cuerpos pueden contener secretos.
  page.on('response', (response) => {
    const url = new URL(response.url());
    const method = response.request().method();
    if (url.pathname.startsWith('/api/') && (response.status() >= 400 || method !== 'GET'))
      console.log('  ', method, short(url.pathname), response.status());
  });
  await page.goto(`${base}/login`);
  await page.getByLabel('Usuario').fill(user);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await page.waitForURL('**/app/overview');
  const read = (path) =>
    page.evaluate(async (p) => {
      const r = await fetch(p);
      return { status: r.status, body: await r.json().catch(() => null) };
    }, path);
  const list = (await read('/api/v2/connections')).body;
  const connectionId = (list.items ?? list.connections ?? list)[0]?.id;
  const main = page.locator('main');
  const open = async (section, kind = 'instance', id = state.instanceId) => {
    await page.goto(
      `${base}/app/resources/${kind}/${id}?connection=${connectionId}&section=${encodeURIComponent(section)}`,
    );
    await page.waitForTimeout(10_000);
  };
  const text = async () => (await main.innerText()).replace(/\n+/g, ' · ');
  const shot = (name) => page.screenshot({ path: `${stateDir}/${name}.png`, fullPage: true });
  const instance = async () => {
    const r = await read(`/api/v2/instances?connectionId=${connectionId}`);
    return r.status === 200 ? r.body.items.find((i) => i.instance_id === state.instanceId) : null;
  };
  // Reintenta mientras la condición no se cumpla; devuelve el último valor.
  const until = async (probe, done, tries = 40, pause = 12_000) => {
    let value;
    for (let n = 0; n < tries; n++) {
      value = await probe();
      if (done(value)) break;
      await page.waitForTimeout(pause);
    }
    return value;
  };
  return { browser, page, main, read, connectionId, open, text, shot, instance, until };
}
