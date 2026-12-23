import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apiClient, ApiError } from '@iacoc/api-client';
import { DockerRoutes } from './docker-routes';

const scope = {
  connectionId: 'dev',
  resourceId: 'vps',
  target: 'instance' as const,
  csrf: 'csrf',
};
const external = {
  route_id: 'r1',
  service: 'web',
  port: 80,
  domain: 'app.example.test',
  https: true,
  status: 'pending_dns',
  error: null,
  url: null,
  certificate: null,
  records: [{ type: 'A', name: 'app.example.test', value: '192.0.2.10', ttl: 60 }],
};
const call = vi.spyOn(apiClient, 'dockerProjectRoutes');
const answer = (item: unknown) => ({ connectionId: 'dev', item }) as never;

beforeEach(() => {
  call.mockReset();
});

afterEach(cleanup);

const view = () =>
  render(<DockerRoutes project="sitio" services={['web']} scope={scope} enabled />);

it('muestra los registros DNS pendientes y no ofrece abrir lo que no está publicado', async () => {
  call.mockResolvedValue(answer({ routes: [external], max_routes: 10 }));
  view();

  expect(await screen.findByRole('listitem', { name: 'app.example.test' })).toHaveTextContent(
    'A app.example.test → 192.0.2.10',
  );
  expect(screen.getByRole('button', { name: 'Publicar' })).toBeEnabled();
  expect(screen.queryByRole('link', { name: /Abrir/ })).toBeNull();
});

it('conserva la clave al repetir una solicitud sin respuesta y explica el rechazo', async () => {
  call.mockImplementation((_c, _r, _t, input) => {
    if (input.action === 'list') return Promise.resolve(answer({ routes: [], max_routes: 10 }));
    return Promise.reject(new Error('red'));
  });
  view();
  await screen.findByText('Este proyecto todavía no tiene dominios.');
  const add = screen.getByRole('button', { name: 'Añadir dominio' });
  fireEvent.click(add);
  await screen.findByText(/Respuesta incierta/);
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
  await waitFor(() =>
    expect(call.mock.calls.filter((args) => args[3].action === 'create')).toHaveLength(2),
  );
  const keys = call.mock.calls.filter((args) => args[3].action === 'create').map((args) => args[5]);
  expect(keys[0]).toBe(keys[1]);

  call.mockRejectedValue(new ApiError(409, 'DOCKER_ROUTE_EDGE_UNAVAILABLE', 'x'));
  await waitFor(() => expect(add).toBeEnabled());
  fireEvent.click(add);
  expect(await screen.findByText(/ocupa los puertos 80 y 443/)).toBeVisible();
});
