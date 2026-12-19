import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  connectionKindSchema,
  connectionSchema,
  displayDependencyState,
  displayPublishedValue,
  instanceProvisionRequestSchema,
  serviceCreateRequestSchema,
  applicationProvisioningImages,
  isProvisionableApplicationId,
  publishedManagementModes,
  publishedManagementScopes,
  publishedServiceManagement,
  createTestCampaignRequestSchema,
  finishTestCampaignRequestSchema,
  ownerActionOfferSchema,
  ownerDelegationSchema,
  ownerDelegationOfferResultSchema,
} from './index';

describe('contratos de datos publicados', () => {
  it('acepta las credenciales web publicadas para Hermes y OpenClaw y las rechaza en web apps', () => {
    const agent = {
      model: {
        provider: 'openai-codex',
        model_id: 'gpt-5.6-luna',
        auth_mode: 'oauth',
      },
      agent: { display_name: 'Agente QA', language: 'es-CR', timezone: 'America/Costa_Rica' },
      web_username: 'equipo.web',
    };
    const request = {
      connectionId: '90e7d6fa-dada-4d9e-93cb-d24dcf3e9cb8',
      application_id: 'hermes',
      instance: {
        name: 'agente-qa',
        plan_id: 'kvm-2',
        image_id: 'ubuntu-2404',
        access: { root_password: 'root-password-fixture', ssh_public_keys: [] },
      },
      configuration: { agent_bootstrap: agent },
      secrets: { web_password: 'AveryStrong42-credential' },
    };
    expect(serviceCreateRequestSchema.safeParse(request).success).toBe(true);
    expect(
      serviceCreateRequestSchema.safeParse({ ...request, application_id: 'openclaw' }).success,
    ).toBe(true);
    expect(
      serviceCreateRequestSchema.safeParse({ ...request, application_id: 'n8n' }).success,
    ).toBe(false);
    expect(
      serviceCreateRequestSchema.safeParse({
        ...request,
        secrets: { web_password: "Invalid ' password" },
      }).success,
    ).toBe(false);
  });

  it('valida las ofertas de consentimiento del propietario según la acción', () => {
    expect(
      ownerActionOfferSchema.safeParse({
        action: 'set-model',
        provider: 'openai',
        model_id: 'gpt-5.6-luna',
        ttl_seconds: 900,
      }).success,
    ).toBe(true);
    expect(
      ownerActionOfferSchema.safeParse({ action: 'set-model', provider: 'openai' }).success,
    ).toBe(false);
    expect(
      ownerActionOfferSchema.safeParse({
        action: 'reauthenticate-openai-codex',
        provider: 'openai',
      }).success,
    ).toBe(false);
  });

  it('reconoce la respuesta de código temporal y su alcance de propietario', () => {
    const parsed = ownerDelegationOfferResultSchema.safeParse({
      grant_id: '5863caca-bf40-4a64-bdd0-fb5f98c0b22a',
      service_id: '72c300a8-84e4-4e93-b349-c2c63914a8a0',
      domain_id: null,
      instance_id: 'ac4ea3cf-58b9-4621-8e18-37207b639a85',
      application: 'hermes',
      action: 'set-model',
      expires_at: '2026-12-18T12:15:00Z',
      scope: 'owner-action',
      identity_generation: '1',
      state: 'offered',
      pairing_code: 'fixture-one-time-code',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.domain_id).toBeNull();
  });

  it('descarta cualquier código de emparejamiento que aparezca en una lectura de inventario', () => {
    const parsed = ownerDelegationSchema.parse({
      grant_id: '5863caca-bf40-4a64-bdd0-fb5f98c0b22a',
      service_id: '72c300a8-84e4-4e93-b349-c2c63914a8a0',
      domain_id: null,
      instance_id: 'ac4ea3cf-58b9-4621-8e18-37207b639a85',
      application: 'hermes',
      action: 'set-model',
      expires_at: '2026-12-18T12:15:00Z',
      state: 'offered',
      execution_deadline: null,
      reconcile_after: null,
      next_action: null,
      reconcile_attempts: 0,
      reconciliation_error: null,
      evidence: null,
      events: [],
      created_at: '2026-12-18T12:00:00Z',
      updated_at: '2026-12-18T12:00:00Z',
      pairing_code: 'must-not-leave-inventory',
    });
    expect('pairing_code' in parsed).toBe(false);
  });

  it('delega la administración por defecto solo cuando el contrato admite omitir management', () => {
    const document = JSON.parse(
      readFileSync(
        new URL(
          '../../../docs/audits/IACP_DEV_OPENAPI_2026-12-18_OWNER_ADMIN.json',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    expect(publishedServiceManagement(document).ownerAdministrationDefault).toBe(true);
    document.components.schemas.ServiceCreateRequest.required.push('management');
    expect(publishedServiceManagement(document).ownerAdministrationDefault).toBe(false);
    document.components.schemas.ServiceCreateRequest.required.pop();
    document.components.schemas.ManagementConfiguration.properties.mode.default = 'self_managed';
    expect(publishedServiceManagement(document).ownerAdministrationDefault).toBe(false);
  });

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
