import { afterEach, expect, it, vi } from 'vitest';
import { buildApp } from '../../../apps/api/src/app.js';
import { loadConfig } from '../../../apps/api/src/config.js';
import { selectCommerceAdapter } from '../../../apps/api/src/commerce/select-adapter.js';
import { catalog, product } from '../../../apps/web/server/facade';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('pairs the Vercel catalog facade and Railway preview on one authorized Shopify read', async () => {
  const publicOrigin = 'https://alva-fixture-test.vercel.app';
  const apiUrl = 'https://alva-fixture-api.example';
  const store = 'alva-fixture-shop.myshopify.com';
  const environment = {
    NODE_ENV: 'test' as const,
    ALVA_DEPLOYMENT_ENV: 'preview', ALVA_COMMERCE_MODE: 'shopify-preview',
    RAILWAY_ENVIRONMENT_NAME: 'staging', RAILWAY_SERVICE_NAME: 'alva-api-staging',
    ALVA_PUBLIC_ORIGIN: publicOrigin, ALVA_API_URL: apiUrl,
    ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
    ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64),
    SHOPIFY_STOREFRONT_PRIVATE_TOKEN: 'synthetic-provider-token',
    ALVA_SHOPIFY_STORE_DOMAIN: store, ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE: 'sample-product',
    ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU: 'ALVA-SAMPLE', ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY: 'beachwear',
    VERCEL: '1', VERCEL_ENV: 'preview',
  };
  for (const [name, value] of Object.entries(environment)) vi.stubEnv(name, value);
  const money = { amount: '129.9', currencyCode: 'BRL' };
  const pageInfo = { hasNextPage: false, endCursor: null };
  const productId = 'gid://shopify/Product/synthetic-sample';
  const providerResult = {
    id: productId, handle: 'sample-product', title: 'Biquíni de teste',
    availableForSale: true, featuredImage: null,
    priceRange: { minVariantPrice: money, maxVariantPrice: money },
    description: 'Amostra sintética', tags: [], requiresSellingPlan: false,
    images: { nodes: [], pageInfo },
    variants: { nodes: [{
      id: 'gid://shopify/ProductVariant/synthetic-sample', sku: 'ALVA-SAMPLE',
      product: { id: productId }, selectedOptions: [{ name: 'Title', value: 'Default Title' }],
      availableForSale: true, currentlyNotInStock: false, requiresComponents: false,
      price: money, compareAtPrice: null, image: null,
    }], pageInfo: { ...pageInfo, hasPreviousPage: false } },
  };
  const providerRequests: Request[] = [];
  const config = loadConfig(environment);
  const app = buildApp(config, selectCommerceAdapter(config, undefined, async (url, init) => {
    const request = new Request(url, init);
    expect(request.url).toBe(`https://${store}/api/2026-10/graphql.json`);
    providerRequests.push(request);
    return Response.json({ data: { product: providerResult } }, { headers: { 'X-Shopify-API-Version': '2026-10' } });
  }));
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    expect(url.origin).toBe(apiUrl);
    const result = await app.inject({ method: 'GET', url: `${url.pathname}${url.search}`, headers: Object.fromEntries(request.headers) });
    const headers = new Headers();
    for (const [name, value] of Object.entries(result.headers)) {
      if (typeof value === 'string') headers.set(name, value);
    }
    return new Response(result.body, { status: result.statusCode, headers });
  });

  try {
    const headers = {
      host: new URL(publicOrigin).host, 'x-vercel-forwarded-for': '192.0.2.18',
      'x-alva-buyer-ip': '192.0.2.19', 'x-forwarded-for': '192.0.2.20',
    };
    const response = await catalog(new Request(`${publicOrigin}/api/catalog?q=biquini`, { headers }));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.has('x-alva-buyer-ip')).toBe(false);
    expect(await response.json()).toMatchObject({ products: [{ slug: 'sample-product', variants: [{ sku: 'ALVA-SAMPLE', price: { minor: 12990 } }] }], total: 1 });
    expect(providerRequests).toHaveLength(1);
    expect(providerRequests[0]?.headers.get('Shopify-Storefront-Buyer-IP')).toBe('192.0.2.18');
    expect(providerRequests[0]?.headers.get('Shopify-Storefront-Private-Token')).toBe(environment.SHOPIFY_STOREFRONT_PRIVATE_TOKEN);
    expect(await providerRequests[0]?.json()).toMatchObject({ variables: { handle: 'sample-product', country: 'BR' } });

    const detail = await product('sample-product', new Request(`${publicOrigin}/api/products/sample-product`, { headers }));
    expect(detail.status).toBe(200);
    expect(await detail.json()).toMatchObject({ slug: 'sample-product', variants: [{ options: [], price: { currency: 'BRL', minor: 12990 } }] });
    expect(providerRequests).toHaveLength(2);

    const excluded = await product('another-product', new Request(`${publicOrigin}/api/products/another-product`, { headers }));
    expect(excluded.status).toBe(404);
    expect(providerRequests).toHaveLength(2);
  } finally {
    await app.close();
  }
});
