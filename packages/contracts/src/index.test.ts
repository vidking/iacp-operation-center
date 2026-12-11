import { describe, expect, it } from 'vitest';
import {
  connectionKindSchema,
  connectionSchema,
  displayDependencyState,
  displayPublishedValue,
  instanceProvisionRequestSchema,
  applicationProvisioningImages,
  isProvisionableApplicationId,
} from './index';

describe('contratos de datos publicados', () => {
  it('mantiene valores no publicados como estado informativo', () => {
    expect(displayPublishedValue(undefined)).toBe('No publicado');
    expect(displayDependencyState('not-published')).toBe('No publicado');
    expect(displayDependencyState('unknown')).toBe('Desconocido');
  });

  it('rechaza conexiones sin campos de alcance explícitos', () => {
    expect(() => connectionSchema.parse({ id: 'x' })).toThrow();
  });

  it('acepta las etiquetas de entorno sin seleccionar contratos de API', () => {
    expect(connectionKindSchema.parse('controlplane')).toBe('controlplane');
    expect(connectionKindSchema.safeParse('controlplane-v1').success).toBe(false);
    expect(connectionKindSchema.parse('controlplane-v2')).toBe('controlplane-v2');
  });

  it('acepta identificadores de plan publicados dinámicamente por IACP', () => {
    const parsed = instanceProvisionRequestSchema.safeParse({
      connectionId: '037c4e5d-65d8-489c-a80e-10a553d3fa2d',
      name: 'matrix-case-01',
      planId: 'plan-added-by-catalog',
      imageId: 'debian-13',
      sshPublicKey: 'ssh-ed25519 AAAATEST qa-key',
    });
    expect(parsed.success).toBe(true);
  });

  it('aplica los límites de longitud del OpenAPI para planes e imágenes', () => {
    const base = {
      connectionId: '037c4e5d-65d8-489c-a80e-10a553d3fa2d',
      name: 'matrix-case-01',
      planId: 'p'.repeat(32),
      imageId: 'imagen_con_id-' + 'x'.repeat(50),
      sshPublicKey: 'ssh-ed25519 AAAATEST qa-key',
    };
    expect(instanceProvisionRequestSchema.safeParse(base).success).toBe(true);
    expect(
      instanceProvisionRequestSchema.safeParse({ ...base, planId: 'p'.repeat(33) }).success,
    ).toBe(false);
    expect(
      instanceProvisionRequestSchema.safeParse({ ...base, imageId: 'i'.repeat(65) }).success,
    ).toBe(false);
  });

  it('consume imágenes publicadas por el catálogo y deja solo lectura los productos fuera del contrato', () => {
    expect(
      applicationProvisioningImages({
        application_id: 'hermes',
        enabled: true,
        images: ['ubuntu-2404', 'debian-13'],
      }),
    ).toEqual(['ubuntu-2404', 'debian-13']);
    expect(isProvisionableApplicationId('hermes')).toBe(true);
    expect(isProvisionableApplicationId('new-product-from-catalog')).toBe(false);
  });

  it('requires user-provided KVM access material and accepts a password or SSH key', () => {
    const base = {
      connectionId: '037c4e5d-65d8-489c-a80e-10a553d3fa2d',
      name: 'matrix-case-01',
      planId: 'kvm-1',
      imageId: 'ubuntu-2404',
    };
    expect(instanceProvisionRequestSchema.safeParse(base).success).toBe(false);
    expect(
      instanceProvisionRequestSchema.safeParse({ ...base, rootPassword: 'user-entered-password' })
        .success,
    ).toBe(true);
    expect(
      instanceProvisionRequestSchema.safeParse({
        ...base,
        sshPublicKey: 'ssh-ed25519 AAAATEST qa-key',
      }).success,
    ).toBe(true);
    expect(
      instanceProvisionRequestSchema.safeParse({ ...base, sshPublicKey: 'not-an-ssh-key' }).success,
    ).toBe(false);
  });
});
