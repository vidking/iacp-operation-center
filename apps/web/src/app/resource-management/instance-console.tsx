import { useCallback, useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { ApiError, apiClient } from '@iacoc/api-client';
import { TerminalSquare, X } from 'lucide-react';
import '@xterm/xterm/css/xterm.css';

type ConsoleStart = {
  sessionId: string;
  streamUrl: string;
  expiresAt: string;
};

function consoleError(cause: unknown): string {
  if (!(cause instanceof ApiError)) return 'No se pudo abrir la sesión de consola.';
  const labels: Record<string, string> = {
    INSTANCE_NOT_RUNNING: 'Enciende el VPS antes de abrir la consola.',
    INSTANCE_NOT_READY: 'IACP todavía no confirma que el VPS esté listo.',
    INSTANCE_PROTECTED: 'IACP protege esta instancia y no permite abrir su consola.',
    SERVICE_MANAGEMENT_NOT_GRANTED:
      'El servicio no tiene administración autorizada por su propietario.',
    CONSOLE_OUT_OF_SCOPE: 'El alcance concedido a este servicio no incluye la consola del VPS.',
    GUEST_OPERATION_OUT_OF_SCOPE: 'El alcance concedido no permite abrir esta sesión.',
    CONSOLE_SESSION_LIMIT: 'IACP alcanzó el límite de sesiones de consola para este VPS.',
    CONSOLE_CONTRACT_UNAVAILABLE: 'El contrato de consola no está disponible en esta conexión.',
  };
  return labels[cause.code] ?? `${cause.message}${cause.code ? ` · ${cause.code}` : ''}`;
}

export function InstanceConsole({
  connectionId,
  instanceId,
  csrf,
  disabledReason,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
  disabledReason?: string;
}) {
  const disabledReasonId = `vps-${instanceId}-terminal-reason`;
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const closingRef = useRef(false);
  const connectedRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Listo para conectar');
  const [start, setStart] = useState<ConsoleStart | null>(null);

  const closeSession = useCallback(async () => {
    connectedRef.current = false;
    closingRef.current = true;
    const socket = socketRef.current;
    socketRef.current = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'close' }));
      } catch {
        // La revocación HTTP de abajo cierra la sesión si el canal ya falló.
      }
    }
    socket?.close();
    if (start && csrf) {
      try {
        await apiClient.closeConsoleSession(connectionId, instanceId, start.sessionId, csrf);
      } catch {
        setError('El canal se cerró; IACP puede terminarlo al vencer el ticket temporal.');
      }
    }
    setStart(null);
    setStatus('Sesión cerrada');
    closingRef.current = false;
  }, [connectionId, csrf, instanceId, start]);

  useEffect(() => {
    if (!open || !hostRef.current) return;
    const terminal = new Terminal({
      cursorBlink: true,
      convertEol: true,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 13,
      scrollback: 4000,
      theme: { background: '#101217', foreground: '#e7eaf0', cursor: '#80d5f2' },
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(hostRef.current);
    terminalRef.current = terminal;
    const fitAndResize = () => {
      try {
        fit.fit();
        if (socketRef.current?.readyState === WebSocket.OPEN)
          socketRef.current.send(
            JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }),
          );
      } catch {
        // El modal puede estar ocultándose durante el cambio de tamaño.
      }
    };
    const timer = window.setTimeout(fitAndResize, 0);
    window.addEventListener('resize', fitAndResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', fitAndResize);
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    if (!start || !open || !hostRef.current) return;
    closingRef.current = false;
    const terminal = terminalRef.current;
    const socket = new WebSocket(start.streamUrl);
    socket.binaryType = 'arraybuffer';
    socketRef.current = socket;
    setStatus('Conectando con IACP…');
    terminal?.writeln(
      'Consola temporal de root. El Control Plane no recibe el contenido de la terminal.',
    );
    socket.addEventListener('open', () =>
      setStatus('Canal seguro conectado; esperando respuesta de IACP…'),
    );
    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') {
        const bytes =
          event.data instanceof ArrayBuffer
            ? new Uint8Array(event.data)
            : event.data instanceof Blob
              ? new Uint8Array()
              : new Uint8Array();
        if (event.data instanceof Blob) {
          void event.data.arrayBuffer().then((buffer) => terminal?.write(new Uint8Array(buffer)));
        } else if (bytes.length) terminal?.write(bytes);
        return;
      }
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(event.data) as Record<string, unknown>;
      } catch {
        return;
      }
      if (message.type === 'ready') {
        connectedRef.current = true;
        setStatus('Conectado');
        if (terminal && socket.readyState === WebSocket.OPEN)
          socket.send(JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }));
        terminal?.focus();
      } else if (message.type === 'exit') {
        connectedRef.current = false;
        setStatus('Sesión terminada por IACP');
        terminal?.writeln(`\r\n[Sesión terminada: ${String(message.reason ?? 'desconocida')}]`);
      } else if (message.type === 'error') {
        const code = typeof message.code === 'string' ? message.code : 'CONSOLE_STREAM_FAILED';
        setError(`IACP cerró la sesión (${code}).`);
        setStatus('Conexión cerrada');
      }
    });
    socket.addEventListener('error', () => {
      setError('No se pudo establecer el canal seguro de la consola.');
      setStatus('Conexión fallida');
    });
    socket.addEventListener('close', () => {
      connectedRef.current = false;
      if (!closingRef.current) setStatus('Sesión desconectada');
    });
    const input = terminal?.onData((data) => {
      if (socket.readyState === WebSocket.OPEN && connectedRef.current)
        socket.send(new TextEncoder().encode(data));
    });
    const resize = terminal?.onResize(({ cols, rows }) => {
      if (socket.readyState === WebSocket.OPEN && connectedRef.current)
        socket.send(JSON.stringify({ type: 'resize', cols, rows }));
    });
    return () => {
      input?.dispose();
      resize?.dispose();
      if (socketRef.current === socket) socketRef.current = null;
      socket.close();
    };
  }, [open, start]);

  async function connect() {
    if (!csrf || busy || start || disabledReason) return;
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.createConsoleSession(
        connectionId,
        instanceId,
        {
          kind: 'vps',
          ttl_seconds: 900,
        },
        csrf,
      );
      const streamUrl = new URL(response.item.stream_url, window.location.href);
      streamUrl.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      setStart({
        sessionId: response.item.session_id,
        streamUrl: streamUrl.toString(),
        expiresAt: response.item.expires_at,
      });
      setStatus('Sesión creada; conectando…');
    } catch (cause) {
      setError(consoleError(cause));
      setStatus('No se pudo crear la sesión');
    } finally {
      setBusy(false);
    }
  }

  async function closeDialog() {
    await closeSession();
    setOpen(false);
  }

  return (
    <>
      <span
        className="resource-terminal-action"
        tabIndex={disabledReason ? 0 : -1}
        role={disabledReason ? 'group' : undefined}
        aria-label={disabledReason ? 'Terminal no disponible' : undefined}
        aria-describedby={disabledReason ? disabledReasonId : undefined}
        title={disabledReason || undefined}
      >
        <button
          type="button"
          className="button button-small button-tertiary"
          disabled={Boolean(disabledReason)}
          onClick={() => {
            setError('');
            setOpen(true);
          }}
        >
          <TerminalSquare size={15} /> Terminal
        </button>
        {disabledReason ? (
          <span className="resource-action-tooltip" role="tooltip" id={disabledReasonId}>
            {disabledReason}
          </span>
        ) : null}
      </span>
      {open ? (
        <div
          className="console-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) void closeDialog();
          }}
        >
          <section
            className="console-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="instance-console-title"
          >
            <header className="console-modal-header">
              <div>
                <h2 id="instance-console-title">Terminal del VPS</h2>
                <p>
                  Sesión temporal de root · vence{' '}
                  {start
                    ? new Date(start.expiresAt).toLocaleTimeString()
                    : '15 minutos después de conectar'}
                  .
                </p>
              </div>
              <button
                className="button button-small button-tertiary"
                type="button"
                aria-label="Cerrar terminal"
                onClick={() => void closeDialog()}
              >
                <X size={16} />
              </button>
            </header>
            <div className="console-modal-toolbar">
              <span role="status">{status}</span>
              {!start ? (
                <button
                  className="button button-small button-primary"
                  type="button"
                  onClick={() => void connect()}
                  disabled={busy || !csrf}
                >
                  {busy ? 'Abriendo…' : 'Conectar'}
                </button>
              ) : (
                <button
                  className="button button-small button-danger"
                  type="button"
                  onClick={() => void closeSession()}
                >
                  Cerrar sesión
                </button>
              )}
            </div>
            {error ? (
              <p className="console-modal-error" role="alert">
                {error}
              </p>
            ) : null}
            <div
              ref={hostRef}
              className="console-terminal-host"
              aria-label="Terminal interactivo"
            />
            <p className="console-modal-note">
              El ticket de un solo uso permanece en memoria del BFF y nunca llega al navegador. IACP
              audita la sesión y revoca la clave efímera al cerrarla.
            </p>
          </section>
        </div>
      ) : null}
    </>
  );
}
