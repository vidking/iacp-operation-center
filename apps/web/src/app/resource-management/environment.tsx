import { useEffect, useRef, useState } from 'react';
import { Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { generateSecret } from './secret-value';
import { statusLabel } from '../format';
import { records, type ManagementRun } from './evidence-model';
import { ManagementAvailabilityNotice } from './management-availability';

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
  revealContractPublished = false,
  revealScopeGranted = false,
  canRevealSecrets = false,
  revealSecret,
}: {
  data?: Record<string, unknown>;
  schema?: Record<string, unknown>;
  run: ManagementRun;
  enabled: boolean;
  projectName?: string;
  operation?: Record<string, unknown>;
  revealContractPublished?: boolean;
  revealScopeGranted?: boolean;
  canRevealSecrets?: boolean;
  revealSecret?: (name: string, signal?: AbortSignal) => Promise<string>;
}) {
  const [draft, setDraft] = useState<Record<string, Change>>({});
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('variable');
  const [base, setBase] = useState<number>();
  const [validated, setValidated] = useState(false);
  const [waiting, setWaiting] = useState<{ revision: number; id?: string }>();
  const [revealed, setRevealed] = useState<{ name: string; value: string }>();
  const [visibleDraft, setVisibleDraft] = useState<string>();
  const [copyStatus, setCopyStatus] = useState<string>();
  const [revealingName, setRevealingName] = useState<string>();
  const [revealError, setRevealError] = useState<string>();
  const generation = useRef(0);
  const revealController = useRef<AbortController | undefined>(undefined);
  const revision = typeof data?.revision === 'number' ? data.revision : undefined;
  const dataAvailable = data?.available === true;
  const lastChange = data?.last_change as { status?: unknown } | null | undefined;
  const entries = Object.entries(draft);
  const stale = entries.length > 0 && revision !== base;
  const trackedOperation =
    waiting?.id && operation?.guest_operation_id === waiting.id ? operation : undefined;
  const operationResult =
    trackedOperation?.result &&
    typeof trackedOperation.result === 'object' &&
    !Array.isArray(trackedOperation.result)
      ? (trackedOperation.result as Record<string, unknown>)
      : undefined;
  const operationFailed = trackedOperation?.status === 'failed';
  const operationApplied =
    trackedOperation?.status === 'succeeded' && operationResult?.applied === true;
  const operationReconciled = operationApplied && operationResult?.reconciled === true;
  const awaitingEvidence = Boolean(
    waiting && revision === waiting.revision && !operationFailed && !operationApplied,
  );
  const awaitingRevision = Boolean(waiting && revision === waiting.revision && !operationFailed);
  const canEdit =
    enabled && data?.available === true && revision !== undefined && !stale && !awaitingRevision;
  const variables = records(data?.variables);
  const fields = records(schema?.fields);
  const names = [
    ...new Set(
      [...variables, ...fields]
        .flatMap((row) => (typeof row.name === 'string' ? [row.name] : []))
        .concat(Object.keys(draft)),
    ),
  ];
  useEffect(() => {
    if (!revealed) return;
    const timer = window.setTimeout(() => setRevealed(undefined), 30_000);
    return () => window.clearTimeout(timer);
  }, [revealed]);
  useEffect(() => () => revealController.current?.abort(), []);
  useEffect(() => {
    if (canRevealSecrets && dataAvailable) return;
    revealController.current?.abort();
    setRevealingName(undefined);
    setRevealed(undefined);
    setRevealError(undefined);
  }, [canRevealSecrets, dataAvailable]);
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
    setRevealed(undefined);
    setRevealError(undefined);
    setCopyStatus(undefined);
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
    setRevealed(undefined);
    setRevealError(undefined);
    setDraft({});
    setValidated(false);
    setAdding(false);
    setVisibleDraft(undefined);
  }

  async function reveal(name: string) {
    if (!canRevealSecrets || !dataAvailable || !revealSecret || revealingName) return;
    revealController.current?.abort();
    const controller = new AbortController();
    revealController.current = controller;
    setRevealed(undefined);
    setRevealError(undefined);
    setRevealingName(name);
    try {
      const value = await revealSecret(name, controller.signal);
      if (!controller.signal.aborted) setRevealed({ name, value });
    } catch {
      if (!controller.signal.aborted)
        setRevealError(
          'IACP no pudo autorizar o recuperar este secreto. El valor continúa protegido.',
        );
    } finally {
      if (!controller.signal.aborted) setRevealingName(undefined);
      if (revealController.current === controller) revealController.current = undefined;
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus('Valor copiado. Retíralo del portapapeles cuando termines.');
    } catch {
      setCopyStatus('El navegador no permitió copiar el valor.');
    }
  }

  function invalidValue(name: string, value: string) {
    if (!value.length || value.length > 8192 || redactedValue.test(value.trim()))
      return 'Introduce un valor admitido por IACP.';
    const field = fields.find((item) => item.name === name);
    if (Array.isArray(field?.enum) && !field.enum.includes(value))
      return 'Selecciona uno de los valores publicados.';
    if (
      field?.type === 'timezone' &&
      !/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,2}$/u.test(value)
    )
      return 'Introduce una zona horaria como America/Costa_Rica.';
    if (typeof field?.pattern === 'string') {
      try {
        if (!new RegExp(field.pattern, 'u').test(value))
          return 'El valor no cumple el formato publicado por IACP.';
      } catch {
        // IACP valida los patrones de su contrato que JavaScript no representa.
      }
    }
    return undefined;
  }

  const adapters = new Set(
    entries.map(([name]) => fields.find((item) => item.name === name)?.adapter),
  );
  const incompatibleBatch = adapters.size > 1;
  const nativeChange = adapters.size === 1 && !adapters.has(undefined);
  const valid =
    canEdit &&
    !incompatibleBatch &&
    entries.length > 0 &&
    entries.length <= 64 &&
    entries.every(
      ([name, change]) =>
        variableName.test(name) &&
        editable(name) &&
        (change.action !== 'set' || !invalidValue(name, change.value)),
    );
  async function submit(apply: boolean) {
    if (!valid || base === undefined || (apply && !projectName && !validated)) return;
    if (
      apply &&
      !window.confirm(
        nativeChange
          ? '¿Actualizar las credenciales mediante el mecanismo nativo de la aplicación?'
          : '¿Aplicar el borrador y recrear los servicios afectados?',
      )
    )
      return;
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
            {!dataAvailable
              ? revision === undefined
                ? 'Lectura no disponible actualmente'
                : `Revisión reportada ${revision} · contenido no verificable`
              : revision === 0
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
      {variables.some((item) => item.sensitive === true) && !canRevealSecrets && (
        <p className="managed-env-scope-note" role="status">
          {projectName
            ? 'Los secretos de este proyecto permanecen enmascarados; IACP no publica revelación individual para este ámbito.'
            : !revealContractPublished
              ? 'La conexión IACP no publica un contrato compatible para revelar secretos.'
              : !revealScopeGranted
                ? 'IACP no concedió el permiso individual para revelar secretos en este servicio.'
                : 'La revelación de secretos requiere una sesión de Administrador.'}
        </p>
      )}
      {revealError && <p role="alert">{revealError}</p>}
      {copyStatus && <p role="status">{copyStatus}</p>}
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
      {!dataAvailable && (
        <ManagementAvailabilityNotice
          mode="managed"
          reason={data.unavailable_reason}
          title="Lectura de entorno no disponible"
        />
      )}
      {incompatibleBatch && (
        <p role="alert">
          Aplica las credenciales de acceso y las variables del contenedor en lotes separados.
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
      {operationApplied && (
        <p role="status">
          {operationReconciled
            ? 'IACP verificó mediante una observación de solo lectura que la configuración solicitada quedó aplicada y saludable tras el timeout.'
            : 'IACP reportó que la configuración solicitada quedó aplicada.'}{' '}
          {revision === waiting?.revision
            ? 'La lectura todavía publica la revisión anterior; la edición permanece pausada hasta que aparezca la nueva revisión.'
            : `Revisión actual publicada: ${revision ?? 'sin evidencia'}.`}
        </p>
      )}
      {typeof lastChange?.status === 'string' && (
        <p>Última operación de entorno publicada · {statusLabel(lastChange.status)}</p>
      )}
      {operationFailed && (
        <p role="alert">IACP reportó un fallo. Revisa la revisión aplicada antes de reintentar.</p>
      )}
      {dataAvailable && variables.length === 0 && (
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
                const shown = canRevealSecrets && dataAvailable && revealed?.name === name;
                const valueError =
                  change?.action === 'set' ? invalidValue(name, change.value) : undefined;
                const set = (value: string) => stage(name, { action: 'set', value, sensitive });
                return (
                  <tr key={name}>
                    <th scope="row">
                      <code>{name}</code>
                      {typeof field?.description === 'string' && <small>{field.description}</small>}
                      {typeof field?.adapter === 'string' && (
                        <small>Credencial nativa de la aplicación</small>
                      )}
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
                          <div className="managed-env-value-editor">
                            <div className="root-password-input-row">
                              <input
                                aria-label={label}
                                type={sensitive && visibleDraft !== name ? 'password' : 'text'}
                                autoComplete={sensitive ? 'new-password' : 'off'}
                                value={change.value}
                                disabled={!canEdit}
                                aria-invalid={Boolean(valueError)}
                                onChange={(event) => set(event.target.value)}
                              />
                              {sensitive && canEdit && (
                                <>
                                  <button
                                    type="button"
                                    className="button button-small button-tertiary"
                                    aria-label={
                                      visibleDraft === name
                                        ? 'Ocultar borrador de ' + name
                                        : 'Mostrar borrador de ' + name
                                    }
                                    onClick={() =>
                                      setVisibleDraft(visibleDraft === name ? undefined : name)
                                    }
                                  >
                                    {visibleDraft === name ? (
                                      <EyeOff size={15} />
                                    ) : (
                                      <Eye size={15} />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    className="button button-small button-tertiary"
                                    aria-label={'Generar valor para el borrador de ' + name}
                                    onClick={() => set(generateSecret())}
                                  >
                                    <RefreshCw size={15} />
                                  </button>
                                </>
                              )}
                            </div>
                            {valueError && <small>{valueError}</small>}
                          </div>
                        )
                      ) : sensitive && item ? (
                        shown ? (
                          <code className="managed-env-revealed-secret">{revealed?.value}</code>
                        ) : (
                          '••••••••'
                        )
                      ) : typeof item?.value === 'string' ? (
                        item.value === '' ? (
                          'Valor vacío'
                        ) : (
                          item.value
                        )
                      ) : item ? (
                        'Valor no observable'
                      ) : (
                        'Sin valor administrado'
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
                                ? sensitive && !canRevealSecrets
                                  ? 'Secreto protegido'
                                  : 'Configuración administrada'
                                : 'Disponible en la receta'}
                    </td>
                    <td>
                      <div className="managed-row-actions">
                        {sensitive &&
                          item?.sensitive === true &&
                          !change &&
                          revealContractPublished &&
                          revealScopeGranted &&
                          canRevealSecrets &&
                          revealSecret && (
                            <button
                              type="button"
                              className="button button-small"
                              aria-label={
                                revealed?.name === name ? 'Enmascarar ' + name : 'Revelar ' + name
                              }
                              disabled={Boolean(revealingName)}
                              onClick={() =>
                                revealed?.name === name ? setRevealed(undefined) : void reveal(name)
                              }
                            >
                              {revealingName === name ? (
                                'Consultando…'
                              ) : shown ? (
                                <EyeOff size={15} />
                              ) : (
                                <Eye size={15} />
                              )}
                            </button>
                          )}
                        {!change && (shown || (!sensitive && typeof item?.value === 'string')) && (
                          <button
                            type="button"
                            className="button button-small button-tertiary"
                            aria-label={'Copiar ' + name}
                            onClick={() => void copy(shown ? revealed!.value : String(item?.value))}
                          >
                            <Copy size={15} />
                          </button>
                        )}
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
                        {!protectedVariable &&
                          typeof field?.adapter !== 'string' &&
                          item &&
                          !change && (
                            <button
                              type="button"
                              className="button button-small"
                              aria-label={'Eliminar ' + name}
                              disabled={!canEdit}
                              onClick={() =>
                                stage(name, { action: 'remove', value: '', sensitive })
                              }
                            >
                              Eliminar
                            </button>
                          )}
                        {change && (
                          <button
                            type="button"
                            className="button button-small"
                            aria-label={'Retirar ' + name}
                            onClick={() => {
                              setVisibleDraft(undefined);
                              stage(name);
                            }}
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
              {nativeChange ? 'Aplicar credenciales' : 'Aplicar y recrear'}
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
