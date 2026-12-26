import { createRootRoute, createRoute, createRouter, redirect } from '@tanstack/react-router';
import { ServersPage } from '../features/inventory/ServersPage';
import { ServerPage } from '../features/server/ServerPage';
import { Shell } from './Shell';

const root = createRootRoute({ component: Shell });

const routes = [
  createRoute({
    getParentRoute: () => root,
    path: '/',
    beforeLoad: () => {
      throw redirect({ to: '/vps' });
    },
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/vps',
    component: () => <ServersPage section="vps" />,
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/aplicaciones',
    component: () => <ServersPage section="applications" />,
  }),
  createRoute({
    getParentRoute: () => root,
    path: '/agentes',
    component: () => <ServersPage section="agents" />,
  }),
  createRoute({ getParentRoute: () => root, path: '/servidor/$serverId', component: ServerPage }),
];

export const router = createRouter({ routeTree: root.addChildren(routes) });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
