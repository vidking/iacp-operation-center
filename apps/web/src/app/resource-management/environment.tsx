import { useRef, useState, type FormEvent } from 'react';
import { statusLabel } from '../format';
import { records, type ManagementRun } from './evidence';

type EnvironmentChange =
  | { name: string; action: 'remove' }
  | { name: string; action: 'generate' }
  | { name: string; action: 'set'; value: string; sensitive: boolean };

export function EnvironmentPanel({
  data,
  schema,
  run,
  enabled,
  projectName,
}: {
  data?: Record<string, unknown>;
  schema?: Record<string, unknown>;
  run: ManagementRun;
  enabled: boolean;
  projectName?: string;
}) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [sensitive, setSensitive] = useState(true);
  const [remove, setRemove] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [validated, setValidated] = useState<number>();
  const [queued, setQueued] = useState<EnvironmentChange[]>([]);
  const [queueRevision, setQueueRevision] = useState<number>();
  const [acceptedRevision, setAcceptedRevision] = useState<number>();
  const revision = data?.revision;
  const variables = records(data?.variables);
  const allFields = records(schema?.fields);
  const fields = allFields.filter((field) => field.editable === true);
  const draftVersion = useRef(0);
  function invalidateDraft() {
    draftVersion.current += 1;
    setValidated(undefined);
  }
  const field = fields.find((item) => item.name === name);
  const declaredSensitive = Boolean(
    field?.sensitive || variables.some((item) => item.name === name && item.sensitive),
  );
  const options = Array.isArray(field?.enum)
    ? field.enum.filter((item): item is string => typeof item === 'string')
    : [];
  const canGenerate =
    Boolean(projectName) ||
    (Array.isArray(schema?.capabilities) &&
      schema.capabilities.includes('generate') &&
      (!field || field.type === 'string'));
  function isProtected(variable: string) {
    const definition = allFields.find((item) => item.name === variable);
    if (definition) return definition.editable !== true;
    return (
      Array.isArray(schema?.reserved) &&
      schema.reserved.some((entry) => {
        if (typeof entry !== 'string') return false;
        if (entry.startsWith('*')) return variable.endsWith(entry.slice(1));
        if (entry.endsWith('*')) return variable.startsWith(entry.slice(0, -1));
        return entry === variable;
      })
    );
  }
  const reserved = isProtected(name);

  function selectVariable(variable: string, currentValue: string, masked: boolean) {
    setName(variable);
    setValue(masked ? '' : currentValue);
    setSensitive(masked);
    setGenerate(false);
    setRemove(false);
    invalidateDraft();
  }
  const lastChange = data?.last_change as Record<string, unknown> | undefined;

  function currentChange(): EnvironmentChange | undefined {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,127}$/.test(name) || reserved) return;
    if (remove) return { name, action: 'remove' };
    if (canGenerate && generate) return { name, action: 'generate' };
    if (!value.length || value.length > 8192) return;
    return { name, action: 'set', value, sensitive: sensitive || declaredSensitive };
  }

  const current = currentChange();
  const batch = current
    ? [...queued.filter((change) => change.name !== current.name), current]
    : queued;
  const stale = queued.length > 0 && queueRevision !== revision;
  const ready =
    enabled &&
    data?.available === true &&
    typeof revision === 'number' &&
    !stale &&
    batch.length > 0 &&
    batch.length <= 64 &&
    (!name || Boolean(current)) &&
    !batch.some((change) => isProtected(change.name));

  function stageVariable() {
    if (!current || !ready || typeof revision !== 'number') return;
    setQueued(batch);
    setQueueRevision(revision);
    selectVariable('', '', true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || typeof revision !== 'number') return;
    const applying =
      Boolean(projectName) ||
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'apply';
    if (
      applying &&
      ((!projectName && validated !== revision) ||
        !window.confirm(
          projectName
            ? '¿Aplicar los cambios y recrear los servicios del proyecto?'
            : '¿Aplicar los cambios y recrear la aplicación?',
        ))
    )
      return;
    const body = {
      expected_revision: revision,
      ...(projectName ? { name: projectName } : {}),
      set: batch.flatMap<Record<string, unknown>>((change) => {
        if (change.action === 'remove') return [];
        if (change.action === 'generate')
          return [{ name: change.name, generate: true, sensitive: true }];
        return [{ name: change.name, value: change.value, sensitive: change.sensitive }];
      }),
      unset: batch.filter((change) => change.action === 'remove').map((change) => change.name),
    };
    const submittedVersion = draftVersion.current;
    void run(
      projectName ? 'applyProjectVariables' : applying ? 'applyEnvironment' : 'validateEnvironment',
      body,
    ).then((accepted) => {
      if (submittedVersion !== draftVersion.current) return;
      if (applying && accepted) {
        setAcceptedRevision(revision);
        setQueued([]);
        selectVariable('', '', true);
      } else if (!applying) setValidated(accepted ? revision : undefined);
    });
  }
  if (!data) return <p>Sin evidencia de variables disponible.</p>;
  return (
    <section
      className="environment-panel"
      aria-label={projectName ? 'Entorno del proyecto' : 'Entorno de la aplicación'}
    >
      <p>
        {typeof revision === 'number' ? 'Revisión aplicada ' + revision : 'Revisión sin publicar'}
        {lastChange ? ' · último cambio ' + statusLabel(lastChange.status) : ''}
      </p>
      {acceptedRevision !== undefined && revision === acceptedRevision && (
        <p role="status">
          IACP aún publica la misma revisión. Consulta la operación y actualiza la evidencia para
          confirmar el cambio.
        </p>
      )}
      {stale && (
        <p role="alert">
          La revisión del entorno cambió. Retira los cambios pendientes y revisa los valores
          aplicados.
        </p>
      )}
      {queued.length > 0 && (
        <section aria-label="Cambios de entorno pendientes">
          <h4>Borrador de entorno</h4>
          <ul className="environment-draft-list">
            {queued.map((change) => (
              <li key={change.name}>
                <code>{change.name}</code>
                <span>
                  {change.action === 'remove'
                    ? 'Eliminar'
                    : change.action === 'generate'
                      ? 'Generar o rotar'
                      : change.sensitive
                        ? 'Actualizar secreto'
                        : 'Actualizar valor'}
                </span>
                <button
                  type="button"
                  className="button button-small"
                  disabled={!enabled || stale}
                  aria-label={'Editar en borrador ' + change.name}
                  onClick={() => {
                    selectVariable(
                      change.name,
                      change.action === 'set' ? change.value : '',
                      change.action !== 'set' || change.sensitive,
                    );
                    if (change.action === 'set' && change.sensitive) setValue(change.value);
                    setRemove(change.action === 'remove');
                    setGenerate(change.action === 'generate');
                  }}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="button button-small"
                  aria-label={'Retirar ' + change.name}
                  onClick={() => {
                    setQueued((items) => items.filter((item) => item.name !== change.name));
                    invalidateDraft();
                  }}
                >
                  Retirar
                </button>
              </li>
            ))}
          </ul>
          <details>
            <summary>Vista de texto del borrador</summary>
            <pre>
              {queued
                .map((change) => {
                  if (change.action === 'remove') return '# Eliminar ' + change.name;
                  if (change.action === 'generate') return '# Generar o rotar ' + change.name;
                  return change.sensitive
                    ? '# Actualizar secreto ' + change.name
                    : change.name + '=' + JSON.stringify(change.value);
                })
                .join('\n')}
            </pre>
          </details>
        </section>
      )}
      {data.available !== true && typeof data.unavailable_reason === 'string' && (
        <p role="status">IACP restringe los cambios: {data.unavailable_reason}</p>
      )}
      {variables.length === 0 ? (
        <p>Aún no hay variables registradas para este recurso.</p>
      ) : (
        <div className="resource-table-scroll">
          <table className="resource-table" aria-label="Variables aplicadas">
            <thead>
              <tr>
                <th>Variable</th>
                <th>Valor aplicado</th>
                <th>Tipo</th>
                <th>Acceso</th>
              </tr>
            </thead>
            <tbody>
              {variables.map((item) => {
                const definition = allFields.find((entry) => entry.name === item.name);
                const masked =
                  definition?.sensitive === true || item.sensitive === true || item.masked === true;
                const protectedVariable = isProtected(String(item.name));
                return (
                  <tr key={String(item.name)}>
                    <th scope="row">
                      <code>{String(item.name)}</code>
                      {typeof definition?.description === 'string' && (
                        <p>{definition.description}</p>
                      )}
                    </th>
                    <td>{masked ? '••••••••' : String(item.value ?? 'Sin valor publicado')}</td>
                    <td>{masked ? 'Secreto' : String(definition?.type ?? 'string')}</td>
                    <td>
                      {protectedVariable ? 'Protegida' : 'Sujeta a validación de IACP'}
                      {!protectedVariable && (
                        <button
                          type="button"
                          className="button button-small"
                          disabled={!enabled || data.available !== true}
                          aria-label={`Editar ${String(item.name)}`}
                          onClick={() =>
                            selectVariable(String(item.name), String(item.value ?? ''), masked)
                          }
                        >
                          Editar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(lastChange?.status === 'queued' || lastChange?.status === 'running') && (
        <p role="status">La recreación sigue pendiente. La tabla conserva la revisión aplicada.</p>
      )}
      {fields.length > 0 && (
        <div className="resource-actions" aria-label="Variables por producto">
          {fields.map((field) => (
            <button
              key={String(field.name)}
              type="button"
              className="button button-small"
              disabled={!enabled}
              onClick={() => selectVariable(String(field.name), '', field.sensitive === true)}
            >
              {String(field.name)}
            </button>
          ))}
        </div>
      )}
      {field && <p>{String(field.description)}</p>}
      <form className="resource-editor" onSubmit={submit} onChange={invalidateDraft}>
        <label>
          Variable{' '}
          <input
            value={name}
            disabled={!enabled}
            onChange={(event) => {
              setName(event.target.value);
              setValue('');
              setGenerate(false);
              setSensitive(true);
            }}
            pattern="[A-Za-z_][A-Za-z0-9_]{0,127}"
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={remove}
            disabled={!enabled}
            onChange={(event) => setRemove(event.target.checked)}
          />{' '}
          Eliminar variable
        </label>
        {reserved && <p role="status">Variable reservada por la receta de IACP.</p>}
        {!remove && canGenerate && (
          <label>
            <input
              type="checkbox"
              checked={generate}
              disabled={!enabled || reserved}
              onChange={(event) => {
                setGenerate(event.target.checked);
                setValue('');
              }}
            />
            Generar o rotar en IACP
          </label>
        )}
        {!remove && !(canGenerate && generate) && (
          <>
            <label>
              Nuevo valor{' '}
              {!declaredSensitive && options.length > 0 ? (
                <select
                  value={value}
                  disabled={!enabled}
                  onChange={(event) => setValue(event.target.value)}
                >
                  <option value="">Selecciona un valor publicado</option>
                  {options.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              ) : (
                <input
                  autoComplete="off"
                  type={sensitive || declaredSensitive ? 'password' : 'text'}
                  value={value}
                  disabled={!enabled}
                  onChange={(event) => setValue(event.target.value)}
                />
              )}
            </label>
            <label>
              <input
                type="checkbox"
                checked={sensitive || declaredSensitive}
                disabled={!enabled || declaredSensitive}
                onChange={(event) => setSensitive(event.target.checked)}
              />{' '}
              Valor sensible
            </label>
          </>
        )}
        <div className="resource-actions">
          <button
            className="button button-small"
            type="button"
            disabled={!current || !ready}
            onClick={stageVariable}
          >
            + Guardar en el borrador
          </button>
          {!projectName && (
            <button
              className="button button-small"
              disabled={!ready}
              type="submit"
              value="validate"
            >
              Validar cambio
            </button>
          )}
          <button
            className="button button-small"
            disabled={!ready || (!projectName && validated !== revision)}
            type="submit"
            value="apply"
          >
            Aplicar y recrear
          </button>
        </div>
      </form>
    </section>
  );
}
