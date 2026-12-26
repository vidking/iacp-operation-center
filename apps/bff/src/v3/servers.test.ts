import { expect, it } from 'vitest';
import { mergeServers, parseInstances, parseServices } from './servers';

const instances = parseInstances([
  { instance_id: 'a', vmid: 40000, status: 'ready', plan_id: 'kvm-4' },
  { instance_id: 'b', vmid: 40001, status: 'deleted' },
  { status: 'ready' },
]);

it('une cada VPS con su aplicación y omite eliminados y registros sin identidad', () => {
  const services = parseServices([
    {
      service_id: 's',
      instance_id: 'a',
      application_id: 'n8n',
      status: 'awaiting_customer',
      configuration: { domain: 'n8n.example.test' },
    },
  ]);

  expect(mergeServers(instances, services, new Map([['a', ['192.0.2.10']]]))).toEqual([
    {
      id: 'a',
      name: 'srv40000',
      status: 'ready',
      plan: 'kvm-4',
      addresses: ['192.0.2.10'],
      product: 'n8n',
      serviceId: 's',
      applicationStatus: 'awaiting_customer',
      url: 'https://n8n.example.test/',
    },
  ]);
});

it('no ofrece la dirección antes de la entrega ni inventa un producto desconocido', () => {
  const services = parseServices([
    {
      service_id: 's',
      instance_id: 'a',
      application_id: 'otro',
      status: 'installing',
      configuration: { domain: 'x.example.test' },
    },
  ]);

  expect(mergeServers(instances, services)[0]).toMatchObject({ product: 'kvm', url: null });
});

it('no publica campos remotos que no estén en el contrato del portal', () => {
  const services = parseServices([
    { service_id: 's', instance_id: 'a', application_id: 'n8n', secret: 'no' },
  ]);

  expect(JSON.stringify(mergeServers(instances, services))).not.toContain('secret');
});
