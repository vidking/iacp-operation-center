import { Link } from '@tanstack/react-router';
import { useConnectionId } from '../../app/connection';
import { accessDenied, useServers } from '../../api/queries';
import { inSection, planName, productNames, serverState, type Section } from '../../domain/labels';
import { Failure, Loading, Page, State } from '../../ui/components';

const titles: Record<Section, [string, string]> = {
  vps: ['VPS', 'Todavía no tienes servidores.'],
  applications: ['Aplicaciones', 'Todavía no tienes aplicaciones.'],
  agents: ['Agentes IA', 'Todavía no tienes agentes.'],
};

export function ServersPage({ section }: { section: Section }) {
  const servers = useServers(useConnectionId());
  const [title, empty] = titles[section];
  const denied = accessDenied(servers.error);
  const items = inSection((denied ? undefined : servers.data) ?? [], section);

  return (
    <Page title={title}>
      {servers.isPending && <Loading label="Consultando tus servidores…" />}
      {servers.isError && (
        <Failure
          message="No se pudo consultar el inventario."
          staleSince={denied || !servers.data ? undefined : servers.dataUpdatedAt}
          onRetry={() => void servers.refetch()}
        />
      )}
      {servers.isSuccess && items.length === 0 && <p className="notice">{empty}</p>}
      {items.length > 0 && (
        <div className="card table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Servidor</th>
                <th>Dirección IP</th>
                <th>Estado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {items.map((server) => (
                <tr key={server.id}>
                  <td>
                    <strong>{server.name}</strong>
                    <small>
                      {productNames[server.product]} · {planName(server.plan)}
                    </small>
                  </td>
                  <td>{server.addresses[0] ?? '—'}</td>
                  <td>
                    <State
                      label={serverState(server.status)[0]}
                      tone={serverState(server.status)[1]}
                    />
                  </td>
                  <td>
                    <Link
                      className="button"
                      to="/servidor/$serverId"
                      params={{ serverId: server.id }}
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
    </Page>
  );
}
