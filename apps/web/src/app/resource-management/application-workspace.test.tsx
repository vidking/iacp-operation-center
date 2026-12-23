import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ApplicationReleases, ApplicationWorkspace } from './application-workspace';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a className={className} href="#">
      {children}
    </a>
  ),
}));

afterEach(cleanup);

it.each([
  ['hermes', 'Centro de Hermes Agent', 'Proveedor'],
  ['openclaw', 'Centro de OpenClaw', 'Gateway'],
  ['n8n', 'Centro de n8n', 'Editor web'],
  ['nextcloud', 'Centro de Nextcloud', 'Almacenamiento'],
])(
  'monta el centro especializado de %s con evidencia de producto',
  (application, heading, fact) => {
    render(
      <ApplicationWorkspace
        service={{ application_id: application, status: 'running', infrastructure_status: 'ready' }}
        publication={{
          application_status: 'ready',
          web_access_status: 'ready',
          tls_status: 'verified',
        }}
        trace={{ functional_status: 'healthy' }}
        catalog={{ channels: [] }}
        links={{ environment: false, docker: false, logs: false, domains: false, releases: false }}
        kind="service"
        resourceId="resource-qa"
        connection="connection-qa"
        serviceId="service-qa"
      />,
    );
    expect(screen.getByRole('heading', { name: heading })).toBeVisible();
    expect(screen.getByText(fact)).toBeVisible();
    expect(
      screen.getByText('No hay transiciones de versión disponibles para este recurso.'),
    ).toBeVisible();
  },
);

it('distingue un catálogo publicado vacío de un catálogo todavía no consultado', () => {
  render(
    <ApplicationWorkspace
      service={{ application_id: 'hermes', status: 'running', infrastructure_status: 'ready' }}
      catalog={{ channels: [{ enabled: false }] }}
      links={{ environment: false, docker: false, logs: false, domains: false, releases: false }}
      kind="service"
      resourceId="resource-qa"
      connection="connection-qa"
      serviceId="service-qa"
    />,
  );
  expect(screen.getByText('Canales habilitados en el catálogo')).toBeVisible();
  expect(screen.getByText('0')).toBeVisible();
});

it('solicita la receta autorizada y confirma el resultado mediante la receta publicada', () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const run = vi.fn(async (_command, _body, queued) => {
    queued('operation-qa');
    return true;
  });
  const evidence = {
    current_recipe: '10',
    transitions: [
      {
        action: 'update',
        target_recipe: '11',
        target_version: '1.1.0',
        available: true,
        permitted: true,
      },
      {
        action: 'rollback',
        target_recipe: '9',
        target_version: '0.9.0',
        available: false,
        permitted: true,
      },
    ],
  };
  const props = { evidence, checking: false, failed: false, enabled: true, run };
  try {
    const { rerender } = render(<ApplicationReleases {...props} />);
    expect(screen.getByRole('button', { name: 'Revertir a 0.9.0' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar a 1.1.0' }));
    expect(run).toHaveBeenCalledWith(
      'releaseChange',
      { action: 'update', target_recipe: '11' },
      expect.any(Function),
    );
    const operation = { guest_operation_id: 'operation-qa', status: 'succeeded' };
    rerender(<ApplicationReleases {...props} operation={operation} />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Operación completada. Confirmando la versión instalada.',
    );
    rerender(
      <ApplicationReleases
        {...props}
        operation={operation}
        evidence={{ ...evidence, current_recipe: '11' }}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Versión instalada confirmada.');
  } finally {
    confirm.mockRestore();
  }
});

it('explica una restricción de ownership aunque el contrato Docker y entorno esté publicado', () => {
  render(
    <ApplicationWorkspace
      service={{ application_id: 'hermes', status: 'awaiting_customer' }}
      policy={{
        mode: 'self_managed',
        available: false,
        unavailable_reason: 'SERVICE_NOT_MANAGED',
        capabilities: { docker: true, environment: true, application: true },
      }}
      policyState="ready"
      links={{ environment: false, docker: false, logs: false, domains: true, releases: false }}
      kind="service"
      resourceId="resource-qa"
      connection="connection-qa"
      serviceId="service-qa"
    />,
  );
  expect(screen.getByText('Autoadministrada')).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(
    'Tú administras este servidor: Docker, variables y registros se gestionan desde dentro.',
  );
  expect(
    screen.getAllByText('Restringido por la modalidad autoadministrada del recurso.'),
  ).toHaveLength(4);
  expect(
    screen.queryByText('La capacidad de entorno no está publicada para este recurso.'),
  ).toBeNull();
  expect(screen.queryByRole('link', { name: 'Contenedores' })).toBeNull();
});

it('mantiene los accesos a capacidades Managed publicados durante una pausa operativa', () => {
  render(
    <ApplicationWorkspace
      service={{ application_id: 'hermes', status: 'installing' }}
      policy={{
        mode: 'managed',
        available: false,
        unavailable_reason: 'SERVICE_OPERATION_ACTIVE',
        scope: ['environment-management', 'docker-management'],
        capabilities: { environment: true, docker: true, application: true },
      }}
      policyState="ready"
      links={{ environment: true, docker: true, logs: true, domains: true, releases: false }}
      kind="service"
      resourceId="resource-qa"
      connection="connection-qa"
      serviceId="service-qa"
    />,
  );

  expect(screen.getByRole('link', { name: 'Entorno del agente' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Contenedores' })).toBeVisible();
  expect(screen.getByRole('link', { name: 'Registros de la aplicación' })).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent(/otra operación/);
  expect(screen.queryByText('Administración no concedida')).toBeNull();
  expect(screen.getByText('SERVICE_OPERATION_ACTIVE').closest('details')).not.toHaveAttribute(
    'open',
  );
});
