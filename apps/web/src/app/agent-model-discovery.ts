import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';

type ModelList = { verified: boolean; models: string[]; recommended: string[] };
type LookupResult = { scope: object; data?: ModelList; error?: string };

export function useAgentModelDiscovery({
  connectionId,
  applicationId,
  provider,
  apiKey,
  baseUrl,
  csrf,
  enabled,
}: {
  connectionId: string | null;
  applicationId: string;
  provider: string;
  apiKey: string;
  baseUrl: string;
  csrf?: string;
  enabled: boolean;
}) {
  // The scope has no credential data. Changing any input retires its identity immediately.
  const scope = useMemo(
    () => ({
      enabled,
      provider,
      sessionAvailable: Boolean(csrf),
      applicationId,
      connectionId,
      configured: Boolean(apiKey),
      hasEndpoint: Boolean(baseUrl),
    }),
    [enabled, provider, applicationId, connectionId, apiKey, baseUrl, csrf],
  );
  const controller = useRef<AbortController | null>(null);
  const lastRequest = useRef<{ scope: object; at: number } | null>(null);
  const [result, setResult] = useState<LookupResult>();
  const [pending, setPending] = useState<object>();
  useEffect(() => () => controller.current?.abort(), [scope]);
  const current = result?.scope === scope ? result : undefined;
  const available = Boolean(
    enabled &&
    csrf &&
    connectionId &&
    provider &&
    apiKey.length > 0 &&
    (provider !== 'openai-compatible' || /^https:\/\/[^\s]+$/u.test(baseUrl)),
  );
  async function load() {
    if (!available || !connectionId || !csrf || pending === scope) return;
    const now = Date.now();
    if (lastRequest.current?.scope === scope && now - lastRequest.current.at < 1000) return;
    lastRequest.current = { scope, at: now };
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setResult(undefined);
    setPending(scope);
    try {
      const data = await apiClient.discoverProviderModels(
        {
          connectionId,
          applicationId,
          provider,
          apiKey,
          ...(provider === 'openai-compatible' ? { baseUrl } : {}),
        },
        csrf,
        active.signal,
      );
      if (!active.signal.aborted) setResult({ scope, data });
    } catch (cause) {
      if (active.signal.aborted) return;
      const code = cause instanceof ApiError ? cause.code : '';
      const error =
        code === 'PROVIDER_CREDENTIAL_REJECTED'
          ? 'El proveedor rechazó la clave o sus permisos.'
          : code === 'PROVIDER_RATE_LIMIT'
            ? 'El proveedor limitó las consultas. Intenta más tarde.'
            : code === 'PROVIDER_UNAVAILABLE'
              ? 'El proveedor no respondió. Verifica el servicio o vuelve a intentar más tarde.'
              : 'No se pudieron consultar los modelos. Revisa el proveedor o vuelve a intentar.';
      setResult({ scope, error });
    } finally {
      if (controller.current === active) setPending(undefined);
    }
  }
  return {
    data: current?.data,
    error: current?.error,
    available,
    pending: pending === scope,
    load,
  };
}
