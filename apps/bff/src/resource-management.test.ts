import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readServerConfig } from '@iacoc/config';
import { expect, it, vi } from 'vitest';
import { createUser, replaceUserGrants } from './auth';
import { activateConnection, createConnection, validateConnection } from './connections';
import { openDatabase } from './db';
import { createApp } from './server';
import { managementRoutes, operationFingerprint } from './resource-management';
import {
  instanceMaintenanceRoutes,
  reinstallChange,
  reinstallImpactEvidence,
  reinstallOperation,
} from './instance-maintenance';
import {
  instanceMaintenanceFingerprints,
  typedFirewallFingerprints,
} from './instance-maintenance-fingerprints';
import {
  instanceDockerFingerprints,
  managementFingerprints,
  applicationInstallOnInstanceFingerprint,
  serviceDockerWithInstallFingerprint,
} from './resource-management-fingerprints';

const published = JSON.parse(
  readFileSync(
    new URL(
      '../../../docs/audits/IACP_DEV_OPENAPI_2026-12-14_INSTANCE_FEATURES.json',
      import.meta.url,
    ),
    'utf8',
  ),
);

const maintenancePublished = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-15_CURRENT.json', import.meta.url),
    'utf8',
  ),
);
const rc18Published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-17_RC18.json', import.meta.url),
    'utf8',
  ),
);
const rc19Published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-17_RC19.json', import.meta.url),
    'utf8',
  ),
);
const rc21Published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-17_RC21.json', import.meta.url),
    'utf8',
  ),
);
const ownerAdminPublished = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_OWNER_ADMIN.json', import.meta.url),
    'utf8',
  ),
);
const secretRevealPublished = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_SECRET_REVEAL.json', import.meta.url),
    'utf8',
  ),
);
const applicationLifecyclePublished = JSON.parse(
  readFileSync(
    new URL(
      '../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_APPLICATION_LIFECYCLE.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
const rc26Published = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_RC26_2b0b6e7.json', import.meta.url),
    'utf8',
  ),
);
const currentPublished = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-22_RC30.json', import.meta.url),
    'utf8',
  ),
);

it('ancla la instalación, el impacto y la baja de aplicación al OpenAPI efectivo de DEV', () => {
  expect(
    operationFingerprint(
      applicationLifecyclePublished,
      'POST',
      '/v1/instances/{instance_id}/applications',
    ),
  ).toBe(applicationInstallOnInstanceFingerprint);
  for (const name of ['applicationRemovalImpact', 'removeApplication'] as const) {
    const [method, path] = managementRoutes[name];
    expect(operationFingerprint(applicationLifecyclePublished, method, path)).toBe(
      managementFingerprints[name],
    );
  }
  expect(
    operationFingerprint(secretRevealPublished, 'POST', '/v1/instances/{instance_id}/applications'),
  ).toBeNull();
});

it('conserva las huellas de administración con el contrato de administración por defecto', () => {
  for (const [method, path] of Object.values(managementRoutes)) {
    expect(operationFingerprint(ownerAdminPublished, method, path)).toBe(
      operationFingerprint(rc21Published, method, path),
    );
  }
});

it('reconoce la ruta DEV de revelación individual sin tratar el schema vacío como permiso', () => {
  expect(
    operationFingerprint(secretRevealPublished, ...managementRoutes.revealEnvironmentSecret),
  ).toBe(managementFingerprints.revealEnvironmentSecret);
  expect(
    operationFingerprint(ownerAdminPublished, ...managementRoutes.revealEnvironmentSecret),
  ).toBe(null);
});

const barePublished = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-14_BARE_DOCKER.json', import.meta.url),
    'utf8',
  ),
);

it('verifica Docker para KVM y la extensión compatible de Docker para servicios', () => {
  expect(operationFingerprint(barePublished, ...managementRoutes.docker)).toBe(
    serviceDockerWithInstallFingerprint,
  );
  for (const [name, expected] of Object.entries(instanceDockerFingerprints)) {
    const [method, template] = managementRoutes[name as keyof typeof instanceDockerFingerprints];
    const document = name === 'revealProjectVariable' ? currentPublished : barePublished;
    expect(
      operationFingerprint(
        document,
        method,
        template.replace('/service-instances/{service_id}', '/instances/{instance_id}'),
      ),
    ).toBe(expected);
  }
});

it('detecta cambios de contrato en operaciones y en sus schemas referenciados', () => {
  for (const [key, [method, path]] of Object.entries(managementRoutes)) {
    const document =
      key === 'revealProjectVariable'
        ? currentPublished
        : key === 'revealEnvironmentSecret'
          ? secretRevealPublished
          : key === 'applicationRemovalImpact' || key === 'removeApplication'
            ? applicationLifecyclePublished
            : key === 'releases' || key === 'releaseChange'
              ? rc19Published
              : published;
    expect(operationFingerprint(document, method, path)).toBe(
      managementFingerprints[key as keyof typeof managementRoutes],
    );
  }
  const incompatible = structuredClone(published);
  incompatible.components.schemas.DockerOperationRequest.properties.action.enum = ['inventory'];
  expect(operationFingerprint(incompatible, ...managementRoutes.docker)).not.toBe(
    managementFingerprints.docker,
  );
  expect(operationFingerprint(incompatible, ...managementRoutes.management)).toBe(
    managementFingerprints.management,
  );
});

it('ignora cambios documentales en huellas y conserva límites estructurales de consola', () => {
  const path = '/v1/instances/{instance_id}/console-sessions';
  const fingerprint = (document: unknown) =>
    operationFingerprint(document, 'POST', path, { ignoreDocumentation: true });
  const original = fingerprint(currentPublished);
  expect(original).toBe(instanceMaintenanceFingerprints.createConsoleSessionCompatibility);
  const documented = structuredClone(currentPublished);
  documented.paths[path].post.description = 'Texto editorial actualizado';
  documented.components.schemas.ConsoleSessionRequest.properties.return_to_host.description =
    'Descripción de ayuda revisada';
  expect(fingerprint(documented)).toBe(original);

  const incompatible = structuredClone(currentPublished);
  incompatible.components.schemas.ConsoleSessionRequest.properties.ttl_seconds.minimum = 61;
  expect(fingerprint(incompatible)).not.toBe(original);
});

it('comprueba las operaciones de métricas, snapshots y claves SSH publicadas en DEV', () => {
  const hostnamePublished = JSON.parse(
    readFileSync(
      new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-23_f9083f2.json', import.meta.url),
      'utf8',
    ),
  );
  for (const name of Object.keys(
    instanceMaintenanceRoutes,
  ) as (keyof typeof instanceMaintenanceRoutes)[]) {
    const [method, path] = instanceMaintenanceRoutes[name];
    // Las rutas de nombre de host nacen en f9083f2.
    const document =
      name === 'getHostname' || name === 'setHostname'
        ? hostnamePublished
        : name === 'reinstallImpact' ||
            name === 'consoleSessions' ||
            name === 'consoleSession' ||
            name === 'closeConsoleSession' ||
            name === 'setRootPassword' ||
            name === 'reinstall' ||
            name === 'reinstallOperation' ||
            name === 'activity'
          ? rc26Published
          : name === 'createConsoleSession' || name === 'getRootPassword'
            ? currentPublished
            : name === 'policy'
              ? rc18Published
              : name === 'firewall' || name.includes('Firewall')
                ? maintenancePublished
                : published;
    const shape = { ignoreDocumentation: true };
    expect(operationFingerprint(document, method, path, shape)).toBe(
      instanceMaintenanceFingerprints[name],
    );
    if (typedFirewallFingerprints[name])
      expect(operationFingerprint(rc18Published, method, path, shape)).toBe(
        typedFirewallFingerprints[name],
      );
  }
});

it('reconoce todo el mantenimiento contra la revisión 482c7ef, que solo cambió redacción', () => {
  const current = JSON.parse(
    readFileSync(
      new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-22_482c7ef.json', import.meta.url),
      'utf8',
    ),
  );
  for (const [name, [method, path]] of Object.entries(instanceMaintenanceRoutes)) {
    const key = name as keyof typeof instanceMaintenanceRoutes;
    if (key === 'getHostname' || key === 'setHostname') continue;
    const found = operationFingerprint(current, method, path, { ignoreDocumentation: true });
    expect([instanceMaintenanceFingerprints[key], typedFirewallFingerprints[key]], name).toContain(
      found,
    );
  }
});

it('acepta solo credenciales públicas y redacta resultados de reinstalación', () => {
  const key = 'ssh-ed25519 ' + 'A'.repeat(48) + ' qa';
  expect(
    reinstallChange.safeParse({
      confirmName: 'qa-vps',
      sshPublicKey: key,
      confirm: true,
    }).success,
  ).toBe(true);
  expect(
    reinstallChange.safeParse({
      confirmName: 'qa-vps',
      rootPassword: 'temporary-root-test-password',
      confirm: true,
    }).success,
  ).toBe(true);
  expect(
    reinstallChange.safeParse({
      confirmName: 'qa-vps',
      rootPassword: 'short',
      confirm: true,
    }).success,
  ).toBe(false);
  expect(
    reinstallChange.safeParse({
      confirmName: 'qa-vps',
      sshPublicKey: key,
      rootPassword: 'invalid',
      confirm: true,
    }).success,
  ).toBe(false);
  expect(
    reinstallOperation.parse({
      snapshot_operation_id: randomUUID(),
      action: 'reinstall',
      snapshot_name: 'iacp_20261214195000',
      status: 'failed',
      error: 'unexpected secret detail',
      created_at: '2026-12-14T19:50:00Z',
      finished_at: null,
    }).error,
  ).toBe('REINSTALL_OPERATION_FAILED');
});

it('valida el impacto publicado y permite encadenar la aplicación del catálogo', () => {
  const impact = {
    operation: 'reinstall',
    destructive: true,
    destroys_vm: false,
    available: true,
    restrictions: [],
    confirmation: {
      required: true,
      fields: ['confirm_name', 'retire_application'],
      confirm_name: 'qa-vps',
    },
    image: { current: 'ubuntu-2204', choices: ['ubuntu-2204', 'ubuntu-2404'] },
    applications: [{ service_id: randomUUID(), application_id: 'n8n' }],
    options: { application: 'catálogo IACP', retire_application: 'obligatorio' },
    impact: {
      destroyed: ['disco', 'aplicación y volúmenes', 'snapshots IACP', 'credenciales anteriores'],
      preserved: ['VMID', 'IP', 'nombre y plan'],
      domain: { fqdn: null, effect: 'se retira con la aplicación' },
      rollback: 'El disco anterior se conserva hasta verificar el nuevo arranque.',
    },
  };
  expect(reinstallImpactEvidence.parse(impact)).toEqual(impact);
  expect(reinstallImpactEvidence.safeParse({ ...impact, destroys_vm: true }).success).toBe(false);
  expect(reinstallChange.safeParse({ confirmName: 'qa-vps', confirm: true }).success).toBe(false);
  expect(
    reinstallChange.safeParse({
      confirmName: 'qa-vps',
      sshPublicKey: 'ssh-ed25519 ' + 'A'.repeat(48) + ' qa',
      retireApplication: true,
      application: { application_id: 'n8n', secrets: { OWNER_PASSWORD: 'temporary-value' } },
      confirm: true,
    }).success,
  ).toBe(true);
});

it('autoriza comandos fijos, preserva idempotencia y oculta evidencia tras revocación', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'iacoc-management-'));
  const keyring = join(directory, 'keyring.json');
  const keyId = randomUUID();
  writeFileSync(
    keyring,
    JSON.stringify({
      version: 1,
      activeKeyId: keyId,
      keys: { [keyId]: randomBytes(32).toString('base64') },
    }),
  );
  const database = openDatabase(':memory:');
  const config = readServerConfig({
    NODE_ENV: 'test',
    LIVE_ENABLED: 'true',
    IACOC_KEYRING_FILE: keyring,
    IACP_ALLOWED_TARGETS: JSON.stringify([
      { origin: 'https://fixture.invalid', addresses: ['127.0.0.1'] },
    ]),
  });
  const app = await createApp({ database, config });
  const serviceId = randomUUID();
  const operationId = randomUUID();
  const intent = randomUUID();
  const domainId = randomUUID();
  const pilotCa = readFileSync(
    new URL('../../../tests/fixtures/pilot-ca.crt', import.meta.url),
    'utf8',
  );
  let pilotMedia = 'application/x-pem-file';
  let pilotBody = pilotCa;
  const delegationId = randomUUID();
  let reconciliations = 0;
  let domainWrites = 0;
  let projectRemovals = 0;
  let revoked = false;
  let effectiveScope: string[] | undefined;
  let revocations = 0;
  let operationService = serviceId;
  let sent = 0;
  let bareDocker = false;
  let bareStopped = false;
  let latestMaintenanceContract = false;
  let latestRootPasswordContract = false;
  let reinstallContract = false;
  let applicationLifecycleContract = false;
  let applicationRemoved = false;
  let removalRunning = false;
  let applicationInstallRequests = 0;
  let releasePermitted = false;
  let releaseRequests = 0;
  let secretRevealContract = false;
  let secretRevealRequests = 0;
  const bareInstance = randomUUID();
  const bareOperation = randomUUID();
  let bareOperationInstance = bareInstance;
  let bareInstallRequests = 0;
  const bearer = 'fixture-management-bearer';
  const snapshotName = 'iacp_20261214195000';
  const reinstallOperationId = randomUUID();
  const applicationRemovalOperationId = randomUUID();
  const linkedInstanceId = randomUUID();
  const installedServiceId = randomUUID();
  const installedJobId = randomUUID();
  const reinstallSnapshotName = 'iacp_20261214195100';
  const reinstallPublicKey = 'ssh-ed25519 ' + 'B'.repeat(48) + ' qa';
  let reinstallRequests = 0;
  let reinstallStatus: 'queued' | 'succeeded' = 'queued';
  const timestamp = '2026-12-14T19:50:00+00:00';
  let snapshotStatus: 'queued' | 'succeeded' = 'queued';
  let maintenanceRejected = false;
  let maintenanceDrift = false;
  let policyInstance = serviceId;
  const snapshotRequests: string[] = [];
  const sshKey = 'a'.repeat(64);
  let sshPresent = false;
  const firewallRuleId = '123456abcdef';
  let firewallState: Record<string, unknown> = {
    instance_id: serviceId,
    scope: 'guest',
    enabled: false,
    default_inbound: 'drop',
    rules: [],
    active: false,
    changed: false,
    protected_ports: [22, 80, 443],
  };
  const firewallRequests: string[] = [];
  const snapshotResult = (action: string) => ({
    snapshot_operation_id: operationId,
    snapshot_name: snapshotName,
    status: snapshotStatus,
    action,
    error: snapshotStatus === 'queued' ? '' : null,
    created_at: timestamp,
  });
  const stub = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname;
    if (path === '/health/live' || path === '/health/ready')
      return Response.json({ status: path.endsWith('live') ? 'live' : 'ready' });
    if (path === '/v1/plans') return Response.json({ plans: [{ plan_id: 'kvm-1' }] });
    if (path === '/v1/observability')
      return Response.json({ tenant_id: 'remote-fixture', dependencies: {} });
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ' + bearer);
    if (path === '/openapi.json') {
      if (!maintenanceDrift)
        return Response.json(
          latestRootPasswordContract
            ? currentPublished
            : applicationLifecycleContract
              ? applicationLifecyclePublished
              : secretRevealContract
                ? secretRevealPublished
                : bareDocker
                  ? barePublished
                  : reinstallContract
                    ? rc26Published
                    : latestMaintenanceContract
                      ? rc19Published
                      : published,
        );
      const modified = structuredClone(maintenancePublished);
      delete modified.paths[instanceMaintenanceRoutes.metrics[1]];
      return Response.json(modified);
    }
    if (path === '/v1/instances/' + linkedInstanceId)
      return Response.json({ instance_id: linkedInstanceId, status: 'ready' });
    if (path === '/v1/instances/' + linkedInstanceId + '/applications') {
      expect(init?.method).toBe('POST');
      expect(new Headers(init?.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i);
      expect(JSON.parse(String(init?.body))).toEqual({
        application_id: 'n8n',
        configuration: { admin_user: 'qa-user' },
        secrets: { ADMIN_PASSWORD: 'fixture-existing-vps-password' },
      });
      applicationInstallRequests++;
      return Response.json(
        {
          instance_id: linkedInstanceId,
          service_id: installedServiceId,
          job_id: installedJobId,
          status: 'waiting_vm',
          message: 'accepted fixture-existing-vps-password',
        },
        { status: 202 },
      );
    }
    if (path === '/v1/instances/' + bareInstance + '/docker/projects')
      return Response.json({
        available: !bareStopped,
        unavailable_reason: bareStopped ? 'INSTANCE_NOT_RUNNING' : null,
        max_projects: 10,
        projects: [],
      });
    if (path === '/v1/instances/' + bareInstance + '/docker/operations') {
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'install' });
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      bareInstallRequests++;
      return Response.json(
        { guest_operation_id: bareOperation, status: 'queued' },
        { status: 202 },
      );
    }
    if (path === '/v1/guest-operations/' + bareOperation)
      return Response.json({
        instance_id: bareOperationInstance,
        guest_operation_id: bareOperation,
        action: 'docker_install',
        status: 'succeeded',
        result: { status: 'done', token: bearer },
      });
    const resource = '/v1/instances/' + serviceId;
    if (path === resource)
      return Response.json({ instance_id: serviceId, status: 'ready', created_at: timestamp });
    if (path === resource + '/root-password') {
      expect(init?.method).toBe('GET');
      return Response.json({
        instance_id: serviceId,
        user: 'root',
        root_password: 'fixture-recoverable-root-password',
        root_password_known: true,
        updated_at: timestamp,
      });
    }
    if (path === resource + '/reinstall-impact')
      return Response.json({
        operation: 'reinstall',
        destructive: true,
        destroys_vm: false,
        available: true,
        restrictions: [],
        confirmation: {
          required: true,
          fields: ['confirm_name', 'retire_application'],
          confirm_name: 'qa-vps',
        },
        image: { current: 'ubuntu-2204', choices: ['ubuntu-2204', 'ubuntu-2404'] },
        applications: [{ service_id: randomUUID(), application_id: 'n8n' }],
        options: { application: 'catálogo IACP', retire_application: 'obligatorio' },
        impact: {
          destroyed: ['disco', 'aplicación y volúmenes', 'snapshots IACP'],
          preserved: ['VMID', 'IP', 'nombre y plan'],
          domain: { fqdn: 'qa.example.test', effect: 'se actualiza al retirar la aplicación' },
          rollback: 'El disco anterior se conserva hasta verificar el nuevo arranque.',
        },
      });
    if (path === resource + '/reinstall' && init?.method === 'POST') {
      expect(JSON.parse(String(init.body))).toEqual({
        confirm_name: 'qa-vps',
        image_id: 'ubuntu-24',
        access: { ssh_public_keys: [reinstallPublicKey] },
        retire_application: true,
        application: {
          application_id: 'n8n',
          configuration: { admin_user: 'qa-user' },
          secrets: { OWNER_PASSWORD: 'test-only-reinstall-secret' },
        },
      });
      expect(new Headers(init.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i);
      reinstallRequests++;
      return Response.json(
        {
          snapshot_operation_id: reinstallOperationId,
          action: 'reinstall',
          snapshot_name: reinstallSnapshotName,
          status: reinstallStatus,
          error: '',
          created_at: timestamp,
          finished_at: null,
        },
        { status: 202 },
      );
    }
    if (path === resource + '/reinstall/' + reinstallOperationId)
      return Response.json({
        snapshot_operation_id: reinstallOperationId,
        action: 'reinstall',
        snapshot_name: reinstallSnapshotName,
        status: reinstallStatus,
        error: reinstallStatus === 'succeeded' ? '' : 'unexpected detail',
        created_at: timestamp,
        finished_at: reinstallStatus === 'succeeded' ? timestamp : null,
      });
    if (path === '/v1/service-instances/' + serviceId + '/releases')
      return Response.json({
        service_id: serviceId,
        application_id: 'hermes',
        current_recipe: '10',
        transitions: [
          {
            action: 'update',
            target_recipe: '11',
            target_version: '1.1.0',
            source_version: '1.0.0',
            required_scope: 'update-application',
            permitted: releasePermitted,
            available: true,
            precondition: null,
          },
        ],
      });
    if (path === '/v1/service-instances/' + serviceId + '/release-operations') {
      releaseRequests++;
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'update', target_recipe: '11' });
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path === resource + '/capabilities') {
      return Response.json({
        instance_id: policyInstance,
        provisioning_status: 'ready',
        power_state: 'running',
        applications: [],
        guest_agent_checked_at: timestamp,
        guest_agent_seen_at: null,
        guest_restrictions: [],
        reinstall_restrictions: ['INSTANCE_PROTECTED'],
        unexpected: bearer,
      });
    }
    if (path === resource + '/firewall') {
      if (revoked)
        return Response.json({ detail: 'SERVICE_MANAGEMENT_NOT_GRANTED' }, { status: 409 });
      if (init?.method === 'GET') return Response.json(firewallState);
      expect(init?.method).toBe('PUT');
      const input = JSON.parse(String(init?.body));
      expect(input).toEqual({ enabled: true, default_inbound: 'drop' });
      firewallRequests.push('settings');
      firewallState = { ...firewallState, ...input, active: true, changed: true };
      return Response.json(firewallState);
    }
    if (path === resource + '/firewall/rules') {
      expect(init?.method).toBe('POST');
      const input = JSON.parse(String(init?.body));
      expect(input).toEqual({
        action: 'accept',
        protocol: 'tcp',
        port: 8443,
        port_end: null,
        source: null,
        comment: bearer,
      });
      firewallRequests.push('add');
      firewallState = {
        ...firewallState,
        rules: [{ rule_id: firewallRuleId, ...input }],
        changed: true,
      };
      return Response.json(firewallState);
    }
    if (path === resource + '/firewall/rules/' + firewallRuleId) {
      if (init?.method === 'PUT') {
        expect(JSON.parse(String(init?.body))).toMatchObject({ action: 'drop', port: 8444 });
        const rules = Array.isArray(firewallState.rules)
          ? (firewallState.rules as Record<string, unknown>[])
          : [];
        firewallRequests.push('update');
        firewallState = {
          ...firewallState,
          rules: [{ ...rules[0], action: 'drop', port: 8444 }],
          changed: true,
        };
      } else {
        expect(init?.method).toBe('DELETE');
        expect(init?.body).toBeUndefined();
        firewallRequests.push('remove');
        firewallState = { ...firewallState, rules: [], changed: true };
      }
      return Response.json(firewallState);
    }
    if (path.startsWith(resource + '/ssh-keys')) {
      if (revoked)
        return Response.json({ detail: 'SERVICE_MANAGEMENT_NOT_GRANTED' }, { status: 409 });
      if (init?.method === 'POST') {
        expect(JSON.parse(String(init.body)).public_key).toMatch(/^ssh-ed25519 /);
        expect(new Headers(init.headers).has('Idempotency-Key')).toBe(false);
        sshPresent = true;
      }
      if (init?.method === 'DELETE') {
        expect(path).toBe(resource + '/ssh-keys/' + sshKey);
        sshPresent = false;
      }
      return Response.json({
        instance_id: serviceId,
        user: 'root',
        keys: sshPresent
          ? [
              {
                key_id: sshKey,
                fingerprint: 'SHA256:' + 'a'.repeat(43),
                type: 'ssh-ed25519',
                comment: bearer,
                restricted: false,
                public_key: 'unexpected-value',
              },
            ]
          : [],
      });
    }
    if (path === resource + '/metrics') {
      if (maintenanceRejected)
        return Response.json({ detail: 'INSTANCE_NOT_READY' }, { status: 409 });
      return Response.json({
        instance_id: serviceId,
        timeframe: new URL(String(input)).searchParams.get('timeframe'),
        current: {
          status: 'running',
          uptime_seconds: 0,
          cpu_percent: 0,
          cpus: 2,
          memory_used_bytes: 0,
          memory_total_bytes: 4096,
          disk_total_bytes: 8000,
          root_filesystem_used_bytes: null,
          root_filesystem_size_bytes: null,
          network_in_bytes: 0,
          network_out_bytes: 0,
        },
        series: [
          {
            time: timestamp,
            cpu_percent: 0,
            memory_used_bytes: null,
            network_in_bytes_per_second: 3,
            network_out_bytes_per_second: 4,
            disk_read_bytes_per_second: 5,
            disk_write_bytes_per_second: 6,
          },
        ],
      });
    }
    if (path === resource + '/snapshots' && init?.method === 'GET')
      return Response.json({
        instance_id: serviceId,
        limit: 1,
        last_operation: snapshotResult('create'),
        snapshots: [{ name: snapshotName, description: bearer, created_at: timestamp }],
      });
    if (path === resource + '/snapshot-operations/' + operationId)
      return Response.json(snapshotResult('create'));
    if (path.startsWith(resource + '/snapshots')) {
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      const action = path.endsWith('/restore')
        ? 'restore'
        : init?.method === 'DELETE'
          ? 'delete'
          : 'create';
      if (action === 'create')
        expect(JSON.parse(String(init?.body))).toEqual({ description: 'Prueba' });
      else expect(init?.body).toBeUndefined();
      snapshotRequests.push(action);
      return Response.json(snapshotResult(action), { status: 202 });
    }
    if (path.endsWith('/management') && init?.method === 'DELETE') {
      expect(init.body).toBeUndefined();
      expect(new Headers(init.headers).get('Idempotency-Key')).toBe(intent);
      revocations++;
      revoked = true;
      return Response.json({ service_id: serviceId, mode: 'self_managed' });
    }
    if (path === '/v1/network/retained-addresses')
      return Response.json({
        addresses: [
          {
            address: '192.0.2.10',
            instance_id: serviceId,
            name: 'fixture-retired',
            domains: ['fixture.example.test'],
            reason: 'external_dns_pointing',
            retained_since: null,
            next_check_at: null,
            escalated: false,
            error_code: null,
            token: 'fixture-not-returned',
          },
        ],
      });
    if (path === '/v1/service-instances/' + serviceId && applicationRemoved)
      return Response.json({ detail: 'SERVICE_NOT_FOUND' }, { status: 404 });
    if (path === '/v1/service-instances/' + serviceId)
      return Response.json({
        service_id: serviceId,
        application_id: 'hermes',
        instance_id: linkedInstanceId,
        management_mode: 'self_managed',
        status: 'delivered',
      });
    if (path.endsWith('/management'))
      return Response.json({
        service_id: serviceId,
        mode: revoked ? 'self_managed' : 'managed',
        available: !revoked && !removalRunning,
        unavailable_reason: revoked
          ? 'SERVICE_NOT_MANAGED'
          : removalRunning
            ? 'GUEST_OPERATION_ACTIVE'
            : null,
        actions: ['restart'],
        scope: effectiveScope,
        lifecycle_actions: applicationLifecycleContract ? ['application_remove'] : [],
        operations: removalRunning
          ? [
              {
                service_id: serviceId,
                guest_operation_id: applicationRemovalOperationId,
                action: 'application_remove',
                status: 'running',
              },
            ]
          : [],
      });
    if (path === '/v1/service-instances/' + serviceId + '/application/removal') {
      if (init?.method === 'GET')
        return Response.json({
          service_id: serviceId,
          instance_id: linkedInstanceId,
          application_id: 'hermes',
          operation: 'application_remove',
          destroys_vm: false,
          destructive: true,
          available: true,
          unavailable_reason: null,
          confirmation: { required: true, field: 'confirm_service_id', value: serviceId },
          options: {
            delete_data: {
              default: true,
              when_true: 'Se elimina el proyecto y los datos administrados.',
              when_false: 'Se conserva el volumen de datos.',
            },
          },
          impact: {
            removed: ['Servicio Hermes'],
            removed_projects: ['hermes-agent'],
            preserved: ['KVM', 'disco del VPS', 'IP'],
            after: 'La KVM queda disponible para otra aplicación.',
          },
        });
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual({
        confirm_service_id: serviceId,
        delete_data: false,
      });
      expect(new Headers(init?.headers).get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/i);
      removalRunning = true;
      return Response.json(
        { guest_operation_id: applicationRemovalOperationId, status: 'queued' },
        { status: 202 },
      );
    }
    if (path === '/v1/service-instances/' + serviceId + '/tls-ca') {
      expect(new Headers(init?.headers).get('Accept')).toBe('application/x-pem-file');
      return new Response(pilotBody, { headers: { 'Content-Type': pilotMedia } });
    }
    if (path === '/v1/service-instances/' + serviceId + '/delegations') {
      return Response.json({
        delegations: [
          {
            grant_id: delegationId,
            service_id: serviceId,
            domain_id: domainId,
            action: 'activate-alias',
            state: 'applied',
            expires_at: timestamp,
          },
        ],
      });
    }
    if (
      path ===
      '/v1/service-instances/' + serviceId + '/delegations/' + delegationId + '/reconcile'
    ) {
      expect(init?.method).toBe('POST');
      expect(init?.body).toBeUndefined();
      reconciliations++;
      return Response.json({ state: 'verified' });
    }
    if (path.endsWith('/domains'))
      return Response.json({
        primary: null,
        active_primary: null,
        domains: [
          {
            domain_id: domainId,
            fqdn: 'test.example.net',
            mode: 'external',
            primary: false,
            status: 'public_dns_verified',
            tls_status: 'not_configured',
            access_url: null,
            redirect_target: null,
            expires_at: '2026-12-20T00:00:00Z',
            generation: 1,
            records: [],
            guest_action: {
              application: 'n8n',
              authorization_after_handoff: 'guest_signature_required',
              operations: [
                {
                  action: 'activate-alias',
                  label: 'Activar alias',
                  verification_path: 'verify-alias',
                },
              ],
            },
            publication_verification: null,
          },
        ],
      });
    if (path.endsWith('/domains/' + domainId + '/apply')) {
      expect(JSON.parse(String(init?.body))).toEqual({ change: 'activate-alias' });
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      domainWrites++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path.endsWith('/docker/projects'))
      return Response.json({
        service_id: serviceId,
        available: true,
        projects: [
          { name: 'custom-tools', revision: 2, services: ['app'], published_ports: [8080] },
        ],
      });
    if (path.endsWith('/docker/projects/custom-tools') && init?.method === 'GET') {
      return Response.json({
        name: 'custom-tools',
        revision: 2,
        compose: 'fixture-private-compose',
        variables: [
          { name: 'MODE', value: 'demo', sensitive: false, masked: false },
          { name: 'API_SECRET', value: 'fixture-private-variable', sensitive: true, masked: false },
        ],
      });
    }
    if (path.endsWith('/docker/projects/custom-tools/environment')) {
      expect(init?.method).toBe('PATCH');
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      expect(JSON.parse(String(init?.body))).toEqual({
        expected_revision: 2,
        set: [{ name: 'MODE', value: 'production', sensitive: false }],
        unset: [],
      });
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path.endsWith('/docker/projects/custom-tools')) {
      expect(init?.method).toBe('DELETE');
      expect(init?.body).toBeUndefined();
      expect(new URL(String(input)).searchParams.has('remove_volumes')).toBe(false);
      projectRemovals++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path.endsWith('/docker/projects/validate'))
      return Response.json(
        {
          detail: {
            code: 'COMPOSE_FIELD_NOT_ALLOWED',
            path: 'services.app.privileged',
            input: 'fixture-not-returned',
          },
        },
        { status: 422 },
      );
    if (path.endsWith('/environment'))
      return Response.json({
        service_id: serviceId,
        available: true,
        unavailable_reason: null,
        revision: 2,
        last_change: null,
        variables: [
          {
            name: 'SENSITIVE_TEST',
            value: 'unexpected-upstream-value',
            sensitive: true,
            masked: false,
          },
        ],
      });
    if (path === '/v1/service-instances/' + serviceId + '/environment/API_SECRET/reveal') {
      expect(init?.method).toBe('GET');
      expect(init?.body).toBeUndefined();
      secretRevealRequests++;
      return Response.json({
        service_id: serviceId,
        name: 'API_SECRET',
        sensitive: true,
        value: 'fixture-revealed-secret',
      });
    }
    if (path.endsWith('/guest-operations')) {
      expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(intent);
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'restart' });
      sent++;
      return Response.json({ guest_operation_id: operationId, status: 'queued' }, { status: 202 });
    }
    if (path === '/v1/guest-operations/' + operationId)
      return Response.json({
        service_id: operationService,
        guest_operation_id: operationId,
        action: 'restart',
        status: 'succeeded',
        result: { status: 'done', token: 'unexpected-operation-value' },
      });
    if (path === '/v1/guest-operations/' + applicationRemovalOperationId)
      return Response.json({
        service_id: serviceId,
        guest_operation_id: applicationRemovalOperationId,
        action: 'application_remove',
        status: removalRunning ? 'running' : 'succeeded',
        result: { vm_preserved: true },
      });
    return Response.json({ detail: 'UNEXPECTED_TEST_PATH' }, { status: 404 });
  });

  try {
    const connection = createConnection(database, keyring, {
      name: 'Fixture DEV',
      endpoint: 'https://fixture.invalid',
      bearer,
    });
    expect((await validateConnection(database, config, connection.id)).ok).toBe(true);
    activateConnection(
      database,
      connection.id,
      { action: 'activate', confirmSingleTenant: true },
      true,
    );
    const password = 'fixture-password-management';
    await createUser(database, 'fixture.admin', password, 'Administrador', 'tenant');
    const operatorId = await createUser(
      database,
      'fixture.operator',
      password,
      'Operador',
      'tenant',
    );
    replaceUserGrants(database, operatorId, [
      { connectionId: connection.id, canRead: true, canOperate: true },
    ]);
    async function login(username: string) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/v2/auth/login',
        headers: { origin: config.publicOrigin },
        payload: { username, password },
      });
      expect(response.statusCode).toBe(200);
      return {
        cookie: response.cookies.map(({ name, value }) => name + '=' + value).join('; '),
        origin: config.publicOrigin,
        'x-csrf-token': response.json().csrfToken as string,
        'idempotency-key': intent,
      };
    }
    const admin = await login('fixture.admin');
    const operator = await login('fixture.operator');
    const mislabeledProduction = createConnection(database, keyring, {
      name: 'Fixture production mislabeled',
      endpoint: 'https://iac.cyberfuel.com',
      kind: 'controlplane-v2',
      bearer,
    });
    const blocked = await app.inject({
      method: 'POST',
      url:
        '/api/v2/service-instances/' +
        serviceId +
        '/manage/application?connectionId=' +
        mislabeledProduction.id,
      headers: admin,
      payload: { action: 'restart' },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().code).toBe('PROD_MUTATIONS_DISABLED');

    const caUrl =
      '/api/v2/service-instances/' + serviceId + '/tls-ca?connectionId=' + connection.id;
    expect((await app.inject({ url: caUrl })).statusCode).toBe(401);
    const certificate = await app.inject({ url: caUrl, headers: admin });
    expect(certificate.statusCode).toBe(200);
    expect(certificate.headers['cache-control']).toBe('no-store');
    expect(certificate.json().item).toMatchObject({
      pem: pilotCa,
      fingerprint: expect.stringMatching(/^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/),
    });
    pilotMedia = 'text/html';
    expect((await app.inject({ url: caUrl, headers: admin })).statusCode).toBe(502);
    pilotMedia = 'application/x-pem-file';
    pilotBody += pilotCa;
    expect((await app.inject({ url: caUrl, headers: admin })).statusCode).toBe(502);
    const reconcileGrant = {
      method: 'POST' as const,
      url:
        '/api/v2/service-instances/' +
        serviceId +
        '/domains/' +
        domainId +
        '/delegations/' +
        delegationId +
        '/reconcile?connectionId=' +
        connection.id,
      headers: admin,
      payload: { confirm: true },
    };
    expect((await app.inject({ ...reconcileGrant, headers: operator })).statusCode).toBe(403);
    expect((await app.inject({ ...reconcileGrant, payload: { confirm: false } })).statusCode).toBe(
      400,
    );
    expect(
      (
        await app.inject({
          ...reconcileGrant,
          url: reconcileGrant.url.replace(domainId, randomUUID()),
        })
      ).statusCode,
    ).toBe(404);
    expect((await app.inject(reconcileGrant)).json().result).toEqual({ state: 'verified' });
    expect(reconciliations).toBe(1);
    const root = '/api/v2/service-instances/' + serviceId + '/manage/';
    const query = '?connectionId=' + connection.id;
    applicationLifecycleContract = true;
    const installOnInstanceUrl = '/api/v2/instances/' + linkedInstanceId + '/applications' + query;
    const installOnInstancePayload = {
      application_id: 'n8n',
      configuration: { admin_user: 'qa-user' },
      secrets: { ADMIN_PASSWORD: 'fixture-existing-vps-password' },
    };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: installOnInstanceUrl,
          headers: { ...operator, 'idempotency-key': randomUUID() },
          payload: installOnInstancePayload,
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: installOnInstanceUrl,
          headers: { ...admin, 'x-csrf-token': 'invalid', 'idempotency-key': randomUUID() },
          payload: installOnInstancePayload,
        })
      ).statusCode,
    ).toBe(403);
    const installOnInstance = await app.inject({
      method: 'POST',
      url: installOnInstanceUrl,
      headers: { ...admin, 'idempotency-key': randomUUID() },
      payload: installOnInstancePayload,
    });
    expect(installOnInstance.statusCode).toBe(202);
    expect(installOnInstance.json().item).toMatchObject({
      instance_id: linkedInstanceId,
      service_id: installedServiceId,
      job_id: installedJobId,
      status: 'waiting_vm',
    });
    expect(installOnInstance.body).not.toContain('fixture-existing-vps-password');
    expect(applicationInstallRequests).toBe(1);
    applicationLifecycleContract = false;

    const command = {
      method: 'POST' as const,
      url: root + 'application' + query,
      payload: { action: 'restart' },
    };
    expect((await app.inject(command)).statusCode).toBe(401);
    expect((await app.inject({ ...command, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...command, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ ...command, headers: admin, payload: { action: 'exec' } })).statusCode,
    ).toBe(400);
    expect(sent).toBe(0);
    effectiveScope = ['logs'];
    const scopedPolicy = await app.inject({ url: root + 'management' + query, headers: admin });
    expect(scopedPolicy.json().item).toMatchObject({ scope: ['logs'], actions: [] });
    expect((await app.inject({ ...command, headers: admin })).json().code).toBe(
      'MANAGEMENT_ACTION_UNAVAILABLE',
    );
    expect(sent).toBe(0);
    effectiveScope = ['restart'];
    const accepted = await app.inject({ ...command, headers: admin });
    expect(accepted.statusCode).toBe(202);
    expect(accepted.json().item.guest_operation_id).toBe(operationId);
    expect(sent).toBe(1);

    const environment = await app.inject({ url: root + 'environment' + query, headers: admin });
    expect(environment.statusCode).toBe(200);
    expect(environment.headers['cache-control']).toBe('no-store');
    expect(environment.json().item.variables[0].value).toBeNull();
    const read = { url: root + 'operation/' + operationId + query, headers: admin };
    expect((await app.inject(read)).json().item.result).toEqual({ status: 'done' });
    const apply = { method: 'POST' as const, url: root + 'applyDomain' + query, headers: admin };
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'promote' } })).statusCode,
    ).toBe(409);
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'activate-alias' } })).statusCode,
    ).toBe(202);
    const variables = await app.inject({
      url: root + 'projectVariables/custom-tools' + query,
      headers: admin,
    });
    expect(variables.statusCode).toBe(200);
    expect(variables.headers['cache-control']).toBe('no-store');
    expect(variables.json().item).toEqual({
      name: 'custom-tools',
      revision: 2,
      variables: [
        { name: 'MODE', value: 'demo', sensitive: false, masked: false },
        { name: 'API_SECRET', value: null, sensitive: true, masked: false },
      ],
    });
    const applyProject = {
      method: 'POST' as const,
      url: root + 'applyProjectVariables' + query,
      headers: admin,
      payload: {
        name: 'custom-tools',
        expected_revision: 2,
        set: [{ name: 'MODE', value: 'production', sensitive: false }],
        unset: [],
      },
    };
    expect((await app.inject({ ...applyProject, headers: operator })).statusCode).toBe(403);
    expect(
      (
        await app.inject({
          ...applyProject,
          payload: { ...applyProject.payload, name: 'iacp-managed' },
        })
      ).statusCode,
    ).toBe(409);
    expect((await app.inject(applyProject)).statusCode).toBe(202);

    const cleanup = {
      method: 'POST' as const,
      url: root + 'removeProject' + query,
      headers: admin,
    };
    expect((await app.inject({ ...cleanup, payload: { name: 'iacp-managed' } })).statusCode).toBe(
      409,
    );
    expect((await app.inject({ ...cleanup, payload: { name: 'custom-tools' } })).statusCode).toBe(
      202,
    );
    const validate = await app.inject({
      ...cleanup,
      url: root + 'validateProject' + query,
      payload: { name: 'custom-tools', compose: 'services: {}' },
    });
    expect(validate.statusCode).toBe(200);
    expect(validate.json().item).toEqual({
      valid: false,
      code: 'COMPOSE_FIELD_NOT_ALLOWED',
      path: 'services.app.privileged',
    });
    operationService = randomUUID();
    expect((await app.inject(read)).statusCode).toBe(404);
    const bareRoot = '/api/v2/instances/' + bareInstance + '/manage/';
    const bareInstall = {
      ...command,
      url: bareRoot + 'docker' + query,
      headers: admin,
      payload: { action: 'install' },
    };
    expect((await app.inject(bareInstall)).statusCode).toBe(409);
    bareDocker = true;
    // La interfaz solo ofrece Docker con modalidad administrada y disponibilidad.
    expect(
      (await app.inject({ url: bareRoot + 'management' + query, headers: admin })).json().item,
    ).toMatchObject({ mode: 'managed', available: true, capabilities: { docker: true } });
    bareStopped = true;
    expect(
      (await app.inject({ url: bareRoot + 'management' + query, headers: admin })).json().item,
    ).toMatchObject({ available: false, unavailable_reason: 'INSTANCE_NOT_RUNNING' });
    bareStopped = false;
    expect((await app.inject({ ...bareInstall, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...bareInstall, headers: { ...admin, 'x-csrf-token': 'bad' } }))
        .statusCode,
    ).toBe(403);
    expect((await app.inject({ ...bareInstall, url: root + 'docker' + query })).statusCode).toBe(
      400,
    );
    expect(bareInstallRequests).toBe(0);
    expect((await app.inject(bareInstall)).json().item.guest_operation_id).toBe(bareOperation);
    const bareRead = { url: bareRoot + 'operation/' + bareOperation + query, headers: admin };
    expect((await app.inject(bareRead)).json().item.result).toEqual({ status: 'done' });
    bareOperationInstance = randomUUID();
    expect((await app.inject(bareRead)).statusCode).toBe(404);
    bareDocker = false;

    const retentionRoute = '/api/v2/network/retained-addresses' + query;
    expect((await app.inject({ url: retentionRoute, headers: operator })).statusCode).toBe(403);
    const retention = await app.inject({ url: retentionRoute, headers: admin });
    expect(retention.statusCode).toBe(200);
    expect(retention.headers['cache-control']).toBe('no-store');
    expect(retention.json().items[0]).toMatchObject({ reason: 'external_dns_pointing' });
    expect(retention.body).not.toContain('fixture-not-returned');

    const dockerCommand = {
      ...cleanup,
      url: root + 'docker' + query,
      payload: { action: 'pull', project: 'iacp-managed' },
    };
    expect((await app.inject(dockerCommand)).json().code).toBe('CUSTOM_PROJECT_NOT_AVAILABLE');
    const sshUrl = '/api/v2/instances/' + serviceId + '/maintenance/sshKeys' + query;
    const sshAdd = {
      method: 'POST' as const,
      url: sshUrl,
      headers: admin,
      payload: { action: 'addSshKey', publicKey: 'ssh-ed25519 ' + 'A'.repeat(55), confirm: true },
    };
    expect((await app.inject({ ...sshAdd, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...sshAdd, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ ...sshAdd, payload: { ...sshAdd.payload, publicKey: 'invalid' } }))
        .statusCode,
    ).toBe(400);
    expect((await app.inject(sshAdd)).json().item.keys).toEqual([
      {
        key_id: sshKey,
        fingerprint: 'SHA256:' + 'a'.repeat(43),
        type: 'ssh-ed25519',
        comment: '[oculto]',
        restricted: false,
      },
    ]);
    expect(
      (
        await app.inject({
          ...sshAdd,
          payload: { action: 'removeSshKey', keyId: sshKey, confirm: true },
        })
      ).json().item.keys,
    ).toEqual([]);
    const firewallUrl = '/api/v2/instances/' + serviceId + '/maintenance/firewall' + query;
    latestRootPasswordContract = true;
    const rootPasswordUrl = '/api/v2/instances/' + serviceId + '/maintenance/root-password' + query;
    expect((await app.inject({ url: rootPasswordUrl, headers: operator })).statusCode).toBe(403);
    const rootPasswordRead = await app.inject({ url: rootPasswordUrl, headers: admin });
    expect(rootPasswordRead.statusCode).toBe(200);
    expect(rootPasswordRead.headers['cache-control']).toBe('no-store');
    expect(rootPasswordRead.json().item.root_password).toBe('fixture-recoverable-root-password');
    const readAudit = database
      .prepare(
        "SELECT action, resource FROM audit_events WHERE action='instance-root-password-read'",
      )
      .get() as { action: string; resource: string };
    expect(readAudit).toEqual({
      action: 'instance-root-password-read',
      resource: 'instance:' + serviceId,
    });
    expect(JSON.stringify(readAudit)).not.toContain('fixture-recoverable-root-password');
    latestMaintenanceContract = true;
    const releaseRequest = {
      ...command,
      headers: { ...admin, 'idempotency-key': intent },
      url: root + 'releaseChange' + query,
      payload: { action: 'update', target_recipe: '11' },
    };
    expect((await app.inject(releaseRequest)).json().code).toBe('RELEASE_TRANSITION_NOT_APPROVED');
    expect(releaseRequests).toBe(0);
    releasePermitted = true;
    expect(
      (
        await app.inject({
          ...releaseRequest,
          payload: { ...releaseRequest.payload, image: 'fixture' },
        })
      ).statusCode,
    ).toBe(400);
    expect((await app.inject(releaseRequest)).json().item).toEqual({
      guest_operation_id: operationId,
      status: 'queued',
    });
    expect(releaseRequests).toBe(1);
    const firewallCapabilities = await app.inject({
      url: '/api/v2/instances/' + serviceId + '/maintenance/capabilities' + query,
      headers: admin,
    });
    expect(firewallCapabilities.json().item).toMatchObject({
      firewall: true,
      setFirewall: true,
      addFirewallRule: true,
      updateFirewallRule: true,
      removeFirewallRule: true,
    });
    const firewallRead = await app.inject({ url: firewallUrl, headers: admin });
    expect(firewallRead.statusCode).toBe(200);
    expect(firewallRead.headers['cache-control']).toBe('no-store');
    expect(firewallRead.json().item).toMatchObject({
      instance_id: serviceId,
      scope: 'guest',
      protected_ports: [22, 80, 443],
    });
    const firewallChangeRequest = {
      method: 'POST' as const,
      url: firewallUrl,
      headers: admin,
    };
    const setFirewallResponse = await app.inject({
      ...firewallChangeRequest,
      payload: {
        action: 'settings',
        enabled: true,
        defaultInbound: 'drop',
        confirm: true,
      },
    });
    expect(setFirewallResponse.statusCode).toBe(200);
    expect(setFirewallResponse.json().item).toMatchObject({ enabled: true, active: true });
    const addFirewallResponse = await app.inject({
      ...firewallChangeRequest,
      payload: {
        action: 'addRule',
        rule: {
          action: 'accept',
          protocol: 'tcp',
          port: 8443,
          port_end: null,
          source: null,
          comment: bearer,
        },
        confirm: true,
      },
    });
    expect(addFirewallResponse.statusCode).toBe(200);
    expect(addFirewallResponse.json().item.rules[0].comment).toBe('[oculto]');
    expect(addFirewallResponse.body).not.toContain(bearer);
    const updateFirewallResponse = await app.inject({
      ...firewallChangeRequest,
      payload: {
        action: 'updateRule',
        ruleId: firewallRuleId,
        rule: { action: 'drop', protocol: 'tcp', port: 8444 },
        confirm: true,
      },
    });
    expect(updateFirewallResponse.statusCode).toBe(200);
    const removeFirewallResponse = await app.inject({
      ...firewallChangeRequest,
      payload: { action: 'removeRule', ruleId: firewallRuleId, confirm: true },
    });
    expect(removeFirewallResponse.statusCode).toBe(200);
    expect(firewallRequests).toEqual(['settings', 'add', 'update', 'remove']);
    expect(
      (
        await app.inject({
          ...firewallChangeRequest,
          headers: operator,
          payload: { action: 'settings', enabled: true, confirm: true },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          ...firewallChangeRequest,
          headers: { ...admin, 'x-csrf-token': 'invalid' },
          payload: { action: 'settings', enabled: true, confirm: true },
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          ...firewallChangeRequest,
          payload: { action: 'removeRule', ruleId: firewallRuleId, confirm: false },
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          ...firewallChangeRequest,
          url:
            '/api/v2/instances/' +
            serviceId +
            '/maintenance/firewall?connectionId=' +
            mislabeledProduction.id,
          payload: { action: 'settings', enabled: true, confirm: true },
        })
      ).json().code,
    ).toBe('PROD_MUTATIONS_DISABLED');
    const transfer = {
      ...cleanup,
      url: root + 'revokeManagement' + query,
      payload: { confirm: true },
    };
    expect((await app.inject({ ...transfer, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...transfer, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect((await app.inject({ ...transfer, payload: { confirm: false } })).statusCode).toBe(400);
    expect((await app.inject(transfer)).json().item).toEqual({
      service_id: serviceId,
      mode: 'self_managed',
    });
    expect((await app.inject(transfer)).statusCode).toBe(200);
    expect((await app.inject({ url: sshUrl, headers: admin })).json().code).toBe(
      'SERVICE_MANAGEMENT_NOT_GRANTED',
    );
    expect(revocations).toBe(1);
    expect((await app.inject(read)).statusCode).toBe(409);
    expect((await app.inject(dockerCommand)).json().code).toBe('MANAGEMENT_UNAVAILABLE');
    expect(
      (
        await app.inject({
          ...command,
          headers: admin,
          url: root + 'applyEnvironment' + query,
          payload: {
            set: [{ name: 'APP_TOKEN', generate: true, sensitive: true }],
            unset: [],
            expected_revision: 2,
          },
        })
      ).json().code,
    ).toBe('MANAGEMENT_UNAVAILABLE');
    expect(
      (
        await app.inject({
          ...command,
          headers: admin,
          url: '/api/v2/service-instances/' + serviceId + '/reauthenticate' + query,
          payload: { mode: 'subscription' },
        })
      ).json().code,
    ).toBe('MANAGEMENT_UNAVAILABLE');
    expect((await app.inject({ ...command, headers: admin })).statusCode).toBe(409);
    expect(
      (await app.inject({ ...apply, payload: { domainId, change: 'activate-alias' } })).statusCode,
    ).toBe(409);
    expect((await app.inject({ ...cleanup, payload: { name: 'custom-tools' } })).statusCode).toBe(
      409,
    );
    const maintenance = '/api/v2/instances/' + serviceId + '/maintenance/';
    const policyRequest = { url: maintenance + 'policy' + query, headers: admin };
    const policyResponse = await app.inject(policyRequest);
    expect(policyResponse.statusCode, policyResponse.json().code).toBe(200);
    expect(policyResponse.json().item.reinstall_restrictions).toEqual(['INSTANCE_PROTECTED']);
    expect(policyResponse.body).not.toContain(bearer);
    expect((await app.inject({ ...policyRequest, headers: {} })).statusCode).toBe(401);
    policyInstance = randomUUID();
    expect((await app.inject(policyRequest)).statusCode).toBe(502);
    const metrics = { url: maintenance + 'metrics' + query + '&timeframe=day', headers: admin };
    const response = await app.inject(metrics);
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.json().item).toMatchObject({
      timeframe: 'day',
      current: { cpu_percent: 0, root_filesystem_used_bytes: null },
      series: [{ time: timestamp, memory_used_bytes: null, disk_write_bytes_per_second: 6 }],
    });
    expect((await app.inject({ ...metrics, headers: {} })).statusCode).toBe(401);
    expect(
      (await app.inject({ ...metrics, url: metrics.url.replace('day', 'minute') })).statusCode,
    ).toBe(400);
    maintenanceRejected = true;
    expect((await app.inject(metrics)).json().code).toBe('INSTANCE_NOT_READY');
    maintenanceDrift = true;
    expect((await app.inject(metrics)).json().code).toBe(
      'INSTANCE_MAINTENANCE_CONTRACT_UNAVAILABLE',
    );
    maintenanceDrift = false;
    const snapshotCommand = {
      method: 'POST' as const,
      url: maintenance + 'snapshots' + query,
      headers: admin,
      payload: { action: 'create', description: 'Prueba', confirm: true },
    };
    expect((await app.inject({ ...snapshotCommand, headers: operator })).statusCode).toBe(403);
    expect(
      (await app.inject({ ...snapshotCommand, headers: { ...admin, 'x-csrf-token': 'invalid' } }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          ...snapshotCommand,
          url: maintenance + 'snapshots?connectionId=' + mislabeledProduction.id,
        })
      ).json().code,
    ).toBe('PROD_MUTATIONS_DISABLED');
    expect(
      (
        await app.inject({
          ...snapshotCommand,
          payload: { ...snapshotCommand.payload, confirm: false },
        })
      ).statusCode,
    ).toBe(400);
    for (const action of ['create', 'create', 'restore', 'delete']) {
      const accepted = await app.inject({
        ...snapshotCommand,
        payload:
          action === 'create'
            ? snapshotCommand.payload
            : { action, name: snapshotName, confirm: true },
      });
      expect(accepted.statusCode).toBe(202);
      expect(accepted.json().item.snapshot_operation_id).toBe(operationId);
    }
    expect(snapshotRequests).toEqual(['create', 'create', 'restore', 'delete']);
    snapshotStatus = 'succeeded';
    const tracking = await app.inject({
      url: maintenance + 'snapshotOperation/' + operationId + query,
      headers: admin,
    });
    expect(tracking.json().item.status).toBe('succeeded');
    const snapshots = await app.inject({ url: snapshotCommand.url, headers: admin });
    expect(snapshots.json().item.snapshots[0].description).toBe('[oculto]');
    expect(snapshots.body).not.toContain(bearer);

    reinstallContract = true;
    const reinstallUrl = maintenance + 'reinstall' + query;
    const reinstallImpact = await app.inject({
      url: maintenance + 'reinstallImpact' + query,
      headers: admin,
    });
    expect(reinstallImpact.statusCode, reinstallImpact.body).toBe(200);
    expect(reinstallImpact.headers['cache-control']).toBe('no-store');
    expect(reinstallImpact.json().item).toMatchObject({
      available: true,
      destroys_vm: false,
      confirmation: { fields: ['confirm_name', 'retire_application'] },
      impact: { preserved: ['VMID', 'IP', 'nombre y plan'] },
    });
    expect(
      (await app.inject({ url: maintenance + 'reinstallImpact' + query, headers: {} })).statusCode,
    ).toBe(401);
    const reinstallPayload = {
      confirmName: 'qa-vps',
      imageId: 'ubuntu-24',
      sshPublicKey: reinstallPublicKey,
      retireApplication: true,
      application: {
        application_id: 'n8n',
        configuration: { admin_user: 'qa-user' },
        secrets: { OWNER_PASSWORD: 'test-only-reinstall-secret' },
      },
      confirm: true,
    };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: reinstallUrl,
          headers: { ...operator, 'idempotency-key': randomUUID() },
          payload: reinstallPayload,
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: reinstallUrl,
          headers: { ...admin, 'idempotency-key': randomUUID() },
          payload: { ...reinstallPayload, confirm: false },
        })
      ).statusCode,
    ).toBe(400);
    const reinstallKey = randomUUID();
    const acceptedReinstall = await app.inject({
      method: 'POST',
      url: reinstallUrl,
      headers: { ...admin, 'idempotency-key': reinstallKey },
      payload: reinstallPayload,
    });
    expect(acceptedReinstall.statusCode, acceptedReinstall.body).toBe(202);
    expect(acceptedReinstall.json().item).toMatchObject({
      action: 'reinstall',
      status: 'queued',
      snapshot_operation_id: reinstallOperationId,
      error: null,
    });
    expect(acceptedReinstall.body).not.toContain(bearer);
    expect(acceptedReinstall.body).not.toContain('root_password');
    expect(acceptedReinstall.body).not.toContain('test-only-reinstall-secret');
    reinstallStatus = 'succeeded';
    const reinstallEvidence = await app.inject({
      url: maintenance + 'reinstallOperation/' + reinstallOperationId + query,
      headers: admin,
    });
    expect(reinstallEvidence.statusCode).toBe(200);
    expect(reinstallEvidence.json().item).toMatchObject({
      action: 'reinstall',
      status: 'succeeded',
      error: null,
      finished_at: timestamp,
    });
    expect(reinstallEvidence.body).not.toContain('unexpected detail');
    expect(reinstallRequests).toBe(1);

    secretRevealContract = true;
    revoked = false;
    effectiveScope = ['environment-management'];
    const revealPolicy = await app.inject({ url: root + 'management' + query, headers: admin });
    expect(revealPolicy.statusCode).toBe(200);
    expect(revealPolicy.json().item.capabilities.revealEnvironmentSecret).toBe(true);
    const revealUrl =
      '/api/v2/service-instances/' + serviceId + '/manage/revealEnvironmentSecret' + query;
    const revealRequest = {
      method: 'POST' as const,
      url: revealUrl,
      payload: { name: 'API_SECRET' },
    };
    expect((await app.inject({ ...revealRequest, headers: operator })).statusCode).toBe(403);
    expect((await app.inject({ ...revealRequest, headers: admin })).json().code).toBe(
      'ENVIRONMENT_SECRET_REVEAL_NOT_AUTHORIZED',
    );
    expect(secretRevealRequests).toBe(0);

    effectiveScope = ['environment-management', 'environment-secret-reveal'];
    const revealed = await app.inject({ ...revealRequest, headers: admin });
    expect(revealed.statusCode).toBe(200);
    expect(revealed.headers['cache-control']).toBe('no-store');
    expect(revealed.json().item).toEqual({
      service_id: serviceId,
      name: 'API_SECRET',
      sensitive: true,
      value: 'fixture-revealed-secret',
    });
    expect(secretRevealRequests).toBe(1);
    const revealAudit = database
      .prepare("SELECT action, resource FROM audit_events WHERE action='environment-secret-reveal'")
      .all();
    expect(revealAudit).toEqual([
      { action: 'environment-secret-reveal', resource: 'service:' + serviceId },
    ]);
    expect(JSON.stringify(revealAudit)).not.toContain('API_SECRET');
    expect(JSON.stringify(revealAudit)).not.toContain('fixture-revealed-secret');

    applicationLifecycleContract = true;
    effectiveScope = ['application-lifecycle'];
    const applicationImpact = await app.inject({
      url: root + 'applicationRemovalImpact' + query,
      headers: admin,
    });
    expect(applicationImpact.statusCode, applicationImpact.body).toBe(200);
    expect(applicationImpact.json().item).toMatchObject({
      service_id: serviceId,
      instance_id: linkedInstanceId,
      destroys_vm: false,
      available: true,
    });
    expect(applicationImpact.body).not.toContain(bearer);

    const removeApplicationUrl = root + 'removeApplication' + query;
    const removalPayload = { confirm_service_id: serviceId, delete_data: false };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: removeApplicationUrl,
          headers: { ...operator, 'idempotency-key': randomUUID() },
          payload: removalPayload,
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: removeApplicationUrl,
          headers: { ...admin, 'idempotency-key': randomUUID() },
          payload: { ...removalPayload, confirm_service_id: randomUUID() },
        })
      ).statusCode,
    ).toBe(400);
    const removalAccepted = await app.inject({
      method: 'POST',
      url: removeApplicationUrl,
      headers: { ...admin, 'idempotency-key': randomUUID() },
      payload: removalPayload,
    });
    expect(removalAccepted.statusCode).toBe(202);
    expect(removalAccepted.json().item).toEqual({
      guest_operation_id: applicationRemovalOperationId,
      status: 'queued',
    });
    expect(removalAccepted.body).not.toContain(bearer);
    const activeRemovalRead = await app.inject({
      url: root + 'operation/' + applicationRemovalOperationId + query,
      headers: admin,
    });
    expect(activeRemovalRead.statusCode, activeRemovalRead.body).toBe(200);
    expect(activeRemovalRead.json().item.status).toBe('running');
    expect(
      (await app.inject({ url: root + 'operation/' + operationId + query, headers: admin }))
        .statusCode,
    ).toBe(409);
    removalRunning = false;
    applicationRemoved = true;
    const removalTracking = await app.inject({
      url: root + 'operation/' + applicationRemovalOperationId + query,
      headers: admin,
    });
    expect(removalTracking.statusCode, removalTracking.body).toBe(200);
    expect(removalTracking.json().item).toMatchObject({
      action: 'application_remove',
      status: 'succeeded',
      result: { vm_preserved: true },
    });

    expect({ sent, domainWrites, projectRemovals }).toEqual({
      sent: 1,
      domainWrites: 1,
      projectRemovals: 1,
    });
  } finally {
    stub.mockRestore();
    await app.close();
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
}, 15000);
