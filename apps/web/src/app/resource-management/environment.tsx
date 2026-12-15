import { useState, type FormEvent } from 'react';
import { statusLabel } from '../format';
import { Facts, records, type ManagementRun } from './evidence';

export function EnvironmentPanel({
  data,
  schema,
  run,
  enabled,
}: {
  data?: Record<string, unknown>;
  schema?: Record<string, unknown>;
  run: ManagementRun;
  enabled: boolean;
}) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [sensitive, setSensitive] = useState(true);
  const [remove, setRemove] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [validated, setValidated] = useState<number>();
  const revision = data?.revision;
  const variables = records(data?.variables);
  const fields = records(schema?.fields).filter((field) => field.editable === true);
  const field = fields.find((item) => item.name === name);
  const declaredSensitive = Boolean(
    field?.sensitive || variables.some((item) => item.name === name && item.sensitive),
  );
  const options = Array.isArray(field?.enum)
    ? field.enum.filter((item): item is string => typeof item === 'string')
    : [];
  const canGenerate =
    Array.isArray(schema?.capabilities) &&
    schema.capabilities.includes('generate') &&
    (!field || field.type === 'string');
  const reserved =
    !field &&
    Array.isArray(schema?.reserved) &&
    schema.reserved.some((entry) => {
      if (typeof entry !== 'string') return false;
      if (entry.startsWith('*')) return name.endsWith(entry.slice(1));
      if (entry.endsWith('*')) return name.startsWith(entry.slice(0, -1));
      return entry === name;
    });
  const lastChange = data?.last_change as Record<string, unknown> | undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typeof revision !== 'number' || !enabled || reserved) return;
    const applying =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'apply';
    if (
      applying &&
      (validated !== revision || !window.confirm('¿Aplicar el cambio y recrear la aplicación?'))
    )
      return;
    const body = {
      expected_revision: revision,
      set: remove
        ? []
        : canGenerate && generate
          ? [{ name, generate: true, sensitive: true }]
          : [{ name, value, sensitive: sensitive || declaredSensitive }],
      unset: remove ? [name] : [],
    };
    void run(applying ? 'applyEnvironment' : 'validateEnvironment', body).then((accepted) => {
      if (applying) {
        setValue('');
        setValidated(undefined);
      } else setValidated(accepted ? revision : undefined);
    });
  }
  if (!data) return <p>Sin evidencia de variables disponible.</p>;
  return (
    <>
      <p>
        Revisión aplicada {String(revision)}
        {lastChange ? ' · último cambio ' + statusLabel(lastChange.status) : ''}
      </p>
      <Facts
        values={variables.map((item) => [
          String(item.name),
          item.sensitive || item.masked ? '••••••••' : item.value,
        ])}
      />
      {fields.length > 0 && (
        <div className="resource-actions" aria-label="Variables por producto">
          {fields.map((field) => (
            <button
              key={String(field.name)}
              type="button"
              className="button button-small"
              disabled={!enabled}
              onClick={() => {
                setName(String(field.name));
                setValue('');
                setGenerate(false);
                setValidated(undefined);
                setRemove(false);
              }}
            >
              {String(field.name)}
            </button>
          ))}
        </div>
      )}
      {field && <p>{String(field.description)}</p>}
      <form className="resource-editor" onSubmit={submit} onChange={() => setValidated(undefined)}>
        <label>
          Variable{' '}
          <input
            value={name}
            disabled={!enabled}
            onChange={(event) => {
              setName(event.target.value);
              setValue('');
              setGenerate(false);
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
          <button
            className="button button-small"
            disabled={!enabled || reserved || data.available !== true}
            type="submit"
            value="validate"
          >
            Validar cambio
          </button>
          <button
            className="button button-small"
            disabled={!enabled || reserved || data.available !== true || validated !== revision}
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
