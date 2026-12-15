import { ArrowRight, Boxes, Globe, Plus, Server, Sparkles } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { LoginRequired, LoadingState } from './components';
import { statusLabel } from './format';
import { advancedNavigation } from './navigation';
import { ProductLogo } from './provisioning/catalog-components';
import { remoteText } from './provisioning/model';
import { useConnections, useInstances, useServiceInstances, useSession } from './query';

function domainOf(item: Record<string, unknown>) {
  const publication = item.publication as Record<string, unknown> | undefined;
  return typeof publication?.fqdn === 'string' ? publication.fqdn : undefined;
}

export function PortalHome({ domainsOnly = false }: { domainsOnly?: boolean } = {}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [selected, setSelected] = useState('');
  const [offsets, setOffsets] = useState([0]);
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
  const groups = domainsOnly
    ? [
        {
          title: 'Dominios publicados',
          icon: Globe,
          items: apps.filter(domainOf),
          kind: 'service',
          destination: '/app/applications',
          failed: services.isError,
        },
      ]
    : [
        {
          title: 'Mis servidores',
          icon: Server,
          items: servers,
          kind: 'instance',
          destination: '/app/instances',
          failed: instances.isError,
        },
        {
          title: 'Mis aplicaciones',
          icon: Boxes,
          items: apps.filter((item) => !isAgent(item)),
          kind: 'service',
          destination: '/app/applications',
          failed: services.isError,
        },
        {
          title: 'Mis agentes IA',
          icon: Sparkles,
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
          <h1>{domainsOnly ? 'Dominios' : 'Tu espacio cloud'}</h1>
          <p>
            {domainsOnly
              ? 'Abre la configuración DNS y TLS de tus aplicaciones.'
              : 'Administra tus servidores, aplicaciones y agentes en un solo lugar.'}
          </p>
        </div>
        {!domainsOnly && (
          <Link className="portal-primary" to="/app/marketplace">
            <Plus size={18} /> Explorar Marketplace
          </Link>
        )}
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
                ? 'Conecta una fuente IACP para consultar tus recursos.'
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
      <div className="portal-home-grid">
        {groups.map(({ title, icon: Icon, items, kind, destination, failed }) => (
          <section key={title} className="portal-collection">
            <header>
              <span className="portal-collection-icon">
                <Icon size={23} />
              </span>
              <h2>{title}</h2>
            </header>
            {failed ? (
              <p role="alert">No se pudo cargar este inventario.</p>
            ) : items.length === 0 ? (
              <p>
                {connectionId ? 'Sin recursos publicados.' : 'Conecta IACP para ver tus recursos.'}
              </p>
            ) : (
              <ul>
                {items.slice(0, domainsOnly ? 100 : 4).map((item) => {
                  const id = kind === 'instance' ? item.instance_id : item.service_id;
                  if (typeof id !== 'string' || !connectionId) return null;
                  const label = domainsOnly
                    ? domainOf(item)
                    : remoteText(
                        item,
                        ['name', 'hostname'],
                        kind === 'instance' ? 'Servidor' : 'Aplicación',
                      );
                  return (
                    <li key={id}>
                      <Link
                        to="/app/resources/$kind/$resourceId"
                        params={{ kind, resourceId: id }}
                        search={{
                          connection: connectionId,
                          section: domainsOnly ? 'Domains & TLS' : 'Overview',
                        }}
                      >
                        <ProductLogo
                          productId={String(item.application_id ?? 'kvm')}
                          label={String(label)}
                        />
                        <span>
                          <strong>{label}</strong>
                          <small>
                            {statusLabel(item.normalized_status ?? item.status)}
                            {!domainsOnly && domainOf(item) ? ' · ' + domainOf(item) : ''}
                            {!domainsOnly && kind === 'instance' && typeof item.plan_id === 'string'
                              ? ' · ' + item.plan_id
                              : ''}
                          </small>
                        </span>
                        <ArrowRight size={17} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <Link className="portal-collection-link" to={destination}>
              Ver inventario <ArrowRight size={16} />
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

export function AdvancedWorkspace() {
  const session = useSession();
  if (session.isPending) return <LoadingState label="Verificando sesión…" />;
  if (!session.data?.authenticated) return <LoginRequired />;
  return (
    <div className="portal-home">
      <header className="portal-welcome">
        <h1>Administración avanzada</h1>
      </header>
      <div className="portal-admin-grid">
        <Link to="/app/advanced/overview">
          Centro de mando <ArrowRight size={17} />
        </Link>
        {advancedNavigation.slice(1).map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to as never}>
            <Icon size={19} />
            {label}
            <ArrowRight size={17} />
          </Link>
        ))}
      </div>
    </div>
  );
}
