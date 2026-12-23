/** Única evaluación de si se puede abrir una consola; la comparten todos los accesos. */
export function consoleUnavailableReason({
  connectionAllowed,
  csrf,
  contract,
  lifecycleStatus,
  power,
}: {
  connectionAllowed: boolean;
  csrf?: string;
  contract: { isPending: boolean; isError: boolean; data?: { document?: unknown } };
  lifecycleStatus: unknown;
  power: {
    isPending: boolean;
    isError: boolean;
    data?: { item: { power_state?: unknown } };
  };
}): string | undefined {
  if (!connectionAllowed)
    return 'La conexión activa no permite operar este recurso desde el portal.';
  if (!csrf) return 'Tu usuario puede consultar el VPS, pero no tiene permiso para abrir consolas.';
  if (contract.isPending) return 'Consultando las operaciones publicadas por IACP.';
  if (contract.isError) return 'No se pudo verificar el contrato publicado por IACP.';
  const paths = (contract.data?.document as { paths?: Record<string, Record<string, unknown>> })
    ?.paths;
  if (!paths?.['/v1/instances/{instance_id}/console-sessions']?.post)
    return 'IACP no publica sesiones de consola compatibles para esta conexión.';
  if (!['ready', 'stopped'].includes(String(lifecycleStatus ?? '').toLowerCase()))
    return 'IACP todavía no confirma que el VPS esté listo para abrir una consola.';
  if (power.isPending) return 'Consultando el estado de energía publicado por IACP.';
  if (power.isError) return 'No se pudo verificar el estado del VPS.';
  if (power.data?.item.power_state !== 'running')
    return 'Enciende el VPS antes de abrir la consola web.';
  return undefined;
}
