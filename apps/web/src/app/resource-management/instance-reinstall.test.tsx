import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { apiClient } from '@iacoc/api-client';
import { useApplications, useInstanceMaintenance } from '../query';
import { InstanceReinstall } from './instance-reinstall';

vi.mock('../query', () => ({ useInstanceMaintenance: vi.fn(), useApplications: vi.fn() }));

const operationId = '87af22c4-2875-45bb-8fb8-006bbcc23a79';
const serviceId = 'ea79c42d-a5b3-4b3a-95c8-2938ce5d970e';
const sshKey = 'ssh-ed25519 ' + 'A'.repeat(48) + ' qa';
const impact = {
  operation: 'reinstall',
  destructive: true,
  destroys_vm: false,
  available: true,
  restrictions: [],
  confirmation: { required: true, fields: ['confirm_name'], confirm_name: 'qa-vps' },
  image: { current: 'ubuntu-22', choices: ['ubuntu-22', 'ubuntu-24'] },
  applications: [],
  options: {},
  impact: {
    destroyed: ['disco y datos', 'snapshots IACP', 'credenciales anteriores'],
    preserved: ['VMID', 'IP', 'nombre y plan'],
    domain: { fqdn: null, effect: 'sin dominio publicado' },
    rollback: 'El disco se conserva hasta verificar el nuevo arranque.',
  },
};
const managedN8n = {
  application_id: 'n8n',
  display_name: 'n8n',
  enabled: true,
  supported_image_ids: ['ubuntu-22', 'ubuntu-24'],
  ui_schema: {
    groups: [
      {
        id: 'application',
        fields: [
          {
            path: 'configuration.owner_email',
            type: 'email',
            label: 'Correo del propietario',
            required: true,
          },
          {
            path: 'secrets.owner_password',
            type: 'secret',
            label: 'Contraseña de aplicación',
            required: true,
          },
        ],
      },
    ],
  },
};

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
        images={[
          { image_id: 'ubuntu-22', display_name: 'Ubuntu 22.04' },
          { image_id: 'ubuntu-24', display_name: 'Ubuntu 24.04' },
        ]}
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
  vi.mocked(useApplications).mockReturnValue({
    data: { items: [] },
    isError: false,
    isPending: false,
  } as never);
  vi.mocked(useInstanceMaintenance).mockImplementation(
    (_connection, _instance, view) =>
      ({
        data: view === 'reinstallImpact' ? { item: impact } : undefined,
        isError: false,
        isPending: false,
        refetch: vi.fn(),
      }) as never,
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('workspace de reinstalación', () => {
  it('consulta y presenta el impacto publicado; exige nombre y acceso nuevo', async () => {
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
    expect(screen.getByText('Se eliminará')).toBeVisible();
    expect(screen.getByText('Se conservará')).toBeVisible();
    const button = screen.getByRole('button', { name: 'Reinstalar y borrar datos' });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre exacto para confirmar'), {
      target: { value: 'otro-vps' },
    });
    fireEvent.change(screen.getByLabelText(/Llave pública SSH/u), {
      target: { value: sshKey },
    });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre exacto para confirmar'), {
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
    expect(confirm).toHaveBeenCalledOnce();
  });

  it('acepta contraseña root nueva como único método de acceso y la borra después del envío', async () => {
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
    fireEvent.change(screen.getByLabelText('Nombre exacto para confirmar'), {
      target: { value: 'qa-vps' },
    });
    fireEvent.change(screen.getByLabelText(/Contraseña nueva de root/u), {
      target: { value: 'temporary-root-test-password' },
    });
    const button = screen.getByRole('button', { name: 'Reinstalar y borrar datos' });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(reinstall).toHaveBeenCalledOnce());
    expect(reinstall.mock.calls[0]?.[2]).toMatchObject({
      confirmName: 'qa-vps',
      rootPassword: 'temporary-root-test-password',
      confirm: true,
    });
    await waitFor(() => expect(screen.getByLabelText(/Contraseña nueva de root/u)).toHaveValue(''));
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
    expect(confirm).toHaveBeenCalledOnce();
  });

  it(
    'permite encadenar configuración publicada y exige retirar la app viva explícitamente',
    { timeout: 15_000 },
    async () => {
      vi.mocked(useApplications).mockReturnValue({
        data: { items: [managedN8n] },
        isError: false,
        isPending: false,
      } as never);
      vi.mocked(useInstanceMaintenance).mockImplementation(
        (_connection, _instance, view) =>
          ({
            data:
              view === 'reinstallImpact'
                ? {
                    item: {
                      ...impact,
                      confirmation: {
                        ...impact.confirmation,
                        fields: ['confirm_name', 'retire_application'],
                      },
                      applications: [{ service_id: serviceId, application_id: 'n8n' }],
                    },
                  }
                : undefined,
            isError: false,
            isPending: false,
            refetch: vi.fn(),
          }) as never,
      );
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
      expect(screen.getByText(/Aplicación asociada: n8n/)).toBeVisible();
      expect(screen.getByRole('button', { name: 'Reinstalar y borrar datos' })).toBeDisabled();
      fireEvent.click(
        screen.getByLabelText(/Confirmo retirar la aplicación actual y sus volúmenes/u),
      );
      fireEvent.change(screen.getByLabelText('Nombre exacto para confirmar'), {
        target: { value: 'qa-vps' },
      });
      fireEvent.change(screen.getByLabelText(/Llave pública SSH/u), {
        target: { value: sshKey },
      });
      fireEvent.change(screen.getByLabelText('Aplicación'), { target: { value: 'n8n' } });
      fireEvent.change(
        await screen.findByLabelText('Correo del propietario', { exact: false }, { timeout: 5000 }),
        { target: { value: 'qa@example.invalid' } },
      );
      fireEvent.change(
        await screen.findByLabelText(/Contraseña de aplicación/u, {}, { timeout: 5000 }),
        {
          target: { value: 'temporary-test-only-password' },
        },
      );
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Reinstalar y borrar datos' })).toBeEnabled(),
      );
      fireEvent.click(screen.getByRole('button', { name: 'Reinstalar y borrar datos' }));
      await waitFor(() => expect(reinstall).toHaveBeenCalledOnce());
      const sent = reinstall.mock.calls[0]?.[2];
      expect(sent).toMatchObject({
        confirmName: 'qa-vps',
        sshPublicKey: sshKey,
        retireApplication: true,
        application: {
          application_id: 'n8n',
          configuration: { owner_email: 'qa@example.invalid' },
          secrets: { owner_password: 'temporary-test-only-password' },
        },
      });
      expect(JSON.stringify(sent)).not.toContain('managedN8n');
      expect(confirm).toHaveBeenCalledOnce();
    },
    15_000,
  );

  it('no presenta el formulario destructivo cuando IACP publica una restricción', () => {
    vi.mocked(useInstanceMaintenance).mockImplementation(
      (_connection, _instance, view) =>
        ({
          data:
            view === 'reinstallImpact'
              ? {
                  item: {
                    ...impact,
                    available: false,
                    restrictions: ['INSTANCE_PROTECTED'],
                    confirmation: { required: true, fields: [], confirm_name: 'qa-vps' },
                  },
                }
              : undefined,
          isError: false,
          isPending: false,
          refetch: vi.fn(),
        }) as never,
    );
    const protectedView = show();
    expect(screen.queryByRole('button', { name: 'Reinstalar y borrar datos' })).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Este VPS está protegido y no permite reinstalarlo.',
    );
    fireEvent.click(screen.getByText('Detalles de diagnóstico'));
    expect(screen.getByText('INSTANCE_PROTECTED')).toBeVisible();
    protectedView.unmount();
    const serviceView = show({ isService: true });
    expect(screen.queryByRole('button', { name: 'Reinstalar y borrar datos' })).toBeNull();
    expect(screen.getByText(/se solicita desde el VPS/i)).toBeVisible();
    serviceView.unmount();
  });

  it('mantiene el secreto solo en el formulario y borra el campo tras un envío', async () => {
    vi.mocked(useApplications).mockReturnValue({
      data: { items: [managedN8n] },
      isError: false,
      isPending: false,
    } as never);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(apiClient, 'reinstallInstance').mockResolvedValue({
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
    fireEvent.change(screen.getByLabelText('Nombre exacto para confirmar'), {
      target: { value: 'qa-vps' },
    });
    fireEvent.change(screen.getByLabelText(/Llave pública SSH/u), { target: { value: sshKey } });
    fireEvent.change(screen.getByLabelText('Aplicación'), { target: { value: 'n8n' } });
    fireEvent.change(
      await screen.findByLabelText('Correo del propietario', { exact: false }, { timeout: 5000 }),
      { target: { value: 'qa@example.invalid' } },
    );
    fireEvent.change(
      await screen.findByLabelText(/Contraseña de aplicación/u, {}, { timeout: 5000 }),
      {
        target: { value: 'temporary-test-only-password' },
      },
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Reinstalar y borrar datos' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reinstalar y borrar datos' }));
    await waitFor(() => expect(screen.getByLabelText(/Contraseña de aplicación/u)).toHaveValue(''));
    expect(confirm).toHaveBeenCalledOnce();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });
});
