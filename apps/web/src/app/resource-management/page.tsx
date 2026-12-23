import type { ReactNode } from 'react';
import { planTitle, productName as productTitle, serverName } from '../naming';
import { Link, useNavigate, useParams, useSearch, Navigate } from '@tanstack/react-router';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Globe,
  History,
  LayoutDashboard,
  Monitor,
  MoreVertical,
  Server,
  Settings,
  ShieldCheck,
  SquareTerminal,
  Wrench,
} from 'lucide-react';
import { applicationProvisioningImages, isProvisionableApplicationId } from '@iacoc/contracts';
import { ProductLogo } from '../provisioning/catalog-components';
import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { EvidenceState } from '../components';
import { AgentOAuthContinuation } from '../agent-oauth-continuation';
import { ServiceDomainsPanel } from '../domains';
import { DomainPublicationOverview, ServicePilotCa } from './domain-publication';
import { statusLabel } from '../format';
import { objectValue, remoteText } from '../provisioning/model';
import { InstanceMetrics, InstanceSnapshots } from './instance-maintenance';
import { InstanceSshKeys } from './instance-ssh-keys';
import { InstanceRootPassword } from './instance-root-password';
import { OpenClawAccessLink } from './openclaw-access-link';
import { InstallProgress } from './install-progress';
import { OpenClawGatewayToken } from './openclaw-gateway-token';
import { ApplicationWorkspace, ApplicationReleases } from './application-workspace';
import { ImageGrid, SystemTabs, SystemLogo } from './system-picker';
import {
  DdosEvents,
  DnsManager,
  DockerCredentials,
  EmergencyMode,
  Licenses,
  MalwareScanner,
  PostInstallScripts,
  VpsSettingsList,
} from './upcoming';
import { InstanceHostname, useInstanceHostname } from './instance-hostname';
import { InstanceFirewall } from './instance-firewall';
import { InstancePowerActions } from './instance-power-actions';
import { ResourceLifecycle } from './resource-lifecycle';
import { isAuthorizedLiveControlPlaneConnection } from './live-connection';
import { ConsoleLink } from './console-link';
import { InstanceReinstall } from './instance-reinstall';
import { DockerPanel } from './docker-manager';
import { EnvironmentPanel } from './environment';
import { LogViewer } from './log-viewer';
import { DockerCatalogPanel } from './docker-capabilities';
import { ServiceOwnerOperations } from './service-owner-operations';
import { ServiceDeliveryAction } from './service-delivery-action';
import { ApplicationRemovalPanel } from './application-removal';
import { ApplicationReplacementProgress } from './application-replacement';
import { assignedInstanceAddress, useApplicationReplacement } from './replacement-state';
import { CopyValue, IpAddressTable, LatestActions, requestAction } from './hpanel-views';
import { records, type ManagementRun } from './evidence-model';
import { type ResourceSection } from './sections';
import { ManagementAvailabilityNotice } from './management-availability';
import {
  hasAvailableManagedCapability,
  hasManagedCapability,
  managementUnavailableMessage,
} from './management-policy';
import {
  useApplications,
  useConnections,
  useInstance,
  useInstanceMaintenance,
  useManagementRead,
  useOpenApiDocument,
  useImages,
  usePlans,
  useServiceDetail,
  useServiceProvisioning,
  useServiceJob,
  useServiceInstancesForInstance,
  useSession,
  useInstanceNetwork,
} from '../query';
import { observedIpv4Addresses, resolveServiceContext } from './context';

const AgentManagementPanel = lazy(() =>
  import('../pages').then(({ AgentManagementPanel }) => ({ default: AgentManagementPanel })),
);

const resourceGroups = [
  { title: 'Resumen', icon: LayoutDashboard, sections: ['Overview'] },
  {
    title: 'Administrador de Docker',
    icon: Wrench,
    sections: ['Docker Manager', 'Docker Credentials', 'Docker Catalog'],
  },
  {
    title: 'Ajustes',
    icon: Settings,
    sections: [
      'Main Settings',
      'IP Address',
      'Emergency Mode',
      'SSH Access',
      'Post-install Scripts',
    ],
  },
  {
    title: 'Sistema operativo y software',
    icon: Monitor,
    sections: [
      'OS & Software',
      'Licenses',
      'Application Settings',
      'Environment Variables',
      'Terminal',
      'Logs',
    ],
  },
  {
    title: 'Respaldos y monitorización',
    icon: History,
    sections: ['Backups & Snapshots', 'Monitoring', 'Activity'],
  },
  {
    title: 'Seguridad',
    icon: ShieldCheck,
    sections: ['Malware Scanner', 'Security', 'DDoS Events', 'Domains & TLS'],
  },
] as const satisfies readonly {
  title: string;
  icon: typeof Server;
  sections: readonly ResourceSection[];
}[];

/** Solo estas vistas cambian según la aplicación elegida. */
const serviceScopedSections: readonly ResourceSection[] = [
  'Overview',
  'Application Settings',
  'Environment Variables',
  'Domains & TLS',
  'Docker Manager',
  'Logs',
];

const resourceLabels: Partial<Record<ResourceSection, string>> = {
  Overview: 'Resumen',
  'Main Settings': 'Ajustes principales',
  'IP Address': 'Dirección IP',
  'Resource Administration': 'Administración del recurso',
  'OS & Software': 'Sistema operativo',
  'SSH Access': 'Claves SSH',
  'Docker Manager': 'Proyectos',
  'Docker Credentials': 'Credenciales',
  'Docker Catalog': 'Catálogo',
  'Emergency Mode': 'Modo de emergencia',
  'Post-install Scripts': 'Scripts posteriores a la instalación',
  Licenses: 'Licencias',
  'Malware Scanner': 'Escáner de malware',
  'DDoS Events': 'Eventos anti-DDoS',
  'DNS Manager': 'Administrador de DNS',
  'Application Settings': 'Configuración de la aplicación',
  'Environment Variables': 'Variables y secretos',
  Terminal: 'Consola web',
  Logs: 'Registros',
  Monitoring: 'Uso del servidor',
  'Backups & Snapshots': 'Snapshots y respaldos',
  Backups: 'Respaldos',
  Activity: 'Últimas acciones',
  Security: 'Firewall',
  'Domains & TLS': 'Dominios y TLS',
};

function terminalServiceState(app: Record<string, unknown> | undefined): unknown {
  return [app?.application_status, app?.status, app?.normalized_status].find((state) =>
    ['cancelled', 'canceled', 'failed', 'deleted'].includes(String(state).toLowerCase()),
  );
}

function publishedHttps(values: unknown[]): string | undefined {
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

/** Minigráfica de las muestras publicadas; una muestra ausente corta la línea. */
function Sparkline({ values }: { values: unknown[] }) {
  const published = values.filter((value): value is number => typeof value === 'number');
  if (published.length < 2) return null;
  const max = Math.max(1, ...published);
  const step = 100 / (values.length - 1);
  const path = values
    .map((value, index) =>
      typeof value !== 'number'
        ? ''
        : `${index && typeof values[index - 1] === 'number' ? 'L' : 'M'}${index * step} ${28 - (Math.max(0, value) / max) * 26}`,
    )
    .join(' ');
  return (
    <svg
      className="hp-sparkline"
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

function UsageCards({
  current,
  series,
  open,
}: {
  current?: Record<string, unknown>;
  series: Record<string, unknown>[];
  open?: (label: string) => ReactNode;
}) {
  const number = (value: number) =>
    new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 }).format(value);
  const bytes = (value: unknown) =>
    typeof value === 'number'
      ? new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 }).format(value / 1e9) + ' GB'
      : undefined;
  const ratio = (value: unknown, total: unknown) =>
    typeof value === 'number' && typeof total === 'number' && total > 0
      ? (100 * value) / total
      : undefined;
  const cpu = typeof current?.cpu_percent === 'number' ? current.cpu_percent : undefined;
  const memoryUsed = bytes(current?.memory_used_bytes);
  const memoryTotal = bytes(current?.memory_total_bytes);
  const diskUsed = bytes(current?.root_filesystem_used_bytes);
  const diskTotal = bytes(current?.root_filesystem_size_bytes);
  const rx = bytes(current?.network_in_bytes);
  const tx = bytes(current?.network_out_bytes);
  const hasNetworkCounters =
    typeof current?.network_in_bytes === 'number' || typeof current?.network_out_bytes === 'number';
  const memoryPercent = ratio(current?.memory_used_bytes, current?.memory_total_bytes);
  const trend = (field: string) => series.map((sample) => sample[field]);
  const lastRate = (field: string) => {
    const value = trend(field)
      .filter((item): item is number => typeof item === 'number')
      .at(-1);
    if (value === undefined) return undefined;
    const [size, unit] = value >= 1e6 ? [1e6, 'MB/s'] : [1e3, 'kB/s'];
    return `${number(value / size)} ${unit}`;
  };
  const period = series.length > 1 ? 'Últimas 24 horas' : 'Lectura actual';
  const usage = [
    {
      label: 'CPU',
      title: 'Uso de CPU',
      period,
      samples: trend('cpu_percent'),
      text: cpu === undefined ? undefined : number(cpu) + ' %',
      percent: cpu,
    },
    {
      label: 'Memoria',
      title: 'Uso de memoria',
      period,
      samples: trend('memory_used_bytes'),
      // Como hPanel: porcentaje; sin total publicado se muestra la cantidad.
      text:
        memoryPercent !== undefined
          ? number(memoryPercent) + ' %'
          : memoryUsed && memoryTotal
            ? `${memoryUsed} / ${memoryTotal}`
            : memoryUsed,
      percent: memoryPercent,
    },
    {
      label: 'Disco',
      title: 'Uso del disco',
      period: 'Uso actual',
      text: diskUsed && diskTotal ? diskUsed.replace(' GB', '') + ' / ' + diskTotal : diskUsed,
      percent: ratio(current?.root_filesystem_used_bytes, current?.root_filesystem_size_bytes),
    },
    {
      label: 'Entrante',
      title: 'Tráfico entrante',
      period,
      text: lastRate('network_in_bytes_per_second'),
      samples: trend('network_in_bytes_per_second'),
    },
    {
      label: 'Saliente',
      title: 'Tráfico saliente',
      period,
      text: lastRate('network_out_bytes_per_second'),
      samples: trend('network_out_bytes_per_second'),
    },
    {
      label: 'Red',
      title: 'Ancho de banda',
      period: 'Acumulado',
      text: hasNetworkCounters ? `↓ ${rx ?? '—'} · ↑ ${tx ?? '—'}` : undefined,
      detail: hasNetworkCounters ? 'Transferencia acumulada reportada' : undefined,
    },
  ];
  return (
    <div className="portal-usage-grid">
      {usage.map(({ label, title, period, text, percent, detail, samples }) => (
        <div key={label} data-metric={label.toLowerCase()}>
          <span>{title}</span>
          <strong>{text ?? 'Sin datos'}</strong>
          <small>{detail ?? period}</small>
          {samples && <Sparkline values={samples} />}
          {!samples && percent !== undefined && (
            <meter
              min={0}
              max={100}
              value={Math.max(0, Math.min(100, percent))}
              aria-label={label}
            />
          )}
          {open?.(title)}
        </div>
      ))}
    </div>
  );
}

type Command = Parameters<typeof apiClient.managementCommand>[2];
function Availability({ reason, choose }: { reason: string; choose?: boolean }) {
  return (
    <ManagementAvailabilityNotice
      reason={choose ? 'Elige el servicio asociado en el selector de arriba.' : reason}
      title={choose ? 'Selecciona un servicio' : 'No disponible'}
    />
  );
}

export function ResourceManagementPage() {
  const { kind, resourceId } = useParams({ from: '/app/resources/$kind/$resourceId' });
  const { connection, section, service, dockerProject } = useSearch({
    from: '/app/resources/$kind/$resourceId',
  });
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const activeConnection = connections.data?.find((item) => item.id === connection && item.active);
  const relatedServices = useServiceInstancesForInstance(
    activeConnection ? connection : null,
    resourceId,
    kind !== 'service' && Boolean(activeConnection),
  );
  const context = resolveServiceContext(
    relatedServices.isError ? [] : (relatedServices.data ?? []),
    resourceId,
    service,
  );
  const resolvedServiceId = kind === 'service' ? resourceId : (context.selected?.service_id ?? '');
  const replacement = useApplicationReplacement(
    connection,
    kind === 'instance' ? resourceId : '',
    activeConnection && session.data?.user?.role === 'Administrador'
      ? String(session.data.user.id) + ':' + activeConnection.credentialVersion
      : undefined,
    relatedServices,
  );
  const navigate = useNavigate();
  useEffect(() => {
    if (
      kind === 'instance' &&
      replacement.success &&
      service === replacement.record?.serviceId &&
      relatedServices.isSuccess &&
      !context.services.some((item) => item.service_id === service)
    )
      void navigate({
        to: '/app/resources/$kind/$resourceId',
        params: { kind, resourceId },
        search: { connection, section, dockerProject },
        replace: true,
      });
  }, [
    kind,
    replacement.success,
    replacement.record?.serviceId,
    service,
    relatedServices.isSuccess,
    context.services,
    navigate,
    resourceId,
    connection,
    section,
    dockerProject,
  ]);
  return (
    <ResourceWorkspace
      key={JSON.stringify([kind, resourceId, connection, resolvedServiceId])}
      kind={kind}
      id={resourceId}
      connectionId={connection}
      section={section}
      serviceContext={context}
      relatedServices={relatedServices}
      replacement={replacement}
      dockerProject={dockerProject}
    />
  );
}

function ResourceWorkspace({
  kind,
  id,
  connectionId,
  section,
  serviceContext,
  relatedServices,
  replacement,
  dockerProject,
}: {
  kind: string;
  id: string;
  connectionId: string;
  section: ResourceSection;
  serviceContext: ReturnType<typeof resolveServiceContext>;
  relatedServices: ReturnType<typeof useServiceInstancesForInstance>;
  replacement: ReturnType<typeof useApplicationReplacement>;
  dockerProject?: string;
}) {
  const activeNavGroup = resourceGroups.find(({ sections }) =>
    (sections as readonly ResourceSection[]).includes(section),
  );
  const [expandedResourceGroups, setExpandedResourceGroups] = useState<string[]>(() =>
    activeNavGroup ? [activeNavGroup.title] : [],
  );
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  useEffect(() => {
    const title = activeNavGroup?.title;
    if (!title) return;
    setExpandedResourceGroups((current) => (current.includes(title) ? current : [title]));
  }, [activeNavGroup?.title]);
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const connection = connections.data?.find((item) => item.id === connectionId && item.active);
  const isService = kind === 'service';
  const apiConnection = connection ? connectionId : null;
  const serviceId = isService ? id : String(serviceContext.selected?.service_id ?? '');
  const service = useServiceDetail(serviceId ? apiConnection : null, serviceId);
  const serviceItem = service.isError ? undefined : service.data?.item;
  const agentApplication = serviceItem?.application_id;
  const showAgentManagement =
    section === 'Application Settings' &&
    (agentApplication === 'hermes' || agentApplication === 'openclaw');
  const applications = useApplications(
    apiConnection,
    showAgentManagement || section === 'OS & Software',
  );
  const installationContract = useOpenApiDocument(apiConnection, section === 'OS & Software');
  const installPublished = Boolean(
    !installationContract.isError &&
    objectValue(
      objectValue(objectValue(installationContract.data?.document)?.paths)?.[
        '/v1/instances/{instance_id}/applications'
      ],
    )?.post,
  );
  const [softwareSearch, setSoftwareSearch] = useState('');
  const [replacementProduct, setReplacementProduct] = useState('');
  const [pickedImage, setPickedImage] = useState('');
  const [reinstallOpen, setReinstallOpen] = useState(false);
  const agentCatalog = applications.data?.items.find(
    (item) => item.application_id === agentApplication,
  );
  const serviceProvisioning = useServiceProvisioning(
    apiConnection,
    serviceId,
    Boolean(serviceItem && ['Overview', 'Application Settings'].includes(section)),
  );
  const provisioningTrace = serviceProvisioning.data?.item;
  const publication = serviceItem?.publication as Record<string, unknown> | undefined;
  const embeddedJobs = records(serviceItem?.jobs);
  const latestEmbeddedJob =
    embeddedJobs.at(-1) ??
    (serviceItem?.latest_job && typeof serviceItem.latest_job === 'object'
      ? (serviceItem.latest_job as Record<string, unknown>)
      : serviceItem?.job && typeof serviceItem.job === 'object'
        ? (serviceItem.job as Record<string, unknown>)
        : {});
  const contextualJobId = String(
    latestEmbeddedJob.job_id ?? serviceItem?.job_id ?? serviceProvisioning.data?.item.job_id ?? '',
  );
  const contextualJobQuery = useServiceJob(apiConnection, contextualJobId);
  const contextualJob = contextualJobQuery.data?.item ?? latestEmbeddedJob;
  const instanceId = isService ? String(serviceItem?.instance_id ?? '') : id;
  const instance = useInstance(apiConnection, instanceId, Boolean(instanceId));
  const instanceItem = instance.isError ? undefined : instance.data?.item;
  const resource = isService ? serviceItem : instanceItem;
  const plans = usePlans(apiConnection, Boolean(instanceItem));
  const images = useImages(apiConnection, Boolean(instanceItem));
  const network = useInstanceNetwork(apiConnection, instanceId, Boolean(instanceItem));
  const networkItem = network.isError ? undefined : network.data?.item;
  const publishedPlan = (plans.data?.items ?? []).find(
    (item) => String(item.plan_id ?? item.id ?? '') === String(instanceItem?.plan_id ?? ''),
  );
  const publishedImage = (images.data?.items ?? []).find(
    (item) => String(item.image_id ?? item.id ?? '') === String(instanceItem?.image_id ?? ''),
  );
  const maintenanceConnectionAvailable = isAuthorizedLiveControlPlaneConnection(connection);
  const instanceProvisioned = ['ready', 'stopped'].includes(String(instanceItem?.status));
  const maintenanceAvailable = maintenanceConnectionAvailable && instanceItem?.status === 'ready';
  const maintenance = useInstanceMaintenance(
    connectionId,
    instanceId,
    'capabilities',
    Boolean(maintenanceConnectionAvailable && instanceId),
  );
  const maintenanceCapabilities = maintenance.isError ? undefined : maintenance.data?.item;
  const osHostname = useInstanceHostname(
    connectionId,
    instanceId,
    section === 'Overview' && maintenanceCapabilities?.hostname === true,
  ).data?.item.hostname;
  const showPolicy =
    maintenanceCapabilities?.policy === true &&
    ['Overview', 'OS & Software', 'SSH Access', 'Security', 'Main Settings'].includes(section);
  const instancePolicy = useInstanceMaintenance(connectionId, instanceId, 'policy', showPolicy);
  const showSnapshots =
    maintenanceConnectionAvailable &&
    instanceProvisioned &&
    maintenanceCapabilities?.snapshots === true;
  const overviewMetrics = useInstanceMaintenance(
    connectionId,
    instanceId,
    'metrics',
    Boolean(
      section === 'Overview' && maintenanceAvailable && maintenanceCapabilities?.metrics === true,
    ),
    'day',
  );
  const overviewFirewall = useInstanceMaintenance(
    connectionId,
    instanceId,
    'firewall',
    Boolean(
      section === 'Overview' && maintenanceAvailable && maintenanceCapabilities?.firewall === true,
    ),
  );
  const overviewSnapshots = useInstanceMaintenance(
    connectionId,
    instanceId,
    'snapshots',
    Boolean(
      section === 'Overview' && maintenanceAvailable && maintenanceCapabilities?.snapshots === true,
    ),
  );
  const listed = (query: typeof overviewFirewall, field: string) => {
    const value = query.isError ? undefined : query.data?.item[field];
    return Array.isArray(value) ? String(value.length) : 'Administrar';
  };
  // La política solo publica acciones de servicios; las del VPS salen del registro de solicitudes.
  const instanceActivity = useInstanceMaintenance(
    connectionId,
    instanceId,
    'activity',
    Boolean(
      section === 'Activity' && maintenanceAvailable && maintenanceCapabilities?.activity === true,
    ),
  );
  const relatedApplications =
    isService && serviceItem
      ? [serviceItem]
      : relatedServices.isError
        ? []
        : serviceContext.services;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [operationId, setOperationId] = useState<string>();
  const [logProject, setLogProject] = useState('');
  const [logContainerName, setLogContainerName] = useState('');
  const [logTarget, setLogTarget] = useState<{ operationId: string; container: string }>();
  const [inventoryId, setInventoryId] = useState<string>();
  const [composeRead, setComposeRead] = useState<{ project: string; operationId: string }>();
  const [composeValidation, setComposeValidation] = useState<Record<string, unknown>>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const intent = useRef<{ command: string; key: string; signature: string }>(undefined);
  const intentSecret = useRef<Promise<CryptoKey>>(undefined);
  const submitting = useRef(false);
  const csrf = session.data?.csrfToken;
  const admin = Boolean(
    csrf &&
    session.data?.user?.role === 'Administrador' &&
    connection?.kind === 'controlplane-v2' &&
    connection.mode === 'LIVE' &&
    connection.scopeConfirmed,
  );
  const bareInstanceManagementAvailable = Boolean(
    !isService &&
    !relatedServices.isPending &&
    !relatedServices.isError &&
    serviceContext.services.length === 0 &&
    maintenanceAvailable,
  );
  const management = useManagementRead(
    connectionId,
    serviceId || id,
    'management',
    Boolean(resource && (serviceId || bareInstanceManagementAvailable)),
    undefined,
    serviceId ? 'service' : 'instance',
  );
  const policy = management.isError ? undefined : management.data?.item;
  const capabilities = (policy?.capabilities ?? {}) as Record<string, boolean>;
  const managedMode = policy?.mode === 'managed';
  const managed = managedMode && policy.available === true;
  const managementGranted = policy?.available === true;
  const effectiveScope = Array.isArray(policy?.scope) ? policy.scope : undefined;
  const hasScope = (scope: string) =>
    effectiveScope === undefined || effectiveScope.includes(scope);
  const managementTarget = serviceId ? 'service' : 'instance';
  const managementResourceId = serviceId || id;
  const actions = Array.isArray(policy?.actions) ? policy.actions : [];
  const applicationLifecyclePermission = Boolean(effectiveScope?.includes('application-lifecycle'));
  const removalImpact = useManagementRead(
    connectionId,
    serviceId,
    'applicationRemovalImpact',
    Boolean(
      serviceId &&
      capabilities.applicationRemovalImpact &&
      managedMode &&
      applicationLifecyclePermission,
    ),
  );
  const dockerCapabilityVisible = hasManagedCapability(policy, 'docker', 'docker-management');
  const environmentCapabilityVisible = Boolean(
    serviceId && hasManagedCapability(policy, 'environment', 'environment-management'),
  );
  const logsCapabilityVisible = Boolean(
    dockerCapabilityVisible ||
    (serviceId && managedMode && capabilities.application && actions.includes('logs')),
  );
  const guestRestrictions = instancePolicy.isError
    ? undefined
    : instancePolicy.data?.item.guest_restrictions;
  const guestAllowed =
    !showPolicy || (Array.isArray(guestRestrictions) && guestRestrictions.length === 0);
  const firewallOwnershipAllowed = Boolean(
    (managed || bareInstanceManagementAvailable) && guestAllowed,
  );
  const dockerAvailable = hasAvailableManagedCapability(policy, 'docker', 'docker-management');
  const showReleases =
    section === 'Application Settings' &&
    agentApplication === 'hermes' &&
    hasManagedCapability(policy, 'releases');
  const releases = useManagementRead(connectionId, serviceId, 'releases', showReleases);
  const projects = useManagementRead(
    connectionId,
    managementResourceId,
    'projects',
    Boolean(dockerCapabilityVisible && capabilities.projects && section === 'Docker Manager'),
    undefined,
    managementTarget,
  );
  const environment = useManagementRead(
    connectionId,
    managementResourceId,
    'environment',
    Boolean(
      managementTarget === 'service' &&
      hasManagedCapability(policy, 'environment', 'environment-management') &&
      capabilities.environment &&
      (section === 'Environment Variables' ||
        section === 'Docker Manager' ||
        (section === 'Overview' && serviceItem?.application_id === 'openclaw')),
    ),
    undefined,
    managementTarget,
  );
  const applicationSchema = useManagementRead(
    connectionId,
    managementResourceId,
    'applicationSchema',
    Boolean(
      managedMode &&
      managementTarget === 'service' &&
      capabilities.applicationSchema &&
      ['Application Settings', 'Environment Variables', 'Docker Manager'].includes(section),
    ),
    undefined,
    managementTarget,
  );
  const operation = useManagementRead(
    connectionId,
    managementResourceId,
    'operation',
    Boolean(operationId),
    operationId,
    managementTarget,
  );
  const inventoryEvidence = useManagementRead(
    connectionId,
    managementResourceId,
    'operation',
    Boolean(
      managementGranted &&
      dockerAvailable &&
      capabilities.operation &&
      ['Docker Manager', 'Monitoring', 'Logs'].includes(section),
    ),
    inventoryId,
    managementTarget,
  );
  const operationItem = operation.isError ? undefined : operation.data?.item;
  const removalOperation =
    operationItem &&
    ['application_remove', 'remove_application'].includes(String(operationItem.action))
      ? operationItem
      : undefined;
  const composeOperation = useManagementRead(
    connectionId,
    managementResourceId,
    'operation',
    Boolean(dockerAvailable && section === 'Docker Manager'),
    composeRead?.operationId,
    managementTarget,
  );
  const operationStatus = operationItem?.status;
  const pending =
    operationId &&
    (!operationItem || operationStatus === 'queued' || operationStatus === 'running');
  const canRequest = Boolean(
    admin &&
    managementGranted &&
    policy?.available === true &&
    capabilities.operation &&
    !busy &&
    !pending,
  );
  async function run(
    command: Command,
    body: Record<string, unknown>,
    onQueued?: (operationId: string) => void,
  ) {
    const authorized = command === 'revokeManagement' ? admin && managed && !pending : canRequest;
    if (!csrf || !authorized || !capabilities[command] || submitting.current) return false;
    submitting.current = true;
    setBusy(true);
    setNotice('');
    if (command === 'validateProject') setComposeValidation(undefined);
    try {
      // A non-exportable key identifies an unchanged intent without retaining its secret values.
      intentSecret.current ??= crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
      ]);
      const signed = await crypto.subtle.sign(
        'HMAC',
        await intentSecret.current,
        new TextEncoder().encode(JSON.stringify(body)),
      );
      const signature = new Uint8Array(signed).join(',');
      const previous = intent.current;
      const key =
        previous?.command === command && previous.signature === signature
          ? previous.key
          : crypto.randomUUID();
      intent.current = { command, key, signature };
      const { item } = await apiClient.managementCommand(
        connectionId,
        managementResourceId,
        command,
        body,
        csrf,
        key,
        managementTarget,
      );
      intent.current = undefined;
      if (command === 'revokeManagement' && item.mode === 'self_managed') {
        await queryClient.cancelQueries({
          queryKey: ['resource-management', connectionId, managementResourceId],
        });
        queryClient.setQueryData(
          ['resource-management', connectionId, managementResourceId, 'management', undefined],
          { connectionId, item },
        );
        queryClient.removeQueries({
          predicate: ({ queryKey }) =>
            queryKey[0] === 'resource-management' &&
            queryKey[1] === connectionId &&
            queryKey[2] === managementResourceId &&
            queryKey[3] !== 'management',
        });
        const keys = ['instance-maintenance', connectionId, instanceId, 'sshKeys'];
        await queryClient.cancelQueries({ queryKey: keys });
        queryClient.removeQueries({ queryKey: keys });
        setOperationId(undefined);
        setInventoryId(undefined);
        setComposeRead(undefined);
        setComposeValidation(undefined);
        void queryClient.invalidateQueries({
          queryKey: ['service-detail', connectionId, managementResourceId],
        });
        setNotice('Ahora administras este servicio.');
        return true;
      }
      if (typeof item.guest_operation_id === 'string') {
        setOperationId(item.guest_operation_id);
        onQueued?.(item.guest_operation_id);
        if (command === 'docker' && body.action === 'logs' && typeof body.container === 'string')
          setLogTarget({ operationId: item.guest_operation_id, container: body.container });
        if (body.action === 'inventory' && command === 'docker')
          setInventoryId(item.guest_operation_id);
        if (body.action === 'compose' && command === 'docker' && typeof body.project === 'string')
          setComposeRead({ project: body.project, operationId: item.guest_operation_id });
        if (
          ['createProject', 'updateProject', 'removeProject', 'applyProjectVariables'].includes(
            command,
          )
        ) {
          setInventoryId(undefined);
          setComposeRead(undefined);
        } else if (command === 'removeApplication') {
          setInventoryId(undefined);
          setComposeRead(undefined);
          void queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
          void queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
          void queryClient.invalidateQueries({
            queryKey: ['service-instances-by-instance', connectionId, instanceId],
          });
        } else if (
          command === 'docker' &&
          ['install', 'start', 'stop', 'restart', 'recreate', 'pull', 'redeploy'].includes(
            String(body.action),
          )
        ) {
          setInventoryId(undefined);
        }
      }
      if (command.startsWith('validate')) {
        if (command === 'validateProject') setComposeValidation({ ...item, project: body.name });
        else setNotice(item.valid ? 'Validación aceptada.' : 'No se confirmó la validación.');
        return item.valid === true;
      }
      const inspection =
        (command === 'application' && ['logs', 'status'].includes(String(body.action))) ||
        (command === 'docker' &&
          ['logs', 'inventory', 'compose', 'inspect'].includes(String(body.action)));
      if (!inspection) setNotice('Solicitud aceptada.');
      return true;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) intent.current = undefined;
      setNotice(
        cause instanceof ApiError
          ? cause.code
          : 'Respuesta incierta. Consulta la actividad del recurso.',
      );
      return false;
    } finally {
      submitting.current = false;
      setBusy(false);
      void management.refetch();
    }
  }

  const title = instanceItem
    ? serverName(instanceItem)
    : serviceItem
      ? productTitle(serviceItem.application_id)
      : 'VPS';
  const appUrl = terminalServiceState(serviceItem ?? resource)
    ? undefined
    : publishedHttps([
        publication?.public_url,
        serviceItem?.access_url,
        serviceItem?.application_url,
        resource?.public_url,
      ]);
  const access = instanceItem?.access as Record<string, unknown> | undefined;
  const observedAddresses = observedIpv4Addresses(networkItem);
  const username = access?.username;
  const result = operationItem?.result as Record<string, unknown> | undefined;
  const inventory =
    dockerAvailable && !inventoryEvidence.isError
      ? (inventoryEvidence.data?.item.result as Record<string, unknown> | undefined)
      : undefined;
  useEffect(() => {
    if (operationStatus === 'succeeded' || operationStatus === 'failed') {
      void queryClient.invalidateQueries({
        queryKey: ['resource-management', connectionId, managementResourceId, 'projectVariables'],
      });
      if (serviceId) {
        void queryClient.invalidateQueries({
          queryKey: ['service-domains', connectionId, serviceId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['service-detail', connectionId, serviceId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['resource-management', connectionId, serviceId, 'releases'],
        });
      }
      void queryClient.invalidateQueries({
        queryKey: ['resource-management', connectionId, managementResourceId, 'projects'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['resource-management', connectionId, managementResourceId, 'environment'],
      });
      void queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
      void queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
      void queryClient.invalidateQueries({
        queryKey: ['service-instances-by-instance', connectionId, instanceId],
      });
    }
  }, [
    connectionId,
    instanceId,
    managementResourceId,
    operationId,
    operationStatus,
    queryClient,
    serviceId,
  ]);
  const logs =
    operationItem?.action === 'logs' || operationItem?.action === 'docker_logs'
      ? result?.logs
      : undefined;
  const runtimeLogProjects = records(inventory?.projects);
  const runtimeLogNames = [
    ...new Set(
      records(inventory?.containers).flatMap((container) =>
        typeof container.project === 'string' ? [container.project] : [],
      ),
    ),
  ];
  const logContainers = records(inventory?.containers).filter(
    (container) =>
      !logProject ||
      container.project === logProject ||
      runtimeLogProjects.some(
        (project) => project.project === logProject && project.name === container.project,
      ),
  );
  const selectedLogName = logContainers.some((container) => container.name === logContainerName)
    ? logContainerName
    : '';
  const wantsContainerLogs = Boolean(
    logProject || selectedLogName || !managed || !actions.includes('logs'),
  );
  const planLabel = planTitle(publishedPlan?.plan_id ?? instanceItem?.plan_id);
  const imageLabel = remoteText(publishedImage, [
    'display_name',
    'name',
    'label',
    'image_id',
    'id',
  ]);
  const assignedAddress = assignedInstanceAddress(instanceItem, networkItem);
  const resourceError = isService ? service.error : instance.error;
  const productNameById: Record<string, string> = {
    hermes: 'Hermes Agent',
    openclaw: 'OpenClaw',
    n8n: 'n8n',
    nextcloud: 'Nextcloud',
  };
  const productName = productNameById[String(serviceItem?.application_id ?? '')];
  const deliveryAction = ['awaiting_customer', 'delivered'].includes(
    String(serviceItem?.status),
  ) && (
    <ServiceDeliveryAction
      key={`delivery:${connectionId}:${serviceId}:${admin}`}
      connectionId={connectionId}
      serviceId={serviceId}
      applicationId={String(serviceItem?.application_id ?? '')}
      status={String(serviceItem?.status ?? '')}
      credentialsAvailable={
        typeof serviceItem?.credentials_available === 'boolean'
          ? serviceItem?.credentials_available
          : undefined
      }
      credentialsRecoveryPossible={
        typeof serviceItem?.credentials_recovery_possible === 'boolean'
          ? serviceItem?.credentials_recovery_possible
          : undefined
      }
      credentialReceiptRequired={
        typeof serviceItem?.credential_receipt_required === 'boolean'
          ? serviceItem?.credential_receipt_required
          : undefined
      }
      administrator={admin}
    />
  );

  const environmentNode = environmentCapabilityVisible ? (
    environment.isPending ? (
      <p role="status">Consultando variables…</p>
    ) : environment.isError ? (
      <EvidenceState
        title="No se pudo consultar el entorno"
        reason="No se pudieron leer las variables de este servicio."
        tone="warning"
      />
    ) : (
      <EnvironmentPanel
        key={`environment:${connectionId}:${managementResourceId}:${admin}:${managementGranted}:${hasScope('environment-management')}`}
        data={environment.data.item}
        schema={applicationSchema.isError ? undefined : applicationSchema.data?.item}
        enabled={
          canRequest &&
          hasScope('environment-management') &&
          Boolean(capabilities.validateEnvironment && capabilities.applyEnvironment)
        }
        run={run}
        operation={operationItem}
        revealContractPublished={capabilities.revealEnvironmentSecret === true}
        revealScopeGranted={effectiveScope?.includes('environment-secret-reveal') === true}
        canRevealSecrets={Boolean(
          admin &&
          managementTarget === 'service' &&
          managedMode &&
          capabilities.revealEnvironmentSecret === true &&
          effectiveScope?.includes('environment-secret-reveal'),
        )}
        revealSecret={
          admin && serviceId && csrf
            ? async (name, signal) => {
                const { item } = await apiClient.revealEnvironmentSecret(
                  connectionId,
                  serviceId,
                  name,
                  csrf,
                  signal,
                );
                return item.value;
              }
            : undefined
        }
      />
    )
  ) : (
    <Availability
      choose={serviceContext.selectionRequired}
      reason={String(
        policy?.unavailable_reason ?? 'Las variables no están disponibles para este recurso.',
      )}
    />
  );

  return (
    <div className="portal-resource-page">
      {!resource ? (
        <Availability
          reason={
            !connection
              ? 'Selecciona una conexión activa desde el inventario.'
              : resourceError instanceof ApiError && resourceError.status === 404
                ? 'El recurso ya no existe.'
                : resourceError instanceof ApiError && [401, 403].includes(resourceError.status)
                  ? 'La conexión no tiene permiso para consultar este recurso.'
                  : resourceError instanceof ApiError && resourceError.status === 429
                    ? 'Demasiadas consultas seguidas. Espera unos segundos y vuelve a abrir la página.'
                    : resourceError
                      ? 'No se pudo consultar el recurso. Vuelve al inventario y actualiza la conexión.'
                      : 'Cargando…'
          }
        />
      ) : (
        <div className="resource-workspace">
          <nav className="resource-context" aria-label="Navegación del VPS">
            <div className="resource-nav-identity">
              <Server size={21} />
              <span>
                <h1>{title}</h1>
                <Link className="resource-switch" to="/app/instances">
                  Cambiar servidor
                </Link>
              </span>
            </div>
            <button
              className="resource-mobile-context-toggle"
              type="button"
              aria-controls="resource-context-links"
              aria-expanded={mobileNavigationOpen}
              aria-label={
                mobileNavigationOpen ? 'Ocultar navegación del VPS' : 'Mostrar navegación del VPS'
              }
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              <span>
                Sección actual <strong>{resourceLabels[section] ?? section}</strong>
              </span>
              <ChevronDown size={17} aria-hidden="true" />
            </button>
            <div
              className="resource-context-links"
              id="resource-context-links"
              data-mobile-open={mobileNavigationOpen}
            >
              {resourceGroups.map(({ title: group, icon: Icon, sections }) => {
                const visible = sections.filter((name) => {
                  switch (name) {
                    case 'Backups & Snapshots':
                      return showSnapshots;
                    case 'Docker Manager':
                      return dockerCapabilityVisible;
                    case 'Docker Credentials':
                      return dockerAvailable;
                    case 'Docker Catalog':
                      // En un VPS sin Docker es la puerta para instalarlo, como en hPanel.
                      return kind !== 'service' || dockerAvailable;
                    case 'Application Settings':
                      return Boolean(serviceId && serviceItem);
                    case 'Logs':
                      return logsCapabilityVisible;
                    case 'Environment Variables':
                      // Con Docker, el entorno se edita dentro del proyecto.
                      return environmentCapabilityVisible && !dockerCapabilityVisible;
                    case 'Domains & TLS':
                      return Boolean(serviceId && serviceItem);
                    default:
                      return true;
                  }
                });
                if (!visible.length) return null;
                if (group === 'Resumen') {
                  return (
                    <Link
                      key={group}
                      to="/app/resources/$kind/$resourceId"
                      params={{ kind, resourceId: id }}
                      search={{
                        connection: connectionId,
                        section: 'Overview',
                        service: serviceId || undefined,
                      }}
                      aria-current={section === 'Overview' ? 'page' : undefined}
                      onClick={() => setMobileNavigationOpen(false)}
                    >
                      <Icon size={17} aria-hidden="true" /> Resumen
                    </Link>
                  );
                }
                const expanded = expandedResourceGroups.includes(group);
                return (
                  <details
                    key={group}
                    open={expanded}
                    onToggle={(event) => {
                      const isOpen = event.currentTarget.open;
                      setExpandedResourceGroups((current) => {
                        const alreadyOpen = current.includes(group);
                        if (isOpen && !alreadyOpen) return [group];
                        if (!isOpen && alreadyOpen) return current.filter((item) => item !== group);
                        return current;
                      });
                    }}
                  >
                    <summary>
                      <Icon size={17} />
                      <span>{group}</span>
                      <ChevronDown size={15} />
                    </summary>
                    {visible.map((name) => (
                      <Link
                        key={name}
                        to="/app/resources/$kind/$resourceId"
                        params={{ kind, resourceId: id }}
                        search={{
                          connection: connectionId,
                          section: name,
                          service: serviceId || undefined,
                        }}
                        aria-current={section === name ? 'page' : undefined}
                        onClick={() => setMobileNavigationOpen(false)}
                      >
                        {resourceLabels[name] ?? name}
                      </Link>
                    ))}
                  </details>
                );
              })}
              <a href="https://dev-iac.cyberfuel.com/docs" target="_blank" rel="noreferrer">
                <SquareTerminal size={17} aria-hidden="true" /> API
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
              <Link
                to="/app/resources/$kind/$resourceId"
                params={{ kind, resourceId: id }}
                search={{
                  connection: connectionId,
                  section: 'DNS Manager',
                  service: serviceId || undefined,
                }}
                aria-current={section === 'DNS Manager' ? 'page' : undefined}
                onClick={() => setMobileNavigationOpen(false)}
              >
                <Globe size={17} aria-hidden="true" /> Administrador de DNS
              </Link>
            </div>
          </nav>
          <section className="resource-workspace-panel">
            <div className="hp-page-heading">
              <h2>
                {section === 'Docker Manager'
                  ? 'Administrador de Docker'
                  : section === 'Application Settings' && productName
                    ? `Administración de ${productName}`
                    : (resourceLabels[section] ?? section)}
              </h2>
              {instanceId && section !== 'Overview' && section !== 'Terminal' && (
                <ConsoleLink
                  className="hp-console-button"
                  connectionId={connectionId}
                  instanceId={instanceId}
                >
                  Consola web <ArrowUpRight size={14} aria-hidden="true" />
                </ConsoleLink>
              )}
            </div>
            {section === 'Terminal' &&
              (instanceId ? (
                <Navigate
                  to="/app/console/$instanceId"
                  params={{ instanceId }}
                  search={{ connection: connectionId }}
                  replace
                />
              ) : (
                <p role="status">Resolviendo el VPS de este servicio…</p>
              ))}
            {!isService && relatedServices.isPending && <p role="status">Buscando aplicaciones…</p>}
            {!isService && relatedServices.isError && (
              <EvidenceState
                title="No se pudo comprobar la relación de aplicaciones"
                tone="warning"
                reason="No se pudo cargar la lista de aplicaciones."
              />
            )}
            {management.isError &&
              management.error instanceof ApiError &&
              management.error.status === 429 && (
                <EvidenceState
                  title="Consultas temporalmente limitadas"
                  tone="warning"
                  reason="Demasiadas solicitudes. Espera un momento."
                />
              )}
            {!isService && serviceContext.selectionInvalid && (
              <EvidenceState
                title="La selección de servicio ya no está asociada"
                tone="warning"
                reason="Actualiza o elige otro servicio de este VPS."
              />
            )}
            {!isService &&
              serviceScopedSections.includes(section) &&
              (serviceContext.selectionRequired || serviceContext.selectionInvalid) && (
                <label className="resource-service-selector">
                  Servicio asociado
                  <select
                    value=""
                    onChange={(event) =>
                      void navigate({
                        to: '/app/resources/$kind/$resourceId',
                        params: { kind, resourceId: id },
                        search: {
                          connection: connectionId,
                          section,
                          service: event.target.value,
                        },
                      })
                    }
                  >
                    <option value="" disabled>
                      Selecciona un servicio
                    </option>
                    {serviceContext.services.map((item) => (
                      <option key={String(item.service_id)} value={String(item.service_id)}>
                        {productTitle(item.application_id)} ·{' '}
                        {statusLabel(item.normalized_status ?? item.status)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            {section !== 'Overview' && !isService && serviceContext.selected && serviceItem && (
              <div className="resource-service-context" aria-label="Servicio asociado">
                <ProductLogo
                  productId={remoteText(serviceItem, ['application_id'])}
                  label={productTitle(serviceItem?.application_id)}
                />
                <span>
                  <strong>{productTitle(serviceItem?.application_id)}</strong>
                  <small>
                    {statusLabel(serviceItem.normalized_status ?? serviceItem.status)} ·{' '}
                    {serviceItem.management_mode === 'self_managed' ||
                    policy?.mode === 'self_managed'
                      ? 'Autoadministrada'
                      : managed
                        ? 'Administrada'
                        : 'Modalidad sin confirmar'}
                  </small>
                </span>
              </div>
            )}
            {section === 'Overview' && (
              <>
                {serviceItem?.application_id === 'openclaw' &&
                  serviceItem.status !== 'awaiting_customer' && (
                    <section className="detail-section">
                      <h3>Acceso a OpenClaw</h3>
                      {appUrl && (
                        <a href={appUrl} target="_blank" rel="noreferrer">
                          Abrir OpenClaw
                        </a>
                      )}
                      <OpenClawGatewayToken
                        key={`openclaw-token:${connectionId}:${serviceId}:${admin}:${hasScope('environment-secret-reveal')}`}
                        connectionId={connectionId}
                        serviceId={serviceId}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                        environment={environment.isError ? undefined : environment.data?.item}
                        loading={environment.isPending}
                        failed={environment.isError}
                        canReveal={Boolean(
                          admin &&
                          csrf &&
                          managedMode &&
                          capabilities.revealEnvironmentSecret === true &&
                          effectiveScope?.includes('environment-secret-reveal'),
                        )}
                        onManage={() =>
                          void navigate({
                            to: '/app/resources/$kind/$resourceId',
                            params: { kind, resourceId: id },
                            search: {
                              connection: connectionId,
                              section: 'Environment Variables',
                              service: serviceId,
                            },
                          })
                        }
                      />
                      <OpenClawAccessLink
                        key={`openclaw-access:${connectionId}:${serviceId}`}
                        connectionId={connectionId}
                        serviceId={serviceId}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                      />
                    </section>
                  )}
                <section className="portal-resource-apps" aria-label="Aplicaciones de este VPS">
                  <header className="portal-section-heading">
                    <h3>Mis aplicaciones</h3>
                    <Link
                      to={
                        isService &&
                        ['hermes', 'hermes-agent', 'openclaw'].includes(
                          String(serviceItem?.application_id ?? ''),
                        )
                          ? '/app/agents'
                          : '/app/applications'
                      }
                    >
                      Ver todo <ChevronRight size={16} aria-hidden="true" />
                    </Link>
                  </header>
                  <div className="portal-resource-app-grid">
                    {relatedApplications.map((app) => {
                      const product = remoteText(app, ['application_id']);
                      const label = productTitle(app.application_id);
                      const serviceId = app.service_id;
                      if (typeof serviceId !== 'string') return null;
                      const state = terminalServiceState(app);
                      const openUrl = state
                        ? undefined
                        : ((serviceId === serviceItem?.service_id ? appUrl : undefined) ??
                          publishedHttps([app.access_url, app.application_url, app.public_url]));
                      const docsUrl = publishedHttps([app.documentation_url]);
                      return (
                        <article className="portal-app-card" key={serviceId}>
                          <ProductLogo productId={product} label={label} />
                          <span className="portal-app-card-info">
                            <strong>{label}</strong>
                            {imageLabel && <small>Desarrollado con {imageLabel}</small>}
                            <span>
                              {typeof app.container_count === 'number' && (
                                <small>
                                  {app.container_count}{' '}
                                  {app.container_count === 1 ? 'contenedor' : 'contenedores'}
                                </small>
                              )}
                              <small
                                className="portal-app-status portal-app-state"
                                data-tone={
                                  /^(ready|running|delivered|active)$/.test(
                                    String(
                                      state ??
                                        app.application_status ??
                                        app.normalized_status ??
                                        app.status,
                                    ),
                                  )
                                    ? 'ok'
                                    : state
                                      ? 'bad'
                                      : 'pending'
                                }
                              >
                                {statusLabel(
                                  state ??
                                    app.application_status ??
                                    app.normalized_status ??
                                    app.status,
                                )}
                              </small>
                            </span>
                          </span>
                          <div className="portal-app-card-actions">
                            <Link
                              className="button"
                              to="/app/resources/$kind/$resourceId"
                              params={{ kind, resourceId: id }}
                              search={{
                                connection: connectionId,
                                section: 'Docker Manager',
                                service: serviceId,
                              }}
                            >
                              Administrador de Docker
                            </Link>
                            {openUrl && (
                              <a
                                className="hp-primary"
                                href={openUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Abrir app <ArrowUpRight size={14} aria-hidden="true" />
                              </a>
                            )}
                            <details className="hp-menu">
                              <summary aria-label={`Más opciones de ${label}`}>
                                <MoreVertical size={16} aria-hidden="true" />
                              </summary>
                              <div>
                                <Link
                                  to="/app/resources/$kind/$resourceId"
                                  params={{ kind: 'service', resourceId: serviceId }}
                                  search={{
                                    connection: connectionId,
                                    section: 'Application Settings',
                                  }}
                                >
                                  Administrar
                                </Link>
                              </div>
                            </details>
                          </div>
                          <div className="hp-app-links">
                            <ConsoleLink connectionId={connectionId} instanceId={instanceId}>
                              Terminal del VPS <ArrowUpRight size={13} aria-hidden="true" />
                            </ConsoleLink>
                            {docsUrl && (
                              <a href={docsUrl} target="_blank" rel="noreferrer">
                                Documentación <ArrowUpRight size={13} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </article>
                      );
                    })}
                    {relatedApplications.length === 0 && (
                      <Link
                        className="portal-application-add"
                        to="/app/resources/$kind/$resourceId"
                        params={{ kind, resourceId: id }}
                        search={{
                          connection: connectionId,
                          section: 'Docker Catalog',
                          service: serviceId || undefined,
                        }}
                      >
                        <span aria-hidden="true">+</span>
                        <strong>Aplicaciones</strong>
                      </Link>
                    )}
                  </div>
                </section>
                <section className="portal-server-card" aria-label="Servidor">
                  <header>
                    <div>
                      <Server size={22} />
                      <span>
                        <h3>
                          {imageLabel ||
                            (instanceItem ? serverName(instanceItem) : 'Servidor asociado')}
                          {typeof instanceItem?.status === 'string' && (
                            <span
                              className="portal-app-status hp-server-status"
                              data-tone={
                                /^(ready|running|active)$/.test(instanceItem.status)
                                  ? 'ok'
                                  : 'pending'
                              }
                            >
                              {statusLabel(instanceItem.status)}
                            </span>
                          )}
                        </h3>
                        <small>
                          {[planLabel, instanceItem ? serverName(instanceItem) : undefined]
                            .filter(Boolean)
                            .join(' • ')}
                        </small>
                      </span>
                    </div>
                    {instanceId && (
                      <InstancePowerActions
                        key={`overview-actions:${connectionId}:${instanceId}`}
                        connectionId={connectionId}
                        instanceId={instanceId}
                        instanceStatus={instanceItem?.normalized_status ?? instanceItem?.status}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                        connectionAllowed={Boolean(maintenanceConnectionAvailable)}
                        className="portal-overview-actions"
                      />
                    )}
                  </header>
                  <div className="hp-access-bar">
                    <span>
                      Acceso SSH:
                      <CopyValue
                        value={
                          observedAddresses[0] || assignedAddress
                            ? `ssh ${typeof username === 'string' ? username : 'root'}@${observedAddresses[0] ?? assignedAddress}`
                            : undefined
                        }
                        label="el acceso SSH"
                      />
                    </span>
                    <span>
                      Dirección IP:
                      <CopyValue
                        value={observedAddresses[0] ?? assignedAddress}
                        label="la IP del servidor"
                      />
                    </span>
                    <span>
                      ¿Olvidó la contraseña root?
                      <Link
                        to="/app/resources/$kind/$resourceId"
                        params={{ kind, resourceId: id }}
                        search={{
                          connection: connectionId,
                          section: 'Main Settings',
                          service: serviceId || undefined,
                        }}
                      >
                        Restablecer contraseña
                      </Link>
                    </span>
                  </div>
                  <UsageCards
                    current={
                      overviewMetrics.isError
                        ? undefined
                        : (overviewMetrics.data?.item.current as
                            Record<string, unknown> | undefined)
                    }
                    series={
                      overviewMetrics.isError ? [] : records(overviewMetrics.data?.item.series)
                    }
                    open={(title) => (
                      <Link
                        className="hp-card-link"
                        aria-label={`Ver el historial: ${title}`}
                        to="/app/resources/$kind/$resourceId"
                        params={{ kind, resourceId: id }}
                        search={{
                          connection: connectionId,
                          section: 'Monitoring',
                          service: serviceId || undefined,
                        }}
                      >
                        <ChevronRight size={16} aria-hidden="true" />
                      </Link>
                    )}
                  />
                </section>
                <nav className="hp-quick-links" aria-label="Accesos del VPS">
                  <Link
                    to="/app/resources/$kind/$resourceId"
                    params={{ kind, resourceId: id }}
                    search={{
                      connection: connectionId,
                      section: 'SSH Access',
                      service: serviceId || undefined,
                    }}
                  >
                    <span>Clave SSH</span>
                    <strong>Administrar</strong>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/app/resources/$kind/$resourceId"
                    params={{ kind, resourceId: id }}
                    search={{
                      connection: connectionId,
                      section: 'Security',
                      service: serviceId || undefined,
                    }}
                  >
                    <span>Reglas del firewall</span>
                    <strong>{listed(overviewFirewall, 'rules')}</strong>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/app/resources/$kind/$resourceId"
                    params={{ kind, resourceId: id }}
                    search={{
                      connection: connectionId,
                      section: 'Backups & Snapshots',
                      service: serviceId || undefined,
                    }}
                  >
                    <span>Snapshots y respaldos</span>
                    <strong>{listed(overviewSnapshots, 'snapshots')}</strong>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </nav>
                <div className="hp-detail-cards">
                  <section aria-labelledby="hp-vps-details">
                    <h3 id="hp-vps-details">Detalles del VPS</h3>
                    <dl>
                      <div>
                        <dt>Nombre de host</dt>
                        <dd>
                          {osHostname ?? (instanceItem ? serverName(instanceItem) : 'Sin datos')}
                        </dd>
                      </div>
                      <div>
                        <dt>Sistema operativo</dt>
                        <dd>
                          {imageLabel || 'Sin datos'}
                          <Link
                            to="/app/resources/$kind/$resourceId"
                            params={{ kind, resourceId: id }}
                            search={{
                              connection: connectionId,
                              section: 'OS & Software',
                              service: serviceId || undefined,
                            }}
                          >
                            Cambiar
                          </Link>
                        </dd>
                      </div>
                    </dl>
                  </section>
                  <section aria-labelledby="hp-plan-details">
                    <h3 id="hp-plan-details">Detalles del plan</h3>
                    <dl>
                      <div>
                        <dt>Plan actual</dt>
                        <dd>{planLabel || 'Sin datos'}</dd>
                      </div>
                    </dl>
                  </section>
                </div>
                {isService && management.isError && (
                  <Availability
                    reason={
                      management.error instanceof ApiError
                        ? management.error.code
                        : 'No se pudo verificar la modalidad.'
                    }
                  />
                )}
                {deliveryAction}
                <details className="portal-resource-help">
                  <summary>
                    <span className="hp-row-icon">
                      <BookOpen size={18} aria-hidden="true" />
                    </span>
                    <span className="hp-row-text">
                      <strong>Ayuda y recursos</strong>
                      <small>Explora las guías de tu VPS.</small>
                    </span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>Consulta las guías de tus servicios.</p>
                  <a href="https://dev-iac.cyberfuel.com/docs" target="_blank" rel="noreferrer">
                    Documentación
                  </a>
                </details>
              </>
            )}
            {section === 'OS & Software' && (
              <>
                <div className="os-software-overview-grid">
                  <section
                    className="portal-server-card os-software-card"
                    aria-label="Aplicaciones instaladas"
                  >
                    <span className="eyebrow">SOFTWARE INSTALADO</span>
                    <h3>Aplicación actual</h3>
                    {relatedApplications.filter(
                      (app) =>
                        String(app.status ?? app.normalized_status ?? '').toLowerCase() !==
                        'deleted',
                    ).length > 0 ? (
                      <ul className="os-installed-applications">
                        {relatedApplications
                          .filter(
                            (app) =>
                              String(app.status ?? app.normalized_status ?? '').toLowerCase() !==
                              'deleted',
                          )
                          .map((app, index) => {
                            const appId = String(app.service_id ?? '');
                            const label = productTitle(app.application_id);
                            return (
                              <li key={appId || index}>
                                <ProductLogo
                                  productId={remoteText(app, ['application_id'])}
                                  label={label}
                                />
                                <span>
                                  <strong>{label}</strong>
                                  <small>{statusLabel(app.normalized_status ?? app.status)}</small>
                                </span>
                                {appId ? (
                                  <Link
                                    to="/app/resources/$kind/$resourceId"
                                    params={{ kind: 'service', resourceId: appId }}
                                    search={{
                                      connection: connectionId,
                                      section: 'Application Settings',
                                    }}
                                  >
                                    Administrar
                                  </Link>
                                ) : null}
                              </li>
                            );
                          })}
                      </ul>
                    ) : relatedServices.isPending && !isService ? (
                      <p role="status">Buscando aplicaciones…</p>
                    ) : relatedServices.isError && !isService ? (
                      <p role="alert">No se pudo verificar qué aplicaciones están instaladas.</p>
                    ) : (
                      <p>No tienes aplicaciones instaladas en este VPS.</p>
                    )}
                  </section>

                  <section
                    className="portal-server-card os-software-card"
                    aria-label="Sistema operativo actual"
                  >
                    <span className="eyebrow">SISTEMA OPERATIVO</span>
                    <h3>Sistema operativo actual</h3>
                    <p className="hp-current-system">
                      {publishedImage && <SystemLogo name={imageLabel} />}
                      <strong>{imageLabel || 'Sin identificar'}</strong>
                    </p>
                  </section>
                </div>

                <section
                  className="os-software-options"
                  aria-label="Operaciones de sistema y software"
                >
                  <h3 className="hp-change-title">Cambiar sistema operativo</h3>
                  <SystemTabs
                    system={
                      <article className="portal-server-card os-operation-card">
                        <ImageGrid
                          images={images.data?.items ?? []}
                          current={String(instanceItem?.image_id ?? '')}
                          selected={pickedImage}
                          selectable={!isService && maintenanceCapabilities?.reinstall === true}
                          failed={images.isError}
                          onSelect={setPickedImage}
                        />
                      </article>
                    }
                    applications={
                      <article className="portal-server-card os-operation-card">
                        <div>
                          <span className="eyebrow">CATÁLOGO</span>
                          <h3>Instalar o cambiar aplicación</h3>
                          <p>Puedes instalar aplicaciones en este VPS sin crear otro.</p>
                        </div>
                        {isService || relatedApplications.length > 0 ? (
                          <>
                            <p role="status">
                              Cada VPS admite una aplicación del catálogo. Retira la actual para
                              instalar otra.
                            </p>
                            {serviceId && serviceItem ? (
                              <Link
                                className="button button-small"
                                to="/app/resources/$kind/$resourceId"
                                params={{
                                  kind: isService ? 'instance' : 'service',
                                  resourceId: isService ? instanceId : serviceId,
                                }}
                                search={{
                                  connection: connectionId,
                                  section: isService ? 'OS & Software' : 'Resource Administration',
                                }}
                              >
                                {isService
                                  ? 'Abrir catálogo del VPS'
                                  : 'Administrar ciclo de vida de la aplicación'}
                              </Link>
                            ) : null}
                          </>
                        ) : null}
                        {relatedServices.isError && !isService && (
                          <p role="alert">
                            No se pudo confirmar el inventario de aplicaciones de este VPS.
                          </p>
                        )}
                        {relatedServices.isPending && !isService && (
                          <p role="status">Verificando aplicaciones asociadas…</p>
                        )}
                        {installationContract.isPending && (
                          <p role="status">Comprobando disponibilidad…</p>
                        )}
                        {!installationContract.isPending && !installPublished && (
                          <p role="status">La instalación no está disponible en esta conexión.</p>
                        )}
                        <label className="schema-field">
                          Buscar aplicación
                          <input
                            type="search"
                            value={softwareSearch}
                            onChange={(event) => setSoftwareSearch(event.target.value)}
                            placeholder="Nombre o categoría"
                          />
                        </label>
                        {applications.isPending ? (
                          <p role="status">Consultando el catálogo…</p>
                        ) : applications.isError ? (
                          <p role="alert">No se pudo consultar el catálogo de aplicaciones.</p>
                        ) : (
                          <ul className="os-installed-applications os-available-applications">
                            {(applications.data?.items ?? [])
                              .filter(
                                (app) =>
                                  isProvisionableApplicationId(app.application_id) &&
                                  [
                                    app.display_name,
                                    app.application_id,
                                    app.category,
                                    app.description,
                                  ].some((value) =>
                                    String(value ?? '')
                                      .toLowerCase()
                                      .includes(softwareSearch.trim().toLowerCase()),
                                  ),
                              )
                              .map((app) => {
                                const product = String(app.application_id);
                                const label = productTitle(app.application_id);
                                const compatibleImage = applicationProvisioningImages(app).includes(
                                  String(instanceItem?.image_id ?? ''),
                                );
                                const eligible =
                                  compatibleImage &&
                                  instanceItem?.status === 'ready' &&
                                  !isService &&
                                  relatedServices.isSuccess &&
                                  relatedApplications.length === 0 &&
                                  instanceProvisioned &&
                                  maintenanceConnectionAvailable &&
                                  admin &&
                                  installPublished &&
                                  app.enabled === true &&
                                  !replacement.record;
                                const unavailableReason = replacement.record
                                  ? replacement.record.product === product
                                    ? 'Sustitución seleccionada'
                                    : 'Hay una sustitución en curso'
                                  : app.enabled !== true
                                    ? 'No disponible por ahora'
                                    : !compatibleImage
                                      ? 'Requiere otro sistema operativo'
                                      : !admin || !maintenanceConnectionAvailable
                                        ? 'Tu usuario no puede hacer este cambio'
                                        : !installPublished
                                          ? 'No disponible por ahora'
                                          : !relatedServices.isSuccess ||
                                              instanceItem?.status !== 'ready'
                                            ? 'A la espera de confirmar el VPS y sus aplicaciones'
                                            : isService
                                              ? 'Se instala desde el servidor'
                                              : relatedApplications.length > 0
                                                ? 'Retira antes la aplicación actual'
                                                : 'El VPS todavía no está listo';
                                return (
                                  <li key={product}>
                                    <ProductLogo productId={product} label={label} />
                                    <span>
                                      <strong>{label}</strong>
                                      <small>
                                        {app.enabled === true
                                          ? compatibleImage
                                            ? remoteText(app, ['category'], 'Aplicación')
                                            : 'No compatible con el sistema actual'
                                          : 'No disponible'}
                                      </small>
                                    </span>
                                    {eligible ? (
                                      <Link
                                        className="button button-small"
                                        to="/app/provisioning"
                                        search={{
                                          connection: connectionId,
                                          product,
                                          source: 'instances',
                                          mode: 'customer',
                                          instance: instanceId,
                                        }}
                                      >
                                        Configurar
                                      </Link>
                                    ) : !isService &&
                                      serviceId &&
                                      serviceItem &&
                                      admin &&
                                      installPublished &&
                                      app.enabled === true &&
                                      compatibleImage &&
                                      instanceItem?.status === 'ready' &&
                                      maintenanceConnectionAvailable &&
                                      capabilities.removeApplication &&
                                      applicationLifecyclePermission &&
                                      managementGranted &&
                                      removalImpact.data?.item.available === true &&
                                      !replacement.record ? (
                                      <button
                                        className="button button-small"
                                        onClick={() => setReplacementProduct(product)}
                                        aria-label={'Sustituir por ' + label}
                                      >
                                        Sustituir
                                      </button>
                                    ) : (
                                      <span className="os-catalog-unavailable">
                                        {unavailableReason}
                                      </span>
                                    )}
                                  </li>
                                );
                              })}
                          </ul>
                        )}
                        {replacementProduct && serviceItem && serviceId && !replacement.record && (
                          <div>
                            <h4>Preparar sustitución por {replacementProduct}</h4>
                            <p>
                              La nueva aplicación se configurará después de confirmar la retirada.
                              Los datos de la aplicación anterior se conservarán o eliminarán según
                              tu elección.
                            </p>
                            <button
                              className="button button-small"
                              onClick={() => setReplacementProduct('')}
                            >
                              Cancelar sustitución
                            </button>
                            <ApplicationRemovalPanel
                              serviceId={serviceId}
                              applicationName={productTitle(serviceItem.application_id)}
                              impact={removalImpact.isError ? undefined : removalImpact.data?.item}
                              loading={removalImpact.isPending}
                              failed={removalImpact.isError}
                              supported={
                                capabilities.removeApplication === true &&
                                capabilities.operation === true
                              }
                              permissionGranted={
                                managementGranted && applicationLifecyclePermission
                              }
                              isAdministrator={admin}
                              busy={Boolean(busy || pending)}
                              operation={removalOperation}
                              run={(command, body) =>
                                run(command, body, (operationId) =>
                                  replacement.start({
                                    connectionId,
                                    instanceId,
                                    serviceId,
                                    product: replacementProduct,
                                    operationId,
                                    address: assignedAddress,
                                  }),
                                )
                              }
                            />
                          </div>
                        )}
                      </article>
                    }
                  />
                  <ApplicationReplacementProgress
                    tracking={replacement}
                    productLabel={productNameById[replacement.record?.product ?? '']}
                    canInstall={admin && installPublished && maintenanceConnectionAvailable}
                  />
                </section>
                <section className="os-operation-card hp-reinstall-card" aria-label="Reinstalar SO">
                  {(reinstallOpen ||
                    (pickedImage && pickedImage !== String(instanceItem?.image_id ?? ''))) &&
                  maintenanceConnectionAvailable &&
                  !maintenance.isPending &&
                  !maintenance.isError &&
                  maintenanceCapabilities?.reinstall === true &&
                  !isService ? (
                    <InstanceReinstall
                      connectionId={connectionId}
                      instanceId={instanceId}
                      instanceName={remoteText(instanceItem, ['name', 'display_name'], '')}
                      displayName={serverName(instanceItem)}
                      currentImageId={String(instanceItem?.image_id ?? '')}
                      planId={String(instanceItem?.plan_id ?? '')}
                      images={images.data?.items}
                      capabilityAvailable={maintenanceCapabilities.reinstall === true}
                      accessGranted={admin}
                      targetReady={Boolean(maintenanceConnectionAvailable && instanceProvisioned)}
                      isService={false}
                      selectedImageId={pickedImage}
                      csrf={admin ? (csrf ?? undefined) : undefined}
                    />
                  ) : (
                    <div className="hp-reinstall-row">
                      <div>
                        <h3>Reinstalar SO</h3>
                        <p>
                          Este proceso borrará permanentemente todos los datos de tu VPS. Haz un
                          respaldo antes de continuar.
                        </p>
                        {maintenanceConnectionAvailable && maintenance.isPending ? (
                          <p role="status">Comprobando compatibilidad y permisos…</p>
                        ) : maintenance.isError ? (
                          <p role="alert">No se pudo comprobar si puedes reinstalar este VPS.</p>
                        ) : !maintenanceConnectionAvailable ? (
                          <p>La reinstalación necesita una conexión validada.</p>
                        ) : maintenanceCapabilities?.reinstall !== true ? (
                          <p>La reinstalación no está disponible para este VPS.</p>
                        ) : isService ? (
                          <p>
                            La reinstalación se administra desde el contexto del VPS. La operación
                            del orquestador puede retirar una aplicación asociada si su impacto lo
                            exige.
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="button button-secondary button-small"
                        disabled={
                          !(
                            maintenanceConnectionAvailable &&
                            !maintenance.isPending &&
                            !maintenance.isError &&
                            maintenanceCapabilities?.reinstall === true &&
                            !isService
                          )
                        }
                        onClick={() => setReinstallOpen(true)}
                      >
                        Reinstalar
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}
            {section === 'Resource Administration' && (
              <>
                <ResourceLifecycle
                  kind={kind}
                  resourceId={id}
                  connectionId={connectionId}
                  serviceId={serviceId || undefined}
                  service={serviceItem}
                  policy={policy}
                />
                {serviceItem && serviceId && (
                  <ApplicationRemovalPanel
                    serviceId={serviceId}
                    applicationName={productTitle(serviceItem.application_id)}
                    impact={removalImpact.isError ? undefined : removalImpact.data?.item}
                    loading={
                      removalImpact.isPending && capabilities.applicationRemovalImpact === true
                    }
                    failed={removalImpact.isError}
                    supported={
                      capabilities.applicationRemovalImpact === true &&
                      capabilities.removeApplication === true &&
                      capabilities.operation === true
                    }
                    permissionGranted={
                      managedMode && managementGranted && applicationLifecyclePermission
                    }
                    isAdministrator={admin}
                    busy={Boolean(busy || pending)}
                    operation={removalOperation}
                    run={run}
                  />
                )}
              </>
            )}
            {section === 'Docker Catalog' && (
              <DockerCatalogPanel
                connectionId={apiConnection}
                instanceId={instanceId || undefined}
              />
            )}
            {section === 'Main Settings' && (
              <>
                {maintenanceConnectionAvailable &&
                  maintenanceCapabilities?.rootPassword === true && (
                    <InstanceRootPassword
                      connectionId={connectionId}
                      instanceId={instanceId}
                      instanceName={serverName(instanceItem)}
                      csrf={admin ? (csrf ?? undefined) : undefined}
                      canReadStoredPassword={maintenanceCapabilities?.rootPasswordRead === true}
                    />
                  )}
                {maintenanceConnectionAvailable && maintenance.isPending && (
                  <p role="status">Comprobando el acceso…</p>
                )}
                {!maintenance.isPending && maintenanceCapabilities?.rootPassword !== true && (
                  <Availability reason="El cambio de contraseña root no está disponible para este VPS." />
                )}
                <VpsSettingsList
                  hostname={instanceItem ? serverName(instanceItem) : undefined}
                  hostnameRow={
                    maintenanceCapabilities?.hostname === true && instanceItem ? (
                      <InstanceHostname
                        connectionId={connectionId}
                        instanceId={instanceId}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                      />
                    ) : undefined
                  }
                />
              </>
            )}
            {section === 'Emergency Mode' && (
              <EmergencyMode connectionId={connectionId} instanceId={instanceId || undefined} />
            )}
            {section === 'Post-install Scripts' && <PostInstallScripts />}
            {section === 'Docker Credentials' && <DockerCredentials />}
            {section === 'Licenses' && <Licenses />}
            {section === 'Malware Scanner' && <MalwareScanner />}
            {section === 'DDoS Events' && <DdosEvents />}
            {section === 'DNS Manager' && (
              <DnsManager
                connectionId={connectionId}
                domains={(isService && serviceItem ? [serviceItem] : relatedApplications).flatMap(
                  (app) => {
                    const domain = (app.configuration as Record<string, unknown> | undefined)
                      ?.domain;
                    return typeof app.service_id === 'string' && typeof domain === 'string'
                      ? [
                          {
                            serviceId: app.service_id,
                            domain,
                            application: productTitle(app.application_id),
                          },
                        ]
                      : [];
                  },
                )}
              />
            )}
            {section === 'IP Address' && (
              <IpAddressTable assigned={assignedAddress} observed={observedAddresses} />
            )}
            {section === 'SSH Access' &&
              maintenanceConnectionAvailable &&
              maintenanceCapabilities?.sshKeys === true && (
                <InstanceSshKeys
                  connectionId={connectionId}
                  instanceId={instanceId}
                  csrf={admin ? (csrf ?? undefined) : undefined}
                />
              )}
            {section === 'SSH Access' &&
              maintenanceConnectionAvailable &&
              maintenance.isPending && <p role="status">Comprobando el acceso SSH…</p>}
            {section === 'SSH Access' && maintenanceConnectionAvailable && maintenance.isError && (
              <Availability reason="No se pudo comprobar la gestión de claves SSH." />
            )}
            {section === 'SSH Access' &&
              maintenanceConnectionAvailable &&
              !maintenance.isPending &&
              !maintenance.isError &&
              maintenanceCapabilities?.sshKeys !== true && (
                <Availability reason="La gestión de claves SSH no está disponible." />
              )}
            {section === 'Domains & TLS' &&
              (serviceId && serviceItem ? (
                <>
                  <DomainPublicationOverview publication={publication} appUrl={appUrl} />
                  {objectValue(serviceItem.configuration)?.access_mode === 'ip' && (
                    <ServicePilotCa
                      key={connectionId + ':' + serviceId}
                      connectionId={connectionId}
                      serviceId={serviceId}
                    />
                  )}
                  <ServiceDomainsPanel
                    connectionId={connectionId}
                    serviceId={serviceId}
                    canOperate={admin}
                    canManageDelegations={admin}
                    managed={managed}
                    operationPending={Boolean(pending || busy)}
                    onApply={
                      canRequest && capabilities.applyDomain && hasScope('domain-management')
                        ? (domainId, change) => void run('applyDomain', { domainId, change })
                        : undefined
                    }
                  />
                  {(!appUrl || publication?.tls_status !== 'valid') && (
                    <EvidenceState
                      title="El dominio todavía no acredita acceso seguro listo"
                      tone="warning"
                      reason={
                        appUrl
                          ? 'El certificado todavía no es válido. La dirección no está lista.'
                          : 'El dominio todavía no tiene un acceso seguro listo.'
                      }
                    />
                  )}
                </>
              ) : (
                <Availability
                  reason={
                    relatedServices.isError
                      ? 'No se pudo consultar la lista de servicios.'
                      : relatedServices.isPending
                        ? 'Consultando servicios asociados a la instancia…'
                        : serviceContext.selectionRequired
                          ? 'Selecciona el servicio asociado para consultar su publicación y dominios.'
                          : 'Este VPS no tiene un servicio con dominios.'
                  }
                />
              ))}
            {section === 'Docker Manager' &&
              (dockerCapabilityVisible && capabilities.projects ? (
                <DockerPanel
                  applicationEnvironment={
                    serviceId && environmentCapabilityVisible ? environmentNode : undefined
                  }
                  consoleTarget={
                    admin && maintenanceConnectionAvailable && instanceId
                      ? { connectionId, instanceId }
                      : undefined
                  }
                  key={`environment:${connectionId}:${managementResourceId}:${admin}:${managementGranted}:${hasScope('environment-management')}`}
                  projectScope={
                    capabilities.projectVariables
                      ? {
                          connectionId,
                          resourceId: managementResourceId,
                          target: managementTarget,
                          canApply: capabilities.applyProjectVariables === true,
                          canReveal:
                            admin &&
                            Boolean(csrf) &&
                            capabilities.revealProjectVariable === true &&
                            (!serviceId ||
                              effectiveScope?.includes('environment-secret-reveal') === true),
                          csrf: admin ? (csrf ?? undefined) : undefined,
                        }
                      : undefined
                  }
                  canInstall={
                    !isService &&
                    String(instanceItem?.image_id ?? instanceItem?.operating_system ?? '')
                      .toLowerCase()
                      .includes('ubuntu')
                  }
                  inventory={inventory}
                  inventoryPending={Boolean(
                    inventoryId &&
                    !inventoryEvidence.isError &&
                    (inventoryEvidence.isPending ||
                      ['queued', 'running'].includes(String(inventoryEvidence.data?.item.status))),
                  )}
                  inventoryFailed={Boolean(
                    inventoryId &&
                    (inventoryEvidence.isError || inventoryEvidence.data?.item.status === 'failed'),
                  )}
                  result={operationItem}
                  logsContainer={
                    logTarget?.operationId === operationId ? logTarget?.container : undefined
                  }
                  canUpdate={Boolean(capabilities.validateProject && capabilities.updateProject)}
                  canRemove={Boolean(capabilities.removeProject)}
                  composeValidation={composeValidation}
                  composeProject={composeRead?.project}
                  composePending={Boolean(
                    composeRead &&
                    !composeOperation.isError &&
                    (composeOperation.isPending ||
                      ['queued', 'running'].includes(String(composeOperation.data?.item.status))),
                  )}
                  composeEvidence={
                    composeOperation.isError ? undefined : composeOperation.data?.item
                  }
                  composeFailed={
                    composeOperation.isError || composeOperation.data?.item.status === 'failed'
                  }
                  projects={
                    projects.isError || projects.data?.item.available === false
                      ? undefined
                      : projects.data?.item.projects
                  }
                  projectsStatus={
                    projects.isPending
                      ? 'pending'
                      : projects.isError
                        ? 'error'
                        : projects.data?.item.available === false
                          ? 'unavailable'
                          : projects.isSuccess
                            ? 'available'
                            : 'idle'
                  }
                  projectsStatusMessage={managementUnavailableMessage(
                    projects.data?.item.unavailable_reason ?? policy?.unavailable_reason,
                    policy?.mode,
                  )}
                  projectsDiagnostic={
                    projects.data?.item.unavailable_reason ?? policy?.unavailable_reason
                  }
                  run={run}
                  enabled={canRequest}
                  canCreate={Boolean(capabilities.validateProject && capabilities.createProject)}
                  selectedProject={dockerProject}
                  onManageProject={(project) =>
                    void navigate({
                      to: '/app/resources/$kind/$resourceId',
                      params: { kind, resourceId: id },
                      search: {
                        connection: connectionId,
                        section: 'Docker Manager',
                        service: serviceId || undefined,
                        dockerProject: project,
                      },
                    })
                  }
                  onCloseProject={() =>
                    void navigate({
                      to: '/app/resources/$kind/$resourceId',
                      params: { kind, resourceId: id },
                      search: {
                        connection: connectionId,
                        section: 'Docker Manager',
                        service: serviceId || undefined,
                        dockerProject: undefined,
                      },
                    })
                  }
                />
              ) : (
                <Availability
                  choose={serviceContext.selectionRequired}
                  reason={String(
                    policy?.unavailable_reason ??
                      'Requiere una aplicación administrada compatible con Docker.',
                  )}
                />
              ))}
            {section === 'Environment Variables' && environmentNode}
            {(section === 'Application Settings' || section === 'Logs') &&
              (section === 'Application Settings' ? (
                <>
                  {serviceProvisioning.isPending && (
                    <p role="status">Consultando el estado de la instalación…</p>
                  )}
                  {!serviceProvisioning.isError && serviceProvisioning.data?.item && (
                    <InstallProgress
                      status={
                        serviceProvisioning.data.item.status ?? serviceProvisioning.data.item.state
                      }
                      phase={serviceProvisioning.data.item.phase}
                    />
                  )}
                  {serviceProvisioning.isError && (
                    <EvidenceState
                      title="Estado de instalación desconocido"
                      tone="warning"
                      reason="Todavía no hay detalle de la instalación."
                    />
                  )}
                  {serviceItem && (
                    <ApplicationWorkspace
                      service={serviceItem}
                      publication={publication}
                      policy={policy}
                      policyState={
                        management.isError ? 'error' : management.isPending ? 'loading' : 'ready'
                      }
                      trace={!serviceProvisioning.isError ? provisioningTrace : undefined}
                      catalog={agentCatalog}
                      url={appUrl}
                      links={{
                        environment: environmentCapabilityVisible,
                        docker: dockerCapabilityVisible,
                        logs: logsCapabilityVisible,
                        domains: Boolean(publication),
                        releases: showReleases,
                      }}
                      kind={kind}
                      resourceId={id}
                      connection={connectionId}
                      serviceId={serviceId}
                    />
                  )}
                  {serviceItem && (
                    <ServiceOwnerOperations
                      key={`owner-actions:${connectionId}:${serviceId}`}
                      connectionId={connectionId}
                      serviceId={serviceId}
                      applicationId={String(serviceItem.application_id ?? '')}
                      serviceStatus={String(
                        serviceItem.status ?? serviceItem.normalized_status ?? '',
                      )}
                      service={serviceItem}
                      administrator={admin}
                    />
                  )}
                  {deliveryAction}
                  {serviceItem && serviceId && (
                    <ApplicationRemovalPanel
                      serviceId={serviceId}
                      applicationName={productTitle(serviceItem.application_id)}
                      impact={removalImpact.isError ? undefined : removalImpact.data?.item}
                      loading={
                        removalImpact.isPending && capabilities.applicationRemovalImpact === true
                      }
                      failed={removalImpact.isError}
                      supported={
                        capabilities.applicationRemovalImpact === true &&
                        capabilities.removeApplication === true &&
                        capabilities.operation === true
                      }
                      permissionGranted={
                        managedMode && managementGranted && applicationLifecyclePermission
                      }
                      isAdministrator={admin}
                      busy={Boolean(busy || pending)}
                      operation={removalOperation}
                      run={run}
                    />
                  )}
                  {showReleases && (
                    <ApplicationReleases
                      key={serviceId}
                      evidence={releases.isError ? undefined : releases.data?.item}
                      checking={releases.isPending}
                      failed={releases.isError}
                      enabled={canRequest && capabilities.releaseChange === true}
                      operation={operationItem}
                      run={run}
                    />
                  )}
                  <AgentOAuthContinuation
                    connectionId={apiConnection}
                    serviceId={serviceId}
                    applicationId={String(serviceItem?.application_id ?? '')}
                    jobId={contextualJobId}
                    job={contextualJob}
                    authorized={admin && managementGranted}
                    csrf={csrf ?? undefined}
                    onChanged={() => {
                      void queryClient.invalidateQueries({
                        queryKey: ['service-job', connectionId, contextualJobId],
                      });
                      void queryClient.invalidateQueries({
                        queryKey: ['service-provisioning', connectionId, serviceId],
                      });
                      void queryClient.invalidateQueries({
                        queryKey: ['service-detail', connectionId, serviceId],
                      });
                    }}
                  />
                  {showAgentManagement && serviceItem && (
                    <Suspense fallback={<p role="status">Cargando gestión del agente…</p>}>
                      <AgentManagementPanel
                        key={serviceId}
                        service={serviceItem}
                        application={agentCatalog}
                        connectionId={apiConnection}
                        serviceId={serviceId}
                        canOperate={Boolean(admin && managed && agentCatalog)}
                      />
                    </Suspense>
                  )}
                  {managedMode && capabilities.application && (
                    <ApplicationActions
                      section={section}
                      actions={actions}
                      run={run}
                      enabled={canRequest}
                    />
                  )}
                  {management.isPending && <p role="status">Comprobando permisos…</p>}
                  {management.isError && (
                    <EvidenceState
                      title="No se pudo verificar la administración de la aplicación"
                      tone="warning"
                      reason="El estado de autorización es desconocido por un error de consulta. No se habilitan acciones ni se interpreta como permiso denegado."
                    />
                  )}
                  {!management.isPending && !management.isError && !managed && (
                    <ManagementAvailabilityNotice
                      mode={policy?.mode}
                      reason={policy?.unavailable_reason}
                      title={
                        policy?.mode === 'managed' && policy?.available === false
                          ? 'Administración pausada temporalmente'
                          : policy?.mode === 'self_managed'
                            ? 'Servicio autoadministrado'
                            : 'Administración sin confirmar'
                      }
                    />
                  )}
                </>
              ) : logsCapabilityVisible ? (
                <>
                  {policy?.available === false && (
                    <ManagementAvailabilityNotice
                      mode={policy.mode}
                      reason={policy.unavailable_reason}
                    />
                  )}
                  <LogViewer
                    key={JSON.stringify([
                      connectionId,
                      managementResourceId,
                      wantsContainerLogs,
                      selectedLogName,
                    ])}
                    loadOnOpen
                    source={
                      typeof logs === 'string' &&
                      (wantsContainerLogs
                        ? operationItem?.action === 'docker_logs' &&
                          logTarget?.operationId === operationId &&
                          logTarget?.container === selectedLogName
                        : operationItem?.action === 'logs')
                        ? logs
                        : undefined
                    }
                    target={
                      wantsContainerLogs
                        ? selectedLogName || 'Contenedores del VPS'
                        : productTitle(serviceItem?.application_id)
                    }
                    busy={Boolean(busy || pending)}
                    failed={
                      operationStatus === 'failed' &&
                      (wantsContainerLogs
                        ? operationItem?.action === 'docker_logs' &&
                          logTarget?.container === selectedLogName
                        : operationItem?.action === 'logs')
                    }
                    enabled={
                      canRequest &&
                      (wantsContainerLogs
                        ? dockerAvailable && Boolean(selectedLogName)
                        : actions.includes('logs'))
                    }
                    controls={
                      dockerAvailable && (
                        <>
                          <label>
                            Proyecto
                            <select
                              value={logProject}
                              onChange={(event) => {
                                setLogProject(event.target.value);
                                setLogContainerName('');
                              }}
                            >
                              <option value="">
                                {managed && actions.includes('logs')
                                  ? 'Aplicación / todos los proyectos'
                                  : 'Todos los proyectos'}
                              </option>
                              {runtimeLogNames.map((name) => (
                                <option key={name}>{name}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Contenedor
                            <select
                              value={selectedLogName}
                              onChange={(event) => setLogContainerName(event.target.value)}
                            >
                              <option value="">Seleccionar contenedor</option>
                              {logContainers.flatMap((container) =>
                                typeof container.name === 'string'
                                  ? [<option key={container.name}>{container.name}</option>]
                                  : [],
                              )}
                            </select>
                          </label>
                          <button
                            type="button"
                            className="button button-small"
                            disabled={!canRequest}
                            onClick={() => void run('docker', { action: 'inventory' })}
                          >
                            Consultar contenedores
                          </button>
                        </>
                      )
                    }
                    read={(tail) => {
                      if (wantsContainerLogs) {
                        if (selectedLogName)
                          void run('docker', { action: 'logs', container: selectedLogName, tail });
                      } else void run('application', { action: 'logs', tail });
                    }}
                  />
                </>
              ) : (
                <Availability
                  choose={serviceContext.selectionRequired}
                  reason={String(
                    policy?.unavailable_reason ??
                      'Los registros requieren permiso de administración.',
                  )}
                />
              ))}
            {section === 'Activity' && (
              <LatestActions
                operations={[
                  ...records(policy?.operations),
                  ...(instanceActivity.isError
                    ? []
                    : records(instanceActivity.data?.item.items).map(requestAction)),
                ]}
                onInspect={managed && capabilities.operation ? setOperationId : undefined}
              />
            )}
            {section === 'Monitoring' &&
              instanceId &&
              maintenanceAvailable &&
              maintenanceCapabilities?.metrics === true && (
                <InstanceMetrics
                  key={connectionId + ':' + instanceId}
                  connectionId={connectionId}
                  instanceId={instanceId}
                />
              )}
            {section === 'Monitoring' &&
              !(maintenanceAvailable && maintenance.isPending) &&
              !(maintenanceAvailable && maintenance.isError) &&
              maintenanceCapabilities?.metrics !== true && (
                <Availability reason="Las métricas no están disponibles para este servidor." />
              )}
            {section === 'Security' && (
              <>
                {maintenanceConnectionAvailable &&
                  maintenanceAvailable &&
                  maintenanceCapabilities?.firewall === true &&
                  firewallOwnershipAllowed && (
                    <InstanceFirewall
                      key={connectionId + ':' + instanceId}
                      connectionId={connectionId}
                      instanceId={instanceId}
                      enabled={section === 'Security'}
                      csrf={admin ? (csrf ?? undefined) : undefined}
                    />
                  )}
                {section === 'Security' &&
                  maintenanceConnectionAvailable &&
                  maintenanceAvailable &&
                  maintenance.isPending && <p role="status">Comprobando firewall y acceso…</p>}
                {maintenanceConnectionAvailable && maintenanceAvailable && maintenance.isError && (
                  <Availability reason="No se pudo comprobar la seguridad del VPS." />
                )}
                {maintenanceConnectionAvailable &&
                  maintenanceAvailable &&
                  !maintenance.isPending &&
                  !maintenance.isError &&
                  maintenanceCapabilities?.firewall !== true && (
                    <Availability reason="El firewall no está disponible para este VPS." />
                  )}
                {maintenanceConnectionAvailable &&
                  maintenanceAvailable &&
                  maintenanceCapabilities?.firewall === true &&
                  !firewallOwnershipAllowed && (
                    <Availability
                      reason={
                        policy?.mode === 'self_managed'
                          ? 'El propietario administra el sistema operativo y sus reglas. IACoC no enviará solicitudes de firewall para esta modalidad.'
                          : serviceContext.selectionRequired
                            ? 'Selecciona el servicio asociado para verificar su modalidad antes de consultar el firewall.'
                            : 'Falta confirmar la administración del servidor.'
                      }
                    />
                  )}
                {!maintenanceConnectionAvailable && (
                  <Availability reason="El firewall necesita una conexión validada y autorizada." />
                )}
                {managed &&
                  capabilities.revokeManagement &&
                  admin &&
                  policy?.ownerAdministrationDefault !== true && (
                    <button
                      className="button button-small button-danger"
                      disabled={
                        busy ||
                        Boolean(pending) ||
                        records(policy?.operations).some((item) => item.status === 'running')
                      }
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Traspasar la administración de ${title} al propietario? Dejaremos de gestionar variables y proyectos. Los servicios siguen en el VPS y el traspaso es definitivo.`,
                          )
                        )
                          void run('revokeManagement', { confirm: true });
                      }}
                    >
                      Traspasar administración al propietario
                    </button>
                  )}
              </>
            )}
            {section === 'Backups & Snapshots' && instanceId && showSnapshots && (
              <InstanceSnapshots
                key={connectionId + ':' + instanceId}
                connectionId={connectionId}
                instanceId={instanceId}
                csrf={admin ? (csrf ?? undefined) : undefined}
              />
            )}
            {(section === 'Backups' || section === 'Backups & Snapshots') && (
              <section className="portal-resource-help" aria-label="Copias de seguridad">
                <h3>Respaldos automáticos</h3>
                <p>
                  Todavía no están disponibles. Usa snapshots para guardar el estado de tu servidor.
                </p>
              </section>
            )}
            {['Monitoring', 'Backups & Snapshots'].includes(section) &&
              maintenanceAvailable &&
              maintenance.isPending && <p role="status">Verificando capacidades de la KVM…</p>}
            {section === 'Monitoring' && maintenanceAvailable && maintenance.isError && (
              <Availability reason="No se pudieron consultar las métricas." />
            )}
            {section === 'Backups & Snapshots' &&
              !showSnapshots &&
              !(maintenanceAvailable && maintenance.isPending) && (
                <Availability reason="Esta sección no está disponible para este VPS." />
              )}
            {notice && !(section === 'Logs' && notice === 'Solicitud aceptada.') && (
              <p role="status">{notice}</p>
            )}
            {operationId &&
              (managed || dockerAvailable) &&
              !(
                operationStatus === 'succeeded' &&
                ['docker_logs', 'docker_inventory', 'docker_compose', 'docker_inspect'].includes(
                  String(operationItem?.action),
                )
              ) && (
                <details
                  className="resource-operation"
                  open={
                    ['docker_apply', 'domain', 'environment'].includes(
                      String(operationItem?.action),
                    )
                      ? true
                      : undefined
                  }
                >
                  <summary>Última operación</summary>
                  <strong>
                    {operationItem?.action === 'docker_apply'
                      ? 'Operación Docker: aplicar configuración'
                      : operationItem?.action === 'docker_inventory'
                        ? 'Consulta de inventario Docker'
                        : operationItem?.action === 'docker_compose'
                          ? 'Consulta de Compose'
                          : operationItem?.action === 'docker_logs'
                            ? 'Consulta de registros Docker'
                            : 'Operación'}
                    {' · '}
                    {operationStatus ? statusLabel(operationStatus) : 'pendiente de lectura'}
                  </strong>
                  {operation.isError && (
                    <p>
                      {operation.error instanceof ApiError
                        ? operation.error.code
                        : 'Lectura fallida'}
                      {' · '}
                      <button
                        type="button"
                        className="button button-small"
                        onClick={() => void operation.refetch()}
                      >
                        Consultar de nuevo
                      </button>
                    </p>
                  )}
                  {operationItem?.error ? <p>{String(operationItem.error)}</p> : null}
                  {operationStatus === 'succeeded' && (
                    <button
                      className="button button-small"
                      onClick={() =>
                        void queryClient.invalidateQueries({
                          queryKey: ['resource-management', connectionId, managementResourceId],
                        })
                      }
                    >
                      Actualizar
                    </button>
                  )}
                </details>
              )}
          </section>
        </div>
      )}
    </div>
  );
}

function ApplicationActions({
  section,
  actions,
  run,
  enabled,
}: {
  section: ResourceSection;
  actions: unknown[];
  run: ManagementRun;
  enabled: boolean;
}) {
  return (
    <div className="resource-actions">
      {section !== 'Logs' &&
        ['status', 'start', 'stop', 'restart', 'recreate']
          .filter((action) => actions.includes(action))
          .map((action) => (
            <button
              key={action}
              className="button button-small"
              disabled={!enabled}
              onClick={() => {
                if (
                  action === 'status' ||
                  window.confirm('¿Solicitar ' + action + ' para esta aplicación?')
                )
                  void run('application', { action });
              }}
            >
              {action === 'status' ? 'Consultar estado' : action}
            </button>
          ))}
    </div>
  );
}
