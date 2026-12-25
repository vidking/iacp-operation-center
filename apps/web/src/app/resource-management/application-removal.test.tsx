import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { type ManagementRun } from './evidence-model';
import { ApplicationRemovalPanel } from './application-removal';

afterEach(cleanup);

it('confirma el impacto y solicita conservar el VPS al eliminar solo la aplicación', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const run = vi.fn<ManagementRun>(async () => true);
  const serviceId = '72c300a8-84e4-4e93-b349-c2c63914a8a0';

  render(
    <ApplicationRemovalPanel
      serviceId={serviceId}
      applicationName="agente-hermes"
      impact={{
        service_id: serviceId,
        application_id: 'hermes',
        operation: 'application_remove',
        destroys_vm: false,
        destructive: true,
        available: true,
        unavailable_reason: null,
        confirmation: { required: true, field: 'confirm_service_id', value: serviceId },
        options: {
          delete_data: {
            default: true,
            when_true: 'Elimina contenedores, volúmenes y archivos.',
            when_false: 'Conserva volúmenes y archivos sin asociarlos a otra aplicación.',
          },
        },
        impact: {
          removed: ['Contenedores y proyecto Compose de la aplicación'],
          removed_projects: ['hermes-agent'],
          preserved: ['La KVM y su disco', 'La dirección IP', 'El acceso SSH'],
          domain: { fqdn: 'hermes.example.test', effect: 'el registro DNS se retira' },
          after: 'La KVM queda sin aplicación y admite una instalación nueva.',
        },
      }}
      loading={false}
      failed={false}
      supported
      permissionGranted
      isAdministrator
      busy={false}
      run={run}
    />,
  );

  expect(screen.getByText(/· El VPS no se elimina\./u)).toBeVisible();
  expect(screen.getByText(/el registro DNS se retira/u)).toBeVisible();
  expect(screen.getByText(/admite una instalación nueva/u)).toBeVisible();

  fireEvent.click(screen.getByLabelText(/Conservar datos/u));
  fireEvent.change(screen.getByLabelText(/Escribe agente-hermes para confirmar/u), {
    target: { value: 'agente-hermes' },
  });
  // Sin aceptar la pérdida de los proyectos no se puede continuar.
  expect(screen.getByRole('button', { name: 'Eliminar aplicación' })).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/también se borrarán mis proyectos Docker: hermes-agent/u));
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar aplicación' }));

  await waitFor(() =>
    expect(run).toHaveBeenCalledWith('removeApplication', {
      confirm_service_id: serviceId,
      delete_data: false,
    }),
  );
  expect(confirm).toHaveBeenCalledOnce();
  confirm.mockRestore();
});

it('muestra los proyectos conservados sin pedir una confirmación adicional', () => {
  const serviceId = '72c300a8-84e4-4e93-b349-c2c63914a8a0';
  render(
    <ApplicationRemovalPanel
      serviceId={serviceId}
      applicationName="n8n"
      impact={{
        service_id: serviceId,
        available: true,
        impact: { removed_projects: [], preserved_projects: ['mi-web'] },
      }}
      loading={false}
      failed={false}
      supported
      permissionGranted
      isAdministrator
      busy={false}
      run={vi.fn<ManagementRun>(async () => true)}
    />,
  );

  expect(screen.getByText('Tus proyectos Docker se conservan')).toBeVisible();
  expect(screen.getByText('mi-web')).toBeVisible();
  expect(screen.queryByLabelText(/también se borrarán/u)).toBeNull();
});

it('mantiene bloqueada la eliminación cuando IACP no publicó alcance o permiso', () => {
  render(
    <ApplicationRemovalPanel
      serviceId="72c300a8-84e4-4e93-b349-c2c63914a8a0"
      applicationName="n8n"
      loading={false}
      failed={false}
      supported
      permissionGranted={false}
      isAdministrator
      busy={false}
      run={vi.fn<ManagementRun>(async () => true)}
    />,
  );

  expect(screen.getByText(/No tienes permiso para eliminar esta aplicación\./u)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Eliminar aplicación' })).toBeDisabled();
});
