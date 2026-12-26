import { z } from 'zod';
import {
  activityEvidence,
  instanceMaintenanceRoutes,
  firewallChange,
  firewallEvidence,
  instanceMetrics,
  instancePolicy,
  reinstallImpactEvidence,
  reinstallOperation,
  consoleSessionCreatedEvidence,
  consoleSessionEvidence,
  consoleSessionListEvidence,
  consoleSessionRequest,
  hostnameEvidence,
  hostnameRequest,
  rootPasswordEvidence,
  rootPasswordReadEvidence,
  rootPasswordRequest,
  snapshotInventory,
  snapshotOperation,
  isPlatformSshKey,
  sshKeyInventory,
  type InstanceMaintenanceRoute,
} from './instance-maintenance';
import {
  instanceMaintenanceFingerprints,
  typedFirewallFingerprints,
  reinstallEdgeModeFingerprint,
  reinstallLaterAuthFingerprint,
} from './instance-maintenance-fingerprints';
import { eventFingerprints } from './event-fingerprints';
import {
  environmentEvidence,
  applicationSchemaEvidence,
  availableApplicationActions,
  domainChange,
  guestOperation,
  managementEvidence,
  managementRoutes,
  releaseChange,
  releaseEvidence,
  operationFingerprint,
  projectEvidence,
  projectVariableEvidence,
  environmentChange,
  environmentSecretRevealEvidence,
  environmentSecretRevealRequest,
  openClawAccessLinkEvidence,
  usableAccessLink,
  openClawAccessLinkRequestEvidence,
  projectVariableRevealEvidence,
  projectVariableRevealRequest,
  projectDefinitionRequest,
  projectDefinitionEvidence,
  projectHistoryEvidence,
  applicationInstallRequest,
  withSharedEdge,
  applicationRemovalImpactEvidence,
  applicationRemovalRequest,
  type ManagementRoute,
} from './resource-management';
import {
  instanceDockerFingerprints,
  managementFingerprints,
  applicationInstallOnInstanceFingerprints,
  applicationCredentialReceiptFingerprint,
  applicationDeliveryReceiptFingerprint,
  serviceDockerWithInstallFingerprint,
} from './resource-management-fingerprints';
import { ownerFeatureFingerprints } from './owner-feature-fingerprints';
import { projectImportFingerprints } from './resource-management-fingerprints';
import {
  dockerRouteAccepted,
  dockerRouteEvidence,
  dockerRouteFingerprints,
  dockerRouteInput,
  dockerRouteListing,
} from './docker-routes';
import { randomBytes, randomUUID, X509Certificate } from 'node:crypto';
import {
  domainAttachedSchema,
  domainAvailabilitySchema,
  domainGrantListSchema,
  domainGrantOfferedSchema,
  domainGrantRevokedSchema,
  domainGrantsSchema,
  ownerDelegationOfferResultSchema,
  serviceDelegationsSchema,
  domainStatusSchema,
  publishedApplicationImages,
  publishedManagementModes,
  publishedManagementScopes,
  publishedServiceManagement,
  serviceDomainsSchema,
  retainedAddressesSchema,
  type ServiceCreateRequest,
  type ApiExplorerReadRequest,
  type AgentReauthentication,
  type AgentConnections,
  type DomainDelegationOffer,
  type DomainVerificationAction,
  type CreateTestCampaignRequest,
  type FinishTestCampaignRequest,
  type OwnerActionOffer,
} from '@iacoc/contracts';
import type { ServerConfig } from '@iacoc/config';
import type { Database } from './db';
import { liveConnectionCredential } from './connections';
import {
  requestIacpJson,
  fetchIacp,
  fetchIacpServiceCa,
  UpstreamPolicyError,
  UpstreamResponseError,
  openIacpEventStream,
} from './upstream';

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
  display_name: string | null;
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

export type RemoteNetworkProfile = Record<string, unknown>;

export type RemoteInstance = Record<string, unknown>;

/**
 * IACP permits destroying only these two non-running provisioning states without
 * a stopped-power observation. The upstream still verifies the plan, leases,
 * and physical absence before it accepts the cleanup.
 */
export function isIacpCleanupCandidate(instance: RemoteInstance): boolean {
  const status = String(instance.normalized_status ?? instance.status ?? '').toLowerCase();
  if (!Object.hasOwn(instance, 'vmid')) return false;
  if (instance.vmid === null) return status === 'failed' || status === 'uncertain';
  return (
    status === 'planned' &&
    typeof instance.vmid === 'number' &&
    Number.isInteger(instance.vmid) &&
    instance.vmid > 0
  );
}

export type RemoteOperation = Record<string, unknown>;
export type RemoteEvent = Record<string, unknown>;
export type RemoteIncident = {
  source: 'operation' | 'event' | 'instance';
  incidentId: string;
  item: Record<string, unknown>;
};

type IncidentSnapshot = { fetchedAt: number; refreshKey: string | null; items: RemoteIncident[] };
const incidentSnapshots = new Map<string, IncidentSnapshot>();
type EventSnapshot = { fetchedAt: number; refreshKey: string | null; items: RemoteEvent[] };
const eventSnapshots = new Map<string, EventSnapshot>();
const incidentSnapshotTtlMs = 15_000;

export function invalidateConnectionHistory(connectionId: string): void {
  incidentSnapshots.delete(connectionId);
  eventSnapshots.delete(connectionId);
}

const sensitiveResponseKey =
  /(password|token|bearer|secret|private[_-]?key|api[_-]?key|credential|device[_-]?code|access[_-]?code|refresh[_-]?code)/i;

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
          ((key === 'credentials_available' ||
            key === 'credentials_recovery_possible' ||
            key === 'credential_receipt_required' ||
            key === 'credentials_retrieved') &&
            typeof field === 'boolean') ||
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
  throw new UpstreamPolicyError('La plataforma no devolvió la colección esperada.');
}

function publishedStatus(value: unknown): string {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function recordValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function publishedIpAddresses(instance: Record<string, unknown>): string[] {
  const observation = recordValue(instance.network_observation);
  const allocation = recordValue(instance.network_allocation);
  const network = recordValue(instance.network);
  const result = recordValue(instance.result);
  const sources = [instance, observation, allocation, network, result].filter(
    (value): value is Record<string, unknown> => value !== null,
  );
  const keys = ['ip_addresses', 'observed_ipv4', 'current_ip_addresses', 'ips', 'ip', 'addresses'];
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key];
      if (Array.isArray(value)) {
        const addresses = value.filter((entry): entry is string => typeof entry === 'string');
        if (addresses.length > 0) return addresses;
      } else if (typeof value === 'string' && value) {
        return [value];
      }
    }
  }
  if (allocation?.status === 'allocated' && typeof allocation.address === 'string') {
    return [allocation.address];
  }
  return [];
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
    display_name: stringValue(item.display_name ?? item.name),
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
): Promise<RemoteNetworkProfile[]> {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  try {
    const body = await fetchIacp(config, connection.endpoint, '/v1/network-profiles', bearer);
    return withoutRemoteSecrets(
      listFromBody(body, ['network_profiles', 'profiles']),
    ) as RemoteNetworkProfile[];
  } catch (cause) {
    if (cause instanceof UpstreamResponseError && [404, 405, 501].includes(cause.status)) return [];
    throw cause;
  }
}

export async function createTestCampaign(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  input: CreateTestCampaignRequest,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/test-campaigns',
    bearer,
    {
      method: 'POST',
      body: input,
    },
  );
  return { status: response.status, result: withoutRemoteSecrets(response.body, [bearer]) };
}

export async function getTestCampaign(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  runId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/test-campaigns/' + encodeURIComponent(runId),
    bearer,
  );
  return { status: response.status, result: withoutRemoteSecrets(response.body, [bearer]) };
}

export async function heartbeatTestCampaign(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  runId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/test-campaigns/' + encodeURIComponent(runId) + '/heartbeat',
    bearer,
    { method: 'POST' },
  );
  return { status: response.status, result: withoutRemoteSecrets(response.body, [bearer]) };
}

export async function finishTestCampaign(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  runId: string,
  input: FinishTestCampaignRequest,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/test-campaigns/' + encodeURIComponent(runId) + '/finish',
    bearer,
    { method: 'POST', body: input },
  );
  return { status: response.status, result: withoutRemoteSecrets(response.body, [bearer]) };
}

export async function listPlans(database: Database, config: ServerConfig, connectionId: string) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/plans', bearer);
  return listFromBody(body, ['plans'])
    .map(normalizePlan)
    .filter((item): item is RemotePlan => item !== null);
}

export async function listEnvironments(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/environments', bearer);
  const catalog = recordValue(body);
  if (!catalog || !Array.isArray(catalog.environments))
    throw new UpstreamPolicyError('La plataforma no devolvió el catálogo de entornos esperado.');
  return withoutRemoteSecrets(catalog) as {
    default_environment: string;
    environments: Record<string, unknown>[];
  };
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
  const body = await fetchIacp(config, connection.endpoint, '/v1/provisioning-catalog', bearer);
  const catalog = recordValue(body);
  if (!catalog || !Array.isArray(catalog.applications))
    throw new UpstreamPolicyError(
      'La plataforma no devolvió el catálogo de aprovisionamiento esperado.',
    );
  return sanitizeProvisioningCatalog(catalog) as {
    version: number;
    applications: Record<string, unknown>[];
  };
}

export async function getApiExplorerDocument(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const document = recordValue(
    await fetchIacp(config, connection.endpoint, '/openapi.json', bearer),
  );
  if (!document || !recordValue(document.paths))
    throw new UpstreamPolicyError('La plataforma no devolvió un documento OpenAPI válido.');
  const safe = sanitizeOpenApiDocument(document) as Record<string, unknown>;
  for (const [path, item] of Object.entries(recordValue(safe.paths) ?? {})) {
    const read = recordValue(recordValue(item)?.get);
    if (read) read['x-iacoc-explorer-read'] = isExplorerReadablePath(path);
  }
  if (publishedServiceManagement(document).ownerAdministrationDefault) {
    const schemas = recordValue(recordValue(safe.components)?.schemas);
    const properties = recordValue(recordValue(schemas?.ManagementConfiguration)?.properties);
    const mode = recordValue(properties?.mode);
    // The wizard needs this verified enum default. Other defaults remain redacted.
    if (mode) mode.default = 'managed';
  }
  return safe;
}

export async function executeApiExplorerRead(
  database: Database,
  config: ServerConfig,
  input: ApiExplorerReadRequest,
) {
  const document = await getApiExplorerDocument(database, config, input.connectionId);
  const paths = recordValue(document.paths) ?? {};
  let selectedPath: string | null = null;
  let selectedPathItem: Record<string, unknown> | null = null;
  let selectedOperation: Record<string, unknown> | null = null;
  for (const [path, rawPathItem] of Object.entries(paths)) {
    const pathItem = recordValue(rawPathItem);
    const operation = recordValue(pathItem?.get);
    if (operation?.operationId === input.operationId) {
      selectedPath = path;
      selectedPathItem = pathItem;
      selectedOperation = operation;
      break;
    }
  }
  if (!selectedPath || !selectedPathItem || !selectedOperation)
    throw new UpstreamPolicyError('La operación no existe en el OpenAPI de esta conexión.');

  const pathParameters = selectedPath.match(/\{([^}]+)\}/g)?.map((item) => item.slice(1, -1)) ?? [];
  const suppliedPathNames = Object.keys(input.pathParams);
  if (
    pathParameters.length !== suppliedPathNames.length ||
    pathParameters.some((name) => !suppliedPathNames.includes(name)) ||
    pathParameters.some((name) => sensitiveResponseKey.test(name) || !input.pathParams[name])
  )
    throw new UpstreamPolicyError('Los parámetros de ruta no coinciden con el contrato publicado.');

  const parameters = [
    ...(Array.isArray(selectedPathItem.parameters) ? selectedPathItem.parameters : []),
    ...(Array.isArray(selectedOperation.parameters) ? selectedOperation.parameters : []),
  ].map(recordValue);
  const queryDefinitions = new Map(
    parameters
      .filter(
        (parameter): parameter is Record<string, unknown> =>
          parameter !== null && parameter.in === 'query' && typeof parameter.name === 'string',
      )
      .map((parameter) => [parameter.name as string, parameter]),
  );
  for (const [name, value] of Object.entries(input.queryParams)) {
    if (!queryDefinitions.has(name) || sensitiveResponseKey.test(name) || value.length > 256)
      throw new UpstreamPolicyError(
        'El parámetro de consulta no está permitido por este contrato.',
      );
  }

  const remotePath = selectedPath.replace(/\{([^}]+)\}/g, (_match, name: string) =>
    encodeURIComponent(input.pathParams[name] ?? ''),
  );
  if (!isExplorerReadablePath(remotePath))
    throw new UpstreamPolicyError(
      'La ruta no pertenece a las lecturas permitidas de la plataforma.',
    );
  const query = new URLSearchParams(input.queryParams).toString();
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const startedAt = Date.now();
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    remotePath + (query ? '?' + query : ''),
    bearer,
    { method: 'GET' },
  );
  return {
    status: response.status,
    latencyMs: Math.max(0, Date.now() - startedAt),
    result: withoutRemoteSecrets(response.body, [bearer]),
  };
}

function isExplorerReadablePath(path: string): boolean {
  return (
    [
      '/health/live',
      '/health/ready',
      '/v1/applications',
      '/v1/application-schemas',
      '/v1/audit/requests',
      '/v1/environments',
      '/v1/events',
      '/v1/events/feed',
      '/v1/events/head',
      '/v1/images',
      '/v1/instances',
      '/v1/network-profiles',
      '/v1/observability',
      '/v1/operations',
      '/v1/plans',
      '/v1/provisioning-catalog',
      '/v1/service-instances',
      '/v1/service-workers',
      '/v1/workers',
      '/v1/domains/availability',
    ].includes(path) ||
    /^\/v1\/instances\/[^/]+(?:\/(?:power|network))?$/.test(path) ||
    /^\/v1\/operations\/[^/]+$/.test(path) ||
    /^\/v1\/service-instances\/[^/]+(?:\/provisioning|\/(?:domains|delegations))?$/.test(path) ||
    /^\/v1\/service-jobs\/[^/]+(?:\/(?:device-login|trace))?$/.test(path)
  );
}

function sanitizeOpenApiDocument(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeOpenApiDocument);
  if (!value || typeof value !== 'object') return value;
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (['default', 'example', 'examples', 'const'].includes(key)) continue;
    if (key === 'properties' && nested && typeof nested === 'object' && !Array.isArray(nested)) {
      result[key] = Object.fromEntries(
        Object.entries(nested as Record<string, unknown>).map(([property, definition]) => [
          property,
          sanitizeOpenApiDocument(definition),
        ]),
      );
      continue;
    }
    if (sensitiveResponseKey.test(key)) continue;
    result[key] = sanitizeOpenApiDocument(nested);
  }
  return result;
}

function sanitizeProvisioningCatalog(value: unknown, schemaProperty = false): unknown {
  if (Array.isArray(value))
    return value.map((item) => sanitizeProvisioningCatalog(item, schemaProperty));
  if (!value || typeof value !== 'object') return value;
  const field = value as Record<string, unknown>;
  const fieldPath = typeof field.path === 'string' ? field.path : '';
  const sensitiveUiField =
    field.sensitive === true || fieldPath.startsWith('secrets.') || fieldPath.includes('password');
  const result: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (schemaProperty && ['default', 'example', 'examples', 'const'].includes(key)) continue;
    if (sensitiveUiField && ['default', 'example', 'examples', 'value'].includes(key)) continue;
    if (sensitiveResponseKey.test(key) && !schemaProperty) continue;
    if (key === 'properties' && nested && typeof nested === 'object' && !Array.isArray(nested)) {
      result[key] = Object.fromEntries(
        Object.entries(nested as Record<string, unknown>).map(([property, definition]) => [
          property,
          sanitizeProvisioningCatalog(definition, sensitiveResponseKey.test(property)),
        ]),
      );
      continue;
    }
    result[key] = sanitizeProvisioningCatalog(nested, false);
  }
  return result;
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

export function readPilotCaCertificate(pem: string) {
  if (
    pem.length > 65536 ||
    !/^-----BEGIN CERTIFICATE-----\r?\n[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\s*$/u.test(pem)
  )
    throw new UpstreamPolicyError('La plataforma no devolvió un certificado CA público válido.');
  let certificate: X509Certificate;
  try {
    certificate = new X509Certificate(pem);
  } catch {
    throw new UpstreamPolicyError('La plataforma no devolvió un certificado CA público válido.');
  }
  if (!certificate.ca) throw new UpstreamPolicyError('El certificado no es una CA.');
  return { pem: certificate.toString(), fingerprint: certificate.fingerprint256 };
}

export async function getServicePilotCa(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return readPilotCaCertificate(
    await fetchIacpServiceCa(config, connection.endpoint, serviceId, bearer),
  );
}

export async function listServiceWorkers(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(config, connection.endpoint, '/v1/service-workers', bearer);
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new UpstreamPolicyError(
      'La plataforma no devolvió una lista de workers de aplicaciones válida.',
    );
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
  requestedIdempotencyKey?: string,
  testCampaignRunId?: string,
  credentialReceipt?: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const idempotencyKey = requestedIdempotencyKey ?? randomUUID();
  const response = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method,
    idempotencyKey,
    ...(credentialReceipt ? { credentialReceipt } : {}),
    ...(body === undefined ? {} : { body }),
    ...(testCampaignRunId ? { testCampaignId: testCampaignRunId } : {}),
  });
  return { status: response.status, idempotencyKey, result: withoutRemoteSecrets(response.body) };
}

export async function discoverProviderModels(
  database: Database,
  config: ServerConfig,
  input: {
    connectionId: string;
    applicationId: string;
    provider: string;
    apiKey: string;
    baseUrl?: string;
  },
) {
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const catalog = await listApplications(database, config, input.connectionId);
  const app = catalog.applications.find((item) => item.application_id === input.applicationId);
  const provider = (Array.isArray(app?.providers) ? app.providers : [])
    .map(recordValue)
    .find((option) => option?.api_provider_id === input.provider);
  if (
    !app?.enabled ||
    provider?.enabled !== true ||
    !Array.isArray(provider.auth_modes) ||
    !provider.auth_modes.includes('api_key')
  ) {
    throw new UpstreamResponseError(422, { detail: 'PROVIDER_NOT_AVAILABLE' });
  }
  try {
    const response = await requestIacpJson(
      config,
      connection.endpoint,
      '/v1/agent-providers/models',
      bearer,
      {
        method: 'POST',
        timeoutMs: 25000,
        body: {
          provider: input.provider,
          provider_api_key: input.apiKey,
          ...(input.baseUrl ? { base_url: input.baseUrl } : {}),
        },
      },
    );
    const data = recordValue(response.body);
    if (
      data?.provider !== input.provider ||
      typeof data.verified !== 'boolean' ||
      !Array.isArray(data.available_models) ||
      !Array.isArray(data.recommended_models)
    ) {
      throw new UpstreamResponseError(502, { detail: 'INVALID_MODEL_CATALOG' });
    }
    const ids = (values: unknown[]) => [
      ...new Set(
        values.filter(
          (id): id is string =>
            typeof id === 'string' &&
            /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/u.test(id) &&
            !id.includes(input.apiKey) &&
            !id.includes(bearer),
        ),
      ),
    ];
    return {
      verified: data.verified,
      models: ids(data.available_models),
      recommended: ids(data.recommended_models),
    };
  } catch (cause) {
    if (cause instanceof UpstreamResponseError) {
      const detail = recordValue(recordValue(cause.body)?.detail);
      if (detail?.code === 'SERVICE_AGENT_PROVIDER_CREDENTIAL_REJECTED')
        throw new UpstreamResponseError(422, { detail: 'PROVIDER_CREDENTIAL_REJECTED' });
      if (detail?.code === 'SERVICE_AGENT_PROVIDER_UNREACHABLE')
        throw new UpstreamResponseError(503, { detail: 'PROVIDER_UNAVAILABLE' });
      if (cause.status === 429)
        throw new UpstreamResponseError(429, { detail: 'PROVIDER_RATE_LIMIT' });
    }
    throw new UpstreamResponseError(502, { detail: 'PROVIDER_MODELS_UNAVAILABLE' });
  }
}

export async function createServiceInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  input: Omit<ServiceCreateRequest, 'connectionId' | 'testCampaignRunId'>,
  idempotencyKey?: string,
  testCampaignRunId?: string,
) {
  if (input.management) {
    const document = await getApiExplorerDocument(database, config, connectionId);
    if (!publishedManagementModes(document).includes(input.management.mode))
      throw new ApplicationProvisioningUnavailable(
        'La conexión no publica la modalidad de gestión solicitada.',
      );
    if (
      input.management.mode === 'managed' &&
      (!input.management.scope?.length ||
        input.management.scope.some(
          (scope) => !publishedManagementScopes(document).includes(scope),
        ))
    )
      throw new ApplicationProvisioningUnavailable(
        'La conexión no publica todos los permisos de administración solicitados.',
      );
  }
  const catalog = await listApplications(database, config, connectionId);
  const application = catalog.applications.find(
    (item) => item.application_id === input.application_id,
  );
  if (!publishedApplicationImages(application).includes(input.instance.image_id)) {
    throw new ApplicationProvisioningUnavailable(
      'La plataforma no ofrece esta aplicación habilitada para la imagen elegida.',
    );
  }
  const requestedModel = input.configuration.agent_bootstrap?.model;
  if (requestedModel?.auth_mode === 'later') {
    // El catálogo publica cada modo como objeto `{ id, enabled }`, no como texto.
    const later = Array.isArray(application?.auth_modes) ? application.auth_modes : [];
    if (
      !later.some((mode) => {
        const entry = recordValue(mode);
        return entry ? entry.id === 'later' && entry.enabled === true : mode === 'later';
      })
    )
      throw new ApplicationProvisioningUnavailable(
        'La plataforma no permite instalar este agente sin proveedor de IA.',
      );
  } else if (requestedModel) {
    const providers = Array.isArray(application?.providers) ? application.providers : [];
    if (
      !providers.some((candidate) => {
        const provider = recordValue(candidate);
        return (
          provider !== null &&
          provider !== undefined &&
          provider.api_provider_id === requestedModel.provider &&
          provider.enabled === true &&
          Array.isArray(provider.auth_modes) &&
          provider.auth_modes.includes(requestedModel.auth_mode)
        );
      })
    )
      throw new ApplicationProvisioningUnavailable(
        'La plataforma no ofrece el proveedor y modo de autenticación solicitados.',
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
    idempotencyKey,
    testCampaignRunId,
  );
}

async function protectedServiceMutation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  path: string,
  input: unknown,
  submitted: string[],
  idempotencyKey?: string,
  testCampaignRunId?: string,
) {
  try {
    const result = await serviceMutation(
      database,
      config,
      connectionId,
      path,
      'POST',
      input,
      idempotencyKey,
      testCampaignRunId,
    );
    return { ...result, result: withoutRemoteSecrets(result.result, submitted) };
  } catch (cause) {
    if (!(cause instanceof UpstreamResponseError)) throw cause;
    const detail = (cause.body as { detail?: unknown } | null)?.detail;
    const safeDetail =
      typeof detail === 'string' &&
      /^(?:SERVICE_|IACP_|INSTANCE_|TEST_CAMPAIGN_)[A-Z0-9_]{1,80}$/.test(detail) &&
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
  if (service.management_mode === 'self_managed' && service.status === 'delivered')
    throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_UNAVAILABLE' });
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

const subscriptionChallenge = z.object({
  status: z.string().max(40),
  verification_uri: z
    .url()
    .refine((value) => {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    })
    .optional(),
  user_code: z
    .string()
    .regex(/^[A-Za-z0-9-]{4,32}$/)
    .optional(),
  expires_at: z.number().optional(),
});

/** Job del agente que espera (o acaba de recibir) la autorización de la suscripción. */
async function subscriptionJob(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  await requireOperableService(database, config, connectionId, serviceId);
  const trace = (await getServiceProvisioning(database, config, connectionId, serviceId)) as {
    job_id?: unknown;
    state?: unknown;
  };
  return trace.state === 'waiting_subscription' && typeof trace.job_id === 'string'
    ? trace.job_id
    : null;
}

export async function getSubscriptionChallenge(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const jobId = await subscriptionJob(database, config, connectionId, serviceId);
  if (!jobId) return { status: 'none' };
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const parsed = subscriptionChallenge.safeParse(
    await fetchIacp(
      config,
      connection.endpoint,
      '/v1/service-jobs/' + encodeURIComponent(jobId) + '/device-login',
      bearer,
    ),
  );
  if (!parsed.success)
    throw new UpstreamPolicyError('La plataforma no devolvió una autorización reconocible.');
  return parsed.data;
}

/** IACP no reanuda solo: tras autorizar (o si el código venció) hay que reiniciar el enlace. */
export async function restartSubscription(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const jobId = await subscriptionJob(database, config, connectionId, serviceId);
  if (!jobId) throw new UpstreamResponseError(409, { detail: 'SERVICE_SUBSCRIPTION_NOT_WAITING' });
  return protectedServiceMutation(
    database,
    config,
    connectionId,
    '/v1/service-jobs/' + encodeURIComponent(jobId) + '/subscription/restart',
    undefined,
    [],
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
  | { action: 'revoke' | 'reconcileGrant'; domainId: string; grantId: string };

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
      /^(?:SERVICE_|DELEGATION_|CAMPAIGN_|IACP_)[A-Z0-9_]{1,80}$/.test(detail) &&
      !detail.includes(bearer);
    throw new UpstreamResponseError(cause.status, safe ? { detail } : null);
  }
}

function domainResponse<T>(parsed: { success: true; data: T } | { success: false }): T {
  if (!parsed.success)
    throw new UpstreamPolicyError('La plataforma no devolvió un resultado de dominio reconocible.');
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

export async function serviceDelegations(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const { result } = await domainRequest(
    database,
    config,
    connectionId,
    '/v1/service-instances/' + encodeURIComponent(serviceId) + '/delegations',
  );
  return domainResponse(serviceDelegationsSchema.safeParse(result));
}

export async function createOwnerDelegation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  input: OwnerActionOffer,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/service-instances/' + encodeURIComponent(serviceId) + '/delegations',
    bearer,
    { method: 'POST', body: input },
  );
  const offered = domainResponse(ownerDelegationOfferResultSchema.safeParse(response.body));
  if (
    offered.service_id !== serviceId ||
    offered.domain_id !== null ||
    offered.action !== input.action
  )
    throw new UpstreamPolicyError(
      'La plataforma devolvió una autorización que no coincide con la intención.',
    );
  return { status: response.status, result: offered };
}

export async function revokeOwnerDelegation(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  grantId: string,
) {
  const current = await serviceDelegations(database, config, connectionId, serviceId);
  const grant = current.delegations.find(
    (item) => item.grant_id === grantId && item.service_id === serviceId && item.domain_id === null,
  );
  if (!grant) throw new UpstreamResponseError(404, { detail: 'DELEGATION_NOT_FOUND' });
  if (!['offered', 'claimed'].includes(grant.state))
    throw new UpstreamResponseError(409, { detail: 'DELEGATION_OFFER_ALREADY_CLAIMED' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/service-instances/' +
      encodeURIComponent(serviceId) +
      '/delegations/' +
      encodeURIComponent(grantId),
    bearer,
    { method: 'DELETE' },
  );
  const result = domainResponse(z.object({ state: z.literal('revoked') }).safeParse(response.body));
  return { status: response.status, result };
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
        'La plataforma devolvió una concesión de dominio que no coincide con la intención.',
      );
    return { ...response, result: offered };
  }
  if (input.action === 'revoke' || input.action === 'reconcileGrant') {
    const grants = await domainGrants(database, config, connectionId, serviceId, input.domainId);
    const grant = grants.find((grant) => grant.grant_id === input.grantId);
    if (!grant) throw new UpstreamResponseError(404, { detail: 'DELEGATION_NOT_FOUND' });
    const response = await send(
      '/v1/service-instances/' +
        encodeURIComponent(serviceId) +
        '/delegations/' +
        encodeURIComponent(input.grantId) +
        (input.action === 'reconcileGrant' ? '/reconcile' : ''),
      input.action === 'reconcileGrant' ? 'POST' : 'DELETE',
    );
    if (input.action === 'reconcileGrant') {
      const state = z.object({
        state: z.enum([
          'verified',
          'applied',
          'unknown',
          'failed',
          'running',
          'claimed',
          'offered',
          'revoked',
          'expired',
        ]),
      });
      return { ...response, result: domainResponse(state.safeParse(response.result)) };
    }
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
    throw new UpstreamPolicyError('La plataforma devolvió un estado para otro dominio.');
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
    throw new UpstreamPolicyError('La plataforma no informó el servicio asociado al trabajo.');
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

/** IACP e0172f1 keeps credentials readable after they are claimed, so `credentials_retrieved` is
 * the evidence. Older releases only flipped `credentials_available` to false. */
export function credentialsWereClaimed(service: Record<string, unknown>) {
  return service.credentials_retrieved === true || service.credentials_available === false;
}

export async function mutateServiceInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  action: 'deliver' | 'delete',
  idempotencyKey?: string,
  credentialReceipt?: string,
) {
  const service = await requireOperableService(database, config, connectionId, serviceId);
  if (
    action === 'deliver' &&
    (service.status !== 'awaiting_customer' ||
      !credentialsWereClaimed(service) ||
      !idempotencyKey ||
      (service.credential_receipt_required === true && !credentialReceipt))
  ) {
    throw new ApplicationProvisioningUnavailable(
      'La entrega requiere credenciales reclamadas y el recibo de la plataforma correspondiente.',
    );
  }
  if (action === 'deliver') {
    const document = await fetchIacp(
      config,
      connectionTarget(database, config, connectionId).connection.endpoint,
      '/openapi.json',
      connectionTarget(database, config, connectionId).bearer,
    );
    if (
      operationFingerprint(document, 'POST', '/v1/service-instances/{service_id}/deliver') !==
      applicationDeliveryReceiptFingerprint
    )
      throw new UpstreamResponseError(409, {
        detail: 'APPLICATION_DELIVERY_CONTRACT_INCOMPATIBLE',
      });
  }
  return serviceMutation(
    database,
    config,
    connectionId,
    '/v1/service-instances/' +
      encodeURIComponent(serviceId) +
      (action === 'deliver' ? '/deliver' : ''),
    action === 'delete' ? 'DELETE' : 'POST',
    undefined,
    idempotencyKey,
    undefined,
    credentialReceipt,
  );
}

const deliveryFieldName = /^[a-z][a-z0-9_]{0,63}$/u;

/** Retrieves only fields named by the live catalog's delivery schema. Values and receipt are
 * returned once to an authenticated, explicit GUI action and must never enter query caches. */
export async function retrieveServiceCredentials(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  idempotencyKey: string,
) {
  const service = await requireOperableService(database, config, connectionId, serviceId);
  const delivered = service.status === 'delivered';
  if (
    (!delivered && service.status !== 'awaiting_customer') ||
    (service.credentials_available !== true && service.credentials_recovery_possible !== true)
  )
    throw new UpstreamResponseError(409, {
      detail:
        delivered && service.credentials_available === false
          ? 'CREDENTIALS_NOT_RETAINED'
          : 'CREDENTIALS_UNAVAILABLE',
    });

  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const [document, catalog] = await Promise.all([
    fetchIacp(config, connection.endpoint, '/openapi.json', bearer),
    listApplications(database, config, connectionId),
  ]);
  const path = '/v1/service-instances/{service_id}/credentials';
  if (operationFingerprint(document, 'POST', path) !== applicationCredentialReceiptFingerprint)
    throw new UpstreamResponseError(409, { detail: 'CREDENTIAL_RECEIPT_CONTRACT_INCOMPATIBLE' });

  const application = catalog.applications.find(
    (item) => item.application_id === service.application_id,
  );
  const delivery = recordValue(application?.delivery_schema);
  const webFields = Array.isArray(delivery?.web_fields)
    ? delivery.web_fields.filter(
        (field): field is string => typeof field === 'string' && deliveryFieldName.test(field),
      )
    : [];
  if (
    delivery?.method !== 'POST' ||
    delivery.path !== path ||
    delivery.idempotency_key_required !== true ||
    delivery.receipt_field !== 'credential_receipt' ||
    webFields.length === 0
  )
    throw new UpstreamResponseError(409, { detail: 'CREDENTIAL_DELIVERY_SCHEMA_INCOMPATIBLE' });

  const response = await requestIacpJson(
    config,
    connection.endpoint,
    path.replace('{service_id}', encodeURIComponent(serviceId)),
    bearer,
    {
      method: 'POST',
      idempotencyKey,
    },
  );
  const result = recordValue(response.body);
  const receipt = result?.credential_receipt;
  if (
    response.status !== 200 ||
    !result ||
    typeof receipt !== 'string' ||
    receipt.length < 16 ||
    receipt.length > 128
  )
    throw new UpstreamResponseError(502, { detail: 'CREDENTIAL_RECEIPT_RESPONSE_INVALID' });

  const fields: Record<string, string> = {};
  for (const name of webFields) {
    const value = result[name];
    if (typeof value === 'string' && value.length > 0 && value.length <= 8192) fields[name] = value;
  }
  if (result.access === 'ssh' || result.access === 'https') fields.access = result.access;
  if (typeof fields.access_url === 'string') {
    try {
      const url = new URL(fields.access_url);
      if (url.protocol !== 'https:' || url.username || url.password || url.hash)
        delete fields.access_url;
    } catch {
      delete fields.access_url;
    }
  }
  if (!Object.keys(fields).length)
    throw new UpstreamResponseError(502, { detail: 'CREDENTIAL_FIELDS_MISSING' });
  return { serviceId, applicationId: String(service.application_id), fields, receipt };
}

export async function listInstances(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  query: string,
  includeNetwork = false,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const parsedQuery = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  // Las lecturas normales excluyen eliminadas; el historial lo solicita explícitamente.
  if (!parsedQuery.has('include_deleted')) {
    parsedQuery.set('include_deleted', 'false');
  }
  const encodedQuery = parsedQuery.toString();
  const body = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/instances?' + encodedQuery,
    bearer,
  );
  const items = withoutRemoteSecrets(listFromBody(body, ['instances'])) as RemoteInstance[];
  const page = paginationFor(body, query, items.length);
  if (!includeNetwork) return { items, page };

  const enriched: RemoteInstance[] = [];
  for (let offset = 0; offset < items.length; offset += 6) {
    const chunk = await Promise.all(
      items.slice(offset, offset + 6).map(async (item) => {
        const instanceId = stringValue(item.instance_id) ?? stringValue(item.id);
        if (!instanceId || String(item.status ?? '').toLowerCase() === 'deleted') return item;
        try {
          const network = await getInstanceNetwork(database, config, connectionId, instanceId);
          const addresses = Array.isArray(network.ip_addresses)
            ? network.ip_addresses.filter((value): value is string => typeof value === 'string')
            : [];
          return {
            ...item,
            ip_addresses: addresses,
            network,
            network_allocation: network.network_allocation ?? item.network_allocation ?? null,
            network_profile: network.network_profile ?? item.network_profile ?? null,
          };
        } catch {
          return {
            ...item,
            network: {
              instance_id: instanceId,
              status: 'unavailable',
              ip_addresses: [],
              reason: 'NETWORK_OBSERVATION_UNAVAILABLE',
            },
          };
        }
      }),
    );
    enriched.push(...chunk);
  }
  return { items: enriched, page };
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

/** Installs an IACP catalog application on the exact existing instance selected by the user. */
export async function installApplicationOnInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  input: unknown,
  idempotencyKey: string,
) {
  const request = applicationInstallRequest.parse(input);
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    !applicationInstallOnInstanceFingerprints.includes(
      operationFingerprint(document, 'POST', '/v1/instances/{instance_id}/applications') ?? '',
    )
  )
    throw new UpstreamResponseError(409, { detail: 'APPLICATION_INSTALL_CONTRACT_INCOMPATIBLE' });

  const instance = await getInstance(database, config, connectionId, instanceId);
  if (String(instance.instance_id ?? instance.id ?? '') !== instanceId)
    throw new UpstreamResponseError(404, { detail: 'INSTANCE_IDENTITY_MISMATCH' });

  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/applications',
    bearer,
    { method: 'POST', body: withSharedEdge(request, document), idempotencyKey },
  );
  const submittedSecrets = Object.values(request.secrets ?? {}).filter(
    (value): value is string => value.length > 0,
  );
  const body = recordValue(withoutRemoteSecrets(response.body, [bearer, ...submittedSecrets]));
  if (
    response.status !== 202 ||
    body?.instance_id !== instanceId ||
    typeof body.service_id !== 'string' ||
    typeof body.job_id !== 'string' ||
    typeof body.status !== 'string'
  )
    throw new UpstreamResponseError(502, { detail: 'APPLICATION_INSTALL_RESPONSE_INVALID' });
  return { status: response.status, item: body };
}

export async function getInstancePower(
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
      '/v1/instances/' + encodeURIComponent(instanceId) + '/power',
      bearer,
    ),
  ) as Record<string, unknown>;
}

export async function getInstanceNetwork(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/network',
    bearer,
  );
  const network = recordValue(body) ?? {};
  const ipAddresses = publishedIpAddresses(network);
  const upstreamStatus = stringValue(network.status);
  return withoutRemoteSecrets({
    ...network,
    instance_id: stringValue(network.instance_id) ?? instanceId,
    remote_status: upstreamStatus,
    status: ipAddresses.length > 0 ? 'published' : (upstreamStatus ?? 'not-published'),
    ip_addresses: ipAddresses,
    network_mode: network.network_mode ?? null,
    network_profile: network.network_profile ?? null,
    network_observation: network.network_observation ?? null,
    network_allocation: network.network_allocation ?? null,
    node: network.node ?? null,
  }) as Record<string, unknown>;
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
  const parameters = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const requestedLimit = Number(parameters.get('limit') ?? 100);
  const requestedOffset = Number(parameters.get('offset') ?? 0);
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(500, Math.floor(requestedLimit)))
    : 100;
  const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.floor(requestedOffset)) : 0;
  const items = await listAllEvents(database, config, connectionId, parameters.get('refresh'));
  const direction = parameters.get('sort') === 'asc' ? 1 : -1;
  return withoutRemoteSecrets(
    [...items]
      .sort((left, right) => {
        const difference = incidentTimestamp(left) - incidentTimestamp(right);
        return difference === 0
          ? direction * String(left.event_id ?? '').localeCompare(String(right.event_id ?? ''))
          : direction * difference;
      })
      .slice(offset, offset + limit),
  ) as RemoteEvent[];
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

const eventCursorPattern = /^o\d{1,18}\.s\d{1,18}$/u;

function eventCursorParts(cursor: string): [bigint, bigint] | null {
  if (!eventCursorPattern.test(cursor)) return null;
  const [operations, services] = cursor.slice(1).split('.s');
  if (!operations || !services) return null;
  return [BigInt(operations), BigInt(services)];
}

async function requireEventContract(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  path: string,
  expected: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (operationFingerprint(document, 'GET', path) !== expected)
    throw new UpstreamResponseError(409, { detail: 'EVENT_CONTRACT_UNAVAILABLE' });
  return { connection, bearer };
}

export async function getEventFeedHead(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = await requireEventContract(
    database,
    config,
    connectionId,
    '/v1/events/head',
    eventFingerprints.head,
  );
  const body = recordValue(await fetchIacp(config, connection.endpoint, '/v1/events/head', bearer));
  const cursor = typeof body?.cursor === 'string' ? body.cursor : '';
  if (!eventCursorPattern.test(cursor))
    throw new UpstreamResponseError(502, { detail: 'EVENT_HEAD_RESPONSE_INVALID' });
  return { cursor };
}

export async function listEventFeed(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  input: { after?: string; limit: number },
) {
  const after = input.after;
  if (
    (after !== undefined && !eventCursorPattern.test(after)) ||
    !Number.isInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > 200
  )
    throw new UpstreamResponseError(422, { detail: 'EVENT_CURSOR_INVALID' });
  const { connection, bearer } = await requireEventContract(
    database,
    config,
    connectionId,
    '/v1/events/feed',
    eventFingerprints.feed,
  );
  const query = new URLSearchParams({ limit: String(input.limit) });
  if (after) query.set('after', after);
  const raw = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/events/feed?' + query.toString(),
    bearer,
  );
  const body = recordValue(raw);
  const items = body?.items;
  const next = typeof body?.next === 'string' ? body.next : '';
  const hasMore = body?.has_more;
  const previousParts = eventCursorParts(after ?? 'o0.s0');
  const nextParts = eventCursorParts(next);
  if (
    !Array.isArray(items) ||
    !nextParts ||
    !previousParts ||
    nextParts[0] < previousParts[0] ||
    nextParts[1] < previousParts[1] ||
    typeof hasMore !== 'boolean' ||
    items.some((item) => !recordValue(item))
  )
    throw new UpstreamResponseError(502, { detail: 'EVENT_FEED_RESPONSE_INVALID' });
  return {
    items: withoutRemoteSecrets(items, [bearer]) as Record<string, unknown>[],
    next,
    hasMore,
  };
}

export async function openEventStream(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  input: { after?: string; lastEventId?: string; seconds: number; signal: AbortSignal },
) {
  if (
    (input.after && !eventCursorPattern.test(input.after)) ||
    (input.lastEventId && !eventCursorPattern.test(input.lastEventId))
  )
    throw new UpstreamResponseError(422, { detail: 'EVENT_CURSOR_INVALID' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (operationFingerprint(document, 'GET', '/v1/events/stream') !== eventFingerprints.stream)
    throw new UpstreamResponseError(409, { detail: 'EVENT_STREAM_CONTRACT_UNAVAILABLE' });
  return openIacpEventStream(config, connection.endpoint, bearer, input);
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
  const parameters = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
  const refreshKey = parameters.get('refresh');
  const cached = incidentSnapshots.get(connectionId);
  const cacheIsFresh = cached && Date.now() - cached.fetchedAt < incidentSnapshotTtlMs;
  const mayReuseCache = cacheIsFresh && (!refreshKey || cached.refreshKey === refreshKey);

  let incidents: RemoteIncident[];
  if (mayReuseCache) {
    incidents = cached.items;
  } else {
    const [operations, events, failedInstances] = await Promise.all([
      listAllOperations(database, config, connectionId),
      listAllEvents(database, config, connectionId, refreshKey),
      listAllFailedInstances(database, config, connectionId),
    ]);
    const failedStatus = (item: Record<string, unknown>) => {
      const status = publishedStatus(item.normalized_status ?? item.status);
      return status === 'failed' || status === 'uncertain' || status === 'stale';
    };
    incidents = [
      ...operations
        .filter((item) => failedStatus(item))
        .map((item, index) => ({
          source: 'operation' as const,
          incidentId: stringValue(item.operation_id) ?? 'operation-' + index,
          item,
        })),
      ...events
        .filter((item) => failedStatus(item))
        .map((item, index) => ({
          source: 'event' as const,
          incidentId:
            typeof item.event_id === 'string' || typeof item.event_id === 'number'
              ? String(item.event_id)
              : 'event-' + index,
          item,
        })),
      ...failedInstances
        .filter((item) => failedStatus(item))
        .map((item, index) => {
          const latest = recordValue(item.latest_operation);
          return {
            source: 'instance' as const,
            incidentId:
              stringValue(item.instance_id) ?? stringValue(item.id) ?? 'instance-' + index,
            item: latest ? { ...latest, ...item, latest_operation: latest } : item,
          };
        }),
    ];
    incidentSnapshots.set(connectionId, {
      fetchedAt: Date.now(),
      refreshKey,
      items: incidents,
    });
  }

  const sortDirection = parameters.get('sort') === 'asc' ? 1 : -1;
  return withoutRemoteSecrets(
    [...incidents].sort((left, right) => {
      const dateDifference = incidentTimestamp(left.item) - incidentTimestamp(right.item);
      return dateDifference === 0
        ? sortDirection * left.incidentId.localeCompare(right.incidentId)
        : sortDirection * dateDifference;
    }),
  ) as RemoteIncident[];
}

async function listAllOperations(
  database: Database,
  config: ServerConfig,
  connectionId: string,
): Promise<RemoteOperation[]> {
  const pageSize = 100;
  const items: RemoteOperation[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await listOperations(
      database,
      config,
      connectionId,
      `?limit=${pageSize}&offset=${offset}`,
    );
    items.push(...page);
    if (page.length < pageSize) return items;
  }
}

async function listAllEvents(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  refreshKey: string | null = null,
): Promise<RemoteEvent[]> {
  const cached = eventSnapshots.get(connectionId);
  const cacheIsFresh = cached && Date.now() - cached.fetchedAt < incidentSnapshotTtlMs;
  if (cacheIsFresh && (!refreshKey || cached.refreshKey === refreshKey)) return cached.items;
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const pageSize = 500;
  const items: RemoteEvent[] = [];
  const seen = new Set<string>();
  let after = 0;
  for (;;) {
    const body = await fetchIacp(
      config,
      connection.endpoint,
      `/v1/events?after=${after}&limit=${pageSize}`,
      bearer,
    );
    const page = listFromBody(body, ['events', 'items']) as RemoteEvent[];
    if (page.length === 0) {
      eventSnapshots.set(connectionId, { fetchedAt: Date.now(), refreshKey, items });
      return items;
    }
    for (const item of page) {
      const id = item.event_id;
      const key = id === undefined || id === null ? '' : String(id);
      if (!key || !seen.has(key)) items.push(item);
      if (key) seen.add(key);
    }
    const bodyRecord = recordValue(body);
    const nextAfter = Number(bodyRecord?.next_after);
    const lastEventId = Number(page.at(-1)?.event_id);
    const cursor = Number.isSafeInteger(nextAfter) ? nextAfter : lastEventId;
    if (!Number.isSafeInteger(cursor) || cursor <= after) {
      eventSnapshots.set(connectionId, { fetchedAt: Date.now(), refreshKey, items });
      return items;
    }
    after = cursor;
  }
}

async function listAllFailedInstances(
  database: Database,
  config: ServerConfig,
  connectionId: string,
): Promise<RemoteInstance[]> {
  const pageSize = 100;
  const items: RemoteInstance[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await listInstances(
      database,
      config,
      connectionId,
      `?status=failed&include_deleted=false&limit=${pageSize}&offset=${offset}`,
    ).then((result) => result.items);
    items.push(...page);
    if (page.length < pageSize) return items;
  }
}

function incidentTimestamp(item: Record<string, unknown>): number {
  const value =
    item.occurred_at ?? item.updated_at ?? item.finished_at ?? item.created_at ?? item.observed_at;
  if (typeof value !== 'string') return 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export async function provisionInstance(
  database: Database,
  config: ServerConfig,
  input: {
    connectionId: string;
    idempotencyKey?: string;
    name: string;
    planId: string;
    imageId: string;
    networkProfile: 'lab-dhcp' | 'wan-static' | 'lab_dhcp' | 'prod_static';
    rootPassword?: string;
    sshPublicKey?: string;
    startOnCreate: boolean;
    testCampaignRunId?: string;
    access?: { rootPassword?: string; sshPublicKeys: string[] };
    commercialContext?: {
      customerId?: string;
      customerTag?: string;
      orderId?: string;
      productId?: string;
    };
  },
) {
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const idempotencyKey = input.idempotencyKey ?? randomUUID();
  // Las credenciales indicadas por quien solicita se envían tal cual. Sin ninguna,
  // se genera una contraseña efímera que no se persiste ni se devuelve.
  const rootPassword = input.access?.rootPassword ?? input.rootPassword;
  const sshPublicKeys = [
    ...(input.access?.sshPublicKeys ?? []),
    ...(input.sshPublicKey?.trim() ? [input.sshPublicKey.trim()] : []),
  ];
  const effectivePassword =
    rootPassword ?? (sshPublicKeys.length ? undefined : randomBytes(32).toString('base64url'));
  const context = input.commercialContext;
  const commercialContext =
    context && context.customerId && context.customerTag && context.orderId && context.productId
      ? {
          customer_id: context.customerId,
          customer_tag: context.customerTag,
          order_id: context.orderId,
          product_id: context.productId,
        }
      : undefined;
  const response = await requestIacpJson(config, connection.endpoint, '/v1/instances', bearer, {
    method: 'POST',
    idempotencyKey,
    ...(input.testCampaignRunId ? { testCampaignId: input.testCampaignRunId } : {}),
    body: {
      name: input.name,
      plan_id: input.planId,
      image_id: input.imageId,
      environment: 'lab',
      access: {
        ...(effectivePassword ? { root_password: effectivePassword } : {}),
        ssh_public_keys: sshPublicKeys,
      },
      ...(commercialContext ? { commercial_context: commercialContext } : {}),
      network_profile:
        input.networkProfile === 'wan-static' || input.networkProfile === 'prod_static'
          ? 'prod_static'
          : 'lab_dhcp',
      start_on_create: input.startOnCreate,
    },
  });
  return {
    status: response.status,
    idempotencyKey,
    result: withoutRemoteSecrets(response.body),
  };
}

export async function reconcileInstance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const idempotencyKey = randomUUID();
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/reconcile',
    bearer,
    { method: 'POST', idempotencyKey, body: {} },
  );
  return { status: response.status, idempotencyKey, result: withoutRemoteSecrets(response.body) };
}

export async function reconcileInstanceDns(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/dns/reconcile',
    bearer,
    { method: 'POST' },
  );
  return {
    status: response.status,
    result: withoutRemoteSecrets(response.body, [bearer]),
  };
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
    idempotencyKey?: string;
  },
) {
  const { connection, bearer } = connectionTarget(database, config, input.connectionId);
  const idempotencyKey = input.idempotencyKey ?? randomUUID();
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

export async function serviceManagementRequest(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  route: ManagementRoute,
  input?: { body: unknown; key: string },
  operationId?: string,
  target: 'service' | 'instance' = 'service',
  projectName?: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const bare = target === 'instance';
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  const routeTemplate = (name: ManagementRoute) => {
    const [method, path] = managementRoutes[name];
    return {
      method,
      template: bare
        ? path.replace('/service-instances/{service_id}', '/instances/{instance_id}')
        : path,
    };
  };
  const supported = (name: ManagementRoute) => {
    const { method, template } = routeTemplate(name);
    const fingerprint = operationFingerprint(document, method, template);
    const imports: Partial<Record<ManagementRoute, string>> =
      projectImportFingerprints[bare ? 'instance' : 'service'];
    if (fingerprint !== null && fingerprint === imports[name]) return true;
    if (bare && name !== 'operation') {
      return (
        Object.hasOwn(instanceDockerFingerprints, name) &&
        fingerprint === instanceDockerFingerprints[name as keyof typeof instanceDockerFingerprints]
      );
    }
    return (
      fingerprint === managementFingerprints[name] ||
      (name === 'docker' && fingerprint === serviceDockerWithInstallFingerprint)
    );
  };
  if (
    !(bare ? supported('projects') && supported('docker') : supported('management')) ||
    (!(bare && route === 'management') && !supported(route)) ||
    (input && route !== 'revokeManagement' && !supported('operation'))
  )
    throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_CONTRACT_INCOMPATIBLE' });

  const inputBody = recordValue(input?.body);
  const send = async (name: ManagementRoute, applicationId?: string) => {
    const { method, template } = routeTemplate(name);
    const path = template
      .replace('{service_id}', encodeURIComponent(serviceId))
      .replace('{instance_id}', encodeURIComponent(serviceId))
      .replace('{guest_operation_id}', encodeURIComponent(operationId ?? ''))
      .replace('{name}', encodeURIComponent(String(projectName ?? inputBody?.name ?? '')))
      .replace('{domain_id}', encodeURIComponent(String(inputBody?.domainId ?? '')))
      .replace('{variable}', encodeURIComponent(String(inputBody?.variable ?? '')))
      .replace('{application_id}', encodeURIComponent(applicationId ?? ''));
    try {
      return (
        await requestIacpJson(config, connection.endpoint, path, bearer, {
          method,
          ...(input && method !== 'GET' ? { idempotencyKey: input.key } : {}),
          ...(input && method !== 'GET' && method !== 'DELETE'
            ? {
                body:
                  name === 'applyDomain'
                    ? { change: inputBody?.change }
                    : name === 'applyProjectVariables'
                      ? environmentChange.strip().parse(input.body)
                      : input.body,
              }
            : {}),
        })
      ).body;
    } catch (cause) {
      if (!(cause instanceof UpstreamResponseError)) throw cause;
      const detail = recordValue(cause.body)?.detail;
      if (name === 'validateProject' && cause.status === 422) {
        const issue = recordValue(detail);
        const code = issue?.code;
        const path = issue?.path;
        if (typeof code === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(code)) {
          // Only structural Compose paths are safe to show. YAML input and excerpts stay upstream.
          const safePath =
            typeof path === 'string' &&
            /^(services|volumes|networks)(?:\.[a-zA-Z0-9_-]+|\[\d+\]){0,4}$/.test(path)
              ? path.slice(0, 140)
              : undefined;
          return { valid: false, code, path: safePath };
        }
      }
      // Never forward validation input, Compose source or environment values in errors.
      throw new UpstreamResponseError(
        cause.status,
        typeof detail === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(detail) ? { detail } : null,
        cause.retryAfter,
      );
    }
  };

  // A guest operation may outlive the service record it removed. Query it directly by its
  // published ID and bind the returned evidence to the service context before returning it.
  if (!bare && route === 'operation') {
    if (!operationId) throw new UpstreamResponseError(400, { detail: 'OPERATION_ID_REQUIRED' });
    let serviceRemoved = false;
    let removalOnly = false;
    try {
      await getServiceResource(database, config, connectionId, 'service-instances', serviceId);
    } catch (cause) {
      if (cause instanceof UpstreamResponseError && cause.status === 404) serviceRemoved = true;
      else throw cause;
    }
    if (!serviceRemoved) {
      const currentManagement = managementEvidence.parse(await send('management'));
      if (currentManagement.service_id !== serviceId)
        throw new UpstreamResponseError(502, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
      const ownRemoval =
        currentManagement.scope?.includes('application-lifecycle') &&
        currentManagement.operations.some(
          (op) =>
            op.guest_operation_id === operationId &&
            ['application_remove', 'remove_application'].includes(op.action),
        );
      removalOnly = !currentManagement.available;
      if (currentManagement.mode !== 'managed' || (removalOnly && !ownRemoval))
        throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_UNAVAILABLE' });
    }
    const item = guestOperation.parse(withoutRemoteSecrets(await send('operation'), [bearer]));
    if (
      item.service_id !== serviceId ||
      item.guest_operation_id !== operationId ||
      (removalOnly && !['application_remove', 'remove_application'].includes(item.action))
    )
      throw new UpstreamResponseError(404, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
    return item;
  }

  const listing = bare
    ? projectEvidence.omit({ service_id: true }).parse(await send('projects'))
    : undefined;
  const management = bare ? undefined : managementEvidence.parse(await send('management'));
  if (management && management.service_id !== serviceId)
    throw new UpstreamResponseError(502, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
  if (route === 'management') {
    return {
      // Un VPS sin aplicación lo administra su propietario: IACP no publica modalidad.
      ...(listing ? { ...listing, mode: 'managed' } : management),
      ...(management
        ? {
            actions: availableApplicationActions(management),
            ownerAdministrationDefault:
              publishedServiceManagement(document).ownerAdministrationDefault,
          }
        : {}),
      capabilities: Object.fromEntries(
        Object.keys(managementRoutes).map((key) => [key, supported(key as ManagementRoute)]),
      ),
    };
  }
  if (route === 'revokeManagement' && management) {
    if (management.mode === 'self_managed') return { service_id: serviceId, mode: management.mode };
    if (management.operations.some((operation) => operation.status === 'running'))
      throw new UpstreamResponseError(409, { detail: 'GUEST_OPERATION_ACTIVE' });
    const result = recordValue(await send(route));
    if (result?.service_id !== serviceId || result.mode !== 'self_managed')
      throw new UpstreamResponseError(502, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
    return { service_id: serviceId, mode: 'self_managed' };
  }
  if ((!bare && management?.mode !== 'managed') || (input && !(listing ?? management)?.available))
    throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_UNAVAILABLE' });
  if (route === 'applicationRemovalImpact' || route === 'removeApplication') {
    const scope = management?.scope;
    if (
      !management ||
      management.mode !== 'managed' ||
      !scope?.includes('application-lifecycle') ||
      (management.lifecycle_actions !== undefined &&
        !management.lifecycle_actions.includes('application_remove'))
    )
      throw new UpstreamResponseError(403, { detail: 'APPLICATION_LIFECYCLE_NOT_AUTHORIZED' });

    // Resolve the authoritative relation from IACP. The operation is scoped to this exact
    // service and its linked instance; names, IPs and catalog images are never used to associate it.
    const service = await getServiceResource(
      database,
      config,
      connectionId,
      'service-instances',
      serviceId,
    );
    const impactResult = applicationRemovalImpactEvidence.safeParse(
      withoutRemoteSecrets(await send('applicationRemovalImpact'), [bearer]),
    );
    if (
      !impactResult.success ||
      impactResult.data.service_id !== serviceId ||
      impactResult.data.instance_id !== String(service.instance_id ?? '') ||
      impactResult.data.application_id !== service.application_id ||
      impactResult.data.confirmation.value !== serviceId
    )
      throw new UpstreamResponseError(502, { detail: 'APPLICATION_REMOVAL_IMPACT_INVALID' });
    if (route === 'applicationRemovalImpact') return impactResult.data;

    const removal = applicationRemovalRequest.parse(input?.body);
    if (removal.confirm_service_id !== serviceId)
      throw new UpstreamResponseError(400, { detail: 'APPLICATION_REMOVAL_CONFIRMATION_MISMATCH' });
    if (!impactResult.data.available)
      throw new UpstreamResponseError(409, {
        detail: impactResult.data.unavailable_reason ?? 'APPLICATION_REMOVAL_NOT_AVAILABLE',
      });
    const accepted = recordValue(await send('removeApplication'));
    if (typeof accepted?.guest_operation_id !== 'string' || typeof accepted.status !== 'string')
      throw new UpstreamResponseError(502, { detail: 'APPLICATION_REMOVAL_RESPONSE_INVALID' });
    return { guest_operation_id: accepted.guest_operation_id, status: accepted.status };
  }
  if (route === 'releases' || route === 'releaseChange') {
    if (!supported('releases'))
      throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_CONTRACT_INCOMPATIBLE' });
    const evidence = releaseEvidence.safeParse(
      withoutRemoteSecrets(await send('releases'), [bearer]),
    );
    if (!evidence.success || evidence.data.service_id !== serviceId)
      throw new UpstreamResponseError(502, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
    if (route === 'releases') return evidence.data;
    const requested = releaseChange.parse(input?.body);
    if (
      evidence.data.application_id !== 'hermes' ||
      !evidence.data.transitions.some(
        (transition) =>
          transition.action === requested.action &&
          transition.required_scope ===
            (requested.action === 'update' ? 'update-application' : 'rollback') &&
          transition.target_recipe === requested.target_recipe &&
          transition.available &&
          transition.permitted,
      )
    )
      throw new UpstreamResponseError(409, { detail: 'RELEASE_TRANSITION_NOT_APPROVED' });
  }
  if (
    route === 'application' &&
    (!management ||
      !availableApplicationActions(management).includes(String(recordValue(input?.body)?.action)))
  )
    throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_ACTION_UNAVAILABLE' });
  if (route === 'applyDomain') {
    const { domainId, change } = domainChange.parse(input?.body);
    const { domains } = await serviceDomains(database, config, connectionId, serviceId);
    const target = domains.find(
      (domain) => domain.domain_id === domainId && domain.status === 'public_dns_verified',
    );
    if (!target?.guest_action?.operations.some((operation) => operation.action === change))
      throw new UpstreamResponseError(409, { detail: 'SERVICE_DOMAIN_CHANGE_NOT_AVAILABLE' });
  }
  const customProjectAction =
    route === 'docker' && ['pull', 'redeploy'].includes(String(inputBody?.action));
  const projectVariableAction = route === 'projectVariables' || route === 'applyProjectVariables';
  if (
    route === 'removeProject' ||
    route === 'updateProject' ||
    customProjectAction ||
    projectVariableAction
  ) {
    if (!supported('projects'))
      throw new UpstreamResponseError(409, { detail: 'MANAGEMENT_CONTRACT_INCOMPATIBLE' });
    const listed = listing ?? projectEvidence.parse(await send('projects'));
    if (
      ('service_id' in listed && listed.service_id !== serviceId) ||
      !listed.available ||
      !listed.projects.some(
        (project) =>
          project.name ===
          (customProjectAction ? inputBody?.project : (projectName ?? inputBody?.name)),
      )
    )
      throw new UpstreamResponseError(409, { detail: 'CUSTOM_PROJECT_NOT_AVAILABLE' });
  }
  if (route === 'applicationSchema') {
    const resource = await getServiceResource(
      database,
      config,
      connectionId,
      'service-instances',
      serviceId,
    );
    const applicationId = resource.application_id;
    if (typeof applicationId !== 'string' || !/^[a-z][a-z0-9_-]{0,62}$/.test(applicationId))
      throw new UpstreamResponseError(409, { detail: 'APPLICATION_SCHEMA_NOT_AVAILABLE' });
    const schema = applicationSchemaEvidence.parse(await send(route, applicationId));
    if (schema.application_id !== applicationId)
      throw new UpstreamResponseError(502, { detail: 'APPLICATION_SCHEMA_MISMATCH' });
    return schema;
  }
  if (bare && route === 'projects') return listing;
  const body = await send(route);
  if (route === 'projectVariables') {
    const item = projectVariableEvidence.parse(body);
    if (item.name !== projectName)
      throw new UpstreamResponseError(502, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
    return withoutRemoteSecrets(item, [bearer]);
  }
  if (input && !route.startsWith('validate')) {
    return guestOperation.pick({ guest_operation_id: true, status: true }).parse(body);
  }
  if (route === 'validateProject' || route === 'validateEnvironment') {
    const result = recordValue(body);
    return result?.valid === true
      ? {
          valid: true,
          ...(route === 'validateProject'
            ? {
                services: Array.isArray(result.services)
                  ? result.services.filter(
                      (item): item is string =>
                        typeof item === 'string' && /^[a-zA-Z0-9_.-]{1,64}$/.test(item),
                    )
                  : [],
              }
            : {}),
        }
      : {
          valid: false,
          ...(route === 'validateProject' ? { code: result?.code, path: result?.path } : {}),
        };
  }
  if (bare && route === 'operation') {
    const item = guestOperation
      .omit({ service_id: true })
      .extend({ instance_id: z.uuid() })
      .parse(body);
    if (item.instance_id !== serviceId || item.guest_operation_id !== operationId)
      throw new UpstreamResponseError(404, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
    return withoutRemoteSecrets(item, [bearer]);
  }
  const item =
    route === 'projects'
      ? projectEvidence.parse(body)
      : route === 'environment'
        ? environmentEvidence.parse(body)
        : guestOperation.parse(body);
  if (item.service_id !== serviceId)
    throw new UpstreamResponseError(404, { detail: 'MANAGEMENT_RESOURCE_MISMATCH' });
  if (route === 'environment' || route === 'projects') return item;
  return withoutRemoteSecrets(item);
}

export async function revealDockerProjectVariable(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  resourceId: string,
  rawInput: unknown,
  target: 'service' | 'instance' = 'service',
) {
  const input = projectVariableRevealRequest.safeParse(rawInput);
  if (!input.success)
    throw new UpstreamResponseError(400, { detail: 'PROJECT_VARIABLE_REVEAL_REQUEST_INVALID' });

  const registered = projectVariableEvidence.safeParse(
    await serviceManagementRequest(
      database,
      config,
      connectionId,
      resourceId,
      'projectVariables',
      undefined,
      undefined,
      target,
      input.data.project,
    ),
  );
  if (!registered.success || registered.data.name !== input.data.project)
    throw new UpstreamResponseError(502, { detail: 'PROJECT_VARIABLES_INVALID_EVIDENCE' });
  const variable = registered.data.variables.find((item) => item.name === input.data.name);
  if (!variable) throw new UpstreamResponseError(404, { detail: 'ENVIRONMENT_VARIABLE_NOT_FOUND' });
  if (variable.sensitive !== true)
    throw new UpstreamResponseError(409, { detail: 'PROJECT_VARIABLE_NOT_SENSITIVE' });

  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const isInstance = target === 'instance';
  const template = isInstance
    ? '/v1/instances/{instance_id}/docker/projects/{name}/environment/{variable}/reveal'
    : '/v1/service-instances/{service_id}/docker/projects/{name}/environment/{variable}/reveal';
  const expected = isInstance
    ? ownerFeatureFingerprints.instanceDockerProjectReveal
    : ownerFeatureFingerprints.serviceDockerProjectReveal;
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (operationFingerprint(document, 'GET', template) !== expected)
    throw new UpstreamResponseError(409, {
      detail: 'PROJECT_VARIABLE_REVEAL_CONTRACT_UNAVAILABLE',
    });

  const path = template
    .replace('{instance_id}', encodeURIComponent(resourceId))
    .replace('{service_id}', encodeURIComponent(resourceId))
    .replace('{name}', encodeURIComponent(input.data.project))
    .replace('{variable}', encodeURIComponent(input.data.name));
  const response = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method: 'GET',
    timeoutMs: 15_000,
  });
  const evidence = projectVariableRevealEvidence.safeParse(response.body);
  if (
    !evidence.success ||
    evidence.data.project !== input.data.project ||
    evidence.data.name !== input.data.name ||
    evidence.data.sensitive !== true
  )
    throw new UpstreamResponseError(502, { detail: 'PROJECT_VARIABLE_REVEAL_INVALID_EVIDENCE' });
  return evidence.data;
}

/** Dominios publicados de un proyecto. El servidor de IACP decide admisión, DNS y certificado. */
export async function dockerProjectRoutes(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  resourceId: string,
  rawInput: unknown,
  key: string | undefined,
  target: 'service' | 'instance' = 'service',
) {
  const parsed = dockerRouteInput.safeParse(rawInput);
  if (!parsed.success)
    throw new UpstreamResponseError(400, { detail: 'DOCKER_ROUTE_REQUEST_INVALID' });
  const input = parsed.data;
  if (input.action === 'create' && input.domain !== undefined && input.subdomain !== undefined)
    throw new UpstreamResponseError(400, { detail: 'DOCKER_ROUTE_REQUEST_INVALID' });
  const mutation = !['list', 'check'].includes(input.action);
  if (mutation && !key)
    throw new UpstreamResponseError(400, { detail: 'DOCKER_ROUTE_REQUEST_INVALID' });

  // El proyecto debe estar registrado para este recurso exacto.
  await serviceManagementRequest(
    database,
    config,
    connectionId,
    resourceId,
    'projectVariables',
    undefined,
    undefined,
    target,
    input.project,
  );

  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const operation = input.action === 'check' ? 'read' : input.action;
  const method = { list: 'GET', read: 'GET', create: 'POST', publish: 'POST', remove: 'DELETE' }[
    operation
  ] as 'GET' | 'POST' | 'DELETE';
  const template =
    (target === 'instance' ? '/v1/instances/{instance_id}' : '/v1/service-instances/{service_id}') +
    '/docker/projects/{name}/routes' +
    (operation === 'read' || operation === 'remove'
      ? '/{route_id}'
      : operation === 'publish'
        ? '/{route_id}/publish'
        : '');
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    operationFingerprint(document, method, template) !== dockerRouteFingerprints[target][operation]
  )
    throw new UpstreamResponseError(409, { detail: 'DOCKER_ROUTE_CONTRACT_UNAVAILABLE' });

  const path = template
    .replace('{instance_id}', encodeURIComponent(resourceId))
    .replace('{service_id}', encodeURIComponent(resourceId))
    .replace('{name}', encodeURIComponent(input.project))
    .replace('{route_id}', encodeURIComponent('route' in input ? input.route : ''));
  let body: unknown;
  try {
    ({ body } = await requestIacpJson(config, connection.endpoint, path, bearer, {
      method,
      timeoutMs: 20_000,
      ...(mutation ? { idempotencyKey: key } : {}),
      ...(input.action === 'create'
        ? {
            body: {
              service: input.service,
              port: input.port,
              https: input.https,
              ...(input.domain ? { domain: input.domain } : {}),
              ...(input.subdomain ? { subdomain: input.subdomain } : {}),
            },
          }
        : {}),
    }));
  } catch (cause) {
    if (!(cause instanceof UpstreamResponseError)) throw cause;
    const detail = recordValue(cause.body)?.detail;
    throw new UpstreamResponseError(
      cause.status,
      typeof detail === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(detail) ? { detail } : null,
      cause.retryAfter,
    );
  }
  const evidence =
    input.action === 'list'
      ? dockerRouteListing.safeParse(body)
      : input.action === 'check'
        ? dockerRouteEvidence.safeParse(body)
        : dockerRouteAccepted.safeParse(body);
  if (!evidence.success)
    throw new UpstreamResponseError(502, { detail: 'DOCKER_ROUTE_INVALID_EVIDENCE' });
  const data = evidence.data as { project?: string; route?: unknown };
  if (input.action === 'list' && data.project !== input.project)
    throw new UpstreamResponseError(502, { detail: 'DOCKER_ROUTE_INVALID_EVIDENCE' });
  return evidence.data;
}

/** Compose source and its applied revisions. The source can carry inline values, so it is only
 * read on explicit request and never travels through the cached management reads. */
export async function readDockerProjectDefinition(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  resourceId: string,
  rawInput: unknown,
  target: 'service' | 'instance' = 'service',
) {
  const input = projectDefinitionRequest.safeParse(rawInput);
  if (!input.success)
    throw new UpstreamResponseError(400, { detail: 'PROJECT_DEFINITION_REQUEST_INVALID' });
  const { project, revision, history } = input.data;

  // Reuses the management checks: the project must be registered for this exact resource.
  await serviceManagementRequest(
    database,
    config,
    connectionId,
    resourceId,
    'projectVariables',
    undefined,
    undefined,
    target,
    project,
  );

  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const kind = history ? 'Revisions' : revision ? 'Revision' : 'Read';
  const template =
    (target === 'instance' ? '/v1/instances/{instance_id}' : '/v1/service-instances/{service_id}') +
    '/docker/projects/{name}' +
    (history ? '/revisions' : revision ? '/revisions/{revision}' : '');
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    operationFingerprint(document, 'GET', template) !==
    ownerFeatureFingerprints[`${target}DockerProject${kind}`]
  )
    throw new UpstreamResponseError(409, { detail: 'PROJECT_DEFINITION_CONTRACT_UNAVAILABLE' });

  const path = template
    .replace('{instance_id}', encodeURIComponent(resourceId))
    .replace('{service_id}', encodeURIComponent(resourceId))
    .replace('{name}', encodeURIComponent(project))
    .replace('{revision}', String(revision));
  const { body } = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method: 'GET',
    timeoutMs: 15_000,
  });
  const invalid = new UpstreamResponseError(502, { detail: 'PROJECT_DEFINITION_INVALID_EVIDENCE' });
  if (history) {
    const evidence = projectHistoryEvidence.safeParse(body);
    if (!evidence.success || evidence.data.project !== project) throw invalid;
    return evidence.data;
  }
  const evidence = projectDefinitionEvidence.safeParse(body);
  const record = recordValue(body);
  if (
    !evidence.success ||
    (record?.name ?? record?.project) !== project ||
    (revision !== undefined && evidence.data.revision !== revision)
  )
    throw invalid;
  return { project, ...evidence.data };
}

async function openClawOwnerContext(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
) {
  const service = recordValue(
    await getServiceResource(database, config, connectionId, 'service-instances', serviceId),
  );
  if (service?.service_id !== serviceId || service.application_id !== 'openclaw')
    throw new UpstreamResponseError(409, { detail: 'OPENCLAW_ACCESS_LINK_UNSUPPORTED' });
  const policy = managementEvidence.parse(
    await serviceManagementRequest(database, config, connectionId, serviceId, 'management'),
  );
  if (
    policy.service_id !== serviceId ||
    policy.mode !== 'managed' ||
    !policy.scope?.includes('environment-secret-reveal')
  )
    throw new UpstreamResponseError(403, { detail: 'OPENCLAW_ACCESS_LINK_NOT_AUTHORIZED' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  return { connection, bearer, domain: recordValue(service.configuration)?.domain };
}

export async function requestOpenClawAccessLink(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  idempotencyKey: string,
) {
  if (!z.uuid().safeParse(idempotencyKey).success)
    throw new UpstreamResponseError(400, { detail: 'OPENCLAW_ACCESS_LINK_KEY_INVALID' });
  const { connection, bearer } = await openClawOwnerContext(
    database,
    config,
    connectionId,
    serviceId,
  );
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  const template = '/v1/service-instances/{service_id}/access-link';
  if (
    operationFingerprint(document, 'POST', template) !==
    ownerFeatureFingerprints.openClawAccessLinkCreate
  )
    throw new UpstreamResponseError(409, { detail: 'OPENCLAW_ACCESS_LINK_CONTRACT_UNAVAILABLE' });
  const response = await requestIacpJson(
    config,
    connection.endpoint,
    template.replace('{service_id}', encodeURIComponent(serviceId)),
    bearer,
    { method: 'POST', idempotencyKey, timeoutMs: 30_000 },
  );
  const item = openClawAccessLinkRequestEvidence.safeParse(response.body);
  if (!item.success)
    throw new UpstreamResponseError(502, { detail: 'OPENCLAW_ACCESS_LINK_INVALID_EVIDENCE' });
  return item.data;
}

export async function retrieveOpenClawAccessLink(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  guestOperationId: string,
) {
  if (!z.uuid().safeParse(guestOperationId).success)
    throw new UpstreamResponseError(400, { detail: 'OPENCLAW_ACCESS_LINK_OPERATION_INVALID' });
  const { connection, bearer, domain } = await openClawOwnerContext(
    database,
    config,
    connectionId,
    serviceId,
  );
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  const template = '/v1/service-instances/{service_id}/access-link/{guest_operation_id}';
  if (
    operationFingerprint(document, 'GET', template) !==
    ownerFeatureFingerprints.openClawAccessLinkRetrieve
  )
    throw new UpstreamResponseError(409, { detail: 'OPENCLAW_ACCESS_LINK_CONTRACT_UNAVAILABLE' });
  const path = template
    .replace('{service_id}', encodeURIComponent(serviceId))
    .replace('{guest_operation_id}', encodeURIComponent(guestOperationId));
  const response = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method: 'GET',
    timeoutMs: 15_000,
  });
  const item = openClawAccessLinkEvidence.safeParse(response.body);
  if (!item.success || item.data.service_id !== serviceId || !usableAccessLink(item.data, domain))
    throw new UpstreamResponseError(502, { detail: 'OPENCLAW_ACCESS_LINK_INVALID_EVIDENCE' });
  return item.data;
}

/**
 * Reveals one already-registered service secret only after the effective IACP
 * policy and the exact DEV contract both publish the dedicated reveal scope.
 * The value is returned to the authenticated caller only; it is never cached,
 * persisted, attached to an operation, or included in an audit record.
 */
export async function revealServiceEnvironmentSecret(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  serviceId: string,
  rawName: unknown,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const { name } = environmentSecretRevealRequest.parse({ name: rawName });
  const policy = recordValue(
    await serviceManagementRequest(database, config, connectionId, serviceId, 'management'),
  );
  const capabilities = recordValue(policy?.capabilities);
  const scope = Array.isArray(policy?.scope) ? policy.scope : [];
  if (
    policy?.service_id !== serviceId ||
    policy.mode !== 'managed' ||
    capabilities?.revealEnvironmentSecret !== true ||
    !scope.includes('environment-secret-reveal')
  ) {
    throw new UpstreamResponseError(403, { detail: 'ENVIRONMENT_SECRET_REVEAL_NOT_AUTHORIZED' });
  }

  const response = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/service-instances/' +
      encodeURIComponent(serviceId) +
      '/environment/' +
      encodeURIComponent(name) +
      '/reveal',
    bearer,
    { method: 'GET' },
  );
  const evidence = environmentSecretRevealEvidence.safeParse(response.body);
  if (
    response.status !== 200 ||
    !evidence.success ||
    evidence.data.service_id !== serviceId ||
    evidence.data.name !== name
  ) {
    throw new UpstreamResponseError(502, { detail: 'ENVIRONMENT_SECRET_RESPONSE_INVALID' });
  }
  return evidence.data;
}

export async function listRetainedAddresses(
  database: Database,
  config: ServerConfig,
  connectionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  const body = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/network/retained-addresses',
    bearer,
  );
  const parsed = retainedAddressesSchema.safeParse(body);
  if (!parsed.success)
    throw new UpstreamPolicyError(
      'La plataforma no devolvió evidencia válida de direcciones retenidas.',
    );
  return parsed.data.addresses;
}

/** Sin fecha de creación no se puede atribuir el historial: no se entrega ninguno. */
export function samplesSince<T extends { time?: unknown }>(series: T[], instance: unknown): T[] {
  const created = Date.parse(String((instance as { created_at?: unknown } | null)?.created_at));
  return Number.isNaN(created)
    ? []
    : series.filter((sample) => Date.parse(String(sample.time)) >= created);
}

export async function requestInstanceMaintenance(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  route: InstanceMaintenanceRoute | 'capabilities',
  options: {
    timeframe?: string;
    operationId?: string;
    name?: string;
    description?: string;
    key?: string;
    keyId?: string;
    publicKey?: string;
    confirmName?: string;
    imageId?: string | null;
    reinstallPublicKey?: string;
    reinstallRootPassword?: string;
    retireApplication?: boolean;
    reinstallApplication?: Record<string, unknown>;
    ruleId?: string;
    firewallChange?: unknown;
  },
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  if (
    connection.kind !== 'controlplane-v2' ||
    new URL(connection.endpoint).hostname.replace(/\.$/, '') === 'iac.cyberfuel.com'
  )
    throw new UpstreamResponseError(403, { detail: 'INSTANCE_MAINTENANCE_DEV_ONLY' });
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  const supported = (name: InstanceMaintenanceRoute) => {
    const [method, template] = instanceMaintenanceRoutes[name];
    const fingerprint = operationFingerprint(document, method, template, {
      ignoreDocumentation: true,
    });
    return (
      fingerprint === instanceMaintenanceFingerprints[name] ||
      fingerprint === typedFirewallFingerprints[name] ||
      (name === 'reinstall' &&
        [reinstallEdgeModeFingerprint, reinstallLaterAuthFingerprint].includes(fingerprint ?? ''))
    );
  };
  const firewallCapabilities = () => ({
    firewall: supported('firewall'),
    setFirewall: supported('setFirewall'),
    addFirewallRule: supported('addFirewallRule'),
    updateFirewallRule: supported('updateFirewallRule'),
    removeFirewallRule: supported('removeFirewallRule'),
  });
  if (route === 'capabilities') {
    return {
      metrics: supported('metrics'),
      snapshots: supported('snapshots'),
      sshKeys: supported('sshKeys'),
      policy: supported('policy'),
      reinstall:
        supported('reinstall') && supported('reinstallImpact') && supported('reinstallOperation'),
      console:
        supported('consoleSessions') &&
        supported('createConsoleSession') &&
        supported('consoleSession') &&
        supported('closeConsoleSession'),
      rootPassword: supported('setRootPassword'),
      rootPasswordRead: supported('getRootPassword'),
      hostname: supported('getHostname') && supported('setHostname'),
      activity: supported('activity'),
      ...firewallCapabilities(),
    };
  }
  if (
    !supported(route) ||
    (['create', 'restore', 'delete'].includes(route) &&
      (!options.key || !supported('snapshots') || !supported('snapshotOperation'))) ||
    (route === 'reinstall' &&
      (!options.key || !supported('reinstallImpact') || !supported('reinstallOperation')))
  )
    throw new UpstreamResponseError(409, { detail: 'INSTANCE_MAINTENANCE_CONTRACT_UNAVAILABLE' });
  const [method, template] = instanceMaintenanceRoutes[route];
  const path = template
    .replace('{instance_id}', encodeURIComponent(instanceId))
    .replace('{operation_id}', encodeURIComponent(options.operationId ?? ''))
    .replace('{name}', encodeURIComponent(options.name ?? ''))
    .replace('{key_id}', encodeURIComponent(options.keyId ?? ''))
    .replace('{rule_id}', encodeURIComponent(options.ruleId ?? ''));
  const firewallParsed = firewallChange.safeParse(options.firewallChange);
  const firewallInput = firewallParsed.success ? firewallParsed.data : undefined;
  let firewallBody: unknown;
  if (route === 'setFirewall' && firewallInput?.action === 'settings') {
    firewallBody = {
      ...(firewallInput.enabled !== undefined ? { enabled: firewallInput.enabled } : {}),
      ...(firewallInput.defaultInbound !== undefined
        ? { default_inbound: firewallInput.defaultInbound }
        : {}),
    };
  } else if (route === 'addFirewallRule' && firewallInput?.action === 'addRule') {
    firewallBody = firewallInput.rule;
  } else if (route === 'updateFirewallRule' && firewallInput?.action === 'updateRule') {
    firewallBody = firewallInput.rule;
  } else if (
    route === 'setFirewall' ||
    route === 'addFirewallRule' ||
    route === 'updateFirewallRule' ||
    route === 'removeFirewallRule'
  ) {
    if (route !== 'removeFirewallRule' || firewallInput?.action !== 'removeRule')
      throw new UpstreamResponseError(400, { detail: 'FIREWALL_REQUEST_INVALID' });
  }
  if (route === 'removeSshKey') {
    const current = sshKeyInventory.safeParse(
      await fetchIacp(
        config,
        connection.endpoint,
        '/v1/instances/' + encodeURIComponent(instanceId) + '/ssh-keys',
        bearer,
      ),
    );
    const target = current.data?.keys.find((key) => key.key_id === options.keyId);
    if (!target || isPlatformSshKey(target.comment))
      throw new UpstreamResponseError(409, { detail: 'INSTANCE_SSH_KEY_PROTECTED' });
  }
  let body: unknown;
  try {
    ({ body } = await requestIacpJson(
      config,
      connection.endpoint,
      route === 'metrics'
        ? path + '?timeframe=' + encodeURIComponent(options.timeframe ?? 'hour')
        : route === 'activity'
          ? path + '?limit=200&resource_id=' + encodeURIComponent(instanceId)
          : path,
      bearer,
      {
        method,
        ...(options.key ? { idempotencyKey: options.key } : {}),
        ...(route === 'addSshKey' ? { body: { public_key: options.publicKey } } : {}),
        ...(route === 'create' ? { body: { description: options.description ?? '' } } : {}),
        ...(route === 'reinstall'
          ? {
              body: {
                confirm_name: options.confirmName,
                ...(options.imageId ? { image_id: options.imageId } : {}),
                access: {
                  ssh_public_keys: options.reinstallPublicKey ? [options.reinstallPublicKey] : [],
                  ...(options.reinstallRootPassword
                    ? { root_password: options.reinstallRootPassword }
                    : {}),
                },
                ...(options.retireApplication ? { retire_application: true } : {}),
                ...(options.reinstallApplication
                  ? { application: options.reinstallApplication }
                  : {}),
              },
            }
          : {}),
        ...(firewallBody !== undefined ? { body: firewallBody } : {}),
        ...(route === 'setFirewall' ||
        route === 'addFirewallRule' ||
        route === 'updateFirewallRule' ||
        route === 'removeFirewallRule'
          ? { timeoutMs: 180_000 }
          : {}),
      },
    ));
  } catch (cause) {
    if (!(cause instanceof UpstreamResponseError)) throw cause;
    const detail = recordValue(cause.body)?.detail;
    throw new UpstreamResponseError(
      cause.status,
      typeof detail === 'string' &&
        /^(?:IACP|INSTANCE|REINSTALL|METRICS|SNAPSHOT|FIREWALL|IDEMPOTENCY|GUEST|SERVICE)_[A-Z0-9_]{1,75}$/.test(
          detail,
        ) &&
        !detail.includes(bearer)
        ? { detail }
        : null,
    );
  }
  const applicationSecrets = Object.values(
    recordValue(options.reinstallApplication)?.secrets ?? {},
  ).filter((value): value is string => typeof value === 'string' && value.length > 0);
  if (route === 'getRootPassword') {
    const parsed = rootPasswordReadEvidence.safeParse(body);
    if (!parsed.success || parsed.data.instance_id !== instanceId)
      throw new UpstreamResponseError(502, { detail: 'ROOT_PASSWORD_READ_INVALID_EVIDENCE' });
    return parsed.data;
  }
  const sanitized = withoutRemoteSecrets(body, [
    bearer,
    ...applicationSecrets,
    ...(options.reinstallRootPassword ? [options.reinstallRootPassword] : []),
  ]);
  if (route === 'activity') {
    const parsed = activityEvidence.safeParse(sanitized);
    if (!parsed.success || parsed.data.items.some((item) => item.resource_id !== instanceId))
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_MAINTENANCE_INVALID_EVIDENCE' });
    return { instance_id: instanceId, items: parsed.data.items };
  }
  if (route === 'policy') {
    const parsed = instancePolicy.safeParse(sanitized);
    if (!parsed.success || parsed.data.instance_id !== instanceId)
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_EVIDENCE_MISMATCH' });
    return parsed.data;
  }
  if (route === 'reinstallImpact') {
    const parsed = reinstallImpactEvidence.safeParse(sanitized);
    if (!parsed.success)
      throw new UpstreamResponseError(502, {
        detail: 'INSTANCE_REINSTALL_IMPACT_INVALID_EVIDENCE',
      });
    return parsed.data;
  }
  if (route === 'reinstall' || route === 'reinstallOperation') {
    const parsed = reinstallOperation.safeParse(sanitized);
    if (
      !parsed.success ||
      parsed.data.action !== 'reinstall' ||
      (route === 'reinstallOperation' && parsed.data.snapshot_operation_id !== options.operationId)
    )
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_REINSTALL_INVALID_EVIDENCE' });
    return parsed.data;
  }
  if (
    route === 'firewall' ||
    route === 'setFirewall' ||
    route === 'addFirewallRule' ||
    route === 'updateFirewallRule' ||
    route === 'removeFirewallRule'
  ) {
    const parsed = firewallEvidence.safeParse(sanitized);
    if (!parsed.success || parsed.data.instance_id !== instanceId)
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_FIREWALL_INVALID_EVIDENCE' });
    return { ...parsed.data, capabilities: firewallCapabilities() };
  }
  if (route === 'sshKeys' || route === 'addSshKey' || route === 'removeSshKey') {
    const parsed = sshKeyInventory.safeParse(sanitized);
    if (!parsed.success || parsed.data.instance_id !== instanceId)
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_MAINTENANCE_INVALID_EVIDENCE' });
    return {
      ...parsed.data,
      keys: parsed.data.keys.filter((key) => !isPlatformSshKey(key.comment)),
      capabilities: { add: supported('addSshKey'), remove: supported('removeSshKey') },
    };
  }
  if (route === 'metrics' || route === 'snapshots') {
    const parsed = (route === 'metrics' ? instanceMetrics : snapshotInventory).safeParse(sanitized);
    if (!parsed.success)
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_MAINTENANCE_INVALID_EVIDENCE' });
    const item = parsed.data;
    if (
      item.instance_id !== instanceId ||
      ('timeframe' in item && item.timeframe !== (options.timeframe ?? 'hour'))
    )
      throw new UpstreamResponseError(502, { detail: 'INSTANCE_EVIDENCE_MISMATCH' });
    if (route === 'metrics' && 'series' in item) {
      // IACP conserva el historial por VMID: al reutilizarlo, una KVM nueva recibe muestras
      // de la anterior. Solo se entregan las posteriores a la creación de esta.
      const { body: instance } = await requestIacpJson(
        config,
        connection.endpoint,
        '/v1/instances/' + encodeURIComponent(instanceId),
        bearer,
        { method: 'GET' },
      );
      return { ...item, series: samplesSince(item.series, instance) };
    }
    return route === 'snapshots'
      ? {
          ...item,
          capabilities: {
            create: supported('create'),
            restore: supported('restore'),
            delete: supported('delete'),
            operation: supported('snapshotOperation'),
          },
        }
      : item;
  }
  const parsed = snapshotOperation.safeParse(sanitized);
  if (
    !parsed.success ||
    (route === 'snapshotOperation' && parsed.data.snapshot_operation_id !== options.operationId) ||
    (options.key &&
      (parsed.data.action !== route ||
        (options.name && parsed.data.snapshot_name !== options.name)))
  )
    throw new UpstreamResponseError(502, { detail: 'INSTANCE_MAINTENANCE_INVALID_EVIDENCE' });
  return parsed.data;
}

function assertInstanceOwnerConnection(connection: { kind: string; endpoint: string }) {
  if (
    connection.kind !== 'controlplane-v2' ||
    new URL(connection.endpoint).hostname.replace(/\.$/, '') === 'iac.cyberfuel.com'
  )
    throw new UpstreamResponseError(403, { detail: 'INSTANCE_MAINTENANCE_DEV_ONLY' });
}

function operationPublished(
  document: unknown,
  method: string,
  path: string,
  expected: string,
): boolean {
  return operationFingerprint(document, method, path, { ignoreDocumentation: true }) === expected;
}

const consoleSessionOperationFingerprints = {
  list: instanceMaintenanceFingerprints.consoleSessions,
  get: instanceMaintenanceFingerprints.consoleSession,
  close: instanceMaintenanceFingerprints.closeConsoleSession,
  rootPassword: instanceMaintenanceFingerprints.setRootPassword,
};

export async function createInstanceConsoleSession(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  input: unknown,
) {
  const parsedInput = consoleSessionRequest.safeParse(input);
  if (!parsedInput.success)
    throw new UpstreamResponseError(400, { detail: 'CONSOLE_REQUEST_INVALID' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  assertInstanceOwnerConnection(connection);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  // IACP's prose may clarify its own permission check. Keep the request/response/security shape pinned;
  // IACP remains authoritative for this resource and must authorize every session.
  if (
    operationFingerprint(document, 'POST', '/v1/instances/{instance_id}/console-sessions', {
      ignoreDocumentation: true,
    }) !== instanceMaintenanceFingerprints.createConsoleSessionCompatibility
  )
    throw new UpstreamResponseError(409, { detail: 'CONSOLE_CONTRACT_UNAVAILABLE' });
  const path = '/v1/instances/' + encodeURIComponent(instanceId) + '/console-sessions';
  const { body } = await requestIacpJson(config, connection.endpoint, path, bearer, {
    method: 'POST',
    body: parsedInput.data,
    timeoutMs: 30_000,
  });
  const created = consoleSessionCreatedEvidence.safeParse(body);
  const expectedStreamPath = created.success
    ? `/v1/console-sessions/${created.data.session_id}/stream`
    : '';
  if (
    !created.success ||
    created.data.instance_id !== instanceId ||
    created.data.status !== 'pending' ||
    created.data.kind !== parsedInput.data.kind ||
    created.data.stream_path !== expectedStreamPath
  )
    throw new UpstreamResponseError(502, { detail: 'CONSOLE_SESSION_INVALID_EVIDENCE' });
  const { ticket, ...session } = created.data;
  return { ...session, ticket };
}

export async function listInstanceConsoleSessions(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  assertInstanceOwnerConnection(connection);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    !operationPublished(
      document,
      'GET',
      '/v1/instances/{instance_id}/console-sessions',
      consoleSessionOperationFingerprints.list,
    )
  )
    throw new UpstreamResponseError(409, { detail: 'CONSOLE_CONTRACT_UNAVAILABLE' });
  const body = await fetchIacp(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/console-sessions',
    bearer,
  );
  const list = consoleSessionListEvidence.safeParse(body);
  if (!list.success || list.data.sessions.some((session) => session.instance_id !== instanceId))
    throw new UpstreamResponseError(502, { detail: 'CONSOLE_SESSION_INVALID_EVIDENCE' });
  return list.data.sessions;
}

export async function closeInstanceConsoleSession(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  sessionId: string,
) {
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  assertInstanceOwnerConnection(connection);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    !operationPublished(
      document,
      'DELETE',
      '/v1/instances/{instance_id}/console-sessions/{session_id}',
      consoleSessionOperationFingerprints.close,
    )
  )
    throw new UpstreamResponseError(409, { detail: 'CONSOLE_CONTRACT_UNAVAILABLE' });
  const body = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' +
      encodeURIComponent(instanceId) +
      '/console-sessions/' +
      encodeURIComponent(sessionId),
    bearer,
    { method: 'DELETE', timeoutMs: 15_000 },
  );
  const session = consoleSessionEvidence.safeParse(body.body);
  if (
    !session.success ||
    session.data.instance_id !== instanceId ||
    session.data.session_id !== sessionId
  )
    throw new UpstreamResponseError(502, { detail: 'CONSOLE_SESSION_INVALID_EVIDENCE' });
  return session.data;
}

/** Lee o cambia el hostname del sistema operativo; el nombre de la instancia no cambia. */
export async function instanceHostname(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  input?: unknown,
) {
  const command = input === undefined ? undefined : hostnameRequest.safeParse(input);
  if (command && !command.success)
    throw new UpstreamResponseError(400, { detail: 'INSTANCE_HOSTNAME_INVALID' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  assertInstanceOwnerConnection(connection);
  const method = command ? 'PUT' : 'GET';
  const route = command ? 'setHostname' : 'getHostname';
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    !operationPublished(
      document,
      method,
      '/v1/instances/{instance_id}/hostname',
      instanceMaintenanceFingerprints[route],
    )
  )
    throw new UpstreamResponseError(409, { detail: 'INSTANCE_HOSTNAME_CONTRACT_UNAVAILABLE' });
  const result = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/hostname',
    bearer,
    { method, ...(command ? { body: command.data } : {}), timeoutMs: 60_000 },
  );
  const evidence = hostnameEvidence.safeParse(result.body);
  if (!evidence.success || evidence.data.instance_id !== instanceId)
    throw new UpstreamResponseError(502, { detail: 'INSTANCE_HOSTNAME_INVALID_EVIDENCE' });
  return evidence.data;
}

export async function setInstanceRootPassword(
  database: Database,
  config: ServerConfig,
  connectionId: string,
  instanceId: string,
  input: unknown,
) {
  const parsedInput = rootPasswordRequest.safeParse(input);
  if (!parsedInput.success)
    throw new UpstreamResponseError(400, { detail: 'ROOT_PASSWORD_REQUEST_INVALID' });
  const { connection, bearer } = connectionTarget(database, config, connectionId);
  assertInstanceOwnerConnection(connection);
  const document = await fetchIacp(config, connection.endpoint, '/openapi.json', bearer);
  if (
    !operationPublished(
      document,
      'PUT',
      '/v1/instances/{instance_id}/root-password',
      consoleSessionOperationFingerprints.rootPassword,
    )
  )
    throw new UpstreamResponseError(409, { detail: 'ROOT_PASSWORD_CONTRACT_UNAVAILABLE' });
  const result = await requestIacpJson(
    config,
    connection.endpoint,
    '/v1/instances/' + encodeURIComponent(instanceId) + '/root-password',
    bearer,
    { method: 'PUT', body: parsedInput.data, timeoutMs: 60_000 },
  );
  const evidence = rootPasswordEvidence.safeParse(
    withoutRemoteSecrets(result.body, [parsedInput.data.root_password]),
  );
  if (!evidence.success || evidence.data.instance_id !== instanceId)
    throw new UpstreamResponseError(502, { detail: 'ROOT_PASSWORD_INVALID_EVIDENCE' });
  return evidence.data;
}
