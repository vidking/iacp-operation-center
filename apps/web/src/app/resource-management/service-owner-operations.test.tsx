import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { ServiceOwnerOperations } from './service-owner-operations';

const connectionId = 'connection-fixture';
const serviceId = '72c300a8-84e4-4e93-b349-c2c63914a8a0';
const result = {
  grant_id: '5863caca-bf40-4a64-bdd0-fb5f98c0b22a',
  service_id: serviceId,
  domain_id: null,
  instance_id: 'ac4ea3cf-58b9-4621-8e18-37207b639a85',
  application: 'hermes',
  action: 'set-model' as const,
  expires_at: '2026-12-18T12:15:00Z',
  scope: 'owner-action',
  identity_generation: '1',
  state: 'offered' as const,
  pairing_code: 'fixture-one-time-code',
};

function show(administrator = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ServiceOwnerOperations
        connectionId={connectionId}
        serviceId={serviceId}
        applicationId="hermes"
        serviceStatus="delivered"
        service={{
          application_id: 'hermes',
          configuration: {
            agent_bootstrap: { model: { provider: 'openai', model_id: 'gpt-5.6-luna' } },
          },
        }}
        administrator={administrator}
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
  vi.spyOn(apiClient, 'serviceDelegations').mockResolvedValue({
    connectionId,
    item: {
      delegations: [],
      capabilities: {
        agent_model: { status: 'available', actions: ['set-model'], applications: ['hermes'] },
      },
    },
  } as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('autorizaciones del propietario publicadas por IACP', () => {
  it('solicita solo acciones anunciadas y conserva el código temporal en la vista', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const create = vi.spyOn(apiClient, 'createOwnerDelegation').mockResolvedValue({
      status: 201,
      result,
    });
    show();

    fireEvent.change(await screen.findByLabelText('Acción disponible en IACP'), {
      target: { value: 'set-model' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear autorización temporal' }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        connectionId,
        serviceId,
        expect.objectContaining({
          action: 'set-model',
          provider: 'openai',
          model_id: 'gpt-5.6-luna',
        }),
        'csrf-fixture',
      ),
    );
    const code = await screen.findByLabelText('Código de un solo uso');
    expect(code).toHaveAttribute('type', 'password');
    expect(code).toHaveValue('fixture-one-time-code');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar código' }));
    expect(code).toHaveAttribute('type', 'text');
  });

  it('no permite solicitar una acción con una sesión que no es Administrador', async () => {
    show(false);
    expect(await screen.findByLabelText('Acción disponible en IACP')).toBeDisabled();
    expect(screen.getByText(/Se requiere el rol Administrador/u)).toBeVisible();
  });
});
