import { describe, expect, it } from 'vitest';
import { verifyReplacementInventory, type ReplacementRecord } from './replacement-state';

describe('verificación de sustitución', () => {
  const record: ReplacementRecord = {
    connectionId: 'dev',
    instanceId: 'vps',
    serviceId: 'old',
    product: 'nextcloud',
    operationId: 'op',
    address: '192.0.2.10',
  };
  const network = { network_allocation: { status: 'allocated', address: record.address } };
  it('reconoce la misma KVM, IP y ausencia del servicio retirado', () => {
    expect(
      verifyReplacementInventory(record, { instance_id: 'vps', status: 'ready' }, network, [
        { instance_id: 'vps', service_id: 'old', status: 'deleted' },
      ]),
    ).toMatchObject({ instancePreserved: true, empty: true, addressMatches: true });
  });
  it('detecta cambio de identidad, IP y aplicación asociada sin interpretarlos como conservación', () => {
    expect(
      verifyReplacementInventory(
        record,
        { instance_id: 'another', status: 'ready' },
        { network_allocation: { status: 'allocated', address: '192.0.2.11' } },
        [{ instance_id: 'vps', service_id: 'new', status: 'ready' }],
      ),
    ).toMatchObject({ instancePreserved: false, empty: false, addressMatches: false });
  });
});
