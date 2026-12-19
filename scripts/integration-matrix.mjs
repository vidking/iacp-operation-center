/* global process, console */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const snapshot = 'docs/audits/IACP_DEV_OPENAPI_2026-12-18_RC26_2b0b6e7.json';
const document = JSON.parse(
  readFileSync(resolve(process.env.IACP_OPENAPI_PATH ?? snapshot), 'utf8'),
);
const coverage = JSON.parse(readFileSync('docs/integration/IACP_OPERATION_COVERAGE.json', 'utf8'));
const destination = 'docs/integration/IACP_OPERATION_MATRIX.md';
const methods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']);
const rows = Object.entries(document.paths).flatMap(([path, item]) =>
  Object.entries(item)
    .filter(([method]) => methods.has(method))
    .map(([method, operation]) => {
      const endpoint = method.toUpperCase() + ' ' + path;
      const audited = coverage[operation.operationId];
      const entry = audited?.endpoint === endpoint ? audited : undefined;
      return {
        endpoint,
        state: entry?.state ?? 'pendiente en IACoC',
        surface: entry?.surface ?? 'Auditar contrato, actor y módulo antes de habilitar.',
        gui: entry?.gui ?? 'Sin verificación individual en este corte',
        physical: entry?.physical ?? 'Pendiente en GUI',
      };
    }),
);
const backlog = rows.filter(
  ({ state }) =>
    state === 'pendiente en IACoC' ||
    state === 'integración parcial' ||
    state === 'pendiente de contrato seguro',
);
const markdown = [
  '# Integración de operaciones IACP',
  '',
  'Generada por `node scripts/integration-matrix.mjs`. Cada fila de operación proviene del OpenAPI DEV. Una operación nueva o con ruta distinta entra en tareas pendientes hasta reconciliar su actor y contrato.',
  '',
  'La columna física separa evidencia del Control Plane de la certificación desde IACoC.',
  '',
  '## Tareas pendientes de integración',
  '',
  ...backlog.map(({ endpoint, surface }) => `- \`${endpoint}\` · ${surface}`),
  '',
  '## Operaciones publicadas',
  '',
  '| Endpoint | Disponible en DEV | Estado IACoC | Superficie | GUI LIVE | Físico |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows.map(
    ({ endpoint, state, surface, gui, physical }) =>
      `| \`${endpoint}\` | Sí | ${state} | ${surface} | ${gui} | ${physical} |`,
  ),
  '',
  '## Capacidades pendientes de contrato',
  '',
  '| Funcionalidad | Disponible en DEV | Estado IACoC |',
  '| --- | --- | --- |',
  '| Sustitución de aplicación sobre VPS, instalación sobre KVM existente y eliminación independiente | Parcial en DEV | Instalación y baja integradas; reinstalación de aplicación no publicada en este contrato |',
  '| Terminal y consola web | Pendiente en IACP | Superficies de disponibilidad en el workspace |',
  '| Entorno efectivo, historial de revisiones y rotación especializada | Pendiente en IACP | Edición, generación permitida y revisiones declaradas integradas |',
  '| Backups independientes, registries e instalación de apps en un VPS existente | Pendiente en IACP | Superficies de disponibilidad |',
  '| SSE/webhooks y evidencia del emisor efectivo y failover ACME | Pendiente en IACP | Consultas y seguimiento HTTP vigentes |',
  '',
].join('\n');

if (process.argv.includes('--check')) {
  if (readFileSync(destination, 'utf8') !== markdown)
    throw new Error(
      'La matriz cambió. Ejecuta node scripts/integration-matrix.mjs y revisa las tareas.',
    );
} else {
  writeFileSync(destination, markdown);
}
console.log(`${rows.length} operaciones DEV, ${backlog.length} tareas de integración.`);
