import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AppsPage, VpsListPage } from './inventory-views';

const state = vi.hoisted(() => ({
  instances: {} as Record<string, unknown>,
  services: {} as Record<string, unknown>,
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a className={className} href="#destino">
      {children}
    </a>
  ),
}));
vi.mock('./query', () => ({
  useSession: () => ({ data: { authenticated: true }, isPending: false }),
  useConnections: () => ({ data: [{ id: 'dev', name: 'DEV', active: true }] }),
  useImages: () => ({ data: { items: [] } }),
  useInstances: () => state.instances,
  useServiceInstances: () => state.services,
}));

const loaded = (items: Record<string, unknown>[]) => ({
  data: { items },
  isPending: false,
  isError: false,
  refetch: vi.fn(),
});

afterEach(cleanup);

beforeEach(() => {
  state.instances = loaded([]);
  state.services = loaded([]);
});

it('excluye los servidores eliminados y no presenta como funcionando un estado ausente', () => {
  state.instances = loaded([
    { instance_id: 'aaaaaaaa-1', vmid: 40001, plan_id: 'kvm-4', status: 'ready' },
    { instance_id: 'bbbbbbbb-2', vmid: 40002, plan_id: 'kvm-4', status: 'deleted' },
    { instance_id: 'cccccccc-3', vmid: 40003, plan_id: 'kvm-4' },
    { instance_id: 'dddddddd-4', vmid: 40004, plan_id: 'kvm-4', status: 'stale' },
  ]);
  render(<VpsListPage />);

  expect(screen.getByRole('row', { name: 'srv40001' })).toHaveTextContent('Funcionando');
  expect(screen.queryByRole('row', { name: 'srv40002' })).toBeNull();
  expect(screen.getByRole('row', { name: 'srv40003' })).toHaveTextContent('Desconocida');
  expect(screen.getByRole('row', { name: 'srv40004' })).toHaveTextContent('Obsoleta');
});

it('excluye las aplicaciones eliminadas y separa los agentes', () => {
  state.services = loaded([
    { service_id: '1', application_id: 'n8n', status: 'delivered' },
    { service_id: '2', application_id: 'nextcloud', status: 'deleted' },
    { service_id: '3', application_id: 'openclaw', status: 'delivered' },
  ]);
  render(<AppsPage />);

  expect(screen.getByRole('row', { name: 'n8n' })).toBeVisible();
  expect(screen.queryByRole('row', { name: 'Nextcloud' })).toBeNull();
  expect(screen.queryByRole('row', { name: 'OpenClaw' })).toBeNull();
});

it('permite reintentar cuando el inventario falla, sin afirmar que está vacío', () => {
  const refetch = vi.fn();
  state.instances = { isPending: false, isError: true, refetch };
  render(<VpsListPage />);

  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo consultar el inventario de VPS.');
  expect(screen.queryByText('No hay servidores que mostrar.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(refetch).toHaveBeenCalled();
});

it('conserva la lista y avisa cuando solo falla un refresco', () => {
  state.instances = {
    isPending: false,
    isError: true,
    error: { status: 502 },
    data: { items: [{ instance_id: 'i-1', name: 'srv-uno', status: 'running' }] },
    dataUpdatedAt: Date.now(),
    refetch: vi.fn(),
  };
  render(<VpsListPage />);

  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo actualizar la lista.');
  expect(screen.getByRole('table')).toBeVisible();
});

it('oculta los datos anteriores cuando el acceso fue rechazado', () => {
  state.instances = {
    isPending: false,
    isError: true,
    error: { status: 403 },
    data: { items: [{ instance_id: 'i-1', name: 'srv-uno', status: 'running' }] },
    dataUpdatedAt: Date.now(),
    refetch: vi.fn(),
  };
  render(<VpsListPage />);

  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo consultar el inventario de VPS.');
  expect(screen.queryByRole('table')).toBeNull();
});
