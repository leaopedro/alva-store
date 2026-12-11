import 'server-only';
import { AddCartLineSchema, CatalogQuerySchema, CatalogResponseSchema, CheckoutRequestSchema, CreateCartSchema, NewsletterRequestSchema, ProductSchema, SetCartQuantitySchema, SlugSchema } from '@alva/contracts';
import { loadWebConfig } from './config';
import { callApi, requestBody, RequestBodyError, unavailable } from './transport';

export async function catalog(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = CatalogQuerySchema.safeParse(Object.fromEntries(params));
  if (!query.success) return unavailable(400, 'invalid_request');
  const path = `/internal/v1/catalog?${new URLSearchParams(query.data)}`;
  try { return await callApi(loadWebConfig(), { path, method: 'GET', readScope: true, schema: CatalogResponseSchema }); } catch { return unavailable(); }
}
export async function product(slug: string) {
  if (!SlugSchema.safeParse(slug).success) return unavailable(400, 'invalid_request');
  try { return await callApi(loadWebConfig(), { path: `/internal/v1/products/${encodeURIComponent(slug)}`, method: 'GET', readScope: true, schema: ProductSchema }); } catch { return unavailable(); }
}
const mutationSchemas = { cart: CreateCartSchema, addLine: AddCartLineSchema, quantity: SetCartQuantitySchema, checkout: CheckoutRequestSchema, newsletter: NewsletterRequestSchema } as const;
export async function mutate(request: Request, operation: keyof typeof mutationSchemas, lineRef?: string) {
  try {
    const config = loadWebConfig();
    if (request.headers.get('origin') !== config.ALVA_PUBLIC_ORIGIN || (request.headers.has('sec-fetch-site') && request.headers.get('sec-fetch-site') !== 'same-origin') || request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return unavailable(403, 'forbidden');
    if (operation === 'quantity' && (!lineRef || !/^[A-Za-z0-9_-]{1,160}$/.test(lineRef))) return unavailable(400, 'invalid_request');
    let parsed;
    try { parsed = await requestBody(request, mutationSchemas[operation]); }
    catch (error) { if (error instanceof RequestBodyError) return unavailable(error.status, error.code); throw error; }
    if (!parsed.success) return unavailable(400, 'invalid_request');
    const paths = { cart: '/internal/v1/cart', addLine: '/internal/v1/cart/lines', quantity: `/internal/v1/cart/lines/${encodeURIComponent(lineRef ?? '')}`, checkout: '/internal/v1/checkout', newsletter: '/internal/v1/newsletter' } as const;
    return await callApi(config, { path: paths[operation], method: operation === 'quantity' ? 'PUT' : 'POST', readScope: false, body: parsed.data });
  } catch { return unavailable(); }
}
export async function privateRead(operation: 'cart' | 'continuation') {
  try { return await callApi(loadWebConfig(), { path: operation === 'cart' ? '/internal/v1/cart' : '/internal/v1/checkout/continuation', method: 'GET', readScope: false }); } catch { return unavailable(); }
}
