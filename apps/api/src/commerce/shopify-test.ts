import { createHmac } from 'node:crypto';
import { CartViewV2Schema, type AddCartLine, type CartViewV2, type CreateCart, type Product, type SetCartQuantity } from '@alva/contracts';
import type { ApiConfig } from '../config.js';
import { cartIdentity, type CartIdentity } from './cart-identity.js';
import { CommerceRateLimitedError, CommerceUnavailableError, ShopifyCartOperationError, type CommerceAdapter, type ShopifyTestCarts } from './adapter.js';
import { createShopifyPreviewAdapter } from './shopify-preview.js';
import { mapShopifyCartToAlvaV2, resolveShopifyCartLine } from './shopify-cart-view.js';
import { sendShopifyBuyerOperation, type ShopifyFetch } from './shopify-transport.js';
import { SHOPIFY_CART_OPERATIONS, shopifyBrlMinor, validateShopifyCheckoutUrl, type ShopifyCartSnapshot } from './shopify-wire.js';

const CART_LINES_FIRST = 100;
type CartIdentityV2 = CartIdentity & { revision: number; lastIntentId: string | null };
type CartLine = ShopifyCartSnapshot['lines']['nodes'][number];
type ShopifyQuery<Data> = { document: string; dataSchema: import('zod').ZodType<Data> };

const emptyCart: CartViewV2 = {
  context: null, revision: 0, lastIntentId: null, lines: [],
  cost: {
    checkoutChargeAmount: { currency: 'BRL', minor: 0 },
    subtotalAmount: { amount: { currency: 'BRL', minor: 0 }, estimated: false },
    totalAmount: { amount: { currency: 'BRL', minor: 0 }, estimated: false },
  },
  discountApplications: [], discountCodes: [], appliedGiftCards: [], units: 0, requiresReview: false, reviewToken: null,
};

function failClosed(): never { throw new CommerceUnavailableError(); }
function reviewSnapshot(view: CartViewV2) {
  return {
    revision: view.revision, lastIntentId: view.lastIntentId, lines: view.lines, cost: view.cost,
    units: view.units, requiresReview: view.requiresReview,
  };
}
export function createShopifyTestCommerce(config: ApiConfig, send: ShopifyFetch = fetch): CommerceAdapter {
  if (!config.shopifyPreview || !config.ALVA_SHOPIFY_CHECKOUT_HOST) throw new Error('Shopify test configuration is incomplete.');
  const preview = createShopifyPreviewAdapter(config.shopifyPreview, send);
  const identityTools = cartIdentity(config);
  const lineReferenceKey = createHmac('sha256', Buffer.from(config.ALVA_CART_REVIEW_KEY, 'hex'))
    .update('alva-cart-line-reference-v2').digest();
  const shop = {
    shopDomain: config.shopifyPreview.ALVA_SHOPIFY_STORE_DOMAIN,
    privateToken: config.shopifyPreview.SHOPIFY_STOREFRONT_PRIVATE_TOKEN,
  };

  async function query<Data>(operation: ShopifyQuery<Data>, variables: Readonly<Record<string, unknown>>, buyerIp: string): Promise<Data> {
    const result = await sendShopifyBuyerOperation(shop, { buyerIp, operation, variables }, send);
    if (result.kind === 'http_error' && result.status === 429) throw new CommerceRateLimitedError();
    if (result.kind === 'graphql_error' && result.codes.includes('THROTTLED')) throw new CommerceRateLimitedError();
    if (result.kind !== 'ready') return failClosed();
    return result.data;
  }

  async function pinnedProduct(buyerIp: string): Promise<Product> {
    const product = await preview.product(config.shopifyPreview!.ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE, buyerIp);
    if (!product || product.variants.length !== 1 || product.variants[0]?.sku !== config.shopifyPreview!.ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU) return failClosed();
    return product;
  }

  async function providerCart(cartId: string, buyerIp: string): Promise<ShopifyCartSnapshot> {
    const result = await query(SHOPIFY_CART_OPERATIONS.read, { cartId, linesFirst: CART_LINES_FIRST, linesAfter: null }, buyerIp);
    if (!result.cart) throw new ShopifyCartOperationError(404, 'cart_missing');
    return result.cart;
  }

  async function view(identity: CartIdentityV2, cart: ShopifyCartSnapshot, buyerIp: string, product?: Product): Promise<CartViewV2> {
    const mappedProduct = product ?? await pinnedProduct(buyerIp);
    const provisional = mapShopifyCartToAlvaV2({
      cart, lineReferenceKey, products: [mappedProduct],
      state: {
        context: identity.context, revision: identity.revision, lastIntentId: identity.lastIntentId,
        // Cost estimates remain in the reviewed snapshot; hosted checkout determines the final total.
        requiresReview: cart.lines.nodes.some(line =>
          !line.merchandise.availableForSale || line.merchandise.currentlyNotInStock,
        ),
        reviewToken: 'pending-review-token',
      },
    });
    return CartViewV2Schema.parse({
      ...provisional,
      reviewToken: identityTools.review(identity, reviewSnapshot(provisional), 'v2'),
    });
  }

  async function readIdentity(rawCookie?: string): Promise<CartIdentityV2 | null> {
    const identity = await identityTools.read(rawCookie);
    if (identity === 'invalid') throw new ShopifyCartOperationError(409, 'cart_invalid');
    if (!identity) return null;
    if (identity.revision === undefined || identity.lastIntentId === undefined || identity.revision < 1) {
      throw new ShopifyCartOperationError(409, 'cart_invalid');
    }
    return identity as CartIdentityV2;
  }

  function exactReview(token: string, identity: CartIdentityV2, current: CartViewV2) {
    if (!identityTools.matchesReview(token, identity, reviewSnapshot(current), 'v2')) {
      throw new ShopifyCartOperationError(409, 'cart_conflict');
    }
  }

  async function currentForMutation(cookie: string | undefined, context: string, reviewToken: string, buyerIp: string) {
    const identity = await readIdentity(cookie);
    if (!identity) throw new ShopifyCartOperationError(404, 'cart_missing');
    if (identity.context !== context) throw new ShopifyCartOperationError(409, 'cart_conflict');
    const current = await view(identity, await providerCart(identity.id, buyerIp), buyerIp);
    exactReview(reviewToken, identity, current);
    return { identity, current };
  }

  async function mutate(operation: 'add' | 'update' | 'remove', identity: CartIdentityV2, line: CartLine | undefined, product: Product, quantity: number, buyerIp: string): Promise<ShopifyCartSnapshot> {
    const variantId = product.variants[0]!.id;
    const response = operation === 'add'
      ? (await query(SHOPIFY_CART_OPERATIONS.add, { cartId: identity.id, lines: [{ merchandiseId: variantId, quantity }], linesFirst: CART_LINES_FIRST }, buyerIp)).cartLinesAdd
      : operation === 'update'
        ? (await query(SHOPIFY_CART_OPERATIONS.update, { cartId: identity.id, lines: [{ id: line!.id, quantity }], linesFirst: CART_LINES_FIRST }, buyerIp)).cartLinesUpdate
        : (await query(SHOPIFY_CART_OPERATIONS.remove, {
          cartId: identity.id, lineIds: line?.viewKey ? null : [line!.id], viewKeys: line?.viewKey ? [line.viewKey] : null, linesFirst: CART_LINES_FIRST,
        }, buyerIp)).cartLinesRemove;
    if (!response?.cart || response.userErrors.length || response.warnings.length) throw new ShopifyCartOperationError(409, 'cart_conflict');
    return response.cart;
  }

  function advanced(identity: CartIdentityV2, intentId: string): CartIdentityV2 {
    return { ...identity, revision: identity.revision + 1, lastIntentId: intentId };
  }

  function exactAdd(cart: CartViewV2, target: { variantId: string; quantity: number; expectedUnitPriceMinor?: number }) {
    const matches = cart.lines.filter(line => line.variantId === target.variantId);
    const line = matches[0];
    if (matches.length !== 1 || !line || line.quantity !== target.quantity ||
      line.cost.amountPerQuantity.minor !== target.expectedUnitPriceMinor || !line.valid) {
      throw new ShopifyCartOperationError(409, 'cart_conflict');
    }
  }

  const shopifyTestCarts: ShopifyTestCarts = {
    async read(cookie, buyerIp) {
      const identity = await readIdentity(cookie);
      if (!identity) return emptyCart;
      return view(identity, await providerCart(identity.id, buyerIp), buyerIp);
    },
    async create(cookie, target: CreateCart, buyerIp) {
      if (await readIdentity(cookie)) throw new ShopifyCartOperationError(409, 'cart_conflict');
      if (!target.intentId) throw new ShopifyCartOperationError(409, 'cart_conflict');
      const product = await pinnedProduct(buyerIp);
      const variant = product.variants[0]!;
      if (target.variantId !== variant.id || variant.availability !== 'available') throw new ShopifyCartOperationError(409, 'invalid_variant');
      if (target.expectedUnitPriceMinor === undefined || target.expectedUnitPriceMinor !== variant.price.minor) throw new ShopifyCartOperationError(409, 'price_changed');
      const result = await query(SHOPIFY_CART_OPERATIONS.create, {
        input: { lines: [{ merchandiseId: variant.id, quantity: target.quantity }] }, linesFirst: CART_LINES_FIRST,
      }, buyerIp);
      const payload = result.cartCreate;
      if (!payload?.cart || payload.userErrors.length || payload.warnings.length) throw new ShopifyCartOperationError(409, 'cart_conflict');
      const identity: CartIdentityV2 = {
        id: payload.cart.id, context: target.context, expiresAt: identityTools.expiry(), revision: 1, lastIntentId: target.intentId,
      };
      const confirmed = await view(identity, payload.cart, buyerIp, product);
      exactAdd(confirmed, target);
      return { result: confirmed, setCookie: await identityTools.issue(identity) };
    },
    async add(cookie, target: AddCartLine, buyerIp) {
      const { identity, current } = await currentForMutation(cookie, target.context, target.reviewToken, buyerIp);
      if (!target.intentId) throw new ShopifyCartOperationError(409, 'cart_conflict');
      if (target.expectedUnitPriceMinor === undefined) throw new ShopifyCartOperationError(409, 'price_changed');
      const product = await pinnedProduct(buyerIp);
      const variant = product.variants[0]!;
      if (target.variantId !== variant.id || variant.availability !== 'available' || current.requiresReview) throw new ShopifyCartOperationError(409, 'invalid_variant');
      if (target.expectedUnitPriceMinor !== variant.price.minor) throw new ShopifyCartOperationError(409, 'price_changed');
      const snapshot = await providerCart(identity.id, buyerIp);
      if (snapshot.lines.nodes.length > 1) throw new ShopifyCartOperationError(409, 'cart_locked');
      const line = snapshot.lines.nodes.find(item => item.merchandise.id === variant.id);
      if (line && (line.__typename !== 'CartLine' || line.parentRelationship !== null || !line.instructions.canUpdateQuantity)) {
        throw new ShopifyCartOperationError(409, 'cart_locked');
      }
      const providerResult = await mutate(line ? 'update' : 'add', identity, line, product, target.quantity, buyerIp);
      const nextIdentity = advanced(identity, target.intentId);
      const confirmed = await view(nextIdentity, providerResult, buyerIp, product);
      exactAdd(confirmed, target);
      return { result: confirmed, setCookie: await identityTools.issue(nextIdentity) };
    },
    async setQuantity(cookie, lineRefValue, target: SetCartQuantity, buyerIp) {
      const { identity, current } = await currentForMutation(cookie, target.context, target.reviewToken, buyerIp);
      if (!target.intentId) throw new ShopifyCartOperationError(409, 'cart_conflict');
      const snapshot = await providerCart(identity.id, buyerIp);
      let resolved: ReturnType<typeof resolveShopifyCartLine>;
      try { resolved = resolveShopifyCartLine(snapshot, lineReferenceKey, lineRefValue, target.quantity === 0 ? 'remove' : 'update'); }
      catch { throw new ShopifyCartOperationError(409, 'cart_conflict'); }
      const line = snapshot.lines.nodes.find(item => item.id === resolved.lineId);
      if (!line) throw new ShopifyCartOperationError(409, 'cart_conflict');
      if (target.quantity > line.quantity && (!line.merchandise.availableForSale || line.merchandise.currentlyNotInStock)) {
        throw new ShopifyCartOperationError(409, 'invalid_variant');
      }
      const displayed = current.lines.find(item => item.lineRef === lineRefValue);
      if (!displayed || displayed.cost.amountPerQuantity.minor !== shopifyBrlMinor(line.cost.amountPerQuantity)) {
        throw new ShopifyCartOperationError(409, 'price_changed');
      }
      const product = await pinnedProduct(buyerIp);
      const providerResult = await mutate(target.quantity === 0 ? 'remove' : 'update', identity, line, product, target.quantity, buyerIp);
      const nextIdentity = advanced(identity, target.intentId);
      const confirmed = await view(nextIdentity, providerResult, buyerIp, product);
      const remaining = confirmed.lines.find(item => item.lineRef === lineRefValue);
      if (target.quantity === 0 ? remaining !== undefined :
        remaining?.quantity !== target.quantity || remaining.cost.amountPerQuantity.minor !== displayed.cost.amountPerQuantity.minor) {
        throw new ShopifyCartOperationError(409, 'cart_conflict');
      }
      return { result: confirmed, setCookie: await identityTools.issue(nextIdentity) };
    },
    async checkout(cookie, reviewToken, buyerIp) {
      const identity = await readIdentity(cookie);
      if (!identity) throw new ShopifyCartOperationError(404, 'cart_missing');
      const current = await view(identity, await providerCart(identity.id, buyerIp), buyerIp);
      exactReview(reviewToken, identity, current);
      if (!current.lines.length || current.requiresReview || current.lines.some(line => !line.valid)) throw new ShopifyCartOperationError(409, 'cart_locked');
      return existingCheckoutUrl(identity, buyerIp);
    },
    async continuation(cookie, buyerIp) {
      const identity = await readIdentity(cookie);
      if (!identity) throw new ShopifyCartOperationError(404, 'cart_missing');
      return existingCheckoutUrl(identity, buyerIp);
    },
  };

  async function existingCheckoutUrl(identity: CartIdentityV2, buyerIp: string) {
    const cart = await providerCart(identity.id, buyerIp);
    if (!cart.totalQuantity) throw new ShopifyCartOperationError(409, 'cart_locked');
    const response = await query(SHOPIFY_CART_OPERATIONS.checkout, { cartId: identity.id }, buyerIp);
    if (!response.cart) throw new ShopifyCartOperationError(404, 'cart_missing');
    const checkoutUrl = validateShopifyCheckoutUrl(response.cart.checkoutUrl, config.ALVA_SHOPIFY_CHECKOUT_HOST);
    if (!checkoutUrl) return failClosed();
    return { checkoutUrl };
  }

  return {
    mode: 'shopify-test',
    shopifyTestCarts,
    catalog: (query: Parameters<CommerceAdapter['catalog']>[0], buyerIp?: string) => preview.catalog(query, buyerIp),
    product: (slug: string, buyerIp?: string) => preview.product(slug, buyerIp),
  };
}
