/** Listados al estilo hPanel: VPS, aplicaciones y agentes. */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { ExternalLink, Plus, Search, Server } from 'lucide-react';
import { LoadingState, LoginRequired } from './components';
import { statusLabel } from './format';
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

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p className="hp-list-empty" role="alert">
      {message}{' '}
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
  const servers = (instances.data?.items ?? []).filter(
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
          onRetry={() => void instances.refetch()}
        />
      )}
      {!instances.isPending && !instances.isError && servers.length === 0 && (
        <p className="hp-list-empty">No hay servidores que mostrar.</p>
      )}
      <ul className="hp-rows">
        {servers.map((item) => {
          const id = String(item.instance_id);
          return (
            <li key={id} aria-label={serverName(item)}>
              <Server size={22} aria-hidden="true" />
              <span className="hp-row-main">
                <strong>{serverName(item)}</strong>
                <small>
                  {planTitle(item.plan_id)} · {imageName(item.image_id)}
                </small>
              </span>
              <span className="hp-row-meta">{publicAddress(item) ?? 'Sin IP'}</span>
              <span className="hp-chip" data-tone={tone(statusOf(item))}>
                {statusLabel(statusOf(item))}
              </span>
              <Link
                className="hp-row-action"
                to="/app/resources/$kind/$resourceId"
                params={{ kind: 'instance', resourceId: id }}
                search={{ connection: connectionId!, section: 'Overview' }}
              >
                Administrar
              </Link>
            </li>
          );
        })}
      </ul>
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
  const apps = (services.data?.items ?? []).filter(
    (item) => statusOf(item) !== 'deleted' && isAgent(item) === agentOnly,
  );
  return (
    <InventoryPage
      title={agentOnly ? 'Agentes IA' : 'Aplicaciones'}
      source={source}
      action={
        <Link className="hp-list-primary" to="/app/marketplace">
          <Plus size={16} aria-hidden="true" />
          {agentOnly ? ' Instalar agente' : ' Instalar aplicación'}
        </Link>
      }
    >
      {services.isPending && <LoadingState label="Consultando tus aplicaciones…" />}
      {services.isError && (
        <LoadError
          message="No se pudo consultar el inventario."
          onRetry={() => void services.refetch()}
        />
      )}
      {!services.isPending && !services.isError && apps.length === 0 && (
        <p className="hp-list-empty">
          {agentOnly ? 'Todavía no tienes agentes.' : 'Todavía no tienes aplicaciones.'}
        </p>
      )}
      <ul className="hp-rows">
        {apps.map((item) => {
          const id = String(item.service_id);
          const name = productName(item.application_id);
          const { domain, url } = appAddress(item);
          return (
            <li key={id} aria-label={name}>
              <ProductLogo productId={String(item.application_id)} label={name} />
              <span className="hp-row-main">
                <strong>{name}</strong>
                <small>{domain ?? 'Sin dominio'}</small>
              </span>
              <span className="hp-row-meta" />
              <span className="hp-chip" data-tone={tone(statusOf(item))}>
                {statusLabel(statusOf(item))}
              </span>
              {url && (
                <a className="hp-row-link" href={url} target="_blank" rel="noreferrer">
                  Abrir app <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
              <Link
                className="hp-row-action"
                to="/app/resources/$kind/$resourceId"
                params={{ kind: 'service', resourceId: id }}
                search={{ connection: connectionId!, section: 'Application Settings' }}
              >
                Administrar
              </Link>
            </li>
          );
        })}
      </ul>
      <Pager
        offset={offset}
        limit={100}
        next={services.data?.page?.nextOffset}
        onChange={setOffset}
      />
    </InventoryPage>
  );
}
