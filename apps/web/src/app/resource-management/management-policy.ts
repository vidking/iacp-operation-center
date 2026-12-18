export type ManagementPolicy = Record<string, unknown>;

/** A published capability may remain readable in the GUI while IACP temporarily gates actions. */
export function hasManagedCapability(
  policy: ManagementPolicy | undefined,
  capability: string,
  scope?: string,
): boolean {
  if (policy?.mode !== 'managed') return false;
  const capabilities = policy.capabilities;
  if (
    !capabilities ||
    typeof capabilities !== 'object' ||
    (capabilities as Record<string, unknown>)[capability] !== true
  )
    return false;
  if (!scope || !Array.isArray(policy.scope)) return true;
  return policy.scope.includes(scope);
}

/** Current action availability is deliberately stricter than capability visibility. */
export function hasAvailableManagedCapability(
  policy: ManagementPolicy | undefined,
  capability: string,
  scope?: string,
): boolean {
  return policy?.available === true && hasManagedCapability(policy, capability, scope);
}

export function managementUnavailableMessage(reason: unknown, mode?: unknown): string {
  if (mode === 'self_managed' || reason === 'SERVICE_NOT_MANAGED') {
    return 'Este servicio es autoadministrado. IACP conserva la información que publica, pero no administra su configuración interna.';
  }
  switch (reason) {
    case 'SERVICE_OPERATION_ACTIVE':
      return 'IACP está atendiendo otra operación para este servicio. Las secciones y lecturas publicadas permanecen visibles; las acciones de cambio se habilitan cuando termine.';
    case 'INSTANCE_NOT_RUNNING':
      return 'El VPS no está en ejecución según IACP. Las acciones que requieren un servidor encendido quedan pausadas hasta que su estado se actualice.';
    case 'SERVICE_MANAGEMENT_NOT_GRANTED':
      return 'IACP no concedió permisos de administración para este servicio.';
    case 'SERVICE_NOT_READY':
      return 'La instalación del servicio todavía no está lista para esta operación.';
    default:
      if (typeof reason === 'string' && reason.trim() && !/^[A-Z][A-Z0-9_]+$/.test(reason)) {
        return reason;
      }
      return 'IACP no permite esta operación en el estado actual del recurso.';
  }
}
