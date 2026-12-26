import { useParams } from '@tanstack/react-router';
import { useConnectionId } from '../../app/connection';
import { accessDenied, useServer } from '../../api/queries';
import { planName, productNames, serverState } from '../../domain/labels';
import { Failure, Loading, Page, State } from '../../ui/components';

export function ServerPage() {
  const { serverId } = useParams({ from: '/servidor/$serverId' });
  const server = useServer(useConnectionId(), serverId);
  const denied = accessDenied(server.error);
  const item = denied ? undefined : server.data;

  return (
    <Page
      title={item?.name ?? 'Servidor'}
      action={
        item?.url && (
          <a className="button button-primary" href={item.url} target="_blank" rel="noreferrer">
            Abrir {productNames[item.product]}
          </a>
        )
      }
    >
      {server.isPending && <Loading label="Consultando el servidor…" />}
      {server.isError && (
        <Failure
          message="No se pudo consultar el servidor."
          staleSince={item ? server.dataUpdatedAt : undefined}
          onRetry={() => void server.refetch()}
        />
      )}
      {item && (
        <div className="card">
          <dl className="facts">
            <div>
              <dt>Estado</dt>
              <dd>
                <State label={serverState(item.status)[0]} tone={serverState(item.status)[1]} />
              </dd>
            </div>
            <div>
              <dt>Producto</dt>
              <dd>{productNames[item.product]}</dd>
            </div>
            <div>
              <dt>Plan</dt>
              <dd>{planName(item.plan)}</dd>
            </div>
            <div>
              <dt>Direcciones IP</dt>
              <dd>{item.addresses.join(', ') || '—'}</dd>
            </div>
          </dl>
        </div>
      )}
    </Page>
  );
}
