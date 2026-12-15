import { useRef, useState, type FormEvent } from 'react';
import { statusLabel } from '../format';
import { records, type ManagementRun } from './evidence';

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      typeof revision !== 'number' ||
      !enabled ||
      data?.available !== true ||
      reserved ||
      !name.trim()
    )
      return;
    const applying =
      Boolean(projectName) ||
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'apply';
    if (
      applying &&
      ((!projectName && validated !== revision) ||
        !window.confirm(
          projectName
            ? '¿Aplicar el cambio y recrear los servicios del proyecto?'
            : '¿Aplicar el cambio y recrear la aplicación?',
        ))
    )
      return;
    const body = {
      expected_revision: revision,
      ...(projectName ? { name: projectName } : {}),
      set: remove
        ? []
        : canGenerate && generate
          ? [{ name, generate: true, sensitive: true }]
          : [{ name, value, sensitive: sensitive || declaredSensitive }],
      unset: remove ? [name] : [],
    };
    const submittedVersion = draftVersion.current;
    void run(
      projectName ? 'applyProjectVariables' : applying ? 'applyEnvironment' : 'validateEnvironment',
      body,
    ).then((accepted) => {
      if (submittedVersion !== draftVersion.current) return;
      if (applying && accepted) {
        setValue('');
        setValidated(undefined);
      } else if (!applying) setValidated(accepted ? revision : undefined);
    });
  }
  if (!data) return <p>Sin evidencia de variables disponible.</p>;
  return (
    <>
      <p>
        Revisión aplicada {String(revision)}
        {lastChange ? ' · último cambio ' + statusLabel(lastChange.status) : ''}
      </p>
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
                const masked = item.sensitive === true || item.masked === true;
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
            required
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
                  required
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
                  required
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
          {!projectName && (
            <button
              className="button button-small"
              disabled={!enabled || reserved || data.available !== true}
              type="submit"
              value="validate"
            >
              Validar cambio
            </button>
          )}
          <button
            className="button button-small"
            disabled={
              !enabled ||
              reserved ||
              data.available !== true ||
              (!projectName && validated !== revision)
            }
            type="submit"
            value="apply"
          >
            Aplicar y recrear
          </button>
        </div>
      </form>
    </>
  );
}
