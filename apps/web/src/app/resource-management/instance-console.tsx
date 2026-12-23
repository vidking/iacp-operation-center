import { useCallback, useEffect, useRef, useState } from 'react';
import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import { ApiError, apiClient } from '@iacoc/api-client';
import { ExternalLink, Maximize2, Minus, Plus, RotateCw, Power } from 'lucide-react';
import '@xterm/xterm/css/xterm.css';

const fontSizeKey = 'iacoc-v2-console-font-size';
const fontSizes = { min: 11, max: 22, initial: 14 };

function storedFontSize() {
  const value = Number(window.localStorage.getItem(fontSizeKey));
  return value >= fontSizes.min && value <= fontSizes.max ? value : fontSizes.initial;
}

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

type Phase = 'connecting' | 'connected' | 'ended';

/**
 * Terminal de una KVM o de uno de sus contenedores. Conecta sola: abrirla ya es la
 * intención. Cada intento pide una sesión propia y la revoca al abandonarla.
 */
export function ConsoleTerminal({
  connectionId,
  instanceId,
  csrf,
  container,
  returnToHost = false,
  blockedReason,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
  container?: string;
  returnToHost?: boolean;
  blockedReason?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitRef = useRef<(() => void) | null>(null);
  const closeRef = useRef<(() => Promise<void>) | null>(null);
  const [phase, setPhase] = useState<Phase>('connecting');
  const [status, setStatus] = useState('Comprobando autorización…');
  const [error, setError] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [fontSize, setFontSize] = useState(storedFontSize);
  const [size, setSize] = useState('');
  // La elegibilidad solo decide cuándo empezar: un sondeo fallido no corta una sesión viva.
  const [armed, setArmed] = useState(false);
  if (!armed && !blockedReason && csrf) setArmed(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const terminal = new Terminal({
      cursorBlink: true,
      convertEol: false,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      fontSize: storedFontSize(),
      scrollback: 5000,
      theme: { background: '#101217', foreground: '#e5e7eb', cursor: '#7dd3fc' },
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(host);
    terminal.attachCustomKeyEventHandler?.((event) => {
      if (event.type !== 'keydown' || !event.ctrlKey || !event.shiftKey || event.code !== 'KeyC')
        return true;
      event.preventDefault();
      void navigator.clipboard?.writeText(terminal.getSelection());
      return false;
    });
    terminalRef.current = terminal;
    const refit = () => {
      if (!host.clientWidth || !host.clientHeight) return;
      fit.fit();
      setSize(`${terminal.cols}×${terminal.rows}`);
    };
    fitRef.current = refit;
    refit();
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => refit());
    observer?.observe(host);
    window.addEventListener('resize', refit);
    void document.fonts?.ready.then(refit);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', refit);
      fitRef.current = null;
      terminalRef.current = null;
      terminal.dispose();
    };
  }, []);

  useEffect(() => {
    if (!terminalRef.current) return;
    terminalRef.current.options.fontSize = fontSize;
    window.localStorage.setItem(fontSizeKey, String(fontSize));
    fitRef.current?.();
  }, [fontSize]);

  useEffect(() => {
    if (!armed || !csrf) return;
    let cancelled = false;
    let sessionId = '';
    let socket: WebSocket | undefined;
    let ready = false;
    let failed = false;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const disposables: { dispose(): void }[] = [];
    const terminal = terminalRef.current;
    const revoke = (id: string) =>
      apiClient.closeConsoleSession(connectionId, instanceId, id, csrf).then(() => undefined);
    const release = () => {
      cancelled = true;
      clearTimeout(expiry);
      disposables.splice(0).forEach((item) => item.dispose());
      socket?.close();
      const id = sessionId;
      sessionId = '';
      return id ? revoke(id) : Promise.resolve();
    };
    closeRef.current = release;
    const finish = (label: string) => {
      ready = false;
      setPhase('ended');
      setStatus(label);
    };
    const fail = (message: string, label: string) => {
      failed = true;
      setError(message);
      finish(label);
    };

    async function open() {
      setPhase('connecting');
      setStatus('Solicitando sesión temporal…');
      setError('');
      setExpiresAt('');
      terminal?.reset?.();
      let created;
      try {
        created = await apiClient.createConsoleSession(
          connectionId,
          instanceId,
          {
            ...(container
              ? { kind: 'container', container, return_to_host: returnToHost }
              : { kind: 'vps' }),
            ttl_seconds: 900,
          },
          csrf as string,
        );
      } catch (cause) {
        if (!cancelled) fail(consoleError(cause), 'No se pudo crear la sesión');
        return;
      }
      // El usuario salió mientras se creaba: no dejar una sesión huérfana.
      if (cancelled) {
        void revoke(created.item.session_id).catch(() => undefined);
        return;
      }
      sessionId = created.item.session_id;
      setExpiresAt(created.item.expires_at);
      setStatus('Conectando…');
      const url = new URL(created.item.stream_url, window.location.href);
      url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const stream = new WebSocket(url.toString());
      socket = stream;
      stream.binaryType = 'arraybuffer';
      const remaining = Date.parse(created.item.expires_at) - Date.now();
      if (remaining > 0)
        expiry = setTimeout(() => {
          finish('Sesión expirada');
          stream.close();
        }, remaining);
      const send = (data: string | Uint8Array<ArrayBuffer>) => {
        if (ready && stream.readyState === WebSocket.OPEN) stream.send(data);
      };
      const sendSize = () => {
        if (terminal)
          send(JSON.stringify({ type: 'resize', cols: terminal.cols, rows: terminal.rows }));
      };
      stream.addEventListener('message', (event) => {
        if (cancelled) return;
        if (typeof event.data !== 'string') {
          if (event.data instanceof Blob)
            void event.data.arrayBuffer().then((data) => terminal?.write(new Uint8Array(data)));
          else terminal?.write(new Uint8Array(event.data as ArrayBuffer));
          return;
        }
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        if (message.type === 'ready') {
          ready = true;
          setPhase('connected');
          setStatus('Conectado');
          fitRef.current?.();
          sendSize();
          terminal?.focus();
        } else if (message.type === 'exit') {
          terminal?.writeln(`\r\n[Sesión terminada: ${String(message.reason ?? 'desconocida')}]`);
          failed = true;
          finish('Sesión terminada por IACP');
        } else if (message.type === 'error') {
          const code = typeof message.code === 'string' ? message.code : 'CONSOLE_STREAM_FAILED';
          fail(`IACP cerró la sesión (${code}).`, 'Conexión cerrada');
        }
      });
      stream.addEventListener('error', () => {
        if (!cancelled)
          fail('No se pudo establecer el canal seguro de la consola.', 'Conexión fallida');
      });
      stream.addEventListener('close', () => {
        ready = false;
        if (cancelled || failed) return;
        setPhase('ended');
        setStatus((current) => (current === 'Sesión expirada' ? current : 'Sesión desconectada'));
      });
      if (terminal) {
        disposables.push(terminal.onData((data) => send(new TextEncoder().encode(data))));
        disposables.push(terminal.onResize(sendSize));
      }
    }

    // Diferido: el doble montaje de React cancela el primer intento antes de pedir nada.
    const timer = setTimeout(() => void open(), 0);
    return () => {
      clearTimeout(timer);
      closeRef.current = null;
      void release().catch(() => undefined);
    };
  }, [armed, attempt, connectionId, container, csrf, instanceId, returnToHost]);

  const closeSession = useCallback(async () => {
    try {
      await closeRef.current?.();
      setStatus('Sesión cerrada');
    } catch (cause) {
      setError(consoleError(cause));
      setStatus('No se confirmó el cierre');
    }
    setPhase('ended');
  }, []);

  const waiting = !armed;
  return (
    <div className="console-view" ref={frameRef}>
      <div className="console-toolbar">
        <span
          className="console-status"
          data-tone={phase === 'connected' ? 'ok' : phase === 'ended' || waiting ? 'off' : 'busy'}
          role="status"
        >
          {waiting ? (blockedReason ?? 'Tu usuario no puede abrir consolas.') : status}
        </span>
        {expiresAt && phase === 'connected' && (
          <span className="console-meta">
            Vence a las {new Date(expiresAt).toLocaleTimeString()}
          </span>
        )}
        {size && <span className="console-meta console-size">{size}</span>}
        <span className="console-toolbar-actions">
          <button
            type="button"
            aria-label="Reducir tamaño de fuente"
            disabled={fontSize <= fontSizes.min}
            onClick={() => setFontSize((value) => value - 1)}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <span aria-label="Tamaño de fuente">{fontSize}</span>
          <button
            type="button"
            aria-label="Aumentar tamaño de fuente"
            disabled={fontSize >= fontSizes.max}
            onClick={() => setFontSize((value) => value + 1)}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <a href={window.location.href} target="_blank" rel="noopener">
            <ExternalLink size={15} aria-hidden="true" /> Nueva pestaña
          </a>
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void frameRef.current?.requestFullscreen?.();
            }}
          >
            <Maximize2 size={15} aria-hidden="true" /> Pantalla completa
          </button>
          {phase === 'ended' && armed && (
            <button
              type="button"
              className="console-primary"
              onClick={() => {
                setPhase('connecting');
                setAttempt((value) => value + 1);
              }}
            >
              <RotateCw size={15} aria-hidden="true" /> Reconectar
            </button>
          )}
          {phase === 'connected' && (
            <button type="button" className="console-danger" onClick={() => void closeSession()}>
              <Power size={15} aria-hidden="true" /> Cerrar sesión
            </button>
          )}
        </span>
      </div>
      {error && (
        <p className="console-error" role="alert">
          {error}
        </p>
      )}
      <div
        className="console-terminal-host"
        ref={hostRef}
        aria-label={container ? `Terminal del contenedor ${container}` : 'Terminal interactiva'}
      />
    </div>
  );
}
