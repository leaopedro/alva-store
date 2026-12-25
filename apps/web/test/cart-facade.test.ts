import { afterEach, describe, expect, it, vi } from 'vitest';
import { CART_COOKIE_NAME } from '@alva/contracts';
import { mutate, readCart, readContinuation } from '../server/facade';

const mock = vi.hoisted(() => ({ mode: 'fixture' as 'fixture' | 'shopify-preview' | 'shopify-test' | 'live' }));

const origin = 'https://alva.test';
const operationsToken = 'o'.repeat(32);
const context = '00000000-0000-4000-8000-000000000000';
const cookie = `${CART_COOKIE_NAME}=fixture.envelope`;
const setCookie = `${cookie}; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax`;
const empty = {
  context: null,
  revision: 0,
  lastIntentId: null,
  lines: [],
  subtotal: { currency: 'BRL', minor: 0 },
  units: 0,
  requiresReview: false,
  reviewToken: null,
};
const price = { currency: 'BRL', minor: 21990 };
const created = {
  ...empty, context, revision: 1, reviewToken: 'fixture-review', units: 1, subtotal: price,
  lines: [{
    lineRef: 'fixture-line', editable: true, variantId: 'fixture', productId: 'fixture-product',
    name: 'Biquíni Solar', optionsLabel: 'M', quantity: 1, unitPrice: price, lineTotal: price, valid: true,
  }],
};

vi.mock('../server/config', () => ({
  loadWebConfig: () => ({
    ALVA_DEPLOYMENT_ENV: 'test',
    ALVA_COMMERCE_MODE: mock.mode,
    ALVA_PUBLIC_ORIGIN: 'https://alva.test',
    ALVA_API_URL: 'http://127.0.0.1:4100',
    ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32),
    ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  }),
}));
afterEach(() => { vi.unstubAllGlobals(); mock.mode = 'fixture'; });

function createRequest(headers: HeadersInit = {}) {
  return new Request(`${origin}/api/cart`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ variantId: 'fixture', quantity: 1, context }),
  });
}

describe('cart facade transport', () => {
  it('keeps catalog-only Shopify preview unable to read or mutate a cart', async () => {
    mock.mode = 'shopify-preview';
    const fetchApi = vi.fn();
    vi.stubGlobal('fetch', fetchApi);
    const response = await readCart(new Request(`${origin}/api/cart`));
    expect(response.status).toBe(503);
    expect(fetchApi).not.toHaveBeenCalled();
    mock.mode = 'fixture';
  });

  it('forwards trusted buyer IP with the read-only Shopify preview marker for catalog reads', async () => {
    mock.mode = 'shopify-preview';
    const fetchApi = vi.fn(async () => Response.json({ products: [], total: 0, nextCursor: null }));
    vi.stubGlobal('fetch', fetchApi);
    const response = await (await import('../server/facade')).catalog(new Request(`${origin}/api/catalog`, {
      headers: { 'x-vercel-forwarded-for': '203.0.113.9', 'x-forwarded-for': '198.51.100.8' },
    }));
    expect(response.status).toBe(200);
    const [, options] = (fetchApi.mock.calls as unknown as [URL, RequestInit][])[0]!;
    const internal = new Headers(options.headers);
    expect(internal.get('x-alva-commerce-mode')).toBe('shopify-preview');
    expect(internal.get('x-alva-buyer-ip')).toBe('203.0.113.9');
    expect(internal.has('x-forwarded-for')).toBe(false);
  });

  it('forwards only the trusted Vercel buyer IP and private cart cookie for Shopify test checkout', async () => {
    mock.mode = 'shopify-test';
    const fetchApi = vi.fn(async () => Response.json({ checkoutUrl: 'https://mhphcq-xc.myshopify.com/checkouts/test' }));
    vi.stubGlobal('fetch', fetchApi);
    const response = await mutate(new Request(`${origin}/api/checkout`, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', cookie, 'x-vercel-forwarded-for': '203.0.113.4' },
      body: JSON.stringify({ reviewToken: 'review-token' }),
    }), 'checkout');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const [, options] = (fetchApi.mock.calls as unknown as [URL, RequestInit][])[0]!;
    const internal = new Headers(options.headers);
    expect(internal.get('x-alva-commerce-mode')).toBe('shopify-test');
    expect(internal.get('x-alva-buyer-ip')).toBe('203.0.113.4');
    expect(internal.get('cookie')).toBe(cookie);
    expect(options).toMatchObject({ method: 'POST', redirect: 'error', cache: 'no-store' });
    mock.mode = 'fixture';
  });

  it('rejects an invalid trusted buyer IP before provider transport', async () => {
    mock.mode = 'shopify-test';
    const fetchApi = vi.fn();
    vi.stubGlobal('fetch', fetchApi);
    const response = await mutate(new Request(`${origin}/api/checkout`, {
      method: 'POST', headers: { origin, 'content-type': 'application/json', cookie, 'x-vercel-forwarded-for': '203.0.113.4, 10.0.0.1' },
      body: JSON.stringify({ reviewToken: 'review-token' }),
    }), 'checkout');
    expect(response.status).toBe(403);
    expect(fetchApi).not.toHaveBeenCalled();
    mock.mode = 'fixture';
  });

  it('allows only an explicit Shopify test continuation read with the protected cart cookie', async () => {
    mock.mode = 'shopify-test';
    const fetchApi = vi.fn(async () => Response.json({ checkoutUrl: 'https://mhphcq-xc.myshopify.com/checkouts/existing' }));
    vi.stubGlobal('fetch', fetchApi);
    const response = await readContinuation(new Request(`${origin}/api/checkout/continuation`, {
      headers: { cookie, 'x-vercel-forwarded-for': '203.0.113.4' },
    }));
    expect(response.status).toBe(200);
    const [, options] = (fetchApi.mock.calls as unknown as [URL, RequestInit][])[0]!;
    const internal = new Headers(options.headers);
    expect(internal.get('x-alva-commerce-mode')).toBe('shopify-test');
    expect(internal.get('x-alva-origin')).toBe(origin);
    expect(internal.get('x-alva-fetch-site')).toBe('same-origin');
    expect(internal.get('x-alva-buyer-ip')).toBe('203.0.113.4');
    expect(internal.get('cookie')).toBe(cookie);
    expect(options).toMatchObject({ method: 'GET', redirect: 'error', cache: 'no-store' });
    mock.mode = 'fixture';
  });

  it('constructs its trust headers and forwards exactly one opaque cart cookie', async () => {
    const fetchApi = vi.fn(async () => Response.json(empty));
    vi.stubGlobal('fetch', fetchApi);
    const result = await readCart(new Request(`${origin}/api/cart?path=/untrusted`, {
      headers: {
        cookie: `ignored=1; ${cookie}; protection-bypass=2`,
        authorization: 'untrusted',
        'x-alva-origin': 'https://other.test',
        'x-alva-fetch-site': 'cross-site',
        'x-forwarded-for': '192.0.2.1',
      },
    }));
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
    expect(fetchApi).toHaveBeenCalledOnce();
    const [url, options] = (fetchApi.mock.calls as unknown as [URL, RequestInit][])[0]!;
    expect(url.href).toBe('http://127.0.0.1:4100/internal/v1/cart');
    const internal = new Headers(options.headers);
    expect(internal.get('cookie')).toBe(cookie);
    expect(internal.get('authorization')).toBe(`Bearer ${operationsToken}`);
    for (const header of ['x-alva-origin', 'x-alva-fetch-site', 'x-forwarded-for']) {
      expect(internal.has(header)).toBe(false);
    }
    expect(options).toMatchObject({ method: 'GET', redirect: 'error', cache: 'no-store' });
  });

  it('preserves the exact cart Set-Cookie line while filtering separately received unrelated cookies', async () => {
    const headers = new Headers();
    headers.append('Set-Cookie', 'other=fixture; Expires=Wed, 01 Jan 2031 00:00:00 GMT');
    headers.append('Set-Cookie', setCookie);
    headers.append('Set-Cookie', 'bypass=fixture; Path=/');
    const fetchApi = vi.fn(async (_url: URL, request: RequestInit) => {
      const forwarded = new Headers(request.headers);
      expect(forwarded.get('x-alva-origin')).toBe(origin);
      expect(forwarded.get('x-alva-fetch-site')).toBe('same-origin');
      expect(forwarded.has('cookie')).toBe(false);
      return Response.json(created, { headers });
    });
    vi.stubGlobal('fetch', fetchApi);
    const result = await mutate(createRequest({ cookie: 'other=fixture', 'x-alva-origin': 'https://other.test' }), 'cart');
    expect(result.status).toBe(200);
    expect(result.headers.getSetCookie()).toEqual([setCookie]);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
  });

  it('fails a successful creation closed if its cookie is missing, duplicated, or unsafe', async () => {
    for (const cookies of [[], [setCookie, setCookie], [`${setCookie}; Domain=alva.test`]]) {
      const headers = new Headers();
      cookies.forEach(value => headers.append('Set-Cookie', value));
      vi.stubGlobal('fetch', vi.fn(async () => Response.json(created, { headers })));
      const result = await mutate(createRequest(), 'cart');
      expect(result.status).toBe(503);
      expect(result.headers.getSetCookie()).toHaveLength(0);
    }
  });

  it('forwards no cookie on reads or errors and preserves safe conflict status', async () => {
    const headers = new Headers({ 'Set-Cookie': setCookie, Location: 'https://fixture.invalid' });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json(empty, { headers }))
      .mockResolvedValueOnce(Response.json({ error: { code: 'cart_conflict', message: 'Revise a sacola.', reference: context } }, { status: 409, headers })));
    const read = await readCart(new Request(`${origin}/api/cart`));
    const create = await mutate(createRequest(), 'cart');
    expect(read.status).toBe(200);
    expect(create.status).toBe(409);
    for (const response of [read, create]) {
      expect(response.headers.getSetCookie()).toHaveLength(0);
      expect(response.headers.has('location')).toBe(false);
      expect(response.headers.get('cache-control')).toBe('private, no-store');
    }
  });

  it('forwards expiry only from the explicit fixture recovery route', async () => {
    const expiry = `${CART_COOKIE_NAME}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
    const fetchApi = vi.fn()
      .mockResolvedValueOnce(Response.json(empty, { headers: { 'Set-Cookie': expiry } }))
      .mockResolvedValueOnce(Response.json(empty, { headers: { 'Set-Cookie': setCookie } }))
      .mockResolvedValueOnce(Response.json(created, { headers: { 'Set-Cookie': expiry } }));
    vi.stubGlobal('fetch', fetchApi);
    const recovery = () => new Request(`${origin}/api/cart/recovery`, {
      method: 'POST', headers: { origin, 'content-type': 'application/json', cookie }, body: '{}',
    });
    const expired = await mutate(recovery(), 'recoverCart');
    expect(expired.status).toBe(200);
    expect(expired.headers.getSetCookie()).toEqual([expiry]);
    expect(expired.headers.get('cache-control')).toBe('private, no-store');
    expect((fetchApi.mock.calls[0]?.[0] as URL).pathname).toBe('/internal/v1/cart/recovery');
    expect((await mutate(recovery(), 'recoverCart')).status).toBe(503);
    expect((await mutate(createRequest(), 'cart')).status).toBe(503);
  });

  it('rejects duplicate cart cookies and disallowed mutation origins before forwarding', async () => {
    const fetchApi = vi.fn();
    vi.stubGlobal('fetch', fetchApi);
    const duplicate = await readCart(new Request(`${origin}/api/cart`, { headers: { cookie: `${cookie}; ${cookie}` } }));
    const foreign = await mutate(createRequest({ origin: 'https://other.test', 'x-alva-origin': origin }), 'cart');
    const crossSite = await mutate(createRequest({ 'sec-fetch-site': 'same-site' }), 'cart');
    expect(duplicate.status).toBe(409);
    expect(foreign.status).toBe(403);
    expect(crossSite.status).toBe(403);
    expect(fetchApi).not.toHaveBeenCalled();
  });
});
