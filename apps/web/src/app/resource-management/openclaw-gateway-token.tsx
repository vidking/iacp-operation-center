import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Copy, Eye, EyeOff } from 'lucide-react';

const tokenName = 'OPENCLAW_GATEWAY_TOKEN';

function tokenError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'No se pudo mostrar el Gateway Token.';
  if (cause.code === 'SERVICE_MANAGEMENT_NOT_GRANTED')
    return 'No tienes permiso para administrar credenciales de este servicio.';
  if (cause.code === 'ENVIRONMENT_SECRET_NOT_AUTHORIZED')
    return 'No tienes permiso para revelar este secreto.';
  return 'No se pudo mostrar el Gateway Token.';
}

function environmentVariables(data?: Record<string, unknown>) {
  return Array.isArray(data?.variables)
    ? data.variables.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === 'object' && !Array.isArray(item),
      )
    : [];
}

export function OpenClawGatewayToken({
  connectionId,
  serviceId,
  csrf,
  environment,
  loading,
  failed,
  canReveal,
  onManage,
}: {
  connectionId: string;
  serviceId: string;
  csrf?: string;
  environment?: Record<string, unknown>;
  loading: boolean;
  failed: boolean;
  canReveal: boolean;
  onManage: () => void;
}) {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const request = useRef<AbortController | undefined>(undefined);
  const variables = environmentVariables(environment);
  const field = variables.find((item) => item.name === tokenName);
  const published = Boolean(field);
  const sensitive = field?.sensitive === true;

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => {
      setToken('');
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [token]);

  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (canReveal) return;
    request.current?.abort();
    request.current = undefined;
    setToken('');
  }, [canReveal]);

  async function reveal() {
    if (!csrf || !canReveal || !sensitive || busy || token) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await apiClient.revealEnvironmentSecret(
        connectionId,
        serviceId,
        tokenName,
        csrf,
        controller.signal,
      );
      if (
        controller.signal.aborted ||
        response.item.service_id !== serviceId ||
        response.item.name !== tokenName ||
        response.item.sensitive !== true ||
        !response.item.value
      )
        throw new Error('No se recibió un Gateway Token válido.');
      setToken(response.item.value);
      setMessage('Se ocultará en 30 segundos.');
    } catch (cause) {
      if (!controller.signal.aborted) setError(tokenError(cause));
    } finally {
      if (request.current === controller) request.current = undefined;
      setBusy(false);
    }
  }

  async function copy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setMessage('Copiado.');
    } catch {
      setError('El navegador no permitió copiar el Gateway Token.');
    }
  }

  return (
    <section className="openclaw-row" aria-label="Acceso al Gateway">
      <h4>Gateway Token</h4>
      <div className="openclaw-row-value">
        {loading ? (
          <p role="status">Consultando…</p>
        ) : failed ? (
          <p role="status">No se pudo consultar.</p>
        ) : !published ? (
          <p role="status">Aún no disponible.</p>
        ) : !sensitive ? (
          <p role="status">Este campo no se puede recuperar.</p>
        ) : (
          <>
            {token ? (
              <>
                <input aria-label="Gateway Token de OpenClaw" value={token} readOnly />
                <button
                  className="openclaw-icon"
                  type="button"
                  aria-label="Ocultar Gateway Token"
                  onClick={() => {
                    setToken('');
                    setMessage('');
                  }}
                >
                  <EyeOff size={16} />
                </button>
                <button
                  className="openclaw-icon"
                  type="button"
                  aria-label="Copiar Gateway Token"
                  onClick={() => void copy()}
                >
                  <Copy size={16} />
                </button>
              </>
            ) : (
              <>
                <span aria-hidden="true">••••••••••••</span>
                <button
                  className="openclaw-icon"
                  type="button"
                  aria-label="Mostrar Gateway Token"
                  disabled={!canReveal || busy}
                  onClick={() => void reveal()}
                >
                  <Eye size={16} />
                </button>
              </>
            )}
            <button className="openclaw-token-manage" type="button" onClick={onManage}>
              Administrar credenciales
            </button>
          </>
        )}
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </section>
  );
}
