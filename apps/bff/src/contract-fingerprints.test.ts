import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { operationFingerprint } from './resource-management';

/** Si IACP cambia una operación que el portal usa, debe fallar aquí y no en producción. */
it('admite todas las operaciones usadas con el contrato auditado más reciente', () => {
  const src = new URL('.', import.meta.url);
  const stored = new Map<string, string>();
  for (const file of readdirSync(src)) {
    if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
    for (const match of readFileSync(new URL(file, src), 'utf8').matchAll(
      /(\w+)?['"]?:?\s*=?\s*'([0-9a-f]{64})'/g,
    ))
      stored.set(match[2]!, file + ' ' + (match[1] ?? ''));
  }
  const audits = new URL('../../../docs/audits/', import.meta.url);
  const load = (name: string) => JSON.parse(readFileSync(new URL(name, audits), 'utf8'));
  const next = load('IACP_DEV_OPENAPI_2026-12-23_607bc22.json');
  const olds = readdirSync(audits)
    .filter((name) => name.endsWith('.json') && !name.includes('607bc22'))
    .sort()
    .map(load);
  const prints = (doc: any, method: string, path: string) =>
    [false, true].map((ignoreDocumentation) => {
      try {
        return operationFingerprint(doc, method.toUpperCase(), path, { ignoreDocumentation }) ?? '';
      } catch {
        return '';
      }
    });
  const broken: string[] = [];
  for (const [path, item] of Object.entries<any>(next.paths))
    for (const method of Object.keys(item)) {
      const now = prints(next, method, path);
      const before = olds.flatMap((doc) =>
        doc.paths?.[path]?.[method] ? prints(doc, method, path) : [],
      );
      const known = before.filter((hash) => stored.has(hash));
      if (known.length && !now.some((hash) => stored.has(hash)))
        broken.push(`${method.toUpperCase()} ${path}`);
    }
  expect(broken).toEqual([]);
});
