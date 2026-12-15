import { Link, useParams, useSearch } from '@tanstack/react-router';
import { Activity, Boxes, ChevronDown, Server, ShieldCheck } from 'lucide-react';
import { ProductLogo } from '../provisioning/catalog-components';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { PageFrame, EvidenceState } from '../components';
import { ServiceDomainsPanel } from '../domains';
import { formatRemoteDate, statusLabel } from '../format';
import { remoteText } from '../provisioning/model';
import { RuntimeUsage } from './runtime-usage';
import { InstanceMetrics, InstanceSnapshots } from './instance-maintenance';
import { InstanceSshKeys } from './instance-ssh-keys';
import { InstancePowerActions } from './instance-power-actions';
import { DockerPanel } from './docker-manager';
import { EnvironmentPanel } from './environment';
import { Facts, records, type ManagementRun } from './evidence';
import { type ResourceSection } from './sections';
import {
  useConnections,
  useInstance,
  useInstanceMaintenance,
  useManagementRead,
  useServiceDetail,
  useSession,
  useServiceInstances,
} from '../query';

const resourceGroups = [
  {
    title: 'Servidor',
    icon: Server,
    sections: ['Overview', 'Infrastructure', 'OS & Software', 'SSH Access'],
  },
  {
    title: 'Aplicaciones',
    icon: Boxes,
    sections: ['Docker Manager', 'Application Settings', 'Environment Variables', 'Logs'],
  },
  {
    title: 'Uso y recuperación',
    icon: Activity,
    sections: ['Monitoring', 'Backups & Snapshots', 'Activity'],
  },
  { title: 'Acceso y publicación', icon: ShieldCheck, sections: ['Security', 'Domains & TLS'] },
] as const satisfies readonly {
  title: string;
  icon: typeof Server;
  sections: readonly ResourceSection[];
}[];

const resourceLabels: Partial<Record<ResourceSection, string>> = {
  Overview: 'Resumen',
  Infrastructure: 'Infraestructura',
  'OS & Software': 'Sistema operativo',
  'SSH Access': 'Acceso SSH',
  'Docker Manager': 'Proyectos Docker',
  'Application Settings': 'Administrar aplicación',
  'Environment Variables': 'Variables y secretos',
  Logs: 'Registros',
  Monitoring: 'Monitorización',
  'Backups & Snapshots': 'Snapshots',
  Activity: 'Actividad',
  Security: 'Seguridad',
  'Domains & TLS': 'Dominios y TLS',
};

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
  const diskUsed = bytes(current?.root_filesystem_used_bytes);
  const diskTotal = bytes(current?.root_filesystem_size_bytes);
  const rx = bytes(current?.network_in_bytes);
  const tx = bytes(current?.network_out_bytes);
  const usage = [
    { label: 'CPU', text: cpu === undefined ? undefined : cpu + ' %', percent: cpu },
    {
      label: 'Memoria',
      text: bytes(current?.memory_used_bytes),
      percent: ratio(current?.memory_used_bytes, current?.memory_total_bytes),
    },
    {
      label: 'Disco',
      text: diskUsed && diskTotal ? diskUsed + ' / ' + diskTotal : diskUsed,
      percent: ratio(current?.root_filesystem_used_bytes, current?.root_filesystem_size_bytes),
    },
    { label: 'Tráfico de red', text: rx || tx ? `↓ ${rx ?? '—'} · ↑ ${tx ?? '—'}` : undefined },
  ];
  return (
    <div className="portal-usage-grid">
      {usage.map(({ label, text, percent }) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{text ?? 'Sin datos'}</strong>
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
  return <EvidenceState title="Capacidad no disponible" reason={reason} tone="warning" />;
}

export function ResourceManagementPage() {
  const { kind, resourceId } = useParams({ from: '/app/resources/$kind/$resourceId' });
  const { connection, section } = useSearch({ from: '/app/resources/$kind/$resourceId' });
  return (
    <ResourceWorkspace
      key={JSON.stringify([kind, resourceId, connection])}
      kind={kind}
      id={resourceId}
      connectionId={connection}
      section={section}
    />
  );
}

function ResourceWorkspace({
  kind,
  id,
  connectionId,
  section,
}: {
  kind: string;
  id: string;
  connectionId: string;
  section: ResourceSection;
}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const connection = connections.data?.find((item) => item.id === connectionId && item.active);
  const isService = kind === 'service';
  const apiConnection = connection ? connectionId : null;
  const service = useServiceDetail(isService ? apiConnection : null, id);
  const serviceItem = service.isError ? undefined : service.data?.item;
  const publication = serviceItem?.publication as Record<string, unknown> | undefined;
  const tlsObservation = publication?.tls_observation as Record<string, unknown> | undefined;
  const acmeSchedule = publication?.acme_schedule as Record<string, unknown> | undefined;
  const instanceId = isService ? String(serviceItem?.instance_id ?? '') : id;
  const instance = useInstance(apiConnection, instanceId, Boolean(instanceId));
  const instanceItem = instance.isError ? undefined : instance.data?.item;
  const resource = isService ? serviceItem : instanceItem;
  const maintenanceAvailable =
    connection?.kind === 'controlplane-v2' &&
    connection.mode === 'LIVE' &&
    connection.scopeConfirmed &&
    connection.endpoint &&
    new URL(connection.endpoint).hostname.replace(/\.$/, '') !== 'iac.cyberfuel.com' &&
    instanceItem?.status === 'ready';
  const maintenance = useInstanceMaintenance(
    connectionId,
    instanceId,
    'capabilities',
    Boolean(maintenanceAvailable),
  );
  const maintenanceCapabilities = maintenance.isError ? undefined : maintenance.data?.item;
  const showSnapshots = maintenanceAvailable && maintenanceCapabilities?.snapshots === true;
  const overviewMetrics = useInstanceMaintenance(
    connectionId,
    instanceId,
    'metrics',
    Boolean(
      section === 'Overview' && maintenanceAvailable && maintenanceCapabilities?.metrics === true,
    ),
    'hour',
  );
  const related = useServiceInstances(
    apiConnection,
    !isService && Boolean(resource) && section === 'Overview',
  );
  const relatedApplications =
    isService && serviceItem
      ? [serviceItem]
      : related.isError
        ? []
        : (related.data?.items ?? []).filter((item) => item.instance_id === instanceId);
  const queryClient = useQueryClient();
  const [operationId, setOperationId] = useState<string>();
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
  const management = useManagementRead(
    connectionId,
    id,
    'management',
    Boolean(resource && (isService || maintenanceAvailable)),
    undefined,
    isService ? 'service' : 'instance',
  );
  const policy = management.isError ? undefined : management.data?.item;
  const capabilities = (policy?.capabilities ?? {}) as Record<string, boolean>;
  const managed = policy?.mode === 'managed';
  const dockerAvailable = Boolean((managed || !isService) && capabilities.docker);
  const managementTarget = isService ? 'service' : 'instance';
  const projects = useManagementRead(
    connectionId,
    id,
    'projects',
    Boolean(dockerAvailable && capabilities.projects && section === 'Docker Manager'),
    undefined,
    managementTarget,
  );
  const environment = useManagementRead(
    connectionId,
    id,
    'environment',
    Boolean(managed && capabilities.environment && section === 'Environment Variables'),
  );
  const applicationSchema = useManagementRead(
    connectionId,
    id,
    'applicationSchema',
    Boolean(
      managed &&
      capabilities.applicationSchema &&
      ['Application Settings', 'Environment Variables'].includes(section),
    ),
  );
  const operation = useManagementRead(
    connectionId,
    id,
    'operation',
    Boolean((managed || dockerAvailable) && capabilities.operation),
    operationId,
    managementTarget,
  );
  const inventoryEvidence = useManagementRead(
    connectionId,
    id,
    'operation',
    Boolean(
      dockerAvailable &&
      capabilities.operation &&
      ['Docker Manager', 'Monitoring'].includes(section),
    ),
    inventoryId,
    managementTarget,
  );
  const operationItem =
    operation.isError || (!managed && !dockerAvailable) ? undefined : operation.data?.item;
  const operationStatus = operationItem?.status;
  const pending =
    operationId &&
    ((!operationItem && !operation.isError) ||
      operationStatus === 'queued' ||
      operationStatus === 'running');
  const canRequest = Boolean(
    admin &&
    (managed || dockerAvailable) &&
    policy?.available === true &&
    capabilities.operation &&
    !busy &&
    !pending,
  );
  const actions = Array.isArray(policy?.actions) ? policy.actions : [];

  async function run(command: Command, body: Record<string, unknown>) {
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
        id,
        command,
        body,
        csrf,
        key,
        managementTarget,
      );
      intent.current = undefined;
      if (command === 'revokeManagement' && item.mode === 'self_managed') {
        await queryClient.cancelQueries({ queryKey: ['resource-management', connectionId, id] });
        queryClient.setQueryData(
          ['resource-management', connectionId, id, 'management', undefined],
          { connectionId, item },
        );
        queryClient.removeQueries({
          predicate: ({ queryKey }) =>
            queryKey[0] === 'resource-management' &&
            queryKey[1] === connectionId &&
            queryKey[2] === id &&
            queryKey[3] !== 'management',
        });
        const keys = ['instance-maintenance', connectionId, instanceId, 'sshKeys'];
        await queryClient.cancelQueries({ queryKey: keys });
        queryClient.removeQueries({ queryKey: keys });
        setOperationId(undefined);
        setInventoryId(undefined);
        setComposeRead(undefined);
        setComposeValidation(undefined);
        void queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, id] });
        setNotice('IACP confirmó el traspaso a administración del propietario.');
        return true;
      }
      if (typeof item.guest_operation_id === 'string') {
        setOperationId(item.guest_operation_id);
        if (body.action === 'inventory' && command === 'docker')
          setInventoryId(item.guest_operation_id);
        if (body.action === 'compose' && command === 'docker' && typeof body.project === 'string')
          setComposeRead({ project: body.project, operationId: item.guest_operation_id });
      }
      if (command.startsWith('validate')) {
        if (command === 'validateProject') setComposeValidation({ ...item, project: body.name });
        else
          setNotice(
            item.valid ? 'Validación aceptada por IACP.' : 'IACP no confirmó la validación.',
          );
        return item.valid === true;
      }
      setNotice('Solicitud aceptada por IACP.');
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
    ? remoteText(resource, ['name', 'service_id', 'instance_id'])
    : 'Resource Management';
  const appUrl = [resource?.access_url, resource?.application_url, resource?.public_url].find(
    (value): value is string => {
      if (typeof value !== 'string') return false;
      try {
        const url = new URL(value);
        return (
          url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
        );
      } catch {
        return false;
      }
    },
  );
  const access = instanceItem?.access as Record<string, unknown> | undefined;
  const firstAddress = Array.isArray(instanceItem?.ip_addresses)
    ? instanceItem.ip_addresses[0]
    : undefined;
  const address = firstAddress ?? instanceItem?.ip_address;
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
      void queryClient.invalidateQueries({ queryKey: ['service-domains', connectionId, id] });
      void queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, id] });
      void queryClient.invalidateQueries({
        queryKey: ['resource-management', connectionId, id, 'projects'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['resource-management', connectionId, id, 'environment'],
      });
    }
  }, [connectionId, id, operationStatus, queryClient]);
  const logs =
    operationItem?.action === 'logs' || operationItem?.action === 'docker_logs'
      ? result?.logs
      : undefined;

  return (
    <PageFrame
      title={title}
      eyebrow="RESOURCE MANAGEMENT"
      description="Administración según evidencia y permisos de IACP"
    >
      <div className="resource-breadcrumb">
        <Link to={isService ? '/app/applications' : '/app/instances'}>
          {isService ? 'Applications' : 'Virtual Machines'}
        </Link>{' '}
        / {title}
      </div>
      {!resource ? (
        <Availability
          reason={
            connection
              ? 'Esperando detalle autorizado de IACP.'
              : 'Selecciona una conexión activa desde el inventario.'
          }
        />
      ) : (
        <div className="resource-workspace">
          <nav className="resource-context" aria-label="Resource navigation">
            <div className="resource-nav-identity">
              <Server size={21} />
              <span>
                <strong>{title}</strong>
                <small>{statusLabel(resource.normalized_status ?? resource.status)}</small>
              </span>
            </div>
            {resourceGroups.map(({ title: group, icon: Icon, sections }) => {
              const visible = sections.filter((name) => {
                switch (name) {
                  case 'Backups & Snapshots':
                    return showSnapshots;
                  case 'Docker Manager':
                    return dockerAvailable;
                  case 'Application Settings':
                  case 'Logs':
                    return isService && managed && capabilities.application;
                  case 'Environment Variables':
                    return isService && managed && capabilities.environment;
                  case 'Domains & TLS':
                    return isService;
                  default:
                    return true;
                }
              });
              if (!visible.length) return null;
              return (
                <details key={group} open>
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
                      search={{ connection: connectionId, section: name }}
                      aria-current={section === name ? 'page' : undefined}
                    >
                      {resourceLabels[name] ?? name}
                    </Link>
                  ))}
                </details>
              );
            })}
          </nav>
          <section className="glass-surface resource-workspace-panel">
            <h2>{resourceLabels[section] ?? section}</h2>
            {section === 'Overview' && (
              <>
                {relatedApplications.length > 0 && (
                  <div className="portal-resource-apps">
                    <h3>Aplicaciones del servidor</h3>
                    {relatedApplications.map((app) => {
                      const product = remoteText(app, ['application_id']);
                      const label = remoteText(app, ['display_name', 'name', 'application_id']);
                      const serviceId = app.service_id;
                      if (typeof serviceId !== 'string') return null;
                      return (
                        <article key={serviceId}>
                          <ProductLogo productId={product} label={label} />
                          <span>
                            <strong>{label}</strong>
                            <small>{statusLabel(app.normalized_status ?? app.status)}</small>
                          </span>
                          {!isService && (
                            <Link
                              to="/app/resources/$kind/$resourceId"
                              params={{ kind: 'service', resourceId: serviceId }}
                              search={{ connection: connectionId, section: 'Overview' }}
                            >
                              Administrar
                            </Link>
                          )}
                          {isService && appUrl && (
                            <a href={appUrl} target="_blank" rel="noreferrer">
                              Abrir aplicación
                            </a>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
                <section className="portal-server-card">
                  <header>
                    <div>
                      <Server size={22} />
                      <span>
                        <h3>{title}</h3>
                        <small>
                          {statusLabel(
                            instanceItem?.power_state ??
                              resource.normalized_status ??
                              resource.status,
                          )}
                        </small>
                      </span>
                    </div>
                    {instanceItem && instanceId && (
                      <InstancePowerActions
                        key={instanceId}
                        connectionId={connectionId}
                        instanceId={instanceId}
                        csrf={admin ? (csrf ?? undefined) : undefined}
                        ready={instanceItem.status === 'ready'}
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
                  <Facts
                    values={[
                      ['Plan', instanceItem?.plan_id],
                      [
                        'IP',
                        Array.isArray(instanceItem?.ip_addresses)
                          ? instanceItem.ip_addresses.join(', ')
                          : instanceItem?.ip_address,
                      ],
                      [
                        'Sistema operativo',
                        instanceItem?.operating_system ?? instanceItem?.image_id,
                      ],
                      [
                        'Modalidad de administración',
                        policy?.mode === 'managed'
                          ? 'Administrada'
                          : policy?.mode === 'self_managed'
                            ? 'Autoadministrada'
                            : undefined,
                      ],
                      ['Dominio', publication?.fqdn ?? resource.domain],
                      [
                        'Estado de la infraestructura',
                        instanceItem?.status ? statusLabel(instanceItem.status) : undefined,
                      ],
                    ]}
                  />
                </section>
                {policy?.mode === 'managed' && (
                  <p>IACP administra las operaciones publicadas para esta aplicación.</p>
                )}
                {policy?.mode === 'self_managed' && (
                  <p>
                    El propietario administra la aplicación, sus archivos y contenedores. IACP
                    conserva la información de infraestructura publicada.
                  </p>
                )}
                {isService && management.isError && (
                  <Availability
                    reason={
                      management.error instanceof ApiError
                        ? management.error.code
                        : 'No se pudo verificar la modalidad.'
                    }
                  />
                )}
                <div className="resource-actions">
                  {appUrl && (
                    <a
                      className="button button-small"
                      href={appUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir aplicación
                    </a>
                  )}
                  {(isService
                    ? [
                        ...(managed && capabilities.docker ? ['Docker Manager'] : []),
                        'Domains & TLS',
                        ...(managed && capabilities.application ? ['Logs'] : []),
                        'Activity',
                      ]
                    : ['Infrastructure', 'Monitoring', 'Activity']
                  ).map((view) => (
                    <Link
                      key={view}
                      className="button button-small"
                      to="/app/resources/$kind/$resourceId"
                      params={{ kind, resourceId: id }}
                      search={{ connection: connectionId, section: view as ResourceSection }}
                    >
                      {view}
                    </Link>
                  ))}
                </div>
              </>
            )}
            {(section === 'Infrastructure' ||
              section === 'OS & Software' ||
              section === 'SSH Access') && (
              <Facts
                values={[
                  ['Instancia', instanceId],
                  ['VMID', instanceItem?.vmid],
                  ['Imagen', instanceItem?.image_id],
                  ['Sistema operativo', instanceItem?.operating_system],
                  [
                    'IP',
                    Array.isArray(instanceItem?.ip_addresses)
                      ? instanceItem.ip_addresses.join(', ')
                      : instanceItem?.ip_address,
                  ],
                  ['vCPU', instanceItem?.vcpus],
                  ['RAM (MB)', instanceItem?.memory_mb],
                  ['Disco (GB)', instanceItem?.disk_gb],
                ]}
              />
            )}
            {section === 'SSH Access' && sshCommand && (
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
            )}
            {section === 'SSH Access' &&
              maintenanceAvailable &&
              maintenanceCapabilities?.sshKeys === true &&
              (!isService || managed) && (
                <InstanceSshKeys
                  connectionId={connectionId}
                  instanceId={instanceId}
                  csrf={admin ? (csrf ?? undefined) : undefined}
                />
              )}
            {section === 'Domains & TLS' &&
              (isService ? (
                <>
                  <Facts
                    values={[
                      ['Publicación', publication?.fqdn],
                      ['Estado DNS', publication?.dns_status],
                      ['Estado TLS', publication?.tls_status],
                      ['Vencimiento observado', formatRemoteDate(tlsObservation?.valid_until)],
                      ['Renovación observada', formatRemoteDate(tlsObservation?.renewed_at)],
                      ['Última observación TLS', formatRemoteDate(tlsObservation?.observed_at)],
                      ['Staging verificado', formatRemoteDate(publication?.staging_verified_at)],
                      ['Emisor programado', acmeSchedule?.issuer],
                      ['Próximo intento ACME', formatRemoteDate(acmeSchedule?.next_attempt_at)],
                    ]}
                  />
                  <ServiceDomainsPanel
                    connectionId={connectionId}
                    serviceId={id}
                    canOperate={admin && managed}
                    managed={managed}
                    operationPending={Boolean(pending || busy)}
                    onApply={
                      canRequest && capabilities.applyDomain
                        ? (domainId, change) => void run('applyDomain', { domainId, change })
                        : undefined
                    }
                  />
                </>
              ) : (
                <Availability reason="La gestión de dominios se publica por servicio." />
              ))}
            {section === 'Docker Manager' &&
              (dockerAvailable && capabilities.operation ? (
                <DockerPanel
                  canInstall={
                    !isService &&
                    String(instanceItem?.image_id ?? instanceItem?.operating_system ?? '')
                      .toLowerCase()
                      .includes('ubuntu')
                  }
                  inventory={inventory}
                  observedAt={inventoryEvidence.data?.item.finished_at}
                  result={operationItem}
                  canUpdate={Boolean(capabilities.validateProject && capabilities.updateProject)}
                  canRemove={Boolean(capabilities.removeProject)}
                  composeValidation={composeValidation}
                  composeProject={
                    composeRead?.operationId === operationItem?.guest_operation_id
                      ? composeRead?.project
                      : undefined
                  }
                  projects={projects.isError ? undefined : projects.data?.item.projects}
                  run={run}
                  enabled={canRequest}
                  canCreate={Boolean(capabilities.validateProject && capabilities.createProject)}
                />
              ) : (
                <Availability
                  reason={String(
                    policy?.unavailable_reason ??
                      'IACP requiere una aplicación administrada y un contrato Docker compatible.',
                  )}
                />
              ))}
            {section === 'Environment Variables' &&
              (managed && capabilities.environment ? (
                <EnvironmentPanel
                  data={environment.isError ? undefined : environment.data?.item}
                  schema={applicationSchema.isError ? undefined : applicationSchema.data?.item}
                  enabled={
                    canRequest &&
                    Boolean(capabilities.validateEnvironment && capabilities.applyEnvironment)
                  }
                  run={run}
                />
              ) : (
                <Availability reason="IACP requiere una aplicación administrada y un contrato de variables compatible." />
              ))}
            {(section === 'Application Settings' || section === 'Logs') &&
              (managed && capabilities.application ? (
                <>
                  {section === 'Application Settings' && publication && (
                    <Facts
                      values={[
                        ['Estado de aplicación', publication.application_status],
                        ['Acceso web', publication.web_access_status],
                        ['Autenticación', publication.authentication_status],
                        ['Inferencia', publication.inference_status],
                        ['Proveedor', publication.provider_summary],
                        ['Modelo', publication.model_summary],
                      ]}
                    />
                  )}
                  {section === 'Application Settings' &&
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
                          search={{ connection: connectionId, section: 'Environment Variables' }}
                        >
                          Administrar variables publicadas
                        </Link>
                      </section>
                    )}
                  <ApplicationActions
                    section={section}
                    actions={actions}
                    run={run}
                    enabled={canRequest}
                  />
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
                </>
              ) : (
                <Availability reason="IACP requiere una aplicación administrada y un contrato compatible." />
              ))}
            {section === 'Activity' && (
              <ul className="resource-activity">
                {records(policy?.operations).map((item) => (
                  <li key={String(item.guest_operation_id)}>
                    <strong>{String(item.action)}</strong> · {statusLabel(item.status)} ·{' '}
                    {formatRemoteDate(item.created_at)}
                    {managed &&
                      capabilities.operation &&
                      typeof item.guest_operation_id === 'string' && (
                        <button
                          className="button button-small"
                          onClick={() => setOperationId(String(item.guest_operation_id))}
                        >
                          Consultar resultado
                        </button>
                      )}
                  </li>
                ))}
              </ul>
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
                {managed && capabilities.docker && (
                  <button
                    className="button button-small"
                    disabled={!canRequest}
                    onClick={() => void run('docker', { action: 'inventory' })}
                  >
                    Consultar uso actual de Docker
                  </button>
                )}
                {managed && capabilities.docker && (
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
                    ['Modalidad de aplicación', policy?.mode],
                    [
                      'Operaciones de invitado',
                      policy?.available === true
                        ? 'Disponibles según sus permisos'
                        : policy?.unavailable_reason,
                    ],
                  ]}
                />
                {managed && capabilities.revokeManagement && admin && (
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
            {notice && <p role="status">{notice}</p>}
            {operationId && (managed || dockerAvailable) && (
              <div className="resource-operation" aria-live="polite">
                <strong>
                  Operación{' '}
                  {operationStatus ? statusLabel(operationStatus) : 'pendiente de lectura'}
                </strong>
                {operation.isError && (
                  <p>
                    {operation.error instanceof ApiError ? operation.error.code : 'Lectura fallida'}
                  </p>
                )}
                {operationItem?.error ? <p>{String(operationItem.error)}</p> : null}
                <small>
                  {operationId} ·{' '}
                  {formatRemoteDate(operationItem?.finished_at ?? operationItem?.created_at)}
                </small>
                {typeof logs === 'string' && ['Logs', 'Docker Manager'].includes(section) && (
                  <pre className="resource-logs">{logs}</pre>
                )}
                {operationStatus === 'succeeded' && (
                  <button
                    className="button button-small"
                    onClick={() =>
                      void queryClient.invalidateQueries({
                        queryKey: ['resource-management', connectionId, id],
                      })
                    }
                  >
                    Actualizar evidencia
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </PageFrame>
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
  const [tail, setTail] = useState(100);
  return (
    <div className="resource-actions">
      {section === 'Logs' && actions.includes('logs') && (
        <>
          <label>
            Líneas{' '}
            <input
              type="number"
              min={1}
              max={500}
              value={tail}
              onChange={(event) => setTail(event.target.valueAsNumber)}
            />
          </label>
          <button
            className="button button-small"
            disabled={!enabled || !(tail >= 1 && tail <= 500)}
            onClick={() => void run('application', { action: 'logs', tail })}
          >
            Consultar logs
          </button>
        </>
      )}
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
