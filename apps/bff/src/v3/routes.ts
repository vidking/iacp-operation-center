import type { ServerConfig } from '@iacoc/config';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Database } from '../db';
import { getInstance, getInstanceNetwork, listInstances, listServiceInstances } from '../technical';
import { mergeServers, parseInstances, parseServices, type RemoteServiceRecord } from './servers';

/** Lo que las rutas v3 toman de la capa de seguridad ya existente del BFF. */
export interface V3Security {
  requireConnectionAccess: (
    request: FastifyRequest,
    reply: FastifyReply,
    connectionId: string,
  ) => Promise<boolean>;
  remoteError: (reply: FastifyReply, request: FastifyRequest, cause: unknown) => unknown;
  notFound: (reply: FastifyReply, request: FastifyRequest) => unknown;
  invalid: (reply: FastifyReply, request: FastifyRequest) => unknown;
}

const query = z.object({ connectionId: z.uuid() });
const params = z.object({ serverId: z.uuid() });
const PAGE = 100;

/** Recorre toda la paginación de IACP: IACoC no impone un máximo de recursos. */
async function everyPage(
  read: (query: string) => Promise<{ items: unknown[]; page: { nextOffset: number | null } }>,
): Promise<unknown[]> {
  const items: unknown[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const result: Awaited<ReturnType<typeof read>> = await read(`?limit=${PAGE}&offset=${offset}`);
    items.push(...result.items);
    const next: number | null = result.page.nextOffset;
    offset = next !== null && next > offset && result.items.length > 0 ? next : null;
  }
  return items;
}

export function registerV3(
  app: FastifyInstance,
  database: Database,
  config: ServerConfig,
  security: V3Security,
): void {
  const addressesOf = async (connectionId: string, instanceId: string): Promise<string[]> => {
    try {
      const network = await getInstanceNetwork(database, config, connectionId, instanceId);
      return Array.isArray(network.ip_addresses)
        ? network.ip_addresses.filter((value): value is string => typeof value === 'string')
        : [];
    } catch {
      // La dirección es un dato secundario: su ausencia no oculta el VPS.
      return [];
    }
  };

  const services = async (connectionId: string): Promise<RemoteServiceRecord[]> =>
    parseServices(
      await everyPage((page) => listServiceInstances(database, config, connectionId, page)),
    );

  app.get('/api/v3/servers', async (request, reply) => {
    const parsed = query.safeParse(request.query);
    if (!parsed.success) return security.invalid(reply, request);
    const { connectionId } = parsed.data;
    if (!(await security.requireConnectionAccess(request, reply, connectionId))) return;
    try {
      const [remote, applications] = await Promise.all([
        everyPage((page) => listInstances(database, config, connectionId, page)),
        services(connectionId),
      ]);
      const instances = parseInstances(remote);
      const addresses = new Map<string, string[]>();
      for (let start = 0; start < instances.length; start += 6) {
        await Promise.all(
          instances.slice(start, start + 6).map(async ({ instance_id }) => {
            addresses.set(instance_id, await addressesOf(connectionId, instance_id));
          }),
        );
      }
      return { items: mergeServers(instances, applications, addresses) };
    } catch (cause) {
      return security.remoteError(reply, request, cause);
    }
  });

  app.get('/api/v3/servers/:serverId', async (request, reply) => {
    const parsed = query.safeParse(request.query);
    const route = params.safeParse(request.params);
    if (!parsed.success || !route.success) return security.invalid(reply, request);
    const { connectionId } = parsed.data;
    if (!(await security.requireConnectionAccess(request, reply, connectionId))) return;
    try {
      const { serverId } = route.data;
      const [instance, applications, addresses] = await Promise.all([
        getInstance(database, config, connectionId, serverId),
        services(connectionId),
        addressesOf(connectionId, serverId),
      ]);
      const item = mergeServers(
        parseInstances([instance]),
        applications,
        new Map([[serverId, addresses]]),
      )[0];
      return item ? { item } : security.notFound(reply, request);
    } catch (cause) {
      return security.remoteError(reply, request, cause);
    }
  });
}
