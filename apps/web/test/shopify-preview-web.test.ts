import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { headers } from 'next/headers';
import { GET as catalogRoute } from '../app/api/catalog/route';
import { GET as productRoute } from '../app/api/products/[slug]/route';
import { readCatalog } from '../server/catalog';
import { isShopifyCatalogPreview, loadWebConfig } from '../server/config';
import { mutate, readCart, readContinuation } from '../server/facade';
import { readProduct } from '../server/product';

vi.mock('next/headers', () => ({ headers: vi.fn() }));

const host = 'alva-synthetic.vercel.app';
const origin = `https://${host}`;
const previewEnv = {
  NODE_ENV: 'test' as const,
  ALVA_COMMERCE_MODE: 'shopify-preview',
  ALVA_DEPLOYMENT_ENV: 'preview',
  ALVA_PUBLIC_ORIGIN: origin,
  ALVA_API_URL: 'https://alva-api.test',
  ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  VERCEL: '1',
  VERCEL_ENV: 'preview',
};
const product = {
  id: 'synthetic-product', slug: 'produto-sintetico', name: 'Produto sintético', category: 'beachwear',
  description: '', images: [], decorativeSwatches: [], tags: [], characteristics: [],
  variants: [{ id: 'synthetic-variant', sku: 'SYNTHETIC', options: [], price: { currency: 'BRL', minor: 15900 }, availability: 'available' }],
};
const collection = { products: [product], total: 1, nextCursor: null };
const provenance = { host, 'x-vercel-forwarded-for': '2001:db8::20' };

function stubUpstream(mode = 'shopify-preview') {
  const fetchApi = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async url => Response.json(
    url.pathname === '/internal/v1/catalog' ? collection : product,
    { headers: { ...(mode ? { 'x-alva-catalog-mode': mode } : {}), 'x-alva-buyer-ip': '2001:db8::20', 'set-cookie': 'untrusted=hidden' } },
  ));
  vi.stubGlobal('fetch', fetchApi);
  return fetchApi;
}

function catalogRequest(requestHeaders: HeadersInit = provenance) {
  return new Request(`${origin}/api/catalog?q=Produto`, { headers: requestHeaders });
}

function productRequest(requestHeaders: HeadersInit = provenance) {
  return productRoute(new Request(`${origin}/api/products/${product.slug}`, { headers: requestHeaders }), {
    params: Promise.resolve({ slug: product.slug }),
  });
}

beforeEach(() => {
  for (const [name, value] of Object.entries(previewEnv)) vi.stubEnv(name, value);
  vi.mocked(headers).mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Shopify Preview web configuration', () => {
  it('selects Preview explicitly and preserves an unset or fixture mode for the local runner', () => {
    expect(isShopifyCatalogPreview()).toBe(true);
    expect(loadWebConfig().ALVA_COMMERCE_MODE).toBe('shopify-preview');
    for (const mode of [undefined, 'fixture']) {
      vi.stubEnv('ALVA_COMMERCE_MODE', mode);
      expect(isShopifyCatalogPreview()).toBe(false);
      expect(loadWebConfig({ ...previewEnv, ALVA_COMMERCE_MODE: mode, ALVA_DEPLOYMENT_ENV: 'local', ALVA_PUBLIC_ORIGIN: 'http://127.0.0.1:3100', ALVA_API_URL: 'http://127.0.0.1:4100', VERCEL: undefined, VERCEL_ENV: undefined }).ALVA_COMMERCE_MODE).toBe(mode);
    }
  });

  it.each([
    { ALVA_COMMERCE_MODE: 'shopify-preview ' },
    { ALVA_DEPLOYMENT_ENV: 'production' },
    { ALVA_DEPLOYMENT_ENV: 'local' },
    { VERCEL: undefined },
    { VERCEL: 'true' },
    { VERCEL_ENV: undefined },
    { VERCEL_ENV: 'production' },
    { ALVA_PUBLIC_ORIGIN: 'http://alva-synthetic.vercel.app' },
    { ALVA_PUBLIC_ORIGIN: 'https://alva-synthetic.vercel.app:8443' },
    { ALVA_PUBLIC_ORIGIN: 'https://alva-synthetic.vercel.app/' },
    { ALVA_PUBLIC_ORIGIN: 'https://vercel.app' },
    { ALVA_PUBLIC_ORIGIN: 'https://alva-synthetic.vercel.app.example.test' },
    { ALVA_API_URL: 'http://alva-api.test' },
  ])('rejects mismatched settings %j', (override) => {
    expect(() => loadWebConfig({ ...previewEnv, ...override })).toThrow();
  });
});

describe('Shopify Preview catalog provenance', () => {
  it('uses the route request to reconstruct the read-only web-to-API headers', async () => {
    const fetchApi = stubUpstream();
    const requestHeaders = {
      ...provenance,
      authorization: 'untrusted', cookie: 'untrusted=1', forwarded: 'for=192.0.2.5',
      'x-forwarded-for': '192.0.2.6', 'x-forwarded-host': 'untrusted.test',
      'x-alva-buyer-ip': '192.0.2.7', 'x-alva-catalog-mode': 'fixture',
    };
    const catalog = await catalogRoute(catalogRequest(requestHeaders));
    const detail = await productRequest({ ...requestHeaders, 'x-vercel-forwarded-for': '192.0.2.80' });
    expect([catalog.status, detail.status]).toEqual([200, 200]);
    expect(await catalog.json()).toEqual(collection);
    expect(await detail.json()).toEqual(product);
    expect(headers).not.toHaveBeenCalled();
    expect(fetchApi).toHaveBeenCalledTimes(2);
    expect(fetchApi.mock.calls[0]?.[0].href).toBe(`${previewEnv.ALVA_API_URL}/internal/v1/catalog?categoria=tudo&q=Produto&ordem=destaques`);
    expect(fetchApi.mock.calls[1]?.[0].href).toBe(`${previewEnv.ALVA_API_URL}/internal/v1/products/${product.slug}`);
    for (const [index, expectedIp] of ['2001:db8::20', '192.0.2.80'].entries()) {
      const init = fetchApi.mock.calls[index]?.[1];
      expect(init).toMatchObject({ method: 'GET', redirect: 'error', cache: 'no-store' });
      expect(Object.fromEntries(new Headers(init?.headers))).toEqual({
        accept: 'application/json', authorization: `Bearer ${previewEnv.ALVA_SERVICE_READ_TOKEN}`,
        'x-alva-contract-version': 'v1', 'x-alva-catalog-mode': 'shopify-preview', 'x-alva-buyer-ip': expectedIp,
        'x-alva-origin': previewEnv.ALVA_PUBLIC_ORIGIN,
      });
    }
    for (const response of [catalog, detail]) {
      expect(response.headers.get('cache-control')).toBe('private, no-store');
      expect(response.headers.has('x-alva-catalog-mode')).toBe(false);
      expect(response.headers.has('x-alva-buyer-ip')).toBe(false);
      expect(response.headers.has('set-cookie')).toBe(false);
    }
  });

  it.each([
    { 'x-vercel-forwarded-for': '192.0.2.4' },
    { host: 'different.vercel.app', 'x-forwarded-host': host, 'x-vercel-forwarded-for': '192.0.2.4' },
    { host: `${host}:443`, 'x-vercel-forwarded-for': '192.0.2.4' },
    { host, 'x-forwarded-for': '192.0.2.4', 'x-alva-buyer-ip': '2001:db8::20' },
    { host, 'x-vercel-forwarded-for': '192.0.2.4, 192.0.2.5' },
    { host, 'x-vercel-forwarded-for': 'fe80::1%en0' },
    { host, 'x-vercel-forwarded-for': '192.0.2.4:443' },
  ])('rejects missing or ambiguous provenance on both route handlers %j', async (requestHeaders) => {
    const fetchApi = stubUpstream();
    const normalized = new Headers(Object.entries(requestHeaders).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
    expect((await catalogRoute(catalogRequest(normalized))).status).toBe(503);
    expect((await productRequest(normalized)).status).toBe(503);
    expect(fetchApi).not.toHaveBeenCalled();
    expect(headers).not.toHaveBeenCalled();
  });

  it('gets fresh SSR request headers for catalog and product reads only in Preview', async () => {
    const fetchApi = stubUpstream();
    vi.mocked(headers).mockResolvedValueOnce(new Headers(provenance));
    vi.mocked(headers).mockResolvedValueOnce(new Headers({ ...provenance, 'x-vercel-forwarded-for': '192.0.2.90' }));
    vi.mocked(headers).mockResolvedValue(new Headers({ host }));
    expect(await readCatalog()).toEqual({ ok: true, data: collection });
    expect(await readProduct(product.slug)).toEqual({ kind: 'found', product });
    expect(await readCatalog()).toEqual({ ok: false });
    expect(await readProduct(product.slug)).toEqual({ kind: 'unavailable' });
    expect(fetchApi.mock.calls.map(([, init]) => new Headers(init.headers).get('x-alva-buyer-ip'))).toEqual(['2001:db8::20', '192.0.2.90']);
    expect(headers).toHaveBeenCalledTimes(4);

    vi.stubEnv('ALVA_COMMERCE_MODE', undefined);
    const fetchFixture = stubUpstream('');
    expect(await readCatalog()).toEqual({ ok: true, data: collection });
    expect(await readProduct(product.slug)).toEqual({ kind: 'found', product });
    expect(headers).toHaveBeenCalledTimes(4);
    for (const [, init] of fetchFixture.mock.calls) {
      const forwarded = new Headers(init.headers);
      expect(forwarded.has('x-alva-buyer-ip')).toBe(false);
      expect(forwarded.has('x-alva-catalog-mode')).toBe(false);
    }
  });

  it.each(['', 'fixture', 'shopify-preview, shopify-preview'])('fails closed on an unmatched Preview response marker %j', async (mode) => {
    stubUpstream(mode);
    vi.mocked(headers).mockResolvedValue(new Headers(provenance));
    expect((await catalogRoute(catalogRequest())).status).toBe(503);
    expect((await productRequest()).status).toBe(503);
    expect(await readCatalog()).toEqual({ ok: false });
    expect(await readProduct(product.slug)).toEqual({ kind: 'unavailable' });
  });

  it('keeps a Preview product 404 only when upstream confirms the mode', async () => {
    vi.mocked(headers).mockResolvedValue(new Headers(provenance));
    const notFound = { error: { code: 'not_found', message: 'Produto indisponível.', reference: '00000000-0000-4000-8000-000000000000' } };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(notFound, { status: 404 })));
    expect((await productRequest()).status).toBe(503);
    expect(await readProduct(product.slug)).toEqual({ kind: 'unavailable' });

    vi.stubGlobal('fetch', vi.fn(async () => Response.json(notFound, { status: 404, headers: { 'x-alva-catalog-mode': 'shopify-preview' } })));
    const response = await productRequest();
    expect(response.status).toBe(404);
    expect(response.headers.has('x-alva-catalog-mode')).toBe(false);
    expect(await readProduct(product.slug)).toEqual({ kind: 'not-found' });
  });

  it('rejects a Preview response under fixture settings, even when the caller requests Preview', async () => {
    vi.stubEnv('ALVA_COMMERCE_MODE', 'fixture');
    const fetchApi = stubUpstream();
    const requestHeaders = { ...provenance, 'x-alva-catalog-mode': 'shopify-preview' };
    expect((await catalogRoute(catalogRequest(requestHeaders))).status).toBe(503);
    expect((await productRequest(requestHeaders)).status).toBe(503);
    for (const [, init] of fetchApi.mock.calls) {
      expect(new Headers(init.headers).has('x-alva-catalog-mode')).toBe(false);
    }
  });

  it('blocks cart, checkout, continuation and newsletter before upstream dispatch', async () => {
    const fetchApi = stubUpstream();
    const operations = ['cart', 'addLine', 'quantity', 'recoverCart', 'checkout', 'newsletter'] as const;
    for (const operation of operations) {
      const request = new Request(`${origin}/api/cart`, {
        method: operation === 'quantity' ? 'PUT' : 'POST',
        headers: { ...provenance, origin, 'content-type': 'application/json' },
        body: '{}',
      });
      expect((await mutate(request, operation, 'synthetic-line')).status).toBe(503);
    }
    expect((await readCart(new Request(`${origin}/api/cart`, { headers: provenance }))).status).toBe(503);
    expect((await readContinuation(new Request(`${origin}/api/checkout/continuation`, { headers: provenance }))).status).toBe(503);
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
