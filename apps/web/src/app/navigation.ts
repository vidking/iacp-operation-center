import {
  AppWindow,
  Bot,
  Boxes,
  CodeXml,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  PlugZap,
  Settings2,
  Users,
} from 'lucide-react';

export const portalNavigation = [
  { label: 'Inicio', to: '/app/overview', icon: LayoutDashboard },
  { label: 'VPS', to: '/app/instances', icon: Boxes },
  { label: 'Aplicaciones', to: '/app/applications', icon: AppWindow },
  { label: 'Agentes IA', to: '/app/agents', icon: Bot },
  { label: 'Dominios', to: '/app/domains', icon: Globe },
  { label: 'Marketplace', to: '/app/marketplace', icon: LayoutGrid },
] as const;

export const accountNavigation = [
  { label: 'Configuración', to: '/app/settings', icon: Settings2 },
  { label: 'Conexiones', to: '/app/connectors', icon: PlugZap },
  { label: 'Usuarios', to: '/app/users', icon: Users },
  { label: 'API', to: '/app/api-explorer', icon: CodeXml },
] as const;
