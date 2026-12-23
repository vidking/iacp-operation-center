import { EvidenceState } from '../components';
import { managementUnavailableMessage } from './management-policy';

export function ManagementAvailabilityNotice({
  reason,
  mode,
  title,
}: {
  reason?: unknown;
  mode?: unknown;
  title?: string;
}) {
  const code = typeof reason === 'string' && /^[A-Z][A-Z0-9_]+$/.test(reason) ? reason : undefined;
  const heading =
    title ??
    (mode === 'self_managed' || reason === 'SERVICE_NOT_MANAGED'
      ? 'Servicio autoadministrado'
      : reason === 'SERVICE_OPERATION_ACTIVE' || reason === 'INSTANCE_NOT_RUNNING'
        ? 'Administración pausada temporalmente'
        : 'Capacidad no disponible');
  return (
    <>
      <EvidenceState
        title={heading}
        reason={managementUnavailableMessage(reason, mode)}
        tone="warning"
      />
      {code && (
        <details className="resource-diagnostic-details">
          <summary>Detalles de la operación</summary>
          <code>{code}</code>
        </details>
      )}
    </>
  );
}
