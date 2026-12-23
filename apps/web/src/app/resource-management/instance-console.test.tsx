import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { consoleUnavailableReason } from './console-eligibility';
import { ConsoleTerminal } from './instance-console';

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit() {}
  },
}));
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 132;
    rows = 40;
    options = {};
    loadAddon() {}
    open() {}
    dispose() {}
    reset() {}
    write() {}
    writeln() {}
    focus = vi.fn();
    getSelection() {
      return '';
    }
    onData() {
      return { dispose() {} };
    }
    onResize() {
      return { dispose() {} };
    }
  },
}));

class FakeSocket extends EventTarget {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 1;
  sent: string[] = [];
  closed = false;
  constructor(readonly url: string) {
    super();
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.closed = true;
  }
}

const session = {
  item: {
    session_id: 'session-1',
    stream_url: '/api/v2/instances/vps/maintenance/console-sessions/session-1/stream',
    expires_at: new Date(Date.now() + 900_000).toISOString(),
  },
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.spyOn(apiClient, 'createConsoleSession').mockResolvedValue(session as never);
  vi.spyOn(apiClient, 'closeConsoleSession').mockResolvedValue({} as never);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const flush = () => act(() => vi.advanceTimersByTimeAsync(1));
const view = (props: Partial<Parameters<typeof ConsoleTerminal>[0]> = {}) => (
  <StrictMode>
    <ConsoleTerminal connectionId="dev" instanceId="vps" csrf="csrf" {...props} />
  </StrictMode>
);

it('conecta sola con una única sesión y envía el tamaño real al estar lista', async () => {
  render(view());
  await flush();
  expect(apiClient.createConsoleSession).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: 'Conectar' })).not.toBeInTheDocument();
  const socket = FakeSocket.all[0]!;
  act(() => {
    socket.dispatchEvent(new MessageEvent('message', { data: '{"type":"ready"}' }));
  });
  expect(screen.getByRole('status')).toHaveTextContent('Conectado');
  expect(socket.sent).toContain('{"type":"resize","cols":132,"rows":40}');
});

it('pide la consola del contenedor indicado', async () => {
  render(view({ container: 'app-1' }));
  await flush();
  expect(apiClient.createConsoleSession).toHaveBeenCalledWith(
    'dev',
    'vps',
    { kind: 'container', container: 'app-1', return_to_host: false, ttl_seconds: 900 },
    'csrf',
  );
});

it('revoca la sesión si se abandona la vista antes de que termine de crearse', async () => {
  let resolve: (value: never) => void = () => {};
  vi.mocked(apiClient.createConsoleSession).mockReturnValue(
    new Promise((done) => (resolve = done)) as never,
  );
  const rendered = render(view());
  await flush();
  rendered.unmount();
  await act(async () => resolve(session as never));
  expect(apiClient.closeConsoleSession).toHaveBeenCalledWith('dev', 'vps', 'session-1', 'csrf');
  expect(FakeSocket.all).toHaveLength(0);
});

it('solo ofrece reconectar después de una desconexión y abre una sesión nueva', async () => {
  render(view());
  await flush();
  expect(screen.queryByRole('button', { name: 'Reconectar' })).not.toBeInTheDocument();
  act(() => {
    FakeSocket.all[0]!.dispatchEvent(new Event('close'));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Reconectar' }));
  await flush();
  expect(apiClient.closeConsoleSession).toHaveBeenCalledTimes(1);
  expect(apiClient.createConsoleSession).toHaveBeenCalledTimes(2);
});

it('explica el motivo real y no pide sesión cuando no es elegible', async () => {
  render(view({ blockedReason: 'Enciende el VPS antes de abrir la consola web.' }));
  await flush();
  expect(screen.getByRole('status')).toHaveTextContent('Enciende el VPS');
  expect(apiClient.createConsoleSession).not.toHaveBeenCalled();
});

it('evalúa permisos, contrato, estado y energía con un único criterio', () => {
  const base = {
    connectionAllowed: true,
    csrf: 'csrf',
    contract: {
      isPending: false,
      isError: false,
      data: {
        document: { paths: { '/v1/instances/{instance_id}/console-sessions': { post: {} } } },
      },
    },
    lifecycleStatus: 'ready',
    power: { isPending: false, isError: false, data: { item: { power_state: 'running' } } },
  };
  expect(consoleUnavailableReason(base)).toBeUndefined();
  expect(consoleUnavailableReason({ ...base, csrf: undefined })).toMatch(/permiso/);
  expect(consoleUnavailableReason({ ...base, lifecycleStatus: 'provisioning' })).toMatch(/listo/);
  expect(
    consoleUnavailableReason({
      ...base,
      power: { isPending: false, isError: false, data: { item: { power_state: 'stopped' } } },
    }),
  ).toMatch(/Enciende/);
});
