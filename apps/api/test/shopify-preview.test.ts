import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { selectCommerceAdapter } from '../src/commerce/select-adapter.js';
import { SHOPIFY_CATALOG_OPERATIONS, SHOPIFY_STOREFRONT_VERSION } from '../src/commerce/shopify-wire.js';
import { loadConfig } from '../src/config.js';

const values = {
  ALVA_DEPLOYMENT_ENV: 'preview',
  RAILWAY_ENVIRONMENT_NAME: 'staging',
  RAILWAY_SERVICE_NAME: 'alva-api-staging',
  ALVA_COMMERCE_MODE: 'shopify-preview',
  ALVA_PUBLIC_ORIGIN: 'https://alva-preview.example.invalid',
  ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  ALVA_CART_COOKIE_KEY: 'a'.repeat(64),
  ALVA_CART_REVIEW_KEY: 'b'.repeat(64),
  ALVA_SHOPIFY_STORE_DOMAIN: 'synthetic-shop.myshopify.com',
  SHOPIFY_STOREFRONT_PRIVATE_TOKEN: 'synthetic-shopify-private-token',
  ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE: 'synthetic-product',
  ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU: 'SYNTH-01',
  ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY: 'beachwear',
};
const catalogUrl = '/internal/v1/catalog';
const productUrl = `/internal/v1/products/${values.ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE}`;
const proofHeader = 'x-alva-catalog-mode';
const buyerIp = '203.0.113.5';
const previewHeaders = {
  [proofHeader]: values.ALVA_COMMERCE_MODE,
  'x-alva-origin': values.ALVA_PUBLIC_ORIGIN,
  'x-alva-buyer-ip': buyerIp,
};
const readHeaders = { ...previewHeaders, authorization: `Bearer ${values.ALVA_SERVICE_READ_TOKEN}` };
const operationsHeaders = {
  authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`,
};
const page = { hasNextPage: false, endCursor: null };
const money = { amount: '129.90', currencyCode: 'BRL' };
const image = { url: 'https://cdn.example.invalid/photo.png', altText: 'Sample', width: 320, height: 320 };
const productId = 'gid://shopify/Product/1';
const variant = {
  id: 'gid://shopify/ProductVariant/1',
  sku: values.ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU,
  selectedOptions: [{ name: 'Title', value: 'Default Title' }],
  availableForSale: true,
  currentlyNotInStock: false,
  requiresComponents: false,
  price: money,
  compareAtPrice: null,
  image,
  product: { id: productId },
};
const product = {
  id: productId,
  handle: values.ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE,
  title: 'Biquíni sintético',
  availableForSale: true,
  featuredImage: image,
  priceRange: { minVariantPrice: money, maxVariantPrice: money },
  description: 'Peça de demonstração.',
  tags: ['verão'],
  requiresSellingPlan: false,
  images: { nodes: [image], pageInfo: page },
  variants: { nodes: [variant], pageInfo: { ...page, hasPreviousPage: false } },
};

function graph(body: unknown, status = 200, version: string = SHOPIFY_STOREFRONT_VERSION) {
  return Response.json(body, { status, headers: { 'X-Shopify-API-Version': version } });
}

function shopifyResponse(result: unknown = product) {
  return graph({ data: { product: result } });
}

function setup(result: () => Response = shopifyResponse) {
  const send = vi.fn(async () => result());
  const config = loadConfig(values);
  const app = buildApp(config, selectCommerceAdapter(config, undefined, send));
  onTestFinished(() => app.close());
  return { app, send };
}

describe('Shopify read-only Preview startup', () => {
  it.each(['local', 'test', 'production'] as const)('rejects the Preview adapter for %s', environment => {
    expect(() => loadConfig({ ...values, ALVA_DEPLOYMENT_ENV: environment })).toThrow();
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_DEPLOYMENT_ENV: environment })).toThrow();
  });

  it.each([
    { RAILWAY_ENVIRONMENT_NAME: undefined },
    { RAILWAY_ENVIRONMENT_NAME: 'production' },
    { RAILWAY_SERVICE_NAME: 'alva-api' },
  ])('rejects Preview outside the authorized Railway staging service %j', override => {
    expect(() => loadConfig({ ...values, ...override })).toThrow('Shopify catalog preview requires the authorized Railway staging service.');
  });

  it.each([
    'ALVA_SHOPIFY_STORE_DOMAIN',
    'SHOPIFY_STOREFRONT_PRIVATE_TOKEN',
    'ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE',
    'ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU',
    'ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY',
  ])('requires %s in Preview', variable => {
    expect(() => loadConfig({ ...values, [variable]: undefined })).toThrow('Invalid Shopify catalog preview configuration.');
  });

  it.each([
    ['ALVA_SHOPIFY_STORE_DOMAIN', 'https://synthetic-shop.myshopify.com'],
    ['ALVA_SHOPIFY_STORE_DOMAIN', 'synthetic-shop.myshopify.com.example.invalid'],
    ['ALVA_SHOPIFY_STORE_DOMAIN', 'synthetic-shop.myshopify.com:443'],
    ['SHOPIFY_STOREFRONT_PRIVATE_TOKEN', 'invalid token'],
    ['ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE', '../unapproved'],
    ['ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU', '   '],
    ['ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY', 'tudo'],
  ])('rejects malformed %s', (variable, value) => {
    expect(() => loadConfig({ ...values, [variable]: value })).toThrow('Invalid Shopify catalog preview configuration.');
  });

  it('keeps existing fixtures independent of Shopify configuration and live startup disabled', async () => {
    const fixture = loadConfig({
      ...values,
      ALVA_COMMERCE_MODE: 'fixture',
      SHOPIFY_STOREFRONT_PRIVATE_TOKEN: undefined,
      ALVA_SHOPIFY_STORE_DOMAIN: undefined,
    });
    expect(fixture.shopifyPreview).toBeUndefined();
    const app = buildApp(fixture, selectCommerceAdapter(fixture));
    onTestFinished(() => app.close());
    const response = await app.inject({ url: catalogUrl, headers: { authorization: readHeaders.authorization } });
    expect(response.statusCode).toBe(200);
    expect(response.headers[proofHeader]).toBeUndefined();
    expect(() => buildApp(loadConfig(values), selectCommerceAdapter(fixture))).toThrow();
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_COMMERCE_MODE: 'live' })).toThrow();
  });
});

describe('Shopify read-only Preview routes', () => {
  it('reuses the pinned product operation with the private token and authenticated buyer IP', async () => {
    const { app, send } = setup();
    const response = await app.inject({
      url: `${catalogUrl}?categoria=beachwear&q=biquini&ordem=maior-preco`,
      headers: {
        ...readHeaders,
        forwarded: 'for=198.51.100.1',
        'x-forwarded-for': '198.51.100.1',
        'x-vercel-forwarded-for': '198.51.100.1',
      },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers[proofHeader]).toBe('shopify-preview');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.json()).toEqual({
      products: [{
        id: productId,
        slug: values.ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE,
        name: product.title,
        category: 'beachwear',
        description: product.description,
        tags: product.tags,
        images: [],
        variants: [{ id: variant.id, sku: variant.sku, options: [], price: { currency: 'BRL', minor: 12990 }, availability: 'available' }],
        decorativeSwatches: [],
        characteristics: [],
      }],
      total: 1,
      nextCursor: null,
    });
    expect(send).toHaveBeenCalledExactlyOnceWith(
      new URL(`https://${values.ALVA_SHOPIFY_STORE_DOMAIN}/api/${SHOPIFY_STOREFRONT_VERSION}/graphql.json`),
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'Shopify-Storefront-Private-Token': values.SHOPIFY_STOREFRONT_PRIVATE_TOKEN,
          'Shopify-Storefront-Buyer-IP': buyerIp,
        },
        body: JSON.stringify({
          query: SHOPIFY_CATALOG_OPERATIONS.product.document,
          variables: { handle: product.handle, country: 'BR', imagesFirst: 1, variantsFirst: 1 },
        }),
        cache: 'no-store',
        redirect: 'error',
      }),
    );
    const detail = await app.inject({ url: productUrl, headers: { ...readHeaders, 'x-alva-buyer-ip': '2001:db8::5' } });
    expect(detail.statusCode).toBe(200);
    expect(detail.headers[proofHeader]).toBe('shopify-preview');
    expect(detail.json()).toEqual(response.json().products[0]);
    expect(send).toHaveBeenLastCalledWith(
      expect.any(URL),
      expect.objectContaining({ headers: expect.objectContaining({ 'Shopify-Storefront-Buyer-IP': '2001:db8::5' }) }),
    );
  });

  it('returns truthful empty catalog counts and skips Shopify when the category or slug already excludes the product', async () => {
    const { app, send } = setup();
    for (const url of [`${catalogUrl}?categoria=moda`, `${catalogUrl}?q=unrelated`]) {
      const response = await app.inject({ url, headers: readHeaders });
      expect(response.statusCode).toBe(200);
      expect(response.headers[proofHeader]).toBe('shopify-preview');
      expect(response.json()).toEqual({ products: [], total: 0, nextCursor: null });
      expect(send).toHaveBeenCalledTimes(url.includes('categoria') ? 0 : 1);
    }
    const detail = await app.inject({ url: '/internal/v1/products/unapproved', headers: readHeaders });
    expect(detail.statusCode).toBe(404);
    expect(detail.headers[proofHeader]).toBe('shopify-preview');
    expect(detail.json().error.code).toBe('not_found');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([catalogUrl, productUrl])('authenticates %s before handling Preview headers', async url => {
    const { app, send } = setup();
    for (const authorization of [undefined, 'Bearer wrong', operationsHeaders.authorization]) {
      const response = await app.inject({
        url,
        headers: { ...(authorization && { authorization }), 'x-alva-origin': values.ALVA_PUBLIC_ORIGIN },
      });
      expect(response.statusCode).toBe(401);
      expect(response.headers[proofHeader]).toBeUndefined();
      expect(response.json().error.code).toBe('unauthorized');
    }
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    { [proofHeader]: undefined },
    { 'x-alva-origin': undefined },
    { 'x-alva-origin': 'https://other-preview.example.invalid' },
    { [proofHeader]: 'fixture' },
    { [proofHeader]: ['shopify-preview', 'shopify-preview'] },
    { 'x-alva-buyer-ip': undefined },
    { 'x-alva-buyer-ip': 'untrusted' },
    { 'x-alva-buyer-ip': '203.0.113.5:444' },
    { 'x-alva-buyer-ip': '203.0.113.5, 203.0.113.6' },
    { 'x-alva-buyer-ip': ['203.0.113.5', '203.0.113.5'] },
    { 'x-alva-buyer-ip': 'fe80::1%eth0' },
  ])('fails closed for malformed or absent trusted header %j', async overrides => {
    const { app, send } = setup();
    const headers = { ...readHeaders, ...overrides, 'x-vercel-forwarded-for': buyerIp, 'x-forwarded-for': buyerIp };
    const presentHeaders = Object.fromEntries(Object.entries(headers).filter(([, value]) => value !== undefined));
    for (const url of [catalogUrl, productUrl]) {
      const response = await app.inject({ url, headers: presentHeaders });
      expect(response.statusCode).toBe(503);
      expect(response.headers[proofHeader]).toBeUndefined();
      expect(response.json().error.code).toBe('unavailable');
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects invalid catalog inputs before querying Shopify', async () => {
    const { app, send } = setup();
    for (const url of [`${catalogUrl}?handle=unapproved`, '/internal/v1/products/INVALID']) {
      const response = await app.inject({ url, headers: readHeaders });
      expect(response.statusCode).toBe(400);
      expect(response.headers[proofHeader]).toBeUndefined();
      expect(response.json().error.code).toBe('invalid_request');
    }
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    ['unpublished or missing product', () => shopifyResponse(null)],
    ['malformed product', () => shopifyResponse({ ...product, variants: undefined })],
    ['unexpected slug', () => shopifyResponse({ ...product, handle: 'unapproved' })],
    ['unexpected SKU', () => shopifyResponse({ ...product, variants: { ...product.variants, nodes: [{ ...variant, sku: 'UNAPPROVED' }] } })],
    ['incomplete variant page', () => shopifyResponse({ ...product, variants: { ...product.variants, pageInfo: { ...product.variants.pageInfo, hasNextPage: true, endCursor: 'next' } } })],
    ['variant page off the beginning', () => shopifyResponse({ ...product, variants: { ...product.variants, pageInfo: { ...product.variants.pageInfo, hasPreviousPage: true } } })],
    ['unexpected second variant', () => shopifyResponse({
      ...product,
      variants: {
        ...product.variants,
        nodes: [variant, { ...variant, id: 'gid://shopify/ProductVariant/2', sku: 'UNAPPROVED', selectedOptions: [{ name: 'Tamanho', value: 'M' }] }],
      },
    })],
    ['incorrect presentment currency', () => shopifyResponse({ ...product, variants: { ...product.variants, nodes: [{ ...variant, price: { ...money, currencyCode: 'USD' } }] } })],
    ['wrong Shopify scope and partial data', () => graph({ data: { product }, errors: [{ message: 'private provider error', extensions: { code: 'ACCESS_DENIED' } }] })],
    ['invalid provider authentication', () => graph({ error: 'private provider error' }, 401)],
    ['provider unavailable', () => graph({ error: 'private provider error' }, 502)],
    ['network failure', () => { throw new Error('private provider error'); }],
    ['fall-forward version', () => graph({ data: { product } }, 200, '2027-01')],
  ])('returns a redacted unavailability response for %s', async (_name, provider) => {
    const { app, send } = setup(provider);
    for (const url of [catalogUrl, productUrl]) {
      const response = await app.inject({ url, headers: readHeaders });
      expect(response.statusCode).toBe(503);
      expect(response.headers[proofHeader]).toBeUndefined();
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(response.json()).toEqual({
        error: { code: 'unavailable', message: 'Não foi possível carregar agora.', reference: expect.any(String) },
      });
    }
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['HTTP throttling', () => graph({ error: 'rate limited' }, 429)],
    ['GraphQL throttling', () => graph({ data: { product: null }, errors: [{ message: 'rate limited', extensions: { code: 'THROTTLED' } }] })],
  ])('preserves Shopify %s as bounded retry guidance', async (_name, provider) => {
    const { app, send } = setup(provider);
    for (const url of [catalogUrl, productUrl]) {
      const response = await app.inject({ url, headers: readHeaders });
      expect(response.statusCode).toBe(429);
      expect(response.headers['retry-after']).toBe('5');
      expect(response.headers[proofHeader]).toBeUndefined();
      expect(response.json().error).toEqual({ code: 'unavailable', message: 'Não foi possível carregar agora.', reference: expect.any(String) });
    }
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('preserves out-of-stock information on an approved read', async () => {
    const { app } = setup(() => shopifyResponse({
      ...product,
      variants: { ...product.variants, nodes: [{ ...variant, availableForSale: false }] },
    }));
    const response = await app.inject({ url: productUrl, headers: readHeaders });
    expect(response.statusCode).toBe(200);
    expect(response.json().variants).toEqual([expect.objectContaining({ availability: 'unavailable' })]);
  });

  it('blocks cart, checkout and newsletter routes without reading Shopify or setting a cookie', async () => {
    const { app, send } = setup();
    const target = { variantId: variant.id, quantity: 1, context: '00000000-0000-4000-8000-000000000001' };
    const validMutationHeaders = {
      ...operationsHeaders,
      'x-alva-origin': values.ALVA_PUBLIC_ORIGIN,
      'x-alva-fetch-site': 'same-origin',
      'content-type': 'application/json',
    };
    for (const url of ['/internal/v1/cart', '/internal/v1/checkout/continuation']) {
      const response = await app.inject({ url, headers: { ...operationsHeaders, cookie: '__Host-alva-cart=synthetic' } });
      expect(response.statusCode).toBe(503);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.headers[proofHeader]).toBeUndefined();
    }
    for (const [method, route, payload] of [
      ['POST', '/cart', target],
      ['POST', '/cart/lines', { ...target, reviewToken: 'synthetic' }],
      ['PUT', '/cart/lines/line-1', { quantity: 2, context: target.context, reviewToken: 'synthetic' }],
      ['POST', '/cart/recovery', {}],
      ['POST', '/checkout', { reviewToken: 'synthetic' }],
      ['POST', '/newsletter', { email: 'synthetic@example.invalid', policyReference: 'synthetic' }],
    ] as const) {
      const response = await app.inject({ method, url: `/internal/v1${route}`, headers: validMutationHeaders, payload });
      expect(response.statusCode).toBe(503);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.headers[proofHeader]).toBeUndefined();
    }
    expect(send).not.toHaveBeenCalled();
  });
});
