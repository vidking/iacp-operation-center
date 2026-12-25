import { lookup as lookupAll } from 'node:dns/promises';
import type { LookupFunction } from 'node:net';
import https from 'node:https';
import type { ServerConfig } from '@iacoc/config';
import { Agent } from 'undici';
import WebSocket from 'ws';

export class UpstreamPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UpstreamPolicyError';
  }
}

export class UpstreamResponseError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(
    status: number,
    body: unknown,
    readonly retryAfter: string | null = null,
  ) {
    super('IACP respondió con HTTP ' + status);
    this.name = 'UpstreamResponseError';
    this.status = status;
    this.body = body;
  }
}

function allowedTarget(
  config: ServerConfig,
  endpoint: string,
): { origin: string; addresses: string[] } {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:') {
    throw new UpstreamPolicyError('El endpoint IACP debe usar TLS.');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new UpstreamPolicyError('El endpoint no puede contener credenciales ni parámetros.');
  }
  const target = config.allowedTargets.find((item) => item.origin === url.origin);
  if (!target) {
    throw new UpstreamPolicyError('El endpoint no está en la allowlist de IACP.');
  }
  return target;
}

export function validateEndpoint(config: ServerConfig, endpoint: string): void {
  allowedTarget(config, endpoint);
}

async function requestIacp(
  config: ServerConfig,
  endpoint: string,
  path: string,
  bearer: string,
  options: {
    method?: string;
    body?: unknown;
    idempotencyKey?: string;
    credentialReceipt?: string;
    testCampaignId?: string;
    timeoutMs?: number;
    responseFormat?: 'pem';
  } = {},
): Promise<{ status: number; body: unknown }> {
  const method = options.method ?? 'GET';
  const target = allowedTarget(config, endpoint);
  const url = new URL(path, endpoint.endsWith('/') ? endpoint : endpoint + '/');
  if (url.origin !== target.origin || !isDocumentedIacpPath(url.pathname, method)) {
    throw new UpstreamPolicyError('La ruta IACP no está publicada en el contrato permitido.');
  }
  const dispatcher = new Agent({
    connect: {
      lookup(hostname, opts, done) {
        void lookupAll(hostname, {
          all: true,
          family: opts.family === 4 || opts.family === 6 ? opts.family : 0,
        }).then(
          (records) => {
            const approved = records.filter((item) => target.addresses.includes(item.address));
            const first = approved[0];
            if (!first) {
              done(
                new UpstreamPolicyError('El DNS del endpoint no coincide con la allowlist.'),
                '',
                0,
              );
            } else if (opts.all) {
              done(null, approved);
            } else {
              done(null, first.address, first.family);
            }
          },
          (cause: Error) => done(cause, '', 0),
        );
      },
    },
  });
  const requestBody = options.body === undefined ? undefined : JSON.stringify(options.body);
  const init = {
    dispatcher,
    method,
    headers: {
      Accept: options.responseFormat === 'pem' ? 'application/x-pem-file' : 'application/json',
      Authorization: 'Bearer ' + bearer,
      ...(requestBody ? { 'Content-Type': 'application/json' } : {}),
      ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      ...(options.credentialReceipt
        ? { 'X-IACP-Credential-Receipt': options.credentialReceipt }
        : {}),
      ...(options.testCampaignId ? { 'X-IACP-Test-Campaign': options.testCampaignId } : {}),
    },
    body: requestBody,
    redirect: 'error' as const,
    signal: AbortSignal.timeout(options.timeoutMs ?? config.timeoutMs),
  };
  try {
    // Node bundles different Undici type definitions than the Agent package.
    const response = await fetch(url, init as unknown as RequestInit);
    const tooLarge = () => new UpstreamPolicyError('La respuesta IACP excede el límite permitido.');
    if (Number(response.headers.get('content-length')) > config.maxResponseBytes) throw tooLarge();
    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > config.maxResponseBytes) throw tooLarge();
        chunks.push(chunk.value);
      }
    }
    const body = Buffer.concat(chunks, size).toString('utf8');
    if (options.responseFormat === 'pem' && response.ok) {
      if (response.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/x-pem-file')
        throw new UpstreamPolicyError('IACP no devolvió un certificado PEM.');
      return { status: response.status, body };
    }
    let parsed: unknown = null;
    if (body) {
      try {
        parsed = JSON.parse(body);
      } catch {
        if (response.ok) throw new UpstreamPolicyError('IACP no devolvió una respuesta JSON.');
      }
    }
    if (!response.ok)
      throw new UpstreamResponseError(response.status, parsed, response.headers.get('retry-after'));
    return { status: response.status, body: parsed };
  } catch (cause) {
    if (cause instanceof Error && cause.cause instanceof UpstreamPolicyError) throw cause.cause;
    throw cause;
  } finally {
    await dispatcher.destroy();
  }
}

export async function connectIacpConsoleStream(
  config: ServerConfig,
  endpoint: string,
  sessionId: string,
  bearer: string,
): Promise<{ socket: WebSocket; destroy: () => void }> {
  const target = allowedTarget(config, endpoint);
  if (!/^[0-9a-f-]{36}$/i.test(sessionId))
    throw new UpstreamPolicyError('La sesión de consola no tiene un identificador válido.');
  const url = new URL(`/v1/console-sessions/${encodeURIComponent(sessionId)}/stream`, endpoint);
  if (url.origin !== target.origin || url.search || url.hash)
    throw new UpstreamPolicyError('La ruta de consola no coincide con el origen permitido.');
  url.protocol = 'wss:';

  const pinnedLookup: LookupFunction = (hostname, options, callback) => {
    void lookupAll(hostname, {
      all: true,
      family: options.family === 4 || options.family === 6 ? options.family : 0,
    }).then(
      (records) => {
        const approved = records.filter((record) => target.addresses.includes(record.address));
        if (!approved.length) {
          callback(
            new UpstreamPolicyError('El DNS del endpoint no coincide con la allowlist.'),
            '',
            0,
          );
          return;
        }
        if (options.all) callback(null, approved);
        else callback(null, approved[0]!.address, approved[0]!.family);
      },
      (cause: Error) => callback(cause, '', 0),
    );
  };
  const agent = new https.Agent({
    keepAlive: false,
    rejectUnauthorized: true,
    lookup: pinnedLookup,
  });
  const socket = new WebSocket(url, {
    agent,
    headers: { Authorization: 'Bearer ' + bearer },
    handshakeTimeout: Math.min(config.timeoutMs, 15_000),
    perMessageDeflate: false,
    rejectUnauthorized: true,
    // La consola gráfica envía cuadros mayores que la salida de una terminal.
    maxPayload: 4 * 1024 * 1024,
  });
  return { socket, destroy: () => agent.destroy() };
}

export async function openIacpEventStream(
  config: ServerConfig,
  endpoint: string,
  bearer: string,
  input: { after?: string; lastEventId?: string; seconds: number; signal: AbortSignal },
): Promise<{ response: Response; destroy: () => Promise<void> }> {
  const target = allowedTarget(config, endpoint);
  const url = new URL('/v1/events/stream', endpoint);
  if (url.origin !== target.origin || url.hash || url.username || url.password)
    throw new UpstreamPolicyError('La ruta de eventos no coincide con el origen permitido.');
  const seconds = Math.max(1, Math.min(300, Math.floor(input.seconds)));
  url.searchParams.set('seconds', String(seconds));
  if (input.after && !input.lastEventId) url.searchParams.set('after', input.after);

  const dispatcher = new Agent({
    connect: {
      lookup(hostname, options, callback) {
        void lookupAll(hostname, {
          all: true,
          family: options.family === 4 || options.family === 6 ? options.family : 0,
        }).then(
          (records) => {
            const approved = records.filter((record) => target.addresses.includes(record.address));
            if (!approved.length) {
              callback(
                new UpstreamPolicyError('El DNS del endpoint no coincide con la allowlist.'),
                '',
                0,
              );
              return;
            }
            if (options.all) callback(null, approved);
            else callback(null, approved[0]!.address, approved[0]!.family);
          },
          (cause: Error) => callback(cause, '', 0),
        );
      },
    },
  });
  try {
    const response = await fetch(url, {
      dispatcher,
      method: 'GET',
      headers: {
        Accept: 'text/event-stream',
        Authorization: 'Bearer ' + bearer,
        ...(input.lastEventId ? { 'Last-Event-ID': input.lastEventId } : {}),
      },
      redirect: 'error',
      signal: AbortSignal.any([input.signal, AbortSignal.timeout((seconds + 15) * 1000)]),
    } as unknown as RequestInit);
    if (!response.ok) {
      await response.body?.cancel();
      throw new UpstreamResponseError(response.status, { detail: 'EVENT_STREAM_UNAVAILABLE' });
    }
    if (!response.headers.get('content-type')?.toLowerCase().startsWith('text/event-stream')) {
      await response.body?.cancel();
      throw new UpstreamPolicyError('IACP no devolvió un canal de eventos SSE.');
    }
    return { response, destroy: () => dispatcher.destroy() };
  } catch (cause) {
    await dispatcher.destroy();
    throw cause;
  }
}

export async function fetchIacpServiceCa(
  config: ServerConfig,
  endpoint: string,
  serviceId: string,
  bearer: string,
): Promise<string> {
  const { body } = await requestIacp(
    config,
    endpoint,
    '/v1/service-instances/' + encodeURIComponent(serviceId) + '/tls-ca',
    bearer,
    { responseFormat: 'pem' },
  );
  if (typeof body !== 'string')
    throw new UpstreamPolicyError('IACP no devolvió un certificado PEM.');
  return body;
}

/** Lecturas idénticas simultáneas comparten una sola petición: el proxy de IACP limita a 10/s. */
const inFlight = new Map<string, Promise<unknown>>();

export async function fetchIacp(
  config: ServerConfig,
  endpoint: string,
  path: string,
  bearer: string,
): Promise<unknown> {
  const read = async () => (await requestIacp(config, endpoint, path, bearer)).body;
  if (path !== '/openapi.json' && !path.endsWith('/management')) return read();
  // Solo en memoria y mientras la petición está en curso; no es una caché.
  const key = [endpoint, path, bearer].join('\n');
  let pending = inFlight.get(key);
  if (!pending) {
    pending = read().finally(() => inFlight.delete(key));
    inFlight.set(key, pending);
  }
  return pending;
}

export async function requestIacpJson(
  config: ServerConfig,
  endpoint: string,
  path: string,
  bearer: string,
  options: {
    method?: string;
    body?: unknown;
    idempotencyKey?: string;
    credentialReceipt?: string;
    testCampaignId?: string;
    timeoutMs?: number;
  } = {},
): Promise<{ status: number; body: unknown }> {
  return requestIacp(config, endpoint, path, bearer, options);
}

export function isDocumentedIacpPath(pathname: string, method = 'GET'): boolean {
  return (documentedIacpPathPatterns[method] ?? []).some((pattern) =>
    typeof pattern === 'string' ? pattern === pathname : pattern.test(pathname),
  );
}

export const documentedIacpPaths = [
  '/openapi.json',
  '/health/live',
  '/health/ready',
  '/v1/events',
  '/v1/events/feed',
  '/v1/events/head',
  '/v1/events/stream',
  '/v1/audit/requests',
  '/v1/environments',
  '/v1/images',
  '/v1/instances',
  '/v1/applications',
  '/v1/provisioning-catalog',
  '/v1/instances/{instance_id}/network',
  '/v1/network-profiles',
  '/v1/observability',
  '/v1/operations',
  '/v1/plans',
  '/v1/service-instances',
  '/v1/service-workers',
  '/v1/test-campaigns',
  '/v1/test-campaigns/{run_id}',
  '/v1/test-campaigns/{run_id}/heartbeat',
  '/v1/test-campaigns/{run_id}/finish',
] as const;

const documentedIacpPathPatterns: Record<string, readonly (string | RegExp)[]> = {
  GET: [
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/routes(?:\/[0-9a-f-]{36})?$/i,
    ...documentedIacpPaths,
    '/v1/workers',
    '/v1/application-schemas',
    '/v1/events/feed',
    '/v1/events/head',
    '/v1/audit/requests',
    '/v1/events/stream',
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}$/,
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/revisions(?:\/[1-9][0-9]{0,8})?$/,
    /^\/v1\/instances\/[^/]+\/docker\/projects$/,
    /^\/v1\/application-schemas\/[a-z][a-z0-9_-]{0,62}$/,
    /^\/v1\/service-instances\/[^/]+\/(management|environment|docker\/projects)$/,
    /^\/v1\/service-instances\/[^/]+\/application\/removal$/,
    /^\/v1\/service-instances\/[^/]+\/environment\/[A-Za-z_][A-Za-z0-9_]{0,127}\/reveal$/,
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/environment\/[A-Za-z_][A-Za-z0-9_]{0,127}\/reveal$/,
    /^\/v1\/instances\/[^/]+\/root-password$/,
    /^\/v1\/instances\/[^/]+\/hostname$/,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/access-link\/[0-9a-f-]{36}$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/releases$/i,
    /^\/v1\/guest-operations\/[^/]+$/,
    '/v1/domains/availability',
    '/v1/network/retained-addresses',
    /^\/v1\/instances\/[^/]+\/(metrics|ssh-keys|snapshots|snapshot-operations\/[^/]+|firewall)$/,
    /^\/v1\/instances\/[^/]+\/reinstall-impact$/,
    /^\/v1\/instances\/[^/]+\/console-sessions(?:\/[0-9a-f-]{36})?$/i,
    /^\/v1\/instances\/[^/]+\/reinstall\/[^/]+$/,
    /^\/v1\/instances\/[0-9a-f-]{36}\/capabilities$/i,
    /^\/v1\/instances\/[^/]+(?:\/(power|network))?$/,
    /^\/v1\/operations\/[^/]+$/,
    /^\/v1\/service-instances\/[^/]+(?:\/provisioning)?$/,
    /^\/v1\/service-instances\/[^/]+\/tls-ca$/,
    /^\/v1\/service-instances\/[^/]+\/(domains|delegations)$/,
    /^\/v1\/service-jobs\/[^/]+(?:\/(device-login|trace))?$/,
    /^\/v1\/test-campaigns\/[0-9]{1,14}$/,
  ],
  PUT: [
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}$/,
    /^\/v1\/instances\/[^/]+\/firewall(?:\/rules\/[0-9a-f]{12})?$/,
    /^\/v1\/instances\/[^/]+\/root-password$/,
    /^\/v1\/instances\/[^/]+\/hostname$/,
  ],
  PATCH: [
    /^\/v1\/service-instances\/[^/]+\/environment$/,
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/environment$/,
  ],
  POST: [
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/routes(?:\/[0-9a-f-]{36}\/publish)?$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/delegations$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/delegations\/[0-9a-f-]{36}\/reconcile$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/access-link$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/release-operations$/i,
    '/v1/agent-providers/models',
    /^\/v1\/instances\/[^/]+\/docker\/(operations|projects(?:\/validate)?)$/,
    /^\/v1\/instances\/[^/]+\/ssh-keys$/,
    /^\/v1\/instances\/[^/]+\/reinstall$/,
    /^\/v1\/instances\/[^/]+\/console-sessions$/,
    /^\/v1\/instances\/[^/]+\/firewall\/rules$/,
    /^\/v1\/instances\/[^/]+\/snapshots(?:\/iacp_\d{14}\/restore)?$/,
    /^\/v1\/service-instances\/[^/]+\/(guest-operations|environment\/validate|docker\/(operations|projects(?:\/validate)?))$/,
    /^\/v1\/service-instances\/[^/]+\/credentials$/,
    /^\/v1\/service-instances\/[^/]+\/application\/removal$/,
    /^\/v1\/instances\/[^/]+\/applications$/,
    '/v1/instances',
    '/v1/service-instances',
    '/v1/test-campaigns',
    /^\/v1\/instances\/[^/]+\/power\/(reboot|shutdown|start)$/,
    /^\/v1\/instances\/[^/]+\/reconcile$/,
    /^\/v1\/instances\/[^/]+\/dns\/reconcile$/,
    /^\/v1\/service-instances\/[^/]+\/(deliver|reauthenticate|connections)$/,
    /^\/v1\/service-instances\/[^/]+\/domains(?:\/[^/]+\/(verify|verify-redirect|verify-alias|verify-primary|challenge|apply|delegations))?$/,
    /^\/v1\/service-jobs\/[^/]+\/(retry|cancel)$/,
    /^\/v1\/service-jobs\/[^/]+\/subscription\/restart$/,
    /^\/v1\/test-campaigns\/[0-9]{1,14}\/(heartbeat|finish)$/,
  ],
  DELETE: [
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}\/routes\/[0-9a-f-]{36}$/i,
    /^\/v1\/service-instances\/[0-9a-f-]{36}\/delegations\/[0-9a-f-]{36}$/i,
    /^\/v1\/instances\/[^/]+\/ssh-keys\/[0-9a-f]{64}$/,
    /^\/v1\/instances\/[^/]+\/console-sessions\/[0-9a-f-]{36}$/i,
    /^\/v1\/instances\/[^/]+\/snapshots\/iacp_\d{14}$/,
    /^\/v1\/instances\/[^/]+\/firewall\/rules\/[0-9a-f]{12}$/,
    /^\/v1\/service-instances\/[^/]+\/management$/,
    /^\/v1\/(?:service-instances|instances)\/[^/]+\/docker\/projects\/[a-z][a-z0-9-]{0,30}$/,
    /^\/v1\/instances\/[^/]+$/,
    /^\/v1\/service-instances\/[^/]+(?:\/(domains|delegations)\/[^/]+)?$/,
  ],
};
