import { expect, it } from 'vitest';
import { openClawAccessLinkRequestEvidence } from './resource-management.js';

it('acepta la clave de idempotencia que repite la plataforma y no la reenvía', () => {
  const guest_operation_id = '72c300a8-84e4-4e93-b349-c2c63914a8a0';
  expect(
    openClawAccessLinkRequestEvidence.parse({
      guest_operation_id,
      status: 'queued',
      idempotency_key: 'k-1',
    }),
  ).toEqual({ guest_operation_id, status: 'queued' });
  expect(
    openClawAccessLinkRequestEvidence.safeParse({ guest_operation_id, status: 'queued', url: 'x' })
      .success,
  ).toBe(false);
});
