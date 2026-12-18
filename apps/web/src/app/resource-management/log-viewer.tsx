import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { parseLogEvents } from './log-events';

export function LogViewer({
  source,
  target,
  loadOnOpen = false,
  busy,
  failed,
  enabled,
  controls,
  read,
}: {
  source?: string;
  target?: string;
  loadOnOpen?: boolean;
  busy: boolean;
  failed?: boolean;
  enabled: boolean;
  controls?: ReactNode;
  read: (tail: number) => void;
}) {
  const [tail, setTail] = useState(200);
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const [raw, setRaw] = useState(false);
  const [refresh, setRefresh] = useState(false);
  const [follow, setFollow] = useState(false);
  const [notice, setNotice] = useState('');
  const viewport = useRef<HTMLDivElement>(null);
  const readRef = useRef(read);
  const initialRead = useRef(false);
  const ready = enabled && !busy && Number.isInteger(tail) && tail >= 1 && tail <= 500;
  useEffect(() => {
    readRef.current = read;
  }, [read]);
  useEffect(() => {
    if (!loadOnOpen || !ready || initialRead.current) return;
    initialRead.current = true;
    if (source === undefined && !failed) readRef.current(tail);
  }, [loadOnOpen, ready, source, failed, tail]);
  useEffect(() => {
    if (!refresh || !ready || failed) return;
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') readRef.current(tail);
      else setRefresh(false);
    }, 30_000);
    return () => window.clearTimeout(timer);
  }, [refresh, ready, tail, target, failed, source]);
  const events = useMemo(
    () => (source === undefined ? [] : parseLogEvents(source, target)),
    [source, target],
  );
  const levels = [...new Set(events.flatMap((item) => (item.level ? [item.level] : [])))];
  const visible = events.filter(
    (item) =>
      (!severity || !levels.includes(severity) || item.level === severity) &&
      (!search || item.raw.toLowerCase().includes(search.toLowerCase())),
  );
  const text = visible.map((event) => event.raw).join('\n');
  useEffect(() => {
    if (follow && viewport.current) viewport.current.scrollTop = viewport.current.scrollHeight;
  }, [follow, text, raw]);
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'iacoc-registros-redactados.log';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="managed-log-viewer" aria-label="Visor de registros">
      <header className="managed-panel-heading">
        <div>
          <h3>Visor de registros</h3>
          <p>{target ?? 'Selecciona el origen de la consulta'}</p>
        </div>
        <div className="managed-row-actions">
          <button
            type="button"
            className="button button-small"
            disabled={!ready}
            onClick={() => read(tail)}
          >
            Actualizar
          </button>
          <button
            type="button"
            className="button button-small"
            aria-pressed={refresh}
            disabled={!enabled && !refresh}
            onClick={() => setRefresh((value) => !value)}
          >
            {refresh ? 'Pausar' : 'Autoactualizar cada 30 s'}
          </button>
        </div>
      </header>
      <div className="managed-log-toolbar">
        {controls}
        <label>
          Líneas
          <input
            type="number"
            min="1"
            max="500"
            value={Number.isNaN(tail) ? '' : tail}
            onChange={(event) => setTail(event.target.valueAsNumber)}
          />
        </label>
        <label>
          Buscar en registros
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        {levels.length > 0 && (
          <label>
            Severidad
            <select
              value={levels.includes(severity) ? severity : ''}
              onChange={(event) => setSeverity(event.target.value)}
            >
              <option value="">Todas</option>
              {levels.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="managed-row-actions managed-log-tools">
        <button
          type="button"
          className="button button-small"
          aria-pressed={!raw}
          onClick={() => setRaw(false)}
        >
          Vista estructurada
        </button>
        <button
          type="button"
          className="button button-small"
          aria-pressed={raw}
          onClick={() => setRaw(true)}
        >
          Vista original
        </button>
        <button
          type="button"
          className="button button-small"
          aria-pressed={follow}
          onClick={() => setFollow((value) => !value)}
        >
          Seguir al final
        </button>
        <button
          type="button"
          className="button button-small"
          disabled={!text}
          onClick={() =>
            void navigator.clipboard.writeText(text).then(
              () => setNotice('Registros copiados.'),
              () => setNotice('No se pudo copiar.'),
            )
          }
        >
          Copiar
        </button>
        <button type="button" className="button button-small" disabled={!text} onClick={download}>
          Exportar texto redactado
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {busy && <p role="status">Consultando registros en IACP…</p>}
      {failed && <p role="alert">IACP no pudo completar la consulta de registros.</p>}
      <div
        className="managed-log-output"
        ref={viewport}
        tabIndex={0}
        aria-label="Contenido de los registros"
      >
        {!visible.length ? (
          <p>
            {source === undefined
              ? busy
                ? 'La consulta está en curso.'
                : failed
                  ? 'Puedes volver a consultar el origen seleccionado.'
                  : enabled
                    ? 'Actualiza para consultar los registros publicados por IACP.'
                    : 'Selecciona un origen disponible y autorizado para consultar registros.'
              : source === ''
                ? 'IACP devolvió una consulta sin líneas.'
                : 'No hay líneas que coincidan con la búsqueda.'}
          </p>
        ) : raw ? (
          <pre>{text}</pre>
        ) : (
          <ol>
            {visible.map((event, index) => (
              <li key={index}>
                {(event.timestamp || event.source || event.level || event.logger) && (
                  <div className="managed-log-meta">
                    {event.timestamp && <span>{event.timestamp}</span>}
                    {event.source && <span>{event.source}</span>}
                    {event.level && <strong>{event.level}</strong>}
                    {event.logger && <span>{event.logger}</span>}
                  </div>
                )}
                <pre>{event.message}</pre>
                {event.json !== undefined && (
                  <details>
                    <summary>Ver JSON</summary>
                    <pre>{JSON.stringify(event.json, null, 2)}</pre>
                  </details>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
