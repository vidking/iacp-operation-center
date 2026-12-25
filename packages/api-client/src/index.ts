import type { RetainedAddress } from '@iacoc/contracts';
import type { components } from './generated-openapi';
import type {
  ActivationRequest,
  AgentConnections,
  AgentReauthentication,
  ApiExplorerReadRequest,
  Capability,
  Connection,
  ConnectionCreateRequest,
  ConnectionUpdateRequest,
  CreateTestCampaignRequest,
  DomainAttached,
  DomainAvailability,
  DomainDelegationOffer,
  DomainGrant,
  DomainGrantOffered,
  DomainGrantRevoked,
  DomainStatus,
  DomainVerificationAction,
  OwnerActionOffer,
  OwnerDelegationOfferResult,
  ServiceDelegations,
  InstanceDeleteRequest,
  InstanceProvisionRequest,
  FinishTestCampaignRequest,
  Overview,
  ProvisioningIntent,
  Session,
  Settings,
  SettingsUpdateRequest,
  ServiceCreateRequest,
  ServiceDomains,
  User,
  UserCreateRequest,
  UserUpdateRequest,
} from '@iacoc/contracts';

export type {
  components as IacpOpenApiComponents,
  paths as IacpOpenApiPaths,
} from './generated-openapi';

export type IacpEvent = {
  event_id: string;
  correlation_id: string | null;
  operation_id: string | null;
  instance_id: string | null;
  tenant_id: string | null;
  occurred_at: string;
  kind: string;
  status: string;
  code: string | null;
  actor: string | null;
  service: string | null;
};

export type IacpEventPage = {
  items: IacpEvent[];
  next_cursor: number | null;
};

export type IacpOperation = {
  operation_id: string;
  instance_id: string | null;
  status: string;
  normalized_status: 'queued' | 'running' | 'completed' | 'failed' | 'uncertain' | string;
  created_at: string | null;
  updated_at: string | null;
  error_code: string | null;
  error_message: string | null;
};

export type IacpObservation = {
  dependencies: unknown;
  active_operations: unknown;
  worker_liveness: 'unknown' | string;
  evidence_at: string | null;
};

export type IacpPage<T> = {
  items: T[];
  next_cursor: string | null;
};

export type BffEvidence = {
  source:
    'published' | 'derived' | 'operation-history' | 'local-intent' | 'not-published' | 'unknown';
  available: boolean;
  count: number;
  reason: string | null;
};

export type BffResourceEnvelope<T> = {
  connectionId: string;
  items: T[];
  evidence?: BffEvidence;
  page?: {
    total: number | null;
    limit: number;
    offset: number;
    nextOffset: number | null;
    nextAfter?: number | null;
  };
};

export type BffResourceItem<T> = {
  connectionId: string;
  item: T;
};

export type BffEnvironmentsEnvelope = {
  connectionId: string;
  default_environment: string;
  environments: Record<string, unknown>[];
  evidence?: BffEvidence;
};

export type BffOpenApiEnvelope = {
  connectionId: string;
  document: Record<string, unknown>;
};

export type BffApiExplorerResult = {
  connectionId: string;
  status: number;
  latencyMs: number;
  result: unknown;
};

export type BffProvisioningEnvelope = {
  connectionId: string;
  items: ProvisioningIntent[];
  evidence?: BffEvidence;
};

export type BffTestCampaignTrack = {
  connectionId: string;
  runId: string;
  submissionStatus: 'unknown' | 'accepted';
  lastAction: 'create' | 'heartbeat' | 'finish';
  createdAt: string;
  updatedAt: string;
  evidence: 'local-intent';
};

export type BffTestCampaignTracksEnvelope = {
  connectionId: string;
  items: BffTestCampaignTrack[];
  evidence: BffEvidence;
};

export type BffTestCampaignResult = {
  connectionId: string;
  status: number;
  result: unknown;
  tracking?: BffTestCampaignTrack | null;
};

export type ResourceQuery = Record<string, string | number | boolean | undefined>;

export type FirewallRuleDraft = {
  action: 'accept' | 'drop';
  protocol: 'tcp' | 'udp';
  port: number;
  port_end?: number | null;
  source?: string | null;
  comment?: string;
};

export type InstanceFirewallChange =
  | {
      action: 'settings';
      enabled?: boolean;
      defaultInbound?: 'accept' | 'drop';
      confirm: true;
    }
  | { action: 'addRule'; rule: FirewallRuleDraft; confirm: true }
  | { action: 'updateRule'; ruleId: string; rule: FirewallRuleDraft; confirm: true }
  | { action: 'removeRule'; ruleId: string; confirm: true };

export type InstanceReinstallRequest = {
  confirmName: string;
  imageId?: string;
  sshPublicKey?: string;
  rootPassword?: string;
  retireApplication?: true;
  application?: {
    application_id: 'nextcloud' | 'n8n' | 'hermes' | 'openclaw';
    configuration?: Record<string, unknown>;
    secrets?: Record<string, string>;
    publication?: Record<string, unknown> | null;
    management?: { mode: 'managed' | 'self_managed'; scope?: string[] };
    router_reference?: string | null;
  };
  confirm: true;
};

export type ConsoleSessionRequest = {
  kind: 'vps' | 'container' | 'recovery';
  container?: string;
  return_to_host?: boolean;
  ttl_seconds?: number;
};

export type ConsoleSession = {
  session_id: string;
  instance_id: string;
  kind: 'vps' | 'container' | 'recovery';
  container: string | null;
  return_to_host: boolean;
  status: 'pending' | 'active' | 'closed';
  created_at: string;
  expires_at: string;
  connected_at: string | null;
  closed_at: string | null;
  close_reason: string | null;
  bytes_in: number;
  bytes_out: number;
  stream_path: string;
};

export type ConsoleSessionCreated = ConsoleSession & { stream_url: string };

export type RootPasswordEvidence = {
  instance_id: string;
  user: 'root';
  changed: true;
  ssh_password_authentication: boolean | null;
  ssh_permit_root_login: string | null;
  root_locked: boolean | null;
};

export type RootPasswordRead = {
  instance_id: string;
  user: 'root';
  root_password: string | null;
  root_password_known: boolean;
  updated_at: string | null;
};

export type BffWorkersEnvelope = {
  connectionId: string;
  available: boolean;
  source: 'workers' | 'observability' | 'not-published';
  items: Record<string, unknown>[];
  observability: Record<string, unknown>;
  evidence?: BffEvidence;
};

export type BffIncidentsEnvelope = {
  connectionId: string;
  available: boolean;
  source: string;
  items: Record<string, unknown>[];
  summary?: {
    total: number;
    filteredTotal: number;
    failed: number;
    uncertain: number;
    stale: number;
    recent7d: number;
    unresolved: number;
    undated: number;
    failedInstances: number;
  };
  evidence?: BffEvidence;
};

export type BffApplicationsEnvelope = BffResourceEnvelope<Record<string, unknown>> & {
  catalogVersion?: number;
  catalog?: { version: number; applications: Record<string, unknown>[] };
};
export type BffServiceWorkersEnvelope = Omit<BffWorkersEnvelope, 'source'> & {
  source: 'workers';
  max_concurrent?: number | null;
};
export type ServiceCreateInput = Omit<ServiceCreateRequest, 'connectionId'>;
export type ApplicationInstallInput = components['schemas']['ApplicationInstallRequest'];
export type ApplicationRemovalInput = components['schemas']['ApplicationRemovalRequest'];
export type DomainMutationEnvelope<T> = { status: number; idempotencyKey: string; result: T };

export type BffContract = {
  session: () => Promise<Session>;
  overview: () => Promise<Overview>;
  connections: () => Promise<Connection[]>;
  users: () => Promise<User[]>;
  createUser: (input: UserCreateRequest, csrfToken: string) => Promise<User>;
  updateUser: (id: string, input: UserUpdateRequest, csrfToken: string) => Promise<User>;
  settings: () => Promise<Settings>;
  updateSettings: (input: SettingsUpdateRequest, csrfToken: string) => Promise<Settings>;
  capabilities: () => Promise<Capability[]>;
  createConnection: (input: ConnectionCreateRequest, csrfToken: string) => Promise<Connection>;
  validateConnection: (id: string, csrfToken: string) => Promise<Connection>;
  updateConnection: (
    id: string,
    input: ConnectionUpdateRequest,
    csrfToken: string,
  ) => Promise<Connection>;
  activateConnection: (
    id: string,
    csrfToken: string,
    request?: ActivationRequest,
  ) => Promise<Connection & { message: string }>;
  deactivateConnection: (id: string, csrfToken: string) => Promise<Connection>;
  deleteConnection: (id: string, csrfToken: string) => Promise<{ ok: true }>;
  environments: (connectionId: string) => Promise<BffEnvironmentsEnvelope>;
  apiDocument: (connectionId: string) => Promise<BffOpenApiEnvelope>;
  apiExplorerRead: (
    input: ApiExplorerReadRequest,
    csrfToken: string,
  ) => Promise<BffApiExplorerResult>;
  plans: (connectionId: string) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  images: (connectionId: string) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  networkProfiles: (connectionId: string) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  instances: (
    connectionId: string,
    query?: ResourceQuery,
  ) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  provisioning: (connectionId: string) => Promise<BffProvisioningEnvelope>;
  testCampaignTracks: (connectionId: string) => Promise<BffTestCampaignTracksEnvelope>;
  testCampaign: (connectionId: string, runId: string) => Promise<BffTestCampaignResult>;
  createTestCampaign: (
    connectionId: string,
    input: CreateTestCampaignRequest,
    csrfToken: string,
  ) => Promise<BffTestCampaignResult>;
  heartbeatTestCampaign: (
    connectionId: string,
    runId: string,
    csrfToken: string,
  ) => Promise<BffTestCampaignResult>;
  finishTestCampaign: (
    connectionId: string,
    runId: string,
    input: FinishTestCampaignRequest,
    csrfToken: string,
  ) => Promise<BffTestCampaignResult>;
  instance: (
    connectionId: string,
    instanceId: string,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  instancePower: (
    connectionId: string,
    instanceId: string,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  instanceNetwork: (
    connectionId: string,
    instanceId: string,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  operations: (
    connectionId: string,
    query?: ResourceQuery,
  ) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  operation: (
    connectionId: string,
    operationId: string,
    signal?: AbortSignal,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  events: (
    connectionId: string,
    query?: ResourceQuery,
  ) => Promise<BffResourceEnvelope<Record<string, unknown>>>;
  workers: (connectionId: string) => Promise<BffWorkersEnvelope>;
  incidents: (connectionId: string, query?: ResourceQuery) => Promise<BffIncidentsEnvelope>;
  provisionInstance: (
    input: InstanceProvisionRequest,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  changeInstancePower: (
    connectionId: string,
    instanceId: string,
    action: 'start' | 'shutdown' | 'reboot',
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  startInstance: (
    connectionId: string,
    instanceId: string,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  rebootInstance: (
    connectionId: string,
    instanceId: string,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  reconcileInstance: (
    connectionId: string,
    instanceId: string,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  reconcileInstanceDns: (
    connectionId: string,
    instanceId: string,
    csrfToken: string,
  ) => Promise<{ status: number; result: unknown }>;
  deleteInstance: (
    connectionId: string,
    instanceId: string,
    input: InstanceDeleteRequest,
    csrfToken: string,
    idempotencyKey?: string,
  ) => Promise<{ status: number; result: unknown }>;
  applications: (connectionId: string) => Promise<BffApplicationsEnvelope>;
  serviceInstances: (
    connectionId: string,
    query?: ResourceQuery,
  ) => Promise<BffApplicationsEnvelope>;
  serviceInstance: (
    connectionId: string,
    serviceId: string,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  serviceProvisioning: (
    connectionId: string,
    serviceId: string,
    signal?: AbortSignal,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  reauthenticateAgent: (
    connectionId: string,
    serviceId: string,
    input: AgentReauthentication,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  configureAgentConnections: (
    connectionId: string,
    serviceId: string,
    input: AgentConnections,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  serviceJob: (
    connectionId: string,
    jobId: string,
  ) => Promise<BffResourceItem<Record<string, unknown>>>;
  serviceWorkers: (connectionId: string) => Promise<BffServiceWorkersEnvelope>;
  domainAvailability: (
    connectionId: string,
    subdomain: string,
  ) => Promise<BffResourceItem<DomainAvailability>>;
  serviceDomains: (
    connectionId: string,
    serviceId: string,
  ) => Promise<BffResourceItem<ServiceDomains>>;
  domainGrants: (
    connectionId: string,
    serviceId: string,
    domainId: string,
  ) => Promise<{ connectionId: string; items: DomainGrant[] }>;
  serviceDelegations: (
    connectionId: string,
    serviceId: string,
  ) => Promise<BffResourceItem<ServiceDelegations>>;
  createOwnerDelegation: (
    connectionId: string,
    serviceId: string,
    offer: OwnerActionOffer,
    csrfToken: string,
  ) => Promise<{ status: number; result: OwnerDelegationOfferResult }>;
  revokeOwnerDelegation: (
    connectionId: string,
    serviceId: string,
    grantId: string,
    csrfToken: string,
  ) => Promise<{ status: number; result: { state: 'revoked' } }>;
  attachServiceDomain: (
    connectionId: string,
    serviceId: string,
    domain: string,
    csrfToken: string,
  ) => Promise<DomainMutationEnvelope<DomainAttached>>;
  verifyServiceDomain: (
    connectionId: string,
    serviceId: string,
    domainId: string,
    action: DomainVerificationAction,
    csrfToken: string,
  ) => Promise<DomainMutationEnvelope<DomainStatus>>;
  detachServiceDomain: (
    connectionId: string,
    serviceId: string,
    domainId: string,
    confirm: true,
    csrfToken: string,
  ) => Promise<DomainMutationEnvelope<DomainStatus>>;
  offerDomainGrant: (
    connectionId: string,
    serviceId: string,
    domainId: string,
    offer: DomainDelegationOffer,
    csrfToken: string,
  ) => Promise<DomainMutationEnvelope<DomainGrantOffered>>;
  revokeDomainGrant: (
    connectionId: string,
    serviceId: string,
    domainId: string,
    grantId: string,
    confirm: true,
    csrfToken: string,
  ) => Promise<DomainMutationEnvelope<DomainGrantRevoked>>;
  createServiceInstance: (
    connectionId: string,
    input: ServiceCreateInput,
    csrfToken: string,
    idempotencyKey?: string,
  ) => Promise<{
    status: number;
    idempotencyKey: string;
    result: unknown;
    tracking?: { instanceId?: string | null; operationId?: string | null };
  }>;
  retryServiceJob: (
    connectionId: string,
    jobId: string,
    previousExecutionStopped: boolean,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  cancelServiceJob: (
    connectionId: string,
    jobId: string,
    previousExecutionStopped: boolean,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  deliverService: (
    connectionId: string,
    serviceId: string,
    csrfToken: string,
    credentialReceipt: string,
    idempotencyKey: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  retrieveServiceCredentials: (
    connectionId: string,
    serviceId: string,
    csrfToken: string,
    idempotencyKey: string,
  ) => Promise<{
    connectionId: string;
    item: {
      serviceId: string;
      applicationId: string;
      fields: Record<string, string>;
      receipt: string;
    };
  }>;
  deleteServiceInstance: (
    connectionId: string,
    serviceId: string,
    csrfToken: string,
  ) => Promise<{ status: number; idempotencyKey: string; result: unknown }>;
  userResources: (id: string) => Promise<Record<string, unknown>[]>;
  replaceUserResources: (
    id: string,
    input: Record<string, unknown>[],
    csrfToken: string,
  ) => Promise<Record<string, unknown>[]>;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId: string | null;

  constructor(
    status: number,
    code: string,
    message: string,
    correlationId: string | null = null,
    readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
  }
}

export class IacocApiClient implements BffContract {
  private readonly connectionCooldown = new Map<string, number>();
  constructor(private readonly baseUrl = '') {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const connection = new URL(path, 'http://localhost').searchParams.get('connectionId');
    const cooldown = connection ? (this.connectionCooldown.get(connection) ?? 0) : 0;
    if (cooldown > Date.now())
      throw new ApiError(
        429,
        'IACP_RATE_LIMIT',
        'IACP limitó temporalmente las solicitudes. Espera antes de continuar.',
        null,
        cooldown - Date.now(),
      );
    if (connection && cooldown && cooldown <= Date.now())
      this.connectionCooldown.delete(connection);
    const response = await fetch(this.baseUrl + path, {
      credentials: 'include',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
    const payload = (await response.json().catch(() => null)) as
      { code?: string; message?: string; correlationId?: string | null } | T | null;
    if (!response.ok) {
      const retryHeader = response.headers.get('retry-after');
      const retryAfterMs =
        response.status === 429
          ? Math.max(
              1000,
              retryHeader && /^\d{1,9}$/.test(retryHeader)
                ? Number(retryHeader) * 1000
                : retryHeader && Number.isFinite(Date.parse(retryHeader))
                  ? Date.parse(retryHeader) - Date.now()
                  : 10000,
            )
          : undefined;
      if (connection && retryAfterMs !== undefined)
        this.connectionCooldown.set(connection, Date.now() + retryAfterMs);
      const error = payload as { code?: string; message?: string; correlationId?: string | null };
      throw new ApiError(
        response.status,
        error?.code ?? 'HTTP_ERROR',
        error?.message ?? 'La solicitud no pudo completarse',
        error?.correlationId ?? response.headers.get('x-correlation-id'),
        retryAfterMs,
      );
    }
    return payload as T;
  }

  session() {
    return this.request<Session>('/api/v2/session');
  }

  overview() {
    return this.request<Overview>('/api/v2/overview');
  }

  connections() {
    return this.request<Connection[]>('/api/v2/connections');
  }

  users() {
    return this.request<User[]>('/api/v2/users');
  }

  createUser(input: UserCreateRequest, csrfToken: string) {
    return this.request<User>('/api/v2/users', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  updateUser(id: string, input: UserUpdateRequest, csrfToken: string) {
    return this.request<User>('/api/v2/users/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  settings() {
    return this.request<Settings>('/api/v2/settings');
  }

  updateSettings(input: SettingsUpdateRequest, csrfToken: string) {
    return this.request<Settings>('/api/v2/settings', {
      method: 'PATCH',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  capabilities() {
    return this.request<Capability[]>('/api/v2/capabilities');
  }

  createConnection(input: ConnectionCreateRequest, csrfToken: string) {
    return this.request<Connection>('/api/v2/connections', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  validateConnection(id: string, csrfToken: string) {
    return this.request<Connection>('/api/v2/connections/' + encodeURIComponent(id) + '/validate', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: '{}',
    });
  }

  updateConnection(id: string, input: ConnectionUpdateRequest, csrfToken: string) {
    return this.request<Connection>('/api/v2/connections/' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  activateConnection(
    id: string,
    csrfToken: string,
    request: ActivationRequest = { action: 'activate', confirmSingleTenant: true },
  ) {
    return this.request<Connection & { message: string }>(
      '/api/v2/connections/' + encodeURIComponent(id) + '/activate',
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(request),
      },
    );
  }

  deactivateConnection(id: string, csrfToken: string) {
    return this.request<Connection>(
      '/api/v2/connections/' + encodeURIComponent(id) + '/deactivate',
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: '{}',
      },
    );
  }

  deleteConnection(id: string, csrfToken: string) {
    return this.request<{ ok: true }>('/api/v2/connections/' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: { 'x-csrf-token': csrfToken },
    });
  }

  private resourcePath(path: string, connectionId: string, query: ResourceQuery = {}) {
    const params = new URLSearchParams({ connectionId });
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    return path + '?' + params.toString();
  }

  environments(connectionId: string) {
    return this.request<BffEnvironmentsEnvelope>(
      this.resourcePath('/api/v2/environments', connectionId),
    );
  }

  instanceMaintenance(
    connectionId: string,
    instanceId: string,
    view:
      | 'capabilities'
      | 'policy'
      | 'activity'
      | 'metrics'
      | 'snapshots'
      | 'snapshotOperation'
      | 'reinstallImpact'
      | 'reinstallOperation'
      | 'sshKeys'
      | 'firewall',
    signal: AbortSignal,
    value?: string,
  ) {
    const route = '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/' + view;
    const path = this.resourcePath(
      view === 'snapshotOperation' || view === 'reinstallOperation'
        ? route + '/' + encodeURIComponent(value ?? '')
        : route,
      connectionId,
    );
    const suffix = view === 'metrics' && value ? '&timeframe=' + encodeURIComponent(value) : '';
    return this.request<BffResourceItem<Record<string, unknown>>>(path + suffix, { signal });
  }

  consoleSessions(connectionId: string, instanceId: string, signal?: AbortSignal) {
    return this.request<{ connectionId: string; sessions: ConsoleSession[] }>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/console-sessions',
        connectionId,
      ),
      { signal, cache: 'no-store' },
    );
  }

  createConsoleSession(
    connectionId: string,
    instanceId: string,
    input: ConsoleSessionRequest,
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<ConsoleSessionCreated>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/console-sessions',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
        cache: 'no-store',
      },
    );
  }

  closeConsoleSession(
    connectionId: string,
    instanceId: string,
    sessionId: string,
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<ConsoleSession>>(
      this.resourcePath(
        '/api/v2/instances/' +
          encodeURIComponent(instanceId) +
          '/maintenance/console-sessions/' +
          encodeURIComponent(sessionId),
        connectionId,
      ),
      { method: 'DELETE', headers: { 'x-csrf-token': csrfToken }, cache: 'no-store' },
    );
  }

  getInstanceHostname(connectionId: string, instanceId: string, signal?: AbortSignal) {
    return this.request<BffResourceItem<{ instance_id: string; hostname: string }>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/hostname',
        connectionId,
      ),
      { signal, cache: 'no-store' },
    );
  }

  setInstanceHostname(
    connectionId: string,
    instanceId: string,
    hostname: string,
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<{ instance_id: string; hostname: string }>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/hostname',
        connectionId,
      ),
      {
        method: 'PUT',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ hostname }),
        cache: 'no-store',
      },
    );
  }

  setInstanceRootPassword(
    connectionId: string,
    instanceId: string,
    rootPassword: string,
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<RootPasswordEvidence>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/root-password',
        connectionId,
      ),
      {
        method: 'PUT',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ root_password: rootPassword }),
        cache: 'no-store',
      },
    );
  }

  getInstanceRootPassword(connectionId: string, instanceId: string, signal?: AbortSignal) {
    return this.request<BffResourceItem<RootPasswordRead>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/root-password',
        connectionId,
      ),
      { signal, cache: 'no-store' },
    );
  }

  requestOpenClawAccessLink(
    connectionId: string,
    serviceId: string,
    csrfToken: string,
    idempotencyKey: string,
  ) {
    return this.request<{
      connectionId: string;
      item: { guest_operation_id: string; status: 'queued' | 'running' | 'succeeded' | 'failed' };
    }>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/access-link',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': idempotencyKey },
      },
    );
  }

  retrieveOpenClawAccessLink(
    connectionId: string,
    serviceId: string,
    guestOperationId: string,
    signal?: AbortSignal,
  ) {
    return this.request<{
      connectionId: string;
      item: { service_id: string; url: string; expires_at: string; single_use: true };
    }>(
      this.resourcePath(
        '/api/v2/service-instances/' +
          encodeURIComponent(serviceId) +
          '/access-link/' +
          encodeURIComponent(guestOperationId),
        connectionId,
      ),
      { signal, cache: 'no-store' },
    );
  }

  revealDockerProjectVariable(
    connectionId: string,
    resourceId: string,
    target: 'service' | 'instance',
    project: string,
    name: string,
    csrfToken: string,
    signal?: AbortSignal,
  ) {
    return this.request<{
      connectionId: string;
      item: { project: string; name: string; sensitive: true; value: string };
    }>(
      this.resourcePath(
        '/api/v2/' +
          (target === 'service' ? 'service-instances' : 'instances') +
          '/' +
          encodeURIComponent(resourceId) +
          '/manage/revealProjectVariable',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ project, name }),
        signal,
      },
    );
  }

  dockerProjectRoutes<T>(
    connectionId: string,
    resourceId: string,
    target: 'service' | 'instance',
    input: Record<string, unknown>,
    csrfToken: string,
    key?: string,
  ) {
    return this.request<{ connectionId: string; item: T }>(
      this.resourcePath(
        '/api/v2/' +
          (target === 'service' ? 'service-instances' : 'instances') +
          '/' +
          encodeURIComponent(resourceId) +
          '/manage/dockerRoutes',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken, ...(key ? { 'idempotency-key': key } : {}) },
        body: JSON.stringify(input),
      },
    );
  }

  dockerProjectDefinition<T = { project: string; revision: number; compose: string }>(
    connectionId: string,
    resourceId: string,
    target: 'service' | 'instance',
    input: { project: string; revision?: number; history?: true },
    csrfToken: string,
  ) {
    return this.request<{ connectionId: string; item: T }>(
      this.resourcePath(
        '/api/v2/' +
          (target === 'service' ? 'service-instances' : 'instances') +
          '/' +
          encodeURIComponent(resourceId) +
          '/manage/projectDefinition',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
      },
    );
  }

  changeSnapshot(
    connectionId: string,
    instanceId: string,
    input: Record<string, unknown>,
    csrfToken: string,
    key: string,
  ) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/snapshots',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': key },
        body: JSON.stringify(input),
      },
    );
  }

  reinstallInstance(
    connectionId: string,
    instanceId: string,
    input: InstanceReinstallRequest,
    csrfToken: string,
    key: string,
  ) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/reinstall',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': key },
        body: JSON.stringify(input),
      },
    );
  }

  changeSshKey(
    connectionId: string,
    instanceId: string,
    input: { action: 'addSshKey'; publicKey: string } | { action: 'removeSshKey'; keyId: string },
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/sshKeys',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ ...input, confirm: true }),
      },
    );
  }

  changeFirewall(
    connectionId: string,
    instanceId: string,
    input: InstanceFirewallChange,
    csrfToken: string,
  ) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/maintenance/firewall',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
      },
    );
  }

  retainedAddresses(connectionId: string, signal: AbortSignal) {
    return this.request<{ connectionId: string; items: RetainedAddress[] }>(
      this.resourcePath('/api/v2/network/retained-addresses', connectionId),
      { signal },
    );
  }

  managementRead(
    connectionId: string,
    serviceId: string,
    view:
      | 'management'
      | 'releases'
      | 'projects'
      | 'projectVariables'
      | 'environment'
      | 'applicationSchema'
      | 'applicationRemovalImpact'
      | 'operation',
    signal: AbortSignal,
    operationId?: string,
    target: 'service' | 'instance' = 'service',
  ) {
    const suffix =
      view === 'operation' || view === 'projectVariables'
        ? '/' + view + '/' + encodeURIComponent(operationId ?? '')
        : '/' + view;
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/' +
          (target === 'service' ? 'service-instances' : 'instances') +
          '/' +
          encodeURIComponent(serviceId) +
          '/manage' +
          suffix,
        connectionId,
      ),
      { signal },
    );
  }

  managementCommand(
    connectionId: string,
    serviceId: string,
    command:
      | 'application'
      | 'releaseChange'
      | 'docker'
      | 'validateEnvironment'
      | 'applyEnvironment'
      | 'applyProjectVariables'
      | 'validateProject'
      | 'createProject'
      | 'updateProject'
      | 'removeProject'
      | 'removeApplication'
      | 'applyDomain'
      | 'revokeManagement',
    input: unknown,
    csrfToken: string,
    idempotencyKey: string,
    target: 'service' | 'instance' = 'service',
  ) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/' +
          (target === 'service' ? 'service-instances' : 'instances') +
          '/' +
          encodeURIComponent(serviceId) +
          '/manage/' +
          command,
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': idempotencyKey },
        body: JSON.stringify(input),
      },
    );
  }

  installApplicationOnInstance(
    connectionId: string,
    instanceId: string,
    input: ApplicationInstallInput,
    csrfToken: string,
    idempotencyKey: string,
  ) {
    return this.request<{
      connectionId: string;
      status: number;
      item: {
        instance_id: string;
        service_id: string;
        job_id: string;
        status: string;
        operation_id?: string | null;
      };
    }>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/applications',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': idempotencyKey },
        body: JSON.stringify(input),
      },
    );
  }

  revealEnvironmentSecret(
    connectionId: string,
    serviceId: string,
    name: string,
    csrfToken: string,
    signal?: AbortSignal,
  ) {
    return this.request<{
      connectionId: string;
      item: { service_id: string; name: string; sensitive: true; value: string };
    }>(
      this.resourcePath(
        '/api/v2/service-instances/' +
          encodeURIComponent(serviceId) +
          '/manage/revealEnvironmentSecret',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ name }),
        signal,
      },
    );
  }

  apiDocument(connectionId: string) {
    return this.request<BffOpenApiEnvelope>(this.resourcePath('/api/v2/openapi', connectionId));
  }

  apiExplorerRead(input: ApiExplorerReadRequest, csrfToken: string) {
    return this.request<BffApiExplorerResult>('/api/v2/api-explorer/read', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
      body: JSON.stringify(input),
    });
  }

  plans(connectionId: string) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/plans', connectionId),
    );
  }

  images(connectionId: string) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/images', connectionId),
    );
  }

  networkProfiles(connectionId: string) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/network-profiles', connectionId),
    );
  }

  instances(connectionId: string, query?: ResourceQuery) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/instances', connectionId, query),
    );
  }

  provisioning(connectionId: string) {
    return this.request<BffProvisioningEnvelope>(
      this.resourcePath('/api/v2/provisioning', connectionId),
    );
  }

  testCampaignTracks(connectionId: string) {
    return this.request<BffTestCampaignTracksEnvelope>(
      this.resourcePath('/api/v2/test-campaigns', connectionId),
    );
  }

  testCampaign(connectionId: string, runId: string) {
    return this.request<BffTestCampaignResult>(
      this.resourcePath('/api/v2/test-campaigns/' + encodeURIComponent(runId), connectionId),
    );
  }

  createTestCampaign(connectionId: string, input: CreateTestCampaignRequest, csrfToken: string) {
    return this.request<BffTestCampaignResult>(
      this.resourcePath('/api/v2/test-campaigns', connectionId),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
      },
    );
  }

  heartbeatTestCampaign(connectionId: string, runId: string, csrfToken: string) {
    return this.request<BffTestCampaignResult>(
      this.resourcePath(
        '/api/v2/test-campaigns/' + encodeURIComponent(runId) + '/heartbeat',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
      },
    );
  }

  finishTestCampaign(
    connectionId: string,
    runId: string,
    input: FinishTestCampaignRequest,
    csrfToken: string,
  ) {
    return this.request<BffTestCampaignResult>(
      this.resourcePath(
        '/api/v2/test-campaigns/' + encodeURIComponent(runId) + '/finish',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
      },
    );
  }

  instance(connectionId: string, instanceId: string) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath('/api/v2/instances/' + encodeURIComponent(instanceId), connectionId),
    );
  }

  instancePower(connectionId: string, instanceId: string) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/power',
        connectionId,
      ),
    );
  }

  instanceNetwork(connectionId: string, instanceId: string) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/network',
        connectionId,
      ),
    );
  }

  operations(connectionId: string, query?: ResourceQuery) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/operations', connectionId, query),
    );
  }

  operation(connectionId: string, operationId: string, signal?: AbortSignal) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath('/api/v2/operations/' + encodeURIComponent(operationId), connectionId),
      signal ? { signal } : undefined,
    );
  }

  instanceEvidence(connectionId: string, instanceId: string, resource: 'power' | 'network') {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/' + resource,
        connectionId,
      ),
    );
  }

  events(connectionId: string, query?: ResourceQuery) {
    return this.request<BffResourceEnvelope<Record<string, unknown>>>(
      this.resourcePath('/api/v2/events', connectionId, query),
    );
  }

  eventFeedHead(connectionId: string) {
    return this.request<{ connectionId: string; cursor: string }>(
      this.resourcePath('/api/v2/events/head', connectionId),
      { cache: 'no-store' },
    );
  }

  eventFeed(connectionId: string, query: { after?: string; limit?: number } = {}) {
    return this.request<{
      connectionId: string;
      items: Array<Record<string, unknown>>;
      next: string;
      hasMore: boolean;
    }>(this.resourcePath('/api/v2/events/feed', connectionId, query), { cache: 'no-store' });
  }

  workers(connectionId: string) {
    return this.request<BffWorkersEnvelope>(this.resourcePath('/api/v2/workers', connectionId));
  }

  incidents(connectionId: string, query?: ResourceQuery) {
    return this.request<BffIncidentsEnvelope>(
      this.resourcePath('/api/v2/incidents', connectionId, query),
    );
  }

  provisionInstance(input: InstanceProvisionRequest, csrfToken: string, idempotencyKey?: string) {
    return this.request<{
      status: number;
      idempotencyKey: string;
      result: unknown;
      tracking?: {
        requestedName?: string;
        instanceId?: string | null;
        operationId?: string | null;
      };
    }>('/api/v2/instances', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(input),
    });
  }

  changeInstancePower(
    connectionId: string,
    instanceId: string,
    action: 'start' | 'shutdown' | 'reboot',
    csrfToken: string,
  ) {
    return this.request<{ status: number; idempotencyKey: string; result: unknown }>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/power/' + action,
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: '{}',
      },
    );
  }

  private instanceAction(
    path: string,
    connectionId: string,
    instanceId: string,
    csrfToken: string,
  ) {
    return this.request<{ status: number; idempotencyKey: string; result: unknown }>(
      this.resourcePath('/api/v2/instances/' + encodeURIComponent(instanceId) + path, connectionId),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: '{}',
      },
    );
  }

  startInstance(connectionId: string, instanceId: string, csrfToken: string) {
    return this.instanceAction('/power/start', connectionId, instanceId, csrfToken);
  }

  rebootInstance(connectionId: string, instanceId: string, csrfToken: string) {
    return this.instanceAction('/power/reboot', connectionId, instanceId, csrfToken);
  }

  reconcileInstance(connectionId: string, instanceId: string, csrfToken: string) {
    return this.instanceAction('/reconcile', connectionId, instanceId, csrfToken);
  }

  reconcileInstanceDns(connectionId: string, instanceId: string, csrfToken: string) {
    return this.request<{ status: number; result: unknown }>(
      this.resourcePath(
        '/api/v2/instances/' + encodeURIComponent(instanceId) + '/dns/reconcile',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
      },
    );
  }

  deleteInstance(
    connectionId: string,
    instanceId: string,
    input: InstanceDeleteRequest,
    csrfToken: string,
    idempotencyKey?: string,
  ) {
    return this.request<{ status: number; result: unknown }>(
      this.resourcePath('/api/v2/instances/' + encodeURIComponent(instanceId), connectionId),
      {
        method: 'DELETE',
        headers: {
          'x-csrf-token': csrfToken,
          ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}),
        },
        body: JSON.stringify(input),
      },
    );
  }

  applications(connectionId: string) {
    return this.request<BffApplicationsEnvelope>(
      this.resourcePath('/api/v2/applications', connectionId),
    );
  }

  serviceInstances(connectionId: string, query: ResourceQuery = {}, signal?: AbortSignal) {
    return this.request<BffApplicationsEnvelope>(
      this.resourcePath('/api/v2/service-instances', connectionId, query),
      { signal },
    );
  }

  serviceInstance(connectionId: string, serviceId: string) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath('/api/v2/service-instances/' + encodeURIComponent(serviceId), connectionId),
    );
  }

  serviceJob(connectionId: string, jobId: string) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath('/api/v2/service-jobs/' + encodeURIComponent(jobId), connectionId),
    );
  }

  serviceWorkers(connectionId: string) {
    return this.request<BffServiceWorkersEnvelope>(
      this.resourcePath('/api/v2/service-workers', connectionId),
    );
  }

  discoverProviderModels(
    input: {
      connectionId: string;
      applicationId: string;
      provider: string;
      apiKey: string;
      baseUrl?: string;
    },
    csrfToken: string,
    signal?: AbortSignal,
  ) {
    return this.request<{ verified: boolean; models: string[]; recommended: string[] }>(
      '/api/v2/agent-providers/models',
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
        signal,
      },
    );
  }

  createServiceInstance(
    connectionId: string,
    input: ServiceCreateInput,
    csrfToken: string,
    idempotencyKey?: string,
  ) {
    return this.request<{
      status: number;
      idempotencyKey: string;
      result: unknown;
      tracking?: { instanceId?: string | null; operationId?: string | null };
    }>('/api/v2/service-instances', {
      method: 'POST',
      headers: {
        'x-csrf-token': csrfToken,
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({ connectionId, ...input }),
    });
  }

  serviceProvisioning(connectionId: string, serviceId: string, signal?: AbortSignal) {
    return this.request<BffResourceItem<Record<string, unknown>>>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/provisioning',
        connectionId,
      ),
      signal ? { signal } : undefined,
    );
  }

  private domainPath(serviceId: string, domainId?: string) {
    const path = '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/domains';
    return domainId ? path + '/' + encodeURIComponent(domainId) : path;
  }

  domainAvailability(connectionId: string, subdomain: string) {
    const query = new URLSearchParams({ connectionId, subdomain });
    return this.request<BffResourceItem<DomainAvailability>>(
      '/api/v2/domains/availability?' + query,
    );
  }

  servicePilotCa(connectionId: string, serviceId: string) {
    return this.request<BffResourceItem<{ pem: string; fingerprint: string }>>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/tls-ca',
        connectionId,
      ),
    );
  }

  serviceDomains(connectionId: string, serviceId: string) {
    return this.request<BffResourceItem<ServiceDomains>>(
      this.resourcePath(this.domainPath(serviceId), connectionId),
    );
  }

  domainGrants(connectionId: string, serviceId: string, domainId: string) {
    return this.request<{ connectionId: string; items: DomainGrant[] }>(
      this.resourcePath(this.domainPath(serviceId, domainId) + '/delegations', connectionId),
    );
  }

  serviceDelegations(connectionId: string, serviceId: string) {
    return this.request<BffResourceItem<ServiceDelegations>>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/delegations',
        connectionId,
      ),
    );
  }

  createOwnerDelegation(
    connectionId: string,
    serviceId: string,
    offer: OwnerActionOffer,
    csrfToken: string,
  ) {
    return this.request<{ status: number; result: OwnerDelegationOfferResult }>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/delegations',
        connectionId,
      ),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ offer, confirm: true }),
      },
    );
  }

  revokeOwnerDelegation(
    connectionId: string,
    serviceId: string,
    grantId: string,
    csrfToken: string,
  ) {
    return this.request<{ status: number; result: { state: 'revoked' } }>(
      this.resourcePath(
        '/api/v2/service-instances/' +
          encodeURIComponent(serviceId) +
          '/delegations/' +
          encodeURIComponent(grantId),
        connectionId,
      ),
      {
        method: 'DELETE',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ confirm: true }),
      },
    );
  }

  private domainMutation<T>(
    path: string,
    connectionId: string,
    method: 'POST' | 'DELETE',
    csrfToken: string,
    body?: unknown,
  ) {
    return this.request<DomainMutationEnvelope<T>>(this.resourcePath(path, connectionId), {
      method,
      headers: { 'x-csrf-token': csrfToken },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  attachServiceDomain(connectionId: string, serviceId: string, domain: string, csrfToken: string) {
    return this.domainMutation<DomainAttached>(
      this.domainPath(serviceId),
      connectionId,
      'POST',
      csrfToken,
      { domain },
    );
  }

  verifyServiceDomain(
    connectionId: string,
    serviceId: string,
    domainId: string,
    action: DomainVerificationAction,
    csrfToken: string,
  ) {
    return this.domainMutation<DomainStatus>(
      this.domainPath(serviceId, domainId) + '/' + encodeURIComponent(action),
      connectionId,
      'POST',
      csrfToken,
    );
  }

  detachServiceDomain(
    connectionId: string,
    serviceId: string,
    domainId: string,
    confirm: true,
    csrfToken: string,
  ) {
    return this.domainMutation<DomainStatus>(
      this.domainPath(serviceId, domainId),
      connectionId,
      'DELETE',
      csrfToken,
      { confirm },
    );
  }

  offerDomainGrant(
    connectionId: string,
    serviceId: string,
    domainId: string,
    offer: DomainDelegationOffer,
    csrfToken: string,
  ) {
    return this.domainMutation<DomainGrantOffered>(
      this.domainPath(serviceId, domainId) + '/delegations',
      connectionId,
      'POST',
      csrfToken,
      offer,
    );
  }

  reconcileDomainGrant(
    connectionId: string,
    serviceId: string,
    domainId: string,
    grantId: string,
    csrfToken: string,
  ) {
    return this.domainMutation<{ state: string }>(
      this.domainPath(serviceId, domainId) +
        '/delegations/' +
        encodeURIComponent(grantId) +
        '/reconcile',
      connectionId,
      'POST',
      csrfToken,
      { confirm: true },
    );
  }

  revokeDomainGrant(
    connectionId: string,
    serviceId: string,
    domainId: string,
    grantId: string,
    confirm: true,
    csrfToken: string,
  ) {
    return this.domainMutation<DomainGrantRevoked>(
      this.domainPath(serviceId, domainId) + '/delegations/' + encodeURIComponent(grantId),
      connectionId,
      'DELETE',
      csrfToken,
      { confirm },
    );
  }

  reauthenticateAgent(
    connectionId: string,
    serviceId: string,
    input: AgentReauthentication,
    csrfToken: string,
  ) {
    return this.serviceMutation(
      '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/reauthenticate',
      connectionId,
      csrfToken,
      input,
    );
  }

  getAgentSubscription(connectionId: string, serviceId: string) {
    return this.request<{
      item: { status: string; verification_uri?: string; user_code?: string; expires_at?: number };
    }>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/subscription',
        connectionId,
      ),
    );
  }

  restartAgentSubscription(connectionId: string, serviceId: string, csrfToken: string) {
    return this.serviceMutation(
      '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/subscription/restart',
      connectionId,
      csrfToken,
      {},
    );
  }

  configureAgentConnections(
    connectionId: string,
    serviceId: string,
    input: AgentConnections,
    csrfToken: string,
  ) {
    return this.serviceMutation(
      '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/connections',
      connectionId,
      csrfToken,
      input,
    );
  }

  private serviceMutation(path: string, connectionId: string, csrfToken: string, body?: unknown) {
    return this.request<{ status: number; idempotencyKey: string; result: unknown }>(
      this.resourcePath(path, connectionId),
      {
        method: 'POST',
        headers: { 'x-csrf-token': csrfToken },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
    );
  }

  retryServiceJob(
    connectionId: string,
    jobId: string,
    previousExecutionStopped: boolean,
    csrfToken: string,
  ) {
    return this.serviceMutation(
      '/api/v2/service-jobs/' + encodeURIComponent(jobId) + '/retry',
      connectionId,
      csrfToken,
      { previous_execution_stopped: previousExecutionStopped },
    );
  }

  cancelServiceJob(
    connectionId: string,
    jobId: string,
    previousExecutionStopped: boolean,
    csrfToken: string,
  ) {
    return this.serviceMutation(
      '/api/v2/service-jobs/' + encodeURIComponent(jobId) + '/cancel',
      connectionId,
      csrfToken,
      { previous_execution_stopped: previousExecutionStopped },
    );
  }

  deliverService(
    connectionId: string,
    serviceId: string,
    csrfToken: string,
    credentialReceipt: string,
    idempotencyKey: string,
  ) {
    return this.request<{ status: number; idempotencyKey: string; result: unknown }>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/deliver',
        connectionId,
      ),
      {
        method: 'POST',
        headers: {
          'x-csrf-token': csrfToken,
          'x-iacp-credential-receipt': credentialReceipt,
          'idempotency-key': idempotencyKey,
        },
      },
    );
  }

  retrieveServiceCredentials(
    connectionId: string,
    serviceId: string,
    csrfToken: string,
    idempotencyKey: string,
  ) {
    return this.request<{
      connectionId: string;
      item: {
        serviceId: string;
        applicationId: string;
        fields: Record<string, string>;
        receipt: string;
      };
    }>(
      this.resourcePath(
        '/api/v2/service-instances/' + encodeURIComponent(serviceId) + '/credentials',
        connectionId,
      ),
      {
        method: 'POST',
        cache: 'no-store',
        headers: { 'x-csrf-token': csrfToken, 'idempotency-key': idempotencyKey },
      },
    );
  }

  deleteServiceInstance(connectionId: string, serviceId: string, csrfToken: string) {
    return this.request<{ status: number; idempotencyKey: string; result: unknown }>(
      this.resourcePath('/api/v2/service-instances/' + encodeURIComponent(serviceId), connectionId),
      {
        method: 'DELETE',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify({ confirm: true }),
      },
    );
  }

  userResources(id: string) {
    return this.request<Record<string, unknown>[]>(
      '/api/v2/users/' + encodeURIComponent(id) + '/resources',
    );
  }

  replaceUserResources(id: string, input: Record<string, unknown>[], csrfToken: string) {
    return this.request<Record<string, unknown>[]>(
      '/api/v2/users/' + encodeURIComponent(id) + '/resources',
      {
        method: 'PUT',
        headers: { 'x-csrf-token': csrfToken },
        body: JSON.stringify(input),
      },
    );
  }

  login(username: string, password: string) {
    return this.request<Session>('/api/v2/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  logout(csrfToken: string) {
    return this.request<{ ok: true }>('/api/v2/auth/logout', {
      method: 'POST',
      headers: { 'x-csrf-token': csrfToken },
    });
  }
}

export const apiClient = new IacocApiClient();
