import { randomUUID, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import Fastify, { type FastifyReply } from 'fastify';
import { AddCartLineSchema, CartViewSchema, CatalogQuerySchema, CatalogResponseSchema, CheckoutHandoffSchema, CheckoutRequestSchema, CONTRACT_VERSION, CreateCartSchema, LineRefSchema, NewsletterRequestSchema, ProductSchema, RecoverFixtureCartSchema, SetCartQuantitySchema, SlugSchema, type ApiError } from '@alva/contracts';
import type { ApiConfig } from './config.js';
import type { CommerceAdapter } from './commerce/adapter.js';
import { CommerceRateLimitedError, unavailableAdapter } from './commerce/adapter.js';
import { createFixtureCarts, FixtureCartError } from './commerce/fixture-carts.js';
import { ShopifyTestCartError } from './commerce/shopify-test.js';

function matches(actual: string | undefined, expected: string) {
  if (!actual) return false;
  const a = Buffer.from(actual); const b = Buffer.from(`Bearer ${expected}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
const message = 'Não foi possível carregar agora.';
function errorResponse(reply: FastifyReply, status: number, code: ApiError['error']['code'], errorMessage = message) {
  return reply.header('Cache-Control', 'private, no-store').code(status).send({ error: { code, message: errorMessage, reference: randomUUID() } });
}

export function buildApp(config: ApiConfig, adapter: CommerceAdapter = unavailableAdapter) {
  const carts = config.ALVA_COMMERCE_MODE === 'fixture' && adapter.mode === 'fixture' ? createFixtureCarts(config, adapter) : null;
  const shopifyTestCarts = config.ALVA_COMMERCE_MODE === 'shopify-test' && adapter.mode === 'shopify-test' ? adapter.shopifyTestCarts ?? null : null;
  const app = Fastify({ logger: false, bodyLimit: 16384, requestTimeout: 10000, connectionTimeout: 12000, trustProxy: false, exposeHeadRoutes: false });
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    if (error instanceof CommerceRateLimitedError) {
      return errorResponse(reply.header('Retry-After', String(error.retryAfterSeconds)), 429, 'unavailable');
    }
    if (error instanceof FixtureCartError) return errorResponse(reply, error.statusCode, error.code, error.message);
    if (error instanceof ShopifyTestCartError) return errorResponse(reply, error.statusCode, error.code, error.message);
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
    const requireShopifyRequest = (request: import('fastify').FastifyRequest, reply: FastifyReply) => {
      if (config.ALVA_COMMERCE_MODE !== 'shopify-test' && config.ALVA_COMMERCE_MODE !== 'shopify-preview') return true;
      const allowed = request.headers['x-alva-commerce-mode'] === config.ALVA_COMMERCE_MODE
        && request.headers['x-alva-origin'] === config.ALVA_PUBLIC_ORIGIN
        && request.headers['x-alva-fetch-site'] === 'same-origin'
        && typeof request.headers['x-alva-buyer-ip'] === 'string'
        && isIP(request.headers['x-alva-buyer-ip']) !== 0;
      if (!allowed) {
        errorResponse(reply, 403, 'forbidden');
        return false;
      }
      return true;
    };
    internal.get('/catalog', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const query = CatalogQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      const context = typeof request.headers['x-alva-buyer-ip'] === 'string' ? { buyerIp: request.headers['x-alva-buyer-ip'] } : undefined;
      return CatalogResponseSchema.parse(await adapter.catalog(query.data, context));
    });
    internal.get<{ Params: { slug: string } }>('/products/:slug', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const slug = SlugSchema.safeParse(request.params.slug);
      if (!slug.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      const context = typeof request.headers['x-alva-buyer-ip'] === 'string' ? { buyerIp: request.headers['x-alva-buyer-ip'] } : undefined;
      const product = await adapter.product(slug.data, context);
      if (!product) return reply.code(404).send({ error: { code: 'not_found', message: 'Não encontramos esta página.', reference: randomUUID() } });
      return ProductSchema.parse(product);
    });
    const disabled = async () => { throw new Error('Operation not implemented.'); };
    internal.get('/cart', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const buyerIp = typeof request.headers['x-alva-buyer-ip'] === 'string' ? request.headers['x-alva-buyer-ip'] : undefined;
      if (shopifyTestCarts) return CartViewSchema.parse(await shopifyTestCarts.read(request.headers.cookie, buyerIp!));
      if (!carts) return disabled();
      return CartViewSchema.parse(await carts.read(request.headers.cookie));
    });
    internal.post('/cart', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const target = CreateCartSchema.safeParse(request.body);
      if (!target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTestCarts) {
        const { result, setCookie } = await shopifyTestCarts.create(request.headers.cookie, target.data, request.headers['x-alva-buyer-ip'] as string);
        return reply.header('Set-Cookie', setCookie).send(CartViewSchema.parse(result));
      }
      if (!carts) return disabled();
      const { result, setCookie } = await carts.create(request.headers.cookie, target.data);
      return reply.header('Set-Cookie', setCookie).send(result);
    });
    internal.post('/cart/lines', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const target = AddCartLineSchema.safeParse(request.body);
      if (!target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTestCarts) return CartViewSchema.parse(await shopifyTestCarts.add(request.headers.cookie, target.data, request.headers['x-alva-buyer-ip'] as string));
      if (!carts) return disabled();
      return carts.add(request.headers.cookie, target.data);
    });
    internal.post('/cart/recovery', async (request, reply) => {
      if (!RecoverFixtureCartSchema.safeParse(request.body).success) return errorResponse(reply, 400, 'invalid_request');
      if (config.ALVA_COMMERCE_MODE === 'shopify-test') return errorResponse(reply, 503, 'unavailable');
      if (!carts) return disabled();
      const { result, setCookie } = await carts.discardStaleSession(request.headers.cookie);
      return reply.header('Set-Cookie', setCookie).send(result);
    });
    internal.put<{ Params: { lineRef: string } }>('/cart/lines/:lineRef', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const line = LineRefSchema.safeParse(request.params.lineRef);
      const target = SetCartQuantitySchema.safeParse(request.body);
      if (!line.success || !target.success) return errorResponse(reply, 400, 'invalid_request');
      if (shopifyTestCarts) return CartViewSchema.parse(await shopifyTestCarts.setQuantity(request.headers.cookie, line.data, target.data, request.headers['x-alva-buyer-ip'] as string));
      if (!carts) return disabled();
      return carts.setQuantity(request.headers.cookie, line.data, target.data);
    });
    internal.get('/checkout/continuation', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      if (!shopifyTestCarts) return disabled();
      return CheckoutHandoffSchema.parse(await shopifyTestCarts.continuation(request.headers.cookie, request.headers['x-alva-buyer-ip'] as string));
    });
    internal.post('/checkout', async (request, reply) => {
      if (!requireShopifyRequest(request, reply)) return;
      const target = CheckoutRequestSchema.safeParse(request.body);
      if (!target.success) return errorResponse(reply, 400, 'invalid_request');
      if (!shopifyTestCarts) return disabled();
      return CheckoutHandoffSchema.parse(await shopifyTestCarts.checkout(request.headers.cookie, target.data.reviewToken, request.headers['x-alva-buyer-ip'] as string));
    });
    const operations = [['POST', '/newsletter', NewsletterRequestSchema]] as const;
    for (const [method, url, schema] of operations) internal.route({ method, url, handler: async (request, reply) => {
      if (!schema.safeParse(request.body).success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      return disabled();
    } });
  }, { prefix: '/internal/v1' });
  return app;
}
