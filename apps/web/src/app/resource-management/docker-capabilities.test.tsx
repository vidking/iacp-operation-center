import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { DockerCatalogPanel, DockerRegistryPanel } from './docker-capabilities';

it('prepara las credenciales de registro sin presentar datos ni habilitar contratos ausentes', () => {
  render(<DockerRegistryPanel />);

  expect(screen.getByRole('table')).toBeVisible();
  expect(screen.getByText(/IACP todavía no publica un inventario/)).toBeVisible();
  expect(screen.getByRole('button', { name: /Agregar registro/ })).toBeDisabled();
  expect(screen.getByLabelText('Secreto de autenticación')).toBeDisabled();
});

it('mantiene separado el catálogo de la KVM del Marketplace de aprovisionamiento', () => {
  render(<DockerCatalogPanel />);

  expect(screen.getByPlaceholderText('Buscar aplicaciones')).toBeDisabled();
  expect(screen.getByRole('combobox', { name: 'Categoría' })).toBeDisabled();
  expect(screen.getByText(/El Marketplace aprovisiona recursos nuevos/)).toBeVisible();
  expect(screen.getByText('Catálogo de instancia no publicado')).toBeVisible();
});
