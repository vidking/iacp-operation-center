import { ApiError, apiClient } from '@iacoc/api-client';
import { Copy, Eye, EyeOff, KeyRound, LockKeyhole } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSession } from '../query';

type RetrievedCredentials = {
  fields: Record<string, string>;
  receipt: string;
};

const credentialLabels: Record<string, string> = {
  access: 'Método de acceso',
  access_url: 'Dirección de acceso',
  web_username: 'Usuario de acceso web',
  web_password: 'Contraseña de acceso web',
  gateway_token: 'Token del Gateway',
  owner_email: 'Correo del propietario',
  owner_password: 'Contraseña del propietario',
  admin_user: 'Usuario administrador',
  admin_password: 'Contraseña administradora',
};

function storageKey(kind: 'credentials' | 'delivery', serviceId: string) {
  return `iacoc:${kind}-idempotency:${serviceId}`;
}

function attemptKey(kind: 'credentials' | 'delivery', serviceId: string) {
  try {
    const key = storageKey(kind, serviceId);
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[0-9a-f-]{36}$/iu.test(existing)) return existing;
    const created = window.crypto.randomUUID();
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return window.crypto.randomUUID();
  }
}

function removeAttemptKey(kind: 'credentials' | 'delivery', serviceId: string) {
  try {
    window.sessionStorage.removeItem(storageKey(kind, serviceId));
  } catch {
    // The UI remains usable when browser storage is disabled.
  }
}

function isSensitiveField(name: string) {
  return /password|token|secret|api[_-]?key/i.test(name);
}

function labelForField(name: string) {
  return credentialLabels[name] ?? name.replaceAll('_', ' ').replace(/^./u, (c) => c.toUpperCase());
}

export function ServiceDeliveryAction({
  connectionId,
  serviceId,
  applicationId,
  status,
  credentialsAvailable,
  credentialsRecoveryPossible,
  credentialReceiptRequired,
  administrator,
  providerPending = false,
}: {
  connectionId: string;
  serviceId: string;
  applicationId: string;
  status: string;
  credentialsAvailable: boolean | undefined;
  credentialsRecoveryPossible: boolean | undefined;
  credentialReceiptRequired: boolean | undefined;
  administrator: boolean;
  /** El agente aún no tiene proveedor de IA: solo puede conectarse antes de la entrega. */
  providerPending?: boolean;
}) {
  const session = useSession();
  const csrfToken = session.data?.csrfToken;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [notice, setNotice] = useState('');
  const [credentials, setCredentials] = useState<RetrievedCredentials | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [savedByUser, setSavedByUser] = useState(false);

  const delivered = status === 'delivered';
  if (!delivered && status !== 'awaiting_customer') return null;

  const retrievalKeyPresent = (() => {
    try {
      return Boolean(window.sessionStorage.getItem(storageKey('credentials', serviceId)));
    } catch {
      return false;
    }
  })();
  const canRetrieve = credentialsAvailable === true;
  const canRecover = credentialsRecoveryPossible === true && retrievalKeyPresent;
  const noRecoveryReason = delivered
    ? 'Las credenciales de esta entrega no se guardaron. Cámbialas en Variables y secretos.'
    : credentialReceiptRequired
      ? 'Las credenciales ya no se pueden recuperar en esta pestaña.'
      : 'Las credenciales todavía no están listas.';

  async function retrieve() {
    if (!administrator || !csrfToken || busy || accepted || (!canRetrieve && !canRecover)) return;
    setBusy(true);
    setNotice('');
    try {
      // Only this non-secret request key is retained in sessionStorage so a lost response
      // can be recovered with the same IACP idempotency key during its recovery window.
      const key = attemptKey('credentials', serviceId);
      const response = await apiClient.retrieveServiceCredentials(
        connectionId,
        serviceId,
        csrfToken,
        key,
      );
      setCredentials({ fields: response.item.fields, receipt: response.item.receipt });
      setRevealed({});
      setSavedByUser(false);
      setNotice(
        delivered
          ? 'Estas son tus credenciales vigentes. Puedes consultarlas cuando quieras.'
          : 'Guarda estas credenciales de forma segura antes de completar la entrega.',
      );
      await queryClient.invalidateQueries({
        queryKey: ['service-detail', connectionId, serviceId],
      });
      await queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
    } catch (cause) {
      setNotice(
        cause instanceof ApiError
          ? `No se pudieron obtener las credenciales (${cause.code}).`
          : 'No se confirmó la consulta. Puedes repetirla en unos minutos.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function deliver() {
    if (!administrator || !csrfToken || !credentials || !savedByUser || busy || accepted) return;
    if (!window.confirm('¿Completar la entrega? Se retirará el acceso temporal de instalación.'))
      return;
    setBusy(true);
    setNotice('');
    try {
      const key = attemptKey('delivery', serviceId);
      const response = await apiClient.deliverService(
        connectionId,
        serviceId,
        csrfToken,
        credentials.receipt,
        key,
      );
      setAccepted(true);
      setCredentials(null);
      setRevealed({});
      removeAttemptKey('credentials', serviceId);
      removeAttemptKey('delivery', serviceId);
      setNotice(
        response.status === 202
          ? 'Entrega aceptada. El estado cambiará en breve.'
          : 'Comprueba el estado del servicio.',
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, serviceId] }),
        queryClient.invalidateQueries({
          queryKey: ['service-provisioning', connectionId, serviceId],
        }),
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
      ]);
    } catch (cause) {
      const definitivelyRejected =
        cause instanceof ApiError && cause.status >= 400 && cause.status < 500;
      setAccepted(!definitivelyRejected);
      setCredentials(null);
      setRevealed({});
      setNotice(
        definitivelyRejected
          ? `No se aceptó la entrega (${cause.code}). Puedes volver a intentar recuperar las credenciales.`
          : 'No se confirmó la entrega. Actualiza el estado del servicio.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice('Valor copiado. Retíralo del portapapeles cuando termines.');
    } catch {
      setNotice(
        'El navegador no permitió copiar el valor; puedes mostrarlo para copiarlo manualmente.',
      );
    }
  }

  return (
    <section
      className="detail-section service-owner-operations"
      id="credenciales-entrega"
      aria-label={delivered ? 'Credenciales de acceso' : 'Credenciales y entrega'}
    >
      <div className="detail-section-heading">
        <span className="eyebrow">ACCESO AL PRODUCTO</span>
        <strong>{delivered ? 'Credenciales de acceso' : 'Credenciales y entrega'}</strong>
      </div>
      <p className="muted-copy">
        Son las credenciales de la aplicación, distintas de las del VPS y del proveedor de IA.
      </p>
      {!administrator ? (
        <p className="muted-copy">Se requiere el rol Administrador para consultar credenciales.</p>
      ) : null}
      {!credentials && !accepted ? (
        <div className="service-credential-retrieval">
          <button
            className="button button-primary"
            type="button"
            disabled={!administrator || !csrfToken || busy || (!canRetrieve && !canRecover)}
            onClick={() => void retrieve()}
          >
            <KeyRound size={16} />
            {busy
              ? 'Consultando…'
              : canRecover
                ? 'Recuperar credenciales'
                : 'Consultar credenciales'}
          </button>
          {!canRetrieve && !canRecover ? <p className="muted-copy">{noRecoveryReason}</p> : null}
          {credentialsRecoveryPossible && !retrievalKeyPresent && !canRetrieve ? (
            <p className="form-error" role="status">
              Esta pestaña ya no puede recuperar las credenciales anteriores.
            </p>
          ) : null}
        </div>
      ) : null}
      {credentials ? (
        <div
          className="service-credential-receipt"
          role="region"
          aria-label="Credenciales recibidas"
        >
          <div className="service-credential-receipt-heading">
            <LockKeyhole size={17} />
            <div>
              <strong>
                {applicationId === 'hermes' || applicationId === 'openclaw'
                  ? 'Acceso a la aplicación y agente'
                  : 'Acceso de propietario'}
              </strong>
              <small>
                Este recibo se conserva únicamente en memoria mientras esta vista permanezca
                abierta.
              </small>
            </div>
            <button
              className="button button-tertiary button-small"
              type="button"
              onClick={() => {
                setCredentials(null);
                setRevealed({});
                setSavedByUser(false);
              }}
            >
              Ocultar
            </button>
          </div>
          <div className="service-credential-fields">
            {Object.entries(credentials.fields).map(([name, value]) => {
              const sensitive = isSensitiveField(name);
              const show = !sensitive || revealed[name] === true;
              return (
                <div className="service-credential-field" key={name}>
                  <span>{labelForField(name)}</span>
                  {name === 'access_url' && value.startsWith('https://') ? (
                    <a href={value} target="_blank" rel="noreferrer">
                      {value}
                    </a>
                  ) : (
                    <code>{show ? value : '•'.repeat(Math.min(value.length, 16))}</code>
                  )}
                  {sensitive ? (
                    <button
                      className="button button-tertiary button-small"
                      type="button"
                      aria-label={`${show ? 'Ocultar' : 'Mostrar'} ${labelForField(name)}`}
                      onClick={() =>
                        setRevealed((current) => ({ ...current, [name]: !current[name] }))
                      }
                    >
                      {show ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  ) : null}
                  <button
                    className="button button-tertiary button-small"
                    type="button"
                    aria-label={`Copiar ${labelForField(name)}`}
                    onClick={() => void copyValue(value)}
                  >
                    <Copy size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          {!delivered && (
            <>
              {providerPending && (
                <p className="form-warning" role="status">
                  Conecta tu proveedor de IA antes de completar la entrega. Después solo podrás
                  hacerlo desde el panel o la terminal del agente.
                </p>
              )}
              <label className="service-credential-saved">
                <input
                  type="checkbox"
                  checked={savedByUser}
                  onChange={(event) => setSavedByUser(event.target.checked)}
                />
                Guardé estas credenciales en un lugar seguro.
              </label>
              <button
                className="button button-primary"
                type="button"
                disabled={!administrator || !csrfToken || !savedByUser || busy || accepted}
                onClick={() => void deliver()}
              >
                {busy ? 'Enviando…' : 'Completar entrega al propietario'}
              </button>
            </>
          )}
        </div>
      ) : null}
      {notice ? <p role="status">{notice}</p> : null}
      {accepted ? (
        <button
          className="button button-small"
          type="button"
          onClick={() => {
            void queryClient.invalidateQueries({
              queryKey: ['service-detail', connectionId, serviceId],
            });
            void queryClient.invalidateQueries({
              queryKey: ['service-provisioning', connectionId, serviceId],
            });
            void queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
          }}
        >
          Actualizar
        </button>
      ) : null}
    </section>
  );
}
