import { z } from 'zod';

/** Un VPS, tenga o no una aplicación encima. Es el único recurso de IACoC 3.0. */
export const productSchema = z.enum(['kvm', 'nextcloud', 'n8n', 'hermes', 'openclaw']);
export type Product = z.infer<typeof productSchema>;

export const serverSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  plan: z.string().nullable(),
  addresses: z.array(z.string()),
  product: productSchema,
  serviceId: z.string().nullable(),
  applicationStatus: z.string().nullable(),
  url: z.string().nullable(),
});
export type Server = z.infer<typeof serverSchema>;

export const serverListSchema = z.object({ items: z.array(serverSchema) });
export const serverDetailSchema = z.object({ item: serverSchema });
