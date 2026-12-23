import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, RefreshCw, Trash2 } from 'lucide-react';
import { apiClient, ApiError } from '@iacoc/api-client';
import { formatRemoteDate } from '../format';

type Route = {
  route_id: string;
  service: string;
  port: number;
  domain: string;
  https: boolean;
  status: string;
  error: string | null;
  url: string | null;
  certificate: { issuer?: string | null; valid_until?: string | null; served_now?: boolean } | null;
  records?: { type: string; name: string; value: string; ttl: number }[];
};

export type RouteScope = {
  connectionId: string;
  resourceId: string;
  target: 'service' | 'instance';
  csrf: string;
};

const states: Record<string, string> = {
  pending_dns: 'Pendiente de DNS',
  publishing: 'Publicando',
  published: 'Publicado',
  failed: 'Falló',
};

const problems: Record<string, string> = {
  DOCKER_ROUTE_CONTRACT_UNAVAILABLE: 'Este servidor todavía no permite publicar dominios.',
  DOCKER_ROUTE_DNS_DISABLED: 'La publicación de dominios no está habilitada.',
  DOCKER_ROUTE_SERVICE_UNKNOWN: 'El servicio no existe en el archivo implementado.',
  DOCKER_ROUTE_EDGE_UNAVAILABLE:
    'Otra aplicación de este VPS ocupa los puertos 80 y 443, así que no se puede publicar.',
  DOCKER_ROUTE_LIMIT: 'Se alcanzó el máximo de dominios de este VPS.',
  DOCKER_ROUTE_DOMAIN_TAKEN: 'Ese nombre ya está en uso.',
  DOCKER_ROUTE_DOMAIN_INVALID: 'El dominio no es válido.',
  DOCKER_ROUTE_REQUIRES_PUBLIC_ADDRESS: 'El VPS necesita una IP pública para publicar dominios.',
  GUEST_OPERATION_ACTIVE: 'Hay otra operación en curso. Espera a que termine.',
  GUEST_OPERATION_OUT_OF_SCOPE: 'La administración de Docker no está autorizada en este servicio.',
};

const problem = (cause: unknown) =>
  cause instanceof ApiError
    ? (problems[cause.code] ??
      (cause.status < 500
        ? 'No se aceptó la solicitud. Revisa los datos y el estado del VPS.'
        : 'Respuesta incierta. Actualiza la lista antes de repetir.'))
    : 'Respuesta incierta. Actualiza la lista antes de repetir.';

export function DockerRoutes({
  project,
  services,
  scope,
  enabled,
}: {
  project: string;
  services: string[];
  scope: RouteScope;
  enabled: boolean;
}) {
  const [routes, setRoutes] = useState<Route[]>();
  const [limit, setLimit] = useState<number>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [service, setService] = useState('');
  const [port, setPort] = useState('80');
  const [kind, setKind] = useState<'managed' | 'subdomain' | 'domain'>('managed');
  const [name, setName] = useState('');
  const [https, setHttps] = useState(true);
  const intent = useRef<{ body: string; key: string }>(undefined);
  const { connectionId, resourceId, target, csrf } = scope;

  const call = useCallback(
    async <T,>(input: Record<string, unknown>, key?: string) =>
      (
        await apiClient.dockerProjectRoutes<T>(
          connectionId,
          resourceId,
          target,
          { ...input, project },
          csrf,
          key,
        )
      ).item,
    [connectionId, resourceId, target, csrf, project],
  );

  const load = useCallback(async () => {
    try {
      const listing = await call<{ routes: Route[]; max_routes: number }>({ action: 'list' });
      setRoutes(listing.routes);
      setLimit(listing.max_routes);
    } catch (cause) {
      setNotice(problem(cause));
    }
  }, [call]);

  useEffect(() => {
    void load();
  }, [load]);
  const moving = routes?.some((route) => route.status === 'publishing');
  useEffect(() => {
    if (!moving) return;
    const timer = window.setInterval(() => void load(), 5000);
    return () => window.clearInterval(timer);
  }, [moving, load]);

  /** Una misma intención conserva su clave hasta que el servidor responda. */
  async function mutate(input: Record<string, unknown>, done: string) {
    const body = JSON.stringify(input);
    if (intent.current?.body !== body) intent.current = { body, key: crypto.randomUUID() };
    setBusy(true);
    setNotice('');
    try {
      await call(input, intent.current.key);
      intent.current = undefined;
      setNotice(done);
      await load();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) intent.current = undefined;
      setNotice(problem(cause));
    } finally {
      setBusy(false);
    }
  }

  async function check(route: Route) {
    setBusy(true);
    try {
      const current = await call<Route>({ action: 'check', route: route.route_id });
      setRoutes((list) => list?.map((r) => (r.route_id === route.route_id ? current : r)));
    } catch (cause) {
      setNotice(problem(cause));
    } finally {
      setBusy(false);
    }
  }

  const chosen = service || services[0] || '';
  const portNumber = Number(port);
  const valid =
    Boolean(chosen) &&
    Number.isInteger(portNumber) &&
    portNumber > 0 &&
    portNumber < 65536 &&
    (kind === 'managed' || name.trim().length > 0);

  return (
    <section className="docker-routes" aria-label="Dominios del proyecto">
      <form
        className="hp-route-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid) return;
          void mutate(
            {
              action: 'create',
              service: chosen,
              port: portNumber,
              https,
              ...(kind === 'subdomain' ? { subdomain: name.trim().toLowerCase() } : {}),
              ...(kind === 'domain' ? { domain: name.trim().toLowerCase() } : {}),
            },
            kind === 'domain'
              ? 'Dominio registrado. Crea los registros DNS y pulsa Publicar.'
              : 'Publicación solicitada.',
          );
        }}
      >
        <label>
          Servicio
          <select value={chosen} onChange={(event) => setService(event.target.value)}>
            {services.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Puerto del contenedor
          <input
            type="number"
            min={1}
            max={65535}
            value={port}
            onChange={(event) => setPort(event.target.value)}
          />
        </label>
        <label>
          Dirección
          <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
            <option value="managed">Automática</option>
            <option value="subdomain">Subdominio propio</option>
            <option value="domain">Mi dominio</option>
          </select>
        </label>
        {kind !== 'managed' && (
          <label>
            {kind === 'domain' ? 'Dominio' : 'Subdominio'}
            <input
              value={name}
              placeholder={kind === 'domain' ? 'app.midominio.com' : 'mi-app'}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        )}
        <label className="hp-route-check">
          <input
            type="checkbox"
            checked={https}
            onChange={(event) => setHttps(event.target.checked)}
          />
          HTTPS
        </label>
        <button type="submit" className="hp-deploy-button" disabled={!enabled || busy || !valid}>
          Añadir dominio
        </button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {routes === undefined ? (
        !notice && <p role="status">Consultando los dominios…</p>
      ) : routes.length === 0 ? (
        <div className="hp-empty">
          <Globe size={40} strokeWidth={1} aria-hidden="true" />
          <p>Este proyecto todavía no tiene dominios.</p>
        </div>
      ) : (
        <ul className="hp-rows">
          {routes.map((route) => (
            <li key={route.route_id} aria-label={route.domain}>
              <span className="hp-row-icon">
                <Globe size={18} aria-hidden="true" />
              </span>
              <span className="hp-row-text">
                <strong>
                  {route.domain}{' '}
                  <span className="hp-pill">{states[route.status] ?? route.status}</span>
                </strong>
                <small>
                  {route.service}:{route.port}
                  {route.certificate?.valid_until
                    ? ` · certificado hasta ${formatRemoteDate(route.certificate.valid_until)}`
                    : ''}
                  {route.certificate?.served_now === false ? ' · certificado no verificado' : ''}
                  {route.error ? ` · ${problems[route.error] ?? 'La publicación falló.'}` : ''}
                </small>
                {route.status !== 'published' &&
                  route.records?.map((record) => (
                    <code key={record.type}>
                      {record.type} {record.name} → {record.value}
                    </code>
                  ))}
              </span>
              <span className="hp-row-actions">
                {route.url?.startsWith(route.https ? 'https://' : 'http://') && (
                  <a className="hp-outline" href={route.url} target="_blank" rel="noreferrer">
                    Abrir <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
                {(route.status === 'pending_dns' || route.status === 'failed') && (
                  <button
                    type="button"
                    className="hp-outline"
                    disabled={!enabled || busy}
                    onClick={() =>
                      void mutate(
                        { action: 'publish', route: route.route_id },
                        'Publicación solicitada.',
                      )
                    }
                  >
                    Publicar
                  </button>
                )}
                <button
                  type="button"
                  className="hp-icon-button"
                  aria-label={`Comprobar ${route.domain}`}
                  disabled={busy}
                  onClick={() => void check(route)}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="hp-icon-button hp-icon-danger"
                  aria-label={`Retirar ${route.domain}`}
                  disabled={!enabled || busy}
                  onClick={() => {
                    if (window.confirm(`¿Retirar ${route.domain}? Dejará de ser accesible.`))
                      void mutate(
                        { action: 'remove', route: route.route_id },
                        'Retirada solicitada.',
                      );
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {limit !== undefined && <small>Hasta {limit} dominios por VPS.</small>}
    </section>
  );
}
