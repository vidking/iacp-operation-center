import type { Server } from '@iacoc/contracts';
import { expect, it } from 'vitest';
import { inSection, planName, serverState } from './labels';

const server = (product: Server['product']) => ({ product }) as Server;

it('separa aplicaciones y agentes, y VPS los muestra todos', () => {
  const all = [server('kvm'), server('n8n'), server('openclaw')];

  expect(inSection(all, 'vps')).toHaveLength(3);
  expect(inSection(all, 'applications')).toEqual([server('n8n')]);
  expect(inSection(all, 'agents')).toEqual([server('openclaw')]);
});

it('no presenta como activo un estado desconocido ni muestra el identificador del plan', () => {
  expect(serverState('algo-nuevo')).toEqual(['Sin datos', 'off']);
  expect(planName('kvm-4')).toBe('KVM 4');
  expect(planName('lab_x')).toBe('Plan no publicado');
});
