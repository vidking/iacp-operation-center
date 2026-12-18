import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError, apiClient } from '@iacoc/api-client';
import { findRemoteIdentifier } from '../provisioning/model';
import { statusLabel } from '../format';
import { useInstancePower, useOperation } from '../query';

const actions = [
  { name: 'start', label: 'Encender', required: 'stopped' },
  { name: 'shutdown', label: 'Apagar', required: 'running' },
  { name: 'reboot', label: 'Reiniciar', required: 'running' },
] as const;

export function InstancePowerActions({
  connectionId,
  instanceId,
  csrf,
  ready,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
  ready: boolean;
}) {
  const [operationId, setOperationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const queryClient = useQueryClient();
  const power = useInstancePower(connectionId, instanceId, ready);
  const operation = useOperation(connectionId, operationId, Boolean(operationId));
  const status = String(
    operation.data?.item.normalized_status ?? operation.data?.item.status ?? '',
  );
  const settled = ['completed', 'succeeded', 'success', 'ready', 'failed', 'cancelled'].includes(
    status,
  );
  const state = power.isError ? undefined : power.data?.item.power_state;
  const blocked = power.data?.item.mutations_available === false;
  useEffect(() => {
    if (settled) {
      void queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] });
      void queryClient.invalidateQueries({
        queryKey: ['instance-power', connectionId, instanceId],
      });
    }
  }, [settled, queryClient, connectionId, instanceId]);

  async function request(action: (typeof actions)[number]) {
    if (
      !csrf ||
      !ready ||
      blocked ||
      busy ||
      state !== action.required ||
      !window.confirm(`¿${action.label} la instancia ${instanceId}?`)
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      const response = await apiClient.changeInstancePower(
        connectionId,
        instanceId,
        action.name,
        csrf,
      );
      setOperationId(findRemoteIdentifier(response.result, ['operation_id', 'operationId']));
      setNotice('IACP aceptó la solicitud de energía.');
      void power.refetch();
    } catch (cause) {
      setNotice(
        cause instanceof ApiError
          ? cause.code
          : 'Respuesta incierta. Consulta Operations antes de repetir la acción.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Energía de la instancia">
      <h3>Energía de la instancia</h3>
      <p>{typeof state === 'string' ? statusLabel(state) : 'Evidencia de energía pendiente'}</p>
      {!csrf && <p>La identidad local no tiene permiso para solicitar cambios de energía.</p>}
      {!ready && (
        <p>El estado de aprovisionamiento del VPS todavía no permite operaciones de energía.</p>
      )}
      {blocked && <p>IACP ha restringido temporalmente los cambios de energía de este VPS.</p>}
      {csrf && (
        <div className="resource-actions">
          {actions.map((action) => (
            <button
              key={action.name}
              className="button button-small"
              type="button"
              disabled={
                !ready ||
                busy ||
                blocked ||
                Boolean(operationId && !settled) ||
                state !== action.required
              }
              onClick={() => void request(action)}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
      <p aria-live="polite">
        {status ? `Operación ${statusLabel(status)} · ${operationId}` : notice}
      </p>
    </section>
  );
}
