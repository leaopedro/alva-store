import { z } from 'zod';

export const CONTRACT_VERSION = 'v1' as const;
export const categories = ['tudo', 'beachwear', 'moda', 'pratas', 'acessorios'] as const;
export const orders = ['destaques', 'menor-preco', 'maior-preco'] as const;
export const CatalogQuerySchema = z.object({
  categoria: z.enum(categories).catch('tudo').default('tudo'),
  q: z.string().trim().max(120).default(''),
  ordem: z.enum(orders).catch('destaques').default('destaques'),
}).strict();
export const SlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160);
// Responses strip unknown additive fields so existing v1 clients survive backend-first rollout.
export const MoneySchema = z.object({ currency: z.literal('BRL'), minor: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER) });
export const ImageSchema = z.object({ url: z.string().max(2048), alt: z.string().max(500), width: z.number().int().positive(), height: z.number().int().positive() });
export const ProductSchema = z.object({
  id: z.string().min(1).max(160), slug: SlugSchema, name: z.string().min(1).max(500),
  category: z.enum(['beachwear', 'moda', 'pratas', 'acessorios']), description: z.string().max(10000),
  images: z.array(ImageSchema).max(20),
  variants: z.array(z.object({ id: z.string().min(1).max(160), sku: z.string().min(1).max(160), options: z.array(z.object({ name: z.string().max(100), value: z.string().max(100) })).max(10), price: MoneySchema, availability: z.enum(['available', 'unavailable']) })).min(1).max(500),
  decorativeSwatches: z.array(z.object({ label: z.string().max(100), color: z.string().regex(/^#[a-fA-F0-9]{6}$/) })).max(20),
  tags: z.array(z.string().max(100)).max(20), characteristics: z.array(z.object({ label: z.string().max(100), value: z.string().max(1000) })).max(50),
});
export const CatalogResponseSchema = z.object({ products: z.array(ProductSchema).max(500), total: z.number().int().nonnegative(), nextCursor: z.string().max(500).nullable() });
export const ErrorResponseSchema = z.object({ error: z.object({ code: z.enum(['unavailable', 'not_found', 'invalid_request', 'unauthorized', 'forbidden', 'too_large', 'timeout']), message: z.string().max(300), reference: z.string().uuid() }) });
export const HealthResponseSchema = z.object({ status: z.literal('ok'), contractVersion: z.literal(CONTRACT_VERSION) });
export const ContextSchema = z.string().uuid();
export const CreateCartSchema = z.object({ variantId: z.string().min(1).max(160), quantity: z.number().int().min(1).max(999), context: ContextSchema }).strict();
export const AddCartLineSchema = CreateCartSchema.extend({ reviewToken: z.string().min(1).max(2048) });
export const SetCartQuantitySchema = z.object({ quantity: z.number().int().min(0).max(999), reviewToken: z.string().min(1).max(2048), context: ContextSchema }).strict();
export const CheckoutRequestSchema = z.object({ reviewToken: z.string().min(1).max(2048) }).strict();
export const NewsletterRequestSchema = z.object({ email: z.email().max(254), policyReference: z.string().min(1).max(160) }).strict();
export type Product = z.infer<typeof ProductSchema>;
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;
export type CatalogResponse = z.infer<typeof CatalogResponseSchema>;
export type ApiError = z.infer<typeof ErrorResponseSchema>;
