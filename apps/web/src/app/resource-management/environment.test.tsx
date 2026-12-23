import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EnvironmentPanel } from './environment';
import { type ManagementRun } from './evidence-model';

afterEach(cleanup);

const run = vi.fn(async () => false);

it('no presenta un entorno no disponible como una lista vacía ni como revisión aplicada', () => {
  render(
    <EnvironmentPanel
      data={{
        available: false,
        unavailable_reason: 'SERVICE_OPERATION_ACTIVE',
        revision: 0,
        variables: [],
      }}
      schema={{ fields: [] }}
      run={run}
      enabled={false}
    />,
  );

  expect(screen.getByText('Lectura de entorno no disponible')).toBeVisible();
  expect(screen.getByText(/otra operación/)).toBeVisible();
  expect(screen.getByRole('heading', { name: 'Entorno' }).parentElement).toHaveTextContent(
    'Revisión reportada 0 · contenido no verificable',
  );
  expect(screen.queryByText(/No hay variables definidas aquí\./)).toBeNull();
  expect(screen.getByText('SERVICE_OPERATION_ACTIVE').closest('details')).not.toHaveAttribute(
    'open',
  );
  expect(screen.getByRole('button', { name: 'Agregar variable' })).toBeDisabled();
});

it('solo afirma que no hay variables cuando la lectura publicada está disponible', () => {
  render(
    <EnvironmentPanel
      data={{ available: true, revision: 0, variables: [] }}
      schema={{ fields: [] }}
      run={run}
      enabled={false}
    />,
  );

  expect(screen.getByText(/No hay variables definidas aquí\./)).toBeVisible();
  expect(screen.queryByText('Lectura de entorno no disponible')).toBeNull();
});

it('revela un secreto individual únicamente con permiso y lo vuelve a enmascarar', async () => {
  const revealSecret = vi.fn(async () => 'fixture-secret-value');
  render(
    <EnvironmentPanel
      data={{
        available: true,
        revision: 2,
        variables: [{ name: 'API_SECRET', value: null, sensitive: true, masked: true }],
      }}
      schema={{ fields: [{ name: 'API_SECRET', editable: false, sensitive: true }] }}
      run={run}
      enabled={false}
      revealContractPublished
      revealScopeGranted
      canRevealSecrets
      revealSecret={revealSecret}
    />,
  );

  expect(screen.getByText('••••••••')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Revelar API_SECRET' }));
  await waitFor(() => expect(screen.getByText('fixture-secret-value')).toBeVisible());
  expect(revealSecret).toHaveBeenCalledWith('API_SECRET', expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: 'Enmascarar API_SECRET' }));
  expect(screen.getByText('••••••••')).toBeVisible();
  expect(screen.queryByText('fixture-secret-value')).toBeNull();
});

it('explica el scope ausente y no ofrece revelar secretos', () => {
  render(
    <EnvironmentPanel
      data={{
        available: true,
        revision: 2,
        variables: [{ name: 'API_SECRET', value: null, sensitive: true, masked: true }],
      }}
      schema={{ fields: [{ name: 'API_SECRET', editable: false, sensitive: true }] }}
      run={run}
      enabled={false}
      revealContractPublished
      revealScopeGranted={false}
    />,
  );

  expect(
    screen.getByText(/No tienes permiso para revelar secretos de este servicio\./),
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Revelar API_SECRET' })).toBeNull();
});

it('presenta la reconciliación LIVE de IACP y mantiene el borrador bloqueado hasta la revisión publicada', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  const run = vi.fn<ManagementRun>(async (_command, _body, queued) => {
    queued?.('operation-reconciled');
    return true;
  });
  const data = {
    available: true,
    revision: 4,
    variables: [{ name: 'LOG_LEVEL', value: 'info', sensitive: false, masked: false }],
  };
  const props = {
    data,
    schema: { fields: [{ name: 'LOG_LEVEL', editable: true }] },
    run,
    enabled: true,
    projectName: 'agent',
  };
  try {
    const { rerender } = render(<EnvironmentPanel {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Editar LOG_LEVEL' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Valor de LOG_LEVEL' }), {
      target: { value: 'debug' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar y recrear' }));

    await waitFor(() => expect(run).toHaveBeenCalledTimes(1));
    const operation = {
      guest_operation_id: 'operation-reconciled',
      status: 'succeeded',
      result: { applied: true, rolled_back: false, reconciled: true },
    };
    rerender(<EnvironmentPanel {...props} operation={operation} />);
    expect(screen.getByText(/La configuración quedó aplicada y en buen estado\./)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Agregar variable' })).toBeDisabled();

    rerender(<EnvironmentPanel {...props} data={{ ...data, revision: 5 }} operation={operation} />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Entorno' }).parentElement).toHaveTextContent(
        'Revisión aplicada 5',
      ),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Versión actual: 5.');
  } finally {
    confirm.mockRestore();
  }
});

it('conserva la distinción entre un valor vacío publicado y un valor no observable', () => {
  render(
    <EnvironmentPanel
      data={{
        available: true,
        revision: 2,
        variables: [
          { name: 'EMPTY', value: '', sensitive: false, masked: false },
          { name: 'UNOBSERVED', value: null, sensitive: false, masked: false },
        ],
      }}
      schema={{ fields: [{ name: 'TZ', type: 'timezone', editable: true }] }}
      run={run}
      enabled
    />,
  );
  expect(screen.getByText('Valor vacío')).toBeVisible();
  expect(screen.getByText('Valor no observable')).toBeVisible();
  // Como hPanel: lo que no está definido no se lista; se agrega con «+ Entorno».
  expect(screen.queryByText('Sin valor administrado')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Agregar variable' }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'TZ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar al borrador' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Valor de TZ' }), {
    target: { value: 'zona horaria incorrecta' },
  });
  expect(screen.getByRole('button', { name: 'Validar cambio' })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Valor de TZ' }), {
    target: { value: 'America/Costa_Rica' },
  });
  expect(screen.getByRole('button', { name: 'Validar cambio' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retirar TZ' }));
  expect(screen.queryByRole('textbox', { name: 'Valor de TZ' })).toBeNull();
});

it('ignora una revelación que llega después de revocar la autorización', async () => {
  let resolveReveal!: (value: string) => void;
  const revealSecret = vi.fn(
    () =>
      new Promise<string>((resolve) => {
        resolveReveal = resolve;
      }),
  );
  const props = {
    data: {
      available: true,
      revision: 2,
      variables: [{ name: 'API_SECRET', value: null, sensitive: true, masked: true }],
    },
    run,
    enabled: false,
    revealContractPublished: true,
    revealScopeGranted: true,
    revealSecret,
  };
  const { rerender } = render(<EnvironmentPanel {...props} canRevealSecrets />);
  fireEvent.click(screen.getByRole('button', { name: 'Revelar API_SECRET' }));
  rerender(<EnvironmentPanel {...props} canRevealSecrets={false} />);
  expect(revealSecret.mock.calls).toHaveLength(1);
  resolveReveal('fixture-revoked-secret');
  await waitFor(() => expect(screen.queryByText('fixture-revoked-secret')).toBeNull());
  expect(screen.getByText('••••••••')).toBeVisible();
});
