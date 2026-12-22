import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { apiClient } from '@iacoc/api-client';
import {
  useInstance,
  useInstancePower,
  useManagementRead,
  useOpenApiDocument,
  useOperation,
  useServiceInstancesForInstance,
} from '../query';
import { InstancePowerActions } from './instance-power-actions';

vi.mock('../query', () => ({
  useInstance: vi.fn(),
  useInstancePower: vi.fn(),
  useManagementRead: vi.fn(),
  useOpenApiDocument: vi.fn(),
  useOperation: vi.fn(),
  useServiceInstancesForInstance: vi.fn(),
}));

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80;
    rows = 24;

    loadAddon() {}
    open() {}
    dispose() {}
    writeln() {}
    write() {}
    focus() {}
    onData() {
      return { dispose() {} };
    }
    onResize() {
      return { dispose() {} };
    }
  },
}));

function show(overrides: Partial<ComponentProps<typeof InstancePowerActions>> = {}) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InstancePowerActions
        connectionId="dev-connection"
        instanceId="vps-123"
        instanceName="qa-vps"
        instanceStatus="stopped"
        connectionAllowed
        csrf="csrf-value"
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(useInstance).mockReturnValue({
    data: { item: { instance_id: 'vps-123', name: 'qa-vps', status: 'stopped' } },
    isError: false,
    refetch: vi.fn(),
  } as never);
  vi.mocked(useInstancePower).mockReturnValue({
    data: { item: { power_state: 'stopped', mutations_available: true } },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  } as never);
  vi.mocked(useOpenApiDocument).mockReturnValue({
    data: {
      document: {
        paths: {
          '/v1/instances/{instance_id}': { delete: {} },
          '/v1/instances/{instance_id}/power/start': { post: {} },
          '/v1/instances/{instance_id}/power/shutdown': { post: {} },
          '/v1/instances/{instance_id}/power/reboot': { post: {} },
        },
      },
    },
    isPending: false,
    isError: false,
  } as never);
  vi.mocked(useServiceInstancesForInstance).mockReturnValue({
    data: [{ service_id: 'svc-123', name: 'n8n', application_id: 'n8n', status: 'ready' }],
    isPending: false,
    isError: false,
  } as never);
  vi.mocked(useManagementRead).mockReturnValue({
    data: { item: { mode: 'managed', scope: ['console-vps'] } },
    isPending: false,
    isError: false,
  } as never);
  vi.mocked(useOperation).mockReturnValue({ data: undefined, isError: false } as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('acciones principales del VPS', () => {
  it('muestra energía, terminal y eliminación desde el mismo resumen', () => {
    show();
    expect(screen.getByRole('button', { name: 'Encender' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Apagar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reiniciar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Terminal' })).toBeDisabled();
    const terminal = screen.getByRole('group', { name: 'Terminal no disponible' });
    expect(terminal).toHaveAttribute('title', expect.stringMatching(/IACP no publica sesiones/i));
    expect(terminal).toHaveAttribute('aria-describedby');
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeEnabled();
  });

  it.each([true, false])('habilita terminal según el alcance efectivo (%s)', (granted) => {
    vi.mocked(useInstance).mockReturnValue({
      data: { item: { instance_id: 'vps-123', name: 'qa-vps', status: 'ready' } },
      isError: false,
      refetch: vi.fn(),
    } as never);
    vi.mocked(useInstancePower).mockReturnValue({
      data: { item: { power_state: 'running', mutations_available: true } },
      isPending: false,
      isError: false,
      refetch: vi.fn(),
    } as never);
    vi.mocked(useOpenApiDocument).mockReturnValue({
      data: {
        document: {
          paths: {
            '/v1/instances/{instance_id}': { delete: {} },
            '/v1/instances/{instance_id}/console-sessions': { post: {} },
          },
        },
      },
      isPending: false,
      isError: false,
    } as never);

    if (!granted)
      vi.mocked(useManagementRead).mockReturnValue({
        data: { item: { mode: 'managed', scope: ['console-container'] } },
        isPending: false,
        isError: false,
      } as never);
    show({ instanceStatus: 'ready' });
    const terminal = screen.getByRole('button', { name: 'Terminal' });
    if (!granted) {
      expect(terminal).toBeDisabled();
      expect(screen.getByRole('group', { name: 'Terminal no disponible' })).toHaveAttribute(
        'title',
        expect.stringContaining('no incluye la consola del VPS'),
      );
      return;
    }
    expect(terminal).toBeEnabled();
    fireEvent.click(terminal);
    expect(screen.getByRole('dialog', { name: 'Terminal del VPS' })).toBeInTheDocument();
    expect(screen.getByText(/sesión temporal de root/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Conectar' })).toBeEnabled();
  });

  it('explica el alcance conjunto y exige el nombre antes de enviar la eliminación', async () => {
    const remove = vi.spyOn(apiClient, 'deleteInstance').mockResolvedValue({
      status: 202,
      result: { operation_id: 'operation-123' },
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar VPS' }));
    const dialog = screen.getByRole('dialog', { name: 'Eliminar VPS y aplicaciones' });
    expect(dialog).toBeInTheDocument();
    expect(
      within(dialog).getByText(/elimina conjuntamente este VPS y las aplicaciones asociadas/i),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Confirmar eliminación' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Para confirmar, escribe el nombre del VPS'), {
      target: { value: 'qa-vps' },
    });
    expect(within(dialog).getByRole('button', { name: 'Confirmar eliminación' })).toBeEnabled();
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar eliminación' }));
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect(remove.mock.calls[0]?.[2]).toEqual({ confirm: true });
    expect(remove.mock.calls[0]?.[4]).toMatch(/^[0-9a-f-]{36}$/u);
  });

  it('mantiene las acciones visibles, pero bloqueadas para una identidad sin permiso', () => {
    show({ csrf: undefined });
    expect(screen.getByRole('button', { name: 'Encender' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeDisabled();
    const actionBar = screen.getByRole('region', { name: 'Acciones principales del VPS' });
    const unavailable = within(actionBar).getByRole('group', {
      name: 'Eliminar VPS no disponible',
    });
    expect(unavailable).toHaveAttribute(
      'title',
      expect.stringMatching(/Tu usuario puede consultar/i),
    );
  });

  it('permite solicitar a IACP el cierre seguro de una provisión fallida sin VMID', () => {
    vi.mocked(useInstance).mockReturnValue({
      data: {
        item: { instance_id: 'vps-123', name: 'qa-vps-failed', status: 'failed', vmid: null },
      },
      isError: false,
      refetch: vi.fn(),
    } as never);
    vi.mocked(useInstancePower).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch: vi.fn(),
    } as never);
    show({ instanceName: 'qa-vps-failed', instanceStatus: 'failed' });
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar VPS' }));
    const dialog = screen.getByRole('dialog', { name: 'Limpiar provisión' });
    expect(dialog).toHaveTextContent('IACP verificará la provisión fallida');
    expect(dialog).toHaveTextContent('reservas o recursos físicos pendientes');
  });

  it('bloquea registros pendientes que IACP no publica como candidatos de limpieza', () => {
    vi.mocked(useInstance).mockReturnValue({
      data: {
        item: { instance_id: 'vps-123', name: 'qa-vps-pending', status: 'pending', vmid: null },
      },
      isError: false,
      refetch: vi.fn(),
    } as never);
    vi.mocked(useInstancePower).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      refetch: vi.fn(),
    } as never);
    show({ instanceName: 'qa-vps-pending', instanceStatus: 'pending' });
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeDisabled();
    expect(
      within(screen.getByRole('region', { name: 'Acciones principales del VPS' })).getByRole(
        'group',
        { name: 'Eliminar VPS no disponible' },
      ),
    ).toHaveAttribute('title', expect.stringMatching(/IACP todavía no confirma/));
  });
});
