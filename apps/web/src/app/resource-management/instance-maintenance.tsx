import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { formatRemoteDate, statusLabel } from '../format';
import { useInstanceMaintenance } from '../query';
import { Facts } from './evidence';
import { records } from './evidence-model';

type Scope = { connectionId: string; instanceId: string };

const number = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 });

function quantity(value: unknown, unit: string) {
  return typeof value === 'number' ? number.format(value) + ' ' + unit : 'No publicado';
}

function bytes(value: unknown, rate = false) {
  if (typeof value !== 'number') return 'No publicado';
  const units = ['B', 'kB', 'MB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log10(Math.max(1, value)) / 3));
  return quantity(value / 1000 ** index, units[index] + (rate ? '/s' : ''));
}

const historicalMetrics = [
  ['cpu_percent', 'CPU', (value: unknown) => quantity(value, '%')],
  ['memory_used_bytes', 'Memoria utilizada', (value: unknown) => bytes(value)],
  ['network_in_bytes_per_second', 'Red recibida', (value: unknown) => bytes(value, true)],
  ['network_out_bytes_per_second', 'Red enviada', (value: unknown) => bytes(value, true)],
  ['disk_read_bytes_per_second', 'Lectura de disco', (value: unknown) => bytes(value, true)],
  ['disk_write_bytes_per_second', 'Escritura de disco', (value: unknown) => bytes(value, true)],
] as const;

function MetricChart({
  metric,
  series,
}: {
  metric: (typeof historicalMetrics)[number];
  series: Record<string, unknown>[];
}) {
  const [field, label, format] = metric;
  const values = series.map((sample) => sample[field]);
  const published = values.filter((value): value is number => typeof value === 'number');
  const max = field === 'cpu_percent' ? 100 : Math.max(1, ...published);
  // Los huecos cortan la línea: una muestra ausente no se interpola.
  const step = values.length > 1 ? 1000 / (values.length - 1) : 0;
  const segments: [number, number][][] = [[]];
  values.forEach((value, index) => {
    if (typeof value !== 'number') segments.push([]);
    else
      segments.at(-1)!.push([index * step, 200 - (Math.min(max, Math.max(0, value)) / max) * 200]);
  });
  return (
    <details className="instance-metrics-chart hp-card" open>
      <summary>{label}</summary>
      {published.length === 0 ? (
        <p>Sin muestras para esta métrica.</p>
      ) : (
        <figure>
          <small>Escala 0 – {format(max)}</small>
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
            {[0, 50, 100, 150, 200].map((y) => (
              <line key={y} x1="0" x2="1000" y1={y} y2={y} />
            ))}
            {segments
              .filter((segment) => segment.length)
              .map((segment) => {
                const line = segment.map(([x, y]) => `${x},${y}`).join(' ');
                return (
                  <g key={line}>
                    <polygon points={`${segment[0]![0]},200 ${line} ${segment.at(-1)![0]},200`} />
                    <polyline points={line} />
                  </g>
                );
              })}
          </svg>
          <figcaption>
            <span>{formatRemoteDate(series[0]?.time)}</span>
            <span>{formatRemoteDate(series.at(-1)?.time)}</span>
          </figcaption>
        </figure>
      )}
    </details>
  );
}

const periods = [
  ['hour', 'Última hora'],
  ['day', 'Últimas 24 horas'],
  ['week', 'La semana pasada'],
  ['month', 'Mes pasado'],
  ['year', 'Último año'],
] as const;

export function InstanceMetrics({ connectionId, instanceId }: Scope) {
  const [period, setPeriod] = useState('hour');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const metrics = useInstanceMaintenance(connectionId, instanceId, 'metrics', true, period);
  const item = metrics.isError ? undefined : metrics.data?.item;
  const current = item?.current as Record<string, unknown> | undefined;
  const series = records(item?.series).sort(
    (a, b) => Date.parse(String(a.time)) - Date.parse(String(b.time)),
  );
  const hasHistory = series.some((sample) =>
    historicalMetrics.some(([field]) => typeof sample[field] === 'number'),
  );
  const late = Boolean(item && now - metrics.dataUpdatedAt > 120_000);
  return (
    <section aria-label="Métricas de la KVM">
      <div className="resource-actions">
        <div className="hp-chips" role="group" aria-label="Intervalo">
          {periods.map(([value, text]) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              onClick={() => setPeriod(value)}
            >
              {text}
            </button>
          ))}
        </div>
        <button
          className="button button-small"
          disabled={metrics.isFetching}
          onClick={() => void metrics.refetch()}
        >
          Actualizar métricas
        </button>
      </div>
      {metrics.isPending && <p role="status">Consultando métricas de IACP…</p>}
      {metrics.isError && (
        <p role="alert">
          {metrics.error instanceof ApiError ? metrics.error.code : 'Consulta de métricas fallida.'}
        </p>
      )}
      {current && (
        <Facts
          values={[
            ['Estado de la KVM', current.status ? statusLabel(current.status) : undefined],
            ['CPU', quantity(current.cpu_percent, '%')],
            ['Memoria utilizada', bytes(current.memory_used_bytes)],
            ['Memoria total', bytes(current.memory_total_bytes)],
            ['Disco asignado', bytes(current.disk_total_bytes)],
            ['Uso de /', bytes(current.root_filesystem_used_bytes)],
            ['Capacidad de /', bytes(current.root_filesystem_size_bytes)],
            ['Red recibida acumulada', bytes(current.network_in_bytes)],
            ['Red enviada acumulada', bytes(current.network_out_bytes)],
            ['Tiempo encendida', quantity(current.uptime_seconds, 's')],
          ]}
        />
      )}
      {item && (
        <p>
          Última consulta {formatRemoteDate(new Date(metrics.dataUpdatedAt).toISOString())}
          {late && ' · Datos desactualizados'}
        </p>
      )}
      {item && !hasHistory && <p>IACP no publicó muestras históricas para este intervalo.</p>}
      {hasHistory && (
        <>
          <h3>Historial del intervalo</h3>
          <p>
            Muestras de IACP del {formatRemoteDate(series[0]?.time)} al{' '}
            {formatRemoteDate(series.at(-1)?.time)}
          </p>
          <div className="instance-metrics-grid">
            {historicalMetrics.map((metric) => (
              <MetricChart key={metric[0]} metric={metric} series={series} />
            ))}
          </div>
          <details>
            <summary>Valores de las muestras</summary>
            <div className="resource-table-scroll" tabIndex={0} aria-label="Historial de métricas">
              <table className="resource-table">
                <thead>
                  <tr>
                    <th scope="col">Hora</th>
                    {historicalMetrics.map(([field, label]) => (
                      <th key={field} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {series.map((sample, index) => (
                    <tr key={String(sample.time) + index}>
                      <th scope="row">{formatRemoteDate(sample.time)}</th>
                      {historicalMetrics.map(([field, , format]) => (
                        <td key={field}>{format(sample[field])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

export function InstanceSnapshots({ connectionId, instanceId, csrf }: Scope & { csrf?: string }) {
  const queryClient = useQueryClient();
  const listing = useInstanceMaintenance(connectionId, instanceId, 'snapshots', true);
  const [accepted, setAccepted] = useState<Record<string, unknown>>();
  const submitting = useRef(false);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const intent = useRef<{ signature: string; key: string }>(undefined);
  const data = listing.isError ? undefined : listing.data?.item;
  const listed = data?.last_operation as Record<string, unknown> | null | undefined;
  const tracked =
    accepted ?? (['queued', 'running'].includes(String(listed?.status)) ? listed : null);
  const operationId = tracked ? String(tracked.snapshot_operation_id) : undefined;
  const operation = useInstanceMaintenance(
    connectionId,
    instanceId,
    'snapshotOperation',
    Boolean(operationId && data),
    operationId,
  );
  const last = data
    ? operation.isError
      ? (tracked ?? listed)
      : (operation.data?.item ?? tracked ?? listed)
    : undefined;
  const capabilities = data?.capabilities as Record<string, unknown> | undefined;
  const pending =
    ['queued', 'running'].includes(String(last?.status)) ||
    Boolean(operationId && operation.isError);
  const snapshots = records(data?.snapshots);
  const result = operation.isError ? undefined : operation.data?.item;
  const finished = result?.status;
  const refreshInventory = listing.refetch;
  useEffect(() => {
    if (finished !== 'succeeded' && finished !== 'failed') return;
    let active = true;
    if (finished === 'succeeded' && result?.action === 'restore') {
      void queryClient.invalidateQueries({
        queryKey: ['instance-maintenance', connectionId, instanceId, 'metrics'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['instance-power', connectionId, instanceId],
      });
    }
    void refreshInventory().then((refreshed) => {
      const latest = refreshed.data?.item.last_operation as
        Record<string, unknown> | null | undefined;
      if (
        active &&
        refreshed.isSuccess &&
        (latest?.snapshot_operation_id !== operationId || latest?.status === finished)
      ) {
        setAccepted((previous) =>
          previous?.snapshot_operation_id === operationId ? undefined : previous,
        );
      }
    });
    return () => {
      active = false;
    };
  }, [
    connectionId,
    finished,
    instanceId,
    operationId,
    queryClient,
    refreshInventory,
    result?.action,
  ]);

  async function submit(action: 'create' | 'restore' | 'delete', name?: string) {
    if (
      !csrf ||
      !data ||
      pending ||
      submitting.current ||
      capabilities?.[action] !== true ||
      capabilities.operation !== true
    )
      return;
    const question =
      action === 'restore'
        ? `¿Restaurar ${name}? Se perderán los cambios posteriores del disco. Las variables custodiadas pueden divergir.`
        : action === 'delete'
          ? `¿Eliminar ${name} definitivamente?`
          : snapshots.length
            ? '¿Crear un snapshot y reemplazar el anterior?'
            : '¿Crear el snapshot de la KVM?';
    if (!window.confirm(question)) return;
    const body =
      action === 'create'
        ? { action, description, confirm: true }
        : { action, name, confirm: true };
    const signature = JSON.stringify(body);
    const key = intent.current?.signature === signature ? intent.current.key : crypto.randomUUID();
    intent.current = { signature, key };
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.changeSnapshot(connectionId, instanceId, body, csrf, key);
      intent.current = undefined;
      setAccepted(response.item);
      setDescription('');
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) intent.current = undefined;
      setError(
        cause instanceof ApiError
          ? cause.code
          : 'Respuesta incierta. Consulta el estado antes de repetir.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-label="Snapshots de la KVM">
      <h3>Snapshot</h3>
      {listing.isPending && <p role="status">Consultando snapshots…</p>}
      {listing.isError && (
        <p role="alert">
          {listing.error instanceof ApiError
            ? listing.error.code
            : 'Consulta de snapshots fallida.'}
        </p>
      )}
      <div className="resource-actions">
        <button
          className="button button-small"
          disabled={listing.isFetching || operation.isFetching}
          onClick={() => {
            void listing.refetch();
            if (operationId) void operation.refetch();
          }}
        >
          Actualizar snapshots
        </button>
      </div>
      {data && (
        <>
          <p>
            Límite publicado por IACP: {String(data.limit)}. El snapshot reside en el almacenamiento
            de la KVM y se elimina con ella.
          </p>
          {snapshots.length === 0 && <p>IACP no reporta snapshots para esta instancia.</p>}
          {snapshots.length > 0 && (
            <div className="hp-table-wrap">
              <table className="hp-table">
                <thead>
                  <tr>
                    <th scope="col">Snapshot</th>
                    <th scope="col">Fecha de creación</th>
                    <th scope="col">Descripción</th>
                    <th scope="col" aria-label="Acciones" />
                  </tr>
                </thead>
                <tbody>
                  {snapshots.map((snapshot) => (
                    <tr key={String(snapshot.name)}>
                      <td>{String(snapshot.name)}</td>
                      <td>{formatRemoteDate(snapshot.created_at)}</td>
                      <td>{String(snapshot.description ?? '')}</td>
                      <td>
                        {csrf && capabilities?.operation === true && (
                          <div className="resource-actions">
                            {capabilities?.restore === true && (
                              <button
                                className="hp-outline"
                                disabled={busy || pending || listing.isFetching}
                                onClick={() => void submit('restore', String(snapshot.name))}
                              >
                                Restaurar
                              </button>
                            )}
                            {capabilities?.delete === true && (
                              <button
                                className="hp-outline hp-danger"
                                disabled={busy || pending || listing.isFetching}
                                onClick={() => void submit('delete', String(snapshot.name))}
                              >
                                Eliminar snapshot
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {csrf && capabilities?.operation === true && capabilities?.create === true && (
            <div className="resource-actions">
              <label>
                Descripción{' '}
                <input
                  value={description}
                  maxLength={200}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
              <button
                className="button button-small"
                disabled={busy || pending || listing.isFetching}
                onClick={() => void submit('create')}
              >
                Crear snapshot
              </button>
            </div>
          )}
        </>
      )}
      {last && (
        <p role="status">
          Operación {statusLabel(last.status)} · {String(last.snapshot_name)} ·{' '}
          {formatRemoteDate(last.finished_at ?? last.created_at)}
        </p>
      )}
      {typeof last?.error === 'string' && /^[A-Z][A-Z0-9_]+$/.test(last.error) && (
        <p role="alert">{last.error}</p>
      )}
      {operation.isError && <p role="alert">No se pudo consultar la operación de snapshot.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
