import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  Check,
  CheckCircle2,
  CircleOff,
  Clock3,
  Cpu,
  Filter,
  LockKeyhole,
  MonitorCog,
  PlugZap,
  PowerOff,
  RefreshCw,
  Server,
  Settings2,
  Trash2,
  UserRoundPlus,
  Layers3,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from '@tanstack/react-router';
import { GlassSurface } from '@iacoc/ui';
import { ApiError, apiClient, type ServiceCreateInput } from '@iacoc/api-client';
import type {
  Connection,
  ConnectionGrant,
  Density,
  FontScale,
  InstanceDeleteRequest,
  InstanceProvisionRequest,
  Role,
  Theme,
  User,
} from '@iacoc/contracts';
import {
  useConnections,
  useApplications,
  useEvents,
  useIncidents,
  useImages,
  useInstance,
  useInstances,
  useOperation,
  useProvisioningJob,
  useOperations,
  useOverview,
  useOverviewSourceSnapshots,
  useNetworkProfiles,
  usePlans,
  useSession,
  useServiceInstances,
  useServiceWorkers,
  useSettings,
  useUsers,
  useWorkers,
} from './query';
import type { OverviewSourceSnapshot } from './query';
import {
  DetailModal,
  EvidenceState,
  FreshnessIndicator,
  LoginRequired,
  PageFrame,
  UnavailableState,
} from './components';

type LoginForm = { username: string; password: string };

export function HomeRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: '/app/overview', replace: true });
  }, [navigate]);
  return null;
}

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useStateMessage();
  const { register, handleSubmit, formState } = useForm<LoginForm>();

  async function submit(values: LoginForm) {
    setError(null);
    try {
      await apiClient.login(values.username, values.password);
      await queryClient.invalidateQueries({ queryKey: ['session'] });
      await navigate({ to: '/app/overview' });
    } catch {
      setError('No fue posible iniciar sesión. Verifica la identidad local autorizada.');
    }
  }

  return (
    <div className="login-shell">
      <div className="login-brand">
        <img src="/branding/iacp-mark.svg" alt="" className="brand-mark large" />
        <span className="eyebrow">Infrastructure as Code</span>
        <h1>Operation Center</h1>
        <p>Una consola técnica para observar y solicitar acciones autorizadas por IACP.</p>
      </div>
      <GlassSurface className="login-card">
        <div className="card-icon">
          <LockKeyhole size={20} />
        </div>
        <span className="eyebrow">Sesión local</span>
        <h2>Entrar al workspace</h2>
        <p className="muted-copy">
          No existen usuarios predeterminados. Usa una identidad creada por el administrador.
        </p>
        <form onSubmit={handleSubmit(submit)} className="form-stack">
          <label>
            Usuario
            <input {...register('username', { required: true })} autoComplete="username" />
          </label>
          <label>
            Contraseña
            <input
              {...register('password', { required: true })}
              type="password"
              autoComplete="current-password"
            />
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          <button className="button button-primary" disabled={formState.isSubmitting} type="submit">
            {formState.isSubmitting ? 'Validando...' : 'Continuar'}
          </button>
        </form>
      </GlassSurface>
    </div>
  );
}

function useStateMessage() {
  const [value, setValue] = useState<string | null>(null);
  return [value, setValue] as const;
}

export function OverviewPage() {
  const session = useSession();
  const overview = useOverview(Boolean(session.data?.authenticated));
  const connections = useConnections(Boolean(session.data?.authenticated));
  const snapshots = useOverviewSourceSnapshots(
    connections.data ?? [],
    Boolean(session.data?.authenticated),
  );
  if (session.isPending)
    return (
      <PageFrame
        eyebrow="COMMAND CENTER"
        title="Overview"
        description="Estado real de la plataforma."
      >
        <div className="module-grid">
          <GlassSurface className="loading-state">
            <span>Verificando sesión...</span>
          </GlassSurface>
        </div>
      </PageFrame>
    );
  if (!session.data?.authenticated)
    return (
      <PageFrame
        eyebrow="COMMAND CENTER"
        title="Overview"
        description="Estado real de la plataforma."
      >
        <LoginRequired />
      </PageFrame>
    );
  const activeConnections = connections.data?.filter((connection) => connection.active) ?? [];
  const connected = activeConnections.length > 0;
  const operationalData = overview.data ?? null;
  return (
    <PageFrame
      eyebrow="COMMAND CENTER"
      title="Overview"
      description="Centro de mando consolidado con evidencia real de cada fuente autorizada."
    >
      <div className="overview-dashboard">
        <GlassSurface className="overview-hero">
          <div className="hero-copy">
            <div className="overview-kicker">
              <span className="eyebrow">Estado del workspace</span>
              <FreshnessIndicator
                updatedAt={overview.dataUpdatedAt}
                fetching={overview.isFetching || connections.isFetching}
                label="workspace"
              />
            </div>
            <h2>{connected ? 'Operación IACP en marcha' : 'Workspace desconectado'}</h2>
            <p>
              {operationalData?.message ??
                'Cargando el alcance autorizado y las primeras observaciones publicadas.'}
            </p>
          </div>
          <div className={['hero-status-card', connected ? 'hero-status-live' : ''].join(' ')}>
            {connected ? <CheckCircle2 size={28} /> : <CircleOff size={28} />}
            <strong>
              {connected ? `${activeConnections.length} fuentes activas` : 'Sin alcance remoto'}
            </strong>
            <span>{connected ? 'Lectura autorizada' : 'Conecta una fuente para observarla'}</span>
          </div>
        </GlassSurface>

        <div className="overview-kpi-grid">
          <MetricCard
            icon={<Server size={18} />}
            label="Fuentes activas"
            value={String(activeConnections.length)}
          />
          <MetricCard
            icon={<MonitorCog size={18} />}
            label="Instancias visibles"
            value={overviewVisibleCount(snapshots, 'instances')}
          />
          <MetricCard
            icon={<Activity size={18} />}
            label="Operaciones activas"
            value={overviewActiveOperations(snapshots)}
          />
          <MetricCard
            icon={<PlugZap size={18} />}
            label="Workers observados"
            value={overviewVisibleCount(snapshots, 'workers')}
          />
          <MetricCard
            icon={<CircleOff size={18} />}
            label="Incidencias visibles"
            value={overviewVisibleCount(snapshots, 'incidents')}
          />
        </div>

        <GlassSurface className="overview-sources-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">FUENTES AUTORIZADAS</span>
              <h3>Salud por ControlPlaneV2</h3>
            </div>
            <ArrowUpRight size={18} />
          </div>
          {snapshots.length > 0 ? (
            <div className="overview-source-grid">
              {snapshots.map((snapshot) => (
                <OverviewSourceCard key={snapshot.connection.id} snapshot={snapshot} />
              ))}
            </div>
          ) : (
            <EvidenceState
              title={connections.isPending ? 'Cargando fuentes' : 'Sin fuentes activas'}
              reason={
                connections.isPending
                  ? 'La estructura del tablero está lista; esperamos la lista autorizada de conexiones.'
                  : 'No hay conexiones LIVE autorizadas para consolidar en Overview.'
              }
            />
          )}
        </GlassSurface>

        <GlassSurface className="overview-activity-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ACTIVIDAD RECIENTE</span>
              <h3>Operaciones y eventos publicados</h3>
            </div>
            <FreshnessIndicator
              updatedAt={overviewSnapshotUpdatedAt(snapshots)}
              fetching={overviewSnapshotFetching(snapshots)}
              label="actividad"
            />
          </div>
          <OverviewActivity snapshots={snapshots} />
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

type SnapshotResource = 'instances' | 'workers' | 'incidents';

function resourceItems(query: { data?: unknown }): Record<string, unknown>[] {
  const data = query.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  const items = (data as { items?: unknown }).items;
  return Array.isArray(items)
    ? items.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
    : [];
}

function observationItems(snapshot: OverviewSourceSnapshot): Record<string, unknown> {
  const data = snapshot.workers.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
  const observation = (data as { observability?: unknown }).observability;
  return observation && typeof observation === 'object' && !Array.isArray(observation)
    ? (observation as Record<string, unknown>)
    : {};
}

function overviewVisibleCount(
  snapshots: OverviewSourceSnapshot[],
  resource: SnapshotResource,
): string {
  if (snapshots.length === 0) return '0';
  const queries = snapshots.map((snapshot) => snapshot[resource]);
  if (queries.some((query) => query.isPending && !query.data)) return '…';
  if (queries.some((query) => query.isError && !query.data)) return 'No disponible';
  if (resource === 'instances') {
    const counts = queries.map((query) => {
      const page =
        query.data && typeof query.data === 'object' && !Array.isArray(query.data)
          ? (query.data as { page?: { total?: unknown } }).page
          : undefined;
      return typeof page?.total === 'number' ? page.total : resourceItems(query).length;
    });
    return String(counts.reduce((sum, count) => sum + count, 0));
  }
  const items = snapshots.flatMap((snapshot) => resourceItems(snapshot[resource]));
  if (resource === 'workers' && items.length === 0) return 'No publicado';
  return String(items.length);
}

function overviewActiveOperations(snapshots: OverviewSourceSnapshot[]): string {
  const values = snapshots
    .map((snapshot) => observationItems(snapshot).active_operations)
    .filter((value): value is number => typeof value === 'number');
  if (values.length === 0)
    return snapshots.some((snapshot) => snapshot.workers.isPending) ? '…' : 'No publicado';
  return String(values.reduce((total, value) => total + value, 0));
}

function overviewSnapshotUpdatedAt(snapshots: OverviewSourceSnapshot[]): number | undefined {
  const timestamps = snapshots.flatMap((snapshot) => [
    snapshot.instances.dataUpdatedAt,
    snapshot.serviceInstances.dataUpdatedAt,
    snapshot.operations.dataUpdatedAt,
    snapshot.events.dataUpdatedAt,
    snapshot.workers.dataUpdatedAt,
    snapshot.incidents.dataUpdatedAt,
  ]);
  return Math.max(...timestamps.filter(Boolean)) || undefined;
}

function overviewSnapshotFetching(snapshots: OverviewSourceSnapshot[]): boolean {
  return snapshots.some((snapshot) =>
    [
      snapshot.instances,
      snapshot.serviceInstances,
      snapshot.operations,
      snapshot.events,
      snapshot.workers,
      snapshot.incidents,
    ].some((query) => query.isFetching),
  );
}

function OverviewSourceCard({ snapshot }: { snapshot: OverviewSourceSnapshot }) {
  const { connection } = snapshot;
  return (
    <div className="overview-source-card">
      <div className="overview-source-heading">
        <div>
          <span className="source-badge">
            {connection.name.includes('production') ? 'PROD' : 'DEV'}
          </span>
          <h4>{connection.name}</h4>
          <small>{connection.endpoint}</small>
        </div>
        <span className={['state-chip', statusClass(connection.status)].join(' ')}>
          {statusLabel(connection.status)}
        </span>
      </div>
      <div className="overview-source-facts">
        <EvidenceRow label="KVM" value={overviewCountText(snapshot.instances)} />
        <EvidenceRow label="Servicios" value={overviewCountText(snapshot.serviceInstances)} />
        <EvidenceRow label="Operaciones" value={overviewCountText(snapshot.operations)} />
        <EvidenceRow label="Eventos" value={overviewCountText(snapshot.events)} />
        <EvidenceRow label="Workers" value={overviewCountText(snapshot.workers, true)} />
      </div>
      <FreshnessIndicator
        updatedAt={overviewSnapshotUpdatedAt([snapshot])}
        fetching={overviewSnapshotFetching([snapshot])}
        label="fuente"
      />
    </div>
  );
}

function overviewCountText(
  query: { data?: unknown; isPending: boolean; isError?: boolean },
  workers = false,
): string {
  if (query.isPending && !query.data) return '…';
  if (query.isError && !query.data) return 'No disponible';
  if (query.data && typeof query.data === 'object' && !Array.isArray(query.data)) {
    const page = (query.data as { page?: { total?: unknown } }).page;
    if (typeof page?.total === 'number') return String(page.total);
  }
  const count = resourceItems(query).length;
  return workers && count === 0 ? 'No publicado' : String(count);
}

function OverviewActivity({ snapshots }: { snapshots: OverviewSourceSnapshot[] }) {
  const records = snapshots
    .flatMap((snapshot) => [
      ...resourceItems(snapshot.operations).map((item) => ({ item, kind: 'operation', snapshot })),
      ...resourceItems(snapshot.events).map((item) => ({ item, kind: 'event', snapshot })),
    ])
    .sort((left, right) => evidenceTimestamp(right.item) - evidenceTimestamp(left.item))
    .slice(0, 8);
  if (records.length === 0)
    return (
      <EvidenceState
        title="Esperando actividad publicada"
        reason="Las fuentes aún no han entregado operaciones o eventos para esta vista."
      />
    );
  return (
    <div className="overview-activity-list">
      {records.map(({ item, kind, snapshot }, index) => (
        <div
          className="overview-activity-row"
          key={String(firstRemoteValue(item, ['operation_id', 'event_id', 'id']) ?? index)}
        >
          <span
            className={[
              'activity-type',
              kind === 'operation' ? 'activity-type-operation' : '',
            ].join(' ')}
          >
            {kind === 'operation' ? 'OP' : 'EV'}
          </span>
          <div className="primary-cell">
            <strong>{operationTitle(item)}</strong>
            <span>
              {remoteText(item, ['instance_name', 'instance_id'], 'Instancia no publicada')}
            </span>
          </div>
          <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
            {statusLabel(normalizedStatus(item))}
          </span>
          <span className="activity-source">{snapshot.connection.name}</span>
          <time>
            {formatRemoteDate(firstRemoteValue(item, ['occurred_at', 'updated_at', 'created_at']))}
          </time>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <GlassSurface className="metric-card" interactive>
      <span className="metric-icon">{icon}</span>
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
    </GlassSurface>
  );
}

function EvidenceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="evidence-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const modules = {
  instances: ['INVENTORY', 'Instances', 'Inventario técnico publicado por IACP.'],
  provisioning: [
    'CONTROL PLANE',
    'Provisioning',
    'Solicitudes técnicas sujetas al contrato OpenAPI y a las decisiones de IACP.',
  ],
  operations: ['AUDIT TRAIL', 'Operations', 'Historial global de operaciones, estados y fases.'],
  events: ['EVENT STREAM', 'Events', 'Feed incremental de eventos auditables con correlación.'],
  workers: [
    'TELEMETRY',
    'Workers & Queues',
    'Representación de Control Plane, queues y workers sin inferencias.',
  ],
  incidents: [
    'RECOVERY',
    'Incidents & Recovery',
    'Diagnóstico y recuperación autorizada de estados inciertos.',
  ],
  users: [
    'ADMINISTRATION',
    'Users & Access',
    'Identidades locales y permisos efectivos del tenant.',
  ],
  settings: [
    'PREFERENCES',
    'Settings',
    'Preferencias de usuario y configuración funcional segura.',
  ],
} as const;

export function ModulePage({ module }: { module: keyof typeof modules }) {
  const session = useSession();
  const [eyebrow, title, description] = modules[module];
  return (
    <PageFrame eyebrow={eyebrow} title={title} description={description}>
      {!session.data?.authenticated && !session.isPending ? (
        <LoginRequired />
      ) : (
        <EvidenceState
          title="Datos no publicados"
          reason="La ruta está disponible; esta capacidad aparece cuando IACP la publique y la sesión tenga permiso."
        />
      )}
    </PageFrame>
  );
}

function useActiveConnectionId(connections: Connection[] | undefined) {
  const [connectionId, setConnectionId] = useState<string | null>(null);
  useEffect(() => {
    if (!connectionId || !connections?.some((connection) => connection.id === connectionId)) {
      setConnectionId(connections?.find((connection) => connection.active)?.id ?? null);
    }
  }, [connectionId, connections]);
  return [connectionId, setConnectionId] as const;
}

function ConnectionSelector({
  connections,
  value,
  onChange,
}: {
  connections: Connection[];
  value: string | null;
  onChange: (value: string) => void;
}) {
  const active = connections.filter((connection) => connection.active);
  return (
    <label className="resource-selector">
      Fuente activa
      <select value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled>
          Selecciona una fuente
        </option>
        {active.map((connection) => (
          <option key={connection.id} value={connection.id}>
            {connection.name} · {connection.endpoint}
          </option>
        ))}
      </select>
    </label>
  );
}

function firstRemoteValue(item: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = item[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return null;
}

function remoteText(item: Record<string, unknown>, keys: string[], fallback = 'No publicado') {
  const value = firstRemoteValue(item, keys);
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : fallback;
  if (value && typeof value === 'object') return JSON.stringify(value);
  return value === null ? fallback : String(value);
}

function InstanceIpCell({
  connectionId,
  instanceId,
  item,
}: {
  connectionId: string | null;
  instanceId: string;
  item: Record<string, unknown>;
}) {
  const listedIps = firstRemoteValue(item, ['ip_addresses']);
  const hasListedIps =
    (Array.isArray(listedIps) && listedIps.length > 0) ||
    (typeof listedIps === 'string' && listedIps.trim().length > 0);
  const detail = useInstance(connectionId, instanceId, !hasListedIps);
  if (hasListedIps)
    return <span className="value-cell ip-cell">{remoteText(item, ['ip_addresses'])}</span>;
  if (!instanceId) return <span className="value-cell ip-cell">Instancia no asociada</span>;
  if (detail.isPending)
    return <span className="value-cell ip-cell">Consultando detalle IACP…</span>;
  if (detail.isError)
    return <span className="value-cell ip-cell">Detalle de red no disponible</span>;
  return (
    <span className="value-cell ip-cell">
      {remoteText(detail.data?.item ?? {}, ['ip_addresses'], 'IACP no publicó IP')}
    </span>
  );
}

function formatRemoteDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'No publicado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CR');
}

function evidenceTimestamp(item: Record<string, unknown>): number {
  const value = firstRemoteValue(item, [
    'occurred_at',
    'updated_at',
    'finished_at',
    'created_at',
    'observed_at',
  ]);
  if (typeof value !== 'string') return 0;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function newestFirst<T extends Record<string, unknown>>(items: T[]): T[] {
  return [...items].sort((left, right) => evidenceTimestamp(right) - evidenceTimestamp(left));
}

function humanize(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'Ejecución técnica';
  return value.replace(/[._-]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function operationTitle(item: Record<string, unknown>): string {
  const payload =
    item.payload && typeof item.payload === 'object'
      ? (item.payload as Record<string, unknown>)
      : null;
  const kind = String(
    firstRemoteValue(item, ['kind', 'operation', 'command', 'power_action', 'action']) ??
      firstRemoteValue(payload ?? {}, ['command', 'power_action', 'action']) ??
      '',
  );
  const code = String(firstRemoteValue(item, ['code', 'phase']) ?? '');
  const key = `${kind} ${code}`.toLowerCase();
  if (key.includes('network') && (key.includes('discover') || key.includes('query'))) {
    return 'Consultando red';
  }
  if (key.includes('network') && key.includes('initialize')) return 'Inicializando red';
  if (key.includes('power') && (key.includes('shutdown') || key.includes('stop'))) {
    return 'Apagando instancia';
  }
  if (key.includes('power') && key.includes('start')) return 'Encendiendo instancia';
  if (key.includes('power') && key.includes('reboot')) return 'Reiniciando instancia';
  if (key.includes('delete') || key.includes('destroy') || key.includes('elimin')) {
    return 'Eliminando instancia';
  }
  if (key.includes('create') || key.includes('provision') || key.includes('apply')) {
    return 'Aprovisionando instancia';
  }
  if (key.includes('plan')) return 'Preparando aprovisionamiento';
  if (key.includes('access') || key.includes('verify')) return 'Verificando acceso';
  if (key.includes('wait') || key.includes('pending')) return 'Esperando confirmación';
  if (!kind || ['no publicado', 'not published', 'unknown'].includes(kind.trim().toLowerCase())) {
    return code ? humanize(code) : 'Operación técnica';
  }
  return humanize(kind);
}

function publishedWorkerId(item: Record<string, unknown>): string | null {
  const value = firstRemoteValue(item, ['worker_id', 'workerId', 'worker']);
  return typeof value === 'string' && value ? value : null;
}

function normalizedStatus(item: Record<string, unknown>): string {
  return String(firstRemoteValue(item, ['normalized_status', 'status', 'phase']) ?? 'unknown');
}

function statusLabel(value: unknown): string {
  const status = String(value ?? 'unknown').toLowerCase();
  const labels: Record<string, string> = {
    ready: 'Lista',
    stopped: 'Apagada',
    running: 'Ejecutando',
    provisioning: 'Aprovisionando',
    pending: 'Pendiente',
    deleting: 'Eliminando',
    deleted: 'Eliminada',
    queued: 'En cola',
    completed: 'Completada',
    succeeded: 'Completada',
    success: 'Completada',
    failed: 'Fallida',
    uncertain: 'Incierta',
    stale: 'Obsoleta',
    unknown: 'Desconocida',
    idle: 'Disponible',
    healthy: 'Saludable',
  };
  return labels[status] ?? humanize(status);
}

function statusClass(value: unknown): string {
  const status = String(value ?? 'unknown').toLowerCase();
  if (['ready', 'running', 'completed', 'succeeded', 'success', 'healthy', 'idle'].includes(status))
    return 'state-good';
  if (['failed', 'uncertain', 'stale'].includes(status)) return 'state-bad';
  if (['queued', 'pending', 'provisioning', 'deleting'].includes(status)) return 'state-warn';
  return 'state-neutral';
}

function energyLabel(value: unknown): string {
  if (value === 'running') return 'Encendida';
  if (value === 'stopped') return 'Apagada';
  return statusLabel(value);
}

function ActiveConnectionRequired({
  connections,
  connectionId,
  onChange,
}: {
  connections: Connection[];
  connectionId: string | null;
  onChange: (value: string) => void;
}) {
  const active = connections.some((connection) => connection.active);
  return active ? (
    <ConnectionSelector connections={connections} value={connectionId} onChange={onChange} />
  ) : (
    <EvidenceState
      title="Sin conexión seleccionada"
      reason="Activa y confirma al menos una conexión ControlPlaneV2 desde Connectors."
    />
  );
}

export function InstancesPage() {
  const queryClient = useQueryClient();
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [status, setStatus] = useState('active');
  const [name, setName] = useState('');
  const [offset, setOffset] = useState(0);
  const [serviceOffset, setServiceOffset] = useState(0);
  const [instanceActionId, setInstanceActionId] = useState<string | null>(null);
  const [instanceActionMessage, setInstanceActionMessage] = useState<string | null>(null);
  const [instanceActionError, setInstanceActionError] = useState<string | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<Record<string, unknown> | null>(null);
  const query = {
    limit: 200,
    offset,
    include_deleted: status === 'deleted' || status === 'all',
    ...(status === 'active' || status === 'all'
      ? { status: 'all' }
      : status === 'deleted'
        ? { status: 'deleted' }
        : status === 'stopped'
          ? { status: 'stopped' }
          : { status }),
    ...(name.trim() ? { name: name.trim() } : {}),
  };
  useEffect(() => setOffset(0), [connectionId, status, name]);
  useEffect(() => setServiceOffset(0), [connectionId]);
  const instances = useInstances(connectionId, Boolean(session.data?.authenticated), query);
  const services = useServiceInstances(
    connectionId,
    Boolean(session.data?.authenticated),
    serviceOffset,
  );
  const serviceItems = (services.data?.items ?? []).filter((item) => {
    if (!name.trim()) return true;
    return String(item.name ?? '')
      .toLowerCase()
      .includes(name.trim().toLowerCase());
  });
  const isAdministrator = session.data?.user?.role === 'Administrador';
  const csrfToken = session.data?.csrfToken;
  async function instanceAction(action: 'shutdown' | 'delete', item: Record<string, unknown>) {
    if (!connectionId || !csrfToken || !isAdministrator) return;
    const instanceId = String(item.instance_id ?? item.id ?? '');
    const instanceName = String(item.name ?? item.instance_name ?? instanceId);
    const powerState = String(item.power_state ?? item.power ?? '').toLowerCase();
    if (!instanceId) return;
    if (action === 'delete' && powerState !== 'stopped') {
      setInstanceActionError(
        'Apaga la instancia y espera a que IACP confirme el estado Apagada antes de eliminarla.',
      );
      return;
    }
    const confirmation =
      action === 'shutdown'
        ? `Solicitar a IACP el apagado de “${instanceName}” (${instanceId})?`
        : `Eliminar “${instanceName}” (${instanceId}) de forma permanente? Esta acción no se puede deshacer.`;
    if (!window.confirm(confirmation)) return;
    setInstanceActionId(instanceId);
    setInstanceActionError(null);
    setInstanceActionMessage(null);
    try {
      let deleteRequest: InstanceDeleteRequest = { confirm: true };
      if (action === 'delete') {
        const latestOperation =
          item.latest_operation && typeof item.latest_operation === 'object'
            ? (item.latest_operation as Record<string, unknown>)
            : {};
        const operationId = String(latestOperation.operation_id ?? item.operation_id ?? '');
        const needsRecoveryCheck = ['uncertain', 'deleting'].includes(
          String(item.status ?? '').toLowerCase(),
        );
        if (operationId && (needsRecoveryCheck || latestOperation.operation_id)) {
          try {
            const operation = await apiClient.operation(connectionId, operationId);
            const deletion = operation.item.deletion;
            if (deletion && typeof deletion === 'object') {
              const progress = deletion as Record<string, unknown>;
              if (progress.recovery_required === true) {
                const planSha256 = progress.plan_sha256;
                if (typeof planSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(planSha256)) {
                  throw new Error(
                    'IACP requiere recuperar la eliminación, pero no publicó el plan firmado necesario. Se requiere intervención en el contrato/API de IACP.',
                  );
                }
                deleteRequest = { confirm: true, operationId, planSha256 };
              } else if (needsRecoveryCheck) {
                throw new Error(
                  'IACP no publicó una recuperación autorizada para esta operación incierta. No se inició otro borrado.',
                );
              }
            } else if (needsRecoveryCheck) {
              throw new Error(
                'IACP no publicó el progreso de borrado de esta operación incierta. No se inició otro borrado.',
              );
            }
          } catch (cause) {
            if (cause instanceof Error && cause.message.startsWith('IACP ')) {
              throw cause;
            }
            if (needsRecoveryCheck) {
              throw new Error(
                'No se pudo leer la operación incierta en IACP; se detuvo la eliminación para no iniciar un lifecycle duplicado.',
              );
            }
          }
        } else if (needsRecoveryCheck) {
          throw new Error(
            'La instancia tiene estado incierto, pero IACP no publicó el identificador de operación para recuperarla.',
          );
        }
      }
      const result =
        action === 'shutdown'
          ? await apiClient.shutdownInstance(connectionId, instanceId, csrfToken)
          : await apiClient.deleteInstance(connectionId, instanceId, deleteRequest, csrfToken);
      setInstanceActionMessage(
        `${instanceName}: IACP respondió HTTP ${result.status}; el inventario se actualizará con el estado publicado.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
      ]);
    } catch (cause) {
      setInstanceActionError(
        cause instanceof ApiError
          ? `${instanceName}: ${cause.message} · ${cause.code}`
          : cause instanceof Error
            ? `${instanceName}: ${cause.message}`
            : `${instanceName}: no se pudo completar la acción.`,
      );
    } finally {
      setInstanceActionId(null);
    }
  }
  const visibleInstances =
    instances.data?.items.filter((item) => {
      const remoteStatus = String(item.status ?? '').toLowerCase();
      if (status === 'active') return remoteStatus !== 'deleted';
      if (status === 'all') return true;
      if (status === 'deleted') return remoteStatus === 'deleted';
      if (status === 'stopped') {
        return remoteStatus !== 'deleted' && item.power_state === 'stopped';
      }
      return true;
    }) ?? [];
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="INVENTORY"
        title="Instances"
        description="Inventario técnico publicado por IACP."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="INVENTORY"
      title="Instances"
      description="Inventario técnico por fuente IACP, sin inferir datos ausentes."
    >
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="filter-bar">
          <label>
            <Filter size={15} />
            Estado
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="active">Todas no eliminadas</option>
              <option value="ready">Lista / encendida</option>
              <option value="stopped">Apagada / lista</option>
              <option value="pending">Pendiente</option>
              <option value="provisioning">Aprovisionando</option>
              <option value="failed">Fallida</option>
              <option value="deleting">Eliminando</option>
              <option value="deleted">Eliminadas</option>
              <option value="all">Todos, incluidas eliminadas</option>
            </select>
          </label>
          <label className="filter-search">
            Buscar instancia
            <input
              value={name}
              placeholder="nombre técnico"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <span className="live-caption">
            <Activity size={14} /> Evidencia IACP · {visibleInstances.length} registros
          </span>
        </div>
        {instanceActionMessage ? (
          <p className="muted-copy" role="status">
            {instanceActionMessage}
          </p>
        ) : null}
        {instanceActionError ? (
          <p className="form-error" role="alert">
            {instanceActionError}
          </p>
        ) : null}
        {instances.isPending ? <p className="muted-copy">Cargando inventario...</p> : null}
        {instances.isError ? (
          <EvidenceState
            title="Inventario no disponible"
            tone="error"
            reason={
              instances.error instanceof ApiError
                ? `${instances.error.message} · ${instances.error.code}`
                : 'La lectura de inventario de KVM falló para esta fuente. Revisa el conector y vuelve a actualizar.'
            }
          />
        ) : null}
        {visibleInstances.length === 0 && !instances.isPending && !instances.isError ? (
          <EvidenceState
            title="Sin instancias para este filtro"
            reason="La fuente respondió correctamente, pero no publicó registros que coincidan."
          />
        ) : null}
        <div className="data-table" role="table" aria-label="Inventario de instancias">
          <div className="data-table-head instance-grid" role="row">
            <span>Instancia</span>
            <span>Estado</span>
            <span>Energía</span>
            <span>Nodo</span>
            <span>VMID</span>
            <span>IP publicada</span>
            <span>Última ejecución</span>
            <span>Acciones</span>
          </div>
          {visibleInstances.map((item, index) => {
            const latest = item.latest_operation;
            const latestRecord =
              latest && typeof latest === 'object' ? (latest as Record<string, unknown>) : item;
            const instanceStatus = remoteText(item, ['status']);
            return (
              <div
                className="data-table-row instance-grid"
                role="row"
                key={String(item.instance_id ?? index)}
              >
                <div className="primary-cell">
                  <button
                    className="instance-detail-trigger"
                    type="button"
                    onClick={() => setSelectedInstance(item)}
                  >
                    {remoteText(item, ['name', 'instance_name'], 'Instancia sin nombre')}
                  </button>
                  <span>{remoteText(item, ['instance_id'], 'UUID no publicado')}</span>
                  <small>{remoteText(item, ['image', 'image_id'], 'Imagen no publicada')}</small>
                </div>
                <span className={['state-chip', statusClass(instanceStatus)].join(' ')}>
                  {statusLabel(instanceStatus)}
                </span>
                <span className="value-cell">
                  {energyLabel(firstRemoteValue(item, ['power_state', 'power']))}
                </span>
                <span className="value-cell">{remoteText(item, ['node', 'target_node'])}</span>
                <span className="value-cell">{remoteText(item, ['vmid'], 'No publicado')}</span>
                <InstanceIpCell
                  connectionId={connectionId}
                  instanceId={String(item.instance_id ?? '')}
                  item={item}
                />
                <div className="primary-cell operation-cell">
                  <strong>{operationTitle(latestRecord)}</strong>
                  <span>
                    {formatRemoteDate(
                      firstRemoteValue(latestRecord, ['updated_at', 'finished_at', 'created_at']),
                    )}
                  </span>
                </div>
                <div className="instance-actions">
                  {isAdministrator ? (
                    <>
                      <button
                        className="button button-small"
                        disabled={
                          instanceActionId !== null ||
                          firstRemoteValue(item, ['power_state', 'power']) === 'stopped' ||
                          instanceStatus === 'deleted'
                        }
                        onClick={() => void instanceAction('shutdown', item)}
                        type="button"
                      >
                        <PowerOff aria-hidden="true" size={14} /> Apagar
                      </button>
                      <button
                        className="button button-small button-danger"
                        disabled={
                          instanceActionId !== null ||
                          firstRemoteValue(item, ['power_state', 'power']) !== 'stopped' ||
                          instanceStatus === 'deleted'
                        }
                        onClick={() => void instanceAction('delete', item)}
                        type="button"
                      >
                        <Trash2 aria-hidden="true" size={14} /> Eliminar
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        <section className="instances-service-section" aria-labelledby="service-inventory-heading">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">APLICACIONES</span>
              <h2 id="service-inventory-heading">Instancias de servicios</h2>
            </div>
            <span className="live-caption">
              <Activity size={14} /> {serviceItems.length} registros de la API de aplicaciones
            </span>
          </div>
          {services.isError ? (
            <EvidenceState
              title="Inventario de aplicaciones no disponible"
              tone="error"
              reason={
                services.error instanceof ApiError
                  ? `${services.error.message} · ${services.error.code}`
                  : 'La lectura de instancias de aplicaciones falló para esta fuente.'
              }
            />
          ) : null}
          {services.isPending ? (
            <p className="muted-copy">Cargando instancias de aplicaciones…</p>
          ) : null}
          {!services.isPending && !services.isError && serviceItems.length === 0 ? (
            <EvidenceState
              title="Sin instancias de aplicaciones publicadas"
              reason="La API de aplicaciones respondió correctamente sin registros para esta fuente y filtro."
            />
          ) : null}
          {serviceItems.length > 0 ? (
            <div className="data-table" role="table" aria-label="Instancias de aplicaciones">
              <div className="data-table-head instance-grid" role="row">
                <span>Instancia / aplicación</span>
                <span>Estado del servicio</span>
                <span>Estado KVM</span>
                <span>Nodo</span>
                <span>VMID</span>
                <span>IP publicada</span>
                <span>Trabajo / ejecución</span>
              </div>
              {serviceItems.map((item, index) => (
                <div
                  className="data-table-row instance-grid"
                  role="row"
                  key={String(item.service_id ?? index)}
                >
                  <div className="primary-cell">
                    <strong>{remoteText(item, ['name'], 'Instancia sin nombre')}</strong>
                    <span>{remoteText(item, ['application_id'], 'Aplicación no publicada')}</span>
                  </div>
                  <span
                    className={['state-chip', statusClass(remoteText(item, ['status']))].join(' ')}
                  >
                    {statusLabel(remoteText(item, ['status']))}
                  </span>
                  <span className="value-cell">
                    {statusLabel(remoteText(item, ['infrastructure_status']))}
                  </span>
                  <span className="value-cell">{remoteText(item, ['node', 'target_node'])}</span>
                  <span className="value-cell">{remoteText(item, ['vmid'])}</span>
                  <InstanceIpCell
                    connectionId={connectionId}
                    instanceId={String(item.instance_id ?? '')}
                    item={item}
                  />
                  <span className="value-cell">
                    {remoteText(item, ['job_id'], remoteText(item, ['service_id']))}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <div className="module-toolbar">
            <span className="muted-copy">
              {services.data?.page?.total ?? 'Total no publicado'} · página desde{' '}
              {services.data?.page?.offset ?? serviceOffset}
            </span>
            <button
              className="button button-secondary button-small"
              disabled={serviceOffset === 0 || services.isFetching}
              onClick={() =>
                setServiceOffset(Math.max(0, serviceOffset - (services.data?.page?.limit ?? 100)))
              }
              type="button"
            >
              Anterior
            </button>
            <button
              className="button button-secondary button-small"
              disabled={services.data?.page?.nextOffset == null || services.isFetching}
              onClick={() => setServiceOffset(services.data?.page?.nextOffset ?? serviceOffset)}
              type="button"
            >
              Siguiente
            </button>
          </div>
        </section>
        <div className="module-toolbar">
          <span className="muted-copy">
            {instances.data?.page?.total ?? 'Total no publicado'} · página desde{' '}
            {instances.data?.page?.offset ?? offset}
          </span>
          <button
            className="button button-secondary button-small"
            disabled={offset === 0 || instances.isFetching}
            onClick={() => setOffset(Math.max(0, offset - (instances.data?.page?.limit ?? 200)))}
            type="button"
          >
            Anterior
          </button>
          <button
            className="button button-secondary button-small"
            disabled={instances.data?.page?.nextOffset == null || instances.isFetching}
            onClick={() => setOffset(instances.data?.page?.nextOffset ?? offset)}
            type="button"
          >
            Siguiente
          </button>
        </div>
      </GlassSurface>
      {selectedInstance ? (
        <InstanceDetailModal
          item={selectedInstance}
          connectionId={connectionId}
          onClose={() => setSelectedInstance(null)}
        />
      ) : null}
    </PageFrame>
  );
}

function InstanceDetailModal({
  item,
  connectionId,
  onClose,
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
  onClose: () => void;
}) {
  const instanceId = String(item.instance_id ?? item.id ?? '');
  const detail = useInstance(connectionId, instanceId, true);
  const jobId = String(item.job_id ?? '');
  const job = useProvisioningJob(connectionId, jobId || null, Boolean(jobId));
  const workers = useWorkers(connectionId, Boolean(connectionId));
  const [operationOffset, setOperationOffset] = useState(0);
  const operations = useOperations(connectionId, Boolean(connectionId), {
    instance_id: instanceId,
    limit: 100,
    offset: operationOffset,
  });
  const current = detail.data?.item ?? item;
  const ips = firstRemoteValue(current, ['ip_addresses']);
  const ipList = Array.isArray(ips) ? ips.filter((ip): ip is string => typeof ip === 'string') : [];
  const access =
    current.access && typeof current.access === 'object'
      ? (current.access as Record<string, unknown>)
      : {};
  const network =
    current.network_observation && typeof current.network_observation === 'object'
      ? (current.network_observation as Record<string, unknown>)
      : {};
  const operationItems = newestFirst(operations.data?.items ?? []);
  const workerId = String(operationItems[0]?.worker_id ?? operationItems[0]?.worker ?? '');
  const correlatedWorker = workers.data?.items.find(
    (worker) => String(worker.worker_id ?? worker.name ?? '') === workerId,
  );
  const sshPort =
    firstRemoteValue(current, ['ssh_port']) ?? firstRemoteValue(network, ['ssh_port']);
  const sshUser = firstRemoteValue(access, ['username']);
  const address = ipList[0];
  const sshCommand =
    address && typeof sshUser === 'string' && sshPort
      ? `ssh -p ${String(sshPort)} ${sshUser}@${address}`
      : null;
  return (
    <DetailModal
      open
      title={remoteText(current, ['name', 'instance_name'], 'Instancia')}
      subtitle="Inventario, acceso publicado y ciclo de vida comunicado por ControlPlane."
      onClose={onClose}
      className="record-detail-modal"
    >
      <div className="detail-status-line">
        <span className={['state-chip', statusClass(current.status)].join(' ')}>
          {statusLabel(current.status)}
        </span>
        <FreshnessIndicator
          updatedAt={detail.dataUpdatedAt}
          fetching={detail.isFetching}
          label="instancia"
        />
      </div>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">INSTANCIA</span>
          <strong>Identidad e infraestructura</strong>
        </div>
        <div className="detail-fact-grid">
          <DetailFact label="ID técnico" value={remoteText(current, ['instance_id'])} />
          <DetailFact label="VMID" value={remoteText(current, ['vmid'])} />
          <DetailFact label="Nodo" value={remoteText(current, ['node', 'target_node'])} />
          <DetailFact label="Imagen" value={remoteText(current, ['image', 'image_id'])} />
          <DetailFact
            label="Tipo de infraestructura"
            value={remoteText(current, ['infrastructure_kind'])}
          />
          <DetailFact label="Plan" value={remoteText(current, ['plan_id', 'plan'])} />
          <DetailFact label="vCPU" value={remoteText(current, ['vcpus'])} />
          <DetailFact
            label="Memoria"
            value={current.memory_mb ? `${String(current.memory_mb)} MB` : 'No publicada'}
          />
          <DetailFact
            label="Disco"
            value={current.disk_gb ? `${String(current.disk_gb)} GB` : 'No publicado'}
          />
          <DetailFact
            label="Energía"
            value={energyLabel(firstRemoteValue(current, ['power_state', 'power']))}
          />
          <DetailFact
            label="Creada"
            value={formatRemoteDate(firstRemoteValue(current, ['created_at']))}
          />
          <DetailFact
            label="Actualizada"
            value={formatRemoteDate(firstRemoteValue(current, ['updated_at']))}
          />
        </div>
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">CONECTIVIDAD</span>
          <strong>Red y acceso</strong>
        </div>
        <div className="detail-fact-grid">
          <DetailFact
            label="IP publicada"
            value={
              ipList.join(', ') ||
              (detail.isError ? 'Detalle de red no disponible' : 'No publicada por IACP')
            }
          />
          <DetailFact
            label="Modo de red"
            value={remoteText(current, ['network_mode', 'network_profile'])}
          />
          <DetailFact
            label="Verificación de acceso"
            value={remoteText(access, ['status'], 'No publicada')}
          />
          <DetailFact
            label="SSH autenticado"
            value={
              access.ssh_authenticated === true
                ? 'Sí'
                : access.ssh_authenticated === false
                  ? 'No'
                  : 'Sin evidencia'
            }
          />
          <DetailFact label="Usuario SSH" value={remoteText(access, ['username'])} />
          <DetailFact label="Puerto SSH" value={sshPort ? String(sshPort) : 'No publicado'} />
          <DetailFact
            label="Verificado"
            value={formatRemoteDate(firstRemoteValue(access, ['observed_at']))}
          />
          <DetailFact
            label="Estado cloud-init"
            value={
              access.cloud_init_complete === true
                ? 'Completado'
                : access.cloud_init_complete === false
                  ? 'Pendiente'
                  : 'Sin evidencia'
            }
          />
        </div>
        {sshCommand ? (
          <div className="detail-callout">
            <span className="eyebrow">COMANDO DE ACCESO PUBLICADO</span>
            <code>{sshCommand}</code>
            <small>
              La contraseña inicial y las llaves privadas no se muestran ni se conservan en esta
              vista.
            </small>
          </div>
        ) : (
          <EvidenceState
            title="Acceso SSH incompleto"
            reason="Se requiere que IACP publique IP, usuario y puerto para formar un comando de acceso verificable."
          />
        )}
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">CICLO DE VIDA</span>
          <strong>Operaciones recientes · {operationItems.length}</strong>
        </div>
        {job.data?.item ? (
          <div className="detail-callout">
            <span className="eyebrow">
              JOB DE APROVISIONAMIENTO · {remoteText(job.data.item, ['job_id'], jobId)}
            </span>
            <p>
              {statusLabel(remoteText(job.data.item, ['status']))} ·{' '}
              {remoteText(job.data.item, ['operation'])}
            </p>
            {job.data.item.message ? <small>{String(job.data.item.message)}</small> : null}
            <small>
              Actualizado {formatRemoteDate(firstRemoteValue(job.data.item, ['updated_at']))}
            </small>
          </div>
        ) : null}
        {job.isError ? (
          <EvidenceState
            title="Detalle del job no disponible"
            tone="warning"
            reason="IACP no respondió al endpoint documentado del job; se conserva la evidencia de instancia y operación."
          />
        ) : null}
        {correlatedWorker ? (
          <div className="detail-callout">
            <span className="eyebrow">WORKER CORRELACIONADO · {workerId}</span>
            <p>
              {statusLabel(remoteText(correlatedWorker, ['status', 'liveness']))} · nodo{' '}
              {remoteText(correlatedWorker, ['node'])}
            </p>
            <small>
              Último heartbeat publicado:{' '}
              {formatRemoteDate(
                firstRemoteValue(correlatedWorker, ['last_heartbeat', 'heartbeat_at']),
              )}
              {correlatedWorker.heartbeat_age_seconds != null
                ? ` · antigüedad ${String(correlatedWorker.heartbeat_age_seconds)} s`
                : ''}
            </small>
            <small>
              Trabajo actual: {remoteText(correlatedWorker, ['current_job_id', 'job_id'])}
            </small>
          </div>
        ) : workerId ? (
          <EvidenceState
            title="Worker sin telemetría correlacionada"
            reason={
              workers.isError
                ? 'La consulta de workers no respondió.'
                : `No hay un worker publicado con identificador ${workerId}.`
            }
          />
        ) : null}
        {operationItems.length ? (
          <div className="detail-timeline">
            {operationItems.map((operation, index) => (
              <div className="detail-timeline-row" key={String(operation.operation_id ?? index)}>
                <span className="timeline-dot">
                  <CheckCircle2 size={14} />
                </span>
                <div>
                  <strong>{operationTitle(operation)}</strong>
                  <span>
                    {statusLabel(normalizedStatus(operation))} · {remoteText(operation, ['kind'])} ·{' '}
                    {remoteText(operation, ['operation_id'])}
                  </span>
                  <small>
                    Worker: {remoteText(operation, ['worker_id', 'worker'])} · Job:{' '}
                    {remoteText(operation, ['job_id'])}
                  </small>
                  {Array.isArray(operation.events) && operation.events.length > 0 ? (
                    <details className="operation-event-details">
                      <summary>{operation.events.length} eventos de lifecycle</summary>
                      <div className="operation-event-list">
                        {operation.events.map((event, eventIndex) => {
                          const eventItem =
                            event && typeof event === 'object'
                              ? (event as Record<string, unknown>)
                              : {};
                          return (
                            <div key={String(eventItem.id ?? eventItem.event_id ?? eventIndex)}>
                              <strong>
                                {humanize(firstRemoteValue(eventItem, ['code', 'kind', 'status']))}
                              </strong>
                              <span>
                                {remoteText(
                                  eventItem,
                                  ['detail', 'actor', 'service'],
                                  'Evento publicado',
                                )}
                              </span>
                              <time>
                                {formatRemoteDate(
                                  firstRemoteValue(eventItem, ['created_at', 'occurred_at']),
                                )}
                              </time>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}
                  {operation.error_message ? (
                    <small>{String(operation.error_message)}</small>
                  ) : null}
                </div>
                <time>
                  {formatRemoteDate(firstRemoteValue(operation, ['updated_at', 'created_at']))}
                </time>
              </div>
            ))}
          </div>
        ) : (
          <EvidenceState
            title={operations.isError ? 'Historial no disponible' : 'Sin operaciones publicadas'}
            reason={
              operations.isError
                ? 'No se pudo leer el historial para esta instancia.'
                : 'ControlPlane no publicó operaciones asociadas en la consulta actual.'
            }
          />
        )}
        <div className="module-toolbar">
          <span className="muted-copy">
            {operations.data?.page?.total ?? 'Total no publicado'} operaciones · desde{' '}
            {operations.data?.page?.offset ?? operationOffset}
          </span>
          <button
            className="button button-secondary button-small"
            type="button"
            disabled={operationOffset === 0 || operations.isFetching}
            onClick={() =>
              setOperationOffset(
                Math.max(0, operationOffset - (operations.data?.page?.limit ?? 100)),
              )
            }
          >
            Anterior
          </button>
          <button
            className="button button-secondary button-small"
            type="button"
            disabled={operations.data?.page?.nextOffset == null || operations.isFetching}
            onClick={() => setOperationOffset(operations.data?.page?.nextOffset ?? operationOffset)}
          >
            Siguiente
          </button>
        </div>
      </section>
      {detail.isError ? (
        <EvidenceState
          title="Detalle ampliado no disponible"
          tone="warning"
          reason="Se mantienen los datos publicados en el inventario; el endpoint de detalle no respondió."
        />
      ) : null}
    </DetailModal>
  );
}

export function ProvisioningPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const plans = usePlans(connectionId, Boolean(session.data?.authenticated));
  const images = useImages(connectionId, Boolean(session.data?.authenticated));
  const networkProfiles = useNetworkProfiles(connectionId, Boolean(session.data?.authenticated));
  const [result, setResult] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const {
    register,
    handleSubmit,
    resetField,
    setError: setFieldError,
    clearErrors,
    setValue,
    watch,
    formState: { errors: fieldErrors },
  } = useForm<{
    name: string;
    planId: string;
    imageId: string;
    networkProfile: 'lab_dhcp' | 'prod_static';
    rootPassword: string;
    sshPublicKey: string;
  }>({
    defaultValues: {
      planId: '',
      imageId: '',
      networkProfile: 'lab_dhcp',
      rootPassword: '',
      sshPublicKey: '',
    },
  });
  const isAdministrator = session.data?.user?.role === 'Administrador';
  const csrfToken = session.data?.csrfToken;
  const selectedNetworkProfile = watch('networkProfile');

  useEffect(() => {
    const firstEnabled = networkProfiles.data?.items.find((profile) => profile.enabled !== false);
    if (firstEnabled?.profile_id === 'lab_dhcp' || firstEnabled?.profile_id === 'prod_static') {
      setValue('networkProfile', firstEnabled.profile_id);
    }
  }, [networkProfiles.data, setValue]);

  async function submit(values: {
    name: string;
    planId: string;
    imageId: string;
    networkProfile: 'lab_dhcp' | 'prod_static';
    rootPassword: string;
    sshPublicKey: string;
  }) {
    if (!connectionId || !csrfToken) return;
    clearErrors();
    if (!values.rootPassword && !values.sshPublicKey?.trim()) {
      setFieldError('rootPassword', {
        type: 'manual',
        message: 'Indica una contraseña root o una llave SSH pública.',
      });
      setFieldError('sshPublicKey', {
        type: 'manual',
        message: 'Indica una contraseña root o una llave SSH pública.',
      });
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const input: InstanceProvisionRequest = {
        ...values,
        connectionId,
        networkProfile: values.networkProfile,
        ...(values.rootPassword ? { rootPassword: values.rootPassword } : {}),
        ...(values.sshPublicKey?.trim() ? { sshPublicKey: values.sshPublicKey.trim() } : {}),
        startOnCreate: true,
        accessMode: 'managed-ssh',
      };
      setResult(await apiClient.provisionInstance(input, csrfToken));
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'El aprovisionamiento no pudo iniciarse.',
      );
    } finally {
      resetField('rootPassword');
      resetField('sshPublicKey');
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="CONTROL PLANE"
        title="Provisioning"
        description="Solicitudes técnicas sujetas al contrato OpenAPI."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="CONTROL PLANE"
      title="Provisioning"
      description="Solicitudes técnicas directas; IACP decide admisión, capacidad y estado final."
    >
      <div className="module-grid">
        <GlassSurface className="module-surface">
          <ActiveConnectionRequired
            connections={connections.data ?? []}
            connectionId={connectionId}
            onChange={setConnectionId}
          />
          <form className="form-stack" onSubmit={handleSubmit(submit)}>
            <label>
              Nombre técnico
              <input {...register('name', { required: true })} placeholder="iacoc-v2-smoke" />
            </label>
            <label>
              Plan publicado
              <select {...register('planId', { required: true })} required>
                <option value="">Selecciona un plan</option>
                {(plans.data?.items ?? []).map((plan, index) => (
                  <option key={String(plan.plan_id ?? index)} value={String(plan.plan_id ?? '')}>
                    {remoteText(plan, ['plan_id'])} · {remoteText(plan, ['vcpus'], '—')} vCPU ·{' '}
                    {remoteText(plan, ['memory_mb'], '—')} MB
                  </option>
                ))}
              </select>
            </label>
            <label>
              Imagen publicada
              <select {...register('imageId', { required: true })} required>
                <option value="">Selecciona una imagen</option>
                {(images.data?.items ?? []).map((image, index) => (
                  <option
                    key={String(image.image_id ?? index)}
                    value={String(image.image_id ?? '')}
                  >
                    {remoteText(image, ['image_id'])} ·{' '}
                    {remoteText(
                      image,
                      ['distribution', 'operating_system', 'version'],
                      'sin metadata',
                    )}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Perfil de red publicado
              <select {...register('networkProfile')}>
                {(networkProfiles.data?.items ?? []).map((profile, index) => (
                  <option
                    key={String(profile.profile_id ?? index)}
                    value={String(profile.profile_id ?? 'lab_dhcp')}
                    disabled={profile.enabled === false}
                  >
                    {remoteText(profile, ['label', 'profile_id'])}
                    {profile.enabled === false ? ' · deshabilitado' : ''}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="access-fieldset">
              <legend>Credenciales iniciales de la KVM</legend>
              <p>Usa una contraseña root, una llave SSH pública o ambas.</p>
              <label>
                Contraseña root
                <input
                  type="password"
                  autoComplete="new-password"
                  {...register('rootPassword')}
                  aria-describedby="kvm-access-help"
                />
              </label>
              <label>
                Llave SSH pública
                <textarea
                  {...register('sshPublicKey')}
                  autoComplete="off"
                  placeholder="ssh-ed25519 AAAA…"
                  rows={3}
                  aria-describedby="kvm-access-help"
                />
              </label>
              <span id="kvm-access-help">
                Se envían una sola vez a IACP en esta solicitud y se limpian al recibir la
                respuesta.
              </span>
              {fieldErrors.rootPassword?.message || fieldErrors.sshPublicKey?.message ? (
                <span className="form-error" role="alert">
                  {fieldErrors.rootPassword?.message ?? fieldErrors.sshPublicKey?.message}
                </span>
              ) : null}
            </fieldset>
            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}
            <button
              className="button button-primary"
              disabled={
                busy ||
                !connectionId ||
                !isAdministrator ||
                !plans.data?.items.length ||
                !images.data?.items.length ||
                !networkProfiles.data?.items.some(
                  (profile) =>
                    profile.profile_id === selectedNetworkProfile && profile.enabled !== false,
                )
              }
              type="submit"
            >
              {busy ? 'Solicitando...' : 'Solicitar KVM'}
            </button>
          </form>
          {plans.data ? (
            <p className="muted-copy">{plans.data.items.length} planes publicados por IACP.</p>
          ) : null}
          {images.data ? (
            <p className="muted-copy">
              {images.data.items.length} imágenes publicadas por la fuente.
            </p>
          ) : null}
          {result ? <pre className="result-block">{JSON.stringify(result, null, 2)}</pre> : null}
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

export function ApplicationsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const applications = useApplications(connectionId, Boolean(session.data?.authenticated));
  const [serviceOffset, setServiceOffset] = useState(0);
  const services = useServiceInstances(
    connectionId,
    Boolean(session.data?.authenticated),
    serviceOffset,
  );
  useEffect(() => setServiceOffset(0), [connectionId]);
  const workers = useServiceWorkers(connectionId, Boolean(session.data?.authenticated));
  const plans = usePlans(connectionId, Boolean(session.data?.authenticated));
  const images = useImages(connectionId, Boolean(session.data?.authenticated));
  const networkProfiles = useNetworkProfiles(connectionId, Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';
  const [applicationId, setApplicationId] = useState('nextcloud');
  const [name, setName] = useState('');
  const [planId, setPlanId] = useState('');
  const [networkProfile, setNetworkProfile] = useState<'lab_dhcp' | 'prod_static'>('lab_dhcp');
  const [rootPassword, setRootPassword] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [domain, setDomain] = useState('');
  const [accessMode, setAccessMode] = useState<'domain' | 'ip'>('domain');
  const [agentMode, setAgentMode] = useState<'connected' | 'local'>('connected');
  const [model, setModel] = useState('');
  const [providerKey, setProviderKey] = useState('');
  const [telegramToken, setTelegramToken] = useState('');
  const [telegramUsers, setTelegramUsers] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Record<string, unknown> | null>(null);
  const selectedApplication = applications.data?.items.find(
    (item) => item.application_id === applicationId,
  );
  const ubuntuImage = images.data?.items.find((item) => item.image_id === 'ubuntu-2404');
  const supportsUbuntu2404 =
    Array.isArray(selectedApplication?.supported_image_ids) &&
    selectedApplication.supported_image_ids.includes('ubuntu-2404');
  const isAgent = applicationId === 'hermes' || applicationId === 'openclaw';
  const needsDomain = !isAgent && accessMode === 'domain';

  useEffect(() => {
    const firstEnabled = networkProfiles.data?.items.find((profile) => profile.enabled !== false);
    if (firstEnabled?.profile_id === 'lab_dhcp' || firstEnabled?.profile_id === 'prod_static') {
      setNetworkProfile(firstEnabled.profile_id);
    }
  }, [networkProfiles.data]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !csrfToken) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const configuration: Record<string, unknown> = {
        access_mode: accessMode,
        agent_mode: agentMode,
        admin_user: 'admin',
        telegram_allowed_users: telegramUsers
          .split(',')
          .map((value) => Number(value.trim()))
          .filter(Number.isInteger),
      };
      if (domain.trim()) configuration.domain = domain.trim();
      if (model.trim()) configuration.model = model.trim();
      const secrets: Record<string, string> = {};
      if (providerKey) secrets.provider_api_key = providerKey;
      if (telegramToken) secrets.telegram_bot_token = telegramToken;
      const input: ServiceCreateInput = {
        application_id: applicationId,
        instance: {
          name,
          plan_id: planId,
          image_id: 'ubuntu-2404',
          environment: 'lab',
          access: {
            ...(rootPassword ? { root_password: rootPassword } : {}),
            ssh_public_keys: sshKey.trim() ? [sshKey.trim()] : [],
          },
          network_profile: networkProfile,
          tags: [],
          start_on_create: true,
        },
        configuration,
        secrets,
      };
      const result = await apiClient.createServiceInstance(connectionId, input, csrfToken);
      setNotice(JSON.stringify(result.result, null, 2));
      setRootPassword('');
      setProviderKey('');
      setTelegramToken('');
      setName('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-workers', connectionId] }),
      ]);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'La solicitud del servicio no pudo iniciarse.',
      );
    } finally {
      setRootPassword('');
      setProviderKey('');
      setTelegramToken('');
      setBusy(false);
    }
  }

  async function serviceAction(
    action: 'retry' | 'cancel' | 'deliver' | 'delete',
    item: Record<string, unknown>,
  ) {
    if (!connectionId || !csrfToken) return;
    const serviceId = String(item.service_id ?? item.id ?? '');
    const job = (item.latest_job ?? item.job ?? item) as Record<string, unknown>;
    const jobId = String(job.job_id ?? item.job_id ?? '');
    const uncertain = String(job.status ?? '').toLowerCase() === 'uncertain';
    const prompt =
      action === 'delete'
        ? 'Eliminar este servicio y solicitar el lifecycle a IACP?'
        : action === 'deliver'
          ? 'Confirmar que el servicio está configurado y solicitar su entrega?'
          : action === 'retry'
            ? `Solicitar reintento de trabajo ${jobId}?`
            : `Cancelar trabajo ${jobId}? Si está incierto, confirma solo después de verificar que su ejecución terminó.`;
    if (!window.confirm(prompt)) return;
    setError(null);
    setNotice(null);
    try {
      let result;
      if (action === 'retry')
        result = await apiClient.retryServiceJob(connectionId, jobId, uncertain, csrfToken);
      else if (action === 'cancel')
        result = await apiClient.cancelServiceJob(connectionId, jobId, uncertain, csrfToken);
      else if (action === 'deliver')
        result = await apiClient.deliverService(connectionId, serviceId, csrfToken);
      else result = await apiClient.deleteServiceInstance(connectionId, serviceId, csrfToken);
      setNotice(JSON.stringify(result.result, null, 2));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-workers', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'La acción no pudo completarse.');
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="SERVICES"
        title="Applications"
        description="Servicios y agentes gestionados por IACP."
      >
        <LoginRequired />
      </PageFrame>
    );

  const serviceItems = services.data?.items ?? [];
  const workerItems = workers.data?.items ?? [];
  return (
    <PageFrame
      eyebrow="SERVICES"
      title="Applications"
      description="Catálogo, aprovisionamientos, trabajos y workers de aplicaciones con estado publicado por IACP."
    >
      <div className="operation-summary-strip">
        <div>
          <span>APLICACIONES</span>
          <strong>{applications.data?.items.length ?? '—'}</strong>
        </div>
        <div>
          <span>INSTANCIAS</span>
          <strong>{serviceItems.length}</strong>
        </div>
        <div>
          <span>WORKERS</span>
          <strong>{workerItems.length || '—'}</strong>
        </div>
        <div>
          <span>CONCURRENCIA</span>
          <strong>{workers.data?.max_concurrent ?? 'No publicada'}</strong>
        </div>
      </div>
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="module-toolbar">
          <span className="live-caption">
            <Activity size={14} /> Actualización periódica desde la API de aplicaciones
          </span>
          <FreshnessIndicator
            updatedAt={
              Math.max(applications.dataUpdatedAt, services.dataUpdatedAt, workers.dataUpdatedAt) ||
              undefined
            }
            fetching={applications.isFetching || services.isFetching || workers.isFetching}
            label="servicios"
          />
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={() => {
              void applications.refetch();
              void services.refetch();
              void workers.refetch();
            }}
          >
            <RefreshCw size={13} /> Actualizar
          </button>
        </div>
        {applications.isError || services.isError || workers.isError ? (
          <EvidenceState
            title="Evidencia de aplicaciones incompleta"
            tone="error"
            reason="Una o más lecturas LIVE de catálogo, instancias o workers fallaron. No se reemplazan con fixtures."
          />
        ) : null}
        <div className="application-catalog-grid">
          {(applications.data?.items ?? []).map((item, index) => (
            <button
              className={[
                'application-catalog-card',
                applicationId === item.application_id ? 'application-selected' : '',
              ].join(' ')}
              key={String(item.application_id ?? index)}
              type="button"
              onClick={() => setApplicationId(String(item.application_id ?? 'nextcloud'))}
            >
              <span className="application-icon">
                <AppWindow size={16} />
              </span>
              <strong>{remoteText(item, ['label', 'application_id'])}</strong>
              <span>{remoteText(item, ['version', 'recipe_version'], 'Versión no publicada')}</span>
              <small>
                {Array.isArray(item.components)
                  ? item.components.join(' · ')
                  : 'Componentes no publicados'}
              </small>
              <em>{item.enabled === false ? 'DESHABILITADA EN IACP' : 'PUBLICADA'}</em>
            </button>
          ))}
        </div>
        <div className="module-toolbar">
          <span className="muted-copy">
            {services.data?.page?.total ?? 'Total no publicado'} servicios · desde{' '}
            {services.data?.page?.offset ?? serviceOffset}
          </span>
          <button
            className="button button-secondary button-small"
            disabled={serviceOffset === 0 || services.isFetching}
            onClick={() =>
              setServiceOffset(Math.max(0, serviceOffset - (services.data?.page?.limit ?? 100)))
            }
            type="button"
          >
            Anterior
          </button>
          <button
            className="button button-secondary button-small"
            disabled={services.data?.page?.nextOffset == null || services.isFetching}
            onClick={() => setServiceOffset(services.data?.page?.nextOffset ?? serviceOffset)}
            type="button"
          >
            Siguiente
          </button>
        </div>
        <section className="application-provision-form">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">NUEVA INTENCIÓN</span>
              <h3>Provisionar desde el catálogo</h3>
            </div>
            <Layers3 size={18} />
          </div>
          {!isAdmin ? (
            <EvidenceState
              title="Solo Administrador puede solicitar operaciones"
              reason="Viewer y Operator mantienen acceso de observación. IACP decide admisión y capacidad."
            />
          ) : null}
          {selectedApplication?.enabled === false ? (
            <EvidenceState
              title="Servicios deshabilitados en IACP"
              reason="El catálogo se muestra, pero el servidor no admite aprovisionamientos de aplicaciones en este momento."
            />
          ) : null}
          <form className="form-grid" onSubmit={submit}>
            <label>
              Aplicación
              <select
                value={applicationId}
                onChange={(event) => setApplicationId(event.target.value)}
                required
              >
                {(applications.data?.items ?? []).map((item) => (
                  <option key={String(item.application_id)} value={String(item.application_id)}>
                    {remoteText(item, ['label', 'application_id'])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nombre de instancia
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                maxLength={63}
                required
              />
            </label>
            <label>
              Plan IACP
              <select value={planId} onChange={(event) => setPlanId(event.target.value)} required>
                <option value="">Selecciona plan</option>
                {(plans.data?.items ?? []).map((item) => (
                  <option key={String(item.plan_id)} value={String(item.plan_id)}>
                    {remoteText(item, ['plan_id'])} · {remoteText(item, ['vcpus'], '—')} vCPU
                  </option>
                ))}
              </select>
            </label>
            <label>
              Sistema operativo
              <input value="Ubuntu Server 24.04 · ubuntu-2404" readOnly />
            </label>
            <label>
              Perfil de red
              <select
                value={networkProfile}
                onChange={(event) =>
                  setNetworkProfile(event.target.value as 'lab_dhcp' | 'prod_static')
                }
              >
                {(networkProfiles.data?.items ?? []).map((profile, index) => (
                  <option
                    key={String(profile.profile_id ?? index)}
                    value={String(profile.profile_id ?? 'lab_dhcp')}
                    disabled={profile.enabled === false}
                  >
                    {remoteText(profile, ['label', 'profile_id'])}
                    {profile.enabled === false ? ' · deshabilitado' : ''}
                  </option>
                ))}
              </select>
            </label>
            {!isAgent ? (
              <label>
                Acceso
                <select
                  value={accessMode}
                  onChange={(event) => setAccessMode(event.target.value as 'domain' | 'ip')}
                >
                  <option value="domain">Dominio</option>
                  <option value="ip">IP</option>
                </select>
              </label>
            ) : (
              <label>
                Modo de agente
                <select
                  value={agentMode}
                  onChange={(event) => setAgentMode(event.target.value as 'connected' | 'local')}
                >
                  <option value="connected">Con proveedor</option>
                  <option value="local">Local</option>
                </select>
              </label>
            )}
            {needsDomain ? (
              <label>
                Dominio FQDN
                <input
                  value={domain}
                  onChange={(event) => setDomain(event.target.value)}
                  placeholder="servicio.ejemplo.com"
                  required
                />
              </label>
            ) : null}
            {isAgent && agentMode === 'connected' ? (
              <>
                <label>
                  Modelo
                  <input
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder="proveedor/modelo"
                    required
                  />
                </label>
                <label>
                  Clave de proveedor
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={providerKey}
                    onChange={(event) => setProviderKey(event.target.value)}
                    required
                  />
                </label>
              </>
            ) : null}
            {applicationId === 'hermes' ? (
              <>
                <label>
                  Token de bot Telegram (opcional)
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={telegramToken}
                    onChange={(event) => setTelegramToken(event.target.value)}
                  />
                </label>
                <label>
                  Usuarios Telegram permitidos
                  <input
                    value={telegramUsers}
                    onChange={(event) => setTelegramUsers(event.target.value)}
                    placeholder="12345, 67890"
                  />
                </label>
              </>
            ) : null}
            <label>
              Contraseña root inicial
              <input
                type="password"
                autoComplete="new-password"
                value={rootPassword}
                onChange={(event) => setRootPassword(event.target.value)}
              />
            </label>
            <label>
              Clave SSH pública
              <input
                value={sshKey}
                onChange={(event) => setSshKey(event.target.value)}
                placeholder="ssh-ed25519 …"
              />
            </label>
            <div className="form-wide muted-copy">
              El contrato de servicios admite Ubuntu Server 24.04. IACP valida plan, imagen y
              compatibilidad; los secretos se limpian al recibir la respuesta.
            </div>
            {error ? <p className="form-error form-wide">{error}</p> : null}
            <button
              className="button button-primary form-wide"
              disabled={
                !isAdmin ||
                busy ||
                !connectionId ||
                selectedApplication?.enabled === false ||
                !planId ||
                !ubuntuImage ||
                !supportsUbuntu2404 ||
                (!rootPassword && !sshKey)
              }
              type="submit"
            >
              {busy ? 'Solicitando a IACP…' : 'Solicitar aplicación'}
            </button>
          </form>
          {notice ? <pre className="result-block">{notice}</pre> : null}
        </section>
        <section className="service-worker-section">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">EJECUCIÓN</span>
              <h3>Workers de servicios</h3>
            </div>
            <Cpu size={18} />
          </div>
          <div className="service-worker-grid">
            {workerItems.map((worker, index) => (
              <div className="service-worker-row" key={String(worker.worker_id ?? index)}>
                <span className={['state-dot-small', statusClass(worker.status)].join(' ')} />
                <strong>{remoteText(worker, ['worker_id', 'name'])}</strong>
                <span className={['state-chip', statusClass(worker.status)].join(' ')}>
                  {statusLabel(worker.status)}
                </span>
                <span>
                  {remoteText(worker, ['current_job_id', 'job_id'], 'Sin trabajo publicado')}
                </span>
                <time>
                  {formatRemoteDate(firstRemoteValue(worker, ['last_heartbeat', 'heartbeat_at']))}
                </time>
              </div>
            ))}
          </div>
          {workers.data?.evidence?.reason ? (
            <p className="muted-copy">{workers.data.evidence.reason}</p>
          ) : null}
        </section>
        <section className="service-instances-section">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">FLOTA</span>
              <h3>Instancias y trabajos</h3>
            </div>
            <span className="count-badge">{serviceItems.length}</span>
          </div>
          <div className="service-instance-list">
            {serviceItems.map((item, index) => {
              const job = (item.latest_job ?? item.job ?? {}) as Record<string, unknown>;
              const jobStatus = String(job.status ?? item.job_status ?? '').toLowerCase();
              const serviceId = String(item.service_id ?? item.id ?? index);
              return (
                <article className="service-instance-row" key={serviceId}>
                  <button
                    className="service-instance-main"
                    type="button"
                    onClick={() => setSelectedService(item)}
                  >
                    <span className="service-instance-icon">
                      <AppWindow size={16} />
                    </span>
                    <span>
                      <strong>{remoteText(item, ['name', 'service_id', 'id'])}</strong>
                      <small>
                        {remoteText(item, ['application_id', 'application'])} ·{' '}
                        {remoteText(item, ['instance_id'])}
                      </small>
                    </span>
                    <span className={['state-chip', statusClass(item.status)].join(' ')}>
                      {statusLabel(item.status)}
                    </span>
                    <span className={['state-chip', statusClass(jobStatus)].join(' ')}>
                      {jobStatus ? statusLabel(jobStatus) : 'Sin trabajo'}
                    </span>
                    <small>{remoteText(job, ['job_id'], 'ID de trabajo no publicado')}</small>
                  </button>
                  <div className="service-row-actions">
                    {['failed', 'blocked', 'uncertain'].includes(jobStatus) ? (
                      <button
                        className="button button-small"
                        disabled={!isAdmin}
                        onClick={() => void serviceAction('retry', item)}
                        type="button"
                      >
                        Reintentar
                      </button>
                    ) : null}
                    {['queued', 'blocked', 'uncertain'].includes(jobStatus) ? (
                      <button
                        className="button button-small"
                        disabled={!isAdmin}
                        onClick={() => void serviceAction('cancel', item)}
                        type="button"
                      >
                        Cancelar
                      </button>
                    ) : null}
                    {item.status === 'awaiting_customer' ? (
                      <button
                        className="button button-small"
                        disabled={!isAdmin}
                        onClick={() => void serviceAction('deliver', item)}
                        type="button"
                      >
                        Entregar
                      </button>
                    ) : null}
                    <button
                      className="button button-small button-danger"
                      disabled={!isAdmin}
                      onClick={() => void serviceAction('delete', item)}
                      type="button"
                    >
                      Eliminar
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          {services.isPending ? (
            <p className="muted-copy">Consultando instancias de servicio…</p>
          ) : null}
          {!services.isPending && serviceItems.length === 0 ? (
            <EvidenceState
              title="Sin instancias de aplicación"
              reason="La API no publica instancias en esta página."
            />
          ) : null}
        </section>
      </GlassSurface>
      {selectedService ? (
        <DetailModal
          open
          title={remoteText(selectedService, ['name', 'service_id'], 'Instancia de servicio')}
          subtitle="Estado del servicio y acceso publicados por IACP; los secretos se omiten."
          onClose={() => setSelectedService(null)}
          className="record-detail-modal"
        >
          <ServiceDetailContent service={selectedService} connectionId={connectionId} />
        </DetailModal>
      ) : null}
    </PageFrame>
  );
}

function ServiceDetailContent({
  service,
  connectionId,
}: {
  service: Record<string, unknown>;
  connectionId: string | null;
}) {
  const instanceId = String(service.instance_id ?? '');
  const instance = useInstance(connectionId, instanceId, Boolean(instanceId));
  const infra = instance.data?.item ?? {};
  const latestJob =
    service.latest_job && typeof service.latest_job === 'object'
      ? (service.latest_job as Record<string, unknown>)
      : service.job && typeof service.job === 'object'
        ? (service.job as Record<string, unknown>)
        : {};
  const publishedUrls = ['access_url', 'application_url', 'public_url', 'url']
    .map((key) => ({ key, value: service[key] }))
    .filter((entry): entry is { key: string; value: string } => {
      if (typeof entry.value !== 'string') return false;
      try {
        return new URL(entry.value).protocol === 'https:';
      } catch {
        return false;
      }
    });
  const ips = Array.isArray(infra.ip_addresses)
    ? infra.ip_addresses.filter((value): value is string => typeof value === 'string')
    : [];
  const access =
    infra.access && typeof infra.access === 'object'
      ? (infra.access as Record<string, unknown>)
      : {};
  return (
    <>
      <div className="detail-status-line">
        <span className={['state-chip', statusClass(service.status)].join(' ')}>
          {statusLabel(service.status)}
        </span>
        <span className="muted-copy">
          Servicio · {remoteText(service, ['application_id', 'application'])}
        </span>
      </div>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">APLICACIÓN</span>
          <strong>Instancia de servicio</strong>
        </div>
        <div className="detail-fact-grid">
          <DetailFact label="ID de servicio" value={remoteText(service, ['service_id', 'id'])} />
          <DetailFact
            label="Aplicación"
            value={remoteText(service, ['application_id', 'application'])}
          />
          <DetailFact label="ID de instancia" value={remoteText(service, ['instance_id'])} />
          <DetailFact
            label="Estado de infraestructura"
            value={remoteText(service, ['infrastructure_status'])}
          />
          <DetailFact
            label="Trabajo"
            value={remoteText(latestJob, ['job_id'], remoteText(service, ['job_id']))}
          />
          <DetailFact
            label="Estado del trabajo"
            value={remoteText(
              latestJob,
              ['status', 'normalized_status'],
              remoteText(service, ['job_status']),
            )}
          />
          <DetailFact
            label="Creada"
            value={formatRemoteDate(firstRemoteValue(service, ['created_at']))}
          />
          <DetailFact
            label="Actualizada"
            value={formatRemoteDate(firstRemoteValue(service, ['updated_at']))}
          />
        </div>
        {latestJob.error_message ? (
          <div className="detail-callout">
            <span className="eyebrow">ÚLTIMO ERROR PUBLICADO</span>
            <p>{String(latestJob.error_message)}</p>
          </div>
        ) : null}
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">ACCESO</span>
          <strong>Aplicación y conexión</strong>
        </div>
        <div className="detail-fact-grid">
          <DetailFact
            label="IP publicada"
            value={ips.join(', ') || (instance.isError ? 'Detalle no disponible' : 'No publicada')}
          />
          <DetailFact
            label="VMID"
            value={remoteText(infra, ['vmid'], remoteText(service, ['vmid']))}
          />
          <DetailFact
            label="Nodo"
            value={remoteText(infra, ['node', 'target_node'], remoteText(service, ['node']))}
          />
          <DetailFact
            label="SSH"
            value={
              access.ssh_authenticated === true
                ? `Autenticación verificada (${remoteText(access, ['username'])})`
                : 'Sin verificación publicada'
            }
          />
        </div>
        {publishedUrls.length ? (
          <div className="published-link-list">
            {publishedUrls.map(({ key, value }) => (
              <a key={key} href={value} target="_blank" rel="noreferrer noopener">
                <span>{key.replaceAll('_', ' ')}</span>
                <strong>{value}</strong>
                <ArrowUpRight size={15} />
              </a>
            ))}
          </div>
        ) : (
          <EvidenceState
            title="URL de aplicación no publicada"
            reason="IACP no incluyó una URL HTTPS de acceso en el registro de servicio."
          />
        )}
        {instance.isError ? (
          <EvidenceState
            title="Detalle KVM no disponible"
            tone="warning"
            reason="No se pudo correlacionar la instancia de servicio con su inventario técnico."
          />
        ) : null}
      </section>
    </>
  );
}

export function OperationsPage() {
  return (
    <RemoteModulePage
      kind="operations"
      eyebrow="AUDIT TRAIL"
      title="Operations"
      description="Historial global por fuente, con estados y fases publicados por IACP."
    />
  );
}

export function EventsPage() {
  return (
    <RemoteModulePage
      kind="events"
      eyebrow="EVENT STREAM"
      title="Events"
      description="Feed incremental de eventos auditables con correlación."
    />
  );
}

function RemoteModulePage({
  kind,
  eyebrow,
  title,
  description,
}: {
  kind: 'operations' | 'events';
  eyebrow: string;
  title: string;
  description: string;
}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [offset, setOffset] = useState(0);
  const historyQuery = { limit: 100, offset };
  const operations = useOperations(
    connectionId,
    Boolean(session.data?.authenticated),
    historyQuery,
  );
  const events = useEvents(connectionId, Boolean(session.data?.authenticated), historyQuery);
  const remote = kind === 'operations' ? operations : events;
  const [instanceFilter, setInstanceFilter] = useState('');
  const [recordLimit, setRecordLimit] = useState(18);
  const [selectedRecord, setSelectedRecord] = useState<SelectedRemoteRecord | null>(null);
  const filteredItems = newestFirst(
    remote.data?.items.filter((item) => {
      const needle = instanceFilter.trim().toLowerCase();
      if (!needle) return true;
      return [item.instance_id, item.instance_name, item.vmid, item.operation_id, item.event_id]
        .filter((value) => value !== null && value !== undefined)
        .some((value) => String(value).toLowerCase().includes(needle));
    }) ?? [],
  );
  const remoteItems = filteredItems.slice(0, recordLimit);
  const selectedConnection = connections.data?.find((connection) => connection.id === connectionId);
  useEffect(() => {
    setRecordLimit(18);
    setOffset(0);
    setSelectedRecord(null);
  }, [connectionId, instanceFilter, kind]);
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame eyebrow={eyebrow} title={title} description={description}>
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame eyebrow={eyebrow} title={title} description={description}>
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="module-toolbar">
          <span className="live-caption">
            <Activity size={14} /> {filteredItems.length} registros visibles
          </span>
          <FreshnessIndicator
            updatedAt={remote.dataUpdatedAt}
            fetching={remote.isFetching}
            label={kind === 'operations' ? 'operaciones' : 'eventos'}
          />
          <label className="filter-search compact-filter">
            Instancia / VMID
            <input
              value={instanceFilter}
              placeholder="filtrar historial"
              onChange={(event) => setInstanceFilter(event.target.value)}
            />
          </label>
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={() => void remote.refetch()}
          >
            <RefreshCw size={13} /> Actualizar
          </button>
        </div>
        {remote.isPending ? <p className="muted-copy">Cargando evidencia autorizada...</p> : null}
        {remote.isError ? (
          <EvidenceState
            title="Evidencia no publicada"
            tone="warning"
            reason="IACP no publicó esta evidencia para la fuente seleccionada."
          />
        ) : null}
        {remoteItems.length === 0 && !remote.isPending && !remote.isError ? (
          <EvidenceState
            title={kind === 'operations' ? 'Sin operaciones publicadas' : 'Sin eventos publicados'}
            reason={
              remote.data?.evidence?.reason ??
              'La fuente respondió correctamente, pero no publicó registros para esta vista.'
            }
          />
        ) : null}
        <div className="remote-card-grid">
          {remoteItems.map((item, index) => (
            <RemoteRecordCard
              key={String(item.operation_id ?? item.event_id ?? item.id ?? index)}
              kind={kind === 'operations' ? 'operation' : 'event'}
              item={item}
              source={selectedConnection?.name ?? 'Fuente seleccionada'}
              onOpen={() =>
                setSelectedRecord({ kind: kind === 'operations' ? 'operation' : 'event', item })
              }
            />
          ))}
        </div>
        {recordLimit < filteredItems.length ? (
          <button
            className="button button-secondary load-more-button"
            type="button"
            onClick={() => setRecordLimit((current) => current + 18)}
          >
            Cargar más evidencia
          </button>
        ) : null}
        <div className="module-toolbar">
          <span className="muted-copy">
            {remote.data?.page?.total ?? 'Total no publicado'} · desde{' '}
            {remote.data?.page?.offset ?? offset}
          </span>
          <button
            className="button button-secondary button-small"
            disabled={offset === 0 || remote.isFetching}
            onClick={() => setOffset(Math.max(0, offset - (remote.data?.page?.limit ?? 100)))}
            type="button"
          >
            Anterior
          </button>
          <button
            className="button button-secondary button-small"
            disabled={remote.data?.page?.nextOffset == null || remote.isFetching}
            onClick={() => setOffset(remote.data?.page?.nextOffset ?? offset)}
            type="button"
          >
            Siguiente
          </button>
        </div>
      </GlassSurface>
      {selectedRecord ? (
        <RemoteRecordModal
          selected={selectedRecord}
          connectionId={connectionId}
          source={selectedConnection?.name ?? 'Fuente seleccionada'}
          onClose={() => setSelectedRecord(null)}
        />
      ) : null}
    </PageFrame>
  );
}

type RemoteRecordKind = 'operation' | 'event';

type SelectedRemoteRecord = {
  kind: RemoteRecordKind;
  item: Record<string, unknown>;
};

function RemoteRecordCard({
  kind,
  item,
  source,
  onOpen,
}: {
  kind: RemoteRecordKind;
  item: Record<string, unknown>;
  source: string;
  onOpen: () => void;
}) {
  return (
    <button className="remote-record-card" type="button" onClick={onOpen}>
      <div className="remote-record-card-top">
        <span className="source-badge">{kind === 'operation' ? 'OPERACIÓN' : 'EVENTO'}</span>
        <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
          {statusLabel(normalizedStatus(item))}
        </span>
      </div>
      <div className="remote-record-title">
        <h3>{operationTitle(item)}</h3>
        <span>
          {remoteText(item, [kind === 'operation' ? 'kind' : 'code'], 'Ejecución técnica')}
        </span>
      </div>
      <div className="remote-record-facts">
        <EvidenceRow label="Instancia" value={remoteText(item, ['instance_name', 'instance_id'])} />
        <EvidenceRow label="VMID" value={remoteText(item, ['vmid'])} />
        <EvidenceRow
          label={kind === 'operation' ? 'Worker' : 'Actor'}
          value={remoteText(
            item,
            kind === 'operation' ? ['worker_id', 'worker'] : ['actor', 'service'],
          )}
        />
      </div>
      <div className="remote-record-footer">
        <span>{source}</span>
        <span>
          {remoteText(
            item,
            [kind === 'operation' ? 'operation_id' : 'event_id', 'id'],
            'ID no publicado',
          )}
        </span>
        <time>
          {formatRemoteDate(firstRemoteValue(item, ['occurred_at', 'updated_at', 'created_at']))}
        </time>
      </div>
    </button>
  );
}

function RemoteRecordModal({
  selected,
  connectionId,
  source,
  onClose,
}: {
  selected: SelectedRemoteRecord;
  connectionId: string | null;
  source: string;
  onClose: () => void;
}) {
  const operationId = firstRemoteValue(selected.item, ['operation_id']);
  const operationDetail = useOperation(
    connectionId,
    typeof operationId === 'string' ? operationId : null,
    selected.kind === 'operation',
  );
  const item = operationDetail.data?.item ?? selected.item;
  const steps = Array.isArray(item.events)
    ? item.events.filter((step): step is Record<string, unknown> =>
        Boolean(step && typeof step === 'object'),
      )
    : [];
  return (
    <DetailModal
      open
      title={operationTitle(item)}
      subtitle={`${source} · ${selected.kind === 'operation' ? 'operación técnica' : 'evento auditable'}`}
      onClose={onClose}
      className="record-detail-modal"
    >
      <div className="detail-status-line">
        <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
          {statusLabel(normalizedStatus(item))}
        </span>
        <FreshnessIndicator
          updatedAt={operationDetail.dataUpdatedAt}
          fetching={operationDetail.isFetching}
          label="detalle"
        />
      </div>
      <div className="detail-fact-grid">
        <DetailFact
          label="Identificador"
          value={remoteText(item, [
            selected.kind === 'operation' ? 'operation_id' : 'event_id',
            'id',
          ])}
        />
        <DetailFact label="Instancia" value={remoteText(item, ['instance_name', 'instance_id'])} />
        <DetailFact label="VMID" value={remoteText(item, ['vmid'])} />
        <DetailFact
          label="Worker / actor"
          value={remoteText(item, ['worker_id', 'worker', 'actor', 'service'])}
        />
        <DetailFact
          label="Inicio"
          value={formatRemoteDate(firstRemoteValue(item, ['created_at', 'occurred_at']))}
        />
        <DetailFact
          label="Actualización"
          value={formatRemoteDate(
            firstRemoteValue(item, ['updated_at', 'finished_at', 'occurred_at']),
          )}
        />
        <DetailFact
          label="Código"
          value={remoteText(item, ['error_code', 'code'], 'Sin código publicado')}
        />
        <DetailFact
          label="Solicitado por"
          value={remoteText(item, ['requested_by', 'actor'], 'No publicado')}
        />
      </div>
      {selected.kind === 'operation' && steps.length > 0 ? (
        <OperationTimeline steps={steps} />
      ) : null}
      {selected.kind === 'operation' && steps.length === 0 ? (
        <EvidenceState
          title="Sin pasos publicados"
          reason="IACP publicó la operación, pero no expuso pasos internos para esta ejecución."
        />
      ) : null}
      {selected.kind === 'event' && item.detail ? (
        <div className="detail-callout">
          <span className="eyebrow">DETALLE PUBLICADO</span>
          <p>{String(item.detail)}</p>
        </div>
      ) : null}
      {operationDetail.isError && selected.kind === 'operation' ? (
        <EvidenceState
          title="Detalle ampliado no disponible"
          tone="warning"
          reason="Se conserva la información de la tarjeta; el endpoint de detalle no respondió."
        />
      ) : null}
    </DetailModal>
  );
}

function DetailFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function OperationTimeline({ steps }: { steps: Record<string, unknown>[] }) {
  return (
    <div className="detail-timeline">
      <div className="detail-section-heading">
        <span className="eyebrow">PASOS PUBLICADOS</span>
        <strong>{steps.length} pasos correlacionados</strong>
      </div>
      {steps.map((step, index) => (
        <div className="detail-timeline-row" key={String(step.id ?? step.event_id ?? index)}>
          <span className="timeline-dot">
            <CheckCircle2 size={14} />
          </span>
          <div>
            <strong>{humanize(firstRemoteValue(step, ['code', 'kind', 'status']))}</strong>
            <span>{remoteText(step, ['detail', 'service', 'actor'], 'Paso publicado')}</span>
          </div>
          <time>{formatRemoteDate(firstRemoteValue(step, ['created_at', 'occurred_at']))}</time>
        </div>
      ))}
    </div>
  );
}

export function WorkersPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const workers = useWorkers(connectionId, Boolean(session.data?.authenticated));
  const operations = useOperations(connectionId, Boolean(session.data?.authenticated));
  const events = useEvents(connectionId, Boolean(session.data?.authenticated));
  const [workerFilter, setWorkerFilter] = useState('');
  const [selectedWorker, setSelectedWorker] = useState<Record<string, unknown> | null>(null);
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="TELEMETRY"
        title="Workers & Queues"
        description="Ejecución real publicada por ControlPlaneV2."
      >
        <LoginRequired />
      </PageFrame>
    );
  const observation = workers.data?.observability ?? {};
  const workerItems = workers.data?.items ?? [];
  const operationItems = newestFirst(operations.data?.items ?? []);
  const eventItems = newestFirst(events.data?.items ?? []);
  const visibleWorkerItems = workerItems.filter((item) => {
    const needle = workerFilter.trim().toLowerCase();
    if (!needle) return true;
    return [item.worker_id, item.name, item.node, item.current_operation_id]
      .filter((value) => value !== null && value !== undefined)
      .some((value) => String(value).toLowerCase().includes(needle));
  });
  return (
    <PageFrame
      eyebrow="TELEMETRY"
      title="Workers & Queues"
      description="Seguimiento en tiempo real de workers, colas y ejecuciones sin inferir salud remota."
    >
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        {workers.data?.source === 'operation-history' ? (
          <div className="evidence-banner">
            <Clock3 size={16} />
            Esta fuente no publica un endpoint de workers; estas tarjetas se construyen desde{' '}
            <strong>worker_id</strong> y la última operación publicada. La liveness queda como
            Desconocida.
          </div>
        ) : null}
        <div className="metric-strip">
          <TelemetryMetric label="Workers observados" value={String(workerItems.length)} />
          <TelemetryMetric
            label="Operaciones activas"
            value={remoteText(observation, ['active_operations'], 'Desconocido')}
          />
          <TelemetryMetric
            label="Cola publicada"
            value={remoteText(observation, ['queue_depth'], 'Desconocido')}
          />
          <TelemetryMetric
            label="Inciertas"
            value={remoteText(observation, ['uncertain_operations'], 'Desconocido')}
          />
        </div>
        <div className="module-toolbar worker-toolbar">
          <span className="live-caption">
            <Activity size={14} /> Fuente: {workers.data?.source ?? 'consultando'} ·{' '}
            {visibleWorkerItems.length} visibles
          </span>
          <FreshnessIndicator
            updatedAt={
              Math.max(workers.dataUpdatedAt, operations.dataUpdatedAt, events.dataUpdatedAt) ||
              undefined
            }
            fetching={workers.isFetching || operations.isFetching || events.isFetching}
            label="workers"
          />
          <label className="filter-search compact-filter">
            Worker / nodo
            <input
              value={workerFilter}
              placeholder="filtrar ejecución"
              onChange={(event) => setWorkerFilter(event.target.value)}
            />
          </label>
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={() => {
              void workers.refetch();
              void operations.refetch();
              void events.refetch();
            }}
          >
            <RefreshCw size={13} /> Actualizar evidencia
          </button>
        </div>
        {workers.isPending ? <p className="muted-copy">Consultando workers...</p> : null}
        {workers.isError ? (
          <EvidenceState
            title="Observabilidad no disponible"
            tone="error"
            reason="No fue posible consultar la observabilidad publicada por IACP."
          />
        ) : null}
        {!workers.isPending && !workers.isError && !workers.data?.available ? (
          <EvidenceState
            title="Workers no publicados"
            reason="Esta fuente no publica workers individuales; se conserva la observabilidad e historial real disponibles."
          />
        ) : null}
        <div className="worker-grid">
          {visibleWorkerItems.map((item, index) => {
            const workerId = publishedWorkerId(item);
            const history = workerId
              ? operationItems.filter((operation) => publishedWorkerId(operation) === workerId)
              : [];
            return (
              <WorkerCard
                item={item}
                history={history}
                onOpen={() => setSelectedWorker(item)}
                key={String(item.worker_id ?? index)}
              />
            );
          })}
        </div>
      </GlassSurface>
      {selectedWorker ? (
        <WorkerDetailModal
          item={selectedWorker}
          history={
            publishedWorkerId(selectedWorker)
              ? operationItems.filter(
                  (operation) => publishedWorkerId(operation) === publishedWorkerId(selectedWorker),
                )
              : []
          }
          events={eventItems}
          source={
            connections.data?.find((connection) => connection.id === connectionId)?.name ??
            'Fuente seleccionada'
          }
          onClose={() => setSelectedWorker(null)}
        />
      ) : null}
    </PageFrame>
  );
}

function TelemetryMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="telemetry-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function WorkerCard({
  item,
  history,
  onOpen,
}: {
  item: Record<string, unknown>;
  history: Record<string, unknown>[];
  onOpen: () => void;
}) {
  const last = item.last_operation;
  const lastRecord = last && typeof last === 'object' ? (last as Record<string, unknown>) : null;
  return (
    <button className="worker-card" type="button" onClick={onOpen}>
      <div className="worker-card-heading">
        <div>
          <span className="source-badge">WORKER</span>
          <h3>{remoteText(item, ['worker_id'], 'Worker no publicado')}</h3>
        </div>
        <span
          className={[
            'state-chip',
            statusClass(firstRemoteValue(item, ['liveness', 'status'])),
          ].join(' ')}
        >
          {statusLabel(firstRemoteValue(item, ['liveness', 'status']))}
        </span>
      </div>
      <div className="worker-facts">
        <span>
          Estado <strong>{statusLabel(item.status)}</strong>
        </span>
        <span>
          Nodo <strong>{remoteText(item, ['node', 'worker_node'])}</strong>
        </span>
        <span>
          Heartbeat <strong>{formatRemoteDate(item.last_heartbeat)}</strong>
        </span>
        <span>
          Histórico <strong>{history.length} ejecuciones</strong>
        </span>
      </div>
      <div className="worker-card-current">
        <span className="eyebrow">EJECUCIÓN MÁS RECIENTE</span>
        {lastRecord ? (
          <>
            <strong>{operationTitle(lastRecord)}</strong>
            <span>{remoteText(lastRecord, ['instance_name', 'instance_id'])}</span>
            <time>
              {formatRemoteDate(
                firstRemoteValue(lastRecord, ['finished_at', 'updated_at', 'created_at']),
              )}
            </time>
          </>
        ) : (
          <span className="muted-copy">Sin ejecución publicada.</span>
        )}
      </div>
      <span className="worker-card-action">
        Abrir detalle <ArrowUpRight size={14} />
      </span>
    </button>
  );
}

function WorkerDetailModal({
  item,
  history,
  events,
  source,
  onClose,
}: {
  item: Record<string, unknown>;
  history: Record<string, unknown>[];
  events: Record<string, unknown>[];
  source: string;
  onClose: () => void;
}) {
  const workerId = publishedWorkerId(item);
  const current = item.current_operation;
  const currentRecord =
    current && typeof current === 'object' ? (current as Record<string, unknown>) : null;
  const relatedEvents = events.filter((event) => {
    const eventWorker = publishedWorkerId(event);
    if (workerId && eventWorker === workerId) return true;
    const eventOperation = firstRemoteValue(event, ['operation_id', 'operationId']);
    return history.some(
      (operation) =>
        String(firstRemoteValue(operation, ['operation_id', 'id'])) === String(eventOperation),
    );
  });
  return (
    <DetailModal
      open
      title={workerId ?? 'Worker no publicado'}
      subtitle={`${source} · detalle de ejecución y observabilidad`}
      onClose={onClose}
      className="worker-detail-modal"
    >
      <div className="detail-status-line">
        <span
          className={[
            'state-chip',
            statusClass(firstRemoteValue(item, ['liveness', 'status'])),
          ].join(' ')}
        >
          {statusLabel(firstRemoteValue(item, ['liveness', 'status']))}
        </span>
        <span className="source-badge">
          {remoteText(item, ['evidence'], 'Evidencia publicada')}
        </span>
      </div>
      <div className="detail-fact-grid">
        <DetailFact label="Estado" value={statusLabel(item.status)} />
        <DetailFact label="Nodo" value={remoteText(item, ['node', 'worker_node'])} />
        <DetailFact label="Cola" value={remoteText(item, ['queue', 'queue_name'])} />
        <DetailFact label="Heartbeat" value={formatRemoteDate(item.last_heartbeat)} />
        <DetailFact
          label="Edad"
          value={`${remoteText(item, ['heartbeat_age_seconds'], 'Desconocida')} s`}
        />
        <DetailFact
          label="Ejecución activa"
          value={currentRecord ? operationTitle(currentRecord) : 'Ninguna publicada'}
        />
        <DetailFact label="Histórico" value={`${history.length} ejecuciones`} />
        <DetailFact label="Eventos relacionados" value={String(relatedEvents.length)} />
      </div>
      {currentRecord ? (
        <div className="detail-callout detail-callout-live">
          <span className="eyebrow">EJECUCIÓN ACTIVA</span>
          <strong>{operationTitle(currentRecord)}</strong>
          <p>
            {remoteText(currentRecord, ['instance_name', 'instance_id'])} · VMID{' '}
            {remoteText(currentRecord, ['vmid'])}
          </p>
        </div>
      ) : null}
      <div className="worker-modal-section">
        <div className="detail-section-heading">
          <span className="eyebrow">HISTORIAL DE EJECUCIONES</span>
          <strong>{history.length} registros publicados</strong>
        </div>
        {history.length > 0 ? (
          <div className="worker-modal-history">
            {history.map((record, index) => {
              const operationId = firstRemoteValue(record, ['operation_id', 'id']);
              const steps = events.filter(
                (event) =>
                  operationId !== null &&
                  String(firstRemoteValue(event, ['operation_id', 'operationId'])) ===
                    String(operationId),
              );
              return (
                <div className="worker-modal-execution" key={String(operationId ?? index)}>
                  <div className="worker-modal-execution-heading">
                    <div>
                      <strong>{operationTitle(record)}</strong>
                      <span>
                        {remoteText(record, ['instance_name', 'instance_id'])} · VMID{' '}
                        {remoteText(record, ['vmid'])}
                      </span>
                    </div>
                    <span
                      className={['state-chip', statusClass(normalizedStatus(record))].join(' ')}
                    >
                      {statusLabel(normalizedStatus(record))}
                    </span>
                  </div>
                  <div className="worker-modal-execution-meta">
                    <span>Inicio: {formatRemoteDate(record.created_at)}</span>
                    <span>
                      Fin:{' '}
                      {formatRemoteDate(firstRemoteValue(record, ['finished_at', 'updated_at']))}
                    </span>
                    <span>Pasos: {steps.length}</span>
                  </div>
                  {steps.length > 0 ? <OperationTimeline steps={steps} /> : null}
                </div>
              );
            })}
          </div>
        ) : (
          <EvidenceState
            title="Sin ejecuciones publicadas"
            reason="No hay operaciones correlacionadas con este worker en la evidencia disponible."
          />
        )}
      </div>
      {relatedEvents.length > 0 ? (
        <div className="worker-modal-section">
          <div className="detail-section-heading">
            <span className="eyebrow">EVENTOS RELACIONADOS</span>
            <strong>{relatedEvents.length} eventos</strong>
          </div>
          <div className="worker-modal-events">
            {relatedEvents.slice(0, 12).map((event, index) => (
              <div className="worker-modal-event" key={String(event.event_id ?? event.id ?? index)}>
                <span className={['state-dot-small', statusClass(event.status)].join(' ')} />
                <div>
                  <strong>{humanize(firstRemoteValue(event, ['code', 'kind', 'status']))}</strong>
                  <span>{remoteText(event, ['service', 'actor'], 'Servicio no publicado')}</span>
                </div>
                <time>
                  {formatRemoteDate(firstRemoteValue(event, ['occurred_at', 'created_at']))}
                </time>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </DetailModal>
  );
}

export function IncidentsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const incidents = useIncidents(connectionId, Boolean(session.data?.authenticated));
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="RECOVERY"
        title="Incidents & Recovery"
        description="Fallos e incertidumbres publicados por IACP."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="RECOVERY"
      title="Incidents & Recovery"
      description="Diagnóstico de operaciones fallidas o inciertas con evidencia y sin reintentos ciegos."
    >
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="module-toolbar">
          <span className="live-caption">
            <Activity size={14} /> Derivado de operaciones y eventos publicados
          </span>
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={() => void incidents.refetch()}
          >
            <RefreshCw size={13} /> Actualizar
          </button>
        </div>
        {incidents.isPending ? (
          <p className="muted-copy">Revisando fallos e incertidumbres...</p>
        ) : null}
        {incidents.isError ? (
          <EvidenceState
            title="Diagnóstico no disponible"
            tone="error"
            reason="No fue posible leer operaciones y eventos para construir el diagnóstico."
          />
        ) : null}
        {!incidents.isPending && !incidents.isError && incidents.data?.items.length === 0 ? (
          <div className="empty-inline">
            <CheckCircle2 size={18} /> No hay incidentes fallidos o inciertos publicados.
          </div>
        ) : null}
        <div className="incident-list">
          {incidents.data?.items.map((incident, index) => {
            const item =
              incident.item && typeof incident.item === 'object'
                ? (incident.item as Record<string, unknown>)
                : incident;
            return (
              <div className="incident-row" key={String(incident.incidentId ?? index)}>
                <span className="incident-icon">
                  <AlertTriangleIcon />
                </span>
                <div className="primary-cell">
                  <strong>{operationTitle(item)}</strong>
                  <span>{remoteText(item, ['operation_id', 'event_id', 'id'])}</span>
                  <small>{remoteText(item, ['error_code', 'code'], 'Sin código publicado')}</small>
                </div>
                <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
                  {statusLabel(normalizedStatus(item))}
                </span>
                <span className="value-cell">
                  {remoteText(item, ['instance_name', 'instance_id'])}
                </span>
                <span className="value-cell">
                  {formatRemoteDate(
                    firstRemoteValue(item, ['updated_at', 'occurred_at', 'created_at']),
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </GlassSurface>
    </PageFrame>
  );
}

function AlertTriangleIcon() {
  return <span aria-hidden="true">!</span>;
}

export function UsersPage() {
  const session = useSession();
  const users = useUsers(Boolean(session.data?.authenticated));
  const connections = useConnections(Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { role: Role; grants: ConnectionGrant[] }>>(
    {},
  );
  const [newGrants, setNewGrants] = useState<ConnectionGrant[]>([]);
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';
  const { register, handleSubmit, reset } = useForm<{
    username: string;
    password: string;
    role: Role;
    tenant: string;
  }>({ defaultValues: { role: 'Lector', tenant: session.data?.user?.tenant ?? '' } });

  useEffect(() => {
    if (!users.data) return;
    setDrafts((current) => {
      const next = { ...current };
      for (const user of users.data) {
        if (!next[user.id]) next[user.id] = { role: user.role, grants: user.grants };
      }
      return next;
    });
  }, [users.data]);

  async function create(values: {
    username: string;
    password: string;
    role: Role;
    tenant: string;
  }) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.createUser({ ...values, grants: newGrants }, csrfToken);
      reset({ username: '', password: '', role: 'Lector', tenant: values.tenant });
      setNewGrants([]);
      await users.refetch();
      setMessage('Identidad creada. Sus conectores asignados quedan limitados por el BFF.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No fue posible crear la identidad.');
    } finally {
      setBusy(false);
    }
  }

  async function save(user: User) {
    if (!csrfToken) return;
    const draft = drafts[user.id] ?? { role: user.role, grants: user.grants };
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.updateUser(user.id, draft, csrfToken);
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      setMessage(`Permisos actualizados para ${user.username}.`);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No fue posible guardar los permisos.');
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="ADMINISTRATION"
        title="Users & Access"
        description="Roles y conectores asignados."
      >
        <LoginRequired />
      </PageFrame>
    );
  if (!isAdmin && !session.isPending)
    return (
      <PageFrame
        eyebrow="ADMINISTRATION"
        title="Users & Access"
        description="Roles y conectores asignados."
      >
        <EvidenceState
          title="Permiso de administrador requerido"
          reason="La administración de identidades requiere Administrador del tenant."
        />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="ADMINISTRATION"
      title="Users & Access"
      description="Lector observa, Operador ejecuta acciones autorizadas y Administrador administra el tenant completo."
    >
      <div className="admin-grid">
        <GlassSurface className="module-surface">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">NUEVA IDENTIDAD</span>
              <h3>Crear usuario local</h3>
            </div>
            <UserRoundPlus size={20} />
          </div>
          <form className="form-stack" onSubmit={handleSubmit(create)}>
            <label>
              Usuario
              <input {...register('username', { required: true })} autoComplete="off" />
            </label>
            <label>
              Contraseña inicial
              <input
                {...register('password', { required: true, minLength: 12 })}
                type="password"
                autoComplete="new-password"
              />
            </label>
            <label>
              Tenant local
              <input {...register('tenant', { required: true })} />
            </label>
            <label>
              Rol
              <select {...register('role')}>
                <option value="Lector">Lector · lectura asignada</option>
                <option value="Operador">Operador · operar asignado</option>
                <option value="Administrador">Administrador · todo</option>
              </select>
            </label>
            <GrantEditor
              grants={newGrants}
              connections={connections.data ?? []}
              onChange={setNewGrants}
            />
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? 'Guardando...' : 'Crear identidad'}
            </button>
          </form>
        </GlassSurface>
        <GlassSurface className="module-surface admin-users-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CONTROL DE ACCESO</span>
              <h3>{users.data?.length ?? 0} identidades locales</h3>
            </div>
            <MonitorCog size={20} />
          </div>
          {users.isPending ? <p className="muted-copy">Cargando identidades...</p> : null}
          {!users.isPending && (users.data?.length ?? 0) === 0 ? (
            <div className="empty-inline">
              <MonitorCog size={18} />
              <span>No hay identidades adicionales. Crea la primera desde este panel.</span>
            </div>
          ) : null}
          <div className="user-list">
            {users.data?.map((user) => {
              const draft = drafts[user.id] ?? { role: user.role, grants: user.grants };
              return (
                <div className="user-row" key={user.id}>
                  <div className="user-row-heading">
                    <div className="primary-cell">
                      <strong>{user.username}</strong>
                      <span>{user.tenant}</span>
                      <small>Creado {formatRemoteDate(user.createdAt)}</small>
                    </div>
                    <select
                      value={draft.role}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [user.id]: { ...draft, role: event.target.value as Role },
                        }))
                      }
                    >
                      <option value="Lector">Lector</option>
                      <option value="Operador">Operador</option>
                      <option value="Administrador">Administrador</option>
                    </select>
                    <button
                      className="button button-secondary button-small"
                      type="button"
                      disabled={busy}
                      onClick={() => void save(user)}
                    >
                      <Check size={13} /> Guardar
                    </button>
                  </div>
                  <GrantEditor
                    grants={draft.grants}
                    connections={connections.data ?? []}
                    onChange={(grants) =>
                      setDrafts((current) => ({ ...current, [user.id]: { ...draft, grants } }))
                    }
                  />
                </div>
              );
            })}
          </div>
          {message ? <p className="form-success">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

function GrantEditor({
  grants,
  connections,
  onChange,
}: {
  grants: ConnectionGrant[];
  connections: Connection[];
  onChange: (grants: ConnectionGrant[]) => void;
}) {
  return (
    <div className="grant-editor">
      <span className="eyebrow">CONECTORES ASIGNADOS</span>
      {connections.length === 0 ? (
        <span className="muted-copy">No hay conectores registrados.</span>
      ) : null}
      {connections.map((connection) => {
        const grant = grants.find((item) => item.connectionId === connection.id) ?? {
          connectionId: connection.id,
          canRead: false,
          canOperate: false,
        };
        return (
          <div className="grant-row" key={connection.id}>
            <strong>{connection.name}</strong>
            <label>
              <input
                type="checkbox"
                checked={grant.canRead}
                onChange={() => onChange(toggleGrantValue(grants, connection.id, 'canRead'))}
              />{' '}
              Leer
            </label>
            <label>
              <input
                type="checkbox"
                checked={grant.canOperate}
                onChange={() => onChange(toggleGrantValue(grants, connection.id, 'canOperate'))}
              />{' '}
              Operar
            </label>
          </div>
        );
      })}
    </div>
  );
}

function toggleGrantValue(
  grants: ConnectionGrant[],
  connectionId: string,
  field: 'canRead' | 'canOperate',
) {
  const existing = grants.find((grant) => grant.connectionId === connectionId) ?? {
    connectionId,
    canRead: false,
    canOperate: false,
  };
  const next = { ...existing, [field]: !existing[field] };
  if (field === 'canOperate' && next.canOperate) next.canRead = true;
  return !next.canRead && !next.canOperate
    ? grants.filter((grant) => grant.connectionId !== connectionId)
    : [...grants.filter((grant) => grant.connectionId !== connectionId), next];
}

export function SettingsPage() {
  const session = useSession();
  const settings = useSettings(Boolean(session.data?.authenticated));
  const [theme, setTheme] = useState<Theme>('graphite');
  const [fontScale, setFontScale] = useState<FontScale>('normal');
  const [density, setDensity] = useState<Density>('comfortable');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const csrfToken = session.data?.csrfToken;

  useEffect(() => {
    if (!settings.data) return;
    setTheme(settings.data.theme);
    setFontScale(settings.data.fontScale);
    setDensity(settings.data.density ?? 'comfortable');
    setReducedMotion(settings.data.reducedMotion ?? false);
  }, [settings.data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.fontScale = fontScale;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
    window.localStorage.setItem('iacoc-v2-theme', theme);
    window.localStorage.setItem('iacoc-v2-font-scale', fontScale);
    window.localStorage.setItem('iacoc-v2-density', density);
    window.localStorage.setItem('iacoc-v2-reduced-motion', reducedMotion ? 'true' : 'false');
  }, [theme, fontScale, density, reducedMotion]);

  async function save() {
    if (!csrfToken) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiClient.updateSettings({ theme, fontScale, density, reducedMotion }, csrfToken);
      setMessage('Preferencias guardadas para esta identidad.');
    } catch {
      setMessage('No se pudieron guardar las preferencias. Se mantiene el ajuste local.');
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="PREFERENCES"
        title="Settings"
        description="Preferencias de usuario y controles funcionales."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="PREFERENCES"
      title="Settings"
      description="Ajustes de lectura, apariencia y comportamiento operativo seguro."
    >
      <div className="settings-grid">
        <GlassSurface className="module-surface">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">APARIENCIA</span>
              <h3>Workspace</h3>
            </div>
            <Settings2 size={20} />
          </div>
          <label className="setting-control">
            Tema visual
            <select value={theme} onChange={(event) => setTheme(event.target.value as Theme)}>
              <option value="graphite">Graphite Glass · oscuro</option>
              <option value="light">Glass Light · claro</option>
            </select>
          </label>
          <label className="setting-control">
            Tamaño de letra
            <select
              value={fontScale}
              onChange={(event) => setFontScale(event.target.value as FontScale)}
            >
              <option value="compact">Compacto</option>
              <option value="normal">Normal</option>
              <option value="large">Grande</option>
            </select>
          </label>
          <label className="setting-control">
            Densidad operativa
            <select value={density} onChange={(event) => setDensity(event.target.value as Density)}>
              <option value="comfortable">Cómoda</option>
              <option value="compact">Compacta</option>
            </select>
          </label>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(event) => setReducedMotion(event.target.checked)}
            />
            <span>
              <strong>Reducir movimiento</strong>
              <small>Desactiva transiciones y animaciones no esenciales.</small>
            </span>
          </label>
          <p className="muted-copy">
            El tamaño se aplica inmediatamente y se guarda en la sesión local. Respeta el modo
            reducido del sistema.
          </p>
          <button
            className="button button-primary"
            type="button"
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? 'Guardando...' : 'Guardar preferencias'}
          </button>
          {message ? <p className="form-success">{message}</p> : null}
        </GlassSurface>
        <GlassSurface className="module-surface">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CONTROLES OPERATIVOS</span>
              <h3>Estado de la consola</h3>
            </div>
            <MonitorCog size={20} />
          </div>
          <div className="settings-facts">
            <EvidenceRow label="Identidad" value={session.data?.user?.username ?? 'Desconocida'} />
            <EvidenceRow label="Rol efectivo" value={session.data?.user?.role ?? 'Desconocido'} />
            <EvidenceRow label="Tenant local" value={session.data?.user?.tenant ?? 'Desconocido'} />
            <EvidenceRow label="Actualización Workers" value="5 s mientras la vista está abierta" />
            <EvidenceRow label="Datos de producción" value="Solo API real · sin fixtures" />
            <EvidenceRow label="Acciones" value="Requieren sesión, CSRF y permiso del conector" />
          </div>
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

export function ConnectorsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmSingleTenant, setConfirmSingleTenant] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const { register, handleSubmit, reset } = useForm<{
    name: string;
    endpoint: string;
    bearer: string;
  }>();

  useEffect(() => {
    if (!selectedId && connections.data?.[0]) setSelectedId(connections.data[0].id);
    if (selectedId && !connections.data?.some((connection) => connection.id === selectedId)) {
      setSelectedId(connections.data?.[0]?.id ?? null);
    }
  }, [connections.data, selectedId]);

  const selected = connections.data?.find((connection) => connection.id === selectedId) ?? null;
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';

  function showError(cause: unknown) {
    setError(
      cause instanceof ApiError ? cause.message : 'La operación del conector no pudo completarse.',
    );
    setMessage(null);
  }

  function focusConfirmation(connection: Connection) {
    setSelectedId(connection.id);
    setMessage(null);
    requestAnimationFrame(() => {
      confirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('single-tenant-confirmation-checkbox')?.focus();
    });
  }

  async function addConnection(values: { name: string; endpoint: string; bearer: string }) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const connection = await apiClient.createConnection(values, csrfToken);
      reset({ name: '', endpoint: '', bearer: '' });
      setSelectedId(connection.id);
      setConfirmSingleTenant(false);
      await connections.refetch();
      setMessage(
        'Validación correcta. Confirma el alcance single-tenant para activar la conexión.',
      );
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function validateSelected(connection: Connection) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.validateConnection(connection.id, csrfToken);
      await connections.refetch();
      setSelectedId(connection.id);
      setConfirmSingleTenant(false);
      setMessage(
        'Validación correcta. Confirma el alcance single-tenant para activar la conexión.',
      );
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function activateSelected() {
    if (!selected || !csrfToken || !confirmSingleTenant) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiClient.activateConnection(selected.id, csrfToken, {
        action: 'activate',
        confirmSingleTenant: true,
      });
      setConfirmSingleTenant(false);
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage('Alcance single-tenant confirmado. La conexión quedó activa');
      void result;
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(connection: Connection) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (connection.active) {
        await apiClient.deactivateConnection(connection.id, csrfToken);
      } else {
        await apiClient.activateConnection(connection.id, csrfToken, {
          action: 'activate',
          confirmSingleTenant: true,
        });
      }
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage(connection.active ? 'La fuente quedó desconectada.' : 'La fuente quedó activa.');
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function removeConnection(connection: Connection) {
    if (!csrfToken) return;
    const confirmed = window.confirm(
      `¿Eliminar la conexión “${connection.name}” (${connection.endpoint})? Se borrará su credencial cifrada y los permisos asignados en Operation Center. No se modifican recursos en IACP.`,
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.deleteConnection(connection.id, csrfToken);
      if (selectedId === connection.id) {
        setSelectedId(null);
        setConfirmSingleTenant(false);
      }
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage(`Se eliminó la conexión “${connection.name}”.`);
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame
      eyebrow="ADMINISTRATION"
      title="Connectors"
      description="Fuentes IACP seleccionables, validadas y protegidas por el BFF."
    >
      {!session.data?.authenticated && !session.isPending ? (
        <LoginRequired />
      ) : connections.isPending ? (
        <UnavailableState reason="Cargando conexiones autorizadas..." />
      ) : (
        <div className="connector-layout">
          {isAdmin ? (
            <GlassSurface className="connector-intro">
              <div className="card-icon">
                <PlugZap size={20} />
              </div>
              <h2>Agregar conexión manualmente</h2>
              <p>
                Registra cada origen IACP con su nombre, endpoint HTTPS y Bearer. Una conexión
                permite usar las APIs KVM y de servicios que publique ese origen. La credencial se
                cifra en el backend y nunca vuelve al navegador.
              </p>
              <form className="form-stack connector-form" onSubmit={handleSubmit(addConnection)}>
                <label>
                  Nombre
                  <input {...register('name', { required: true })} placeholder="ControlPlane V2" />
                </label>
                <label>
                  Endpoint HTTPS permitido
                  <input
                    {...register('endpoint', { required: true })}
                    placeholder="https://dev-iac.cyberfuel.com"
                    inputMode="url"
                  />
                </label>
                <label>
                  Bearer temporal
                  <input
                    {...register('bearer', { required: true })}
                    type="password"
                    autoComplete="new-password"
                  />
                </label>
                <button className="button button-primary" disabled={busy} type="submit">
                  {busy ? 'Validando...' : 'Agregar y validar'}
                </button>
              </form>
            </GlassSurface>
          ) : (
            <GlassSurface className="connector-intro">
              <div className="card-icon">
                <PlugZap size={20} />
              </div>
              <h2>Conectores asignados</h2>
              <p>
                Tu rol puede consultar únicamente las fuentes que el Administrador te asignó. Las
                credenciales y cambios de alcance están reservados al Administrador.
              </p>
            </GlassSurface>
          )}
          <GlassSurface className="connector-list">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">FUENTES REGISTRADAS</span>
                <h3>{connections.data?.length ?? 0} conexiones</h3>
              </div>
            </div>
            {(connections.data?.length ?? 0) === 0 ? (
              <div className="empty-inline">
                <PlugZap size={18} />
                <span>No hay una conexión IACP configurada.</span>
              </div>
            ) : (
              connections.data?.map((connection) => (
                <div
                  className={[
                    'connector-row',
                    selectedId === connection.id ? 'connector-row-selected' : '',
                  ].join(' ')}
                  key={connection.id}
                  onClick={() => setSelectedId(connection.id)}
                >
                  <span className="connection-avatar">I</span>
                  <div>
                    <strong>{connection.name}</strong>
                    <span>{connection.endpoint}</span>
                  </div>
                  <span className="status-chip">{connection.status}</span>
                  {isAdmin ? (
                    <div className="connector-actions">
                      <button
                        className="button button-secondary button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          if (
                            connection.status === 'pending-confirmation' &&
                            connection.lastValidationAt
                          ) {
                            focusConfirmation(connection);
                          } else if (connection.active || connection.scopeConfirmed) {
                            void toggleActive(connection);
                          } else {
                            void validateSelected(connection);
                          }
                        }}
                      >
                        {connection.status === 'pending-confirmation'
                          ? 'Conectar'
                          : connection.active
                            ? 'Desconectar'
                            : connection.scopeConfirmed
                              ? 'Activar'
                              : 'Probar conexión'}
                      </button>
                      <button
                        aria-label={`Eliminar ${connection.name}`}
                        className="button button-danger button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void removeConnection(connection);
                        }}
                      >
                        <Trash2 aria-hidden="true" size={14} />
                        Eliminar
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
            {selected?.status === 'pending-confirmation' && selected.lastValidationAt ? (
              <div className="single-tenant-confirmation" ref={confirmationRef}>
                <div>
                  <span className="eyebrow">VALIDACIÓN COMPLETA</span>
                  <strong>Confirma el único alcance remoto autorizado</strong>
                  <p>
                    ControlPlaneV2 no publica tenant_id; esta confirmación explícita es necesaria.
                  </p>
                </div>
                <label className="confirmation-check">
                  <input
                    id="single-tenant-confirmation-checkbox"
                    checked={confirmSingleTenant}
                    onChange={(event) => setConfirmSingleTenant(event.target.checked)}
                    type="checkbox"
                  />
                  Confirmo que este endpoint representa el único alcance remoto autorizado
                </label>
                <button
                  className="button button-primary"
                  disabled={!confirmSingleTenant || busy}
                  onClick={() => void activateSelected()}
                  type="button"
                >
                  Confirmar y conectar
                </button>
              </div>
            ) : null}
            {message ? <p className="form-success">{message}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
          </GlassSurface>
        </div>
      )}
    </PageFrame>
  );
}
