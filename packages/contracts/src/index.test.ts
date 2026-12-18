import { describe, expect, it } from 'vitest';
import {
  connectionKindSchema,
  connectionSchema,
  displayDependencyState,
  displayPublishedValue,
  instanceProvisionRequestSchema,
  applicationProvisioningImages,
  isProvisionableApplicationId,
  publishedManagementModes,
  publishedManagementScopes,
  createTestCampaignRequestSchema,
  finishTestCampaignRequestSchema,
} from './index';

describe('contratos de datos publicados', () => {
  it('descubre el alcance Managed desde el contrato de creación publicado', () => {
    const document = {
      paths: {
        '/v1/service-instances': {
          post: {
            requestBody: {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ServiceCreateRequest' },
                },
              },
            },
          },
        },
      },
      components: {
        schemas: {
          ServiceCreateRequest: {
            properties: {
              management: { anyOf: [{ $ref: '#/components/schemas/ManagementConfiguration' }] },
            },
          },
          ManagementConfiguration: {
            properties: {
              mode: { enum: ['managed', 'self_managed'] },
              scope: { items: { enum: ['restart', 'docker-management', 'future-capability'] } },
            },
          },
        },
      },
    };
    expect(publishedManagementModes(document)).toEqual(['managed', 'self_managed']);
    expect(publishedManagementScopes(document)).toEqual([
      'restart',
      'docker-management',
      'future-capability',
    ]);
    expect(publishedManagementScopes({})).toEqual([]);
  });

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

  it('valida campañas de prueba según el contrato OpenAPI', () => {
    const request = {
      run_id: '12345678901234',
      cases: [
        { name: 'kvm-prueba-123', application: 'kvm', isolated_bootstrap: true },
        { name: 'kvm-agent-hermes-123', application: 'hermes' },
      ],
    };
    const parsed = createTestCampaignRequestSchema.parse({
      ...request,
      cases: [
        ...request.cases,
        { name: 'kvm-agent-openclaw-124', application: 'openclaw', agent_recipe: '10' },
      ],
      tls_mode: 'public',
    });
    expect(parsed.duration_seconds).toBe(14_400);
    expect(parsed.tls_mode).toBe('public');
    expect(parsed.cases[2]?.agent_recipe).toBe('10');
    const multiCa = createTestCampaignRequestSchema.parse({
      ...request,
      cases: [
        {
          name: 'kvm-service-n8n-123',
          application: 'n8n',
          acme_issuer: 'google-staging',
          acme_outage_issuers: ['google-staging', 'letsencrypt-staging'],
          acme_outage_seconds: 120,
        },
      ],
    });
    expect(multiCa.cases[0]?.acme_outage_issuers).toEqual([
      'google-staging',
      'letsencrypt-staging',
    ]);
    expect(multiCa.cases[0]?.acme_outage_seconds).toBe(120);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        tls_mode: 'public',
        cases: [
          {
            name: 'kvm-service-n8n-123',
            application: 'n8n',
            acme_issuer: 'google-staging',
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        cases: [
          {
            name: 'kvm-service-n8n-123',
            application: 'n8n',
            acme_outage_issuers: ['google-staging'],
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        cases: [
          {
            name: 'kvm-service-n8n-123',
            application: 'n8n',
            acme_outage_issuers: ['google-staging'],
            acme_outage_seconds: 1801,
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        cases: [{ name: 'kvm-agent-hermes-123', application: 'hermes', agent_recipe: '0' }],
      }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({ ...request, tls_mode: 'production' }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({ ...request, run_id: 'not-numeric' }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        cases: [{ name: 'existing-vm-104', application: 'kvm' }],
      }).success,
    ).toBe(false);
    expect(
      createTestCampaignRequestSchema.safeParse({
        ...request,
        duration_seconds: 21_601,
      }).success,
    ).toBe(false);
    expect(finishTestCampaignRequestSchema.safeParse({ result: 'PASS' }).success).toBe(true);
    expect(
      finishTestCampaignRequestSchema.safeParse({ result: 'PASS', evidence_sha256: 'bad' }).success,
    ).toBe(false);
  });
});
