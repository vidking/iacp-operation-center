// @vitest-environment node
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket, { WebSocketServer } from 'ws';
import { createServer as createViteServer, type ViteDevServer } from 'vite';
import { createBffProxy } from '../vite.config';

describe('Vite BFF WebSocket proxy', () => {
  let vite: ViteDevServer | undefined;
  let backend: ReturnType<typeof createHttpServer> | undefined;
  let upstream: WebSocketServer | undefined;
  let client: WebSocket | undefined;

  afterEach(async () => {
    client?.terminate();
    client = undefined;
    await vite?.close();
    vite = undefined;
    await new Promise<void>((resolve) => {
      if (!upstream) return resolve();
      for (const socket of upstream.clients) socket.terminate();
      upstream.close(() => resolve());
      upstream = undefined;
    });
    await new Promise<void>((resolve) => {
      if (!backend?.listening) return resolve();
      backend.close(() => resolve());
      backend = undefined;
    });
  });

  it('forwards a real interactive WebSocket upgrade through /api to the BFF target', async () => {
    backend = createHttpServer();
    upstream = new WebSocketServer({ noServer: true });
    let forwardedPath = '';
    upstream.on('connection', (socket, request) => {
      forwardedPath = request.url ?? '';
      socket.on('message', (message, binary) => socket.send(message, { binary }));
    });
    backend.on('upgrade', (request, socket, head) => {
      upstream!.handleUpgrade(request, socket, head, (client) => {
        upstream!.emit('connection', client, request);
      });
    });
    await new Promise<void>((resolve) => backend!.listen(0, '127.0.0.1', resolve));
    const backendAddress = backend.address() as AddressInfo;
    const target = `http://127.0.0.1:${backendAddress.port}`;

    expect(createBffProxy(target)).toEqual({
      '/api': { target, changeOrigin: true, ws: true },
    });

    const previousTarget = process.env.VITE_BFF_ORIGIN;
    process.env.VITE_BFF_ORIGIN = target;
    try {
      vite = await createViteServer({
        configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
        logLevel: 'silent',
        server: { host: '127.0.0.1', port: 0 },
      });
    } finally {
      if (previousTarget === undefined) delete process.env.VITE_BFF_ORIGIN;
      else process.env.VITE_BFF_ORIGIN = previousTarget;
    }
    await vite.listen();
    const viteAddress = vite.httpServer?.address() as AddressInfo;
    client = new WebSocket(
      `ws://127.0.0.1:${viteAddress.port}/api/v2/terminal-stream?session=local-fixture`,
      { handshakeTimeout: 3_000 },
    );
    try {
      await new Promise<void>((resolve, reject) => {
        client!.once('open', resolve);
        client!.once('error', reject);
      });
      const response = new Promise<string>((resolve, reject) => {
        client!.once('message', (message) => resolve(message.toString()));
        client!.once('error', reject);
      });
      client.send('IACOC-42');
      await expect(response).resolves.toBe('IACOC-42');
      expect(forwardedPath).toBe('/api/v2/terminal-stream?session=local-fixture');
    } finally {
      client.terminate();
      client = undefined;
    }
  }, 15_000);
});
