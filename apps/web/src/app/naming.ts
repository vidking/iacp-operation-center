/** Nombres canónicos visibles: el portal no muestra los nombres internos de las instancias. */
type Item = Record<string, unknown> | undefined;

/** `srv<VMID>`, como los servidores de hPanel; antes de tener VMID, el inicio del identificador. */
export function serverName(item: Item, instanceId?: string): string {
  if (typeof item?.vmid === 'number' && item.vmid > 0) return `srv${item.vmid}`;
  const id = String(item?.instance_id ?? instanceId ?? '');
  return id ? `srv-${id.slice(0, 8)}` : 'VPS';
}

export function planTitle(planId: unknown): string {
  const id = String(planId ?? '');
  const match = /^kvm-(\d+)$/i.exec(id);
  return match ? `KVM ${match[1]}` : id || 'Plan sin asignar';
}

const products: Record<string, string> = {
  kvm: 'VPS',
  n8n: 'n8n',
  nextcloud: 'Nextcloud',
  hermes: 'Hermes Agent',
  'hermes-agent': 'Hermes Agent',
  openclaw: 'OpenClaw',
};

export function productName(applicationId: unknown): string {
  const id = String(applicationId ?? '').toLowerCase();
  return products[id] ?? (id || 'Aplicación');
}

const networks: Record<string, string> = {
  prod_static: 'IP pública fija',
  lab_dhcp: 'IP automática de laboratorio',
};

/** El contrato no publica un nombre de cliente para los perfiles de red. */
export function networkTitle(profile: Record<string, unknown>): string {
  const id = String(profile.profile_id ?? '');
  return networks[id] ?? String(profile.label ?? id);
}
