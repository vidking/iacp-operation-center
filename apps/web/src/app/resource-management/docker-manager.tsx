import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { isAlias, isMap, isScalar, isSeq, parseDocument, visit } from 'yaml';
import { apiClient } from '@iacoc/api-client';
import { statusLabel } from '../format';
import { useManagementRead } from '../query';
import { EnvironmentPanel } from './environment';
import { LogViewer } from './log-viewer';
import { ComposeServiceEditor } from './compose-service-editor';
import { remoteText } from '../provisioning/model';
import { records, type ManagementRun } from './evidence-model';
import { RuntimeUsage } from './runtime-usage';
import { ProjectHistory } from './project-history';
import { ConsoleLink } from './console-link';

const ComposeYamlEditor = lazy(() => import('./compose-yaml-editor'));
const ObservedComposeViewer = lazy(() =>
  import('./compose-yaml-editor').then((module) => ({ default: module.ObservedComposeViewer })),
);

type ConsoleTarget = { connectionId: string; instanceId: string };

export function DockerPanel({
  consoleTarget,
  projectScope,
  inventory,
  inventoryPending,
  inventoryFailed,
  observedAt,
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
  observedAt?: unknown;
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
  const [expandedProject, setExpandedProject] = useState<string>();
  const [showCreate, setShowCreate] = useState(false);
  const [logSelection, setLogSelection] = useState<{ project: string; container: string }>();
  const selected = records(projects).find((project) => project.name === selectedProject);
  const selectedMembers = membersFor(selectedProject);
  const selectedRuntime = runtimeFor(selectedProject);
  const composeFile =
    files.length === 1 && /\.(?:ya?ml|json)$/i.test(String(files[0]?.name)) ? files[0] : undefined;
  const activeComposeText = typeof composeFile?.content === 'string' ? composeFile.content : '';
  const inspection = result?.action === 'docker_inspect' ? resultRecord(result) : undefined;
  const logsResult = result?.action === 'docker_logs' ? resultRecord(result) : undefined;
  const logs = typeof logsResult?.logs === 'string' ? logsResult.logs : undefined;
  const initialContainerForProject =
    logSelection?.project === selectedProject ? logSelection?.container : undefined;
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
      !initialContainerForProject &&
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
          <p role="status">Consultando el proyecto publicado por IACP…</p>
        ) : projectsStatus === 'error' ? (
          <p role="alert">No se pudo consultar el proyecto Docker en IACP.</p>
        ) : projectsStatus === 'unavailable' ? (
          <div className="docker-empty-state" role="status">
            <p>
              {projectsStatusMessage ??
                'IACP no puede consultar este proyecto en su estado actual.'}
            </p>
            {typeof projectsDiagnostic === 'string' &&
              /^[A-Z][A-Z0-9_]+$/.test(projectsDiagnostic) && (
                <details className="resource-diagnostic-details">
                  <summary>Diagnóstico de IACP</summary>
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
        initialContainer={initialContainerForProject}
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
              className="button button-small"
              disabled={!enabled}
              onClick={() => void run('docker', { action: 'inventory' })}
            >
              Actualizar inventario
            </button>
            {canInstall && (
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
                <summary className="button button-primary button-small">Componer⌄</summary>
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
                'IACP no puede consultar el inventario Docker en el estado actual. Esta respuesta no confirma que el servidor carezca de proyectos.'}
            </p>
            {typeof projectsDiagnostic === 'string' &&
              /^[A-Z][A-Z0-9_]+$/.test(projectsDiagnostic) && (
                <details className="resource-diagnostic-details">
                  <summary>Diagnóstico de IACP</summary>
                  <code>{projectsDiagnostic}</code>
                </details>
              )}
          </div>
        )}
        {visibleProjects.length === 0 && projectsStatus !== 'unavailable' && (
          <p className="docker-empty-state" role={inventoryFailed ? 'alert' : 'status'}>
            {inventoryFailed
              ? 'No se pudo consultar el inventario Docker. Puedes actualizar para volver a intentarlo.'
              : projectsStatus === 'pending'
                ? 'Consultando proyectos publicados por IACP…'
                : projectsStatus === 'error'
                  ? 'No se pudo consultar la lista de proyectos Docker de IACP.'
                  : projectsStatus === 'available'
                    ? 'IACP confirma que este servidor no tiene proyectos Docker administrados registrados.'
                    : inventoryPending
                      ? 'Consultando proyectos y contenedores en IACP…'
                      : inventory
                        ? 'IACP no devolvió proyectos para este servidor.'
                        : 'Aún no hay un inventario Docker disponible para este servidor.'}
          </p>
        )}
        {visibleProjects.length > 0 && (
          <div
            className="docker-project-table-wrap"
            role="region"
            aria-label="Desplazar proyectos"
            tabIndex={0}
          >
            <table className="docker-project-table" aria-label="Proyectos de Docker">
              <thead>
                <tr>
                  <th>Nombre del proyecto</th>
                  <th>Estado</th>
                  <th>Acceso</th>
                  <th>Guía</th>
                  <th aria-label="Administrar" />
                </tr>
              </thead>
              <tbody>
                {visibleProjects.map((project) => {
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
                    : 'Estado sin publicar';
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
                      onManage={() => {
                        setLogSelection(undefined);
                        onManageProject(project.name as string);
                      }}
                      onAction={(action) => void run('docker', { action, project: project.name })}
                      onRemove={async () => {
                        if (
                          window.confirm(
                            `¿Eliminar el proyecto ${project.name}? IACP validará el impacto sobre sus recursos persistentes.`,
                          )
                        )
                          await run('removeProject', { name: project.name });
                      }}
                      onContainerLogs={(container) => {
                        if (typeof project.name !== 'string') return;
                        setLogSelection({ project: project.name, container });
                        onManageProject(project.name);
                      }}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {inventory && (
          <section className="docker-inventory-footnote" aria-label="Inventario de Docker">
            <span className="docker-inventory-count">
              {containers.length} {containers.length === 1 ? 'contenedor' : 'contenedores'}
            </span>
            {(['images', 'networks', 'volumes'] as const).map(
              (kind) =>
                Array.isArray(inventory[kind]) && (
                  <details key={kind} className="resource-editor">
                    <summary>
                      {{ images: 'Imágenes', networks: 'Redes', volumes: 'Volúmenes' }[kind]} (
                      {records(inventory[kind]).length})
                    </summary>
                    <ul>
                      {records(inventory[kind]).map((entry, index) => (
                        <li key={index}>
                          {remoteText(entry, ['name', 'repository'])} ·{' '}
                          {remoteText(entry, ['tag', 'driver'])}
                        </li>
                      ))}
                    </ul>
                  </details>
                ),
            )}
            <RuntimeUsage inventory={inventory} observedAt={observedAt} />
          </section>
        )}
      </section>
    </>
  );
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
  onContainerLogs,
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
  onContainerLogs: (container: string) => void;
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
            <span aria-hidden="true">{expanded ? '⌄' : '›'}</span>
            <span>
              <strong>{projectName}</strong>
              <small>
                {inventoryAvailable
                  ? members.length + (members.length === 1 ? ' contenedor' : ' contenedores')
                  : 'Inventario pendiente'}
                {typeof project.revision === 'number' ? ' · Revisión ' + project.revision : ''}
              </small>
            </span>
          </button>
        </td>
        <td>
          <span
            className="docker-project-state"
            data-running={/^(ejecutando|en ejecución|running)$/iu.test(String(status))}
          >
            {status}
          </span>
        </td>
        <td>
          {accessUrl ? (
            <a href={accessUrl} target="_blank" rel="noreferrer">
              Abrir ↗
            </a>
          ) : (
            <span className="docker-unpublished">Sin acceso publicado</span>
          )}
        </td>
        <td>
          {guideUrl ? (
            <a href={guideUrl} target="_blank" rel="noreferrer">
              Documentación ↗
            </a>
          ) : (
            <span className="docker-unpublished">Sin guía publicada</span>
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
              <summary aria-label={`Más acciones para ${projectName}`}>⋮</summary>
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
            <div className="docker-expanded-heading">
              <div>
                <strong>Detalles del contenedor</strong>
                <span>Los accesos y métricas aparecen solo si IACP los publica.</span>
              </div>
              <button
                type="button"
                className="button button-small"
                disabled={!actionable}
                onClick={onManage}
              >
                Administrar proyecto
              </button>
            </div>
            {members.length ? (
              <div className="docker-container-grid">
                {members.map((container) => (
                  <DockerContainerCard
                    consoleTarget={consoleTarget}
                    key={String(container.name)}
                    container={container}
                    onLogs={onContainerLogs}
                    inspection={inspection}
                    onInspect={onInspect}
                    enabled={enabled && actionable}
                  />
                ))}
              </div>
            ) : (
              <p className="docker-empty-state">
                IACP no publicó contenedores asociados a este proyecto.
              </p>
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
  onLogs,
  enabled,
}: {
  consoleTarget?: ConsoleTarget;
  container: Record<string, unknown>;
  inspection?: Record<string, unknown>;
  onInspect: (name: string) => void;
  onLogs: (name: string) => void;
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
          <strong>{remoteText(container, ['name'])}</strong>
          <small>{remoteText(container, ['image'])}</small>
        </div>
        <span className="docker-container-state">
          {container.status || container.state
            ? statusLabel(container.status ?? container.state)
            : 'Estado sin publicar'}
        </span>
      </header>
      <dl>
        <div>
          <dt>Salud</dt>
          <dd>{remoteText(container, ['health'], 'Sin dato')}</dd>
        </div>
        <div>
          <dt>Puertos publicados</dt>
          <dd>{ports ?? 'Sin dato'}</dd>
        </div>
        <div>
          <dt>CPU</dt>
          <dd>{remoteText(usage, ['cpu', 'cpu_percent'], 'Sin dato')}</dd>
        </div>
        <div>
          <dt>RAM</dt>
          <dd>{remoteText(usage, ['memory', 'memory_usage'], 'Sin dato')}</dd>
        </div>
        <div>
          <dt>Tráfico entrante</dt>
          <dd>{network[0] ?? 'Sin dato'}</dd>
        </div>
        <div>
          <dt>Tráfico saliente</dt>
          <dd>{network[1] ?? 'Sin dato'}</dd>
        </div>
        {details && (
          <>
            <div>
              <dt>Redes</dt>
              <dd>{networks.join(', ') || 'Sin dato'}</dd>
            </div>
            <div>
              <dt>Volúmenes y montajes</dt>
              <dd>{mounts.join(', ') || 'Sin montajes'}</dd>
            </div>
            <div>
              <dt>Política de reinicio</dt>
              <dd>{remoteText(details, ['restart_policy'], 'Sin dato')}</dd>
            </div>
            <div>
              <dt>Reinicios</dt>
              <dd>
                {typeof details.restart_count === 'number' ? details.restart_count : 'Sin dato'}
              </dd>
            </div>
          </>
        )}
      </dl>
      <footer>
        {typeof container.name === 'string' && (
          <button
            type="button"
            className="button button-small"
            disabled={!enabled}
            onClick={() => onInspect(String(container.name))}
          >
            Inspeccionar
          </button>
        )}
        {accessUrl && (
          <a href={accessUrl} target="_blank" rel="noreferrer">
            Abrir acceso publicado ↗
          </a>
        )}
        {typeof container.name === 'string' && (
          <button
            type="button"
            className="button button-small"
            disabled={!enabled}
            onClick={() => onLogs(container.name as string)}
          >
            Registros
          </button>
        )}
        {consoleTarget && enabled && typeof container.name === 'string' && (
          <ConsoleLink
            {...consoleTarget}
            container={container.name}
            className="button button-small"
          >
            Terminal
          </ConsoleLink>
        )}
      </footer>
    </article>
  );
}

function ProjectWorkspace({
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
  initialContainer,
  run,
  enabled,
  canUpdate,
  canRemove,
  onBack,
}: {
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
  initialContainer?: string;
  run: ManagementRun;
  enabled: boolean;
  canUpdate: boolean;
  canRemove: boolean;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<'visual' | 'yaml' | 'logs'>(initialContainer ? 'logs' : 'visual');
  const [draft, setDraft] = useState('');
  const [validated, setValidated] = useState<string>();
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [notice, setNotice] = useState('');
  const [logContainer, setLogContainer] = useState(initialContainer ?? '');
  const [dirty, setDirty] = useState(false);
  const revision = typeof project?.revision === 'number' ? project.revision : undefined;
  const loadedCompose = typeof composeFile?.content === 'string' ? composeText : '';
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
        `¿Aplicar Compose al proyecto ${projectName}? IACP puede recrear sus servicios.`,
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
      setNotice(
        'IACP aceptó la solicitud. La revisión aplicada y los contenedores se confirmarán con evidencia actualizada.',
      );
      setValidated(undefined);
    }
  }

  return (
    <section className="docker-project-workspace" aria-label={`Proyecto ${projectName}`}>
      <header className="docker-workspace-heading">
        <button
          type="button"
          className="button button-small"
          onClick={() => {
            if (!dirty || window.confirm('¿Descartar el borrador Compose?')) onBack();
          }}
        >
          ← Proyectos
        </button>
        <div className="docker-workspace-title">
          <span>Administrador de Docker / Proyecto</span>
          <h3>{projectName}</h3>
          <p>
            {remoteText(runtime, ['status', 'state'], 'Estado sin publicar')}
            {revision === undefined ? '' : ` · Revisión ${revision}`}
            {typeof composeFile?.name === 'string' ? ` · ${composeFile.name}` : ''}
          </p>
        </div>
        <div className="docker-workspace-actions">
          {dirty && <span className="docker-draft-state">Cambios sin guardar</span>}
          {canRemove && (
            <button
              type="button"
              className="button button-small button-danger"
              disabled={!enabled}
              onClick={() => {
                if (
                  window.confirm(
                    `¿Eliminar el proyecto ${projectName}? IACP validará la operación.`,
                  )
                )
                  void run('removeProject', { name: projectName }).then((ok) => ok && onBack());
              }}
            >
              Eliminar
            </button>
          )}
          <button
            type="button"
            className="button button-small"
            disabled={!dirty}
            onClick={() => {
              setDirty(false);
              setDraftBase(undefined);
              setDraft('');
              setValidated(undefined);
              setValidationAttempted(false);
              setNotice('Se descartaron los cambios locales.');
            }}
          >
            Cancelar cambios
          </button>
          <button
            type="button"
            className="button button-primary button-small"
            disabled={!canApply}
            onClick={() => void applyDraft()}
          >
            Implementar
          </button>
        </div>
      </header>
      {(containers.length > 0 || !inventoryAvailable) && (
        <section className="docker-container-band" aria-label="Contenedores del proyecto">
          <strong>Contenedores del proyecto</strong>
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
                  onLogs={(name) => {
                    setLogContainer(name);
                    setTab('logs');
                  }}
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
      </div>
      {composePending && (
        <p className="docker-workspace-message" role="status">
          Consultando la copia observada de Compose en IACP…
        </p>
      )}
      {!composePending && observedFiles.length === 0 && (
        <p className="docker-workspace-message" role={composeFailed ? 'alert' : 'status'}>
          {composeFailed
            ? 'No se pudo consultar la copia observada de Compose.'
            : 'IACP todavía no publicó el archivo Compose para este proyecto.'}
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
      {tab !== 'logs' && observedFiles.length > 0 && (
        <details className="managed-project-environment">
          <summary>
            Compose observado en el invitado
            {revision === undefined ? '' : ' · revisión registrada ' + revision}
          </summary>
          <p>
            IACP devuelve una copia redactada. El borrador de edición y su revisión base se muestran
            por separado.
          </p>
          {observedFiles.map((file, index) => (
            <ObservedFile key={index} file={file} />
          ))}
        </details>
      )}
      {tab !== 'logs' && scope?.csrf && project && (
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
      {tab !== 'logs' && (
        <div className="docker-workspace-editor">
          {tab === 'visual' ? (
            <VisualComposeEditor
              source={source}
              parsed={parsed}
              containers={containers}
              editable={enabled && canUpdate && dirty}
              onChange={changeDraft}
            />
          ) : (
            <>
              <div className="docker-editor-intro">
                <h4>Gestiona el proyecto con el editor .yaml</h4>
                <p>
                  El borrador se comparte con el editor visual. Los campos Compose que no se
                  representan se conservan.
                </p>
              </div>
              <Suspense fallback={<p role="status">Cargando editor YAML…</p>}>
                {!dirty && loadedCompose && (
                  <p>
                    Vista redactada. Pega el archivo fuente completo como borrador para editarlo y
                    validarlo.
                  </p>
                )}
                {!dirty && loadedCompose && canUpdate && (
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
                  disabled={!enabled || !canUpdate || Boolean(loadedCompose && !dirty)}
                  onChange={changeDraft}
                />
              </Suspense>
              {parsed.error && (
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
                <span role="status">Compose validado por IACP</span>
              )}
              {validation?.valid === false && (
                <span className="form-error" role="alert">
                  {[validation.code, validation.path]
                    .filter((part) => typeof part === 'string')
                    .join(' · ') || 'IACP no confirmó la validación.'}
                </span>
              )}
              {applied ? (
                <span role="status">IACP confirmó la revisión Compose {revision}.</span>
              ) : (
                notice && <span role="status">{notice}</span>
              )}
              {draftOutdated && !applied && (
                <span role="status">
                  La revisión cambió en IACP. Descarta el borrador y vuelve a consultar antes de
                  editar.
                </span>
              )}
              {revision === undefined && (
                <span>IACP no publicó una revisión para aplicar cambios.</span>
              )}
            </div>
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
          </div>
        </div>
      )}
      <section className="docker-environment-workspace" hidden={tab === 'logs'}>
        <h4>Entorno del proyecto</h4>
        <p>
          Las variables se consultan y guardan por el contrato de entorno de proyectos de IACP; los
          valores protegidos solo se muestran mediante una solicitud individual autorizada.
        </p>
        {scope ? (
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
          <p>IACP no publica un adaptador de variables para este alcance.</p>
        )}
      </section>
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
                    {String(container.name)}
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
  const name = typeof file.name === 'string' ? file.name : 'Archivo publicado';
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{name}</summary>
      {open && (
        <Suspense fallback={<p role="status">Cargando archivo…</p>}>
          {typeof file.content === 'string' ? (
            <ObservedComposeViewer content={file.content} name={name} />
          ) : (
            <p>IACP no publicó el contenido del archivo.</p>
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
  const [serviceError, setServiceError] = useState('');
  const [editing, setEditing] = useState<string>();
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
        `¿Quitar ${name} del borrador Compose? El cambio no se aplica hasta que IACP lo valide y se implemente.`,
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
  }
  return (
    <section className="docker-visual-editor">
      <div className="docker-editor-intro">
        <h4>Gestiona los contenedores con el editor visual</h4>
        <p>Los campos avanzados y no representados se conservan en el YAML original.</p>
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
                  ⬡
                </div>
                <div>
                  <strong>{service.name}</strong>
                  <small>{service.image ?? 'Imagen no declarada'}</small>
                </div>
                <span>
                  {runtime
                    ? remoteText(runtime, ['status', 'state'], 'Estado sin publicar')
                    : 'Sin estado asociado'}
                </span>
              </header>
              <div className="docker-service-facts">
                <span>
                  {isSeq(service.ports)
                    ? `${service.ports.items.length} puertos`
                    : 'Puertos según Compose'}
                </span>
                <span>
                  {isSeq(service.volumes)
                    ? `${service.volumes.items.length} volúmenes`
                    : 'Volúmenes según Compose'}
                </span>
                <span>{service.environment ? 'Variables declaradas' : 'Sin entorno inline'}</span>
              </div>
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
              <footer>
                {mutable && editing !== service.name && (
                  <button
                    type="button"
                    className="button button-small"
                    onClick={() => setEditing(service.name)}
                  >
                    Editar servicio
                  </button>
                )}
                {mutable && (
                  <button
                    type="button"
                    className="button button-small button-danger"
                    onClick={() => removeService(service.name)}
                  >
                    Quitar del borrador
                  </button>
                )}
              </footer>
            </article>
          );
        })}
        {parsed.services.length === 0 && (
          <p className="docker-empty-state">No hay servicios Compose en el archivo publicado.</p>
        )}
      </div>
      {mutable && (
        <form className="docker-add-service" onSubmit={addService}>
          <div>
            <strong>Añadir nuevo contenedor</strong>
            <span>La configuración se añade al borrador compartido con el editor YAML.</span>
          </div>
          <label>
            Nombre del servicio
            <input
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              pattern="[a-z0-9][a-z0-9_-]{0,40}"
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
          <button className="button button-primary button-small" type="submit">
            + Contenedor
          </button>
          {serviceError && (
            <p role="alert" className="form-error">
              {serviceError}
            </p>
          )}
        </form>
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
    <details className="managed-project-environment">
      <summary>Variables y secretos del proyecto</summary>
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
    </details>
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
  const parsed = useMemo(() => parseComposeServices(compose), [compose]);
  const validatedDraft = validated?.name === name && validated.compose === compose;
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
          {[currentValidation.code, currentValidation.path]
            .filter((part) => typeof part === 'string')
            .join(' · ') || 'IACP no confirmó la validación.'}
        </p>
      )}
      <div className="resource-actions">
        <button
          type="button"
          className="button button-small"
          disabled={
            !enabled ||
            !/^[a-z][a-z0-9-]{0,30}$/.test(name) ||
            Boolean(parsed.error) ||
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
          type="button"
          className="button button-primary button-small"
          disabled={!enabled || !validatedDraft}
          onClick={async () => {
            if (await run('createProject', { name, compose })) onCancel();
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
