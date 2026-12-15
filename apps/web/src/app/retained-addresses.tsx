import { useState } from 'react';
import { ApiError } from '@iacoc/api-client';
import { formatRemoteDate } from './format';
import { useRetainedAddresses } from './query';

export function RetainedAddresses({ connectionId }: { connectionId: string }) {
  const [open, setOpen] = useState(false);
  const retained = useRetainedAddresses(connectionId, open);
  const addresses = retained.isError ? undefined : retained.data?.items;
  return (
    <details
      className="resource-editor retained-addresses"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Direcciones pendientes de liberación</summary>
      {open && (
        <>
          <p>
            IACP publica las retenciones vigentes. La ausencia de un registro requiere contrastar la
            eliminación y la reserva del recurso de la campaña.
          </p>
          <button
            className="button button-small"
            type="button"
            disabled={retained.isFetching}
            onClick={() => void retained.refetch()}
          >
            Actualizar retenciones
          </button>
          {retained.isPending && <p role="status">Consultando retenciones…</p>}
          {retained.isError && (
            <p role="alert">
              {retained.error instanceof ApiError
                ? retained.error.code
                : 'IACP no devolvió evidencia de retenciones.'}
            </p>
          )}
          {addresses?.length === 0 && (
            <p>IACP no reporta direcciones retenidas para esta conexión.</p>
          )}
          {addresses && addresses.length > 0 && (
            <div className="resource-table-scroll">
              <table className="resource-table" aria-label="Retenciones de IP publicadas por IACP">
                <thead>
                  <tr>
                    <th>IP</th>
                    <th>Instancia</th>
                    <th>Dominios</th>
                    <th>Motivo</th>
                    <th>Próxima revisión</th>
                  </tr>
                </thead>
                <tbody>
                  {addresses.map((item) => (
                    <tr key={item.address}>
                      <td>{item.address}</td>
                      <td>
                        {item.name}
                        <br />
                        <small>{item.instance_id}</small>
                      </td>
                      <td>{item.domains.join(', ') || 'No publicado'}</td>
                      <td>
                        {item.reason}
                        {item.escalated ? ' · Escalada' : ''}
                      </td>
                      <td>{formatRemoteDate(item.next_check_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </details>
  );
}
