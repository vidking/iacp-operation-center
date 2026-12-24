import { expect, it } from 'vitest';
import { openClawAccessLinkRequestEvidence, usableAccessLink } from './resource-management.js';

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

it('abre el enlace opaco solo por HTTPS, en el dominio del servicio y vigente', () => {
  const domain = 'agente.example.com';
  const now = Date.parse('2026-12-23T00:00:00Z');
  const expires_at = '2026-12-23T00:05:00Z';
  const usable = (url: string, expires = expires_at) =>
    usableAccessLink({ url, expires_at: expires }, domain, now);
  expect(usable(`https://${domain}/?iacp_enter=opaco#bootstrapToken=opaco&x=1`)).toBe(true);
  for (const url of [
    `http://${domain}/#t`,
    'https://otro.example.com/#t',
    `https://${domain}.atacante.net/#t`,
    `https://usuario:clave@${domain}/#t`,
    `https://atacante.net/?u=${domain}`,
    'no es una url',
  ])
    expect(usable(url)).toBe(false);
  expect(usable(`https://${domain}/#t`, '2026-12-22T23:59:00Z')).toBe(false);
  expect(usableAccessLink({ url: `https://${domain}/`, expires_at }, undefined, now)).toBe(false);
});
