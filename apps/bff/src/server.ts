import {
  consoleSessionRequest,
  firewallChange,
  metricInterval,
  reinstallChange,
  hostnameRequest,
  rootPasswordRequest,
  snapshotChange,
  sshKeyChange,
} from './instance-maintenance';
import { dockerRouteInput } from './docker-routes';
import { z } from 'zod';
import {
  applicationAction,
  releaseChange,
  domainChange,
  projectRemove,
  dockerAction,
  environmentChange,
  environmentSecretRevealRequest,
  projectVariableRevealRequest,
  projectDefinitionRequest,
  projectImport,
  projectNameSchema,
  projectVariableChange,
  projectUpdate,
  applicationInstallRequest,
  applicationRemovalRequest,
  operationFingerprint,
} from './resource-management';
import { instanceMaintenanceFingerprints } from './instance-maintenance-fingerprints';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { Readable, type Duplex } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import WebSocket, { WebSocketServer } from 'ws';
import {
  activationRequestSchema,
  agentConnectionsSchema,
  agentReauthenticationSchema,
  apiExplorerReadRequestSchema,
  connectionResourceQuerySchema,
  domainAttachSchema,
  domainAvailabilityQuerySchema,
  domainConfirmationSchema,
  domainDelegationOfferSchema,
  domainEmptyBodySchema,
  domainGrantParamsSchema,
  domainResourceParamsSchema,
  domainServiceParamsSchema,
  ownerActionOfferSchema,
  domainVerificationActions,
  type Capability,
  type Role,
  type Session as SessionContract,
  connectionCreateRequestSchema,
  connectionUpdateRequestSchema,
  instanceDeleteRequestSchema,
  instanceProvisionRequestSchema,
  createTestCampaignRequestSchema,
  finishTestCampaignRequestSchema,
  testCampaignRunIdSchema,
  serviceCreateRequestSchema,
  serviceRecoveryRequestSchema,
  settingsUpdateRequestSchema,
  userCreateRequestSchema,
  userUpdateRequestSchema,
} from '@iacoc/contracts';
import { readServerConfig, type ServerConfig } from '@iacoc/config';
import {
  authenticateUser,
  createSession,
  createUser,
  destroySession,
  findSession,
  getSettings,
  getUser,
  listUsers,
  replaceUserGrants,
  replaceUserResourceGrants,
  updateSettings,
  updateUser,
  verifyCsrf,
} from './auth';
import {
  activateConnection,
  createConnection,
  deactivateConnection,
  getConnection,
  listConnections,
  hasConnectionAccess,
  liveConnectionCredential,
  updateConnection,
  validateConnection,
} from './connections';
import { openDatabase, type Database } from './db';
import { registerV3 } from './v3/routes';
import {
  getTestCampaignTrack,
  hasAcceptedTestCampaign,
  listTestCampaignTracks,
  recordTestCampaignIntent,
  TestCampaignAlreadyTrackedError,
  updateTestCampaignTrack,
} from './campaigns';
import {
  validateEndpoint,
  UpstreamPolicyError,
  connectIacpConsoleStream,
  fetchIacp,
} from './upstream';
import {
  ApplicationProvisioningUnavailable,
  ConnectionUnavailableError,
  deleteInstance,
  isIacpCleanupCandidate,
  createServiceInstance,
  installApplicationOnInstance,
  domainAvailability,
  domainGrants,
  mutateDomain,
  serviceDomains,
  getServicePilotCa,
  serviceDelegations,
  createOwnerDelegation,
  revokeOwnerDelegation,
  configureAgent,
  getServiceProvisioning,
  getSubscriptionChallenge,
  restartSubscription,
  getApiExplorerDocument,
  executeApiExplorerRead,
  getServiceResource,
  listRetainedAddresses,
  requestInstanceMaintenance,
  createInstanceConsoleSession,
  listInstanceConsoleSessions,
  closeInstanceConsoleSession,
  instanceHostname,
  setInstanceRootPassword,
  serviceManagementRequest,
  revealDockerProjectVariable,
  readDockerProjectDefinition,
  dockerProjectRoutes,
  requestOpenClawAccessLink,
  retrieveOpenClawAccessLink,
  revealServiceEnvironmentSecret,
  getInstance,
  getOperation,
  invalidateConnectionHistory,
  listEvents,
  isUpstreamResponseError,
  listEventsPage,
  getEventFeedHead,
  listEventFeed,
  listEnvironments,
  listIncidents,
  listImages,
  listNetworkProfiles,
  listApplications,
  discoverProviderModels,
  listServiceInstances,
  listServiceWorkers,
  listInstances,
  listOperationsPage,
  listPlans,
  listWorkers,
  getObservability,
  provisionInstance,
  changeInstancePower,
  reconcileInstanceDns,
  mutateServiceJob,
  mutateServiceInstance,
  retrieveServiceCredentials,
  getInstancePower,
  getInstanceNetwork,
  reconcileInstance,
  createTestCampaign,
  getTestCampaign,
  heartbeatTestCampaign,
  finishTestCampaign,
  openEventStream,
} from './technical';
import {
  assignNewResource,
  claimProvisionedResources,
  extractRemoteIdentifiers,
  filterVisibleResources,
  hasResourceAccess,
  listResourceAssignments,
  listActionIntents,
  recordActionIntent,
  updateActionIntentEvidence,
  visibleResourceIds,
} from './resources';

type AppRequest = FastifyRequest & {
  sessionUser?: ReturnType<typeof findSession>;
};

type AppOptions = {
  database?: Database;
  config?: ServerConfig;
};

type PendingConsoleTicket = {
  sessionBinding: string;
  connectionId: string;
  instanceId: string;
  endpoint: string;
  credentialVersion: number;
  ticket: string;
  expiresAt: number;
  kind: string;
};

function rawCookieValue(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function rejectUpgrade(socket: Duplex, status: number) {
  if (socket.destroyed) return;
  const reason =
    status === 401
      ? 'Unauthorized'
      : status === 403
        ? 'Forbidden'
        : status === 404
          ? 'Not Found'
          : status === 409
            ? 'Conflict'
            : status === 410
              ? 'Gone'
              : status === 503
                ? 'Service Unavailable'
                : 'Bad Gateway';
  socket.end(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

function correlationId(request: FastifyRequest): string {
  return String(request.headers['x-correlation-id'] ?? randomUUID());
}

function error(
  reply: FastifyReply,
  statusCode: number,
  code: string,
  message: string,
  request: FastifyRequest,
) {
  const id = correlationId(request);
  reply.header('x-correlation-id', id);
  return reply
    .code(statusCode)
    .send({ code, message, retryable: statusCode >= 500, correlationId: id });
}

function recordTestCampaignAudit(
  database: Database,
  request: FastifyRequest,
  actorId: string | null,
  action: string,
  connectionId: string,
  runId: string,
) {
  database
    .prepare(
      'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(
      randomUUID(),
      actorId,
      action,
      'connection:' + connectionId + '/test-campaign:' + runId,
      correlationId(request),
      new Date().toISOString(),
    );
}

function originIsAllowed(request: FastifyRequest, config: ServerConfig): boolean {
  const origin = request.headers.origin;
  return !origin || origin === config.publicOrigin;
}

function cookieToken(request: FastifyRequest): string | null {
  return request.cookies.iacoc_v2_session ?? null;
}

function csrfHeader(request: FastifyRequest): string | null {
  const value = request.headers['x-csrf-token'];
  return typeof value === 'string' ? value : null;
}

function userContract(request: AppRequest): SessionContract {
  const user = request.sessionUser;
  if (!user) {
    throw new Error('La sesión no está disponible.');
  }
  return {
    authenticated: true,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      tenant: user.tenant,
    },
    csrfToken: null,
  };
}

async function requireSession(
  request: AppRequest,
  reply: FastifyReply,
  database: Database,
): Promise<void> {
  const token = cookieToken(request);
  if (!token) {
    await error(reply, 401, 'AUTH_REQUIRED', 'Esta ruta requiere una sesión.', request);
    return;
  }
  const session = findSession(database, token);
  if (!session) {
    await error(reply, 401, 'AUTH_REQUIRED', 'La sesión no es válida o expiró.', request);
    return;
  }
  request.sessionUser = session;
}

async function requireAdministrator(
  request: AppRequest,
  reply: FastifyReply,
  database: Database,
): Promise<void> {
  await requireSession(request, reply, database);
  if (reply.sent) return;
  if (request.sessionUser?.role !== ('Administrador' satisfies Role)) {
    await error(
      reply,
      403,
      'ADMIN_REQUIRED',
      'La acción requiere Administrador del tenant.',
      request,
    );
    return;
  }
  // Rutas que identifican la conexión y no pasan por requireConnectionAccess.
  const { id } = (request.params ?? {}) as { id?: unknown };
  const target = request.url.startsWith('/api/v2/connections/')
    ? id
    : (request.query as { connectionId?: unknown } | undefined)?.connectionId;
  if (
    typeof target === 'string' &&
    getConnection(database, target) &&
    !hasConnectionAccess(database, request.sessionUser, target)
  ) {
    await error(
      reply,
      403,
      'CONNECTION_ACCESS_DENIED',
      'La conexión pertenece a otro tenant.',
      request,
    );
  }
}

const TENANT_BOUNDARY_MESSAGE = 'La identidad o la conexión pertenece a otro tenant.';

function grantsAreOwn(
  database: Database,
  admin: NonNullable<AppRequest['sessionUser']>,
  grants: Array<{ connectionId: string }>,
): boolean {
  return grants.every(
    (grant) =>
      !getConnection(database, grant.connectionId) ||
      hasConnectionAccess(database, admin, grant.connectionId),
  );
}

function tenantIsOccupied(database: Database, tenant: string): boolean {
  return Boolean(
    database
      .prepare(
        "SELECT 1 FROM users WHERE role = 'Administrador' AND tenant = ? UNION SELECT 1 FROM connections WHERE owner_tenant = ?",
      )
      .get(tenant, tenant),
  );
}

/**
 * Un Administrador gestiona identidades de su tenant y clientes sin permisos fuera de sus
 * conexiones. Nunca otro Administrador de un tenant distinto: cambiar su contraseña daría
 * acceso a las conexiones de ese tenant.
 */
function canManageUser(
  database: Database,
  admin: NonNullable<AppRequest['sessionUser']>,
  targetId: string,
): boolean {
  if (targetId === admin.id) return true;
  const target = getUser(database, targetId);
  if (!target) return true; // La ruta responde «no encontrado».
  if (target.role === 'Administrador') return target.tenant === admin.tenant;
  const grants = database
    .prepare('SELECT connection_id FROM connection_grants WHERE user_id = ?')
    .all(targetId) as Array<{ connection_id: string }>;
  if (grants.some((grant) => !hasConnectionAccess(database, admin, grant.connection_id)))
    return false;
  return grants.length > 0 || target.tenant === admin.tenant;
}

async function requireConnectionAccess(
  request: AppRequest,
  reply: FastifyReply,
  database: Database,
  connectionId: string,
  operation = false,
): Promise<boolean> {
  await requireSession(request, reply, database);
  if (reply.sent || !request.sessionUser) return false;
  if (!hasConnectionAccess(database, request.sessionUser, connectionId, operation)) {
    await error(
      reply,
      403,
      'CONNECTION_ACCESS_DENIED',
      operation
        ? 'La identidad no tiene permiso de operación sobre este conector.'
        : 'La identidad no tiene permiso de lectura sobre este conector.',
      request,
    );
    return false;
  }
  const target = operation ? getConnection(database, connectionId) : undefined;
  if (
    target &&
    (target.kind === 'controlplane' ||
      new URL(target.endpoint).hostname.replace(/\.$/, '') === 'iac.cyberfuel.com')
  ) {
    await error(
      reply,
      403,
      'PROD_MUTATIONS_DISABLED',
      'Las acciones mutativas están deshabilitadas para conexiones de producción.',
      request,
    );
    return false;
  }
  return true;
}

async function requireResourceAccess(
  request: AppRequest,
  reply: FastifyReply,
  database: Database,
  connectionId: string,
  instanceId: string,
  operation = false,
): Promise<boolean> {
  if (!(await requireConnectionAccess(request, reply, database, connectionId, operation)))
    return false;
  if (
    request.sessionUser &&
    hasResourceAccess(database, request.sessionUser, connectionId, instanceId, operation)
  ) {
    return true;
  }
  await error(
    reply,
    403,
    'RESOURCE_ACCESS_DENIED',
    operation
      ? 'La identidad no tiene permiso de operación sobre esta instancia.'
      : 'La identidad no tiene permiso de lectura sobre esta instancia.',
    request,
  );
  return false;
}

function pageForUser<T extends { total: number | null }>(request: AppRequest, page: T): T {
  return request.sessionUser?.role === 'Administrador' ? page : { ...page, total: null };
}

function instanceIdFromItem(item: Record<string, unknown>): string | null {
  const value = item.instance_id ?? item.instanceId ?? item.id;
  return typeof value === 'string' && value ? value : null;
}

function publishedIncidentStatus(item: Record<string, unknown>): string {
  const status = item.normalized_status ?? item.status;
  return typeof status === 'string' ? status.toLowerCase() : 'unknown';
}

function filterInstancesForView(request: FastifyRequest, items: unknown[]): unknown[] {
  const url = new URL(request.url, 'http://iacoc.local');
  const status = url.searchParams.get('status');
  const includeDeleted = url.searchParams.get('include_deleted') === 'true';
  if (includeDeleted || status === 'deleted' || status === 'all') return items;
  return items.filter((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const record = item as Record<string, unknown>;
    const remoteStatus = String(record.normalized_status ?? record.status ?? '').toLowerCase();
    return remoteStatus !== 'deleted';
  });
}

function filterRemoteItemsForUser(
  database: Database,
  request: AppRequest,
  connectionId: string,
  items: unknown[],
): Record<string, unknown>[] {
  const records = items.filter((item): item is Record<string, unknown> =>
    Boolean(item && typeof item === 'object'),
  );
  return request.sessionUser
    ? filterVisibleResources(database, request.sessionUser, connectionId, records)
    : [];
}

function workerInstanceIds(item: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  const collect = (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const record = value as Record<string, unknown>;
    for (const key of ['instance_id', 'instanceId', 'vmid']) {
      const candidate = record[key];
      if (typeof candidate === 'string' && candidate) ids.add(candidate);
      if (typeof candidate === 'number') ids.add(String(candidate));
    }
  };
  collect(item);
  for (const key of ['current_operation', 'last_operation', 'active_operation', 'operation']) {
    collect(item[key]);
  }
  return [...ids];
}

function filterWorkersForUser(
  database: Database,
  request: AppRequest,
  connectionId: string,
  workers: unknown[],
): Record<string, unknown>[] {
  const records = workers.filter((item): item is Record<string, unknown> =>
    Boolean(item && typeof item === 'object'),
  );
  if (request.sessionUser?.role === 'Administrador') return records;
  const ids = request.sessionUser
    ? visibleResourceIds(database, request.sessionUser, connectionId)
    : new Set<string>();
  if (!ids) return records;
  return records.filter((item) =>
    workerInstanceIds(item).some((instanceId) => ids.has(instanceId)),
  );
}

function observabilityForUser(
  request: AppRequest,
  value: Record<string, unknown>,
): Record<string, unknown> {
  if (request.sessionUser?.role === 'Administrador') return value;
  return {
    evidence_at: value.evidence_at ?? null,
    worker_liveness: 'unknown',
  };
}

function requireCsrf(request: AppRequest, database: Database): boolean {
  const token = cookieToken(request);
  const csrf = csrfHeader(request);
  return Boolean(token && csrf && verifyCsrf(database, token, csrf));
}

function disconnectedCapabilities(): Capability[] {
  return [
    {
      name: 'instances',
      available: false,
      source: 'not-published',
      reason: 'No existe una conexión seleccionada.',
    },
    {
      name: 'operations',
      available: false,
      source: 'not-published',
      reason: 'No existe una conexión seleccionada.',
    },
    {
      name: 'events',
      available: false,
      source: 'not-published',
      reason: 'No existe una conexión seleccionada.',
    },
    {
      name: 'provisioning',
      available: false,
      source: 'not-published',
      reason: 'La capacidad depende del OpenAPI y permisos publicados por la plataforma.',
    },
  ];
}

function publishedEvidence(
  count: number,
  source:
    'published' | 'derived' | 'operation-history' | 'local-intent' | 'not-published' = 'published',
  reason: string | null = null,
) {
  return {
    source,
    available: source !== 'not-published',
    count,
    reason: reason ?? (count === 0 ? 'La fuente respondió sin registros para esta vista.' : null),
  } as const;
}

function connectionIdFromQuery(request: FastifyRequest): string | null {
  const parsed = connectionResourceQuerySchema.safeParse(request.query);
  return parsed.success ? parsed.data.connectionId : null;
}

function upstreamQuery(request: FastifyRequest): string {
  const url = new URL(request.url, 'http://iacoc.local');
  url.searchParams.delete('connectionId');
  const allowed = new Set([
    'limit',
    'offset',
    'status',
    'name',
    'instance_id',
    'after',
    'include_deleted',
    'sort',
    'operation_id',
  ]);
  for (const key of [...url.searchParams.keys()]) {
    if (!allowed.has(key)) url.searchParams.delete(key);
  }
  const query = url.searchParams.toString();
  return query ? '?' + query : '';
}

function localHistoryQuery(request: FastifyRequest): string {
  const upstream = upstreamQuery(request);
  const parameters = new URLSearchParams(upstream.startsWith('?') ? upstream.slice(1) : upstream);
  const requestQuery = request.query as Record<string, unknown>;
  for (const key of ['refresh', 'period']) {
    const value = requestQuery[key];
    if (typeof value === 'string' && value) parameters.set(key, value);
  }
  const query = parameters.toString();
  return query ? '?' + query : '';
}

function includeNetworkFromQuery(request: FastifyRequest): boolean {
  const query = request.query as Record<string, unknown>;
  return query.include_network === true || query.include_network === 'true';
}

/** Rechazos de la plataforma que llegan como código y el usuario puede resolver. */
const remoteExplanations: Record<string, string> = {
  INSTANCE_HAS_ROUTES:
    'Este VPS tiene dominios publicados en proyectos Docker. Retíralos antes de instalar la aplicación.',
  DOCKER_ROUTE_SERVICE_IN_USE:
    'Un dominio publicado usa ese servicio. Retira el dominio antes de cambiarlo.',
};

/** Una línea por fallo remoto del servidor, sin parámetros, cuerpos ni credenciales. */
function logRemoteFailure(request: FastifyRequest, status: number, code: string) {
  process.stderr.write(
    JSON.stringify({
      event: 'upstream_failure',
      at: new Date().toISOString(),
      method: request.method,
      route: request.routeOptions.url,
      status,
      code,
      correlationId: correlationId(request),
    }) + '\n',
  );
}

function remoteError(reply: FastifyReply, request: FastifyRequest, cause: unknown) {
  if (cause instanceof ApplicationProvisioningUnavailable) {
    return error(reply, 422, 'APPLICATION_NOT_PROVISIONABLE', cause.message, request);
  }
  if (cause instanceof ConnectionUnavailableError) {
    return error(reply, 409, 'CONNECTION_NOT_ACTIVE', cause.message, request);
  }
  if (cause instanceof UpstreamPolicyError) {
    return error(reply, 502, 'UPSTREAM_POLICY_REJECTED', cause.message, request);
  }
  if (isUpstreamResponseError(cause)) {
    if (
      cause.status === 429 &&
      cause.retryAfter &&
      /^\d{1,9}$|^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(
        cause.retryAfter,
      )
    )
      reply.header('retry-after', cause.retryAfter);
    const body = cause.body as { detail?: unknown; message?: unknown } | null;
    const redactDetail = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(redactDetail);
      if (!value || typeof value !== 'object') return value;
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>)
          .filter(
            ([key]) => !/(password|token|bearer|secret|private[_-]?key|credential)/i.test(key),
          )
          .map(([key, nested]) => [key, redactDetail(nested)]),
      );
    };
    const detail = typeof body?.detail === 'string' ? body.detail : body?.message;
    const code =
      typeof detail === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(detail)
        ? detail
        : 'IACP_REJECTED';
    if (cause.status >= 500 || cause.status === 429) logRemoteFailure(request, cause.status, code);
    const message = remoteExplanations[code]
      ? remoteExplanations[code]
      : typeof detail === 'string' && detail.length <= 512
        ? detail
        : Array.isArray(body?.detail)
          ? 'La plataforma rechazó los campos de la solicitud. Revisa los datos y el catálogo de esta fuente.'
          : body?.detail && typeof body.detail === 'object'
            ? JSON.stringify(redactDetail(body.detail)).slice(0, 800)
            : 'La plataforma rechazó la solicitud.';
    return error(
      reply,
      cause.status >= 400 && cause.status < 500 ? cause.status : 502,
      code,
      message,
      request,
    );
  }
  const message = cause instanceof Error ? cause.message : 'La operación falló.';
  // El tipo distingue un corte por tiempo de un fallo de red; el mensaje no se registra.
  logRemoteFailure(request, 502, cause instanceof Error ? cause.name : 'UNKNOWN');
  return error(reply, 502, 'IACP_UNAVAILABLE', message, request);
}

export async function createApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const config = options.config ?? readServerConfig();
  const database = options.database ?? openDatabase(config.dbPath);
  const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 });
  await app.register(cookie);
  const pendingConsoleTickets = new Map<string, PendingConsoleTicket>();
  const consoleWss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  const activeConsoleLinks = new Set<{
    browser: WebSocket;
    upstream: WebSocket;
    destroyAgent: () => void;
    clearAuthorizationCheck: () => void;
  }>();
  const webRoot = resolve(process.env.IACOC_WEB_ROOT ?? join(process.cwd(), 'web'));
  const servesWeb = existsSync(join(webRoot, 'index.html'));

  app.addHook('onClose', async () => {
    for (const link of activeConsoleLinks) {
      link.clearAuthorizationCheck();
      link.browser.close(1001, 'IACoC shutting down');
      link.upstream.close(1001, 'IACoC shutting down');
      link.destroyAgent();
    }
    activeConsoleLinks.clear();
    consoleWss.close();
  });

  app.addHook('onSend', async (_request, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header('referrer-policy', 'same-origin');
    reply.header('cache-control', 'no-store');
  });

  registerV3(app, database, config, {
    requireConnectionAccess: (request, reply, connectionId) =>
      requireConnectionAccess(request as AppRequest, reply, database, connectionId),
    remoteError,
    notFound: (reply, request) =>
      error(reply, 404, 'SERVER_NOT_FOUND', 'El servidor no existe.', request),
    invalid: (reply, request) =>
      error(reply, 400, 'INVALID_REQUEST', 'La solicitud no es válida.', request),
  });

  app.get('/health/live', async () => ({ status: 'ok', service: 'iacoc-v2-bff' }));
  app.get('/health/ready', async () => ({ status: 'ok', database: 'available' }));
  app.get('/health', async () => ({ status: 'ok', service: 'iacoc-v2-bff' }));

  app.server.on('upgrade', (request: IncomingMessage, rawSocket, head) => {
    const requestUrl = new URL(request.url ?? '/', config.publicOrigin);
    const route =
      /^\/api\/v2\/instances\/([0-9a-f-]{36})\/maintenance\/console-sessions\/([0-9a-f-]{36})\/stream$/i.exec(
        requestUrl.pathname,
      );
    if (!route) return;
    const instanceId = route[1]!;
    const sessionId = route[2]!;
    const connectionId = requestUrl.searchParams.get('connectionId') ?? '';

    void (async () => {
      if (
        request.headers.origin !== config.publicOrigin ||
        requestUrl.searchParams.size !== 1 ||
        !connectionId
      ) {
        rejectUpgrade(rawSocket, 403);
        return;
      }
      const token = rawCookieValue(request.headers.cookie, 'iacoc_v2_session');
      const user = token ? findSession(database, token) : null;
      if (!token || !user) {
        rejectUpgrade(rawSocket, 401);
        return;
      }
      if (
        user.role !== 'Administrador' ||
        !hasConnectionAccess(database, user, connectionId, true) ||
        !hasResourceAccess(database, user, connectionId, instanceId, true)
      ) {
        rejectUpgrade(rawSocket, 403);
        return;
      }
      const pendingTicket = pendingConsoleTickets.get(sessionId);
      if (
        !pendingTicket ||
        pendingTicket.instanceId !== instanceId ||
        pendingTicket.connectionId !== connectionId ||
        pendingTicket.expiresAt <= Date.now()
      ) {
        pendingConsoleTickets.delete(sessionId);
        rejectUpgrade(rawSocket, 410);
        return;
      }
      if (pendingTicket.sessionBinding !== createHash('sha256').update(token).digest('hex')) {
        rejectUpgrade(rawSocket, 403);
        return;
      }
      const live = liveConnectionCredential(database, config.keyringFile, connectionId);
      if (
        !live ||
        live.connection.kind !== 'controlplane-v2' ||
        live.connection.endpoint !== pendingTicket.endpoint ||
        live.connection.credentialVersion !== pendingTicket.credentialVersion ||
        new URL(live.connection.endpoint).hostname.replace(/\.$/, '') === 'iac.cyberfuel.com'
      ) {
        rejectUpgrade(rawSocket, 409);
        return;
      }

      let remote: Awaited<ReturnType<typeof connectIacpConsoleStream>> | undefined;
      try {
        validateEndpoint(config, live.connection.endpoint);
        const document = await fetchIacp(
          config,
          live.connection.endpoint,
          '/openapi.json',
          live.bearer,
        );
        if (
          operationFingerprint(document, 'POST', '/v1/instances/{instance_id}/console-sessions', {
            ignoreDocumentation: true,
          }) !== instanceMaintenanceFingerprints.createConsoleSessionCompatibility
        ) {
          rejectUpgrade(rawSocket, 409);
          return;
        }
        remote = await connectIacpConsoleStream(
          config,
          live.connection.endpoint,
          sessionId,
          live.bearer,
        );
        await new Promise<void>((resolveOpen, rejectOpen) => {
          const timeout = setTimeout(
            () => rejectOpen(new Error('console handshake timeout')),
            12_000,
          );
          remote!.socket.once('open', () => {
            clearTimeout(timeout);
            resolveOpen();
          });
          remote!.socket.once('error', (cause) => {
            clearTimeout(timeout);
            rejectOpen(cause);
          });
        });
        if (
          pendingTicket.expiresAt <= Date.now() ||
          pendingConsoleTickets.get(sessionId) !== pendingTicket
        ) {
          remote.socket.close();
          remote.destroy();
          rejectUpgrade(rawSocket, 410);
          return;
        }
        consoleWss.handleUpgrade(request, rawSocket, head, (browser) => {
          pendingConsoleTickets.delete(sessionId);
          const authorizationCheck = setInterval(() => {
            const currentSession = findSession(database, token);
            const connection = getConnection(database, connectionId);
            if (
              pendingTicket.expiresAt <= Date.now() ||
              currentSession?.role !== 'Administrador' ||
              !hasConnectionAccess(database, currentSession, connectionId, true) ||
              !hasResourceAccess(database, currentSession, connectionId, instanceId, true) ||
              connection?.credentialVersion !== pendingTicket.credentialVersion ||
              connection?.endpoint !== pendingTicket.endpoint
            )
              finish();
          }, 2_000);
          authorizationCheck.unref();
          const link = {
            browser,
            upstream: remote!.socket,
            destroyAgent: remote!.destroy,
            clearAuthorizationCheck: () => clearInterval(authorizationCheck),
          };
          activeConsoleLinks.add(link);
          const finish = () => {
            if (!activeConsoleLinks.delete(link)) return;
            link.clearAuthorizationCheck();
            if (browser.readyState === WebSocket.OPEN) browser.close(1000, 'Console closed');
            if (remote!.socket.readyState === WebSocket.OPEN)
              remote!.socket.close(1000, 'Portal closed');
            remote!.destroy();
          };
          remote!.socket.send(
            JSON.stringify({ type: 'auth', ticket: pendingTicket.ticket, cols: 120, rows: 30 }),
            (cause) => {
              if (cause) finish();
            },
          );
          browser.on('message', (data, binary) => {
            if (remote!.socket.readyState !== WebSocket.OPEN) {
              finish();
              return;
            }
            if (binary) {
              remote!.socket.send(data, { binary: true });
              return;
            }
            let control: Record<string, unknown>;
            try {
              control = JSON.parse(data.toString()) as Record<string, unknown>;
            } catch {
              browser.close(1008, 'Invalid terminal control');
              finish();
              return;
            }
            if (control.type === 'close') {
              remote!.socket.send(JSON.stringify({ type: 'close' }));
              finish();
              return;
            }
            if (control.type === 'ping') {
              remote!.socket.send(JSON.stringify({ type: 'ping' }));
              return;
            }
            if (
              control.type === 'resize' &&
              Number.isInteger(control.cols) &&
              Number.isInteger(control.rows) &&
              Number(control.cols) >= 10 &&
              Number(control.cols) <= 500 &&
              Number(control.rows) >= 5 &&
              Number(control.rows) <= 300
            ) {
              remote!.socket.send(
                JSON.stringify({ type: 'resize', cols: control.cols, rows: control.rows }),
              );
              return;
            }
            browser.close(1008, 'Unsupported terminal control');
            finish();
          });
          remote!.socket.on('message', (data, binary) => {
            if (browser.readyState !== WebSocket.OPEN) return;
            if (binary) {
              browser.send(data, { binary: true });
              return;
            }
            let control: Record<string, unknown>;
            try {
              control = JSON.parse(data.toString()) as Record<string, unknown>;
            } catch {
              return;
            }
            if (control.type === 'ready') {
              if (control.protocol === 'rfb' || Object.hasOwn(control, 'vnc_password')) {
                // La contraseña VNC es de un solo uso y solo sirve para esta sesión gráfica.
                const password = control.vnc_password;
                if (
                  pendingTicket.kind === 'recovery' &&
                  control.protocol === 'rfb' &&
                  typeof password === 'string' &&
                  password.length > 0 &&
                  password.length <= 64
                ) {
                  browser.send(
                    JSON.stringify({ type: 'ready', protocol: 'rfb', vnc_password: password }),
                  );
                  return;
                }
                browser.send(
                  JSON.stringify({ type: 'error', code: 'CONSOLE_PROTOCOL_UNSUPPORTED' }),
                );
                finish();
                return;
              }
              browser.send(JSON.stringify({ type: 'ready' }));
            } else if (control.type === 'exit') {
              const reason =
                typeof control.reason === 'string' &&
                ['exit', 'client_closed', 'expired', 'idle', 'revoked', 'error'].includes(
                  control.reason,
                )
                  ? control.reason
                  : 'error';
              browser.send(JSON.stringify({ type: 'exit', reason }));
            } else if (
              control.type === 'error' &&
              typeof control.code === 'string' &&
              /^[A-Z][A-Z0-9_]{1,75}$/u.test(control.code)
            ) {
              browser.send(JSON.stringify({ type: 'error', code: control.code }));
            }
          });
          browser.once('close', finish);
          browser.once('error', finish);
          remote!.socket.once('close', finish);
          remote!.socket.once('error', finish);
        });
      } catch {
        remote?.socket.close();
        remote?.destroy();
        rejectUpgrade(rawSocket, 502);
      }
    })();
  });

  app.get('/api/v2/session', async (request, reply) => {
    const sessionRequest = request as AppRequest;
    const token = cookieToken(request);
    if (!token) {
      return reply.send({ authenticated: false, user: null, csrfToken: null });
    }
    const user = findSession(database, token);
    if (!user) {
      return reply.send({ authenticated: false, user: null, csrfToken: null });
    }
    const csrf = request.cookies.iacoc_v2_csrf ?? null;
    sessionRequest.sessionUser = user;
    return reply.send({ ...userContract(sessionRequest), csrfToken: csrf });
  });

  app.post('/api/v2/auth/login', async (request, reply) => {
    if (!originIsAllowed(request, config)) {
      return error(reply, 403, 'ORIGIN_REJECTED', 'El origen no está autorizado.', request);
    }
    const body = request.body as { username?: unknown; password?: unknown };
    if (typeof body?.username !== 'string' || typeof body.password !== 'string') {
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Usuario y contraseña son obligatorios.',
        request,
      );
    }
    const user = await authenticateUser(database, body.username, body.password);
    if (!user) {
      return error(reply, 401, 'AUTH_INVALID', 'Las credenciales no son válidas.', request);
    }
    const session = createSession(database, user);
    reply.setCookie('iacoc_v2_session', session.token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.nodeEnv === 'production',
      path: '/',
      expires: new Date(session.expiresAt),
    });
    reply.setCookie('iacoc_v2_csrf', session.csrfToken, {
      httpOnly: false,
      sameSite: 'strict',
      secure: config.nodeEnv === 'production',
      path: '/',
      expires: new Date(session.expiresAt),
    });
    return reply.send({
      authenticated: true,
      user,
      csrfToken: session.csrfToken,
    });
  });

  app.post('/api/v2/auth/logout', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const token = cookieToken(request);
    if (token) destroySession(database, token);
    reply.clearCookie('iacoc_v2_session', { path: '/' });
    reply.clearCookie('iacoc_v2_csrf', { path: '/' });
    return reply.send({ ok: true });
  });

  app.get('/api/v2/overview', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const sources = listConnections(database, appRequest.sessionUser ?? undefined).filter(
      (connection) => connection.active,
    );
    const active = sources[0] ?? null;
    return reply.send({
      connectionState: active?.status ?? 'disconnected',
      sources,
      source: active,
      evidence: active ? 'partial' : 'not-published',
      activeOperations: null,
      incidents: null,
      lastEvidenceAt: active?.evidenceAt ?? null,
      message: active
        ? 'La conexión está activa; la evidencia restante depende de lo que la plataforma publique.'
        : 'Sin conexión autorizada. El arranque desconectado no inventa datos.',
    });
  });

  app.get('/api/v2/connections', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    return reply.send(listConnections(database, appRequest.sessionUser ?? undefined));
  });

  app.get('/api/v2/users', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    return reply.send(
      listUsers(database).filter((user) =>
        canManageUser(database, appRequest.sessionUser!, user.id),
      ),
    );
  });

  app.post('/api/v2/users', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = userCreateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(reply, 400, 'INVALID_REQUEST', 'La identidad no cumple el contrato.', request);
    }
    const admin = appRequest.sessionUser!;
    if (
      (parsed.data.role === 'Administrador' &&
        parsed.data.tenant !== admin.tenant &&
        tenantIsOccupied(database, parsed.data.tenant)) ||
      !grantsAreOwn(database, admin, [...parsed.data.grants, ...parsed.data.resourceGrants])
    )
      return error(reply, 403, 'TENANT_BOUNDARY', TENANT_BOUNDARY_MESSAGE, request);
    try {
      const id = await createUser(
        database,
        parsed.data.username,
        parsed.data.password,
        parsed.data.role,
        parsed.data.tenant,
      );
      replaceUserGrants(database, id, parsed.data.grants);
      replaceUserResourceGrants(
        database,
        id,
        parsed.data.resourceGrants,
        appRequest.sessionUser?.id ?? null,
      );
      const user = getUser(database, id);
      if (!user)
        return error(reply, 500, 'STATE_ERROR', 'La identidad no pudo persistirse.', request);
      return reply.code(201).send(user);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No fue posible crear la identidad.';
      return error(reply, 409, 'USER_REJECTED', message, request);
    }
  });

  app.patch('/api/v2/users/:id', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = userUpdateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'El cambio de identidad no cumple el contrato.',
        request,
      );
    }
    const admin = appRequest.sessionUser!;
    const targetId = String((request.params as { id: string }).id);
    const target = getUser(database, targetId);
    if (
      !canManageUser(database, admin, targetId) ||
      // Nadie mueve a un Administrador (tampoco a sí mismo) fuera del tenant propio.
      (target &&
        (parsed.data.role ?? target.role) === 'Administrador' &&
        (parsed.data.tenant ?? target.tenant) !== admin.tenant) ||
      (targetId === admin.id && (parsed.data.tenant ?? admin.tenant) !== admin.tenant) ||
      !grantsAreOwn(database, admin, [
        ...(parsed.data.grants ?? []),
        ...(parsed.data.resourceGrants ?? []),
      ])
    )
      return error(reply, 403, 'TENANT_BOUNDARY', TENANT_BOUNDARY_MESSAGE, request);
    try {
      const user = await updateUser(
        database,
        String((request.params as { id: string }).id),
        parsed.data,
      );
      if (!user) return error(reply, 404, 'USER_NOT_FOUND', 'La identidad no existe.', request);
      return reply.send(user);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : 'No fue posible actualizar la identidad.';
      return error(reply, 409, 'USER_REJECTED', message, request);
    }
  });

  app.get('/api/v2/users/:id/resources', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const targetId = String((request.params as { id: string }).id);
    if (!canManageUser(database, appRequest.sessionUser!, targetId))
      return error(reply, 403, 'TENANT_BOUNDARY', TENANT_BOUNDARY_MESSAGE, request);
    return reply.send(listResourceAssignments(database, targetId));
  });

  app.put('/api/v2/users/:id/resources', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const resources = Array.isArray(request.body) ? request.body : [];
    const parsed = resources.map((item) => {
      const value = item as Record<string, unknown>;
      return {
        connectionId: String(value.connectionId ?? ''),
        instanceId: String(value.instanceId ?? ''),
        canRead: value.canRead === true,
        canOperate: value.canOperate === true,
      };
    });
    const valid = parsed.every(
      (item) =>
        item.connectionId.length > 0 &&
        item.instanceId.length > 0 &&
        (item.canRead || item.canOperate),
    );
    if (
      !canManageUser(
        database,
        appRequest.sessionUser!,
        String((request.params as { id: string }).id),
      ) ||
      !grantsAreOwn(database, appRequest.sessionUser!, parsed)
    )
      return error(reply, 403, 'TENANT_BOUNDARY', TENANT_BOUNDARY_MESSAGE, request);
    if (!valid)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La asignación de recursos no cumple el contrato.',
        request,
      );
    const userId = String((request.params as { id: string }).id);
    replaceUserResourceGrants(database, userId, parsed, appRequest.sessionUser?.id ?? null);
    return reply.send(listResourceAssignments(database, userId));
  });

  app.get('/api/v2/settings', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent || !appRequest.sessionUser) return;
    return reply.send(getSettings(database, appRequest.sessionUser.id));
  });

  app.patch('/api/v2/settings', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent || !appRequest.sessionUser) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = settingsUpdateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(reply, 400, 'INVALID_REQUEST', 'Los ajustes no cumplen el contrato.', request);
    }
    return reply.send(updateSettings(database, appRequest.sessionUser.id, parsed.data));
  });

  app.get('/api/v2/capabilities', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    return reply.send(disconnectedCapabilities());
  });

  app.post('/api/v2/connections', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = connectionCreateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Los datos del conector no cumplen el contrato.',
        request,
      );
    }
    try {
      validateEndpoint(config, parsed.data.endpoint);
      const connection = createConnection(
        database,
        config.keyringFile,
        parsed.data,
        appRequest.sessionUser?.tenant,
      );
      const validation = await validateConnection(database, config, connection.id);
      if (!validation.ok) {
        return error(reply, 422, validation.code, validation.error, request);
      }
      return reply.code(201).send(validation.connection);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : 'No fue posible registrar el conector.';
      return error(reply, 422, 'CONNECTION_REJECTED', message, request);
    }
  });

  app.post('/api/v2/connections/:id/validate', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const result = await validateConnection(
      database,
      config,
      String((request.params as { id: string }).id),
    );
    if (!result.ok) return error(reply, 422, result.code, result.error, request);
    return reply.send(result.connection);
  });

  app.patch('/api/v2/connections/:id', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = connectionUpdateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'El cambio del conector no cumple el contrato.',
        request,
      );
    }
    try {
      if (parsed.data.endpoint) validateEndpoint(config, parsed.data.endpoint);
      const connection = updateConnection(
        database,
        config.keyringFile,
        String((request.params as { id: string }).id),
        parsed.data,
      );
      if (!connection)
        return error(reply, 404, 'CONNECTION_NOT_FOUND', 'La conexión no existe.', request);
      return reply.send(connection);
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : 'No fue posible actualizar el conector.';
      return error(reply, 422, 'CONNECTION_REJECTED', message, request);
    }
  });

  app.post('/api/v2/connections/:id/activate', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const parsed = activationRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'El payload de activación no cumple el contrato.',
        request,
      );
    }
    const result = activateConnection(
      database,
      String((request.params as { id: string }).id),
      parsed.data,
      config.liveEnabled,
    );
    if ('error' in result) {
      const status =
        result.code === 'SINGLE_TENANT_CONFIRMATION_REQUIRED'
          ? 409
          : result.code === 'LIVE_DISABLED'
            ? 503
            : 400;
      return error(reply, status, result.code, result.error, request);
    }
    await database
      .prepare(
        'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        randomUUID(),
        appRequest.sessionUser?.id ?? null,
        'activate',
        'connection:' + result.connection.id,
        correlationId(request),
        new Date().toISOString(),
      );
    return reply.send({
      ...result.connection,
      message: result.idempotent
        ? 'La conexión ya estaba activa; la activación fue idempotente.'
        : 'Alcance single-tenant confirmado. La conexión quedó activa',
    });
  });

  app.post('/api/v2/connections/:id/deactivate', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    const connection = deactivateConnection(
      database,
      String((request.params as { id: string }).id),
    );
    if (!connection)
      return error(reply, 404, 'CONNECTION_NOT_FOUND', 'La conexión no existe.', request);
    await database
      .prepare(
        'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .run(
        randomUUID(),
        appRequest.sessionUser?.id ?? null,
        'deactivate',
        'connection:' + connection.id,
        correlationId(request),
        new Date().toISOString(),
      );
    return reply.send(connection);
  });

  app.delete('/api/v2/connections/:id', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }

    const id = String((request.params as { id: string }).id);
    database.exec('BEGIN IMMEDIATE');
    try {
      const connection = getConnection(database, id);
      if (!connection) {
        database.exec('ROLLBACK');
        return error(reply, 404, 'CONNECTION_NOT_FOUND', 'La conexión no existe.', request);
      }
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'delete',
          'connection:' + connection.id,
          correlationId(request),
          new Date().toISOString(),
        );
      database.prepare('DELETE FROM connections WHERE id = ?').run(id);
      database.exec('COMMIT');
      return reply.send({ ok: true });
    } catch {
      database.exec('ROLLBACK');
      return error(reply, 500, 'STATE_ERROR', 'No fue posible eliminar la conexión.', request);
    }
  });

  app.get('/api/v2/environments', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const catalog = await listEnvironments(database, config, connectionId);
      return reply.send({
        connectionId,
        ...catalog,
        evidence: publishedEvidence(catalog.environments.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/openapi', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    if (!query.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Debe indicar connectionId.', request);
    const { connectionId } = query.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const document = await getApiExplorerDocument(database, config, connectionId);
      return reply.header('cache-control', 'no-store').send({ connectionId, document });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/api-explorer/read', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    const parsed = apiExplorerReadRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La consulta del API Explorer no cumple el contrato.',
        request,
      );
    if (
      parsed.data.operationId ===
      'get_service_device_login_v1_service_jobs__job_id__device_login_get'
    ) {
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
    }
    const { connectionId } = parsed.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const result = await executeApiExplorerRead(database, config, parsed.data);
      return reply.header('cache-control', 'no-store').send({ connectionId, ...result });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/plans', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const items = await listPlans(database, config, connectionId);
      return reply.send({ connectionId, items, evidence: publishedEvidence(items.length) });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/images', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const items = await listImages(database, config, connectionId);
      return reply.send({ connectionId, items, evidence: publishedEvidence(items.length) });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/network-profiles', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const items = await listNetworkProfiles(database, config, connectionId);
      return reply.send({ connectionId, items, evidence: publishedEvidence(items.length) });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/applications', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const catalog = await listApplications(database, config, connectionId);
      return reply.send({
        connectionId,
        catalogVersion: catalog.version,
        catalog: { version: catalog.version, applications: catalog.applications },
        items: catalog.applications.filter((item) => item.category !== 'infrastructure'),
        evidence: publishedEvidence(catalog.applications.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/agent-providers/models', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const parsed = z
      .object({
        connectionId: z.string().uuid(),
        applicationId: z.enum(['hermes', 'openclaw']),
        provider: z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/u),
        apiKey: z.string().min(1).max(8192),
        baseUrl: z.string().max(512).optional(),
      })
      .strict()
      .superRefine((value, context) => {
        if (value.provider === 'openai-compatible') {
          if (!value.baseUrl) {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['baseUrl'],
              message: 'El proveedor OpenAI compatible requiere su URL base.',
            });
            return;
          }
          try {
            const endpoint = new URL(value.baseUrl);
            if (
              endpoint.protocol !== 'https:' ||
              !endpoint.hostname ||
              endpoint.username ||
              endpoint.password ||
              endpoint.search ||
              endpoint.hash
            )
              throw new Error('invalid endpoint');
          } catch {
            context.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['baseUrl'],
              message: 'La URL base debe ser HTTPS y no incluir credenciales.',
            });
          }
        } else if (value.baseUrl) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['baseUrl'],
            message: 'Solo OpenAI compatible admite una URL base personalizada.',
          });
        }
      })
      .safeParse(request.body);
    if (!parsed.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Revisa los datos del proveedor.', request);
    if (
      !(await requireConnectionAccess(appRequest, reply, database, parsed.data.connectionId, true))
    )
      return;
    try {
      return reply.send(await discoverProviderModels(database, config, parsed.data));
    } catch (cause) {
      // A provider may echo submitted credentials. Only accept the error codes constructed by the adapter.
      if (isUpstreamResponseError(cause)) {
        const detail = (cause.body as { detail?: unknown } | null)?.detail;
        if (
          detail === 'PROVIDER_NOT_AVAILABLE' ||
          detail === 'PROVIDER_CREDENTIAL_REJECTED' ||
          detail === 'PROVIDER_RATE_LIMIT' ||
          detail === 'PROVIDER_UNAVAILABLE'
        )
          return remoteError(reply, request, cause);
      }
      return error(
        reply,
        502,
        'PROVIDER_MODELS_UNAVAILABLE',
        'No se pudo consultar el catálogo de modelos.',
        request,
      );
    }
  });

  async function requireServiceAccess(
    request: AppRequest,
    reply: FastifyReply,
    connectionId: string,
    serviceId: string,
  ): Promise<boolean> {
    if (request.sessionUser?.role === 'Administrador') return true;
    const service = await getServiceResource(
      database,
      config,
      connectionId,
      'service-instances',
      serviceId,
    );
    return requireResourceAccess(
      request,
      reply,
      database,
      connectionId,
      String(service.instance_id ?? ''),
    );
  }

  app.get('/api/v2/service-instances', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const result = await listServiceInstances(
        database,
        config,
        connectionId,
        upstreamQuery(request),
      );
      const items = filterRemoteItemsForUser(database, appRequest, connectionId, result.items);
      return reply.send({
        connectionId,
        items,
        page: pageForUser(appRequest, result.page),
        evidence: publishedEvidence(items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/service-instances/:serviceId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const { serviceId } = request.params as { serviceId: string };
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      return reply.send({
        connectionId,
        item: await getServiceResource(
          database,
          config,
          connectionId,
          'service-instances',
          serviceId,
        ),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/service-instances/:serviceId/credentials', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = domainServiceParamsSchema.safeParse(request.params);
    const connectionId = connectionIdFromQuery(request);
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!params.success || !connectionId || !key.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La consulta requiere servicio, conexión e Idempotency-Key válidos.',
        request,
      );
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    if (!(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId)))
      return;
    try {
      const item = await retrieveServiceCredentials(
        database,
        config,
        connectionId,
        params.data.serviceId,
        key.data,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'retrieve-service-credentials',
          'service:' + params.data.serviceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply
        .header('cache-control', 'no-store, max-age=0')
        .header('pragma', 'no-cache')
        .header('expires', '0')
        .send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/service-instances/:serviceId/access-link', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = domainServiceParamsSchema.safeParse(request.params);
    const connectionId = connectionIdFromQuery(request);
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!params.success || !connectionId || !key.success)
      return error(reply, 400, 'INVALID_REQUEST', 'La solicitud de acceso no es válida.', request);
    if (
      !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
      !(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId))
    )
      return;
    try {
      const item = await requestOpenClawAccessLink(
        database,
        config,
        connectionId,
        params.data.serviceId,
        key.data,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'openclaw-access-link-request',
          'service:' + params.data.serviceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').code(202).send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get(
    '/api/v2/service-instances/:serviceId/access-link/:guestOperationId',
    async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const params = z
        .object({ serviceId: z.uuid(), guestOperationId: z.uuid() })
        .safeParse(request.params);
      const connectionId = connectionIdFromQuery(request);
      if (!params.success || !connectionId)
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'El acceso o la conexión no son válidos.',
          request,
        );
      if (
        !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
        !(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId))
      )
        return;
      try {
        const item = await retrieveOpenClawAccessLink(
          database,
          config,
          connectionId,
          params.data.serviceId,
          params.data.guestOperationId,
        );
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            'openclaw-access-link-retrieve',
            'service:' + params.data.serviceId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply
          .header('cache-control', 'no-store, max-age=0')
          .header('pragma', 'no-cache')
          .header('expires', '0')
          .send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    },
  );

  app.post('/api/v2/instances/:instanceId/applications', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const command = applicationInstallRequest.safeParse(request.body);
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!params.success || !query.success || !command.success || !key.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La instalación no cumple el contrato de aplicaciones sobre VPS existente.',
        request,
      );
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    try {
      const result = await installApplicationOnInstance(
        database,
        config,
        connectionId,
        instanceId,
        command.data,
        key.data,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'application-install-existing',
          'instance:' + instanceId,
          correlationId(request),
          new Date().toISOString(),
        );
      invalidateConnectionHistory(connectionId);
      return reply
        .header('cache-control', 'no-store')
        .code(202)
        .send({ connectionId, ...result });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  const maintenancePath = '/api/v2/instances/:instanceId/maintenance';
  app.get(maintenancePath + '/console-sessions', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    if (!params.success || !query.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Instancia o conexión inválida.', request);
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId)))
      return;
    try {
      const sessions = await listInstanceConsoleSessions(
        database,
        config,
        connectionId,
        instanceId,
      );
      return reply.header('cache-control', 'no-store').send({ connectionId, sessions });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post(maintenancePath + '/console-sessions', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const command = consoleSessionRequest.safeParse(request.body);
    if (!params.success || !query.success || !command.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La sesión de consola no cumple el contrato.',
        request,
      );
    const sessionToken = cookieToken(request);
    if (!sessionToken) return error(reply, 401, 'AUTH_REQUIRED', 'Sesión no válida.', request);
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    for (const [key, pending] of pendingConsoleTickets) {
      if (pending.expiresAt <= Date.now()) pendingConsoleTickets.delete(key);
    }
    if (pendingConsoleTickets.size >= 512)
      return error(
        reply,
        503,
        'CONSOLE_TICKET_CAPACITY',
        'Hay demasiadas sesiones de consola pendientes.',
        request,
      );
    try {
      const item = await createInstanceConsoleSession(
        database,
        config,
        connectionId,
        instanceId,
        command.data,
      );
      const connection = getConnection(database, connectionId);
      const expiresAt = Date.parse(item.expires_at);
      if (!connection || !Number.isFinite(expiresAt) || expiresAt <= Date.now())
        return error(
          reply,
          502,
          'CONSOLE_SESSION_INVALID_EVIDENCE',
          'La plataforma no informó una vigencia válida para la sesión.',
          request,
        );
      const { ticket, ...session } = item;
      pendingConsoleTickets.set(item.session_id, {
        sessionBinding: createHash('sha256').update(sessionToken).digest('hex'),
        connectionId,
        instanceId,
        endpoint: connection.endpoint,
        credentialVersion: connection.credentialVersion,
        ticket,
        expiresAt,
        kind: item.kind,
      });
      const expirationTimer = setTimeout(
        () => {
          const pending = pendingConsoleTickets.get(item.session_id);
          if (pending?.expiresAt === expiresAt) pendingConsoleTickets.delete(item.session_id);
        },
        Math.max(0, expiresAt - Date.now()),
      );
      expirationTimer.unref();
      const streamUrl =
        '/api/v2/instances/' +
        encodeURIComponent(instanceId) +
        '/maintenance/console-sessions/' +
        encodeURIComponent(item.session_id) +
        '/stream?connectionId=' +
        encodeURIComponent(connectionId);
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'instance-console-session-create',
          'instance:' + instanceId + '/session:' + item.session_id,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply
        .header('cache-control', 'no-store')
        .code(201)
        .send({ connectionId, item: { ...session, stream_url: streamUrl } });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.delete(maintenancePath + '/console-sessions/:sessionId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z
      .object({ instanceId: z.uuid(), sessionId: z.uuid() })
      .safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    if (!params.success || !query.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Instancia o sesión inválida.', request);
    const { instanceId, sessionId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    const pending = pendingConsoleTickets.get(sessionId);
    if (pending?.connectionId === connectionId && pending.instanceId === instanceId)
      pendingConsoleTickets.delete(sessionId);
    try {
      const item = await closeInstanceConsoleSession(
        database,
        config,
        connectionId,
        instanceId,
        sessionId,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'instance-console-session-close',
          'instance:' + instanceId + '/session:' + sessionId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const method of ['GET', 'PUT'] as const) {
    app.route({
      method,
      url: maintenancePath + '/hostname',
      handler: async (request, reply) => {
        const appRequest = request as AppRequest;
        await requireSession(appRequest, reply, database);
        if (reply.sent) return;
        const write = method === 'PUT';
        if (write && (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)))
          return error(
            reply,
            403,
            'CSRF_REJECTED',
            'La protección CSRF rechazó la solicitud.',
            request,
          );
        if (write) await requireAdministrator(appRequest, reply, database);
        if (reply.sent) return;
        const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
        const query = connectionResourceQuerySchema.strict().safeParse(request.query);
        const command = write ? hostnameRequest.safeParse(request.body) : undefined;
        if (!params.success || !query.success || command?.success === false)
          return error(
            reply,
            400,
            'INVALID_REQUEST',
            'La solicitud no cumple el contrato.',
            request,
          );
        const { instanceId } = params.data;
        const { connectionId } = query.data;
        if (
          !(await requireResourceAccess(
            appRequest,
            reply,
            database,
            connectionId,
            instanceId,
            write,
          ))
        )
          return;
        try {
          const item = await instanceHostname(
            database,
            config,
            connectionId,
            instanceId,
            command?.data,
          );
          if (write)
            database
              .prepare(
                'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
              )
              .run(
                randomUUID(),
                appRequest.sessionUser?.id ?? null,
                'instance-hostname-change',
                'instance:' + instanceId,
                correlationId(request),
                new Date().toISOString(),
              );
          return reply.header('cache-control', 'no-store').send({ connectionId, item });
        } catch (cause) {
          return remoteError(reply, request, cause);
        }
      },
    });
  }

  app.put(maintenancePath + '/root-password', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const command = rootPasswordRequest.safeParse(request.body);
    if (!params.success || !query.success || !command.success)
      return error(reply, 400, 'INVALID_REQUEST', 'La solicitud no cumple el contrato.', request);
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    try {
      const item = await setInstanceRootPassword(
        database,
        config,
        connectionId,
        instanceId,
        command.data,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'instance-root-password-change',
          'instance:' + instanceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const view of [
    'capabilities',
    'policy',
    'activity',
    'metrics',
    'snapshots',
    'snapshotOperation',
    'reinstallImpact',
    'reinstallOperation',
    'sshKeys',
    'rootPassword',
    'firewall',
  ] as const) {
    app.get(
      maintenancePath +
        '/' +
        (view === 'rootPassword' ? 'root-password' : view) +
        (view === 'snapshotOperation' || view === 'reinstallOperation' ? '/:operationId' : ''),
      async (request, reply) => {
        const appRequest = request as AppRequest;
        await requireSession(appRequest, reply, database);
        if (reply.sent) return;
        const params = z
          .object({ instanceId: z.uuid(), operationId: z.string().min(1).max(100).optional() })
          .safeParse(request.params);
        const query = connectionResourceQuerySchema
          .extend({ timeframe: metricInterval.default('hour') })
          .strict()
          .safeParse(request.query);
        if (!params.success || !query.success)
          return error(
            reply,
            400,
            'INVALID_REQUEST',
            'Instancia, conexión o intervalo inválidos.',
            request,
          );
        const { instanceId, operationId } = params.data;
        const { connectionId, timeframe } = query.data;
        if (view === 'rootPassword') {
          await requireAdministrator(appRequest, reply, database);
          if (reply.sent) return;
        }
        if (
          !(await requireResourceAccess(
            appRequest,
            reply,
            database,
            connectionId,
            instanceId,
            view === 'rootPassword',
          ))
        )
          return;
        try {
          const item = await requestInstanceMaintenance(
            database,
            config,
            connectionId,
            instanceId,
            view === 'rootPassword' ? 'getRootPassword' : view,
            { operationId, timeframe },
          );
          if (view === 'rootPassword')
            database
              .prepare(
                'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
              )
              .run(
                randomUUID(),
                appRequest.sessionUser?.id ?? null,
                'instance-root-password-read',
                'instance:' + instanceId,
                correlationId(request),
                new Date().toISOString(),
              );
          return reply.header('cache-control', 'no-store').send({ connectionId, item });
        } catch (cause) {
          return remoteError(reply, request, cause);
        }
      },
    );
  }

  for (const target of ['snapshots', 'sshKeys'] as const) {
    app.post(maintenancePath + '/' + target, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
      const query = connectionResourceQuerySchema.strict().safeParse(request.query);
      const command = (target === 'snapshots' ? snapshotChange : sshKeyChange).safeParse(
        request.body,
      );
      const key = z.uuid().optional().safeParse(request.headers['idempotency-key']);
      if (
        !params.success ||
        !query.success ||
        !command.success ||
        !key.success ||
        (target === 'snapshots' && !key.data)
      )
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'La operación de mantenimiento no cumple el contrato.',
          request,
        );
      const { instanceId } = params.data;
      const { connectionId } = query.data;
      if (
        !(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true))
      )
        return;
      const input = command.data;
      try {
        const item = await requestInstanceMaintenance(
          database,
          config,
          connectionId,
          instanceId,
          input.action,
          {
            name: 'name' in input ? input.name : undefined,
            description: 'description' in input ? input.description : undefined,
            key: target === 'snapshots' ? key.data : undefined,
            publicKey: 'publicKey' in input ? input.publicKey : undefined,
            keyId: 'keyId' in input ? input.keyId : undefined,
          },
        );
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            target === 'snapshots' ? 'snapshot-' + input.action : input.action,
            'instance:' + instanceId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply
          .header('cache-control', 'no-store')
          .code(target === 'snapshots' ? 202 : 200)
          .send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  app.post(maintenancePath + '/reinstall', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const command = reinstallChange.safeParse(request.body);
    const key = z.uuid().safeParse(request.headers['idempotency-key']);
    if (!params.success || !query.success || !command.success || !key.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La solicitud de reinstalación no cumple el contrato.',
        request,
      );
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    const input = command.data;
    try {
      const item = await requestInstanceMaintenance(
        database,
        config,
        connectionId,
        instanceId,
        'reinstall',
        {
          key: key.data,
          confirmName: input.confirmName,
          imageId: input.imageId,
          reinstallPublicKey: input.sshPublicKey,
          reinstallRootPassword: input.rootPassword,
          retireApplication: input.retireApplication,
          reinstallApplication: input.application,
        },
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'instance-reinstall',
          'instance:' + instanceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').code(202).send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post(maintenancePath + '/firewall', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const params = z.object({ instanceId: z.uuid() }).safeParse(request.params);
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const command = firewallChange.safeParse(request.body);
    if (!params.success || !query.success || !command.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La operación de firewall no cumple el contrato.',
        request,
      );
    const { instanceId } = params.data;
    const { connectionId } = query.data;
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    const input = command.data;
    const route =
      input.action === 'settings'
        ? 'setFirewall'
        : input.action === 'addRule'
          ? 'addFirewallRule'
          : input.action === 'updateRule'
            ? 'updateFirewallRule'
            : 'removeFirewallRule';
    try {
      const item = await requestInstanceMaintenance(
        database,
        config,
        connectionId,
        instanceId,
        route,
        {
          firewallChange: input,
          ruleId: 'ruleId' in input ? input.ruleId : undefined,
        },
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'firewall-' + input.action,
          'instance:' + instanceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/network/retained-addresses', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    if (!query.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Indica una conexión válida.', request);
    const { connectionId } = query.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const items = await listRetainedAddresses(database, config, connectionId);
      return reply.header('cache-control', 'no-store').send({ connectionId, items });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const target of ['service', 'instance'] as const) {
    const managementPath =
      '/api/v2/' +
      (target === 'service' ? 'service-instances' : 'instances') +
      '/:serviceId/manage';
    for (const route of [
      'management',
      'releases',
      'projects',
      'projectVariables',
      'environment',
      'applicationSchema',
      'applicationRemovalImpact',
      'operation',
    ] as const) {
      if (
        target === 'instance' &&
        (route === 'environment' || route === 'applicationSchema' || route === 'releases')
      )
        continue;
      app.get(
        managementPath +
          '/' +
          route +
          (route === 'operation'
            ? '/:operationId'
            : route === 'projectVariables'
              ? '/:projectName'
              : ''),
        async (request, reply) => {
          const appRequest = request as AppRequest;
          const connectionId = connectionIdFromQuery(request);
          await requireSession(appRequest, reply, database);
          if (reply.sent) return;
          const params = z
            .object({
              serviceId: z.uuid(),
              operationId: z.uuid().optional(),
              projectName: projectNameSchema.optional(),
            })
            .safeParse(request.params);
          if (!connectionId || !params.success)
            return error(reply, 400, 'INVALID_REQUEST', 'Recurso o conexión inválidos.', request);
          if (target === 'instance') {
            if (
              !(await requireResourceAccess(
                appRequest,
                reply,
                database,
                connectionId,
                params.data.serviceId,
              ))
            )
              return;
          } else if (!(await requireConnectionAccess(appRequest, reply, database, connectionId)))
            return;
          try {
            const { serviceId, operationId, projectName } = params.data;
            if (target === 'service' && route === 'operation') {
              await requireAdministrator(appRequest, reply, database);
              if (reply.sent) return;
            } else if (
              target === 'service' &&
              !(await requireServiceAccess(appRequest, reply, connectionId, serviceId))
            )
              return;
            const item = await serviceManagementRequest(
              database,
              config,
              connectionId,
              serviceId,
              route,
              undefined,
              operationId,
              target,
              projectName,
            );
            return reply.header('cache-control', 'no-store').send({ connectionId, item });
          } catch (cause) {
            return remoteError(reply, request, cause);
          }
        },
      );
    }

    app.post(managementPath + '/dockerRoutes', async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const connectionId = connectionIdFromQuery(request);
      const params = domainServiceParamsSchema.safeParse(request.params);
      const command = dockerRouteInput.safeParse(request.body);
      const key = z.uuid().safeParse(request.headers['idempotency-key']);
      const mutation = command.success && !['list', 'check'].includes(command.data.action);
      if (!connectionId || !params.success || !command.success || (mutation && !key.success))
        return error(reply, 400, 'INVALID_REQUEST', 'La acción no cumple el contrato.', request);
      const { serviceId } = params.data;
      if (target === 'instance') {
        if (
          !(await requireResourceAccess(appRequest, reply, database, connectionId, serviceId, true))
        )
          return;
      } else if (
        !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
        !(await requireServiceAccess(appRequest, reply, connectionId, serviceId))
      )
        return;
      try {
        const item = await dockerProjectRoutes(
          database,
          config,
          connectionId,
          serviceId,
          command.data,
          key.success ? key.data : undefined,
          target,
        );
        if (mutation)
          database
            .prepare(
              'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .run(
              randomUUID(),
              appRequest.sessionUser?.id ?? null,
              'docker-route-' + command.data.action,
              target + ':' + serviceId + '/project:' + command.data.project,
              correlationId(request),
              new Date().toISOString(),
            );
        return reply.header('cache-control', 'no-store').send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });

    for (const [route, schema] of [
      ['application', applicationAction],
      ['releaseChange', releaseChange],
      ['docker', dockerAction],
      ['validateEnvironment', environmentChange],
      ['applyEnvironment', environmentChange],
      ['applyProjectVariables', projectVariableChange],
      ['validateProject', projectImport],
      ['createProject', projectImport],
      ['updateProject', projectUpdate],
      ['removeProject', projectRemove],
      ['removeApplication', applicationRemovalRequest],
      ['applyDomain', domainChange],
      ['revokeManagement', domainConfirmationSchema],
    ] as const) {
      if (
        target === 'instance' &&
        ![
          'docker',
          'validateProject',
          'createProject',
          'updateProject',
          'removeProject',
          'applyProjectVariables',
        ].includes(route)
      )
        continue;
      app.post(managementPath + '/' + route, async (request, reply) => {
        const appRequest = request as AppRequest;
        await requireSession(appRequest, reply, database);
        if (reply.sent) return;
        if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
          return error(
            reply,
            403,
            'CSRF_REJECTED',
            'La protección CSRF rechazó la solicitud.',
            request,
          );
        await requireAdministrator(appRequest, reply, database);
        if (reply.sent) return;
        const connectionId = connectionIdFromQuery(request);
        const params = domainServiceParamsSchema.safeParse(request.params);
        const key = z.uuid().safeParse(request.headers['idempotency-key']);
        const body = (
          route === 'docker' && target === 'instance'
            ? z.union([dockerAction, z.object({ action: z.literal('install') }).strict()])
            : schema
        ).safeParse(request.body);
        if (!connectionId || !params.success || !key.success || !body.success)
          return error(reply, 400, 'INVALID_REQUEST', 'La acción no cumple el contrato.', request);
        if (target === 'instance') {
          if (
            !(await requireResourceAccess(
              appRequest,
              reply,
              database,
              connectionId,
              params.data.serviceId,
              true,
            ))
          )
            return;
        } else if (
          !(await requireConnectionAccess(appRequest, reply, database, connectionId, true))
        )
          return;
        const { serviceId } = params.data;
        try {
          const item = await serviceManagementRequest(
            database,
            config,
            connectionId,
            serviceId,
            route,
            {
              body: body.data,
              key: key.data,
            },
            undefined,
            target,
          );
          database
            .prepare(
              'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .run(
              randomUUID(),
              appRequest.sessionUser?.id ?? null,
              'management-' + route,
              target + ':' + serviceId,
              correlationId(request),
              new Date().toISOString(),
            );
          return reply
            .header('cache-control', 'no-store')
            .code(route.startsWith('validate') || route === 'revokeManagement' ? 200 : 202)
            .send({ connectionId, item });
        } catch (cause) {
          return remoteError(reply, request, cause);
        }
      });
    }
  }

  app.post(
    '/api/v2/service-instances/:serviceId/manage/revealEnvironmentSecret',
    async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const connectionId = connectionIdFromQuery(request);
      const params = domainServiceParamsSchema.safeParse(request.params);
      const body = environmentSecretRevealRequest.safeParse(request.body);
      if (!connectionId || !params.success || !body.success)
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'Indica un secreto válido para su revelación individual.',
          request,
        );
      if (
        !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
        !(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId))
      )
        return;
      try {
        const item = await revealServiceEnvironmentSecret(
          database,
          config,
          connectionId,
          params.data.serviceId,
          body.data.name,
        );
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            'environment-secret-reveal',
            'service:' + params.data.serviceId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply.header('cache-control', 'no-store').send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    },
  );

  for (const target of ['service', 'instance'] as const) {
    const resourcePath =
      '/api/v2/' +
      (target === 'service' ? 'service-instances' : 'instances') +
      '/:serviceId/manage/revealProjectVariable';
    app.post(resourcePath, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const params = domainServiceParamsSchema.safeParse(request.params);
      const command = projectVariableRevealRequest.safeParse(request.body);
      const connectionId = connectionIdFromQuery(request);
      if (!params.success || !command.success || !connectionId)
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'Indica un proyecto y una variable válidos.',
          request,
        );
      if (target === 'instance') {
        if (
          !(await requireResourceAccess(
            appRequest,
            reply,
            database,
            connectionId,
            params.data.serviceId,
            true,
          ))
        )
          return;
      } else if (
        !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
        !(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId))
      )
        return;
      try {
        const item = await revealDockerProjectVariable(
          database,
          config,
          connectionId,
          params.data.serviceId,
          command.data,
          target,
        );
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            'docker-project-variable-reveal',
            target + ':' + params.data.serviceId + '/project:' + command.data.project,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply
          .header('cache-control', 'no-store, max-age=0')
          .header('pragma', 'no-cache')
          .header('expires', '0')
          .send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  for (const target of ['service', 'instance'] as const) {
    const resourcePath =
      '/api/v2/' +
      (target === 'service' ? 'service-instances' : 'instances') +
      '/:serviceId/manage/projectDefinition';
    app.post(resourcePath, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const params = domainServiceParamsSchema.safeParse(request.params);
      const command = projectDefinitionRequest.safeParse(request.body);
      const connectionId = connectionIdFromQuery(request);
      if (!params.success || !command.success || !connectionId)
        return error(reply, 400, 'INVALID_REQUEST', 'Indica un proyecto válido.', request);
      if (target === 'instance') {
        if (
          !(await requireResourceAccess(
            appRequest,
            reply,
            database,
            connectionId,
            params.data.serviceId,
            true,
          ))
        )
          return;
      } else if (
        !(await requireConnectionAccess(appRequest, reply, database, connectionId, true)) ||
        !(await requireServiceAccess(appRequest, reply, connectionId, params.data.serviceId))
      )
        return;
      try {
        const item = await readDockerProjectDefinition(
          database,
          config,
          connectionId,
          params.data.serviceId,
          command.data,
          target,
        );
        if (!command.data.history) {
          database
            .prepare(
              'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .run(
              randomUUID(),
              appRequest.sessionUser?.id ?? null,
              'docker-project-definition-read',
              target + ':' + params.data.serviceId + '/project:' + command.data.project,
              correlationId(request),
              new Date().toISOString(),
            );
        }
        return reply
          .header('cache-control', 'no-store, max-age=0')
          .header('pragma', 'no-cache')
          .header('expires', '0')
          .send({ connectionId, item });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  app.get('/api/v2/service-jobs/:jobId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const { jobId } = request.params as { jobId: string };
      const item = await getServiceResource(database, config, connectionId, 'service-jobs', jobId);
      if (
        appRequest.sessionUser?.role !== 'Administrador' &&
        !(await requireServiceAccess(appRequest, reply, connectionId, String(item.service_id)))
      )
        return;
      return reply.send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/service-workers', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const result = await listServiceWorkers(database, config, connectionId);
      const workers = filterWorkersForUser(database, appRequest, connectionId, result.workers);
      return reply.send({
        connectionId,
        items: workers,
        available: true,
        source: 'workers',
        max_concurrent: result.max_concurrent,
        observability: {},
        evidence: publishedEvidence(workers.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/service-instances/:serviceId/provisioning', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const { serviceId } = request.params as { serviceId: string };
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      return reply.send({
        connectionId,
        item: await getServiceProvisioning(database, config, connectionId, serviceId),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  const ownerDelegationsPath = '/api/v2/service-instances/:serviceId/delegations';
  const ownerGrantPath = ownerDelegationsPath + '/:grantId';
  const ownerOfferRequestSchema = z
    .object({ offer: ownerActionOfferSchema, confirm: z.literal(true) })
    .strict();

  app.get(ownerDelegationsPath, async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const params = domainServiceParamsSchema.safeParse(request.params);
    if (!query.success || !params.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Indica una conexión y un servicio válidos.',
        request,
      );
    const { connectionId } = query.data;
    const { serviceId } = params.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      const item = await serviceDelegations(database, config, connectionId, serviceId);
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post(ownerDelegationsPath, async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const params = domainServiceParamsSchema.safeParse(request.params);
    const body = ownerOfferRequestSchema.safeParse(request.body);
    if (!query.success || !params.success || !body.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La autorización no cumple el formato esperado.',
        request,
      );
    const { connectionId } = query.data;
    const { serviceId } = params.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    try {
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      const result = await createOwnerDelegation(
        database,
        config,
        connectionId,
        serviceId,
        body.data.offer,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'offer-owner-delegation',
          'service:' + serviceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply
        .header('cache-control', 'no-store')
        .header('pragma', 'no-cache')
        .code(result.status)
        .send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.delete(ownerGrantPath, async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const params = z
      .object({ serviceId: z.string().uuid(), grantId: z.string().uuid() })
      .strict()
      .safeParse(request.params);
    if (
      !query.success ||
      !params.success ||
      !domainConfirmationSchema.safeParse(request.body).success
    )
      return error(
        reply,
        400,
        'CONFIRMATION_REQUIRED',
        'Confirma la revocación de la autorización.',
        request,
      );
    const { connectionId } = query.data;
    const { serviceId, grantId } = params.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    try {
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      const result = await revokeOwnerDelegation(
        database,
        config,
        connectionId,
        serviceId,
        grantId,
      );
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'revoke-owner-delegation',
          'service:' + serviceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.header('cache-control', 'no-store').send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  const serviceDomainsPath = '/api/v2/service-instances/:serviceId/domains';
  const domainPath = serviceDomainsPath + '/:domainId';
  const domainGrantPath = domainPath + '/delegations/:grantId';

  app.get('/api/v2/domains/availability', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = domainAvailabilityQuerySchema.safeParse(request.query);
    if (!query.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Indica una conexión y un subdominio válidos.',
        request,
      );
    const { connectionId, subdomain } = query.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const item = await domainAvailability(database, config, connectionId, subdomain);
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get(serviceDomainsPath, async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const parameters = domainServiceParamsSchema.safeParse(request.params);
    if (!query.success || !parameters.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Indica una conexión y un servicio válidos.',
        request,
      );
    const { connectionId } = query.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      if (!(await requireServiceAccess(appRequest, reply, connectionId, parameters.data.serviceId)))
        return;
      const item = await serviceDomains(database, config, connectionId, parameters.data.serviceId);
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/service-instances/:serviceId/tls-ca', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const params = domainServiceParamsSchema.safeParse(request.params);
    if (!query.success || !params.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Indica una conexión y un servicio válidos.',
        request,
      );
    const { connectionId } = query.data;
    const { serviceId } = params.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      const item = await getServicePilotCa(database, config, connectionId, serviceId);
      return reply.header('cache-control', 'no-store').send({ connectionId, item });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get(domainPath + '/delegations', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = connectionResourceQuerySchema.strict().safeParse(request.query);
    const parameters = domainResourceParamsSchema.safeParse(request.params);
    if (!query.success || !parameters.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Indica una conexión y un dominio válidos.',
        request,
      );
    const { connectionId } = query.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const { serviceId, domainId } = parameters.data;
      if (!(await requireServiceAccess(appRequest, reply, connectionId, serviceId))) return;
      const items = await domainGrants(database, config, connectionId, serviceId, domainId);
      return reply.header('cache-control', 'no-store').send({ connectionId, items });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  type DomainIntent = Parameters<typeof mutateDomain>[4];
  function domainMutationHandler(
    parse: (request: FastifyRequest) => { serviceId: string; input: DomainIntent } | undefined,
  ) {
    return async (request: FastifyRequest, reply: FastifyReply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const query = connectionResourceQuerySchema.strict().safeParse(request.query);
      const parsed = parse(request);
      if (!query.success || !parsed)
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'La acción de dominio no cumple el contrato.',
          request,
        );
      const { connectionId } = query.data;
      if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
      try {
        const { serviceId, input } = parsed;
        const result = await mutateDomain(database, config, connectionId, serviceId, input);
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            input.action + '-domain',
            'service:' + serviceId + ('domainId' in input ? ':domain:' + input.domainId : ''),
            correlationId(request),
            new Date().toISOString(),
          );
        return reply.header('cache-control', 'no-store').code(result.status).send(result);
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    };
  }

  app.post(
    serviceDomainsPath,
    domainMutationHandler((request) => {
      const parameters = domainServiceParamsSchema.safeParse(request.params);
      const body = domainAttachSchema.safeParse(request.body);
      if (parameters.success && body.success)
        return { ...parameters.data, input: { action: 'attach', domain: body.data.domain } };
    }),
  );
  for (const operation of domainVerificationActions) {
    app.post(
      domainPath + '/' + operation,
      domainMutationHandler((request) => {
        const parameters = domainResourceParamsSchema.safeParse(request.params);
        if (parameters.success && domainEmptyBodySchema.safeParse(request.body).success) {
          const { serviceId, domainId } = parameters.data;
          return { serviceId, input: { action: 'verify', domainId, operation } };
        }
      }),
    );
  }
  app.post(
    domainPath + '/delegations',
    domainMutationHandler((request) => {
      const parameters = domainResourceParamsSchema.safeParse(request.params);
      const body = domainDelegationOfferSchema.safeParse(request.body);
      if (parameters.success && body.success) {
        const { serviceId, domainId } = parameters.data;
        return { serviceId, input: { action: 'offer', domainId, offer: body.data } };
      }
    }),
  );
  app.delete(
    domainPath,
    domainMutationHandler((request) => {
      const parameters = domainResourceParamsSchema.safeParse(request.params);
      if (parameters.success && domainConfirmationSchema.safeParse(request.body).success) {
        const { serviceId, domainId } = parameters.data;
        return { serviceId, input: { action: 'detach', domainId } };
      }
    }),
  );
  app.delete(
    domainGrantPath,
    domainMutationHandler((request) => {
      const parameters = domainGrantParamsSchema.safeParse(request.params);
      if (parameters.success && domainConfirmationSchema.safeParse(request.body).success) {
        const { serviceId, domainId, grantId } = parameters.data;
        return { serviceId, input: { action: 'revoke', domainId, grantId } };
      }
    }),
  );

  app.post(
    domainGrantPath + '/reconcile',
    domainMutationHandler((request) => {
      const params = domainGrantParamsSchema.safeParse(request.params);
      if (params.success && domainConfirmationSchema.safeParse(request.body).success) {
        const { serviceId, domainId, grantId } = params.data;
        return { serviceId, input: { action: 'reconcileGrant', domainId, grantId } };
      }
    }),
  );

  app.get('/api/v2/service-instances/:serviceId/subscription', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    try {
      const { serviceId } = request.params as { serviceId: string };
      reply.header('Cache-Control', 'no-store');
      return { item: await getSubscriptionChallenge(database, config, connectionId, serviceId) };
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/service-instances/:serviceId/subscription/restart', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    try {
      const { serviceId } = request.params as { serviceId: string };
      const result = await restartSubscription(database, config, connectionId, serviceId);
      await database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'restart-subscription',
          'service:' + serviceId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.code(202).send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const action of ['connections', 'reauthenticate'] as const) {
    app.post('/api/v2/service-instances/:serviceId/' + action, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const connectionId = connectionIdFromQuery(request);
      if (!connectionId)
        return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
      if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
      const connections =
        action === 'connections' ? agentConnectionsSchema.safeParse(request.body) : null;
      const reauthentication =
        action === 'reauthenticate' ? agentReauthenticationSchema.safeParse(request.body) : null;
      try {
        const { serviceId } = request.params as { serviceId: string };
        const input = connections?.success
          ? { action: 'connections' as const, input: connections.data }
          : reauthentication?.success
            ? { action: 'reauthenticate' as const, input: reauthentication.data }
            : null;
        if (!input)
          return error(
            reply,
            400,
            'INVALID_REQUEST',
            'La acción de agente no cumple el contrato.',
            request,
          );
        const result = await configureAgent(database, config, connectionId, serviceId, input);
        await database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            action + '-agent',
            'service:' + serviceId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply.code(result.status === 202 ? 202 : 200).send(result);
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  app.post('/api/v2/service-instances', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const parsed = serviceCreateRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La intención de servicio no cumple el contrato.',
        request,
      );
    const { connectionId, testCampaignRunId, ...input } = parsed.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    if (testCampaignRunId && !hasAcceptedTestCampaign(database, connectionId, testCampaignRunId))
      return error(
        reply,
        409,
        'TEST_CAMPAIGN_UNCONFIRMED',
        'Confirma la campaña en Administración avanzada antes de asociar el servicio.',
        request,
      );
    const idempotencyHeader = request.headers['idempotency-key'];
    if (
      idempotencyHeader !== undefined &&
      (typeof idempotencyHeader !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(idempotencyHeader))
    )
      return error(
        reply,
        400,
        'INVALID_IDEMPOTENCY_KEY',
        'La clave de idempotencia debe ser un UUID.',
        request,
      );
    try {
      const result = await createServiceInstance(
        database,
        config,
        connectionId,
        input,
        idempotencyHeader,
        testCampaignRunId,
      );
      await database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'provision-service',
          'connection:' + connectionId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.code(result.status === 202 ? 202 : 200).send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const action of ['retry', 'cancel'] as const) {
    app.post('/api/v2/service-jobs/:jobId/' + action, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const parsed = serviceRecoveryRequestSchema.safeParse({
        ...((request.body as object) ?? {}),
        ...((request.query as object) ?? {}),
      });
      if (!parsed.success)
        return error(
          reply,
          400,
          'INVALID_REQUEST',
          'La recuperación no cumple el contrato.',
          request,
        );
      if (
        !(await requireConnectionAccess(
          appRequest,
          reply,
          database,
          parsed.data.connectionId,
          true,
        ))
      )
        return;
      try {
        const { jobId } = request.params as { jobId: string };
        const result = await mutateServiceJob(
          database,
          config,
          parsed.data.connectionId,
          jobId,
          action,
          parsed.data.previous_execution_stopped,
        );
        await database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            action + '-service-job',
            'job:' + jobId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply.code(result.status === 202 ? 202 : 200).send(result);
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  for (const action of ['deliver', 'delete'] as const) {
    const method = action === 'delete' ? app.delete.bind(app) : app.post.bind(app);
    method(
      '/api/v2/service-instances/:serviceId' + (action === 'deliver' ? '/deliver' : ''),
      async (request, reply) => {
        const appRequest = request as AppRequest;
        await requireSession(appRequest, reply, database);
        if (reply.sent) return;
        if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database))
          return error(
            reply,
            403,
            'CSRF_REJECTED',
            'La protección CSRF rechazó la solicitud.',
            request,
          );
        await requireAdministrator(appRequest, reply, database);
        if (reply.sent) return;
        const connectionId = connectionIdFromQuery(request);
        if (!connectionId)
          return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
        if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true)))
          return;
        const params = domainServiceParamsSchema.safeParse(request.params);
        if (!params.success)
          return error(
            reply,
            400,
            'INVALID_SERVICE',
            'El identificador del servicio no es válido.',
            request,
          );
        const idempotencyKey =
          action === 'deliver' ? z.uuid().safeParse(request.headers['idempotency-key']) : null;
        const receipt = request.headers['x-iacp-credential-receipt'];
        if (
          action === 'deliver' &&
          (!idempotencyKey?.success || typeof receipt !== 'string' || receipt.length > 128)
        )
          return error(
            reply,
            400,
            'CREDENTIAL_RECEIPT_REQUIRED',
            'La entrega requiere el recibo de credenciales emitido por la plataforma y una clave idempotente.',
            request,
          );
        if (action === 'delete' && !instanceDeleteRequestSchema.safeParse(request.body).success)
          return error(
            reply,
            400,
            'CONFIRMATION_REQUIRED',
            'Confirma la eliminación del servicio.',
            request,
          );
        try {
          const result = await mutateServiceInstance(
            database,
            config,
            connectionId,
            params.data.serviceId,
            action,
            idempotencyKey?.success ? idempotencyKey.data : undefined,
            typeof receipt === 'string' ? receipt : undefined,
          );
          await database
            .prepare(
              'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .run(
              randomUUID(),
              appRequest.sessionUser?.id ?? null,
              action + '-service-instance',
              'service:' + params.data.serviceId,
              correlationId(request),
              new Date().toISOString(),
            );
          return reply
            .header('cache-control', 'no-store')
            .code(result.status === 202 ? 202 : 200)
            .send(result);
        } catch (cause) {
          return remoteError(reply, request, cause);
        }
      },
    );
  }

  app.get('/api/v2/instances', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const result = await listInstances(
        database,
        config,
        connectionId,
        upstreamQuery(request),
        includeNetworkFromQuery(request),
      );
      claimProvisionedResources(database, connectionId, result.items);
      const items = filterRemoteItemsForUser(
        database,
        appRequest,
        connectionId,
        filterInstancesForView(request, result.items),
      );
      return reply.send({
        connectionId,
        items,
        page: pageForUser(appRequest, result.page),
        evidence: publishedEvidence(items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/provisioning', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent || !appRequest.sessionUser) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    const intents = listActionIntents(database, {
      connectionId,
      actorId: appRequest.sessionUser.role === 'Administrador' ? null : appRequest.sessionUser.id,
    });
    const items = await Promise.all(
      intents.map(async (intent) => {
        let remoteStatus = intent.remoteStatus;
        let instanceId = intent.instanceId;
        let operationId = intent.operationId;
        let evidence: 'local-intent' | 'published' = remoteStatus ? 'published' : 'local-intent';
        try {
          const remote = operationId
            ? await getOperation(database, config, connectionId, operationId)
            : instanceId
              ? await getInstance(database, config, connectionId, instanceId)
              : null;
          if (remote) {
            const identifiers = extractRemoteIdentifiers(remote, { rootIdAsInstance: false });
            instanceId = identifiers.instanceId ?? instanceId;
            operationId = identifiers.operationId ?? operationId;
            const value = remote as Record<string, unknown>;
            remoteStatus =
              typeof (value.normalized_status ?? value.status) === 'string'
                ? String(value.normalized_status ?? value.status)
                : remoteStatus;
            if (remoteStatus) evidence = 'published';
            updateActionIntentEvidence(database, intent.id, {
              instanceId,
              operationId,
              remoteStatus,
            });
          }
        } catch {
          // A local intent remains useful when IACP has not exposed its
          // operation/instance yet. Do not manufacture a remote status.
        }
        return {
          ...intent,
          instanceId,
          operationId,
          remoteStatus,
          status: remoteStatus ?? intent.status,
          evidence,
        };
      }),
    );
    const hasPublished = items.some((item) => item.evidence === 'published');
    return reply.send({
      connectionId,
      items,
      evidence: publishedEvidence(
        items.length,
        hasPublished ? 'published' : 'local-intent',
        hasPublished ? null : 'Solicitud local registrada; aún no hay su estado.',
      ),
    });
  });

  app.get('/api/v2/instances/:instanceId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    const { instanceId } = request.params as { instanceId: string };
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId)))
      return;
    try {
      return reply.send({
        connectionId,
        item: await getInstance(database, config, connectionId, instanceId),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/test-campaigns', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    const items = listTestCampaignTracks(database, connectionId);
    return reply.send({
      connectionId,
      items,
      evidence: {
        source: 'local-intent',
        available: true,
        count: items.length,
        reason:
          'Registro local de campañas enviadas desde IACoC; La plataforma no ofrece una ruta de colección.',
      },
    });
  });

  app.get('/api/v2/test-campaigns/:runId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    const parsedRunId = testCampaignRunIdSchema.safeParse(
      (request.params as { runId: string }).runId,
    );
    if (!parsedRunId.success)
      return error(
        reply,
        400,
        'INVALID_RUN_ID',
        'El run_id no cumple el formato esperado.',
        request,
      );
    try {
      const result = await getTestCampaign(database, config, connectionId, parsedRunId.data);
      const tracked = updateTestCampaignTrack(database, {
        connectionId,
        runId: parsedRunId.data,
        submissionStatus: 'accepted',
      });
      return reply.send({ connectionId, ...result, tracking: tracked });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/test-campaigns', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const parsed = createTestCampaignRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La campaña de prueba no cumple el formato esperado.',
        request,
      );
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    let tracked;
    try {
      tracked = recordTestCampaignIntent(database, {
        connectionId,
        runId: parsed.data.run_id,
        actorId: appRequest.sessionUser?.id ?? '',
      });
    } catch (cause) {
      if (cause instanceof TestCampaignAlreadyTrackedError)
        return error(reply, 409, 'CAMPAIGN_ALREADY_TRACKED', cause.message, request);
      return remoteError(reply, request, cause);
    }
    recordTestCampaignAudit(
      database,
      request,
      appRequest.sessionUser?.id ?? null,
      'create-test-campaign-intent',
      connectionId,
      parsed.data.run_id,
    );
    try {
      const result = await createTestCampaign(database, config, connectionId, parsed.data);
      tracked =
        updateTestCampaignTrack(database, {
          connectionId,
          runId: parsed.data.run_id,
          submissionStatus: 'accepted',
        }) ?? tracked;
      recordTestCampaignAudit(
        database,
        request,
        appRequest.sessionUser?.id ?? null,
        'create-test-campaign-accepted',
        connectionId,
        parsed.data.run_id,
      );
      return reply.code(result.status).send({ ...result, tracking: tracked });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/test-campaigns/:runId/heartbeat', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    const parsedRunId = testCampaignRunIdSchema.safeParse(
      (request.params as { runId: string }).runId,
    );
    if (!parsedRunId.success)
      return error(
        reply,
        400,
        'INVALID_RUN_ID',
        'El run_id no cumple el formato esperado.',
        request,
      );
    const tracked = getTestCampaignTrack(database, connectionId, parsedRunId.data);
    if (!tracked || tracked.submissionStatus !== 'accepted')
      return error(
        reply,
        409,
        'TEST_CAMPAIGN_UNCONFIRMED',
        'Lee primero una campaña confirmada desde este conector.',
        request,
      );
    try {
      const result = await heartbeatTestCampaign(database, config, connectionId, parsedRunId.data);
      const updated = updateTestCampaignTrack(database, {
        connectionId,
        runId: parsedRunId.data,
        lastAction: 'heartbeat',
      });
      recordTestCampaignAudit(
        database,
        request,
        appRequest.sessionUser?.id ?? null,
        'heartbeat-test-campaign',
        connectionId,
        parsedRunId.data,
      );
      return reply.send({ connectionId, ...result, tracking: updated });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/test-campaigns/:runId/finish', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    const parsedRunId = testCampaignRunIdSchema.safeParse(
      (request.params as { runId: string }).runId,
    );
    if (!parsedRunId.success)
      return error(
        reply,
        400,
        'INVALID_RUN_ID',
        'El run_id no cumple el formato esperado.',
        request,
      );
    const parsedBody = finishTestCampaignRequestSchema.safeParse(request.body);
    if (!parsedBody.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'El resultado final no cumple el formato esperado.',
        request,
      );
    const tracked = getTestCampaignTrack(database, connectionId, parsedRunId.data);
    if (!tracked || tracked.submissionStatus !== 'accepted')
      return error(
        reply,
        409,
        'TEST_CAMPAIGN_UNCONFIRMED',
        'Lee primero una campaña confirmada desde este conector.',
        request,
      );
    try {
      const result = await finishTestCampaign(
        database,
        config,
        connectionId,
        parsedRunId.data,
        parsedBody.data,
      );
      const updated = updateTestCampaignTrack(database, {
        connectionId,
        runId: parsedRunId.data,
        lastAction: 'finish',
      });
      recordTestCampaignAudit(
        database,
        request,
        appRequest.sessionUser?.id ?? null,
        'finish-test-campaign',
        connectionId,
        parsedRunId.data,
      );
      return reply.send({ connectionId, ...result, tracking: updated });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.post('/api/v2/instances', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const parsed = instanceProvisionRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'La intención técnica no cumple el contrato.',
        request,
      );
    const requestIdempotencyKey = request.headers['idempotency-key'];
    if (
      requestIdempotencyKey !== undefined &&
      (typeof requestIdempotencyKey !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestIdempotencyKey))
    )
      return error(
        reply,
        400,
        'INVALID_IDEMPOTENCY_KEY',
        'La clave de idempotencia debe ser un UUID.',
        request,
      );
    if (
      !(await requireConnectionAccess(appRequest, reply, database, parsed.data.connectionId, true))
    )
      return;
    if (
      parsed.data.testCampaignRunId &&
      !hasAcceptedTestCampaign(database, parsed.data.connectionId, parsed.data.testCampaignRunId)
    )
      return error(
        reply,
        409,
        'TEST_CAMPAIGN_UNCONFIRMED',
        'La campaña debe haberse creado o confirmado desde este conector antes de asociar una instancia.',
        request,
      );
    try {
      const result = await provisionInstance(database, config, {
        ...parsed.data,
        ...(typeof requestIdempotencyKey === 'string'
          ? { idempotencyKey: requestIdempotencyKey }
          : {}),
      });
      invalidateConnectionHistory(parsed.data.connectionId);
      const { instanceId: acceptedInstanceId, operationId: acceptedOperationId } =
        extractRemoteIdentifiers(result.result, { rootIdAsInstance: false });
      if (appRequest.sessionUser) {
        recordActionIntent(database, {
          actorId: appRequest.sessionUser.id,
          connectionId: parsed.data.connectionId,
          requestedName: parsed.data.name,
          instanceId: acceptedInstanceId,
          action: 'provision',
          idempotencyKey: result.idempotencyKey,
          operationId: acceptedOperationId,
        });
        if (acceptedInstanceId) {
          assignNewResource(
            database,
            parsed.data.connectionId,
            acceptedInstanceId,
            appRequest.sessionUser.id,
          );
        }
      }
      await database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'provision-instance',
          'connection:' + parsed.data.connectionId,
          correlationId(request),
          new Date().toISOString(),
        );
      return reply.code(result.status === 202 ? 202 : 200).send({
        ...result,
        tracking: {
          requestedName: parsed.data.name,
          instanceId: acceptedInstanceId,
          operationId: acceptedOperationId,
        },
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const [resource, read] of [
    ['power', getInstancePower],
    ['network', getInstanceNetwork],
  ] as const) {
    app.get('/api/v2/instances/:instanceId/' + resource, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      const connectionId = connectionIdFromQuery(request);
      if (!connectionId)
        return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
      const { instanceId } = request.params as { instanceId: string };
      if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId)))
        return;
      try {
        return reply.send({
          connectionId,
          item: await read(database, config, connectionId, instanceId),
        });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  for (const action of ['start', 'shutdown', 'reboot', 'reconcile', 'dns-reconcile'] as const) {
    const suffix =
      action === 'reconcile'
        ? action
        : action === 'dns-reconcile'
          ? 'dns/reconcile'
          : 'power/' + action;
    app.post('/api/v2/instances/:instanceId/' + suffix, async (request, reply) => {
      const appRequest = request as AppRequest;
      await requireSession(appRequest, reply, database);
      if (reply.sent) return;
      if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
        return error(
          reply,
          403,
          'CSRF_REJECTED',
          'La protección CSRF rechazó la solicitud.',
          request,
        );
      }
      await requireAdministrator(appRequest, reply, database);
      if (reply.sent) return;
      const connectionId = connectionIdFromQuery(request);
      if (!connectionId)
        return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
      const { instanceId } = request.params as { instanceId: string };
      if (
        !(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true))
      )
        return;
      try {
        const result =
          action === 'dns-reconcile'
            ? await reconcileInstanceDns(database, config, connectionId, instanceId)
            : action === 'reconcile'
              ? await reconcileInstance(database, config, connectionId, instanceId)
              : await changeInstancePower(database, config, connectionId, instanceId, action);
        invalidateConnectionHistory(connectionId);
        database
          .prepare(
            'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          )
          .run(
            randomUUID(),
            appRequest.sessionUser?.id ?? null,
            suffix.replace('/', '-'),
            'instance:' + instanceId,
            correlationId(request),
            new Date().toISOString(),
          );
        return reply.code(result.status === 202 ? 202 : 200).send(result);
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  app.delete('/api/v2/instances/:instanceId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (!originIsAllowed(request, config) || !requireCsrf(appRequest, database)) {
      return error(
        reply,
        403,
        'CSRF_REJECTED',
        'La protección CSRF rechazó la solicitud.',
        request,
      );
    }
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    const instanceId = String((request.params as { instanceId: string }).instanceId);
    if (!(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId, true)))
      return;
    const parsed = instanceDeleteRequestSchema.safeParse(request.body);
    const key = z.uuid().optional().safeParse(request.headers['idempotency-key']);
    if (!parsed.success || !key.success)
      return error(reply, 400, 'INVALID_REQUEST', 'La eliminación no cumple el contrato.', request);
    try {
      const current = await getInstance(database, config, connectionId, instanceId);
      if (!isIacpCleanupCandidate(current)) {
        const power = await getInstancePower(database, config, connectionId, instanceId);
        if (power.power_state !== 'stopped') {
          return error(
            reply,
            409,
            'INSTANCE_NOT_STOPPED',
            'La instancia debe estar confirmada como apagada antes de eliminarla.',
            request,
          );
        }
      }
      const result = await deleteInstance(database, config, {
        connectionId,
        instanceId,
        idempotencyKey: key.data,
      });
      database
        .prepare(
          'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(
          randomUUID(),
          appRequest.sessionUser?.id ?? null,
          'delete-instance',
          'instance:' + instanceId,
          correlationId(request),
          new Date().toISOString(),
        );
      invalidateConnectionHistory(connectionId);
      return reply.code(result.status === 202 ? 202 : 200).send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/operations', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const result = await listOperationsPage(
        database,
        config,
        connectionId,
        upstreamQuery(request),
      );
      claimProvisionedResources(database, connectionId, result.items);
      const items = filterRemoteItemsForUser(database, appRequest, connectionId, result.items);
      return reply.send({
        connectionId,
        items,
        page: pageForUser(appRequest, result.page),
        evidence: publishedEvidence(items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/operations/:operationId', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const item = await getOperation(
        database,
        config,
        connectionId,
        String((request.params as { operationId: string }).operationId),
      );
      const instanceId = instanceIdFromItem(item);
      if (appRequest.sessionUser?.role !== 'Administrador') {
        if (
          !instanceId ||
          !(await requireResourceAccess(appRequest, reply, database, connectionId, instanceId))
        )
          return;
      }
      return reply.send({
        connectionId,
        item,
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/events/stream', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    if (request.headers.origin && request.headers.origin !== config.publicOrigin)
      return error(
        reply,
        403,
        'ORIGIN_REJECTED',
        'El origen de la solicitud no está permitido.',
        request,
      );
    const query = z
      .object({
        connectionId: z.uuid(),
        after: z.string().max(40).optional(),
        seconds: z.coerce.number().int().min(1).max(300).default(120),
      })
      .strict()
      .safeParse(request.query);
    const lastEventHeader = request.headers['last-event-id'];
    if (!query.success || (lastEventHeader !== undefined && typeof lastEventHeader !== 'string'))
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'El cursor del flujo de eventos es inválido.',
        request,
      );
    const { connectionId, after, seconds } = query.data;
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;

    const abort = new AbortController();
    let destroyRemote: (() => Promise<void>) | undefined;
    let readable: Readable | undefined;
    let closed = false;
    const closeStream = () => {
      if (closed) return;
      closed = true;
      abort.abort();
      readable?.destroy();
      void destroyRemote?.();
    };
    try {
      const upstream = await openEventStream(database, config, connectionId, {
        after,
        lastEventId: typeof lastEventHeader === 'string' ? lastEventHeader : undefined,
        seconds,
        signal: abort.signal,
      });
      destroyRemote = upstream.destroy;
      if (!upstream.response.body)
        throw new Error('La plataforma no abrió el cuerpo del flujo de eventos.');
      readable = Readable.fromWeb(upstream.response.body as WebReadableStream<Uint8Array>);
      reply.hijack();
      reply.raw.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        'x-accel-buffering': 'no',
        connection: 'keep-alive',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'same-origin',
      });
      reply.raw.once('close', closeStream);
      readable.once('error', closeStream);
      readable.pipe(reply.raw);
    } catch (cause) {
      closeStream();
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/events/head', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = z.object({ connectionId: z.uuid() }).strict().safeParse(request.query);
    if (!query.success)
      return error(reply, 400, 'INVALID_REQUEST', 'Debe indicar una conexión válida.', request);
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!(await requireConnectionAccess(appRequest, reply, database, query.data.connectionId)))
      return;
    try {
      const result = await getEventFeedHead(database, config, query.data.connectionId);
      return reply.header('cache-control', 'no-store').send({
        connectionId: query.data.connectionId,
        ...result,
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/events/feed', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const query = z
      .object({
        connectionId: z.uuid(),
        after: z.string().max(40).optional(),
        limit: z.coerce.number().int().min(1).max(200).default(100),
      })
      .strict()
      .safeParse(request.query);
    if (!query.success)
      return error(
        reply,
        400,
        'INVALID_REQUEST',
        'Los parámetros del feed no son válidos.',
        request,
      );
    await requireAdministrator(appRequest, reply, database);
    if (reply.sent) return;
    if (!(await requireConnectionAccess(appRequest, reply, database, query.data.connectionId)))
      return;
    try {
      const result = await listEventFeed(database, config, query.data.connectionId, {
        after: query.data.after,
        limit: query.data.limit,
      });
      return reply.header('cache-control', 'no-store').send({
        connectionId: query.data.connectionId,
        ...result,
        evidence: publishedEvidence(result.items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/events', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const query = request.query as Record<string, unknown>;
      // Historial ordenado (sort/refresh) o página por cursor de IACP.
      const ordered = query.sort !== undefined || query.refresh !== undefined;
      if (ordered && query.operation_id === undefined && query.after === undefined) {
        const history = await listEvents(
          database,
          config,
          connectionId,
          localHistoryQuery(request),
        );
        const items = filterRemoteItemsForUser(database, appRequest, connectionId, history);
        const limit = Number(query.limit) || 100;
        const offset = Number(query.offset) || 0;
        return reply.send({
          connectionId,
          items,
          page: {
            total: null,
            limit,
            offset,
            nextOffset: history.length >= limit ? offset + limit : null,
          },
          evidence: publishedEvidence(items.length),
        });
      }
      const result = await listEventsPage(database, config, connectionId, upstreamQuery(request));
      const items = filterRemoteItemsForUser(database, appRequest, connectionId, result.items);
      return reply.send({
        connectionId,
        items,
        page: pageForUser(appRequest, result.page),
        evidence: publishedEvidence(items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/observability', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      return reply.send({
        connectionId,
        item: observabilityForUser(
          appRequest,
          await getObservability(database, config, connectionId),
        ),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/workers', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const workers = await listWorkers(database, config, connectionId);
      const visibleWorkers = filterWorkersForUser(
        database,
        appRequest,
        connectionId,
        workers.items,
      );
      const evidenceSource = workers.source === 'not-published' ? 'not-published' : 'published';
      return reply.send({
        connectionId,
        ...workers,
        items: visibleWorkers,
        observability: observabilityForUser(appRequest, workers.observability),
        evidence: publishedEvidence(
          visibleWorkers.length,
          evidenceSource,
          workers.source === 'not-published'
            ? 'Esta fuente no publica workers individuales ni observabilidad de workers.'
            : null,
        ),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/incidents', async (request, reply) => {
    const appRequest = request as AppRequest;
    await requireSession(appRequest, reply, database);
    if (reply.sent) return;
    const connectionId = connectionIdFromQuery(request);
    if (!connectionId)
      return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId))) return;
    try {
      const remoteItems = await listIncidents(
        database,
        config,
        connectionId,
        localHistoryQuery(request),
      );
      const assignments =
        appRequest.sessionUser?.role === 'Administrador'
          ? null
          : new Set(
              listResourceAssignments(database, appRequest.sessionUser?.id)
                .filter((grant) => grant.connectionId === connectionId && grant.canRead)
                .map((grant) => grant.instanceId),
            );
      const visibleIncidents = remoteItems.filter((incident) => {
        if (assignments === null) return true;
        const item = incident.item as Record<string, unknown>;
        const instanceId = instanceIdFromItem(item);
        return Boolean(instanceId && assignments.has(instanceId));
      });
      const query = request.query as Record<string, unknown>;
      const requestedLimit = Number(query.limit ?? 100);
      const requestedOffset = Number(query.offset ?? 0);
      const limit = Number.isFinite(requestedLimit)
        ? Math.max(1, Math.min(100, Math.floor(requestedLimit)))
        : 100;
      const offset = Number.isFinite(requestedOffset)
        ? Math.max(0, Math.floor(requestedOffset))
        : 0;
      const recentCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const recentIncidents = visibleIncidents.filter((incident) => {
        const item = incident.item as Record<string, unknown>;
        const status = publishedIncidentStatus(item);
        if (incident.source === 'instance' || status === 'uncertain' || status === 'stale') {
          return true;
        }
        const dateValue =
          item.occurred_at ??
          item.updated_at ??
          item.finished_at ??
          item.created_at ??
          item.observed_at;
        const timestamp = typeof dateValue === 'string' ? Date.parse(dateValue) : Number.NaN;
        return Number.isFinite(timestamp) && timestamp >= recentCutoff;
      });
      const periodItems = query.period === '7d' ? recentIncidents : visibleIncidents;
      const items = periodItems.slice(offset, offset + limit);
      const summary = visibleIncidents.reduce(
        (result, incident) => {
          const item = incident.item as Record<string, unknown>;
          const status = publishedIncidentStatus(item);
          const dateValue =
            item.occurred_at ??
            item.updated_at ??
            item.finished_at ??
            item.created_at ??
            item.observed_at;
          const timestamp = typeof dateValue === 'string' ? Date.parse(dateValue) : Number.NaN;
          if (status === 'failed') result.failed += 1;
          if (status === 'uncertain') result.uncertain += 1;
          if (status === 'stale') result.stale += 1;
          if (status === 'uncertain' || status === 'stale') result.unresolved += 1;
          if (Number.isFinite(timestamp)) {
            if (timestamp >= recentCutoff) result.recent7d += 1;
          } else if (
            incident.source !== 'instance' &&
            status !== 'uncertain' &&
            status !== 'stale'
          ) {
            result.undated += 1;
          }
          if (incident.source === 'instance') result.failedInstances += 1;
          return result;
        },
        {
          failed: 0,
          uncertain: 0,
          stale: 0,
          recent7d: 0,
          unresolved: 0,
          undated: 0,
          failedInstances: 0,
        },
      );
      return reply.send({
        connectionId,
        source: 'published-inventory-operations-events',
        available: true,
        items,
        summary: {
          total: visibleIncidents.length,
          filteredTotal: periodItems.length,
          ...summary,
        },
        evidence: publishedEvidence(items.length, 'derived'),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  if (servesWeb) {
    app.setNotFoundHandler(async (request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/api/')) {
        const pathname = decodeURIComponent(new URL(request.url, 'http://iacoc.local').pathname);
        const candidate = resolve(webRoot, '.' + pathname);
        const relativeCandidate = relative(webRoot, candidate);
        if (relativeCandidate.startsWith('..') || relativeCandidate.includes('..' + '/')) {
          return error(reply, 400, 'INVALID_PATH', 'La ruta solicitada no es válida.', request);
        }
        const file =
          existsSync(candidate) && statSync(candidate).isFile()
            ? candidate
            : join(webRoot, 'index.html');
        const contentTypes: Record<string, string> = {
          '.css': 'text/css; charset=utf-8',
          '.html': 'text/html; charset=utf-8',
          '.ico': 'image/x-icon',
          '.js': 'text/javascript; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.png': 'image/png',
          '.svg': 'image/svg+xml',
          '.webp': 'image/webp',
          '.woff2': 'font/woff2',
        };
        return reply
          .type(contentTypes[extname(file)] ?? 'application/octet-stream')
          .send(readFileSync(file));
      }
      return error(reply, 404, 'NOT_FOUND', 'La ruta no existe.', request);
    });
  }

  return app;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const config = readServerConfig();
  const app = await createApp({ config });
  await app.listen({ host: config.host, port: config.port });
}
