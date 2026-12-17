import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApplicationReleases } from './application-workspace';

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
    expect(screen.getByRole('status')).toHaveTextContent('Esperando evidencia');
    rerender(
      <ApplicationReleases
        {...props}
        operation={operation}
        evidence={{ ...evidence, current_recipe: '11' }}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('IACP confirmó la receta instalada');
  } finally {
    confirm.mockRestore();
  }
});
