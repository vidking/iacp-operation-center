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
} from 'lucide-react';

export type NavigationItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  section: 'Overview' | 'Infrastructure' | 'Services' | 'Operations' | 'Administration';
};

export const navigationItems: NavigationItem[] = [
  { label: 'Dashboard', to: '/app/overview', icon: LayoutDashboard, section: 'Overview' },
  { label: 'Instances', to: '/app/instances', icon: Boxes, section: 'Infrastructure' },
  { label: 'Provisioning', to: '/app/provisioning', icon: Workflow, section: 'Infrastructure' },
  {
    label: 'Cloud Marketplace',
    to: '/app/marketplace',
    icon: LayoutGrid,
    section: 'Infrastructure',
  },
  { label: 'Applications', to: '/app/applications', icon: AppWindow, section: 'Services' },
  { label: 'AI Agents', to: '/app/agents', icon: Bot, section: 'Services' },
  { label: 'CRM Simulator', to: '/app/crm-simulator', icon: FlaskConical, section: 'Services' },
  { label: 'Workers', to: '/app/workers', icon: Cpu, section: 'Operations' },
  { label: 'Operations', to: '/app/operations', icon: Activity, section: 'Operations' },
  {
    label: 'Test Campaigns',
    to: '/app/test-campaigns',
    icon: ClipboardCheck,
    section: 'Operations',
  },
  { label: 'Events', to: '/app/events', icon: Radio, section: 'Operations' },
  {
    label: 'Incidents & Recovery',
    to: '/app/incidents',
    icon: AlertTriangle,
    section: 'Operations',
  },
  { label: 'Connectors', to: '/app/connectors', icon: PlugZap, section: 'Administration' },
  { label: 'Users & Access', to: '/app/users', icon: Users, section: 'Administration' },
  { label: 'API Explorer', to: '/app/api-explorer', icon: CodeXml, section: 'Administration' },
  { label: 'Settings', to: '/app/settings', icon: Settings2, section: 'Administration' },
];
