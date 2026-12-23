import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { OpenClawGatewayToken } from './openclaw-gateway-token';

it('mantiene el token enmascarado hasta revelarlo y permite copiarlo u ocultarlo', async () => {
  const reveal = vi.spyOn(apiClient, 'revealEnvironmentSecret').mockResolvedValue({
    connectionId: 'dev',
    item: {
      service_id: 'fixture-openclaw',
      name: 'OPENCLAW_GATEWAY_TOKEN',
      sensitive: true,
      value: 'fixture-gateway-token',
    },
  });
  const copy = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: copy },
  });
  const onManage = vi.fn();
  const view = render(
    <OpenClawGatewayToken
      connectionId="dev"
      serviceId="fixture-openclaw"
      csrf="fixture-csrf"
      environment={{
        variables: [{ name: 'OPENCLAW_GATEWAY_TOKEN', sensitive: true, masked: true, value: null }],
      }}
      loading={false}
      failed={false}
      canReveal
      onManage={onManage}
    />,
  );
  try {
    expect(reveal).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Consultar Gateway Token' }));
    await waitFor(() =>
      expect(reveal).toHaveBeenCalledWith(
        'dev',
        'fixture-openclaw',
        'OPENCLAW_GATEWAY_TOKEN',
        'fixture-csrf',
        expect.any(AbortSignal),
      ),
    );
    const token = await screen.findByLabelText<HTMLInputElement>('Gateway Token de OpenClaw');
    expect(token.value).toBe('fixture-gateway-token');
    expect(token.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar Gateway Token' }));
    expect(token.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }));
    await waitFor(() => expect(copy).toHaveBeenCalledWith('fixture-gateway-token'));
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar' }));
    expect(screen.queryByLabelText('Gateway Token de OpenClaw')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Administrar credenciales' }));
    expect(onManage).toHaveBeenCalledOnce();
  } finally {
    view.unmount();
    reveal.mockRestore();
  }
});

it('no permite revelar un token si IACP no lo publica como secreto', () => {
  const reveal = vi.spyOn(apiClient, 'revealEnvironmentSecret');
  const view = render(
    <OpenClawGatewayToken
      connectionId="dev"
      serviceId="fixture-openclaw"
      csrf="fixture-csrf"
      environment={{ variables: [{ name: 'OPENCLAW_GATEWAY_TOKEN', sensitive: false }] }}
      loading={false}
      failed={false}
      canReveal
      onManage={() => undefined}
    />,
  );
  try {
    expect(screen.getByText(/no lo clasifica como secreto recuperable/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Consultar Gateway Token' })).toBeNull();
    expect(reveal).not.toHaveBeenCalled();
  } finally {
    view.unmount();
    reveal.mockRestore();
  }
});
