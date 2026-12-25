import { describe, expect, it } from 'vitest';
import { providerConnectionModes } from './model';

describe('conexión posterior del proveedor de IA', () => {
  it('ofrece los modos de un agente instalado sin proveedor', () => {
    expect(
      providerConnectionModes({
        action_required: null,
        available_actions: [{ id: 'connect_provider', modes: ['api_key', 'subscription'] }],
      }),
    ).toEqual({ apiKey: true, subscription: true });
  });

  it('permite cambiar a clave un agente con suscripción fallida cuando la plataforma lo publica', () => {
    expect(
      providerConnectionModes({
        status: 'failed',
        available_actions: [{ id: 'connect_provider', modes: ['api_key'] }, { id: 'retry' }],
      }),
    ).toEqual({ apiKey: true, subscription: false });
  });

  it('conserva la recuperación y no ofrece nada sin acción publicada', () => {
    expect(providerConnectionModes({ action_required: { id: 'restart_subscription' } })).toEqual({
      apiKey: false,
      subscription: true,
    });
    expect(providerConnectionModes({})).toEqual({ apiKey: false, subscription: false });
  });
});
