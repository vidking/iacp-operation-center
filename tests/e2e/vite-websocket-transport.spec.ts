import { createServer as createHttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import WebSocket, { WebSocketServer } from 'ws';
import { createServer as createViteServer, type ViteDevServer } from 'vite';

let vite: ViteDevServer | undefined;
let backend: ReturnType<typeof createHttpServer> | undefined;
let upstream: WebSocketServer | undefined;
let portalUrl = '';

test.beforeAll(async () => {
  backend = createHttpServer();
  upstream = new WebSocketServer({ noServer: true });
  upstream.on('connection', (socket) => {
    socket.on('message', (message, binary) => socket.send(message, { binary }));
  });
  backend.on('upgrade', (request, socket, head) => {
    upstream!.handleUpgrade(request, socket, head, (client) => {
      upstream!.emit('connection', client, request);
    });
  });
  await new Promise<void>((resolve) => backend!.listen(0, '127.0.0.1', resolve));
  const backendAddress = backend.address() as AddressInfo;
  const previousTarget = process.env.VITE_BFF_ORIGIN;
  process.env.VITE_BFF_ORIGIN = `http://127.0.0.1:${backendAddress.port}`;
  try {
    vite = await createViteServer({
      configFile: fileURLToPath(new URL('../../apps/web/vite.config.ts', import.meta.url)),
      logLevel: 'silent',
      root: resolve(fileURLToPath(new URL('../../apps/web', import.meta.url))),
      server: { host: '127.0.0.1', port: 0 },
    });
  } finally {
    if (previousTarget === undefined) delete process.env.VITE_BFF_ORIGIN;
    else process.env.VITE_BFF_ORIGIN = previousTarget;
  }
  await vite.listen();
  const viteAddress = vite.httpServer?.address() as AddressInfo;
  portalUrl = `http://127.0.0.1:${viteAddress.port}`;
});

test.afterAll(async () => {
  if (upstream) for (const socket of upstream.clients) socket.terminate();
  // El proxy deja conexiones mejoradas abiertas; sin cortarlas, close() no termina.
  backend?.closeAllConnections();
  const viteServer = vite?.httpServer;
  if (viteServer && 'closeAllConnections' in viteServer) viteServer.closeAllConnections();
  await vite?.close();
  await new Promise<void>((resolve) => {
    if (!upstream) return resolve();
    upstream.close(() => resolve());
    upstream = undefined;
  });
  await new Promise<void>((resolve) => {
    if (!backend?.listening) return resolve();
    backend.close(() => resolve());
    backend = undefined;
  });
});

test('Chromium transports an interactive terminal WebSocket through the Vite /api proxy', async ({
  page,
}: {
  page: Page;
}) => {
  await page.goto(portalUrl);
  const result = await page.evaluate(async () => {
    const url = new URL('/api/v2/terminal-stream?session=chromium-fixture', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return await new Promise<{ received: string; state: number }>((resolve, reject) => {
      const socket = new WebSocket(url);
      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error('La conexión WebSocket no respondió desde Chromium.'));
      }, 3_000);
      socket.addEventListener('open', () => socket.send('IACOC-42'), { once: true });
      socket.addEventListener(
        'message',
        (event) => {
          window.clearTimeout(timeout);
          const state = socket.readyState;
          socket.close();
          resolve({ received: String(event.data), state });
        },
        { once: true },
      );
      socket.addEventListener(
        'error',
        () => {
          window.clearTimeout(timeout);
          reject(new Error('Chromium no pudo abrir el canal WebSocket de prueba.'));
        },
        { once: true },
      );
    });
  });
  expect(result).toEqual({ received: 'IACOC-42', state: WebSocket.OPEN });
});
