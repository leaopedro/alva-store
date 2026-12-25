import { describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { createShopifyTestCommerce } from '../src/commerce/shopify-test.js';
import { cartIdentity } from '../src/commerce/cart-identity.js';

const values = {
  ALVA_DEPLOYMENT_ENV: 'preview', ALVA_COMMERCE_MODE: 'shopify-test', ALVA_PUBLIC_ORIGIN: 'https://alva-preview.test',
  ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64),
  ALVA_SHOPIFY_STORE_DOMAIN: 'alva-test.myshopify.com', ALVA_SHOPIFY_STOREFRONT_TOKEN: 'test-storefront-token',
  ALVA_SHOPIFY_TEST_PRODUCT_HANDLE: 'bikini-01', ALVA_SHOPIFY_TEST_PRODUCT_SKU: 'BIKINI-01-M',
  ALVA_SHOPIFY_CHECKOUT_HOST: 'checkout.alva.test', RAILWAY_ENVIRONMENT_NAME: 'staging',
  RAILWAY_PROJECT_ID: 'project-staging', RAILWAY_SERVICE_ID: 'service-staging',
  ALVA_RAILWAY_STAGING_PROJECT_ID: 'project-staging', ALVA_RAILWAY_STAGING_SERVICE_ID: 'service-staging', PORT: '4100',
} as NodeJS.ProcessEnv;

const product = {
  id: 'gid://shopify/Product/1', handle: 'bikini-01', title: 'Bikini 01', availableForSale: true,
  featuredImage: null, priceRange: { minVariantPrice: { amount: '129.90', currencyCode: 'BRL' }, maxVariantPrice: { amount: '129.90', currencyCode: 'BRL' } },
  description: 'Descrição do produto', tags: [], requiresSellingPlan: false,
  images: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
  variants: { nodes: [{
    id: 'gid://shopify/ProductVariant/2', sku: 'BIKINI-01-M', selectedOptions: [{ name: 'Tamanho', value: 'M' }],
    availableForSale: true, currentlyNotInStock: false, requiresComponents: false,
    price: { amount: '129.90', currencyCode: 'BRL' }, compareAtPrice: null, image: null,
  }], pageInfo: { hasNextPage: false, endCursor: null } },
};

function cart(quantity: number) {
  const amount = (12990 * quantity / 100).toFixed(2);
  return {
    id: 'gid://shopify/Cart/1?key=private-test-capability', totalQuantity: quantity,
    cost: {
      checkoutChargeAmount: { amount, currencyCode: 'BRL' }, subtotalAmount: { amount, currencyCode: 'BRL' }, subtotalAmountEstimated: false,
      totalAmount: { amount, currencyCode: 'BRL' }, totalAmountEstimated: false,
    }, discountApplications: [], discountCodes: [], appliedGiftCards: [],
    lines: { nodes: quantity ? [{
      __typename: 'CartLine', id: 'gid://shopify/CartLine/3', viewKey: null, quantity, attributes: [],
      merchandise: {
        __typename: 'ProductVariant', id: 'gid://shopify/ProductVariant/2', availableForSale: true, currentlyNotInStock: false,
        requiresComponents: false, selectedOptions: [{ name: 'Tamanho', value: 'M' }], image: null,
        product: { id: 'gid://shopify/Product/1', title: 'Bikini 01', requiresSellingPlan: false },
      },
      cost: {
        amountPerQuantity: { amount: '129.90', currencyCode: 'BRL' }, compareAtAmountPerQuantity: null,
        subtotalAmount: { amount, currencyCode: 'BRL' }, totalAmount: { amount, currencyCode: 'BRL' },
      },
      discountAllocations: [], instructions: { canRemove: true, canUpdateQuantity: true }, parentRelationship: null,
    }] : [], pageInfo: { hasNextPage: false, endCursor: null } },
  };
}

function json(data: unknown) {
  return new Response(JSON.stringify({ data }), { status: 200, headers: { 'content-type': 'application/json' } });
}

describe('Shopify test cart handoff for the approved Bikini 01 fixture', () => {
  it('refuses cart and continuation requests without the internal test marker and trusted request metadata', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const config = loadConfig(values);
    const app = buildApp(config, createShopifyTestCommerce(config));
    try {
      const read = await app.inject({ method: 'GET', url: '/internal/v1/cart', headers: {
        authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`,
      } });
      expect(read.statusCode).toBe(403);
      const catalog = await app.inject({ method: 'GET', url: '/internal/v1/catalog', headers: {
        authorization: `Bearer ${values.ALVA_SERVICE_READ_TOKEN}`,
      } });
      expect(catalog.statusCode).toBe(403);
      const continuation = await app.inject({ method: 'GET', url: '/internal/v1/checkout/continuation', headers: {
        authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`,
      } });
      expect(continuation.statusCode).toBe(403);
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      await app.close();
      vi.unstubAllGlobals();
    }
  });

  it('passes a reconstructed buyer IP on Shopify test product reads', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { query: string };
      expect(body.query).toContain('AlvaShopifyProduct');
      return json({ product });
    });
    vi.stubGlobal('fetch', fetchMock);
    const config = loadConfig(values);
    const app = buildApp(config, createShopifyTestCommerce(config));
    try {
      const result = await app.inject({ method: 'GET', url: '/internal/v1/products/bikini-01', headers: {
        authorization: `Bearer ${values.ALVA_SERVICE_READ_TOKEN}`, 'x-alva-commerce-mode': 'shopify-test',
        'x-alva-origin': values.ALVA_PUBLIC_ORIGIN, 'x-alva-fetch-site': 'same-origin', 'x-alva-buyer-ip': '198.51.100.17',
      } });
      expect(result.statusCode).toBe(200);
      const [, init] = fetchMock.mock.calls[0]!;
      expect(new Headers(init?.headers).get('Shopify-Storefront-Buyer-IP')).toBe('198.51.100.17');
    } finally {
      await app.close();
      vi.unstubAllGlobals();
    }
  });

  it('confirms creation from Shopify canonical data, keeps intent receipts transient, and validates the exact checkout host', async () => {
    let quantity = 0;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> };
      if (body.query.includes('AlvaShopifyProduct')) return json({ product });
      if (body.query.includes('AlvaShopifyCartCreate')) {
        quantity = 1;
        return json({ cartCreate: { cart: cart(quantity), userErrors: [], warnings: [] } });
      }
      if (body.query.includes('AlvaShopifyCartUpdate')) {
        const lines = body.variables.lines as Array<{ quantity: number }>;
        quantity = lines[0]!.quantity;
        return json({ cartLinesUpdate: { cart: cart(quantity), userErrors: [], warnings: [] } });
      }
      if (body.query.includes('AlvaShopifyCartCheckout')) return json({ cart: { checkoutUrl: 'https://checkout.alva.test/checkouts/opaque?key=private-test' } });
      if (body.query.includes('AlvaShopifyCart')) return json({ cart: cart(quantity) });
      throw new Error('Unexpected provider operation.');
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const commerce = createShopifyTestCommerce(loadConfig(values));
      const variantId = 'gid://shopify/ProductVariant/2';
      await expect(commerce.shopifyTestCarts.create(undefined, {
        context: '00000000-0000-4000-8000-000000000001', variantId, quantity: 1,
      }, '203.0.113.10')).rejects.toMatchObject({ code: 'price_changed' });
      expect(fetchMock).not.toHaveBeenCalled();
      const created = await commerce.shopifyTestCarts.create(undefined, {
        context: '00000000-0000-4000-8000-000000000001', variantId, quantity: 1,
        expectedUnitPriceMinor: 12990, intentId: '00000000-0000-4000-8000-000000000002',
      }, '203.0.113.10');
      expect(created.result.lastIntentId).toBe('00000000-0000-4000-8000-000000000002');
      expect(created.result.revision).toBe(1);
      expect(created.result.lines[0]).toMatchObject({ variantId, quantity: 1, unitPrice: { currency: 'BRL', minor: 12990 } });
      const cookie = created.setCookie.split(';', 1)[0]!;
      await expect(commerce.shopifyTestCarts.add(cookie, {
        context: created.result.context!, variantId, quantity: 2,
        reviewToken: created.result.reviewToken!, intentId: '00000000-0000-4000-8000-000000000003',
      }, '203.0.113.10')).rejects.toMatchObject({ code: 'price_changed' });
      expect(fetchMock.mock.calls.some(call => String(call[1]?.body).includes('AlvaShopifyCartUpdate'))).toBe(false);
      const added = await commerce.shopifyTestCarts.add(cookie, {
        context: created.result.context!, variantId, quantity: 2, expectedUnitPriceMinor: 12990,
        reviewToken: created.result.reviewToken!, intentId: '00000000-0000-4000-8000-000000000003',
      }, '203.0.113.10');
      expect(added.lastIntentId).toBe('00000000-0000-4000-8000-000000000003');
      expect(added.lines[0]).toMatchObject({ quantity: 2, unitPrice: { currency: 'BRL', minor: 12990 } });
      const laterRead = await commerce.shopifyTestCarts.read(cookie, '203.0.113.10');
      expect(laterRead.lastIntentId).toBeNull();
      expect(laterRead.lines[0]?.quantity).toBe(2);
      expect(laterRead.reviewToken).toMatch(/^\d+\.[A-Za-z0-9_-]{43}$/);
      const identityTools = cartIdentity(loadConfig(values), 'alva-test.myshopify.com');
      const identity = await identityTools.read(cookie);
      expect(identity && identity !== 'invalid' && identityTools.matchesReview(laterRead.reviewToken!, identity, {
        revision: laterRead.revision, lines: laterRead.lines, subtotal: laterRead.subtotal, units: laterRead.units, requiresReview: laterRead.requiresReview,
      })).toBe(true);
      const handoff = await commerce.shopifyTestCarts.checkout(cookie, laterRead.reviewToken!, '203.0.113.10');
      expect(new URL(handoff.checkoutUrl).hostname).toBe('checkout.alva.test');
      expect(fetchMock).toHaveBeenCalledTimes(18);
      for (const [, init] of fetchMock.mock.calls) {
        expect(new Headers(init?.headers).get('Shopify-Storefront-Buyer-IP')).toBe('203.0.113.10');
      }
      expect(JSON.stringify(created.result)).not.toContain('private-test-capability');
      expect(JSON.stringify(created.result)).not.toContain('gid://shopify/Cart/');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
