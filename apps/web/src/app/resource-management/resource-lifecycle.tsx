import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { ShieldAlert } from 'lucide-react';
import { statusLabel } from '../format';
import { findRemoteIdentifier, remoteText } from '../provisioning/model';
import {
  useInstancePower,
  useOpenApiDocument,
  useOperation,
  useServiceInstancesForInstance,
} from '../query';
import { InstancePowerActions } from './instance-power-actions';

type ResourceLifecycleProps = {
  kind: string;
  resourceId: string;
  connectionId: string;
  instanceId: string;
  instance?: Record<string, unknown>;
  serviceId?: string;
  service?: Record<string, unknown>;
  policy?: Record<string, unknown>;
  reinstallAvailable: boolean;
  connectionAllowed: boolean;
  csrf?: string;
};

export function ResourceLifecycle({
  kind,
  resourceId,
  connectionId,
  instanceId,
  instance,
  serviceId,
  service,
  policy,
  reinstallAvailable,
  connectionAllowed,
  csrf,
}: ResourceLifecycleProps) {
  const queryClient = useQueryClient();
  const contract = useOpenApiDocument(connectionId, connectionAllowed);
  const power = useInstancePower(connectionId, instanceId, connectionAllowed && Boolean(instance));
  const related = useServiceInstancesForInstance(connectionId, instanceId, connectionAllowed);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [operationId, setOperationId] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const submitting = useRef(false);
  const operation = useOperation(connectionId, operationId, Boolean(operationId));
  const status = String(
    operation.data?.item.normalized_status ?? operation.data?.item.status ?? '',
  );
  const finished = ['succeeded', 'completed', 'success', 'failed', 'cancelled'].includes(status);
  const succeeded = ['succeeded', 'completed', 'success'].includes(status);
  const instanceState = String(instance?.normalized_status ?? instance?.status ?? '');
  const instanceName = remoteText(instance, ['name', 'display_name'], '');
  const associated = related.data ?? [];
  const applications = associated.filter((item) => item.status !== 'deleted');
  const hasService = Boolean(service || applications.length);
  const paths = contract.data?.document?.paths as
    Record<string, Record<string, unknown>> | undefined;
  const deletePublished = Boolean(paths?.['/v1/instances/{instance_id}']?.delete);
  const powerPublished = ['start', 'shutdown', 'reboot'].every(
    (action) => paths?.['/v1/instances/{instance_id}/power/' + action]?.post,
  );
  const reason = !connectionAllowed
    ? 'Requiere una conexión DEV validada.'
    : !csrf
      ? 'La identidad local no tiene permisos de administración.'
      : !instance || !instanceId || !instanceName
        ? 'IACP todavía no confirmó la identidad del VPS asociado.'
        : contract.isError
          ? 'No se pudo verificar el contrato de eliminación.'
          : contract.isPending
            ? 'Consultando el contrato de eliminación.'
            : !deletePublished
              ? 'El contrato no publica DELETE para este VPS.'
              : related.isError ||
                  related.isPending ||
                  (service && !applications.some((item) => item.service_id === serviceId))
                ? 'Verificando las aplicaciones asociadas antes de eliminar el VPS.'
                : instanceState === 'deleted'
                  ? 'IACP confirma que el VPS fue eliminado.'
                  : ['deleting', 'uncertain', 'destroying'].includes(instanceState) ||
                      power.data?.item.mutations_available === false
                    ? 'IACP informa una operación activa o incierta. Revisa Actividad.'
                    : power.isError
                      ? 'No se pudo confirmar el estado de energía.'
                      : power.data?.item.power_state !== 'stopped'
                        ? 'Apaga el VPS y espera la confirmación de IACP antes de eliminarlo.'
                        : undefined;

  useEffect(() => {
    if (!finished) return;
    for (const key of [
      'instance',
      'instance-power',
      'instances',
      'operations',
      'service-instances',
      'service-instances-by-instance',
      'service-detail',
      'resource-management',
    ])
      void queryClient.invalidateQueries({ queryKey: [key, connectionId] });
  }, [connectionId, finished, queryClient]);

  async function remove() {
    if (!csrf || reason || name !== instanceName || submitting.current || operationId || uncertain)
      return;
    if (
      !window.confirm(
        `¿Eliminar definitivamente el VPS ${instanceName}${hasService ? ' y todas sus aplicaciones' : ''}? Se perderán los datos del servidor.`,
      )
    )
      return;
    submitting.current = true;
    setBusy(true);
    setNotice('');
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
      setNotice(
        id
          ? 'IACP aceptó la eliminación. Consultando el resultado.'
          : 'IACP aceptó la solicitud sin identificación de operación. Consulta Actividad antes de volver a actuar.',
      );
      void queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] });
      void queryClient.invalidateQueries({ queryKey: ['operations', connectionId] });
    } catch (error) {
      const known = error instanceof ApiError && error.status >= 400 && error.status < 500;
      setUncertain(!known);
      setNotice(
        known
          ? error.code
          : 'Resultado incierto. Consulta Actividad antes de repetir la solicitud.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const search = { connection: connectionId, service: serviceId };
  return (
    <>
      <section
        className="portal-resource-help resource-lifecycle-panel"
        aria-label="Administración del recurso"
      >
        <h3>Operaciones del servidor</h3>
        {connectionAllowed && powerPublished && instanceId ? (
          <InstancePowerActions
            connectionId={connectionId}
            instanceId={instanceId}
            csrf={csrf}
            ready={['ready', 'stopped'].includes(instanceState)}
          />
        ) : (
          <p>La gestión de energía requiere una conexión y un contrato compatible.</p>
        )}
        <hr />
        <h4>Administración de aplicaciones</h4>
        {serviceId ? (
          <div className="resource-actions">
            <Link
              className="button button-small"
              to="/app/resources/$kind/$resourceId"
              params={{ kind, resourceId }}
              search={{ ...search, section: 'Application Settings' }}
            >
              Configuración de la aplicación
            </Link>
            {policy?.mode === 'managed' && (
              <Link
                className="button button-small"
                to="/app/resources/$kind/$resourceId"
                params={{ kind, resourceId }}
                search={{ ...search, section: 'Security' }}
              >
                Traspasar administración
              </Link>
            )}
          </div>
        ) : (
          <p>Selecciona una aplicación asociada para administrar su configuración.</p>
        )}
        {policy?.mode === 'self_managed' && (
          <p>
            Modalidad autoadministrada. El contrato actual permite revocar Managed de forma
            definitiva y no publica una operación de reactivación.
          </p>
        )}
      </section>
      <section
        className="portal-resource-help resource-lifecycle-panel resource-lifecycle-danger"
        aria-label="Acciones destructivas"
      >
        <h3>
          <ShieldAlert size={18} /> Acciones destructivas
        </h3>
        <h4>Reinstalar sistema operativo</h4>
        <p>
          Reemplaza el disco de arranque y elimina snapshots administrados. IACP exige un VPS sin
          aplicación y valida sus restricciones. Conserva la IP según el contrato vigente.
        </p>
        {hasService ? (
          <p>Restringida: el VPS tiene una aplicación asociada.</p>
        ) : reinstallAvailable ? (
          <Link
            className="button button-small"
            to="/app/resources/$kind/$resourceId"
            params={{ kind, resourceId }}
            search={{ ...search, section: 'OS & Software' }}
          >
            Configurar reinstalación
          </Link>
        ) : (
          <p>
            Consulta Sistema operativo y software para verificar las restricciones de la
            reinstalación.
          </p>
        )}
        <hr />
        <h4>Reinstalar o sustituir aplicación</h4>
        <p>
          IACP no publica una operación de reinstalación de aplicación ni de sustitución sobre este
          VPS. Las operaciones de recreación de contenedores y releases tienen efectos específicos y
          se administran desde la aplicación.
        </p>
        <hr />
        <h4>{hasService ? 'Eliminar aplicación y VPS' : 'Eliminar VPS'}</h4>
        <p>
          La eliminación del servicio publicada por IACP destruye también su VPS. El contrato actual
          no ofrece eliminar solo la aplicación conservando el servidor. Se perderán los discos y
          datos locales; IACP gestionará la reconciliación de DNS, VMID e IP según su política,
          incluidas las retenciones.
        </p>
        {applications.length > 0 && (
          <ul aria-label="Aplicaciones afectadas">
            {applications.map((item) => (
              <li key={String(item.service_id)}>
                {remoteText(item, ['name', 'display_name', 'application_id'])}
              </li>
            ))}
          </ul>
        )}
        <p>
          Servidor: <strong>{instanceName || 'Pendiente de identificación'}</strong>
        </p>
        {reason && <p role="status">{reason}</p>}
        <label className="resource-selector">
          Escribe el nombre del VPS para confirmar
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={Boolean(reason || busy || operationId || uncertain)}
            autoComplete="off"
          />
        </label>
        <button
          type="button"
          className="button button-danger"
          disabled={Boolean(reason || busy || operationId || uncertain || name !== instanceName)}
          onClick={() => void remove()}
        >
          {hasService ? 'Eliminar aplicación y VPS' : 'Eliminar VPS'}
        </button>
        {notice && <p role="status">{notice}</p>}
        {operationId && (
          <p aria-live="polite">
            Operación {status ? statusLabel(status) : 'pendiente'}
            {operation.isError ? ' · no se pudo consultar el resultado' : ''}.{' '}
            {succeeded
              ? instanceState === 'deleted'
                ? 'IACP completó la operación y confirma el VPS eliminado.'
                : 'IACP completó la operación. El retiro del VPS aún requiere confirmación del inventario.'
              : ''}
          </p>
        )}
        <Link
          className="button button-small"
          to="/app/resources/$kind/$resourceId"
          params={{ kind, resourceId }}
          search={{ ...search, section: 'Activity' }}
        >
          Ver actividad
        </Link>
      </section>
    </>
  );
}
