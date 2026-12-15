import { resourceSections, type ResourceSection } from './app/resource-management/sections';
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from '@tanstack/react-router';
import { Outlet } from '@tanstack/react-router';
import { AppShell } from './app/components';
import { TestCampaignsPage } from './app/campaigns';
import { CrmSimulatorRoutePage, ProvisioningRoutePage } from './app/provisioning/route-page';
import {
  ConnectorsPage,
  EventsPage,
  HomeRedirect,
  IncidentsPage,
  InstancesPage,
  LoginPage,
  OperationsPage,
  OverviewPage,
  CloudMarketplacePage,
  ApplicationsPage,
  ApiExplorerPage,
  SettingsPage,
  UsersPage,
  WorkersPage,
} from './app/pages';

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomeRedirect,
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});
const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/app',
  component: AppShell,
});

const overviewRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'overview',
  component: OverviewPage,
});
const instancesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'instances',
  component: InstancesPage,
});

const resourceRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'resources/$kind/$resourceId',
  validateSearch: (search: Record<string, unknown>) => ({
    connection: typeof search.connection === 'string' ? search.connection : '',
    section:
      resourceSections.find((section) => section === search.section) ??
      ('Overview' as ResourceSection),
  }),
  component: lazyRouteComponent(
    () => import('./app/resource-management/page'),
    'ResourceManagementPage',
  ),
});

const provisioningRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'provisioning',
  validateSearch: (search: Record<string, unknown>) => ({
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
  }),
  component: ProvisioningRoutePage,
});

const marketplaceRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'marketplace',
  component: CloudMarketplacePage,
});
const applicationsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'applications',
  component: ApplicationsPage,
});
const agentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'agents',
  component: () => <ApplicationsPage agentOnly />,
});
const crmSimulatorRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'crm-simulator',
  component: CrmSimulatorRoutePage,
});
const apiExplorerRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'api-explorer',
  component: ApiExplorerPage,
});
const operationsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'operations',
  component: OperationsPage,
});
const testCampaignsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'test-campaigns',
  component: TestCampaignsPage,
});
const eventsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'events',
  component: EventsPage,
});
const workersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'workers',
  component: WorkersPage,
});
const incidentsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'incidents',
  component: IncidentsPage,
});
const connectorsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'connectors',
  component: ConnectorsPage,
});
const usersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'users',
  component: UsersPage,
});
const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: 'settings',
  component: SettingsPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  appRoute.addChildren([
    overviewRoute,
    instancesRoute,
    resourceRoute,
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
