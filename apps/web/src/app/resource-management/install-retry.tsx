import { useState } from 'react';
import { apiClient } from '@iacoc/api-client';

/** El trabajo que la plataforma permite reintentar cuando una instalación se detuvo. */
export function retryableJob(trace: Record<string, unknown> | undefined): string | undefined {
  const actions = Array.isArray(trace?.available_actions) ? trace.available_actions : [];
  return (trace?.status === 'blocked' || trace?.status === 'failed') &&
    typeof trace.job_id === 'string' &&
    actions.some((item) => (item as Record<string, unknown> | null)?.id === 'retry')
    ? trace.job_id
    : undefined;
}

export function InstallRetry({
  connectionId,
  jobId,
  csrf,
  onRetried,
}: {
  connectionId: string;
  jobId: string;
  csrf?: string;
  onRetried: () => void;
}) {
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'failed'>('idle');
  const retry = async () => {
    if (!csrf || !window.confirm('¿Reintentar la instalación?')) return;
    setState('busy');
    try {
      await apiClient.retryServiceJob(connectionId, jobId, false, csrf);
      setState('sent');
      onRetried();
    } catch {
      setState('failed');
    }
  };
  return (
    <div className="portal-app-retry" role="alert">
      <span>
        {state === 'sent'
          ? 'Reintento solicitado.'
          : state === 'failed'
            ? 'No se pudo reintentar. Inténtalo de nuevo.'
            : 'La instalación no terminó.'}
      </span>
      {csrf && state !== 'sent' && (
        <button
          type="button"
          className="button button-small"
          disabled={state === 'busy'}
          onClick={() => void retry()}
        >
          Reintentar instalación
        </button>
      )}
    </div>
  );
}
