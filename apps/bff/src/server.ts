import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import {
  activationRequestSchema,
  agentConnectionsSchema,
  agentReauthenticationSchema,
  connectionResourceQuerySchema,
  domainAttachSchema,
  domainAvailabilityQuerySchema,
  domainConfirmationSchema,
  domainDelegationOfferSchema,
  domainEmptyBodySchema,
  domainGrantParamsSchema,
  domainResourceParamsSchema,
  domainServiceParamsSchema,
  domainVerificationActions,
  type Capability,
  type Role,
  type Session as SessionContract,
  connectionCreateRequestSchema,
  connectionUpdateRequestSchema,
  instanceDeleteRequestSchema,
  instanceProvisionRequestSchema,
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
  updateConnection,
  validateConnection,
} from './connections';
import { openDatabase, type Database } from './db';
import { validateEndpoint, UpstreamPolicyError } from './upstream';
import {
  ApplicationProvisioningUnavailable,
  ConnectionUnavailableError,
  deleteInstance,
  createServiceInstance,
  domainAvailability,
  domainGrants,
  mutateDomain,
  serviceDomains,
  configureAgent,
  getServiceProvisioning,
  getServiceResource,
  getInstance,
  getOperation,
  getInstanceEvidence,
  isUpstreamResponseError,
  listEventsPage,
  listIncidents,
  listImages,
  listNetworkProfiles,
  listApplications,
  listServiceInstances,
  listServiceWorkers,
  listInstances,
  listOperationsPage,
  listPlans,
  listWorkers,
  getObservability,
  provisionInstance,
  changeInstancePower,
  mutateServiceJob,
  mutateServiceInstance,
} from './technical';

type AppRequest = FastifyRequest & {
  sessionUser?: ReturnType<typeof findSession>;
};

type AppOptions = {
  database?: Database;
  config?: ServerConfig;
};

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
  }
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
  return true;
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
      reason: 'No existe una conexión IACP seleccionada.',
    },
    {
      name: 'operations',
      available: false,
      source: 'not-published',
      reason: 'No existe una conexión IACP seleccionada.',
    },
    {
      name: 'events',
      available: false,
      source: 'not-published',
      reason: 'No existe una conexión IACP seleccionada.',
    },
    {
      name: 'provisioning',
      available: false,
      source: 'not-published',
      reason: 'La capacidad depende del OpenAPI y permisos publicados por IACP.',
    },
  ];
}

function publishedEvidence(
  count: number,
  source: 'published' | 'derived' | 'operation-history' | 'not-published' = 'published',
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
    const body = cause.body as { detail?: unknown; message?: unknown } | null;
    const detail = typeof body?.detail === 'string' ? body.detail : body?.message;
    const code =
      typeof detail === 'string' && /^[A-Z][A-Z0-9_]{2,95}$/.test(detail)
        ? detail
        : 'IACP_REJECTED';
    const message =
      typeof detail === 'string' && detail.length <= 512
        ? detail
        : Array.isArray(body?.detail)
          ? 'IACP rechazó los campos de la solicitud. Revisa los datos y el catálogo de esta fuente.'
          : 'IACP rechazó la solicitud.';
    return error(
      reply,
      cause.status >= 400 && cause.status < 500 ? cause.status : 502,
      code,
      message,
      request,
    );
  }
  const message = cause instanceof Error ? cause.message : 'La operación IACP falló.';
  return error(reply, 502, 'IACP_UNAVAILABLE', message, request);
}

export async function createApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const config = options.config ?? readServerConfig();
  const database = options.database ?? openDatabase(config.dbPath);
  const app = Fastify({ logger: false, bodyLimit: 1024 * 1024 });
  await app.register(cookie);
  const webRoot = resolve(process.env.IACOC_WEB_ROOT ?? join(process.cwd(), 'web'));
  const servesWeb = existsSync(join(webRoot, 'index.html'));

  app.addHook('onSend', async (_request, reply) => {
    reply.header('x-content-type-options', 'nosniff');
    reply.header('x-frame-options', 'DENY');
    reply.header('referrer-policy', 'same-origin');
    reply.header('cache-control', 'no-store');
  });

  app.get('/health/live', async () => ({ status: 'ok', service: 'iacoc-v2-bff' }));
  app.get('/health/ready', async () => ({ status: 'ok', database: 'available' }));
  app.get('/health', async () => ({ status: 'ok', service: 'iacoc-v2-bff' }));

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
        ? 'La conexión está activa; la evidencia restante depende de lo que IACP publique.'
        : 'Sin conexión IACP autorizada. El arranque desconectado no inventa datos.',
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
    return reply.send(listUsers(database));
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
    try {
      const id = await createUser(
        database,
        parsed.data.username,
        parsed.data.password,
        parsed.data.role,
        parsed.data.tenant,
      );
      replaceUserGrants(database, id, parsed.data.grants);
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
      const connection = createConnection(database, config.keyringFile, parsed.data);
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
      const items = await listApplications(database, config, connectionId);
      return reply.send({ connectionId, items, evidence: publishedEvidence(items.length) });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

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
      return reply.send({
        connectionId,
        ...result,
        evidence: publishedEvidence(result.items.length),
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
      return reply.send({
        connectionId,
        item: await getServiceResource(database, config, connectionId, 'service-jobs', jobId),
      });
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
      return reply.send({
        connectionId,
        items: result.workers,
        available: true,
        source: 'workers',
        max_concurrent: result.max_concurrent,
        observability: {},
        evidence: publishedEvidence(result.workers.length),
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
      return reply.send({
        connectionId,
        item: await getServiceProvisioning(database, config, connectionId, serviceId),
      });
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
      const item = await serviceDomains(database, config, connectionId, parameters.data.serviceId);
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
    const { connectionId, ...input } = parsed.data;
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    try {
      const result = await createServiceInstance(database, config, connectionId, input);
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
        if (action === 'delete' && !instanceDeleteRequestSchema.safeParse(request.body).success)
          return error(
            reply,
            400,
            'CONFIRMATION_REQUIRED',
            'Confirma la eliminación del servicio.',
            request,
          );
        try {
          const { serviceId } = request.params as { serviceId: string };
          const result = await mutateServiceInstance(
            database,
            config,
            connectionId,
            serviceId,
            action,
          );
          await database
            .prepare(
              'INSERT INTO audit_events (id, actor_id, action, resource, correlation_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            )
            .run(
              randomUUID(),
              appRequest.sessionUser?.id ?? null,
              action + '-service-instance',
              'service:' + serviceId,
              correlationId(request),
              new Date().toISOString(),
            );
          return reply.code(result.status === 202 ? 202 : 200).send(result);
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
      const result = await listInstances(database, config, connectionId, upstreamQuery(request));
      return reply.send({
        connectionId,
        ...result,
        evidence: publishedEvidence(result.items.length),
      });
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  app.get('/api/v2/instances/:instanceId', async (request, reply) => {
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
        item: await getInstance(
          database,
          config,
          connectionId,
          String((request.params as { instanceId: string }).instanceId),
        ),
      });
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
    if (
      !(await requireConnectionAccess(appRequest, reply, database, parsed.data.connectionId, true))
    )
      return;
    try {
      const result = await provisionInstance(database, config, parsed.data);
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
      return reply.code(result.status === 202 ? 202 : 200).send(result);
    } catch (cause) {
      return remoteError(reply, request, cause);
    }
  });

  for (const resource of ['power', 'network'] as const) {
    app.get('/api/v2/instances/:instanceId/' + resource, async (request, reply) => {
      const connectionId = connectionIdFromQuery(request);
      if (!connectionId)
        return error(reply, 400, 'CONNECTION_REQUIRED', 'Debe indicar connectionId.', request);
      if (!(await requireConnectionAccess(request as AppRequest, reply, database, connectionId)))
        return;
      const { instanceId } = request.params as { instanceId: string };
      try {
        return reply.send({
          connectionId,
          item: await getInstanceEvidence(database, config, connectionId, instanceId, resource),
        });
      } catch (cause) {
        return remoteError(reply, request, cause);
      }
    });
  }

  for (const action of ['start', 'shutdown', 'reboot'] as const) {
    app.post('/api/v2/instances/:instanceId/power/' + action, async (request, reply) => {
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
      try {
        const result = await changeInstancePower(
          database,
          config,
          connectionId,
          String((request.params as { instanceId: string }).instanceId),
          action,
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
    if (!(await requireConnectionAccess(appRequest, reply, database, connectionId, true))) return;
    const parsed = instanceDeleteRequestSchema.safeParse(request.body);
    if (!parsed.success)
      return error(reply, 400, 'INVALID_REQUEST', 'La eliminación no cumple el contrato.', request);
    try {
      const result = await deleteInstance(database, config, {
        connectionId,
        instanceId: String((request.params as { instanceId: string }).instanceId),
      });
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
      return reply.send({
        connectionId,
        ...result,
        evidence: publishedEvidence(result.items.length),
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
      return reply.send({
        connectionId,
        item: await getOperation(
          database,
          config,
          connectionId,
          String((request.params as { operationId: string }).operationId),
        ),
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
      const result = await listEventsPage(database, config, connectionId, upstreamQuery(request));
      return reply.send({
        connectionId,
        ...result,
        evidence: publishedEvidence(result.items.length),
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
        item: await getObservability(database, config, connectionId),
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
      const evidenceSource = workers.source === 'not-published' ? 'not-published' : 'published';
      return reply.send({
        connectionId,
        ...workers,
        evidence: publishedEvidence(
          workers.items.length,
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
      const items = await listIncidents(database, config, connectionId, upstreamQuery(request));
      return reply.send({
        connectionId,
        source: 'published-operations-events',
        available: true,
        items,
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
