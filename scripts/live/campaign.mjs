/* Uso: run.sh <paso> [argumentos]. Un recurso efímero propio a la vez; su id queda en state.json. */
/* global console, process, document, fetch */
import { base, save, secret, session, state } from './lib.mjs';

const [step, ...args] = process.argv.slice(2);
const steps = {};

steps.provision = async ({ page, main, connectionId }) => {
  if (state.instanceId) throw new Error('Ya hay un recurso de campaña; elimínalo antes.');
  const name = args[0] ?? 'iacoc-rc43-kvm';
  await page.goto(
    `${base}/app/provisioning?connection=${connectionId}&product=kvm&source=instances&mode=customer`,
  );
  const next = async () => {
    await main.getByRole('button', { name: 'Continuar', exact: true }).click();
    await page.waitForTimeout(2500);
  };
  await page.waitForTimeout(4000);
  await next();
  await main
    .getByRole('button', { name: /kvm-?4|KVM 4/i })
    .first()
    .click();
  await next();
  await main
    .getByRole('button', { name: /ubuntu.?24/i })
    .first()
    .click();
  await next();
  const field = main.getByRole('textbox', { name: /Nombre|Instance name|host/i }).first();
  if (await field.count()) await field.fill(name);
  await main
    .getByRole('textbox', { name: /Root password|Contraseña root/ })
    .fill(secret('root-pass'));
  await next();
  const done = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes('/api/v2/'),
    { timeout: 90_000 },
  );
  await main
    .getByRole('button', { name: /Desplegar|Crear VPS|Crear servidor/ })
    .last()
    .click();
  const body = await (await done).json();
  const instanceId = body.item?.instance_id ?? body.instance_id;
  if (!instanceId) throw new Error('El alta no devolvió instance_id.');
  save({ instanceId, name });
};

steps.wait = async ({ instance, until }) => {
  const item = await until(instance, (i) => i?.status === 'ready', 60);
  console.log('estado', item?.status, item?.power_state, 'vmid', item?.vmid);
  save({ vmid: item?.vmid });
};

/** keys add|remove: la clave pública se lee de state/key.pub; el acceso SSH se prueba desde fuera. */
steps.keys = async ({ page, main, open, shot, read, connectionId }) => {
  await open('SSH Keys');
  if (args[0] === 'remove') {
    await main
      .getByRole('button', { name: /^Retirar clave/ })
      .first()
      .click();
  } else {
    await main.getByRole('button', { name: 'Agregar clave SSH' }).click();
    await main.getByLabel('Clave pública SSH').fill(secret('key.pub'));
    await main.getByRole('button', { name: 'Autorizar clave' }).click();
  }
  await page.waitForTimeout(20_000);
  await shot(`keys-${args[0] ?? 'add'}`);
  const network = await read(
    `/api/v2/instances/${state.instanceId}/network?connectionId=${connectionId}`,
  );
  console.log('red', JSON.stringify(network.body?.item?.observed_ipv4 ?? null));
};

steps.dockerInstall = async ({ main, open, text, shot, until }) => {
  await open('Docker Manager');
  const install = main.getByRole('button', { name: 'Instalar Docker' });
  if (await install.count()) await install.click();
  else console.log('sin botón de instalación:', (await text()).slice(-500));
  await until(text, (t) => /Crear proyecto Compose/.test(t) && !/Instalar Docker/.test(t), 30);
  await shot('docker-installed');
};

steps.project = async ({ page, main, open, text, shot }) => {
  await open('Docker Manager');
  await main.getByRole('button', { name: 'Crear proyecto Compose' }).click();
  const editor = page.getByRole('region', { name: 'Crear proyecto Compose' });
  await editor.getByLabel('Nombre del proyecto').fill('qaweb');
  await editor.getByRole('button', { name: 'Editor .yaml' }).click();
  await editor
    .locator('textarea, [contenteditable="true"]')
    .first()
    .fill(
      'services:\n  web:\n    image: nginx:1.27-alpine\n    ports: ["8080:80"]\n    environment:\n      SALUDO: hola\n',
    );
  await editor.getByRole('button', { name: /Validar/ }).click();
  await page.waitForTimeout(12_000);
  await editor
    .getByRole('button', { name: /Implementar|Crear/ })
    .last()
    .click();
  await page.waitForTimeout(60_000);
  await open('Docker Manager');
  await shot('docker-project');
  console.log((await text()).slice(-700));
};

/** routes add|publish|check|remove para el proyecto qaweb. */
steps.routes = async ({ page, main, open, shot }) => {
  await open('Docker Manager');
  await main
    .getByRole('button', { name: /Administrar/ })
    .first()
    .click();
  await main.getByRole('tab', { name: 'Dominios' }).click();
  const panel = page.getByRole('region', { name: 'Dominios del proyecto' });
  await page.waitForTimeout(8000);
  const action = args[0] ?? 'add';
  if (action === 'add') {
    await panel.getByLabel('Puerto del contenedor').fill('80');
    await panel.getByRole('button', { name: 'Añadir dominio' }).click();
  } else if (action === 'publish')
    await panel.getByRole('button', { name: 'Publicar' }).first().click();
  else if (action === 'remove')
    await panel
      .getByRole('button', { name: /^Retirar/ })
      .first()
      .click();
  else
    await panel
      .getByRole('button', { name: /^Comprobar/ })
      .first()
      .click();
  await page.waitForTimeout(30_000);
  await shot(`routes-${action}`);
  console.log((await panel.innerText()).replace(/\n+/g, ' · ').slice(-500));
};

steps.recovery = async ({ page, connectionId, shot }) => {
  await page.goto(
    `${base}/app/console/${state.instanceId}?connection=${connectionId}&mode=recovery`,
  );
  await page.waitForTimeout(20_000);
  console.log('estado', await page.getByRole('status').first().innerText());
  console.log(
    'canvas',
    await page.evaluate(() => {
      const c = document.querySelector('.console-graphic canvas');
      return c ? `${c.width}x${c.height}` : 'ausente';
    }),
  );
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  await shot('recovery');
};

steps.remove = async ({ page, open, instance, until }) => {
  if (!state.instanceId) throw new Error('No hay recurso de campaña.');
  await open('Overview');
  const menu = page.getByRole('button', { name: 'Más acciones de energía' });
  await menu.click({ timeout: 40_000 });
  if ((await instance())?.power_state === 'running') {
    await page.getByRole('button', { name: 'Apagar', exact: true }).first().click();
    await until(instance, (i) => i?.power_state === 'stopped', 60);
    await open('Overview');
    await menu.click({ timeout: 40_000 });
  }
  const button = page.getByRole('button', { name: 'Eliminar VPS', exact: true }).first();
  await until(
    () => button.isDisabled(),
    (disabled) => !disabled,
    40,
    3000,
  );
  await button.click();
  const dialog = page.getByRole('dialog');
  const shown = (await dialog.locator('strong').last().innerText()).trim();
  // Nunca confirmar sobre otro recurso que el creado por esta campaña.
  if (![state.name, `srv${state.vmid}`].includes(shown))
    throw new Error('nombre inesperado: ' + shown);
  await dialog.getByRole('textbox').fill(shown);
  await dialog.getByRole('button', { name: /Confirmar (eliminación|limpieza)/ }).click();
  const after = await until(instance, (i) => !i || i.status === 'deleted', 60);
  if (after && after.status !== 'deleted')
    throw new Error('sigue en el inventario: ' + after.status);
  save({ instanceId: undefined, name: undefined, vmid: undefined });
  console.log('eliminado');
};

/** Comprobación sin cambios: sesión local y recursos visibles. */
steps.status = async ({ read, connectionId }) => {
  const r = await read(`/api/v2/instances?connectionId=${connectionId}`);
  console.log(
    'instancias',
    r.status,
    r.body?.items?.length,
    'campaña',
    state.instanceId ?? 'sin recurso',
  );
};

/** Aislamiento real: un cliente sin asignación y, si se indica, otro tenant piden el recurso de campaña. */
steps.isolation = async ({ page, connectionId }) => {
  if (!state.instanceId) throw new Error('No hay recurso de campaña.');
  const [user = 'rc43-cliente'] = args;
  const password = secret('client-pass');
  if (user === 'rc43-cliente' && !state.clientCreated) {
    await page.goto(`${base}/app/users`);
    await page.getByLabel('Usuario').fill(user);
    await page.getByLabel('Contraseña inicial').fill(password);
    await page.getByRole('button', { name: 'Crear identidad' }).click();
    await page.waitForTimeout(5000);
    save({ clientCreated: true });
  }
  const other = await session(user, password);
  const csrf = (await other.read('/api/v2/session')).body.csrfToken;
  const root = `/api/v2/instances/${state.instanceId}`;
  const q = `?connectionId=${connectionId}`;
  const reads = [
    '',
    '/network',
    '/maintenance/metrics',
    '/maintenance/snapshots',
    '/maintenance/sshKeys',
    '/maintenance/root-password',
    '/maintenance/activity',
    '/manage/projects',
    '/manage/projectVariables/qaweb',
  ];
  const writes = [
    '/power/reboot',
    '/maintenance/console-sessions',
    '/manage/docker',
    '/manage/projectDefinition',
    '/manage/dockerRoutes',
  ];
  let open = 0;
  const attempt = async (method, path) => {
    const status = await other.page.evaluate(
      async ([m, u, token]) =>
        (
          await fetch(u, {
            method: m,
            headers: { 'content-type': 'application/json', 'x-iacoc-csrf': token },
            ...(m === 'GET' ? {} : { body: '{}' }),
          })
        ).status,
      [method, root + path + q, csrf],
    );
    if (status !== 403) open++;
    console.log(status, method, path || '/');
  };
  for (const path of reads) await attempt('GET', path);
  for (const path of writes) await attempt('POST', path);
  const mine = await other.read(`/api/v2/instances${q}`);
  console.log('inventario del cliente', mine.status, mine.body?.items?.length ?? 0);
  console.log('sin acceso denegado:', open);
  await other.browser.close();
};

if (!steps[step]) throw new Error('pasos: ' + Object.keys(steps).join(', '));
const s = await session();
try {
  await steps[step](s);
} catch (cause) {
  await s.shot(`fallo-${step}`);
  throw cause;
} finally {
  await s.browser.close();
}
