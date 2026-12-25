import 'server-only';
import { AddCartLineSchema, CART_COOKIE_NAME, CartViewSchema, CatalogQuerySchema, CatalogResponseSchema, CheckoutHandoffSchema, CheckoutRequestSchema, CreateCartSchema, NewsletterRequestSchema, ProductSchema, RecoverFixtureCartSchema, SetCartQuantitySchema, SlugSchema } from '@alva/contracts';
import { isIP } from 'node:net';
import { loadWebConfig } from './config';
import { callApi, requestBody, RequestBodyError, unavailable } from './transport';

export async function catalog(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = CatalogQuerySchema.safeParse(Object.fromEntries(params));
  if (!query.success) return unavailable(400, 'invalid_request');
  const path = `/internal/v1/catalog?${new URLSearchParams(query.data)}`;
  try {
    const config = loadWebConfig();
    const shopifyMode = config.ALVA_COMMERCE_MODE === 'shopify-test' || config.ALVA_COMMERCE_MODE === 'shopify-preview';
    const buyerIp = shopifyMode ? request.headers.get('x-vercel-forwarded-for') ?? undefined : undefined;
    if (shopifyMode && (!buyerIp || isIP(buyerIp) === 0)) return unavailable(403, 'forbidden');
    return await callApi(config, { path, method: 'GET', readScope: true, schema: CatalogResponseSchema, buyerIp });
  } catch { return unavailable(); }
}
export async function product(request: Request, slug: string) {
  if (!SlugSchema.safeParse(slug).success) return unavailable(400, 'invalid_request');
  try {
    const config = loadWebConfig();
    const shopifyMode = config.ALVA_COMMERCE_MODE === 'shopify-test' || config.ALVA_COMMERCE_MODE === 'shopify-preview';
    const buyerIp = shopifyMode ? request.headers.get('x-vercel-forwarded-for') ?? undefined : undefined;
    if (shopifyMode && (!buyerIp || isIP(buyerIp) === 0)) return unavailable(403, 'forbidden');
    return await callApi(config, { path: `/internal/v1/products/${encodeURIComponent(slug)}`, method: 'GET', readScope: true, schema: ProductSchema, buyerIp });
  } catch { return unavailable(); }
}
const mutationSchemas = { cart: CreateCartSchema, addLine: AddCartLineSchema, quantity: SetCartQuantitySchema, recoverCart: RecoverFixtureCartSchema, checkout: CheckoutRequestSchema, newsletter: NewsletterRequestSchema } as const;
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
    if (config.ALVA_COMMERCE_MODE === 'shopify-preview' || config.ALVA_COMMERCE_MODE === 'live') return unavailable(503);
    if (operation === 'checkout' && config.ALVA_COMMERCE_MODE !== 'shopify-test') return unavailable(503);
    if (request.headers.get('origin') !== config.ALVA_PUBLIC_ORIGIN || (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin') || request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return unavailable(403, 'forbidden');
    if (request.method !== (operation === 'quantity' ? 'PUT' : 'POST')) return unavailable(400, 'invalid_request');
    if (operation === 'quantity' && (!lineRef || !/^[A-Za-z0-9_-]{1,160}$/.test(lineRef))) return unavailable(400, 'invalid_request');
    let parsed;
    try { parsed = await requestBody(request, mutationSchemas[operation]); }
    catch (error) { if (error instanceof RequestBodyError) return unavailable(error.status, error.code); throw error; }
    if (!parsed.success) return unavailable(400, 'invalid_request');
    const paths = { cart: '/internal/v1/cart', addLine: '/internal/v1/cart/lines', quantity: `/internal/v1/cart/lines/${encodeURIComponent(lineRef ?? '')}`, recoverCart: '/internal/v1/cart/recovery', checkout: '/internal/v1/checkout', newsletter: '/internal/v1/newsletter' } as const;
    const isCart = operation === 'cart' || operation === 'addLine' || operation === 'quantity' || operation === 'recoverCart' || operation === 'checkout';
    const cookie = isCart ? cartCookie(request) : undefined;
    if (cookie === null) return unavailable(409, 'cart_invalid');
    if (operation === 'checkout' && !cookie) return unavailable(409, 'cart_missing');
    const cartCookieAction = operation === 'cart' ? 'issue' : operation === 'recoverCart' ? 'expire' : undefined;
    const buyerIp = config.ALVA_COMMERCE_MODE === 'shopify-test' ? request.headers.get('x-vercel-forwarded-for') ?? undefined : undefined;
    if (buyerIp && isIP(buyerIp) === 0) return unavailable(403, 'forbidden');
    return await callApi(config, { path: paths[operation], method: operation === 'quantity' ? 'PUT' : 'POST', readScope: false, body: parsed.data, cartCookie: cookie, schema: operation === 'checkout' ? CheckoutHandoffSchema : isCart ? CartViewSchema : undefined, cartCookieAction, buyerIp });
  } catch { return unavailable(); }
}
export async function readCart(request: Request) {
  if (request.method !== 'GET') return unavailable(405, 'invalid_request');
  try {
    const config = loadWebConfig();
    if (config.ALVA_COMMERCE_MODE === 'shopify-preview' || config.ALVA_COMMERCE_MODE === 'live') return unavailable(503);
    const cookie = cartCookie(request);
    if (cookie === null) return unavailable(409, 'cart_invalid');
    const buyerIp = config.ALVA_COMMERCE_MODE === 'shopify-test' ? request.headers.get('x-vercel-forwarded-for') ?? undefined : undefined;
    if (buyerIp && isIP(buyerIp) === 0) return unavailable(403, 'forbidden');
    return await callApi(config, { path: '/internal/v1/cart', method: 'GET', readScope: false, cartCookie: cookie, schema: CartViewSchema, buyerIp });
  } catch { return unavailable(); }
}
export async function readContinuation(request: Request) {
  if (request.method !== 'GET') return unavailable(405, 'invalid_request');
  try {
    const config = loadWebConfig();
    if (config.ALVA_COMMERCE_MODE !== 'shopify-test') return unavailable(503);
    const cookie = cartCookie(request);
    if (!cookie) return unavailable(409, cookie === null ? 'cart_invalid' : 'cart_missing');
    const buyerIp = request.headers.get('x-vercel-forwarded-for') ?? undefined;
    if (!buyerIp || isIP(buyerIp) === 0) return unavailable(403, 'forbidden');
    return await callApi(config, { path: '/internal/v1/checkout/continuation', method: 'GET', readScope: false, cartCookie: cookie, schema: CheckoutHandoffSchema, buyerIp });
  } catch { return unavailable(); }
}
