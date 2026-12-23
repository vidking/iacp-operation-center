import {
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { ApiError, apiClient, type ResourceQuery } from '@iacoc/api-client';
import type { Connection } from '@iacoc/contracts';
import { serviceProvisioningInterval } from './format';

const connectionScopes = new Map<string, string>();
const revokedConnections = new Set<string>();
const remoteAccessListeners = new Set<() => void>();
let remoteAccessRevision = 0;

function subscribeRemoteAccess(listener: () => void) {
  remoteAccessListeners.add(listener);
  return () => remoteAccessListeners.delete(listener);
}

function remoteAccessSnapshot() {
  return remoteAccessRevision;
}

function notifyRemoteAccessChange() {
  remoteAccessRevision += 1;
  for (const listener of remoteAccessListeners) listener();
}

function setConnectionRevoked(connectionId: string, revoked: boolean) {
  const changed = revoked
    ? !revokedConnections.has(connectionId)
    : revokedConnections.has(connectionId);
  if (!changed) return;
  if (revoked) revokedConnections.add(connectionId);
  else revokedConnections.delete(connectionId);
  notifyRemoteAccessChange();
}

export function clearSessionScopedQueryState(queryClient: QueryClient) {
  queryClient.clear();
  connectionScopes.clear();
  revokedConnections.clear();
  notifyRemoteAccessChange();
}

function connectionScope(connection: Connection | undefined): string {
  return connection
    ? `${connection.kind}:${connection.credentialVersion}:${connection.endpoint}:${connection.status}:${connection.active}:${connection.scopeConfirmed}:${connection.mode}`
    : 'unresolved';
}

function accessWasRevoked(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function useRemoteQuery<TQueryFnData>(
  options: UseQueryOptions<TQueryFnData, Error, TQueryFnData, QueryKey>,
): UseQueryResult<TQueryFnData, Error> {
  const connectionId = typeof options.queryKey[1] === 'string' ? options.queryKey[1] : null;
  useSyncExternalStore(subscribeRemoteAccess, remoteAccessSnapshot, remoteAccessSnapshot);
  const revoked = Boolean(connectionId && revokedConnections.has(connectionId));
  const query = useQuery({
    ...options,
    retry: (count, error) => {
      if (error instanceof ApiError && error.status === 429)
        return count < 3 && (error.retryAfterMs ?? 10000) <= 30000;
      if (typeof options.retry === 'function') return options.retry(count, error);
      return options.retry === true || (typeof options.retry === 'number' && count < options.retry);
    },
    retryDelay: (count, error) => {
      if (error instanceof ApiError && error.status === 429) return error.retryAfterMs ?? 10000;
      return typeof options.retryDelay === 'function'
        ? options.retryDelay(count, error)
        : (options.retryDelay ?? Math.min(1000 * 2 ** count, 30000));
    },
    ...(revoked ? { enabled: false } : {}),
  });
  useEffect(() => {
    if (
      connectionId &&
      query.isError &&
      query.error instanceof ApiError &&
      query.error.status === 401
    )
      setConnectionRevoked(connectionId, true);
  }, [connectionId, query.error, query.isError]);
  if (revoked || (query.isError && accessWasRevoked(query.error)))
    return { ...query, data: undefined } as UseQueryResult<TQueryFnData, Error>;
  return query;
}

function configuredRefreshInterval(defaultSeconds: number): number | false {
  if (typeof window === 'undefined') return defaultSeconds * 1000;
  const value = window.localStorage.getItem('iacoc-v2-refresh-interval');
  if (value === 'off') return false;
  const seconds = Number(value ?? defaultSeconds);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : defaultSeconds * 1000;
}

export function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: () => apiClient.session(),
    staleTime: 30_000,
    retry: false,
  });
}

export function useLiveIacpEventSignals(connectionId: string | null, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!connectionId || !enabled || typeof window === 'undefined' || !window.EventSource) return;
    let disposed = false;
    let stream: EventSource | undefined;
    let cursor: string | undefined;
    let hasOpened = false;
    let recoveryQueue = Promise.resolve();
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const refreshResourceViews = () =>
      queryClient.invalidateQueries({
        predicate: (query) => query.queryKey.some((part) => part === connectionId),
      });
    const recoverFeed = () => {
      recoveryQueue = recoveryQueue
        .then(async () => {
          if (disposed || !cursor) return;
          let changed = false;
          for (;;) {
            const page = await apiClient.eventFeed(connectionId, { after: cursor, limit: 200 });
            changed ||= page.items.length > 0;
            if (page.next === cursor) break;
            cursor = page.next;
            if (!page.hasMore) break;
          }
          if (changed && !disposed) await refreshResourceViews();
        })
        .catch(() => {
          // The event channel is only a change signal; existing REST queries keep their polling and retry rules.
        });
    };
    const connect = async () => {
      try {
        const head = await apiClient.eventFeedHead(connectionId);
        if (disposed) return;
        cursor = head.cursor;
        const params = new URLSearchParams({
          connectionId,
          after: head.cursor,
          seconds: '120',
        });
        stream = new EventSource('/api/v2/events/stream?' + params.toString());
        stream.addEventListener('open', () => {
          if (hasOpened) recoverFeed();
          hasOpened = true;
        });
        const onChange = () => {
          if (disposed) return;
          if (refreshTimer) return;
          refreshTimer = setTimeout(() => {
            refreshTimer = undefined;
            if (!disposed) {
              void refreshResourceViews();
              recoverFeed();
            }
          }, 2000);
        };
        stream.addEventListener('operation', onChange);
        stream.addEventListener('service', onChange);
        stream.addEventListener('reconnect', onChange);
      } catch {
        // Regular REST queries remain authoritative if event discovery or SSE is unavailable.
      }
    };
    void connect();
    return () => {
      disposed = true;
      stream?.close();
      if (refreshTimer) clearTimeout(refreshTimer);
    };
  }, [connectionId, enabled, queryClient]);
}

export function useOverview(enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['overview'],
    queryFn: () => apiClient.overview(),
    enabled,
    staleTime: 10_000,
    retry: false,
  });
}

export function useConnections(enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['connections'],
    queryFn: () => apiClient.connections(),
    enabled,
    staleTime: 15_000,
    retry: false,
  });
  useEffect(() => {
    if (!query.data) return;
    const observed = new Set<string>();
    for (const connection of query.data) {
      observed.add(connection.id);
      const nextScope = `${connection.kind}:${connection.credentialVersion}:${connection.endpoint}:${connection.status}:${connection.active}:${connection.scopeConfirmed}:${connection.mode}`;
      const previousScope = connectionScopes.get(connection.id);
      connectionScopes.set(connection.id, nextScope);
      if (previousScope && previousScope !== nextScope) {
        setConnectionRevoked(connection.id, false);
        void queryClient.resetQueries({
          predicate: (cached) => cached.queryKey.some((part) => part === connection.id),
        });
      }
    }
    for (const connectionId of connectionScopes.keys()) {
      if (observed.has(connectionId)) continue;
      connectionScopes.delete(connectionId);
      setConnectionRevoked(connectionId, false);
      void queryClient.resetQueries({
        predicate: (cached) => cached.queryKey.some((part) => part === connectionId),
      });
    }
  }, [query.data, queryClient]);
  return query;
}

export function useUsers(enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['users'],
    queryFn: () => apiClient.users(),
    enabled,
    staleTime: 10_000,
    retry: false,
  });
}

export function useSettings(enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['settings'],
    queryFn: () => apiClient.settings(),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function usePlans(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['plans', connectionId],
    queryFn: () => apiClient.plans(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useEnvironments(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['environments', connectionId],
    queryFn: () => apiClient.environments(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useOpenApiDocument(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['openapi-document', connectionId],
    queryFn: () => apiClient.apiDocument(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 60_000,
    retry: false,
  });
}

export function useImages(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['images', connectionId],
    queryFn: () => apiClient.images(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useNetworkProfiles(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['network-profiles', connectionId],
    queryFn: () => apiClient.networkProfiles(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useApplications(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['applications', connectionId],
    queryFn: () => apiClient.applications(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useServiceInstances(connectionId: string | null, enabled: boolean, offset = 0) {
  return useRemoteQuery({
    queryKey: ['service-instances', connectionId, offset],
    queryFn: () => apiClient.serviceInstances(connectionId as string, { limit: 100, offset }),
    enabled: enabled && Boolean(connectionId),
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === connectionId ? data : undefined,
    staleTime: 5_000,
    refetchInterval: enabled && connectionId ? 5_000 : false,
    retry: false,
  });
}

export function useServiceInstancesForInstance(
  connectionId: string | null,
  instanceId: string,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['service-instances-by-instance', connectionId, instanceId],
    queryFn: async ({ signal }) => {
      const items: Record<string, unknown>[] = [];
      const visited = new Set<number>();
      let offset = 0;
      while (true) {
        if (visited.has(offset)) throw new Error('INVALID_SERVICE_PAGINATION');
        visited.add(offset);
        const page = await apiClient.serviceInstances(
          connectionId as string,
          { limit: 100, offset },
          signal,
        );
        items.push(...page.items);
        const nextOffset = page.page?.nextOffset ?? null;
        if (nextOffset === null) break;
        if (!Number.isInteger(nextOffset) || nextOffset <= offset)
          throw new Error('INVALID_SERVICE_PAGINATION');
        offset = nextOffset;
      }
      return items.filter((item) => item.instance_id === instanceId);
    },
    enabled: Boolean(connectionId && instanceId && enabled),
    staleTime: 15_000,
    retry: false,
  });
}

export function useServiceWorkers(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['service-workers', connectionId],
    queryFn: () => apiClient.serviceWorkers(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 2_000,
    refetchInterval: enabled && connectionId ? 5_000 : false,
    retry: false,
  });
}

export function useInstances(
  connectionId: string | null,
  enabled: boolean,
  query: ResourceQuery = { limit: 100 },
) {
  return useRemoteQuery({
    queryKey: ['instances', connectionId, query],
    queryFn: () => apiClient.instances(connectionId as string, query),
    enabled: enabled && Boolean(connectionId),
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === connectionId ? data : undefined,
    staleTime: 5_000,
    refetchInterval: enabled && connectionId ? configuredRefreshInterval(5) : false,
    retry: false,
  });
}

export function useProvisioning(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['provisioning', connectionId],
    queryFn: () => apiClient.provisioning(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 2_000,
    refetchInterval: enabled && connectionId ? configuredRefreshInterval(3) : false,
    retry: false,
  });
}

export function useTestCampaignTracks(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['test-campaign-tracks', connectionId],
    queryFn: () => apiClient.testCampaignTracks(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 5_000,
    retry: false,
  });
}

export function useTestCampaign(
  connectionId: string | null,
  runId: string | null,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['test-campaign', connectionId, runId],
    queryFn: () => apiClient.testCampaign(connectionId as string, runId as string),
    enabled: enabled && Boolean(connectionId && runId),
    staleTime: 5_000,
    refetchInterval: enabled && connectionId && runId ? 15_000 : false,
    refetchIntervalInBackground: false,
    retry: false,
  });
}

export function useInstanceDetail(
  connectionId: string | null,
  instanceId: string | null,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['instance-detail', connectionId, instanceId],
    queryFn: () => apiClient.instance(connectionId as string, instanceId as string),
    enabled: enabled && Boolean(connectionId) && Boolean(instanceId),
    staleTime: 2_000,
    refetchInterval: enabled && connectionId && instanceId ? configuredRefreshInterval(5) : false,
    retry: false,
  });
}

export function useInstance(
  connectionId: string | null,
  instanceId: string,
  enabled: boolean,
  track = false,
) {
  return useRemoteQuery({
    queryKey: ['instance', connectionId, instanceId],
    queryFn: () => apiClient.instance(connectionId as string, instanceId),
    enabled: enabled && Boolean(connectionId) && Boolean(instanceId),
    staleTime: 30_000,
    refetchInterval: track && enabled && connectionId && instanceId ? 8_000 : false,
    retry: false,
  });
}

export function useInstancePower(
  connectionId: string | null,
  instanceId: string | null,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['instance-power', connectionId, instanceId],
    queryFn: () => apiClient.instancePower(connectionId as string, instanceId as string),
    enabled: enabled && Boolean(connectionId) && Boolean(instanceId),
    staleTime: 2_000,
    refetchInterval: enabled && connectionId && instanceId ? configuredRefreshInterval(5) : false,
    retry: false,
  });
}

export function useInstanceNetwork(
  connectionId: string | null,
  instanceId: string | null,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['instance-network', connectionId, instanceId],
    queryFn: () => apiClient.instanceNetwork(connectionId as string, instanceId as string),
    enabled: enabled && Boolean(connectionId) && Boolean(instanceId),
    staleTime: 5_000,
    refetchInterval: enabled && connectionId && instanceId ? configuredRefreshInterval(10) : false,
    retry: (failureCount, error) =>
      error instanceof ApiError && error.status >= 500 && error.status < 600 && failureCount < 2,
  });
}

export function useOperations(
  connectionId: string | null,
  enabled: boolean,
  query: ResourceQuery = { limit: 100 },
) {
  return useRemoteQuery({
    queryKey: ['operations', connectionId, query],
    queryFn: () => apiClient.operations(connectionId as string, query),
    enabled: enabled && Boolean(connectionId),
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === connectionId ? data : undefined,
    staleTime: 5_000,
    refetchInterval: enabled && connectionId ? configuredRefreshInterval(5) : false,
    retry: false,
  });
}

export function useEvents(
  connectionId: string | null,
  enabled: boolean,
  query: ResourceQuery = { limit: 100 },
) {
  return useRemoteQuery({
    queryKey: ['events', connectionId, query],
    queryFn: () => apiClient.events(connectionId as string, query),
    enabled: enabled && Boolean(connectionId),
    placeholderData: (data, previous) =>
      previous?.queryKey[1] === connectionId ? data : undefined,
    // El historial ordenado recorre toda la paginación: no se sondea.
    staleTime: query.sort ? 15_000 : 5_000,
    refetchInterval: enabled && connectionId && !query.sort ? 5_000 : false,
    retry: false,
  });
}

export function useWorkers(connectionId: string | null, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['workers', connectionId],
    queryFn: () => apiClient.workers(connectionId as string),
    enabled: enabled && Boolean(connectionId),
    staleTime: 2_000,
    refetchInterval: enabled && connectionId ? configuredRefreshInterval(5) : false,
    retry: false,
  });
}

export function useOperation(
  connectionId: string | null,
  operationId: string | null,
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['operation', connectionId, operationId],
    queryFn: ({ signal }) =>
      apiClient.operation(connectionId as string, operationId as string, signal),
    enabled: enabled && Boolean(connectionId) && Boolean(operationId),
    staleTime: 10_000,
    refetchInterval: (query) => {
      const data = query.state.data as { item?: Record<string, unknown> } | undefined;
      const status = String(data?.item?.status ?? data?.item?.state ?? '').toLowerCase();
      if (query.state.error) return 15_000;
      return [
        'completed',
        'succeeded',
        'success',
        'ready',
        'failed',
        'uncertain',
        'cancelled',
      ].includes(status)
        ? false
        : 5_000;
    },
    refetchIntervalInBackground: false,
    retry: false,
  });
}

export function useInstanceEvidence(
  connectionId: string | null,
  instanceId: string,
  resource: 'power' | 'network',
  enabled: boolean,
) {
  return useRemoteQuery({
    queryKey: ['instance-evidence', connectionId, instanceId, resource],
    queryFn: () => apiClient.instanceEvidence(connectionId as string, instanceId, resource),
    enabled: enabled && Boolean(connectionId) && Boolean(instanceId),
    staleTime: resource === 'network' ? 90_000 : 30_000,
    retry: false,
  });
}

export function useServiceDetail(connectionId: string | null, serviceId: string) {
  return useRemoteQuery({
    queryKey: ['service-detail', connectionId, serviceId],
    queryFn: () => apiClient.serviceInstance(connectionId as string, serviceId),
    enabled: Boolean(connectionId && serviceId),
    refetchInterval: 10_000,
    retry: false,
  });
}

export function useServiceProvisioning(
  connectionId: string | null,
  serviceId: string,
  enabled = true,
) {
  return useRemoteQuery({
    queryKey: ['service-provisioning', connectionId, serviceId],
    queryFn: ({ signal }) =>
      apiClient.serviceProvisioning(connectionId as string, serviceId, signal),
    enabled: enabled && Boolean(connectionId && serviceId),
    staleTime: 2_000,
    refetchInterval: (query) => {
      const data = query.state.data as { item?: Record<string, unknown> } | undefined;
      if (query.state.error)
        return query.state.error instanceof ApiError && query.state.error.status === 429
          ? Math.min(60000, Math.max(15000, query.state.error.retryAfterMs ?? 10000))
          : 15000;
      return serviceProvisioningInterval(data?.item);
    },
    refetchIntervalInBackground: false,
    retry: false,
  });
}

export function useServiceDomains(connectionId: string, serviceId: string) {
  return useRemoteQuery({
    queryKey: ['service-domains', connectionId, serviceId],
    queryFn: () => apiClient.serviceDomains(connectionId, serviceId),
    refetchInterval: 10_000,
    retry: false,
  });
}

export function useServiceJob(connectionId: string | null, jobId: string) {
  return useRemoteQuery({
    queryKey: ['service-job', connectionId, jobId],
    queryFn: () => apiClient.serviceJob(connectionId as string, jobId),
    enabled: Boolean(connectionId && jobId),
    refetchInterval: 10_000,
    retry: false,
  });
}

export function useIncidents(
  connectionId: string | null,
  enabled: boolean,
  query: ResourceQuery = { limit: 100 },
) {
  return useRemoteQuery({
    queryKey: ['incidents', connectionId, query],
    queryFn: () => apiClient.incidents(connectionId as string, query),
    enabled: enabled && Boolean(connectionId),
    staleTime: 15_000,
    refetchInterval: false,
    retry: false,
  });
}

type SnapshotQuery = {
  data?: unknown;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  dataUpdatedAt: number;
  error?: unknown;
};

function withoutRevokedSnapshot(snapshot: SnapshotQuery, connectionId: string): SnapshotQuery {
  return revokedConnections.has(connectionId) ||
    (snapshot.isError && accessWasRevoked(snapshot.error))
    ? { ...snapshot, data: undefined }
    : snapshot;
}

export type OverviewSourceSnapshot = {
  connection: Connection;
  instances: SnapshotQuery;
  serviceInstances: SnapshotQuery;
  operations: SnapshotQuery;
  events: SnapshotQuery;
  workers: SnapshotQuery;
  incidents: SnapshotQuery;
};

export function useOverviewSourceSnapshots(
  connections: Connection[],
  enabled: boolean,
  refreshKey = '',
): OverviewSourceSnapshot[] {
  const activeConnections = connections.filter((connection) => connection.active);
  useSyncExternalStore(subscribeRemoteAccess, remoteAccessSnapshot, remoteAccessSnapshot);
  const results = useQueries({
    queries: activeConnections.flatMap((connection) => {
      const id = connection.id;
      const options = {
        enabled: enabled && connection.active && !revokedConnections.has(id),
        staleTime: 5_000,
        refetchInterval: enabled && connection.active ? configuredRefreshInterval(10) : false,
        refetchIntervalInBackground: false,
        retry: false,
      } as const;
      return [
        {
          ...options,
          queryKey: ['overview-snapshot', 'instances', id, refreshKey, connectionScope(connection)],
          queryFn: () =>
            apiClient.instances(id, { limit: 200, status: 'all', include_deleted: false }),
        },
        {
          ...options,
          queryKey: ['overview-snapshot', 'service-instances', id, connectionScope(connection)],
          queryFn: () => apiClient.serviceInstances(id, { limit: 100, offset: 0 }),
        },
        {
          ...options,
          queryKey: [
            'overview-snapshot',
            'operations',
            id,
            refreshKey,
            connectionScope(connection),
          ],
          queryFn: () => apiClient.operations(id, { limit: 50 }),
        },
        {
          ...options,
          queryKey: ['overview-snapshot', 'events', id, refreshKey, connectionScope(connection)],
          queryFn: () =>
            apiClient.events(id, { limit: 50, ...(refreshKey ? { refresh: refreshKey } : {}) }),
        },
        {
          ...options,
          queryKey: ['overview-snapshot', 'workers', id, refreshKey, connectionScope(connection)],
          queryFn: () => apiClient.workers(id),
        },
        {
          ...options,
          queryKey: ['overview-snapshot', 'incidents', id, refreshKey, connectionScope(connection)],
          queryFn: () =>
            apiClient.incidents(id, { limit: 50, ...(refreshKey ? { refresh: refreshKey } : {}) }),
        },
      ];
    }),
  });
  useEffect(() => {
    activeConnections.forEach((connection, index) => {
      const start = index * 6;
      const hasUnauthorizedRead = results
        .slice(start, start + 6)
        .some(
          (result) =>
            result.isError && result.error instanceof ApiError && result.error.status === 401,
        );
      if (hasUnauthorizedRead) setConnectionRevoked(connection.id, true);
    });
  }, [activeConnections, results]);
  return activeConnections.map((connection, index) => {
    const start = index * 6;
    return {
      connection,
      instances: withoutRevokedSnapshot(results[start] as SnapshotQuery, connection.id),
      serviceInstances: withoutRevokedSnapshot(results[start + 1] as SnapshotQuery, connection.id),
      operations: withoutRevokedSnapshot(results[start + 2] as SnapshotQuery, connection.id),
      events: withoutRevokedSnapshot(results[start + 3] as SnapshotQuery, connection.id),
      workers: withoutRevokedSnapshot(results[start + 4] as SnapshotQuery, connection.id),
      incidents: withoutRevokedSnapshot(results[start + 5] as SnapshotQuery, connection.id),
    };
  });
}

export function useManagementRead(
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
  enabled: boolean,
  operationId?: string,
  target: 'service' | 'instance' = 'service',
) {
  return useRemoteQuery({
    queryKey: [
      'resource-management',
      connectionId,
      serviceId,
      view,
      operationId,
      ...(target === 'instance' ? [target] : []),
    ],
    queryFn: ({ signal }) =>
      apiClient.managementRead(connectionId, serviceId, view, signal, operationId, target),
    enabled: Boolean(
      connectionId &&
      serviceId &&
      enabled &&
      ((view !== 'operation' && view !== 'projectVariables') || operationId),
    ),
    retry: false,
    refetchInterval: (query) => {
      if (query.state.status === 'error') {
        const error = query.state.error;
        if (error instanceof ApiError && error.status === 429)
          return view === 'operation' || view === 'management'
            ? Math.min(60000, Math.max(15000, error.retryAfterMs ?? 10000))
            : false;
        return error instanceof ApiError && error.status < 500 ? false : 15000;
      }
      if (view === 'management')
        return target === 'service' ? configuredRefreshInterval(15) : false;
      const status = query.state.data?.item.status;
      return view === 'operation' && (status === 'queued' || status === 'running') ? 2500 : false;
    },
    refetchIntervalInBackground: false,
  });
}

export function useRetainedAddresses(connectionId: string, enabled: boolean) {
  return useRemoteQuery({
    queryKey: ['retained-addresses', connectionId],
    queryFn: ({ signal }) => apiClient.retainedAddresses(connectionId, signal),
    enabled,
    retry: false,
  });
}

export function useInstanceMaintenance(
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
  enabled: boolean,
  value?: string,
) {
  return useRemoteQuery({
    queryKey: ['instance-maintenance', connectionId, instanceId, view, value],
    queryFn: ({ signal }) =>
      apiClient.instanceMaintenance(connectionId, instanceId, view, signal, value),
    enabled: Boolean(connectionId && instanceId && enabled),
    retry: false,
    staleTime: view === 'capabilities' ? 60_000 : 15_000,
    refetchInterval: (query) => {
      if (query.state.error) return false;
      if (view === 'metrics') return 60_000;
      const state = query.state.data?.item.status;
      return (view === 'snapshotOperation' || view === 'reinstallOperation') &&
        ['queued', 'running'].includes(String(state))
        ? 2500
        : false;
    },
    refetchIntervalInBackground: false,
  });
}
