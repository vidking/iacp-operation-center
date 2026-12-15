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
    starting: 'Iniciando',
    stopping: 'Apagando',
    rebooting: 'Reiniciando',
    running: 'Ejecutando',
    provisioning: 'Aprovisionando',
    bootstrapping: 'Configurando la aplicación',
    waiting_vm: 'Esperando la máquina virtual',
    recovering: 'En recuperación',
    recovery: 'En recuperación',
    pending: 'Pendiente',
    authentication_required: 'Autenticación pendiente',
    auth_required: 'Autenticación pendiente',
    oauth_login_required: 'Falta completar el inicio de sesión',
    deleting: 'Eliminando',
    deleted: 'Eliminada',
    queued: 'En cola',
    completed: 'Completada',
    succeeded: 'Completada',
    success: 'Completada',
    failed: 'Fallida',
    cancelled: 'Cancelada',
    canceled: 'Cancelada',
    partial: 'Parcial',
    partially_ready: 'Parcialmente disponible',
    degraded: 'Degradada',
    blocked: 'Bloqueada',
    service_guest_replay_limit: 'Recuperación detenida por límite de intentos',
    management_not_granted: 'Administración no concedida',
    service_not_managed: 'Servicio autoadministrado',
    not_supported: 'No compatible',
    not_applicable: 'No aplica',
    not_available: 'No disponible',
    unavailable: 'No disponible',
    dns_pending: 'DNS pendiente',
    tls_pending: 'Certificado TLS pendiente',
    issuing: 'Emitiendo certificado TLS',
    verified: 'Verificado',
    published: 'Publicado',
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
