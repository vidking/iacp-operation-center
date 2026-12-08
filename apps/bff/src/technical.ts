import { randomUUID } from 'node:crypto';
import {
  domainAttachedSchema,
  domainAvailabilitySchema,
  domainGrantListSchema,
  domainGrantOfferedSchema,
  domainGrantRevokedSchema,
  domainGrantsSchema,
  domainStatusSchema,
  publishedApplicationImages,
  serviceDomainsSchema,
  type ServiceCreateRequest,
  type AgentReauthentication,
  type AgentConnections,
  type DomainDelegationOffer,
  type DomainVerificationAction,
} from '@iacoc/contracts';
import type { ServerConfig } from '@iacoc/config';
import type { Database } from './db';
import { liveConnectionCredential } from './connections';
import { requestIacpJson, fetchIacp, UpstreamPolicyError, UpstreamResponseError } from './upstream';

export type RemotePlan = {
  plan_id: string;
  name: string | null;
  vcpus: number | null;
  memory_mb: number | null;
  disk_gb: number | null;
  availability: unknown;
};

export type RemoteImage = {
  image_id: string;
  distribution: string | null;
  version: string | null;
  operating_system: string | null;
  status: string | null;
  tag: string | null;
  minimum_disk_gb: number | null;
  minimum_memory_mb: number | null;
  minimum_vcpus: number | null;
  compatible_plans: string[];
  authorized: boolean | null;
  availability: unknown;
};

export type RemoteInstance = Record<string, unknown>;
export type RemoteOperation = Record<string, unknown>;
export type RemoteEvent = Record<string, unknown>;
export type RemoteIncident = {
  source: 'operation' | 'event';
  incidentId: string;
  item: Record<string, unknown>;
};

const sensitiveResponseKey =
  /(password|token|bearer|secret|private[_-]?key|api[_-]?key|credential)/i;

function withoutRemoteSecrets(value: unknown, submitted: readonly string[] = []): unknown {
  if (
    typeof value === 'string' &&
    submitted.some((secret) => value === secret || (secret.length >= 8 && value.includes(secret)))
  )
    return '[oculto]';
  if (Array.isArray(value)) return value.map((item) => withoutRemoteSecrets(item, submitted));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(
        ([key, field]) =>
          (key === 'credentials_available' && typeof field === 'boolean') ||
          (!sensitiveResponseKey.test(key) && key !== 'commercial_context'),
      )
      .map(([key, nested]) => [key, withoutRemoteSecrets(nested, submitted)]),
  );
}

export class ApplicationProvisioningUnavailable extends Error {}

export class ConnectionUnavailableError extends Error {
  constructor() {
    super('La conexión no está activa, validada o habilitada para LIVE.');
    this.name = 'ConnectionUnavailableError';
  }
}

function connectionTarget(database: Database, config: ServerConfig, id: string) {
  if (!config.liveEnabled) throw new ConnectionUnavailableError();
  const target = liveConnectionCredential(database, config.keyringFile, id);
  if (!target) throw new ConnectionUnavailableError();
  return target;
}

function listFromBody(body: unknown, keys: string[]): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === 'object') {
    for (const key of keys) {
      const value = (body as Record<string, unknown>)[key];
      if (Array.isArray(value)) return value;
    }
  }
  throw new UpstreamPolicyError('IACP no devolvió la colección esperada.');
}

function publishedStatus(value: unknown): string {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

function normalizePlan(value: unknown): RemotePlan | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  const planId = stringValue(item.plan_id);
  if (!planId) return null;
  return {
    plan_id: planId,
    name: stringValue(item.name),
    vcpus: numberValue(item.vcpus),
    memory_mb: numberValue(item.memory_mb),
    disk_gb: numberValue(item.disk_gb),
    availability: item.availability ?? null,
  };
}

function normalizeImage(value: unknown): RemoteImage | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  const imageId = stringValue(item.image_id);
  if (!imageId) return null;
  return {
    image_id: imageId,
    distribution: stringValue(item.distribution),
    version: stringValue(item.version),
    operating_system: stringValue(item.operating_system ?? item.distribution),
    status: stringValue(item.status),
    tag: stringValue(item.tag),
    minimum_disk_gb: numberValue(item.minimum_disk_gb),
    minimum_memory_mb: numberValue(item.minimum_memory_mb),
    minimum_vcpus: numberValue(item.minimum_vcpus),
    compatible_plans: Array.isArray(item.compatible_plans)
      ? item.compatible_plans.filter((entry): entry is string => typeof entry === 'string')
      : [],
    authorized: typeof item.authorized === 'boolean' ? item.authorized : null,
    availability: item.availability ?? null,
  };
}

export async function listNetworkProfiles(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/network-profiles', bearer);
  return withoutRemoteSecrets(listFromBody(body, ['network_profiles', 'profiles'])) as Record<
    string,
    unknown
  >[];
}

export async function listPlans(database: Database, config: ServerConfig, connectionId: string) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/plans', bearer);
  return listFromBody(body, ['plans'])
    .map(normalizePlan)
    .filter((item): item is RemotePlan => item !== null);
}

export async function listImages(database: Database, config: ServerConfig, connectionId: string) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/images', bearer);
  return listFromBody(body, ['images'])
    .map(normalizeImage)
    .filter((item): item is RemoteImage => item !== null);
}

export async function listApplications(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/applications', bearer);
  return withoutRemoteSecrets(listFromBody(body, ['applications'])) as Record<string, unknown>[];
}

export async function listServiceInstances(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/service-instances' + query,
    bearer,
  );
  const items = withoutRemoteSecrets(
    listFromBody(body, ['service_instances', 'services', 'items']),
  ) as Record<string, unknown>[];
  return { items, page: paginationFor(body, query, items.length) };
}

function paginationFor(body: unknown, query: string, count: number) {
  const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const source = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const parsedLimit = Number(source.limit ?? params.get('limit') ?? 100);
  const parsedOffset = Number(source.offset ?? params.get('offset') ?? 0);
  const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 100;
  const offset = Number.isFinite(parsedOffset) && parsedOffset >= 0 ? parsedOffset : 0;
  const parsedTotal = Number(source.total);
  const total = source.total !== undefined && Number.isFinite(parsedTotal) ? parsedTotal : null;
  const hasNext = total === null ? count >= limit : offset + count < total;
  return { total, limit, offset, nextOffset: hasNext ? offset + limit : null };
}

export async function getServiceResource(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  resource: 'service-instances' | 'service-jobs',
  resourceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return withoutRemoteSecrets(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/' + resource + '/' + encodeURIComponent(resourceId),
      bearer,
    ),
  ) as Record<string, unknown>;
}

export async function listServiceWorkers(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/service-workers', bearer);
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new UpstreamPolicyError('IACP no devolvió una lista de workers de aplicaciones válida.');
  const value = body as Record<string, unknown>;
  return withoutRemoteSecrets({
    ...value,
    workers: listFromBody(value, ['workers']),
    max_concurrent: numberValue(value.max_concurrent),
  }) as { workers: unknown[]; max_concurrent: number | null };
}

async function serviceMutation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  path: string,
  method: 'POST' | 'DELETE',
  body?: unknown,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const idempotencyKey = randomUUID();
  const response = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method,
    idempotencyKey,
    ...(body === undefined ? {} : { body }),
  });
  return { status: response.status, idempotencyKey, result: withoutRemoteSecrets(response.body) };
}

export async function createServiceInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  input: Omit<ServiceCreateRequest, 'connectionId'>,
) {
  const catalog = await listApplications(database, config, connectionId);
  const application = catalog.find((item) => item.application_id === input.application_id);
  if (!publishedApplicationImages(application).includes(input.instance.image_id)) {
    throw new ApplicationProvisioningUnavailable(
      'IACP no publica esta aplicación habilitada para la imagen elegida.',
    );
  }
  const requestedModel = input.configuration.agent_bootstrap?.model;
  if (requestedModel) {
    const options = (application?.agent_bootstrap as { options?: unknown } | undefined)?.options;
    if (
      !Array.isArray(options) ||
      !options.some(
        (option: unknown) =>
          option !== null &&
          typeof option === 'object' &&
          'provider' in option &&
          option.provider === requestedModel.provider &&
          'auth_mode' in option &&
          option.auth_mode === requestedModel.auth_mode,
      )
    )
      throw new ApplicationProvisioningUnavailable(
        'IACP no publica el proveedor y modo de autenticación solicitados.',
      );
  }
  const submitted = [
    input.instance.access.root_password,
    ...Object.values(input.secrets ?? {}),
  ].filter((value): value is string => Boolean(value));
  return protectedServiceMutation(
    database,
    config,
    connectionId,
    '/v1/service-instances',
    input,
    submitted,
  );
}

async function protectedServiceMutation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  path: string,
  input: unknown,
  submitted: string[],
) {
  try {
    const result = await serviceMutation(database, config, connectionId, path, 'POST', input);
    return { ...result, result: withoutRemoteSecrets(result.result, submitted) };
  } catch (cause) {
    if (!(cause instanceof UpstreamResponseError)) throw cause;
    const detail = (cause.body as { detail?: unknown } | null)?.detail;
    const safeDetail =
      typeof detail === 'string' &&
      /^(?:SERVICE_|IACP_|INSTANCE_)[A-Z0-9_]{1,80}$/.test(detail) &&
      !submitted.some((secret) => detail.includes(secret));
    throw new UpstreamResponseError(cause.status, safeDetail ? { detail } : null);
  }
}

async function requireOperableService(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const service = await getServiceResource(
    database,
    config,
    connectionId,
    'service-instances',
    serviceId,
  );
  if (!['nextcloud', 'n8n', 'hermes', 'openclaw'].some((id) => id === service.application_id)) {
    throw new ApplicationProvisioningUnavailable(
      'La instancia de aplicación se conserva en modo de consulta.',
    );
  }
  return service;
}

export async function configureAgent(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  request:
    | { action: 'reauthenticate'; input: AgentReauthentication }
    | { action: 'connections'; input: AgentConnections },
) {
  const service = await requireOperableService(database, config, connectionId, serviceId);
  if (service.application_id !== 'hermes' && service.application_id !== 'openclaw') {
    throw new ApplicationProvisioningUnavailable('La operación requiere una instancia de agente.');
  }
  const submitted =
    request.action === 'connections'
      ? Object.values(request.input.secrets)
      : request.input.mode === 'api_key'
        ? [request.input.provider_api_key]
        : [];
  return protectedServiceMutation(
    database,
    config,
    connectionId,
    '/v1/service-instances/' + encodeURIComponent(serviceId) + '/' + request.action,
    request.input,
    submitted.filter((value): value is string => Boolean(value)),
  );
}

export async function getServiceProvisioning(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return withoutRemoteSecrets(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/service-instances/' + encodeURIComponent(serviceId) + '/provisioning',
      bearer,
    ),
  );
}

function domainPath(serviceId: string, domainId?: string) {
  const base = '/v1/service-instances/' + encodeURIComponent(serviceId) + '/domains';
  return domainId ? base + '/' + encodeURIComponent(domainId) : base;
}

type DomainMutation =
  | { action: 'attach'; domain: string }
  | { action: 'detach'; domainId: string }
  | { action: 'verify'; domainId: string; operation: DomainVerificationAction }
  | { action: 'offer'; domainId: string; offer: DomainDelegationOffer }
  | { action: 'revoke'; domainId: string; grantId: string };

async function domainRequest(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  path: string,
  method: 'GET' | 'POST' | 'DELETE' = 'GET',
  body?: unknown,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const idempotencyKey = method === 'GET' ? undefined : randomUUID();
  try {
    const response = await requestIacpJson(config, connection.endpoint, path, bearer, {
      method,
      body,
      idempotencyKey,
    });
    return {
      status: response.status,
      idempotencyKey,
      result: withoutRemoteSecrets(response.body, [bearer]),
    };
  } catch (cause) {
    if (!(cause instanceof UpstreamResponseError)) throw cause;
    const detail = (cause.body as { detail?: unknown } | null)?.detail;
    const safe =
      typeof detail === 'string' &&
      /^(?:SERVICE_DOMAIN_|SERVICE_DNS_|SERVICE_EXTERNAL_DOMAIN_|DELEGATION_|IACP_)[A-Z0-9_]{1,80}$/.test(
        detail,
      ) &&
      !detail.includes(bearer);
    throw new UpstreamResponseError(cause.status, safe ? { detail } : null);
  }
}

function domainResponse<T>(parsed: { success: true; data: T } | { success: false }): T {
  if (!parsed.success)
    throw new UpstreamPolicyError('IACP no devolvió un resultado de dominio reconocible.');
  return parsed.data;
}

export async function domainAvailability(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  subdomain: string,
) {
  const query = new URLSearchParams({ subdomain });
  const { result } = await domainRequest(
    database,
    config,
    connectionId,
    '/v1/domains/availability?' + query,
  );
  return domainResponse(domainAvailabilitySchema.safeParse(result));
}

export async function serviceDomains(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const { result } = await domainRequest(database, config, connectionId, domainPath(serviceId));
  return domainResponse(serviceDomainsSchema.safeParse(result));
}

export async function domainGrants(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  domainId: string,
) {
  const { result } = await domainRequest(
    database,
    config,
    connectionId,
    '/v1/service-instances/' + encodeURIComponent(serviceId) + '/delegations',
  );
  const envelope = domainResponse(domainGrantsSchema.safeParse(result));
  return domainResponse(
    domainGrantListSchema.safeParse(
      envelope.delegations.filter((grant) => grant.domain_id === domainId),
    ),
  ).filter((grant) => grant.service_id === serviceId);
}

export async function mutateDomain(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  input: DomainMutation,
) {
  const send = (path: string, method: 'POST' | 'DELETE', body?: unknown) =>
    domainRequest(database, config, connectionId, path, method, body);
  if (input.action === 'attach') {
    const response = await send(domainPath(serviceId), 'POST', { domain: input.domain });
    return { ...response, result: domainResponse(domainAttachedSchema.safeParse(response.result)) };
  }
  const resource = domainPath(serviceId, input.domainId);
  if (input.action === 'offer') {
    const response = await send(resource + '/delegations', 'POST', input.offer);
    const offered = domainResponse(domainGrantOfferedSchema.safeParse(response.result));
    if (
      offered.service_id !== serviceId ||
      offered.domain_id !== input.domainId ||
      offered.action !== input.offer.action
    )
      throw new UpstreamPolicyError(
        'IACP devolvió una concesión de dominio que no coincide con la intención.',
      );
    return { ...response, result: offered };
  }
  if (input.action === 'revoke') {
    const grants = await domainGrants(database, config, connectionId, serviceId, input.domainId);
    if (!grants.some((grant) => grant.grant_id === input.grantId))
      throw new UpstreamResponseError(404, { detail: 'DELEGATION_NOT_FOUND' });
    const response = await send(
      '/v1/service-instances/' +
        encodeURIComponent(serviceId) +
        '/delegations/' +
        encodeURIComponent(input.grantId),
      'DELETE',
    );
    return {
      ...response,
      result: domainResponse(domainGrantRevokedSchema.safeParse(response.result)),
    };
  }
  const response =
    input.action === 'verify'
      ? await send(resource + '/' + input.operation, 'POST')
      : await send(resource, 'DELETE');
  const result = domainResponse(domainStatusSchema.safeParse(response.result));
  if (result.domain_id !== input.domainId)
    throw new UpstreamPolicyError('IACP devolvió un estado para otro dominio.');
  return { ...response, result };
}

export async function mutateServiceJob(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  jobId: string,
  action: 'retry' | 'cancel',
  previousExecutionStopped: boolean,
) {
  const job = await getServiceResource(database, config, connectionId, 'service-jobs', jobId);
  if (typeof job.service_id !== 'string' || !job.service_id) {
    throw new UpstreamPolicyError('IACP no publicó el servicio asociado al trabajo.');
  }
  await requireOperableService(database, config, connectionId, job.service_id);
  return serviceMutation(
    database,
    config,
    connectionId,
    '/v1/service-jobs/' + encodeURIComponent(jobId) + '/' + action,
    'POST',
    { previous_execution_stopped: previousExecutionStopped },
  );
}

export async function mutateServiceInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  action: 'deliver' | 'delete',
) {
  const service = await requireOperableService(database, config, connectionId, serviceId);
  if (
    action === 'deliver' &&
    (service.status !== 'awaiting_customer' || service.credentials_available !== false)
  ) {
    throw new ApplicationProvisioningUnavailable(
      'La entrega requiere que el cliente previamente reclame las credenciales mediante IACP.',
    );
  }
  return serviceMutation(
    database,
    config,
    connectionId,
    '/v1/service-instances/' +
      encodeURIComponent(serviceId) +
      (action === 'deliver' ? '/deliver' : ''),
    action === 'delete' ? 'DELETE' : 'POST',
  );
}

export async function listInstances(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/instances' + query, bearer);
  const items = withoutRemoteSecrets(listFromBody(body, ['instances'])) as RemoteInstance[];
  return { items, page: paginationFor(body, query, items.length) };
}

export async function getInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return withoutRemoteSecrets(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/instances/' + encodeURIComponent(instanceId),
      bearer,
    ),
  ) as RemoteInstance;
}

export async function listOperations(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/operations' + query, bearer);
  return withoutRemoteSecrets(listFromBody(body, ['operations', 'items'])) as RemoteOperation[];
}

export async function listOperationsPage(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/operations' + query, bearer);
  const items = withoutRemoteSecrets(
    listFromBody(body, ['operations', 'items']),
  ) as RemoteOperation[];
  return { items, page: paginationFor(body, query, items.length) };
}

export async function getOperation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  operationId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return withoutRemoteSecrets(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/operations/' + encodeURIComponent(operationId),
      bearer,
    ),
  ) as RemoteOperation;
}

export async function listEvents(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/events' + query, bearer);
  return withoutRemoteSecrets(listFromBody(body, ['events', 'items'])) as RemoteEvent[];
}

export async function listEventsPage(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/events' + query, bearer);
  const items = withoutRemoteSecrets(listFromBody(body, ['events', 'items'])) as RemoteEvent[];
  const cursor = (body as { next_after?: unknown }).next_after;
  return {
    items,
    page: {
      ...paginationFor(body, query, items.length),
      nextAfter: typeof cursor === 'number' ? cursor : null,
    },
  };
}

export async function getObservability(
  database: Database,
  config: ServerConfig,
  connectionId: string,
): Promise<Record<string, unknown>> {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/observability', bearer);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return {};
  return withoutRemoteSecrets(body) as Record<string, unknown>;
}

export async function listWorkers(
  database: Database,
  config: ServerConfig,
  connectionId: string,
): Promise<{
  available: boolean;
  source: 'workers' | 'observability' | 'not-published';
  items: unknown[];
  observability: Record<string, unknown>;
}> {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const [workerResponse, observation] = await Promise.all([
    fetchIacp(config, connection.endpoint, '/v1/workers', bearer).catch((cause: unknown) => {
      if (cause instanceof UpstreamResponseError && [404, 405, 501].includes(cause.status))
        return null;
      throw cause;
    }),
    getObservability(database, config, connectionId).catch((cause: unknown) => {
      if (cause instanceof UpstreamResponseError && [401, 403].includes(cause.status)) throw cause;
      return {};
    }),
  ]);
  const raw = workerResponse as { workers?: unknown } | null;
  const hasWorkerCollection = Array.isArray(workerResponse) || Array.isArray(raw?.workers);
  const observedWorkers = (observation as Record<string, unknown>).workers;
  const source = hasWorkerCollection
    ? 'workers'
    : Array.isArray(observedWorkers)
      ? 'observability'
      : 'not-published';
  return {
    available: source !== 'not-published',
    source,
    items: withoutRemoteSecrets(
      hasWorkerCollection
        ? listFromBody(workerResponse, ['workers'])
        : Array.isArray(observedWorkers)
          ? observedWorkers
          : [],
    ) as unknown[],
    observability: observation,
  };
}

export async function listIncidents(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
): Promise<RemoteIncident[]> {
  const [operations, events] = await Promise.all([
    listOperations(database, config, connectionId, query),
    listEvents(database, config, connectionId, query),
  ]);
  const incidents = [
    ...operations
      .filter((item) => {
        const value = item as Record<string, unknown>;
        const status = publishedStatus(value.normalized_status ?? value.status);
        return status === 'failed' || status === 'uncertain' || status === 'stale';
      })
      .map((item, index) => ({
        source: 'operation',
        incidentId:
          stringValue((item as Record<string, unknown>).operation_id) ?? 'operation-' + index,
        item,
      })),
    ...events
      .filter((item) => {
        const value = item as Record<string, unknown>;
        const status = publishedStatus(value.normalized_status ?? value.status);
        return status === 'failed' || status === 'uncertain' || status === 'stale';
      })
      .map((item, index) => ({
        source: 'event',
        incidentId: stringValue((item as Record<string, unknown>).event_id) ?? 'event-' + index,
        item,
      })),
  ];
  return withoutRemoteSecrets(incidents) as RemoteIncident[];
}

export async function provisionInstance(
  database: Database,
  config: ServerConfig,
  input: {
    connectionId: string;
    name: string;
    planId: string;
    imageId: string;
    networkProfile: 'lab_dhcp' | 'prod_static';
    rootPassword?: string;
    sshPublicKey?: string;
    startOnCreate: boolean;
  },
) {
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const idempotencyKey = randomUUID();
  const response = await requestIacpJson(config, connection.endpoint, '/v1/instances', bearer, {
    method: 'POST',
    idempotencyKey,
    body: {
      name: input.name,
      plan_id: input.planId,
      image_id: input.imageId,
      environment: 'lab',
      access: {
        ...(input.rootPassword ? { root_password: input.rootPassword } : {}),
        ssh_public_keys: input.sshPublicKey?.trim() ? [input.sshPublicKey.trim()] : [],
      },
      network_profile: input.networkProfile,
      start_on_create: input.startOnCreate,
    },
  });
  return {
    status: response.status,
    idempotencyKey,
    result: withoutRemoteSecrets(response.body),
  };
}

export async function getInstanceEvidence(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  resource: 'power' | 'network',
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return withoutRemoteSecrets(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/instances/' + encodeURIComponent(instanceId) + '/' + resource,
      bearer,
    ),
  ) as Record<string, unknown>;
}

export async function changeInstancePower(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  action: 'start' | 'shutdown' | 'reboot',
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const idempotencyKey = randomUUID();
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/power/' + action,
    bearer,
    { method: 'POST', idempotencyKey },
  );
  return {
    status: response.status,
    idempotencyKey,
    result: withoutRemoteSecrets(response.body),
  };
}

export async function deleteInstance(
  database: Database,
  config: ServerConfig,
  input: {
    connectionId: string;
    instanceId: string;
  },
) {
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const idempotencyKey = randomUUID();
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(input.instanceId),
    bearer,
    {
      method: 'DELETE',
      idempotencyKey,
    },
  );
  return { status: response.status, result: withoutRemoteSecrets(response.body) };
}

export function isUpstreamResponseError(error: unknown): error is UpstreamResponseError {
  return error instanceof UpstreamResponseError;
}
