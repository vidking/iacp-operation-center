/**
 * Recorre todas las pantallas del portal con datos de prueba, en claro y oscuro, y comprueba lo que
 * puede medirse sin criterio humano: desbordamiento, contraste, controles sin nombre, jerga visible y
 * errores de la interfaz. Deja una captura de cada combinación para la revisión visual.
 */
import { writeFileSync } from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { resourceSections } from '../../apps/web/src/app/resource-management/sections';

const connection = {
  id: 'audit-connection',
  name: 'Laboratorio',
  endpoint: 'https://dev-iac.cyberfuel.com',
  kind: 'controlplane-v2',
  status: 'active-partial',
  scopeConfirmed: true,
  mode: 'LIVE',
  active: true,
  tenantId: 'fixture-tenant',
  tenantPublished: true,
  credentialVersion: 1,
};
const instance = {
  instance_id: 'audit-vps',
  name: 'qa-audit-vps',
  status: 'ready',
  power_state: 'running',
  vmid: 42002,
  plan_id: 'kvm-4',
  image_id: 'ubuntu-2404',
  spec: { vcpus: 4, memory_mb: 16384, disk_gb: 200 },
  network_allocation: { status: 'allocated', address: '192.0.2.42' },
  access: { username: 'root', ssh_authenticated: true },
  created_at: '2026-12-22T10:00:00Z',
};
const service = (id: string, application: string, status: string) => ({
  service_id: id,
  instance_id: 'audit-vps',
  application_id: application,
  status,
  normalized_status: status,
  configuration: { domain: `${application}.fixture.invalid` },
  publication: { fqdn: `${application}.fixture.invalid` },
  created_at: '2026-12-22T10:00:00Z',
});
const services = [
  service('audit-n8n', 'n8n', 'delivered'),
  service('audit-hermes', 'hermes', 'awaiting_customer'),
  service('audit-openclaw', 'openclaw', 'failed'),
];
const page1 = <T>(items: T[]) => ({
  connectionId: connection.id,
  items,
  page: { total: items.length, limit: 100, offset: 0, nextOffset: null },
});

async function fixtures(route: Route) {
  const url = new URL(route.request().url());
  const path = url.pathname.replace('/api/v2', '');
  const json = (body: unknown) => route.fulfill({ json: body });
  if (path === '/session')
    return json({
      authenticated: true,
      user: { id: 'u', username: 'cliente.demo', role: 'Administrador', tenant: 'fixture-tenant' },
      csrfToken: 'audit-csrf',
    });
  if (path === '/settings') return json({ theme: 'light', fontScale: 'normal' });
  if (path === '/connections') return json([connection]);
  if (path === '/users') return json([]);
  if (path === '/instances') return json(page1([instance]));
  if (path === `/instances/${instance.instance_id}`)
    return json({ connectionId: connection.id, item: instance });
  if (path === '/service-instances') return json(page1(services));
  const byId = services.find((item) => path === `/service-instances/${item.service_id}`);
  if (byId) return json({ connectionId: connection.id, item: byId });
  if (path === '/plans')
    return json(
      page1(
        [1, 2, 3, 4].map((size) => ({
          plan_id: `kvm-${size}`,
          vcpus: size,
          memory_mb: size * 4096,
          disk_gb: size * 50,
          enabled: true,
        })),
      ),
    );
  if (path === '/images')
    return json(
      page1([
        {
          image_id: 'ubuntu-2404',
          display_name: 'Ubuntu 24.04 LTS',
          distribution: 'Ubuntu',
          version: '24.04',
          enabled: true,
          authorized: true,
        },
      ]),
    );
  // El resto de lecturas responde "no disponible": así se revisan también esos estados.
  return route.fulfill({
    status: 404,
    json: { error: { code: 'NOT_FOUND', message: 'No disponible.', correlationId: 'audit' } },
  });
}

const resource = (section: string) =>
  `/app/resources/instance/audit-vps?connection=${connection.id}&section=${encodeURIComponent(section)}`;

const screens: [string, string][] = [
  ['login', '/login'],
  ['inicio', '/app/overview'],
  ['vps', '/app/instances'],
  ['aplicaciones', '/app/applications'],
  ['agentes', '/app/agents'],
  ['catalogo', '/app/marketplace'],
  ['asistente', `/app/provisioning?product=kvm&source=instances&mode=customer`],
  ['conexiones', '/app/connectors'],
  ['usuarios', '/app/users'],
  ['ajustes-portal', '/app/settings'],
  ['consola', `/app/console/audit-vps?connection=${connection.id}`],
  [
    'openclaw',
    `/app/resources/service/audit-openclaw?connection=${connection.id}&section=Overview`,
  ],
  ['hermes', `/app/resources/service/audit-hermes?connection=${connection.id}&section=Overview`],
  ...resourceSections
    .filter((section) => section !== 'Terminal')
    .map((section): [string, string] => [
      'vps-' + section.toLowerCase().replace(/[^a-z]+/g, '-'),
      resource(section),
    ]),
];

const jargon =
  /\b(IACP|IACoC|Control ?Plane|BFF|worker|tenant|Bearer|endpoint|fixture-operation|bootstrap|readiness|self[- ]managed|Continue|Back|Deploy|Loading|Retry|Refresh|Submit|Cancel|Save|Search|Settings|Overview|Unavailable|published|Users|Workspace|Uptime|QEMU|CSRF|fixtures|ControlPlane)\b/i;

async function measure(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1)
      issues.push(`desbordamiento horizontal de ${root.scrollWidth - root.clientWidth}px`);

    const rgba = (value: string) => {
      const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
      // color-mix() se serializa como color(srgb r g b) con canales de 0 a 1.
      const scale = value.startsWith('color(') ? 255 : 1;
      return {
        r: (parts[0] ?? 0) * scale,
        g: (parts[1] ?? 0) * scale,
        b: (parts[2] ?? 0) * scale,
        a: parts[3] ?? 1,
      };
    };
    const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
      const channel = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    type Color = ReturnType<typeof rgba>;
    const blend = (top: Color, under: Color): Color => ({
      r: top.r * top.a + under.r * (1 - top.a),
      g: top.g * top.a + under.g * (1 - top.a),
      b: top.b * top.a + under.b * (1 - top.a),
      a: 1,
    });
    // Los paneles translúcidos se mezclan capa a capa; tomar el primer fondo opaco ocultaba
    // texto blanco sobre un desplegable claro colgado de la barra oscura.
    const background = (element: Element): Color | null => {
      const layers: Color[] = [];
      for (let node: Element | null = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        const color = rgba(style.backgroundColor);
        if (style.backgroundImage !== 'none' && color.a < 0.5 && node !== document.body) {
          if (node.matches('.profile-popover, button, a')) return null;
        }
        if (color.a > 0) layers.push(color);
        if (color.a >= 0.99) break;
        // Un desplegable flota sobre el contenido de la página, no sobre su contenedor.
        if (node.matches('.profile-popover')) break;
      }
      const base = rgba(getComputedStyle(document.body).backgroundColor);
      const page = base.a > 0 ? base : rgba('rgb(242, 240, 234)');
      return layers.reduceRight((under, top) => blend(top, under), { ...page, a: 1 });
    };
    const visible = (element: Element) => {
      const box = element.getBoundingClientRect();
      return (
        box.width > 1 &&
        box.height > 1 &&
        element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      );
    };
    const low = new Set<string>();
    for (const element of document.querySelectorAll('body *')) {
      const text = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim())
        .join('');
      if (text.length < 2 || !visible(element)) continue;
      if (element.closest('[disabled], [aria-disabled="true"], .xterm, .sr-only')) continue;
      const style = getComputedStyle(element);
      const back = background(element);
      if (!back) continue;
      const front = blend(rgba(style.color), back);
      const [a, b] = [luminance(front), luminance(back)].sort((x, y) => y - x);
      const ratio = (a! + 0.05) / (b! + 0.05);
      const large = parseFloat(style.fontSize) >= 18.66;
      if (ratio < (large ? 3 : 4.5))
        low.add(`contraste ${ratio.toFixed(1)} en "${text.slice(0, 40)}" (${element.className})`);
    }
    issues.push(...low);

    // En oscuro, ningún panel grande puede quedar con fondo claro.
    if (document.documentElement.dataset.theme === 'graphite')
      for (const element of document.querySelectorAll('body *')) {
        const box = element.getBoundingClientRect();
        if (box.width * box.height < 12_000 || !visible(element)) continue;
        const color = rgba(getComputedStyle(element).backgroundColor);
        if (color.a > 0.5 && luminance(color) > 0.6)
          issues.push(`fondo claro en oscuro: ${element.tagName} ${element.className}`);
      }

    for (const control of document.querySelectorAll('button, a[href], input, select, textarea')) {
      if (!visible(control) || (control as HTMLInputElement).type === 'hidden') continue;
      const labels = (control as HTMLInputElement).labels;
      const name =
        control.getAttribute('aria-label') ||
        control.getAttribute('aria-labelledby') ||
        control.getAttribute('title') ||
        control.textContent?.trim() ||
        labels?.[0]?.textContent?.trim() ||
        control.getAttribute('placeholder') ||
        control.querySelector('img[alt]')?.getAttribute('alt');
      if (!name) issues.push(`control sin nombre: ${control.outerHTML.slice(0, 90)}`);
    }
    return { issues, text: document.body.innerText };
  });
}

const sizes: [string, number, number][] = [
  ['escritorio', 1440, 900],
  ['ancha', 1920, 1080],
  ['tablet', 768, 1024],
  ['movil', 390, 844],
];

for (const [size, width, height] of sizes)
  for (const theme of ['light', 'graphite'] as const)
    test(`auditoría visual ${size} ${theme}`, async ({ page }, testInfo) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height });
      await page.addInitScript((value) => localStorage.setItem('iacoc-v2-theme', value), theme);
      await page.route('**/api/v2/**', fixtures);
      await page.route('**/api/v2/settings**', (route) =>
        route.fulfill({ json: { theme, fontScale: 'normal' } }),
      );
      const crashes: string[] = [];
      page.on('pageerror', (error) => crashes.push(error.message));
      const report: Record<string, string[]> = {};
      for (const [name, url] of screens) {
        crashes.length = 0;
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(350);
        const { issues, text } = await measure(page);
        // Los nombres que escribe el usuario (conexión, recursos) no son texto del portal.
        const found = jargon.exec(
          text.replaceAll(connection.endpoint, '').replaceAll('fixture-tenant', ''),
        );
        if (found)
          issues.push(
            `jerga: "${text.slice(Math.max(0, found.index - 30), found.index + 40).replace(/\s+/g, ' ')}"`,
          );
        issues.push(...crashes.map((message) => `error de interfaz: ${message.slice(0, 120)}`));
        if (issues.length) report[name] = issues;
        await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
      }
      // Los desplegables solo existen abiertos: se revisan aparte.
      const overlays: [string, string, () => Promise<void>][] = [
        [
          'menu-perfil',
          '/app/overview',
          () => page.getByLabel('Abrir menú de perfil').click({ timeout: 5_000 }),
        ],
        ['buscador', '/app/overview', () => page.keyboard.press('Control+k')],
        [
          'menu-energia',
          resource('Overview'),
          () => page.getByLabel('Más acciones de energía').click({ timeout: 5_000 }),
        ],
      ];
      for (const [name, url, open] of overlays) {
        await page.goto(url);
        await page.waitForLoadState('networkidle');
        await open();
        await page.waitForTimeout(350);
        const { issues } = await measure(page);
        if (issues.length) report[name] = issues;
        await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
      }
      writeFileSync(testInfo.outputPath('informe.json'), JSON.stringify(report, null, 1));
      console.log(`${size} ${theme}: ${JSON.stringify(report)}`);
      expect(report).toEqual({});
    });
