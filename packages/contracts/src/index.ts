import { z } from 'zod';

export const roleSchema = z.enum(['Lector', 'Operador', 'Administrador']);
export type Role = z.infer<typeof roleSchema>;

export const themeSchema = z.enum(['graphite', 'light']);
export type Theme = z.infer<typeof themeSchema>;

export const fontScaleSchema = z.enum(['compact', 'normal', 'large', 'xlarge']);
export type FontScale = z.infer<typeof fontScaleSchema>;

export const densitySchema = z.enum(['compact', 'comfortable']);
export type Density = z.infer<typeof densitySchema>;

// Stored production/development label; it never selects an API contract.
export const connectionKindSchema = z.enum(['controlplane', 'controlplane-v2']);
export type ConnectionKind = z.infer<typeof connectionKindSchema>;

export const connectionStatusSchema = z.enum([
  'disconnected',
  'pending-confirmation',
  'validating',
  'active',
  'active-partial',
  'error',
]);
export type ConnectionStatus = z.infer<typeof connectionStatusSchema>;

export const normalizedStatusSchema = z.enum([
  'queued',
  'running',
  'completed',
  'failed',
  'uncertain',
  'unknown',
  'stale',
]);
export type NormalizedStatus = z.infer<typeof normalizedStatusSchema>;

export const provisioningIntentStatusSchema = z.enum([
  'created',
  'claimed',
  'completed',
  'failed',
  'uncertain',
  'unknown',
]);
export type ProvisioningIntentStatus = z.infer<typeof provisioningIntentStatusSchema>;

export const sessionSchema = z.object({
  authenticated: z.boolean(),
  user: z
    .object({
      id: z.string(),
      username: z.string(),
      role: roleSchema,
      tenant: z.string(),
    })
    .nullable(),
  csrfToken: z.string().nullable(),
});
export type Session = z.infer<typeof sessionSchema>;

export const connectionGrantSchema = z.object({
  connectionId: z.string().uuid(),
  canRead: z.boolean(),
  canOperate: z.boolean(),
});
export type ConnectionGrant = z.infer<typeof connectionGrantSchema>;

export const resourceGrantSchema = z.object({
  connectionId: z.string().uuid(),
  instanceId: z.string().min(1).max(128),
  canRead: z.boolean(),
  canOperate: z.boolean(),
});
export type ResourceGrant = z.infer<typeof resourceGrantSchema>;

export const userSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  role: roleSchema,
  tenant: z.string(),
  createdAt: z.string(),
  grants: z.array(connectionGrantSchema),
  resourceGrants: z.array(resourceGrantSchema).default([]),
});
export type User = z.infer<typeof userSchema>;

export const userCreateRequestSchema = z.object({
  username: z.string().trim().min(1).max(120),
  password: z.string().min(12).max(4096),
  role: roleSchema,
  tenant: z.string().trim().min(1).max(120),
  grants: z.array(connectionGrantSchema).default([]),
  resourceGrants: z.array(resourceGrantSchema).default([]),
});
export type UserCreateRequest = Omit<z.infer<typeof userCreateRequestSchema>, 'resourceGrants'> & {
  resourceGrants?: ResourceGrant[];
};

export const userUpdateRequestSchema = z
  .object({
    password: z.string().min(12).max(4096).optional(),
    role: roleSchema.optional(),
    tenant: z.string().trim().min(1).max(120).optional(),
    grants: z.array(connectionGrantSchema).optional(),
    resourceGrants: z.array(resourceGrantSchema).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Debe existir un cambio.');
export type UserUpdateRequest = z.infer<typeof userUpdateRequestSchema>;

export const settingsSchema = z.object({
  theme: themeSchema,
  fontScale: fontScaleSchema,
  density: densitySchema,
  reducedMotion: z.boolean(),
  refreshIntervalSeconds: z.enum(['off', '5', '10', '30']),
});
export type Settings = z.infer<typeof settingsSchema>;

export const settingsUpdateRequestSchema = settingsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Debe existir un cambio.');
export type SettingsUpdateRequest = z.infer<typeof settingsUpdateRequestSchema>;

export const connectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  endpoint: z.string(),
  kind: connectionKindSchema,
  status: connectionStatusSchema,
  scopeConfirmed: z.boolean(),
  mode: z.enum(['READ_ONLY', 'LIVE']),
  active: z.boolean(),
  tenantId: z.string().nullable(),
  tenantPublished: z.boolean(),
  dependencies: z.enum(['published', 'not-published', 'unknown']),
  lastValidationAt: z.string().nullable(),
  evidenceAt: z.string().nullable(),
  credentialVersion: z.number().int().nonnegative(),
  contractFingerprint: z.string().nullable(),
});
export type Connection = z.infer<typeof connectionSchema>;

export const connectionCreateRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  endpoint: z.string().url(),
  bearer: z.string().min(1).max(4096),
  kind: connectionKindSchema.default('controlplane-v2'),
});
export type ConnectionCreateRequest = Omit<
  z.infer<typeof connectionCreateRequestSchema>,
  'kind'
> & {
  kind?: ConnectionKind;
};

export const connectionUpdateRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    endpoint: z.string().url().optional(),
    bearer: z.string().min(1).max(4096).optional(),
    kind: connectionKindSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, 'Debe existir un cambio.');
export type ConnectionUpdateRequest = z.infer<typeof connectionUpdateRequestSchema>;

export const overviewSchema = z.object({
  connectionState: connectionStatusSchema,
  sources: z.array(connectionSchema),
  source: connectionSchema.nullable(),
  evidence: z.enum(['published', 'partial', 'not-published', 'unknown']),
  activeOperations: z.number().int().nonnegative().nullable(),
  incidents: z.number().int().nonnegative().nullable(),
  lastEvidenceAt: z.string().nullable(),
  message: z.string(),
});
export type Overview = z.infer<typeof overviewSchema>;

export const instanceProvisionRequestSchema = z
  .object({
    connectionId: z.string().uuid(),
    name: z
      .string()
      .trim()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/),
    planId: z.string().trim().min(1).max(32),
    imageId: z.string().trim().min(1).max(64),
    networkProfile: z
      .enum(['lab_dhcp', 'prod_static', 'lab-dhcp', 'wan-static'])
      .default('lab_dhcp'),
    rootPassword: z.string().min(1).max(4096).optional(),
    sshPublicKey: z
      .string()
      .trim()
      .max(4096)
      .refine(
        (value) =>
          value === '' ||
          value.startsWith('ssh-ed25519 ') ||
          value.startsWith('ssh-rsa ') ||
          value.startsWith('ecdsa-sha2-'),
        'La llave debe ser una clave pública OpenSSH válida.',
      )
      .optional(),
    startOnCreate: z.boolean().default(true),
    testCampaignRunId: z
      .string()
      .regex(/^[0-9]{1,14}$/)
      .optional(),
    accessMode: z.literal('managed-ssh').default('managed-ssh'),
    access: z
      .object({
        rootPassword: z.string().min(16).max(128).optional(),
        sshPublicKeys: z.array(z.string().trim().min(1).max(8192)).max(16).default([]),
      })
      .default({ sshPublicKeys: [] }),
    commercialContext: z
      .object({
        customerId: z.string().trim().min(1).max(128).optional(),
        customerTag: z
          .string()
          .trim()
          .min(1)
          .max(63)
          .regex(/^[a-z0-9][a-z0-9_-]{0,62}$/)
          .optional(),
        orderId: z.string().trim().min(1).max(128).optional(),
        productId: z.string().trim().min(1).max(128).optional(),
      })
      .optional(),
  })
  .refine(
    (value) =>
      Boolean(
        value.rootPassword ||
        value.sshPublicKey?.trim() ||
        value.access?.rootPassword ||
        value.access?.sshPublicKeys.length,
      ),
    'Indica una contraseña root o una llave SSH pública para conservar el acceso.',
  );
export type InstanceProvisionRequest = z.infer<typeof instanceProvisionRequestSchema>;

export const testCampaignRunIdSchema = z.string().regex(/^[0-9]{1,14}$/);
const acmeStagingIssuerSchema = z.enum(['google-staging', 'letsencrypt-staging']);

export const testCampaignCaseSchema = z
  .object({
    name: z
      .string()
      .max(63)
      .regex(
        /^(?:kvm-prueba-[0-9]{3,}|kvm-service-(?:n8n|nextcloud)-[0-9]{3,}|kvm-agent-(?:hermes|openclaw)-[0-9]{3,})$/,
      ),
    application: z.enum(['kvm', 'n8n', 'nextcloud', 'hermes', 'openclaw']),
    external_domain: z.string().max(253).nullable().optional(),
    isolated_bootstrap: z.boolean().default(false),
    agent_recipe: z
      .string()
      .regex(/^[1-9][0-9]{0,2}$/)
      .nullable()
      .optional(),
    acme_issuer: acmeStagingIssuerSchema.nullable().optional(),
    acme_outage_issuers: z.array(acmeStagingIssuerSchema).max(2).optional(),
    acme_outage_seconds: z.number().int().min(30).max(1800).nullable().optional(),
  })
  .strict()
  .superRefine((item, context) => {
    const hasOutageIssuers = (item.acme_outage_issuers?.length ?? 0) > 0;
    const hasOutageDuration = item.acme_outage_seconds != null;
    if (hasOutageIssuers !== hasOutageDuration)
      context.addIssue({
        code: 'custom',
        message: 'Una interrupción de emisores requiere emisores y duración.',
        path: ['acme_outage_seconds'],
      });
    if (
      item.application === 'kvm' &&
      (item.acme_issuer != null || hasOutageIssuers || hasOutageDuration)
    )
      context.addIssue({
        code: 'custom',
        message: 'El ensayo Multi-CA requiere una aplicación administrada.',
        path: ['application'],
      });
  });
export type TestCampaignCase = z.input<typeof testCampaignCaseSchema>;

export const createTestCampaignRequestSchema = z
  .object({
    run_id: testCampaignRunIdSchema,
    cases: z.array(testCampaignCaseSchema).min(1).max(48),
    duration_seconds: z.number().int().min(300).max(21_600).default(14_400),
    tls_mode: z.enum(['staging', 'public']).default('staging'),
  })
  .strict()
  .superRefine((item, context) => {
    if (
      item.tls_mode === 'public' &&
      item.cases.some(
        (testCase) =>
          testCase.acme_issuer != null ||
          (testCase.acme_outage_issuers?.length ?? 0) > 0 ||
          testCase.acme_outage_seconds != null,
      )
    )
      context.addIssue({
        code: 'custom',
        message: 'El ensayo Multi-CA solo existe en campañas staging.',
        path: ['tls_mode'],
      });
  });
export type CreateTestCampaignRequest = z.input<typeof createTestCampaignRequestSchema>;

export const finishTestCampaignRequestSchema = z
  .object({
    result: z.enum(['PASS', 'FAIL', 'BLOCKED', 'CANCELLED']),
    evidence_sha256: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .nullable()
      .optional(),
  })
  .strict();
export type FinishTestCampaignRequest = z.infer<typeof finishTestCampaignRequestSchema>;

export type ProvisioningIntent = {
  id: string;
  actorId: string;
  connectionId: string;
  requestedName: string | null;
  instanceId: string | null;
  operationId: string | null;
  action: 'provision';
  status: ProvisioningIntentStatus | string;
  remoteStatus: string | null;
  evidence: 'local-intent' | 'published';
  createdAt: string;
  updatedAt: string;
};

const serviceInstanceRequestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/),
    plan_id: z.string().trim().min(1).max(32),
    image_id: z.string().trim().min(1).max(64),
    environment: z.literal('lab').default('lab'),
    access: z
      .object({
        root_password: z.string().min(1).max(4096).optional(),
        ssh_public_keys: z.array(z.string().min(1).max(4096)).default([]),
      })
      .strict(),
    network_profile: z.enum(['lab_dhcp', 'prod_static']).optional(),
    tags: z.array(z.string().min(1).max(63)).default([]),
    start_on_create: z.boolean().default(true),
  })
  .strict();

export function isWebApplication(id: unknown): id is 'nextcloud' | 'n8n' {
  return id === 'nextcloud' || id === 'n8n';
}

const applicationId = z.enum(['nextcloud', 'n8n', 'hermes', 'openclaw']);

export function isProvisionableApplicationId(
  value: unknown,
): value is z.infer<typeof applicationId> {
  return applicationId.safeParse(value).success;
}

export function publishedApplicationImages(application?: Record<string, unknown>): string[] {
  if (!application || application.enabled !== true) return [];
  const images = Array.isArray(application.images)
    ? application.images
    : application.supported_image_ids;
  if (!Array.isArray(images)) return [];
  return images.filter((id): id is string => typeof id === 'string' && id.length > 0);
}

export function applicationProvisioningImages(application?: Record<string, unknown>): string[] {
  return publishedApplicationImages(application);
}

const fqdn = z
  .string()
  .max(253)
  .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/);
const label = z
  .string()
  .max(63)
  .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/);

export const domainAvailabilityQuerySchema = z
  .object({ connectionId: z.string().uuid(), subdomain: label })
  .strict();

export const domainServiceParamsSchema = z.object({ serviceId: z.string().uuid() }).strict();
export const domainResourceParamsSchema = domainServiceParamsSchema
  .extend({ domainId: z.string().uuid() })
  .strict();
export const domainGrantParamsSchema = domainResourceParamsSchema
  .extend({ grantId: z.string().uuid() })
  .strict();
export const domainAttachSchema = z.object({ domain: fqdn.max(234) }).strict();
export const domainEmptyBodySchema = z.object({}).strict().optional();
export const domainConfirmationSchema = z.object({ confirm: z.literal(true) }).strict();
export const domainVerificationActions = [
  'verify',
  'verify-redirect',
  'verify-alias',
  'verify-primary',
  'challenge',
] as const;
export const domainDelegationOfferSchema = z
  .object({
    action: z.enum(['activate', 'activate-alias', 'promote', 'rollback', 'remove', 'remove-alias']),
    ttl_seconds: z.number().int().min(60).max(1800).optional(),
  })
  .strict();

const domainOperation = z.object({
  action: domainDelegationOfferSchema.shape.action,
  label: z.string().max(160),
  verification_path: z.enum(['verify-redirect', 'verify-alias', 'verify-primary']).nullable(),
});
const domainDates = {
  verified_at: z.string().nullable().optional(),
  tls_verified_at: z.string().nullable().optional(),
  staging_tls_verified_at: z.string().nullable().optional(),
};
const managedDomain = z.object({
  fqdn,
  address: z.string().nullable(),
  status: z.string(),
  ...domainDates,
});
const externalDomain = z.object({
  domain_id: z.string().uuid(),
  fqdn,
  mode: z.literal('external'),
  primary: z.boolean(),
  status: z.string(),
  tls_status: z.string(),
  access_url: z.string().url().nullable(),
  redirect_target: z.string().url().nullable(),
  expires_at: z.string(),
  redirect_verified_at: z.string().nullable().optional(),
  generation: z.number().int().positive(),
  ...domainDates,
  records: z.array(
    z.object({
      type: z.enum(['A', 'TXT']),
      name: z.string().max(253),
      value: z.string().max(253),
      ttl: z.number().int().positive(),
    }),
  ),
  guest_action: z
    .object({
      application: applicationId,
      authorization_after_handoff: z.literal('guest_signature_required'),
      operations: z.array(domainOperation),
    })
    .nullable(),
  publication_verification: z
    .enum(['verify-redirect', 'verify-alias', 'verify-primary'])
    .nullable(),
});
export const serviceDomainsSchema = z.object({
  primary: managedDomain.nullable(),
  active_primary: z.union([externalDomain, managedDomain]).nullable(),
  domains: z.array(externalDomain),
});

export const retainedAddressesSchema = z.object({
  addresses: z.array(
    z.object({
      address: z.string(),
      instance_id: z.uuid(),
      name: z.string(),
      domains: z.array(z.string()),
      reason: z.string(),
      retained_since: z.string().nullable(),
      next_check_at: z.string().nullable(),
      escalated: z.boolean(),
      error_code: z.string().nullable(),
    }),
  ),
});

export type RetainedAddress = z.infer<typeof retainedAddressesSchema>['addresses'][number];

export const domainAvailabilitySchema = z.object({
  fqdn,
  available: z.boolean(),
  provisional: z.literal(true),
});
export const domainAttachedSchema = z.object({ domain_id: z.string().uuid(), domain: fqdn });
export const domainStatusSchema = z.object({
  domain_id: z.string().uuid(),
  status: z.string(),
  tls_status: z.string().optional(),
  access_url: z.string().url().optional(),
  redirect_target: z.string().url().nullable().optional(),
  remove_external_records: z.literal(true).optional(),
});
const domainGrantSchema = z.object({
  grant_id: z.string().uuid(),
  service_id: z.string().uuid(),
  domain_id: z.string().uuid(),
  action: domainDelegationOfferSchema.shape.action,
  state: z.string(),
  expires_at: z.string(),
  execution_deadline: z.string().nullable().optional(),
  reconcile_after: z.string().nullable().optional(),
  next_action: z.string().nullable().optional(),
});
export const domainGrantsSchema = z.object({
  delegations: z.array(
    z.object({ domain_id: z.string().uuid().nullable().optional() }).passthrough(),
  ),
});
export const domainGrantListSchema = z.array(domainGrantSchema);
export const domainGrantOfferedSchema = domainGrantSchema.extend({
  state: z.literal('offered'),
  pairing_code: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
});
export const domainGrantRevokedSchema = z.object({
  state: z.literal('revoked'),
});

export type ServiceDomains = z.infer<typeof serviceDomainsSchema>;
export type DomainAvailability = z.infer<typeof domainAvailabilitySchema>;
export type DomainDelegationOffer = z.infer<typeof domainDelegationOfferSchema>;
export type DomainAttached = z.infer<typeof domainAttachedSchema>;
export type DomainStatus = z.infer<typeof domainStatusSchema>;
export type DomainVerificationAction = (typeof domainVerificationActions)[number];
export type DomainGrant = z.infer<typeof domainGrantSchema>;
export type DomainGrantOffered = z.infer<typeof domainGrantOfferedSchema>;
export type DomainGrantRevoked = z.infer<typeof domainGrantRevokedSchema>;

export const ownerActionSchema = z.enum([
  'set-model',
  'configure-telegram',
  'remove-telegram',
  'reauthenticate-openai-codex',
  'rotate-provider-credential',
  'configure-channel',
  'remove-channel',
  'create-backup',
  'restore-backup',
  'update-application',
  'rollback-application',
]);

export const ownerActionOfferSchema = z
  .object({
    action: ownerActionSchema,
    ttl_seconds: z.number().int().min(60).max(1800).default(900),
    provider: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z][a-z0-9-]*$/)
      .optional(),
    model_id: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/)
      .optional(),
    channel: z
      .string()
      .min(1)
      .max(32)
      .regex(/^[a-z][a-z0-9_-]*$/)
      .optional(),
    backup_id: z.string().uuid().optional(),
    target_recipe: z
      .string()
      .regex(/^[1-9][0-9]{0,2}$/)
      .optional(),
  })
  .strict()
  .superRefine((offer, context) => {
    const supplied = (...fields: Array<keyof typeof offer>) =>
      fields.some((field) => offer[field] !== undefined);
    const requireOnly = (
      required: Array<keyof typeof offer>,
      forbidden: Array<keyof typeof offer>,
    ) => {
      for (const field of required) {
        if (offer[field] === undefined)
          context.addIssue({
            code: 'custom',
            path: [field],
            message: 'Campo requerido para esta acción.',
          });
      }
      if (supplied(...forbidden))
        context.addIssue({
          code: 'custom',
          path: ['action'],
          message: 'La acción no admite esos parámetros.',
        });
    };
    const parameterFields = [
      'provider',
      'model_id',
      'channel',
      'backup_id',
      'target_recipe',
    ] as const;
    if (offer.action === 'set-model')
      requireOnly(['provider', 'model_id'], ['channel', 'backup_id', 'target_recipe']);
    else if (offer.action === 'rotate-provider-credential')
      requireOnly(['provider'], ['model_id', 'channel', 'backup_id', 'target_recipe']);
    else if (offer.action === 'restore-backup')
      requireOnly(['backup_id'], ['provider', 'model_id', 'channel', 'target_recipe']);
    else if (offer.action === 'configure-channel' || offer.action === 'remove-channel')
      requireOnly(['channel'], ['provider', 'model_id', 'backup_id', 'target_recipe']);
    else if (offer.action === 'update-application' || offer.action === 'rollback-application')
      requireOnly(['target_recipe'], ['provider', 'model_id', 'channel', 'backup_id']);
    else if (parameterFields.some((field) => offer[field] !== undefined))
      context.addIssue({
        code: 'custom',
        path: ['action'],
        message: 'La acción no admite parámetros adicionales.',
      });
  });

const ownerDelegationState = z.enum([
  'offered',
  'claimed',
  'running',
  'applied',
  'verified',
  'failed',
  'unknown',
  'revoked',
  'expired',
]);

export const ownerDelegationSchema = z
  .object({
    grant_id: z.string().uuid(),
    service_id: z.string().uuid(),
    domain_id: z.string().uuid().nullable(),
    instance_id: z.string().uuid(),
    application: z.string(),
    action: z.string(),
    expires_at: z.string(),
    state: ownerDelegationState,
    execution_deadline: z.string().nullable(),
    reconcile_after: z.string().nullable(),
    next_action: z.enum(['verify_publication', 'inspect_guest_and_report']).nullable(),
    reconcile_attempts: z.number().int(),
    reconciliation_error: z.string().nullable(),
    evidence: z.unknown().nullable(),
    events: z.array(
      z.object({ event: ownerDelegationState, occurred_at: z.string() }).passthrough(),
    ),
    created_at: z.string(),
    updated_at: z.string(),
  })
  .passthrough()
  .transform((grant) => {
    const safe = { ...grant };
    // A pairing code is returned only by the one-time POST offer, never by inventory reads.
    delete safe.pairing_code;
    return safe;
  });

export const ownerDelegationCapabilitiesSchema = z.record(z.string(), z.unknown());
export const serviceDelegationsSchema = z.object({
  delegations: z.array(ownerDelegationSchema),
  capabilities: ownerDelegationCapabilitiesSchema,
});

export const ownerDelegationOfferResultSchema = z
  .object({
    grant_id: z.string().uuid(),
    service_id: z.string().uuid(),
    domain_id: z.string().uuid().nullable(),
    instance_id: z.string().uuid(),
    application: z.string(),
    action: ownerActionSchema,
    expires_at: z.string(),
    scope: z.string(),
    identity_generation: z.string(),
    state: z.literal('offered'),
    pairing_code: z.string().min(1).max(128),
  })
  .passthrough();

export type OwnerAction = z.infer<typeof ownerActionSchema>;
export type OwnerActionOffer = z.infer<typeof ownerActionOfferSchema>;
export type OwnerDelegation = z.infer<typeof ownerDelegationSchema>;
export type ServiceDelegations = z.infer<typeof serviceDelegationsSchema>;
export type OwnerDelegationOfferResult = z.infer<typeof ownerDelegationOfferResultSchema>;

const publication = z
  .object({
    mode: z.enum(['managed_auto', 'managed_custom', 'external']).default('managed_auto'),
    domain: fqdn.optional(),
    subdomain: label.optional(),
    use_instance_name: z.boolean().optional(),
    fallback_managed_domain: z.literal(true).optional(),
  })
  .strict()
  .refine(({ mode, domain, subdomain, use_instance_name }) =>
    mode === 'external'
      ? Boolean(domain && !subdomain && !use_instance_name)
      : mode === 'managed_custom'
        ? !domain && Boolean(subdomain) !== Boolean(use_instance_name)
        : !domain && !subdomain && !use_instance_name,
  );

const channelSecrets = {
  telegram: ['telegram_bot_token'],
  whatsapp: [],
  whatsapp_cloud: [
    'whatsapp_cloud_access_token',
    'whatsapp_cloud_app_secret',
    'whatsapp_cloud_verify_token',
  ],
  discord: ['discord_bot_token'],
  slack: ['slack_bot_token', 'slack_app_token'],
} as const;
const allowlistPatterns = {
  telegram: /^[0-9]{1,20}$/,
  whatsapp: /^\+?[1-9][0-9]{5,14}$/,
  whatsapp_cloud: /^[1-9][0-9]{5,14}$/,
  discord: /^[0-9]{17,20}$/,
  slack: /^[UW][A-Z0-9]{8,20}$/,
};
const channel = z
  .object({
    id: z.enum(['telegram', 'whatsapp', 'whatsapp_cloud', 'discord', 'slack']),
    allowed_users: z.array(z.string().max(32)).min(1).max(100),
    phone_number_id: z
      .string()
      .regex(/^[0-9]{5,32}$/)
      .optional(),
    app_id: z
      .string()
      .regex(/^[0-9]{5,32}$/)
      .optional(),
    waba_id: z
      .string()
      .regex(/^[0-9]{5,32}$/)
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      new Set(data.allowed_users).size === data.allowed_users.length &&
      data.allowed_users.every((id) => allowlistPatterns[data.id].test(id)) &&
      (data.id === 'whatsapp_cloud'
        ? Boolean(data.phone_number_id && data.waba_id)
        : !data.phone_number_id && !data.app_id && !data.waba_id),
  );

const modelId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/);
const bootstrap = z
  .object({
    model: z
      .object({
        provider: z
          .enum([
            'openai-codex',
            'openai',
            'anthropic',
            'openrouter',
            'google',
            'nous',
            'xai',
            'deepseek',
            'openai-compatible',
            'cyberfuel-router',
          ])
          .optional(),
        model_id: modelId.optional(),
        auth_mode: z.enum(['api_key', 'oauth', 'later']),
        credentials_ref: z.literal('secret:provider_api_key').nullable().optional(),
        base_url: z
          .string()
          .max(512)
          .regex(/^https:\/\/[a-z0-9.-]+(?::443)?(?:\/[A-Za-z0-9_~.-]+)*\/?$/i)
          .nullable()
          .optional(),
      })
      .strict()
      // `later`: el agente se instala sin proveedor y se conecta después.
      .refine((m) =>
        m.auth_mode === 'later'
          ? !m.provider && !m.model_id && !m.credentials_ref && !m.base_url
          : Boolean(m.model_id) &&
            (m.auth_mode === 'oauth'
              ? m.provider === 'openai-codex' && !m.credentials_ref && !m.base_url
              : Boolean(m.provider) &&
                m.provider !== 'openai-codex' &&
                Boolean(m.credentials_ref) &&
                (m.provider === 'openai-compatible') === Boolean(m.base_url)),
      ),
    agent: z
      .object({
        display_name: z
          .string()
          .min(1)
          .max(80)
          .refine((value) =>
            [...value].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127),
          ),
        language: z.string().regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,4}$/),
        timezone: z
          .string()
          .max(100)
          .regex(/^[A-Za-z_+-]+(\/[A-Za-z0-9_+-]+)*$/),
      })
      .strict(),
    channels: z.array(channel).max(5).optional(),
    web_username: z
      .string()
      .regex(/^[a-z][a-z0-9_.-]{2,31}$/)
      .optional(),
    wizard: z
      .object({
        step: z
          .enum(['select_auth', 'collect_credentials', 'bootstrap', 'verify', 'complete'])
          .optional(),
        locale: z
          .string()
          .max(23)
          .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,4}$/)
          .optional(),
        flow_id: z
          .string()
          .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/)
          .optional(),
        metadata: z
          .record(z.string(), z.union([z.string().max(256), z.number().int().safe(), z.boolean()]))
          .refine(
            (entries) =>
              Object.keys(entries).length <= 32 &&
              Object.keys(entries).every(
                (key) =>
                  /^[A-Za-z][A-Za-z0-9_.:-]{0,63}$/.test(key) &&
                  !/(token|secret|password|api_key|apikey)/i.test(key),
              ),
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const secrets = z
  .object({
    provider_api_key: z
      .string()
      .min(10)
      .max(4096)
      .regex(/^[A-Za-z0-9._~+/-]+=*$/)
      .optional(),
    telegram_bot_token: z
      .string()
      .regex(/^[0-9]{5,20}:[A-Za-z0-9_-]{20,256}$/)
      .optional(),
    discord_bot_token: z
      .string()
      .regex(/^[A-Za-z0-9._-]{20,4096}$/)
      .optional(),
    slack_bot_token: z
      .string()
      .regex(/^xoxb-[A-Za-z0-9-]{16,512}$/)
      .optional(),
    slack_app_token: z
      .string()
      .regex(/^xapp-[A-Za-z0-9-]{16,512}$/)
      .optional(),
    whatsapp_cloud_access_token: z
      .string()
      .regex(/^[A-Za-z0-9._~+/=-]{20,4096}$/)
      .optional(),
    whatsapp_cloud_app_secret: z
      .string()
      .regex(/^[A-Fa-f0-9]{32,128}$/)
      .optional(),
    whatsapp_cloud_verify_token: z
      .string()
      .regex(/^[A-Za-z0-9_.-]{16,256}$/)
      .optional(),
    admin_password: z.string().min(12).max(1024).optional(),
    owner_password: z
      .string()
      .min(12)
      .max(1024)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/)
      .optional(),
    web_password: z
      .string()
      .min(12)
      .max(128)
      .regex(/^[\x21-\x26\x28-\x5B\x5D-\x7E]+$/)
      .optional(),
  })
  .strict();

export const serviceCreateRequestSchema = z
  .object({
    connectionId: z.string().uuid(),
    testCampaignRunId: testCampaignRunIdSchema.optional(),
    application_id: applicationId,
    instance: serviceInstanceRequestSchema.refine(
      (instance) =>
        instance.start_on_create &&
        Boolean(instance.access.root_password || instance.access.ssh_public_keys.length),
      'Se requiere arranque y una credencial SSH inicial.',
    ),
    configuration: z
      .object({
        domain: fqdn.optional(),
        access_mode: z.enum(['domain', 'ip']).default('domain'),
        agent_mode: z.literal('connected').optional(),
        admin_user: z
          .string()
          .regex(/^[a-z][a-z0-9_-]{0,31}$/)
          .optional(),
        owner_email: z.string().email().max(254).optional(),
        owner_first_name: z.string().trim().min(1).max(80).optional(),
        owner_last_name: z.string().trim().min(1).max(80).optional(),
        model: modelId.optional(),
        telegram_allowed_users: z.array(z.number().int().positive().safe()).max(100).optional(),
        agent_bootstrap: bootstrap.optional(),
      })
      .strict(),
    publication: publication.optional(),
    management: z
      .object({
        mode: z.enum(['managed', 'self_managed']),
        scope: z.array(z.string().min(1).max(64)).max(64).optional(),
      })
      .strict()
      .superRefine((value, ctx) => {
        if (value.mode === 'self_managed' && value.scope?.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['scope'],
            message: 'Self-managed no puede conceder permisos de administración a IACP.',
          });
        }
        if (value.mode === 'managed' && !value.scope?.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['scope'],
            message: 'Managed requiere al menos un permiso publicado por IACP.',
          });
        }
        if (value.scope && new Set(value.scope).size !== value.scope.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['scope'],
            message: 'No repitas permisos de administración.',
          });
        }
      })
      .optional(),
    secrets: secrets.optional(),
    router_reference: z.string().uuid().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const { configuration: config, secrets: provided = {}, application_id: app, instance } = value;
    const reject = (path: string, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    const agent = config.agent_bootstrap;
    if (
      (config.access_mode === 'ip' && (config.domain || value.publication)) ||
      (value.publication && (config.domain || instance.network_profile === 'lab_dhcp'))
    )
      reject('publication', 'La publicación requiere dominio gestionado y red WAN.');
    const owners = [
      config.owner_email,
      config.owner_first_name,
      config.owner_last_name,
      provided.owner_password,
    ];
    if (owners.some(Boolean) && (app !== 'n8n' || !owners.every(Boolean)))
      reject('configuration', 'Los datos del propietario de n8n se indican juntos.');
    if (provided.admin_password && app !== 'nextcloud')
      reject('secrets', 'La contraseña de administrador aplica a Nextcloud.');
    if (provided.web_password && !['hermes', 'openclaw'].includes(app))
      reject('secrets', 'La contraseña de acceso web aplica únicamente a Hermes y OpenClaw.');
    if (config.agent_bootstrap?.web_username && !['hermes', 'openclaw'].includes(app))
      reject(
        'configuration.agent_bootstrap.web_username',
        'El usuario web aplica únicamente a Hermes y OpenClaw.',
      );
    if (!isWebApplication(app) && !agent)
      reject('configuration', 'Se requiere el bootstrap de agente publicado en el catálogo.');
    if (
      agent &&
      (isWebApplication(app) ||
        config.domain ||
        config.access_mode !== 'domain' ||
        config.model ||
        config.telegram_allowed_users?.length ||
        instance.network_profile === 'lab_dhcp' ||
        !/^[a-z]/.test(instance.name))
    )
      reject('configuration', 'El bootstrap requiere un agente y publicación WAN gestionada.');
    const channels = (agent?.channels ?? []).map(({ id }) => id);
    if (
      new Set(channels).size !== channels.length ||
      (app === 'openclaw' && channels.some((id) => id === 'whatsapp' || id === 'whatsapp_cloud'))
    )
      reject('configuration', 'Canales repetidos o incompatibles con el bootstrap.');
    const required = new Set(channels.flatMap((id) => [...channelSecrets[id]]));
    if (
      Object.values(channelSecrets)
        .flat()
        .some((key) => Boolean(provided[key]) !== required.has(key))
    )
      reject('secrets', 'Cada canal requiere exactamente sus credenciales.');
    if (Boolean(provided.provider_api_key) !== (agent?.model.auth_mode === 'api_key'))
      reject('secrets', 'BYOK requiere credencial y OAuth se autoriza en el invitado.');
    if (
      value.router_reference &&
      (agent?.model.provider !== 'cyberfuel-router' ||
        !/^sk-[A-Za-z0-9_-]{20,200}$/.test(provided.provider_api_key ?? ''))
    )
      reject('router_reference', 'Se requiere una clave virtual del AI Router.');
  });
export type ServiceCreateRequest = z.infer<typeof serviceCreateRequestSchema>;

export const apiExplorerReadRequestSchema = z
  .object({
    connectionId: z.string().uuid(),
    operationId: z.string().trim().min(1).max(128),
    pathParams: z.record(z.string().min(1).max(128), z.string().max(256)).default({}),
    queryParams: z.record(z.string().min(1).max(128), z.string().max(256)).default({}),
  })
  .strict()
  .refine(
    (input) =>
      Object.keys(input.pathParams).length <= 16 && Object.keys(input.queryParams).length <= 32,
    'La solicitud excede el número permitido de parámetros.',
  );
export type ApiExplorerReadRequest = z.infer<typeof apiExplorerReadRequestSchema>;

export const agentReauthenticationSchema = z
  .discriminatedUnion('mode', [
    z
      .object({
        mode: z.literal('subscription'),
        model_id: z
          .string()
          .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/)
          .optional(),
      })
      .strict(),
    z
      .object({
        mode: z.literal('api_key'),
        provider: z
          .enum([
            'openai',
            'anthropic',
            'openrouter',
            'google',
            'nous',
            'xai',
            'deepseek',
            'openai-compatible',
            'cyberfuel-router',
          ])
          .optional(),
        base_url: z
          .string()
          .max(512)
          .regex(/^https:\/\/[a-z0-9.-]+(?::443)?(?:\/[A-Za-z0-9_~.-]+)*\/?$/i)
          .optional(),
        model_id: modelId.optional(),
        provider_api_key: z
          .string()
          .min(10)
          .max(4096)
          .regex(/^[A-Za-z0-9._~+/-]+=*$/),
      })
      .strict(),
  ])
  .refine(
    (input) =>
      input.mode === 'subscription' ||
      (input.provider === 'openai-compatible') === Boolean(input.base_url),
  );
export type AgentReauthentication = z.infer<typeof agentReauthenticationSchema>;

export const agentConnectionsSchema = z
  .object({
    channels: z.array(channel).max(5).optional(),
    remove_channels: z
      .array(z.enum(['telegram', 'whatsapp', 'whatsapp_cloud', 'discord', 'slack']))
      .max(5)
      .optional(),
    secrets: secrets.omit({ provider_api_key: true, admin_password: true, owner_password: true }),
  })
  .strict()
  .refine((input) => {
    const add = (input.channels ?? []).map(({ id }) => id);
    const remove = input.remove_channels ?? [];
    const expected = new Set<string>(add.flatMap((id) => [...channelSecrets[id]]));
    return (
      add.length + remove.length > 0 &&
      new Set([...add, ...remove]).size === add.length + remove.length &&
      expected.size === Object.keys(input.secrets).length &&
      Object.keys(input.secrets).every((key) => expected.has(key))
    );
  });
export type AgentConnections = z.infer<typeof agentConnectionsSchema>;

export const serviceRecoveryRequestSchema = z
  .object({
    connectionId: z.string().uuid(),
    previous_execution_stopped: z.boolean().default(false),
  })
  .strict();
export type ServiceRecoveryRequest = z.infer<typeof serviceRecoveryRequestSchema>;

export const instanceDeleteRequestSchema = z.object({ confirm: z.literal(true) }).strict();
export type InstanceDeleteRequest = z.infer<typeof instanceDeleteRequestSchema>;

export const connectionResourceQuerySchema = z.object({
  connectionId: z.string().uuid(),
});
export type ConnectionResourceQuery = z.infer<typeof connectionResourceQuerySchema>;

export const capabilitySchema = z.object({
  name: z.string(),
  available: z.boolean(),
  source: z.enum(['openapi', 'server', 'not-published', 'unknown']),
  reason: z.string().nullable(),
});
export type Capability = z.infer<typeof capabilitySchema>;

export const activationRequestSchema = z.object({
  action: z.literal('activate'),
  confirmSingleTenant: z.boolean(),
});
export type ActivationRequest = z.infer<typeof activationRequestSchema>;

export const connectionErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  retryable: z.boolean(),
  correlationId: z.string().nullable(),
});
export type ConnectionError = z.infer<typeof connectionErrorSchema>;

export function displayPublishedValue(value: unknown, fallback = 'No publicado'): string {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return String(value);
}

export function displayDependencyState(
  value: Connection['dependencies'],
): 'Publicado' | 'No publicado' | 'Desconocido' {
  if (value === 'published') return 'Publicado';
  if (value === 'not-published') return 'No publicado';
  return 'Desconocido';
}

const managementMode = z.enum(['managed', 'self_managed']);
const managementRef = '#/components/schemas/ManagementConfiguration';
const schemaRef = z.object({ $ref: z.string().optional() });

const serviceManagementContract = z.object({
  paths: z.object({
    '/v1/service-instances': z.object({
      post: z.object({
        requestBody: z.object({
          content: z.object({
            'application/json': z.object({
              schema: z.object({ $ref: z.literal('#/components/schemas/ServiceCreateRequest') }),
            }),
          }),
        }),
      }),
    }),
  }),
  components: z.object({
    schemas: z.object({
      ServiceCreateRequest: z.object({
        required: z.array(z.string()).optional(),
        properties: z.object({
          management: schemaRef.extend({ anyOf: z.array(schemaRef).optional() }),
        }),
      }),
      ManagementConfiguration: z.object({
        properties: z.object({
          mode: z.object({ enum: z.array(managementMode), default: managementMode.optional() }),
          scope: z.object({ items: z.object({ enum: z.array(z.string()) }) }).optional(),
        }),
      }),
    }),
  }),
});

export function publishedServiceManagement(document: unknown) {
  const parsed = serviceManagementContract.safeParse(document);
  if (!parsed.success) return { modes: [], scopes: [], ownerAdministrationDefault: false };
  const { ServiceCreateRequest: request, ManagementConfiguration: configuration } =
    parsed.data.components.schemas;
  const management = request.properties.management;
  const direct = management.$ref === managementRef && management.anyOf === undefined;
  if (!direct && !management.anyOf?.some((item) => item.$ref === managementRef))
    return { modes: [], scopes: [], ownerAdministrationDefault: false };
  const { mode, scope } = configuration.properties;
  return {
    modes: [...new Set(mode.enum)],
    scopes: [...new Set(scope?.items.enum ?? [])],
    ownerAdministrationDefault:
      direct &&
      request.required !== undefined &&
      !request.required.includes('management') &&
      mode.default === 'managed' &&
      mode.enum.includes('managed'),
  };
}

export function publishedManagementModes(document: unknown) {
  return publishedServiceManagement(document).modes;
}

export function publishedManagementScopes(document: unknown) {
  return publishedServiceManagement(document).scopes;
}
