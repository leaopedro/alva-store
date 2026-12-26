import 'server-only';
import { AddCartLineSchema, CART_COOKIE_NAME, CartViewSchema, CartViewV2Schema, CatalogQuerySchema, CatalogResponseSchema, CheckoutHandoffSchema, CheckoutRequestSchema, CreateCartSchema, NewsletterRequestSchema, ProductSchema, RecoverFixtureCartSchema, SetCartQuantitySchema, SlugSchema } from '@alva/contracts';
import { callCatalogApi } from './catalog-api';
import { loadWebConfig } from './config';
import { callApi, requestBody, RequestBodyError, unavailable } from './transport';

export async function catalog(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = CatalogQuerySchema.safeParse(Object.fromEntries(params));
  if (!query.success) return unavailable(400, 'invalid_request');
  const path = `/internal/v1/catalog?${new URLSearchParams(query.data)}`;
  try { return await callCatalogApi(path, CatalogResponseSchema, request); } catch { return unavailable(); }
}
export async function product(slug: string, request?: Request) {
  if (!SlugSchema.safeParse(slug).success) return unavailable(400, 'invalid_request');
  try { return await callCatalogApi(`/internal/v1/products/${encodeURIComponent(slug)}`, ProductSchema, request); } catch { return unavailable(); }
}
const mutationSchemas = { cart: CreateCartSchema, addLine: AddCartLineSchema, quantity: SetCartQuantitySchema, recoverCart: RecoverFixtureCartSchema, checkout: CheckoutRequestSchema, newsletter: NewsletterRequestSchema } as const;
type CartVersion = 'v1' | 'v2';
function requestedCartVersion(request: Request): CartVersion | null {
  const value = request.headers.get('x-alva-cart-version');
  if (value === null || value === 'v1') return 'v1';
  return value === 'v2' ? 'v2' : null;
}
function cartCookie(request: Request): string | undefined | null {
  const cookies = (request.headers.get('cookie') ?? '').split(';').map(part => part.trim())
    .filter(part => part.split('=', 1)[0]?.trim() === CART_COOKIE_NAME);
  if (cookies.length === 0) return undefined;
  const [cookie] = cookies;
  if (cookies.length !== 1 || !cookie?.startsWith(`${CART_COOKIE_NAME}=`) || cookie.length > 4096) return null;
  return cookie;
}
export async function mutate(request: Request, operation: keyof typeof mutationSchemas, lineRef?: string) {
  try {
    const config = loadWebConfig();
    const shopifyTest = config.ALVA_COMMERCE_MODE === 'shopify-test';
    if (config.ALVA_COMMERCE_MODE === 'shopify-preview' || (shopifyTest && (operation === 'recoverCart' || operation === 'newsletter'))) return unavailable();
    if (request.headers.get('origin') !== config.ALVA_PUBLIC_ORIGIN || (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin') || request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return unavailable(403, 'forbidden');
    if (request.method !== (operation === 'quantity' ? 'PUT' : 'POST')) return unavailable(400, 'invalid_request');
    if (operation === 'quantity' && (!lineRef || !/^[A-Za-z0-9_-]{1,160}$/.test(lineRef))) return unavailable(400, 'invalid_request');
    let parsed;
    try { parsed = await requestBody(request, mutationSchemas[operation]); }
    catch (error) { if (error instanceof RequestBodyError) return unavailable(error.status, error.code); throw error; }
    if (!parsed.success) return unavailable(400, 'invalid_request');
    const paths = { cart: '/internal/v1/cart', addLine: '/internal/v1/cart/lines', quantity: `/internal/v1/cart/lines/${encodeURIComponent(lineRef ?? '')}`, recoverCart: '/internal/v1/cart/recovery', checkout: '/internal/v1/checkout', newsletter: '/internal/v1/newsletter' } as const;
    const isCart = operation === 'cart' || operation === 'addLine' || operation === 'quantity' || operation === 'recoverCart';
    const needsCartVersion = isCart || (shopifyTest && operation === 'checkout');
    const cartVersion = needsCartVersion ? requestedCartVersion(request) : null;
    if (needsCartVersion && (cartVersion !== 'v2' && shopifyTest || !cartVersion)) return unavailable(400, 'invalid_request');
    const needsCartCookie = isCart || (shopifyTest && operation === 'checkout');
    const cookie = needsCartCookie ? cartCookie(request) : undefined;
    if (cookie === null) return unavailable(409, 'cart_invalid');
    const cartCookieAction = operation === 'cart' || (shopifyTest && (operation === 'addLine' || operation === 'quantity'))
      ? 'issue' : operation === 'recoverCart' ? 'expire' : undefined;
    const cartSchema = cartVersion === 'v2' ? CartViewV2Schema : CartViewSchema;
    return await callApi(config, {
      path: paths[operation], method: operation === 'quantity' ? 'PUT' : 'POST', readScope: false,
      body: parsed.data, cartCookie: cookie, schema: isCart ? cartSchema : operation === 'checkout' && shopifyTest ? CheckoutHandoffSchema : undefined,
      cartCookieAction, cartVersion: cartVersion ?? undefined,
      catalogHeaders: shopifyTest ? request.headers : undefined,
    });
  } catch { return unavailable(); }
}
export async function readCart(request: Request) {
  if (request.method !== 'GET') return unavailable(405, 'invalid_request');
  try {
    const config = loadWebConfig();
    if (config.ALVA_COMMERCE_MODE === 'shopify-preview') return unavailable();
    const cartVersion = requestedCartVersion(request);
    if (!cartVersion) return unavailable(400, 'invalid_request');
    const cookie = cartCookie(request);
    if (cookie === null) return unavailable(409, 'cart_invalid');
    const schema = cartVersion === 'v2' ? CartViewV2Schema : CartViewSchema;
    return await callApi(config, {
      path: '/internal/v1/cart', method: 'GET', readScope: false, cartCookie: cookie, schema, cartVersion,
      catalogHeaders: config.ALVA_COMMERCE_MODE === 'shopify-test' ? request.headers : undefined,
    });
  } catch { return unavailable(); }
}
export async function readContinuation(request: Request) {
  try {
    const config = loadWebConfig();
    if (config.ALVA_COMMERCE_MODE === 'shopify-preview') return unavailable();
    const cookie = config.ALVA_COMMERCE_MODE === 'shopify-test' ? cartCookie(request) : undefined;
    if (cookie === null) return unavailable(409, 'cart_invalid');
    return await callApi(config, {
      path: '/internal/v1/checkout/continuation', method: 'GET', readScope: false,
      schema: config.ALVA_COMMERCE_MODE === 'shopify-test' ? CheckoutHandoffSchema : undefined,
      cartCookie: cookie, catalogHeaders: config.ALVA_COMMERCE_MODE === 'shopify-test' ? request.headers : undefined,
    });
  } catch { return unavailable(); }
}
