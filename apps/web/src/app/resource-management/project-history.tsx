import { useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { lineDiff, type DiffLine } from './line-diff';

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
  const [comparison, setComparison] = useState<{
    revision: number;
    compose: string;
    lines: DiffLine[];
  }>();

  function definition(input: { revision?: number; history?: true }) {
    return apiClient.dockerProjectDefinition<History & { compose: string }>(
      scope.connectionId,
      scope.resourceId,
      scope.target,
      { project, ...input },
      scope.csrf,
    );
  }

  function failed(cause: unknown) {
    setError(
      cause instanceof ApiError
        ? `IACP no entregó la definición (${cause.code}).`
        : 'No se pudo consultar la definición del proyecto.',
    );
  }

  /** Muestra qué cambiaría al restaurar: líneas vigentes que salen y de la revisión que entran. */
  async function compare(revision: number) {
    setBusy(true);
    setError('');
    setComparison(undefined);
    try {
      const [current, previous] = await Promise.all([definition({}), definition({ revision })]);
      setComparison({
        revision,
        compose: previous.item.compose,
        lines: lineDiff(current.item.compose, previous.item.compose),
      });
    } catch (cause) {
      failed(cause);
    } finally {
      setBusy(false);
    }
  }

  async function request(input: { revision?: number; history?: true }) {
    setBusy(true);
    setError('');
    try {
      const { item } = await definition(input);
      if (input.history) setHistory(item);
      else onLoad(item.compose, input.revision);
    } catch (cause) {
      failed(cause);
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
          <ul className="resource-activity" aria-label="Revisiones">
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
                {entry.revision !== history.current_revision && (
                  <button
                    type="button"
                    className="button button-small button-tertiary"
                    disabled={busy}
                    onClick={() => void compare(entry.revision)}
                  >
                    Comparar revisión {entry.revision}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ))}
      {comparison && (
        <div className="compose-diff" role="region" aria-label="Comparación de revisiones">
          <header>
            <strong>
              Vigente → revisión {comparison.revision} ·{' '}
              {comparison.lines.filter((line) => line.kind === 'added').length} líneas entran y{' '}
              {comparison.lines.filter((line) => line.kind === 'removed').length} salen
            </strong>
            <button
              type="button"
              className="button button-small"
              onClick={() => setComparison(undefined)}
            >
              Cerrar
            </button>
          </header>
          <pre>
            {comparison.lines.map((line, index) => (
              <span key={index} data-kind={line.kind}>
                {line.kind === 'added' ? '+ ' : line.kind === 'removed' ? '- ' : '  '}
                {line.text}
                {'\n'}
              </span>
            ))}
          </pre>
          <p>
            Restaurar carga la revisión como borrador. Al implementarla IACP crea una revisión
            nueva; el historial no se modifica y las variables no se archivan.
          </p>
          <button
            type="button"
            className="button button-small button-primary"
            disabled={!enabled || busy}
            onClick={() => {
              onLoad(comparison.compose, comparison.revision);
              setComparison(undefined);
            }}
          >
            Restaurar revisión {comparison.revision}
          </button>
        </div>
      )}
    </section>
  );
}
