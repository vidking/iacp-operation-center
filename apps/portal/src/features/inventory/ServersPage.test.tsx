import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type * as Queries from '../../api/queries';
import { ServersPage } from './ServersPage';

const state = vi.hoisted(() => ({ query: {} as Record<string, unknown> }));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#destino">{children}</a>,
}));
vi.mock('../../api/queries', async (original) => ({
  ...(await original<typeof Queries>()),
  useServers: () => state.query,
}));

const data = [
  { id: 'a', name: 'srv40000', status: 'ready', plan: 'kvm-4', addresses: [], product: 'n8n' },
];

it('conserva la lista cuando solo falla un refresco', () => {
  state.query = {
    isPending: false,
    isError: true,
    isSuccess: false,
    error: new ApiError(502, 'X', 'x'),
    data,
    dataUpdatedAt: Date.now(),
  };
  render(<ServersPage section="vps" />);

  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo actualizar.');
  expect(screen.getByText('srv40000')).toBeInTheDocument();
});

it('oculta los datos cuando el acceso fue rechazado', () => {
  state.query = {
    isPending: false,
    isError: true,
    isSuccess: false,
    error: new ApiError(403, 'X', 'x'),
    data,
    dataUpdatedAt: Date.now(),
  };
  render(<ServersPage section="vps" />);

  expect(screen.queryByText('srv40000')).toBeNull();
});
