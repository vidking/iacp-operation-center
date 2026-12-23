import { useState } from 'react';
import { ArrowDownUp, CircleCheck, CircleDashed, CircleX, Copy } from 'lucide-react';
import { formatRemoteDate, statusLabel } from '../format';
import { UpcomingAction } from './upcoming';

export function CopyValue({ value, label }: { value?: string; label: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="hp-muted">Sin datos</span>;
  return (
    <>
      <span>{value}</span>
      <button
        type="button"
        className="hp-copy"
        aria-label={`Copiar ${label}`}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
      >
        <Copy size={14} aria-hidden="true" />
      </button>
      {copied && <span role="status">Copiado</span>}
    </>
  );
}

export function IpAddressTable({ assigned, observed }: { assigned?: string; observed: string[] }) {
  // Sin las redes internas de Docker ni la misma dirección repetida con máscara.
  const internal = /^(127\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|fe80:|::1$)/i;
  const addresses = [
    ...new Set(
      [assigned, ...observed.filter((address) => !internal.test(address))]
        .filter(Boolean)
        .map((address) => String(address).split('/')[0]!),
    ),
  ];
  return (
    <section className="hp-card" aria-label="Direcciones IP del VPS">
      <div className="hp-table-wrap">
        <table className="hp-table">
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col">Dirección IP</th>
              <th scope="col">DNS inverso</th>
              <th scope="col" aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>
            {addresses.map((address) => (
              <tr key={address}>
                <td>{address.includes(':') ? 'IPv6' : 'IPv4'}</td>
                <td>
                  <CopyValue value={address} label={`la dirección ${address}`} />
                </td>
                <td>—</td>
                <td>
                  <div className="resource-actions">
                    <UpcomingAction label={`Establecer registro PTR de ${address}`}>
                      Establecer registro PTR
                    </UpcomingAction>
                    <UpcomingAction
                      className="hp-outline hp-danger"
                      label={`Eliminar registro PTR de ${address}`}
                    >
                      Eliminar registro PTR
                    </UpcomingAction>
                  </div>
                </td>
              </tr>
            ))}
            {!addresses.length && (
              <tr>
                <td colSpan={4}>Sin direcciones para este VPS.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const actionNames: Record<string, string> = {
  docker_inventory: 'Consultar proyectos Docker',
  docker_compose: 'Consultar proyecto Docker',
  docker_inspect: 'Consultar contenedor',
  docker_logs: 'Consultar registros',
  docker_install: 'Instalar Docker',
  docker_start: 'Iniciar proyecto Docker',
  docker_stop: 'Detener proyecto Docker',
  docker_restart: 'Reiniciar proyecto Docker',
  docker_recreate: 'Recrear proyecto Docker',
  docker_pull: 'Actualizar imágenes Docker',
  docker_redeploy: 'Implementar proyecto Docker',
};

const requestNames: Record<string, string> = {
  'POST /snapshots': 'Crear snapshot',
  'POST /snapshots/{name}/restore': 'Restaurar snapshot',
  'DELETE /snapshots/{name}': 'Eliminar snapshot',
  'PUT /firewall': 'Cambiar cortafuegos',
  'POST /firewall/rules': 'Añadir regla',
  'PUT /firewall/rules/{rule_id}': 'Cambiar regla',
  'DELETE /firewall/rules/{rule_id}': 'Eliminar regla',
  'POST /reinstall': 'Reinstalar sistema operativo',
  'POST /power/shutdown': 'Apagar',
  'POST /power/start': 'Encender',
  'POST /power/reboot': 'Reiniciar',
  'PUT /root-password': 'Cambiar contraseña root',
  'GET /root-password': 'Consultar contraseña root',
  'POST /ssh-keys': 'Añadir clave SSH',
  'DELETE /ssh-keys/{key_id}': 'Eliminar clave SSH',
  'POST /console-sessions': 'Abrir consola',
  'DELETE /console-sessions/{session_id}': 'Cerrar consola',
  'POST /applications': 'Instalar aplicación',
  'DELETE ': 'Eliminar VPS',
};

/** El registro dice qué se pidió y cómo se respondió; un 202 no acredita el resultado. */
export function requestAction(item: Record<string, unknown>) {
  const tail = String(item.route ?? '').replace('/v1/instances/{instance_id}', '');
  const status = Number(item.status_code);
  return {
    action: requestNames[`${item.method} ${tail}`] ?? 'Cambio en el servidor',
    status: status >= 400 ? 'rejected' : status === 202 ? 'accepted' : 'completed',
    created_at: String(item.occurred_at ?? '').replace(' ', 'T'),
    operation_id: 'audit-' + String(item.audit_id),
  };
}

function actionName(value: unknown) {
  const action = String(value ?? '');
  const readable = action.replaceAll(/[_.-]+/g, ' ').trim();
  return actionNames[action] ?? readable.charAt(0).toUpperCase() + readable.slice(1);
}

function StateIcon({ status }: { status: string }) {
  if (/^(succeeded|completed|success)$/.test(status))
    return <CircleCheck size={18} aria-hidden="true" />;
  if (/^(failed|cancelled|canceled)$/.test(status)) return <CircleX size={18} aria-hidden="true" />;
  return <CircleDashed size={18} aria-hidden="true" />;
}

export function LatestActions({
  operations,
  onInspect,
}: {
  operations: Record<string, unknown>[];
  onInspect?: (operationId: string) => void;
}) {
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState({ key: 'date', descending: true });
  const sorted = [...operations].sort((a, b) => {
    const order =
      sort.key === 'action'
        ? actionName(a.action).localeCompare(actionName(b.action))
        : sort.key === 'status'
          ? statusLabel(a.status).localeCompare(statusLabel(b.status))
          : (Date.parse(String(a.created_at)) || 0) - (Date.parse(String(b.created_at)) || 0);
    return sort.descending ? -order : order;
  });
  function sortHeader(key: string, label: string) {
    const active = sort.key === key;
    return (
      <th scope="col" aria-sort={!active ? 'none' : sort.descending ? 'descending' : 'ascending'}>
        <button
          type="button"
          className="hp-sort-button"
          onClick={() => setSort({ key, descending: active && !sort.descending })}
        >
          {label} <ArrowDownUp size={14} aria-hidden="true" />
        </button>
      </th>
    );
  }
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages - 1);
  const first = current * size;
  return (
    <section className="hp-card" aria-label="Historial de acciones">
      <div className="hp-table-wrap">
        <table className="hp-table">
          <thead>
            <tr>
              {sortHeader('action', 'Acción')}
              {sortHeader('status', 'Estado')}
              {sortHeader('date', 'Activado el')}
              <th scope="col" aria-label="Detalle" />
            </tr>
          </thead>
          <tbody>
            {sorted.slice(first, first + size).map((item, index) => (
              <tr key={String(item.guest_operation_id ?? first + index)}>
                <td>{actionName(item.action)}</td>
                <td>
                  <span className="hp-state" data-state={String(item.status)}>
                    <StateIcon status={String(item.status)} />
                    {statusLabel(item.status)}
                  </span>
                </td>
                <td>{formatRemoteDate(item.created_at)}</td>
                <td>
                  {onInspect && typeof item.guest_operation_id === 'string' && (
                    <button
                      type="button"
                      className="hp-outline"
                      onClick={() => onInspect(String(item.guest_operation_id))}
                    >
                      Consultar resultado
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!sorted.length && (
              <tr>
                <td colSpan={4}>No hay acciones para este recurso.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <footer className="hp-pagination">
        <label>
          Tamaño de página:{' '}
          <select
            value={size}
            onChange={(event) => {
              setSize(Number(event.target.value));
              setPage(0);
            }}
          >
            {[10, 25, 50].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </label>
        <span>
          {sorted.length ? first + 1 : 0} a {Math.min(first + size, sorted.length)} de{' '}
          {sorted.length}
        </span>
        <span className="hp-pager">
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
            Anterior
          </button>
          Página {current + 1} de {pages}
          <button
            type="button"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            Siguiente
          </button>
        </span>
      </footer>
    </section>
  );
}
