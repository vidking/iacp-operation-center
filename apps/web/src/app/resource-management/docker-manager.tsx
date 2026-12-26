import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { isAlias, isMap, isScalar, isSeq, parseDocument, visit } from 'yaml';
import { apiClient } from '@iacoc/api-client';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronRight,
  ArrowDownUp,
  CircleCheck,
  ExternalLink,
  ListRestart,
  Pencil,
  Puzzle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { statusLabel } from '../format';
import { useManagementRead } from '../query';
import { EnvironmentPanel } from './environment';
import { LogViewer } from './log-viewer';
import { projectLabel, shortContainerName } from './log-events';
import { ComposeServiceEditor } from './compose-service-editor';
import { remoteText } from '../provisioning/model';
import { records, type ManagementRun } from './evidence-model';
import { ProjectHistory } from './project-history';
import { DockerRoutes } from './docker-routes';
import { ConsoleLink } from './console-link';

const ComposeYamlEditor = lazy(() => import('./compose-yaml-editor'));
const ObservedComposeViewer = lazy(() =>
  import('./compose-yaml-editor').then((module) => ({ default: module.ObservedComposeViewer })),
);

type ConsoleTarget = { connectionId: string; instanceId: string };

export function DockerPanel({
  applicationEnvironment,
  application,
  consoleTarget,
  projectScope,
  inventory,
  inventoryPending,
  inventoryFailed,
  result,
  logsContainer,
  canUpdate,
  canRemove,
  composeValidation,
  composeProject,
  composePending,
  composeFailed,
  composeEvidence,
  projects,
  projectsStatus = 'idle',
  projectsStatusMessage,
  projectsDiagnostic,
  run,
  enabled,
  canCreate,
  canInstall,
  selectedProject,
  onManageProject,
  onCloseProject,
}: {
  /** Variables de la aplicación administrada; se editan dentro de su proyecto. */
  applicationEnvironment?: React.ReactNode;
  /** Aplicación del VPS que el inventario todavía no lista: se muestra como un proyecto más. */
  application?: { name: string; status: string };
  consoleTarget?: ConsoleTarget;
  projectScope?: {
    connectionId: string;
    resourceId: string;
    target: 'instance' | 'service';
    canApply: boolean;
    canReveal?: boolean;
    csrf?: string;
  };
  inventory?: Record<string, unknown>;
  inventoryPending: boolean;
  inventoryFailed: boolean;
  result?: Record<string, unknown>;
  logsContainer?: string;
  canUpdate: boolean;
  canRemove: boolean;
  composeValidation?: Record<string, unknown>;
  composeProject?: string;
  composePending: boolean;
  composeFailed: boolean;
  composeEvidence?: Record<string, unknown>;
  projects: unknown;
  projectsStatus?: 'idle' | 'pending' | 'error' | 'unavailable' | 'available';
  projectsStatusMessage?: string;
  projectsDiagnostic?: unknown;
  run: ManagementRun;
  enabled: boolean;
  canCreate: boolean;
  canInstall?: boolean;
  selectedProject?: string;
  onManageProject: (project: string) => void;
  onCloseProject: () => void;
}) {
  const usage = records(inventory?.usage);
  const containers = records(inventory?.containers).map((container): Record<string, unknown> => ({
    ...container,
    usage: usage.find((entry) => entry.name === container.name),
  }));
  const activeCompose = composeEvidence?.result as Record<string, unknown> | undefined;
  const files =
    composeProject === selectedProject &&
    composeEvidence?.action === 'docker_compose' &&
    composeEvidence.status === 'succeeded'
      ? records(activeCompose?.files)
      : [];
  const runtimeProjects = records(inventory?.projects);
  const registered = records(projects);
  const visibleProjects = [
    ...registered,
    ...runtimeProjects.filter(
      (entry) =>
        entry.kind !== 'custom' &&
        !registered.some(
          (project) => project.name === entry.project || project.name === entry.name,
        ),
    ),
  ];
  function runtimeFor(name: unknown) {
    return (
      runtimeProjects.find((entry) => entry.project === name) ??
      runtimeProjects.find((entry) => entry.name === name)
    );
  }
  function membersFor(name: unknown) {
    const runtimeName = runtimeFor(name)?.name ?? name;
    return containers.filter((container) => container.project === runtimeName);
  }
  const [sort, setSort] = useState<{ key: 'name' | 'status'; descending: boolean }>();
  const sortValue = (project: Record<string, unknown>) =>
    String(
      sort?.key === 'status'
        ? (runtimeFor(project.name)?.status ?? runtimeFor(project.name)?.state ?? '')
        : project.name,
    );
  const sortedProjects = sort
    ? [...visibleProjects].sort(
        (a, b) => sortValue(a).localeCompare(sortValue(b)) * (sort.descending ? -1 : 1),
      )
    : visibleProjects;
  function sortHeader(key: 'name' | 'status', label: string) {
    const active = sort?.key === key;
    return (
      <th aria-sort={!active ? 'none' : sort.descending ? 'descending' : 'ascending'}>
        <button
          type="button"
          className="hp-sort-button"
          onClick={() => setSort({ key, descending: active && !sort.descending })}
        >
          {label} <ArrowDownUp size={14} aria-hidden="true" />
        </button>
      </th>
    );
  }
  const managedListed = runtimeProjects.some((entry) => entry.kind === 'managed');
  const unlisted = managedListed ? undefined : application;
  const [showUnlisted, setShowUnlisted] = useState(false);
  const [expandedProject, setExpandedProject] = useState<string>();
  const [showCreate, setShowCreate] = useState(false);
  const selected = records(projects).find((project) => project.name === selectedProject);
  const selectedMembers = membersFor(selectedProject);
  const selectedRuntime = runtimeFor(selectedProject);
  const composeFile =
    files.length === 1 && /\.(?:ya?ml|json)$/i.test(String(files[0]?.name)) ? files[0] : undefined;
  const activeComposeText = typeof composeFile?.content === 'string' ? composeFile.content : '';
  const inspection = result?.action === 'docker_inspect' ? resultRecord(result) : undefined;
  const logsResult = result?.action === 'docker_logs' ? resultRecord(result) : undefined;
  const logs = typeof logsResult?.logs === 'string' ? logsResult.logs : undefined;
  const requestedInventory = useRef(false);
  const requestedCompose = useRef<string>(undefined);
  useEffect(() => {
    if (!enabled) return;
    if (!requestedInventory.current) {
      requestedInventory.current = true;
      if (!inventory) {
        void run('docker', { action: 'inventory' });
        return;
      }
    }
    if (
      selectedProject &&
      (selected || selectedRuntime) &&
      composeProject !== selectedProject &&
      requestedCompose.current !== selectedProject
    ) {
      requestedCompose.current = selectedProject;
      void run('docker', { action: 'compose', project: selectedProject });
    }
  });

  if (selectedProject && projectsStatus !== 'available') {
    return (
      <section className="docker-project-workspace" aria-label="Proyecto Docker">
        <header className="docker-page-heading">
          <div>
            <h3>{selectedProject}</h3>
            <p>Proyecto seleccionado en este servidor.</p>
          </div>
          <button className="button button-small" type="button" onClick={onCloseProject}>
            Volver a Docker Manager
          </button>
        </header>
        {projectsStatus === 'pending' ? (
          <p role="status">Consultando el proyecto…</p>
        ) : projectsStatus === 'error' ? (
          <p role="alert">No se pudo consultar el proyecto Docker.</p>
        ) : projectsStatus === 'unavailable' ? (
          <div className="docker-empty-state" role="status">
            <p>{projectsStatusMessage ?? 'El proyecto no se puede consultar en este momento.'}</p>
            {typeof projectsDiagnostic === 'string' &&
              /^[A-Z][A-Z0-9_]+$/.test(projectsDiagnostic) && (
                <details className="resource-diagnostic-details">
                  <summary>Detalles de la operación</summary>
                  <code>{projectsDiagnostic}</code>
                </details>
              )}
          </div>
        ) : (
          <p role="status">Consultando el estado de administración del proyecto…</p>
        )}
      </section>
    );
  }

  if (selectedProject) {
    return (
      <ProjectWorkspace
        applicationEnvironment={
          !selected && selectedRuntime?.kind === 'managed' ? applicationEnvironment : undefined
        }
        consoleTarget={consoleTarget}
        key={selectedProject}
        project={selected}
        projectName={selectedProject}
        runtime={selectedRuntime}
        containers={selectedMembers}
        inventoryAvailable={Boolean(inventory)}
        inspection={inspection}
        scope={selected ? projectScope : undefined}
        composeText={activeComposeText}
        composeFile={composeFile}
        observedFiles={files}
        composePending={composeProject === selectedProject && composePending}
        composeFailed={composeProject === selectedProject && composeFailed}
        composeValidation={composeValidation}
        result={result}
        logs={logs}
        logsContainer={logsContainer}
        run={run}
        enabled={enabled}
        canUpdate={canUpdate && Boolean(selected)}
        canRemove={canRemove && Boolean(selected)}
        onBack={onCloseProject}
      />
    );
  }

  return (
    <>
      <section className="docker-projects-card" aria-labelledby="docker-projects-title">
        <header className="docker-card-heading">
          <div>
            <h3 id="docker-projects-title">Proyectos de Docker</h3>
          </div>
          <div className="docker-heading-actions">
            <button
              type="button"
              className="hp-icon-button"
              aria-label="Actualizar inventario"
              title="Actualizar inventario"
              disabled={!enabled}
              onClick={() => void run('docker', { action: 'inventory' })}
            >
              <RefreshCw size={16} aria-hidden="true" />
            </button>
            {canInstall && visibleProjects.length === 0 && containers.length === 0 && (
              <button
                className="button button-small"
                disabled={!enabled}
                onClick={() => {
                  if (
                    window.confirm('¿Solicitar la instalación de Docker en este servidor Ubuntu?')
                  )
                    void run('docker', { action: 'install' });
                }}
              >
                Instalar Docker
              </button>
            )}
            {canCreate && (
              <details className="docker-compose-menu">
                <summary className="hp-compose-button">
                  Componer <ChevronDown size={15} aria-hidden="true" />
                </summary>
                <div>
                  <button type="button" onClick={() => setShowCreate((open) => !open)}>
                    Crear proyecto Compose
                  </button>
                </div>
              </details>
            )}
          </div>
        </header>
        {showCreate && canCreate && (
          <ProjectForm
            run={run}
            enabled={enabled}
            validation={composeValidation}
            onCancel={() => setShowCreate(false)}
          />
        )}
        {projectsStatus === 'unavailable' && visibleProjects.length === 0 && (
          <div className="docker-empty-state" role="status">
            <p>
              {projectsStatusMessage ??
                'El inventario Docker no se puede consultar en este momento.'}
            </p>
            {typeof projectsDiagnostic === 'string' &&
              /^[A-Z][A-Z0-9_]+$/.test(projectsDiagnostic) && (
                <details className="resource-diagnostic-details">
                  <summary>Detalles de la operación</summary>
                  <code>{projectsDiagnostic}</code>
                </details>
              )}
          </div>
        )}
        {visibleProjects.length === 0 && !unlisted && projectsStatus !== 'unavailable' && (
          <p className="docker-empty-state" role={inventoryFailed ? 'alert' : 'status'}>
            {inventoryFailed
              ? 'No se pudo consultar el inventario Docker. Puedes actualizar para volver a intentarlo.'
              : projectsStatus === 'pending'
                ? 'Consultando proyectos…'
                : projectsStatus === 'error'
                  ? 'No se pudo consultar la lista de proyectos Docker.'
                  : projectsStatus === 'available'
                    ? 'Todavía no tienes proyectos Docker en este servidor.'
                    : inventoryPending
                      ? 'Consultando proyectos y contenedores…'
                      : inventory
                        ? 'No se encontraron proyectos.'
                        : 'Aún no hay un inventario Docker disponible para este servidor.'}
          </p>
        )}
        {(visibleProjects.length > 0 || unlisted) && (
          <div
            className="docker-project-table-wrap"
            role="region"
            aria-label="Desplazar proyectos"
            tabIndex={0}
          >
            <table className="docker-project-table" aria-label="Proyectos de Docker">
              <thead>
                <tr>
                  {sortHeader('name', 'Nombre del proyecto')}
                  {sortHeader('status', 'Estado')}
                  <th>Acceso</th>
                  <th>Guía</th>
                  <th aria-label="Administrar" />
                </tr>
              </thead>
              <tbody>
                {unlisted && (
                  <>
                    <tr>
                      <td>
                        <button
                          type="button"
                          className="hp-sort-button"
                          aria-expanded={showUnlisted}
                          onClick={() => setShowUnlisted((open) => !open)}
                        >
                          {showUnlisted ? (
                            <ChevronDown size={16} aria-hidden="true" />
                          ) : (
                            <ChevronRight size={16} aria-hidden="true" />
                          )}
                          <strong>{unlisted.name}</strong>
                        </button>
                      </td>
                      <td>{unlisted.status}</td>
                      <td />
                      <td />
                      <td />
                    </tr>
                    {showUnlisted && (
                      <tr>
                        <td colSpan={5}>{applicationEnvironment}</td>
                      </tr>
                    )}
                  </>
                )}
                {sortedProjects.map((project) => {
                  if (typeof project.name !== 'string') return null;
                  const members = membersFor(project.name);
                  const runtime = runtimeFor(project.name);
                  const custom = registered.includes(project);
                  const actionable = custom || runtime?.kind === 'managed';
                  const isExpanded = expandedProject === project.name;
                  const accessUrl = publishedUrl(runtime?.access_url, runtime?.public_url);
                  const guideUrl = publishedUrl(
                    project.documentation_url,
                    project.guide_url,
                    project.quickstart_url,
                  );
                  const status = runtime
                    ? statusLabel(remoteText(runtime, ['status', 'state']))
                    : 'Estado no disponible';
                  return (
                    <ProjectInventoryRows
                      consoleTarget={consoleTarget}
                      key={project.name}
                      project={project}
                      members={members}
                      status={status}
                      accessUrl={accessUrl}
                      guideUrl={guideUrl}
                      expanded={isExpanded}
                      enabled={enabled}
                      canRemove={canRemove && custom}
                      actionable={actionable}
                      inspection={inspection}
                      onInspect={(name) =>
                        void run('docker', { action: 'inspect', container: name })
                      }
                      custom={custom}
                      inventoryAvailable={Boolean(inventory)}
                      onToggle={() =>
                        setExpandedProject(isExpanded ? undefined : (project.name as string))
                      }
                      onManage={() => onManageProject(project.name as string)}
                      onAction={(action) => void run('docker', { action, project: project.name })}
                      onRemove={async () => {
                        if (
                          window.confirm(
                            `¿Eliminar el proyecto ${project.name}? Se comprobará el impacto sobre los datos persistentes.`,
                          )
                        )
                          await run('removeProject', { name: project.name });
                      }}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {!application && !managedListed && !inventoryPending && applicationEnvironment}
    </>
  );
}

const composeProblems: Record<string, string> = {
  COMPOSE_SERVICE_REQUIRED: 'El archivo necesita al menos un servicio.',
  COMPOSE_INVALID: 'El archivo Compose no es válido.',
  COMPOSE_YAML_INVALID: 'El YAML tiene un error de formato.',
  COMPOSE_SYNTAX_INVALID: 'El YAML tiene un error de formato.',
  COMPOSE_TOO_LARGE: 'El archivo supera el tamaño admitido.',
  COMPOSE_PORT_RESERVED:
    'Ese puerto está reservado para el servidor. Publica otro, por ejemplo 8080.',
  COMPOSE_PORT_INVALID: 'Un puerto no es válido.',
  COMPOSE_PORT_PUBLISHED_REQUIRED: 'Indica el puerto del servidor, por ejemplo "8080:80".',
  COMPOSE_BIND_MOUNT_FORBIDDEN: 'No se permiten carpetas del servidor; usa un volumen con nombre.',
  COMPOSE_VOLUME_NAME_REQUIRED: 'Los volúmenes necesitan un nombre.',
  COMPOSE_IMAGE_REQUIRED: 'Cada servicio necesita una imagen.',
  COMPOSE_SERVICES_REQUIRED: 'El archivo necesita al menos un servicio.',
  COMPOSE_INTERPOLATION_UNSUPPORTED: 'No se admiten variables ${…}; escribe el valor.',
  COMPOSE_VARIABLE_UNDEFINED: 'El archivo usa una variable sin definir.',
  COMPOSE_ENVIRONMENT_PASSTHROUGH_UNSUPPORTED: 'Cada variable necesita un valor.',
  COMPOSE_KEY_UNSUPPORTED: 'El archivo usa una opción que no está admitida.',
  COMPOSE_LABEL_RESERVED: 'El archivo usa una etiqueta reservada.',
  COMPOSE_DEPENDENCY_UNKNOWN: 'Un servicio depende de otro que no existe.',
  COMPOSE_NETWORK_UNKNOWN: 'Un servicio usa una red que no está declarada.',
};

function composeProblem(validation: { code?: unknown; path?: unknown }) {
  const code = typeof validation.code === 'string' ? validation.code : '';
  if (!code) return 'No se confirmó la validación.';
  const path = typeof validation.path === 'string' ? ` (${validation.path})` : '';
  return (composeProblems[code] ?? `Revisa el archivo: ${code}`) + path;
}

function ProjectInventoryRows({
  consoleTarget,
  project,
  members,
  status,
  accessUrl,
  guideUrl,
  expanded,
  enabled,
  canRemove,
  actionable,
  inspection,
  onInspect,
  custom,
  inventoryAvailable,
  onToggle,
  onManage,
  onAction,
  onRemove,
}: {
  consoleTarget?: ConsoleTarget;
  project: Record<string, unknown>;
  members: Record<string, unknown>[];
  status: string;
  accessUrl?: string;
  guideUrl?: string;
  expanded: boolean;
  enabled: boolean;
  canRemove: boolean;
  actionable: boolean;
  inspection?: Record<string, unknown>;
  onInspect: (name: string) => void;
  custom: boolean;
  inventoryAvailable: boolean;
  onToggle: () => void;
  onManage: () => void;
  onAction: (action: 'start' | 'stop' | 'restart' | 'recreate' | 'pull' | 'redeploy') => void;
  onRemove: () => void;
}) {
  const projectName = String(project.name);
  return (
    <>
      <tr className="docker-project-row">
        <td>
          <button
            type="button"
            className="docker-project-expander"
            aria-expanded={expanded}
            onClick={onToggle}
          >
            <ChevronDown size={16} aria-hidden="true" data-open={expanded} />
            <span>
              <strong title={projectName}>{projectLabel(projectName, members)}</strong>
              <small>
                {inventoryAvailable
                  ? members.length + (members.length === 1 ? ' contenedor' : ' contenedores')
                  : 'Inventario pendiente'}
              </small>
            </span>
          </button>
        </td>
        <td>
          <span
            className="docker-project-state"
            data-running={/^(ejecutando|en ejecución|running)$/iu.test(String(status))}
          >
            <CircleCheck size={18} aria-hidden="true" />
            {status}
          </span>
        </td>
        <td>
          <div className="docker-row-links">
            {accessUrl && (
              <a href={accessUrl} target="_blank" rel="noreferrer">
                Abrir <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            {consoleTarget && enabled && typeof members[0]?.name === 'string' && (
              <ConsoleLink {...consoleTarget} container={members[0].name}>
                Terminal
              </ConsoleLink>
            )}
          </div>
        </td>
        <td>
          {guideUrl && (
            <a href={guideUrl} target="_blank" rel="noreferrer">
              Documentación <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
        </td>
        <td>
          <div className="docker-row-actions">
            <button
              type="button"
              className="button button-small"
              disabled={!actionable}
              onClick={onManage}
            >
              Administrar
            </button>
            <details className="docker-action-menu" hidden={!actionable}>
              <summary aria-label={`Más acciones para ${projectLabel(projectName, members)}`}>
                ⋮
              </summary>
              <div>
                {(['start', 'stop', 'restart', 'recreate', 'pull', 'redeploy'] as const)
                  .filter((action) => custom || !['pull', 'redeploy'].includes(action))
                  .map((action) => (
                    <button
                      key={action}
                      type="button"
                      disabled={!enabled}
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Solicitar ${dockerActionLabel(action).toLowerCase()} para ${projectName}?`,
                          )
                        )
                          onAction(action);
                      }}
                    >
                      {dockerActionLabel(action)}
                    </button>
                  ))}
                {canRemove && (
                  <button
                    className="danger-text"
                    type="button"
                    disabled={!enabled}
                    onClick={onRemove}
                  >
                    Eliminar proyecto
                  </button>
                )}
              </div>
            </details>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="docker-project-expanded-row">
          <td colSpan={5}>
            <p className="docker-expanded-title">Detalles del contenedor</p>
            {members.length ? (
              <div className="docker-container-grid">
                {members.map((container) => (
                  <DockerContainerCard
                    consoleTarget={consoleTarget}
                    key={String(container.name)}
                    container={container}
                    inspection={inspection}
                    onInspect={onInspect}
                    enabled={enabled && actionable}
                  />
                ))}
              </div>
            ) : (
              <p className="docker-empty-state">Este proyecto no tiene contenedores.</p>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function DockerContainerCard({
  consoleTarget,
  container,
  inspection,
  onInspect,
  enabled,
}: {
  consoleTarget?: ConsoleTarget;
  container: Record<string, unknown>;
  inspection?: Record<string, unknown>;
  onInspect: (name: string) => void;
  enabled: boolean;
}) {
  const usage =
    container.usage && typeof container.usage === 'object'
      ? (container.usage as Record<string, unknown>)
      : undefined;
  const accessUrl = publishedUrl(container.access_url, container.public_url);
  const network = typeof usage?.network === 'string' ? usage.network.split(' / ') : [];
  const inspectionPorts =
    inspection?.name === container.name && inspection?.ports && typeof inspection.ports === 'object'
      ? Object.entries(inspection.ports).flatMap(([port, bindings]) =>
          records(bindings).flatMap((binding) =>
            typeof binding.HostPort === 'string' &&
            /^\d+$/.test(binding.HostPort) &&
            /^\d+\/(tcp|udp|sctp)$/.test(port)
              ? [binding.HostPort + ':' + port]
              : [],
          ),
        )
      : [];
  const ports =
    inspectionPorts.join(', ') ||
    (typeof container.ports === 'string' ? container.ports : undefined);
  const details = inspection?.name === container.name ? inspection : undefined;
  const networks =
    details?.networks && typeof details.networks === 'object'
      ? Object.entries(details.networks).map(([name, address]) =>
          typeof address === 'string' && address ? `${name} (${address})` : name,
        )
      : [];
  const mounts = records(details?.mounts).flatMap((mount) =>
    typeof mount.destination === 'string'
      ? [
          (typeof mount.name === 'string' && mount.name ? mount.name + ' → ' : '') +
            mount.destination +
            (mount.read_write === false ? ' (solo lectura)' : ''),
        ]
      : [],
  );
  return (
    <article className="docker-container-card">
      <header>
        <div>
          {typeof container.name === 'string' ? (
            <button
              type="button"
              className="hp-container-name"
              aria-label="Inspeccionar"
              title={remoteText(container, ['image'])}
              disabled={!enabled}
              onClick={() => onInspect(String(container.name))}
            >
              {shortContainerName(container.name)}
            </button>
          ) : (
            <strong title={remoteText(container, ['image'])}>
              {shortContainerName(remoteText(container, ['name']))}
            </strong>
          )}
        </div>
        <span
          className="docker-container-state"
          data-running={/^(running|up\b)/iu.test(String(container.state ?? container.status))}
        >
          {container.status || container.state
            ? statusLabel(container.status ?? container.state)
            : 'Estado no disponible'}
        </span>
      </header>
      <div className="docker-container-links">
        {ports &&
          (accessUrl ? (
            <a href={accessUrl} target="_blank" rel="noreferrer">
              {ports} <ExternalLink size={13} aria-hidden="true" />
            </a>
          ) : (
            <span>{ports}</span>
          ))}
        {!ports && accessUrl && (
          <a href={accessUrl} target="_blank" rel="noreferrer">
            Abrir <ExternalLink size={13} aria-hidden="true" />
          </a>
        )}
        {consoleTarget && enabled && typeof container.name === 'string' && (
          <ConsoleLink {...consoleTarget} container={container.name}>
            Terminal
          </ConsoleLink>
        )}
      </div>
      <dl>
        <div>
          <dt>CPU</dt>
          <dd>{remoteText(usage, ['cpu', 'cpu_percent'], '—')}</dd>
        </div>
        <div>
          <dt>RAM</dt>
          <dd>{remoteText(usage, ['memory', 'memory_usage'], '—')}</dd>
        </div>
        <div>
          <dt>Tráfico entrante</dt>
          <dd>{network[0] ?? '—'}</dd>
        </div>
        <div>
          <dt>Tráfico saliente</dt>
          <dd>{network[1] ?? '—'}</dd>
        </div>
        {details && (
          <>
            <div>
              <dt>Redes</dt>
              <dd>{networks.join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Volúmenes y montajes</dt>
              <dd>{mounts.join(', ') || 'Sin montajes'}</dd>
            </div>
            <div>
              <dt>Política de reinicio</dt>
              <dd>{remoteText(details, ['restart_policy'], '—')}</dd>
            </div>
            <div>
              <dt>Reinicios</dt>
              <dd>{typeof details.restart_count === 'number' ? details.restart_count : '—'}</dd>
            </div>
          </>
        )}
      </dl>
    </article>
  );
}

function ProjectWorkspace({
  applicationEnvironment,
  consoleTarget,
  project,
  projectName,
  runtime,
  containers,
  inventoryAvailable,
  inspection,
  scope,
  composeText,
  composeFile,
  observedFiles,
  composePending,
  composeFailed,
  composeValidation,
  result,
  logs,
  logsContainer,
  run,
  enabled,
  canUpdate,
  canRemove,
  onBack,
}: {
  applicationEnvironment?: React.ReactNode;
  consoleTarget?: ConsoleTarget;
  project?: Record<string, unknown>;
  projectName: string;
  runtime?: Record<string, unknown>;
  containers: Record<string, unknown>[];
  inventoryAvailable: boolean;
  inspection?: Record<string, unknown>;
  scope?: NonNullable<Parameters<typeof DockerPanel>[0]['projectScope']>;
  composeText: string;
  composeFile?: Record<string, unknown>;
  observedFiles: Record<string, unknown>[];
  composePending: boolean;
  composeFailed: boolean;
  composeValidation?: Record<string, unknown>;
  result?: Record<string, unknown>;
  logs?: string;
  logsContainer?: string;
  run: ManagementRun;
  enabled: boolean;
  canUpdate: boolean;
  canRemove: boolean;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'visual' | 'yaml' | 'logs' | 'domains'>('visual');
  const [draft, setDraft] = useState('');
  const [validated, setValidated] = useState<string>();
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [notice, setNotice] = useState('');
  const [logContainer, setLogContainer] = useState('');
  const [dirty, setDirty] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const revision = typeof project?.revision === 'number' ? project.revision : undefined;
  // En un proyecto propio el contrato entrega la fuente guardada, editable sin pegarla de nuevo.
  // La lectura del servidor sigue redactada y solo sirve de referencia.
  const definition = useQuery({
    queryKey: ['docker-definition', scope?.resourceId, projectName, revision],
    queryFn: () =>
      apiClient.dockerProjectDefinition(
        scope!.connectionId,
        scope!.resourceId,
        scope!.target,
        { project: projectName },
        scope!.csrf!,
      ),
    enabled: Boolean(scope?.csrf && project && canUpdate && enabled),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const savedCompose = definition.data?.item?.compose;
  const loadedCompose =
    savedCompose ?? (typeof composeFile?.content === 'string' ? composeText : '');
  const redacted = savedCompose === undefined && Boolean(loadedCompose);
  const [draftBase, setDraftBase] = useState<{ revision?: number; reference: string }>();
  const [submission, setSubmission] = useState<{ id: string; revision: number }>();
  const draftOutdated = dirty && draftBase?.revision !== revision;
  const applied =
    submission &&
    result?.guest_operation_id === submission.id &&
    result?.action === 'docker_apply' &&
    result?.status === 'succeeded' &&
    resultRecord(result)?.applied === true &&
    revision === submission.revision;
  const source = dirty ? draft : loadedCompose;
  const parsed = useMemo(() => parseComposeServices(source), [source]);
  const validation =
    validationAttempted && composeValidation?.project === projectName
      ? composeValidation
      : undefined;
  const canApply = Boolean(
    enabled &&
    canUpdate &&
    revision !== undefined &&
    dirty &&
    !draftOutdated &&
    validated === draft &&
    validation?.valid === true,
  );

  useEffect(() => {
    if (!dirty) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [dirty]);

  useEffect(() => {
    if (!containers.length) {
      setLogContainer('');
      return;
    }
    setLogContainer((current) =>
      containers.some((container) => container.name === current)
        ? current
        : String(containers[0]?.name ?? ''),
    );
  }, [containers]);

  function changeDraft(value: string) {
    if (!dirty) setDraftBase({ revision, reference: loadedCompose });
    setDirty(true);
    setDraft(value);
    setValidated(undefined);
    setValidationAttempted(false);
    setNotice('');
  }

  async function validateDraft() {
    setValidationAttempted(true);
    const ok = await run('validateProject', { name: projectName, compose: draft });
    setValidated(ok ? draft : undefined);
  }

  async function applyDraft() {
    if (!canApply || draftBase?.revision === undefined) return;
    if (
      !window.confirm(
        `¿Aplicar Compose al proyecto ${projectName}? Se pueden recrear sus servicios.`,
      )
    )
      return;
    const expectedRevision = draftBase.revision;
    const accepted = await run(
      'updateProject',
      { name: projectName, compose: draft, expected_revision: expectedRevision },
      (id) => setSubmission({ id, revision: expectedRevision + 1 }),
    );
    if (accepted) {
      setNotice('Solicitud aceptada. Los contenedores se actualizarán en breve.');
      setValidated(undefined);
    }
  }

  return (
    <section className="docker-project-workspace" aria-label={`Proyecto ${projectName}`}>
      <header className="docker-workspace-heading">
        <div className="docker-workspace-title">
          <h3>Editar proyecto</h3>
          <span className="docker-project-state">
            {remoteText(runtime, ['status', 'state'], 'Estado no disponible')}
          </span>
          {dirty && <span className="docker-draft-state">Cambios sin guardar</span>}
        </div>
        <div className="docker-workspace-actions">
          <button
            type="button"
            className="hp-deploy-button"
            disabled={!canApply}
            onClick={() => void applyDraft()}
          >
            Implementar
          </button>
          <button
            type="button"
            className="hp-cancel-button"
            onClick={() => {
              if (dirty && !window.confirm('¿Descartar el borrador Compose?')) return;
              onBack();
            }}
          >
            Cancelar
          </button>
          {canRemove && (
            <button
              type="button"
              className="hp-icon-button hp-icon-danger"
              aria-label="Eliminar"
              title="Eliminar proyecto"
              disabled={!enabled}
              onClick={() => {
                if (
                  window.confirm(`¿Eliminar el proyecto ${projectName}? Se validará la operación.`)
                )
                  void run('removeProject', { name: projectName }).then((ok) => ok && onBack());
              }}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="hp-icon-button hp-history-button"
            aria-label="Historial"
            title="Historial y configuración actual"
            aria-pressed={showHistory}
            onClick={() => setShowHistory((value) => !value)}
          >
            <ListRestart size={16} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="hp-project-name">
        <label>
          Nombre del proyecto
          <input value={projectLabel(projectName, containers)} readOnly />
        </label>
      </div>
      {(containers.length > 0 || !inventoryAvailable) && (
        <section className="docker-container-band" aria-label="Contenedores del proyecto">
          <strong>Detalles del contenedor</strong>
          {containers.length > 0 ? (
            <div className="docker-container-grid">
              {containers.map((container) => (
                <DockerContainerCard
                  consoleTarget={consoleTarget}
                  key={String(container.name)}
                  container={container}
                  inspection={inspection}
                  onInspect={(name) => void run('docker', { action: 'inspect', container: name })}
                  enabled={enabled}
                />
              ))}
            </div>
          ) : (
            <p>
              <button
                type="button"
                className="button button-small"
                disabled={!enabled}
                onClick={() => void run('docker', { action: 'inventory' })}
              >
                Actualizar inventario
              </button>
            </p>
          )}
        </section>
      )}
      <div className="docker-project-tabs" role="tablist" aria-label="Configuración del proyecto">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'visual'}
          onClick={() => setTab('visual')}
        >
          Editor visual
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'yaml'}
          onClick={() => setTab('yaml')}
        >
          Editor .yaml
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'logs'}
          onClick={() => setTab('logs')}
        >
          Registros
        </button>
        {scope?.csrf && project && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'domains'}
            onClick={() => setTab('domains')}
          >
            Dominios
          </button>
        )}
      </div>
      {tab === 'domains' && scope?.csrf && project && (
        <DockerRoutes
          project={projectName}
          services={parsed.services.map((service) => service.name)}
          scope={{ ...scope, csrf: scope.csrf }}
          enabled={enabled && canUpdate}
        />
      )}
      {composePending && (
        <p className="docker-workspace-message" role="status">
          Consultando el archivo Compose…
        </p>
      )}
      {!composePending && observedFiles.length === 0 && (
        <p className="docker-workspace-message" role={composeFailed ? 'alert' : 'status'}>
          {composeFailed
            ? 'No se pudo consultar la copia observada de Compose.'
            : 'Todavía no hay un archivo Compose para este proyecto.'}
          <button
            type="button"
            className="button button-small"
            disabled={!enabled}
            onClick={() => void run('docker', { action: 'compose', project: projectName })}
          >
            Consultar de nuevo
          </button>
        </p>
      )}
      {showHistory && observedFiles.length > 0 && (
        <details className="managed-project-environment">
          <summary>
            Compose en el servidor
            {revision === undefined ? '' : ' · revisión registrada ' + revision}
          </summary>
          <p>La copia actual oculta los secretos. El borrador se muestra por separado.</p>
          {observedFiles.map((file, index) => (
            <ObservedFile key={index} file={file} />
          ))}
        </details>
      )}
      {showHistory && scope?.csrf && project && (
        <ProjectHistory
          project={projectName}
          scope={{ ...scope, csrf: scope.csrf }}
          enabled={enabled && canUpdate}
          onLoad={(compose, loaded) => {
            if (dirty && !window.confirm('¿Reemplazar el borrador Compose?')) return;
            changeDraft(compose);
            setNotice(
              loaded
                ? `Revisión ${loaded} cargada en el borrador. Valida e implementa para revertir.`
                : 'Definición registrada cargada en el borrador.',
            );
          }}
        />
      )}
      {tab !== 'logs' && tab !== 'domains' && (
        <div className="docker-workspace-editor">
          {tab === 'visual' ? (
            <VisualComposeEditor
              source={source}
              parsed={parsed}
              containers={containers}
              editable={enabled && canUpdate && (dirty || savedCompose !== undefined)}
              onChange={changeDraft}
            />
          ) : (
            <>
              <div className="docker-editor-intro">
                <h4>Gestiona el proyecto con el editor .yaml</h4>
                <p>Añade tu código .yaml para configurar e implementar tu aplicación.</p>
                <h4>Editor de .yaml</h4>
              </div>
              <Suspense fallback={<p role="status">Cargando editor YAML…</p>}>
                {!dirty && redacted && (
                  <p>
                    Vista redactada. Pega el archivo fuente completo como borrador para editarlo y
                    validarlo.
                  </p>
                )}
                {!dirty && redacted && canUpdate && (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={!enabled}
                    onClick={() => changeDraft('')}
                  >
                    Introducir borrador
                  </button>
                )}
                <ComposeYamlEditor
                  value={source}
                  disabled={!enabled || !canUpdate || (redacted && !dirty)}
                  onChange={changeDraft}
                />
              </Suspense>
              {parsed.error && source.trim() && (
                <p className="form-error" role="alert">
                  {parsed.error}
                </p>
              )}
            </>
          )}
          {dirty && draftBase?.reference && (
            <details>
              <summary>Comparar con la revisión base redactada</summary>
              <ComposeDifference reference={draftBase.reference} proposed={draft} />
            </details>
          )}
          <div className="docker-validation-row">
            <div>
              {validation?.valid === true && validated === draft && (
                <span role="status">Compose validado</span>
              )}
              {validation?.valid === false && (
                <span className="form-error" role="alert">
                  {composeProblem(validation)}
                </span>
              )}
              {applied ? (
                <span role="status">Cambios aplicados. Revisión {revision}.</span>
              ) : (
                notice && <span role="status">{notice}</span>
              )}
              {draftOutdated && !applied && (
                <span role="status">
                  El proyecto cambió. Descarta el borrador y vuelve a consultar.
                </span>
              )}
              {revision === undefined && dirty && (
                <span>No hay una revisión sobre la que aplicar cambios.</span>
              )}
            </div>
            {dirty && (
              <button
                type="button"
                className="button button-small"
                disabled={
                  !enabled ||
                  !canUpdate ||
                  draftOutdated ||
                  !draft.trim() ||
                  Boolean(parsed.error) ||
                  draft.length > 16384
                }
                onClick={() => void validateDraft()}
              >
                Validar Compose
              </button>
            )}
          </div>
        </div>
      )}
      <details
        className="docker-environment-workspace"
        hidden={tab === 'logs' || tab === 'domains'}
      >
        <summary>
          <h4>Entorno</h4>
          <ChevronDown size={18} aria-hidden="true" />
        </summary>
        {applicationEnvironment ??
          (scope ? (
            <ProjectVariables
              name={projectName}
              scope={scope}
              enabled={enabled && scope.canApply}
              canRevealSecrets={scope.canReveal === true}
              csrf={scope.csrf}
              run={run}
              operation={result}
            />
          ) : (
            <p>Las variables no están disponibles para este proyecto.</p>
          ))}
      </details>
      {tab === 'logs' && (
        <LogViewer
          key={logContainer}
          loadOnOpen
          source={logsContainer === logContainer ? logs : undefined}
          target={logContainer || projectName}
          busy={Boolean(result?.status === 'queued' || result?.status === 'running')}
          failed={logsContainer === logContainer && result?.status === 'failed'}
          enabled={enabled && Boolean(logContainer)}
          controls={
            <label>
              Contenedor
              <select
                value={logContainer}
                onChange={(event) => setLogContainer(event.target.value)}
              >
                <option value="">Seleccionar contenedor</option>
                {containers.map((container) => (
                  <option key={String(container.name)} value={String(container.name)}>
                    {shortContainerName(String(container.name))}
                  </option>
                ))}
              </select>
            </label>
          }
          read={(tail) => void run('docker', { action: 'logs', container: logContainer, tail })}
        />
      )}
    </section>
  );
}

function ObservedFile({ file }: { file: Record<string, unknown> }) {
  const [open, setOpen] = useState(false);
  const name = typeof file.name === 'string' ? file.name : 'Archivo actual';
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{name}</summary>
      {open && (
        <Suspense fallback={<p role="status">Cargando archivo…</p>}>
          {typeof file.content === 'string' ? (
            <ObservedComposeViewer content={file.content} name={name} />
          ) : (
            <p>No se pudo leer el contenido del archivo.</p>
          )}
        </Suspense>
      )}
    </details>
  );
}

type ParsedCompose = {
  error?: string;
  visualLocked?: boolean;
  services: {
    name: string;
    image?: string;
    ports?: unknown;
    volumes?: unknown;
    environment?: unknown;
    restart?: unknown;
  }[];
};

function parseComposeServices(source: string): ParsedCompose {
  if (source.length > 20_000)
    return { error: 'El documento supera el tamaño de análisis del editor.', services: [] };
  if (!source.trim())
    return { error: 'El proyecto todavía no tiene un borrador Compose.', services: [] };
  try {
    const doc = parseDocument(source, { uniqueKeys: true, strict: true });
    if (doc.errors.length)
      return { error: 'YAML inválido. Revisa la sintaxis y las claves duplicadas.', services: [] };
    let visualLocked = doc.warnings.length > 0;
    visit(doc, (_key, node) => {
      if (
        isAlias(node) ||
        ((isScalar(node) || isMap(node) || isSeq(node)) && (node.anchor || node.tag))
      )
        visualLocked = true;
    });
    const servicesNode = doc.getIn(['services'], true);
    if (!isMap(servicesNode))
      return { error: 'La clave services debe contener un mapa Compose.', services: [] };
    const services = servicesNode.items.flatMap((pair) => {
      if (!isScalar(pair.key) || typeof pair.key.value !== 'string' || !isMap(pair.value))
        return [];
      const entry = pair.value;
      const read = (key: string) => entry.get(key, true);
      const image = read('image');
      return [
        {
          name: pair.key.value,
          ...(isScalar(image) && typeof image.value === 'string' ? { image: image.value } : {}),
          ports: read('ports'),
          volumes: read('volumes'),
          environment: read('environment'),
          restart: read('restart'),
        },
      ];
    });
    return { services, visualLocked };
  } catch {
    return { error: 'No se pudo interpretar este YAML sin modificar su contenido.', services: [] };
  }
}

function VisualComposeEditor({
  source,
  parsed,
  containers,
  editable,
  onChange,
}: {
  source: string;
  parsed: ParsedCompose;
  containers: Record<string, unknown>[];
  editable: boolean;
  onChange: (source: string) => void;
}) {
  const [newName, setNewName] = useState('');
  const [newImage, setNewImage] = useState('');
  const [adding, setAdding] = useState(false);
  const [serviceError, setServiceError] = useState('');
  const [editing, setEditing] = useState<string>();
  if (!source.trim() && containers.length)
    return (
      <section className="docker-visual-editor">
        <div className="docker-editor-intro">
          <h4>Gestiona el contenedor con el editor visual</h4>
          <p>Esta aplicación está administrada: sus ajustes se cambian desde Entorno.</p>
        </div>
        <div className="docker-compose-service-grid">
          {containers.map((container) => (
            <article className="docker-compose-service-card" key={String(container.name)}>
              <header>
                <div className="docker-service-symbol" aria-hidden="true">
                  <Puzzle size={20} />
                </div>
                <div>
                  <strong>
                    {typeof container.service === 'string' && container.service
                      ? container.service
                      : shortContainerName(String(container.name))}
                  </strong>
                  <small title={remoteText(container, ['image'])}>
                    {remoteText(container, ['image'], 'Imagen no publicada').split('@')[0]}
                  </small>
                </div>
              </header>
            </article>
          ))}
        </div>
      </section>
    );
  if (parsed.error)
    return (
      <p className="docker-workspace-message" role="status">
        {parsed.error} El YAML permanece disponible en su pestaña y no se ha descartado ningún
        campo.
      </p>
    );
  const mutable = editable && !parsed.visualLocked;
  function removeService(name: string) {
    if (
      !window.confirm(
        `¿Quitar ${name} del borrador Compose? El cambio no se aplica hasta validarlo e implementarlo.`,
      )
    )
      return;
    const doc = parseDocument(source, { uniqueKeys: true, strict: true });
    if (doc.errors.length) return;
    doc.deleteIn(['services', name]);
    onChange(doc.toString({ lineWidth: 0 }));
  }
  function addService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mutable || !/^[a-z0-9][a-z0-9_-]{0,40}$/.test(newName) || !newImage.trim()) return;
    const doc = parseDocument(source, { uniqueKeys: true, strict: true });
    if (doc.errors.length) return;
    if (doc.hasIn(['services', newName])) {
      setServiceError('Ya existe un servicio con ese nombre.');
      return;
    }
    setServiceError('');
    doc.setIn(['services', newName], { image: newImage.trim() });
    onChange(doc.toString({ lineWidth: 0 }));
    setNewName('');
    setNewImage('');
    setAdding(false);
  }
  return (
    <section className="docker-visual-editor">
      <div className="docker-editor-intro">
        <h4>Gestiona el contenedor con el editor visual</h4>
        <p>Puedes crear varios contenedores conectados entre sí.</p>
      </div>
      {parsed.visualLocked && (
        <p role="status">
          Este documento usa referencias o etiquetas YAML. Edítalo en la pestaña YAML para
          conservarlas.
        </p>
      )}
      <div className="docker-compose-service-grid">
        {parsed.services.map((service) => {
          const runtime = containers.find((container) => container.service === service.name);
          return (
            <article className="docker-compose-service-card" key={service.name}>
              <header>
                <div className="docker-service-symbol" aria-hidden="true">
                  <Puzzle size={20} />
                </div>
                <div>
                  <strong>{service.name}</strong>
                  <small title={service.image}>
                    {service.image?.replace(/@sha256:([0-9a-f]{12})[0-9a-f]+/, '@sha256:$1…') ??
                      'Imagen no declarada'}
                  </small>
                </div>
                {runtime && <span>{remoteText(runtime, ['status', 'state'])}</span>}
                {mutable && (
                  <div className="hp-service-actions">
                    <button
                      type="button"
                      className="hp-icon-button"
                      aria-label="Editar servicio"
                      title="Editar servicio"
                      onClick={() => setEditing(service.name)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="hp-icon-button hp-icon-danger"
                      aria-label="Quitar del borrador"
                      title="Quitar del borrador"
                      onClick={() => removeService(service.name)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </header>
              {mutable && editing === service.name && (
                <ComposeServiceEditor
                  key={source}
                  source={source}
                  name={service.name}
                  onCancel={() => setEditing(undefined)}
                  onSave={(updated) => {
                    onChange(updated);
                    setEditing(undefined);
                  }}
                />
              )}
            </article>
          );
        })}
        {parsed.services.length === 0 && (
          <p className="docker-empty-state">El archivo no tiene servicios.</p>
        )}
      </div>
      {mutable && (
        <div className="docker-add-service">
          <div className="hp-add-row">
            <span className="hp-key-icon" aria-hidden="true">
              <Puzzle size={18} />
            </span>
            <strong>Añadir nuevo contenedor</strong>
            <button
              type="button"
              className="hp-compose-button"
              aria-expanded={adding}
              onClick={() => setAdding((open) => !open)}
            >
              + Contenedor
            </button>
          </div>
          {adding && (
            <form onSubmit={addService}>
              <label>
                Nombre del servicio
                <input
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  pattern="[a-z0-9][a-z0-9_\-]{0,40}"
                  required
                />
              </label>
              <label>
                Imagen Docker
                <input
                  value={newImage}
                  onChange={(event) => setNewImage(event.target.value)}
                  placeholder="imagen:tag"
                  required
                />
              </label>
              <button className="button button-small" type="submit">
                Agregar
              </button>
              {serviceError && (
                <p role="alert" className="form-error">
                  {serviceError}
                </p>
              )}
            </form>
          )}
        </div>
      )}
    </section>
  );
}

function resultRecord(value?: Record<string, unknown>): Record<string, unknown> | undefined {
  return value?.result && typeof value.result === 'object'
    ? (value.result as Record<string, unknown>)
    : undefined;
}

function dockerActionLabel(action: string) {
  return (
    (
      {
        start: 'Iniciar',
        stop: 'Detener',
        restart: 'Reiniciar',
        recreate: 'Recrear',
        pull: 'Actualizar imágenes',
        redeploy: 'Desplegar de nuevo',
      } as Record<string, string>
    )[action] ?? action
  );
}

function publishedUrl(...values: unknown[]): string | undefined {
  return values.find((value): value is string => {
    if (typeof value !== 'string') return false;
    try {
      const url = new URL(value);
      return (
        url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
      );
    } catch {
      return false;
    }
  });
}

function ProjectVariables({
  name,
  scope,
  enabled,
  run,
  operation,
  canRevealSecrets,
  csrf,
}: {
  name: string;
  scope: NonNullable<Parameters<typeof DockerPanel>[0]['projectScope']>;
  enabled: boolean;
  run: ManagementRun;
  operation?: Record<string, unknown>;
  canRevealSecrets?: boolean;
  csrf?: string;
}) {
  const query = useManagementRead(
    scope.connectionId,
    scope.resourceId,
    'projectVariables',
    true,
    name,
    scope.target,
  );
  const data = query.isSuccess ? { ...query.data.item, available: true } : undefined;
  return (
    <div className="hp-project-environment">
      {query.isPending ? (
        <p role="status">Consultando variables…</p>
      ) : query.isError ? (
        <p role="alert">No se pudieron consultar las variables de este proyecto.</p>
      ) : (
        <EnvironmentPanel
          projectName={name}
          data={data}
          run={run}
          operation={operation}
          enabled={enabled && scope.canApply && !query.isFetching}
          revealContractPublished={scope.canReveal === true}
          revealScopeGranted={scope.canReveal === true}
          canRevealSecrets={canRevealSecrets === true}
          revealSecret={
            scope.canReveal && csrf
              ? async (variableName, signal) => {
                  const { item } = await apiClient.revealDockerProjectVariable(
                    scope.connectionId,
                    scope.resourceId,
                    scope.target,
                    name,
                    variableName,
                    csrf,
                    signal,
                  );
                  return item.value;
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function ProjectForm({
  run,
  enabled,
  validation,
  onCancel,
}: {
  run: ManagementRun;
  enabled: boolean;
  validation?: Record<string, unknown>;
  onCancel: () => void;
}) {
  const [name, setName] = useState('');
  const [compose, setCompose] = useState('services: {}\n');
  const [visual, setVisual] = useState(true);
  const [fileError, setFileError] = useState('');
  const [validated, setValidated] = useState<{ name: string; compose: string }>();
  const [attempted, setAttempted] = useState(false);
  const [url, setUrl] = useState('');
  const source = url.trim();
  // La definición es el archivo editado o, si se indica, la URL desde la que se importa.
  const definition = source ? { source_url: source } : { compose };
  const draftKey = source || compose;
  const parsed = useMemo(() => parseComposeServices(compose), [compose]);
  const validatedDraft = validated?.name === name && validated.compose === draftKey;
  const currentValidation = attempted && validation?.project === name ? validation : undefined;

  function change(value: string) {
    setCompose(value);
    setValidated(undefined);
    setAttempted(false);
  }

  return (
    <section className="docker-workspace-editor" aria-label="Crear proyecto Compose">
      <div className="docker-card-heading">
        <h3>Crear proyecto Compose</h3>
        <button type="button" className="button button-small" onClick={onCancel}>
          Volver a proyectos
        </button>
      </div>
      <label>
        Nombre del proyecto
        <input
          value={name}
          disabled={!enabled}
          maxLength={31}
          onChange={(event) => {
            setName(event.target.value);
            setValidated(undefined);
            setAttempted(false);
          }}
        />
      </label>
      <label>
        Importar desde URL (opcional)
        <input
          type="url"
          value={url}
          disabled={!enabled}
          placeholder="https://github.com/usuario/repositorio"
          onChange={(event) => {
            setUrl(event.target.value);
            setValidated(undefined);
            setAttempted(false);
          }}
        />
      </label>
      <div className="resource-actions">
        <button
          type="button"
          className="button button-small"
          aria-pressed={visual}
          onClick={() => setVisual(true)}
        >
          Editor visual
        </button>
        <button
          type="button"
          className="button button-small"
          aria-pressed={!visual}
          onClick={() => setVisual(false)}
        >
          Editor .yaml
        </button>
        <label>
          Importar Compose
          <input
            type="file"
            accept=".yaml,.yml,.json"
            disabled={!enabled}
            onChange={async (event) => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = '';
              if (!file) return;
              setFileError('');
              if (file.size > 65536) {
                setFileError('El archivo supera el tamaño admitido.');
                return;
              }
              try {
                const value = await file.text();
                if (value.length > 16384) {
                  setFileError('El archivo supera los 16 384 caracteres admitidos.');
                  return;
                }
                change(value);
                setVisual(false);
              } catch {
                setFileError('No se pudo leer el archivo local.');
              }
            }}
          />
        </label>
      </div>
      {fileError && (
        <p role="alert" className="form-error">
          {fileError}
        </p>
      )}
      {visual ? (
        <VisualComposeEditor
          source={compose}
          parsed={parsed}
          containers={[]}
          editable={enabled}
          onChange={change}
        />
      ) : (
        <Suspense fallback={<p role="status">Cargando editor YAML…</p>}>
          <ComposeYamlEditor value={compose} disabled={!enabled} onChange={change} />
        </Suspense>
      )}
      {parsed.error && !visual && (
        <p role="alert" className="form-error">
          {parsed.error}
        </p>
      )}
      {compose.length > 16384 && <p role="alert">Máximo 16 384 caracteres.</p>}
      {currentValidation?.valid === false && (
        <p className="form-error" role="alert">
          {composeProblem(currentValidation)}
        </p>
      )}
      <div className="resource-actions">
        <button
          type="button"
          className="button button-small"
          disabled={
            !enabled ||
            !/^[a-z][a-z0-9-]{0,30}$/.test(name) ||
            (source
              ? !source.startsWith('https://')
              : Boolean(parsed.error) || compose.length > 16384)
          }
          onClick={async () => {
            setAttempted(true);
            setValidated(
              (await run('validateProject', { name, ...definition }))
                ? { name, compose: draftKey }
                : undefined,
            );
          }}
        >
          Validar Compose
        </button>
        <button
          type="button"
          className="button button-primary button-small"
          disabled={!enabled || !validatedDraft}
          onClick={async () => {
            if (await run('createProject', { name, ...definition })) onCancel();
          }}
        >
          Crear proyecto
        </button>
      </div>
    </section>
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
        <del key={'old-' + index}>
          <span className="compose-diff-line">{firstChanged + index + 1}</span>
          {'- ' + line + '\n'}
        </del>
      ))}
      {added.map((line, index) => (
        <ins key={'new-' + index}>
          <span className="compose-diff-line">{firstChanged + index + 1}</span>
          {'+ ' + line + '\n'}
        </ins>
      ))}
    </pre>
  ) : (
    <p>La propuesta coincide con la configuración activa redactada.</p>
  );
}
