import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  ArrowDownUp,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleOff,
  Cpu,
  Filter,
  KeyRound,
  LockKeyhole,
  MonitorCog,
  Network,
  Power,
  PlugZap,
  PowerOff,
  RefreshCw,
  Server,
  Settings2,
  Trash2,
  UserRoundPlus,
  Layers3,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from '@tanstack/react-router';
import { GlassSurface } from '@iacoc/ui';
import { ApiError, apiClient, type ServiceCreateInput } from '@iacoc/api-client';
import { applicationProvisioningImages, isProvisionableApplicationId } from '@iacoc/contracts';
import type {
  Connection,
  ConnectionGrant,
  ConnectionKind,
  Density,
  FontScale,
  AgentReauthentication,
  InstanceProvisionRequest,
  ResourceGrant,
  Role,
  Theme,
  User,
} from '@iacoc/contracts';
import {
  clearSessionScopedQueryState,
  useConnections,
  useApplications,
  useEvents,
  useEnvironments,
  useIncidents,
  useImages,
  useInstance,
  useInstanceDetail,
  useInstanceNetwork,
  useInstancePower,
  useInstances,
  useOperation,
  useInstanceEvidence,
  useServiceDetail,
  useServiceProvisioning,
  useServiceJob,
  useOperations,
  useOverviewSourceSnapshots,
  useNetworkProfiles,
  useOverview,
  usePlans,
  useProvisioning,
  useTestCampaignTracks,
  useSession,
  useServiceInstances,
  useServiceWorkers,
  useSettings,
  useUsers,
  useWorkers,
} from './query';
import type { OverviewSourceSnapshot } from './query';
import {
  DetailFact,
  DetailModal,
  EvidenceState,
  FreshnessIndicator,
  LoginRequired,
  PageFrame,
  Pagination,
  UnavailableState,
} from './components';
import { DomainAvailabilityCheck, ServiceDomainsPanel } from './domains';
import { formatRemoteDate } from './format';
export { ApiExplorerPage } from './api-explorer';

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
      clearSessionScopedQueryState(queryClient);
      await queryClient.fetchQuery({
        queryKey: ['session'],
        queryFn: () => apiClient.session(),
        staleTime: 30_000,
      });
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
  const queryClient = useQueryClient();
  const overview = useOverview(Boolean(session.data?.authenticated));
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [refreshKey, setRefreshKey] = useState('');
  const [selectedActivity, setSelectedActivity] = useState<{
    selected: SelectedRemoteRecord;
    connectionId: string;
    source: string;
  } | null>(null);
  const snapshots = useOverviewSourceSnapshots(
    connections.data ?? [],
    Boolean(session.data?.authenticated),
    refreshKey,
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
      onRefresh={() => {
        setRefreshKey(String(Date.now()));
        return queryClient.invalidateQueries({
          type: 'active',
          predicate: (query) => query.queryKey[0] !== 'overview-snapshot',
        });
      }}
    >
      <div className="overview-dashboard">
        <GlassSurface className="overview-hero">
          <div className="hero-copy">
            <div className="overview-kicker">
              <span className="eyebrow">CENTRO DE MANDO</span>
              <FreshnessIndicator
                updatedAt={overview.dataUpdatedAt}
                fetching={overview.isFetching || connections.isFetching}
                label="workspace"
              />
            </div>
            <h2>{connected ? 'Workspace conectado' : 'Workspace desconectado'}</h2>
            <p>
              {operationalData?.message ??
                'Cargando el alcance autorizado y las primeras observaciones publicadas.'}
            </p>
          </div>
          <div
            className={['overview-status-inline', connected ? 'overview-status-live' : ''].join(
              ' ',
            )}
          >
            {connected ? <CheckCircle2 size={28} /> : <CircleOff size={28} />}
            <div>
              <strong>
                {connected ? `${activeConnections.length} fuentes activas` : 'Sin alcance remoto'}
              </strong>
              <span>{connected ? 'Lectura autorizada' : 'Conecta una fuente para observarla'}</span>
            </div>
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
            label="Instancias activas / listas"
            value={overviewOperationalCount(snapshots, connections.isPending)}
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
              <h3>Salud por fuente IACP</h3>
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
          <OverviewActivity
            snapshots={snapshots}
            onOpen={(item, kind, snapshot) =>
              setSelectedActivity({
                selected: { item, kind },
                connectionId: snapshot.connection.id,
                source: snapshot.connection.name,
              })
            }
          />
        </GlassSurface>
      </div>
      {selectedActivity ? (
        <RemoteRecordModal
          selected={selectedActivity.selected}
          connectionId={selectedActivity.connectionId}
          source={selectedActivity.source}
          onClose={() => setSelectedActivity(null)}
        />
      ) : null}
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
  if (resource === 'incidents') {
    const count = snapshots.reduce((total, snapshot) => {
      const data = snapshot.incidents.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return total;
      const summary = (data as { summary?: unknown }).summary;
      if (!summary || typeof summary !== 'object' || Array.isArray(summary)) return total;
      const publishedTotal = (summary as { total?: unknown }).total;
      return total + (typeof publishedTotal === 'number' ? publishedTotal : 0);
    }, 0);
    return String(count);
  }
  const items = snapshots.flatMap((snapshot) => resourceItems(snapshot[resource]));
  if (resource === 'workers' && items.length === 0) return 'No publicado';
  return String(items.length);
}

function isOperationalInstance(item: Record<string, unknown>): boolean {
  const status = normalizedStatus(item).trim().toLowerCase();
  if (
    [
      'deleted',
      'deleting',
      'failed',
      'uncertain',
      'stale',
      'pending',
      'queued',
      'provisioning',
      'stopped',
    ].includes(status)
  ) {
    return false;
  }
  if (['ready', 'active', 'running'].includes(status)) return true;
  const power = String(firstRemoteValue(item, ['power_state', 'power']) ?? '')
    .trim()
    .toLowerCase();
  return ['running', 'on', 'powered_on'].includes(power);
}

function overviewOperationalCount(
  snapshots: OverviewSourceSnapshot[],
  connectionsPending: boolean,
): string {
  if (snapshots.length === 0) return connectionsPending ? '…' : '0';
  const queries = snapshots.map((snapshot) => snapshot.instances);
  if (queries.some((query) => query.isPending && !query.data)) return '…';
  if (queries.some((query) => query.isError && !query.data)) return 'No disponible';
  return String(
    snapshots.flatMap((snapshot) => resourceItems(snapshot.instances)).filter(isOperationalInstance)
      .length,
  );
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
            {connection.kind === 'controlplane' ? 'PROD' : 'DEV'}
          </span>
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
        <EvidenceRow label="Activas / listas" value={overviewOperationalCount([snapshot], false)} />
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

function OverviewActivity({
  snapshots,
  onOpen,
}: {
  snapshots: OverviewSourceSnapshot[];
  onOpen: (
    item: Record<string, unknown>,
    kind: RemoteRecordKind,
    snapshot: OverviewSourceSnapshot,
  ) => void;
}) {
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
        <button
          className="overview-activity-row overview-activity-button"
          type="button"
          key={`${snapshot.connection.id}-${kind}-${String((kind === 'event' ? item.event_id : item.operation_id) ?? index)}`}
          onClick={() => onOpen(item, kind === 'operation' ? 'operation' : 'event', snapshot)}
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
        </button>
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

const ACTIVE_CONNECTION_STORAGE_KEY = 'iacoc-v2-active-connection';

function storedActiveConnectionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_CONNECTION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function useActiveConnectionId(connections: Connection[] | undefined) {
  const [connectionId, setConnectionIdState] = useState<string | null>(storedActiveConnectionId);
  const setConnectionId = (value: string) => {
    setConnectionIdState(value);
    try {
      window.localStorage.setItem(ACTIVE_CONNECTION_STORAGE_KEY, value);
    } catch {
      // localStorage can be unavailable in hardened/private browsing modes.
    }
  };
  useEffect(() => {
    if (!connections) return;
    const active = connections.filter((connection) => connection.active);
    const selected = active.some((connection) => connection.id === connectionId)
      ? connectionId
      : (active.find((connection) => connection.id === storedActiveConnectionId())?.id ??
        active[0]?.id ??
        null);
    if (selected !== connectionId) setConnectionIdState(selected);
    if (selected) {
      try {
        window.localStorage.setItem(ACTIVE_CONNECTION_STORAGE_KEY, selected);
      } catch {
        // localStorage is a convenience; the server remains the source of truth.
      }
    }
  }, [connectionId, connections]);
  return [connectionId, setConnectionId] as const;
}

type CatalogField = Record<string, unknown> & { path: string; label?: string; type?: string };

function catalogFields(application: Record<string, unknown> | undefined, groupId: string) {
  const ui = application?.ui_schema;
  if (!ui || typeof ui !== 'object' || Array.isArray(ui)) return [] as CatalogField[];
  const groups = (ui as Record<string, unknown>).groups;
  if (!Array.isArray(groups)) return [] as CatalogField[];
  const group = groups.find(
    (item) => item && typeof item === 'object' && (item as Record<string, unknown>).id === groupId,
  ) as Record<string, unknown> | undefined;
  return Array.isArray(group?.fields)
    ? (group.fields.filter(
        (field): field is CatalogField =>
          Boolean(field) &&
          typeof field === 'object' &&
          typeof (field as Record<string, unknown>).path === 'string',
      ) as CatalogField[])
    : [];
}

function stringOptions(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function setPayloadPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let current = target;
  for (const part of parts.slice(0, -1)) {
    const existing = current[part];
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) current[part] = {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts.at(-1) as string] = value;
}

function shellQuote(value: string) {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

const SERVICE_CREATE_INTENT_KEY = 'iacoc-v2-service-create-intent';

function publicIntentValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(publicIntentValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(
        ([key]) => !/(password|token|secret|api[_-]?key|credential|ssh_public_keys)/i.test(key),
      )
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, publicIntentValue(nested)]),
  );
}

function getServiceCreateIdempotencyKey(connectionId: string, payload: unknown) {
  const fingerprint = JSON.stringify({ connectionId, payload: publicIntentValue(payload) });
  if (typeof window !== 'undefined') {
    try {
      const stored = JSON.parse(
        window.sessionStorage.getItem(SERVICE_CREATE_INTENT_KEY) ?? 'null',
      ) as { connectionId?: string; fingerprint?: string; key?: string } | null;
      if (
        stored?.connectionId === connectionId &&
        stored.fingerprint === fingerprint &&
        typeof stored.key === 'string' &&
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(stored.key)
      )
        return stored.key;
      const key = globalThis.crypto.randomUUID();
      window.sessionStorage.setItem(
        SERVICE_CREATE_INTENT_KEY,
        JSON.stringify({ connectionId, fingerprint, key }),
      );
      return key;
    } catch {
      return globalThis.crypto.randomUUID();
    }
  }
  return globalThis.crypto.randomUUID();
}

function clearServiceCreateIdempotencyKey(key: string) {
  if (typeof window === 'undefined') return;
  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(SERVICE_CREATE_INTENT_KEY) ?? 'null',
    ) as { key?: string } | null;
    if (stored?.key === key) window.sessionStorage.removeItem(SERVICE_CREATE_INTENT_KEY);
  } catch {
    window.sessionStorage.removeItem(SERVICE_CREATE_INTENT_KEY);
  }
}

function catalogFieldIsVisible(field: CatalogField, values: Record<string, unknown>) {
  const conditions = field.visible_if;
  if (!conditions || typeof conditions !== 'object' || Array.isArray(conditions)) return true;
  return Object.entries(conditions as Record<string, unknown>).every(([path, expected]) => {
    const channelCondition = path.match(/^(.*)\[\]\.id$/);
    if (channelCondition) {
      const channels = values[channelCondition[1] ?? ''];
      return (
        Array.isArray(channels) &&
        channels.some(
          (channel) =>
            channel &&
            typeof channel === 'object' &&
            (channel as Record<string, unknown>).id === expected,
        )
      );
    }
    return values[path] === expected;
  });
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

function relatedInstanceForRecord(
  record: Record<string, unknown>,
  instances: Record<string, unknown>[],
): Record<string, unknown> | null {
  const instanceId = firstRemoteValue(record, ['instance_id', 'instanceId']);
  if (instanceId !== null) {
    const byId = instances.find(
      (instance) =>
        String(firstRemoteValue(instance, ['instance_id', 'instanceId', 'id'])) ===
        String(instanceId),
    );
    if (byId) return byId;
  }
  const instanceName = firstRemoteValue(record, ['instance_name', 'instance']);
  if (instanceName !== null) {
    return (
      instances.find(
        (instance) =>
          String(firstRemoteValue(instance, ['name', 'instance_name'])) === String(instanceName),
      ) ?? null
    );
  }
  return null;
}

function mergeRemoteRecord(
  record: Record<string, unknown>,
  instance: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!instance) return record;
  const merged = { ...record };
  const fallbacks: Array<[string, string[]]> = [
    ['instance_id', ['instance_id', 'instanceId', 'id']],
    ['instance_name', ['name', 'instance_name']],
    ['vmid', ['vmid']],
    ['node', ['node', 'target_node']],
    ['plan_id', ['plan_id']],
    ['image_id', ['image_id', 'image']],
  ];
  for (const [target, keys] of fallbacks) {
    if (firstRemoteValue(merged, [target]) !== null) continue;
    const value = firstRemoteValue(instance, keys);
    if (value !== null) merged[target] = value;
  }
  return merged;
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

function networkEvidenceSources(item: Record<string, unknown>): Record<string, unknown>[] {
  const sources = [item];
  for (const key of [
    'network_observation',
    'network_allocation',
    'network',
    'result',
    'spec',
    'resources',
  ]) {
    const value = item[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      sources.push(value as Record<string, unknown>);
    }
  }
  return sources;
}

function remoteNetworkText(
  item: Record<string, unknown>,
  keys: string[],
  fallback = 'No publicado',
): string {
  for (const source of networkEvidenceSources(item)) {
    const value = firstRemoteValue(source, keys);
    if (Array.isArray(value) && value.length === 0) continue;
    if (value !== null) return Array.isArray(value) ? value.join(', ') : String(value);
  }
  return fallback;
}

function remoteIpAddresses(item: Record<string, unknown>): string[] {
  const addresses: string[] = [];
  for (const source of networkEvidenceSources(item)) {
    for (const key of [
      'ip_addresses',
      'observed_ipv4',
      'current_ip_addresses',
      'ips',
      'ip',
      'addresses',
      'address',
    ]) {
      const value = source[key];
      if (Array.isArray(value)) {
        for (const address of value) {
          if (typeof address === 'string' && address && !addresses.includes(address)) {
            addresses.push(address);
          }
        }
      } else if (typeof value === 'string' && value && !addresses.includes(value)) {
        addresses.push(value);
      }
    }
  }
  return addresses;
}

function networkConflictAddresses(items: Record<string, unknown>[]): Set<string> {
  const owners = new Map<string, Set<string>>();
  for (const item of items) {
    if (
      String(firstRemoteValue(item, ['status', 'normalized_status']) ?? '').toLowerCase() ===
      'deleted'
    )
      continue;
    const instanceId = String(item.instance_id ?? item.id ?? item.name ?? 'unknown-instance');
    for (const address of remoteIpAddresses(item)) {
      const addressOwners = owners.get(address) ?? new Set<string>();
      addressOwners.add(instanceId);
      owners.set(address, addressOwners);
    }
  }
  return new Set(
    [...owners.entries()]
      .filter(([, addressOwners]) => addressOwners.size > 1)
      .map(([address]) => address),
  );
}

function IpAddressList({
  item,
  fallback = 'No publicado',
  conflictAddresses = new Set<string>(),
}: {
  item: Record<string, unknown>;
  fallback?: string;
  conflictAddresses?: Set<string>;
}) {
  const addresses = remoteIpAddresses(item);
  if (addresses.length === 0) return <span>{fallback}</span>;
  return (
    <span className="ip-list">
      {addresses.map((address) => (
        <span
          className={['ip-line', conflictAddresses.has(address) ? 'ip-line-conflict' : ''].join(
            ' ',
          )}
          key={address}
          title={
            conflictAddresses.has(address) ? 'IP publicada también en otra instancia' : undefined
          }
        >
          {address}
          {conflictAddresses.has(address) ? <small> conflicto</small> : null}
        </span>
      ))}
    </span>
  );
}

function isAssignableInstance(item: Record<string, unknown>): boolean {
  const status = String(
    firstRemoteValue(item, ['normalized_status', 'status']) ?? '',
  ).toLowerCase();
  return !['deleted', 'deleting', 'failed', 'uncertain'].includes(status);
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
  const state = String(value ?? '').toLowerCase();
  if (['running', 'on', 'powered_on'].includes(state)) return 'Encendida';
  if (['stopped', 'off', 'powered_off'].includes(state)) return 'Apagada';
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
      reason="Activa y confirma al menos una conexión IACP desde Connectors."
    />
  );
}

export function InstancesPage() {
  const queryClient = useQueryClient();
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [status, setStatus] = useState('ready');
  const [name, setName] = useState('');
  const [offset, setOffset] = useState(0);
  const [serviceOffset, setServiceOffset] = useState(0);
  const [instanceActionId, setInstanceActionId] = useState<string | null>(null);
  const [instanceActionMessage, setInstanceActionMessage] = useState<string | null>(null);
  const [instanceActionError, setInstanceActionError] = useState<string | null>(null);
  const [selectedInstance, setSelectedInstance] = useState<Record<string, unknown> | null>(null);
  // Apagadas incluye las fallidas que el inventario por defecto de IACP omite.
  const query = {
    limit: 25,
    offset,
    include_network: true,
    include_deleted: status === 'deleted' || status === 'all' || status === 'stopped',
    ...(status === 'active' || status === 'all'
      ? { status: 'all' }
      : status === 'stopped' || status === 'ready'
        ? {}
        : { status }),
    ...(name.trim() ? { name: name.trim() } : {}),
  };
  useEffect(() => {
    setOffset(0);
    setSelectedInstance(null);
  }, [connectionId, status, name]);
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
  const canOperate = session.data?.user?.role === 'Administrador';
  const csrfToken = session.data?.csrfToken;
  async function instanceAction(
    action: 'start' | 'shutdown' | 'reboot' | 'delete',
    item: Record<string, unknown>,
  ) {
    if (!connectionId || !csrfToken || !canOperate) return;
    const instanceId = String(item.instance_id ?? item.id ?? '');
    const instanceName = String(item.name ?? item.instance_name ?? instanceId);
    const powerState = String(item.power_state ?? item.power ?? '').toLowerCase();
    if (!instanceId) return;
    // Sin VMID publicado no hay energía que confirmar; IACP valida el retiro.
    const withoutVmid = String(item.vmid ?? '').trim() === '';
    if (action === 'delete' && powerState !== 'stopped' && !withoutVmid) {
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
        ? withoutVmid
          ? `“${instanceName}” (${instanceId}) no tiene VMID publicado ni operación activa. ¿Solicitas a IACP retirarlo? La API validará si la solicitud es segura.`
          : `¿Eliminar “${instanceName}” (${instanceId}) de forma permanente?`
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
          queryKey: ['instance-power', connectionId, instanceId],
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
    (instances.data?.items ?? []).filter((item) => {
      const remoteStatus = normalizedStatus(item).toLowerCase();
      const powerState = String(
        firstRemoteValue(item, ['power_state', 'power']) ?? '',
      ).toLowerCase();
      if (status === 'active') return remoteStatus !== 'deleted';
      if (status === 'all') return true;
      if (status === 'deleted') return remoteStatus === 'deleted';
      if (status === 'stopped') {
        return remoteStatus !== 'deleted' && powerState === 'stopped';
      }
      if (status === 'ready') {
        return isOperationalInstance(item);
      }
      return true;
    }) ?? [];
  const conflictAddresses = networkConflictAddresses(visibleInstances);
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
      onRefresh={() => {
        setOffset(0);
        setSelectedInstance(null);
        return queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
      }}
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
              <option value="ready">Activas / listas</option>
              <option value="active">Todas no eliminadas</option>
              <option value="all">Todo el historial</option>
              <option value="deleted">Eliminadas</option>
              <option value="stopped">Apagada / lista</option>
              <option value="pending">Pendiente</option>
              <option value="provisioning">Aprovisionando</option>
              <option value="failed">Fallida</option>
              <option value="uncertain">Incierta</option>
              <option value="deleting">Eliminando</option>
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
                className="data-table-row instance-grid instance-row-button"
                role="row"
                key={String(item.instance_id ?? index)}
                onClick={() => setSelectedInstance(item)}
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
                {Array.isArray(item.ip_addresses) && item.ip_addresses.length > 0 ? (
                  <span className="value-cell ip-cell">
                    <IpAddressList item={item} conflictAddresses={conflictAddresses} />
                  </span>
                ) : (
                  <InstanceIpCell item={item} connectionId={connectionId} />
                )}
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
          canOperate={canOperate}
          networkConflictAddresses={conflictAddresses}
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
  networkConflictAddresses = new Set<string>(),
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
  networkConflictAddresses?: Set<string>;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const instanceId = String(item.instance_id ?? item.id ?? '');
  const detail = useInstance(connectionId, instanceId, true, true);
  const power = useInstancePower(connectionId, instanceId, item.status !== 'deleted');
  const networkEvidence = useInstanceNetwork(connectionId, instanceId, item.status !== 'deleted');
  const plans = usePlans(connectionId, Boolean(instanceId));
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const workers = useWorkers(connectionId, Boolean(connectionId));
  const [operationOffset, setOperationOffset] = useState(0);
  const operations = useOperations(connectionId, Boolean(connectionId), {
    instance_id: instanceId,
    limit: 100,
    offset: operationOffset,
  });
  const current = detail.data?.item ?? item;
  const publishedPlan = plans.data?.items.find(
    (plan) => String(plan.plan_id ?? plan.id ?? '') === String(current.plan_id ?? ''),
  );
  const spec = { ...record(publishedPlan), ...record(current.spec) };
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
  const operationPending = (operations.data?.items ?? []).some((candidate) => {
    const candidateId = firstRemoteValue(candidate, ['instance_id', 'instanceId']);
    return (
      (!candidateId || String(candidateId) === instanceId) &&
      ['queued', 'running'].includes(normalizedStatus(candidate).toLowerCase())
    );
  });
  const actionsDisabled =
    actionPending || Boolean(busyAction) || operationInProgress || operationPending || powerBlocked;
  const withoutVmid = String(current.vmid ?? '').trim() === '';
  const canRequestDelete = actualPower === 'stopped' || withoutVmid;
  // Un registro sin VMID puede retirarse aunque siga publicado como pendiente.
  const deleteDisabled =
    !canRequestDelete ||
    actionPending ||
    Boolean(busyAction) ||
    powerBlocked ||
    (!withoutVmid && operationInProgress);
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
  async function runDetailAction(label: string, done: string, action: () => Promise<unknown>) {
    setBusyAction(label);
    setMessage(null);
    setError(null);
    try {
      await action();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
      ]);
      setMessage(done);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : `No fue posible ${label.toLowerCase()}.`,
      );
    } finally {
      setBusyAction(null);
    }
  }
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
              className="button button-small"
              disabled={Boolean(busyAction)}
              onClick={() =>
                void runDetailAction(
                  'Consultar red',
                  'Red consultada desde IACP. La evidencia publicada se conserva en el detalle.',
                  async () => {
                    const result = await networkEvidence.refetch();
                    if (result.error) throw result.error;
                  },
                )
              }
            >
              <Network size={14} /> Consultar red
            </button>
            <button
              type="button"
              className="button button-small"
              disabled={actionsDisabled}
              onClick={() =>
                void runDetailAction(
                  'Sincronizar estado',
                  'Sincronizar estado enviada a IACP. El estado se actualizará con la próxima evidencia.',
                  () =>
                    apiClient.reconcileInstance(
                      String(connectionId),
                      instanceId,
                      session.data?.csrfToken ?? '',
                    ),
                )
              }
            >
              <RefreshCw size={14} /> Sincronizar
            </button>
            <button
              type="button"
              className="button button-small"
              disabled={actionsDisabled || Boolean(busyAction)}
              onClick={() => {
                if (
                  !window.confirm(
                    `¿Solicitar a IACP reconciliar DNS para ${remoteText(current, ['name', 'instance_name'], 'esta instancia')}?`,
                  )
                )
                  return;
                void runDetailAction(
                  'Reconciliar DNS',
                  'Reconciliación DNS solicitada a IACP. El resultado aparecerá cuando la API publique evidencia.',
                  () =>
                    apiClient.reconcileInstanceDns(
                      String(connectionId),
                      instanceId,
                      session.data?.csrfToken ?? '',
                    ),
                );
              }}
            >
              <RefreshCw size={14} /> Reconciliar DNS
            </button>
            {!operationPending ? (
              <button
                type="button"
                className="button button-small button-danger"
                disabled={deleteDisabled}
                onClick={() => void onAction('delete', target)}
              >
                <Trash2 size={14} /> Eliminar instancia
              </button>
            ) : null}
          </div>
          {powerBlocked ? (
            <p className="muted-copy">
              {remoteText(
                power.data?.item ?? {},
                ['blocked_reason'],
                'IACP no permite acciones sobre esta instancia.',
              )}
            </p>
          ) : operationPending ? (
            <p className="muted-copy">
              IACP tiene una operación en curso; los controles de energía y eliminación se
              habilitarán cuando publique su resultado.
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
          {power.isError ? (
            <p className="muted-copy">
              No se pudo confirmar la energía; los retiros sin VMID quedan sujetos a validación de
              IACP.
            </p>
          ) : null}
          {message ? (
            <p className="form-success" role="status">
              {message}
            </p>
          ) : null}
          {error ? (
            <p className="form-error" role="alert">
              {error}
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
              ipList.length ? (
                <IpAddressList
                  item={{ ip_addresses: ipList }}
                  conflictAddresses={networkConflictAddresses}
                />
              ) : networkEvidence.isError ? (
                'No disponible'
              ) : (
                'Sin IP observada'
              )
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
  const environments = useEnvironments(connectionId, Boolean(session.data?.authenticated));
  const plans = usePlans(connectionId, Boolean(session.data?.authenticated));
  const images = useImages(connectionId, Boolean(session.data?.authenticated));
  const networkProfiles = useNetworkProfiles(connectionId, Boolean(session.data?.authenticated));
  const provisioning = useProvisioning(connectionId, Boolean(session.data?.authenticated));
  const testCampaignTracks = useTestCampaignTracks(
    connectionId,
    Boolean(session.data?.authenticated),
  );
  const queryClient = useQueryClient();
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
    startOnCreate: boolean;
    customerId: string;
    customerTag: string;
    orderId: string;
    productId: string;
    testCampaignRunId: string;
  }>({
    defaultValues: {
      startOnCreate: true,
      planId: '',
      imageId: '',
      networkProfile: 'lab_dhcp',
      rootPassword: '',
      sshPublicKey: '',
      testCampaignRunId: '',
    },
  });
  const canOperate = session.data?.user?.role === 'Administrador';
  const csrfToken = session.data?.csrfToken;
  const selectedPlanId = watch('planId');
  const selectedImageId = watch('imageId');
  const selectedNetworkProfile = watch('networkProfile');
  const labEnvironment = environments.data?.environments.find((item) => item.environment === 'lab');
  useEffect(() => {
    setValue('testCampaignRunId', '');
  }, [connectionId, setValue]);
  const availablePlans = useMemo(
    () =>
      (plans.data?.items ?? []).filter(
        (plan) => plan.enabled !== false && plan.authorized !== false,
      ),
    [plans.data],
  );
  const availableImages = useMemo(
    () =>
      (images.data?.items ?? []).filter((image) => {
        if (image.enabled === false || image.authorized === false) return false;
        const compatiblePlans = stringOptions(image.compatible_plans);
        return (
          !selectedPlanId || !compatiblePlans.length || compatiblePlans.includes(selectedPlanId)
        );
      }),
    [images.data, selectedPlanId],
  );

  useEffect(() => {
    if (availableImages.some((image) => String(image.image_id ?? '') === selectedImageId)) return;
    setValue('imageId', String(availableImages[0]?.image_id ?? ''), {
      shouldDirty: false,
      shouldValidate: true,
    });
  }, [availableImages, selectedImageId, setValue]);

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
    startOnCreate: boolean;
    customerId: string;
    customerTag: string;
    orderId: string;
    productId: string;
    testCampaignRunId: string;
  }) {
    if (!connectionId || !csrfToken || !labEnvironment) return;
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
        startOnCreate: values.startOnCreate,
        ...(values.testCampaignRunId ? { testCampaignRunId: values.testCampaignRunId } : {}),
        accessMode: 'managed-ssh',
        // Una llave por línea.
        access: {
          sshPublicKeys: values.sshPublicKey
            .split(/\r?\n/)
            .map((key) => key.trim())
            .filter(Boolean),
        },
        commercialContext:
          values.customerId || values.customerTag || values.orderId || values.productId
            ? {
                ...(values.customerId ? { customerId: values.customerId } : {}),
                ...(values.customerTag ? { customerTag: values.customerTag } : {}),
                ...(values.orderId ? { orderId: values.orderId } : {}),
                ...(values.productId ? { productId: values.productId } : {}),
              }
            : undefined,
      };
      const response = await apiClient.provisionInstance(input, csrfToken);
      setResult(response);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['events', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['provisioning', connectionId] }),
      ]);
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
              Entorno publicado por IACP
              <select value={String(labEnvironment?.environment ?? '')} disabled required>
                {!environments.data?.environments.length ? (
                  <option value="">Entorno no publicado</option>
                ) : null}
                {(environments.data?.environments ?? []).map((environment) => (
                  <option
                    key={String(environment.environment)}
                    value={String(environment.environment)}
                    disabled={environment.environment !== 'lab'}
                  >
                    {remoteText(environment, ['label', 'environment'])}
                    {environment.environment !== 'lab' ? ' · no habilitado por este cliente' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Plan publicado
              <select {...register('planId', { required: true })} required>
                <option value="">Selecciona un plan</option>
                {availablePlans.map((plan, index) => (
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
                <option value="">
                  {selectedPlanId && availableImages.length === 0
                    ? 'Sin imagen autorizada compatible con este plan'
                    : 'Selecciona una imagen'}
                </option>
                {availableImages.map((image, index) => (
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
            <label>
              Campaña de prueba IACP (opcional)
              <select {...register('testCampaignRunId')}>
                <option value="">Sin asociación de campaña</option>
                {(testCampaignTracks.data?.items ?? [])
                  .filter((campaign) => campaign.submissionStatus === 'accepted')
                  .map((campaign) => (
                    <option key={campaign.runId} value={campaign.runId}>
                      {campaign.runId} · {campaign.lastAction}
                    </option>
                  ))}
              </select>
              <small>
                Solo aparecen campañas aceptadas por IACP desde este conector. La instancia se
                asocia con el encabezado publicado de campaña.
              </small>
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
            <label className="setting-toggle">
              <input type="checkbox" {...register('startOnCreate')} />
              <span>
                <strong>Encender al terminar el aprovisionamiento</strong>
                <small>
                  La solicitud se envía a IACP; el estado final se observa en Instances.
                </small>
              </span>
            </label>
            <details className="advanced-form-section">
              <summary>
                <KeyRound size={15} /> Contexto comercial opcional
              </summary>
              <p className="muted-copy">Solo se envía cuando los cuatro campos están completos.</p>
              <div className="form-grid-two">
                <label>
                  Customer ID
                  <input {...register('customerId')} placeholder="customer-001" />
                </label>
                <label>
                  Customer tag
                  <input {...register('customerTag')} placeholder="laboratorio" />
                </label>
                <label>
                  Order ID
                  <input {...register('orderId')} placeholder="ORD-1001" />
                </label>
                <label>
                  Product ID
                  <input {...register('productId')} placeholder="KVM-2" />
                </label>
              </div>
            </details>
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
                !labEnvironment ||
                !canOperate ||
                !availablePlans.length ||
                !availableImages.length ||
                !availableImages.some(
                  (image) => String(image.image_id ?? '') === selectedImageId,
                ) ||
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
          {provisioning.data?.items.length ? (
            <div className="result-block provisioning-history">
              <strong>Solicitudes recientes</strong>
              {provisioning.data.items.slice(0, 8).map((item) => (
                <div className="provisioning-history-row" key={item.id}>
                  <span>
                    <strong>{item.requestedName ?? 'Instancia solicitada'}</strong>
                    <small>
                      {item.instanceId ?? 'ID pendiente'} ·{' '}
                      {item.operationId ?? 'operación pendiente'}
                    </small>
                  </span>
                  <span className={['state-chip', statusClass(item.status)].join(' ')}>
                    {statusLabel(item.status)}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {plans.data ? (
            <p className="muted-copy">{plans.data.items.length} planes publicados por IACP.</p>
          ) : null}
          {images.data ? (
            <p className="muted-copy">
              {images.data.items.length} imágenes publicadas por la fuente.
            </p>
          ) : null}
          {result ? (
            <p className="form-success" role="status">
              Solicitud enviada a IACP. Sigue su avance en Operations.
            </p>
          ) : null}
          {result ? <pre className="result-block">{JSON.stringify(result, null, 2)}</pre> : null}
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

export function ApplicationsPage({
  agentOnly = false,
  crmSimulator = false,
}: { agentOnly?: boolean; crmSimulator?: boolean } = {}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const availableConnections = crmSimulator
    ? (connections.data ?? []).filter((connection) => connection.kind === 'controlplane-v2')
    : connections.data;
  const [activeConnectionId, setConnectionId] = useActiveConnectionId(availableConnections);
  const connectionId = crmSimulator
    ? availableConnections?.some((connection) => connection.id === activeConnectionId)
      ? activeConnectionId
      : null
    : activeConnectionId;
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
  const environments = useEnvironments(connectionId, Boolean(session.data?.authenticated));
  const images = useImages(connectionId, Boolean(session.data?.authenticated));
  const networkProfiles = useNetworkProfiles(connectionId, Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';
  const [applicationId, setApplicationId] = useState('');
  const [name, setName] = useState('');
  const [planId, setPlanId] = useState('');
  const [networkProfile, setNetworkProfile] = useState('');
  const [rootPassword, setRootPassword] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [domain, setDomain] = useState('');
  const [accessMode, setAccessMode] = useState<'domain' | 'ip'>('domain');
  const [catalogValues, setCatalogValues] = useState<Record<string, unknown>>({});
  const [activeIdempotencyKey, setActiveIdempotencyKey] = useState('');
  const [imageId, setImageId] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<Record<string, unknown> | null>(null);
  const selectedApplication = applications.data?.items.find(
    (item) => item.application_id === applicationId,
  );
  const serviceEnvironment = environments.data?.environments.find(
    (item) => item.environment === 'lab',
  );
  const supportedImages = applicationProvisioningImages(selectedApplication);
  const availablePlans = (plans.data?.items ?? []).filter((plan) => {
    const supportedPlans = stringOptions(selectedApplication?.plans);
    return !supportedPlans.length || supportedPlans.includes(String(plan.plan_id));
  });
  const availableNetworkProfiles = useMemo(() => {
    const supportedProfiles = stringOptions(selectedApplication?.network_profiles);
    return (networkProfiles.data?.items ?? []).filter(
      (profile) =>
        profile.enabled !== false &&
        (!supportedProfiles.length || supportedProfiles.includes(String(profile.profile_id))),
    );
  }, [networkProfiles.data, selectedApplication]);
  const selectedPlan = availablePlans.find((plan) => plan.plan_id === planId);
  const availableImages = (images.data?.items ?? []).filter((image) => {
    const compatiblePlans = stringOptions(image.compatible_plans);
    return (
      supportedImages.includes(String(image.image_id)) &&
      image.authorized !== false &&
      (!compatiblePlans.length || !planId || compatiblePlans.includes(planId))
    );
  });
  const selectedImage =
    availableImages.find((image) => image.image_id === imageId) ?? availableImages[0];
  const availableModes = Array.isArray(selectedApplication?.access_modes)
    ? selectedApplication.access_modes.filter(
        (mode): mode is 'domain' | 'ip' => mode === 'domain' || mode === 'ip',
      )
    : [];
  const selectedMode = availableModes.includes(accessMode) ? accessMode : availableModes[0];
  const applicationFields = catalogFields(selectedApplication, 'application');
  const publicationFields = catalogFields(selectedApplication, 'publication');
  const needsDomain = selectedMode === 'domain' && publicationFields.length === 0;
  const selectedProfile = availableNetworkProfiles.find(
    (profile) => profile.profile_id === networkProfile,
  );
  const visibleCatalogFields = [
    ...applicationFields,
    ...(selectedMode === 'domain' ? publicationFields : []),
  ].filter((field) => catalogFieldIsVisible(field, catalogValues));
  const catalogFieldsValid = visibleCatalogFields.every((field) => {
    if (field.required !== true) return true;
    const value = catalogValues[field.path];
    return Array.isArray(value)
      ? value.length > 0
      : typeof value === 'boolean' || Boolean(String(value ?? '').trim());
  });
  const applicationProvider = Array.isArray(selectedApplication?.providers)
    ? (selectedApplication.providers.find(
        (provider) =>
          provider &&
          typeof provider === 'object' &&
          (provider as Record<string, unknown>).api_provider_id ===
            catalogValues['configuration.agent_bootstrap.model.provider'],
      ) as Record<string, unknown> | undefined)
    : undefined;
  const applicationModelOptions = stringOptions(applicationProvider?.models);
  const { service_id: selectedServiceId } = selectedService ?? {};
  const canProvision = Boolean(
    isAdmin &&
    csrfToken &&
    connectionId &&
    !busy &&
    isProvisionableApplicationId(selectedApplication?.application_id) &&
    selectedApplication?.enabled === true &&
    Boolean(serviceEnvironment) &&
    catalogFieldsValid &&
    !applications.isError &&
    !images.isError &&
    !plans.isError &&
    !networkProfiles.isError &&
    selectedImage &&
    selectedMode &&
    selectedPlan &&
    selectedProfile &&
    !availablePlans.every((plan) => plan.plan_id !== planId) &&
    (rootPassword || sshKey.trim()),
  );

  function chooseApplication(id: string) {
    const application = applications.data?.items.find((item) => item.application_id === id);
    if (!application) return;
    setApplicationId(id);
    setPlanId('');
    setImageId('');
    setCatalogValues({});
    const supportedProfiles = stringOptions(application.network_profiles);
    setNetworkProfile(
      supportedProfiles.includes('prod_static') ? 'prod_static' : (supportedProfiles[0] ?? ''),
    );
    const modes = Array.isArray(application.access_modes)
      ? application.access_modes.filter(
          (mode): mode is 'domain' | 'ip' => mode === 'domain' || mode === 'ip',
        )
      : [];
    setAccessMode(modes.includes('domain') ? 'domain' : (modes[0] ?? 'domain'));
    const defaults: Record<string, unknown> = {};
    for (const field of [
      ...catalogFields(application, 'application'),
      ...catalogFields(application, 'publication'),
    ]) {
      if (typeof field.default === 'string' || typeof field.default === 'boolean')
        defaults[field.path] = field.default;
    }
    setCatalogValues(defaults);
  }

  useEffect(() => {
    setApplicationId('');
    setImageId('');
    setPlanId('');
    setNetworkProfile('');
    setSelectedService(null);
    setRootPassword('');
    setSshKey('');
    setDomain('');
    setCatalogValues({});
    setNotice(null);
    setError(null);
  }, [connectionId]);

  useEffect(() => {
    const firstAllowed = availableNetworkProfiles[0];
    if (
      firstAllowed &&
      !availableNetworkProfiles.some((profile) => profile.profile_id === networkProfile)
    )
      setNetworkProfile(String(firstAllowed.profile_id));
  }, [availableNetworkProfiles, networkProfile]);

  function buildRequestPayload() {
    if (!selectedImage || !selectedMode) return null;
    const payload: Record<string, unknown> = {
      application_id: applicationId,
      instance: {
        name,
        plan_id: planId,
        image_id: String(selectedImage.image_id),
        environment: String(serviceEnvironment?.environment ?? ''),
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
    for (const field of visibleCatalogFields) {
      const value = catalogValues[field.path];
      if (
        value === undefined ||
        value === '' ||
        (field.type === 'channel-list' && !Array.isArray(value))
      )
        continue;
      setPayloadPath(payload, field.path, value);
    }
    const model = catalogValues['configuration.agent_bootstrap.model.auth_mode'];
    if (model === 'api_key')
      setPayloadPath(
        payload,
        'configuration.agent_bootstrap.model.credentials_ref',
        'secret:provider_api_key',
      );
    return payload;
  }

  function redactRequestPayload(payload: unknown): unknown {
    if (Array.isArray(payload)) return payload.map(redactRequestPayload);
    if (!payload || typeof payload !== 'object') return payload;
    return Object.fromEntries(
      Object.entries(payload as Record<string, unknown>).map(([key, value]) => [
        key,
        /(password|token|secret|api[_-]?key)/i.test(key) && value
          ? '[REDACTADO]'
          : redactRequestPayload(value),
      ]),
    );
  }

  function renderCatalogField(field: CatalogField, index: number) {
    const path = field.path;
    const value = catalogValues[path];
    const label = String(field.label ?? path);
    const required = field.required === true;
    const type = String(field.type ?? 'text');
    const updateValue = (next: unknown) =>
      setCatalogValues((current) => ({ ...current, [path]: next }));

    if (type === 'channel-list') {
      const channelCatalog = Array.isArray(selectedApplication?.channels)
        ? selectedApplication.channels.filter(
            (channel): channel is Record<string, unknown> =>
              Boolean(channel) && typeof channel === 'object',
          )
        : [];
      const selected = Array.isArray(value)
        ? (value.filter(
            (channel): channel is Record<string, unknown> =>
              Boolean(channel) && typeof channel === 'object',
          ) as Record<string, unknown>[])
        : [];
      return (
        <fieldset className="access-fieldset form-wide" key={path}>
          <legend>{label}</legend>
          <p>{String(field.help ?? 'Las opciones y sus requisitos vienen del catálogo IACP.')}</p>
          {channelCatalog.map((channel) => {
            const channelId = String(channel.id ?? '');
            const current = selected.find((item) => item.id === channelId);
            const channelFields = Array.isArray(channel.ui_fields)
              ? channel.ui_fields.filter(
                  (entry): entry is Record<string, unknown> =>
                    Boolean(entry) && typeof entry === 'object',
                )
              : [];
            const enabled = channel.enabled === true && channel.configuration_supported === true;
            return (
              <div className="channel-config-block" key={channelId}>
                <label className="setting-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(current)}
                    disabled={!enabled}
                    onChange={(event) => {
                      const next = event.target.checked
                        ? [...selected, { id: channelId }]
                        : selected.filter((item) => item.id !== channelId);
                      updateValue(next);
                    }}
                  />
                  <span>
                    <strong>{remoteText(channel, ['label', 'id'])}</strong>
                    <small>{remoteText(channel, ['status'], 'Estado no publicado')}</small>
                  </span>
                </label>
                {current
                  ? channelFields.map((channelField, fieldIndex) => {
                      const fieldName = String(channelField.name ?? '');
                      const currentValue = current[fieldName];
                      const isList = channelField.type === 'list';
                      const textValue = Array.isArray(currentValue)
                        ? currentValue.join('\n')
                        : String(currentValue ?? '');
                      return (
                        <label key={fieldName || fieldIndex}>
                          {String(channelField.label ?? fieldName)}
                          {isList ? (
                            <textarea
                              rows={3}
                              value={textValue}
                              placeholder={String(channelField.items ?? '')}
                              required={channelField.required === true}
                              onChange={(event) => {
                                const allowedUsers = event.target.value
                                  .split(/[\n,]/)
                                  .map((item) => item.trim())
                                  .filter(Boolean);
                                updateValue(
                                  selected.map((item) =>
                                    item.id === channelId
                                      ? { ...item, [fieldName]: allowedUsers }
                                      : item,
                                  ),
                                );
                              }}
                            />
                          ) : (
                            <input
                              value={textValue}
                              required={channelField.required === true}
                              onChange={(event) =>
                                updateValue(
                                  selected.map((item) =>
                                    item.id === channelId
                                      ? { ...item, [fieldName]: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                          )}
                        </label>
                      );
                    })
                  : null}
              </div>
            );
          })}
        </fieldset>
      );
    }

    if (type === 'toggle')
      return (
        <label className="setting-toggle" key={path}>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(event) => updateValue(event.target.checked)}
          />
          <span>
            <strong>{label}</strong>
            {field.help ? <small>{String(field.help)}</small> : null}
          </span>
        </label>
      );

    const enumSource = String(field.enum_source ?? '');
    const rawOptions =
      enumSource === 'auth_modes'
        ? Array.isArray(selectedApplication?.auth_modes)
          ? selectedApplication.auth_modes
          : []
        : enumSource === 'providers'
          ? Array.isArray(selectedApplication?.providers)
            ? selectedApplication.providers
            : []
          : enumSource === 'models'
            ? applicationModelOptions
            : [];
    const options = rawOptions
      .filter((option) => option && (typeof option === 'object' || typeof option === 'string'))
      .map((option) => {
        if (typeof option === 'string') return { value: option, label: option, disabled: false };
        const item = option as Record<string, unknown>;
        const optionValue =
          enumSource === 'providers' ? item.api_provider_id : (item.id ?? item.value);
        const optionLabel = item.label ?? item.provider_id ?? item.id ?? item.value;
        const authModes = stringOptions(item.auth_modes);
        const selectedAuthMode = catalogValues['configuration.agent_bootstrap.model.auth_mode'];
        const modeCompatible =
          enumSource !== 'providers' ||
          !selectedAuthMode ||
          authModes.includes(String(selectedAuthMode));
        const disabled = item.enabled === false || (enumSource === 'providers' && !modeCompatible);
        const status = item.status ? ` · ${String(item.status)}` : '';
        return {
          value: String(optionValue ?? ''),
          label: String(optionLabel ?? optionValue ?? 'Opción') + status,
          disabled,
        };
      })
      .filter((option) => option.value);
    const inlineEnums = Array.isArray(field.enum)
      ? field.enum
          .filter((option) => option && typeof option === 'object')
          .map((option) => {
            const item = option as Record<string, unknown>;
            return {
              value: String(item.value ?? ''),
              label: String(item.label ?? item.value ?? ''),
              disabled: false,
            };
          })
      : [];
    const selectOptions = inlineEnums.length ? inlineEnums : options;
    if (type === 'select')
      return (
        <label key={path}>
          {label}
          <select
            value={typeof value === 'string' ? value : ''}
            required={required}
            onChange={(event) => {
              updateValue(event.target.value);
              if (path.endsWith('.auth_mode')) {
                setCatalogValues((current) => ({
                  ...current,
                  [path]: event.target.value,
                  'configuration.agent_bootstrap.model.provider': '',
                  'configuration.agent_bootstrap.model.model_id': '',
                }));
              }
              if (path.endsWith('.provider'))
                setCatalogValues((current) => ({
                  ...current,
                  [path]: event.target.value,
                  'configuration.agent_bootstrap.model.model_id': '',
                }));
            }}
          >
            <option value="">Selecciona una opción</option>
            {selectOptions.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          {field.help ? <small>{String(field.help)}</small> : null}
        </label>
      );

    const modelListId =
      type === 'text' && enumSource === 'models' ? `model-options-${index}` : undefined;
    return (
      <label key={path}>
        {label}
        {type === 'multi-select' ? (
          <textarea
            value={Array.isArray(value) ? value.join('\n') : ''}
            required={required}
            onChange={(event) =>
              updateValue(
                event.target.value
                  .split(/\r?\n/)
                  .map((item) => item.trim())
                  .filter(Boolean),
              )
            }
          />
        ) : (
          <input
            type={type === 'secret' ? 'password' : 'text'}
            autoComplete={type === 'secret' ? 'new-password' : 'off'}
            value={typeof value === 'string' ? value : ''}
            required={required}
            maxLength={
              Number((field.validation as Record<string, unknown> | undefined)?.maxLength) ||
              undefined
            }
            pattern={
              typeof (field.validation as Record<string, unknown> | undefined)?.pattern === 'string'
                ? String((field.validation as Record<string, unknown>).pattern)
                : undefined
            }
            list={modelListId}
            onChange={(event) => updateValue(event.target.value)}
          />
        )}
        {modelListId ? (
          <datalist id={modelListId}>
            {applicationModelOptions.map((model) => (
              <option key={model} value={model} />
            ))}
          </datalist>
        ) : null}
        {field.help ? <small>{String(field.help)}</small> : null}
      </label>
    );
  }

  const requestPreview = buildRequestPayload();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !canProvision ||
      !connectionId ||
      !csrfToken ||
      !isProvisionableApplicationId(applicationId) ||
      !selectedImage ||
      !selectedMode ||
      !selectedApplication
    )
      return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = buildRequestPayload();
      if (!payload) return;
      const input = payload as unknown as ServiceCreateInput;
      const idempotencyKey = getServiceCreateIdempotencyKey(connectionId, payload);
      setActiveIdempotencyKey(idempotencyKey);
      const result = await apiClient.createServiceInstance(
        connectionId,
        input,
        csrfToken,
        idempotencyKey,
      );
      clearServiceCreateIdempotencyKey(idempotencyKey);
      setActiveIdempotencyKey('');
      setNotice(JSON.stringify(result.result, null, 2));
      setRootPassword('');
      setName('');
      setCatalogValues((values) =>
        Object.fromEntries(Object.entries(values).filter(([path]) => !path.startsWith('secrets.'))),
      );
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
      setCatalogValues((values) =>
        Object.fromEntries(Object.entries(values).filter(([path]) => !path.startsWith('secrets.'))),
      );
      setBusy(false);
    }
  }

  async function serviceAction(
    action: 'retry' | 'cancel' | 'deliver' | 'delete',
    item: Record<string, unknown>,
  ) {
    if (
      !connectionId ||
      !csrfToken ||
      !isAdmin ||
      busy ||
      !isProvisionableApplicationId(item.application_id)
    )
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

  const visibleApplicationItems = (applications.data?.items ?? []).filter((item) =>
    agentOnly ? item.category === 'agent' : true,
  );
  const serviceItems = (services.data?.items ?? []).filter((item) =>
    agentOnly
      ? item.category === 'agent' || ['hermes', 'openclaw'].includes(String(item.application_id))
      : true,
  );
  const workerItems = workers.data?.items ?? [];
  const pageTitle = agentOnly ? 'AI Agents' : crmSimulator ? 'CRM Simulator' : 'Applications';
  const pageEyebrow = agentOnly ? 'AI AGENTS' : crmSimulator ? 'PORTAL CONTRACT' : 'SERVICES';
  const pageDescription = agentOnly
    ? 'Estado de aprovisionamiento y autenticación publicado para Hermes Agent y OpenClaw; la salud funcional solo se muestra cuando IACP la publica.'
    : crmSimulator
      ? 'Portal técnico de prueba para construir y enviar solicitudes reales al Control Plane DEV, sin campos de CRM, facturación u órdenes.'
      : 'Catálogo, aprovisionamientos, trabajos y workers de aplicaciones con estado publicado por IACP.';

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame eyebrow={pageEyebrow} title={pageTitle} description={pageDescription}>
        <LoginRequired />
      </PageFrame>
    );

  return (
    <PageFrame eyebrow={pageEyebrow} title={pageTitle} description={pageDescription}>
      <div className="operation-summary-strip">
        <div>
          <span>APLICACIONES</span>
          <strong>{visibleApplicationItems.length || (applications.data ? 0 : '—')}</strong>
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
          connections={availableConnections ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        {crmSimulator ? (
          <div className="crm-simulator-note">
            <strong>Simulador técnico · DEV · laboratorio</strong>
            <p>
              Las solicitudes se envían al Control Plane usando el catálogo live y pueden crear
              recursos reales de laboratorio. IACP decide admisión y capacidad. Esta herramienta no
              crea órdenes comerciales ni reemplaza el CRM.
            </p>
          </div>
        ) : null}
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
          {visibleApplicationItems.map((item, index) => (
            <button
              className={[
                'application-catalog-card',
                applicationId === item.application_id ? 'application-selected' : '',
              ].join(' ')}
              key={String(item.application_id ?? index)}
              type="button"
              onClick={() => chooseApplication(String(item.application_id ?? ''))}
            >
              <span className="application-icon">
                <AppWindow size={16} />
              </span>
              <strong>{remoteText(item, ['display_name', 'label', 'application_id'])}</strong>
              <span>{remoteText(item, ['version', 'recipe_version'], 'Versión no publicada')}</span>
              <small>
                {Array.isArray(item.components)
                  ? item.components.join(' · ')
                  : 'Componentes no publicados'}
              </small>
              <em>
                {item.enabled === false
                  ? 'DESHABILITADA EN IACP'
                  : !isProvisionableApplicationId(item.application_id)
                    ? 'CONTRATO DE SOLICITUD NO COMPATIBLE'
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
                onChange={(event) => chooseApplication(event.target.value)}
                required
              >
                <option value="">Selecciona aplicación</option>
                {visibleApplicationItems.map((item) => (
                  <option
                    key={String(item.application_id)}
                    value={String(item.application_id)}
                    disabled={!isProvisionableApplicationId(item.application_id)}
                  >
                    {remoteText(item, ['display_name', 'label', 'application_id'])}
                    {!isProvisionableApplicationId(item.application_id)
                      ? ' · solo lectura en este cliente'
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Entorno publicado por IACP
              <select value={String(serviceEnvironment?.environment ?? '')} disabled required>
                {!environments.data?.environments.length ? (
                  <option value="">Entorno no publicado</option>
                ) : null}
                {(environments.data?.environments ?? []).map((environment) => (
                  <option
                    key={String(environment.environment)}
                    value={String(environment.environment)}
                    disabled={environment.environment !== 'lab'}
                  >
                    {remoteText(environment, ['label', 'environment'])}
                    {environment.environment !== 'lab' ? ' · no habilitado por este cliente' : ''}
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
              <select
                value={planId}
                onChange={(event) => {
                  setPlanId(event.target.value);
                  setImageId('');
                }}
                required
              >
                <option value="">Selecciona plan</option>
                {availablePlans.map((item) => (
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
                onChange={(event) => setNetworkProfile(event.target.value)}
              >
                {availableNetworkProfiles.map((profile, index) => (
                  <option
                    key={String(profile.profile_id ?? index)}
                    value={String(profile.profile_id ?? '')}
                  >
                    {remoteText(profile, ['label', 'profile_id'])}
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
            {visibleCatalogFields.length ? (
              <div className="form-wide catalog-dynamic-fields">
                {applicationFields.some((field) =>
                  visibleCatalogFields.some((visible) => visible.path === field.path),
                ) ? (
                  <div className="catalog-field-group">
                    <span className="eyebrow">CONFIGURACIÓN PUBLICADA</span>
                    {applicationFields
                      .filter((field) =>
                        visibleCatalogFields.some((visible) => visible.path === field.path),
                      )
                      .map((field, index) => renderCatalogField(field, index))}
                  </div>
                ) : null}
                {publicationFields.some((field) =>
                  visibleCatalogFields.some((visible) => visible.path === field.path),
                ) ? (
                  <div className="catalog-field-group">
                    <span className="eyebrow">DOMINIO Y PUBLICACIÓN</span>
                    {publicationFields
                      .filter((field) =>
                        visibleCatalogFields.some((visible) => visible.path === field.path),
                      )
                      .map((field, index) =>
                        renderCatalogField(field, applicationFields.length + index),
                      )}
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="form-wide muted-copy">
              Catálogo v{applications.data?.catalogVersion ?? '—'}: productos, planes, imágenes,
              redes, campos y opciones de aplicación se leen desde IACP. Los campos secretos solo
              viven en este formulario y se limpian al enviar.
            </div>
            <details className="advanced-form-section form-wide">
              <summary>Vista previa del payload y cURL</summary>
              <p className="muted-copy">
                Los secretos aparecen redactados. El Bearer permanece en el backend. Una clave por
                intención se reutiliza durante una respuesta incierta y se conserva solo en
                sessionStorage; no se guarda el payload ni ningún secreto.
              </p>
              {activeIdempotencyKey ? (
                <p className="muted-copy">Clave de esta intención: {activeIdempotencyKey}</p>
              ) : null}
              <pre className="result-block">
                {JSON.stringify(
                  redactRequestPayload({ connectionId, ...(requestPreview ?? {}) }),
                  null,
                  2,
                )}
              </pre>
              <pre className="result-block">
                {`curl -X POST "$IACOC_URL/api/v2/service-instances" -H "Content-Type: application/json" -H "X-CSRF-Token: [sesión autenticada]" -H "Idempotency-Key: [UUID de la intención]" --data ${shellQuote(
                  JSON.stringify(redactRequestPayload({ connectionId, ...(requestPreview ?? {}) })),
                )}`}
              </pre>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => {
                  if (activeIdempotencyKey) clearServiceCreateIdempotencyKey(activeIdempotencyKey);
                  else if (typeof window !== 'undefined')
                    window.sessionStorage.removeItem(SERVICE_CREATE_INTENT_KEY);
                  setActiveIdempotencyKey('');
                }}
              >
                Descartar clave pendiente y crear una intención nueva
              </button>
            </details>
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
        {connectionId ? (
          <DomainAvailabilityCheck key={connectionId} connectionId={connectionId} />
        ) : null}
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
                  {!isProvisionableApplicationId(item.application_id) && (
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
            application={applications.data?.items.find(
              (application) => application.application_id === selectedService.application_id,
            )}
            connectionId={connectionId}
            serviceId={String(selectedServiceId ?? '')}
            canOperate={Boolean(isAdmin && !busy)}
            canManageDomains={Boolean(
              isAdmin &&
              applications.data?.items.find(
                (application) => application.application_id === selectedService.application_id,
              )?.managed_dns === true,
            )}
            onAction={serviceAction}
          />
        </DetailModal>
      ) : null}
    </PageFrame>
  );
}

function AgentManagementPanel({
  service,
  application,
  connectionId,
  serviceId,
  canOperate,
}: {
  service: Record<string, unknown>;
  application?: Record<string, unknown>;
  connectionId: string | null;
  serviceId: string;
  canOperate: boolean;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
  const appId = String(service.application_id ?? '');
  const isAgent = appId === 'hermes' || appId === 'openclaw';
  const provisioning = useServiceProvisioning(connectionId, serviceId, isAgent);
  const [mode, setMode] = useState<'subscription' | 'api_key'>('subscription');
  const [providerId, setProviderId] = useState('');
  const [modelId, setModelId] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trace = provisioning.data?.item ?? {};
  const auth = record(trace.auth);
  const publishedProviders = Array.isArray(application?.providers)
    ? application.providers.filter(
        (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
      )
    : [];
  const selectedProvider = publishedProviders.find((item) => item.api_provider_id === providerId);
  const supportedProviders = publishedProviders.filter(
    (item) =>
      item.enabled === true &&
      Array.isArray(item.auth_modes) &&
      item.auth_modes.includes('api_key'),
  );
  const supportedAuthModes = Array.isArray(application?.auth_modes)
    ? application.auth_modes.filter(
        (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
      )
    : [];
  const availableModelIds = stringOptions(selectedProvider?.models);
  const phase = firstRemoteValue(trace, ['phase', 'state']);
  const functionalStatus = firstRemoteValue(trace, ['functional_status', 'agent_health']);

  if (!isAgent) return null;

  async function reauthenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !canOperate || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const request =
        mode === 'subscription'
          ? ({ mode: 'subscription' } as AgentReauthentication)
          : ({
              mode: 'api_key',
              provider: providerId,
              ...(modelId ? { model_id: modelId } : {}),
              ...(providerId === 'openai-compatible' && baseUrl ? { base_url: baseUrl } : {}),
              provider_api_key: apiKey,
            } as AgentReauthentication);
      await apiClient.reauthenticateAgent(
        connectionId,
        serviceId,
        request,
        session.data?.csrfToken ?? '',
      );
      setNotice('La solicitud de autenticación fue aceptada por IACP. Sigue la fase publicada.');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['service-provisioning', connectionId, serviceId],
        }),
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, serviceId] }),
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'IACP no aceptó la solicitud.');
    } finally {
      setApiKey('');
      setBusy(false);
    }
  }

  return (
    <section className="detail-section agent-management-panel" aria-label="AI Agent">
      <div className="detail-section-heading">
        <span className="eyebrow">AI AGENT · {appId.toUpperCase()}</span>
        <strong>Operación y autenticación</strong>
      </div>
      {provisioning.isError ? (
        <EvidenceState
          title="Estado de aprovisionamiento no disponible"
          tone="warning"
          reason="IACP no publicó la traza actual del servicio. No se completa con una suposición local."
        />
      ) : null}
      <div className="detail-fact-grid">
        <DetailFact
          label="Infraestructura"
          value={remoteText(service, ['infrastructure_status'], 'Desconocido')}
        />
        <DetailFact label="Servicio" value={remoteText(service, ['status'], 'Desconocido')} />
        <DetailFact label="Bootstrap" value={typeof phase === 'string' ? phase : 'Desconocido'} />
        <DetailFact label="Autenticación" value={remoteText(auth, ['status'], 'Desconocida')} />
        <DetailFact label="Proveedor" value={remoteText(auth, ['provider'], 'No publicado')} />
        <DetailFact label="Modelo" value={remoteText(auth, ['model_id'], 'No publicado')} />
        <DetailFact
          label="Salud funcional del agente"
          value={typeof functionalStatus === 'string' ? functionalStatus : 'No publicada por IACP'}
        />
        <DetailFact
          label="Progreso publicado"
          value={
            typeof record(trace.progress).percent === 'number'
              ? `${String(record(trace.progress).percent)}%`
              : 'No publicado'
          }
        />
      </div>
      <p className="muted-copy">
        Una KVM lista o un bootstrap completado no certifican que el agente haya respondido a una
        inferencia. Esa evidencia se mantiene como desconocida mientras IACP no publique una prueba
        funcional.
      </p>
      {canOperate ? (
        <form className="form-grid" onSubmit={reauthenticate}>
          <label>
            Método de autenticación
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === 'api_key' ? 'api_key' : 'subscription')
              }
            >
              {supportedAuthModes.map((item) => (
                <option
                  key={String(item.id)}
                  value={item.id === 'oauth' ? 'subscription' : String(item.id)}
                  disabled={item.enabled === false}
                >
                  {item.id === 'oauth' ? 'Suscripción OAuth' : String(item.id)}
                  {item.status ? ` · ${String(item.status)}` : ''}
                </option>
              ))}
            </select>
          </label>
          {mode === 'api_key' ? (
            <>
              <label>
                Proveedor publicado
                <select
                  value={providerId}
                  onChange={(event) => {
                    setProviderId(event.target.value);
                    setModelId('');
                    setBaseUrl('');
                  }}
                  required
                >
                  <option value="">Selecciona proveedor</option>
                  {publishedProviders.map((provider) => {
                    const enabled = supportedProviders.includes(provider);
                    return (
                      <option
                        key={String(provider.api_provider_id)}
                        value={String(provider.api_provider_id)}
                        disabled={!enabled}
                      >
                        {String(provider.provider_id ?? provider.api_provider_id)}
                        {provider.status ? ` · ${String(provider.status)}` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label>
                Modelo publicado
                {availableModelIds.length ? (
                  <select
                    value={modelId}
                    onChange={(event) => setModelId(event.target.value)}
                    required
                  >
                    <option value="">Selecciona modelo</option>
                    {availableModelIds.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={modelId}
                    onChange={(event) => setModelId(event.target.value)}
                    required
                    pattern="[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}"
                  />
                )}
              </label>
              {providerId === 'openai-compatible' ? (
                <label>
                  URL base HTTPS
                  <input
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    type="url"
                    required
                    pattern="https://.*"
                    placeholder="https://api.example.com/v1"
                  />
                </label>
              ) : null}
              <label>
                API key
                <input
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  minLength={10}
                  maxLength={4096}
                  required
                />
              </label>
            </>
          ) : null}
          {error ? (
            <p className="form-error form-wide" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="form-success form-wide" role="status">
              {notice}
            </p>
          ) : null}
          <button className="button button-secondary form-wide" type="submit" disabled={busy}>
            {busy ? 'Enviando…' : 'Solicitar reautenticación a IACP'}
          </button>
        </form>
      ) : (
        <p className="muted-copy">Solo Administrator puede cambiar la autenticación del agente.</p>
      )}
    </section>
  );
}

function ServiceDetailContent({
  service: summary,
  application,
  connectionId,
  serviceId,
  canOperate,
  canManageDomains,
  onAction,
}: {
  service: Record<string, unknown>;
  application?: Record<string, unknown>;
  connectionId: string | null;
  serviceId: string;
  canOperate: boolean;
  canManageDomains: boolean;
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
      <AgentManagementPanel
        service={service}
        application={application}
        connectionId={connectionId}
        serviceId={serviceId}
        canOperate={canOperate}
      />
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
        isProvisionableApplicationId(service.application_id) ? (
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
      {connectionId && serviceId ? (
        <ServiceDomainsPanel
          key={connectionId + ':' + serviceId}
          connectionId={connectionId}
          serviceId={serviceId}
          canOperate={canManageDomains}
        />
      ) : null}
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
  const queryClient = useQueryClient();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [offset, setOffset] = useState(0);
  const [remoteId, setRemoteId] = useState('');
  const [remoteIdInput, setRemoteIdInput] = useState('');
  const [refreshKey, setRefreshKey] = useState('');
  const historyQuery = { limit: 25, offset };
  const operations = useOperations(
    connectionId,
    Boolean(session.data?.authenticated) && kind === 'operations',
    { ...historyQuery, instance_id: remoteId.trim() || undefined },
  );
  const events = useEvents(
    connectionId,
    Boolean(session.data?.authenticated) && kind === 'events',
    remoteId.trim()
      ? { ...historyQuery, operation_id: remoteId.trim() }
      : { ...historyQuery, sort: 'desc', ...(refreshKey ? { refresh: refreshKey } : {}) },
  );
  const remote = kind === 'operations' ? operations : events;
  const instances = useInstances(connectionId, Boolean(session.data?.authenticated), {
    limit: 100,
    include_deleted: true,
  });
  const [instanceFilter, setInstanceFilter] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<SelectedRemoteRecord | null>(null);
  const enrichedRemoteItems = (remote.data?.items ?? []).map((item) =>
    mergeRemoteRecord(item, relatedInstanceForRecord(item, instances.data?.items ?? [])),
  );
  const filteredItems = newestFirst(
    enrichedRemoteItems.filter((item) => {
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
  function refreshHistory() {
    setOffset(0);
    setSelectedRecord(null);
    if (kind === 'events') setRefreshKey(String(Date.now()));
    return queryClient.invalidateQueries({
      queryKey: [kind === 'operations' ? 'operations' : 'events', connectionId],
    });
  }
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame eyebrow={eyebrow} title={title} description={description}>
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame eyebrow={eyebrow} title={title} description={description} onRefresh={refreshHistory}>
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
            disabled={!connectionId || remote.isFetching}
            onClick={() => void refreshHistory()}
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

type RemoteRecordKind = 'operation' | 'event' | 'instance';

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
  recoveryMode = false,
}: {
  selected: SelectedRemoteRecord;
  connectionId: string | null;
  source: string;
  onClose: () => void;
  recoveryMode?: boolean;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const latestOperation =
    selected.item.latest_operation && typeof selected.item.latest_operation === 'object'
      ? (selected.item.latest_operation as Record<string, unknown>)
      : null;
  const operationId =
    firstRemoteValue(selected.item, ['operation_id']) ??
    (latestOperation ? firstRemoteValue(latestOperation, ['operation_id', 'id']) : null);
  const operationDetail = useOperation(
    connectionId,
    typeof operationId === 'string' ? operationId : null,
    Boolean(operationId),
  );
  const operationEvidence = operationDetail.data?.item;
  const operationItem =
    selected.kind === 'instance'
      ? { ...(operationEvidence ?? latestOperation ?? {}), ...selected.item }
      : selected.kind === 'operation' || !operationEvidence
        ? (operationEvidence ?? selected.item)
        : mergeRemoteRecord(selected.item, operationEvidence);
  const recordInstanceId = firstRemoteValue(operationItem, ['instance_id', 'instanceId']);
  const instanceDetail = useInstanceDetail(
    connectionId,
    typeof recordInstanceId === 'string' ? recordInstanceId : null,
    typeof recordInstanceId === 'string',
  );
  const item = mergeRemoteRecord(operationItem, instanceDetail.data?.item ?? null);
  const instanceId = firstRemoteValue(item, ['instance_id', 'instanceId', 'id']);
  const canRequestReconcile =
    recoveryMode &&
    normalizedStatus(item).toLowerCase() === 'uncertain' &&
    typeof instanceId === 'string' &&
    session.data?.user?.role === 'Administrador';
  async function requestReconcile() {
    if (!connectionId || typeof instanceId !== 'string' || !canRequestReconcile) return;
    setRecoveryBusy(true);
    setRecoveryMessage(null);
    setRecoveryError(null);
    try {
      await apiClient.reconcileInstance(connectionId, instanceId, session.data?.csrfToken ?? '');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['incidents', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['events', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['instance-detail', connectionId, instanceId] }),
      ]);
      setRecoveryMessage(
        'Solicitud de reconciliación enviada sobre la misma instancia. Consulta la evidencia nueva de IACP antes de continuar.',
      );
    } catch (cause) {
      setRecoveryError(
        cause instanceof ApiError
          ? cause.message
          : 'IACP no aceptó la solicitud de reconciliación. La evidencia original se conserva.',
      );
    } finally {
      setRecoveryBusy(false);
    }
  }
  const [eventOffset, setEventOffset] = useState(0);
  const linkedEvents = useEvents(connectionId, typeof operationId === 'string', {
    limit: 50,
    offset: eventOffset,
    sort: 'asc',
    operation_id: typeof operationId === 'string' ? operationId : undefined,
  });
  const embeddedSteps = Array.isArray(item.events)
    ? item.events.filter((step): step is Record<string, unknown> =>
        Boolean(step && typeof step === 'object'),
      )
    : [];
  const steps = linkedEvents.data?.items.length ? linkedEvents.data.items : embeddedSteps;
  return (
    <DetailModal
      open
      title={
        selected.kind === 'instance'
          ? `Fallo de instancia · ${remoteText(item, ['name', 'instance_name'], 'sin nombre')}`
          : selected.kind === 'event'
            ? humanize(firstRemoteValue(item, ['kind', 'code']))
            : operationTitle(item)
      }
      subtitle={`${source} · ${selected.kind === 'operation' ? 'operación técnica' : selected.kind === 'instance' ? 'estado de instancia publicado' : 'evento auditable'}`}
      onClose={onClose}
      className="record-detail-modal"
    >
      <div className="detail-status-line">
        <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
          {statusLabel(normalizedStatus(item))}
        </span>
        <FreshnessIndicator
          updatedAt={Math.max(operationDetail.dataUpdatedAt, instanceDetail.dataUpdatedAt)}
          fetching={operationDetail.isFetching || instanceDetail.isFetching}
          label="detalle"
        />
      </div>
      <div className="detail-fact-grid">
        <DetailFact
          label="Identificador"
          value={
            selected.kind === 'operation'
              ? remoteText(item, ['operation_id', 'id'])
              : selected.kind === 'instance'
                ? remoteText(item, ['instance_id', 'id'])
                : remoteText(item, ['event_id', 'id'])
          }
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
        <DetailFact label="Nodo" value={remoteText(item, ['node', 'target_node'])} />
        <DetailFact
          label="IP publicada"
          value={remoteNetworkText(item, [
            'ip_addresses',
            'observed_ipv4',
            'current_ip_addresses',
            'ips',
            'ip',
            'addresses',
          ])}
        />
        <DetailFact
          label="Sistema operativo"
          value={remoteText(item, ['operating_system', 'os', 'image', 'image_id'])}
        />
        <DetailFact label="Plan" value={remoteText(item, ['plan_name', 'plan_id', 'plan'])} />
        <DetailFact
          label="Actor / worker"
          value={remoteText(item, ['actor', 'service', 'worker_id', 'worker'])}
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
          value={String(
            firstRemoteValue(item, [
              'requested_by_connector',
              'connector',
              'requested_by',
              'request_origin',
              'requested_via',
            ]) ?? source,
          )}
        />
      </div>
      {recoveryMode ? (
        <IncidentRecoveryPanel
          item={item}
          sessionRole={session.data?.user?.role ?? 'Lector'}
          busy={recoveryBusy}
          message={recoveryMessage}
          error={recoveryError}
          onReconcile={() => void requestReconcile()}
          canRequestReconcile={canRequestReconcile}
        />
      ) : null}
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

function IncidentRecoveryPanel({
  item,
  sessionRole,
  busy,
  message,
  error,
  onReconcile,
  canRequestReconcile,
}: {
  item: Record<string, unknown>;
  sessionRole: string;
  busy: boolean;
  message: string | null;
  error: string | null;
  onReconcile: () => void;
  canRequestReconcile: boolean;
}) {
  const status = normalizedStatus(item).toLowerCase();
  const reason = firstRemoteValue(item, [
    'error_message',
    'failure_reason',
    'error_detail',
    'error',
    'reason',
    'message',
    'detail',
  ]);
  const recommendation =
    status === 'uncertain'
      ? 'El resultado no está confirmado. Solicita reconciliación sobre el mismo UUID y revisa la operación publicada antes de repetir una acción.'
      : status === 'stale'
        ? 'La evidencia figura como obsoleta. Actualiza el historial y consulta el estado de la instancia; no se inicia una operación automáticamente.'
        : status === 'failed'
          ? 'IACP publicó un fallo. Revisa el código, el mensaje y los pasos correlacionados; corrige la causa indicada antes de solicitar otra acción.'
          : 'Verifica la evidencia y el estado actual de IACP antes de solicitar una acción de recuperación.';
  return (
    <section className="incident-recovery-panel" aria-label="Análisis y recuperación">
      <span className="eyebrow">ANÁLISIS Y RECUPERACIÓN</span>
      <h3>{reason ? 'Causa publicada por IACP' : 'IACP no publicó una causa específica'}</h3>
      <p>
        {reason
          ? remoteText(item, [
              'error_message',
              'failure_reason',
              'error_detail',
              'error',
              'reason',
              'message',
              'detail',
            ])
          : 'El portal no infiere el motivo. Consulta el código, el identificador de operación y los eventos correlacionados en esta ficha.'}
      </p>
      <p>{recommendation}</p>
      {message ? <p className="form-success">{message}</p> : null}
      {error ? <p className="form-error">{error}</p> : null}
      {status === 'uncertain' && !canRequestReconcile ? (
        <p>
          {typeof firstRemoteValue(item, ['instance_id', 'instanceId', 'id']) !== 'string'
            ? 'No se publicó el UUID de instancia; no se puede dirigir una reconciliación segura.'
            : sessionRole === 'Lector'
              ? 'Tu rol es de solo lectura. Un operador asignado o administrador puede solicitar la reconciliación.'
              : 'La instancia debe estar asignada a tu usuario y el conector debe permitir operación.'}
        </p>
      ) : null}
      {canRequestReconcile ? (
        <div className="incident-recovery-actions">
          <button
            className="button button-secondary button-small"
            type="button"
            disabled={busy}
            onClick={onReconcile}
          >
            <RefreshCw size={13} className={busy ? 'refresh-spin' : undefined} />
            {busy ? 'Solicitando reconciliación…' : 'Solicitar reconciliación'}
          </button>
          <span className="live-caption">IACP valida la acción para esta instancia.</span>
        </div>
      ) : null}
    </section>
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

function statusCount(histogram: unknown, key: string): string {
  if (!histogram || typeof histogram !== 'object' || Array.isArray(histogram)) {
    return 'No publicado';
  }
  const counts = record(histogram);
  if (!Object.hasOwn(counts, key)) return '0';
  const count = counts[key];
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0
    ? String(count)
    : 'No publicado';
}

function ServiceProvisioningTelemetry({ observation }: { observation: Record<string, unknown> }) {
  const services = record(observation.service_provisioning);
  if (Object.keys(services).length === 0) return null;
  const dns = services.dns_status_counts;
  const tls = services.tls_status_counts;
  const jobs = services.job_status_counts;
  const waiting = services.waiting_for_counts;
  const serviceWorkers = Array.isArray(services.workers) ? services.workers.map(record) : [];
  const traces = Array.isArray(services.recent) ? services.recent.map(record) : [];
  return (
    <section aria-label="Aprovisionamiento de aplicaciones">
      <div className="metric-strip">
        <TelemetryMetric label="DNS publicado" value={statusCount(dns, 'published')} />
        <TelemetryMetric label="DNS en cuarentena" value={statusCount(dns, 'quarantined')} />
        <TelemetryMetric label="TLS verificado" value={statusCount(tls, 'verified')} />
        <TelemetryMetric label="Jobs en cola" value={statusCount(jobs, 'queued')} />
        <TelemetryMetric label="Jobs en ejecución" value={statusCount(jobs, 'running')} />
        <TelemetryMetric label="Jobs bloqueados" value={statusCount(jobs, 'blocked')} />
        <TelemetryMetric label="Jobs inciertos" value={statusCount(jobs, 'uncertain')} />
        <TelemetryMetric
          label="Esperando suscripción"
          value={statusCount(waiting, 'subscription')}
        />
        <TelemetryMetric label="Esperando API Key" value={statusCount(waiting, 'api_key')} />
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
          const auth = record(trace.auth);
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
  const instances = useInstances(connectionId, Boolean(session.data?.authenticated), {
    limit: 100,
    include_deleted: true,
  });
  const [workerFilter, setWorkerFilter] = useState('');
  const [selectedWorker, setSelectedWorker] = useState<Record<string, unknown> | null>(null);
  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="TELEMETRY"
        title="Workers & Queues"
        description="Ejecución real publicada por la fuente seleccionada."
      >
        <LoginRequired />
      </PageFrame>
    );
  const observation = workers.data?.observability ?? {};
  const instanceItems = instances.data?.items ?? [];
  const enrich = (record: Record<string, unknown>) =>
    mergeRemoteRecord(record, relatedInstanceForRecord(record, instanceItems));
  const workerItems: Record<string, unknown>[] = (workers.data?.items ?? []).map((item) => {
    const current = item.current_operation;
    const last = item.last_operation;
    return {
      ...item,
      current_operation:
        current && typeof current === 'object'
          ? enrich(current as Record<string, unknown>)
          : current,
      last_operation:
        last && typeof last === 'object' ? enrich(last as Record<string, unknown>) : last,
    };
  });
  const operationItems = newestFirst((operations.data?.items ?? []).map(enrich));
  const eventItems = newestFirst((events.data?.items ?? []).map(enrich));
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
  const queryClient = useQueryClient();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [incidentOffset, setIncidentOffset] = useState(0);
  const [allIncidents, setAllIncidents] = useState<Record<string, unknown>[]>([]);
  const [refreshKey, setRefreshKey] = useState('');
  const [period, setPeriod] = useState<'7d' | 'all'>('7d');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedIncident, setSelectedIncident] = useState<SelectedRemoteRecord | null>(null);
  const incidents = useIncidents(connectionId, Boolean(session.data?.authenticated), {
    limit: 100,
    offset: incidentOffset,
    sort: sortOrder === 'newest' ? 'desc' : 'asc',
    period,
    ...(refreshKey ? { refresh: refreshKey } : {}),
  });
  useEffect(() => {
    if (!incidents.data?.items) return;
    setAllIncidents((current) => {
      if (incidentOffset === 0) return incidents.data.items;
      const keys = new Set(
        current.map(
          (incident) => `${String(incident.source)}:${String(incident.incidentId ?? incident.id)}`,
        ),
      );
      return [
        ...current,
        ...incidents.data.items.filter(
          (incident) =>
            !keys.has(`${String(incident.source)}:${String(incident.incidentId ?? incident.id)}`),
        ),
      ];
    });
  }, [incidentOffset, incidents.data]);
  useEffect(() => {
    setIncidentOffset(0);
    setAllIncidents([]);
    setSelectedIncident(null);
  }, [connectionId]);
  function refreshIncidents() {
    setIncidentOffset(0);
    setAllIncidents([]);
    setSelectedIncident(null);
    setRefreshKey(String(Date.now()));
    return queryClient.invalidateQueries({ queryKey: ['incidents', connectionId] });
  }
  function toggleSortOrder() {
    setIncidentOffset(0);
    setAllIncidents([]);
    setSortOrder((current) => (current === 'newest' ? 'oldest' : 'newest'));
  }
  const sortedIncidents = [...allIncidents].sort((left, right) => {
    const leftItem =
      left.item && typeof left.item === 'object' ? (left.item as Record<string, unknown>) : left;
    const rightItem =
      right.item && typeof right.item === 'object'
        ? (right.item as Record<string, unknown>)
        : right;
    const difference = evidenceTimestamp(rightItem) - evidenceTimestamp(leftItem);
    return sortOrder === 'newest' ? difference : -difference;
  });
  const visibleIncidents = sortedIncidents.filter((incident) => {
    if (period === 'all') return true;
    const item =
      incident.item && typeof incident.item === 'object'
        ? (incident.item as Record<string, unknown>)
        : incident;
    const timestamp = evidenceTimestamp(item);
    const status = normalizedStatus(item).toLowerCase();
    return (
      incident.source === 'instance' ||
      status === 'uncertain' ||
      status === 'stale' ||
      (timestamp > 0 && timestamp >= Date.now() - 7 * 24 * 60 * 60 * 1000)
    );
  });
  const incidentSummary = incidents.data?.summary;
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
      onRefresh={refreshIncidents}
    >
      <GlassSurface className="module-surface">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="module-toolbar incident-toolbar">
          <span className="live-caption">
            <Activity size={14} />
            {incidentSummary
              ? `${incidentSummary.total} registros · ${incidentSummary.filteredTotal} recientes o sin resolver`
              : 'Fallos de inventario, operaciones y eventos publicados'}
          </span>
          <label className="sr-only" htmlFor="incident-period">
            Periodo de incidentes
          </label>
          <select
            className="incident-period-select"
            id="incident-period"
            value={period}
            onChange={(event) => {
              setIncidentOffset(0);
              setAllIncidents([]);
              setPeriod(event.target.value as '7d' | 'all');
            }}
          >
            <option value="7d">Recientes / sin resolver</option>
            <option value="all">Todo el historial</option>
          </select>
          <button
            className="button button-secondary button-small"
            type="button"
            onClick={toggleSortOrder}
          >
            <ArrowDownUp size={13} /> {sortOrder === 'newest' ? 'Más recientes' : 'Más antiguas'}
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
        {!incidents.isPending && !incidents.isError && incidentSummary?.total === 0 ? (
          <div className="empty-inline">
            <CheckCircle2 size={18} /> No hay incidentes fallidos o inciertos publicados.
          </div>
        ) : null}
        {!incidents.isPending &&
        !incidents.isError &&
        period === '7d' &&
        incidentSummary?.total &&
        incidentSummary.filteredTotal === 0 ? (
          <EvidenceState
            title="No hay fallos recientes ni estados sin resolver"
            reason={`Hay ${incidentSummary.total} registros anteriores en el historial; cambia a “Todo el historial” para consultarlos. Las ${incidentSummary.undated} entradas sin fecha ni estado pendiente de resolución no se presentan como actuales.`}
          />
        ) : null}
        {period === '7d' && incidentSummary?.undated ? (
          <p className="incident-summary">
            <span>{incidentSummary.undated} registros sin fecha publicada</span>
            <span>Se reservan para “Todo el historial” porque no prueban vigencia actual.</span>
          </p>
        ) : null}
        <div className="incident-table-scroll">
          <div className="incident-head incident-row">
            <span />
            <span>Incidente</span>
            <span>Estado</span>
            <span>Instancia</span>
            <button className="incident-date-button" type="button" onClick={toggleSortOrder}>
              Fecha <ArrowDownUp size={13} />
            </button>
          </div>
          <div className="incident-list">
            {visibleIncidents.map((incident, index) => {
              const item =
                incident.item && typeof incident.item === 'object'
                  ? (incident.item as Record<string, unknown>)
                  : incident;
              return (
                <button
                  className="incident-row incident-row-button"
                  type="button"
                  key={`${String(incident.source)}:${String(incident.incidentId ?? index)}`}
                  onClick={() =>
                    setSelectedIncident({
                      kind:
                        incident.source === 'instance'
                          ? 'instance'
                          : incident.source === 'operation'
                            ? 'operation'
                            : 'event',
                      item,
                    })
                  }
                >
                  <span className="incident-icon">
                    <AlertTriangleIcon />
                  </span>
                  <div className="primary-cell">
                    <strong className="incident-title-link">
                      {incident.source === 'instance'
                        ? `Fallo de instancia · ${remoteText(item, ['name', 'instance_name'], 'sin nombre')}`
                        : operationTitle(item)}{' '}
                      <ArrowUpRight size={13} />
                    </strong>
                    <span>
                      {remoteText(
                        item,
                        incident.source === 'instance'
                          ? ['instance_id', 'id']
                          : ['operation_id', 'event_id', 'id'],
                      )}
                    </span>
                    <small>
                      {remoteText(item, ['error_code', 'code'], 'Sin causa/código publicado')}
                    </small>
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
                </button>
              );
            })}
          </div>
        </div>
        {incidentOffset + (incidents.data?.items.length ?? 0) <
        (incidentSummary?.filteredTotal ?? 0) ? (
          <button
            className="button button-secondary load-more-button"
            type="button"
            disabled={incidents.isFetching}
            onClick={() => setIncidentOffset((current) => current + 100)}
          >
            {incidents.isFetching
              ? 'Consultando siguiente página…'
              : 'Cargar siguiente página técnica'}
          </button>
        ) : null}
      </GlassSurface>
      {selectedIncident && connectionId ? (
        <RemoteRecordModal
          selected={selectedIncident}
          connectionId={connectionId}
          source={
            connections.data?.find((connection) => connection.id === connectionId)?.name ??
            'Fuente seleccionada'
          }
          onClose={() => setSelectedIncident(null)}
          recoveryMode
        />
      ) : null}
    </PageFrame>
  );
}

function AlertTriangleIcon() {
  return <span aria-hidden="true">!</span>;
}

export function UsersPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const users = useUsers(Boolean(session.data?.authenticated));
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [sourceRefreshKey, setSourceRefreshKey] = useState('');
  const sourceSnapshots = useOverviewSourceSnapshots(
    connections.data ?? [],
    Boolean(session.data?.authenticated && session.data.user?.role === 'Administrador'),
    sourceRefreshKey,
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<string, { role: Role; grants: ConnectionGrant[]; resourceGrants: ResourceGrant[] }>
  >({});
  const [newGrants, setNewGrants] = useState<ConnectionGrant[]>([]);
  const [newResourceGrants, setNewResourceGrants] = useState<ResourceGrant[]>([]);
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
        if (!next[user.id]) {
          next[user.id] = {
            role: user.role,
            grants: user.grants,
            resourceGrants: user.resourceGrants ?? [],
          };
        }
      }
      return next;
    });
  }, [users.data]);

  const resourceOptions = sourceSnapshots.flatMap((snapshot) => {
    const payload = snapshot.instances.data as { items?: Record<string, unknown>[] } | undefined;
    return (payload?.items ?? []).flatMap((item) => {
      const instanceId = item.instance_id ?? item.id;
      if (typeof instanceId !== 'string' || !isAssignableInstance(item)) return [];
      return [
        {
          connectionId: snapshot.connection.id,
          instanceId,
          label: remoteText(item, ['name', 'instance_name'], instanceId),
          source: snapshot.connection.name,
        },
      ];
    });
  });
  const resourceOptionKeys = new Set(
    resourceOptions.map((option) => `${option.connectionId}:${option.instanceId}`),
  );
  const resourceOptionsReady =
    connections.data !== undefined &&
    sourceSnapshots.length === connections.data.filter((connection) => connection.active).length &&
    sourceSnapshots.every(
      (snapshot) =>
        !snapshot.instances.isPending &&
        !snapshot.instances.isFetching &&
        !snapshot.instances.isError,
    );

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
      await apiClient.createUser(
        { ...values, grants: newGrants, resourceGrants: newResourceGrants },
        csrfToken,
      );
      reset({ username: '', password: '', role: 'Lector', tenant: values.tenant });
      setNewGrants([]);
      setNewResourceGrants([]);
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
    const draft = drafts[user.id] ?? {
      role: user.role,
      grants: user.grants,
      resourceGrants: user.resourceGrants ?? [],
    };
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const resourceGrants = resourceOptionsReady
        ? draft.resourceGrants.filter((grant) =>
            resourceOptionKeys.has(`${grant.connectionId}:${grant.instanceId}`),
          )
        : draft.resourceGrants;
      await apiClient.updateUser(user.id, { ...draft, resourceGrants }, csrfToken);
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
      description="Lector y Operador observan los recursos asignados. Solo Administrador solicita acciones y administra el tenant."
      onRefresh={() => {
        setSourceRefreshKey(String(Date.now()));
        return queryClient.invalidateQueries({
          type: 'active',
          predicate: (query) => query.queryKey[0] !== 'overview-snapshot',
        });
      }}
    >
      <div className="admin-grid">
        <GlassSurface className="module-surface new-user-panel">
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
                <option value="Operador">Operador · observación asignada</option>
                <option value="Administrador">Administrador · todo</option>
              </select>
            </label>
            <GrantEditor
              grants={newGrants}
              connections={connections.data ?? []}
              onChange={setNewGrants}
            />
            <ResourceGrantEditor
              grants={newResourceGrants}
              options={resourceOptions}
              onChange={setNewResourceGrants}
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
              const draft = drafts[user.id] ?? {
                role: user.role,
                grants: user.grants,
                resourceGrants: user.resourceGrants ?? [],
              };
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
                    <>
                      <GrantEditor
                        grants={draft.grants}
                        connections={connections.data ?? []}
                        onChange={(grants) =>
                          setDrafts((current) => ({ ...current, [user.id]: { ...draft, grants } }))
                        }
                      />
                      <ResourceGrantEditor
                        grants={draft.resourceGrants}
                        options={resourceOptions}
                        onChange={(resourceGrants) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: { ...draft, resourceGrants },
                          }))
                        }
                      />
                    </>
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

type ResourceOption = {
  connectionId: string;
  instanceId: string;
  label: string;
  source: string;
};

function ResourceGrantEditor({
  grants,
  options,
  onChange,
}: {
  grants: ResourceGrant[];
  options: ResourceOption[];
  onChange: (grants: ResourceGrant[]) => void;
}) {
  return (
    <div className="grant-editor resource-grant-editor">
      <span className="eyebrow">INSTANCIAS ASIGNADAS</span>
      <span className="muted-copy">
        Lector y Operador observan únicamente las instancias marcadas.
      </span>
      {options.length === 0 ? (
        <span className="muted-copy">
          No hay inventario publicado para asignar todavía. Activa un conector y actualiza la vista.
        </span>
      ) : null}
      {options.map((option) => {
        const grant = grants.find(
          (item) =>
            item.connectionId === option.connectionId && item.instanceId === option.instanceId,
        ) ?? {
          connectionId: option.connectionId,
          instanceId: option.instanceId,
          canRead: false,
          canOperate: false,
        };
        return (
          <div
            className="grant-row resource-grant-row"
            key={`${option.connectionId}:${option.instanceId}`}
          >
            <div className="primary-cell">
              <strong>{option.label}</strong>
              <span>
                {option.source} · {option.instanceId}
              </span>
            </div>
            <label>
              <input
                type="checkbox"
                checked={grant.canRead}
                onChange={() => onChange(toggleResourceGrantValue(grants, grant, 'canRead'))}
              />{' '}
              Leer
            </label>
          </div>
        );
      })}
    </div>
  );
}

function toggleResourceGrantValue(
  grants: ResourceGrant[],
  current: ResourceGrant,
  field: 'canRead',
) {
  const next = { ...current, [field]: !current[field] };
  next.canOperate = false;
  return !next.canRead && !next.canOperate
    ? grants.filter(
        (grant) =>
          !(grant.connectionId === current.connectionId && grant.instanceId === current.instanceId),
      )
    : [
        ...grants.filter(
          (grant) =>
            !(
              grant.connectionId === current.connectionId && grant.instanceId === current.instanceId
            ),
        ),
        next,
      ];
}

export function SettingsPage() {
  const session = useSession();
  const settings = useSettings(Boolean(session.data?.authenticated));
  const [theme, setTheme] = useState<Theme>('graphite');
  const [fontScale, setFontScale] = useState<FontScale>('normal');
  const [density, setDensity] = useState<Density>('comfortable');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [refreshIntervalSeconds, setRefreshIntervalSeconds] = useState<'off' | '5' | '10' | '30'>(
    '5',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const csrfToken = session.data?.csrfToken;

  useEffect(() => {
    if (!settings.data) return;
    setTheme(settings.data.theme);
    setFontScale(settings.data.fontScale);
    setDensity(settings.data.density ?? 'comfortable');
    setReducedMotion(settings.data.reducedMotion ?? false);
    setRefreshIntervalSeconds(settings.data.refreshIntervalSeconds ?? '5');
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
    window.localStorage.setItem('iacoc-v2-refresh-interval', refreshIntervalSeconds);
  }, [theme, fontScale, density, reducedMotion, refreshIntervalSeconds]);

  async function save() {
    if (!csrfToken) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiClient.updateSettings(
        { theme, fontScale, density, reducedMotion, refreshIntervalSeconds },
        csrfToken,
      );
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
              <option value="xlarge">Muy grande</option>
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
          <label className="setting-control">
            Refresco de evidencia
            <select
              value={refreshIntervalSeconds}
              onChange={(event) =>
                setRefreshIntervalSeconds(event.target.value as 'off' | '5' | '10' | '30')
              }
            >
              <option value="off">Manual</option>
              <option value="5">Cada 5 segundos</option>
              <option value="10">Cada 10 segundos</option>
              <option value="30">Cada 30 segundos</option>
            </select>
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
            <EvidenceRow
              label="Actualización Workers"
              value={
                refreshIntervalSeconds === 'off'
                  ? 'Manual'
                  : `${refreshIntervalSeconds} s mientras la vista está abierta`
              }
            />
            <EvidenceRow label="Datos de producción" value="Solo API real · sin fixtures" />
            <EvidenceRow label="Acciones" value="Requieren sesión, CSRF y permiso del conector" />
          </div>
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

function connectionEnvironmentLabel(kind: ConnectionKind): string {
  return kind === 'controlplane' ? 'ControlPlane · producción' : 'ControlPlane dev · desarrollo';
}

function connectionStatusLabel(status: Connection['status']): string {
  const labels: Record<Connection['status'], string> = {
    disconnected: 'Desconectada',
    'pending-confirmation': 'Confirmación pendiente',
    validating: 'Validando',
    active: 'Activa',
    'active-partial': 'Activa parcial',
    error: 'Error',
  };
  return labels[status];
}

export function ConnectorsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [selectedEnvironment, setSelectedEnvironment] = useState<ConnectionKind>('controlplane-v2');
  const [confirmSingleTenant, setConfirmSingleTenant] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const { register, handleSubmit, reset } = useForm<{
    name: string;
    endpoint: string;
    bearer: string;
    kind: ConnectionKind;
  }>({ defaultValues: { kind: 'controlplane-v2' } });

  // Derivado: un conector recién creado conserva la selección mientras llega el refetch.
  const selected =
    connections.data?.find((connection) => connection.id === selectedId) ??
    connections.data?.[0] ??
    null;
  const editingConnection =
    connections.data?.find((connection) => connection.id === editingConnectionId) ?? null;
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';

  useEffect(() => {
    if (selected) setSelectedEnvironment(selected.kind);
  }, [selected]);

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

  function editConnection(connection: Connection) {
    setSelectedId(connection.id);
    setEditingConnectionId(connection.id);
    setSelectedEnvironment(connection.kind);
    setConfirmSingleTenant(false);
    setMessage(null);
    setError(null);
    reset({
      name: connection.name,
      endpoint: connection.endpoint,
      bearer: '',
      kind: connection.kind,
    });
  }

  function startNewConnection() {
    setEditingConnectionId(null);
    setSelectedEnvironment('controlplane-v2');
    setConfirmSingleTenant(false);
    setMessage(null);
    setError(null);
    reset({ name: '', endpoint: '', bearer: '', kind: 'controlplane-v2' });
  }

  async function submitConnection(values: {
    name: string;
    endpoint: string;
    bearer: string;
    kind: ConnectionKind;
  }) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const bearer = values.bearer.trim();
      if (editingConnectionId) {
        await apiClient.updateConnection(
          editingConnectionId,
          {
            name: values.name.trim(),
            endpoint: values.endpoint.trim(),
            kind: values.kind,
            ...(bearer ? { bearer } : {}),
          },
          csrfToken,
        );
        setSelectedId(editingConnectionId);
        setSelectedEnvironment(values.kind);
        reset({ ...values, bearer: '' });
        await connections.refetch();
        setMessage(
          'Conector actualizado. Un Bearer vacío conserva la credencial; cambiar el endpoint o Bearer requiere validar el nuevo alcance.',
        );
      } else {
        if (!bearer) {
          setError('El Bearer es obligatorio al registrar una fuente nueva.');
          return;
        }
        const connection = await apiClient.createConnection(
          { ...values, name: values.name.trim(), endpoint: values.endpoint.trim(), bearer },
          csrfToken,
        );
        reset({ name: '', endpoint: '', bearer: '', kind: values.kind });
        setSelectedId(connection.id);
        setEditingConnectionId(null);
        setSelectedEnvironment(values.kind);
        await connections.refetch();
        setMessage(
          'Validación correcta. Confirma el alcance single-tenant para activar la conexión.',
        );
      }
      setConfirmSingleTenant(false);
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
      if (editingConnectionId === connection.id) startNewConnection();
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

  async function saveSelectedEnvironment() {
    if (!selected || !csrfToken || selectedEnvironment === selected.kind) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.updateConnection(selected.id, { kind: selectedEnvironment }, csrfToken);
      await connections.refetch();
      setMessage(
        'Etiqueta de entorno actualizada; endpoint, credencial y alcance validado se mantienen.',
      );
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
              <div className="panel-heading">
                <div className="card-icon">
                  <PlugZap size={20} />
                </div>
                {editingConnection ? (
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={busy}
                    onClick={startNewConnection}
                  >
                    Nueva fuente
                  </button>
                ) : null}
              </div>
              <h2>{editingConnection ? 'Editar fuente IACP' : 'Registrar fuente IACP'}</h2>
              <p>
                Cada conexión apunta a una API independiente y conserva su endpoint, Bearer y
                estado. Cada API mantiene su contrato independiente, con la misma forma de consumo.
                IaCoC usa el mismo flujo para ambas; el Bearer se cifra en backend y nunca vuelve al
                navegador.
              </p>
              <form className="form-stack connector-form" onSubmit={handleSubmit(submitConnection)}>
                <label>
                  Nombre
                  <input {...register('name', { required: true })} placeholder="ControlPlane dev" />
                </label>
                <label>
                  Entorno de despliegue
                  <select {...register('kind')}>
                    <option value="controlplane">
                      {connectionEnvironmentLabel('controlplane')}
                    </option>
                    <option value="controlplane-v2">
                      {connectionEnvironmentLabel('controlplane-v2')}
                    </option>
                  </select>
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
                  {editingConnection ? 'Bearer nuevo (opcional al editar)' : 'Bearer temporal'}
                  <input {...register('bearer')} type="password" autoComplete="new-password" />
                </label>
                <button className="button button-primary" disabled={busy} type="submit">
                  {busy
                    ? 'Guardando...'
                    : editingConnection
                      ? 'Guardar cambios'
                      : 'Agregar y validar'}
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
                  <span
                    className={[
                      'status-chip',
                      `connection-status-${connection.status.replace(/[^a-z]+/gu, '-')}`,
                    ].join(' ')}
                  >
                    {connectionStatusLabel(connection.status)}
                  </span>
                  {isAdmin ? (
                    <div className="connector-row-actions connector-actions">
                      <button
                        className="button button-secondary button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          editConnection(connection);
                        }}
                      >
                        Editar
                      </button>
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
            {selected && isAdmin ? (
              <div className="connection-environment-editor">
                <label>
                  Entorno de despliegue de la fuente seleccionada
                  <select
                    value={selectedEnvironment}
                    onChange={(event) =>
                      setSelectedEnvironment(event.target.value as ConnectionKind)
                    }
                  >
                    <option value="controlplane">
                      {connectionEnvironmentLabel('controlplane')}
                    </option>
                    <option value="controlplane-v2">
                      {connectionEnvironmentLabel('controlplane-v2')}
                    </option>
                  </select>
                </label>
                <button
                  className="button button-secondary button-small"
                  type="button"
                  disabled={busy || selectedEnvironment === selected.kind}
                  onClick={() => void saveSelectedEnvironment()}
                >
                  Guardar entorno
                </button>
                <p className="muted-copy">
                  Cada API mantiene su propio contrato y conexión, con la misma forma de consumo.
                  Esta etiqueta solo identifica el entorno; cambiar endpoint o Bearer exige validar
                  de nuevo.
                </p>
              </div>
            ) : null}
            {selected?.status === 'pending-confirmation' && selected.lastValidationAt ? (
              <div className="single-tenant-confirmation" ref={confirmationRef}>
                <div>
                  <span className="eyebrow">VALIDACIÓN COMPLETA</span>
                  <strong>Confirma el único alcance remoto autorizado</strong>
                  <p>La API no publica tenant_id; esta confirmación explícita es necesaria.</p>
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
