import { describe, expect, it } from 'vitest';
import { samplesSince } from './technical';

const series = [{ time: '2026-12-22T11:56:00+00:00' }, { time: '2026-12-23T11:44:00+00:00' }];

describe('historial de métricas de un VMID reutilizado', () => {
  it('descarta las muestras anteriores a la creación de la KVM', () => {
    expect(samplesSince(series, { created_at: '2026-12-23T11:43:03.096484+00:00' })).toEqual([
      series[1],
    ]);
  });
  it('no entrega historial si no puede atribuirlo', () => {
    expect(samplesSince(series, {})).toEqual([]);
    expect(samplesSince(series, null)).toEqual([]);
  });
});
