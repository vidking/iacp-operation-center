import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { withSharedEdge } from './resource-management.js';

const contract = JSON.parse(
  readFileSync(
    new URL('../../../docs/audits/IACP_DEV_OPENAPI_2026-12-23_f9083f2.json', import.meta.url),
    'utf8',
  ),
);

describe('proxy compartido en un VPS existente', () => {
  it('lo pide para n8n y Nextcloud con dominio', () => {
    for (const application_id of ['n8n', 'nextcloud'] as const)
      expect(withSharedEdge({ application_id }, contract).configuration).toEqual({
        edge_mode: 'shared',
      });
  });

  it('respeta los agentes, el acceso por IP, una elección explícita y contratos antiguos', () => {
    const same = [
      { application_id: 'hermes' as const },
      { application_id: 'n8n' as const, configuration: { access_mode: 'ip' } },
      { application_id: 'n8n' as const, configuration: { edge_mode: 'dedicated' } },
    ];
    for (const request of same) expect(withSharedEdge(request, contract)).toBe(request);
    const old = { application_id: 'n8n' as const };
    expect(withSharedEdge(old, { components: { schemas: {} } })).toBe(old);
  });
});
