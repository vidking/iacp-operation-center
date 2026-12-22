export type RelatedService = Record<string, unknown> & {
  service_id?: unknown;
  instance_id?: unknown;
};

export type ServiceContextResolution = {
  services: RelatedService[];
  selected: RelatedService | null;
  selectionRequired: boolean;
  selectionInvalid: boolean;
};

/** Resolve only explicit IACP instance_id relationships; labels and addresses never join resources. */
export function resolveServiceContext(
  services: RelatedService[],
  instanceId: string,
  selectedServiceId?: string,
): ServiceContextResolution {
  const byId = new Map<string, RelatedService>();
  for (const service of services) {
    if (service.instance_id !== instanceId || typeof service.service_id !== 'string') continue;
    if (service.status === 'deleted' || service.normalized_status === 'deleted') continue;
    byId.set(service.service_id, service);
  }
  const related = [...byId.values()];
  const selected = selectedServiceId
    ? (related.find((service) => service.service_id === selectedServiceId) ?? null)
    : related.length === 1
      ? (related[0] ?? null)
      : null;
  return {
    services: related,
    selected,
    selectionRequired: related.length > 1 && selected === null,
    selectionInvalid: Boolean(selectedServiceId && selected === null),
  };
}

export function publishedResourceValue(
  instance: Record<string, unknown> | undefined,
  plan: Record<string, unknown> | undefined,
  key: 'vcpus' | 'memory_mb' | 'disk_gb',
): number | undefined {
  const spec = instance?.spec;
  const instanceSpec =
    spec && typeof spec === 'object' && !Array.isArray(spec)
      ? (spec as Record<string, unknown>)
      : undefined;
  const value = instanceSpec?.[key] ?? plan?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

export function observedIpv4Addresses(network: Record<string, unknown> | undefined): string[] {
  if (!network || network.status !== 'published' || network.remote_status !== 'observed') return [];
  const values = Array.isArray(network.observed_ipv4) ? network.observed_ipv4 : [];
  return values.filter(
    (value): value is string =>
      typeof value === 'string' &&
      /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/u.test(
        value,
      ),
  );
}
