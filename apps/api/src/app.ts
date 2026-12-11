import { randomUUID, timingSafeEqual } from 'node:crypto';
import Fastify from 'fastify';
import { AddCartLineSchema, CatalogQuerySchema, CatalogResponseSchema, CheckoutRequestSchema, CONTRACT_VERSION, CreateCartSchema, NewsletterRequestSchema, ProductSchema, SetCartQuantitySchema, SlugSchema } from '@alva/contracts';
import type { ApiConfig } from './config.js';
import type { CommerceAdapter } from './commerce/adapter.js';
import { CommerceRateLimitedError, unavailableAdapter } from './commerce/adapter.js';

function matches(actual: string | undefined, expected: string) {
  if (!actual) return false;
  const a = Buffer.from(actual); const b = Buffer.from(`Bearer ${expected}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
const message = 'Não foi possível carregar agora.';
export function buildApp(config: ApiConfig, adapter: CommerceAdapter = unavailableAdapter) {
  const app = Fastify({ logger: false, bodyLimit: 16384, requestTimeout: 10000, connectionTimeout: 12000, trustProxy: false, exposeHeadRoutes: false });
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    if (error instanceof CommerceRateLimitedError) {
      return reply.header('Retry-After', String(error.retryAfterSeconds)).header('Cache-Control', 'private, no-store').code(429).send({ error: { code: 'unavailable', message, reference: randomUUID() } });
    }
    const status = error.statusCode === 413 ? 413 : error.statusCode && error.statusCode < 500 ? 400 : 503;
    reply.header('Cache-Control', 'private, no-store').code(status).send({ error: { code: status === 413 ? 'too_large' : status === 400 ? 'invalid_request' : 'unavailable', message, reference: randomUUID() } });
  });
  app.get('/health', async () => ({ status: 'ok', contractVersion: CONTRACT_VERSION }));
  app.get('/ready', async () => ({ status: 'ok', contractVersion: CONTRACT_VERSION }));
  app.register(async (internal) => {
    internal.addHook('onRequest', async (request, reply) => {
      reply.header('Cache-Control', 'private, no-store');
      const publicRead = request.method === 'GET' && (request.routeOptions.url === '/internal/v1/catalog' || request.routeOptions.url === '/internal/v1/products/:slug');
      const credential = publicRead ? config.ALVA_SERVICE_READ_TOKEN : config.ALVA_SERVICE_OPERATIONS_TOKEN;
      if (!matches(request.headers.authorization, credential)) return reply.code(401).send({ error: { code: 'unauthorized', message, reference: randomUUID() } });
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && (request.headers['x-alva-origin'] !== config.ALVA_PUBLIC_ORIGIN || request.headers['x-alva-fetch-site'] !== 'same-origin' || !request.headers['content-type']?.startsWith('application/json'))) return reply.code(403).send({ error: { code: 'forbidden', message, reference: randomUUID() } });
    });
    internal.get('/catalog', async (request, reply) => {
      const query = CatalogQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      return CatalogResponseSchema.parse(await adapter.catalog(query.data));
    });
    internal.get<{ Params: { slug: string } }>('/products/:slug', async (request, reply) => {
      const slug = SlugSchema.safeParse(request.params.slug);
      if (!slug.success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      const product = await adapter.product(slug.data);
      if (!product) return reply.code(404).send({ error: { code: 'not_found', message: 'Não encontramos esta página.', reference: randomUUID() } });
      return ProductSchema.parse(product);
    });
    const disabled = async () => { throw new Error('Operation not implemented.'); };
    internal.get('/cart', disabled);
    internal.get('/checkout/continuation', disabled);
    const operations = [
      ['POST', '/cart', CreateCartSchema], ['POST', '/cart/lines', AddCartLineSchema],
      ['PUT', '/cart/lines/:lineRef', SetCartQuantitySchema], ['POST', '/checkout', CheckoutRequestSchema], ['POST', '/newsletter', NewsletterRequestSchema],
    ] as const;
    for (const [method, url, schema] of operations) internal.route({ method, url, handler: async (request, reply) => {
      if (!schema.safeParse(request.body).success) return reply.code(400).send({ error: { code: 'invalid_request', message, reference: randomUUID() } });
      return disabled();
    } });
  }, { prefix: '/internal/v1' });
  return app;
}
