import {
  serverDetailSchema,
  serverListSchema,
  type Connection,
  type Server,
  type Session,
} from '@iacoc/contracts';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const body = (await response.json().catch(() => null)) as {
    code?: string;
    message?: string;
  } | null;
  if (!response.ok)
    throw new ApiError(
      response.status,
      body?.code ?? 'UNKNOWN',
      body?.message ?? 'La solicitud no pudo completarse.',
    );
  return body;
}

const connectionQuery = (connectionId: string) =>
  '?connectionId=' + encodeURIComponent(connectionId);

export const api = {
  session: () => request('/api/v2/session') as Promise<Session>,
  login: (username: string, password: string) =>
    request('/api/v2/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }) as Promise<Session>,
  logout: (csrfToken: string) =>
    request('/api/v2/auth/logout', { method: 'POST', headers: { 'x-csrf-token': csrfToken } }),
  connections: () => request('/api/v2/connections') as Promise<Connection[]>,
  servers: async (connectionId: string): Promise<Server[]> =>
    serverListSchema.parse(await request('/api/v3/servers' + connectionQuery(connectionId))).items,
  server: async (connectionId: string, serverId: string): Promise<Server> =>
    serverDetailSchema.parse(
      await request(
        '/api/v3/servers/' + encodeURIComponent(serverId) + connectionQuery(connectionId),
      ),
    ).item,
};
