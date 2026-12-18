import { Link } from '@tanstack/react-router';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';

type ResourceLifecycleProps = {
  kind: string;
  resourceId: string;
  connectionId: string;
  serviceId?: string;
  service?: Record<string, unknown>;
  policy?: Record<string, unknown>;
};

export function ResourceLifecycle({
  kind,
  resourceId,
  connectionId,
  serviceId,
  service,
  policy,
}: ResourceLifecycleProps) {
  const hasApplication = Boolean(serviceId && service);
  const mode = policy?.mode;
  const search = { connection: connectionId, service: serviceId };

  return (
    <section
      className="portal-resource-help resource-lifecycle-panel"
      aria-label="Administración del recurso"
    >
      <span className="eyebrow">VPS Y APLICACIONES</span>
      <h3>Administración del recurso</h3>
      <p>
        Las acciones del servidor están en la barra superior de este workspace. La eliminación, el
        encendido y el reinicio se gobiernan por el estado publicado y los permisos efectivos de
        IACP.
      </p>

      <div className="resource-lifecycle-destinations">
        <Link
          className="resource-lifecycle-destination"
          to="/app/resources/$kind/$resourceId"
          params={{ kind, resourceId }}
          search={{ ...search, section: 'OS & Software' }}
        >
          <span>
            <strong>Sistema operativo y software</strong>
            <small>Imágenes, aplicaciones instaladas y operaciones compatibles.</small>
          </span>
          <ArrowUpRight size={17} />
        </Link>

        {hasApplication ? (
          <Link
            className="resource-lifecycle-destination"
            to="/app/resources/$kind/$resourceId"
            params={{ kind, resourceId }}
            search={{ ...search, section: 'Application Settings' }}
          >
            <span>
              <strong>
                Administrar {String(service?.display_name ?? service?.name ?? 'aplicación')}
              </strong>
              <small>Configuración y capacidades publicadas para este servicio.</small>
            </span>
            <ArrowUpRight size={17} />
          </Link>
        ) : (
          <p>IACP no publica una aplicación asociada confirmada para este VPS.</p>
        )}

        {mode === 'managed' && hasApplication ? (
          <Link
            className="resource-lifecycle-destination"
            to="/app/resources/$kind/$resourceId"
            params={{ kind, resourceId }}
            search={{ ...search, section: 'Security' }}
          >
            <span>
              <strong>Traspasar a administración propia</strong>
              <small>El cambio depende de la autorización y la política publicada por IACP.</small>
            </span>
            <ShieldCheck size={17} />
          </Link>
        ) : mode === 'self_managed' ? (
          <p>
            Esta aplicación es autoadministrada. IACP no publica reactivación de Managed para este
            recurso.
          </p>
        ) : null}
      </div>
    </section>
  );
}
