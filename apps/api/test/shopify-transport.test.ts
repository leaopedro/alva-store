import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const responseByteLimit = 1024 * 1024;

describe('Shopify buyer transport contract (synthetic only)', () => {
  beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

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
    expect(console.warn).not.toHaveBeenCalled();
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
    const cancel = vi.spyOn(response.body!, 'cancel');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'version_mismatch' });
    expect(cancel).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledOnce();
  });

  it.each([302, 401, 429, 503])('returns only a safe HTTP status without retrying (%s)', async status => {
    const response = new Response('Private provider error detail.', { status, headers: responseHeaders });
    const cancel = vi.spyOn(response.body!, 'cancel');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, addLine, send)).toEqual({ kind: 'http_error', status });
    expect(cancel).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledOnce();
  });

  it('rejects a redirect followed by a misconfigured injected sender', async () => {
    const response = Response.json({ data: { cart } }, { headers: responseHeaders });
    vi.spyOn(response, 'redirected', 'get').mockReturnValue(true);
    const cancel = vi.spyOn(response.body!, 'cancel');
    const send = vi.fn().mockResolvedValue(response);
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'transport_error' });
    expect(cancel).toHaveBeenCalledOnce();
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

  it('accepts a response at the decoded byte limit with UTF-8 split across chunks', async () => {
    const data = { cart: { ...cart, discountCodes: [{ code: 'CAFÉ', applicable: true }] } };
    const json = Buffer.from(JSON.stringify({ data }));
    const split = json.indexOf('É') + 1;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Buffer.alloc(responseByteLimit - json.byteLength, ' '));
        controller.enqueue(json.subarray(0, split));
        controller.enqueue(json.subarray(split));
        controller.close();
      },
    });
    const send = vi.fn().mockResolvedValue(new Response(stream, { headers: responseHeaders }));

    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'ready', data });
    expect(send).toHaveBeenCalledOnce();
  });

  it('cancels an open response that crosses the decoded byte limit without replaying the mutation', async () => {
    const data = { cartLinesAdd: { cart: { ...cart, discountCodes: [{ code: 'CAFÉ', applicable: true }] }, userErrors: [], warnings: [] } };
    const json = Buffer.from(JSON.stringify({ data }));
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Buffer.alloc(responseByteLimit - json.byteLength + 1, ' '));
        controller.enqueue(json);
      },
      cancel,
    });
    const response = new Response(stream, {
      headers: { ...responseHeaders, 'Content-Length': String(json.byteLength) },
    });
    const send = vi.fn().mockResolvedValue(response);

    expect(await sendShopifyBuyerOperation(config, addLine, send)).toEqual({ kind: 'invalid_response' });
    expect(cancel).toHaveBeenCalledOnce();
    expect(stream.locked).toBe(false);
    expect(send).toHaveBeenCalledOnce();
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

  it('diagnoses removal schema failures using only fixed field names and no values', async () => {
    const sensitive = 'synthetic-credential-cookie-address@example.invalid?key=private-capability';
    const invalidCart = { ...cart, id: sensitive, cost: { ...cart.cost, totalAmountEstimated: sensitive } };
    const send = vi.fn().mockResolvedValue(Response.json({
      data: { cartLinesRemove: { cart: invalidCart, userErrors: [], warnings: [] } },
    }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, {
      ...readCart, operation: SHOPIFY_CART_OPERATIONS.remove, variables: { cartId, lineIds: [sensitive] },
    }, send)).toEqual({ kind: 'invalid_response' });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_remove', status: 200,
      category: 'invalid_response', reason: 'data_schema',
      paths: ['cartLinesRemove.cart.cost.totalAmountEstimated'],
    });
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(sensitive);
    expect(send).toHaveBeenCalledOnce();
  });

  it('logs only allowlisted GraphQL categories even with hostile provider fields', async () => {
    const sensitive = 'synthetic-token-cart-cookie-person@example.invalid?key=private-capability';
    const send = vi.fn().mockResolvedValue(Response.json({
      data: { cart: { ...cart, id: sensitive } },
      errors: [
        { message: sensitive, extensions: { code: sensitive }, path: [sensitive] },
        { message: sensitive, extensions: { code: 'ACCESS_DENIED' } },
        { message: sensitive, extensions: { code: 'ACCESS_DENIED' } },
      ],
    }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({
      kind: 'graphql_error', codes: ['unknown', 'ACCESS_DENIED', 'ACCESS_DENIED'], hasPartialData: true,
    });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_read', status: 200,
      category: 'graphql_error', codes: ['unknown', 'ACCESS_DENIED'], validationCodes: ['unknown'],
    });
    const logged = JSON.stringify(vi.mocked(console.warn).mock.calls);
    for (const privateValue of [sensitive, cartId, config.privateToken, config.shopDomain, buyerIp]) {
      expect(logged).not.toContain(privateValue);
    }
  });

  it.each([
    'argumentNotAccepted', 'undefinedField', 'variableNotUsed', 'variableMismatch',
    'variableRequiresValidType', 'missingRequiredArguments', 'argumentLiteralsIncompatible',
    'badValue', 'GRAPHQL_VALIDATION_FAILED', 'BAD_USER_INPUT',
  ])('diagnoses the exact fixed GraphQL validation category %s without changing the parser result', async code => {
    const sensitive = 'synthetic-cookie-person@example.invalid?key=private-cart';
    const send = vi.fn().mockResolvedValue(Response.json({ errors: [{
      message: sensitive, path: [sensitive], extensions: { code, field: sensitive, argument: sensitive },
    }] }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, {
      ...readCart, operation: SHOPIFY_CART_OPERATIONS.remove,
    }, send)).toEqual({ kind: 'graphql_error', codes: ['unknown'], hasPartialData: false });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_remove', status: 200,
      category: 'graphql_error', codes: ['unknown'], validationCodes: [code],
    });
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(sensitive);
  });

  it.each([
    'argumentNotAccepted?key=synthetic-private-cart', 'undefinedField\nsynthetic-cookie',
    'BAD_USER_INPUT synthetic-person@example.invalid', 'badvalue', null,
    { code: 'undefinedField', credential: 'synthetic-private-token' }, ['undefinedField'],
  ])('reduces hostile or non-exact validation codes to unknown (%j)', async code => {
    const send = vi.fn().mockResolvedValue(Response.json({ errors: [{
      message: 'synthetic-private-message', extensions: { code },
    }] }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, readCart, send))
      .toEqual({ kind: 'graphql_error', codes: ['unknown'], hasPartialData: false });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_read', status: 200,
      category: 'graphql_error', codes: ['unknown'], validationCodes: ['unknown'],
    });
  });

  it('bounds and deduplicates diagnostic validation categories', async () => {
    const send = vi.fn().mockResolvedValue(Response.json({ errors: [
      ...Array.from({ length: 8 }, () => ({ message: 'private', extensions: { code: 'undefinedField' } })),
      { message: 'private', extensions: { code: 'badValue' } },
    ] }, { headers: responseHeaders }));
    await sendShopifyBuyerOperation(config, readCart, send);
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_read', status: 200,
      category: 'graphql_error', codes: ['unknown'], validationCodes: ['undefinedField'],
    });
  });

  it('bounds schema diagnostics and replaces array indices with a fixed marker', async () => {
    const sensitive = 'synthetic-private-field-value';
    const send = vi.fn().mockResolvedValue(Response.json({ data: { cart: {
      ...cart, discountCodes: Array.from({ length: 20 }, () => ({ code: sensitive, applicable: sensitive })),
    } } }, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'invalid_response' });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_read', status: 200,
      category: 'invalid_response', reason: 'data_schema', paths: ['cart.discountCodes.*.applicable'],
    });
  });

  it.each([
    { body: 'synthetic-private-malformed-json', reason: 'body_or_json' },
    { body: JSON.stringify({ errors: [{ message: 42, extensions: { code: 'synthetic-private-code' } }] }), reason: 'envelope' },
  ])('distinguishes bounded body and envelope failures ($reason)', async ({ body, reason }) => {
    const send = vi.fn().mockResolvedValue(new Response(body, { headers: responseHeaders }));
    expect(await sendShopifyBuyerOperation(config, readCart, send)).toEqual({ kind: 'invalid_response' });
    expect(console.warn).toHaveBeenCalledExactlyOnceWith({
      event: 'shopify_response_failure', operation: 'cart_read', status: 200,
      category: 'invalid_response', reason,
    });
  });
});
