const operationalDate = new Intl.DateTimeFormat('es-CR', {
  timeZone: 'America/Costa_Rica',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatRemoteDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'No publicado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : operationalDate.format(date);
}

export function statusLabel(value: unknown): string {
  const status = String(value ?? 'unknown').toLowerCase();
  const labels: Record<string, string> = {
    ready: 'Lista',
    stopped: 'Apagada',
    running: 'Ejecutando',
    provisioning: 'Aprovisionando',
    pending: 'Pendiente',
    deleting: 'Eliminando',
    deleted: 'Eliminada',
    queued: 'En cola',
    completed: 'Completada',
    succeeded: 'Completada',
    success: 'Completada',
    failed: 'Fallida',
    cancelled: 'Cancelada',
    canceled: 'Cancelada',
    blocked: 'Bloqueada',
    awaiting_customer: 'Pendiente de autorización',
    installing: 'Instalando',
    self_managed: 'Autoadministrada',
    managed: 'Administrada',
    uncertain: 'Incierta',
    stale: 'Obsoleta',
    unknown: 'Desconocida',
    idle: 'Disponible',
    healthy: 'Saludable',
  };
  return (
    labels[status] ?? status.replace(/[_-]+/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
  );
}
