import { describe, expect, it } from 'vitest';
import { isDocumentedIacpPath } from './upstream';

describe('allowlist de delegaciones oficiales de IACP', () => {
  const serviceId = '72c300a8-84e4-4e93-b349-c2c63914a8a0';
  const grantId = '5863caca-bf40-4a64-bdd0-fb5f98c0b22a';

  it('permite leer, ofrecer y revocar una delegación del servicio', () => {
    expect(isDocumentedIacpPath(`/v1/service-instances/${serviceId}/delegations`, 'GET')).toBe(
      true,
    );
    expect(isDocumentedIacpPath(`/v1/service-instances/${serviceId}/delegations`, 'POST')).toBe(
      true,
    );
    expect(
      isDocumentedIacpPath(`/v1/service-instances/${serviceId}/delegations/${grantId}`, 'DELETE'),
    ).toBe(true);
  });

  it('rechaza identificadores y rutas fuera del contrato', () => {
    expect(isDocumentedIacpPath('/v1/service-instances/not-a-uuid/delegations', 'POST')).toBe(
      false,
    );
    expect(
      isDocumentedIacpPath(`/v1/service-instances/${serviceId}/delegations/other`, 'POST'),
    ).toBe(false);
  });
});

describe('allowlist de impacto para reinstalación', () => {
  it('permite consultar el impacto en una instancia y rechaza sufijos arbitrarios', () => {
    const instanceId = '1f7db188-d553-4771-b2a9-9637eb84dd7a';
    expect(isDocumentedIacpPath(`/v1/instances/${instanceId}/reinstall-impact`, 'GET')).toBe(true);
    expect(isDocumentedIacpPath(`/v1/instances/${instanceId}/reinstall-impact/other`, 'GET')).toBe(
      false,
    );
  });
});

describe('nombre de host', () => {
  it('permite leer y cambiar, sin abrir otros métodos', () => {
    const path = '/v1/instances/00000000-0000-4000-8000-000000000001/hostname';
    expect(isDocumentedIacpPath(path, 'GET')).toBe(true);
    expect(isDocumentedIacpPath(path, 'PUT')).toBe(true);
    expect(isDocumentedIacpPath(path, 'POST')).toBe(false);
    expect(isDocumentedIacpPath(path + '/otro', 'GET')).toBe(false);
  });
});
