import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { apiClient } from '@iacoc/api-client';
import { ProjectHistory } from './project-history';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('carga una revisión anterior en el borrador sin aplicarla', async () => {
  const read = vi
    .spyOn(apiClient, 'dockerProjectDefinition')
    .mockResolvedValueOnce({
      connectionId: 'c',
      item: {
        current_revision: 2,
        revisions: [
          { revision: 2, applied_at: null },
          { revision: 1, applied_at: null },
        ],
      },
    } as never)
    .mockResolvedValueOnce({ connectionId: 'c', item: { compose: 'services: {}\n' } } as never);
  const onLoad = vi.fn();
  render(
    <ProjectHistory
      project="sitio"
      scope={{ connectionId: 'c', resourceId: 'r', target: 'instance', csrf: 'csrf' }}
      enabled
      onLoad={onLoad}
    />,
  );
  const user = userEvent.setup();
  expect(read).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Ver historial de revisiones' }));
  expect(screen.queryByRole('button', { name: 'Cargar revisión 2' })).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Cargar revisión 1' }));
  expect(onLoad).toHaveBeenCalledWith('services: {}\n', 1);
});

it('compara con la vigente antes de restaurar la revisión', async () => {
  vi.spyOn(apiClient, 'dockerProjectDefinition').mockImplementation(
    (...args) =>
      Promise.resolve({
        connectionId: 'c',
        item: args[3].history
          ? {
              current_revision: 2,
              revisions: [
                { revision: 2, applied_at: null },
                { revision: 1, applied_at: null },
              ],
            }
          : { compose: args[3].revision ? 'a\nviejo\n' : 'a\nnuevo\n' },
      }) as never,
  );
  const onLoad = vi.fn();
  render(
    <ProjectHistory
      project="sitio"
      scope={{ connectionId: 'c', resourceId: 'r', target: 'instance', csrf: 'csrf' }}
      enabled
      onLoad={onLoad}
    />,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Ver historial de revisiones' }));
  await user.click(await screen.findByRole('button', { name: 'Comparar revisión 1' }));
  const diff = await screen.findByRole('region', { name: 'Comparación de revisiones' });
  expect(diff.textContent).toContain('- nuevo');
  expect(diff.textContent).toContain('+ viejo');
  expect(onLoad).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Restaurar revisión 1' }));
  expect(onLoad).toHaveBeenCalledWith('a\nviejo\n', 1);
});
