import { describe, expect, it } from 'vitest';
import { observedIpv4Addresses, publishedResourceValue, resolveServiceContext } from './context';

describe('resource context resolution', () => {
  const instanceId = 'instance-1';
  const services = [
    { service_id: 'service-a', instance_id: instanceId, name: 'same-label' },
    { service_id: 'service-b', instance_id: instanceId, name: 'same-label' },
    { service_id: 'service-other', instance_id: 'instance-2', name: 'same-label' },
  ];

  it('auto-selects the only service related by the published instance_id', () => {
    const result = resolveServiceContext(services.slice(0, 1), instanceId);
    expect(result.selected?.service_id).toBe('service-a');
    expect(result.selectionRequired).toBe(false);
  });

  it('requires an explicit choice when one instance has multiple services', () => {
    const result = resolveServiceContext(services, instanceId);
    expect(result.services.map((service) => service.service_id)).toEqual([
      'service-a',
      'service-b',
    ]);
    expect(result.selected).toBeNull();
    expect(result.selectionRequired).toBe(true);
  });

  it('uses an explicit related service and rejects an unrelated selection', () => {
    expect(resolveServiceContext(services, instanceId, 'service-b').selected?.service_id).toBe(
      'service-b',
    );
    expect(resolveServiceContext(services, instanceId, 'service-other').selectionInvalid).toBe(
      true,
    );
  });

  it('does not select a removed service after installing another application', () => {
    const result = resolveServiceContext(
      [
        { ...services[0], status: 'deleted' },
        { ...services[1], status: 'ready' },
      ],
      instanceId,
    );
    expect(result.selected?.service_id).toBe('service-b');
    expect(
      resolveServiceContext(
        [{ ...services[0], status: 'deleted' }, services[1]!],
        instanceId,
        'service-a',
      ).selectionInvalid,
    ).toBe(true);
  });

  it('does not associate by a matching label, domain, or address', () => {
    expect(resolveServiceContext(services, 'missing-instance').services).toEqual([]);
  });
});

describe('published infrastructure evidence', () => {
  it('prefers exact instance spec values and falls back to the published plan', () => {
    expect(publishedResourceValue({ spec: { vcpus: 8 } }, { vcpus: 4 }, 'vcpus')).toBe(8);
    expect(publishedResourceValue({ spec: {} }, { memory_mb: 8192 }, 'memory_mb')).toBe(8192);
    expect(publishedResourceValue(undefined, { disk_gb: 200 }, 'disk_gb')).toBe(200);
    expect(publishedResourceValue(undefined, undefined, 'vcpus')).toBeUndefined();
  });

  it('only returns validated IPv4 addresses from an observed network record', () => {
    expect(
      observedIpv4Addresses({
        status: 'published',
        remote_status: 'observed',
        observed_ipv4: ['192.0.2.10', '2001:db8::1', '999.1.1.1'],
      }),
    ).toEqual(['192.0.2.10']);
    expect(
      observedIpv4Addresses({
        status: 'configured',
        remote_status: 'pending',
        observed_ipv4: ['192.0.2.10'],
      }),
    ).toEqual([]);
  });
});
