import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { DockerCatalogPanel } from './docker-capabilities';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: ReactNode; 'aria-label'?: string }) => (
    <a href="#" aria-label={props['aria-label']}>
      {children}
    </a>
  ),
}));
vi.mock('../query', () => ({
  useApplications: () => ({
    isSuccess: true,
    isPending: false,
    isError: false,
    data: {
      items: [
        { application_id: 'kvm', display_name: 'KVM' },
        { application_id: 'n8n', display_name: 'n8n' },
        { application_id: 'openclaw', display_name: 'OpenClaw' },
        { application_id: 'hermes', display_name: 'Hermes', enabled: false },
      ],
    },
  }),
}));

afterEach(cleanup);

it('ofrece solo las aplicaciones publicadas y habilitadas, con búsqueda', () => {
  render(<DockerCatalogPanel connectionId="qa" />);
  expect(screen.getByRole('button', { name: 'Todo (2)' })).toBeVisible();
  expect(screen.queryByText('Hermes')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Seleccionar KVM' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Buscar aplicaciones'), { target: { value: 'open' } });
  expect(screen.getByRole('link', { name: 'Seleccionar OpenClaw' })).toBeVisible();
  expect(screen.queryByRole('link', { name: 'Seleccionar n8n' })).toBeNull();
});
