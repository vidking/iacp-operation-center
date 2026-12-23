import { expect, it } from 'vitest';
import { installStage } from './install-progress';

it('muestra pasos comprensibles en lugar de fases internas', () => {
  expect(installStage('running', 'guest_install_staging')).toBe('Instalando aplicación');
  expect(installStage('running', 'managed_install_preparing')).toBe('Instalando aplicación');
  expect(installStage('running', 'published')).toBe('Configurando acceso');
  expect(installStage('running', 'guest_agent')).toBe('Preparando servidor');
  expect(installStage('running', 'health_check')).toBe('Verificando aplicación');
  expect(installStage('ready', 'published')).toBe('Listo para usar');
  expect(installStage('failed', 'guest_install_staging')).toBe('Instalación fallida');
});

it('no inventa un paso sin evidencia', () => {
  expect(installStage(undefined, undefined)).toBeUndefined();
  expect(installStage('blocked', 'recovery')).toBeUndefined();
});
