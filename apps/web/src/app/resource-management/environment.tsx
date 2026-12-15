import { useState, type FormEvent } from 'react';
import { statusLabel } from '../format';
import { Facts, records, type ManagementRun } from './evidence';

export function EnvironmentPanel({
  data,
  run,
  enabled,
}: {
  data?: Record<string, unknown>;
  run: ManagementRun;
  enabled: boolean;
}) {
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [sensitive, setSensitive] = useState(true);
  const [remove, setRemove] = useState(false);
  const [validated, setValidated] = useState<number>();
  const revision = data?.revision;
  const variables = records(data?.variables);
  const lastChange = data?.last_change as Record<string, unknown> | undefined;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typeof revision !== 'number' || !enabled) return;
    const applying =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'apply';
    if (
      applying &&
      (validated !== revision || !window.confirm('¿Aplicar el cambio y recrear la aplicación?'))
    )
      return;
    const body = {
      expected_revision: revision,
      set: remove ? [] : [{ name, value, sensitive }],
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
      <form className="resource-editor" onSubmit={submit} onChange={() => setValidated(undefined)}>
        <label>
          Variable{' '}
          <input
            value={name}
            disabled={!enabled}
            onChange={(event) => setName(event.target.value)}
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
        {!remove && (
          <>
            <label>
              Nuevo valor{' '}
              <input
                autoComplete="off"
                type={sensitive ? 'password' : 'text'}
                value={value}
                disabled={!enabled}
                onChange={(event) => setValue(event.target.value)}
                required
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={sensitive}
                disabled={!enabled}
                onChange={(event) => setSensitive(event.target.checked)}
              />{' '}
              Valor sensible
            </label>
          </>
        )}
        <div className="resource-actions">
          <button
            className="button button-small"
            disabled={!enabled || data.available !== true}
            type="submit"
            value="validate"
          >
            Validar cambio
          </button>
          <button
            className="button button-small"
            disabled={!enabled || data.available !== true || validated !== revision}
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
