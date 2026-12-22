import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { type ManagementRun } from './evidence-model';

type RemovalImpact = Record<string, unknown>;

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function unavailableText(reason: unknown) {
  const labels: Record<string, string> = {
    SERVICE_MANAGEMENT_NOT_GRANTED:
      'IACP no concedió el permiso de ciclo de vida para esta aplicación.',
    SERVICE_OPERATION_ACTIVE: 'IACP está atendiendo otra operación de esta aplicación.',
    SERVICE_NOT_READY: 'La aplicación todavía no está lista para eliminarse.',
    INSTANCE_HAS_APPLICATION: 'IACP informa que la instancia aún tiene una aplicación asociada.',
  };
  const code = text(reason);
  return (
    (code && labels[code]) ||
    (code && !/^[A-Z][A-Z0-9_]+$/.test(code) ? code : undefined) ||
    'IACP no permite eliminar esta aplicación en el estado actual.'
  );
}

export function ApplicationRemovalPanel({
  serviceId,
  applicationName,
  impact,
  loading,
  failed,
  supported,
  permissionGranted,
  isAdministrator,
  busy,
  operation,
  run,
}: {
  serviceId: string;
  applicationName: string;
  impact?: RemovalImpact;
  loading: boolean;
  failed: boolean;
  supported: boolean;
  permissionGranted: boolean;
  isAdministrator: boolean;
  busy: boolean;
  operation?: Record<string, unknown>;
  run: ManagementRun;
}) {
  const [confirmation, setConfirmation] = useState('');
  const options = record(record(impact?.options).delete_data);
  const deleteDataDefault = options.default !== false;
  const [deleteData, setDeleteData] = useState<boolean | undefined>();
  const selectedDeleteData = deleteData ?? deleteDataDefault;
  const impactDetails = record(impact?.impact);
  const domainDetails = record(impactDetails.domain);
  const operationResult = record(operation?.result);
  const confirmed = confirmation.trim() === applicationName;
  const available = impact?.available === true;
  const canSubmit = Boolean(
    supported && permissionGranted && isAdministrator && available && confirmed && !busy,
  );
  const operationStatus = text(operation?.status);
  const inProgress = ['queued', 'running'].includes(String(operationStatus));
  const terminal = ['succeeded', 'failed'].includes(String(operationStatus));
  const remove = async () => {
    if (!canSubmit) return;
    if (
      !window.confirm(
        `Se eliminará la aplicación ${applicationName}. El VPS, su disco, IP, acceso SSH y snapshots se conservarán según el impacto publicado por IACP. ¿Continuar?`,
      )
    )
      return;
    await run('removeApplication', {
      confirm_service_id: serviceId,
      delete_data: selectedDeleteData,
    });
  };

  return (
    <section className="application-removal-panel" aria-labelledby="application-removal-title">
      <header>
        <div>
          <span className="eyebrow">CICLO DE VIDA</span>
          <h3 id="application-removal-title">Eliminar aplicación</h3>
        </div>
        <span className="state-chip state-warn">Acción destructiva</span>
      </header>
      <p>
        Elimina el servicio de aplicación. Esta operación no elimina la KVM asociada; IACP conserva
        el VPS y los recursos de infraestructura que enumera en el impacto.
      </p>

      {loading ? <p role="status">Consultando el impacto efectivo en IACP…</p> : null}
      {failed ? (
        <p role="alert">
          No fue posible verificar el alcance de eliminación. No se enviará la acción.
        </p>
      ) : null}
      {!supported ? (
        <p role="status">
          La conexión no publica un contrato de eliminación de aplicaciones compatible.
        </p>
      ) : null}
      {supported && !permissionGranted ? (
        <p role="status">
          IACP no concedió el permiso `application-lifecycle` para esta aplicación.
        </p>
      ) : null}
      {supported && permissionGranted && impact && !available ? (
        <p role="status">{unavailableText(impact.unavailable_reason)}</p>
      ) : null}

      {impact ? (
        <div className="application-removal-impact">
          <div className="application-removal-warning">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>{applicationName}</strong> · IACP indica que la KVM no se destruye.
            </span>
          </div>
          {[
            ['Se eliminará', strings(impactDetails.removed)],
            ['Proyectos afectados', strings(impactDetails.removed_projects)],
            ['Se conservará', strings(impactDetails.preserved)],
          ].map(([title, items]) =>
            Array.isArray(items) && items.length ? (
              <div key={String(title)}>
                <strong>{String(title)}</strong>
                <ul>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          {text(domainDetails.effect) ? (
            <p>
              Dominio {text(domainDetails.fqdn) ?? 'publicado'}: {text(domainDetails.effect)}.
              {typeof impactDetails.external_domains_retired === 'number'
                ? ` Dominios externos que se retirarán: ${impactDetails.external_domains_retired}.`
                : ''}
            </p>
          ) : null}
          {text(impactDetails.after) ? <p>{text(impactDetails.after)}</p> : null}
        </div>
      ) : null}

      {available ? (
        <fieldset className="application-removal-data-choice">
          <legend>Datos persistentes de la aplicación</legend>
          <label>
            <input
              type="radio"
              name={`delete-app-data-${serviceId}`}
              checked={selectedDeleteData}
              onChange={() => setDeleteData(true)}
            />
            Eliminar datos de la aplicación
            <small>
              {text(options.when_true) ??
                'IACP eliminará los datos administrados junto con el servicio.'}
            </small>
          </label>
          <label>
            <input
              type="radio"
              name={`delete-app-data-${serviceId}`}
              checked={!selectedDeleteData}
              onChange={() => setDeleteData(false)}
            />
            Conservar datos
            <small>
              {text(options.when_false) ??
                'IACP conservará los datos, sin asociarlos a una futura instalación.'}
            </small>
          </label>
        </fieldset>
      ) : null}

      {available ? (
        <label className="application-removal-confirm">
          Escribe <strong>{applicationName}</strong> para confirmar
          <input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            autoComplete="off"
          />
        </label>
      ) : null}
      {!isAdministrator && <p role="status">La eliminación requiere el rol Administrador local.</p>}
      <button
        className="button button-danger"
        type="button"
        disabled={!canSubmit}
        onClick={() => void remove()}
      >
        <Trash2 size={16} aria-hidden="true" /> Eliminar aplicación
      </button>
      {inProgress ? (
        <p role="status">
          IACP está procesando la eliminación. El estado se actualizará automáticamente.
        </p>
      ) : null}
      {terminal ? (
        <p role={operationStatus === 'failed' ? 'alert' : 'status'}>
          Estado de eliminación: {operationStatus === 'succeeded' ? 'completada' : 'fallida'}.
        </p>
      ) : null}
      {terminal ? (
        <details className="application-removal-diagnostics">
          <summary>Detalles confirmados por IACP</summary>
          <dl>
            <div>
              <dt>Operación</dt>
              <dd>{text(operation?.action) ?? 'application_remove'}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd>{operationStatus}</dd>
            </div>
            {typeof operationResult.vm_preserved === 'boolean' ? (
              <div>
                <dt>VPS conservado</dt>
                <dd>{operationResult.vm_preserved ? 'Sí' : 'No'}</dd>
              </div>
            ) : null}
            {text(operation?.error) ? (
              <div>
                <dt>Código</dt>
                <dd>{text(operation?.error)}</dd>
              </div>
            ) : null}
          </dl>
        </details>
      ) : null}
    </section>
  );
}
