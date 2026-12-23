import { useState } from 'react';
import { Cloud, Copy, KeyRound, Network, ShieldCheck, Trash2 } from 'lucide-react';
import { formatRemoteDate, statusLabel } from '../format';

export function CopyValue({ value, label }: { value?: string; label: string }) {
  const [copied, setCopied] = useState(false);
  if (!value) return <span className="hp-muted">Sin evidencia</span>;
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

/** Ajustes de hPanel para los que IACP todavía no publica ninguna operación. */
const pendingSettings = [
  {
    icon: ShieldCheck,
    title: 'Restablecer los ajustes del firewall',
    text: 'Recupera el acceso si las reglas del invitado bloquean tu IP.',
    action: 'Restablecer',
  },
  {
    icon: KeyRound,
    title: 'Restablecer ajustes SSH',
    text: 'Devuelve SSH y el shell de root a sus valores predeterminados.',
    action: 'Restablecer',
  },
  {
    icon: Cloud,
    title: 'Nombre de host',
    text: 'Cambia el nombre de host del VPS.',
    action: 'Cambiar',
  },
  {
    icon: Trash2,
    title: 'Eliminar registros innecesarios',
    text: 'Libera espacio de /var/log sin afectar las aplicaciones.',
    action: 'Borrar',
  },
  {
    icon: Network,
    title: 'Solucionadores DNS',
    text: 'Elige los servidores DNS que usa el VPS.',
    action: 'Cambiar',
  },
];

export function VpsSettingsList({ hostname }: { hostname?: string }) {
  return (
    <section className="hp-card" aria-labelledby="hp-vps-settings">
      <header className="hp-card-header">
        <h3 id="hp-vps-settings">Ajustes de VPS</h3>
      </header>
      <ul className="hp-rows">
        {pendingSettings.map(({ icon: Icon, title, text, action }) => (
          <li key={title}>
            <span className="hp-row-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            <span className="hp-row-text">
              <strong>
                {title} <span className="hp-pill">Pendiente en IACP</span>
              </strong>
              <small>
                {text}
                {title === 'Nombre de host' && hostname ? ` Actual: ${hostname}.` : ''}
              </small>
            </span>
            <button type="button" className="hp-outline" disabled>
              {action}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function IpAddressTable({
  assigned,
  observed,
  hostname,
}: {
  assigned?: string;
  observed: string[];
  hostname?: string;
}) {
  const addresses = [...new Set([assigned, ...observed].filter(Boolean) as string[])];
  return (
    <section className="hp-card" aria-label="Direcciones IP del VPS">
      <div className="hp-table-wrap">
        <table className="hp-table">
          <thead>
            <tr>
              <th scope="col">Tipo</th>
              <th scope="col">Dirección IP</th>
              <th scope="col">Origen</th>
              <th scope="col">Nombre publicado</th>
            </tr>
          </thead>
          <tbody>
            {addresses.map((address) => (
              <tr key={address}>
                <td>{address.includes(':') ? 'IPv6' : 'IPv4'}</td>
                <td>
                  <CopyValue value={address} label={`la dirección ${address}`} />
                </td>
                <td>{observed.includes(address) ? 'Observada por IACP' : 'Asignada por IACP'}</td>
                <td>{hostname ?? 'Sin evidencia'}</td>
              </tr>
            ))}
            {!addresses.length && (
              <tr>
                <td colSpan={4}>IACP no publica direcciones para este VPS.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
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
  const sorted = [...operations].sort(
    (a, b) => (Date.parse(String(b.created_at)) || 0) - (Date.parse(String(a.created_at)) || 0),
  );
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages - 1);
  const first = current * size;
  return (
    <section className="hp-card" aria-label="Historial de acciones">
      <div className="hp-table-wrap">
        <table className="hp-table">
          <thead>
            <tr>
              <th scope="col">Acción</th>
              <th scope="col">Estado</th>
              <th scope="col">Activado el</th>
              <th scope="col" aria-label="Detalle" />
            </tr>
          </thead>
          <tbody>
            {sorted.slice(first, first + size).map((item, index) => (
              <tr key={String(item.guest_operation_id ?? first + index)}>
                <td>{String(item.action)}</td>
                <td>
                  <span className="hp-state" data-state={String(item.status)}>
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
                <td colSpan={4}>IACP no publica acciones para este recurso.</td>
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
