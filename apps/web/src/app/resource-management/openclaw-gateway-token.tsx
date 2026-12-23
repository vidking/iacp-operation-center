import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Copy, Eye, EyeOff, KeyRound } from 'lucide-react';

const tokenName = 'OPENCLAW_GATEWAY_TOKEN';

function tokenError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'IACP no pudo revelar el Gateway Token.';
  if (cause.code === 'SERVICE_MANAGEMENT_NOT_GRANTED')
    return 'IACP no concedió la administración de credenciales para este servicio.';
  if (cause.code === 'ENVIRONMENT_SECRET_NOT_AUTHORIZED')
    return 'IACP no concedió el permiso para revelar este secreto.';
  return 'IACP no pudo revelar el Gateway Token.';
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
  const [visible, setVisible] = useState(false);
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
      setVisible(false);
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
    setVisible(false);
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
        throw new Error('IACP no devolvió evidencia válida del Gateway Token.');
      setToken(response.item.value);
      setMessage('Token en memoria temporal; se oculta y elimina en 30 segundos.');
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
      setMessage('Gateway Token copiado al portapapeles.');
    } catch {
      setError('El navegador no permitió copiar el Gateway Token.');
    }
  }

  return (
    <section className="openclaw-token-card" aria-label="Acceso al Gateway">
      <div className="openclaw-token-heading">
        <KeyRound size={17} aria-hidden="true" />
        <div>
          <strong>Gateway Token</strong>
          <small>{tokenName}</small>
        </div>
      </div>
      {loading ? (
        <p role="status">Consultando el estado publicado por IACP…</p>
      ) : failed ? (
        <p role="status">IACoC no pudo consultar las variables de este servicio.</p>
      ) : !published ? (
        <p role="status">IACP no publica este campo en el entorno administrado.</p>
      ) : !sensitive ? (
        <p role="status">IACP publica el campo, pero no lo clasifica como secreto recuperable.</p>
      ) : (
        <>
          {token ? (
            <div className="openclaw-token-value">
              <input
                aria-label="Gateway Token de OpenClaw"
                type={visible ? 'text' : 'password'}
                value={token}
                readOnly
                autoComplete="off"
              />
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => setVisible((current) => !current)}
                aria-label={visible ? 'Ocultar Gateway Token' : 'Mostrar Gateway Token'}
              >
                {visible ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => void copy()}
              >
                <Copy size={14} /> Copiar
              </button>
              <button
                className="button button-small button-tertiary"
                type="button"
                onClick={() => {
                  setToken('');
                  setVisible(false);
                }}
              >
                Ocultar
              </button>
            </div>
          ) : (
            <button
              className="button button-small button-tertiary"
              type="button"
              disabled={!canReveal || busy}
              onClick={() => void reveal()}
            >
              {busy ? 'Consultando…' : canReveal ? 'Consultar Gateway Token' : 'Token enmascarado'}
            </button>
          )}
          <button className="openclaw-token-manage" type="button" onClick={onManage}>
            Administrar credenciales
          </button>
        </>
      )}
      <p className="openclaw-token-note">
        El Gateway Token, la contraseña web, las claves del proveedor y las credenciales de
        dispositivos tienen usos distintos. El enlace temporal es una alternativa de acceso.
      </p>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
