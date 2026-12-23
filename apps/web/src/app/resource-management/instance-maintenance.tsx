import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import { Camera, ChevronDown, RefreshCw } from 'lucide-react';
import { formatRemoteDate, statusLabel } from '../format';
import { useInstanceMaintenance } from '../query';
import { records } from './evidence-model';

type Scope = { connectionId: string; instanceId: string };

const number = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 });

function quantity(value: unknown, unit: string) {
  return typeof value === 'number' ? number.format(value) + ' ' + unit : 'No disponible';
}

function bytes(value: unknown, rate = false) {
  if (typeof value !== 'number') return 'No disponible';
  const units = ['B', 'kB', 'MB', 'GB', 'TB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log10(Math.max(1, value)) / 3));
  return quantity(value / 1000 ** index, units[index] + (rate ? '/s' : ''));
}

const problems: Record<string, string> = {
  METRICS_HYPERVISOR_UNAVAILABLE: 'Las métricas no responden en este momento. Vuelve a intentarlo.',
};

function problem(cause: unknown, fallback: string) {
  return cause instanceof ApiError
    ? (problems[cause.code] ?? `${fallback} (${cause.code})`)
    : fallback;
}

const historicalMetrics = [
  ['cpu_percent', 'Uso de CPU', (value: unknown) => quantity(value, '%')],
  ['memory_used_bytes', 'Uso de RAM', (value: unknown) => bytes(value)],
  ['network_in_bytes_per_second', 'Tráfico entrante', (value: unknown) => bytes(value, true)],
  ['network_out_bytes_per_second', 'Tráfico saliente', (value: unknown) => bytes(value, true)],
  ['disk_read_bytes_per_second', 'Lectura de disco', (value: unknown) => bytes(value, true)],
  ['disk_write_bytes_per_second', 'Escritura de disco', (value: unknown) => bytes(value, true)],
] as const;

function shortTime(value: unknown, period: string) {
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(
    'es-CR',
    period === 'hour' || period === 'day'
      ? { hour: 'numeric', minute: '2-digit' }
      : { day: 'numeric', month: 'short' },
  ).format(date);
}

function DiskCard({ used, total }: { used: unknown; total: unknown }) {
  if (typeof total !== 'number') return null;
  const share = typeof used === 'number' && total > 0 ? Math.min(1, used / total) : undefined;
  return (
    <details className="instance-metrics-chart hp-card" open>
      <summary>
        <h3>Espacio en disco</h3>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <p>{typeof used === 'number' ? `${bytes(used)} usados de ${bytes(total)}` : bytes(total)}</p>
      {share !== undefined && (
        <progress aria-label="Espacio en disco usado" value={share} max={1} />
      )}
    </details>
  );
}

function MetricChart({
  metric,
  series,
  period,
}: {
  period: string;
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
      <summary>
        <h3>{label}</h3>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      {published.length === 0 ? (
        <p>Sin muestras para esta métrica.</p>
      ) : (
        <figure>
          <div className="hp-chart-plot">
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
            <ol aria-hidden="true">
              {[1, 0.75, 0.5, 0.25, 0].map((share) => (
                <li key={share}>{format(max * share)}</li>
              ))}
            </ol>
          </div>
          <figcaption>
            {series
              .filter((_, index) => index % Math.ceil(series.length / 8) === 0 || series.length < 9)
              .map((sample, index) => (
                <span key={String(sample.time) + index}>{shortTime(sample.time, period)}</span>
              ))}
          </figcaption>
        </figure>
      )}
    </details>
  );
}

const periods = [
  ['day', 'Últimas 24 horas'],
  ['week', 'La semana pasada'],
  ['month', 'Mes pasado'],
  ['year', 'Último año'],
  ['hour', 'Última hora'],
] as const;

export function InstanceMetrics({ connectionId, instanceId }: Scope) {
  const [period, setPeriod] = useState('day');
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
      <div className="hp-usage-toolbar">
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
          type="button"
          className="hp-icon-button"
          aria-label="Actualizar métricas"
          title="Actualizar métricas"
          disabled={metrics.isFetching}
          onClick={() => void metrics.refetch()}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>
      {metrics.isPending && <p role="status">Consultando métricas…</p>}
      {metrics.isError && (
        <p role="alert">{problem(metrics.error, 'No se pudieron consultar las métricas.')}</p>
      )}
      {late && <p role="status">Datos desactualizados. Actualiza para ver los más recientes.</p>}
      {item && !hasHistory && <p>No hay datos para este intervalo.</p>}
      {hasHistory && (
        <>
          <div className="instance-metrics-grid">
            {historicalMetrics.map((metric) => (
              <MetricChart key={metric[0]} metric={metric} series={series} period={period} />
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
      {current && (
        <DiskCard
          used={current.root_filesystem_used_bytes}
          total={current.root_filesystem_size_bytes ?? current.disk_total_bytes}
        />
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
          ? problem(cause, 'No se pudo completar la acción.')
          : 'No recibimos respuesta. Comprueba el estado antes de repetir.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-label="Snapshots de la KVM">
      {listing.isPending && <p role="status">Consultando snapshots…</p>}
      {listing.isError && (
        <p role="alert">{problem(listing.error, 'No se pudieron consultar los snapshots.')}</p>
      )}
      <button
        type="button"
        className="hp-icon-button hp-corner"
        aria-label="Actualizar snapshots"
        title="Actualizar snapshots"
        disabled={listing.isFetching || operation.isFetching}
        onClick={() => {
          void listing.refetch();
          if (operationId) void operation.refetch();
        }}
      >
        <RefreshCw size={16} aria-hidden="true" />
      </button>
      {data && (
        <>
          <div className="hp-empty">
            <Camera size={56} strokeWidth={1} aria-hidden="true" />
            <h3>{snapshots.length ? 'Tu snapshot' : 'Crear un snapshot'}</h3>
            {snapshots.length === 0 && <p>No tienes snapshots de este VPS.</p>}
            <p>
              {data.limit === 1
                ? 'Puedes guardar un snapshot a la vez; uno nuevo reemplaza al anterior.'
                : `Puedes guardar hasta ${String(data.limit)} snapshots.`}{' '}
              Se elimina junto con el servidor.
            </p>
          </div>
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
            <div className="hp-snapshot-create">
              <label>
                Descripción{' '}
                <input
                  value={description}
                  maxLength={200}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
              <button
                className="hp-compose-button"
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
          Última acción: {statusLabel(last.status)} ·{' '}
          {formatRemoteDate(last.finished_at ?? last.created_at)}
        </p>
      )}
      {typeof last?.error === 'string' && /^[A-Z][A-Z0-9_]+$/.test(last.error) && (
        <p role="alert">No se pudo completar la acción. ({last.error})</p>
      )}
      {operation.isError && <p role="alert">No se pudo consultar la operación de snapshot.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
