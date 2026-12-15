import { lazy, Suspense, useState } from 'react';
import { useManagementRead } from '../query';
import { EnvironmentPanel } from './environment';
import { remoteText } from '../provisioning/model';
import { Facts, records, type ManagementRun } from './evidence';
import { RuntimeUsage } from './runtime-usage';

const ComposeYamlEditor = lazy(() => import('./compose-yaml-editor'));

export function DockerPanel({
  projectScope,
  inventory,
  observedAt,
  result,
  canUpdate,
  canRemove,
  composeValidation,
  composeProject,
  composeEvidence,
  projects,
  run,
  enabled,
  canCreate,
  canInstall,
}: {
  projectScope?: {
    connectionId: string;
    resourceId: string;
    target: 'instance' | 'service';
    canApply: boolean;
  };
  inventory?: Record<string, unknown>;
  observedAt?: unknown;
  result?: Record<string, unknown>;
  canUpdate: boolean;
  canRemove: boolean;
  composeValidation?: Record<string, unknown>;
  composeProject?: string;
  composeEvidence?: Record<string, unknown>;
  projects: unknown;
  run: ManagementRun;
  enabled: boolean;
  canCreate: boolean;
  canInstall?: boolean;
}) {
  const containers = records(inventory?.containers);
  const details = result?.result as Record<string, unknown> | undefined;
  const activeCompose = composeEvidence?.result as Record<string, unknown> | undefined;
  const files = composeEvidence?.action === 'docker_compose' ? records(activeCompose?.files) : [];
  const runtimeProjects = records(inventory?.projects);
  return (
    <>
      <button
        className="button button-small"
        disabled={!enabled}
        onClick={() => void run('docker', { action: 'inventory' })}
      >
        Consultar inventario Docker
      </button>
      {inventory && (
        <Facts
          values={['containers', 'images', 'networks', 'volumes'].map((key) => [
            key,
            Array.isArray(inventory[key]) ? inventory[key].length : undefined,
          ])}
        />
      )}
      <header className="portal-docker-heading">
        <h3>Proyectos Docker</h3>
        {canInstall && (
          <button
            className="button button-small"
            disabled={!enabled}
            onClick={() => {
              if (window.confirm('¿Instalar Docker en este servidor Ubuntu?'))
                void run('docker', { action: 'install' });
            }}
          >
            Instalar Docker
          </button>
        )}
      </header>
      {Array.isArray(projects) && projects.length === 0 && (
        <p>IACP no registra proyectos personalizados.</p>
      )}
      <ul className="resource-activity">
        {records(projects).map((project) => {
          const members = containers.filter((container) => container.project === project.name);
          const runtime = runtimeProjects.find(
            (entry) => entry.name === project.name || entry.project === project.name,
          );
          return (
            <li key={String(project.name)} className="portal-docker-project">
              <header>
                <strong>{String(project.name)}</strong>
                <small>
                  {remoteText(runtime, ['status', 'state'], 'Estado sin publicar')}
                  {inventory && ` · ${members.length} contenedores`} · Revisión{' '}
                  {String(project.revision)}
                </small>
              </header>
              <details className="portal-docker-actions">
                <summary>Contenedores y acciones</summary>
                {inventory &&
                  (members.length > 0 ? (
                    <ul className="portal-project-containers">
                      {members.map((container) => (
                        <li key={String(container.name)}>
                          <strong>{remoteText(container, ['name'])}</strong>
                          <span>{remoteText(container, ['status', 'state'])}</span>
                          <button
                            className="button button-small"
                            disabled={!enabled}
                            onClick={() =>
                              void run('docker', {
                                action: 'logs',
                                container: container.name,
                                tail: 100,
                              })
                            }
                          >
                            Logs
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>Sin contenedores asociados en el inventario publicado.</p>
                  ))}
                <div className="resource-actions">
                  {['start', 'stop', 'restart', 'recreate', 'pull', 'redeploy', 'compose'].map(
                    (action) => (
                      <button
                        key={action}
                        className="button button-small"
                        disabled={!enabled}
                        onClick={() => {
                          if (
                            action === 'compose' ||
                            window.confirm(
                              '¿Solicitar ' + action + ' para ' + String(project.name) + '?',
                            )
                          )
                            void run('docker', { action, project: project.name });
                        }}
                      >
                        {
                          {
                            start: 'Iniciar',
                            stop: 'Detener',
                            restart: 'Reiniciar',
                            recreate: 'Recrear',
                            pull: 'Actualizar imágenes',
                            redeploy: 'Desplegar de nuevo',
                            compose: 'Ver Compose',
                          }[action]
                        }
                      </button>
                    ),
                  )}
                  {canRemove && (
                    <button
                      className="button button-small button-danger"
                      disabled={!enabled}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Eliminar ${String(project.name)}? IACP conservará los volúmenes.`,
                          )
                        )
                          void run('removeProject', { name: project.name });
                      }}
                    >
                      Eliminar proyecto
                    </button>
                  )}
                </div>
              </details>
              {projectScope && typeof project.name === 'string' && (
                <ProjectVariables
                  name={project.name}
                  scope={projectScope}
                  enabled={enabled}
                  run={run}
                />
              )}
              {canUpdate &&
                typeof project.name === 'string' &&
                typeof project.revision === 'number' && (
                  <ProjectForm
                    key={project.revision}
                    run={run}
                    enabled={enabled}
                    existing={{ name: project.name, revision: project.revision }}
                    reference={
                      composeProject === project.name
                        ? files.map((file) => String(file.content ?? '')).join('\n')
                        : undefined
                    }
                    validation={composeValidation}
                  />
                )}
            </li>
          );
        })}
      </ul>
      {canCreate && <ProjectForm run={run} enabled={enabled} validation={composeValidation} />}
      {runtimeProjects.some((project) => project.kind !== 'custom') && (
        <ul className="resource-activity">
          {runtimeProjects
            .filter((project) => project.kind !== 'custom')
            .map((project) => (
              <li key={String(project.name)}>
                <strong>{String(project.name)}</strong> · {remoteText(project, ['status'])} ·{' '}
                {project.kind === 'managed' ? 'Administrado por IACP' : 'Externo'}
                {project.kind === 'managed' && (
                  <div className="resource-actions">
                    {['compose', 'start', 'stop', 'restart', 'recreate'].map((action) => (
                      <button
                        key={action}
                        className="button button-small"
                        disabled={!enabled}
                        onClick={() => {
                          if (
                            action === 'compose' ||
                            window.confirm(`¿Solicitar ${action} para ${String(project.name)}?`)
                          )
                            void run('docker', { action, project: project.project });
                        }}
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            ))}
        </ul>
      )}
      {composeEvidence?.action === 'docker_compose' &&
        files.map((file) => (
          <details key={String(file.name)} className="resource-editor">
            <summary>{String(file.name)} · evidencia redactada</summary>
            <pre className="resource-logs">{String(file.content ?? '')}</pre>
          </details>
        ))}
      {result?.action === 'docker_inspect' && details && (
        <Facts
          values={[
            ['Contenedor', details.name],
            ['Imagen', details.image],
            ['Salud', details.health],
            ['Reinicios', details.restart_count],
          ]}
        />
      )}
      <h3>Contenedores</h3>
      {containers.length > 0 ? (
        <div
          className="resource-table-scroll resource-runtime-table"
          role="region"
          aria-label="Desplazar inventario de contenedores"
          tabIndex={0}
        >
          <table className="resource-table" aria-label="Inventario de contenedores">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Imagen</th>
                <th>Estado</th>
                <th>Proyecto</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {containers.map((item) => (
                <tr key={String(item.name)}>
                  <td>{remoteText(item, ['name'])}</td>
                  <td>{remoteText(item, ['image'])}</td>
                  <td>{remoteText(item, ['status', 'state'])}</td>
                  <td>{remoteText(item, ['project'])}</td>
                  <td>
                    {(item.kind === 'managed' || item.kind === 'custom') && (
                      <div className="resource-actions">
                        <button
                          className="button button-small"
                          disabled={!enabled}
                          onClick={() =>
                            void run('docker', { action: 'inspect', container: item.name })
                          }
                        >
                          Detalle
                        </button>
                        <button
                          className="button button-small"
                          disabled={!enabled}
                          onClick={() =>
                            void run('docker', { action: 'logs', container: item.name, tail: 100 })
                          }
                        >
                          Logs
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Consulta el inventario para ver los contenedores publicados por IACP.</p>
      )}
      <RuntimeUsage inventory={inventory} observedAt={observedAt} />
      {['images', 'networks', 'volumes'].map(
        (key) =>
          Array.isArray(inventory?.[key]) && (
            <details key={key} className="resource-editor">
              <summary>
                {{ images: 'Imágenes', networks: 'Redes', volumes: 'Volúmenes' }[key]} (
                {records(inventory[key]).length})
              </summary>
              <ul>
                {records(inventory[key]).map((entry, index) => (
                  <li key={index}>
                    {remoteText(entry, ['name', 'repository'])} ·{' '}
                    {remoteText(entry, ['tag', 'driver'])}
                  </li>
                ))}
              </ul>
            </details>
          ),
      )}
    </>
  );
}

function ProjectVariables({
  name,
  scope,
  enabled,
  run,
}: {
  name: string;
  scope: NonNullable<Parameters<typeof DockerPanel>[0]['projectScope']>;
  enabled: boolean;
  run: ManagementRun;
}) {
  const [open, setOpen] = useState(false);
  const query = useManagementRead(
    scope.connectionId,
    scope.resourceId,
    'projectVariables',
    open,
    name,
    scope.target,
  );
  const data = query.isSuccess ? { ...query.data.item, available: true } : undefined;
  return (
    <details className="resource-editor" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Variables y secretos del proyecto</summary>
      {open &&
        (query.isPending ? (
          <p role="status">Consultando variables…</p>
        ) : query.isError ? (
          <p role="alert">No se pudieron consultar las variables de este proyecto.</p>
        ) : (
          <EnvironmentPanel
            projectName={name}
            data={data}
            run={run}
            enabled={enabled && scope.canApply && !query.isFetching}
          />
        ))}
    </details>
  );
}

function ProjectForm({
  run,
  enabled,
  existing,
  reference,
  validation,
}: {
  run: ManagementRun;
  enabled: boolean;
  existing?: { name: string; revision: number };
  reference?: string;
  validation?: Record<string, unknown>;
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [compose, setCompose] = useState('');
  const [validated, setValidated] = useState<{ name: string; compose: string }>();
  const [attempted, setAttempted] = useState(false);
  const validatedDraft = validated?.name === name && validated.compose === compose;
  const currentValidation = attempted && validation?.project === name ? validation : undefined;
  return (
    <details className="resource-editor compose-editor">
      <summary>{existing ? 'Editar proyecto Compose' : 'Crear proyecto Compose'}</summary>
      <label>
        Nombre{' '}
        <input
          value={name}
          readOnly={Boolean(existing)}
          disabled={!enabled}
          onChange={(event) => {
            setName(event.target.value);
            setValidated(undefined);
            setAttempted(false);
          }}
        />
      </label>
      <Suspense fallback={<p role="status">Cargando editor YAML…</p>}>
        <ComposeYamlEditor
          value={compose}
          disabled={!enabled}
          onChange={(value) => {
            setCompose(value);
            setValidated(undefined);
            setAttempted(false);
          }}
        />
      </Suspense>
      {existing && (
        <div className="resource-actions">
          <button
            className="button button-small"
            disabled={!enabled}
            onClick={() => void run('docker', { action: 'compose', project: existing.name })}
          >
            Consultar revisión activa
          </button>
          <small>Aplicar la propuesta recrea los servicios de este proyecto.</small>
        </div>
      )}
      {compose.length > 16384 && (
        <p role="alert">La definición supera los 16 384 caracteres admitidos por el portal.</p>
      )}
      {reference && compose && (
        <details>
          <summary>Comparar con la configuración activa redactada</summary>
          <ComposeDifference reference={reference} proposed={compose} />
        </details>
      )}
      {validatedDraft && Array.isArray(currentValidation?.services) && (
        <p role="status">Servicios de la propuesta: {currentValidation.services.join(', ')}</p>
      )}
      {currentValidation?.valid === false && (
        <p className="form-error" role="alert">
          {[currentValidation.code, currentValidation.path]
            .filter((part) => typeof part === 'string')
            .join(' · ') || 'IACP no confirmó la validación.'}
        </p>
      )}
      <div className="resource-actions">
        <button
          className="button button-small"
          disabled={
            !enabled ||
            !/^[a-z][a-z0-9-]{0,30}$/.test(name) ||
            !compose.trim() ||
            compose.length > 16384
          }
          onClick={async () => {
            setAttempted(true);
            setValidated(
              (await run('validateProject', { name, compose })) ? { name, compose } : undefined,
            );
          }}
        >
          Validar Compose
        </button>
        <button
          className="button button-small"
          disabled={!enabled || !validatedDraft}
          onClick={async () => {
            if (existing && !window.confirm('¿Aplicar esta configuración a ' + existing.name + '?'))
              return;
            const accepted = existing
              ? await run('updateProject', { name, compose, expected_revision: existing.revision })
              : await run('createProject', { name, compose });
            if (accepted) {
              setCompose('');
              if (!existing) setName('');
              setValidated(undefined);
              setAttempted(false);
            }
          }}
        >
          {existing ? 'Aplicar revisión' : 'Crear proyecto'}
        </button>
      </div>
    </details>
  );
}

function ComposeDifference({ reference, proposed }: { reference: string; proposed: string }) {
  const previous = reference.split('\n');
  const next = proposed.split('\n');
  let firstChanged = 0;
  while (
    firstChanged < Math.min(previous.length, next.length) &&
    previous[firstChanged] === next[firstChanged]
  )
    firstChanged++;
  let sharedEnd = 0;
  while (
    sharedEnd < Math.min(previous.length, next.length) - firstChanged &&
    previous[previous.length - sharedEnd - 1] === next[next.length - sharedEnd - 1]
  )
    sharedEnd++;
  const removed = previous.slice(firstChanged, previous.length - sharedEnd);
  const added = next.slice(firstChanged, next.length - sharedEnd);
  return removed.length || added.length ? (
    <pre className="resource-logs compose-diff" aria-label="Diferencias Compose">
      {removed.map((line, index) => (
        <del key={'old-' + index}>{'- ' + line + '\n'}</del>
      ))}
      {added.map((line, index) => (
        <ins key={'new-' + index}>{'+ ' + line + '\n'}</ins>
      ))}
    </pre>
  ) : (
    <p>La propuesta coincide con la configuración activa redactada.</p>
  );
}
