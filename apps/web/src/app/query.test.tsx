import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient } from '@iacoc/api-client';
import type { Connection } from '@iacoc/contracts';
import { useConnections, useImages, usePlans } from './query';

const connection = (credentialVersion: number): Connection => ({
  id: 'connection-cache-test',
  name: 'DEV fixture',
  endpoint: 'https://dev-iac.fixture.invalid',
  kind: 'controlplane-v2',
  status: 'active',
  scopeConfirmed: true,
  mode: 'LIVE',
  active: true,
  tenantId: null,
  tenantPublished: false,
  dependencies: 'not-published',
  lastValidationAt: null,
  evidenceAt: null,
  credentialVersion,
  contractFingerprint: null,
});

function wrapper(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

function newQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('aislamiento del caché remoto', () => {
  it('limpia la lectura remota cuando cambia el endpoint, ambiente o credencial', async () => {
    let current = connection(1);
    vi.spyOn(apiClient, 'connections').mockImplementation(async () => [current]);
    vi.spyOn(apiClient, 'plans').mockImplementation(async (connectionId) => ({
      connectionId,
      items: [{ plan_id: `plan-v${current.credentialVersion}` }],
    }));
    const client = newQueryClient();
    const hook = renderHook(
      () => ({ connections: useConnections(true), plans: usePlans(current.id, true) }),
      { wrapper: wrapper(client) },
    );

    await waitFor(() =>
      expect(hook.result.current.connections.data?.[0]?.credentialVersion).toBe(1),
    );
    await waitFor(() => expect(hook.result.current.plans.data?.items[0]?.plan_id).toBe('plan-v1'));

    current = { ...connection(2), endpoint: 'https://dev-next.fixture.invalid' };
    await act(async () => {
      await hook.result.current.connections.refetch();
    });
    await waitFor(() => expect(hook.result.current.plans.data?.items[0]?.plan_id).toBe('plan-v2'));

    const plans = client.getQueryCache().findAll({ queryKey: ['plans', current.id] });
    expect(plans).toHaveLength(1);
    expect(plans[0]?.state.data).toMatchObject({ items: [{ plan_id: 'plan-v2' }] });
  });

  it('oculta la última lectura retenida después de una revocación 401/403', async () => {
    let reads = 0;
    vi.spyOn(apiClient, 'plans').mockImplementation(async (connectionId) => {
      reads += 1;
      if (reads > 1) throw new ApiError(401, 'UPSTREAM_UNAUTHORIZED', 'UPSTREAM_UNAUTHORIZED');
      return { connectionId, items: [{ plan_id: 'plan-secret-scope' }] };
    });
    vi.spyOn(apiClient, 'images').mockImplementation(async (connectionId) => ({
      connectionId,
      items: [{ image_id: 'image-secret-scope' }],
    }));
    const client = newQueryClient();
    const hook = renderHook(
      () => ({
        plans: usePlans('connection-revoked-test', true),
        images: useImages('connection-revoked-test', true),
      }),
      { wrapper: wrapper(client) },
    );

    await waitFor(() =>
      expect(hook.result.current.plans.data?.items[0]?.plan_id).toBe('plan-secret-scope'),
    );
    await waitFor(() =>
      expect(hook.result.current.images.data?.items[0]?.image_id).toBe('image-secret-scope'),
    );
    await act(async () => {
      await hook.result.current.plans.refetch();
    });
    await waitFor(() => expect(hook.result.current.plans.isError).toBe(true));
    expect(hook.result.current.plans.data).toBeUndefined();
    expect(hook.result.current.images.data).toBeUndefined();
  });
});
