import { productSchema, type Product, type Server } from '@iacoc/contracts';
import { z } from 'zod';

/** IACP no publica el esquema de estas respuestas (brecha B8): se valida aquí lo que se usa. */
const remoteInstance = z.object({
  instance_id: z.string().min(1),
  vmid: z.number().int().positive().nullish(),
  status: z.string().nullish(),
  normalized_status: z.string().nullish(),
  plan_id: z.string().nullish(),
});

const remoteService = z.object({
  service_id: z.string().min(1),
  instance_id: z.string().nullish(),
  application_id: z.string().nullish(),
  status: z.string().nullish(),
  configuration: z.object({ domain: z.string().nullish() }).nullish(),
});

export type RemoteInstanceRecord = z.infer<typeof remoteInstance>;
export type RemoteServiceRecord = z.infer<typeof remoteService>;

export function parseRecords<T>(schema: z.ZodType<T>, items: unknown[]): T[] {
  return items.flatMap((item) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export const parseInstances = (items: unknown[]) => parseRecords(remoteInstance, items);
export const parseServices = (items: unknown[]) => parseRecords(remoteService, items);

const GONE = new Set(['deleted']);
/** La dirección se ofrece cuando la aplicación ya está entregada. */
const DELIVERED = new Set(['awaiting_customer', 'delivered']);

function publicUrl(domain: string | null | undefined, status: string | null): string | null {
  if (!domain || !/^[a-z0-9.-]+$/i.test(domain) || !status || !DELIVERED.has(status)) return null;
  return `https://${domain}/`;
}

function productOf(applicationId: string | null | undefined): Product {
  const parsed = productSchema.safeParse(applicationId);
  return parsed.success ? parsed.data : 'kvm';
}

export function toServer(
  instance: RemoteInstanceRecord,
  service: RemoteServiceRecord | undefined,
  addresses: string[],
): Server {
  const applicationStatus = service?.status ?? null;
  return {
    id: instance.instance_id,
    name: instance.vmid ? `srv${instance.vmid}` : `srv-${instance.instance_id.slice(0, 8)}`,
    status: (instance.normalized_status ?? instance.status ?? 'unknown').toLowerCase(),
    plan: instance.plan_id ?? null,
    addresses,
    product: productOf(service?.application_id),
    serviceId: service?.service_id ?? null,
    applicationStatus,
    url: publicUrl(service?.configuration?.domain, applicationStatus),
  };
}

export function mergeServers(
  instances: RemoteInstanceRecord[],
  services: RemoteServiceRecord[],
  addresses: ReadonlyMap<string, string[]> = new Map(),
): Server[] {
  const byInstance = new Map(
    services
      .filter((service) => service.instance_id && !GONE.has(service.status ?? ''))
      .map((service) => [service.instance_id!, service]),
  );
  return instances
    .map((instance) =>
      toServer(
        instance,
        byInstance.get(instance.instance_id),
        addresses.get(instance.instance_id) ?? [],
      ),
    )
    .filter((server) => !GONE.has(server.status));
}
