import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { apiClient } from '@iacoc/api-client';
import { ServiceDeliveryAction } from './service-delivery-action';

function show(overrides: Partial<Parameters<typeof ServiceDeliveryAction>[0]> = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ServiceDeliveryAction
        connectionId="connection-fixture"
        serviceId="service-fixture"
        status="awaiting_customer"
        credentialsAvailable={false}
        administrator
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.spyOn(apiClient, 'session').mockResolvedValue({
    authenticated: true,
    user: { id: 'admin-fixture', username: 'admin', role: 'Administrador', tenant: 't' },
    csrfToken: 'csrf-fixture',
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('entrega de aplicación', () => {
  it('solo solicita la entrega cuando IACP publica que no hay credenciales pendientes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const deliver = vi.spyOn(apiClient, 'deliverService').mockResolvedValue({
      status: 202,
      idempotencyKey: 'fixture-key',
      result: {},
    });
    show();
    const button = screen.getByRole('button', { name: 'Confirmar entrega' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.setup().click(button);
    expect(confirm).toHaveBeenCalledOnce();

    await waitFor(() =>
      expect(deliver).toHaveBeenCalledWith('connection-fixture', 'service-fixture', 'csrf-fixture'),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'no confirma por sí sola que el servicio ya esté entregado',
    );
    expect(screen.getByRole('button', { name: 'Solicitud enviada' })).toBeDisabled();
  });

  it('oculta la entrega cuando existen credenciales por reclamar o el estado no es elegible', () => {
    const { rerender } = render(
      <QueryClientProvider client={new QueryClient()}>
        <ServiceDeliveryAction
          connectionId="connection-fixture"
          serviceId="service-fixture"
          status="awaiting_customer"
          credentialsAvailable
          administrator
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Entrega de la aplicación' })).toBeNull();
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ServiceDeliveryAction
          connectionId="connection-fixture"
          serviceId="service-fixture"
          status="delivered"
          credentialsAvailable={false}
          administrator
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Entrega de la aplicación' })).toBeNull();
  });
});
