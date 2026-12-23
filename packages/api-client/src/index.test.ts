import { describe, expect, it, vi } from 'vitest';
import { IacocApiClient } from './index';

describe('cliente BFF', () => {
  it('consulta el cursor y recupera páginas del feed de eventos sin caché', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input) === '/api/v2/events/head?connectionId=connection-1')
        return new Response(JSON.stringify({ connectionId: 'connection-1', cursor: 'o4.s7' }), {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        });
      return new Response(
        JSON.stringify({
          connectionId: 'connection-1',
          items: [{ source: 'service', service_id: 'service-1' }],
          next: 'o4.s8',
          hasMore: false,
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        },
      );
    });
    const client = new IacocApiClient();
    await expect(client.eventFeedHead('connection-1')).resolves.toMatchObject({ cursor: 'o4.s7' });
    await expect(
      client.eventFeed('connection-1', { after: 'o4.s7', limit: 25 }),
    ).resolves.toMatchObject({
      next: 'o4.s8',
      hasMore: false,
      items: [{ service_id: 'service-1' }],
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/v2/events/head?connectionId=connection-1',
      expect.objectContaining({ cache: 'no-store', credentials: 'include' }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v2/events/feed?connectionId=connection-1&after=o4.s7&limit=25',
      expect.objectContaining({ cache: 'no-store', credentials: 'include' }),
    );
    fetchMock.mockRestore();
  });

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
    const call = fetchMock.mock.calls[0];
    if (!call) throw new Error('Expected the secret reveal request to call fetch.');
    const [url, init] = call;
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

  it('consulta las credenciales sin caché y solo en una acción autenticada con idempotency key', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          connectionId: 'connection-1',
          item: { serviceId: 'service-1', applicationId: 'hermes', fields: {}, receipt: 'receipt' },
        }),
        {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        },
      ),
    );
    await new IacocApiClient().retrieveServiceCredentials(
      'connection-1',
      'service-1',
      'csrf-token',
      '123e4567-e89b-12d3-a456-426614174000',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/service-instances/service-1/credentials?connectionId=connection-1',
      expect.objectContaining({
        method: 'POST',
        cache: 'no-store',
        credentials: 'include',
        headers: expect.objectContaining({
          'x-csrf-token': 'csrf-token',
          'idempotency-key': '123e4567-e89b-12d3-a456-426614174000',
        }),
      }),
    );
    fetchMock.mockRestore();
  });

  it('envía el recibo y clave idempotente al completar la entrega', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 202, result: { status: 'queued' } }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      }),
    );
    await new IacocApiClient().deliverService(
      'connection-1',
      'service-1',
      'csrf-token',
      'receipt-value',
      '123e4567-e89b-12d3-a456-426614174000',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/service-instances/service-1/deliver?connectionId=connection-1',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-csrf-token': 'csrf-token',
          'x-iacp-credential-receipt': 'receipt-value',
          'idempotency-key': '123e4567-e89b-12d3-a456-426614174000',
        }),
      }),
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

  it('instala en la KVM seleccionada por la ruta fija y conserva la clave de idempotencia', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          connectionId: 'connection-1',
          status: 202,
          item: {
            instance_id: '123e4567-e89b-12d3-a456-426614174001',
            service_id: '123e4567-e89b-12d3-a456-426614174002',
            job_id: '123e4567-e89b-12d3-a456-426614174003',
            operation_id: null,
            status: 'waiting_vm',
          },
        }),
        { status: 202, headers: { 'content-type': 'application/json' } },
      ),
    );
    const key = '123e4567-e89b-12d3-a456-426614174004';
    const request = {
      application_id: 'n8n' as const,
      configuration: {
        access_mode: 'domain' as const,
        admin_user: 'admin',
        agent_mode: 'connected' as const,
        edge_mode: 'dedicated' as const,
        owner_email: 'owner@example.test',
      },
      secrets: { owner_password: 'fixture-only-secret' },
    };
    await new IacocApiClient().installApplicationOnInstance(
      'connection-1',
      '123e4567-e89b-12d3-a456-426614174001',
      request,
      'csrf-token',
      key,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v2/instances/123e4567-e89b-12d3-a456-426614174001/applications?connectionId=connection-1',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-csrf-token': 'csrf-token',
          'idempotency-key': key,
        }),
        body: JSON.stringify(request),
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

it('respeta Retry-After por conexión y no reenvía lecturas durante la espera', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(JSON.stringify({ code: 'IACP_REJECTED' }), {
        status: 429,
        headers: { 'retry-after': '12' },
      }),
  );
  const client = new IacocApiClient();
  try {
    await expect(client.plans('connection-test')).rejects.toMatchObject({
      status: 429,
      retryAfterMs: 12000,
    });
    await expect(client.images('connection-test')).rejects.toMatchObject({
      status: 429,
      code: 'IACP_RATE_LIMIT',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(client.plans('other-connection')).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    now.mockReturnValue(13000);
    await expect(client.plans('connection-test')).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  } finally {
    fetchMock.mockRestore();
    now.mockRestore();
  }
});
