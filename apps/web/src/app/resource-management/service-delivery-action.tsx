import { ApiError, apiClient } from '@iacoc/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSession } from '../query';

export function ServiceDeliveryAction({
  connectionId,
  serviceId,
  status,
  credentialsAvailable,
  administrator,
}: {
  connectionId: string;
  serviceId: string;
  status: string;
  credentialsAvailable: boolean | undefined;
  administrator: boolean;
}) {
  const session = useSession();
  const csrfToken = session.data?.csrfToken;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [notice, setNotice] = useState('');

  if (status !== 'awaiting_customer' || credentialsAvailable !== false) return null;

  async function deliver() {
    if (!administrator || !csrfToken || busy || accepted) return;
    if (
      !window.confirm(
        '¿Registrar la entrega de esta aplicación al propietario? IACP indica que no hay credenciales de cliente pendientes de reclamar. Esta acción no revela ni recupera credenciales.',
      )
    )
      return;
    setBusy(true);
    setNotice('');
    try {
      const response = await apiClient.deliverService(connectionId, serviceId, csrfToken);
      setAccepted(true);
      setNotice(
        response.status === 202
          ? 'IACP aceptó la entrega. La solicitud no confirma por sí sola que el servicio ya esté entregado.'
          : 'IACP respondió a la solicitud. Actualiza el estado publicado antes de considerar la entrega completada.',
      );
      await queryClient.invalidateQueries({
        queryKey: ['service-detail', connectionId, serviceId],
      });
      await queryClient.invalidateQueries({
        queryKey: ['service-provisioning', connectionId, serviceId],
      });
      await queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
    } catch (cause) {
      if (!(cause instanceof ApiError) || cause.status >= 500) {
        setAccepted(true);
        setNotice(
          'La respuesta quedó incierta. No se repetirá automáticamente; actualiza el estado en IACP antes de solicitar otra entrega.',
        );
      } else {
        setNotice('IACP rechazó la entrega (' + cause.code + ').');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="detail-section service-owner-operations"
      aria-label="Entrega de la aplicación"
    >
      <div className="detail-section-heading">
        <span className="eyebrow">ENTREGA DEL SERVICIO</span>
        <strong>Completar entrega al propietario</strong>
      </div>
      <p className="muted-copy">
        IACP publica que no hay credenciales de cliente pendientes. La entrega no muestra ni
        recupera credenciales y solo se confirma cuando el estado del servicio cambie en IACP.
      </p>
      <button
        className="button button-primary"
        type="button"
        disabled={!administrator || !csrfToken || busy || accepted}
        onClick={() => void deliver()}
      >
        {busy ? 'Enviando a IACP…' : accepted ? 'Solicitud enviada' : 'Confirmar entrega'}
      </button>
      {!administrator && <p className="muted-copy">Se requiere el rol Administrador.</p>}
      {notice && <p role="status">{notice}</p>}
      {accepted && (
        <button
          className="button button-small"
          type="button"
          onClick={() => {
            void queryClient.invalidateQueries({
              queryKey: ['service-detail', connectionId, serviceId],
            });
            void queryClient.invalidateQueries({
              queryKey: ['service-provisioning', connectionId, serviceId],
            });
            void queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
          }}
        >
          Actualizar estado publicado
        </button>
      )}
    </section>
  );
}
