import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { instanceMaintenanceRoutes } from './instance-maintenance';
import {
  instanceMaintenanceFingerprints,
  reinstallEdgeModeFingerprint,
  reinstallLaterAuthFingerprint,
  typedFirewallFingerprints,
} from './instance-maintenance-fingerprints';
import {
  managementRoutes,
  operationFingerprint,
  type ManagementRoute,
} from './resource-management';
import {
  instanceDockerFingerprints,
  managementFingerprints,
  projectImportFingerprints,
  serviceDockerWithInstallFingerprint,
} from './resource-management-fingerprints';

const contract = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-23_cb37e07.json', import.meta.url),
    'utf8',
  ),
);

/** Toda operación que el portal ofrece debe seguir admitida por el contrato auditado. */
it('admite las operaciones de mantenimiento de la KVM', () => {
  const broken = Object.entries(instanceMaintenanceRoutes).filter(([name, [method, path]]) => {
    const key = name as keyof typeof instanceMaintenanceRoutes;
    const print = operationFingerprint(contract, method, path, { ignoreDocumentation: true });
    return !(
      print === instanceMaintenanceFingerprints[key] ||
      print === typedFirewallFingerprints[key] ||
      (name === 'reinstall' &&
        [reinstallEdgeModeFingerprint, reinstallLaterAuthFingerprint].includes(print ?? ''))
    );
  });
  expect(broken.map(([name]) => name)).toEqual([]);
});

it.each(['service', 'instance'] as const)('administra Docker y la aplicación: %s', (target) => {
  const imports: Partial<Record<ManagementRoute, string>> = projectImportFingerprints[target];
  const names = (
    target === 'instance'
      ? [...Object.keys(instanceDockerFingerprints), 'operation']
      : Object.keys(managementRoutes)
  ) as ManagementRoute[];
  const broken = names.filter((name) => {
    const [method, path] = managementRoutes[name];
    const template =
      target === 'instance'
        ? path.replace('/service-instances/{service_id}', '/instances/{instance_id}')
        : path;
    const print = operationFingerprint(contract, method, template);
    if (print !== null && print === imports[name]) return false;
    if (target === 'instance' && name !== 'operation')
      return print !== instanceDockerFingerprints[name as keyof typeof instanceDockerFingerprints];
    return !(
      print === managementFingerprints[name] ||
      (name === 'docker' && print === serviceDockerWithInstallFingerprint)
    );
  });
  expect(broken).toEqual([]);
});
