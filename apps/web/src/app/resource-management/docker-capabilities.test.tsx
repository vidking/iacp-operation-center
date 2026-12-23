import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { DockerCatalogPanel, DockerRegistryPanel } from './docker-capabilities';

it('prepara las credenciales de registro sin presentar datos ni habilitar contratos ausentes', () => {
  render(<DockerRegistryPanel />);

  expect(screen.getByRole('table')).toBeVisible();
  expect(screen.getByText(/Todavía no hay credenciales de registro para este VPS\./)).toBeVisible();
  expect(screen.getByRole('button', { name: /Agregar registro/ })).toBeDisabled();
  expect(screen.getByLabelText('Secreto de autenticación')).toBeDisabled();
});

it('mantiene separado el catálogo de la KVM del Marketplace de aprovisionamiento', () => {
  render(<DockerCatalogPanel />);

  expect(screen.getByPlaceholderText('Buscar aplicaciones')).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Categoría' })).toBeDisabled();
  expect(
    screen.getByText(
      /El catálogo crea recursos nuevos\. La instalación dentro de este VPS todavía no está disponible\./,
    ),
  ).toBeVisible();
  expect(screen.getByText('Catálogo no disponible')).toBeVisible();
});
