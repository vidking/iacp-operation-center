import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Power, PowerOff, RefreshCw, TerminalSquare, Trash2 } from 'lucide-react';
import { DetailModal } from '../components';
import { statusLabel } from '../format';
import { findRemoteIdentifier, remoteText } from '../provisioning/model';
import {
  useInstance,
  useInstancePower,
  useOpenApiDocument,
  useOperation,
  useServiceInstancesForInstance,
} from '../query';

const powerActions = [
  { name: 'start', label: 'Encender', required: 'stopped', icon: Power },
  { name: 'shutdown', label: 'Apagar', required: 'running', icon: PowerOff },
  { name: 'reboot', label: 'Reiniciar', required: 'running', icon: RefreshCw },
] as const;

const settledStatuses = new Set([
  'completed',
  'succeeded',
  'success',
  'ready',
  'failed',
  'cancelled',
]);

export function InstancePowerActions({
  connectionId,
  instanceId,
  instanceName,
  instanceStatus,
  csrf,
  connectionAllowed,
  className = '',
}: {
  connectionId: string;
  instanceId: string;
  instanceName?: string;
  instanceStatus?: unknown;
  csrf?: string;
  connectionAllowed: boolean;
  className?: string;
}) {
  const queryClient = useQueryClient();
  const instance = useInstance(connectionId, instanceId, connectionAllowed, true);
  const power = useInstancePower(connectionId, instanceId, connectionAllowed);
  const contract = useOpenApiDocument(connectionId, connectionAllowed);
  const related = useServiceInstancesForInstance(connectionId, instanceId, connectionAllowed);
  const [operationId, setOperationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const operation = useOperation(connectionId, operationId, Boolean(operationId));
  const operationStatus = String(
    operation.data?.item.normalized_status ?? operation.data?.item.status ?? '',
  ).toLowerCase();
  const settled = settledStatuses.has(operationStatus);
  const instanceItem = instance.isError ? undefined : instance.data?.item;
  const resolvedName =
    instanceName || remoteText(instanceItem, ['name', 'display_name', 'instance_name'], '');
  const lifecycleStatus = String(
    instanceItem?.normalized_status ?? instanceItem?.status ?? instanceStatus ?? '',
  ).toLowerCase();
  const publishedVmid = Boolean(instanceItem && Object.hasOwn(instanceItem, 'vmid'));
  const vmid = instanceItem?.vmid;
  const logicalCleanupCandidate =
    publishedVmid && vmid === null && ['failed', 'uncertain'].includes(lifecycleStatus);
  const plannedCleanupCandidate =
    lifecycleStatus === 'planned' && typeof vmid === 'number' && Number.isInteger(vmid) && vmid > 0;
  const cleanupWithoutPower = logicalCleanupCandidate || plannedCleanupCandidate;
  const lifecycleReady = ['ready', 'stopped'].includes(lifecycleStatus);
  const powerState = power.isError ? undefined : power.data?.item.power_state;
  const powerBlocked = power.data?.item.mutations_available === false;
  const applications = (related.data ?? []).filter(
    (service) =>
      String(service.status ?? service.normalized_status ?? '').toLowerCase() !== 'deleted',
  );
  const applicationNames = applications.map((service) =>
    remoteText(service, ['display_name', 'name', 'application_id'], 'Aplicación'),
  );
  const paths = contract.data?.document?.paths as
    Record<string, Record<string, unknown>> | undefined;
  const deletePublished = Boolean(paths?.['/v1/instances/{instance_id}']?.delete);
  const powerPublished = (action: (typeof powerActions)[number]['name']) =>
    Boolean(paths?.[`/v1/instances/{instance_id}/power/${action}`]?.post);
  const operationPending = Boolean(operationId && !settled);
  const actionPending = busy || operationPending || uncertain || powerBlocked;

  useEffect(() => {
    if (!settled) return;
    for (const key of [
      'instance',
      'instance-detail',
      'instance-power',
      'instances',
      'operations',
      'service-instances',
      'service-instances-by-instance',
      'service-detail',
      'resource-management',
    ])
      void queryClient.invalidateQueries({ queryKey: [key, connectionId] });
  }, [connectionId, queryClient, settled]);

  const permissionReason = !connectionAllowed
    ? 'La conexión activa no permite operar este recurso desde el portal.'
    : !csrf
      ? 'Tu usuario puede consultar el VPS, pero no tiene permiso para solicitar cambios.'
      : undefined;
  const stateReason = !lifecycleReady
    ? 'IACP todavía no confirma que el VPS esté listo para esta operación.'
    : powerBlocked
      ? 'IACP informa que hay una operación activa o que las acciones están restringidas.'
      : power.isError
        ? 'No se pudo verificar el estado de energía en IACP.'
        : power.isPending
          ? 'Consultando el estado de energía publicado por IACP.'
          : undefined;
  const contractReason = contract.isPending
    ? 'Consultando las operaciones publicadas por IACP.'
    : contract.isError
      ? 'No se pudo verificar el contrato de ciclo de vida.'
      : undefined;

  async function requestPower(action: (typeof powerActions)[number]) {
    if (
      permissionReason ||
      stateReason ||
      contractReason ||
      !powerPublished(action.name) ||
      actionPending ||
      powerState !== action.required
    )
      return;
    if (!window.confirm(`¿${action.label} el VPS ${resolvedName || instanceId}?`)) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const response = await apiClient.changeInstancePower(
        connectionId,
        instanceId,
        action.name,
        csrf as string,
      );
      const id = findRemoteIdentifier(response.result, ['operation_id', 'operationId', 'job_id']);
      setOperationId(id);
      setUncertain(!id);
      setNotice(
        id
          ? `IACP aceptó ${action.label.toLowerCase()}. Se está verificando el resultado.`
          : 'IACP aceptó la solicitud sin publicar el identificador de operación. Revisa Actividad antes de repetirla.',
      );
      void power.refetch();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? `${cause.message}${cause.code ? ` · ${cause.code}` : ''}`
          : 'No se pudo confirmar la respuesta de IACP. Revisa Actividad antes de repetir la acción.',
      );
    } finally {
      setBusy(false);
    }
  }

  const deleteReason = permissionReason
    ? permissionReason
    : !resolvedName || !instanceId
      ? 'IACP todavía no confirmó la identidad del VPS.'
      : contractReason
        ? contractReason
        : !deletePublished
          ? 'IACP no publica la eliminación de VPS para esta conexión.'
          : related.isPending
            ? 'Comprobando las aplicaciones asociadas en IACP.'
            : related.isError
              ? 'No se pudo verificar qué aplicaciones están asociadas. Actualiza el inventario antes de continuar.'
              : !cleanupWithoutPower && !lifecycleReady
                ? 'IACP todavía no confirma que el VPS esté listo para eliminarlo.'
                : powerBlocked
                  ? 'IACP informa una operación activa o una restricción para este VPS.'
                  : !cleanupWithoutPower && power.isError
                    ? 'No se pudo verificar el estado del VPS.'
                    : !cleanupWithoutPower && power.isPending
                      ? 'Consultando el estado de energía en IACP.'
                      : !cleanupWithoutPower && powerState !== 'stopped'
                        ? 'Apaga el VPS y espera a que IACP confirme que está apagado.'
                        : operationPending || uncertain
                          ? 'Hay una operación en curso o incierta. Revisa Actividad antes de continuar.'
                          : undefined;

  async function removeResource() {
    if (!csrf || deleteReason || confirmName !== resolvedName || actionPending) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const response = await apiClient.deleteInstance(
        connectionId,
        instanceId,
        { confirm: true },
        csrf,
        crypto.randomUUID(),
      );
      const id = findRemoteIdentifier(response.result, ['operation_id', 'job_id']);
      setOperationId(id);
      setUncertain(!id);
      setDeleteOpen(false);
      setConfirmName('');
      setNotice(
        id
          ? cleanupWithoutPower
            ? 'IACP aceptó la limpieza de la provisión. Se está siguiendo el resultado y se actualizará el inventario.'
            : 'IACP aceptó la eliminación. Se está siguiendo la operación y se actualizará el inventario.'
          : 'IACP aceptó la solicitud sin identificar la operación. Revisa Actividad antes de repetirla.',
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] }),
        queryClient.invalidateQueries({ queryKey: ['instance-power', connectionId, instanceId] }),
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
        queryClient.invalidateQueries({
          queryKey: ['service-instances-by-instance', connectionId, instanceId],
        }),
      ]);
    } catch (cause) {
      const known = cause instanceof ApiError && cause.status >= 400 && cause.status < 500;
      setUncertain(!known);
      setError(
        known
          ? `${cause.message}${cause.code ? ` · ${cause.code}` : ''}`
          : 'No se pudo confirmar el resultado. Revisa Actividad antes de repetir la eliminación.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section
        className={['resource-action-bar', className].filter(Boolean).join(' ')}
        aria-label="Acciones principales del VPS"
      >
        <div className="resource-action-bar-heading">
          <div>
            <span className="eyebrow">ACCIONES DEL SERVIDOR</span>
            <strong>{resolvedName || 'VPS asociado'}</strong>
          </div>
          <span className="resource-action-state">
            {typeof powerState === 'string'
              ? `Servidor ${statusLabel(powerState).toLowerCase()}`
              : power.isPending
                ? 'Consultando estado…'
                : 'Estado de energía sin verificar'}
          </span>
        </div>
        <div className="resource-action-buttons">
          {powerActions.map((action) => {
            const Icon = action.icon;
            const reason =
              permissionReason ??
              stateReason ??
              contractReason ??
              (!powerPublished(action.name)
                ? `IACP no publica la acción ${action.label.toLowerCase()} para este VPS.`
                : powerState !== action.required
                  ? power.isPending
                    ? 'Consultando el estado de energía publicado por IACP.'
                    : action.name === 'start'
                      ? 'El VPS ya está encendido o su estado no permite iniciarlo.'
                      : 'Esta acción solo está disponible cuando el VPS está encendido.'
                  : undefined);
            return (
              <span className="resource-power-action" key={action.name}>
                <button
                  type="button"
                  className="button button-small"
                  title={reason}
                  aria-describedby={reason ? `vps-${action.name}-reason` : undefined}
                  disabled={Boolean(reason || actionPending)}
                  onClick={() => void requestPower(action)}
                >
                  <Icon size={15} /> {action.label}
                </button>
                {reason && <small id={`vps-${action.name}-reason`}>{reason}</small>}
              </span>
            );
          })}
          <span className="resource-terminal-action">
            <button
              type="button"
              className="button button-small"
              disabled
              aria-describedby="vps-terminal-reason"
              title="IACP no publica una sesión de terminal web para este VPS."
            >
              <TerminalSquare size={15} /> Terminal
            </button>
            <small id="vps-terminal-reason">
              IACP no publica sesiones de terminal web para esta instancia.
            </small>
          </span>
          <button
            type="button"
            className="button button-small button-danger"
            disabled={Boolean(deleteReason || actionPending)}
            title={deleteReason}
            aria-describedby="vps-delete-reason"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={15} /> Eliminar
          </button>
        </div>
        <p className="resource-action-reason" aria-live="polite">
          {deleteReason
            ? `Eliminar: ${deleteReason}`
            : powerBlocked
              ? 'IACP mantiene restringidas las acciones mientras exista una operación activa.'
              : ''}
        </p>
        {notice && (
          <p className="resource-action-feedback" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {operationId && (
          <details className="resource-action-operation">
            <summary>
              Operación{' '}
              {operation.isError ? 'sin confirmar' : statusLabel(operationStatus || 'pending')}
            </summary>
            <p>
              Identificador: <code>{operationId}</code>
            </p>
            {settled && operationStatus === 'succeeded' && (
              <p>
                IACP finalizó la operación. El inventario conserva la evidencia que publique el
                Control Plane.
              </p>
            )}
          </details>
        )}
        {uncertain && !operationId && (
          <p className="resource-action-feedback" role="status">
            No se repetirá automáticamente una solicitud sin identificador de operación.
          </p>
        )}
        <span className="visually-hidden" id="vps-delete-reason">
          {deleteReason ?? 'Eliminar el VPS y las aplicaciones asociadas'}
        </span>
      </section>

      <DetailModal
        open={deleteOpen}
        title={
          cleanupWithoutPower
            ? 'Limpiar provisión'
            : applications.length
              ? 'Eliminar VPS y aplicaciones'
              : 'Eliminar VPS'
        }
        subtitle="Acción destructiva administrada por IACP"
        titleId="vps-delete-dialog-title"
        onClose={() => {
          if (!busy) {
            setDeleteOpen(false);
            setConfirmName('');
          }
        }}
        className="resource-delete-confirmation"
      >
        <div className="resource-delete-impact" role="note">
          <strong>
            {cleanupWithoutPower
              ? plannedCleanupCandidate
                ? 'IACP verificará el plan vigente y limpiará sus reservas si el servidor aún no fue desplegado.'
                : 'IACP verificará la provisión fallida antes de cerrar el registro y sus reservas.'
              : applications.length
                ? 'IACP elimina conjuntamente este VPS y las aplicaciones asociadas.'
                : 'IACP elimina este VPS.'}
          </strong>
          <p>
            {cleanupWithoutPower
              ? 'El Control Plane comprobará si hay operaciones, reservas o recursos físicos pendientes. Si no puede confirmar que la limpieza es segura, rechazará la solicitud; consulta Actividad para verificar el estado final.'
              : 'El contrato actual no permite retirar solo la aplicación y conservar el servidor. Se perderán los discos y datos locales. IACP administra la reconciliación de DNS, VMID e IP según sus políticas, incluidas las retenciones de direcciones.'}
          </p>
          {applications.length > 0 && (
            <ul aria-label="Aplicaciones que se eliminarán">
              {applicationNames.map((application, index) => (
                <li key={`${application}-${index}`}>{application}</li>
              ))}
            </ul>
          )}
          <p>
            VPS: <strong>{resolvedName || 'Identidad sin confirmar'}</strong>
          </p>
        </div>
        {deleteReason && <p role="status">{deleteReason}</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <label className="resource-delete-name">
          Para confirmar, escribe el nombre del VPS
          <input
            autoComplete="off"
            value={confirmName}
            onChange={(event) => setConfirmName(event.target.value)}
            disabled={Boolean(deleteReason || busy)}
          />
        </label>
        <div className="resource-delete-actions">
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={() => {
              setDeleteOpen(false);
              setConfirmName('');
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button-danger"
            disabled={Boolean(deleteReason || busy || confirmName !== resolvedName)}
            onClick={() => void removeResource()}
          >
            {busy
              ? 'Enviando a IACP…'
              : cleanupWithoutPower
                ? 'Confirmar limpieza'
                : 'Confirmar eliminación'}
          </button>
        </div>
      </DetailModal>
    </>
  );
}
