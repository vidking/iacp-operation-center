import { describe, expect, it, vi } from 'vitest';
import { IacocApiClient } from './index';

describe('cliente BFF', () => {
  it('usa rutas internas y credenciales de sesión sin exponer secretos', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          authenticated: false,
          user: null,
          csrfToken: null,
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    await new IacocApiClient().session();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/session',
      expect.objectContaining({ credentials: 'include' }),
    );
    fetchMock.mockRestore();
  });

  it('envía exactamente la activación single-tenant confirmada', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ active: true, scopeConfirmed: true, mode: 'LIVE' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await new IacocApiClient().activateConnection('connection-1', 'csrf-token', {
      action: 'activate',
      confirmSingleTenant: true,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/connections/connection-1/activate',
      expect.objectContaining({
        body: '{"action":"activate","confirmSingleTenant":true}',
      }),
    );
    fetchMock.mockRestore();
  });

  it('elimina una conexión con método DELETE y protección CSRF', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await new IacocApiClient().deleteConnection('connection/1', 'csrf-token');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/connections/connection%2F1',
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-token' }),
      }),
    );
    fetchMock.mockRestore();
  });

  it('solicita revelar un secreto por POST sin incluir su nombre en la URL y sin caché', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          connectionId: 'connection-1',
          item: {
            service_id: '123e4567-e89b-12d3-a456-426614174000',
            name: 'API_SECRET',
            sensitive: true,
            value: 'fixture-secret-value',
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
    );
    const controller = new AbortController();
    await new IacocApiClient().revealEnvironmentSecret(
      'connection-1',
      '123e4567-e89b-12d3-a456-426614174000',
      'API_SECRET',
      'csrf-token',
      controller.signal,
    );
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).not.toContain('API_SECRET');
    expect(init).toEqual(
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-token' }),
        body: '{"name":"API_SECRET"}',
        signal: controller.signal,
      }),
    );
    fetchMock.mockRestore();
  });

  it('lee el detalle técnico de una instancia por su UUID publicado', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ connectionId: 'connection-1', item: { ip_addresses: ['192.0.2.8'] } }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      );
    await new IacocApiClient().instance('connection-1', 'instance/1');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/instances/instance%2F1?connectionId=connection-1',
      expect.objectContaining({ credentials: 'include' }),
    );
    fetchMock.mockRestore();
  });

  it('lee la red KVM por el identificador de la instancia', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ connectionId: 'connection-1', item: { observed_ipv4: ['192.0.2.8'] } }),
        {
          status: 200,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );
    await new IacocApiClient().instanceEvidence('connection-1', 'instance/1', 'network');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/instances/instance%2F1/network?connectionId=connection-1',
      expect.objectContaining({ credentials: 'include' }),
    );
    fetchMock.mockRestore();
  });

  it('reutiliza la idempotency key de la intención KVM en el BFF', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 202,
          idempotencyKey: '123e4567-e89b-12d3-a456-426614174000',
          result: {},
        }),
        {
          status: 202,
          headers: { 'content-type': 'application/json' },
        },
      ),
    );
    const key = '123e4567-e89b-12d3-a456-426614174000';
    await new IacocApiClient().provisionInstance(
      {
        connectionId: '123e4567-e89b-12d3-a456-426614174001',
        name: 'iacoc-test-vm',
        planId: 'kvm-1',
        imageId: 'ubuntu-2404',
        networkProfile: 'lab_dhcp',
        rootPassword: 'a temporary secret',
        startOnCreate: true,
        accessMode: 'managed-ssh',
        access: { sshPublicKeys: [] },
      },
      'csrf-token',
      key,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/instances',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-csrf-token': 'csrf-token',
          'Idempotency-Key': key,
        }),
      }),
    );
    fetchMock.mockRestore();
  });

  it('usa el BFF para registrar y seguir campañas de prueba con CSRF', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ connectionId: 'connection-1', items: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const client = new IacocApiClient();
    const input = {
      run_id: '123456789',
      duration_seconds: 300,
      cases: [{ name: 'kvm-prueba-123', application: 'kvm' as const }],
    };
    await client.createTestCampaign('connection-1', input, 'csrf-token');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/test-campaigns?connectionId=connection-1',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'x-csrf-token': 'csrf-token' }),
        body: JSON.stringify(input),
      }),
    );
    fetchMock.mockRestore();
  });
});
