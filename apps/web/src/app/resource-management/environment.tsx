import { useRef, useState } from 'react';
import { statusLabel } from '../format';
import { records, type ManagementRun } from './evidence';

type Change = { action: 'set' | 'remove' | 'generate'; value: string; sensitive: boolean };
const secretName = /token|secret|password|credential|private.?key|api.?key/i;
const redactedValue = /^(?:[•*]+|\[(?:oculto|redacted|masked)\]|<redacted>)$/i;
const variableName = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;

export function EnvironmentPanel({
  data,
  schema,
  run,
  enabled,
  projectName,
  operation,
}: {
  data?: Record<string, unknown>;
  schema?: Record<string, unknown>;
  run: ManagementRun;
  enabled: boolean;
  projectName?: string;
  operation?: Record<string, unknown>;
}) {
  const [draft, setDraft] = useState<Record<string, Change>>({});
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('variable');
  const [base, setBase] = useState<number>();
  const [validated, setValidated] = useState(false);
  const [waiting, setWaiting] = useState<{ revision: number; id?: string }>();
  const generation = useRef(0);
  const revision = typeof data?.revision === 'number' ? data.revision : undefined;
  const lastChange = data?.last_change as { status?: unknown } | null | undefined;
  const entries = Object.entries(draft);
  const stale = entries.length > 0 && revision !== base;
  const operationFailed = Boolean(
    waiting?.id && operation?.guest_operation_id === waiting.id && operation.status === 'failed',
  );
  const awaitingEvidence =
    waiting?.revision === revision && waiting !== undefined && !operationFailed;
  const canEdit =
    enabled && data?.available === true && revision !== undefined && !stale && !awaitingEvidence;
  const variables = records(data?.variables);
  const fields = records(schema?.fields);
  const names = [
    ...new Set(
      [...variables, ...fields]
        .flatMap((row) => (typeof row.name === 'string' ? [row.name] : []))
        .concat(Object.keys(draft)),
    ),
  ];
  const canGenerate = Boolean(
    projectName ||
    (Array.isArray(schema?.capabilities) && schema.capabilities.includes('generate')),
  );
  const editable = (name: string) => {
    const field = fields.find((item) => item.name === name);
    if (field) return field.editable === true;
    return !(
      Array.isArray(schema?.reserved) &&
      schema.reserved.some(
        (item) =>
          typeof item === 'string' &&
          (item === name ||
            (item.startsWith('*') && name.endsWith(item.slice(1))) ||
            (item.endsWith('*') && name.startsWith(item.slice(0, -1)))),
      )
    );
  };

  function stage(name: string, change?: Change) {
    if (change && (!canEdit || !editable(name))) return;
    generation.current += 1;
    setValidated(false);
    if (!entries.length) setBase(revision);
    setDraft((previous) => {
      const next = { ...previous };
      if (change) next[name] = change;
      else delete next[name];
      return next;
    });
  }

  function discard() {
    generation.current += 1;
    setDraft({});
    setValidated(false);
    setAdding(false);
  }

  const valid =
    canEdit &&
    entries.length > 0 &&
    entries.length <= 64 &&
    entries.every(
      ([name, change]) =>
        variableName.test(name) &&
        editable(name) &&
        (change.action !== 'set' ||
          (change.value.length > 0 &&
            change.value.length <= 8192 &&
            !redactedValue.test(change.value.trim()))),
    );
  async function submit(apply: boolean) {
    if (!valid || base === undefined || (apply && !projectName && !validated)) return;
    if (apply && !window.confirm('¿Aplicar el borrador y recrear los servicios afectados?')) return;
    const version = generation.current;
    let operationId: string | undefined;
    const accepted = await run(
      projectName ? 'applyProjectVariables' : apply ? 'applyEnvironment' : 'validateEnvironment',
      {
        expected_revision: base,
        ...(projectName ? { name: projectName } : {}),
        set: entries.flatMap<Record<string, unknown>>(([name, change]) =>
          change.action === 'remove'
            ? []
            : change.action === 'generate'
              ? [{ name, generate: true, sensitive: true }]
              : [{ name, value: change.value, sensitive: change.sensitive }],
        ),
        unset: entries.filter(([, change]) => change.action === 'remove').map(([name]) => name),
      },
      (id) => {
        operationId = id;
      },
    );
    if (version !== generation.current) return;
    if (apply && accepted) {
      setWaiting({ revision: base, id: operationId });
      discard();
    } else if (!apply) setValidated(accepted);
  }

  if (!data) return <p role="status">Sin evidencia de variables disponible.</p>;
  return (
    <section
      className="environment-panel managed-environment"
      aria-label={projectName ? 'Entorno del proyecto' : 'Entorno de la aplicación'}
    >
      <header className="managed-panel-heading">
        <div>
          <h3>Variables y secretos</h3>
          <p>
            {projectName
              ? 'Proyecto Compose · ' + projectName
              : 'Ámbito de la aplicación administrada'}{' '}
            ·{' '}
            {revision === 0
              ? 'Sin revisión administrada registrada'
              : revision === undefined
                ? 'Revisión sin publicar'
                : 'Revisión aplicada ' + revision}
          </p>
        </div>
        <button
          type="button"
          className="button button-small"
          disabled={!canEdit}
          onClick={() => setAdding((value) => !value)}
        >
          Agregar variable
        </button>
      </header>
      <p className="managed-env-scope-note">
        Esta vista refleja las variables declaradas y administradas por IACP en este ámbito. No
        representa todas las variables efectivas que el proceso o contenedor tenga en ejecución.
      </p>
      {adding && (
        <form
          className="managed-env-add"
          onSubmit={(event) => {
            event.preventDefault();
            const name = newName.trim();
            if (!variableName.test(name) || names.includes(name) || !editable(name)) return;
            stage(name, {
              action: 'set',
              value: '',
              sensitive: newType === 'secret' || secretName.test(name),
            });
            setNewName('');
            setAdding(false);
          }}
        >
          <label>
            Nombre
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              pattern="[A-Za-z_][A-Za-z0-9_]{0,127}"
              required
            />
          </label>
          <label>
            Tipo
            <select value={newType} onChange={(event) => setNewType(event.target.value)}>
              <option value="variable">Variable</option>
              <option value="secret">Secreto</option>
            </select>
          </label>
          <button
            className="button button-small"
            disabled={!canEdit || names.includes(newName.trim()) || !editable(newName.trim())}
          >
            Agregar al borrador
          </button>
        </form>
      )}
      {data.available !== true && (
        <p role="status">
          IACP restringe los cambios
          {typeof data.unavailable_reason === 'string' ? ' · ' + data.unavailable_reason : ''}.
        </p>
      )}
      {stale && (
        <p role="alert">
          La revisión remota cambió. Descarta el borrador y revisa los valores publicados.
        </p>
      )}
      {awaitingEvidence && (
        <p role="status">Solicitud aceptada. IACP todavía publica la revisión anterior.</p>
      )}
      {typeof lastChange?.status === 'string' && (
        <p>Última operación de entorno publicada · {statusLabel(lastChange.status)}</p>
      )}
      {operationFailed && (
        <p role="alert">IACP reportó un fallo. Revisa la revisión aplicada antes de reintentar.</p>
      )}
      {variables.length === 0 && (
        <p>
          IACP no registra variables administradas en este ámbito. El entorno efectivo del
          contenedor puede contener otros valores.
        </p>
      )}
      {names.length > 0 && (
        <div className="resource-table-scroll">
          <table
            className="resource-table managed-env-table"
            aria-label="Variables administradas por IACP"
          >
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Valor</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {names.map((name) => {
                const item = variables.find((row) => row.name === name);
                const field = fields.find((row) => row.name === name);
                const change = Object.hasOwn(draft, name) ? draft[name] : undefined;
                const sensitive = Boolean(
                  field?.sensitive ||
                  item?.sensitive ||
                  item?.masked ||
                  change?.sensitive ||
                  secretName.test(name),
                );
                const protectedVariable = !editable(name);
                const options = Array.isArray(field?.enum)
                  ? (field.enum.filter((value) => typeof value === 'string') as string[])
                  : [];
                const label = 'Valor de ' + name;
                const set = (value: string) => stage(name, { action: 'set', value, sensitive });
                return (
                  <tr key={name}>
                    <th scope="row">
                      <code>{name}</code>
                      {typeof field?.description === 'string' && <small>{field.description}</small>}
                    </th>
                    <td>
                      {change?.action === 'set' ? (
                        options.length && !sensitive ? (
                          <select
                            aria-label={label}
                            value={change.value}
                            disabled={!canEdit}
                            onChange={(event) => set(event.target.value)}
                          >
                            <option value="">Seleccionar</option>
                            {options.map((value) => (
                              <option key={value}>{value}</option>
                            ))}
                          </select>
                        ) : (
                          <input
                            aria-label={label}
                            type={sensitive ? 'password' : 'text'}
                            autoComplete="off"
                            value={change.value}
                            disabled={!canEdit}
                            onChange={(event) => set(event.target.value)}
                          />
                        )
                      ) : sensitive && item ? (
                        '••••••••'
                      ) : typeof item?.value === 'string' ? (
                        item.value
                      ) : (
                        'Sin valor publicado'
                      )}
                    </td>
                    <td>{sensitive ? 'Secreto' : 'Variable'}</td>
                    <td>
                      {protectedVariable
                        ? 'Protegida'
                        : change?.action === 'generate'
                          ? 'Generación pendiente'
                          : change?.action === 'remove'
                            ? 'Eliminación pendiente'
                            : change
                              ? 'En borrador'
                              : item
                                ? 'Publicado'
                                : 'Disponible en la receta'}
                    </td>
                    <td>
                      <div className="managed-row-actions">
                        {!protectedVariable && !change && (
                          <button
                            type="button"
                            className="button button-small"
                            aria-label={'Editar ' + name}
                            disabled={!canEdit}
                            onClick={() =>
                              set(
                                !sensitive &&
                                  typeof item?.value === 'string' &&
                                  !redactedValue.test(item.value.trim())
                                  ? item.value
                                  : '',
                              )
                            }
                          >
                            Editar
                          </button>
                        )}
                        {!protectedVariable &&
                          sensitive &&
                          canGenerate &&
                          !options.length &&
                          change?.action !== 'generate' && (
                            <button
                              type="button"
                              className="button button-small"
                              aria-label={(item ? 'Rotar ' : 'Generar ') + name}
                              disabled={!canEdit}
                              onClick={() =>
                                stage(name, { action: 'generate', value: '', sensitive: true })
                              }
                            >
                              {item ? 'Rotar' : 'Generar'}
                            </button>
                          )}
                        {!protectedVariable && item && !change && (
                          <button
                            type="button"
                            className="button button-small"
                            aria-label={'Eliminar ' + name}
                            disabled={!canEdit}
                            onClick={() => stage(name, { action: 'remove', value: '', sensitive })}
                          >
                            Eliminar
                          </button>
                        )}
                        {change && (
                          <button
                            type="button"
                            className="button button-small"
                            aria-label={'Retirar ' + name}
                            onClick={() => stage(name)}
                          >
                            Retirar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {entries.length > 0 && (
        <footer className="managed-env-footer">
          <details>
            <summary>Vista de texto del borrador</summary>
            <pre>
              {entries
                .map(([name, change]) =>
                  change.action === 'remove'
                    ? '# Eliminar ' + name
                    : change.action === 'generate'
                      ? '# Generar o rotar ' + name
                      : change.sensitive
                        ? '# Actualizar secreto ' + name
                        : name + '=' + JSON.stringify(change.value),
                )
                .join('\n')}
            </pre>
          </details>
          <div className="managed-row-actions">
            <button type="button" className="button button-small" onClick={discard}>
              Descartar borrador
            </button>
            {!projectName && (
              <button
                type="button"
                className="button button-small"
                disabled={!valid}
                onClick={() => void submit(false)}
              >
                {validated ? 'Borrador validado' : 'Validar cambio'}
              </button>
            )}
            <button
              type="button"
              className="button button-small button-primary"
              disabled={!valid || (!projectName && !validated)}
              onClick={() => void submit(true)}
            >
              Aplicar y recrear
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
