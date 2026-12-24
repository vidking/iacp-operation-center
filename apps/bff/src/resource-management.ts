import { createHash } from 'node:crypto';
import { domainDelegationOfferSchema } from '@iacoc/contracts';
import { z } from 'zod';

const servicePath = '/v1/service-instances/{service_id}';

export const managementRoutes = {
  releases: ['GET', servicePath + '/releases'],
  releaseChange: ['POST', servicePath + '/release-operations'],
  management: ['GET', servicePath + '/management'],
  revokeManagement: ['DELETE', servicePath + '/management'],
  projects: ['GET', servicePath + '/docker/projects'],
  projectVariables: ['GET', servicePath + '/docker/projects/{name}'],
  revealProjectVariable: [
    'GET',
    servicePath + '/docker/projects/{name}/environment/{variable}/reveal',
  ],
  applyProjectVariables: ['PATCH', servicePath + '/docker/projects/{name}/environment'],
  environment: ['GET', servicePath + '/environment'],
  revealEnvironmentSecret: ['GET', servicePath + '/environment/{name}/reveal'],
  application: ['POST', servicePath + '/guest-operations'],
  docker: ['POST', servicePath + '/docker/operations'],
  operation: ['GET', '/v1/guest-operations/{guest_operation_id}'],
  validateEnvironment: ['POST', servicePath + '/environment/validate'],
  applyEnvironment: ['PATCH', servicePath + '/environment'],
  validateProject: ['POST', servicePath + '/docker/projects/validate'],
  createProject: ['POST', servicePath + '/docker/projects'],
  applyDomain: ['POST', servicePath + '/domains/{domain_id}/apply'],
  removeProject: ['DELETE', servicePath + '/docker/projects/{name}'],
  applicationSchema: ['GET', '/v1/application-schemas/{application_id}'],
  updateProject: ['PUT', servicePath + '/docker/projects/{name}'],
  applicationRemovalImpact: ['GET', servicePath + '/application/removal'],
  removeApplication: ['POST', servicePath + '/application/removal'],
} as const;

export type ManagementRoute = keyof typeof managementRoutes;

const recipe = z.string().regex(/^[1-9][0-9]{0,2}$/);
export const releaseChange = z
  .object({
    action: z.enum(['update', 'rollback']),
    target_recipe: recipe,
  })
  .strict();

export const releaseEvidence = z.object({
  service_id: z.uuid(),
  application_id: z.string(),
  current_recipe: z.string(),
  transitions: z.array(
    releaseChange
      .extend({
        source_version: z.string(),
        target_version: z.string(),
        required_scope: z.enum(['update-application', 'rollback']),
        permitted: z.boolean(),
        available: z.boolean(),
        precondition: z.string().nullable(),
      })
      .strip(),
  ),
});

export const applicationAction = z.union([
  z.object({ action: z.enum(['status', 'start', 'stop', 'restart', 'recreate']) }).strict(),
  z
    .object({
      action: z.literal('logs'),
      service: z
        .string()
        .regex(/^[a-z0-9][a-z0-9_-]{0,62}$/)
        .optional(),
      tail: z.number().int().min(1).max(500).optional(),
    })
    .strict(),
]);

const container = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/);
const project = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,62}$/);

export const dockerAction = z.union([
  z.object({ action: z.literal('inventory') }).strict(),
  z
    .object({
      action: z.enum(['logs', 'inspect']),
      container,
      tail: z.number().int().min(1).max(500).optional(),
    })
    .strict(),
  z
    .object({
      action: z.enum(['compose', 'start', 'stop', 'restart', 'recreate', 'redeploy', 'pull']),
      project,
    })
    .strict(),
]);

const variableName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/);
export const environmentChange = z
  .object({
    set: z
      .array(
        z.union([
          z
            .object({
              name: variableName,
              value: z.string().min(1).max(8192),
              sensitive: z.boolean(),
            })
            .strict(),
          z
            .object({ name: variableName, generate: z.literal(true), sensitive: z.literal(true) })
            .strict(),
        ]),
      )
      .max(64),
    unset: z.array(variableName).max(64),
    expected_revision: z.number().int().nonnegative(),
  })
  .strict();

export const projectNameSchema = z.string().regex(/^[a-z][a-z0-9-]{0,30}$/);

export const projectVariableChange = environmentChange.extend({ name: projectNameSchema });

export const projectChange = z
  .object({
    name: projectNameSchema,
    compose: z.string().min(1).max(16384),
  })
  .strict();

/** Crear o validar admite el Compose o una URL https desde la que IACP lo importa. */
export const projectImport = z.union([
  projectChange,
  z
    .object({
      name: projectNameSchema,
      source_url: z.string().url().max(2000).startsWith('https://'),
    })
    .strict(),
]);

export const projectUpdate = projectChange.extend({
  expected_revision: z.number().int().nonnegative(),
});

export const domainChange = z
  .object({ domainId: z.uuid(), change: domainDelegationOfferSchema.shape.action })
  .strict();
export const projectRemove = projectChange.pick({ name: true }).strict();

export const applicationRemovalRequest = z
  .object({
    confirm_service_id: z.uuid(),
    delete_data: z.boolean(),
  })
  .strict();

export const applicationInstallRequest = z
  .object({
    application_id: z.enum(['nextcloud', 'n8n', 'hermes', 'openclaw']),
    configuration: z.record(z.string(), z.unknown()).optional(),
    secrets: z.record(z.string(), z.string().max(8192)).optional(),
    publication: z.record(z.string(), z.unknown()).nullable().optional(),
    management: z
      .object({
        mode: z.enum(['managed', 'self_managed']),
        scope: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).optional(),
      })
      .strict()
      .optional(),
    router_reference: z.uuid().nullable().optional(),
  })
  .strict();

/**
 * En un VPS existente, n8n y Nextcloud con dominio usan el proxy compartido de la KVM. Con proxy propio
 * (el valor por defecto del orquestador) chocan en 80/443 con las rutas Docker y con otras aplicaciones.
 */
export function withSharedEdge(
  request: z.infer<typeof applicationInstallRequest>,
  contract: unknown,
): z.infer<typeof applicationInstallRequest> {
  const schemas = (contract as { components?: { schemas?: Record<string, unknown> } })?.components
    ?.schemas;
  const published = JSON.stringify(schemas?.ApplicationConfiguration ?? '').includes('"edge_mode"');
  const configuration = request.configuration ?? {};
  if (
    !published ||
    !['n8n', 'nextcloud'].includes(request.application_id) ||
    (configuration.access_mode ?? 'domain') !== 'domain' ||
    configuration.edge_mode !== undefined
  )
    return request;
  return { ...request, configuration: { ...configuration, edge_mode: 'shared' } };
}

export const applicationRemovalImpactEvidence = z
  .object({
    service_id: z.uuid(),
    instance_id: z.string().min(1),
    application_id: z.enum(['nextcloud', 'n8n', 'hermes', 'openclaw']),
    operation: z.literal('application_remove'),
    destroys_vm: z.literal(false),
    destructive: z.literal(true),
    available: z.boolean(),
    unavailable_reason: z.string().nullable(),
    confirmation: z.object({
      required: z.literal(true),
      field: z.literal('confirm_service_id'),
      value: z.uuid(),
    }),
    options: z.object({
      delete_data: z.object({
        default: z.boolean(),
        when_true: z.string(),
        when_false: z.string(),
      }),
    }),
    impact: z.record(z.string(), z.unknown()),
  })
  .passthrough();

export const applicationSchemaEvidence = z.object({
  application_id: z.string(),
  schema_version: z.string(),
  requires_management_mode: z.literal('managed'),
  apply_action: z.literal('recreate'),
  recreated_services: z.array(z.string()),
  fields: z.array(
    z.object({
      name: variableName,
      type: z.string(),
      description: z.string(),
      editable: z.boolean(),
      sensitive: z.boolean().optional(),
      enum: z.array(z.string()).optional(),
      pattern: z.string().max(512).optional(),
      adapter: z.string().max(64).optional(),
      requires: z.array(z.string()).optional(),
    }),
  ),
  reserved: z.array(z.string()),
  capabilities: z.array(z.string()),
});

const operationStatus = z.enum(['queued', 'running', 'succeeded', 'failed']);
export const guestOperation = z.object({
  service_id: z.uuid(),
  guest_operation_id: z.uuid(),
  action: z.string(),
  status: operationStatus,
  created_at: z.string().optional(),
  finished_at: z.string().nullable().optional(),
  result: z.unknown().optional(),
  error: z.string().nullable().optional(),
});

export const managementEvidence = z.object({
  service_id: z.uuid(),
  mode: z.enum(['managed', 'self_managed']),
  available: z.boolean(),
  unavailable_reason: z.string().nullable(),
  actions: z.array(z.string()),
  scope: z.array(z.string().regex(/^[a-z][a-z0-9-]{0,63}$/)).optional(),
  lifecycle_actions: z.array(z.string()).optional(),
  operations: z.array(guestOperation.omit({ result: true })),
});

const applicationActionScopes: Record<string, string> = {
  status: 'monitoring',
  logs: 'logs',
  start: 'restart',
  stop: 'restart',
  restart: 'restart',
  recreate: 'recreate',
};

export function availableApplicationActions(evidence: z.infer<typeof managementEvidence>) {
  const scope = evidence.scope;
  if (!scope) return evidence.actions;
  return evidence.actions.filter((action) => {
    const required = applicationActionScopes[action];
    return typeof required === 'string' && scope.includes(required);
  });
}

const variable = z
  .object({
    name: z.string(),
    value: z.string().nullable(),
    sensitive: z.boolean(),
    masked: z.boolean(),
  })
  .transform((entry) => ({
    ...entry,
    value: entry.sensitive || entry.masked ? null : entry.value,
  }));

export const projectVariableEvidence = z.object({
  name: projectNameSchema,
  revision: z.number().int().nonnegative(),
  variables: z.array(variable),
});

export const projectVariableRevealRequest = z
  .object({ project: projectNameSchema, name: variableName })
  .strict();
export const projectVariableRevealEvidence = z
  .object({
    project: projectNameSchema,
    name: variableName,
    sensitive: z.boolean(),
    value: z.string().max(8192),
  })
  .strict();

export const openClawAccessLinkRequestEvidence = z
  .object({
    guest_operation_id: z.uuid(),
    status: operationStatus,
    idempotency_key: z.string().max(128).optional(),
  })
  .strict()
  // IACP repite la clave de idempotencia; el navegador no la necesita.
  .transform(({ guest_operation_id, status }) => ({ guest_operation_id, status }));
export const openClawAccessLinkEvidence = z
  .object({
    service_id: z.uuid(),
    url: z.string().url().max(4096),
    expires_at: z.string().datetime({ offset: true }),
    single_use: z.literal(true),
  })
  .strict();

/** El enlace de un solo uso es opaco: solo se exige HTTPS, el dominio del servicio y vigencia. */
export function usableAccessLink(
  link: { url: string; expires_at: string },
  domain: unknown,
  now = Date.now(),
) {
  const url = URL.parse(link.url);
  return Boolean(
    url &&
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    url.hostname === domain &&
    Date.parse(link.expires_at) > now,
  );
}

export const environmentEvidence = z.object({
  service_id: z.uuid(),
  available: z.boolean(),
  unavailable_reason: z.string().nullable(),
  revision: z.number().int().nonnegative(),
  variables: z.array(variable),
  last_change: z.object({ status: operationStatus }).nullable(),
});

export const environmentSecretRevealRequest = z.object({ name: variableName }).strict();
export const environmentSecretRevealEvidence = z
  .object({
    service_id: z.uuid(),
    name: variableName,
    sensitive: z.literal(true),
    value: z.string().max(8192),
  })
  .strict();

export const projectEvidence = z.object({
  service_id: z.uuid(),
  available: z.boolean(),
  unavailable_reason: z.string().nullish(),
  projects: z.array(
    z.object({
      name: project,
      revision: z.number().int().nonnegative(),
      services: z.array(z.string()),
      published_ports: z.array(z.number()),
    }),
  ),
});

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function operationFingerprint(
  document: unknown,
  method: string,
  path: string,
  options: { ignoreDocumentation?: boolean } = {},
) {
  const root = record(document);
  const item = record(record(root?.paths)?.[path]);
  const operation = record(item?.[method.toLowerCase()]);
  if (!operation) return null;
  const seen = new Set<string>();
  const documentationKeys = options.ignoreDocumentation
    ? new Set(['description', 'summary', 'title', 'externalDocs', 'example', 'examples'])
    : new Set<string>();
  function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    const object = record(value);
    if (!object) return value;
    if (typeof object.$ref === 'string' && object.$ref.startsWith('#/components/')) {
      const ref = object.$ref;
      if (!seen.has(ref)) {
        seen.add(ref);
        const target = ref
          .slice(2)
          .split('/')
          .reduce<unknown>((parent, key) => record(parent)?.[key], root);
        return { ref, schema: canonical(target) };
      }
    }
    return Object.fromEntries(
      Object.keys(object)
        .filter((key) => !documentationKeys.has(key))
        .sort()
        .map((key) => [key, canonical(object[key])]),
    );
  }
  const contract = {
    parameters: item?.parameters,
    security: operation.security ?? root?.security,
    securitySchemes: record(root?.components)?.securitySchemes,
    operation,
  };
  return createHash('sha256')
    .update(JSON.stringify(canonical(contract)))
    .digest('hex');
}

export const projectDefinitionRequest = z
  .object({
    project: projectNameSchema,
    revision: z.number().int().positive().optional(),
    history: z.literal(true).optional(),
  })
  .strict()
  .refine((value) => !(value.history && value.revision));
export const projectHistoryEvidence = z.object({
  project: projectNameSchema,
  current_revision: z.number().int().nonnegative(),
  revisions: z.array(
    z.object({
      revision: z.number().int().positive(),
      applied_at: z.union([z.string().max(64), z.number()]).nullable(),
    }),
  ),
});
/** Only the Compose source is forwarded; variables and the parsed document stay on the server. */
export const projectDefinitionEvidence = z.object({
  revision: z.number().int().nonnegative(),
  compose: z.string().max(65_536),
});
