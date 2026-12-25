import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { CartViewSchema, type AddCartLine, type CartView, type CatalogQuery, type CatalogResponse, type CreateCart, type Product, type SetCartQuantity } from '@alva/contracts';
import { z } from 'zod';
import type { ApiConfig } from '../config.js';
import { cartIdentity, type CartIdentity } from './cart-identity.js';
import { CommerceRateLimitedError, CommerceUnavailableError, type CommerceAdapter } from './adapter.js';
import { parseShopifyGraphql, SHOPIFY_CART_OPERATIONS, SHOPIFY_CATALOG_OPERATIONS, shopifyBrlMinor, validateShopifyCheckoutUrl } from './shopify-wire.js';

const CART_LINES_FIRST = 100;
const PRODUCT_VARIANTS_FIRST = 100;
const PROVIDER_DEADLINE_MS = 8_000;
const EMPTY_CART: CartView = { context: null, revision: 0, lastIntentId: null, lines: [], subtotal: { currency: 'BRL', minor: 0 }, units: 0, requiresReview: false, reviewToken: null };

type PinnedProduct = Product & { shopifyProductId: string; shopifyVariantId: string };
type ShopCart = NonNullable<z.infer<typeof SHOPIFY_CART_OPERATIONS.read.dataSchema>['cart']>;
type ShopLine = ShopCart['lines']['nodes'][number];
type ShopIdentity = CartIdentity;

export class ShopifyTestCartError extends Error {
  constructor(readonly statusCode: 404 | 409, readonly code: 'cart_invalid' | 'cart_missing' | 'cart_conflict' | 'cart_locked' | 'invalid_variant' | 'price_changed' | 'quantity_limit') {
    super('Shopify test cart operation could not be confirmed.');
  }
}

function failClosed(): never { throw new CommerceUnavailableError(); }
function minorMoney(minor: number) { return { currency: 'BRL' as const, minor }; }
function reviewSnapshot(view: Pick<CartView, 'revision' | 'lines' | 'subtotal' | 'units' | 'requiresReview'>) {
  return { revision: view.revision, lines: view.lines, subtotal: view.subtotal, units: view.units, requiresReview: view.requiresReview };
}

async function limitedResponse(response: Response): Promise<unknown> {
  if (!response.headers.get('content-type')?.toLowerCase().startsWith('application/json')) failClosed();
  const reader = response.body?.getReader();
  if (!reader) failClosed();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      size += item.value.byteLength;
      if (size > 1_048_576) failClosed();
      chunks.push(item.value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown; } catch { return failClosed(); }
}

export function createShopifyTestCommerce(config: ApiConfig): CommerceAdapter & {
  shopifyTestCarts: ReturnType<typeof createShopifyTestCarts>;
} {
  const adapter = createShopifyCommerce(config, 'shopify-test');
  if (!adapter.shopifyTestCarts) throw new Error('Shopify test cart service is missing.');
  return adapter as CommerceAdapter & { shopifyTestCarts: ReturnType<typeof createShopifyTestCarts> };
}

export function createShopifyPreviewCommerce(config: ApiConfig): CommerceAdapter {
  return createShopifyCommerce(config, 'shopify-preview');
}

function createShopifyCommerce(config: ApiConfig, mode: 'shopify-preview' | 'shopify-test') {
  if (config.ALVA_COMMERCE_MODE !== mode || !config.ALVA_SHOPIFY_STORE_DOMAIN || !config.ALVA_SHOPIFY_STOREFRONT_TOKEN
    || !config.ALVA_SHOPIFY_TEST_PRODUCT_HANDLE || !config.ALVA_SHOPIFY_TEST_PRODUCT_SKU
    || (mode === 'shopify-test' && !config.ALVA_SHOPIFY_CHECKOUT_HOST)) {
    throw new Error('Shopify test configuration is incomplete.');
  }
  const endpoint = `https://${config.ALVA_SHOPIFY_STORE_DOMAIN}/api/2026-10/graphql.json`;

  async function query<Data>(operation: { document: string; dataSchema: z.ZodType<Data> }, variables: Record<string, unknown>, buyerIp?: string): Promise<Data> {
    if (buyerIp !== undefined && isIP(buyerIp) === 0) return failClosed();
    if (!buyerIp || isIP(buyerIp) === 0) return failClosed();
    let response: Response;
    try {
      const headers = new Headers({ 'content-type': 'application/json', accept: 'application/json', 'x-shopify-storefront-access-token': config.ALVA_SHOPIFY_STOREFRONT_TOKEN });
      headers.set('Shopify-Storefront-Buyer-IP', buyerIp);
      response = await fetch(endpoint, {
        method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(PROVIDER_DEADLINE_MS),
        headers,
        body: JSON.stringify({ query: operation.document, variables }),
      });
    } catch { return failClosed(); }
    if (response.status === 429) throw new CommerceRateLimitedError();
    if (!response.ok) return failClosed();
    const parsed = parseShopifyGraphql(operation.dataSchema, await limitedResponse(response));
    if (parsed.kind === 'graphql_error' && parsed.codes.includes('THROTTLED')) throw new CommerceRateLimitedError();
    if (parsed.kind !== 'ready') return failClosed();
    return parsed.data;
  }

  async function pinnedProduct(buyerIp?: string): Promise<PinnedProduct> {
    const data = await query(SHOPIFY_CATALOG_OPERATIONS.product, {
      handle: config.ALVA_SHOPIFY_TEST_PRODUCT_HANDLE, country: 'BR', imagesFirst: 12, imagesAfter: null,
      variantsFirst: PRODUCT_VARIANTS_FIRST, variantsAfter: null,
    }, buyerIp);
    const shopProduct = data.product;
    if (!shopProduct || shopProduct.handle !== config.ALVA_SHOPIFY_TEST_PRODUCT_HANDLE
      || shopProduct.requiresSellingPlan || shopProduct.variants.pageInfo.hasNextPage || shopProduct.images.pageInfo.hasNextPage) return failClosed();
    const matches = shopProduct.variants.nodes.filter(variant => variant.sku === config.ALVA_SHOPIFY_TEST_PRODUCT_SKU);
    if (matches.length !== 1) return failClosed();
    const variant = matches[0]!;
    if (variant.requiresComponents) return failClosed();
    const images = shopProduct.images.nodes.flatMap(image => {
      try {
        const url = new URL(image.url);
        if (url.protocol !== 'https:' || !['cdn.shopify.com', config.ALVA_SHOPIFY_STORE_DOMAIN].includes(url.hostname) || !image.width || !image.height) return [];
        return [{ url: image.url, alt: image.altText ?? shopProduct.title, width: image.width, height: image.height }];
      } catch { return []; }
    });
    const price = minorMoney(shopifyBrlMinor(variant.price));
    return {
      id: shopProduct.id, slug: shopProduct.handle, name: shopProduct.title, category: 'beachwear',
      description: shopProduct.description, images,
      variants: [{ id: variant.id, sku: variant.sku ?? '', options: variant.selectedOptions, price, availability: variant.availableForSale ? 'available' : 'unavailable' }],
      decorativeSwatches: [], tags: shopProduct.tags.slice(0, 20), characteristics: [],
      shopifyProductId: shopProduct.id, shopifyVariantId: variant.id,
    };
  }

  const shopifyTestCarts = mode === 'shopify-test' ? createShopifyTestCarts(config, pinnedProduct, query) : undefined;
  const adapter: CommerceAdapter & { shopifyTestCarts?: ReturnType<typeof createShopifyTestCarts> } = {
    mode,
    async product(slug, context) {
      const pinned = await pinnedProduct(context?.buyerIp);
      return slug === pinned.slug ? publicProduct(pinned) : null;
    },
    async catalog(query: CatalogQuery, context): Promise<CatalogResponse> {
      const pinned = await pinnedProduct(context?.buyerIp);
      const matchesCategory = query.categoria === 'tudo' || query.categoria === pinned.category;
      const matchesText = !query.q || `${pinned.name} ${pinned.description} ${pinned.tags.join(' ')}`.toLocaleLowerCase('pt-BR').includes(query.q.toLocaleLowerCase('pt-BR'));
      const product = matchesCategory && matchesText ? publicProduct(pinned) : null;
      return { products: product ? [product] : [], total: product ? 1 : 0, nextCursor: null };
    },
    ...(shopifyTestCarts ? { shopifyTestCarts } : {}),
  };
  return adapter;
}

function publicProduct(product: PinnedProduct): Product {
  return {
    id: product.id, slug: product.slug, name: product.name, category: product.category, description: product.description,
    images: product.images, variants: product.variants, decorativeSwatches: product.decorativeSwatches,
    tags: product.tags, characteristics: product.characteristics,
  };
}

function lineReference(config: ApiConfig, identity: ShopIdentity, line: ShopLine) {
  return createHmac('sha256', Buffer.from(config.ALVA_CART_REVIEW_KEY, 'hex'))
    .update(JSON.stringify([config.ALVA_PUBLIC_ORIGIN, identity.context, line.id])).digest('base64url').slice(0, 32);
}

function assertSimpleCart(cart: ShopCart, product: PinnedProduct) {
  if (cart.lines.pageInfo.hasNextPage || cart.lines.nodes.some(line => line.merchandise.id !== product.shopifyVariantId)) {
    throw new ShopifyTestCartError(409, 'cart_locked');
  }
  if (cart.cost.subtotalAmountEstimated || cart.cost.totalAmountEstimated || cart.discountApplications.length > 0
    || cart.discountCodes.some(code => code.applicable) || cart.appliedGiftCards.some(card => shopifyBrlMinor(card.presentmentAmountUsed) !== 0)) {
    throw new ShopifyTestCartError(409, 'cart_locked');
  }
  let units = 0;
  let subtotal = 0n;
  for (const line of cart.lines.nodes) {
    const unit = BigInt(shopifyBrlMinor(line.cost.amountPerQuantity));
    const total = BigInt(shopifyBrlMinor(line.cost.totalAmount));
    const lineSubtotal = BigInt(shopifyBrlMinor(line.cost.subtotalAmount));
    if (unit * BigInt(line.quantity) !== total || lineSubtotal !== total) throw new ShopifyTestCartError(409, 'cart_locked');
    units += line.quantity;
    subtotal += total;
  }
  if (units !== cart.totalQuantity || subtotal !== BigInt(shopifyBrlMinor(cart.cost.subtotalAmount))) throw new ShopifyTestCartError(409, 'cart_conflict');
  return { units, subtotal };
}

export function createShopifyTestCarts(
  config: ApiConfig,
  pinnedProduct: (buyerIp: string) => Promise<PinnedProduct>,
  query: <Data>(operation: { document: string; dataSchema: z.ZodType<Data> }, variables: Record<string, unknown>, buyerIp?: string) => Promise<Data>,
) {
  if (!config.ALVA_SHOPIFY_CHECKOUT_HOST) throw new Error('Shopify checkout host is missing.');
  const identityTools = cartIdentity(config, config.ALVA_SHOPIFY_STORE_DOMAIN);

  async function providerCart(id: string, buyerIp: string) {
    const result = await query(SHOPIFY_CART_OPERATIONS.read, { cartId: id, linesFirst: CART_LINES_FIRST, linesAfter: null }, buyerIp);
    if (!result.cart) throw new ShopifyTestCartError(404, 'cart_missing');
    return result.cart;
  }
  async function view(identity: ShopIdentity, buyerIp: string, suppliedCart?: ShopCart, lastIntentId: string | null = null): Promise<CartView> {
    const [cart, product] = await Promise.all([suppliedCart ? Promise.resolve(suppliedCart) : providerCart(identity.id, buyerIp), pinnedProduct(buyerIp)]);
    const totals = assertSimpleCart(cart, product);
    const lines = cart.lines.nodes.map(line => {
      if (line.merchandise.__typename !== 'ProductVariant' || line.merchandise.product.id !== product.shopifyProductId) throw new ShopifyTestCartError(409, 'cart_locked');
      const editable = line.__typename === 'CartLine' && line.parentRelationship === null && line.instructions.canUpdateQuantity && line.instructions.canRemove;
      return {
        lineRef: lineReference(config, identity, line), editable,
        ...(!editable ? { editRestriction: 'Esta linha não pode ser alterada nesta sacola.' } : {}),
        productId: product.id, variantId: product.variants[0]!.id, name: line.merchandise.product.title,
        optionsLabel: line.merchandise.selectedOptions.map(option => `${option.name}: ${option.value}`).join(' · ') || 'Único',
        quantity: line.quantity, unitPrice: minorMoney(shopifyBrlMinor(line.cost.amountPerQuantity)),
        lineTotal: minorMoney(shopifyBrlMinor(line.cost.totalAmount)), valid: line.merchandise.availableForSale,
      };
    });
    const provisional = {
      context: identity.context, revision: 1, lastIntentId, lines, subtotal: minorMoney(Number(totals.subtotal)), units: totals.units,
      requiresReview: lines.some(line => !line.valid || !line.editable), reviewToken: null,
    } satisfies Omit<CartView, 'reviewToken'> & { reviewToken: null };
    const normalized = CartViewSchema.parse({ ...provisional, reviewToken: `1.${'A'.repeat(43)}` });
    return CartViewSchema.parse({ ...normalized, reviewToken: identityTools.review(identity, reviewSnapshot(normalized)) });
  }
  async function readIdentity(rawCookie?: string): Promise<ShopIdentity | null> {
    const identity = await identityTools.read(rawCookie);
    if (identity === 'invalid') throw new ShopifyTestCartError(409, 'cart_invalid');
    return identity;
  }
  function exactReview(token: string, identity: ShopIdentity, current: CartView) {
    if (!identityTools.matchesReview(token, identity, reviewSnapshot(current))) throw new ShopifyTestCartError(409, 'cart_conflict');
  }
  async function mutate(operation: 'add' | 'update' | 'remove', cartId: string, line: ShopLine | undefined, product: PinnedProduct, quantity: number, buyerIp: string) {
    const payload = operation === 'add'
      ? (await query(SHOPIFY_CART_OPERATIONS.add, { cartId, lines: [{ merchandiseId: product.shopifyVariantId, quantity }], linesFirst: CART_LINES_FIRST }, buyerIp)).cartLinesAdd
      : operation === 'update'
        ? (await query(SHOPIFY_CART_OPERATIONS.update, { cartId, lines: [{ id: line!.id, quantity }], linesFirst: CART_LINES_FIRST }, buyerIp)).cartLinesUpdate
        : (await query(SHOPIFY_CART_OPERATIONS.remove, { cartId, lineIds: [line!.id], viewKeys: null, linesFirst: CART_LINES_FIRST }, buyerIp)).cartLinesRemove;
    if (!payload || !payload.cart || payload.userErrors.length || payload.warnings.length) throw new ShopifyTestCartError(409, 'cart_conflict');
  }
  async function currentForMutation(cookie: string | undefined, context: string, reviewToken: string, buyerIp: string) {
    const identity = await readIdentity(cookie);
    if (!identity) throw new ShopifyTestCartError(404, 'cart_missing');
    if (identity.context !== context) throw new ShopifyTestCartError(409, 'cart_conflict');
    const current = await view(identity, buyerIp);
    exactReview(reviewToken, identity, current);
    return { identity, current };
  }
  async function existingCheckoutUrl(identity: ShopIdentity, buyerIp: string) {
    const cart = await providerCart(identity.id, buyerIp);
    if (!cart.totalQuantity) throw new ShopifyTestCartError(409, 'cart_locked');
    const result = await query(SHOPIFY_CART_OPERATIONS.checkout, { cartId: identity.id }, buyerIp);
    if (!result.cart) throw new ShopifyTestCartError(404, 'cart_missing');
    const checkoutUrl = validateShopifyCheckoutUrl(result.cart.checkoutUrl, config.ALVA_SHOPIFY_CHECKOUT_HOST!);
    if (!checkoutUrl) throw new CommerceUnavailableError();
    return { checkoutUrl };
  }

  return {
    async read(cookie: string | undefined, buyerIp: string) {
      const identity = await readIdentity(cookie);
      if (!identity) return EMPTY_CART;
      return view(identity, buyerIp);
    },
    async create(cookie: string | undefined, target: CreateCart, buyerIp: string) {
      if (await readIdentity(cookie)) throw new ShopifyTestCartError(409, 'cart_conflict');
      if (target.expectedUnitPriceMinor === undefined) throw new ShopifyTestCartError(409, 'price_changed');
      const product = await pinnedProduct(buyerIp);
      if (target.variantId !== product.variants[0]!.id || !product.variants[0]!.sku) throw new ShopifyTestCartError(409, 'invalid_variant');
      if (product.variants[0]!.availability !== 'available') throw new ShopifyTestCartError(409, 'invalid_variant');
      if (target.expectedUnitPriceMinor !== undefined && target.expectedUnitPriceMinor !== product.variants[0]!.price.minor) throw new ShopifyTestCartError(409, 'price_changed');
      const result = await query(SHOPIFY_CART_OPERATIONS.create, {
        input: { lines: [{ merchandiseId: product.shopifyVariantId, quantity: target.quantity }] }, linesFirst: CART_LINES_FIRST,
      }, buyerIp);
      const payload = result.cartCreate;
      if (!payload?.cart || payload.userErrors.length || payload.warnings.length) throw new ShopifyTestCartError(409, 'cart_conflict');
      const nextIdentity: ShopIdentity = { id: payload.cart.id, context: target.context, expiresAt: identityTools.expiry() };
      // cartCreate returns the canonical cart. Validate that response before
      // issuing the cookie; a second read here can fail after Shopify has
      // created the cart, leaving the browser without its only recovery handle.
      const confirmed = await view(nextIdentity, buyerIp, payload.cart, target.intentId ?? null);
      if (confirmed.units !== target.quantity || confirmed.lines.length !== 1 || confirmed.lines[0]!.variantId !== target.variantId
        || confirmed.lines[0]!.unitPrice.minor !== product.variants[0]!.price.minor
        || confirmed.lines[0]!.unitPrice.minor !== target.expectedUnitPriceMinor) throw new ShopifyTestCartError(409, 'cart_conflict');
      return { result: confirmed, setCookie: await identityTools.issue(nextIdentity) };
    },
    async add(cookie: string | undefined, target: AddCartLine, buyerIp: string) {
      const { identity } = await currentForMutation(cookie, target.context, target.reviewToken, buyerIp);
      if (target.expectedUnitPriceMinor === undefined) throw new ShopifyTestCartError(409, 'price_changed');
      const product = await pinnedProduct(buyerIp);
      if (target.variantId !== product.variants[0]!.id || product.variants[0]!.availability !== 'available') throw new ShopifyTestCartError(409, 'invalid_variant');
      if (target.expectedUnitPriceMinor !== undefined && target.expectedUnitPriceMinor !== product.variants[0]!.price.minor) throw new ShopifyTestCartError(409, 'price_changed');
      const cart = await providerCart(identity.id, buyerIp);
      const line = cart.lines.nodes.find(item => item.merchandise.id === product.shopifyVariantId);
      if (cart.lines.nodes.length > 1 || (line && (line.__typename !== 'CartLine' || line.parentRelationship !== null || !line.instructions.canUpdateQuantity))) throw new ShopifyTestCartError(409, 'cart_locked');
      await mutate(line ? 'update' : 'add', identity.id, line, product, target.quantity, buyerIp);
      const confirmed = await view(identity, buyerIp, await providerCart(identity.id, buyerIp), target.intentId ?? null);
      if (confirmed.lines.length !== 1 || confirmed.lines[0]!.variantId !== target.variantId || confirmed.lines[0]!.quantity !== target.quantity
        || confirmed.lines[0]!.unitPrice.minor !== product.variants[0]!.price.minor
        || confirmed.lines[0]!.unitPrice.minor !== target.expectedUnitPriceMinor) throw new ShopifyTestCartError(409, 'cart_conflict');
      return confirmed;
    },
    async setQuantity(cookie: string | undefined, lineRef: string, target: SetCartQuantity, buyerIp: string) {
      const { identity, current } = await currentForMutation(cookie, target.context, target.reviewToken, buyerIp);
      const product = await pinnedProduct(buyerIp);
      const cart = await providerCart(identity.id, buyerIp);
      const line = cart.lines.nodes.find(item => lineReference(config, identity, item) === lineRef);
      if (!line || line.merchandise.id !== product.shopifyVariantId || line.__typename !== 'CartLine' || !line.instructions.canUpdateQuantity || !line.instructions.canRemove || line.parentRelationship !== null) throw new ShopifyTestCartError(409, 'cart_conflict');
      const displayedLine = current.lines.find(item => item.lineRef === lineRef);
      if (!displayedLine || displayedLine.unitPrice.minor !== shopifyBrlMinor(line.cost.amountPerQuantity)) throw new ShopifyTestCartError(409, 'price_changed');
      if (target.quantity > line.quantity && !line.merchandise.availableForSale) throw new ShopifyTestCartError(409, 'invalid_variant');
      await mutate(target.quantity === 0 ? 'remove' : 'update', identity.id, line, product, target.quantity, buyerIp);
      const confirmed = await view(identity, buyerIp, await providerCart(identity.id, buyerIp), target.intentId ?? null);
      const remaining = confirmed.lines.find(item => item.lineRef === lineRef);
      if (target.quantity === 0 ? remaining !== undefined : remaining?.quantity !== target.quantity || remaining.unitPrice.minor !== displayedLine.unitPrice.minor) throw new ShopifyTestCartError(409, 'cart_conflict');
      return confirmed;
    },
    async checkout(cookie: string | undefined, reviewToken: string, buyerIp: string) {
      const identity = await readIdentity(cookie);
      if (!identity) throw new ShopifyTestCartError(404, 'cart_missing');
      const current = await view(identity, buyerIp);
      exactReview(reviewToken, identity, current);
      if (!current.lines.length || current.requiresReview || current.lines.some(line => !line.valid)) throw new ShopifyTestCartError(409, 'cart_locked');
      return existingCheckoutUrl(identity, buyerIp);
    },
    async continuation(cookie: string | undefined, buyerIp: string) {
      const identity = await readIdentity(cookie);
      if (!identity) throw new ShopifyTestCartError(404, 'cart_missing');
      // Shopify returns the URL belonging to this already-existing Cart. This read
      // does not create a cart, order, payment, or replacement checkout.
      return existingCheckoutUrl(identity, buyerIp);
    },
  };
}
