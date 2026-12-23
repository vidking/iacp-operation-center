import { resourceSections, type ResourceSection } from './app/resource-management/sections';
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from '@tanstack/react-router';
import { Outlet } from '@tanstack/react-router';
import { PortalHome, AdvancedWorkspace } from './app/portal-home';
import { AppShell } from './app/components';
const loadPages = () => import('./app/pages');
const loadProvisioning = () => import('./app/provisioning/route-page');

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: lazyRouteComponent(loadPages, 'HomeRedirect'),
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: lazyRouteComponent(loadPages, 'LoginPage'),
});
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/app',
  component: AppShell,
});

const overviewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'overview',
  component: PortalHome,
});
const advancedRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'advanced',
  component: AdvancedWorkspace,
});
const legacyOverviewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'advanced/overview',
  component: lazyRouteComponent(loadPages, 'HomeRedirect'),
});
const domainsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'domains',
  component: () => <PortalHome domainsOnly />,
});
const instancesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'instances',
  component: lazyRouteComponent(loadPages, 'InstancesPage'),
});

const resourceRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'resources/$kind/$resourceId',
  validateSearch: (search: Record<string, unknown>) => ({
    connection: typeof search.connection === 'string' ? search.connection : '',
    ...(typeof search.service === 'string' ? { service: search.service } : {}),
    ...(typeof search.dockerProject === 'string' &&
    /^[a-z0-9][a-z0-9_-]{0,62}$/.test(search.dockerProject)
      ? { dockerProject: search.dockerProject }
      : {}),
    section:
      resourceSections.find((section) => section === search.section) ??
      ('Overview' as ResourceSection),
  }),
  component: lazyRouteComponent(
    () => import('./app/resource-management/page'),
    'ResourceManagementPage',
  ),
});

const consoleRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'console/$instanceId',
  validateSearch: (search: Record<string, unknown>) => ({
    connection: typeof search.connection === 'string' ? search.connection : '',
    ...(typeof search.container === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(search.container)
      ? { container: search.container }
      : {}),
  }),
  component: lazyRouteComponent(
    () => import('./app/resource-management/console-page'),
    'ConsolePage',
  ),
});

const provisioningRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'provisioning',
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search.connection === 'string' ? { connection: search.connection } : {}),
    product: typeof search.product === 'string' ? search.product : undefined,
    source:
      search.source === 'marketplace' ||
      search.source === 'instances' ||
      search.source === 'applications' ||
      search.source === 'agents' ||
      search.source === 'crm'
        ? search.source
        : ('provisioning' as const),
    mode: search.mode === 'technical' ? ('technical' as const) : ('customer' as const),
    ...(typeof search.replacement === 'string' && /^[0-9a-f-]{36}$/i.test(search.replacement)
      ? { replacement: search.replacement }
      : {}),
    ...(typeof search.instance === 'string' && /^[0-9a-f-]{36}$/i.test(search.instance)
      ? { instance: search.instance }
      : {}),
  }),
  component: lazyRouteComponent(loadProvisioning, 'ProvisioningRoutePage'),
});

const marketplaceRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'marketplace',
  component: lazyRouteComponent(loadPages, 'CloudMarketplacePage'),
});
const applicationsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'applications',
  component: lazyRouteComponent(loadPages, 'ApplicationsPage'),
});
const agentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'agents',
  component: lazyRouteComponent(loadPages, 'AgentsPage'),
});
const crmSimulatorRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'crm-simulator',
  component: lazyRouteComponent(loadProvisioning, 'CrmSimulatorRoutePage'),
});
const apiExplorerRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'api-explorer',
  component: lazyRouteComponent(loadPages, 'ApiExplorerPage'),
});
const operationsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'operations',
  component: lazyRouteComponent(loadPages, 'OperationsPage'),
});
const testCampaignsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'test-campaigns',
  component: lazyRouteComponent(() => import('./app/campaigns'), 'TestCampaignsPage'),
});
const eventsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'events',
  component: lazyRouteComponent(loadPages, 'EventsPage'),
});
const workersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'workers',
  component: lazyRouteComponent(loadPages, 'WorkersPage'),
});
const incidentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'incidents',
  component: lazyRouteComponent(loadPages, 'IncidentsPage'),
});
const connectorsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'connectors',
  component: lazyRouteComponent(loadPages, 'ConnectorsPage'),
});
const usersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'users',
  component: lazyRouteComponent(loadPages, 'UsersPage'),
});
const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'settings',
  component: lazyRouteComponent(loadPages, 'SettingsPage'),
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  appRoute.addChildren([
    overviewRoute,
    advancedRoute,
    legacyOverviewRoute,
    domainsRoute,
    instancesRoute,
    resourceRoute,
    consoleRoute,
    marketplaceRoute,
    provisioningRoute,
    applicationsRoute,
    agentsRoute,
    crmSimulatorRoute,
    apiExplorerRoute,
    operationsRoute,
    testCampaignsRoute,
    eventsRoute,
    workersRoute,
    incidentsRoute,
    connectorsRoute,
    usersRoute,
    settingsRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
