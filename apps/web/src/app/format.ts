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
  if (typeof value !== 'string' || !value) return 'No disponible';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : operationalDate.format(date);
}

export function statusLabel(value: unknown): string {
  // Docker publica `running(5)`: el número de contenedores no forma parte del estado.
  const status = String(value ?? 'unknown')
    .toLowerCase()
    .replace(/\s*\(\d+\)$/, '');
  const labels: Record<string, string> = {
    ready: 'Funcionando',
    configured: 'Configurada',
    not_reported: 'Sin datos',
    recovery_required: 'Requiere recuperación',
    guest_install_public: 'Publicando el agente',
    waiting_subscription: 'Esperando autorización',
    action_required: 'Requiere una acción',
    authorization: 'Esperando autorización',
    provider_pending: 'Sin proveedor conectado',
    'verified at installation': 'Verificada al instalar',
    verified_at_installation: 'Verificada al instalar',
    not_configured: 'Sin configurar',
    configuration_pending: 'Configuración pendiente',
    stopped: 'Apagada',
    starting: 'Iniciando',
    stopping: 'Apagando',
    rebooting: 'Reiniciando',
    running: 'En ejecución',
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
    accepted: 'Aceptada',
    rejected: 'Rechazada',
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
    valid: 'Válido',
    invalid: 'No válido',
    expired: 'Vencido',
    retired: 'Retirado',
    quarantined: 'DNS en cuarentena',
    removed: 'Retirado',
    retained: 'IP retenida',
    released: 'IP liberada',
    withdraw_pending: 'Retirada DNS pendiente',
    service_dns_withdraw_pending: 'Retirada DNS pendiente de reconciliación',
    delivered: 'Entregada',
    staging_verified: 'TLS de staging verificado',
    'staging verified': 'TLS de staging verificado',
    tls_verified: 'TLS verificado',
    dns_verified: 'DNS verificado',
    pending_verification: 'Pendiente de verificación',
    pending_publication: 'Pendiente de publicación',
    verify_publication: 'Verificación de publicación pendiente',
    inspect_guest_and_report: 'Revisión del invitado pendiente',
    verified: 'Verificado',
    published: 'Publicado',
    awaiting_customer: 'Pendiente de autorización',
    installing: 'Instalando',
    self_managed: 'Autoadministrada',
    managed: 'Administrada',
    uncertain: 'Incierta',
    stale: 'Obsoleta',
    unknown: 'Desconocida',
    instance_protected: 'Instancia protegida',
    idle: 'Disponible',
    healthy: 'Saludable',
  };
  return (
    labels[status] ?? status.replace(/[_-]+/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
  );
}

/** The provisioning projection's public state can differ from a failed worker attempt. */
export function serviceProvisioningState(item?: Record<string, unknown>): string {
  const recovery = item?.recovery as Record<string, unknown> | undefined;
  const state = String(item?.state ?? item?.status ?? 'unknown').toLowerCase();
  return recovery?.automatic_retry_scheduled === true &&
    ['failed', 'uncertain', 'blocked'].includes(state)
    ? 'recovering'
    : state;
}

export function serviceProvisioningInterval(item?: Record<string, unknown>): number | false {
  const recovery = item?.recovery as Record<string, unknown> | undefined;
  const state = serviceProvisioningState(item);
  if (
    [
      'completed',
      'succeeded',
      'success',
      'ready',
      'delivered',
      'failed',
      'uncertain',
      'cancelled',
    ].includes(state)
  )
    return false;
  if (
    recovery?.automatic_retry_scheduled === true &&
    typeof recovery.next_attempt_at === 'string'
  ) {
    const delay = Date.parse(recovery.next_attempt_at) - Date.now();
    if (Number.isFinite(delay)) return Math.max(5000, Math.min(30000, delay));
  }
  return [
    'waiting_subscription',
    'waiting_api_key',
    'external_dependency_review',
    'recovery_required',
  ].includes(state)
    ? 15000
    : 5000;
}
