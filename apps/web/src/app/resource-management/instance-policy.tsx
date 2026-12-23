import { formatRemoteDate, statusLabel } from '../format';
import { Facts } from './evidence';

const restrictionLabels: Record<string, string> = {
  INSTANCE_NOT_READY: 'La instancia aún no está lista.',
  INSTANCE_NOT_RUNNING: 'El servidor debe estar encendido.',
  INSTANCE_SNAPSHOT_IN_PROGRESS: 'Hay una operación de snapshot en curso.',
  SERVICE_MANAGEMENT_NOT_GRANTED: 'Hay una aplicación administrada por su propietario.',
  INSTANCE_HAS_APPLICATION: 'La instancia tiene aplicaciones asociadas.',
  INSTANCE_PROTECTED: 'Este VPS está protegido contra reinstalación.',
};

type PolicyPurpose = 'guest' | 'reinstall';

export function InstancePolicyPanel({
  purpose,
  evidence,
  pending,
  failed,
}: {
  purpose: PolicyPurpose;
  evidence?: Record<string, unknown>;
  pending: boolean;
  failed: boolean;
}) {
  const restrictions =
    evidence?.[purpose === 'guest' ? 'guest_restrictions' : 'reinstall_restrictions'];
  const reasons = Array.isArray(restrictions)
    ? [...new Set(restrictions.filter((entry): entry is string => typeof entry === 'string'))]
    : undefined;
  return (
    <section
      className="portal-server-card"
      aria-label={purpose === 'guest' ? 'Acceso al invitado' : 'Reinstalación'}
    >
      <h3>{purpose === 'guest' ? 'Acceso al invitado' : 'Reinstalación'}</h3>
      {purpose === 'reinstall' && (
        <p>Reinstalar reemplaza la imagen del servidor y elimina los datos del disco.</p>
      )}
      {pending ? (
        <p role="status">Consultando las restricciones del servidor…</p>
      ) : failed || !reasons ? (
        <p>Restricciones sin verificar.</p>
      ) : reasons.length > 0 ? (
        <ul>
          {reasons.map((reason) => (
            <li key={reason}>{restrictionLabels[reason] ?? 'Hay una restricción adicional.'}</li>
          ))}
        </ul>
      ) : (
        <p>No hay restricciones para esta operación.</p>
      )}
      {purpose === 'guest' && evidence && (
        <Facts
          values={[
            ['Estado de energía', statusLabel(evidence.power_state)],
            [
              'Última comprobación del agente del servidor',
              formatRemoteDate(evidence.guest_agent_checked_at),
            ],
            [
              'Última respuesta del agente del servidor',
              formatRemoteDate(evidence.guest_agent_seen_at),
            ],
          ]}
        />
      )}
      {purpose === 'reinstall' && <p>Esta operación todavía no está habilitada desde el portal.</p>}
    </section>
  );
}
