import { describe, expect, it } from 'vitest';
import { catalogFieldIsVisible, redactRequestPayload, setPayloadPath } from './model';

describe('provisioning catalog model', () => {
  it('evaluates conditional schema fields against nested request paths', () => {
    const field = {
      path: 'secrets.provider_api_key',
      visible_if: { 'configuration.agent_bootstrap.model.auth_mode': 'api_key' },
    };
    const values: Record<string, unknown> = {};
    setPayloadPath(values, 'configuration.agent_bootstrap.model.auth_mode', 'api_key');

    expect(catalogFieldIsVisible(field, values)).toBe(true);
    setPayloadPath(values, 'configuration.agent_bootstrap.model.auth_mode', 'oauth');
    expect(catalogFieldIsVisible(field, values)).toBe(false);
  });

  it('evaluates selected-channel conditions from nested configuration', () => {
    const field = {
      path: 'secrets.telegram_token',
      visible_if: { 'configuration.channels[].id': 'telegram' },
    };
    const values: Record<string, unknown> = {};
    setPayloadPath(values, 'configuration.channels', [{ id: 'telegram' }]);

    expect(catalogFieldIsVisible(field, values)).toBe(true);
    setPayloadPath(values, 'configuration.channels', [{ id: 'discord' }]);
    expect(catalogFieldIsVisible(field, values)).toBe(false);
  });

  it('redacts nested credentials from technical previews', () => {
    expect(
      redactRequestPayload({
        configuration: { agent_bootstrap: { model: { provider: 'openai' } } },
        secrets: { provider_api_key: 'fixture-secret' },
      }),
    ).toEqual({
      configuration: { agent_bootstrap: { model: { provider: 'openai' } } },
      secrets: '[REDACTADO]',
    });
  });
});
