import 'server-only';
import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import type { z } from 'zod';
import { CART_COOKIE_NAME, ErrorResponseSchema } from '@alva/contracts';
import type { WebConfig } from './config';

export const PRIVATE_CACHE = 'private, no-store';
export class RequestBodyError extends Error {
  constructor(readonly status: 400 | 413, readonly code: 'invalid_request' | 'too_large') { super(code); }
}
export function unavailable(status = 503, code: 'unavailable' | 'forbidden' | 'invalid_request' | 'too_large' | 'timeout' | 'cart_invalid' = 'unavailable') {
  return Response.json({ error: { code, message: 'Não foi possível carregar agora.', reference: randomUUID() } }, { status, headers: { 'Cache-Control': PRIVATE_CACHE } });
}
async function limitedText(body: ReadableStream<Uint8Array> | null, limit: number): Promise<string> {
  if (!body) return '';
  const reader = body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  try { while (true) { const chunk = await reader.read(); if (chunk.done) break; size += chunk.value.byteLength; if (size > limit) throw new RequestBodyError(413, 'too_large'); parts.push(chunk.value); } }
  finally { await reader.cancel(); reader.releaseLock(); }
  return Buffer.concat(parts).toString('utf8');
}
export async function requestBody(request: Request, schema: z.ZodType) {
  let value: unknown;
  try { value = JSON.parse(await limitedText(request.body, 16384)); }
  catch (error) { if (error instanceof RequestBodyError) throw error; throw new RequestBodyError(400, 'invalid_request'); }
  return schema.safeParse(value);
}
type CartCookieAction = 'issue' | 'expire';

function isCartSetCookie(value: string, action: CartCookieAction) {
  if (value.length > 4096) return false;
  const [cookie, ...attributes] = value.split(';').map(part => part.trim());
  if (!cookie?.startsWith(`${CART_COOKIE_NAME}=`)) return false;
  const envelope = cookie.slice(CART_COOKIE_NAME.length + 1);
  if (action === 'expire' ? envelope !== '' : !/^[A-Za-z0-9_.-]+$/.test(envelope)) return false;
  const flags = new Set(attributes.map(part => part.toLowerCase()));
  if (flags.size !== attributes.length || !['path=/', 'secure', 'httponly', 'samesite=lax'].every(flag => flags.has(flag))) return false;
  const agePattern = action === 'expire' ? /^max-age=0$/ : /^max-age=[1-9]\d{0,7}$/;
  const maxAge = [...flags].filter(flag => agePattern.test(flag));
  return maxAge.length === 1 && flags.size === 5;
}
export async function callApi(config: WebConfig, input: {
  path: string;
  method: 'GET' | 'POST' | 'PUT';
  readScope: boolean;
  body?: unknown;
  schema?: z.ZodType;
  cartCookie?: string;
  cartCookieAction?: CartCookieAction;
  cartVersion?: 'v1' | 'v2';
  catalogHeaders?: Pick<Headers, 'get'>;
}) {
  // Paths originate only from explicit route mappings, never arbitrary browser URLs.
  const headers = new Headers({ authorization: `Bearer ${input.readScope ? config.ALVA_SERVICE_READ_TOKEN : config.ALVA_SERVICE_OPERATIONS_TOKEN}`, accept: 'application/json', 'x-alva-contract-version': 'v1' });
  const shopifyPreview = config.ALVA_COMMERCE_MODE === 'shopify-preview';
  const shopifyTest = config.ALVA_COMMERCE_MODE === 'shopify-test';
  if (shopifyPreview || shopifyTest) {
    if (shopifyPreview && (input.method !== 'GET' || !input.readScope || !input.schema || input.body !== undefined
      || input.cartCookie !== undefined || input.cartCookieAction || input.cartVersion)) return unavailable();
    if (input.catalogHeaders?.get('host') !== new URL(config.ALVA_PUBLIC_ORIGIN).host) return unavailable();
    // Direct Vercel ingress supplies this value. Only the validated IP crosses the service boundary.
    const buyerIp = input.catalogHeaders.get('x-vercel-forwarded-for');
    if (!buyerIp || buyerIp.includes('%') || !isIP(buyerIp)) return unavailable();
    headers.set('x-alva-buyer-ip', buyerIp);
    if (shopifyPreview) headers.set('x-alva-catalog-mode', 'shopify-preview');
    if (shopifyTest) headers.set('x-alva-commerce-mode', 'shopify-test');
    headers.set('x-alva-origin', config.ALVA_PUBLIC_ORIGIN);
  }
  if (input.cartCookie !== undefined) headers.set('cookie', input.cartCookie);
  if (input.cartVersion) headers.set('x-alva-cart-contract', input.cartVersion);
  if (input.body !== undefined) { headers.set('content-type', 'application/json'); headers.set('x-alva-origin', config.ALVA_PUBLIC_ORIGIN); headers.set('x-alva-fetch-site', 'same-origin'); }
  try {
    const response = await fetch(new URL(input.path, config.ALVA_API_URL), { method: input.method, headers, body: input.body === undefined ? undefined : JSON.stringify(input.body), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!response.headers.get('content-type')?.startsWith('application/json')) return unavailable();
    const json: unknown = JSON.parse(await limitedText(response.body, 1048576));
    if (input.readScope && (response.status === 200 || ((shopifyPreview || shopifyTest) && response.status === 404))) {
      const catalogMode = response.headers.get('x-alva-catalog-mode');
      if (shopifyPreview ? catalogMode !== 'shopify-preview' : shopifyTest ? catalogMode !== 'shopify-test' : catalogMode !== null && catalogMode !== 'fixture') return unavailable();
    }
    if (response.status === 200 && input.schema) {
      const parsed = input.schema.safeParse(json); if (!parsed.success) return unavailable();
      const headers = new Headers({ 'Cache-Control': PRIVATE_CACHE });
      if (input.cartCookieAction) {
        const candidates = response.headers.getSetCookie().filter(value => value.startsWith(`${CART_COOKIE_NAME}=`));
        const [cookie] = candidates;
        if (candidates.length !== 1 || !cookie || !isCartSetCookie(cookie, input.cartCookieAction)) return unavailable();
        headers.append('Set-Cookie', cookie);
      }
      return Response.json(parsed.data, { headers });
    }
    if ([400, 401, 403, 404, 409, 413, 429, 503, 504].includes(response.status)) {
      const error = ErrorResponseSchema.safeParse(json);
      if (error.success) {
        const headers = new Headers({ 'Cache-Control': PRIVATE_CACHE });
        if (response.status === 429) {
          const retryAfter = response.headers.get('retry-after');
          if (retryAfter && /^\d{1,4}$/.test(retryAfter) && Number(retryAfter) <= 3600) headers.set('Retry-After', retryAfter);
        }
        return Response.json(error.data, { status: response.status === 401 ? 503 : response.status, headers });
      }
    }
    return unavailable();
  } catch { return unavailable(); }
}
