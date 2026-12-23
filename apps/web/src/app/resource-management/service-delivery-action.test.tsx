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
        applicationId="hermes"
        status="awaiting_customer"
        credentialsAvailable
        credentialsRecoveryPossible={false}
        credentialReceiptRequired={false}
        administrator
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  vi.spyOn(apiClient, 'session').mockResolvedValue({
    authenticated: true,
    user: { id: 'admin-fixture', username: 'admin', role: 'Administrador', tenant: 't' },
    csrfToken: 'csrf-fixture',
  });
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('recibo de credenciales y entrega de aplicación', () => {
  it('consulta bajo demanda, enmascara valores sensibles y no persiste el recibo ni contraseñas', async () => {
    const retrieve = vi.spyOn(apiClient, 'retrieveServiceCredentials').mockResolvedValue({
      connectionId: 'connection-fixture',
      item: {
        serviceId: 'service-fixture',
        applicationId: 'hermes',
        fields: {
          access_url: 'https://agent.example.test/',
          web_username: 'admin',
          web_password: 'fixture-password-value',
        },
        receipt: 'fixture-receipt-value',
      },
    });
    show();
    expect(retrieve).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Consultar credenciales' }));
    await waitFor(() => expect(retrieve).toHaveBeenCalledOnce());
    expect(await screen.findByText('••••••••••••••••')).toBeInTheDocument();
    expect(screen.queryByText('fixture-receipt-value')).toBeNull();
    expect(window.sessionStorage.getItem('iacoc:credentials-idempotency:service-fixture')).toMatch(
      /^[0-9a-f-]{36}$/iu,
    );
    expect(
      window.sessionStorage.getItem('iacoc:credentials-idempotency:service-fixture'),
    ).not.toContain('fixture-password-value');
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Mostrar Contraseña de acceso web' }));
    expect(await screen.findByText('fixture-password-value')).toBeInTheDocument();
  });

  it('solo completa entrega con recibo y confirmación del usuario', async () => {
    vi.spyOn(apiClient, 'retrieveServiceCredentials').mockResolvedValue({
      connectionId: 'connection-fixture',
      item: {
        serviceId: 'service-fixture',
        applicationId: 'hermes',
        fields: { web_username: 'admin', web_password: 'fixture-password-value' },
        receipt: 'fixture-receipt-value',
      },
    });
    const deliver = vi.spyOn(apiClient, 'deliverService').mockResolvedValue({
      status: 202,
      idempotencyKey: 'fixture-key',
      result: { status: 'queued' },
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    show();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Consultar credenciales' }));
    await screen.findByRole('region', { name: 'Credenciales recibidas' });
    const deliverButton = screen.getByRole('button', { name: 'Completar entrega al propietario' });
    expect(deliverButton).toBeDisabled();
    await user.click(screen.getByRole('checkbox'));
    await user.click(deliverButton);
    await waitFor(() =>
      expect(deliver).toHaveBeenCalledWith(
        'connection-fixture',
        'service-fixture',
        'csrf-fixture',
        'fixture-receipt-value',
        expect.stringMatching(/^[0-9a-f-]{36}$/iu),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Entrega aceptada');
    expect(
      window.sessionStorage.getItem('iacoc:credentials-idempotency:service-fixture'),
    ).toBeNull();
  });

  it('permite recuperar usando la clave original sin crear una nueva', async () => {
    window.sessionStorage.setItem(
      'iacoc:credentials-idempotency:service-fixture',
      '123e4567-e89b-12d3-a456-426614174000',
    );
    const retrieve = vi.spyOn(apiClient, 'retrieveServiceCredentials').mockResolvedValue({
      connectionId: 'connection-fixture',
      item: {
        serviceId: 'service-fixture',
        applicationId: 'hermes',
        fields: { gateway_token: 'fixture-gateway-token' },
        receipt: 'fixture-receipt-value',
      },
    });
    show({
      credentialsAvailable: false,
      credentialsRecoveryPossible: true,
      credentialReceiptRequired: true,
    });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Recuperar credenciales' }));
    await waitFor(() =>
      expect(retrieve).toHaveBeenCalledWith(
        'connection-fixture',
        'service-fixture',
        'csrf-fixture',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    );
  });

  it('explica cuando no hay credenciales recuperables y oculta la acción fuera de awaiting_customer', () => {
    const { rerender } = render(
      <QueryClientProvider client={new QueryClient()}>
        <ServiceDeliveryAction
          connectionId="connection-fixture"
          serviceId="service-fixture"
          applicationId="n8n"
          status="awaiting_customer"
          credentialsAvailable={false}
          credentialsRecoveryPossible={false}
          credentialReceiptRequired
          administrator
        />
      </QueryClientProvider>,
    );
    expect(
      screen.getByText(/Las credenciales ya no se pueden recuperar en esta pestaña\./u),
    ).toBeInTheDocument();
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ServiceDeliveryAction
          connectionId="connection-fixture"
          serviceId="service-fixture"
          applicationId="n8n"
          status="delivered"
          credentialsAvailable={false}
          credentialsRecoveryPossible={false}
          credentialReceiptRequired
          administrator
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('region', { name: 'Credenciales y entrega' })).toBeNull();
  });

  it('permite releer las credenciales después de la entrega sin ofrecer entregar otra vez', async () => {
    vi.spyOn(apiClient, 'retrieveServiceCredentials').mockResolvedValue({
      connectionId: 'connection-fixture',
      item: {
        serviceId: 'service-fixture',
        applicationId: 'nextcloud',
        fields: { admin_user: 'admin', admin_password: 'fixture-password-value' },
        receipt: 'fixture-receipt-value',
      },
    });
    show({ status: 'delivered', applicationId: 'nextcloud' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Consultar credenciales' }));
    expect(await screen.findByText('admin')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Completar entrega/ })).toBeNull();
  });

  it('explica que hay que sustituirlas cuando IACP no las conservó', () => {
    show({ status: 'delivered', credentialsAvailable: false });
    expect(
      screen.getByText(
        /Las credenciales de esta entrega no se guardaron\. Cámbialas en Variables y secretos\./,
      ),
    ).toBeInTheDocument();
  });
});
