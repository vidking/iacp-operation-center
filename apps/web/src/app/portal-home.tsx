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

function greeting(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return '¡Buenos días!';
  return hour >= 12 && hour < 19 ? '¡Buenas tardes!' : '¡Buenas noches!';
}

export function PortalHome() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [selected, setSelected] = useState('');
  const [tab, setTab] = useState('VPS');
  const sources = (connections.isError ? [] : (connections.data ?? [])).filter(
    (item) => item.active,
  );
  const connection = sources.find((item) => item.id === selected) ?? sources[0];
  const connectionId = connection?.id ?? null;
  const instances = useInstances(connectionId, true, { limit: 100 });
  const services = useServiceInstances(connectionId, true, 0);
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
          <h1>{greeting()}</h1>
        </div>
      </section>
      {sources.length > 1 && (
        <label className="portal-source">
          Conexión
          <select
            value={connection?.id ?? ''}
            onChange={(event) => {
              setSelected(event.target.value);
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
      {connectionId && (instances.isLoading || services.isLoading) && (
        <LoadingState label="Consultando tus recursos…" />
      )}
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
      <div className="hp-home-list">
        {groups
          .filter(({ title }) => title === tab)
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
    </div>
  );
}
