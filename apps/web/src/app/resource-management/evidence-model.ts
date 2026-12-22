import type { apiClient } from '@iacoc/api-client';

export type ManagementRun = (
  command: Parameters<typeof apiClient.managementCommand>[2],
  body: Record<string, unknown>,
  onQueued?: (operationId: string) => void,
) => Promise<boolean>;

export function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((entry) => entry && typeof entry === 'object') : [];
}
