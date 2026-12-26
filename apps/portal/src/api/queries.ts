import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from './client';

const REFRESH_MS = 15_000;

export function useSession() {
  return useQuery({ queryKey: ['session'], queryFn: api.session });
}

export function useConnections(enabled: boolean) {
  return useQuery({ queryKey: ['connections'], queryFn: api.connections, enabled });
}

export function useServers(connectionId: string | undefined) {
  return useQuery({
    queryKey: ['servers', connectionId],
    queryFn: () => api.servers(connectionId!),
    enabled: Boolean(connectionId),
    refetchInterval: REFRESH_MS,
  });
}

export function useServer(connectionId: string | undefined, serverId: string) {
  return useQuery({
    queryKey: ['server', connectionId, serverId],
    queryFn: () => api.server(connectionId!, serverId),
    enabled: Boolean(connectionId),
    refetchInterval: REFRESH_MS,
  });
}

/** Con el acceso rechazado no se conserva nada de lo consultado antes. */
export function accessDenied(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}
