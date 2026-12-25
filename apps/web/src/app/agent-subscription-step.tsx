import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, ApiError } from '@iacoc/api-client';

/** Autorización de la suscripción del agente: código temporal y paso final. */
export function AgentSubscriptionStep({
  connectionId,
  serviceId,
  csrf,
}: {
  connectionId: string;
  serviceId: string;
  csrf: string;
}) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const challenge = useQuery({
    queryKey: ['agent-subscription', connectionId, serviceId],
    queryFn: () => apiClient.getAgentSubscription(connectionId, serviceId),
    refetchInterval: 5000,
    gcTime: 0,
  });
  const item = challenge.data?.item;
  if (!item || item.status === 'none') return null;
  const authorized = item.status === 'authorized';

  async function restart() {
    setBusy(true);
    setError(null);
    try {
      await apiClient.restartAgentSubscription(connectionId, serviceId, csrf);
      await Promise.all(
        ['agent-subscription', 'service-provisioning'].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, connectionId, serviceId] }),
        ),
      );
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se aceptó la solicitud.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form-wide" role="region" aria-label="Autorización de la cuenta">
      {authorized ? (
        <p role="status">Cuenta autorizada. Completa la conexión para continuar.</p>
      ) : item.user_code && item.verification_uri ? (
        <p>
          Abre{' '}
          <a href={item.verification_uri} target="_blank" rel="noreferrer">
            la página de autorización
          </a>{' '}
          e introduce el código <strong>{item.user_code}</strong>.
        </p>
      ) : (
        <p role="status">El código ya no está disponible.</p>
      )}
      <button type="button" className="button button-small" disabled={busy} onClick={restart}>
        {authorized ? 'Completar conexión' : 'Generar un código nuevo'}
      </button>
      {error ? <p role="alert">{error}</p> : null}
    </div>
  );
}
