import { formatRemoteDate } from '../format';
import { records } from './evidence-model';

export function RuntimeUsage({
  inventory,
  observedAt,
  failed,
}: {
  inventory?: Record<string, unknown>;
  observedAt?: unknown;
  failed?: boolean;
}) {
  const samples = records(inventory?.usage);
  const age = typeof observedAt === 'string' ? Date.now() - Date.parse(observedAt) : NaN;
  return (
    <section aria-label="Uso actual de contenedores">
      <h3>Uso actual de contenedores</h3>
      {failed ? (
        <p role="status">No se pudo consultar la observación de Docker.</p>
      ) : samples.length === 0 ? (
        <p>IACP no publicó muestras de uso para esta observación.</p>
      ) : (
        <>
          <p>
            Observado {formatRemoteDate(observedAt)}
            {age > 15 * 60 * 1000 ? ' · observación desactualizada' : ''}
          </p>
          <div
            className="resource-table-scroll resource-runtime-table"
            role="region"
            aria-label="Desplazar uso de contenedores"
            tabIndex={0}
          >
            <table className="resource-table">
              <thead>
                <tr>
                  {['Contenedor', 'CPU', 'Memoria', 'Red', 'Disco'].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {samples.map((sample) => (
                  <tr key={String(sample.name)}>
                    {['name', 'cpu', 'memory', 'network', 'disk'].map((key) => (
                      <td key={key}>
                        {typeof sample[key] === 'string' || typeof sample[key] === 'number'
                          ? String(sample[key])
                          : 'Desconocido'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
