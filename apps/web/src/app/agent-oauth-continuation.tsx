import { useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { formatRemoteDate } from './format';

type DeviceChallenge = {
  status: 'pending' | 'authorized' | 'expired' | 'starting' | 'unavailable';
  verification_uri?: string;
  user_code?: string;
  expires_at?: number;
};

export function AgentOAuthContinuation({
  connectionId,
  serviceId,
  applicationId,
  jobId,
  job,
  authorized,
  csrf,
  onChanged,
}: {
  connectionId: string | null;
  serviceId: string;
  applicationId: string;
  jobId: string;
  job?: Record<string, unknown>;
  authorized: boolean;
  csrf?: string;
  onChanged: () => void;
}) {
  const [challenge, setChallenge] = useState<DeviceChallenge>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const rawError =
    typeof job?.error === 'string'
      ? job.error
      : job?.error && typeof job.error === 'object'
        ? (job.error as Record<string, unknown>).code
        : job?.error_code;
  const pending =
    ['hermes', 'openclaw'].includes(applicationId) &&
    job?.service_id === serviceId &&
    job?.action === 'install' &&
    job?.status === 'blocked' &&
    rawError === 'OAUTH_LOGIN_REQUIRED';

  if (!pending) return null;

  async function readChallenge() {
    if (!connectionId || !authorized || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const response = await apiClient.apiExplorerRead(
        {
          connectionId,
          operationId: 'get_service_device_login_v1_service_jobs__job_id__device_login_get',
          pathParams: { job_id: jobId },
          queryParams: {},
        },
        csrf ?? '',
      );
      if (response.status !== 200 || !response.result || typeof response.result !== 'object') {
        setChallenge({ status: response.status === 404 ? 'expired' : 'unavailable' });
        return;
      }
      const result = response.result as Record<string, unknown>;
      const status = result.status;
      if (
        !['pending', 'authorized', 'expired', 'starting', 'unavailable'].includes(String(status))
      ) {
        setChallenge({ status: 'unavailable' });
        return;
      }
      const verificationUri = result.verification_uri;
      const safeUri =
        typeof verificationUri === 'string' &&
        (() => {
          try {
            const parsed = new URL(verificationUri);
            return parsed.protocol === 'https:' && parsed.hostname === 'auth.openai.com';
          } catch {
            return false;
          }
        })()
          ? verificationUri
          : undefined;
      setChallenge({
        status: status as DeviceChallenge['status'],
        ...(typeof result.user_code === 'string' ? { user_code: result.user_code } : {}),
        ...(typeof result.expires_at === 'number' ? { expires_at: result.expires_at } : {}),
        ...(safeUri ? { verification_uri: safeUri } : {}),
      });
    } catch (cause) {
      setChallenge(undefined);
      setError(
        cause instanceof ApiError ? cause.code : 'No se pudo consultar la autorización en IACP.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function retryAfterAuthorization() {
    if (!connectionId || !csrf || !authorized || challenge?.status !== 'authorized' || busy) return;
    if (
      !window.confirm(
        'La cuenta ya fue autorizada. ¿Reintentar el mismo trabajo de instalación en IACP?',
      )
    )
      return;
    setBusy(true);
    setError(undefined);
    try {
      await apiClient.retryServiceJob(connectionId, jobId, false, csrf);
      setChallenge(undefined);
      onChanged();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.code : 'IACP no confirmó el reintento.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="detail-section" aria-label="Continuar autorización OAuth">
      <div className="detail-section-heading">
        <span className="eyebrow">AUTENTICACIÓN</span>
        <strong>Conecta la cuenta para continuar</strong>
      </div>
      <p>
        IACP dejó este trabajo en espera de autorización del proveedor. El código es temporal y solo
        se consulta al solicitarlo.
      </p>
      {!authorized && (
        <p role="status">
          Se requieren permisos de administración publicados por IACP para continuar.
        </p>
      )}
      <button
        className="button button-small"
        type="button"
        disabled={!authorized || !csrf || busy}
        onClick={() => void readChallenge()}
      >
        {busy ? 'Consultando…' : challenge ? 'Actualizar autorización' : 'Continuar autorización'}
      </button>
      {challenge?.status === 'pending' && (
        <div className="agent-device-challenge">
          <p>Abre la página oficial de autorización y escribe el código:</p>
          <code aria-label="Código temporal de autorización">
            {challenge.user_code ?? 'Código no publicado'}
          </code>
          {challenge.verification_uri && (
            <a href={challenge.verification_uri} target="_blank" rel="noreferrer">
              Abrir página del proveedor
            </a>
          )}
          {typeof challenge.expires_at === 'number' && (
            <small>
              Vence: {formatRemoteDate(new Date(challenge.expires_at * 1000).toISOString())}
            </small>
          )}
          <p>Después de autorizar, actualiza el estado aquí.</p>
        </div>
      )}
      {challenge?.status === 'authorized' && (
        <div className="agent-device-challenge">
          <p>Cuenta autorizada por el proveedor.</p>
          <button
            className="button button-small"
            type="button"
            disabled={busy}
            onClick={() => void retryAfterAuthorization()}
          >
            Reintentar instalación
          </button>
        </div>
      )}
      {challenge && challenge.status !== 'pending' && challenge.status !== 'authorized' && (
        <p role="status">
          {challenge.status === 'expired'
            ? 'El código venció. Solicita otro código antes de continuar.'
            : challenge.status === 'starting'
              ? 'IACP está iniciando la autorización. Actualiza el estado en unos segundos.'
              : 'IACP no pudo publicar un desafío de autorización utilizable.'}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
