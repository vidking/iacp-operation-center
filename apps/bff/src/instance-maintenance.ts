import { isIP } from 'node:net';
import { z } from 'zod';

const base = '/v1/instances/{instance_id}';

export const instanceMaintenanceRoutes = {
  policy: ['GET', base + '/capabilities'],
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
  reinstallOperation: ['GET', base + '/reinstall/{operation_id}'],
} as const;

export type InstanceMaintenanceRoute = keyof typeof instanceMaintenanceRoutes;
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
export const reinstallChange = z
  .object({
    confirmName: z.string().trim().min(1).max(63),
    imageId: z.string().max(63).nullable().optional(),
    sshPublicKey: reinstallSshPublicKey,
    confirm: z.literal(true),
  })
  .strict();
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
