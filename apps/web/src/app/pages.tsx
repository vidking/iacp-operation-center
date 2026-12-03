import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleOff,
  Cpu,
  Filter,
  LockKeyhole,
  MonitorCog,
  PlugZap,
  Power,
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
import { applicationProvisioningImages, isWebApplication } from '@iacoc/contracts';
import type {
  Connection,
  ConnectionGrant,
  Density,
  FontScale,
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
  useInstanceEvidence,
  useServiceDetail,
  useServiceJob,
  useOperations,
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
  Pagination,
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
  return (
    <PageFrame
      eyebrow="COMMAND CENTER"
      title="Overview"
      description="Centro de mando consolidado con evidencia real de cada fuente autorizada."
    >
      <div className="overview-dashboard">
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

        <EventActivity snapshots={snapshots} />
        <GlassSurface className="overview-sources-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">FUENTES AUTORIZADAS</span>
              <h3>Fuentes IACP</h3>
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

function EventActivity({ snapshots }: { snapshots: OverviewSourceSnapshot[] }) {
  const published = snapshots
    .flatMap(({ events }) => (events.isError ? [] : resourceItems(events)))
    .map((item) => ({ timestamp: evidenceTimestamp(item), status: normalizedStatus(item) }))
    .filter(({ timestamp }) => timestamp > 0);
  if (!published.length) return null;
  const end = Math.max(...published.map(({ timestamp }) => timestamp));
  const start = Math.min(...published.map(({ timestamp }) => timestamp));
  const bins = Array.from({ length: 18 }, () => ({ count: 0, failures: 0 }));
  const width = Math.max(1, (end - start) / bins.length);
  for (const event of published) {
    const bin = bins[Math.min(bins.length - 1, Math.floor((event.timestamp - start) / width))];
    if (!bin) continue;
    bin.count++;
    if (['failed', 'uncertain', 'stale'].includes(event.status)) bin.failures++;
  }
  const peak = Math.max(1, ...bins.map((bin) => bin.count));
  return (
    <GlassSurface className="event-activity-panel">
      <div className="panel-heading">
        <h3>Actividad de eventos</h3>
        <span className="muted-copy">{published.length} eventos de las páginas recientes</span>
      </div>
      <div
        className="event-activity-chart"
        role="img"
        aria-label={`${published.length} eventos entre ${formatRemoteDate(new Date(start).toISOString())} y ${formatRemoteDate(new Date(end).toISOString())}`}
      >
        {bins.map((bin, index) => (
          <div
            className="event-activity-column"
            key={index}
            title={`${bin.count} eventos · ${bin.failures} con incidencias`}
          >
            <div style={{ height: `${(bin.count / peak) * 100}%` }}>
              <span style={{ height: `${bin.count ? (bin.failures / bin.count) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="event-activity-axis">
        <time>{formatRemoteDate(new Date(start).toISOString())}</time>
        <span>CST</span>
        <time>{formatRemoteDate(new Date(end).toISOString())}</time>
      </div>
    </GlassSurface>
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
          <h4>{connection.name}</h4>
          <small>{connection.endpoint}</small>
        </div>
        <span className={['state-chip', statusClass(connection.status)].join(' ')}>
          {connection.active ? connection.mode : statusLabel(connection.status)}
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
          key={`${snapshot.connection.id}-${kind}-${String((kind === 'event' ? item.event_id : item.operation_id) ?? index)}`}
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
            <strong>
              {kind === 'event'
                ? humanize(firstRemoteValue(item, ['kind', 'code']))
                : operationTitle(item)}
            </strong>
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

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function addressList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : [];
}

function InstanceIpCell({
  item,
  connectionId,
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
}) {
  const cell = useRef<HTMLSpanElement>(null);
  const instanceId = String(item.instance_id ?? '');
  const [visibleId, setVisibleId] = useState('');
  const published = addressList(item.ip_addresses);
  const canObserve =
    item.power_state === 'running' && item.status !== 'deleted' && !published.length;
  useEffect(() => {
    if (!canObserve || !cell.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      setVisibleId(entries.some((entry) => entry.isIntersecting) ? instanceId : '');
    });
    observer.observe(cell.current);
    return () => observer.disconnect();
  }, [canObserve, instanceId]);
  const evidence = useInstanceEvidence(
    connectionId,
    instanceId,
    'network',
    canObserve && visibleId === instanceId,
  );
  const observed = addressList(evidence.isError ? null : evidence.data?.item.observed_ipv4);
  const ips = observed.length ? observed : published;
  const allocated = record(item.network_allocation).address;
  return (
    <span ref={cell} className="value-cell instance-ip">
      {ips.length ? (
        <span className="ip-address">{ips.join(', ')}</span>
      ) : typeof allocated === 'string' ? (
        <span title="Asignación de red publicada; conectividad no observada">
          {allocated} <small>asignada</small>
        </span>
      ) : evidence.isFetching ? (
        'Consultando…'
      ) : evidence.isError ? (
        'No disponible'
      ) : (
        'Sin IP observada'
      )}
    </span>
  );
}

const operationalDate = new Intl.DateTimeFormat('es-CR', {
  timeZone: 'America/Costa_Rica',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function formatRemoteDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'No publicado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : operationalDate.format(date);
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
    firstRemoteValue(item, ['kind', 'operation', 'power_action', 'command', 'action']) ??
      firstRemoteValue(payload ?? {}, ['power_action', 'command', 'action']) ??
      '',
  );
  const code = String(firstRemoteValue(item, ['code', 'phase']) ?? '');
  const key =
    `${kind} ${code} ${String(payload?.power_action ?? item.power_action ?? '')}`.toLowerCase();
  if (key.includes('network') && (key.includes('discover') || key.includes('query'))) {
    return 'Consulta de red';
  }
  if (key.includes('network') && key.includes('initialize')) return 'Inicialización de red';
  if (key.includes('power') && (key.includes('shutdown') || key.includes('stop'))) {
    return 'Apagado de instancia';
  }
  if (key.includes('power') && key.includes('start')) return 'Encendido de instancia';
  if (key.includes('power') && key.includes('reboot')) return 'Reinicio de instancia';
  if (key.includes('delete') || key.includes('destroy') || key.includes('elimin')) {
    return 'Eliminación de instancia';
  }
  if (key.includes('create') || key.includes('provision') || key.includes('apply')) {
    return 'Aprovisionamiento de instancia';
  }
  if (key.includes('plan')) return 'Planificación';
  if (key.includes('access') || key.includes('verify')) return 'Verificación de acceso';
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
    limit: 25,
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
  async function instanceAction(
    action: 'start' | 'shutdown' | 'reboot' | 'delete',
    item: Record<string, unknown>,
  ) {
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
    const actionLabel = { start: 'encender', shutdown: 'apagar', reboot: 'reiniciar' };
    if (action === 'delete' && ['uncertain', 'deleting'].includes(normalizedStatus(item))) {
      setInstanceActionError(
        'IACP publicó una eliminación en curso o incierta. Revisa su operación antes de volver a solicitarla.',
      );
      return;
    }
    const confirmation =
      action === 'delete'
        ? `¿Eliminar “${instanceName}” (${instanceId}) de forma permanente?`
        : `¿Solicitar a IACP ${actionLabel[action]} “${instanceName}” (${instanceId})?`;
    if (!window.confirm(confirmation)) return;
    setInstanceActionId(instanceId);
    setInstanceActionError(null);
    setInstanceActionMessage(null);
    try {
      const result =
        action === 'delete'
          ? await apiClient.deleteInstance(connectionId, instanceId, { confirm: true }, csrfToken)
          : await apiClient.changeInstancePower(connectionId, instanceId, action, csrfToken);
      setInstanceActionMessage(
        `${instanceName}: IACP respondió HTTP ${result.status}; el inventario se actualizará con el estado publicado.`,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] }),
        queryClient.invalidateQueries({
          queryKey: ['instance-evidence', connectionId, instanceId, 'power'],
        }),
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
        <div className="data-table fleet-table" role="table" aria-label="Inventario de instancias">
          <div className="data-table-head instance-grid" role="row">
            <span>Instancia</span>
            <span>Estado</span>
            <span>Energía</span>
            <span>Nodo</span>
            <span>VMID</span>
            <span>IP publicada</span>
            <span>Última ejecución</span>
            <span aria-label="Abrir detalle" />
          </div>
          {visibleInstances.map((item, index) => {
            const latest = item.latest_operation;
            const latestRecord =
              latest && typeof latest === 'object' ? (latest as Record<string, unknown>) : item;
            const instanceStatus = remoteText(item, ['status']);
            const powerState = firstRemoteValue(item, ['power_state']);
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
                  <small title={remoteText(item, ['instance_id'])}>
                    {remoteText(item, ['image_id', 'image'], 'Imagen no publicada')}
                  </small>
                </div>
                <span className={['state-chip', statusClass(instanceStatus)].join(' ')}>
                  {statusLabel(instanceStatus)}
                </span>
                <span className="value-cell">{energyLabel(powerState)}</span>
                <span className="value-cell">{remoteText(item, ['node', 'target_node'])}</span>
                <span className="value-cell">{remoteText(item, ['vmid'], 'No publicado')}</span>
                <InstanceIpCell item={item} connectionId={connectionId} />
                <div className="primary-cell operation-cell">
                  <strong>
                    {latest ? operationTitle(latestRecord) : 'Sin ejecución publicada'}
                  </strong>
                  <span>
                    {latest ? `${statusLabel(normalizedStatus(latestRecord))} · ` : ''}
                    {latest
                      ? formatRemoteDate(
                          firstRemoteValue(latestRecord, [
                            'finished_at',
                            'updated_at',
                            'created_at',
                          ]),
                        )
                      : ''}
                  </span>
                </div>
                <button
                  className="icon-button instance-open"
                  type="button"
                  aria-label={`Administrar ${remoteText(item, ['name', 'instance_id'])}`}
                  onClick={() => setSelectedInstance(item)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            );
          })}
        </div>
        <Pagination
          page={instances.data?.page}
          count={instances.data?.items.length ?? 0}
          label="Páginas de instancias"
          busy={instances.isFetching}
          onPage={setOffset}
        />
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
                  <InstanceIpCell item={item} connectionId={connectionId} />
                  <span className="value-cell">
                    {remoteText(item, ['job_id'], remoteText(item, ['service_id']))}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <Pagination
            page={services.data?.page}
            count={services.data?.items.length ?? 0}
            label="Páginas de servicios"
            busy={services.isFetching}
            onPage={setServiceOffset}
          />
        </section>
      </GlassSurface>
      {selectedInstance ? (
        <InstanceDetailModal
          item={
            visibleInstances.find((item) => item.instance_id === selectedInstance.instance_id) ??
            selectedInstance
          }
          canOperate={isAdministrator}
          actionPending={instanceActionId !== null}
          actionError={instanceActionError}
          actionMessage={instanceActionMessage}
          onAction={instanceAction}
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
  canOperate,
  actionPending,
  actionError,
  actionMessage,
  onAction,
  onClose,
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
  canOperate: boolean;
  actionPending: boolean;
  actionError: string | null;
  actionMessage: string | null;
  onAction: (
    action: 'start' | 'shutdown' | 'reboot' | 'delete',
    target: Record<string, unknown>,
  ) => Promise<void>;
  onClose: () => void;
}) {
  const instanceId = String(item.instance_id ?? item.id ?? '');
  const detail = useInstance(connectionId, instanceId, true, true);
  const power = useInstanceEvidence(connectionId, instanceId, 'power', item.status !== 'deleted');
  const networkEvidence = useInstanceEvidence(
    connectionId,
    instanceId,
    'network',
    item.status !== 'deleted',
  );
  const workers = useWorkers(connectionId, Boolean(connectionId));
  const [operationOffset, setOperationOffset] = useState(0);
  const operations = useOperations(connectionId, Boolean(connectionId), {
    instance_id: instanceId,
    limit: 100,
    offset: operationOffset,
  });
  const current = detail.data?.item ?? item;
  const spec = record(current.spec);
  const inventory = evidenceTimestamp(current) >= evidenceTimestamp(item) ? current : item;
  const latest = record(inventory.latest_operation);
  const observedPower = power.isError ? {} : (power.data?.item ?? {});
  const actualPower =
    observedPower.power_state && evidenceTimestamp(observedPower) >= evidenceTimestamp(inventory)
      ? observedPower.power_state
      : (inventory.power_state ?? observedPower.power_state);
  const operationInProgress = ['queued', 'running', 'pending', 'uncertain'].includes(
    normalizedStatus(latest),
  );
  const powerBlocked = power.data?.item.mutations_available === false;
  const actionsDisabled = actionPending || operationInProgress || powerBlocked;
  const target = { ...current, power_state: actualPower };
  const ipList = addressList(
    networkEvidence.isError
      ? current.ip_addresses
      : (networkEvidence.data?.item.observed_ipv4 ?? current.ip_addresses),
  );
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
      subtitle={`VMID ${remoteText(current, ['vmid'])} · ${remoteText(current, ['node'])} · ${remoteText(current, ['image_id', 'image'])}`}
      onClose={onClose}
      className="record-detail-modal"
    >
      <div className="detail-status-line">
        <span className={['state-chip', statusClass(current.status)].join(' ')}>
          {statusLabel(current.status)}
        </span>
        <span className="detail-power">{energyLabel(actualPower)}</span>
        <FreshnessIndicator
          updatedAt={detail.dataUpdatedAt}
          fetching={detail.isFetching}
          label="inventario"
        />
      </div>
      {canOperate && current.status !== 'deleted' ? (
        <div className="instance-control-panel">
          <div className="instance-controls" aria-label="Acciones de instancia">
            <button
              type="button"
              className="button button-small"
              disabled={actionsDisabled || actualPower !== 'stopped'}
              onClick={() => void onAction('start', target)}
            >
              <Power size={14} /> Encender
            </button>
            <button
              type="button"
              className="button button-small"
              disabled={actionsDisabled || actualPower !== 'running'}
              onClick={() => void onAction('shutdown', target)}
            >
              <PowerOff size={14} /> Apagar
            </button>
            <button
              type="button"
              className="button button-small"
              disabled={actionsDisabled || actualPower !== 'running'}
              onClick={() => void onAction('reboot', target)}
            >
              <RefreshCw size={14} /> Reiniciar
            </button>
            <button
              type="button"
              className="button button-small button-danger"
              disabled={actionsDisabled || actualPower !== 'stopped'}
              onClick={() => void onAction('delete', target)}
            >
              <Trash2 size={14} /> Eliminar
            </button>
          </div>
          {powerBlocked ? (
            <p className="muted-copy">
              {remoteText(
                power.data?.item ?? {},
                ['blocked_reason'],
                'IACP no permite acciones sobre esta instancia.',
              )}
            </p>
          ) : operationInProgress ? (
            <p className="muted-copy">
              Revisa la operación en curso o incierta antes de enviar otra acción.
            </p>
          ) : actualPower === 'running' ? (
            <p className="muted-copy">Apaga la instancia para habilitar la eliminación.</p>
          ) : null}
          {actionError ? (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          ) : null}
          {actionMessage ? (
            <p className="form-success" role="status">
              {actionMessage}
            </p>
          ) : null}
        </div>
      ) : null}
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">INSTANCIA</span>
          <strong>Identidad e infraestructura</strong>
        </div>
        <div className="detail-fact-grid">
          <DetailFact label="ID técnico" value={remoteText(current, ['instance_id'])} />
          <DetailFact label="Entorno" value={remoteText(current, ['environment'])} />
          <DetailFact label="Plan" value={remoteText(current, ['plan_id', 'plan'])} />
          <DetailFact
            label="vCPU"
            value={remoteText(spec, ['vcpus'], remoteText(current, ['vcpus']))}
          />
          <DetailFact
            label="Memoria"
            value={
              typeof (spec.memory_mb ?? current.memory_mb) === 'number'
                ? `${String(spec.memory_mb ?? current.memory_mb)} MiB`
                : 'No publicada'
            }
          />
          <DetailFact
            label="Disco"
            value={
              typeof (spec.disk_gb ?? current.disk_gb) === 'number'
                ? `${String(spec.disk_gb ?? current.disk_gb)} GB`
                : 'No publicado'
            }
          />
          <DetailFact label="Creada · CST" value={formatRemoteDate(current.created_at)} />
          <DetailFact
            label="Energía observada · CST"
            value={
              power.isFetching && !power.data
                ? 'Consultando…'
                : formatRemoteDate(power.data?.item.observed_at)
            }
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
              ipList.join(', ') || (networkEvidence.isError ? 'No disponible' : 'Sin IP observada')
            }
          />
          <DetailFact
            label="Modo de red"
            value={remoteText(networkEvidence.data?.item ?? current, [
              'network_profile',
              'network_mode',
            ])}
          />
          {access.status ? (
            <DetailFact label="Verificación de acceso" value={String(access.status)} />
          ) : null}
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
          {sshUser ? <DetailFact label="Usuario SSH" value={String(sshUser)} /> : null}
          <DetailFact
            label="Fuente de red"
            value={remoteText(networkEvidence.data?.item ?? {}, ['source'])}
          />
          <DetailFact
            label="Red observada · CST"
            value={formatRemoteDate(networkEvidence.data?.item.observed_at)}
          />
          {networkEvidence.data?.item.reason ? (
            <DetailFact
              label="Diagnóstico de red"
              value={String(networkEvidence.data.item.reason)}
            />
          ) : null}
          {sshPort ? <DetailFact label="Puerto SSH" value={String(sshPort)} /> : null}
          {access.observed_at ? (
            <DetailFact
              label="Acceso verificado · CST"
              value={formatRemoteDate(access.observed_at)}
            />
          ) : null}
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
        ) : null}
      </section>
      <section className="detail-section">
        <div className="detail-section-heading">
          <span className="eyebrow">CICLO DE VIDA</span>
          <strong>
            {operations.isPending
              ? 'Consultando historial…'
              : `Operaciones recientes · ${operationItems.length}`}
          </strong>
        </div>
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
        <Pagination
          page={operations.data?.page}
          count={operationItems.length}
          label="Páginas del historial"
          busy={operations.isFetching}
          onPage={setOperationOffset}
        />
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
        name: values.name,
        planId: values.planId,
        imageId: values.imageId,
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
  const [applicationId, setApplicationId] = useState('');
  const [name, setName] = useState('');
  const [planId, setPlanId] = useState('');
  const [networkProfile, setNetworkProfile] = useState<'lab_dhcp' | 'prod_static'>('lab_dhcp');
  const [rootPassword, setRootPassword] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [domain, setDomain] = useState('');
  const [accessMode, setAccessMode] = useState<'domain' | 'ip'>('domain');
  const [imageId, setImageId] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Record<string, unknown> | null>(null);
  const selectedApplication = applications.data?.items.find(
    (item) => item.application_id === applicationId,
  );
  const supportedImages = applicationProvisioningImages(selectedApplication);
  const availableImages = (images.data?.items ?? []).filter(
    (image) => supportedImages.includes(String(image.image_id)) && image.authorized !== false,
  );
  const selectedImage =
    availableImages.find((image) => image.image_id === imageId) ?? availableImages[0];
  const availableModes = Array.isArray(selectedApplication?.access_modes)
    ? selectedApplication.access_modes.filter(
        (mode): mode is 'domain' | 'ip' => mode === 'domain' || mode === 'ip',
      )
    : [];
  const selectedMode = availableModes.includes(accessMode) ? accessMode : availableModes[0];
  const needsDomain = selectedMode === 'domain';
  const selectedPlan = plans.data?.items.find((plan) => plan.plan_id === planId);
  const selectedProfile = networkProfiles.data?.items.find(
    (profile) => profile.profile_id === networkProfile && profile.enabled === true,
  );
  const { service_id: selectedServiceId } = selectedService ?? {};
  const canProvision = Boolean(
    isAdmin &&
    csrfToken &&
    connectionId &&
    !busy &&
    !applications.isError &&
    !images.isError &&
    !plans.isError &&
    !networkProfiles.isError &&
    selectedImage &&
    selectedMode &&
    selectedPlan &&
    selectedProfile &&
    (rootPassword || sshKey.trim()),
  );

  useEffect(() => {
    setApplicationId('');
    setImageId('');
    setPlanId('');
    setSelectedService(null);
    setRootPassword('');
    setSshKey('');
    setDomain('');
    setNotice(null);
    setError(null);
  }, [connectionId]);

  useEffect(() => {
    const firstEnabled = networkProfiles.data?.items.find((profile) => profile.enabled === true);
    if (firstEnabled?.profile_id === 'lab_dhcp' || firstEnabled?.profile_id === 'prod_static') {
      setNetworkProfile(firstEnabled.profile_id);
    }
  }, [networkProfiles.data]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canProvision ||
      !connectionId ||
      !csrfToken ||
      !isWebApplication(applicationId) ||
      !selectedImage ||
      !selectedMode
    )
      return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const input: ServiceCreateInput = {
        application_id: applicationId,
        instance: {
          name,
          plan_id: planId,
          image_id: String(selectedImage.image_id),
          environment: 'lab',
          access: {
            ...(rootPassword ? { root_password: rootPassword } : {}),
            ssh_public_keys: sshKey.trim() ? [sshKey.trim()] : [],
          },
          network_profile: networkProfile,
          tags: [],
          start_on_create: true,
        },
        configuration: {
          access_mode: selectedMode,
          ...(needsDomain ? { domain: domain.trim() } : {}),
        },
      };
      const result = await apiClient.createServiceInstance(connectionId, input, csrfToken);
      setNotice(JSON.stringify(result.result, null, 2));
      setRootPassword('');
      setName('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-workers', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-job', connectionId] }),
      ]);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : 'La solicitud del servicio no pudo iniciarse.',
      );
    } finally {
      setRootPassword('');
      setBusy(false);
    }
  }

  async function serviceAction(
    action: 'retry' | 'cancel' | 'deliver' | 'delete',
    item: Record<string, unknown>,
  ) {
    if (!connectionId || !csrfToken || !isAdmin || busy || !isWebApplication(item.application_id))
      return;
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
    setBusy(true);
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
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-job', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'La acción no pudo completarse.');
    } finally {
      setBusy(false);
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
              onClick={() => {
                setApplicationId(String(item.application_id ?? ''));
                setImageId('');
              }}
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
              <em>
                {item.enabled === false
                  ? 'DESHABILITADA EN IACP'
                  : applicationProvisioningImages(item).length
                    ? 'PUBLICADA'
                    : 'SOLO CONSULTA'}
              </em>
            </button>
          ))}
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
          {selectedApplication && !supportedImages.length ? (
            <EvidenceState
              title="Aprovisionamiento no disponible"
              reason={
                selectedApplication.enabled === false
                  ? 'IACP publica esta aplicación deshabilitada.'
                  : 'Esta aplicación se muestra para consulta y seguimiento.'
              }
            />
          ) : null}
          <form className="form-grid" onSubmit={submit}>
            <label>
              Aplicación
              <select
                value={applicationId}
                onChange={(event) => {
                  setApplicationId(event.target.value);
                  setImageId('');
                }}
                required
              >
                <option value="">Selecciona aplicación</option>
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
              <select
                value={String(selectedImage?.image_id ?? '')}
                onChange={(event) => setImageId(event.target.value)}
                required
              >
                {!availableImages.length && (
                  <option value="">Sin imagen publicada compatible</option>
                )}
                {availableImages.map((image) => (
                  <option key={String(image.image_id)} value={String(image.image_id)}>
                    {remoteText(image, ['tag', 'image_id'])}
                  </option>
                ))}
              </select>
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
            <label>
              Acceso
              <select
                value={selectedMode ?? ''}
                onChange={(event) => setAccessMode(event.target.value === 'ip' ? 'ip' : 'domain')}
                required
              >
                {!availableModes.length && <option value="">Sin modo publicado</option>}
                {availableModes.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'ip' ? 'IP' : 'Dominio'}
                  </option>
                ))}
              </select>
            </label>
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
              Las imágenes y los modos de acceso se cargan del catálogo de la fuente seleccionada.
            </div>
            {error ? <p className="form-error form-wide">{error}</p> : null}
            <button
              className="button button-primary form-wide"
              disabled={!canProvision}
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
                  {!isWebApplication(item.application_id) && (
                    <span className="muted-copy">Solo consulta</span>
                  )}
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
          <Pagination
            page={services.data?.page}
            count={serviceItems.length}
            label="Páginas de aplicaciones"
            busy={services.isFetching}
            onPage={setServiceOffset}
          />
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
          {error ? <p className="form-error">{error}</p> : null}
          {notice ? <pre className="result-block">{notice}</pre> : null}
          <ServiceDetailContent
            service={selectedService}
            connectionId={connectionId}
            serviceId={String(selectedServiceId ?? '')}
            canOperate={Boolean(isAdmin && !busy)}
            onAction={serviceAction}
          />
        </DetailModal>
      ) : null}
    </PageFrame>
  );
}

function ServiceDetailContent({
  service: summary,
  connectionId,
  serviceId,
  canOperate,
  onAction,
}: {
  service: Record<string, unknown>;
  connectionId: string | null;
  serviceId: string;
  canOperate: boolean;
  onAction: (
    action: 'retry' | 'cancel' | 'deliver' | 'delete',
    item: Record<string, unknown>,
  ) => Promise<void>;
}) {
  const detail = useServiceDetail(connectionId, serviceId);
  const service = detail.data?.item ?? summary;
  const instanceId = String(service.instance_id ?? '');
  const instance = useInstance(connectionId, instanceId, Boolean(instanceId));
  const infra = instance.data?.item ?? {};
  const publishedJobs = Array.isArray(service.jobs)
    ? service.jobs.filter((entry): entry is Record<string, unknown> =>
        Boolean(entry && typeof entry === 'object'),
      )
    : [];
  const embeddedJob =
    publishedJobs.at(-1) ??
    (service.latest_job && typeof service.latest_job === 'object'
      ? (service.latest_job as Record<string, unknown>)
      : service.job && typeof service.job === 'object'
        ? (service.job as Record<string, unknown>)
        : {});
  const job = useServiceJob(connectionId, String(embeddedJob.job_id ?? service.job_id ?? ''));
  const latestJob = job.data?.item ?? embeddedJob;
  const jobEvents = Array.isArray(latestJob.events)
    ? (latestJob.events as Record<string, unknown>[])
    : [];
  const jobError = latestJob.error ?? latestJob.error_message;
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
        {detail.isError || job.isError ? (
          <EvidenceState
            title="Detalle de servicio o trabajo no disponible"
            reason="IACP no devolvió el detalle solicitado."
            tone="warning"
          />
        ) : null}
        {canOperate &&
        detail.data &&
        !detail.isError &&
        isWebApplication(service.application_id) ? (
          <div className="service-row-actions">
            {service.status === 'awaiting_customer' && service.credentials_available === false ? (
              <button
                type="button"
                className="button button-small"
                onClick={() => void onAction('deliver', service)}
              >
                Entregar
              </button>
            ) : null}
            <button
              type="button"
              className="button button-small button-danger"
              onClick={() => void onAction('delete', service)}
            >
              Eliminar
            </button>
            {latestJob.job_id &&
            !job.isError &&
            ['failed', 'blocked', 'uncertain'].includes(normalizedStatus(latestJob)) ? (
              <button
                type="button"
                className="button button-small"
                onClick={() => void onAction('retry', { ...service, latest_job: latestJob })}
              >
                Reintentar
              </button>
            ) : null}
            {latestJob.job_id &&
            !job.isError &&
            ['queued', 'blocked', 'uncertain'].includes(normalizedStatus(latestJob)) ? (
              <button
                type="button"
                className="button button-small"
                onClick={() => void onAction('cancel', { ...service, latest_job: latestJob })}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        ) : null}
        {service.status === 'awaiting_customer' && service.credentials_available === true ? (
          <EvidenceState
            title="Entrega pendiente"
            reason="El cliente debe reclamar las credenciales por el canal autorizado de IACP."
          />
        ) : null}
        {typeof jobError === 'string' && jobError ? (
          <div className="detail-callout">
            <span className="eyebrow">ÚLTIMO ERROR PUBLICADO</span>
            <p>{jobError}</p>
          </div>
        ) : null}
        {jobEvents.length > 0 ? (
          <div className="detail-fact-grid">
            {jobEvents.map((event, index) => (
              <DetailFact
                key={String(event.event_id ?? index)}
                label={remoteText(event, ['event', 'kind', 'status'])}
                value={formatRemoteDate(firstRemoteValue(event, ['occurred_at', 'created_at']))}
              />
            ))}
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
      description="Historial paginado de eventos auditables con correlación por operación."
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
  const [remoteId, setRemoteId] = useState('');
  const [remoteIdInput, setRemoteIdInput] = useState('');
  const historyQuery = { limit: 25, offset };
  const operations = useOperations(
    connectionId,
    Boolean(session.data?.authenticated) && kind === 'operations',
    { ...historyQuery, instance_id: remoteId.trim() || undefined },
  );
  const events = useEvents(
    connectionId,
    Boolean(session.data?.authenticated) && kind === 'events',
    { ...historyQuery, operation_id: remoteId.trim() || undefined },
  );
  const remote = kind === 'operations' ? operations : events;
  const [instanceFilter, setInstanceFilter] = useState('');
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
  const remoteItems = filteredItems;
  const selectedConnection = connections.data?.find((connection) => connection.id === connectionId);
  useEffect(() => {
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
        <div className="module-toolbar history-toolbar">
          <form
            className="history-correlation"
            onSubmit={(event) => {
              event.preventDefault();
              setRemoteId(remoteIdInput.trim());
              setOffset(0);
              setSelectedRecord(null);
            }}
          >
            <input
              aria-label={
                kind === 'operations' ? 'ID exacto de instancia' : 'ID exacto de operación'
              }
              value={remoteIdInput}
              maxLength={64}
              placeholder={kind === 'operations' ? 'ID de instancia' : 'ID de operación'}
              onChange={(event) => {
                setRemoteIdInput(event.target.value);
                if (!event.target.value) {
                  setRemoteId('');
                  setOffset(0);
                }
              }}
            />
            <button className="button button-secondary button-small" type="submit">
              Filtrar
            </button>
          </form>
          <input
            className="history-local-search"
            aria-label="Buscar en esta página"
            value={instanceFilter}
            placeholder="Buscar en esta página"
            onChange={(event) => setInstanceFilter(event.target.value)}
          />
          <FreshnessIndicator
            updatedAt={remote.dataUpdatedAt}
            fetching={remote.isFetching}
            label="historial"
          />
          <button
            className="icon-button"
            aria-label="Actualizar historial"
            title="Actualizar historial"
            type="button"
            disabled={!connectionId}
            onClick={() => void remote.refetch()}
          >
            <RefreshCw size={15} />
          </button>
        </div>
        {connectionId && remote.isPending ? (
          <p className="muted-copy">Cargando evidencia autorizada...</p>
        ) : null}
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
        <div className="remote-stream">
          <div className="remote-stream-heading" aria-hidden="true">
            <span>Hora · CST</span>
            <span>{kind === 'operations' ? 'Operación' : 'Evento'}</span>
            <span>Instancia</span>
            <span>Worker</span>
            <span>Estado</span>
            <span />
          </div>
          {remoteItems.map((item, index) => (
            <RemoteRecordCard
              key={String(
                (kind === 'events' ? item.event_id : item.operation_id) ?? item.id ?? index,
              )}
              kind={kind === 'operations' ? 'operation' : 'event'}
              item={item}
              onOpen={() =>
                setSelectedRecord({ kind: kind === 'operations' ? 'operation' : 'event', item })
              }
            />
          ))}
        </div>
        <Pagination
          page={remote.data?.page}
          count={remote.data?.items.length ?? 0}
          label="Páginas del historial"
          busy={remote.isFetching}
          onPage={setOffset}
        />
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
  onOpen,
}: {
  kind: RemoteRecordKind;
  item: Record<string, unknown>;
  onOpen: () => void;
}) {
  const timestamp = firstRemoteValue(item, [
    'occurred_at',
    'finished_at',
    'updated_at',
    'created_at',
  ]);
  const id = remoteText(item, [kind === 'operation' ? 'operation_id' : 'event_id']);
  return (
    <button className="remote-record-card remote-stream-row" type="button" onClick={onOpen}>
      <time>{formatRemoteDate(timestamp)}</time>
      <span className="remote-stream-name">
        <strong>
          {kind === 'event'
            ? humanize(firstRemoteValue(item, ['kind', 'code']))
            : operationTitle(item)}
        </strong>
        <small title={id}>{id}</small>
      </span>
      <span className="remote-stream-instance" title={remoteText(item, ['instance_id'])}>
        {remoteText(item, ['instance_name', 'vmid', 'instance_id'], '—')}
      </span>
      <span className="remote-stream-worker">{remoteText(item, ['worker_id', 'actor'], '—')}</span>
      <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
        {statusLabel(normalizedStatus(item))}
      </span>
      <ChevronRight size={15} aria-hidden="true" />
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
  const [eventOffset, setEventOffset] = useState(0);
  const linkedEvents = useEvents(connectionId, typeof operationId === 'string', {
    limit: 50,
    offset: eventOffset,
    sort: 'asc',
    operation_id: typeof operationId === 'string' ? operationId : undefined,
  });
  const steps = linkedEvents.data?.items ?? [];
  return (
    <DetailModal
      open
      title={
        selected.kind === 'event'
          ? humanize(firstRemoteValue(item, ['kind', 'code']))
          : operationTitle(item)
      }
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
        {selected.kind === 'event' && operationId ? (
          <DetailFact label="Operación" value={String(operationId)} />
        ) : null}
        {item.correlation_id ? (
          <DetailFact label="Correlación" value={String(item.correlation_id)} />
        ) : null}
        <DetailFact label="Estado original" value={remoteText(item, ['status'])} />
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
        {item.requested_by ? (
          <DetailFact label="Solicitado por" value={String(item.requested_by)} />
        ) : null}
      </div>
      {steps.length ? <OperationTimeline steps={steps} /> : null}
      {linkedEvents.isError ? (
        <EvidenceState
          title="Eventos correlacionados no disponibles"
          reason="Falló la consulta de eventos para esta operación."
          tone="warning"
        />
      ) : null}
      {typeof operationId === 'string' && linkedEvents.data && steps.length === 0 ? (
        <EvidenceState
          title="Sin eventos correlacionados en esta página"
          reason="IACP devolvió una página vacía."
        />
      ) : null}
      <Pagination
        page={linkedEvents.data?.page}
        count={steps.length}
        label="Páginas de eventos correlacionados"
        busy={linkedEvents.isFetching}
        onPage={setEventOffset}
      />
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
          <span
            className={`timeline-dot ${statusClass(normalizedStatus(step))}`}
            title={statusLabel(normalizedStatus(step))}
          >
            {statusClass(normalizedStatus(step)) === 'state-good' ? (
              <CheckCircle2 size={13} />
            ) : (
              <Activity size={13} />
            )}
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

function publishedObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function ServiceProvisioningTelemetry({ observation }: { observation: Record<string, unknown> }) {
  const services = publishedObject(observation.service_provisioning);
  if (Object.keys(services).length === 0) return null;
  const dns = publishedObject(services.dns_status_counts);
  const tls = publishedObject(services.tls_status_counts);
  const jobs = publishedObject(services.job_status_counts);
  const waiting = publishedObject(services.waiting_for_counts);
  const serviceWorkers = Array.isArray(services.workers)
    ? services.workers.map(publishedObject)
    : [];
  const traces = Array.isArray(services.recent) ? services.recent.map(publishedObject) : [];
  return (
    <section aria-label="Aprovisionamiento de aplicaciones">
      <div className="metric-strip">
        <TelemetryMetric
          label="DNS publicado"
          value={remoteText(dns, ['published'], 'No publicado')}
        />
        <TelemetryMetric
          label="DNS en cuarentena"
          value={remoteText(dns, ['quarantined'], 'No publicado')}
        />
        <TelemetryMetric
          label="TLS verificado"
          value={remoteText(tls, ['verified'], 'No publicado')}
        />
        <TelemetryMetric
          label="Jobs en cola"
          value={remoteText(jobs, ['queued'], 'No publicado')}
        />
        <TelemetryMetric
          label="Jobs en ejecución"
          value={remoteText(jobs, ['running'], 'No publicado')}
        />
        <TelemetryMetric
          label="Jobs bloqueados"
          value={remoteText(jobs, ['blocked'], 'No publicado')}
        />
        <TelemetryMetric
          label="Jobs inciertos"
          value={remoteText(jobs, ['uncertain'], 'No publicado')}
        />
        <TelemetryMetric
          label="Esperando suscripción"
          value={remoteText(waiting, ['subscription'], 'No publicado')}
        />
        <TelemetryMetric
          label="Esperando API Key"
          value={remoteText(waiting, ['api_key'], 'No publicado')}
        />
      </div>
      {serviceWorkers.length > 0 && (
        <details>
          <summary>Workers de aplicaciones</summary>
          {serviceWorkers.map((worker) => (
            <div className="detail-timeline-row" key={String(worker.worker_id)}>
              <Activity size={14} />
              <div>
                <strong>{remoteText(worker, ['worker_id'])}</strong>
                <span>{remoteText(worker, ['last_heartbeat'], 'Heartbeat no publicado')}</span>
              </div>
              <span>{remoteText(worker, ['status'])}</span>
            </div>
          ))}
        </details>
      )}
      {traces
        .filter((trace) => trace.is_agent === true)
        .map((trace) => {
          const id = trace.job_id ?? trace.service_id;
          const auth = publishedObject(trace.auth);
          const errorCode =
            typeof trace.error_code === 'string' && /^[A-Z0-9_.:-]{1,120}$/.test(trace.error_code)
              ? trace.error_code
              : null;
          return (
            <div className="detail-timeline-row" key={String(id)}>
              <Activity size={14} />
              <div>
                <strong>{remoteText(trace, ['application_id'], 'Agente')}</strong>
                <span>{remoteText(auth, ['provider'], 'Proveedor no publicado')}</span>
                <span>{remoteText(auth, ['model_id'], 'Modelo no publicado')}</span>
                <span>{remoteText(auth, ['mode'], 'Modalidad no publicada')}</span>
                <span>{remoteText(auth, ['status'], 'Autenticación no publicada')}</span>
                <span>{remoteText(trace, ['phase'], 'Fase no publicada')}</span>
                {errorCode && <span>{errorCode}</span>}
              </div>
              <span>{remoteText(trace, ['state'], 'Estado no publicado')}</span>
            </div>
          );
        })}
    </section>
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
        <div className="metric-strip">
          <TelemetryMetric
            label="Workers publicados"
            value={workers.data?.available ? String(workerItems.length) : 'No publicado'}
          />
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
        <ServiceProvisioningTelemetry observation={observation} />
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
    return (
      eventOperation != null &&
      history.some(
        (operation) => firstRemoteValue(operation, ['operation_id', 'id']) === eventOperation,
      )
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
        {item.node || item.worker_node ? (
          <DetailFact label="Nodo" value={remoteText(item, ['node', 'worker_node'])} />
        ) : null}
        {item.queue || item.queue_name ? (
          <DetailFact label="Cola" value={remoteText(item, ['queue', 'queue_name'])} />
        ) : null}
        <DetailFact label="Heartbeat" value={formatRemoteDate(item.last_heartbeat)} />
        <DetailFact
          label="Edad"
          value={
            typeof item.heartbeat_age_seconds === 'number'
              ? `${item.heartbeat_age_seconds.toFixed(1)} s`
              : 'Desconocida'
          }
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
          <strong>{history.length} registros de la página consultada</strong>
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
                <details className="worker-modal-execution" key={String(operationId ?? index)}>
                  <summary className="worker-modal-execution-heading">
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
                    <ChevronRight className="worker-history-chevron" size={14} />
                  </summary>
                  <div className="worker-modal-execution-meta">
                    <span>Inicio: {formatRemoteDate(record.created_at)}</span>
                    <span>
                      Fin:{' '}
                      {formatRemoteDate(firstRemoteValue(record, ['finished_at', 'updated_at']))}
                    </span>
                    <span>Pasos: {steps.length}</span>
                  </div>
                  {steps.length > 0 ? (
                    <OperationTimeline steps={newestFirst(steps).reverse()} />
                  ) : null}
                </details>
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
            {relatedEvents.map((event, index) => (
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
      description="Lectura por conector. Las acciones operativas requieren Administrador."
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
                  {draft.role === 'Administrador' ? (
                    <p className="muted-copy">
                      Acceso de administrador a los conectores del workspace.
                    </p>
                  ) : (
                    <GrantEditor
                      grants={draft.grants}
                      connections={connections.data ?? []}
                      onChange={(grants) =>
                        setDrafts((current) => ({ ...current, [user.id]: { ...draft, grants } }))
                      }
                    />
                  )}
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
                onChange={() => onChange(toggleReadGrant(grants, connection.id))}
              />{' '}
              Leer
            </label>
          </div>
        );
      })}
    </div>
  );
}

function toggleReadGrant(grants: ConnectionGrant[], connectionId: string) {
  const current = grants.find((grant) => grant.connectionId === connectionId);
  const others = grants.filter((grant) => grant.connectionId !== connectionId);
  return current?.canRead
    ? others
    : [...others, { connectionId, canRead: true, canOperate: false }];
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

  const selected =
    connections.data?.find((connection) => connection.id === selectedId) ??
    connections.data?.[0] ??
    null;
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
                    selected?.id === connection.id ? 'connector-row-selected' : '',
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
