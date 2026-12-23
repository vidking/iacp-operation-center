import { useEffect, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { ExternalLink, KeyRound, Link2 } from 'lucide-react';
import { useManagementRead } from '../query';

function accessLinkError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'IACP no pudo completar el acceso de OpenClaw.';
  const messages: Record<string, string> = {
    ACCESS_LINK_NOT_READY: 'El enlace todavía no está listo. Espera a que IACP termine.',
    ACCESS_LINK_EXPIRED_OR_CONSUMED: 'El enlace venció o ya se recogió. Solicita uno nuevo.',
    OPENCLAW_ACCESS_LINK_NOT_AUTHORIZED:
      'IACP no publica autorización para emitir enlaces de acceso en este servicio.',
    OPENCLAW_ACCESS_LINK_CONTRACT_UNAVAILABLE:
      'Esta conexión no publica el contrato actual de enlaces de OpenClaw.',
  };
  return messages[cause.code ?? ''] ?? 'IACP no pudo completar el acceso de OpenClaw.';
}

export function OpenClawAccessLink({
  connectionId,
  serviceId,
  csrf,
}: {
  connectionId: string;
  serviceId: string;
  csrf?: string;
}) {
  const [operationId, setOperationId] = useState('');
  const [busy, setBusy] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [url, setUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const operation = useManagementRead(
    connectionId,
    serviceId,
    'operation',
    Boolean(operationId),
    operationId,
  );
  const operationItem = operation.isError ? undefined : operation.data?.item;
  const status = String(operationItem?.status ?? '').toLowerCase();
  const ready = status === 'succeeded';
  const pending = Boolean(operationId && !ready && status !== 'failed' && !operation.isError);

  useEffect(() => {
    if (status === 'failed') setError('IACP informó que no se pudo emitir el enlace de OpenClaw.');
  }, [status]);

  useEffect(() => {
    if (operation.isError)
      setError(
        'No se pudo confirmar el resultado. IACP conserva la autoridad sobre esa operación.',
      );
  }, [operation.isError]);

  useEffect(() => {
    if (!url || !expiresAt) return;
    const delay = Date.parse(expiresAt) - Date.now();
    if (!Number.isFinite(delay) || delay <= 0) {
      setUrl('');
      setExpiresAt('');
      setOperationId('');
      setMessage('El enlace venció. Puedes solicitar uno nuevo.');
      return;
    }
    const timer = window.setTimeout(() => {
      setUrl('');
      setExpiresAt('');
      setOperationId('');
      setMessage('El enlace venció. Puedes solicitar uno nuevo.');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [expiresAt, url]);

  async function requestLink() {
    if (
      !csrf ||
      busy ||
      !window.confirm('¿Solicitar un enlace de acceso de un solo uso para OpenClaw?')
    )
      return;
    setBusy(true);
    setError('');
    setMessage('');
    setUrl('');
    setExpiresAt('');
    setOperationId('');
    try {
      const response = await apiClient.requestOpenClawAccessLink(
        connectionId,
        serviceId,
        csrf,
        crypto.randomUUID(),
      );
      setOperationId(response.item.guest_operation_id);
      setMessage('IACP está emitiendo el enlace.');
    } catch (cause) {
      setError(accessLinkError(cause));
    } finally {
      setBusy(false);
    }
  }

  async function collectLink() {
    if (!operationId || !ready || collecting) return;
    setCollecting(true);
    setError('');
    try {
      const response = await apiClient.retrieveOpenClawAccessLink(
        connectionId,
        serviceId,
        operationId,
      );
      setUrl(response.item.url);
      setExpiresAt(response.item.expires_at);
      setMessage('Enlace de un solo uso recogido. Usa el acceso antes del vencimiento mostrado.');
    } catch (cause) {
      setError(accessLinkError(cause));
    } finally {
      setCollecting(false);
    }
  }

  return (
    <section className="openclaw-access-card" aria-labelledby="openclaw-access-title">
      <div className="openclaw-access-heading">
        <div className="root-password-icon">
          <KeyRound size={18} />
        </div>
        <div>
          <h4 id="openclaw-access-title">Acceso seguro a OpenClaw</h4>
          <p>Emite un enlace de emparejamiento de un solo uso desde IACP.</p>
        </div>
      </div>
      {!csrf ? (
        <p className="openclaw-access-note">Tu sesión puede consultar, pero no solicitar acceso.</p>
      ) : !operationId || status === 'failed' ? (
        <button
          className="button button-small button-primary"
          type="button"
          onClick={() => void requestLink()}
          disabled={busy}
        >
          <Link2 size={14} /> {busy ? 'Solicitando…' : 'Generar enlace de acceso'}
        </button>
      ) : pending ? (
        <p role="status" className="openclaw-access-note">
          IACP está emitiendo el enlace…
        </p>
      ) : operation.isError ? (
        <p role="status" className="openclaw-access-note">
          No se pudo confirmar el resultado de la operación.
        </p>
      ) : ready && !url ? (
        <button
          className="button button-small button-primary"
          type="button"
          onClick={() => void collectLink()}
          disabled={collecting}
        >
          <Link2 size={14} /> {collecting ? 'Recogiendo…' : 'Recoger enlace de un solo uso'}
        </button>
      ) : url ? (
        <div className="openclaw-access-link">
          <a href={url} target="_blank" rel="noreferrer" referrerPolicy="no-referrer">
            Abrir OpenClaw <ExternalLink size={14} />
          </a>
          {expiresAt && <small>Vence: {new Date(expiresAt).toLocaleString()}</small>}
          <button
            className="button button-small button-tertiary"
            type="button"
            onClick={() => {
              setUrl('');
              setExpiresAt('');
              setOperationId('');
              setMessage('');
            }}
          >
            Ocultar enlace
          </button>
        </div>
      ) : null}
      {message && !url && (
        <p role="status" className="openclaw-access-note">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="root-password-error">
          {error}
        </p>
      )}
    </section>
  );
}
