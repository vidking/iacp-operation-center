import { useEffect, useMemo, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import type { BffApiExplorerResult } from '@iacoc/api-client';
import { GlassSurface } from '@iacoc/ui';
import { EvidenceState, LoginRequired, PageFrame } from './components';
import { useConnections, useOpenApiDocument, useSession } from './query';

type ApiParameter = {
  name: string;
  in?: string;
  required?: boolean;
  description?: string;
  schema?: Record<string, unknown>;
};

type ApiOperation = {
  key: string;
  path: string;
  method: string;
  operationId: string;
  summary: string;
  description: string;
  operation: Record<string, unknown>;
  pathItem: Record<string, unknown>;
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function operationList(document: Record<string, unknown> | undefined): ApiOperation[] {
  const paths = record(document?.paths);
  const result: ApiOperation[] = [];
  for (const [path, rawPathItem] of Object.entries(paths)) {
    const pathItem = record(rawPathItem);
    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'options', 'head']) {
      const operation = record(pathItem[method]);
      if (!Object.keys(operation).length) continue;
      const operationId = String(operation.operationId ?? `${method}_${path}`);
      result.push({
        key: `${method.toUpperCase()} ${path} ${operationId}`,
        path,
        method: method.toUpperCase(),
        operationId,
        summary: String(operation.summary ?? operationId),
        description: String(operation.description ?? ''),
        operation,
        pathItem,
      });
    }
  }
  return result.sort(
    (left, right) => left.path.localeCompare(right.path) || left.method.localeCompare(right.method),
  );
}

function operationParameters(selected: ApiOperation): ApiParameter[] {
  const inherited = Array.isArray(selected.pathItem.parameters) ? selected.pathItem.parameters : [];
  const declared = Array.isArray(selected.operation.parameters)
    ? selected.operation.parameters
    : [];
  const unique = new Map<string, ApiParameter>();
  for (const value of [...inherited, ...declared]) {
    const parameter = record(value) as ApiParameter;
    if (typeof parameter.name === 'string' && typeof parameter.in === 'string')
      unique.set(`${parameter.in}:${parameter.name}`, parameter);
  }
  return [...unique.values()];
}

function isSensitiveName(value: string): boolean {
  return /(password|token|bearer|secret|private[_-]?key|api[_-]?key|credential|device[_-]?code|access[_-]?code|refresh[_-]?code)/i.test(
    value,
  );
}

function sourceLabel(kind: string): string {
  return kind === 'controlplane' ? 'PROD' : 'DEV';
}

function safeCurlPreview(
  connectionId: string,
  operationId: string,
  pathParams: Record<string, string>,
  queryParams: Record<string, string>,
) {
  const placeholders = (values: Record<string, string>) =>
    Object.fromEntries(Object.keys(values).map((name) => [name, `[${name}]`]));
  const body = {
    connectionId,
    operationId,
    pathParams: placeholders(pathParams),
    queryParams: placeholders(queryParams),
  };
  return [
    'curl -X POST "$IACOC_URL/api/v2/api-explorer/read"',
    '  -H "Content-Type: application/json"',
    '  -H "X-CSRF-Token: [sesión autenticada]"',
    `  --data '${JSON.stringify(body, null, 2)}'`,
  ].join(' ' + String.fromCharCode(92) + '\n');
}

export function ApiExplorerPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const activeConnections = useMemo(
    () => (connections.data ?? []).filter((connection) => connection.active),
    [connections.data],
  );
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const connection = activeConnections.find((item) => item.id === connectionId) ?? null;
  const specification = useOpenApiDocument(
    connection?.id ?? null,
    Boolean(session.data?.authenticated),
  );
  const [search, setSearch] = useState('');
  const [selectedKey, setSelectedKey] = useState('');
  const [pathParams, setPathParams] = useState<Record<string, string>>({});
  const [queryParams, setQueryParams] = useState<Record<string, string>>({});
  const [result, setResult] = useState<BffApiExplorerResult | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const document = specification.data?.document;
  const operations = useMemo(() => operationList(document), [document]);
  const filteredOperations = operations.filter((item) =>
    `${item.method} ${item.path} ${item.operationId} ${item.summary}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const selected = operations.find((item) => item.key === selectedKey) ?? operations[0] ?? null;
  const parameters = selected ? operationParameters(selected) : [];
  const pathDefinitions = parameters.filter((parameter) => parameter.in === 'path');
  const queryDefinitions = parameters.filter((parameter) => parameter.in === 'query');
  const curl =
    selected && connectionId
      ? safeCurlPreview(connectionId, selected.operationId, pathParams, queryParams)
      : '';

  useEffect(() => {
    if (!activeConnections.some((item) => item.id === connectionId))
      setConnectionId(activeConnections[0]?.id ?? null);
  }, [activeConnections, connectionId]);

  useEffect(() => {
    setSelectedKey('');
    setPathParams({});
    setQueryParams({});
    setResult(null);
    setRequestError(null);
  }, [connectionId]);

  function chooseOperation(key: string) {
    setSelectedKey(key);
    setPathParams({});
    setQueryParams({});
    setResult(null);
    setRequestError(null);
  }

  async function executeRead() {
    if (
      !connectionId ||
      !selected ||
      selected.method !== 'GET' ||
      selected.operation['x-iacoc-explorer-read'] === false ||
      busy
    )
      return;
    setBusy(true);
    setRequestError(null);
    setResult(null);
    try {
      setResult(
        await apiClient.apiExplorerRead(
          {
            connectionId,
            operationId: selected.operationId,
            pathParams: Object.fromEntries(
              pathDefinitions
                .filter((parameter) => !isSensitiveName(parameter.name))
                .flatMap((parameter): [string, string][] => {
                  const value = pathParams[parameter.name];
                  return value ? [[parameter.name, value]] : [];
                }),
            ),
            queryParams: Object.fromEntries(
              queryDefinitions
                .filter((parameter) => !isSensitiveName(parameter.name))
                .flatMap((parameter): [string, string][] => {
                  const value = queryParams[parameter.name];
                  return value ? [[parameter.name, value]] : [];
                }),
            ),
          },
          session.data?.csrfToken ?? '',
        ),
      );
    } catch (cause) {
      setRequestError(
        cause instanceof ApiError
          ? `HTTP ${cause.status} · ${cause.code}: ${cause.message}`
          : 'La lectura no pudo completarse.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="API TOOLING"
        title="API Explorer"
        description="OpenAPI y lecturas protegidas del Control Plane seleccionado."
      >
        <LoginRequired />
      </PageFrame>
    );

  const apiInfo = record(document?.info);
  return (
    <PageFrame
      eyebrow="API TOOLING"
      title="API Explorer"
      description="Inspecciona el contrato real de la conexión y consulta operaciones GET permitidas. Las mutaciones permanecen en sus módulos operativos."
    >
      <GlassSurface className="module-surface">
        <div className="module-toolbar">
          <label className="resource-selector">
            Fuente
            <select
              value={connectionId ?? ''}
              onChange={(event) => setConnectionId(event.target.value || null)}
            >
              {activeConnections.map((item) => (
                <option key={item.id} value={item.id}>
                  {sourceLabel(item.kind)} · {item.name}
                </option>
              ))}
              {!activeConnections.length ? <option value="">Sin conexión LIVE</option> : null}
            </select>
          </label>
          <label className="resource-selector api-explorer-search">
            Buscar endpoint
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="método, ruta o operationId"
            />
          </label>
          <button
            className="button button-secondary button-small"
            type="button"
            disabled={!connectionId || specification.isFetching}
            onClick={() => void specification.refetch()}
          >
            {specification.isFetching ? 'Consultando…' : 'Actualizar contrato'}
          </button>
          {document ? (
            <span className="live-caption">
              {String(apiInfo.version ?? 'versión no publicada')} · {operations.length} operaciones
            </span>
          ) : null}
        </div>
        {!activeConnections.length ? (
          <EvidenceState
            title="Sin conexión activa"
            reason="Activa una conexión validada en Connectors."
          />
        ) : null}
        {specification.isError ? (
          <EvidenceState
            title="OpenAPI no disponible"
            tone="error"
            reason="No se sustituye la especificación del runtime por el snapshot ni por fixtures. Verifica TLS y la conexión activa."
          />
        ) : null}
        {specification.isPending && connectionId ? (
          <EvidenceState
            title="Consultando OpenAPI de la conexión"
            reason="Lectura HTTPS autenticada por el BFF."
          />
        ) : null}
        {document ? (
          <div className="api-explorer-layout">
            <section className="api-operation-list" aria-label="Operaciones OpenAPI">
              <div className="detail-section-heading">
                <span className="eyebrow">{String(apiInfo.title ?? 'IACP')}</span>
                <strong>{filteredOperations.length} operaciones</strong>
              </div>
              {filteredOperations.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={[
                    'api-operation-item',
                    selected?.key === item.key ? 'api-operation-selected' : '',
                  ].join(' ')}
                  onClick={() => chooseOperation(item.key)}
                >
                  <span className={`api-method api-method-${item.method.toLowerCase()}`}>
                    {item.method}
                  </span>
                  <span className="api-operation-copy">
                    <strong>{item.path}</strong>
                    <small>{item.summary}</small>
                  </span>
                </button>
              ))}
            </section>
            {selected ? (
              <section className="api-operation-detail" aria-label="Detalle de operación">
                <div className="detail-section-heading">
                  <div>
                    <span className={`api-method api-method-${selected.method.toLowerCase()}`}>
                      {selected.method}
                    </span>
                    <strong>{selected.path}</strong>
                  </div>
                  <small>{selected.operationId}</small>
                </div>
                {selected.description ? <p className="muted-copy">{selected.description}</p> : null}
                <div className="api-explorer-parameters">
                  {pathDefinitions.map((parameter) => (
                    <label key={`path:${parameter.name}`}>
                      Ruta · {parameter.name}
                      {isSensitiveName(parameter.name) ? (
                        <input value="Parámetro sensible omitido" disabled />
                      ) : (
                        <input
                          value={pathParams[parameter.name] ?? ''}
                          onChange={(event) =>
                            setPathParams((current) => ({
                              ...current,
                              [parameter.name]: event.target.value,
                            }))
                          }
                          required={parameter.required}
                          maxLength={256}
                        />
                      )}
                    </label>
                  ))}
                  {queryDefinitions.map((parameter) => (
                    <label key={`query:${parameter.name}`}>
                      Consulta · {parameter.name}
                      {isSensitiveName(parameter.name) ? (
                        <input value="Parámetro sensible omitido" disabled />
                      ) : (
                        <input
                          value={queryParams[parameter.name] ?? ''}
                          onChange={(event) =>
                            setQueryParams((current) => ({
                              ...current,
                              [parameter.name]: event.target.value,
                            }))
                          }
                          placeholder={parameter.required ? 'Requerido' : 'Opcional'}
                          maxLength={256}
                        />
                      )}
                    </label>
                  ))}
                  {!pathDefinitions.length && !queryDefinitions.length ? (
                    <p className="muted-copy">
                      Esta operación no publica parámetros de ruta o consulta.
                    </p>
                  ) : null}
                </div>
                <details className="advanced-form-section">
                  <summary>Schema de solicitud y respuestas</summary>
                  <pre className="result-block">
                    {JSON.stringify(
                      {
                        requestBody: selected.operation.requestBody ?? null,
                        responses: selected.operation.responses ?? {},
                      },
                      null,
                      2,
                    )}
                  </pre>
                </details>
                <details className="advanced-form-section">
                  <summary>cURL de lectura con valores de ejemplo</summary>
                  <p className="muted-copy">
                    El Bearer nunca llega al navegador. Los valores se representan como marcadores y
                    las claves sensibles se excluyen.
                  </p>
                  <pre className="result-block">{curl}</pre>
                </details>
                {selected.method === 'GET' &&
                selected.operation['x-iacoc-explorer-read'] !== false ? (
                  <div className="api-explorer-execute">
                    <button
                      className="button button-primary"
                      type="button"
                      disabled={busy || !connectionId}
                      onClick={() => void executeRead()}
                    >
                      {busy ? 'Consultando IACP…' : 'Ejecutar GET allowlisted'}
                    </button>
                  </div>
                ) : (
                  <EvidenceState
                    title={
                      selected.method === 'GET'
                        ? 'Lectura fuera del Explorer'
                        : 'Solicitud mutativa no ejecutable desde Explorer'
                    }
                    reason="Inspecciona el contrato aquí. El módulo correspondiente aplica los controles de acceso y el formato de respuesta de esta operación."
                  />
                )}
                {requestError ? (
                  <p className="form-error" role="alert">
                    {requestError}
                  </p>
                ) : null}
                {result ? (
                  <section className="api-explorer-response" aria-label="Respuesta HTTP">
                    <div className="detail-section-heading">
                      <strong>HTTP {result.status}</strong>
                      <span className="live-caption">{result.latencyMs} ms desde el BFF</span>
                    </div>
                    <pre className="result-block">{JSON.stringify(result.result, null, 2)}</pre>
                  </section>
                ) : null}
              </section>
            ) : (
              <EvidenceState title="No hay operaciones coincidentes" reason="Cambia la búsqueda." />
            )}
          </div>
        ) : null}
      </GlassSurface>
    </PageFrame>
  );
}
