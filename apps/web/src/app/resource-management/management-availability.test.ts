import { expect, it } from 'vitest';
import {
  hasAvailableManagedCapability,
  hasManagedCapability,
  managementUnavailableMessage,
} from './management-policy';

it('mantiene visible una capacidad publicada aunque IACP pause temporalmente sus operaciones', () => {
  const policy = {
    mode: 'managed',
    available: false,
    unavailable_reason: 'SERVICE_OPERATION_ACTIVE',
    scope: ['docker-management', 'environment-management'],
    capabilities: { docker: true, environment: true },
  };

  expect(hasManagedCapability(policy, 'docker', 'docker-management')).toBe(true);
  expect(hasManagedCapability(policy, 'environment', 'environment-management')).toBe(true);
  expect(hasAvailableManagedCapability(policy, 'docker', 'docker-management')).toBe(false);
  expect(hasManagedCapability(policy, 'docker', 'missing-scope')).toBe(false);
  expect(managementUnavailableMessage(policy.unavailable_reason, policy.mode)).toMatch(
    /otra operación/,
  );
});

it('no trata una modalidad autoadministrada como capacidad publicada', () => {
  expect(
    hasManagedCapability(
      { mode: 'self_managed', available: true, capabilities: { docker: true } },
      'docker',
    ),
  ).toBe(false);
});
