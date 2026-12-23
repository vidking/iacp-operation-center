import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { InstanceFirewall } from './instance-firewall';

const connectionId = 'fixture-connection';
const instanceId = '0193bc8e-2f14-7c09-a1d2-311e5b738522';
const ruleId = '123456abcdef';
const capabilities = {
  firewall: true,
  setFirewall: true,
  addFirewallRule: true,
  updateFirewallRule: true,
  removeFirewallRule: true,
};

let current = {
  instance_id: instanceId,
  scope: 'guest' as const,
  enabled: false,
  default_inbound: 'drop' as const,
  rules: [] as Record<string, unknown>[],
  active: false,
  changed: false,
  protected_ports: [22, 80, 443],
  capabilities,
};

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <InstanceFirewall
        connectionId={connectionId}
        instanceId={instanceId}
        enabled
        csrf="fixture-csrf"
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  current = {
    instance_id: instanceId,
    scope: 'guest',
    enabled: false,
    default_inbound: 'drop',
    rules: [],
    active: false,
    changed: false,
    protected_ports: [22, 80, 443],
    capabilities,
  };
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  vi.spyOn(apiClient, 'instanceMaintenance').mockImplementation(async (connection, id) => ({
    connectionId: connection,
    item: { ...current, instance_id: id },
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('firewall de la instancia', () => {
  it('consulta estado real y aplica la política mediante el comando autorizado', async () => {
    const change = vi
      .spyOn(apiClient, 'changeFirewall')
      .mockImplementation(async (connection, id, input) => {
        expect(connection).toBe(connectionId);
        expect(id).toBe(instanceId);
        expect(input).toMatchObject({ action: 'settings', enabled: true, defaultInbound: 'drop' });
        current = { ...current, enabled: true, active: true, changed: true };
        return { connectionId, item: current };
      });
    show();
    fireEvent.click(await screen.findByRole('button', { name: '+ Crear cortafuegos' }));
    expect(await screen.findByText('Puertos protegidos')).toBeInTheDocument();
    expect(screen.getByText('22, 80, 443')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Estado del firewall'), { target: { value: 'true' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar política' }));
    await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Activo')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Firewall actualizado.');
  });

  it('impide proponer una regla que bloquee un puerto protegido', async () => {
    const change = vi.spyOn(apiClient, 'changeFirewall');
    show();
    fireEvent.click(await screen.findByRole('button', { name: '+ Crear cortafuegos' }));
    fireEvent.click(await screen.findByText('Añadir regla'));
    fireEvent.change(screen.getByLabelText('Acción'), { target: { value: 'drop' } });
    fireEvent.change(screen.getByLabelText('Puerto inicial'), { target: { value: '22' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('puerto protegido');
    expect(screen.getByRole('button', { name: 'Crear regla' })).toBeDisabled();
    expect(change).not.toHaveBeenCalled();
  });

  it('ofrece alta, edición y eliminación de reglas y conserva los permisos del BFF', async () => {
    const change = vi
      .spyOn(apiClient, 'changeFirewall')
      .mockImplementation(async (_connection, _id, input) => {
        if (input.action === 'addRule') {
          current = {
            ...current,
            rules: [{ rule_id: ruleId, ...input.rule }],
            changed: true,
          };
        } else if (input.action === 'removeRule') {
          current = { ...current, rules: [], changed: true };
        }
        return { connectionId, item: current };
      });
    show();
    fireEvent.click(await screen.findByRole('button', { name: '+ Crear cortafuegos' }));
    fireEvent.click(await screen.findByText('Añadir regla'));
    fireEvent.change(screen.getByLabelText('Puerto inicial'), { target: { value: '8443' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear regla' }));
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith(
        connectionId,
        instanceId,
        expect.objectContaining({ action: 'addRule', confirm: true }),
        'fixture-csrf',
      ),
    );
    const ruleRow = await screen.findByRole('row', { name: /Permitir TCP 8443/ });
    const cells = within(ruleRow).getAllByRole('cell');
    expect(cells).toHaveLength(6);
    expect(cells[1]).toHaveTextContent('TCP');
    expect(cells[2]).toHaveTextContent('8443');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    await waitFor(() =>
      expect(change).toHaveBeenLastCalledWith(
        connectionId,
        instanceId,
        { action: 'removeRule', ruleId, confirm: true },
        'fixture-csrf',
      ),
    );
    await waitFor(() =>
      expect(screen.getByText('No hay reglas personalizadas.')).toBeInTheDocument(),
    );
  });
});
