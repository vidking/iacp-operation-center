import { describe, expect, it } from 'vitest';
import { retryableJob } from './install-retry';

describe('reintento de instalación', () => {
  const trace = { status: 'blocked', job_id: 'job-1', available_actions: [{ id: 'retry' }] };
  it('se ofrece solo si la plataforma publica el reintento de un trabajo detenido', () => {
    expect(retryableJob(trace)).toBe('job-1');
    expect(retryableJob({ ...trace, status: 'failed' })).toBe('job-1');
    expect(retryableJob({ ...trace, status: 'running' })).toBeUndefined();
    expect(retryableJob({ ...trace, available_actions: [] })).toBeUndefined();
    expect(retryableJob(undefined)).toBeUndefined();
  });
});
