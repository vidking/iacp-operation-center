import { useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';

export type ProjectScope = {
  connectionId: string;
  resourceId: string;
  target: 'instance' | 'service';
  csrf?: string;
};

type History = {
  current_revision: number;
  revisions: { revision: number; applied_at: string | number | null }[];
};

function appliedAt(value: string | number | null) {
  if (value === null) return 'Fecha no publicada';
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CR');
}

/** Loads the registered Compose source, current or historic, into the draft editor. Reverting is
 * validating that draft and applying it over the current revision. */
export function ProjectHistory({
  project,
  scope,
  enabled,
  onLoad,
}: {
  project: string;
  scope: ProjectScope & { csrf: string };
  enabled: boolean;
  onLoad: (compose: string, revision?: number) => void;
}) {
  const [history, setHistory] = useState<History>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function request(input: { revision?: number; history?: true }) {
    setBusy(true);
    setError('');
    try {
      const { item } = await apiClient.dockerProjectDefinition<History & { compose: string }>(
        scope.connectionId,
        scope.resourceId,
        scope.target,
        { project, ...input },
        scope.csrf,
      );
      if (input.history) setHistory(item);
      else onLoad(item.compose, input.revision);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? `IACP no entregó la definición (${cause.code}).`
          : 'No se pudo consultar la definición del proyecto.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="docker-project-history" aria-label="Definición y revisiones">
      <div className="resource-actions">
        <button
          type="button"
          className="button button-small"
          disabled={!enabled || busy}
          onClick={() => void request({})}
        >
          Editar definición actual
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={busy}
          onClick={() => void request({ history: true })}
        >
          Ver historial de revisiones
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {history &&
        (history.revisions.length === 0 ? (
          <p>IACP no publica revisiones anteriores de este proyecto.</p>
        ) : (
          <ul className="resource-activity">
            {history.revisions.map((entry) => (
              <li key={entry.revision}>
                <strong>Revisión {entry.revision}</strong> · {appliedAt(entry.applied_at)}
                {entry.revision === history.current_revision ? (
                  ' · Vigente'
                ) : (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={!enabled || busy}
                    onClick={() => void request({ revision: entry.revision })}
                  >
                    Cargar revisión {entry.revision}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
