import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Bot,
  AlertTriangle,
  AppWindow,
  Boxes,
  Cpu,
  CodeXml,
  ClipboardCheck,
  FlaskConical,
  LayoutDashboard,
  LayoutGrid,
  PlugZap,
  Radio,
  Settings2,
  Users,
  Workflow,
  Globe,
  Wrench,
} from 'lucide-react';

export type NavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  section:
    'Cloud Platform' | 'Operations Center' | 'Integration & Certification' | 'Administration';
};

export const navigationItems: NavigationItem[] = [
  { label: 'Dashboard', to: '/app/overview', icon: LayoutDashboard, section: 'Cloud Platform' },
  { label: 'Instances', to: '/app/instances', icon: Boxes, section: 'Cloud Platform' },
  { label: 'Provisioning', to: '/app/provisioning', icon: Workflow, section: 'Cloud Platform' },
  {
    label: 'Cloud Marketplace',
    to: '/app/marketplace',
    icon: LayoutGrid,
    section: 'Cloud Platform',
  },
  { label: 'Applications', to: '/app/applications', icon: AppWindow, section: 'Cloud Platform' },
  { label: 'AI Agents', to: '/app/agents', icon: Bot, section: 'Cloud Platform' },
  {
    label: 'CRM Simulator',
    to: '/app/crm-simulator',
    icon: FlaskConical,
    section: 'Integration & Certification',
  },
  { label: 'Workers', to: '/app/workers', icon: Cpu, section: 'Operations Center' },
  { label: 'Operations', to: '/app/operations', icon: Activity, section: 'Operations Center' },
  {
    label: 'Test Campaigns',
    to: '/app/test-campaigns',
    icon: ClipboardCheck,
    section: 'Integration & Certification',
  },
  { label: 'Events', to: '/app/events', icon: Radio, section: 'Operations Center' },
  {
    label: 'Incidents & Recovery',
    to: '/app/incidents',
    icon: AlertTriangle,
    section: 'Operations Center',
  },
  { label: 'Connectors', to: '/app/connectors', icon: PlugZap, section: 'Administration' },
  { label: 'Users & Access', to: '/app/users', icon: Users, section: 'Administration' },
  {
    label: 'API Explorer',
    to: '/app/api-explorer',
    icon: CodeXml,
    section: 'Integration & Certification',
  },
  { label: 'Settings', to: '/app/settings', icon: Settings2, section: 'Administration' },
];

export const portalNavigation = [
  { label: 'Inicio', to: '/app/overview', icon: LayoutDashboard },
  { label: 'VPS', to: '/app/instances', icon: Boxes },
  { label: 'Aplicaciones', to: '/app/applications', icon: AppWindow },
  { label: 'Agentes IA', to: '/app/agents', icon: Bot },
  { label: 'Dominios', to: '/app/domains', icon: Globe },
  { label: 'Marketplace', to: '/app/marketplace', icon: LayoutGrid },
] as const;

export const advancedNavigation = [
  { label: 'Administración avanzada', to: '/app/advanced', icon: Wrench },
  ...navigationItems.filter(({ section }) => section !== 'Cloud Platform'),
] as const;
