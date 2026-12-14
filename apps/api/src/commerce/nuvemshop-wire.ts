import { z } from 'zod';
import { ProductSchema, type CatalogQuery, type Product } from '@alva/contracts';

/** Public Storefront API wire shapes only. This module performs no network I/O. */
export const NUVEMSHOP_STOREFRONT_VERSION = '2026-11' as const;
const ProviderPositiveIdSchema = z.number().int().positive().refine(Number.isSafeInteger);
const NuvemshopHttpsUrlSchema = z.url().refine((value) => new URL(value).protocol === 'https:');

export const NuvemshopImageSchema = z.object({
  id: ProviderPositiveIdSchema,
  src: NuvemshopHttpsUrlSchema,
  alt: z.string(),
  height: z.number().int().positive(),
  width: z.number().int().positive(),
});

export const NuvemshopVariantSchema = z.object({
  id: ProviderPositiveIdSchema,
  product_id: ProviderPositiveIdSchema,
  image_id: ProviderPositiveIdSchema.nullable(),
  position: z.number().int().nonnegative(),
  values: z.array(z.string()),
  sku: z.string().nullable(),
  price: z.string().nullable(),
  promotional_price: z.string().nullable(),
  stock: z.number().int().nonnegative().nullable(),
  stock_management: z.boolean(),
});

export const NuvemshopCategorySchema = z.object({
  id: ProviderPositiveIdSchema,
  name: z.string(),
  handle: z.string(),
  parent: ProviderPositiveIdSchema.nullable(),
  google_shopping_category: z.string().nullable(),
});

/** Request only these selected Product fields so the response shape is explicit. */
export const NUVEMSHOP_PRODUCT_FIELDS = [
  'id', 'name', 'description', 'handle', 'variants', 'images', 'categories', 'attributes', 'tags', 'published', 'visibility',
] as const;
export const NUVEMSHOP_SEARCH_FIELDS = ['id', 'name', 'handle', 'matched_variant_id'] as const;

export const NuvemshopProductSchema = z.object({
  id: ProviderPositiveIdSchema,
  name: z.string(),
  description: z.string(),
  handle: z.string(),
  variants: z.array(NuvemshopVariantSchema),
  images: z.array(NuvemshopImageSchema),
  categories: z.array(NuvemshopCategorySchema),
  attributes: z.array(z.string()),
  tags: z.string(),
  published: z.boolean(),
  visibility: z.enum(['visible', 'unlisted']),
});

export const NuvemshopPaginationSchema = z.object({
  page: z.number().int().positive(),
  per_page: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  total_pages: z.number().int().nonnegative(),
});

export const NuvemshopProductPageSchema = z.object({
  data: z.array(NuvemshopProductSchema),
  pagination: NuvemshopPaginationSchema,
});

export const NuvemshopSearchResultSchema = z.object({
  id: ProviderPositiveIdSchema,
  name: z.string(),
  handle: z.string(),
  matched_variant_id: ProviderPositiveIdSchema.nullable(),
});

export const NuvemshopSearchPageSchema = z.object({
  data: z.array(NuvemshopSearchResultSchema),
  pagination: NuvemshopPaginationSchema,
  sort_by: z.string().nullable(),
  facets: z.array(z.unknown()).optional(),
});

const DecimalAmountSchema = z.string().regex(/^-?\d+\.\d{2}$/);

export const NuvemshopCartLineSchema = z.object({
  id: z.string().min(1),
  product_id: ProviderPositiveIdSchema,
  variant_id: ProviderPositiveIdSchema,
  name: z.string(),
  variant_options: z.array(z.object({ value: z.string() })),
  sku: z.string().nullable(),
  image: NuvemshopImageSchema.nullable(),
  quantity: z.number().int().min(1).max(99_999),
  is_gift: z.boolean(),
  instructions: z.object({ can_remove: z.boolean(), can_update_quantity: z.boolean() }),
  cost: z.object({
    unit_price: DecimalAmountSchema,
    compare_at_unit_price: DecimalAmountSchema.nullable(),
    subtotal: DecimalAmountSchema,
    discount: DecimalAmountSchema,
    total: DecimalAmountSchema,
  }),
  discounts: z.array(z.object({
    type: z.string(),
    amount: DecimalAmountSchema,
    line_item_ids: z.array(z.string()),
  })),
  availability: z.object({
    status: z.string(),
    available_quantity: z.number().int().nonnegative().nullable(),
  }),
});

export const NuvemshopCartSchema = z.object({
  id: z.string().min(1),
  currency: z.string().regex(/^[A-Z]{3}$/),
  total_quantity: z.number().int().nonnegative(),
  line_items: z.array(NuvemshopCartLineSchema),
  coupons: z.array(z.object({ id: z.string().min(1), code: z.string() })),
  discounts: z.array(z.object({
    type: z.string(),
    amount: DecimalAmountSchema,
    line_item_ids: z.array(z.string()),
  })),
  cost: z.object({
    subtotal: DecimalAmountSchema,
    discount: DecimalAmountSchema,
    shipping: DecimalAmountSchema.nullable(),
    total: DecimalAmountSchema,
  }),
});

export const NuvemshopCartResponseSchema = z.object({ cart: NuvemshopCartSchema });

export const NuvemshopCheckoutResponseSchema = z.object({
  checkout_url: NuvemshopHttpsUrlSchema,
});

/** Apply an account-qualified host allowlist at the eventual redirect boundary. */
export function isAllowedNuvemshopCheckoutUrl(value: string, allowedHosts: readonly string[]): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && allowedHosts.includes(url.hostname);
  } catch { return false; }
}

type AlvaCategory = Exclude<CatalogQuery['categoria'], 'tudo'>;
export type NuvemshopCategoryIds = Partial<Record<AlvaCategory, string>>;

/** Build only the documented provider query. Category IDs must come from the verified store catalog. */
export function buildNuvemshopSearchParams(
  query: CatalogQuery,
  categoryIds: NuvemshopCategoryIds,
  page = 1,
): URLSearchParams {
  if (!Number.isSafeInteger(page) || page < 1) throw new Error('Invalid provider page.');
  const search = query.q.trim();
  if (Array.from(search).length > 100) throw new Error('Provider search is limited to 100 characters.');

  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (query.categoria !== 'tudo') {
    const id = categoryIds[query.categoria];
    if (!id || !/^[1-9]\d*$/.test(id)) throw new Error('Provider category mapping is unavailable.');
    params.set('category_id', id);
  }
  if (query.ordem === 'destaques') params.set('sort_by', 'user');
  if (query.ordem === 'menor-preco') params.set('sort_by', 'price-ascending');
  if (query.ordem === 'maior-preco') params.set('sort_by', 'price-descending');
  params.set('page', String(page));
  params.set('per_page', '30');
  params.set('fields', NUVEMSHOP_SEARCH_FIELDS.join(','));
  return params;
}

export type NuvemshopProduct = z.infer<typeof NuvemshopProductSchema>;
export type NuvemshopProductPage = z.infer<typeof NuvemshopProductPageSchema>;
export type NuvemshopCart = z.infer<typeof NuvemshopCartSchema>;

/**
 * The current ALVA CartView has no coupon/discount/shipping representation. It
 * also requires lineTotal = unitPrice × quantity, subtotal = sum(lineTotal), at
 * most 500 lines, and at most 999 units per line. Fail closed when these limits
 * or arithmetic do not fit; downstream CartViewSchema parsing is still mandatory.
 */
export function hasUnrepresentableNuvemshopCartAdjustments(cart: NuvemshopCart): boolean {
  if (cart.line_items.length > 500 || cart.coupons.length > 0 || cart.discounts.length > 0 || cart.cost.discount !== '0.00') return true;
  let subtotalMinor = 0n;
  let units = 0;
  for (const line of cart.line_items) {
    if (line.quantity > 999 || line.discounts.length > 0 || line.cost.discount !== '0.00' || line.cost.total !== line.cost.subtotal) return true;
    units += line.quantity;
    try {
      const unitMinor = BigInt(parseNuvemshopMinorAmount(line.cost.unit_price));
      const lineMinor = BigInt(parseNuvemshopMinorAmount(line.cost.subtotal));
      if (unitMinor * BigInt(line.quantity) !== lineMinor) return true;
      subtotalMinor += lineMinor;
    } catch { return true; }
  }
  if (units !== cart.total_quantity) return true;
  try {
    return subtotalMinor !== BigInt(parseNuvemshopMinorAmount(cart.cost.subtotal));
  } catch { return true; }
}

/** Parse a nonnegative provider amount into minor units without floating-point arithmetic. */
export function parseNuvemshopMinorAmount(value: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(value);
  if (!match) throw new Error('Unsupported provider amount format.');
  const minor = BigInt(match[1]!) * 100n + BigInt(match[2]!);
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Provider amount exceeds the supported range.');
  return Number(minor);
}

/** ALVA's published money contract is BRL-only; require Store currency verification before mapping. */
export function mapNuvemshopMoney(value: string, currency: string): { currency: 'BRL'; minor: number } {
  if (currency !== 'BRL') throw new Error('Store currency is not supported by the ALVA money contract.');
  return { currency: 'BRL', minor: parseNuvemshopMinorAmount(value) };
}

/** Map only known availability values; future/unknown values fail closed as unavailable. */
export function mapNuvemshopAvailability(status: string): 'available' | 'unavailable' {
  return status === 'available' ? 'available' : 'unavailable';
}

/** Provider IDs are opaque to ALVA even though the current wire format uses integers. */
export function mapNuvemshopId(id: number): string {
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Invalid provider identifier.');
  return String(id);
}

/** Direct handle lookup can return unlisted products; expose only published, visible items. */
export function isNuvemshopProductPublic(product: NuvemshopProduct): boolean {
  return product.published && product.visibility === 'visible';
}

/** Project parsed provider variants after the caller establishes the Store currency. */
export function mapNuvemshopVariants(product: NuvemshopProduct, currency: string): Product['variants'] {
  if (!isNuvemshopProductPublic(product)) throw new Error('Provider product is not public.');
  const optionNames = product.attributes.map(name => name.trim());
  if (optionNames.some(name => !name) || new Set(optionNames).size !== optionNames.length) {
    throw new Error('Provider option names are missing or ambiguous.');
  }

  const ids = new Set<number>();
  const selections = new Set<string>();
  const variants = product.variants.map(variant => {
    if (variant.product_id !== product.id || ids.has(variant.id)) throw new Error('Provider variant identity is ambiguous.');
    ids.add(variant.id);
    if (!variant.sku?.trim()) throw new Error('Provider variant SKU is missing.');

    const values = variant.values.map(value => value.trim());
    const selection = JSON.stringify(values);
    if (values.length !== optionNames.length || values.some(value => !value) || selections.has(selection)) {
      throw new Error('Provider variant selection is missing or ambiguous.');
    }
    selections.add(selection);
    const options = optionNames.map((name, index) => ({ name, value: values[index]! }));
    // The detail control needs a visible label for a product with a single optionless variant.
    if (options.length === 0) options.push({ name: 'Opção', value: 'Único' });

    const price = variant.promotional_price ?? variant.price;
    if (price === null) throw new Error('Provider variant price is missing.');
    const mappedPrice = mapNuvemshopMoney(price, currency);
    if (mappedPrice.minor <= 0) throw new Error('Provider variant price is not purchasable.');
    if (variant.stock_management && variant.stock === null) throw new Error('Managed provider stock is missing.');
    return {
      id: mapNuvemshopId(variant.id), sku: variant.sku, options, price: mappedPrice,
      availability: !variant.stock_management || variant.stock === null || variant.stock > 0 ? 'available' : 'unavailable',
    };
  });
  return ProductSchema.shape.variants.parse(variants);
}
