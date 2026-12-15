import { z } from 'zod';

const base = '/v1/instances/{instance_id}';

export const instanceMaintenanceRoutes = {
  metrics: ['GET', base + '/metrics'],
  sshKeys: ['GET', base + '/ssh-keys'],
  addSshKey: ['POST', base + '/ssh-keys'],
  removeSshKey: ['DELETE', base + '/ssh-keys/{key_id}'],
  snapshots: ['GET', base + '/snapshots'],
  snapshotOperation: ['GET', base + '/snapshot-operations/{operation_id}'],
  create: ['POST', base + '/snapshots'],
  restore: ['POST', base + '/snapshots/{name}/restore'],
  delete: ['DELETE', base + '/snapshots/{name}'],
} as const;

export type InstanceMaintenanceRoute = keyof typeof instanceMaintenanceRoutes;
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
