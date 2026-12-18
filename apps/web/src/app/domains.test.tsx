import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient } from '@iacoc/api-client';
import { DomainAvailabilityCheck, ServiceDomainsPanel } from './domains';

const connectionId = 'fixture-connection';
const serviceId = 'fixture-service';
const domain = {
  domain_id: 'fixture-domain',
  fqdn: 'app.cliente.com',
  mode: 'external' as const,
  primary: false,
  status: 'pending_verification',
  tls_status: 'not_configured',
  access_url: null,
  redirect_target: null,
  expires_at: '2026-12-08T10:00:00.000Z',
  generation: 1,
  records: [
    { type: 'A' as const, name: 'app.cliente.com', value: '203.0.113.10', ttl: 300 },
    { type: 'TXT' as const, name: '_iacp-verification.app.cliente.com', value: 'reto', ttl: 300 },
  ],
  guest_action: null,
  publication_verification: null,
};

function show(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function panel(canOperate: boolean) {
  show(
    <ServiceDomainsPanel
      connectionId={connectionId}
      serviceId={serviceId}
      canOperate={canOperate}
    />,
  );
}

beforeEach(() => {
  vi.spyOn(apiClient, 'session').mockResolvedValue({
    authenticated: true,
    user: { id: 'u', username: 'admin.test', role: 'Administrador', tenant: 't' },
    csrfToken: 'fixture-csrf',
  });
  vi.spyOn(apiClient, 'serviceDomains').mockResolvedValue({
    connectionId,
    item: { primary: null, active_primary: null, domains: [domain] },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('dominios de servicios', () => {
  it('entrega el código de emparejamiento DNS una sola vez desde la GUI', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(apiClient, 'serviceDomains').mockResolvedValue({
      connectionId,
      item: {
        primary: null,
        active_primary: null,
        domains: [
          {
            ...domain,
            guest_action: {
              application: 'n8n',
              authorization_after_handoff: 'guest_signature_required' as const,
              operations: [
                {
                  action: 'activate' as const,
                  label: 'Activar con el propietario',
                  verification_path: null,
                },
              ],
            },
          },
        ],
      },
    });
    vi.spyOn(apiClient, 'domainGrants').mockResolvedValue({ connectionId, items: [] });
    const create = vi.spyOn(apiClient, 'offerDomainGrant').mockResolvedValue({
      status: 201,
      idempotencyKey: 'fixture-key',
      result: {
        grant_id: '5863caca-bf40-4a64-bdd0-fb5f98c0b22a',
        service_id: serviceId,
        domain_id: domain.domain_id,
        action: 'activate',
        expires_at: '2026-12-18T12:15:00Z',
        state: 'offered',
        pairing_code: 'x'.repeat(43),
      },
    });
    show(
      <ServiceDomainsPanel
        connectionId={connectionId}
        serviceId={serviceId}
        canOperate
        canManageDelegations
      />,
    );

    fireEvent.click(await screen.findByText('Delegaciones DNS'));
    fireEvent.click(await screen.findByRole('button', { name: 'Activar con el propietario' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        connectionId,
        serviceId,
        domain.domain_id,
        { action: 'activate', ttl_seconds: 900 },
        'fixture-csrf',
      ),
    );
    const code = await screen.findByLabelText('Código de un solo uso');
    expect(code).toHaveAttribute('type', 'password');
    expect(code).toHaveValue('x'.repeat(43));
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar código' }));
    expect(code).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Cerrar y ocultar' })).toBeVisible();
  });

  it('lee las concesiones al abrir la sección y confirma antes de reconciliar', async () => {
    const list = vi.spyOn(apiClient, 'domainGrants').mockResolvedValue({
      connectionId,
      items: [
        {
          grant_id: 'grant-fixture',
          service_id: serviceId,
          domain_id: domain.domain_id,
          action: 'activate-alias',
          state: 'applied',
          expires_at: domain.expires_at,
        },
      ],
    });
    const reconcile = vi.spyOn(apiClient, 'reconcileDomainGrant').mockResolvedValue({
      status: 200,
      idempotencyKey: 'fixture',
      result: { state: 'verified' },
    });
    const consent = vi.spyOn(window, 'confirm').mockReturnValue(false);
    show(
      <ServiceDomainsPanel
        connectionId={connectionId}
        serviceId={serviceId}
        canOperate={false}
        canManageDelegations
      />,
    );
    const summary = await screen.findByText('Delegaciones DNS');
    expect(list).not.toHaveBeenCalled();
    const details = summary.closest('details')!;
    details.open = true;
    fireEvent(details, new Event('toggle'));
    const button = await screen.findByRole('button', { name: 'Verificar resultado' });
    fireEvent.click(button);
    expect(reconcile).not.toHaveBeenCalled();
    consent.mockReturnValue(true);
    fireEvent.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('Estado publicado por IACP');
    expect(reconcile).toHaveBeenCalledWith(
      connectionId,
      serviceId,
      domain.domain_id,
      'grant-fixture',
      'fixture-csrf',
    );
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it('muestra los registros DNS y no ofrece acciones sin permiso', async () => {
    panel(false);
    expect(await screen.findByRole('article', { name: domain.fqdn })).toHaveTextContent(
      '_iacp-verification.app.cliente.com',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('confirma antes de desvincular y conserva el código de IACP', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const detach = vi
      .spyOn(apiClient, 'detachServiceDomain')
      .mockRejectedValue(
        new ApiError(
          409,
          'SERVICE_DOMAIN_RESTORE_PRIMARY_FIRST',
          'SERVICE_DOMAIN_RESTORE_PRIMARY_FIRST',
        ),
      );
    panel(true);
    const button = await screen.findByRole('button', { name: 'Desvincular' });
    fireEvent.click(button);
    expect(detach).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'SERVICE_DOMAIN_RESTORE_PRIMARY_FIRST',
    );
    expect(detach).toHaveBeenCalledWith(
      connectionId,
      serviceId,
      domain.domain_id,
      true,
      'fixture-csrf',
    );
  });

  it('vincula, verifica cada modalidad y confirma principal y renovación', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const attach = vi.spyOn(apiClient, 'attachServiceDomain').mockResolvedValue({
      status: 201,
      idempotencyKey: 'k',
      result: { domain_id: domain.domain_id, domain: 'nuevo.cliente.com' },
    });
    const verify = vi.spyOn(apiClient, 'verifyServiceDomain').mockResolvedValue({
      status: 200,
      idempotencyKey: 'k',
      result: { domain_id: domain.domain_id, status: 'fixture_status' },
    });
    panel(true);
    fireEvent.change(await screen.findByLabelText('Dominio externo'), {
      target: { value: ' Nuevo.Cliente.com. ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Vincular dominio externo' }));
    await waitFor(() =>
      expect(attach).toHaveBeenCalledWith(
        connectionId,
        serviceId,
        'nuevo.cliente.com',
        'fixture-csrf',
      ),
    );
    const actions = [
      ['Verificar DNS', 'verify'],
      ['Verificar redirección', 'verify-redirect'],
      ['Verificar alias', 'verify-alias'],
      ['Verificar principal', 'verify-primary'],
      ['Renovar reto', 'challenge'],
    ] as const;
    for (const [label, action] of actions) {
      const button = screen.getByRole('button', { name: label });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() =>
        expect(verify).toHaveBeenLastCalledWith(
          connectionId,
          serviceId,
          domain.domain_id,
          action,
          'fixture-csrf',
        ),
      );
    }
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('consulta la disponibilidad y la declara provisional', async () => {
    vi.spyOn(apiClient, 'domainAvailability').mockResolvedValue({
      connectionId,
      item: { fqdn: 'demo.fixture.com', available: true, provisional: true },
    });
    show(<DomainAvailabilityCheck connectionId={connectionId} />);
    fireEvent.change(screen.getByLabelText('Subdominio'), { target: { value: 'demo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Consultar disponibilidad' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'demo.fixture.com: disponible. Resultado provisional',
    );
  });
});
