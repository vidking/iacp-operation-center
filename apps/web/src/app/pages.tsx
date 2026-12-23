import { providerAvailabilityLabel, providerDisplayName } from './provider-presentation';
import { AgentModelPicker } from './agent-model-picker';
import { useAgentModelDiscovery } from './agent-model-discovery';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AppWindow,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Cpu,
  Filter,
  LockKeyhole,
  MonitorCog,
  Network,
  PlugZap,
  RefreshCw,
  Settings2,
  Trash2,
  UserRoundPlus,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from '@tanstack/react-router';
import { GlassSurface } from '@iacoc/ui';
import { ApiError, apiClient } from '@iacoc/api-client';
import { applicationProvisioningImages, isProvisionableApplicationId } from '@iacoc/contracts';
import type {
  Connection,
  ConnectionGrant,
  ConnectionKind,
  Density,
  FontScale,
  AgentReauthentication,
  ResourceGrant,
  Role,
  Theme,
  User,
} from '@iacoc/contracts';
import {
  clearSessionScopedQueryState,
  useConnections,
  useApplications,
  useEnvironments,
  useInstance,
  useInstanceNetwork,
  useImages,
  useInstancePower,
  useInstances,
  useInstanceEvidence,
  useServiceProvisioning,
  useOperations,
  useOverviewSourceSnapshots,
  usePlans,
  useSession,
  useServiceInstances,
  useServiceWorkers,
  useSettings,
  useUsers,
  useWorkers,
} from './query';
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
import { ProductLogo } from './provisioning/catalog-components';
import { stringOptions } from './provisioning/model';
import { formatRemoteDate, statusLabel } from './format';
import { InstancePowerActions } from './resource-management/instance-power-actions';
import { isAuthorizedLiveControlPlaneConnection } from './resource-management/live-connection';
export { ApiExplorerPage } from './api-explorer';

const UnifiedProvisioningWizard = lazy(() =>
  import('./provisioning/wizard').then((module) => ({ default: module.UnifiedProvisioningWizard })),
);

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
    <div className="login-shell portal-login">
      <div className="login-brand">
        <img src="/branding/iacp-mark.svg" alt="" className="brand-mark large" />
        <h1>Cyberfuel Cloud</h1>
        <p>Servidor, aplicaciones y agentes en un solo lugar.</p>
      </div>
      <GlassSurface className="login-card">
        <div className="card-icon">
          <LockKeyhole size={20} />
        </div>
        <h2>Accede a tu portal</h2>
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

function EvidenceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="evidence-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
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
  if (instanceId === null) return null;
  return (
    instances.find(
      (instance) =>
        String(firstRemoteValue(instance, ['instance_id', 'instanceId', 'id'])) ===
        String(instanceId),
    ) ?? null
  );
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
    ['power_state', ['power_state', 'power']],
    ['ip_addresses', ['ip_addresses']],
    ['network_allocation', ['network_allocation']],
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

function normalizedStatus(item: Record<string, unknown>): string {
  return String(firstRemoteValue(item, ['normalized_status', 'status', 'phase']) ?? 'unknown');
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

function publishedCatalogName(
  catalog: Record<string, unknown>[],
  id: unknown,
  keys: string[],
  fallback: string,
): string {
  if (typeof id !== 'string' || !id) return fallback;
  const item = catalog.find(
    (entry) => String(entry.image_id ?? entry.plan_id ?? entry.id ?? '') === id,
  );
  if (!item) return fallback;
  return remoteText(item, keys, fallback);
}

function InventoryFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="hpanel-inventory-fact">
      <span>{label}</span>
      <strong>{children}</strong>
    </div>
  );
}

function InstanceInventoryCard({
  item,
  connectionId,
  imageCatalog,
  planCatalog,
  onDetails,
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
  imageCatalog: Record<string, unknown>[];
  planCatalog: Record<string, unknown>[];
  onDetails: (item: Record<string, unknown>) => void;
}) {
  const instanceId = String(item.instance_id ?? item.id ?? '');
  const name = remoteText(item, ['display_name', 'name', 'instance_name'], 'Servidor VPS');
  const planId = firstRemoteValue(item, ['plan_id']);
  const imageId = firstRemoteValue(item, ['image_id', 'image']);
  const planName = publishedCatalogName(
    planCatalog,
    planId,
    ['display_name', 'name', 'label'],
    'Plan publicado',
  );
  const imageName = publishedCatalogName(
    imageCatalog,
    imageId,
    ['display_name', 'name', 'label', 'os_name'],
    'Sistema operativo publicado',
  );
  const latest = record(item.latest_operation ?? item.latest_execution);
  const spec = {
    ...record(planCatalog.find((plan) => plan.plan_id === planId)),
    ...record(item.spec),
  };
  const cpu = firstRemoteValue(spec, ['vcpus', 'cpu_cores', 'cores']);
  const memoryGb = firstRemoteValue(spec, ['memory_gb', 'ram_gb']);
  const memoryMb = firstRemoteValue(spec, ['memory_mb', 'ram_mb']);
  const memory = memoryGb ?? (typeof memoryMb === 'number' ? `${memoryMb / 1024} GB` : null);
  const disk = firstRemoteValue(spec, ['disk_gb', 'storage_gb']);
  const power = firstRemoteValue(item, ['power_state', 'power']);
  const status = normalizedStatus(item);
  return (
    <article className="hpanel-inventory-card hpanel-vps-card">
      <header className="hpanel-inventory-card-heading">
        <div className="hpanel-inventory-product">
          <ProductLogo productId="kvm" label="Servidor VPS" />
          <div>
            <h3>{name}</h3>
            <span>{planName}</span>
          </div>
        </div>
        <div className="hpanel-inventory-states" aria-label="Estado del servidor">
          <span
            className={['state-chip', statusClass(status)].join(' ')}
            title="Estado de infraestructura"
          >
            {statusLabel(status)}
          </span>
          <span className="hpanel-power-state" title="Estado de energía">
            {energyLabel(power)}
          </span>
        </div>
      </header>
      {(cpu !== null || memory !== null || disk !== null) && (
        <div className="hpanel-vps-resources" aria-label="Recursos asignados">
          {cpu !== null && <InventoryFact label="CPU asignada">{String(cpu)} vCPU</InventoryFact>}
          {memory !== null && (
            <InventoryFact label="Memoria asignada">{String(memory)}</InventoryFact>
          )}
          {disk !== null && <InventoryFact label="Disco asignado">{String(disk)} GB</InventoryFact>}
        </div>
      )}
      <div className="hpanel-vps-details">
        <InventoryFact label="Sistema operativo">{imageName}</InventoryFact>
        <InventoryFact label="Ubicación">{remoteText(item, ['node', 'target_node'])}</InventoryFact>
        <InventoryFact label="VMID">{remoteText(item, ['vmid'])}</InventoryFact>
        <InventoryFact label="IP pública">
          <InstanceIpCell item={item} connectionId={connectionId} />
        </InventoryFact>
      </div>
      <div className="hpanel-inventory-operation">
        <span>Actividad reciente</span>
        <strong>
          {item.latest_operation || item.latest_execution
            ? operationTitle(latest)
            : 'Sin actividad publicada'}
        </strong>
        <small>
          {item.latest_operation || item.latest_execution
            ? `${statusLabel(normalizedStatus(latest))} · ${formatRemoteDate(firstRemoteValue(latest, ['finished_at', 'updated_at', 'created_at']))}`
            : 'IACP no ha publicado una operación reciente.'}
        </small>
      </div>
      <footer className="hpanel-inventory-actions">
        {instanceId ? (
          <Link
            className="button button-primary button-small"
            to="/app/resources/$kind/$resourceId"
            params={{ kind: 'instance', resourceId: instanceId }}
            search={{ connection: connectionId ?? '', section: 'Overview' }}
          >
            Administrar VPS
          </Link>
        ) : null}
        <button className="button button-small" type="button" onClick={() => onDetails(item)}>
          Detalles y acciones
        </button>
      </footer>
    </article>
  );
}

function ServiceInventoryCard({
  item,
  connectionId,
  instances,
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
  instances: Record<string, unknown>[];
}) {
  const instanceIdValue = firstRemoteValue(item, ['instance_id', 'instanceId']);
  const instanceId = instanceIdValue === null ? '' : String(instanceIdValue);
  const listedInstance = relatedInstanceForRecord(item, instances);
  const detail = useInstance(
    connectionId,
    instanceId,
    Boolean(connectionId && instanceId && !listedInstance),
  );
  const associated =
    listedInstance ??
    (detail.isError ? null : (detail.data?.item as Record<string, unknown> | null | undefined)) ??
    null;
  const row = mergeRemoteRecord(item, associated);
  const infrastructure = firstRemoteValue(associated ?? {}, ['status', 'normalized_status']);
  const infrastructureStatus = infrastructure ?? firstRemoteValue(item, ['infrastructure_status']);
  const job = record(firstRemoteValue(item, ['latest_job', 'job']));
  const jobStatus = firstRemoteValue(job, ['normalized_status', 'status']) ?? item.job_status;
  const jobDate = firstRemoteValue(job, ['finished_at', 'updated_at', 'created_at']);
  const serviceId = String(item.service_id ?? item.id ?? '');
  const application = remoteText(item, [
    'application_display_name',
    'display_name',
    'application_id',
  ]);
  const serviceName = remoteText(item, ['name', 'service_name'], application);
  const infrastructureName = remoteText(
    associated ?? {},
    ['display_name', 'name', 'instance_name'],
    'Servidor no disponible',
  );
  const serviceStatus = statusLabel(item.normalized_status ?? item.status);
  const infrastructureState = infrastructureStatus
    ? statusLabel(infrastructureStatus)
    : 'No publicado';
  const jobId = String(item.job_id ?? job.job_id ?? '');
  return (
    <article className="hpanel-inventory-card hpanel-service-card">
      <header className="hpanel-inventory-card-heading">
        <div className="hpanel-inventory-product">
          <ProductLogo
            productId={String(item.application_id ?? 'application')}
            label={application}
          />
          <div>
            <h3>{application}</h3>
            <span>{serviceName}</span>
          </div>
        </div>
        <span className={['state-chip', statusClass(normalizedStatus(item))].join(' ')}>
          {serviceStatus}
        </span>
      </header>
      <div className="hpanel-service-statuses" aria-label="Estados de aplicación e infraestructura">
        <InventoryFact label="Aplicación">{serviceStatus}</InventoryFact>
        <InventoryFact label="Infraestructura">{infrastructureState}</InventoryFact>
        <InventoryFact label="Energía">
          {associated
            ? energyLabel(firstRemoteValue(associated, ['power_state', 'power']))
            : 'No publicada'}
        </InventoryFact>
      </div>
      <div className="hpanel-service-host">
        <span>Servidor asociado</span>
        {instanceId && associated ? (
          <>
            <Link
              to="/app/resources/$kind/$resourceId"
              params={{ kind: 'instance', resourceId: instanceId }}
              search={{ connection: connectionId ?? '', section: 'Overview' }}
            >
              {infrastructureName}
            </Link>
            <div className="hpanel-service-host-facts">
              <InventoryFact label="Nodo">{remoteText(row, ['node', 'target_node'])}</InventoryFact>
              <InventoryFact label="VMID">{remoteText(row, ['vmid'])}</InventoryFact>
              <InventoryFact label="IP pública">
                <InstanceIpCell item={row} connectionId={connectionId} />
              </InventoryFact>
            </div>
          </>
        ) : !instanceId ? (
          <p>IACP no publicó una asociación de servidor para esta aplicación.</p>
        ) : detail.isPending ? (
          <p>Resolviendo el servidor asociado en IACP…</p>
        ) : detail.isError ? (
          <p>
            No se pudo consultar el servidor asociado. La relación publicada se conserva sin
            inferencias.
          </p>
        ) : (
          <p>La instancia asociada no está disponible en el inventario actual.</p>
        )}
      </div>
      <div className="hpanel-inventory-operation">
        <span>Actividad reciente</span>
        <strong>{jobStatus ? statusLabel(jobStatus) : 'Sin actividad publicada'}</strong>
        <small>
          {jobDate
            ? formatRemoteDate(jobDate)
            : jobId
              ? `Trabajo ${jobId}`
              : 'IACP no ha publicado actividad reciente.'}
        </small>
      </div>
      <footer className="hpanel-inventory-actions">
        {serviceId && connectionId ? (
          <Link
            className="button button-primary button-small"
            to="/app/resources/$kind/$resourceId"
            params={{ kind: 'service', resourceId: serviceId }}
            search={{ connection: connectionId, section: 'Overview' }}
          >
            Administrar aplicación
          </Link>
        ) : null}
        {instanceId && associated && connectionId ? (
          <Link
            className="button button-small"
            to="/app/resources/$kind/$resourceId"
            params={{ kind: 'instance', resourceId: instanceId }}
            search={{ connection: connectionId, section: 'Overview' }}
          >
            Abrir VPS
          </Link>
        ) : null}
      </footer>
    </article>
  );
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
  const navigate = useNavigate();
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [connectionId, setConnectionId] = useActiveConnectionId(connections.data);
  const [status, setStatus] = useState('ready');
  const [name, setName] = useState('');
  const [offset, setOffset] = useState(0);
  const [serviceOffset, setServiceOffset] = useState(0);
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
  const imageCatalog = useImages(
    connectionId,
    Boolean(connectionId && session.data?.authenticated),
  );
  const planCatalog = usePlans(connectionId, Boolean(connectionId && session.data?.authenticated));
  const serviceItems = (services.data?.items ?? []).filter((item) => {
    if (!name.trim()) return true;
    return [item.name, item.application_id, item.display_name].some((value) =>
      String(value ?? '')
        .toLowerCase()
        .includes(name.trim().toLowerCase()),
    );
  });
  const canOperate = session.data?.user?.role === 'Administrador';
  const csrfToken = session.data?.csrfToken;
  const selectedConnection = connections.data?.find(
    (connection) => connection.id === connectionId && connection.active,
  );
  const lifecycleConnectionAllowed = isAuthorizedLiveControlPlaneConnection(selectedConnection);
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
        eyebrow="SERVIDORES VPS"
        title="Servidores VPS"
        description="Administra tus servidores y las aplicaciones desplegadas en ellos."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="SERVIDORES VPS"
      title="Servidores VPS"
      description="Administra tus servidores y las aplicaciones desplegadas en ellos."
      onRefresh={() => {
        setOffset(0);
        setSelectedInstance(null);
        return queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
      }}
    >
      <div className="instances-portal-surface hpanel-instance-list">
        <ActiveConnectionRequired
          connections={connections.data ?? []}
          connectionId={connectionId}
          onChange={setConnectionId}
        />
        <div className="filter-bar">
          <label>
            <Filter size={15} />
            Estado del servidor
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
            Buscar servidor o aplicación
            <input
              value={name}
              placeholder="Busca por nombre"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <span className="live-caption">
            <Activity size={14} /> {visibleInstances.length} servidores en esta página
          </span>
          <button
            className="button button-primary button-small"
            type="button"
            onClick={() =>
              void navigate({
                to: '/app/provisioning',
                search: { product: 'kvm', source: 'instances', mode: 'customer' },
              })
            }
          >
            Crear servidor <ArrowUpRight size={13} />
          </button>
        </div>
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
        <section className="hpanel-inventory-section" aria-labelledby="vps-inventory-heading">
          <div className="hpanel-inventory-section-heading">
            <div>
              <span className="eyebrow">SERVIDORES VPS</span>
              <h2 id="vps-inventory-heading">Mis servidores</h2>
              <p>Estado, recursos asignados e información de conexión de cada servidor.</p>
            </div>
            <span className="live-caption">
              {visibleInstances.length} servidores en esta página
            </span>
          </div>
          {visibleInstances.length > 0 ? (
            <div className="hpanel-inventory-grid hpanel-vps-grid">
              {visibleInstances.map((item, index) => (
                <InstanceInventoryCard
                  key={String(item.instance_id ?? index)}
                  item={item}
                  connectionId={connectionId}
                  imageCatalog={imageCatalog.data?.items ?? []}
                  planCatalog={planCatalog.data?.items ?? []}
                  onDetails={setSelectedInstance}
                />
              ))}
            </div>
          ) : null}
        </section>
        <Pagination
          page={instances.data?.page}
          count={instances.data?.items.length ?? 0}
          label="Páginas de instancias"
          busy={instances.isFetching}
          onPage={setOffset}
        />
        <section className="hpanel-inventory-section" aria-labelledby="service-inventory-heading">
          <div className="hpanel-inventory-section-heading">
            <div>
              <span className="eyebrow">APLICACIONES Y AGENTES</span>
              <h2 id="service-inventory-heading">Mis aplicaciones</h2>
              <p>Administra cada aplicación y abre el VPS al que IACP la asoció.</p>
            </div>
            <span className="live-caption">
              <Activity size={14} /> {serviceItems.length} aplicaciones en esta página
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
            <div
              className="hpanel-inventory-grid hpanel-application-grid"
              aria-label="Aplicaciones y agentes"
            >
              {serviceItems.map((item, index) => (
                <ServiceInventoryCard
                  key={String(item.service_id ?? index)}
                  item={item}
                  connectionId={connectionId}
                  instances={visibleInstances}
                />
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
      </div>
      {selectedInstance ? (
        <InstanceDetailModal
          item={
            visibleInstances.find((item) => item.instance_id === selectedInstance.instance_id) ??
            selectedInstance
          }
          canOperate={canOperate}
          csrf={lifecycleConnectionAllowed && canOperate ? (csrfToken ?? undefined) : undefined}
          connectionAllowed={lifecycleConnectionAllowed}
          networkConflictAddresses={conflictAddresses}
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
  csrf,
  connectionAllowed,
  onClose,
  networkConflictAddresses = new Set<string>(),
}: {
  item: Record<string, unknown>;
  connectionId: string | null;
  canOperate: boolean;
  csrf?: string;
  connectionAllowed: boolean;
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
    Boolean(busyAction) || operationInProgress || operationPending || powerBlocked;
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
      {connectionId && typeof current.instance_id === 'string' && (
        <Link
          className="button button-small"
          to="/app/resources/$kind/$resourceId"
          params={{ kind: 'instance', resourceId: current.instance_id }}
          search={{ connection: connectionId, section: 'Overview' }}
        >
          Administrar instancia
        </Link>
      )}
      {connectionId && instanceId && current.status !== 'deleted' && (
        <InstancePowerActions
          connectionId={connectionId}
          instanceId={instanceId}
          instanceName={remoteText(current, ['name', 'display_name', 'instance_name'], '')}
          instanceStatus={current.normalized_status ?? current.status}
          csrf={csrf}
          connectionAllowed={connectionAllowed}
          className="resource-action-bar-inventory"
        />
      )}
      {canOperate && current.status !== 'deleted' ? (
        <details className="instance-control-panel">
          <summary>Diagnóstico y reconciliación</summary>
          <div className="instance-controls" aria-label="Diagnóstico y reconciliación">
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
                  'Sincronización solicitada a IACP. El estado se actualizará con la próxima evidencia.',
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
          </div>
          {powerBlocked ? (
            <p className="muted-copy">
              {remoteText(
                power.data?.item ?? {},
                ['blocked_reason'],
                'IACP restringe acciones sobre esta instancia.',
              )}
            </p>
          ) : operationPending || operationInProgress ? (
            <p className="muted-copy">
              Consulta la operación activa antes de solicitar otra acción.
            </p>
          ) : null}
          {power.isError && <p className="muted-copy">No se pudo confirmar la energía del VPS.</p>}
          {message && (
            <p className="form-success" role="status">
              {message}
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </details>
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

export function ProvisioningPage({
  initialProduct = '',
  source = 'provisioning',
  presentationMode = 'customer',
  existingInstanceId,
  replacementId,
  preferredConnectionId,
}: {
  initialProduct?: string;
  source?: 'provisioning' | 'marketplace' | 'instances' | 'applications' | 'agents';
  presentationMode?: 'customer' | 'technical';
  existingInstanceId?: string;
  replacementId?: string;
  preferredConnectionId?: string;
}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const sourceConnections = connections.data;
  const [activeConnectionId, setConnectionId] = useActiveConnectionId(sourceConnections);
  const connectionId =
    preferredConnectionId && sourceConnections?.some((item) => item.id === preferredConnectionId)
      ? preferredConnectionId
      : activeConnectionId;
  return (
    <Suspense
      fallback={
        <div className="wizard-catalog-loading" role="status">
          Opening Provisioning Studio…
        </div>
      }
    >
      <UnifiedProvisioningWizard
        connections={sourceConnections ?? []}
        connectionId={connectionId}
        onConnectionChange={setConnectionId}
        initialProduct={initialProduct}
        source={source}
        presentationMode={presentationMode}
        existingInstanceId={existingInstanceId}
        replacementId={replacementId}
        preferredConnectionId={preferredConnectionId}
      />
    </Suspense>
  );
}

export function CloudMarketplacePage() {
  return <ProvisioningPage source="marketplace" />;
}

export function AgentsPage() {
  return <ApplicationsPage agentOnly />;
}

export function ApplicationsPage({ agentOnly = false }: { agentOnly?: boolean } = {}) {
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
  const workers = useServiceWorkers(connectionId, Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  useEffect(() => setServiceOffset(0), [connectionId]);

  const visibleApplications = (applications.data?.items ?? []).filter((item) =>
    agentOnly
      ? item.category === 'agent' || ['hermes', 'openclaw'].includes(String(item.application_id))
      : true,
  );
  const serviceItems = (services.data?.items ?? []).filter((item) =>
    agentOnly
      ? item.category === 'agent' || ['hermes', 'openclaw'].includes(String(item.application_id))
      : true,
  );
  const workerItems = workers.data?.items ?? [];
  const pageTitle = agentOnly ? 'AI Agents' : 'Applications';
  const pageEyebrow = agentOnly ? 'AI AGENTS' : 'SERVICES';
  const pageDescription = agentOnly
    ? 'Catalog, lifecycle and published authentication state for Hermes Agent, OpenClaw and other IACP agents.'
    : 'IACP-published application catalog, service instances, jobs and workers. Provisioning runs in the shared Provisioning Studio.';

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame eyebrow={pageEyebrow} title={pageTitle} description={pageDescription}>
        <LoginRequired />
      </PageFrame>
    );

  return (
    <PageFrame
      eyebrow={pageEyebrow}
      title={pageTitle}
      description={pageDescription}
      onRefresh={() => queryClient.invalidateQueries({ queryKey: ['applications', connectionId] })}
    >
      <div className="operation-summary-strip">
        <div>
          <span>CATALOG PRODUCTS</span>
          <strong>{visibleApplications.length || (applications.data ? 0 : '—')}</strong>
        </div>
        <div>
          <span>SERVICE INSTANCES</span>
          <strong>{serviceItems.length}</strong>
        </div>
        <div>
          <span>WORKERS</span>
          <strong>{workerItems.length || '—'}</strong>
        </div>
        <div>
          <span>CONCURRENCY</span>
          <strong>{workers.data?.max_concurrent ?? 'Not published'}</strong>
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
            <Activity size={14} /> Catalog, service inventory and workers use live IACP evidence.
          </span>
          <FreshnessIndicator
            updatedAt={
              Math.max(applications.dataUpdatedAt, services.dataUpdatedAt, workers.dataUpdatedAt) ||
              undefined
            }
            fetching={applications.isFetching || services.isFetching || workers.isFetching}
            label="services"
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
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
        {applications.isError || services.isError || workers.isError ? (
          <EvidenceState
            title="Live service evidence is incomplete"
            tone="error"
            reason="One or more catalog, inventory or worker reads failed. IACoC does not replace failed live data with fixtures."
          />
        ) : null}
        <section className="application-marketplace-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">{agentOnly ? 'AGENT CATALOG' : 'APPLICATION CATALOG'}</span>
              <h3>Available from IACP</h3>
            </div>
            <button
              className="button button-primary button-small"
              type="button"
              onClick={() => void navigate({ to: '/app/marketplace' })}
            >
              Open Marketplace <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="application-catalog-grid">
            {visibleApplications.map((item, index) => {
              const id = String(item.application_id ?? '');
              const supported =
                isProvisionableApplicationId(id) &&
                item.enabled === true &&
                applicationProvisioningImages(item).length > 0;
              const category =
                item.category === 'agent' || ['hermes', 'openclaw'].includes(id)
                  ? 'AI AGENT'
                  : 'APPLICATION';
              return (
                <button
                  className="application-catalog-card"
                  key={id || index}
                  type="button"
                  onClick={() =>
                    void navigate({
                      to: '/app/provisioning',
                      search: {
                        product: id,
                        source: agentOnly ? 'agents' : 'applications',
                        mode: 'customer',
                      },
                    })
                  }
                >
                  <span className="application-icon">
                    <AppWindow size={16} />
                  </span>
                  <strong>{remoteText(item, ['display_name', 'label', 'application_id'])}</strong>
                  <span>
                    {remoteText(item, ['version', 'recipe_version'], 'Version not published')}
                  </span>
                  <small>
                    {typeof item.description === 'string'
                      ? item.description
                      : 'Description not published by IACP.'}
                  </small>
                  <em>
                    {category} ·{' '}
                    {item.enabled === false
                      ? 'UNAVAILABLE'
                      : supported
                        ? 'CONFIGURE'
                        : 'CATALOG ONLY'}
                  </em>
                </button>
              );
            })}
            {!visibleApplications.length && !applications.isPending ? (
              <EvidenceState
                title="No products published"
                reason="The active IACP catalog returned no products for this module."
              />
            ) : null}
          </div>
          <p className="muted-copy">
            Catalog version {applications.data?.catalogVersion ?? 'not published'}. New entries
            appear when IACP publishes them; only products supported by the current create contract
            can be deployed.
          </p>
        </section>
        <section className="service-worker-section">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">EXECUTION</span>
              <h3>Service workers</h3>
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
                <span>{remoteText(worker, ['current_job_id', 'job_id'], 'No published job')}</span>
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
              <span className="eyebrow">FLEET</span>
              <h3>Service instances and jobs</h3>
            </div>
            <span className="count-badge">{serviceItems.length}</span>
          </div>
          <div className="service-instance-list">
            {serviceItems.map((item, index) => {
              const job = (item.latest_job ?? item.job ?? {}) as Record<string, unknown>;
              const jobStatus = String(job.status ?? item.job_status ?? '').toLowerCase();
              const serviceId = String(item.service_id ?? item.id ?? index);
              const publishedServiceId =
                typeof item.service_id === 'string' && item.service_id.trim()
                  ? item.service_id
                  : '';
              return (
                <article className="service-instance-row" key={serviceId}>
                  <button
                    className="service-instance-main"
                    type="button"
                    disabled={!connectionId || !publishedServiceId}
                    aria-label={`Administrar ${remoteText(item, ['name', 'service_id', 'id'])}`}
                    onClick={() => {
                      if (!connectionId || !publishedServiceId) return;
                      void navigate({
                        to: '/app/resources/$kind/$resourceId',
                        params: { kind: 'service', resourceId: publishedServiceId },
                        search: {
                          connection: connectionId,
                          service: publishedServiceId,
                          section: 'Application Settings',
                        },
                      });
                    }}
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
                      {jobStatus ? statusLabel(jobStatus) : 'No job'}
                    </span>
                    <small>{remoteText(job, ['job_id'], 'Job ID not published')}</small>
                  </button>
                </article>
              );
            })}
          </div>
          {services.isPending ? (
            <p className="muted-copy">Reading IACP service instances…</p>
          ) : null}
          {!services.isPending && serviceItems.length === 0 ? (
            <EvidenceState
              title="No service instances"
              reason="The active IACP source has not published service instances on this page."
            />
          ) : null}
          <Pagination
            page={services.data?.page}
            count={serviceItems.length}
            label="Service pages"
            busy={services.isFetching}
            onPage={setServiceOffset}
          />
        </section>
      </GlassSurface>
    </PageFrame>
  );
}

export function AgentManagementPanel({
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
  const publishedProviders = useMemo(
    () =>
      Array.isArray(application?.providers)
        ? application.providers.filter(
            (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
          )
        : [],
    [application?.providers],
  );
  const selectedProvider = publishedProviders.find((item) => item.api_provider_id === providerId);
  const supportedProviders = publishedProviders.filter(
    (item) =>
      item.enabled === true &&
      Array.isArray(item.auth_modes) &&
      item.auth_modes.includes('api_key'),
  );
  const supportedAuthModes = useMemo(
    () =>
      Array.isArray(application?.auth_modes)
        ? application.auth_modes.filter(
            (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
          )
        : [],
    [application?.auth_modes],
  );
  const selectedModeId = mode === 'subscription' ? 'oauth' : 'api_key';
  const selectedProviderCompatible = Boolean(
    selectedProvider &&
    Array.isArray(selectedProvider.auth_modes) &&
    selectedProvider.auth_modes.includes(selectedModeId),
  );
  const catalogModelIds = selectedProviderCompatible
    ? [
        ...new Set([
          ...stringOptions(selectedProvider?.recommended_models),
          ...stringOptions(selectedProvider?.models),
        ]),
      ]
    : [];
  const availableRecoveryActions = Array.isArray(trace.available_actions)
    ? trace.available_actions.filter(
        (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
      )
    : [];
  const actionRequired = record(trace.action_required);
  const apiKeyRecoveryAvailable =
    actionRequired.id === 'reauthenticate_api_key' ||
    availableRecoveryActions.some((item) => item.id === 'reauthenticate_api_key');
  const subscriptionRecoveryAvailable =
    actionRequired.id === 'restart_subscription' ||
    availableRecoveryActions.some((item) => item.id === 'restart_subscription');
  const lookup = useAgentModelDiscovery({
    connectionId,
    applicationId: appId,
    provider: providerId,
    apiKey,
    baseUrl,
    csrf: session.data?.csrfToken ?? undefined,
    enabled:
      canOperate &&
      isAgent &&
      mode === 'api_key' &&
      apiKeyRecoveryAvailable &&
      Boolean(selectedProvider && supportedProviders.includes(selectedProvider)),
  });
  const canApplyModel =
    mode === 'api_key'
      ? Boolean(
          apiKeyRecoveryAvailable &&
          selectedProviderCompatible &&
          lookup.data?.verified &&
          lookup.data.models.includes(modelId),
        )
      : subscriptionRecoveryAvailable;
  const phase = firstRemoteValue(trace, ['phase', 'state']);
  const functionalStatus = firstRemoteValue(trace, ['functional_status', 'agent_health']);
  const initializedAgentSettings = useRef('');

  useEffect(() => {
    const hasPublishedAuth =
      typeof auth.provider === 'string' ||
      typeof auth.auth_mode === 'string' ||
      typeof auth.authentication_mode === 'string' ||
      typeof auth.mode === 'string';
    if (
      !provisioning.data?.item ||
      !hasPublishedAuth ||
      initializedAgentSettings.current === serviceId
    )
      return;
    const currentAuthMode = String(auth.auth_mode ?? auth.authentication_mode ?? auth.mode ?? '');
    const publishedProvider = String(auth.provider ?? '');
    const provider = publishedProviders.find(
      (item) =>
        item.api_provider_id === publishedProvider || item.provider_id === publishedProvider,
    );
    const providerModes = stringOptions(provider?.auth_modes);
    const matchingMode = supportedAuthModes.find((item) => {
      const id = String(item.id ?? '');
      return (
        (id === 'oauth' && /oauth|subscription/i.test(currentAuthMode)) || id === currentAuthMode
      );
    });
    const selectedAuthMode =
      matchingMode && matchingMode.id === 'oauth'
        ? 'oauth'
        : matchingMode
          ? String(matchingMode.id)
          : providerModes.length === 1
            ? providerModes[0]
            : '';
    if (selectedAuthMode) setMode(selectedAuthMode === 'oauth' ? 'subscription' : 'api_key');
    if (provider && selectedAuthMode && providerModes.includes(selectedAuthMode))
      setProviderId(String(provider.api_provider_id ?? provider.provider_id));
    setModelId('');
    setBaseUrl('');
    setApiKey('');
    initializedAgentSettings.current = serviceId;
  }, [auth, provisioning.data?.item, publishedProviders, serviceId, supportedAuthModes]);

  if (!isAgent) return null;

  async function reauthenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !canOperate || busy || !canApplyModel) return;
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
    <section className="portal-server-card agent-management-panel" aria-label="Agente de IA">
      <div className="detail-section-heading">
        <span className="eyebrow">AGENTE DE IA · {appId.toUpperCase()}</span>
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
          value={statusLabel(remoteText(service, ['infrastructure_status'], 'unknown'))}
        />
        <DetailFact
          label="Servicio"
          value={statusLabel(remoteText(service, ['status'], 'unknown'))}
        />
        <DetailFact label="Bootstrap" value={statusLabel(phase)} />
        <DetailFact
          label="Autenticación"
          value={statusLabel(remoteText(auth, ['status'], 'unknown'))}
        />
        <DetailFact label="Proveedor" value={remoteText(auth, ['provider'], 'No publicado')} />
        <DetailFact label="Modelo" value={remoteText(auth, ['model_id'], 'No publicado')} />
        <DetailFact
          label="Salud funcional del agente"
          value={
            typeof functionalStatus === 'string'
              ? statusLabel(functionalStatus)
              : 'No publicada por IACP'
          }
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
              onChange={(event) => {
                const nextMode = event.target.value === 'api_key' ? 'api_key' : 'subscription';
                if (nextMode === mode) return;
                setMode(nextMode);
                const nextProviderMode = nextMode === 'subscription' ? 'oauth' : 'api_key';
                const compatibleProviders = publishedProviders.filter(
                  (item) =>
                    item.enabled === true &&
                    Array.isArray(item.auth_modes) &&
                    item.auth_modes.includes(nextProviderMode),
                );
                const currentProvider = compatibleProviders.find(
                  (item) => item.api_provider_id === providerId,
                );
                setProviderId(
                  String(
                    currentProvider?.api_provider_id ??
                      (compatibleProviders.length === 1
                        ? (compatibleProviders[0]?.api_provider_id ?? '')
                        : ''),
                  ),
                );
                setModelId('');
                setBaseUrl('');
                setApiKey('');
              }}
            >
              {supportedAuthModes.map((item) => (
                <option
                  key={String(item.id)}
                  value={item.id === 'oauth' ? 'subscription' : String(item.id)}
                  disabled={
                    item.enabled === false ||
                    (item.id === 'oauth' && !subscriptionRecoveryAvailable) ||
                    (item.id === 'api_key' && !apiKeyRecoveryAvailable)
                  }
                >
                  {typeof item.label === 'string'
                    ? item.label
                    : item.id === 'oauth'
                      ? 'Conectar mi cuenta'
                      : item.id === 'api_key'
                        ? 'Utilizar mi propia API key'
                        : item.id === 'managed_credits'
                          ? 'Acceso administrado'
                          : String(item.id)}
                  {providerAvailabilityLabel(item.status)
                    ? ` · ${providerAvailabilityLabel(item.status)}`
                    : ''}
                </option>
              ))}
            </select>
          </label>
          {!canApplyModel ? (
            <p className="muted-copy form-wide" role="status">
              {mode === 'subscription'
                ? 'La continuación de OAuth solo está disponible cuando IACP publica la acción de autorización pendiente.'
                : apiKeyRecoveryAvailable
                  ? 'Valida la clave y selecciona un modelo devuelto por IACP para continuar.'
                  : 'IACP no publicó una acción de cambio de proveedor para el estado actual del agente.'}
            </p>
          ) : null}
          {mode === 'api_key' && apiKeyRecoveryAvailable ? (
            <>
              <label>
                Proveedor de IA
                <select
                  value={providerId}
                  onChange={(event) => {
                    setProviderId(event.target.value);
                    setModelId('');
                    setBaseUrl('');
                    setApiKey('');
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
                        {providerDisplayName(provider.provider_id ?? provider.api_provider_id)}
                        {providerAvailabilityLabel(provider.status)
                          ? ` · ${providerAvailabilityLabel(provider.status)}`
                          : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              {providerId === 'openai-compatible' ? (
                <label>
                  URL base HTTPS
                  <input
                    value={baseUrl}
                    onChange={(event) => {
                      setBaseUrl(event.target.value);
                      setModelId('');
                    }}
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
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    setModelId('');
                  }}
                  minLength={1}
                  maxLength={8192}
                  required
                />
              </label>
              <AgentModelPicker
                models={lookup.data?.verified ? lookup.data.models : catalogModelIds}
                recommended={
                  lookup.data?.verified
                    ? lookup.data.recommended
                    : stringOptions(selectedProvider?.recommended_models)
                }
                value={modelId}
                onChange={setModelId}
                lookup={lookup}
                byok
              />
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
          <button
            className="button button-secondary form-wide"
            type="submit"
            disabled={busy || !canApplyModel}
          >
            {busy ? 'Enviando…' : 'Solicitar reautenticación a IACP'}
          </button>
        </form>
      ) : (
        <p className="muted-copy">Solo Administrator puede cambiar la autenticación del agente.</p>
      )}
    </section>
  );
}

export function UsersPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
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
    const newPassword = passwordDrafts[user.id]?.trim() ?? '';
    if (newPassword && !window.confirm(`¿Cambiar la contraseña local de ${user.username}?`)) {
      setBusy(false);
      return;
    }
    try {
      const resourceGrants = resourceOptionsReady
        ? draft.resourceGrants.filter((grant) =>
            resourceOptionKeys.has(`${grant.connectionId}:${grant.instanceId}`),
          )
        : draft.resourceGrants;
      await apiClient.updateUser(
        user.id,
        { ...draft, resourceGrants, ...(newPassword ? { password: newPassword } : {}) },
        csrfToken,
      );
      setPasswordDrafts((current) => ({ ...current, [user.id]: '' }));
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      if (newPassword && user.id === session.data?.user?.id) {
        clearSessionScopedQueryState(queryClient);
        await navigate({ to: '/login' });
        return;
      }
      setMessage(
        newPassword
          ? `Contraseña actualizada para ${user.username}.`
          : `Permisos actualizados para ${user.username}.`,
      );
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
                  <label className="setting-control">
                    Cambiar contraseña local (opcional)
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      value={passwordDrafts[user.id] ?? ''}
                      onChange={(event) =>
                        setPasswordDrafts((current) => ({
                          ...current,
                          [user.id]: event.target.value,
                        }))
                      }
                    />
                    <small>Al cambiarla, se cerrarán todas las sesiones de esta identidad.</small>
                  </label>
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
  const activeDev =
    selected?.kind === 'controlplane-v2' && selected.active && selected.mode === 'LIVE';
  const devSourceId = activeDev ? selected.id : null;
  const discoveredEnvironments = useEnvironments(devSourceId, Boolean(isAdmin && activeDev));
  const discoveredPlans = usePlans(devSourceId, Boolean(isAdmin && activeDev));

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

  function startDevRegistration() {
    startNewConnection();
    reset({
      name: 'IACP DEV · MNG',
      endpoint: 'https://dev-iac.cyberfuel.com',
      bearer: '',
      kind: 'controlplane-v2',
    });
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
              {!editingConnection && (
                <div className="detail-callout" aria-label="Registro DEV para certificación">
                  <strong>Certificación GUI en DEV</strong>
                  <p>
                    Usa una credencial Bearer de integración aprobada para el alcance de laboratorio
                    MNG. El flujo valida TLS, autenticación y catálogo, y muestra el alcance antes
                    de que confirmes la activación LIVE.
                  </p>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={busy}
                    onClick={startDevRegistration}
                  >
                    Preparar conexión DEV
                  </button>
                </div>
              )}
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
            {isAdmin && activeDev && (
              <section className="detail-callout" aria-label="Descubrimiento DEV">
                <strong>Descubrimiento tras activar DEV</strong>
                <p>
                  Ambientes:{' '}
                  {discoveredEnvironments.isError
                    ? 'Consulta rechazada por la fuente'
                    : discoveredEnvironments.data?.environments
                        .map((item) => remoteText(item, ['environment', 'id', 'name']))
                        .join(', ') || 'Pendiente de evidencia'}
                </p>
                <p>
                  Planes publicados:{' '}
                  {discoveredPlans.isError
                    ? 'Consulta rechazada por la fuente'
                    : (discoveredPlans.data?.items.length ?? 'Pendiente de evidencia')}
                </p>
                <p className="muted-copy">
                  IACP decide los permisos de ejecución y la disponibilidad al solicitar cada
                  operación.
                </p>
              </section>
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
