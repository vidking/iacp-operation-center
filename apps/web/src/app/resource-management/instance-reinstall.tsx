import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { formatRemoteDate, statusLabel } from '../format';
import { useInstanceMaintenance } from '../query';

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
    : [];
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

const reinstallRestrictionLabels: Record<string, string> = {
  INSTANCE_NOT_READY: 'El VPS todavía no está listo para reinstalarse.',
  INSTANCE_NOT_RUNNING: 'IACP requiere que el VPS esté encendido para iniciar la reinstalación.',
  INSTANCE_SNAPSHOT_IN_PROGRESS: 'Hay un snapshot en curso; espera a que termine.',
  SERVICE_MANAGEMENT_NOT_GRANTED: 'La aplicación no está bajo administración autorizada de IACP.',
  INSTANCE_HAS_APPLICATION:
    'La reinstalación no está disponible mientras exista una aplicación asociada.',
  INSTANCE_PROTECTED: 'IACP protege este VPS y no permite reinstalarlo.',
};

function remoteError(cause: unknown): string {
  if (cause instanceof ApiError) return cause.code;
  return 'No se pudo confirmar la respuesta de IACP. La operación podría seguir en curso.';
}

export function InstanceReinstall({
  connectionId,
  instanceId,
  instanceName,
  currentImageId,
  planId,
  images,
  policy,
  policyLoading,
  policyFailed,
  capabilityAvailable,
  accessGranted,
  targetReady,
  isService,
  csrf,
}: {
  connectionId: string;
  instanceId: string;
  instanceName?: string;
  currentImageId?: string;
  planId?: string;
  images?: Record<string, unknown>[];
  policy?: Record<string, unknown>;
  policyLoading: boolean;
  policyFailed: boolean;
  capabilityAvailable: boolean;
  accessGranted: boolean;
  targetReady: boolean;
  isService: boolean;
  csrf?: string;
}) {
  const queryClient = useQueryClient();
  const [confirmName, setConfirmName] = useState('');
  const [sshPublicKey, setSshPublicKey] = useState('');
  const [imageId, setImageId] = useState('');
  const [accepted, setAccepted] = useState<Record<string, unknown>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const intent = useRef<{ signature: string; key: string } | null>(null);
  const operationId = text(accepted?.snapshot_operation_id);
  const operation = useInstanceMaintenance(
    connectionId,
    instanceId,
    'reinstallOperation',
    Boolean(operationId),
    operationId,
  );
  const result = operation.isError ? undefined : (operation.data?.item ?? accepted);
  const status = String(result?.status ?? 'unknown');
  const pending =
    status === 'queued' || status === 'running' || Boolean(operationId && operation.isError);
  const restrictions = Array.isArray(policy?.reinstall_restrictions)
    ? policy.reinstall_restrictions
    : undefined;
  const managedApplications = records(policy?.applications).filter(
    (application) => application.revoked_at == null,
  );
  const availableImages = (images ?? []).filter((image) => {
    if (image.enabled === false || image.authorized === false) return false;
    const compatiblePlans = image.compatible_plans;
    return !(
      typeof planId === 'string' &&
      Array.isArray(compatiblePlans) &&
      compatiblePlans.length > 0 &&
      !compatiblePlans.includes(planId)
    );
  });
  const policyReady = Boolean(policy && restrictions);
  const canRequest = Boolean(
    csrf &&
    accessGranted &&
    capabilityAvailable &&
    targetReady &&
    !isService &&
    policyReady &&
    restrictions?.length === 0 &&
    managedApplications.length === 0 &&
    instanceName,
  );
  const canSubmit = Boolean(
    canRequest &&
    !busy &&
    !pending &&
    confirmName === instanceName &&
    sshPublicKey.trim().length >= 40,
  );
  const unavailableReason = !capabilityAvailable
    ? 'IACP no publica una operación compatible de reinstalación para esta conexión.'
    : !accessGranted || !csrf
      ? 'Tu usuario no tiene permiso para solicitar una reinstalación.'
      : isService
        ? 'La reinstalación se solicita desde el VPS, no desde la página de una aplicación.'
        : !targetReady
          ? 'El estado actual del VPS no permite solicitar una reinstalación.'
          : policyLoading
            ? 'Consultando la elegibilidad del VPS con IACP…'
            : policyFailed || !policyReady
              ? 'No se pudo verificar la elegibilidad con IACP; por seguridad, el formulario permanece cerrado.'
              : restrictions?.length
                ? (reinstallRestrictionLabels[String(restrictions[0])] ??
                  'IACP publicó una restricción que impide reinstalar este VPS.')
                : managedApplications.length > 0
                  ? 'El VPS tiene una aplicación administrada asociada. IACP no permite reinstalar el sistema desde este recurso.'
                  : !instanceName
                    ? 'IACP no publicó el nombre necesario para confirmar la operación.'
                    : undefined;

  useEffect(() => {
    if (status !== 'succeeded' && status !== 'failed') return;
    void queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
    void queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] });
    void queryClient.invalidateQueries({
      queryKey: ['instance-maintenance', connectionId, instanceId],
    });
    void queryClient.invalidateQueries({ queryKey: ['instance-power', connectionId, instanceId] });
  }, [connectionId, instanceId, queryClient, status]);

  if (!canRequest) {
    return (
      <section
        className="instance-reinstall-panel instance-reinstall-unavailable"
        aria-labelledby="instance-reinstall-title"
      >
        <header>
          <div>
            <span className="eyebrow">SISTEMA OPERATIVO</span>
            <h3 id="instance-reinstall-title">Reinstalar sistema operativo</h3>
          </div>
          <span className="state-chip state-warn">No disponible</span>
        </header>
        <p role={policyFailed ? 'alert' : 'status'}>{unavailableReason}</p>
        {Array.isArray(restrictions) && restrictions.length > 0 && (
          <details>
            <summary>Detalles de diagnóstico</summary>
            <ul>
              {restrictions.map((restriction, index) => (
                <li key={`${String(restriction)}-${index}`}>
                  <code>{String(restriction)}</code>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    );
  }

  async function submit() {
    if (!csrf || !canSubmit || busy || !instanceName) return;
    const input = {
      confirmName,
      ...(imageId ? { imageId } : {}),
      sshPublicKey: sshPublicKey.trim(),
      confirm: true as const,
    };
    const signature = JSON.stringify(input);
    const key = intent.current?.signature === signature ? intent.current.key : crypto.randomUUID();
    intent.current = { signature, key };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await apiClient.reinstallInstance(
        connectionId,
        instanceId,
        input,
        csrf,
        key,
      );
      setAccepted(response.item);
      setSshPublicKey('');
      setNotice('Solicitud aceptada por IACP; consultando la operación y la evidencia del VPS.');
      intent.current = null;
    } catch (cause) {
      setError(remoteError(cause));
      if (cause instanceof ApiError && cause.status < 500) intent.current = null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="instance-reinstall-panel" aria-labelledby="instance-reinstall-title">
      <header>
        <div>
          <span className="eyebrow">SISTEMA OPERATIVO</span>
          <h3 id="instance-reinstall-title">Reinstalar sistema operativo</h3>
          <p>La operación reemplaza el disco de arranque y retira los snapshots de IACP.</p>
        </div>
        <span className="state-chip state-warn">Acción destructiva</span>
      </header>

      <div className="instance-reinstall-warning" role="note">
        <strong>Se borran todos los datos de esta KVM.</strong>
        <span>
          Las credenciales anteriores dejan de existir. El acceso nuevo se configura con una llave
          SSH pública.
        </span>
      </div>

      {isService ? (
        <p className="muted-copy">
          No se ofrece reinstalación desde un servicio de aplicación administrado.
        </p>
      ) : managedApplications.length > 0 ? (
        <p className="muted-copy">
          IACP publica aplicaciones asociadas; no se permite iniciar la reinstalación desde este
          contexto.
        </p>
      ) : null}
      {policyLoading && <p role="status">Consultando restricciones de reinstalación en IACP…</p>}
      {policyFailed && (
        <p className="form-error" role="alert">
          No se pudieron verificar las restricciones de reinstalación.
        </p>
      )}
      {policyReady && restrictions?.length ? (
        <ul
          className="instance-reinstall-restrictions"
          aria-label="Restricciones publicadas por IACP"
        >
          {restrictions.map((restriction) => (
            <li key={String(restriction)}>{statusLabel(restriction)}</li>
          ))}
        </ul>
      ) : null}
      {!capabilityAvailable && !policyLoading && !policyFailed ? (
        <p className="muted-copy">
          La conexión DEV no publica una pareja compatible de solicitud y seguimiento de
          reinstalación.
        </p>
      ) : null}
      {!targetReady && (
        <p className="muted-copy">La instancia no está lista para solicitar mantenimiento.</p>
      )}

      <div className="instance-reinstall-form">
        <label>
          Nombre exacto del servidor
          <input
            autoComplete="off"
            value={confirmName}
            onChange={(event) => setConfirmName(event.target.value)}
            placeholder={instanceName ?? 'Nombre no publicado'}
            disabled={!canRequest || pending || busy}
          />
        </label>
        <label>
          Imagen publicada por IACP
          <select
            value={imageId}
            onChange={(event) => setImageId(event.target.value)}
            disabled={!canRequest || pending || busy}
          >
            <option value="">Conservar la imagen actual de IACP</option>
            {availableImages.map((image) => {
              const id = text(image.image_id ?? image.id);
              if (!id) return null;
              return (
                <option key={id} value={id}>
                  {text(image.display_name ?? image.name) ?? id}
                  {text(image.version) ? ` · ${text(image.version)}` : ''}
                </option>
              );
            })}
          </select>
          <small>La compatibilidad final la valida IACP antes de reemplazar el disco.</small>
          <small>Imagen actual observada: {currentImageId || 'No publicada'}.</small>
        </label>
        <label className="instance-reinstall-key">
          Llave SSH pública para el nuevo sistema
          <textarea
            autoComplete="off"
            spellCheck={false}
            value={sshPublicKey}
            onChange={(event) => setSshPublicKey(event.target.value)}
            placeholder="ssh-ed25519 AAAA…"
            disabled={!canRequest || pending || busy}
            rows={3}
          />
          <small>
            Solo se envía la llave pública. IACoC no solicita ni persiste contraseñas root.
          </small>
        </label>
      </div>

      <div className="instance-reinstall-actions">
        <button
          type="button"
          className="button button-danger"
          disabled={!canSubmit}
          onClick={() => {
            if (
              window.confirm(
                `¿Reinstalar ${instanceName} y borrar todos sus datos? IACP eliminará snapshots y las credenciales anteriores dejarán de funcionar.`,
              )
            )
              void submit();
          }}
        >
          {busy
            ? 'Solicitando a IACP…'
            : pending
              ? 'Reinstalación en curso'
              : 'Reinstalar y borrar datos'}
        </button>
        {operationId && (
          <button
            type="button"
            className="button button-small"
            onClick={() => void operation.refetch()}
          >
            Consultar estado
          </button>
        )}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="muted-copy" role="status">
          {notice}
        </p>
      )}
      {operation.isError && (
        <p className="form-error" role="alert">
          No se pudo verificar el estado. La solicitud puede seguir ejecutándose; consulta la
          operación antes de volver a solicitarla.
        </p>
      )}
      {result && (
        <div className="instance-reinstall-result" aria-label="Resultado de reinstalación">
          <strong>
            {status === 'succeeded'
              ? 'IACP confirmó la operación'
              : status === 'failed'
                ? 'IACP reportó un fallo'
                : 'Estado de la operación'}
          </strong>
          <span>{statusLabel(status)}</span>
          <small>Creada {formatRemoteDate(result.created_at)}</small>
          {text(result.finished_at) && (
            <small>Finalizada {formatRemoteDate(text(result.finished_at))}</small>
          )}
          {text(result.error) && <small>Código publicado: {String(result.error)}</small>}
          {status === 'succeeded' && (
            <p>
              La operación terminó en IACP. El estado del nuevo sistema se actualizará cuando su
              inventario vuelva a publicarse.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
