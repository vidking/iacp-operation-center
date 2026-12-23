import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps, ReactNode } from 'react';
import { apiClient } from '@iacoc/api-client';
import {
  useInstance,
  useInstancePower,
  useOpenApiDocument,
  useOperation,
  useServiceInstancesForInstance,
} from '../query';
import { InstancePowerActions } from './instance-power-actions';

vi.mock('./console-link', () => ({
  ConsoleLink: ({ instanceId, children }: { instanceId: string; children: ReactNode }) => (
    <a href={`/app/console/${instanceId}`}>{children}</a>
  ),
}));

vi.mock('../query', () => ({
  useInstance: vi.fn(),
  useInstancePower: vi.fn(),
  useOpenApiDocument: vi.fn(),
  useOperation: vi.fn(),
  useServiceInstancesForInstance: vi.fn(),
}));

function show(overrides: Partial<ComponentProps<typeof InstancePowerActions>> = {}) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InstancePowerActions
        connectionId="dev-connection"
        instanceId="vps-123"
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
    data: { item: { instance_id: 'vps-123', name: 'qa-vps', vmid: 40001, status: 'stopped' } },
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
    expect(screen.getByRole('button', { name: 'Consola web' })).toBeDisabled();
    const terminal = screen.getByRole('group', { name: 'Terminal no disponible' });
    expect(terminal).toHaveAttribute(
      'title',
      expect.stringMatching(/La consola no está disponible para esta conexión\./i),
    );
    expect(terminal).toHaveAttribute('aria-describedby');
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeEnabled();
  });

  it('permite terminal al propietario según el contrato publicado por IACP', () => {
    vi.mocked(useInstance).mockReturnValue({
      data: { item: { instance_id: 'vps-123', name: 'qa-vps', vmid: 40001, status: 'ready' } },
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

    show({ instanceStatus: 'ready' });
    expect(screen.getByRole('link', { name: 'Consola web' })).toHaveAttribute(
      'href',
      '/app/console/vps-123',
    );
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
      within(dialog).getByText(/Se eliminan el VPS y sus aplicaciones\./i),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Confirmar eliminación' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Para confirmar, escribe el nombre del VPS'), {
      target: { value: 'srv40001' },
    });
    expect(within(dialog).getByRole('button', { name: 'Confirmar eliminación' })).toBeEnabled();
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar eliminación' }));
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect(remove.mock.calls[0]?.[2]).toEqual({ confirm: true });
    expect(remove.mock.calls[0]?.[4]).toMatch(/^[0-9a-f-]{36}$/u);
  });

  it('deja de consultar la energía del VPS al aceptarse la eliminación', async () => {
    vi.spyOn(apiClient, 'deleteInstance').mockResolvedValue({
      status: 202,
      result: { operation_id: 'operation-123' },
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar VPS' }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'srv40001' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar eliminación' }));
    await waitFor(() => expect(vi.mocked(useInstancePower).mock.lastCall?.[2]).toBe(false));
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
    show({ instanceStatus: 'failed' });
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar VPS' }));
    const dialog = screen.getByRole('dialog', { name: 'Limpiar provisión' });
    expect(dialog).toHaveTextContent('Se verificará la instalación fallida antes de cerrarla.');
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
    show({ instanceStatus: 'pending' });
    expect(screen.getByRole('button', { name: 'Eliminar VPS' })).toBeDisabled();
    expect(
      within(screen.getByRole('region', { name: 'Acciones principales del VPS' })).getByRole(
        'group',
        { name: 'Eliminar VPS no disponible' },
      ),
    ).toHaveAttribute('title', expect.stringMatching(/El VPS todavía no se puede eliminar\./));
  });
});
