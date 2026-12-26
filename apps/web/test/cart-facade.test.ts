import { afterEach, describe, expect, it, vi } from 'vitest';
import { CART_COOKIE_NAME } from '@alva/contracts';
import { mutate, readCart } from '../server/facade';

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
const createdV2 = {
  context, revision: 1, lastIntentId: null,
  lines: [{ lineRef: 'fixture-line', canUpdateQuantity: true, canRemove: true, variantId: 'fixture', productId: 'fixture-product',
    name: 'Biquíni Solar', optionsLabel: 'M', quantity: 1,
    cost: { amountPerQuantity: price, subtotalAmount: price, totalAmount: price }, discountAllocations: [], valid: true }],
  cost: { checkoutChargeAmount: price, subtotalAmount: { amount: price, estimated: false }, totalAmount: { amount: price, estimated: false } },
  discountApplications: [], discountCodes: [], appliedGiftCards: [],
  units: 1, requiresReview: false, reviewToken: 'fixture-review',
};

vi.mock('../server/config', () => ({
  loadWebConfig: () => ({
    ALVA_DEPLOYMENT_ENV: 'test',
    ALVA_COMMERCE_MODE: process.env.ALVA_COMMERCE_MODE,
    ALVA_PUBLIC_ORIGIN: 'https://alva.test',
    ALVA_API_URL: 'http://127.0.0.1:4100',
    ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32),
    ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32),
  }),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function createRequest(headers: HeadersInit = {}) {
  return new Request(`${origin}/api/cart`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', ...headers },
    body: JSON.stringify({ variantId: 'fixture', quantity: 1, context }),
  });
}

describe('cart facade transport', () => {
  it('forwards Shopify-test checkout through the explicit v2 and trusted buyer boundary', async () => {
    vi.stubEnv('ALVA_COMMERCE_MODE', 'shopify-test');
    const fetchApi = vi.fn(async (_url: URL, options: RequestInit) => {
      const headers = new Headers(options.headers);
      expect(headers.get('x-alva-cart-contract')).toBe('v2');
      expect(headers.get('x-alva-commerce-mode')).toBe('shopify-test');
      expect(headers.get('x-alva-buyer-ip')).toBe('198.51.100.17');
      expect(headers.get('cookie')).toBe(cookie);
      return Response.json({ checkoutUrl: 'https://checkout.alva.test/checkouts/opaque' });
    });
    vi.stubGlobal('fetch', fetchApi);
    const result = await mutate(new Request(`${origin}/api/checkout`, {
      method: 'POST',
      headers: {
        origin, host: 'alva.test', 'content-type': 'application/json',
        'x-alva-cart-version': 'v2', 'x-vercel-forwarded-for': '198.51.100.17', cookie,
      },
      body: JSON.stringify({ reviewToken: 'test-review' }),
    }), 'checkout');
    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toEqual({ checkoutUrl: 'https://checkout.alva.test/checkouts/opaque' });
    expect(fetchApi).toHaveBeenCalledOnce();
  });

  it('forwards explicit v2 selection across both facade directions and rejects unknown versions before dispatch', async () => {
    const fetchApi = vi.fn(async (_url: URL, options: RequestInit) => {
      expect(new Headers(options.headers).get('x-alva-cart-contract')).toBe('v2');
      const headers = new Headers();
      headers.append('Set-Cookie', setCookie);
      return Response.json(createdV2, { headers });
    });
    vi.stubGlobal('fetch', fetchApi);
    const result = await mutate(createRequest({ 'x-alva-cart-version': 'v2' }), 'cart');
    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toMatchObject({ lines: [{ canUpdateQuantity: true, canRemove: true }] });
    expect(result.headers.getSetCookie()).toEqual([setCookie]);
    const calls = fetchApi.mock.calls.length;
    const rejected = await readCart(new Request(`${origin}/api/cart`, { headers: { 'x-alva-cart-version': 'v3' } }));
    expect(rejected.status).toBe(400);
    expect(fetchApi).toHaveBeenCalledTimes(calls);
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
