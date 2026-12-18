import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { apiClient } from '@iacoc/api-client';
import { useInstanceMaintenance } from '../query';
import { InstanceReinstall } from './instance-reinstall';

vi.mock('../query', () => ({ useInstanceMaintenance: vi.fn() }));

const operationId = '87af22c4-2875-45bb-8fb8-006bbcc23a79';
const sshKey = 'ssh-ed25519 ' + 'A'.repeat(48) + ' qa';

function show(overrides: Partial<ComponentProps<typeof InstanceReinstall>> = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <InstanceReinstall
        connectionId="dev-connection"
        instanceId="resource-id"
        instanceName="qa-vps"
        currentImageId="ubuntu-22"
        planId="kvm-1"
        images={[]}
        policy={{ reinstall_restrictions: [], applications: [] }}
        policyLoading={false}
        policyFailed={false}
        capabilityAvailable
        accessGranted
        targetReady
        isService={false}
        csrf="csrf-value"
        {...overrides}
      />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.mocked(useInstanceMaintenance).mockReturnValue({
    data: undefined,
    isError: false,
    refetch: vi.fn(),
  } as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('workspace de reinstalación', () => {
  it('exige el nombre exacto y una llave pública, y no solicita contraseña root', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const reinstall = vi.spyOn(apiClient, 'reinstallInstance').mockResolvedValue({
      connectionId: 'dev-connection',
      item: {
        action: 'reinstall',
        status: 'queued',
        snapshot_operation_id: operationId,
        snapshot_name: 'iacp_20261218100000',
        error: null,
        created_at: '2026-12-18T10:00:00Z',
        finished_at: null,
      },
    });
    show();
    const button = screen.getByRole('button', { name: 'Reinstalar y borrar datos' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre exacto del servidor'), {
      target: { value: 'otro-vps' },
    });
    fireEvent.change(screen.getByLabelText(/Llave SSH pública para el nuevo sistema/u), {
      target: { value: sshKey },
    });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre exacto del servidor'), {
      target: { value: 'qa-vps' },
    });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(reinstall).toHaveBeenCalledOnce());
    expect(reinstall.mock.calls[0]?.[2]).toEqual({
      confirmName: 'qa-vps',
      sshPublicKey: sshKey,
      confirm: true,
    });
    expect(JSON.stringify(reinstall.mock.calls[0]?.[2])).not.toContain('password');
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('no presenta el formulario destructivo cuando IACP publica restricciones', () => {
    const protectedView = render(
      <QueryClientProvider client={new QueryClient()}>
        <InstanceReinstall
          connectionId="dev-connection"
          instanceId="resource-id"
          instanceName="qa-vps"
          policy={{ reinstall_restrictions: ['INSTANCE_PROTECTED'], applications: [] }}
          policyLoading={false}
          policyFailed={false}
          capabilityAvailable
          accessGranted
          targetReady
          isService={false}
          csrf="csrf-value"
        />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Reinstalar y borrar datos' })).toBeNull();
    expect(screen.getByText('IACP protege este VPS y no permite reinstalarlo.')).toBeVisible();
    fireEvent.click(screen.getByText('Detalles de diagnóstico'));
    expect(screen.getByText('INSTANCE_PROTECTED')).toBeVisible();
    protectedView.unmount();
    show({ isService: true });
    expect(screen.queryByRole('button', { name: 'Reinstalar y borrar datos' })).toBeNull();
    expect(screen.getByText(/se solicita desde el VPS/i)).toBeVisible();
  });
});
