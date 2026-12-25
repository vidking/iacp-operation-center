import { useEffect, useRef, useState } from 'react';
import { Keyboard, Power, RotateCw } from 'lucide-react';
import { apiClient, ApiError } from '@iacoc/api-client';

type Graphic = { sendCtrlAltDel(): void; disconnect(): void };

/** Consola gráfica (VNC) de la KVM, para cuando SSH no responde. */
export function RecoveryConsole({
  connectionId,
  instanceId,
  csrf,
  blockedReason,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
  blockedReason?: string;
}) {
  const screen = useRef<HTMLDivElement>(null);
  const graphic = useRef<Graphic>(undefined);
  const closeRef = useRef<() => void>(undefined);
  const [status, setStatus] = useState('Comprobando autorización…');
  const [connected, setConnected] = useState(false);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [armed, setArmed] = useState(false);
  if (!armed && !blockedReason && csrf) setArmed(true);

  useEffect(() => {
    if (!armed || !csrf) return;
    let cancelled = false;
    let sessionId = '';
    let socket: WebSocket | undefined;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const finish = (label: string) => {
      if (cancelled) return;
      setConnected(false);
      setEnded(true);
      setStatus(label);
    };
    const revoke = (id: string) =>
      void apiClient.closeConsoleSession(connectionId, instanceId, id, csrf).catch(() => undefined);

    closeRef.current = () => {
      finish('Sesión cerrada');
      clearTimeout(expiry);
      try {
        graphic.current?.disconnect();
      } catch {
        // La sesión ya estaba cerrada.
      }
      graphic.current = undefined;
      socket?.close();
      if (sessionId) revoke(sessionId);
      sessionId = '';
    };

    async function open() {
      setEnded(false);
      setStatus('Solicitando sesión temporal…');
      let created;
      try {
        created = await apiClient.createConsoleSession(
          connectionId,
          instanceId,
          { kind: 'recovery', ttl_seconds: 900 },
          csrf as string,
        );
      } catch (cause) {
        finish(
          cause instanceof ApiError && cause.code === 'CONSOLE_SESSION_LIMIT'
            ? 'Se alcanzó el límite de consolas abiertas para este VPS.'
            : 'No se pudo crear la sesión de emergencia.',
        );
        return;
      }
      if (cancelled) return revoke(created.item.session_id);
      sessionId = created.item.session_id;
      setStatus('Conectando…');
      const url = new URL(created.item.stream_url, window.location.href);
      url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const stream = new WebSocket(url.toString());
      stream.binaryType = 'arraybuffer';
      socket = stream;
      const remaining = Date.parse(created.item.expires_at) - Date.now();
      // El servidor corta el canal al vencer, a veces antes de que dispare este temporizador.
      const ended = () =>
        finish(
          Date.now() >= Date.parse(created.item.expires_at) - 5000
            ? 'Sesión expirada'
            : 'Sesión desconectada',
        );
      if (remaining > 0)
        expiry = setTimeout(() => {
          finish('Sesión expirada');
          stream.close();
        }, remaining);
      const onControl = async (event: MessageEvent) => {
        if (cancelled || typeof event.data !== 'string') return;
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(event.data) as Record<string, unknown>;
        } catch {
          return;
        }
        if (message.type !== 'ready') {
          if (message.type === 'error' || message.type === 'exit') finish('Sesión terminada');
          return;
        }
        // Desde aquí el canal transporta el protocolo gráfico y lo atiende noVNC.
        stream.removeEventListener('message', onControl);
        const { default: RFB } = await import('@novnc/novnc');
        if (cancelled || !screen.current) return;
        const rfb = new RFB(screen.current, stream, {
          credentials: { password: String(message.vnc_password ?? '') },
        });
        rfb.scaleViewport = true;
        rfb.addEventListener('connect', () => {
          setConnected(true);
          setStatus('Conectado');
          rfb.focus();
        });
        rfb.addEventListener('securityfailure', () => finish('La consola rechazó el acceso.'));
        rfb.addEventListener('disconnect', ended);
        graphic.current = rfb;
      };
      stream.addEventListener('message', onControl);
      stream.addEventListener('error', () => finish('No se pudo establecer el canal seguro.'));
      stream.addEventListener('close', ended);
    }

    const timer = setTimeout(() => void open(), 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(expiry);
      try {
        graphic.current?.disconnect();
      } catch {
        // La sesión ya estaba cerrada.
      }
      graphic.current = undefined;
      socket?.close();
      if (sessionId) revoke(sessionId);
    };
  }, [armed, attempt, connectionId, csrf, instanceId]);

  return (
    <div className="console-view">
      <div className="console-toolbar">
        <span
          className="console-status"
          data-tone={connected ? 'ok' : ended || !armed ? 'off' : 'busy'}
          role="status"
        >
          {armed ? status : (blockedReason ?? 'Tu usuario no puede abrir consolas.')}
        </span>
        <span className="console-toolbar-actions">
          {connected && (
            <button type="button" onClick={() => graphic.current?.sendCtrlAltDel()}>
              <Keyboard size={15} aria-hidden="true" /> Ctrl+Alt+Supr
            </button>
          )}
          {connected && (
            <button type="button" className="console-danger" onClick={() => closeRef.current?.()}>
              <Power size={15} aria-hidden="true" /> Cerrar sesión
            </button>
          )}
          {ended && (
            <button
              type="button"
              className="console-primary"
              onClick={() => {
                setEnded(false);
                setAttempt((value) => value + 1);
              }}
            >
              <RotateCw size={15} aria-hidden="true" /> Reconectar
            </button>
          )}
        </span>
      </div>
      <div className="console-graphic" ref={screen} aria-label="Pantalla del VPS" />
    </div>
  );
}
