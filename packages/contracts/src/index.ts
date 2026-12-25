import { z } from 'zod';

export const CONTRACT_VERSION = 'v1' as const;
export const CART_COOKIE_NAME = '__Host-alva-cart';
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
export const ErrorResponseSchema = z.object({ error: z.object({ code: z.enum([
  'unavailable', 'not_found', 'invalid_request', 'unauthorized', 'forbidden', 'too_large', 'timeout',
  'cart_invalid', 'cart_missing', 'cart_conflict', 'cart_locked', 'invalid_variant', 'price_changed', 'quantity_limit',
]), message: z.string().max(300), reference: z.string().uuid() }) });
export const HealthResponseSchema = z.object({ status: z.literal('ok'), contractVersion: z.literal(CONTRACT_VERSION) });
export const ContextSchema = z.uuid();
export const LineRefSchema = z.string().regex(/^[A-Za-z0-9_-]{1,160}$/);
const ReviewTokenSchema = z.string().min(1).max(2048);
const QuantitySchema = z.number().int().min(0).max(999);
export const CreateCartSchema = z.object({
  variantId: z.string().min(1).max(160), quantity: QuantitySchema.min(1), context: ContextSchema,
  expectedUnitPriceMinor: MoneySchema.shape.minor.optional(), intentId: z.uuid().optional(),
}).strict();
export const AddCartLineSchema = CreateCartSchema.extend({ reviewToken: ReviewTokenSchema });
export const SetCartQuantitySchema = z.object({ quantity: QuantitySchema, reviewToken: ReviewTokenSchema, context: ContextSchema, intentId: z.uuid().optional() }).strict();
export const RecoverFixtureCartSchema = z.strictObject({});
export const CartViewSchema = z.object({
  context: ContextSchema.nullable(), revision: z.number().int().nonnegative(), lastIntentId: z.uuid().nullable(),
  lines: z.array(z.object({
    lineRef: LineRefSchema, editable: z.boolean(), editRestriction: z.string().max(300).optional(),
    variantId: z.string().min(1).max(160), productId: z.string().min(1).max(160), name: z.string().min(1).max(500),
    optionsLabel: z.string().max(1100), image: ImageSchema.optional(), quantity: QuantitySchema.min(1),
    unitPrice: MoneySchema, lineTotal: MoneySchema, valid: z.boolean(),
  })).max(500),
  subtotal: MoneySchema, units: z.number().int().nonnegative(), requiresReview: z.boolean(), locked: z.boolean().optional(), reviewToken: ReviewTokenSchema.nullable(),
}).refine(cart => cart.context === null
  ? cart.revision === 0 && cart.lines.length === 0 && cart.units === 0 && cart.subtotal.minor === 0
    && cart.lastIntentId === null && cart.reviewToken === null && !cart.requiresReview
  : cart.revision > 0 && cart.reviewToken !== null, 'Invalid cart context').refine(cart => {
  const refs = new Set<string>();
  let units = 0;
  let subtotal = 0n;
  for (const line of cart.lines) {
    const total = BigInt(line.unitPrice.minor) * BigInt(line.quantity);
    if (refs.has(line.lineRef) || total !== BigInt(line.lineTotal.minor)) return false;
    refs.add(line.lineRef);
    units += line.quantity;
    subtotal += total;
  }
  return units === cart.units && subtotal === BigInt(cart.subtotal.minor);
}, 'Invalid cart quantities or amounts');
export const CheckoutRequestSchema = z.object({ reviewToken: ReviewTokenSchema }).strict();
/** URL returned only after the API verifies the configured Shopify checkout host. */
export const CheckoutHandoffSchema = z.object({ checkoutUrl: z.url({ protocol: /^https$/ }).max(2048) }).strict();
export type CheckoutHandoff = z.infer<typeof CheckoutHandoffSchema>;
export const NewsletterRequestSchema = z.object({ email: z.email().max(254), policyReference: z.string().min(1).max(160) }).strict();
export type Product = z.infer<typeof ProductSchema>;
export type CatalogQuery = z.infer<typeof CatalogQuerySchema>;
export type CatalogResponse = z.infer<typeof CatalogResponseSchema>;
export type ApiError = z.infer<typeof ErrorResponseSchema>;
export type CartView = z.infer<typeof CartViewSchema>;
export type CreateCart = z.infer<typeof CreateCartSchema>;
export type AddCartLine = z.infer<typeof AddCartLineSchema>;
export type SetCartQuantity = z.infer<typeof SetCartQuantitySchema>;
