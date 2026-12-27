import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { createShopifyTestCommerce } from '../src/commerce/shopify-test.js';
import { cartIdentity } from '../src/commerce/cart-identity.js';
import { CommerceUnavailableError } from '../src/commerce/adapter.js';

const values = {
  ALVA_DEPLOYMENT_ENV: 'preview', ALVA_COMMERCE_MODE: 'shopify-test', ALVA_PUBLIC_ORIGIN: 'https://alva-preview.vercel.app',
  ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64),
  ALVA_SHOPIFY_STORE_DOMAIN: 'mhphcq-xc.myshopify.com', SHOPIFY_STOREFRONT_PRIVATE_TOKEN: 'synthetic-token',
  ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE: 'bikini-01', ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU: 'ALVA-BIK-001',
  ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY: 'beachwear', ALVA_SHOPIFY_CHECKOUT_HOST: 'checkout.alva.test',
  RAILWAY_ENVIRONMENT_NAME: 'staging', RAILWAY_SERVICE_NAME: 'alva-api-staging', PORT: '4100',
} as NodeJS.ProcessEnv;
const productId = 'gid://shopify/Product/1';
const variantId = 'gid://shopify/ProductVariant/2';
const product = {
  id: productId, handle: 'bikini-01', title: 'Bikini 01', availableForSale: true, featuredImage: null,
  priceRange: { minVariantPrice: { amount: '129.90', currencyCode: 'BRL' }, maxVariantPrice: { amount: '129.90', currencyCode: 'BRL' } },
  description: 'Biquíni de teste', tags: [], requiresSellingPlan: false,
  images: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
  variants: { nodes: [{
    id: variantId, sku: 'ALVA-BIK-001', selectedOptions: [{ name: 'Title', value: 'Default Title' }],
    availableForSale: true, currentlyNotInStock: false, requiresComponents: false,
    price: { amount: '129.90', currencyCode: 'BRL' }, compareAtPrice: null, image: null, product: { id: productId },
  }], pageInfo: { hasNextPage: false, endCursor: null, hasPreviousPage: false } },
};

function cart(quantity: number, viewKey: string | null = null) {
  const amount = (12990 * quantity / 100).toFixed(2);
  return {
    id: 'gid://shopify/Cart/1?key=private-test-capability', totalQuantity: quantity,
    cost: {
      checkoutChargeAmount: { amount, currencyCode: 'BRL' }, subtotalAmount: { amount, currencyCode: 'BRL' }, subtotalAmountEstimated: false,
      totalAmount: { amount, currencyCode: 'BRL' }, totalAmountEstimated: false,
    }, discountApplications: [], discountCodes: [], appliedGiftCards: [],
    lines: { nodes: quantity ? [{
      __typename: 'CartLine', id: 'gid://shopify/CartLine/3', viewKey, quantity, attributes: [],
      merchandise: {
        __typename: 'ProductVariant', id: variantId, availableForSale: true, currentlyNotInStock: false,
        requiresComponents: false, selectedOptions: [{ name: 'Title', value: 'Default Title' }], image: null,
        product: { id: productId, title: 'Bikini 01', requiresSellingPlan: false },
      },
      cost: {
        amountPerQuantity: { amount: '129.90', currencyCode: 'BRL' }, compareAtAmountPerQuantity: null,
        subtotalAmount: { amount, currencyCode: 'BRL' }, totalAmount: { amount, currencyCode: 'BRL' },
      },
      discountAllocations: [], instructions: { canRemove: true, canUpdateQuantity: true }, parentRelationship: null,
    }] : [], pageInfo: { hasNextPage: false, endCursor: null } },
  };
}

function providerResponse(data: unknown) {
  return Response.json({ data }, { headers: { 'X-Shopify-API-Version': '2026-10' } });
}
function testHeaders(read = false) {
  return {
    authorization: `Bearer ${read ? values.ALVA_SERVICE_READ_TOKEN : values.ALVA_SERVICE_OPERATIONS_TOKEN}`,
    'x-alva-commerce-mode': 'shopify-test', 'x-alva-origin': values.ALVA_PUBLIC_ORIGIN,
    'x-alva-buyer-ip': '198.51.100.17',
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Shopify CartViewV2 handoff for Bikini 01', () => {
  it('fails buyer-originated requests closed before Shopify when trusted ingress metadata is missing', async () => {
    const send = vi.fn();
    const config = loadConfig(values);
    const adapter = createShopifyTestCommerce(config, send);
    const app = buildApp(config, adapter);
    try {
      const response = await app.inject({ method: 'GET', url: '/internal/v1/cart', headers: {
        authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`, 'x-alva-cart-contract': 'v2',
      } });
      expect(response.statusCode).toBe(503);
      expect(send).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it.each([
    { subtotalAmountEstimated: false, totalAmountEstimated: false },
    { subtotalAmountEstimated: true, totalAmountEstimated: false },
    { subtotalAmountEstimated: false, totalAmountEstimated: true },
    { subtotalAmountEstimated: true, totalAmountEstimated: true },
  ])('persists v2 receipts and permits hosted handoff with cost estimates %j', async estimates => {
    let quantity = 0;
    const snapshot = () => {
      const result = cart(quantity);
      Object.assign(result.cost, estimates);
      return result;
    };
    const send = vi.fn(async (_url: URL, init: RequestInit) => {
      const request = JSON.parse(String(init.body)) as { query: string; variables: Record<string, unknown> };
      expect(new Headers(init.headers).get('Shopify-Storefront-Buyer-IP')).toBe('198.51.100.17');
      if (request.query.includes('AlvaShopifyProduct')) return providerResponse({ product });
      if (request.query.includes('AlvaShopifyCartCreate')) {
        quantity = 1;
        return providerResponse({ cartCreate: { cart: snapshot(), userErrors: [], warnings: [] } });
      }
      if (request.query.includes('AlvaShopifyCartUpdate')) {
        quantity = (request.variables.lines as Array<{ quantity: number }>)[0]!.quantity;
        return providerResponse({ cartLinesUpdate: { cart: snapshot(), userErrors: [], warnings: [] } });
      }
      if (request.query.includes('AlvaShopifyCartCheckout')) {
        return providerResponse({ cart: { checkoutUrl: 'https://checkout.alva.test/checkouts/opaque?key=private-checkout' } });
      }
      if (request.query.includes('AlvaShopifyCart')) return providerResponse({ cart: snapshot() });
      throw new Error('Unexpected Shopify operation.');
    });
    const config = loadConfig(values);
    const adapter = createShopifyTestCommerce(config, send);
    const app = buildApp(config, adapter);
    try {
      const created = await app.inject({ method: 'POST', url: '/internal/v1/cart', headers: {
        ...testHeaders(), 'content-type': 'application/json', 'x-alva-fetch-site': 'same-origin', 'x-alva-cart-contract': 'v2',
      }, payload: {
        context: '00000000-0000-4000-8000-000000000001', variantId, quantity: 1, expectedUnitPriceMinor: 12990,
        intentId: '00000000-0000-4000-8000-000000000002',
      } });
      expect(send).toHaveBeenCalled();
      expect(send.mock.calls.map(([, init]) => (JSON.parse(String(init.body)) as { query: string }).query.match(/AlvaShopify\w+/)?.[0])).toEqual(['AlvaShopifyProduct', 'AlvaShopifyCartCreate']);
      expect(created.statusCode).toBe(200);
      expect(created.json()).toMatchObject({ requiresReview: false, cost: {
        subtotalAmount: { estimated: estimates.subtotalAmountEstimated },
        totalAmount: { estimated: estimates.totalAmountEstimated },
      } });
      const firstCookie = created.headers['set-cookie'] as string;
      const createdCart = JSON.parse(created.body) as { context: string; revision: number; lastIntentId: string; reviewToken: string; lines: Array<{ lineRef: string }> };
      expect(createdCart).toMatchObject({ context: '00000000-0000-4000-8000-000000000001', revision: 1, lastIntentId: '00000000-0000-4000-8000-000000000002' });
      expect(JSON.stringify(createdCart)).not.toContain('private-test-capability');

      const currentRead = await app.inject({ method: 'GET', url: '/internal/v1/cart', headers: {
        ...testHeaders(), cookie: firstCookie.split(';', 1)[0], 'x-alva-cart-contract': 'v2',
      } });
      expect(currentRead.statusCode).toBe(200);
      expect(currentRead.json()).toMatchObject({ requiresReview: false, cost: {
        subtotalAmount: { estimated: estimates.subtotalAmountEstimated },
        totalAmount: { estimated: estimates.totalAmountEstimated },
      } });
      const beforeUpdate = JSON.parse(currentRead.body) as typeof createdCart;
      const lineRef = (JSON.parse(currentRead.body) as { lines: Array<{ lineRef: string }> }).lines[0]!.lineRef;
      const changed = await app.inject({ method: 'PUT', url: `/internal/v1/cart/lines/${lineRef}`, headers: {
        ...testHeaders(), cookie: firstCookie.split(';', 1)[0], 'content-type': 'application/json',
        'x-alva-fetch-site': 'same-origin', 'x-alva-cart-contract': 'v2',
      }, payload: {
        context: beforeUpdate.context, quantity: 2, reviewToken: beforeUpdate.reviewToken,
        intentId: '00000000-0000-4000-8000-000000000003',
      } });
      expect(changed.statusCode).toBe(200);
      const secondCookie = changed.headers['set-cookie'] as string;
      const updatedCart = JSON.parse(changed.body) as typeof createdCart;
      expect(updatedCart).toMatchObject({ revision: 2, lastIntentId: '00000000-0000-4000-8000-000000000003' });
      const identity = await cartIdentity(config).read(secondCookie.split(';', 1)[0]);
      expect(identity).toMatchObject({ revision: 2, lastIntentId: updatedCart.lastIntentId });
      expect(send.mock.calls.length).toBeGreaterThan(0);

      const added = await app.inject({ method: 'POST', url: '/internal/v1/cart/lines', headers: {
        ...testHeaders(), cookie: secondCookie.split(';', 1)[0], 'content-type': 'application/json',
        'x-alva-fetch-site': 'same-origin', 'x-alva-cart-contract': 'v2',
      }, payload: {
        context: updatedCart.context, variantId, quantity: 3, expectedUnitPriceMinor: 12990,
        reviewToken: updatedCart.reviewToken, intentId: '00000000-0000-4000-8000-000000000004',
      } });
      expect(added.statusCode).toBe(200);
      expect(added.json()).toMatchObject({ revision: 3, units: 3, requiresReview: false });
      const thirdCookie = added.headers['set-cookie'] as string;

      const checkout = await app.inject({ method: 'POST', url: '/internal/v1/checkout', headers: {
        ...testHeaders(), cookie: thirdCookie.split(';', 1)[0], 'content-type': 'application/json', 'x-alva-fetch-site': 'same-origin',
      }, payload: { reviewToken: added.json().reviewToken } });
      expect(checkout.statusCode).toBe(200);
      expect(JSON.parse(checkout.body)).toEqual({ checkoutUrl: 'https://checkout.alva.test/checkouts/opaque?key=private-checkout' });
    } finally { await app.close(); }
  });

  it.each([
    'subtotal', 'total', 'charge', 'subtotal-estimate', 'total-estimate', 'line-price', 'quantity',
    'unavailable', 'backorder', 'catalog-unavailable', 'checkout-host',
  ])('keeps estimated-cart checkout guarded after %s changes', async change => {
    const snapshot = cart(1);
    snapshot.cost.subtotalAmountEstimated = true;
    snapshot.cost.totalAmountEstimated = true;
    const currentProduct = structuredClone(product);
    const checkoutQuery = vi.fn();
    const send = vi.fn(async (_url: URL, init: RequestInit) => {
      const { query } = JSON.parse(String(init.body)) as { query: string };
      if (query.includes('AlvaShopifyProduct')) return providerResponse({ product: currentProduct });
      if (query.includes('AlvaShopifyCartCreate')) {
        return providerResponse({ cartCreate: { cart: snapshot, userErrors: [], warnings: [] } });
      }
      if (query.includes('AlvaShopifyCartCheckout')) {
        checkoutQuery();
        return providerResponse({ cart: { checkoutUrl: 'https://unapproved.alva.test/checkouts/opaque' } });
      }
      if (query.includes('AlvaShopifyCart')) return providerResponse({ cart: snapshot });
      throw new Error('Unexpected Shopify operation.');
    });
    const carts = createShopifyTestCommerce(loadConfig(values), send).shopifyTestCarts!;
    const created = await carts.create(undefined, {
      context: '00000000-0000-4000-8000-000000000001', variantId, quantity: 1, expectedUnitPriceMinor: 12990,
      intentId: '00000000-0000-4000-8000-000000000002',
    }, '198.51.100.17');
    const cookie = created.setCookie.split(';', 1)[0]!;
    const line = snapshot.lines.nodes[0]!;
    if (change === 'subtotal') snapshot.cost.subtotalAmount.amount = '130.00';
    if (change === 'total') snapshot.cost.totalAmount.amount = '130.00';
    if (change === 'charge') snapshot.cost.checkoutChargeAmount.amount = '130.00';
    if (change === 'subtotal-estimate') snapshot.cost.subtotalAmountEstimated = false;
    if (change === 'total-estimate') snapshot.cost.totalAmountEstimated = false;
    if (change === 'line-price') line.cost.amountPerQuantity.amount = '130.00';
    if (change === 'quantity') { line.quantity = 2; snapshot.totalQuantity = 2; }
    if (change === 'unavailable') line.merchandise.availableForSale = false;
    if (change === 'backorder') line.merchandise.currentlyNotInStock = true;
    if (change === 'catalog-unavailable') {
      currentProduct.availableForSale = false;
      currentProduct.variants.nodes[0]!.availableForSale = false;
    }
    if (change === 'checkout-host') {
      await expect(carts.checkout(cookie, created.result.reviewToken!, '198.51.100.17')).rejects.toBeInstanceOf(CommerceUnavailableError);
      expect(checkoutQuery).toHaveBeenCalledOnce();
      return;
    }
    await expect(carts.checkout(cookie, created.result.reviewToken!, '198.51.100.17'))
      .rejects.toMatchObject({ statusCode: 409, code: 'cart_conflict' });
    expect(checkoutQuery).not.toHaveBeenCalled();
    if (['unavailable', 'backorder', 'catalog-unavailable'].includes(change)) {
      const current = await carts.read(cookie, '198.51.100.17');
      expect(current.lines[0]?.valid).toBe(false);
      await expect(carts.checkout(cookie, current.reviewToken!, '198.51.100.17'))
        .rejects.toMatchObject({ statusCode: 409, code: 'cart_locked' });
      expect(checkoutQuery).not.toHaveBeenCalled();
    }
  });

  it.each([
    { viewKey: null, outcome: 'confirmed' },
    { viewKey: '2:synthetic-line-view-key', outcome: 'confirmed' },
    { viewKey: null, outcome: 'malformed' },
    { viewKey: '2:synthetic-line-view-key', outcome: 'malformed' },
    { viewKey: null, outcome: 'denied' },
    { viewKey: '2:synthetic-line-view-key', outcome: 'denied' },
  ])('handles last-line removal with %j', async ({ viewKey, outcome }) => {
    let snapshot = cart(1, viewKey);
    snapshot.cost.subtotalAmountEstimated = true;
    snapshot.cost.totalAmountEstimated = true;
    snapshot.lines.nodes[0]!.instructions.canRemove = outcome !== 'denied';
    const removeQuery = vi.fn();
    const send = vi.fn(async (_url: URL, init: RequestInit) => {
      const { query, variables } = JSON.parse(String(init.body)) as { query: string; variables: Record<string, unknown> };
      if (query.includes('AlvaShopifyProduct')) return providerResponse({ product });
      if (query.includes('AlvaShopifyCartCreate')) {
        return providerResponse({ cartCreate: { cart: snapshot, userErrors: [], warnings: [] } });
      }
      if (query.includes('AlvaShopifyCartRemove')) {
        removeQuery();
        expect(query).toContain('cartLinesRemove(cartId: $cartId, lineIds: $lineIds)');
        expect(query).not.toContain('viewKeys');
        expect(variables).toEqual({
          cartId: snapshot.id,
          lineIds: [snapshot.lines.nodes[0]!.id],
          linesFirst: 100,
        });
        snapshot = cart(0);
        const returned = outcome === 'malformed'
          ? { ...snapshot, cost: { ...snapshot.cost, checkoutChargeAmount: null } }
          : snapshot;
        return providerResponse({ cartLinesRemove: { cart: returned, userErrors: [], warnings: [] } });
      }
      if (query.includes('AlvaShopifyCart')) return providerResponse({ cart: snapshot });
      throw new Error('Unexpected Shopify operation.');
    });
    const app = buildApp(loadConfig(values), createShopifyTestCommerce(loadConfig(values), send));
    const context = '00000000-0000-4000-8000-000000000001';
    const createIntent = '00000000-0000-4000-8000-000000000002';
    const removeIntent = '00000000-0000-4000-8000-000000000003';
    const headers = {
      ...testHeaders(), 'content-type': 'application/json', 'x-alva-fetch-site': 'same-origin', 'x-alva-cart-contract': 'v2',
    };
    try {
      const created = await app.inject({ method: 'POST', url: '/internal/v1/cart', headers, payload: {
        context, variantId, quantity: 1, expectedUnitPriceMinor: 12990, intentId: createIntent,
      } });
      expect(created.statusCode).toBe(200);
      const cookie = (created.headers['set-cookie'] as string).split(';', 1)[0]!;
      const current = created.json();
      const removed = await app.inject({ method: 'PUT', url: `/internal/v1/cart/lines/${current.lines[0].lineRef}`, headers: {
        ...headers, cookie,
      }, payload: { context, quantity: 0, reviewToken: current.reviewToken, intentId: removeIntent } });
      if (outcome === 'denied') {
        expect(removed.statusCode).toBe(409);
        expect(removed.json().error.code).toBe('cart_conflict');
        expect(removeQuery).not.toHaveBeenCalled();
        expect(removed.headers['set-cookie']).toBeUndefined();
        return;
      }
      expect(removeQuery).toHaveBeenCalledOnce();
      let readCookie = cookie;
      if (outcome === 'malformed') {
        expect(removed.statusCode).toBe(503);
        expect(removed.headers['set-cookie']).toBeUndefined();
      } else {
        expect(removed.statusCode).toBe(200);
        expect(removed.json()).toMatchObject({
          context, revision: 2, lastIntentId: removeIntent, units: 0, lines: [], requiresReview: false,
          cost: { subtotalAmount: { amount: { minor: 0 } }, totalAmount: { amount: { minor: 0 } } },
        });
        readCookie = (removed.headers['set-cookie'] as string).split(';', 1)[0]!;
      }
      const read = await app.inject({ method: 'GET', url: '/internal/v1/cart', headers: { ...headers, cookie: readCookie } });
      expect(read.statusCode).toBe(200);
      expect(read.json()).toMatchObject({
        context, units: 0, lines: [], revision: outcome === 'malformed' ? 1 : 2,
        lastIntentId: outcome === 'malformed' ? createIntent : removeIntent,
      });
      expect(read.body).not.toContain('private-test-capability');
    } finally { await app.close(); }
  });
});
