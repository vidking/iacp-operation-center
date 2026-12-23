import { planTitle, productName, serverName } from './naming';
import { ArrowRight, Plus } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { LoginRequired, LoadingState } from './components';
import { statusLabel } from './format';
import { ProductLogo } from './provisioning/catalog-components';
import { useConnections, useInstances, useServiceInstances, useSession } from './query';

function domainOf(item: Record<string, unknown>) {
  const publication = item.publication as Record<string, unknown> | undefined;
  if (typeof publication?.fqdn === 'string') return publication.fqdn;
  const domain = (item.configuration as Record<string, unknown> | undefined)?.domain;
  return typeof domain === 'string' && domain ? domain : undefined;
}

/** Como la lista de dominios de hPanel, solo con los datos que publica el contrato. */
function DomainTable({
  connectionId,
  apps,
  failed,
  query,
  onQuery,
}: {
  connectionId: string;
  apps: Record<string, unknown>[];
  failed: boolean;
  query: string;
  onQuery: (value: string) => void;
}) {
  if (failed) return <p role="alert">No se pudo cargar este inventario.</p>;
  const term = query.trim().toLowerCase();
  const rows = apps.filter((item) => domainOf(item)?.toLowerCase().includes(term));
  return (
    <>
      <input
        type="search"
        className="hp-domain-search"
        aria-label="Buscar dominio"
        placeholder="Buscar…"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
      />
      {rows.length === 0 ? (
        <p>{term ? 'Ningún dominio coincide.' : 'Todavía no tienes dominios publicados.'}</p>
      ) : (
        <div className="hp-table-wrap hp-table-card">
          <table className="hp-table hp-domain-table" aria-label="Dominios">
            <thead>
              <tr>
                <th>Nombre de dominio</th>
                <th>Estado</th>
                <th>Aplicación</th>
                <th aria-label="Administrar" />
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr key={String(item.service_id)}>
                  <td>
                    <strong>{domainOf(item)}</strong>
                  </td>
                  <td>{statusLabel(item.normalized_status ?? item.status)}</td>
                  <td>{productName(item.application_id)}</td>
                  <td>
                    <Link
                      className="hp-outline"
                      to="/app/resources/$kind/$resourceId"
                      params={{ kind: 'service', resourceId: String(item.service_id) }}
                      search={{ connection: connectionId, section: 'Domains & TLS' }}
                    >
                      Administrar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function greeting(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return '¡Buenos días!';
  return hour >= 12 && hour < 19 ? '¡Buenas tardes!' : '¡Buenas noches!';
}

export function PortalHome({ domainsOnly = false }: { domainsOnly?: boolean } = {}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [selected, setSelected] = useState('');
  const [offsets, setOffsets] = useState([0]);
  const [tab, setTab] = useState('VPS');
  const [query, setQuery] = useState('');
  const sources = (connections.isError ? [] : (connections.data ?? [])).filter(
    (item) => item.active,
  );
  const connection = sources.find((item) => item.id === selected) ?? sources[0];
  const connectionId = connection?.id ?? null;
  const instances = useInstances(domainsOnly ? null : connectionId, !domainsOnly, { limit: 100 });
  const services = useServiceInstances(connectionId, true, domainsOnly ? (offsets.at(-1) ?? 0) : 0);
  const next = services.data?.page?.nextOffset;
  const servers = instances.isError ? [] : (instances.data?.items ?? []);
  const apps = services.isError ? [] : (services.data?.items ?? []);
  const isAgent = (item: Record<string, unknown>) =>
    ['hermes', 'hermes-agent', 'openclaw'].includes(String(item.application_id));
  const groups = [
    {
      title: 'VPS',
      items: servers,
      kind: 'instance',
      destination: '/app/instances',
      failed: instances.isError,
    },
    {
      title: 'Aplicaciones',
      items: apps.filter((item) => !isAgent(item)),
      kind: 'service',
      destination: '/app/applications',
      failed: services.isError,
    },
    {
      title: 'Agentes IA',
      items: apps.filter(isAgent),
      kind: 'service',
      destination: '/app/agents',
      failed: services.isError,
    },
  ];
  if (session.isPending) return <LoadingState label="Abriendo el portal…" />;
  if (!session.data?.authenticated) return <LoginRequired />;
  const admin = session.data.user?.role === 'Administrador';
  return (
    <div className="portal-home">
      <section className="portal-welcome">
        <div>
          <h1>{domainsOnly ? 'Dominios' : greeting()}</h1>
          {domainsOnly && <p>Abre la configuración DNS y TLS de tus aplicaciones.</p>}
        </div>
      </section>
      {sources.length > 1 && (
        <label className="portal-source">
          Conexión
          <select
            value={connection?.id ?? ''}
            onChange={(event) => {
              setSelected(event.target.value);
              setOffsets([0]);
            }}
          >
            {sources.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {connections.isError && (
        <p className="portal-empty" role="alert">
          No se pudieron consultar tus conexiones.
        </p>
      )}
      {!connectionId && !connections.isPending && !connections.isError && (
        <div className="portal-empty">
          <div>
            <h2>Sin fuentes activas</h2>
            <p>
              {admin
                ? 'Conecta una fuente para consultar tus recursos.'
                : 'Tu cuenta todavía no tiene una conexión activa asignada.'}
            </p>
          </div>
          {admin && (
            <Link to="/app/connectors">
              Configurar conexión <ArrowRight size={17} />
            </Link>
          )}
        </div>
      )}
      {connectionId && ((instances.isLoading && !domainsOnly) || services.isLoading) && (
        <LoadingState label="Consultando tus recursos…" />
      )}
      {!domainsOnly && (
        <div className="hp-home-bar">
          <div className="hp-home-tabs" role="tablist" aria-label="Tus servicios">
            {groups.map(({ title }) => (
              <button
                key={title}
                type="button"
                role="tab"
                aria-selected={tab === title}
                onClick={() => setTab(title)}
              >
                {title}
              </button>
            ))}
          </div>
          <Link className="hp-compose-button" to="/app/marketplace">
            <Plus size={16} aria-hidden="true" /> Agregar servicios
          </Link>
        </div>
      )}
      {domainsOnly && connectionId && !services.isLoading && (
        <DomainTable
          connectionId={connectionId}
          failed={services.isError}
          apps={apps}
          query={query}
          onQuery={setQuery}
        />
      )}
      <div className="hp-home-list">
        {groups
          .filter(({ title }) => !domainsOnly && title === tab)
          .map(({ title, items, kind, destination, failed }) => (
            <section key={title} className="portal-collection">
              {failed ? (
                <p role="alert">No se pudo cargar este inventario.</p>
              ) : items.length === 0 ? (
                <p>
                  {connectionId
                    ? 'Todavía no tienes recursos.'
                    : 'Añade una conexión para ver tus recursos.'}
                </p>
              ) : (
                <ul>
                  {items.slice(0, 4).map((item) => {
                    const id = kind === 'instance' ? item.instance_id : item.service_id;
                    if (typeof id !== 'string' || !connectionId) return null;
                    const label =
                      kind === 'instance' ? serverName(item) : productName(item.application_id);
                    return (
                      <li key={id}>
                        <Link
                          to="/app/resources/$kind/$resourceId"
                          params={{ kind, resourceId: id }}
                          search={{ connection: connectionId, section: 'Overview' }}
                        >
                          <ProductLogo
                            productId={String(item.application_id ?? 'kvm')}
                            label={String(label)}
                          />
                          <span>
                            <strong>{label}</strong>
                            <small>
                              {statusLabel(item.normalized_status ?? item.status)}
                              {domainOf(item) ? ' · ' + domainOf(item) : ''}
                              {kind === 'instance' && typeof item.plan_id === 'string'
                                ? ' · ' + planTitle(item.plan_id)
                                : ''}
                            </small>
                          </span>
                          <span className="hp-outline">Administrar</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link className="portal-collection-link" to={destination}>
                {`Ir a ${title}`} <ArrowRight size={16} />
              </Link>
            </section>
          ))}
      </div>
      {domainsOnly && connectionId && (offsets.length > 1 || typeof next === 'number') && (
        <nav className="portal-domain-pagination" aria-label="Páginas de dominios">
          <button
            className="button"
            type="button"
            disabled={services.isFetching || offsets.length === 1}
            onClick={() => setOffsets((previous) => previous.slice(0, -1))}
          >
            Anterior
          </button>
          <span>Página {offsets.length}</span>
          <button
            className="button"
            type="button"
            disabled={services.isFetching || typeof next !== 'number'}
            onClick={() => {
              if (typeof next === 'number') setOffsets((previous) => [...previous, next]);
            }}
          >
            Siguiente
          </button>
        </nav>
      )}
    </div>
  );
}
