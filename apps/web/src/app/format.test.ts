import { describe, expect, it } from 'vitest';
import { serviceProvisioningInterval, serviceProvisioningState, statusLabel } from './format';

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

describe('proyección del aprovisionamiento', () => {
  it('continúa siguiendo TLS aunque un intento del worker haya fallado', () => {
    expect(serviceProvisioningState({ status: 'failed', state: 'waiting_tls' })).toBe(
      'waiting_tls',
    );
    expect(serviceProvisioningInterval({ status: 'failed', state: 'waiting_tls' })).toBe(5000);
  });
  it('respeta la recuperación publicada y termina al confirmar entrega', () => {
    const attempt = {
      status: 'failed',
      recovery: {
        automatic_retry_scheduled: true,
        next_attempt_at: new Date(Date.now() + 60000).toISOString(),
      },
    };
    expect(serviceProvisioningState(attempt)).toBe('recovering');
    expect(serviceProvisioningInterval(attempt)).toBe(30000);
    expect(serviceProvisioningInterval({ state: 'delivered' })).toBe(false);
    expect(serviceProvisioningInterval({ status: 'failed' })).toBe(false);
  });
});
