import type { Product, Server } from '@iacoc/contracts';

export const productNames: Record<Product, string> = {
  kvm: 'VPS KVM',
  nextcloud: 'Nextcloud',
  n8n: 'n8n',
  hermes: 'Hermes Agent',
  openclaw: 'OpenClaw',
};

export type Tone = 'ok' | 'busy' | 'off' | 'bad';

const states: Record<string, [string, Tone]> = {
  ready: ['En ejecución', 'ok'],
  running: ['En ejecución', 'ok'],
  stopped: ['Apagado', 'off'],
  queued: ['En cola', 'busy'],
  planned: ['En preparación', 'busy'],
  provisioning: ['Creando', 'busy'],
  starting: ['Encendiendo', 'busy'],
  stopping: ['Apagando', 'busy'],
  rebooting: ['Reiniciando', 'busy'],
  reinstalling: ['Reinstalando', 'busy'],
  deleting: ['Eliminando', 'busy'],
  failed: ['Con error', 'bad'],
  uncertain: ['Estado sin confirmar', 'bad'],
};

export function serverState(status: string): [string, Tone] {
  return states[status] ?? ['Sin datos', 'off'];
}

export function planName(plan: string | null): string {
  const match = /^kvm-(\d+)$/i.exec(plan ?? '');
  return match ? `KVM ${match[1]}` : 'Plan no publicado';
}

export type Section = 'vps' | 'applications' | 'agents';

export const sectionProducts: Record<Section, readonly Product[]> = {
  vps: ['kvm', 'nextcloud', 'n8n', 'hermes', 'openclaw'],
  applications: ['nextcloud', 'n8n'],
  agents: ['hermes', 'openclaw'],
};

export function inSection(servers: Server[], section: Section): Server[] {
  return servers.filter((server) => sectionProducts[section].includes(server.product));
}
