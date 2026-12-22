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
