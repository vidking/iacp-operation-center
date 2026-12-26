/** Listados al estilo hPanel: VPS, aplicaciones y agentes. */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import {
  ArrowDownUp,
  CircleCheck,
  CircleDashed,
  CircleX,
  ExternalLink,
  Plus,
  Search,
  Server,
} from 'lucide-react';
import { LoadingState, LoginRequired } from './components';
import { statusLabel } from './format';
import { CopyValue } from './resource-management/hpanel-views';
import type { ResourceSection } from './resource-management/sections';
import { planTitle, productName, serverName } from './naming';
import { ProductLogo } from './provisioning/catalog-components';
import { useConnections, useImages, useInstances, useServiceInstances, useSession } from './query';

type Item = Record<string, unknown>;

const agentIds = ['hermes', 'hermes-agent', 'openclaw'];
const isAgent = (item: Item) =>
  item.category === 'agent' || agentIds.includes(String(item.application_id));
const statusOf = (item: Item) =>
  String(item.normalized_status || item.status || 'unknown').toLowerCase();

function tone(status: string) {
  if (['ready', 'running', 'delivered', 'active', 'succeeded'].includes(status)) return 'ok';
  if (['failed', 'blocked', 'uncertain', 'error'].includes(status)) return 'bad';
  return 'busy';
}

function publicAddress(item: Item): string | undefined {
  const network = item.network as Item | undefined;
  const allocation = item.network_allocation as Item | undefined;
  const observed = network?.observed_ipv4;
  const value =
    allocation?.address ??
    network?.configured_ipv4_cidr ??
    (Array.isArray(observed) ? observed[0] : undefined);
  return typeof value === 'string' ? value.split('/')[0] : undefined;
}

function httpsUrl(value: unknown): string | undefined {
  return typeof value === 'string' && value.startsWith('https://') ? value : undefined;
}

/** Con el acceso rechazado no se conserva nada de lo consultado antes. */
function accessDenied(error: unknown): boolean {
  const status = (error as { status?: unknown } | null | undefined)?.status;
  return status === 401 || status === 403;
}

/** Si ya había datos, un refresco fallido los conserva y dice de cuándo son. */
function LoadError({
  message,
  staleSince,
  onRetry,
}: {
  message: string;
  staleSince?: number;
  onRetry: () => void;
}) {
  return (
    <p className="hp-list-empty" role="alert">
      {staleSince
        ? `No se pudo actualizar la lista. Se muestran los datos de las ${new Date(
            staleSince,
          ).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' })}.`
        : message}{' '}
      <button type="button" className="hp-list-retry" onClick={onRetry}>
        Reintentar
      </button>
    </p>
  );
}

/** El listado solo publica el dominio configurado; la URL se ofrece cuando ya hay entrega. */
function appAddress(item: Item): { domain?: string; url?: string } {
  const domain = (item.configuration as Item | undefined)?.domain;
  const published = httpsUrl(item.access_url ?? item.application_url ?? item.public_url);
  if (published) return { domain: new URL(published).hostname, url: published };
  if (typeof domain !== 'string' || !/^[a-z0-9.-]+$/i.test(domain)) return {};
  const delivered = ['awaiting_customer', 'delivered'].includes(statusOf(item));
  return { domain, url: delivered ? `https://${domain}/` : undefined };
}

function useSource() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [selected, setSelected] = useState('');
  const active = (connections.data ?? []).filter((item) => item.active);
  const connectionId = (active.find((item) => item.id === selected) ?? active[0])?.id ?? null;
  return { session, connections, active, connectionId, setSelected };
}

function InventoryPage({
  title,
  action,
  source,
  children,
}: {
  title: string;
  action: ReactNode;
  source: ReturnType<typeof useSource>;
  children: ReactNode;
}) {
  const { session, connections, active, connectionId, setSelected } = source;
  if (session.isPending) return <LoadingState label="Abriendo el portal…" />;
  if (!session.data?.authenticated) return <LoginRequired />;
  return (
    <div className="hp-list-page">
      <header className="hp-list-heading">
        <h1>{title}</h1>
        {action}
      </header>
      {active.length > 1 && (
        <label className="hp-list-source">
          Conexión
          <select value={connectionId ?? ''} onChange={(event) => setSelected(event.target.value)}>
            {active.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {connections.isError && <p role="alert">No se pudieron consultar tus conexiones.</p>}
      {!connectionId && !connections.isPending && !connections.isError && (
        <p className="hp-list-empty">Todavía no hay una conexión activa para tu cuenta.</p>
      )}
      {connectionId && children}
    </div>
  );
}

function Pager({
  offset,
  next,
  limit,
  onChange,
}: {
  offset: number;
  next?: number | null;
  limit: number;
  onChange: (offset: number) => void;
}) {
  if (!offset && typeof next !== 'number') return null;
  return (
    <nav className="hp-list-pager" aria-label="Paginación">
      <button
        type="button"
        disabled={!offset}
        onClick={() => onChange(Math.max(0, offset - limit))}
      >
        Anterior
      </button>
      <button type="button" disabled={typeof next !== 'number'} onClick={() => onChange(next!)}>
        Siguiente
      </button>
    </nav>
  );
}

type Column = { key: string; title: string; value?: (item: Item) => string };

function InventoryTable({
  label,
  columns,
  items,
  row,
}: {
  label: string;
  columns: Column[];
  items: Item[];
  row: (item: Item) => ReactNode;
}) {
  const [sort, setSort] = useState<{ key: string; descending: boolean }>();
  const value = columns.find((column) => column.key === sort?.key)?.value;
  const sorted = value
    ? [...items].sort(
        (a, b) =>
          value(a).localeCompare(value(b), undefined, { numeric: true }) *
          (sort?.descending ? -1 : 1),
      )
    : items;
  return (
    <div className="hp-card hp-table-card">
      <div className="hp-table-wrap">
        <table className="hp-table hp-inventory-table" aria-label={label}>
          <thead>
            <tr>
              {columns.map((column) => {
                const active = sort?.key === column.key;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      !column.value
                        ? undefined
                        : !active
                          ? 'none'
                          : sort.descending
                            ? 'descending'
                            : 'ascending'
                    }
                  >
                    {column.value ? (
                      <button
                        type="button"
                        className="hp-sort-button"
                        onClick={() =>
                          setSort({ key: column.key, descending: active && !sort.descending })
                        }
                      >
                        {column.title} <ArrowDownUp size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      column.title
                    )}
                  </th>
                );
              })}
              <th scope="col" aria-label="Acciones" />
            </tr>
          </thead>
          <tbody>{sorted.map(row)}</tbody>
        </table>
      </div>
    </div>
  );
}

function StateCell({ status }: { status: string }) {
  const state = tone(status);
  const Icon = state === 'ok' ? CircleCheck : state === 'bad' ? CircleX : CircleDashed;
  return (
    <span className="hp-state" data-tone={state}>
      <Icon size={18} aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

function RowActions({
  kind,
  id,
  connectionId,
  name,
  section = 'Overview',
  links,
}: {
  kind: 'instance' | 'service';
  id: string;
  connectionId: string;
  name: string;
  section?: ResourceSection;
  links: [string, ResourceSection][];
}) {
  const target = (to: ResourceSection) => ({
    to: '/app/resources/$kind/$resourceId' as const,
    params: { kind, resourceId: id },
    search: { connection: connectionId, section: to },
  });
  return (
    <div className="hp-row-actions">
      <Link className="hp-outline" {...target(section)}>
        Administrar
      </Link>
      <details className="hp-row-menu">
        <summary aria-label={`Más acciones para ${name}`}>⋮</summary>
        <div>
          {links.map(([title, to]) => (
            <Link key={to} {...target(to)}>
              {title}
            </Link>
          ))}
        </div>
      </details>
    </div>
  );
}

export function VpsListPage() {
  const source = useSource();
  const { connectionId } = source;
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState('');
  useEffect(() => setOffset(0), [connectionId]);
  const limit = 25;
  const instances = useInstances(connectionId, true, {
    limit,
    offset,
    include_network: true,
    status: 'all',
  });
  const images = useImages(connectionId, Boolean(connectionId));
  const imageName = (id: unknown) => {
    const image = (images.data?.items ?? []).find((entry) => entry.image_id === id) as
      Item | undefined;
    return String(image?.display_name ?? image?.name ?? id ?? 'Sistema no disponible');
  };
  const needle = search.trim().toLowerCase();
  const servers = (
    (accessDenied(instances.error) ? undefined : instances.data?.items) ?? []
  ).filter(
    (item) =>
      statusOf(item) !== 'deleted' &&
      (!needle ||
        `${serverName(item)} ${publicAddress(item) ?? ''}`.toLowerCase().includes(needle)),
  );
  return (
    <InventoryPage
      title="VPS"
      source={source}
      action={
        <Link
          className="hp-list-primary"
          to="/app/provisioning"
          search={{ product: 'kvm', source: 'instances', mode: 'customer' }}
        >
          <Plus size={16} aria-hidden="true" /> Crear VPS
        </Link>
      }
    >
      <label className="hp-list-search">
        <Search size={16} aria-hidden="true" />
        <input
          aria-label="Buscar servidor"
          placeholder="Buscar por servidor o IP"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      {instances.isPending && <LoadingState label="Consultando tus servidores…" />}
      {instances.isError && (
        <LoadError
          message="No se pudo consultar el inventario de VPS."
          staleSince={accessDenied(instances.error) ? undefined : instances.dataUpdatedAt}
          onRetry={() => void instances.refetch()}
        />
      )}
      {!instances.isPending && !instances.isError && servers.length === 0 && (
        <p className="hp-list-empty">No hay servidores que mostrar.</p>
      )}
      {servers.length > 0 && (
        <InventoryTable
          label="Servidores"
          columns={[
            { key: 'name', title: 'Detalles', value: (item) => serverName(item) },
            { key: 'ip', title: 'Dirección IP', value: (item) => publicAddress(item) ?? '' },
            { key: 'status', title: 'Estado', value: (item) => statusLabel(statusOf(item)) },
            { key: 'expires', title: 'Fecha de caducidad' },
          ]}
          items={servers}
          row={(item) => {
            const id = String(item.instance_id);
            const address = publicAddress(item);
            return (
              <tr key={id} aria-label={serverName(item)}>
                <td>
                  <div className="hp-detail">
                    <span className="hp-key-icon" aria-hidden="true">
                      <Server size={20} />
                    </span>
                    <span>
                      <strong>{serverName(item)}</strong>
                      <small>
                        {planTitle(item.plan_id)} · {imageName(item.image_id)}
                      </small>
                    </span>
                  </div>
                </td>
                <td>{address ? <CopyValue value={address} label="la IP" /> : 'Sin IP'}</td>
                <td>
                  <StateCell status={statusOf(item)} />
                </td>
                <td>—</td>
                <td>
                  <RowActions
                    kind="instance"
                    id={id}
                    connectionId={connectionId!}
                    name={serverName(item)}
                    links={[
                      ['Sistema operativo', 'OS & Software'],
                      ['Uso del servidor', 'Monitoring'],
                      ['Ajustes', 'Main Settings'],
                    ]}
                  />
                </td>
              </tr>
            );
          }}
        />
      )}
      <Pager
        offset={offset}
        limit={limit}
        next={instances.data?.page?.nextOffset}
        onChange={setOffset}
      />
    </InventoryPage>
  );
}

export function AppsPage({ agentOnly = false }: { agentOnly?: boolean }) {
  const source = useSource();
  const { connectionId } = source;
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [connectionId, agentOnly]);
  const services = useServiceInstances(connectionId, true, offset);
  const apps = ((accessDenied(services.error) ? undefined : services.data?.items) ?? []).filter(
    (item) => statusOf(item) !== 'deleted' && isAgent(item) === agentOnly,
  );
  return (
    <InventoryPage
      title={agentOnly ? 'Agentes IA' : 'Aplicaciones'}
      source={source}
      action={
        <Link
          className="hp-list-primary"
          to="/app/provisioning"
          search={{
            product: undefined,
            source: agentOnly ? 'agents' : 'applications',
            mode: 'customer',
          }}
        >
          <Plus size={16} aria-hidden="true" />
          {agentOnly ? ' Instalar agente' : ' Instalar aplicación'}
        </Link>
      }
    >
      {services.isPending && <LoadingState label="Consultando tus aplicaciones…" />}
      {services.isError && (
        <LoadError
          message="No se pudo consultar el inventario."
          staleSince={accessDenied(services.error) ? undefined : services.dataUpdatedAt}
          onRetry={() => void services.refetch()}
        />
      )}
      {!services.isPending && !services.isError && apps.length === 0 && (
        <p className="hp-list-empty">
          {agentOnly ? 'Todavía no tienes agentes.' : 'Todavía no tienes aplicaciones.'}
        </p>
      )}
      {apps.length > 0 && (
        <InventoryTable
          label={agentOnly ? 'Agentes' : 'Aplicaciones'}
          columns={[
            { key: 'name', title: 'Detalles', value: (item) => productName(item.application_id) },
            { key: 'status', title: 'Estado', value: (item) => statusLabel(statusOf(item)) },
            { key: 'access', title: 'Acceso' },
          ]}
          items={apps}
          row={(item) => {
            const id = String(item.service_id);
            const name = productName(item.application_id);
            const { domain, url } = appAddress(item);
            return (
              <tr key={id} aria-label={name}>
                <td>
                  <div className="hp-detail">
                    <ProductLogo productId={String(item.application_id)} label={name} />
                    <span>
                      <strong>{name}</strong>
                      <small>{domain ?? 'Sin dominio'}</small>
                    </span>
                  </div>
                </td>
                <td>
                  <StateCell status={statusOf(item)} />
                </td>
                <td>
                  {url ? (
                    <a className="hp-row-link" href={url} target="_blank" rel="noreferrer">
                      Abrir app <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    '—'
                  )}
                </td>
                <td>
                  <RowActions
                    kind="service"
                    id={id}
                    connectionId={connectionId!}
                    name={name}
                    section="Application Settings"
                    links={[
                      ['Resumen del servidor', 'Overview'],
                      ['Dominios y TLS', 'Domains & TLS'],
                      ['Registros', 'Logs'],
                    ]}
                  />
                </td>
              </tr>
            );
          }}
        />
      )}
      <Pager
        offset={offset}
        limit={100}
        next={services.data?.page?.nextOffset}
        onChange={setOffset}
      />
    </InventoryPage>
  );
}
