import { useState } from 'react';
import { remoteText } from '../provisioning/model';
import { Facts, records, type ManagementRun } from './evidence';

export function DockerPanel({
  inventory,
  result,
  canUpdate,
  projects,
  run,
  enabled,
  canCreate,
}: {
  inventory?: Record<string, unknown>;
  result?: Record<string, unknown>;
  canUpdate: boolean;
  projects: unknown;
  run: ManagementRun;
  enabled: boolean;
  canCreate: boolean;
}) {
  const containers = records(inventory?.containers);
  const details = result?.result as Record<string, unknown> | undefined;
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
      <h3>Compose Projects</h3>
      {Array.isArray(projects) && projects.length === 0 && (
        <p>IACP no registra proyectos personalizados.</p>
      )}
      <ul className="resource-activity">
        {records(projects).map((project) => (
          <li key={String(project.name)}>
            <strong>{String(project.name)}</strong> · revisión {String(project.revision)}
            <div className="resource-actions">
              {['start', 'stop', 'restart', 'recreate', 'pull', 'compose'].map((action) => (
                <button
                  key={action}
                  className="button button-small"
                  disabled={!enabled}
                  onClick={() => {
                    if (
                      window.confirm('¿Solicitar ' + action + ' para ' + String(project.name) + '?')
                    )
                      void run('docker', { action, project: project.name });
                  }}
                >
                  {action}
                </button>
              ))}
            </div>
            {canUpdate &&
              typeof project.name === 'string' &&
              typeof project.revision === 'number' && (
                <ProjectForm
                  key={project.revision}
                  run={run}
                  enabled={enabled}
                  existing={{ name: project.name, revision: project.revision }}
                />
              )}
          </li>
        ))}
      </ul>
      {canCreate && <ProjectForm run={run} enabled={enabled} />}
      {result?.action === 'docker_compose' &&
        records(details?.files).map((file) => (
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
      <h3>Containers</h3>
      {containers.length > 0 ? (
        <div className="resource-table-scroll">
          <table className="resource-table">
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
    </>
  );
}

function ProjectForm({
  run,
  enabled,
  existing,
}: {
  run: ManagementRun;
  enabled: boolean;
  existing?: { name: string; revision: number };
}) {
  const [name, setName] = useState(existing?.name ?? '');
  const [compose, setCompose] = useState('');
  const [validated, setValidated] = useState(false);
  return (
    <details className="resource-editor">
      <summary>{existing ? 'Editar proyecto Compose' : 'Crear proyecto Compose'}</summary>
      <label>
        Nombre{' '}
        <input
          value={name}
          readOnly={Boolean(existing)}
          disabled={!enabled}
          onChange={(event) => {
            setName(event.target.value);
            setValidated(false);
          }}
        />
      </label>
      <label>
        Compose{' '}
        <textarea
          rows={8}
          disabled={!enabled}
          spellCheck={false}
          autoComplete="off"
          value={compose}
          onChange={(event) => {
            setCompose(event.target.value);
            setValidated(false);
          }}
        />
      </label>
      <div className="resource-actions">
        <button
          className="button button-small"
          disabled={!enabled || !/^[a-z][a-z0-9-]{0,30}$/.test(name) || !compose}
          onClick={async () => setValidated(await run('validateProject', { name, compose }))}
        >
          Validar Compose
        </button>
        <button
          className="button button-small"
          disabled={!enabled || !validated}
          onClick={async () => {
            if (existing && !window.confirm('¿Aplicar esta configuración a ' + existing.name + '?'))
              return;
            const accepted = existing
              ? await run('updateProject', { name, compose, expected_revision: existing.revision })
              : await run('createProject', { name, compose });
            if (accepted) {
              setCompose('');
              if (!existing) setName('');
              setValidated(false);
            }
          }}
        >
          {existing ? 'Aplicar revisión' : 'Crear proyecto'}
        </button>
      </div>
    </details>
  );
}
