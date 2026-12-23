import { expect, it } from 'vitest';
import { planTitle, productName, serverName } from './naming';

it('deriva nombres canónicos sin exponer el nombre interno', () => {
  expect(serverName({ vmid: 40001, name: 'kvm-agent-prueba' })).toBe('srv40001');
  expect(serverName({ instance_id: '082f073c-fb9c-4faf', vmid: null })).toBe('srv-082f073c');
  expect(serverName(undefined)).toBe('VPS');
  expect(planTitle('kvm-4')).toBe('KVM 4');
  expect(productName('hermes-agent')).toBe('Hermes Agent');
});
