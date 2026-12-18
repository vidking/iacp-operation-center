import { describe, expect, it } from 'vitest';
import { statusLabel } from './format';

describe('etiquetas de estado del portal', () => {
  it('traduce estados de recuperación y autorización publicados por IACP', () => {
    expect(statusLabel('SERVICE_GUEST_REPLAY_LIMIT')).toBe(
      'Recuperación detenida por límite de intentos',
    );
    expect(statusLabel('OAUTH_LOGIN_REQUIRED')).toBe('Falta completar el inicio de sesión');
    expect(statusLabel('waiting_vm')).toBe('Esperando la máquina virtual');
    expect(statusLabel('INSTANCE_PROTECTED')).toBe('Instancia protegida');
  });

  it('mantiene estados de servicio diferenciados y conserva unknown como desconocido', () => {
    expect(statusLabel('self_managed')).toBe('Autoadministrada');
    expect(statusLabel('management_not_granted')).toBe('Administración no concedida');
    expect(statusLabel(undefined)).toBe('Desconocida');
  });

  it('traduce estados publicados de publicación, configuración y certificados', () => {
    expect(statusLabel('configured')).toBe('Configurada');
    expect(statusLabel('not_reported')).toBe('Sin evidencia publicada');
    expect(statusLabel('not_configured')).toBe('Sin configurar');
    expect(statusLabel('pending_verification')).toBe('Pendiente de verificación');
    expect(statusLabel('valid')).toBe('Válido');
  });
});
