import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { InstanceRootPassword } from './instance-root-password';

it('envía y limpia la contraseña de root generada después de confirmación explícita', async () => {
  const change = vi.spyOn(apiClient, 'setInstanceRootPassword').mockResolvedValue({
    connectionId: 'dev',
    item: {
      instance_id: 'fixture-vps',
      user: 'root',
      changed: true,
      ssh_password_authentication: null,
      ssh_permit_root_login: null,
      root_locked: null,
    },
  });
  const confirmation = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const view = render(
    <InstanceRootPassword
      connectionId="dev"
      instanceId="fixture-vps"
      instanceName="VPS de prueba"
      csrf="fixture-csrf"
    />,
  );
  try {
    const input = screen.getByLabelText<HTMLInputElement>('Nueva contraseña');
    fireEvent.click(screen.getByRole('button', { name: 'Generar segura' }));
    expect(input.type).toBe('password');
    const generated = input.value;
    expect(generated).toMatch(/^[A-Za-z0-9_-]{48,}$/u);
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await waitFor(() =>
      expect(change).toHaveBeenCalledWith('dev', 'fixture-vps', generated, 'fixture-csrf'),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Ya la guardé' }));
    expect(input.value).toBe('');
  } finally {
    view.unmount();
    confirmation.mockRestore();
    change.mockRestore();
  }
});

it('consulta la última contraseña recuperable y permite mostrarla u ocultarla', async () => {
  const read = vi.spyOn(apiClient, 'getInstanceRootPassword').mockResolvedValue({
    connectionId: 'dev',
    item: {
      instance_id: 'fixture-vps',
      user: 'root',
      root_password: 'fixture-recoverable-root-password',
      root_password_known: true,
      updated_at: '2026-12-22T12:00:00Z',
    },
  });
  const view = render(
    <InstanceRootPassword
      connectionId="dev"
      instanceId="fixture-vps"
      instanceName="VPS de prueba"
      csrf="fixture-csrf"
      canReadStoredPassword
    />,
  );
  try {
    fireEvent.click(screen.getByRole('button', { name: 'Consultar última contraseña' }));
    await waitFor(() => expect(read).toHaveBeenCalledWith('dev', 'fixture-vps'));
    const stored = await screen.findByLabelText<HTMLInputElement>(
      'Última contraseña guardada por IACP',
    );
    expect(stored.value).toBe('fixture-recoverable-root-password');
    expect(stored.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña guardada' }));
    expect(stored.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña guardada' }));
    expect(stored.type).toBe('password');
  } finally {
    view.unmount();
    read.mockRestore();
  }
});
