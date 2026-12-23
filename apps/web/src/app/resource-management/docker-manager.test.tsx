import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DockerPanel } from './docker-manager';

afterEach(cleanup);

const baseProps = {
  inventoryPending: false,
  inventoryFailed: false,
  canUpdate: false,
  canRemove: false,
  composePending: false,
  composeFailed: false,
  projects: undefined,
  run: vi.fn(async () => false),
  enabled: false,
  canCreate: false,
  onManageProject: vi.fn(),
  onCloseProject: vi.fn(),
};

it('no interpreta como inventario vacío una respuesta de proyectos no disponible', () => {
  render(
    <DockerPanel
      {...baseProps}
      projectsStatus="unavailable"
      projectsStatusMessage="Hay otra operación en curso. Podrás hacer cambios cuando termine."
      projectsDiagnostic="SERVICE_OPERATION_ACTIVE"
    />,
  );

  expect(
    screen.getByText(/Hay otra operación en curso\. Podrás hacer cambios cuando termine\./),
  ).toBeVisible();
  expect(screen.queryByText(/Todavía no tienes proyectos Docker en este servidor\./)).toBeNull();
  expect(screen.getByText('SERVICE_OPERATION_ACTIVE').closest('details')).not.toHaveAttribute(
    'open',
  );
});

it('no presenta un editor de proyecto cuando la lectura del proyecto está temporalmente bloqueada', () => {
  render(
    <DockerPanel
      {...baseProps}
      selectedProject="hermes-agent"
      projectsStatus="unavailable"
      projectsStatusMessage="Hay otra operación en curso. Podrás hacer cambios cuando termine."
    />,
  );

  expect(screen.getByRole('heading', { name: 'hermes-agent' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Volver a Docker Manager' })).toBeVisible();
  expect(screen.queryByRole('tab', { name: /YAML/ })).toBeNull();
});
