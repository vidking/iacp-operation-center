import { KeyRound, Plus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { useInstanceMaintenance } from '../query';
import { records } from './evidence-model';

const publicKeyPattern = /^(ssh|ecdsa|sk)-\S+\s+\S+/;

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
  const [adding, setAdding] = useState(false);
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
      setAdding(false);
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

  const keys = data ? records(data.keys) : [];
  const canAdd = Boolean(csrf && capabilities?.add === true);
  const canRemove = Boolean(csrf && capabilities?.remove === true);
  const invalid = publicKey !== '' && !publicKeyPattern.test(publicKey.trim());

  return (
    <section className="ssh-keys-page" aria-label="Claves SSH de root">
      <header className="ssh-keys-header">
        <p>Entra a tu servidor como root sin contraseña. Solo se guarda la clave pública.</p>
        {canAdd && (
          <button
            type="button"
            className="button button-primary"
            disabled={busy || listing.isFetching}
            aria-expanded={adding}
            onClick={() => setAdding((value) => !value)}
          >
            <Plus size={16} aria-hidden="true" /> Agregar clave SSH
          </button>
        )}
      </header>
      {adding && canAdd && (
        <form
          className="ssh-key-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!invalid) void change();
          }}
        >
          <label>
            Clave pública SSH
            <textarea
              rows={4}
              value={publicKey}
              onChange={(event) => setPublicKey(event.target.value.replace(/[\r\n]+/g, ''))}
              placeholder="ssh-ed25519 AAAA… usuario@equipo"
              minLength={40}
              maxLength={2000}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid}
              required
            />
          </label>
          {invalid && (
            <p role="alert">Pega la clave pública completa (empieza por ssh- o ecdsa-).</p>
          )}
          <div className="ssh-key-form-actions">
            <button type="button" className="button" onClick={() => setAdding(false)}>
              Cancelar
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={busy || listing.isFetching || invalid}
            >
              Autorizar clave
            </button>
          </div>
        </form>
      )}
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
                  ? 'No se encontró el VPS o su servicio.'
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
                Tú administras este servicio. Concede la administración para gestionar sus claves
                desde el portal. Las claves privadas nunca se solicitan.
              </p>
            )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {listing.isError && (
        <button type="button" className="button" onClick={() => void listing.refetch()}>
          Reintentar
        </button>
      )}
      {data && keys.length === 0 && (
        <div className="hp-empty">
          <span className="hp-empty-icon">
            <KeyRound size={28} aria-hidden="true" />
          </span>
          <strong>No hay claves autorizadas.</strong>
          <span>Añade una clave SSH para entrar sin contraseña.</span>
        </div>
      )}
      {keys.length > 0 && (
        <div className="resource-table-scroll">
          <table className="resource-table" aria-label="Claves autorizadas">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Tipo</th>
                <th>Huella</th>
                <th>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((key) => (
                <tr key={String(key.key_id)}>
                  <td>
                    {key.comment ? String(key.comment) : 'Sin nombre'}
                    {key.restricted === true && <small>Acceso restringido</small>}
                  </td>
                  <td>{String(key.type)}</td>
                  <td>
                    <code>{String(key.fingerprint)}</code>
                  </td>
                  <td>
                    {canRemove && key.restricted !== true && (
                      <button
                        type="button"
                        className="button button-small button-danger"
                        aria-label={'Retirar clave ' + String(key.fingerprint)}
                        disabled={busy || listing.isFetching}
                        onClick={() => void change(String(key.key_id), String(key.fingerprint))}
                      >
                        <Trash2 size={14} aria-hidden="true" /> Retirar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
