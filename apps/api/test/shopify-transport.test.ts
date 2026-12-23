import { describe, expect, it, vi } from 'vitest';
import { sendShopifyBuyerOperation } from '../src/commerce/shopify-transport.js';
import { SHOPIFY_CART_OPERATIONS } from '../src/commerce/shopify-wire.js';

const config = { shopDomain: 'synthetic-transport-test.myshopify.com', privateToken: 'synthetic-private-token' };
const cartId = 'gid://shopify/Cart/synthetic-transport?key=synthetic-key';
const money = { currencyCode: 'BRL', amount: '0.00' };
const cart = {
  id: cartId,
  totalQuantity: 0,
  cost: {
    checkoutChargeAmount: money,
    subtotalAmount: money,
    subtotalAmountEstimated: false,
    totalAmount: money,
    totalAmountEstimated: false,
  },
  discountApplications: [],
  discountCodes: [],
  appliedGiftCards: [],
  lines: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
};
const buyerIp = '192.0.2.10';
const readCart = { buyerIp, operation: SHOPIFY_CART_OPERATIONS.read, variables: { cartId, linesFirst: 8 } };
const addLine = {
  buyerIp,
  operation: SHOPIFY_CART_OPERATIONS.add,
  variables: { cartId, lines: [{ merchandiseId: 'gid://shopify/ProductVariant/synthetic', quantity: 1 }], linesFirst: 8 },
};
const responseHeaders = { 'X-Shopify-API-Version': '2026-10' };

describe('Shopify buyer transport contract (synthetic only)', () => {
  it.each([buyerIp, '2001:db8::10'])('sends a pinned private request and preserves the canonical cart for %s', async ip => {
    const send = vi.fn(async (url: URL, init: RequestInit) => {
      expect(url.href).toBe('https://synthetic-transport-test.myshopify.com/api/2026-10/graphql.json');
      expect(init).toEqual({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'Shopify-Storefront-Private-Token': config.privateToken,
          'Shopify-Storefront-Buyer-IP': ip,
        },
        body: JSON.stringify({ query: SHOPIFY_CART_OPERATIONS.read.document, variables: readCart.variables }),
        redirect: 'error',
        cache: 'no-store',
        signal: expect.any(AbortSignal),
      });
      return Response.json({ data: { cart } }, { headers: responseHeaders });
    });
    const result = await sendShopifyBuyerOperation(config, { ...readCart, buyerIp: ip }, send);
    expect(send).toHaveBeenCalledOnce();
    expect(result).toEqual({ kind: 'ready', data: { cart } });
  });

  it.each([undefined, '', ' 192.0.2.10', '192.0.2.10, 192.0.2.11', '192.0.2.10:1234', 'fe80::1%eth0'])
    ('stops before sending if the buyer IP is missing or invalid (%s)', async ip => {
      const send = vi.fn();
      expect(await sendShopifyBuyerOperation(config, { ...readCart, buyerIp: ip }, send))
        .toEqual({ kind: 'buyer_ip_unavailable' });
      expect(send).not.toHaveBeenCalled();
    });

  it.each([
    undefined, 'synthetic.example.invalid', 'a.b.myshopify.com', 'synthetic.myshopify.com.evil.invalid',
    'synthetic.myshopify.com:443', 'synthetic.myshopify.com/elsewhere', 'https://synthetic.myshopify.com',
    'synthetic.myshopify.com\n', '-synthetic.myshopify.com',
  ])('stops before sending to a malformed or alternate shop authority (%s)', async shopDomain => {
    const send = vi.fn();
    expect(await sendShopifyBuyerOperation({ ...config, shopDomain }, readCart, send)).toEqual({ kind: 'invalid_config' });
    expect(send).not.toHaveBeenCalled();
  });

  it('requires a private token and rejects unregistered documents before sending', async () => {
    const send = vi.fn();
    expect(await sendShopifyBuyerOperation({ shopDomain: config.shopDomain }, readCart, send)).toEqual({ kind: 'invalid_config' });
    expect(await sendShopifyBuyerOperation({ ...config, privateToken: 'synthetic\ninvalid' }, readCart, send))
      .toEqual({ kind: 'invalid_config' });
    expect(await sendShopifyBuyerOperation(config, {
      ...readCart, operation: { ...readCart.operation, document: 'query Arbitrary { shop { name } }' },
    }, send)).toEqual({ kind: 'invalid_request' });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([{}, { 'X-Shopify-API-Version': '2027-01' }])('rejects a missing or unexpected response version (%j)', async headers => {
    const response = Response.json({ data: { cart } }, { headers: new Headers(headers as Record<string, string>) });
    const json = vi.spyOn(response, 'json');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'version_mismatch' });
    expect(json).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledOnce();
  });

  it.each([302, 401, 429, 503])('returns only a safe HTTP status without retrying (%s)', async status => {
    const response = new Response('Private provider error detail.', { status, headers: responseHeaders });
    const json = vi.spyOn(response, 'json');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, addLine, send)).toEqual({ kind: 'http_error', status });
    expect(json).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledOnce();
  });

  it('rejects a redirect followed by a misconfigured injected sender', async () => {
    const response = Response.json({ data: { cart } }, { headers: responseHeaders });
    vi.spyOn(response, 'redirected', 'get').mockReturnValue(true);
    const json = vi.spyOn(response, 'json');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'transport_error' });
    expect(json).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledOnce();
  });

  it('does not retry or expose send or body failures after mutation dispatch', async () => {
    const send = vi.fn().mockRejectedValue(new Error('Private transport error detail.'));
    expect(await sendShopifyBuyerOperation(config, addLine, send)).toEqual({ kind: 'transport_error' });
    expect(send).toHaveBeenCalledOnce();

    const response = new Response('Malformed provider JSON.', { headers: responseHeaders });
    const malformed = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, addLine, malformed)).toEqual({ kind: 'invalid_response' });
    expect(malformed).toHaveBeenCalledOnce();
  });

  it('returns sanitized GraphQL error codes without accepting partial mutation data', async () => {
    const send = vi.fn().mockResolvedValue(Response.json({
      data: { cartLinesAdd: { cart, userErrors: [], warnings: [] } },
      errors: [{ message: 'Private GraphQL error detail.', extensions: { code: 'INTERNAL_SERVER_ERROR' } }],
    }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, addLine, send)).toEqual({
      kind: 'graphql_error', codes: ['INTERNAL_SERVER_ERROR'], hasPartialData: true,
    });
    expect(send).toHaveBeenCalledOnce();
  });
});
