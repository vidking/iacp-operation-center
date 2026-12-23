import { isIP } from 'node:net';
import { z } from 'zod';
import { applicationInstallRequest } from './resource-management';

const base = '/v1/instances/{instance_id}';

export const instanceMaintenanceRoutes = {
  policy: ['GET', base + '/capabilities'],
  activity: ['GET', '/v1/audit/requests'],
  metrics: ['GET', base + '/metrics'],
  sshKeys: ['GET', base + '/ssh-keys'],
  addSshKey: ['POST', base + '/ssh-keys'],
  removeSshKey: ['DELETE', base + '/ssh-keys/{key_id}'],
  snapshots: ['GET', base + '/snapshots'],
  snapshotOperation: ['GET', base + '/snapshot-operations/{operation_id}'],
  create: ['POST', base + '/snapshots'],
  restore: ['POST', base + '/snapshots/{name}/restore'],
  delete: ['DELETE', base + '/snapshots/{name}'],
  firewall: ['GET', base + '/firewall'],
  setFirewall: ['PUT', base + '/firewall'],
  addFirewallRule: ['POST', base + '/firewall/rules'],
  updateFirewallRule: ['PUT', base + '/firewall/rules/{rule_id}'],
  removeFirewallRule: ['DELETE', base + '/firewall/rules/{rule_id}'],
  reinstall: ['POST', base + '/reinstall'],
  reinstallImpact: ['GET', base + '/reinstall-impact'],
  reinstallOperation: ['GET', base + '/reinstall/{operation_id}'],
  consoleSessions: ['GET', base + '/console-sessions'],
  createConsoleSession: ['POST', base + '/console-sessions'],
  consoleSession: ['GET', base + '/console-sessions/{session_id}'],
  closeConsoleSession: ['DELETE', base + '/console-sessions/{session_id}'],
  getRootPassword: ['GET', base + '/root-password'],
  setRootPassword: ['PUT', base + '/root-password'],
  getHostname: ['GET', base + '/hostname'],
  setHostname: ['PUT', base + '/hostname'],
} as const;

export type InstanceMaintenanceRoute = keyof typeof instanceMaintenanceRoutes;

export const consoleSessionRequest = z
  .object({
    kind: z.enum(['vps', 'container', 'recovery']),
    container: z
      .string()
      .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/)
      .optional(),
    return_to_host: z.boolean().optional(),
    ttl_seconds: z.number().int().min(60).max(1800).optional(),
  })
  .strict()
  .refine((input) => input.kind !== 'container' || Boolean(input.container), {
    message: 'La terminal de contenedor requiere seleccionar el contenedor.',
    path: ['container'],
  });

export const consoleSessionEvidence = z.object({
  session_id: z.uuid(),
  instance_id: z.string().min(1),
  kind: z.enum(['vps', 'container', 'recovery']),
  container: z.string().nullable(),
  return_to_host: z.boolean(),
  status: z.enum(['pending', 'active', 'closed']),
  created_at: z.string(),
  expires_at: z.string(),
  connected_at: z.string().nullable(),
  closed_at: z.string().nullable(),
  close_reason: z.string().nullable(),
  bytes_in: z.number().int().nonnegative(),
  bytes_out: z.number().int().nonnegative(),
  stream_path: z.string(),
});

export const consoleSessionCreatedEvidence = consoleSessionEvidence.extend({
  ticket: z.string().min(32).max(256),
});

export const consoleSessionListEvidence = z.object({
  sessions: z.array(consoleSessionEvidence),
});

/** RFC 1123 en minúsculas, máximo 64: la misma regla que aplica el orquestador. */
export const hostnameRequest = z
  .object({
    hostname: z
      .string()
      .max(64)
      .regex(/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/),
  })
  .strict();
export const hostnameEvidence = z.object({
  instance_id: z.string().min(1),
  hostname: z.string().min(1).max(255),
});
export const rootPasswordRequest = z
  .object({ root_password: z.string().min(12).max(256) })
  .strict();
export const rootPasswordEvidence = z.object({
  instance_id: z.string().min(1),
  user: z.literal('root'),
  changed: z.literal(true),
  ssh_password_authentication: z.boolean().nullable(),
  ssh_permit_root_login: z.string().nullable(),
  root_locked: z.boolean().nullable(),
});
export const rootPasswordReadEvidence = z
  .object({
    instance_id: z.string().min(1),
    user: z.literal('root'),
    root_password: z.string().min(1).nullable(),
    root_password_known: z.boolean(),
    updated_at: z.string().nullable(),
  })
  .strict()
  .refine((value) => value.root_password_known === (value.root_password !== null), {
    message: 'La evidencia de custodia de la contraseña root es inconsistente.',
  });
export const instancePolicy = z.object({
  instance_id: z.uuid(),
  provisioning_status: z.string(),
  power_state: z.string(),
  guest_agent_checked_at: z.string().nullable(),
  guest_agent_seen_at: z.string().nullable(),
  applications: z.array(
    z.object({
      service_id: z.uuid(),
      application_id: z.string(),
      application_status: z.string(),
      mode: z.enum(['managed', 'self_managed']),
      revoked_at: z.string().nullable(),
    }),
  ),
  guest_restrictions: z.array(z.string()),
  reinstall_restrictions: z.array(z.string()),
});
const reinstallSshPublicKey = z
  .string()
  .trim()
  .min(40)
  .max(2000)
  .regex(
    // eslint-disable-next-line no-control-regex -- IACP's published SSH-key schema rejects ASCII controls.
    /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-[A-Za-z0-9-]+)\s+[A-Za-z0-9+/]+={0,2}(?:\s+[^\x00-\x1f]{1,160})?$/,
  );
export const reinstallImpactEvidence = z
  .object({
    operation: z.literal('reinstall'),
    destructive: z.literal(true),
    destroys_vm: z.literal(false),
    available: z.boolean(),
    restrictions: z.array(z.string()),
    confirmation: z.object({
      required: z.literal(true),
      fields: z.array(z.string()),
      confirm_name: z.string(),
    }),
    image: z.object({
      current: z.string().nullable(),
      choices: z.array(z.string()),
    }),
    applications: z.array(z.record(z.string(), z.unknown())),
    options: z.record(z.string(), z.string()),
    impact: z.object({
      destroyed: z.array(z.string()),
      preserved: z.array(z.string()),
      domain: z.object({ fqdn: z.string().nullable(), effect: z.string() }),
      rollback: z.string(),
    }),
  })
  .passthrough();

export const reinstallChange = z
  .object({
    confirmName: z.string().trim().min(1).max(63),
    imageId: z.string().max(63).nullable().optional(),
    sshPublicKey: reinstallSshPublicKey.optional(),
    rootPassword: z.string().min(12).max(256).optional(),
    retireApplication: z.literal(true).optional(),
    application: applicationInstallRequest.optional(),
    confirm: z.literal(true),
  })
  .strict()
  .refine((input) => Boolean(input.sshPublicKey || input.rootPassword), {
    message: 'Configura una llave pública SSH o una contraseña root nueva.',
    path: ['sshPublicKey'],
  });
export const reinstallOperation = z.object({
  snapshot_operation_id: z.string().min(1).max(100),
  action: z.literal('reinstall'),
  snapshot_name: z.string().max(100),
  status: z.enum(['queued', 'running', 'succeeded', 'failed']),
  error: z
    .string()
    .nullable()
    .optional()
    .transform((value) =>
      value ? (/^[A-Z][A-Z0-9_]{1,95}$/.test(value) ? value : 'REINSTALL_OPERATION_FAILED') : null,
    ),
  retired_service_ids: z.array(z.uuid()).optional(),
  application_service_id: z.uuid().nullable().optional(),
  application_error: z
    .string()
    .nullable()
    .optional()
    .transform((value) =>
      value
        ? /^[A-Z][A-Z0-9_]{1,95}$/.test(value)
          ? value
          : 'REINSTALL_APPLICATION_FAILED'
        : null,
    ),
  created_at: z.string(),
  finished_at: z.string().nullable(),
});
export const metricInterval = z.enum(['hour', 'day', 'week', 'month', 'year']);
const snapshotName = z.string().regex(/^iacp_\d{14}$/);
export const snapshotChange = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('create'),
      // IACP rejects ASCII control characters in snapshot descriptions.
      description: z
        .string()
        .max(200)
        // eslint-disable-next-line no-control-regex
        .regex(/^[^\x00-\x1f]*$/),
      confirm: z.literal(true),
    })
    .strict(),
  z.object({ action: z.literal('restore'), name: snapshotName, confirm: z.literal(true) }).strict(),
  z.object({ action: z.literal('delete'), name: snapshotName, confirm: z.literal(true) }).strict(),
]);
export const snapshotOperation = z.object({
  snapshot_operation_id: z.uuid(),
  action: z.enum(['create', 'restore', 'delete']),
  snapshot_name: snapshotName,
  status: z.enum(['queued', 'running', 'succeeded', 'failed']),
  error: z
    .string()
    .nullable()
    .optional()
    .transform((value) =>
      value ? (/^[A-Z][A-Z0-9_]{1,95}$/.test(value) ? value : 'SNAPSHOT_OPERATION_FAILED') : null,
    ),
  created_at: z.string(),
  finished_at: z.string().nullable().optional(),
});
export const snapshotInventory = z.object({
  instance_id: z.uuid(),
  limit: z.number().int().positive(),
  snapshots: z.array(
    z.object({ name: snapshotName, description: z.string(), created_at: z.string().nullable() }),
  ),
  last_operation: snapshotOperation.nullable(),
});

const metric = z.number().nullable();
export const instanceMetrics = z.object({
  instance_id: z.uuid(),
  timeframe: metricInterval,
  current: z.object({
    status: z.string().nullable(),
    uptime_seconds: metric,
    cpu_percent: metric,
    cpus: metric,
    memory_used_bytes: metric,
    memory_total_bytes: metric,
    disk_total_bytes: metric,
    root_filesystem_used_bytes: metric,
    root_filesystem_size_bytes: metric,
    network_in_bytes: metric,
    network_out_bytes: metric,
  }),
  series: z.array(
    z.object({
      time: z.iso.datetime({ offset: true }),
      cpu_percent: metric,
      memory_used_bytes: metric,
      network_in_bytes_per_second: metric,
      network_out_bytes_per_second: metric,
      disk_read_bytes_per_second: metric,
      disk_write_bytes_per_second: metric,
    }),
  ),
});

const sshKeyId = z.string().regex(/^[0-9a-f]{64}$/);
export const sshKeyChange = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('addSshKey'),
      publicKey: z
        .string()
        .trim()
        .min(40)
        .max(2000)
        // eslint-disable-next-line no-control-regex
        .regex(/^(ssh|ecdsa|sk)-[^\x00-\x1f]+$/),
      confirm: z.literal(true),
    })
    .strict(),
  z
    .object({ action: z.literal('removeSshKey'), keyId: sshKeyId, confirm: z.literal(true) })
    .strict(),
]);
/** Claves que la plataforma usa para instalar y mantener el VPS; el cliente no las ve ni las borra. */
export const isPlatformSshKey = (comment: string) =>
  ['iacp-installer', 'iacp-maintenance', 'iacp-console'].includes(comment);

export const sshKeyInventory = z.object({
  instance_id: z.uuid(),
  user: z.literal('root'),
  keys: z.array(
    z.object({
      key_id: sshKeyId,
      fingerprint: z.string().regex(/^SHA256:[A-Za-z0-9+/]{43}$/),
      type: z.string(),
      comment: z.string(),
      restricted: z.boolean(),
    }),
  ),
});

const firewallRuleId = z.string().regex(/^[0-9a-f]{12}$/);
const firewallAction = z.enum(['accept', 'drop']);
const firewallProtocol = z.enum(['tcp', 'udp']);

function validNetwork(value: string): boolean {
  const [address, prefix, ...extra] = value.trim().split('/');
  if (!address || extra.length > 0) return false;
  const family = isIP(address);
  if (!family) return false;
  if (prefix === undefined) return true;
  if (!/^\d{1,3}$/.test(prefix)) return false;
  return Number(prefix) <= (family === 4 ? 32 : 128);
}

const firewallSource = z
  .string()
  .trim()
  .max(49)
  .refine(validNetwork, 'Indica una dirección IP o una red CIDR válida.')
  .nullable()
  .optional();

export const firewallRuleInput = z
  .object({
    action: firewallAction,
    protocol: firewallProtocol,
    port: z.number().int().min(1).max(65535),
    port_end: z.number().int().min(1).max(65535).nullable().optional(),
    source: firewallSource,
    comment: z.string().max(100).default(''),
  })
  .strict()
  .superRefine((rule, context) => {
    if (rule.port_end !== undefined && rule.port_end !== null && rule.port_end < rule.port)
      context.addIssue({
        code: 'custom',
        path: ['port_end'],
        message: 'El puerto final es menor.',
      });
  });

export const firewallChange = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('settings'),
      enabled: z.boolean().optional(),
      defaultInbound: z.enum(['accept', 'drop']).optional(),
      confirm: z.literal(true),
    })
    .strict()
    .refine((value) => value.enabled !== undefined || value.defaultInbound !== undefined),
  z
    .object({ action: z.literal('addRule'), rule: firewallRuleInput, confirm: z.literal(true) })
    .strict(),
  z
    .object({
      action: z.literal('updateRule'),
      ruleId: firewallRuleId,
      rule: firewallRuleInput,
      confirm: z.literal(true),
    })
    .strict(),
  z
    .object({ action: z.literal('removeRule'), ruleId: firewallRuleId, confirm: z.literal(true) })
    .strict(),
]);

const firewallRuleEvidence = z.object({
  rule_id: firewallRuleId,
  action: firewallAction,
  protocol: firewallProtocol,
  port: z.number().int().min(1).max(65535),
  port_end: z.number().int().min(1).max(65535).nullable().optional(),
  source: z.string().nullable().optional(),
  comment: z.string(),
});

export const firewallEvidence = z.object({
  instance_id: z.uuid(),
  scope: z.literal('guest'),
  enabled: z.boolean(),
  default_inbound: z.enum(['accept', 'drop']),
  rules: z.array(firewallRuleEvidence).max(100),
  active: z.boolean(),
  changed: z.boolean().optional(),
  protected_ports: z.array(z.number().int().min(1).max(65535)),
});

/** Registro de solicitudes de un recurso; `consumer` se descarta al validar. */
export const activityEvidence = z.object({
  items: z.array(
    z.object({
      audit_id: z.number().int(),
      occurred_at: z.string().max(64),
      method: z.enum(['POST', 'PUT', 'PATCH', 'DELETE', 'GET']),
      route: z.string().max(200),
      resource_id: z.string().max(80),
      status_code: z.number().int(),
    }),
  ),
});
