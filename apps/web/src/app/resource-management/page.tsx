import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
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
import { formatRemoteDate, statusLabel } from '../format';
import { objectValue, remoteText } from '../provisioning/model';
import { RuntimeUsage } from './runtime-usage';
import { InstanceMetrics, InstanceSnapshots } from './instance-maintenance';
import { InstanceSshKeys } from './instance-ssh-keys';
import { InstanceRootPassword } from './instance-root-password';
import { OpenClawAccessLink } from './openclaw-access-link';
import { OpenClawGatewayToken } from './openclaw-gateway-token';
import { InstancePolicyPanel } from './instance-policy';
import { ApplicationWorkspace, ApplicationReleases } from './application-workspace';
import { InstanceFirewall } from './instance-firewall';
import { InstancePowerActions } from './instance-power-actions';
import { ResourceLifecycle } from './resource-lifecycle';
import { isAuthorizedLiveControlPlaneConnection } from './live-connection';
import { InstanceReinstall } from './instance-reinstall';
import { DockerPanel } from './docker-manager';
import { EnvironmentPanel } from './environment';
import { LogViewer } from './log-viewer';
import { DockerCatalogPanel, DockerRegistryPanel } from './docker-capabilities';
import { ServiceOwnerOperations } from './service-owner-operations';
import { ServiceDeliveryAction } from './service-delivery-action';
import { ApplicationRemovalPanel } from './application-removal';
import { ApplicationReplacementProgress } from './application-replacement';
import { assignedInstanceAddress, useApplicationReplacement } from './replacement-state';
import { Facts } from './evidence';
import { CopyValue, IpAddressTable, LatestActions, VpsSettingsList } from './hpanel-views';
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
import { observedIpv4Addresses, publishedResourceValue, resolveServiceContext } from './context';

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
      'SSH Access',
      'Infrastructure',
      'Resource Administration',
    ],
  },
  {
    title: 'Sistema operativo y software',
    icon: Monitor,
    sections: [
      'OS & Software',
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
  { title: 'Seguridad', icon: ShieldCheck, sections: ['Security', 'Domains & TLS'] },
] as const satisfies readonly {
  title: string;
  icon: typeof Server;
  sections: readonly ResourceSection[];
}[];

const resourceLabels: Partial<Record<ResourceSection, string>> = {
  Overview: 'Resumen',
  'Main Settings': 'Ajustes principales',
  'IP Address': 'Dirección IP',
  Infrastructure: 'Infraestructura',
  'Resource Administration': 'Administración del recurso',
  'OS & Software': 'Sistema operativo',
  'SSH Access': 'Claves SSH',
  'Docker Manager': 'Proyectos',
  'Docker Credentials': 'Credenciales',
  'Docker Catalog': 'Catálogo',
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

function UsageCards({ current }: { current?: Record<string, unknown> }) {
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
  const usage = [
    {
      label: 'CPU',
      title: 'Uso de CPU',
      period: 'Lectura actual',
      text: cpu === undefined ? undefined : cpu + ' %',
      percent: cpu,
    },
    {
      label: 'Memoria',
      title: 'Uso de memoria',
      period: 'Lectura actual',
      text: memoryUsed && memoryTotal ? `${memoryUsed} / ${memoryTotal}` : memoryUsed,
      percent: ratio(current?.memory_used_bytes, current?.memory_total_bytes),
    },
    {
      label: 'Disco',
      title: 'Uso del disco',
      period: 'Uso actual',
      text: diskUsed && diskTotal ? diskUsed + ' / ' + diskTotal : diskUsed,
      percent: ratio(current?.root_filesystem_used_bytes, current?.root_filesystem_size_bytes),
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
      {usage.map(({ label, title, period, text, percent, detail }) => (
        <div key={label} data-metric={label.toLowerCase()}>
          <span>{title}</span>
          <strong>{text ?? 'Sin datos'}</strong>
          <small>{detail ?? period}</small>
          {percent !== undefined && (
            <meter
              min={0}
              max={100}
              value={Math.max(0, Math.min(100, percent))}
              aria-label={label}
            />
          )}
        </div>
      ))}
    </div>
  );
}

type Command = Parameters<typeof apiClient.managementCommand>[2];
function Availability({ reason }: { reason: string }) {
  return <ManagementAvailabilityNotice reason={reason} title="Capacidad no disponible" />;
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
  const [imageSearch, setImageSearch] = useState('');
  const agentCatalog = applications.data?.items.find(
    (item) => item.application_id === agentApplication,
  );
  const serviceProvisioning = useServiceProvisioning(
    apiConnection,
    serviceId,
    Boolean(serviceItem && ['Overview', 'Application Settings'].includes(section)),
  );
  const provisioningTrace = serviceProvisioning.data?.item;
  const traceError =
    provisioningTrace?.error && typeof provisioningTrace.error === 'object'
      ? (provisioningTrace.error as Record<string, unknown>)
      : undefined;
  const provisioningErrorCode = [
    traceError?.code,
    provisioningTrace?.error_code,
    provisioningTrace?.failure_code,
  ].find(
    (value): value is string => typeof value === 'string' && /^[A-Z][A-Z0-9_]{2,100}$/u.test(value),
  );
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
    'hour',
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
      ['Application Settings', 'Environment Variables'].includes(section),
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
        setNotice('IACP confirmó el traspaso a administración del propietario.');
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
        else
          setNotice(
            item.valid ? 'Validación aceptada por IACP.' : 'IACP no confirmó la validación.',
          );
        return item.valid === true;
      }
      const inspection =
        (command === 'application' && ['logs', 'status'].includes(String(body.action))) ||
        (command === 'docker' &&
          ['logs', 'inventory', 'compose', 'inspect'].includes(String(body.action)));
      if (!inspection) setNotice('Solicitud aceptada por IACP.');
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

  const title = resource
    ? remoteText(resource, ['name', 'display_name'], isService ? 'Aplicación' : 'Servidor')
    : 'Resource Management';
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
  const address = observedAddresses[0];
  const username = access?.username;
  const port = Number(instanceItem?.ssh_port ?? access?.ssh_port);
  const sshCommand =
    typeof username === 'string' &&
    /^[a-z_][a-z0-9_-]{0,31}$/i.test(username) &&
    typeof address === 'string' &&
    /^[a-z0-9:.][a-z0-9.:-]{0,252}$/i.test(address) &&
    Number.isInteger(port) &&
    port > 0 &&
    port <= 65535
      ? `ssh -p ${port} ${username}@${address}`
      : null;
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
  const planLabel = remoteText(publishedPlan, ['display_name', 'name', 'plan_id', 'id']);
  const imageLabel = remoteText(publishedImage, [
    'display_name',
    'name',
    'label',
    'image_id',
    'id',
  ]);
  const assignedAddress = assignedInstanceAddress(instanceItem, networkItem);
  const resourceError = isService ? service.error : instance.error;
  const publishedDomain = publication?.fqdn;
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

  return (
    <div className="portal-resource-page">
      {!resource ? (
        <Availability
          reason={
            !connection
              ? 'Selecciona una conexión activa desde el inventario.'
              : resourceError instanceof ApiError && resourceError.status === 404
                ? 'El recurso solicitado ya no figura en el inventario activo de IACP.'
                : resourceError instanceof ApiError && [401, 403].includes(resourceError.status)
                  ? 'La conexión no tiene permiso para consultar este recurso.'
                  : resourceError
                    ? 'No se pudo consultar el recurso. Vuelve al inventario y actualiza la conexión.'
                    : 'Cargando el recurso desde IACP.'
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
                    case 'Docker Catalog':
                      return dockerAvailable;
                    case 'Application Settings':
                      return Boolean(serviceId && serviceItem);
                    case 'Logs':
                      return logsCapabilityVisible;
                    case 'Environment Variables':
                      return environmentCapabilityVisible;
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
              <Link to="/app/domains">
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
                <Link
                  className="hp-console-button"
                  to="/app/resources/$kind/$resourceId"
                  params={{ kind, resourceId: id }}
                  search={{
                    connection: connectionId,
                    section: 'Terminal',
                    service: serviceId || undefined,
                  }}
                >
                  Consola web <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
            {instanceId && section === 'Terminal' && (
              <InstancePowerActions
                key={`resource-actions:${connectionId}:${instanceId}`}
                connectionId={connectionId}
                instanceId={instanceId}
                instanceName={remoteText(instanceItem, ['name', 'display_name', 'instance_name'])}
                instanceStatus={instanceItem?.normalized_status ?? instanceItem?.status}
                csrf={admin ? (csrf ?? undefined) : undefined}
                connectionAllowed={Boolean(maintenanceConnectionAvailable)}
                className="resource-action-bar-sticky"
              />
            )}
            {!isService && relatedServices.isPending && (
              <p role="status">Resolviendo las aplicaciones asociadas publicadas por IACP…</p>
            )}
            {!isService && relatedServices.isError && (
              <EvidenceState
                title="No se pudo comprobar la relación de aplicaciones"
                tone="warning"
                reason="IACP no devolvió el inventario paginado de servicios. Las aplicaciones no se asociarán por nombre, IP ni dominio."
              />
            )}
            {management.isError &&
              management.error instanceof ApiError &&
              management.error.status === 429 && (
                <EvidenceState
                  title="Consultas temporalmente limitadas"
                  tone="warning"
                  reason="IACP devolvió HTTP 429. Las acciones de administración esperan una nueva comprobación autorizada."
                />
              )}
            {!isService && serviceContext.selectionInvalid && (
              <EvidenceState
                title="La selección de servicio ya no está asociada"
                tone="warning"
                reason="Actualiza el inventario o elige uno de los servicios que IACP relaciona con esta instancia."
              />
            )}
            {!isService &&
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
                      Selecciona un servicio publicado
                    </option>
                    {serviceContext.services.map((item) => (
                      <option key={String(item.service_id)} value={String(item.service_id)}>
                        {remoteText(item, ['display_name', 'name', 'application_id'])} ·{' '}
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
                  label={remoteText(serviceItem, ['name', 'application_id'])}
                />
                <span>
                  <strong>{remoteText(serviceItem, ['name', 'application_id'])}</strong>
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
                {deliveryAction}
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
                      const label = remoteText(app, ['display_name', 'name', 'application_id']);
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
                            <span>
                              {typeof app.container_count === 'number' && (
                                <small>
                                  {app.container_count}{' '}
                                  {app.container_count === 1 ? 'contenedor' : 'contenedores'}
                                </small>
                              )}
                              <small className="portal-app-status portal-app-state">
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
                            <Link
                              to="/app/resources/$kind/$resourceId"
                              params={{ kind: 'service', resourceId: serviceId }}
                              search={{ connection: connectionId, section: 'Terminal' }}
                            >
                              Terminal de apps <ArrowUpRight size={13} aria-hidden="true" />
                            </Link>
                            {docsUrl && (
                              <a href={docsUrl} target="_blank" rel="noreferrer">
                                Documentación <ArrowUpRight size={13} aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </article>
                      );
                    })}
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
                  </div>
                </section>
                <section className="portal-server-card" aria-label="Servidor">
                  <header>
                    <div>
                      <Server size={22} />
                      <span>
                        <h3>
                          {remoteText(
                            instanceItem,
                            ['name'],
                            isService ? 'Servidor asociado' : title,
                          )}
                        </h3>
                        <small>
                          {planLabel}
                          {typeof instanceItem?.status === 'string' && (
                            <> · Infraestructura {statusLabel(instanceItem.status).toLowerCase()}</>
                          )}
                        </small>
                      </span>
                    </div>
                    {instanceId && (
                      <InstancePowerActions
                        key={`overview-actions:${connectionId}:${instanceId}`}
                        connectionId={connectionId}
                        instanceId={instanceId}
                        instanceName={remoteText(instanceItem, [
                          'name',
                          'display_name',
                          'instance_name',
                        ])}
                        instanceStatus={instanceItem?.normalized_status ?? instanceItem?.status}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                        connectionAllowed={Boolean(maintenanceConnectionAvailable)}
                        className="portal-overview-actions"
                      />
                    )}
                  </header>
                  <UsageCards
                    current={
                      overviewMetrics.isError
                        ? undefined
                        : (overviewMetrics.data?.item.current as
                            Record<string, unknown> | undefined)
                    }
                  />
                  <div className="hp-summary-columns">
                    <dl>
                      <div>
                        <dt>IP</dt>
                        <dd>
                          <CopyValue
                            value={observedAddresses[0] ?? assignedAddress}
                            label="la IP del servidor"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt>Nombre de usuario SSH</dt>
                        <dd>
                          <CopyValue
                            value={typeof username === 'string' ? username : undefined}
                            label="el usuario SSH"
                          />
                        </dd>
                      </div>
                      <div>
                        <dt>Contraseña root</dt>
                        <dd>
                          <Link
                            to="/app/resources/$kind/$resourceId"
                            params={{ kind, resourceId: id }}
                            search={{
                              connection: connectionId,
                              section: 'Main Settings',
                              service: serviceId || undefined,
                            }}
                          >
                            Cambiar
                          </Link>
                        </dd>
                      </div>
                    </dl>
                    <dl>
                      <div>
                        <dt>Plan actual</dt>
                        <dd>{planLabel || 'Sin evidencia'}</dd>
                      </div>
                      <div>
                        <dt>Sistema operativo</dt>
                        <dd>
                          {imageLabel || 'Sin evidencia'}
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
                      <div>
                        <dt>Snapshots</dt>
                        <dd>
                          <Link
                            to="/app/resources/$kind/$resourceId"
                            params={{ kind, resourceId: id }}
                            search={{
                              connection: connectionId,
                              section: 'Backups & Snapshots',
                              service: serviceId || undefined,
                            }}
                          >
                            Administrar
                          </Link>
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <details className="portal-server-info">
                    <summary>Más información del servidor</summary>
                    <section aria-labelledby="portal-server-info-title">
                      <div className="portal-section-heading">
                        <h3 id="portal-server-info-title">Información del servidor</h3>
                        <Link
                          to="/app/resources/$kind/$resourceId"
                          params={{ kind, resourceId: id }}
                          search={{
                            connection: connectionId,
                            section: 'Infrastructure',
                            service: serviceId || undefined,
                          }}
                        >
                          Ver infraestructura
                        </Link>
                      </div>
                      <Facts
                        values={[
                          ['Ambiente', instanceItem?.environment],
                          ['Usuario SSH', username],
                          ['IP asignada por IACP', assignedAddress],
                          ['IP observada por IACP', observedAddresses.join(', ') || undefined],
                          ['Sistema operativo', imageLabel],
                          ['Plan', planLabel || undefined],
                          [
                            'Última respuesta de QEMU Guest Agent',
                            instancePolicy.isError
                              ? undefined
                              : formatRemoteDate(instancePolicy.data?.item.guest_agent_seen_at),
                          ],
                          [
                            'Recursos asignados',
                            [
                              publishedResourceValue(instanceItem, publishedPlan, 'vcpus') ===
                              undefined
                                ? undefined
                                : `${publishedResourceValue(instanceItem, publishedPlan, 'vcpus')} vCPU`,
                              publishedResourceValue(instanceItem, publishedPlan, 'memory_mb') ===
                              undefined
                                ? undefined
                                : `${publishedResourceValue(instanceItem, publishedPlan, 'memory_mb')} MB RAM`,
                              publishedResourceValue(instanceItem, publishedPlan, 'disk_gb') ===
                              undefined
                                ? undefined
                                : `${publishedResourceValue(instanceItem, publishedPlan, 'disk_gb')} GB SSD`,
                            ]
                              .filter(Boolean)
                              .join(' · ') || undefined,
                          ],
                          [
                            'Modalidad de administración',
                            policy?.mode === 'managed'
                              ? 'Administrada'
                              : policy?.mode === 'self_managed'
                                ? 'Autoadministrada'
                                : undefined,
                          ],
                          ['Dominio', publishedDomain ?? resource.domain],
                          [
                            'Estado DNS',
                            typeof publication?.dns_status === 'string'
                              ? statusLabel(publication.dns_status)
                              : undefined,
                          ],
                          [
                            'HTTPS',
                            typeof publication?.tls_status === 'string'
                              ? statusLabel(publication.tls_status)
                              : undefined,
                          ],
                          [
                            'Estado del servicio',
                            isService &&
                            (serviceItem?.normalized_status !== undefined ||
                              serviceItem?.status !== undefined)
                              ? statusLabel(serviceItem.normalized_status ?? serviceItem.status)
                              : undefined,
                          ],
                          [
                            'Estado de la aplicación',
                            typeof publication?.application_status === 'string'
                              ? statusLabel(publication.application_status)
                              : undefined,
                          ],
                          [
                            'Estado de la infraestructura',
                            instanceItem?.status !== undefined
                              ? statusLabel(instanceItem.status)
                              : undefined,
                          ],
                        ]}
                      />
                    </section>
                  </details>
                </section>
                {isService && management.isError && (
                  <Availability
                    reason={
                      management.error instanceof ApiError
                        ? management.error.code
                        : 'No se pudo verificar la modalidad.'
                    }
                  />
                )}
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
                  <p>
                    Consulta las guías y el contrato de los servicios que administra este portal.
                  </p>
                  <a href="https://dev-iac.cyberfuel.com/docs" target="_blank" rel="noreferrer">
                    Documentación de IACP
                  </a>
                </details>
              </>
            )}
            {section === 'OS & Software' && (
              <>
                <div className="os-software-overview-grid">
                  <section
                    className="portal-server-card os-software-card"
                    aria-label="Sistema operativo actual"
                  >
                    <span className="eyebrow">SISTEMA OPERATIVO</span>
                    <h3>{imageLabel || 'Sistema operativo sin identificar'}</h3>
                    <Facts
                      values={[
                        ['Distribución', publishedImage?.distribution],
                        ['Versión', publishedImage?.version],
                        ['Imagen publicada', publishedImage?.display_name],
                        [
                          'Estado del VPS',
                          statusLabel(instanceItem?.normalized_status ?? instanceItem?.status),
                        ],
                      ]}
                    />
                    {!images.isError && (images.data?.items.length ?? 0) > 0 ? (
                      <details className="os-image-catalog">
                        <summary>
                          Imágenes disponibles (
                          {
                            (images.data?.items ?? []).filter(
                              (image) => image.enabled !== false && image.authorized !== false,
                            ).length
                          }
                          )
                        </summary>
                        <label className="schema-field">
                          Buscar imagen
                          <input
                            type="search"
                            value={imageSearch}
                            onChange={(event) => setImageSearch(event.target.value)}
                            placeholder="Distribución o versión"
                          />
                        </label>
                        <ul>
                          {(images.data?.items ?? [])
                            .filter(
                              (image) => image.enabled !== false && image.authorized !== false,
                            )
                            .filter((image) =>
                              [
                                image.display_name,
                                image.name,
                                image.distribution,
                                image.version,
                                image.image_id,
                              ].some((value) =>
                                String(value ?? '')
                                  .toLowerCase()
                                  .includes(imageSearch.trim().toLowerCase()),
                              ),
                            )
                            .map((image) => (
                              <li key={String(image.image_id ?? image.id)}>
                                <strong>
                                  {remoteText(image, ['display_name', 'name', 'image_id'])}
                                </strong>
                                {typeof image.version === 'string' ? (
                                  <span> · {image.version}</span>
                                ) : null}
                              </li>
                            ))}
                        </ul>
                        <small>
                          La compatibilidad se valida con IACP antes de una reinstalación.
                        </small>
                      </details>
                    ) : images.isError ? (
                      <p role="status">No se pudo consultar el catálogo de imágenes de IACP.</p>
                    ) : (
                      <p role="status">
                        No hay imágenes disponibles publicadas para esta conexión.
                      </p>
                    )}
                  </section>

                  <section
                    className="portal-server-card os-software-card"
                    aria-label="Aplicaciones instaladas"
                  >
                    <span className="eyebrow">SOFTWARE INSTALADO</span>
                    <h3>Aplicaciones en este VPS</h3>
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
                            const label = remoteText(
                              app,
                              ['display_name', 'name', 'application_id'],
                              'Aplicación',
                            );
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
                      <p role="status">Consultando aplicaciones asociadas en IACP…</p>
                    ) : relatedServices.isError && !isService ? (
                      <p role="alert">No se pudo verificar qué aplicaciones están instaladas.</p>
                    ) : (
                      <p>IACP no publica aplicaciones instaladas en este VPS.</p>
                    )}
                  </section>
                </div>

                <section
                  className="os-software-options"
                  aria-label="Operaciones de sistema y software"
                >
                  <article className="portal-server-card os-operation-card">
                    <div>
                      <span className="eyebrow">SISTEMA OPERATIVO</span>
                      <h3>Reinstalar sistema operativo</h3>
                      <p>
                        Reemplaza el disco de arranque y elimina los datos y snapshots
                        administrados.
                      </p>
                    </div>
                    {maintenanceConnectionAvailable && maintenance.isPending ? (
                      <p role="status">Verificando compatibilidad y permisos con IACP…</p>
                    ) : maintenance.isError ? (
                      <p role="alert">No se pudo verificar si IACP permite reinstalar este VPS.</p>
                    ) : !maintenanceConnectionAvailable ? (
                      <p>La reinstalación requiere una conexión IACP DEV validada.</p>
                    ) : maintenanceCapabilities?.reinstall !== true ? (
                      <p>
                        IACP no publica una operación compatible de reinstalación para este VPS.
                      </p>
                    ) : isService ? (
                      <p>
                        La reinstalación se administra desde el contexto del VPS. La operación del
                        orquestador puede retirar una aplicación asociada si su impacto lo exige.
                      </p>
                    ) : (
                      <InstanceReinstall
                        connectionId={connectionId}
                        instanceId={instanceId}
                        instanceName={remoteText(instanceItem, ['name', 'display_name'], '')}
                        currentImageId={String(instanceItem?.image_id ?? '')}
                        planId={String(instanceItem?.plan_id ?? '')}
                        images={images.data?.items}
                        capabilityAvailable={maintenanceCapabilities.reinstall === true}
                        accessGranted={admin}
                        targetReady={Boolean(maintenanceConnectionAvailable && instanceProvisioned)}
                        isService={false}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                      />
                    )}
                  </article>

                  <article className="portal-server-card os-operation-card">
                    <div>
                      <span className="eyebrow">CATÁLOGO IACP</span>
                      <h3>Instalar o cambiar aplicación</h3>
                      <p>
                        IACP puede instalar aplicaciones sobre una KVM existente sin crear otra
                        instancia. La compatibilidad y los permisos se validan al enviar la
                        solicitud.
                      </p>
                    </div>
                    {isService || relatedApplications.length > 0 ? (
                      <>
                        <p role="status">
                          IACP admite una aplicación de catálogo activa por VPS. Retira primero la
                          aplicación mediante el flujo de eliminación que conserva el VPS y su IP.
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
                      <p role="status">Consultando contrato de instalación…</p>
                    )}
                    {!installationContract.isPending && !installPublished && (
                      <p role="status">
                        La conexión no confirmó un contrato de instalación compatible.
                      </p>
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
                      <p role="status">Consultando catálogo de IACP…</p>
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
                            const label = remoteText(app, [
                              'display_name',
                              'name',
                              'application_id',
                            ]);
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
                                ? 'Producto deshabilitado en el catálogo'
                                : !compatibleImage
                                  ? 'La imagen del VPS no figura entre las compatibles'
                                  : !admin || !maintenanceConnectionAvailable
                                    ? 'La sesión o conexión no permite solicitar el cambio'
                                    : !installPublished
                                      ? 'Contrato de instalación sin confirmar'
                                      : !relatedServices.isSuccess ||
                                          instanceItem?.status !== 'ready'
                                        ? 'A la espera de confirmar el VPS y sus aplicaciones'
                                        : isService
                                          ? 'Abre el contexto del VPS para instalar o sustituir'
                                          : relatedApplications.length > 0
                                            ? 'La sustitución requiere autorización e impacto confirmado'
                                            : 'IACP no confirmó el aprovisionamiento del VPS';
                            return (
                              <li key={product}>
                                <ProductLogo productId={product} label={label} />
                                <span>
                                  <strong>{label}</strong>
                                  <small>
                                    {app.enabled === true
                                      ? compatibleImage
                                        ? 'Publicado en el catálogo'
                                        : 'Compatibilidad con la imagen sin confirmar'
                                      : 'No disponible en IACP'}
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
                          La nueva aplicación se configurará después de confirmar la retirada. Los
                          datos de la aplicación anterior se conservarán o eliminarán según tu
                          elección.
                        </p>
                        <button
                          className="button button-small"
                          onClick={() => setReplacementProduct('')}
                        >
                          Cancelar sustitución
                        </button>
                        <ApplicationRemovalPanel
                          serviceId={serviceId}
                          applicationName={remoteText(
                            serviceItem,
                            ['display_name', 'name', 'application_id'],
                            'Aplicación',
                          )}
                          impact={removalImpact.isError ? undefined : removalImpact.data?.item}
                          loading={removalImpact.isPending}
                          failed={removalImpact.isError}
                          supported={
                            capabilities.removeApplication === true &&
                            capabilities.operation === true
                          }
                          permissionGranted={managementGranted && applicationLifecyclePermission}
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
                  <ApplicationReplacementProgress
                    tracking={replacement}
                    productLabel={productNameById[replacement.record?.product ?? '']}
                    canInstall={admin && installPublished && maintenanceConnectionAvailable}
                  />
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
                    applicationName={remoteText(
                      serviceItem,
                      ['display_name', 'name', 'application_id'],
                      'Aplicación',
                    )}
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
            {section === 'Docker Credentials' && <DockerRegistryPanel />}
            {section === 'Docker Catalog' && <DockerCatalogPanel />}
            {section === 'Main Settings' && (
              <>
                {maintenanceConnectionAvailable &&
                  maintenanceCapabilities?.rootPassword === true && (
                    <InstanceRootPassword
                      connectionId={connectionId}
                      instanceId={instanceId}
                      instanceName={remoteText(instanceItem, ['name', 'display_name'], 'VPS')}
                      csrf={admin ? (csrf ?? undefined) : undefined}
                      canReadStoredPassword={maintenanceCapabilities?.rootPasswordRead === true}
                    />
                  )}
                {maintenanceConnectionAvailable && maintenance.isPending && (
                  <p role="status">Verificando el contrato de acceso con IACP…</p>
                )}
                {!maintenance.isPending && maintenanceCapabilities?.rootPassword !== true && (
                  <Availability reason="IACP no publica el cambio de contraseña root para este VPS." />
                )}
                <VpsSettingsList hostname={remoteText(instanceItem, ['name'], '') || undefined} />
              </>
            )}
            {section === 'IP Address' && (
              <IpAddressTable
                assigned={assignedAddress}
                observed={observedAddresses}
                hostname={typeof publishedDomain === 'string' ? publishedDomain : undefined}
              />
            )}
            {section === 'Infrastructure' && (
              <Facts
                values={[
                  ['Sistema operativo', imageLabel],
                  ['IP asignada por IACP', assignedAddress],
                  ['IP observada por IACP', observedAddresses.join(', ') || undefined],
                  ['vCPU', publishedResourceValue(instanceItem, publishedPlan, 'vcpus')],
                  ['RAM (MB)', publishedResourceValue(instanceItem, publishedPlan, 'memory_mb')],
                  ['Disco (GB)', publishedResourceValue(instanceItem, publishedPlan, 'disk_gb')],
                  ['Estado de red', networkItem?.status],
                  ['Procedencia de red', networkItem?.source],
                  ['Última observación de red', formatRemoteDate(networkItem?.observed_at)],
                  ['Usuario SSH', username],
                  [
                    'Modalidad',
                    policy?.mode === 'managed'
                      ? 'Administrada'
                      : policy?.mode === 'self_managed'
                        ? 'Autoadministrada'
                        : undefined,
                  ],
                ]}
              />
            )}
            {section === 'Infrastructure' && (
              <details className="resource-technical-details">
                <summary>Identificadores técnicos</summary>
                <Facts
                  values={[
                    ['Instancia', instanceId],
                    ['VMID', instanceItem?.vmid],
                    ['ID de imagen', instanceItem?.image_id],
                  ]}
                />
              </details>
            )}
            {section === 'SSH Access' && (
              <section aria-label="Conexión SSH" className="portal-ssh-access">
                <h3>Conexión SSH</h3>
                <Facts
                  values={[
                    ['IP observada', address],
                    ['IP asignada', assignedAddress],
                    ['Usuario publicado', username],
                    [
                      'Puerto publicado',
                      Number.isInteger(port) && port >= 1 && port <= 65535 ? port : undefined,
                    ],
                    ['Observación de red', formatRemoteDate(networkItem?.observed_at)],
                  ]}
                />
                {sshCommand ? (
                  <div className="portal-ssh-connect">
                    <code>{sshCommand}</code>
                    <button
                      className="button button-small"
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(sshCommand).then(
                          () => setNotice('Comando SSH copiado.'),
                          () => setNotice('Selecciona el comando para copiarlo.'),
                        );
                      }}
                    >
                      Copiar comando SSH
                    </button>
                  </div>
                ) : (
                  <p role="status">
                    {network.isPending
                      ? 'Consultando la red observada por IACP…'
                      : 'IACP debe publicar la IP observada, el usuario y el puerto para construir el comando SSH.'}
                  </p>
                )}
              </section>
            )}
            {['SSH Access', 'Security'].includes(section) && showPolicy && (
              <InstancePolicyPanel
                purpose="guest"
                evidence={!instancePolicy.isError ? instancePolicy.data?.item : undefined}
                pending={instancePolicy.isPending}
                failed={instancePolicy.isError}
              />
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
              maintenance.isPending && (
                <p role="status">Verificando el contrato de acceso SSH con IACP…</p>
              )}
            {section === 'SSH Access' && maintenanceConnectionAvailable && maintenance.isError && (
              <Availability reason="IACoC no pudo verificar si IACP publica la gestión de claves SSH para esta conexión." />
            )}
            {section === 'SSH Access' &&
              maintenanceConnectionAvailable &&
              !maintenance.isPending &&
              !maintenance.isError &&
              maintenanceCapabilities?.sshKeys !== true && (
                <Availability reason="IACP no publica un contrato compatible de gestión de claves SSH para esta conexión." />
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
                          ? 'IACP publica el dominio, pero no reporta TLS como válido. La URL no se presenta como lista.'
                          : 'IACP publica un nombre DNS, pero no una URL de aplicación HTTPS lista. El dominio por sí solo no confirma el bootstrap ni la autenticación.'
                      }
                    />
                  )}
                </>
              ) : (
                <Availability
                  reason={
                    relatedServices.isError
                      ? 'No se pudo consultar el inventario de servicios de IACP; no se inferirá un servicio usando IP o dominio.'
                      : relatedServices.isPending
                        ? 'Consultando servicios asociados a la instancia…'
                        : serviceContext.selectionRequired
                          ? 'Selecciona el servicio asociado para consultar su publicación y dominios.'
                          : 'IACP no publica un servicio asociado ni un contrato de dominios para esta instancia.'
                  }
                />
              ))}
            {section === 'Docker Manager' &&
              (dockerCapabilityVisible && capabilities.projects ? (
                <DockerPanel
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
                  observedAt={inventoryEvidence.data?.item.finished_at}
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
                  reason={String(
                    policy?.unavailable_reason ??
                      'IACP requiere una aplicación administrada y un contrato Docker compatible.',
                  )}
                />
              ))}
            {section === 'Docker Manager' &&
              !dockerProject &&
              (agentApplication === 'hermes' || agentApplication === 'openclaw') && (
                <section className="portal-resource-help">
                  <h3>Proveedor de IA</h3>
                  <p>Consulta el proveedor, modelo y autenticación del agente asociado.</p>
                  <Link
                    className="button button-small"
                    to="/app/resources/$kind/$resourceId"
                    params={{ kind, resourceId: id }}
                    search={{
                      connection: connectionId,
                      section: 'Application Settings',
                      service: serviceId,
                    }}
                  >
                    Gestionar proveedor
                  </Link>
                </section>
              )}
            {section === 'Environment Variables' &&
              (environmentCapabilityVisible ? (
                environment.isPending ? (
                  <p role="status">Consultando el entorno publicado por IACP…</p>
                ) : environment.isError ? (
                  <EvidenceState
                    title="No se pudo consultar el entorno"
                    reason="IACP no devolvió una lectura válida de las variables para este servicio. No se interpreta como una lista vacía."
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
                    revealScopeGranted={
                      effectiveScope?.includes('environment-secret-reveal') === true
                    }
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
                  reason={String(
                    policy?.unavailable_reason ??
                      'IACP no publica el alcance de entorno para este recurso.',
                  )}
                />
              ))}
            {(section === 'Application Settings' || section === 'Logs') &&
              (section === 'Application Settings' ? (
                <>
                  {serviceProvisioning.isPending && (
                    <p role="status">Consultando el estado de instalación publicado por IACP…</p>
                  )}
                  {!serviceProvisioning.isError && serviceProvisioning.data?.item && (
                    <Facts
                      values={[
                        [
                          'Estado de instalación',
                          statusLabel(
                            serviceProvisioning.data.item.status ??
                              serviceProvisioning.data.item.state,
                          ),
                        ],
                        ['Fase', serviceProvisioning.data.item.phase],
                        [
                          'Salud funcional',
                          serviceProvisioning.data.item.functional_status ??
                            serviceProvisioning.data.item.agent_health,
                        ],
                      ]}
                    />
                  )}
                  {provisioningErrorCode && (
                    <EvidenceState
                      title="IACP reporta una condición que bloquea la aplicación"
                      tone="warning"
                      reason="La infraestructura puede estar lista mientras el bootstrap de la aplicación permanece detenido. Consulta el código publicado en los detalles técnicos."
                    />
                  )}
                  {provisioningErrorCode && (
                    <details>
                      <summary>Detalle técnico publicado por IACP</summary>
                      <code>{provisioningErrorCode}</code>
                    </details>
                  )}
                  {serviceProvisioning.isError && (
                    <EvidenceState
                      title="Estado de instalación desconocido"
                      tone="warning"
                      reason="IACP no devolvió la traza de bootstrap. No se infiere readiness a partir de la infraestructura o el dominio."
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
                      applicationName={remoteText(
                        serviceItem,
                        ['display_name', 'name', 'application_id'],
                        'Aplicación',
                      )}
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
                  {managedMode &&
                    capabilities.application &&
                    applicationSchema.data?.item &&
                    !applicationSchema.isError && (
                      <section aria-label="Configuración publicada">
                        <h3>
                          Configuración publicada de{' '}
                          {String(applicationSchema.data.item.application_id)}
                        </h3>
                        <Facts
                          values={[
                            ['Versión del esquema', applicationSchema.data.item.schema_version],
                            [
                              'Servicios recreados',
                              Array.isArray(applicationSchema.data.item.recreated_services)
                                ? applicationSchema.data.item.recreated_services.join(', ')
                                : undefined,
                            ],
                          ]}
                        />
                        <ul>
                          {records(applicationSchema.data.item.fields).map((field) => (
                            <li key={String(field.name)}>
                              <strong>{String(field.name)}</strong> · {String(field.description)}
                            </li>
                          ))}
                        </ul>
                        <Link
                          to="/app/resources/$kind/$resourceId"
                          params={{ kind, resourceId: id }}
                          search={{
                            connection: connectionId,
                            section: 'Environment Variables',
                            service: serviceId || undefined,
                          }}
                        >
                          Administrar variables publicadas
                        </Link>
                      </section>
                    )}
                  {managedMode && capabilities.application && (
                    <ApplicationActions
                      section={section}
                      actions={actions}
                      run={run}
                      enabled={canRequest}
                    />
                  )}
                  {section === 'Application Settings' && operationItem?.action === 'status' && (
                    <Facts
                      values={[
                        ['Aplicación', result?.application_id ?? resource.application_id],
                        ['Estado publicado', result?.application_status ?? result?.status],
                        ['Docker', result?.docker_available],
                        [
                          'Contenedores',
                          records(result?.containers)
                            .map((item) => remoteText(item, ['state', 'status']))
                            .join(', '),
                        ],
                      ]}
                    />
                  )}
                  {management.isPending && (
                    <p role="status">Verificando los permisos publicados por IACP…</p>
                  )}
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
                            : 'Administración no confirmada por IACP'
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
                        : String(serviceItem?.name ?? serviceItem?.application_id ?? 'Aplicación')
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
                  reason={String(
                    policy?.unavailable_reason ??
                      'Los registros requieren permiso de administración de aplicación publicado por IACP.',
                  )}
                />
              ))}
            {section === 'Activity' && (
              <LatestActions
                operations={records(policy?.operations)}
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
            {section === 'Monitoring' && (
              <>
                <Facts
                  values={[
                    ...(maintenanceCapabilities?.metrics === true
                      ? []
                      : [['Uptime', instanceItem?.uptime] as [string, unknown]]),
                    ['QEMU Guest Agent', instanceItem?.qga_status],
                    ['Estado de red', instanceItem?.network_status],
                  ]}
                />
                {dockerAvailable && (
                  <button
                    className="button button-small"
                    disabled={!canRequest}
                    onClick={() => void run('docker', { action: 'inventory' })}
                  >
                    Consultar uso actual de Docker
                  </button>
                )}
                {dockerAvailable && (
                  <RuntimeUsage
                    inventory={inventory}
                    observedAt={inventoryEvidence.data?.item.finished_at}
                    failed={inventoryEvidence.isError}
                  />
                )}
              </>
            )}
            {section === 'Security' && (
              <>
                <Facts
                  values={[
                    [
                      'Alcance de administración publicado',
                      effectiveScope?.length
                        ? effectiveScope
                            .map((scope) => String(scope).replaceAll('-', ' '))
                            .join(', ')
                        : effectiveScope
                          ? 'Sin permisos concedidos'
                          : undefined,
                    ],
                    [
                      'Operaciones de invitado',
                      policy?.available === true
                        ? 'Disponibles según sus permisos'
                        : policy?.unavailable_reason,
                    ],
                  ]}
                />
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
                  maintenance.isPending && (
                    <p role="status">Verificando firewall y acceso invitado con IACP…</p>
                  )}
                {maintenanceConnectionAvailable && maintenanceAvailable && maintenance.isError && (
                  <Availability reason="No se pudo verificar el contrato de seguridad de la instancia." />
                )}
                {maintenanceConnectionAvailable &&
                  maintenanceAvailable &&
                  !maintenance.isPending &&
                  !maintenance.isError &&
                  maintenanceCapabilities?.firewall !== true && (
                    <Availability reason="IACP todavía no publica un contrato de firewall compatible para esta instancia." />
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
                            : 'IACP debe confirmar la administración del invitado para este recurso.'
                      }
                    />
                  )}
                {!maintenanceConnectionAvailable && (
                  <Availability reason="El firewall del invitado requiere una conexión DEV de IACP validada y autorizada." />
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
                            `¿Traspasar la administración de ${title} al propietario? IACP perderá la custodia de variables y proyectos registrados. Los servicios seguirán en la instancia y el traspaso es definitivo.`,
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
                <Facts
                  values={[
                    ['Copias externas', 'Fuera del alcance actual'],
                    ['Protección disponible', 'Snapshots administrados por IACP'],
                  ]}
                />
              </section>
            )}
            {['Monitoring', 'Backups & Snapshots'].includes(section) &&
              maintenanceAvailable &&
              maintenance.isPending && <p role="status">Verificando capacidades de la KVM…</p>}
            {section === 'Monitoring' && maintenanceAvailable && maintenance.isError && (
              <Availability reason="No se pudieron verificar las capacidades de métricas de IACP." />
            )}
            {(section === 'Terminal' ||
              (section === 'Backups & Snapshots' &&
                !showSnapshots &&
                !(maintenanceAvailable && maintenance.isPending))) && (
              <Availability reason="Esta sección requiere un contrato compatible y una KVM disponible." />
            )}
            {notice && !(section === 'Logs' && notice === 'Solicitud aceptada por IACP.') && (
              <p role="status">{notice}</p>
            )}
            {operationId && (managed || dockerAvailable) && (
              <details
                className="resource-operation"
                open={
                  ['docker_apply', 'domain', 'environment'].includes(String(operationItem?.action))
                    ? true
                    : undefined
                }
              >
                <summary>Diagnóstico de IACP</summary>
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
                    {operation.error instanceof ApiError ? operation.error.code : 'Lectura fallida'}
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
                <details className="resource-technical-details">
                  <summary>Detalles de la operación</summary>
                  <small>
                    {operationId} ·{' '}
                    {formatRemoteDate(operationItem?.finished_at ?? operationItem?.created_at)}
                  </small>
                </details>
                {operationStatus === 'succeeded' && (
                  <button
                    className="button button-small"
                    onClick={() =>
                      void queryClient.invalidateQueries({
                        queryKey: ['resource-management', connectionId, managementResourceId],
                      })
                    }
                  >
                    Actualizar evidencia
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
