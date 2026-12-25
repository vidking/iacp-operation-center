import { expect, it } from 'vitest';
import { parseLogEvents, projectLabel } from './log-events';

it('conserva orden y trazas sin inventar metadatos, y redacta objetos anidados', () => {
  const events = parseLogEvents(
    [
      'web-1 | 2026-12-15T10:00:00.123456789Z {"level":"error","msg":"falló","credentials":{"value":"qa-private"},"logger":"caddy"}',
      'web-1 |     at handler (app.js:12:3)',
      'worker-1 | texto sin metadatos',
      'worker-1 | {"broken": JSON}',
      'worker-1 | Authorization: Bearer fixture-bearer',
    ].join('\n'),
  );
  expect(events).toHaveLength(4);
  expect(events[0]).toMatchObject({
    source: 'web-1',
    level: 'error',
    timestamp: '2026-12-15T10:00:00.123456789Z',
    message: 'falló\n    at handler (app.js:12:3)',
  });
  expect(events[0]?.json).toMatchObject({ credentials: '[redactado]', logger: 'caddy' });
  expect(events[1]?.timestamp).toBeUndefined();
  expect(events[1]?.level).toBeUndefined();
  expect(events[2]?.message).toBe('{"broken": JSON}');
  expect(JSON.stringify(events)).not.toMatch(/qa-private|fixture-bearer/);
  expect(parseLogEvents('')).toEqual([]);
});

it('nombra el proyecto de un agente por el agente y no por sus servicios auxiliares', () => {
  const id = '524e33fa-1659-4723-91a2-36588ed58300';
  expect(
    projectLabel(`iacp-agent-${id}`, [
      { service: 'relay' },
      { service: 'caddy' },
      { service: 'gate' },
      { service: 'agent', image: 'ghcr.io/openclaw/openclaw:1.0@sha256:abc' },
    ]),
  ).toBe('openclaw-524e');
});
