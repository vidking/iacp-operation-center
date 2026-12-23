import { z } from 'zod';
import { projectNameSchema } from './resource-management';

/** Rutas de publicación de proyectos Compose (contrato IACP 607bc22). */
export const dockerRouteFingerprints = {
  service: {
    list: '61f2c4ba46182f20dca10fa0bb71592d356cf3082fb15ac2e84346791e9a05b7',
    create: '9becbb251531c7e24d7b4a9884f10c95d56200a887ce3fc021a5367beb11493f',
    read: '030bf1e06ceac92162890b03c7ed36e13bde3f26700b8ca5451e6d705c8da15f',
    remove: 'b9674ec90ffe95a3e8813aeeb74407c434cba90cd1d480c2280420f1e748b8d9',
    publish: 'b1602ebe58d354f599b13ca769c79c61c9972292c2139de11270c7dc01488668',
  },
  instance: {
    list: '2f26286894853db563253c1d9cb9583ba8dc7049191d658594b3e70abd972e2b',
    create: '30e916aeb0f7ed61b736966ec36bae66e02efd48afce37e878ca1f82add6734e',
    read: '807f5ce7b160ea59877fd50553fa1de6ee545df9978aa206f0e4275ab7ca5ee8',
    remove: '441afbcda9127adcf5b7318c7168f7de07126a468a61554a26daaa47ae17931c',
    publish: '432659bf27ddaedbe25bfb91c72e0655f08c5f46ed3440377b1c8771525007ae',
  },
} as const;

const dns = z
  .string()
  .max(253)
  .regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i);

export const dockerRouteInput = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list'), project: projectNameSchema }).strict(),
  z
    .object({
      action: z.literal('create'),
      project: projectNameSchema,
      service: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/),
      port: z.number().int().min(1).max(65535),
      subdomain: z.string().min(1).max(40).optional(),
      domain: dns.optional(),
      https: z.boolean(),
    })
    .strict(),
  z
    .object({
      action: z.enum(['check', 'publish', 'remove']),
      project: projectNameSchema,
      route: z.uuid(),
    })
    .strict(),
]);

export const dockerRouteEvidence = z.object({
  route_id: z.uuid(),
  project: projectNameSchema,
  service: z.string().max(63),
  port: z.number().int(),
  domain: z.string().max(253),
  mode: z.enum(['managed', 'subdomain', 'external']),
  https: z.union([z.boolean(), z.number()]).transform(Boolean),
  status: z.string().max(32),
  error: z.string().max(200).nullable(),
  url: z.string().max(300).nullable(),
  certificate: z
    .object({
      issuer: z.string().max(200).nullable().optional(),
      valid_until: z.string().max(64).nullable().optional(),
      served_now: z.boolean().optional(),
    })
    .nullable(),
  records: z
    .array(
      z.object({
        type: z.enum(['A', 'TXT']),
        name: z.string().max(300),
        value: z.string().max(300),
        ttl: z.number(),
      }),
    )
    .optional(),
});

export const dockerRouteListing = z.object({
  project: projectNameSchema,
  max_routes: z.number().int(),
  routes: z.array(dockerRouteEvidence),
});

export const dockerRouteAccepted = z.object({
  route: dockerRouteEvidence.optional(),
  route_id: z.uuid().optional(),
  guest_operation_id: z.uuid().nullable(),
  status: z.string().max(32),
});
