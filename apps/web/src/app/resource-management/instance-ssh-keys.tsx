import { KeyRound } from 'lucide-react';
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { useInstanceMaintenance } from '../query';
import { records } from './evidence-model';

export function InstanceSshKeys({
  connectionId,
  instanceId,
  csrf,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
}) {
  const queryClient = useQueryClient();
  const listing = useInstanceMaintenance(connectionId, instanceId, 'sshKeys', true);
  const [publicKey, setPublicKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const data = listing.isError ? undefined : listing.data?.item;
  const capabilities = data?.capabilities as Record<string, unknown> | undefined;

  async function change(keyId?: string, fingerprint?: string) {
    if (!csrf || submitting.current || listing.isFetching) return;
    if (
      !window.confirm(
        keyId
          ? '¿Retirar de root la clave ' + fingerprint + '? Comprueba que conservas otro acceso.'
          : '¿Autorizar esta clave pública para iniciar sesión como root?',
      )
    )
      return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.changeSshKey(
        connectionId,
        instanceId,
        keyId ? { action: 'removeSshKey', keyId } : { action: 'addSshKey', publicKey },
        csrf,
      );
      queryClient.setQueryData(
        ['instance-maintenance', connectionId, instanceId, 'sshKeys', undefined],
        response,
      );
      setPublicKey('');
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.code : 'Consulta las claves antes de repetir la acción.',
      );
      await listing.refetch();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-label="Claves SSH de root">
      <h3>Claves SSH de root</h3>
      {listing.isPending && <p role="status">Consultando claves autorizadas…</p>}
      {listing.isError && (
        <div role="alert" className="ssh-keys-denied">
          <strong>
            {listing.error instanceof ApiError &&
            listing.error.code === 'SERVICE_MANAGEMENT_NOT_GRANTED'
              ? 'La gestión de claves SSH no está autorizada para este servicio.'
              : listing.error instanceof ApiError && listing.error.status === 403
                ? 'Tu sesión no tiene permiso para consultar estas claves.'
                : listing.error instanceof ApiError && listing.error.status === 404
                  ? 'IACP no encontró esta instancia o su servicio asociado.'
                  : 'No se pudieron consultar las claves SSH.'}
          </strong>
          {listing.error instanceof ApiError && (
            <details>
              <summary>Detalles técnicos</summary>
              <code>{listing.error.code}</code>
            </details>
          )}
          {listing.error instanceof ApiError &&
            listing.error.code === 'SERVICE_MANAGEMENT_NOT_GRANTED' && (
              <p>
                El servicio figura como autoadministrado. La protección de IACP se mantiene; el
                propietario debe conceder administración antes de que IACoC pueda administrar sus
                claves. Las claves privadas nunca se solicitan.
              </p>
            )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="button button-small"
        disabled={busy || listing.isFetching}
        onClick={() => void listing.refetch()}
      >
        Actualizar claves
      </button>
      {data && (
        <>
          {records(data.keys).length === 0 && (
            <div className="hp-empty">
              <span className="hp-empty-icon">
                <KeyRound size={28} aria-hidden="true" />
              </span>
              <strong>Configura el acceso seguro a tu VPS</strong>
              <span>Añade una clave SSH para entrar sin contraseña.</span>
              <p>IACP no reporta claves autorizadas.</p>
            </div>
          )}
          <ul className="resource-activity">
            {records(data.keys).map((key) => (
              <li key={String(key.key_id)}>
                <strong>{String(key.fingerprint)}</strong> · {String(key.type)}{' '}
                {key.comment ? '· ' + String(key.comment) : ''}
                {key.restricted === true && ' · Acceso restringido'}
                {csrf && capabilities?.remove === true && (
                  <div className="resource-actions">
                    <button
                      className="button button-small button-danger"
                      disabled={busy || listing.isFetching}
                      onClick={() => void change(String(key.key_id), String(key.fingerprint))}
                    >
                      Retirar clave
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {csrf && capabilities?.add === true && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void change();
              }}
            >
              <label className="compose-editor">
                Clave pública SSH
                <input
                  value={publicKey}
                  onChange={(event) => setPublicKey(event.target.value)}
                  minLength={40}
                  maxLength={2000}
                  autoComplete="off"
                  required
                />
              </label>
              <button
                className="button button-small"
                type="submit"
                disabled={busy || listing.isFetching}
              >
                Autorizar clave
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
