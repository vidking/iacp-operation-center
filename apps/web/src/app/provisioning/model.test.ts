import { describe, expect, it } from 'vitest';
import {
  catalogFieldError,
  catalogFieldIsVisible,
  redactRequestPayload,
  setPayloadPath,
} from './model';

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

  it('validates optional credentials against the published constraints before submitting', () => {
    const field = {
      path: 'secrets.web_password',
      type: 'secret',
      generate_if_empty: true,
      validation: { minLength: 12, maxLength: 128 },
    };
    expect(catalogFieldError(field, {})).toBeUndefined();
    expect(catalogFieldError(field, { secrets: { web_password: 'short' } })).toBeDefined();
    expect(
      catalogFieldError(field, { secrets: { web_password: 'test-only-long-password' } }),
    ).toBeUndefined();
    const user = {
      path: 'configuration.user',
      validation: { pattern: '^[a-z][a-z0-9_.-]{2,31}$' },
    };
    expect(catalogFieldError(user, { configuration: { user: 'INVALID' } })).toBeDefined();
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
