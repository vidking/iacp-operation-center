import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
/* Uso: run.sh <paso> [argumentos]. Un recurso efímero propio a la vez; su id queda en state.json. */
/* global console, process, document, fetch, URL, navigator, AbortSignal */
import { base, input, save, secret, session, state } from './lib.mjs';

const [step, ...args] = process.argv.slice(2);
const steps = {};

steps.provision = async ({ page, main, connectionId }) => {
  if (state.instanceId || state.name)
    throw new Error('Ya hay un recurso de campaña; elimínalo antes.');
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
  const response = await done;
  if (response.status() !== 202) throw new Error('Alta rechazada: ' + response.status());
  // La respuesta describe la operación; el recurso se identifica en el inventario por su nombre.
  save({ name });
};

steps.wait = async ({ read, connectionId, instance, until }) => {
  if (!state.name) throw new Error('No hay recurso de campaña.');
  const found = await until(
    async () =>
      (await read(`/api/v2/instances?connectionId=${connectionId}`)).body?.items?.find(
        (i) => [i.name, i.hostname].includes(state.name) && i.status !== 'deleted',
      ),
    Boolean,
    10,
  );
  if (!found) throw new Error('El recurso no aparece en el inventario.');
  save({ instanceId: found.instance_id });
  const item = await until(instance, (i) => i?.status === 'ready', 45);
  console.log('estado', item?.status, item?.power_state, 'vmid', item?.vmid);
  save({ vmid: item?.vmid });
};

/** keys add|remove: la clave pública se lee de state/key.pub; el acceso SSH se prueba desde fuera. */
steps.keys = async ({ page, main, open, shot, read, connectionId }) => {
  await open('SSH Access');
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

const compose = (tag) =>
  `services:\n  web:\n    image: nginx:${tag}\n    ports:\n      - "8088:80"\n    environment:\n      SALUDO: hola\n`;

const manage = async ({ main, open, page }) => {
  await open('Docker Manager');
  await main
    .getByRole('row', { name: /qaweb/ })
    .getByRole('button', { name: 'Administrar' })
    .click({ timeout: 60_000 });
  await page.waitForTimeout(5000);
};

const implement = async ({ page, main }) => {
  const settled = (path) =>
    page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().includes(`/manage/${path}`),
      { timeout: 60_000 },
    );
  const checked = settled('validateProject');
  await main.getByRole('button', { name: 'Validar Compose', exact: true }).first().click();
  if (!(await checked).ok()) throw new Error('Compose rechazado.');
  await main
    .getByRole('button', { name: /^(Implementar|Crear proyecto|Crear)$/ })
    .last()
    .click({ timeout: 30_000 });
  await page.waitForTimeout(4000);
};

steps.project = async (s) => {
  const { page, main, open, text, shot, until } = s;
  await open('Docker Manager');
  await main.locator('summary', { hasText: 'Componer' }).click();
  await main.getByRole('button', { name: 'Crear proyecto Compose' }).click();
  const editor = main.getByRole('region', { name: 'Crear proyecto Compose' });
  await editor.getByLabel('Nombre del proyecto').fill('qaweb');
  await editor.getByRole('button', { name: 'Editor .yaml' }).click();
  await editor.locator('textarea, [contenteditable="true"]').first().fill(compose('1.27-alpine'));
  page.on('response', async (r) => {
    if (r.url().includes('/createProject') && !r.ok())
      console.log('createProject', (await r.text()).slice(0, 300));
  });
  await implement(s);
  const done = await until(text, (t) => /qaweb/.test(t) && /ejecuci|running/i.test(t), 12, 5000);
  await shot('docker-project');
  console.log(
    done.slice(done.indexOf('Proyectos de Docker'), done.indexOf('Proyectos de Docker') + 400),
  );
};

/** routes add|publish|check|remove para el proyecto qaweb. */
steps.routes = async (s) => {
  const { page, main, shot } = s;
  await manage(s);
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
    await page.getByLabel('Organización').fill('rc30-lab');
    // Lectura de la conexión, sin ninguna instancia asignada.
    await page.getByRole('checkbox', { name: 'Leer' }).first().check();
    const created = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/api/v2/users'),
    );
    await page.getByRole('button', { name: /Crear (identidad|usuario)/ }).click();
    if (!(await created).ok()) throw new Error('No se creó el cliente.');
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

/** Detalle del proyecto: lista los controles disponibles y guarda la captura. */
steps.detail = async (s) => {
  const { main, shot, text, page } = s;
  await manage(s);
  if (args[0]) await main.getByRole('tab', { name: args[0] }).click();
  await page.waitForTimeout(12_000);
  await shot(`detail-${args[0] ?? 'main'}`);
  console.log((await text()).slice(0, 900));
  console.log((await main.getByRole('button').allInnerTexts()).filter(Boolean).join(' | '));
  console.log((await main.getByRole('tab').allInnerTexts()).join(' | '));
};

/** Terminal del contenedor del proyecto qaweb: ejecuta una orden y lee la salida. */
steps.terminal = async ({ page, main, open, until }) => {
  await open('Docker Manager');
  await main.getByRole('row', { name: /qaweb/ }).getByText('Terminal').first().click();
  await page.waitForTimeout(3000);
  const view = page.context().pages().at(-1);
  const screen = () => view.locator('.xterm-rows').innerText();
  await view.locator('.xterm-rows').waitFor({ timeout: 40_000 });
  await view.waitForTimeout(4000);
  await view.locator('.console-terminal-host').click();
  await view.keyboard.type('echo QA-$((40+2)); nginx -v; echo $SALUDO $QA_EXTRA\n');
  const out = await until(screen, (t) => /QA-42/.test(t), 20, 1000);
  console.log(
    out
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .filter((l) => l.trim())
      .slice(-5)
      .join('\n'),
  );
  await view.screenshot({ path: '/workspace/state/terminal.png' });
};

/** Cambia una variable del proyecto y confirma la revisión nueva. */
steps.env = async (s) => {
  const { page, main, shot, text, until } = s;
  await manage(s);
  await main.locator('summary', { hasText: 'Entorno' }).click();
  await page.waitForTimeout(8000);
  await main.getByRole('button', { name: 'Agregar variable' }).click();
  await main
    .getByLabel(/^(Nombre|Variable)/)
    .last()
    .fill('QA_EXTRA');
  await main.getByRole('button', { name: 'Agregar al borrador' }).click();
  await main.locator('[aria-label*="QA_EXTRA"]:is(input, textarea)').fill('uno');
  await main.getByRole('button', { name: 'Aplicar y recrear' }).click();
  const after = await until(text, (t) => /Completada|QA_EXTRA/.test(t), 20, 4000);
  await page.waitForTimeout(8000);
  await shot('env-after');
  console.log(after.split('Entorno').slice(-1)[0].slice(0, 300));
};

/** Cambia el nombre de host desde Ajustes. */
steps.hostname = async ({ page, main, open, shot, text, until }) => {
  await open('Main Settings');
  const change = main.getByRole('button', { name: 'Cambiar: Nombre de host' });
  await change.click({ timeout: 60_000 });
  await main.getByLabel('Nuevo nombre de host').fill(args[0]);
  await main.getByRole('button', { name: 'Guardar', exact: true }).click();
  await until(text, (t) => t.includes(`actual es ${args[0]}.`) || /No se pudo/.test(t), 20, 3000);
  await page.reload();
  const done = await until(text, (t) => /actual es [a-z0-9]/.test(t), 20, 3000);
  console.log(done.match(/Tu nombre de host actual es [^ ]+/)?.[0]);
  await shot('hostname');
};

/** Estado del entorno y del historial de revisiones del proyecto. */
steps.revisions = async (s) => {
  const { page, main, shot, text } = s;
  await manage(s);
  await main.locator('summary', { hasText: 'Entorno' }).click();
  await page.waitForTimeout(9000);
  await shot('env-now');
  await main.getByRole('button', { name: 'Historial', exact: true }).click();
  await main.getByRole('button', { name: 'Ver historial de revisiones' }).click();
  await page.waitForTimeout(9000);
  await shot('revisions');
  const view = await text();
  console.log(
    view.slice(view.search(/Revisiones|Historial/), view.search(/Revisiones|Historial/) + 500),
  );
  console.log((await main.getByRole('button', { name: /revisión/i }).allInnerTexts()).join(' | '));
};

/** Restaura la revisión 1 como borrador, la valida y la implementa. */
steps.restore = async (s) => {
  const { page, main, shot, text } = s;
  await manage(s);
  await main.getByRole('button', { name: 'Historial', exact: true }).click();
  await main.getByRole('button', { name: 'Ver historial de revisiones' }).click();
  await main.getByRole('button', { name: 'Comparar revisión 1' }).click({ timeout: 60_000 });
  await main.getByRole('region', { name: 'Comparación de revisiones' }).waitFor();
  await shot('compare');
  await main.getByRole('button', { name: 'Restaurar revisión 1' }).click();
  await main.getByRole('button', { name: 'Validar Compose', exact: true }).first().click();
  await page.waitForTimeout(9000);
  await main.getByRole('button', { name: 'Implementar', exact: true }).first().click();
  await page.waitForTimeout(20_000);
  await shot('restored');
  console.log((await text()).match(/(Completada|Falló|Revisión [0-9] cargada)[^·]*/g)?.join(' / '));
};

/** Elimina el proyecto qaweb y comprueba la lista resultante. */
steps.projectRemove = async (s) => {
  const { page, main, shot, text, until } = s;
  await manage(s);
  await main
    .getByRole('button', { name: /Eliminar/ })
    .first()
    .click();
  await page.waitForTimeout(1500);
  const confirm = page.getByRole('dialog').getByRole('button', { name: /Eliminar/ });
  if (await confirm.count()) await confirm.first().click();
  await page.waitForTimeout(25_000);
  await s.open('Docker Manager');
  await until(text, (t) => /iacp-edge|Todavía no tienes/.test(t), 20, 3000);
  await page.waitForTimeout(5000);
  await shot('project-removed');
  const view = await text();
  console.log('qaweb:', /qaweb/.test(view), '· Instalar Docker:', /Instalar Docker/.test(view));
};

/** Consola web del VPS: sesión interactiva desde el encabezado. */
steps.console = async ({ page, main, open, until }) => {
  await open('Overview');
  await main.getByText('Consola web').last().click({ timeout: 60_000 });
  await page.waitForTimeout(3000);
  const view = page.context().pages().at(-1);
  const connect = view.getByRole('button', { name: 'Conectar', exact: true });
  if (await connect.count()) await connect.click();
  await view.locator('.xterm-rows').waitFor({ timeout: 60_000 });
  await view.waitForTimeout(5000);
  await view.locator('.console-terminal-host').click();
  await view.keyboard.type('echo VPS-$((40+2)); hostname; id -un\n');
  const screen = () => view.locator('.xterm-rows').innerText();
  const out = await until(screen, (t) => /VPS-42/.test(t), 20, 1000);
  console.log(
    out
      .replace(/\u00a0/g, ' ')
      .split('\n')
      .filter((l) => l.trim())
      .slice(-4)
      .join('\n'),
  );
  await view.screenshot({ path: '/workspace/state/console.png' });
};

/** Instala una aplicación del catálogo en la VM de la campaña. `app n8n [submit]`. */
steps.app = async ({ page, main, connectionId, shot }) => {
  const [product, submit] = args;
  const read = (name) => readFileSync(`/workspace/state/${name}`, 'utf8').trim();
  await page.goto(
    `${base}/app/provisioning?connection=${connectionId}&product=${product}&source=instances&mode=customer&instance=${state.instanceId}`,
  );
  await page.waitForTimeout(8000);
  const next = main.getByRole('button', { name: 'Continuar', exact: true });
  const values = [
    ['Correo del propietario', 'iacoc-lab@example.com'],
    ['Nombre del propietario', 'Lab'],
    ['Nombre$', 'Lab'],
    ['Apellido', 'Laboratorio'],
    ['Nombre del agente', 'Agente QA'],
    ['Usuario', 'iacoclab'],
    ['Contraseña', read('app-pass')],
  ];
  for (let n = 0; n < 6; n++) {
    await page.waitForTimeout(2500);
    // Agentes: instalar sin proveedor de IA.
    const later = main.getByRole('button', { name: /Lo haré después/ });
    if (await later.count()) await later.first().click();
    for (const [label, value] of values) {
      const field = main
        .getByLabel(new RegExp('^' + label))
        .and(main.locator('input'))
        .first();
      if ((await field.count()) && (await field.isEditable()) && !(await field.inputValue()))
        await field.fill(value);
    }
    const root = main.locator('input').and(main.getByLabel(/Root password|Contraseña root/));
    if (await root.count()) await root.first().fill(read('root-pass'));
    console.log('paso:', (await main.getByRole('heading', { level: 2 }).allInnerTexts())[0]);
    await shot(`app-${product}-${n}`);
    if (!(await next.count()) || (await next.isDisabled())) break;
    await next.click();
  }
  console.log((await main.innerText()).split('RESUMEN')[0].replace(/\n+/g, ' · ').slice(-700));
  if (submit !== 'submit') return;
  const done = page.waitForResponse(
    (r) =>
      r.request().method() === 'POST' &&
      /applications$|service-instances$/.test(new URL(r.url()).pathname),
    { timeout: 90_000 },
  );
  await main
    .getByRole('button', { name: /Crear servicio|Desplegar|Instalar/ })
    .last()
    .click();
  const reply = await done;
  console.log('POST', reply.status(), reply.ok() ? '' : (await reply.text()).slice(0, 400));
};

/** Estado de la aplicación instalada en la VM: consulta hasta que deja de estar en curso. */
steps.appStatus = async ({ page, main, open, shot, text }) => {
  await open('Overview');
  await page.waitForTimeout(8000);
  await shot('app-status');
  console.log((await text()).slice(0, 700));
  console.log((await main.locator('a').allInnerTexts()).filter(Boolean).join(' | ').slice(0, 300));
};

/** Elimina la aplicación instalada en la VM, con sus datos. `appRemove <serviceId> <app>`. */
steps.appRemove = async ({ page, main, connectionId, shot, text, until }) => {
  const [serviceId, product] = args;
  await page.goto(
    `${base}/app/resources/service/${serviceId}?connection=${connectionId}&section=Application+Settings`,
  );
  await page.waitForTimeout(10_000);
  const remove = main.getByRole('button', { name: 'Eliminar aplicación' });
  if (!(await remove.count())) {
    console.log((await text()).slice(0, 900));
    console.log((await main.getByRole('button').allInnerTexts()).join(' | '));
    return shot('app-remove');
  }
  await main.getByRole('radio', { name: /Eliminar datos/ }).check();
  // Lo que se le advierte a quien confirma, para contrastarlo con lo que de verdad se borra.
  console.log('aviso', (await text()).match(/Se eliminará[\s\S]{0,400}/)?.[0].replace(/\s+/g, ' '));
  await shot('app-remove-impact');
  for (const field of await main.locator('.application-removal-confirm input').all()) {
    if ((await field.getAttribute('type')) === 'checkbox') await field.check();
    else await field.fill(product);
  }
  await remove.click();
  await page.waitForTimeout(20_000);
  await until(text, (t) => !/Eliminando|En curso/.test(t), 20, 10_000);
  await shot('app-removed');
};

/** Entrega de la aplicación: consulta el recibo y confirma. `delivery <serviceId>`. */
steps.delivery = async ({ page, connectionId, shot, text }) => {
  await page.goto(
    `${base}/app/resources/service/${args[0]}?connection=${connectionId}&section=Overview`,
  );
  await page.waitForTimeout(10_000);
  const card = page.getByRole('region', { name: /Credenciales/ }).first();
  if (!(await card.count())) {
    console.log((await text()).slice(0, 800));
    return shot('delivery');
  }
  console.log('botones', (await card.getByRole('button').allInnerTexts()).join(' | '));
  if (args[1] === 'click') {
    page.on('response', async (r) => {
      if (r.url().includes('/credentials') && !r.ok()) console.log('ERR', await r.text());
    });
    await card.getByRole('button', { name: args[2] }).first().click();
    await page.waitForTimeout(20_000);
  }
  if (args[1] === 'user') {
    const reply = page.waitForResponse((r) => /\/credentials$/.test(new URL(r.url()).pathname));
    await card.getByRole('button', { name: /Consultar|Recuperar/ }).click();
    const body = await (await reply).json();
    const walk = (value, key = '') => {
      if (value && typeof value === 'object')
        for (const [k, v] of Object.entries(value)) walk(v, k);
      else if (/user|login|email|url/i.test(key) && !/pass|secret|token|key/i.test(key))
        console.log('campo', key, String(value));
    };
    walk(body);
    return;
  }
  if (args[1] === 'deliver') {
    await card.getByRole('button', { name: 'Consultar credenciales' }).click();
    await card.getByLabel('Guardé estas credenciales').check({ timeout: 60_000 });
    const done = page.waitForResponse((r) => /\/deliver$/.test(new URL(r.url()).pathname));
    await card.getByRole('button', { name: 'Completar entrega al propietario' }).click();
    console.log('entrega', (await done).status());
    await page.waitForTimeout(15_000);
    await page.reload();
    await page.waitForTimeout(10_000);
    console.log(
      'estado',
      (await text()).match(/(Funcionando|Entregad\w+|Pendiente de [a-zó]+)/)?.[0],
    );
    return;
  }
  console.log('botones', (await card.getByRole('button').allInnerTexts()).join(' | '));
};

/** Reinicia el VPS desde la GUI y espera a que la operación termine. */
steps.reboot = async ({ page, open, text }) => {
  await open('Overview');
  await page.getByRole('button', { name: 'Más acciones de energía' }).click({ timeout: 60_000 });
  const done = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/api\//.test(r.url()) && !/auth/.test(r.url()),
  );
  await page
    .getByRole('menuitem', { name: 'Reiniciar' })
    .or(page.getByRole('button', { name: 'Reiniciar', exact: true }))
    .first()
    .click();
  console.log('reinicio', (await done).status());
  await page.waitForTimeout(90_000);
  console.log((await text()).match(/Servidor [a-zéó ]+|En ejecución|Detenido/)?.[0]);
};

/** Reintenta desde el Resumen una instalación detenida. */
steps.retry = async ({ page, main, open, shot }) => {
  await open('Overview');
  const button = main.getByRole('button', { name: 'Reintentar instalación' });
  await button.waitFor({ timeout: 60_000 });
  await shot('retry');
  const done = page.waitForResponse((r) => /\/retry$/.test(new URL(r.url()).pathname));
  await button.click();
  console.log('reintento', (await done).status());
};

/** Captura una sección del VPS. `view <sección>`. */
steps.view = async ({ page, open, shot }) => {
  await open(args[0] ?? 'Overview');
  await page.waitForTimeout(10_000);
  await shot('view');
};

/** OpenClaw: Gateway Token (consultar, mostrar, ocultar) y enlace temporal. Sin imprimir valores. */
// Abre el enlace en un navegador sin sesión previa. La URL es opaca y nunca se imprime.
const visit = async (browser, url, name) => {
  const context = await browser.newContext();
  const view = await context.newPage();
  const response = await view.goto(url).catch((cause) => {
    console.log(name, 'sin respuesta', String(cause.message).match(/net::\w+/)?.[0]);
    return null;
  });
  await view.waitForTimeout(20_000);
  const body = (await view.locator('body').innerText()).replace(/\n+/g, ' · ');
  console.log(name, 'http', response?.status(), new URL(view.url()).host, await view.title());
  console.log(name, 'pantalla', body.slice(0, 200).replace(/[A-Za-z0-9_-]{24,}/g, '[oculto]'));
  await view.screenshot({ path: `/workspace/state/${name}.png` });
  await context.close();
};

const accessLink = async (main) => {
  const reply = main
    .page()
    .waitForResponse(
      (r) => r.request().method() === 'GET' && r.url().includes('/access-link') && r.ok(),
      { timeout: 200_000 },
    );
  await main.getByRole('button', { name: 'Generar enlace de acceso' }).click();
  await main
    .getByRole('button', { name: 'Recoger enlace de un solo uso' })
    .click({ timeout: 120_000 });
  const link = main.getByRole('link', { name: 'Abrir OpenClaw' }).last();
  const url = await link.getAttribute('href', { timeout: 60_000 });
  const { expires_at } = (await (await reply).json()).item;
  console.log('recogido', new Date().toISOString(), 'vence', expires_at);
  return { url, expiresAt: Date.parse(expires_at) };
};

steps.openclaw = async ({ browser, page, main, open, shot }) => {
  await open('Overview');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await main.getByRole('button', { name: 'Mostrar Gateway Token' }).click({ timeout: 60_000 });
  const field = main.getByLabel('Gateway Token de OpenClaw');
  const token = await field.inputValue({ timeout: 60_000 });
  await main.getByRole('button', { name: 'Copiar Gateway Token' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  console.log('token longitud', token.length, 'copiado igual', copied === token);
  await main.getByRole('button', { name: 'Ocultar Gateway Token' }).click();
  console.log('token retirado de la pantalla', (await field.count()) === 0);
  await shot('openclaw');
  const { url } = await accessLink(main);
  await visit(browser, url, 'openclaw-enlace');
  await visit(browser, url, 'openclaw-reutilizado');
};

/** Conversación real en Control UI desde un enlace de un solo uso. */
steps.clawChat = async ({ browser, main, open }) => {
  await open('Overview');
  const { url } = await accessLink(main);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const view = await context.newPage();
  await view.goto(url);
  await view.waitForTimeout(12_000);
  const box = view.locator('textarea').first();
  const a = 100 + Math.floor(Math.random() * 800);
  const c = 100 + Math.floor(Math.random() * 800);
  await box.fill(`Multiplica ${a} por ${c} y responde solo con el número, sin separadores.`);
  await box.press('Enter');
  const answered = await view
    .getByText(new RegExp(`(^|\\D)${a * c}(\\D|$)`))
    .first()
    .waitFor({ timeout: 90_000 })
    .then(() => true)
    .catch(() => false);
  console.log('conversación respondida', answered);
  const body = (await view.locator('body').innerText()).replace(/\n+/g, ' · ');
  console.log('pantalla', body.slice(-400).replace(/[A-Za-z0-9_-]{24,}/g, '[oculto]'));
  await view.screenshot({ path: '/workspace/state/openclaw-chat.png' });
  await context.close();
};

/** Rota el Gateway Token desde «Administrar credenciales» y compara sin imprimir valores. */
steps.rotate = async ({ page, main, open, shot }) => {
  const reveal = async () => {
    await open('Overview');
    await main.getByRole('button', { name: 'Mostrar Gateway Token' }).click({ timeout: 60_000 });
    return main.getByLabel('Gateway Token de OpenClaw').inputValue({ timeout: 60_000 });
  };
  const before = await reveal();
  await main.getByRole('button', { name: 'Administrar credenciales' }).click();
  await page.waitForTimeout(20_000);
  await shot('rotate-before');
  const rotate = main.getByRole('button', { name: /^Rotar .*GATEWAY/i });
  console.log('controles de rotación', await rotate.count());
  console.log((await main.innerText()).replace(/\n+/g, ' · ').slice(0, 500));
  if (!(await rotate.count())) return;
  await rotate.first().click();
  page.on('response', async (r) => {
    if (r.request().method() !== 'GET' && r.url().includes('nvironment'))
      console.log('entorno', r.status(), r.ok() ? '' : (await r.text()).slice(0, 300));
  });
  await main.getByRole('button', { name: 'Validar cambio' }).click();
  await main.getByRole('button', { name: 'Borrador validado' }).waitFor({ timeout: 60_000 });
  await main.getByRole('button', { name: /Aplicar/ }).click();
  await page.waitForTimeout(100_000);
  await shot('rotate-after');
  const after = await reveal();
  console.log('token cambiado', after !== before);
  save({ tokenHash: createHash('sha256').update(after).digest('hex') });
};

// Enlace sin usar que se abre una vez vencido.
steps.openclawExpiry = async ({ browser, page, main, open }) => {
  await open('Overview');
  const { url, expiresAt } = await accessLink(main);
  await page.waitForTimeout(Math.max(0, expiresAt + 90_000 - Date.now()));
  console.log('abierto', new Date().toISOString());
  await visit(browser, url, 'openclaw-vencido');
};

/** Conecta el proveedor a un agente instalado sin él. `provider <serviceId> <proveedor> <modelo>`. */
steps.provider = async ({ page, open, shot, until }) => {
  const [serviceId, provider, model] = args;
  if (!input[1]) throw new Error('Falta la credencial en la segunda línea de stdin.');
  await open('Application Settings', 'service', serviceId);
  const panel = page.getByRole('region', { name: 'Agente de IA' });
  await panel.getByLabel('Método de autenticación').selectOption('api_key', { timeout: 60_000 });
  await panel.getByLabel('Proveedor de IA').selectOption(provider);
  await panel.getByRole('textbox', { name: 'API key' }).fill(input[1]);
  await panel.getByRole('button', { name: 'Validar clave y consultar modelos' }).click();
  await panel.getByText('Clave aceptada.').waitFor({ timeout: 90_000 });
  await panel.locator('.agent-model-picker select').selectOption(model);
  const done = page.waitForResponse((r) => /\/reauthenticate$/.test(new URL(r.url()).pathname));
  await panel.getByRole('button', { name: /Conectar proveedor|Volver a autenticar/ }).click();
  const reply = await done;
  console.log('conexión', reply.status(), (await reply.text()).slice(0, 400));
  const state_ = await until(
    async () => {
      await page.reload();
      await page.waitForTimeout(8000);
      return (await panel.innerText()).replace(/\n+/g, ' · ');
    },
    (t) => t.includes(model),
    25,
  );
  console.log(state_.slice(0, 300));
  await shot('provider');
};

/** Ciclo de vida del proyecto qaweb desde su menú de acciones. */
steps.containers = async ({ page, main, open, text, shot, instance }) => {
  const web = async () => {
    const ip = (await instance())?.network_allocation?.address;
    const reply = await fetch(`http://${ip}:8088`, { signal: AbortSignal.timeout(8000) }).catch(
      () => null,
    );
    return reply?.status ?? 'sin respuesta';
  };
  for (const action of ['Detener', 'Iniciar', 'Reiniciar', 'Recrear']) {
    await open('Docker Manager');
    await main.getByLabel('Más acciones para qaweb').click({ timeout: 60_000 });
    const done = page.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().includes('/manage/'),
    );
    await main.getByRole('button', { name: action, exact: true }).click();
    console.log(action, (await done).status());
    await page.waitForTimeout(45_000);
    await open('Docker Manager');
    const row = await main.getByRole('row', { name: /qaweb/ }).innerText();
    console.log(action, 'fila', row.replace(/\s+/g, ' ').slice(0, 120), 'http', await web());
    await shot(`containers-${action}`);
  }
  console.log((await text()).slice(0, 200));
};

/** Cambia la imagen en el YAML del proyecto y comprueba la versión dentro del contenedor. */
steps.yaml = async (s) => {
  const { page, main, shot } = s;
  await manage(s);
  await main.getByText('Editor .yaml', { exact: true }).click({ timeout: 60_000 });
  const field = main.getByRole('textbox', { name: 'Compose YAML' });
  await field.waitFor({ timeout: 60_000 });
  const tag = args[0] ?? '1.28-alpine';
  // La definición guardada se muestra censurada: se pega el archivo completo como borrador.
  await main.getByRole('button', { name: 'Introducir borrador' }).click({ timeout: 60_000 });
  await field.fill(compose(tag));
  await implement(s);
  await page.waitForTimeout(45_000);
  await manage(s);
  const shown = (await main.innerText()).match(/nginx:[0-9.a-z-]+/)?.[0];
  console.log('yaml aplicado', shown, shown === `nginx:${tag}`);
  await shot('yaml');
};

/** Abre terminal y VNC, cierra cada sesión desde su botón y comprueba que se cortan. */
steps.revoke = async ({ page, connectionId, shot }) => {
  for (const mode of ['terminal', 'recovery']) {
    const query = mode === 'recovery' ? '&mode=recovery' : '';
    await page.goto(`${base}/app/console/${state.instanceId}?connection=${connectionId}${query}`);
    const connect = page.getByRole('button', { name: 'Conectar', exact: true });
    await page.waitForTimeout(5000);
    if (await connect.count()) await connect.click();
    const close = page.getByRole('button', { name: 'Cerrar sesión' });
    await close.waitFor({ timeout: 90_000 });
    console.log(mode, 'conectada', await page.getByRole('status').first().innerText());
    const revoked = page.waitForResponse(
      (r) => r.request().method() === 'DELETE' && r.url().includes('/console-sessions/'),
    );
    await close.click();
    console.log(mode, 'revocación', (await revoked).status());
    await page.waitForTimeout(5000);
    console.log(mode, 'estado', await page.getByRole('status').first().innerText());
    await shot(`revoke-${mode}`);
  }
};

/** Deja ambas consolas abiertas hasta que venza su vigencia o inactividad. */
steps.consoleExpiry = async ({ browser, page, connectionId, shot }) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: await page.context().storageState(),
  });
  const views = [];
  for (const mode of ['terminal', 'recovery']) {
    const view = await context.newPage();
    const query = mode === 'recovery' ? '&mode=recovery' : '';
    await view.goto(`${base}/app/console/${state.instanceId}?connection=${connectionId}${query}`);
    const connect = view.getByRole('button', { name: 'Conectar', exact: true });
    await view.waitForTimeout(5000);
    if (await connect.count()) await connect.click();
    await view.getByRole('button', { name: 'Cerrar sesión' }).waitFor({ timeout: 90_000 });
    console.log(mode, 'conectada', new Date().toISOString());
    views.push([mode, view]);
  }
  await page.waitForTimeout(960_000);
  for (const [mode, view] of views) {
    console.log(mode, new Date().toISOString(), await view.getByRole('status').first().innerText());
    await view.screenshot({ path: `/workspace/state/expiry-${mode}.png` });
  }
  await shot('expiry');
};

/** Recorre cada entrada de la barra lateral y anota errores visibles. Solo lectura. */
steps.tour = async ({ page, shot }) => {
  const failures = [];
  page.on('pageerror', (e) => failures.push(e.message.slice(0, 120)));
  page.on('response', (r) => {
    if (r.url().includes('/api/') && r.status() >= 400)
      failures.push(`${r.status()} ${new URL(r.url()).pathname}`);
  });
  await page.goto(`${base}/app`);
  await page.waitForTimeout(5000);
  const links = await page
    .locator('nav a[href^="/app"]')
    .evaluateAll((all) => [...new Set(all.map((a) => a.getAttribute('href')))]);
  console.log('rutas', links.join(' '));
  for (const [index, href] of links.entries()) {
    failures.length = 0;
    await page.goto(`${base}${href}`);
    await page.waitForTimeout(4000);
    const heading = await page
      .locator('main h1, main h2')
      .first()
      .innerText()
      .catch(() => 'sin título');
    console.log(href, '|', heading.slice(0, 50), '|', failures.join('; ') || 'sin errores');
    await shot(`tour-${String(index).padStart(2, '0')}`);
  }
};

/** OAuth desde el portal: inicia la suscripción y muestra el código temporal. */
steps.subscribe = async ({ page, open }) => {
  await open('Application Settings', 'service', args[0]);
  const panel = page.getByRole('region', { name: 'Agente de IA' });
  await panel
    .getByLabel('Método de autenticación')
    .selectOption('subscription', { timeout: 60_000 });
  page.on('request', (r) => {
    if (r.url().includes('/reauthenticate')) console.log('envío', r.postData());
  });
  const done = page.waitForResponse((r) => /\/reauthenticate$/.test(new URL(r.url()).pathname));
  await panel.getByRole('button', { name: /Conectar proveedor|Volver a autenticar/ }).click();
  console.log('conexión', (await done).status());
  const box = page.getByRole('region', { name: 'Autorización de la cuenta' });
  for (let n = 0; n < 12; n++) {
    await page.waitForTimeout(10_000);
    if (await box.locator('strong').count()) break;
    await page.reload();
  }
  console.log('CODIGO', await box.locator('strong').innerText());
  console.log('PAGINA', await box.getByRole('link').getAttribute('href'));
};

/** OAuth desde el portal: con la cuenta ya autorizada, completa la conexión. */
steps.complete = async ({ page, open, shot }) => {
  await open('Application Settings', 'service', args[0]);
  const button = page.getByRole('button', { name: 'Completar conexión' });
  await button.waitFor({ timeout: 90_000 });
  await shot('oauth-authorized');
  const done = page.waitForResponse((r) => /subscription\/restart/.test(r.url()));
  await button.click();
  console.log('completar', (await done).status());
};

/** Tras reiniciar: el Gateway Token sigue siendo el rotado. */
steps.tokenKept = async ({ main, open }) => {
  await open('Overview');
  await main.getByRole('button', { name: 'Mostrar Gateway Token' }).click({ timeout: 90_000 });
  const value = await main.getByLabel('Gateway Token de OpenClaw').inputValue({ timeout: 60_000 });
  console.log(
    'token conservado',
    createHash('sha256').update(value).digest('hex') === state.tokenHash,
  );
};

/** Terminal y VNC abiertos durante un reinicio real: deben desconectarse y poder reconectar. */
steps.reconnect = async ({ browser, page, open, connectionId }) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    storageState: await page.context().storageState(),
  });
  const views = [];
  for (const mode of ['terminal', 'recovery']) {
    const view = await context.newPage();
    const query = mode === 'recovery' ? '&mode=recovery' : '';
    await view.goto(`${base}/app/console/${state.instanceId}?connection=${connectionId}${query}`);
    const connect = view.getByRole('button', { name: 'Conectar', exact: true });
    await view.waitForTimeout(5000);
    if (await connect.count()) await connect.click();
    await view.getByRole('button', { name: 'Cerrar sesión' }).waitFor({ timeout: 90_000 });
    console.log(mode, 'conectada', await view.getByRole('status').first().innerText());
    views.push([mode, view]);
  }
  await open('Overview');
  await page.getByRole('button', { name: 'Más acciones de energía' }).click({ timeout: 60_000 });
  await page
    .getByRole('menuitem', { name: 'Reiniciar' })
    .or(page.getByRole('button', { name: 'Reiniciar', exact: true }))
    .first()
    .click();
  await page.waitForTimeout(90_000);
  for (const [mode, view] of views) {
    console.log(mode, 'tras reinicio', await view.getByRole('status').first().innerText());
    await view.getByRole('button', { name: 'Reconectar' }).first().click({ timeout: 30_000 });
    await view.waitForTimeout(15_000);
    console.log(mode, 'reconexión', await view.getByRole('status').first().innerText());
    await view.screenshot({ path: `/workspace/state/reconnect-${mode}.png` });
  }
};

/** `p0 <sección> <producto> <nombre>`: alta real desde el botón de esa sección. */
steps.p0 = async ({ page, main, connectionId, shot }) => {
  const [section, productId, name] = args;
  if (state.name) throw new Error('Ya hay un recurso de campaña; elimínalo antes.');
  const entry = {
    instances: ['instances', 'Crear VPS'],
    applications: ['applications', 'Instalar aplicación'],
    agents: ['agents', 'Instalar agente'],
    marketplace: ['marketplace', ''],
  }[section];
  await page.goto(`${base}/app/${entry[0]}`);
  if (entry[1]) await page.getByRole('link', { name: entry[1] }).click({ timeout: 60_000 });
  await page.getByTestId(`product-card-${productId}`).click({ timeout: 90_000 });
  const agent = productId === 'hermes' || productId === 'openclaw';
  const review = page.getByTestId('wizard-review-stage');
  const visible = async (id) => (await page.getByTestId(id).count()) > 0;
  for (let step = 0; step < 8 && !(await review.count()); step++) {
    await page.waitForTimeout(3000);
    if (await visible('wizard-plan-stage'))
      await main
        .getByRole('button', { name: /kvm-?4|KVM 4/i })
        .first()
        .click();
    if (await visible('wizard-image-stage'))
      await main
        .getByRole('button', { name: /ubuntu.?24/i })
        .first()
        .click();
    if (await visible('wizard-infrastructure-stage')) {
      await main.getByLabel('Nombre del servidor').fill(name);
      const ssh = main.getByLabel('Clave pública SSH');
      if (await ssh.count()) await ssh.fill(secret('key.pub'));
      const root = main.getByLabel('Contraseña root');
      if (await root.count()) await root.fill(secret('root-pass'));
    }
    const agentName = main.getByLabel('Nombre del agente');
    if (agent && (await agentName.count())) {
      // Se entra por API key y se pospone sin escribir ninguna clave.
      await main.getByRole('button', { name: /Utilizar mi propia API key/ }).click();
      await main.getByRole('button', { name: 'Lo haré después', exact: true }).last().click();
      await agentName.fill(name);
    }
    if (await review.count()) break;
    const next = main.getByRole('button', { name: 'Continuar', exact: true });
    if ((await next.count()) && (await next.isEnabled())) await next.click();
    else
      await main
        .getByRole('button', { name: /Revisar y desplegar/ })
        .last()
        .click()
        .catch(() => {});
  }
  await shot(`p0-${productId}-review`);
  const sent = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/api\/v2\/(service-)?instances$/.test(r.url()),
    { timeout: 120_000 },
  );
  await page.getByTestId('deploy-button').click();
  const response = await sent;
  const body = response.request().postDataJSON();
  console.log(
    'alta',
    new URL(response.url()).pathname,
    body.application_id ?? 'kvm',
    body.configuration?.agent_bootstrap?.model?.auth_mode ?? '',
    response.status(),
  );
  if (response.status() !== 202) {
    await shot(`p0-${productId}-rejected`);
    throw new Error('Alta rechazada: ' + JSON.stringify(await response.json()).slice(0, 300));
  }
  const accepted = await response.json();
  save({ name, productId, serviceId: accepted.result?.service_id, connectionId });
};

/** Espera el final de la instalación y comprueba en qué inventario quedó. */
steps.p0wait = async ({ page, read, connectionId, instance, until, shot }) => {
  const { name, productId, serviceId } = state;
  const found = await until(
    async () =>
      (await read(`/api/v2/instances?connectionId=${connectionId}`)).body?.items?.find(
        (i) => [i.name, i.hostname].includes(name) && i.status !== 'deleted',
      ),
    Boolean,
    20,
  );
  if (!found) throw new Error('El recurso no aparece en el inventario.');
  save({ instanceId: found.instance_id, vmid: found.vmid });
  if (serviceId) {
    const service = await until(
      async () =>
        (await read(`/api/v2/service-instances/${serviceId}?connectionId=${connectionId}`)).body
          ?.item,
      (i) => ['awaiting_customer', 'ready', 'delivered', 'failed', 'blocked'].includes(i?.status),
      150,
    );
    console.log('servicio', service?.application_id, service?.status, service?.application_status);
    if (service?.application_id !== productId) throw new Error('Producto distinto al elegido.');
    save({ serviceStatus: service?.status });
  } else {
    const item = await until(instance, (i) => i?.status === 'ready', 60);
    console.log('vps', item?.status, item?.power_state);
  }
  const item = await instance();
  save({ vmid: item?.vmid });
  console.log('vmid', item?.vmid);
  const agent = productId === 'hermes' || productId === 'openclaw';
  const path = productId === 'kvm' ? 'instances' : agent ? 'agents' : 'applications';
  await page.goto(`${base}/app/${path}`);
  await page.waitForTimeout(12_000);
  const row =
    productId === 'kvm'
      ? `srv${item?.vmid}`
      : new RegExp(
          { nextcloud: 'Nextcloud', n8n: 'n8n', hermes: 'Hermes', openclaw: 'OpenClaw' }[productId],
        );
  console.log('inventario', path, await page.getByRole('row', { name: row }).count());
  await shot(`p0-${productId}-inventory`);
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
