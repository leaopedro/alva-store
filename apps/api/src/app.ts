import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import Fastify, { type FastifyReply } from 'fastify';
import { AddCartLineSchema, CartViewSchema, CartViewV2Schema, CatalogQuerySchema, CatalogResponseSchema, CheckoutRequestSchema, CONTRACT_VERSION, CreateCartSchema, LineRefSchema, NewsletterRequestSchema, ProductSchema, RecoverFixtureCartSchema, SetCartQuantitySchema, SlugSchema, type ApiError } from '@alva/contracts';
import type { ApiConfig } from './config.js';
import type { CommerceAdapter } from './commerce/adapter.js';
import { CommerceRateLimitedError, CommerceUnavailableError, ShopifyCartOperationError, unavailableAdapter } from './commerce/adapter.js';
import { createFixtureCarts, FixtureCartError } from './commerce/fixture-carts.js';
import { isShopifyBuyerIp } from './commerce/shopify-transport.js';

function matches(actual: string | undefined, expected: string) {
  if (!actual) return false;
  const a = Buffer.from(actual); const b = Buffer.from(`Bearer ${expected}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
const message = 'Não foi possível carregar agora.';
type CartVersion = 'v1' | 'v2';
function requestedCartVersion(value: string | string[] | undefined): CartVersion | null {
  if (value === undefined) return 'v1';
  if (value === 'v1' || value === 'v2') return value;
  return null;
}
function errorResponse(reply: FastifyReply, status: number, code: ApiError['error']['code'], errorMessage = message) {
  return reply.header('Cache-Control', 'private, no-store').code(status).send({ error: { code, message: errorMessage, reference: randomUUID() } });
}

const previewMode = 'shopify-preview';
function requirePreviewBuyerIp(headers: IncomingHttpHeaders, expectedOrigin: string): string {
  const buyerIp = headers['x-alva-buyer-ip'];
  if (headers['x-alva-catalog-mode'] !== previewMode || headers['x-alva-origin'] !== expectedOrigin || !isShopifyBuyerIp(buyerIp)) {
    throw new CommerceUnavailableError();
  }
  return buyerIp;
}
function requireTestBuyerIp(headers: IncomingHttpHeaders, expectedOrigin: string): string {
  const buyerIp = headers['x-alva-buyer-ip'];
  if (headers['x-alva-commerce-mode'] !== 'shopify-test' || headers['x-alva-origin'] !== expectedOrigin || !isShopifyBuyerIp(buyerIp)) {
    throw new CommerceUnavailableError();
  }
  return buyerIp;
}

export function buildApp(config: ApiConfig, adapter: CommerceAdapter = unavailableAdapter) {
  if (config.ALVA_COMMERCE_MODE !== adapter.mode) throw new Error('API commerce mode and adapter must match.');
  const preview = adapter.mode === previewMode;
  const shopifyTest = adapter.mode === 'shopify-test';
  const testCarts = shopifyTest ? adapter.shopifyTestCarts : undefined;
  if (shopifyTest && !testCarts) throw new Error('Shopify test cart service is missing.');
  const carts = adapter.mode === 'fixture' ? createFixtureCarts(config, adapter) : null;
  const app = Fastify({ logger: false, bodyLimit: 16384, requestTimeout: 10000, connectionTimeout: 12000, trustProxy: false, exposeHeadRoutes: false });
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    if (error instanceof CommerceRateLimitedError) {
      return errorResponse(reply.header('Retry-After', String(error.retryAfterSeconds)), 429, 'unavailable');
    }
    if (error instanceof FixtureCartError) return errorResponse(reply, error.statusCode, error.code, error.message);
    if (error instanceof ShopifyCartOperationError) return errorResponse(reply, error.statusCode, error.code);
    const status = error.statusCode === 413 ? 413 : error.statusCode && error.statusCode < 500 ? 400 : 503;
    return errorResponse(reply, status, status === 413 ? 'too_large' : status === 400 ? 'invalid_request' : 'unavailable');
  });
  app.get('/health', async () => ({ status: 'ok', contractVersion: CONTRACT_VERSION }));
  app.get('/ready', async () => ({ status: 'ok', contractVersion: CONTRACT_VERSION }));
  app.register(async (internal) => {
    internal.setNotFoundHandler((_request, reply) => errorResponse(reply, 404, 'not_found'));
    internal.addHook('onRequest', async (request, reply) => {
      reply.header('Cache-Control', 'private, no-store');
      const publicRead = request.method === 'GET' && (request.routeOptions.url === '/internal/v1/catalog' || request.routeOptions.url === '/internal/v1/products/:slug');
      const credential = publicRead ? config.ALVA_SERVICE_READ_TOKEN : config.ALVA_SERVICE_OPERATIONS_TOKEN;
      if (!matches(request.headers.authorization, credential)) return errorResponse(reply, 401, 'unauthorized');
      if (request.method !== 'GET' && (request.headers['x-alva-origin'] !== config.ALVA_PUBLIC_ORIGIN || request.headers['x-alva-fetch-site'] !== 'same-origin' || request.headers['content-type']?.split(';')[0]?.trim() !== 'application/json')) return errorResponse(reply, 403, 'forbidden');
    });
    internal.get('/catalog', async (request, reply) => {
      const buyerIp = preview ? requirePreviewBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN)
        : shopifyTest ? requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN) : undefined;
      const query = CatalogQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      const catalog = CatalogResponseSchema.parse(await adapter.catalog(query.data, buyerIp));
      if (preview) reply.header('x-alva-catalog-mode', previewMode);
      if (shopifyTest) reply.header('x-alva-catalog-mode', 'shopify-test');
      return catalog;
    });
    internal.get<{ Params: { slug: string } }>('/products/:slug', async (request, reply) => {
      const buyerIp = preview ? requirePreviewBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN)
        : shopifyTest ? requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN) : undefined;
      const slug = SlugSchema.safeParse(request.params.slug);
      if (!slug.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      const product = await adapter.product(slug.data, buyerIp);
      if (!product) {
        if (preview) reply.header('x-alva-catalog-mode', previewMode);
        if (shopifyTest) reply.header('x-alva-catalog-mode', 'shopify-test');
        return reply.code(404).send({ error: { code: 'not_found', message: 'Não encontramos esta página.', reference: randomUUID() } });
      }
      const response = ProductSchema.parse(product);
      if (preview) reply.header('x-alva-catalog-mode', previewMode);
      if (shopifyTest) reply.header('x-alva-catalog-mode', 'shopify-test');
      return response;
    });
    const disabled = async () => { throw new Error('Operation not implemented.'); };
    internal.get('/cart', async (request, reply) => {
      const cartVersion = requestedCartVersion(request.headers['x-alva-cart-contract']);
      if (!cartVersion) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTest) {
        if (cartVersion !== 'v2') return errorResponse(reply, 400, 'invalid_request');
        const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
        return CartViewV2Schema.parse(await testCarts!.read(request.headers.cookie, buyerIp));
      }
      if (!carts) return disabled();
      return (cartVersion === 'v1' ? CartViewSchema : CartViewV2Schema).parse(await carts.read(request.headers.cookie, cartVersion));
    });
    internal.post('/cart', async (request, reply) => {
      const cartVersion = requestedCartVersion(request.headers['x-alva-cart-contract']);
      if (!cartVersion) return errorResponse(reply, 400, 'invalid_request');
      const target = CreateCartSchema.safeParse(request.body);
      if (!target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTest) {
        if (cartVersion !== 'v2') return errorResponse(reply, 400, 'invalid_request');
        const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
        const { result, setCookie } = await testCarts!.create(request.headers.cookie, target.data, buyerIp);
        return reply.header('Set-Cookie', setCookie).send(CartViewV2Schema.parse(result));
      }
      if (!carts) return disabled();
      const { result, setCookie } = await carts.create(request.headers.cookie, target.data, cartVersion);
      return reply.header('Set-Cookie', setCookie).send(result);
    });
    internal.post('/cart/lines', async (request, reply) => {
      const cartVersion = requestedCartVersion(request.headers['x-alva-cart-contract']);
      if (!cartVersion) return errorResponse(reply, 400, 'invalid_request');
      const target = AddCartLineSchema.safeParse(request.body);
      if (!target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTest) {
        if (cartVersion !== 'v2') return errorResponse(reply, 400, 'invalid_request');
        const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
        const { result, setCookie } = await testCarts!.add(request.headers.cookie, target.data, buyerIp);
        return reply.header('Set-Cookie', setCookie).send(CartViewV2Schema.parse(result));
      }
      if (!carts) return disabled();
      return (cartVersion === 'v1' ? CartViewSchema : CartViewV2Schema).parse(await carts.add(request.headers.cookie, target.data, cartVersion));
    });
    internal.post('/cart/recovery', async (request, reply) => {
      const cartVersion = requestedCartVersion(request.headers['x-alva-cart-contract']);
      if (!cartVersion) return errorResponse(reply, 400, 'invalid_request');
      if (!RecoverFixtureCartSchema.safeParse(request.body).success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTest) return errorResponse(reply, 503, 'unavailable');
      if (!carts) return disabled();
      const { result, setCookie } = await carts.discardStaleSession(request.headers.cookie, cartVersion);
      return reply.header('Set-Cookie', setCookie).send(result);
    });
    internal.put<{ Params: { lineRef: string } }>('/cart/lines/:lineRef', async (request, reply) => {
      const cartVersion = requestedCartVersion(request.headers['x-alva-cart-contract']);
      if (!cartVersion) return errorResponse(reply, 400, 'invalid_request');
      const line = LineRefSchema.safeParse(request.params.lineRef);
      const target = SetCartQuantitySchema.safeParse(request.body);
      if (!line.success || !target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTest) {
        if (cartVersion !== 'v2') return errorResponse(reply, 400, 'invalid_request');
        const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
        const { result, setCookie } = await testCarts!.setQuantity(request.headers.cookie, line.data, target.data, buyerIp);
        return reply.header('Set-Cookie', setCookie).send(CartViewV2Schema.parse(result));
      }
      if (!carts) return disabled();
      return (cartVersion === 'v1' ? CartViewSchema : CartViewV2Schema).parse(await carts.setQuantity(request.headers.cookie, line.data, target.data, cartVersion));
    });
    internal.get('/checkout/continuation', async (request, reply) => {
      if (!shopifyTest) return disabled();
      const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
      const result = await testCarts!.continuation(request.headers.cookie, buyerIp);
      return reply.header('Cache-Control', 'private, no-store').send(result);
    });
    const operations = [
      ['POST', '/checkout', CheckoutRequestSchema], ['POST', '/newsletter', NewsletterRequestSchema],
    ] as const;
    for (const [method, url, schema] of operations) internal.route({ method, url, handler: async (request, reply) => {
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      if (url === '/checkout' && shopifyTest) {
        const buyerIp = requireTestBuyerIp(request.headers, config.ALVA_PUBLIC_ORIGIN);
        const result = await testCarts!.checkout(request.headers.cookie, (parsed.data as { reviewToken: string }).reviewToken, buyerIp);
        return reply.header('Cache-Control', 'private, no-store').send(result);
      }
      return disabled();
    } });
  }, { prefix: '/internal/v1' });
  return app;
}
