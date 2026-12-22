import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Power, PowerOff, RefreshCw, Trash2 } from 'lucide-react';
import { DetailModal } from '../components';
import { InstanceConsole } from './instance-console';
import { statusLabel } from '../format';
import { findRemoteIdentifier, remoteText } from '../provisioning/model';
import {
  useInstance,
  useInstancePower,
  useManagementRead,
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
  // The console contract authorizes the host via its active application, when present.
  const consoleServices = (related.isError ? [] : (related.data ?? [])).filter(
    (item) => !['deleted', 'cancelled'].includes(String(item.status ?? '').toLowerCase()),
  );
  const consoleServiceId =
    consoleServices.length === 1 && typeof consoleServices[0]?.service_id === 'string'
      ? consoleServices[0].service_id
      : '';
  const consolePolicy = useManagementRead(
    connectionId,
    consoleServiceId,
    'management',
    connectionAllowed && Boolean(csrf && consoleServiceId),
  );
  const [operationId, setOperationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState('');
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
  const consolePublished = Boolean(paths?.['/v1/instances/{instance_id}/console-sessions']?.post);
  const powerPublished = (action: (typeof powerActions)[number]['name']) =>
    Boolean(paths?.[`/v1/instances/{instance_id}/power/${action}`]?.post);
  const operationPending = Boolean(operationId && !settled && !operation.isError);
  const resultUncertain = uncertain || Boolean(operationId && operation.isError);
  const actionPending = busy || operationPending || resultUncertain || powerBlocked;
  const remoteAction = String(operation.data?.item.action ?? '').toLowerCase();
  const operationActionLabel =
    pendingAction ||
    ({
      start: 'Encendido',
      shutdown: 'Apagado',
      reboot: 'Reinicio',
      destroy: 'Eliminación del VPS',
    }[remoteAction] ??
      'Operación del VPS');

  useEffect(() => {
    if (!settled) return;
    setPendingAction('');
    setUncertain(false);
    setNotice(
      operationStatus === 'failed'
        ? 'IACP informó que la operación no se completó. Revisa el detalle y el estado actual del VPS.'
        : 'IACP confirmó el resultado de la operación. El estado del VPS se actualizó.',
    );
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
  }, [connectionId, operationStatus, queryClient, settled]);

  useEffect(() => {
    if (operationId && operation.isError) {
      setPendingAction('');
      setUncertain(true);
    }
  }, [operation.isError, operationId]);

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
  let terminalReason = permissionReason ?? contractReason;
  if (!terminalReason) {
    const policy = consolePolicy.isError ? undefined : consolePolicy.data?.item;
    if (!consolePublished)
      terminalReason = 'IACP no publica sesiones de consola compatibles para esta conexión.';
    else if (!lifecycleReady)
      terminalReason = 'IACP todavía no confirma que el VPS esté listo para abrir una consola.';
    else if (power.isPending)
      terminalReason = 'Consultando el estado de energía publicado por IACP.';
    else if (power.isError) terminalReason = 'No se pudo verificar el estado del VPS.';
    else if (powerState !== 'running')
      terminalReason = 'Enciende el VPS antes de abrir la consola web.';
    else if (related.isPending || (consoleServiceId && consolePolicy.isPending))
      terminalReason = 'Consultando el alcance de consola del VPS.';
    else if (related.isError || consoleServices.length > 1 || (consoleServices.length && !policy))
      terminalReason = 'No se pudo verificar qué servicio autoriza la consola del VPS.';
    else if (policy && policy.mode !== 'managed')
      terminalReason = 'IACP no concede administración del VPS mediante este servicio.';
    else if (policy && !Array.isArray(policy.scope))
      terminalReason = 'IACP no publicó el alcance efectivo de la consola del VPS.';
    else if (Array.isArray(policy?.scope) && !policy.scope.includes('console-vps'))
      terminalReason = 'El alcance concedido a este servicio no incluye la consola del VPS.';
  }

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
    setPendingAction(action.label);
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
      if (!id) setPendingAction('');
      void power.refetch();
    } catch (cause) {
      setPendingAction('');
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
                        : operationPending || resultUncertain
                          ? 'Hay una operación en curso o incierta. Revisa Actividad antes de continuar.'
                          : undefined;

  async function removeResource() {
    if (!csrf || deleteReason || confirmName !== resolvedName || actionPending) return;
    setBusy(true);
    setPendingAction(cleanupWithoutPower ? 'Limpieza de provisión' : 'Eliminación del VPS');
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
      if (!id) setPendingAction('');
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
      setPendingAction('');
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
            const unavailableReason =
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
            const reason =
              unavailableReason ?? (actionPending ? 'IACP está procesando otra operación.' : '');
            const reasonId = `vps-${instanceId}-${action.name}-reason`;
            return (
              <span
                className="resource-power-action"
                key={action.name}
                tabIndex={reason ? 0 : -1}
                role={reason ? 'group' : undefined}
                aria-label={reason ? `${action.label} no disponible` : undefined}
                aria-describedby={reason ? reasonId : undefined}
                title={reason || undefined}
              >
                <button
                  type="button"
                  className={`button button-small ${action.name === 'start' ? 'button-primary' : ''}`}
                  disabled={Boolean(unavailableReason || actionPending)}
                  onClick={() => void requestPower(action)}
                >
                  <Icon size={15} /> {action.label}
                </button>
                {reason ? (
                  <span className="resource-action-tooltip" role="tooltip" id={reasonId}>
                    {reason}
                  </span>
                ) : null}
              </span>
            );
          })}
          <InstanceConsole
            connectionId={connectionId}
            instanceId={instanceId}
            csrf={csrf}
            disabledReason={terminalReason}
          />
          <span
            className="resource-destructive-action"
            tabIndex={deleteReason || actionPending ? 0 : -1}
            role={deleteReason || actionPending ? 'group' : undefined}
            aria-label={deleteReason || actionPending ? 'Eliminar VPS no disponible' : undefined}
            aria-describedby={
              deleteReason || actionPending ? `vps-${instanceId}-delete-reason` : undefined
            }
            title={
              deleteReason || (actionPending ? 'IACP está procesando otra operación.' : undefined)
            }
          >
            <button
              type="button"
              className="button button-small button-danger"
              disabled={Boolean(deleteReason || actionPending)}
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 size={15} /> Eliminar VPS
            </button>
            {deleteReason || actionPending ? (
              <span
                className="resource-action-tooltip"
                role="tooltip"
                id={`vps-${instanceId}-delete-reason`}
              >
                {deleteReason || 'IACP está procesando otra operación.'}
              </span>
            ) : null}
          </span>
        </div>
        {busy || operationPending || resultUncertain ? (
          <p className="resource-action-progress" role="status" aria-live="polite">
            {busy
              ? `Enviando ${pendingAction || 'la acción'} a IACP…`
              : operationPending
                ? `IACP procesa ${operationActionLabel.toLowerCase()} · ${statusLabel(operationStatus || 'pending')}.`
                : `No se pudo confirmar el resultado de ${operationActionLabel.toLowerCase()}. Revisa Actividad antes de volver a intentarlo.`}
          </p>
        ) : null}
        {notice && !busy && !operationPending && !resultUncertain ? (
          <p className="resource-action-feedback" role="status">
            {notice}
          </p>
        ) : null}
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
