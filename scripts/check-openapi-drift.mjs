/* global AbortSignal, Buffer, URL, console, fetch, process */

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const baselinePath = resolve('docs/audits/IACP_DEV_OPENAPI_2026-12-14_INSTANCE_FEATURES.json');
const methods = new Set(['get', 'post', 'put', 'patch', 'delete', 'options', 'head', 'trace']);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  }
  return value;
}

function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}

function operations(spec) {
  const result = new Map();
  for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
    for (const [method, operation] of Object.entries(pathItem ?? {})) {
      if (methods.has(method.toLowerCase())) {
        result.set(`${method.toUpperCase()} ${path}`, canonical(operation));
      }
    }
  }
  return result;
}

function schemas(spec) {
  const value = spec.components?.schemas;
  return new Map(Object.entries(value && typeof value === 'object' ? value : {}));
}

async function loadCandidate() {
  if (process.env.IACP_OPENAPI_PATH) {
    const bytes = await readFile(resolve(process.env.IACP_OPENAPI_PATH));
    return { bytes, source: process.env.IACP_OPENAPI_PATH };
  }
  if (process.env.IACP_OPENAPI_URL) {
    const url = new URL(process.env.IACP_OPENAPI_URL);
    if (url.protocol !== 'https:') throw new Error('IACP_OPENAPI_URL debe usar HTTPS.');
    const response = await fetch(url.href, {
      headers: { accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`OpenAPI respondió HTTP ${response.status}.`);
    return { bytes: Buffer.from(await response.arrayBuffer()), source: url.href };
  }
  const bytes = await readFile(baselinePath);
  return { bytes, source: baselinePath };
}

function listChanges(label, before, after) {
  const added = [...after.keys()].filter((key) => !before.has(key)).sort();
  const removed = [...before.keys()].filter((key) => !after.has(key)).sort();
  const changed = [...before.keys()]
    .filter(
      (key) =>
        after.has(key) &&
        JSON.stringify(canonical(before.get(key))) !== JSON.stringify(canonical(after.get(key))),
    )
    .sort();
  for (const key of added) console.log(`  + ${label} ${key}`);
  for (const key of removed) console.log(`  - ${label} ${key}`);
  for (const key of changed) console.log(`  ~ ${label} ${key}`);
  return added.length + removed.length + changed.length;
}

try {
  const [baselineBytes, candidate] = await Promise.all([readFile(baselinePath), loadCandidate()]);
  const baseline = JSON.parse(baselineBytes.toString('utf8'));
  const current = JSON.parse(candidate.bytes.toString('utf8'));
  if (!current.openapi || !Object.keys(current.paths ?? {}).length) {
    throw new Error('El candidato no contiene rutas OpenAPI.');
  }
  const baselineDigest = digest(baselineBytes);
  const currentDigest = digest(candidate.bytes);
  console.log(`Baseline: ${baselinePath} (${baselineDigest})`);
  console.log(`Candidate: ${candidate.source} (${currentDigest})`);

  const operationChanges = listChanges('operation', operations(baseline), operations(current));
  const schemaChanges = listChanges('schema', schemas(baseline), schemas(current));
  const metadataChanged =
    JSON.stringify(canonical(baseline.info ?? {})) !==
      JSON.stringify(canonical(current.info ?? {})) ||
    JSON.stringify(canonical(baseline.servers ?? [])) !==
      JSON.stringify(canonical(current.servers ?? [])) ||
    JSON.stringify(canonical(baseline.security ?? [])) !==
      JSON.stringify(canonical(current.security ?? [])) ||
    JSON.stringify(canonical(baseline.components?.securitySchemes ?? {})) !==
      JSON.stringify(canonical(current.components?.securitySchemes ?? {}));
  const rawSemanticChange =
    JSON.stringify(canonical(baseline)) !== JSON.stringify(canonical(current));
  const hasDrift =
    operationChanges > 0 || schemaChanges > 0 || metadataChanged || rawSemanticChange;

  if (hasDrift) {
    if (metadataChanged) console.log('  ~ OpenAPI info, servers, or security metadata');
    if (rawSemanticChange && operationChanges === 0 && schemaChanges === 0 && !metadataChanged) {
      console.log('  ~ Other OpenAPI document fields');
    }
    console.error('OPENAPI_DRIFT_DETECTED: actualiza el contrato y revisa adaptadores/tests.');
    process.exitCode = 1;
  } else {
    console.log('OPENAPI_DRIFT_CLEAR: contrato equivalente al snapshot auditado.');
  }
} catch (cause) {
  console.error(
    `OPENAPI_DRIFT_CHECK_FAILED: ${cause instanceof Error ? cause.message : 'error desconocido'}`,
  );
  process.exitCode = 2;
}
