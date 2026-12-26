import { isIP } from 'node:net';
import type { z } from 'zod';
import {
  parseShopifyGraphql, SHOPIFY_CART_OPERATIONS, SHOPIFY_CATALOG_OPERATIONS, SHOPIFY_STOREFRONT_VERSION,
} from './shopify-wire.js';

const SHOP_DOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/i;
const STOREFRONT_TIMEOUT_MS = 8000;
// Provisional decoded response cap. Requalify with representative Shopify data before live integration.
const STOREFRONT_RESPONSE_MAX_BYTES = 1024 * 1024;
const storefrontOperations = new Set<object>([
  ...Object.values(SHOPIFY_CATALOG_OPERATIONS), ...Object.values(SHOPIFY_CART_OPERATIONS),
]);

export type ShopifyFetch = (url: URL, init: RequestInit) => Promise<Response>;

export function isShopifyStoreDomain(value: string): boolean {
  return value === value.trim() && SHOP_DOMAIN.test(value);
}

export function isShopifyBuyerIp(value: unknown): value is string {
  return typeof value === 'string' && !value.includes('%') && isIP(value) !== 0;
}

type ShopifyTransportFailure =
  | { kind: 'invalid_config' | 'buyer_ip_unavailable' | 'invalid_request' | 'transport_error' | 'version_mismatch' }
  | { kind: 'http_error'; status: number };

async function readShopifyJson(body: Response['body']): Promise<unknown> {
  if (!body) throw new Error('Shopify response has no body');
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > STOREFRONT_RESPONSE_MAX_BYTES) {
        void reader.cancel().catch(() => {});
        throw new Error('Shopify response exceeds the byte limit');
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(text + decoder.decode());
}

/** Buyer requests only. The caller must obtain buyerIp from authenticated, trusted ingress. */
export async function sendShopifyBuyerOperation<Data>(
  config: { shopDomain?: string; privateToken?: string },
  input: {
    buyerIp?: string;
    operation: { document: string; dataSchema: z.ZodType<Data> };
    variables: Readonly<Record<string, unknown>>;
  },
  send: ShopifyFetch,
): Promise<ReturnType<typeof parseShopifyGraphql<Data>> | ShopifyTransportFailure> {
  const { shopDomain, privateToken } = config;
  if (!shopDomain || !isShopifyStoreDomain(shopDomain) ||
      !privateToken || /[^\x21-\x7e]/.test(privateToken)) {
    return { kind: 'invalid_config' };
  }
  const { buyerIp, operation, variables } = input;
  if (!isShopifyBuyerIp(buyerIp)) return { kind: 'buyer_ip_unavailable' };
  if (!storefrontOperations.has(operation)) return { kind: 'invalid_request' };

  let body: string;
  try {
    body = JSON.stringify({ query: operation.document, variables });
  } catch {
    return { kind: 'invalid_request' };
  }

  let response: Response;
  try {
    response = await send(new URL(`https://${shopDomain}/api/${SHOPIFY_STOREFRONT_VERSION}/graphql.json`), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Shopify-Storefront-Private-Token': privateToken,
        'Shopify-Storefront-Buyer-IP': buyerIp,
      },
      body,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(STOREFRONT_TIMEOUT_MS),
    });
  } catch {
    return { kind: 'transport_error' };
  }
  // Failures after dispatch do not tell the caller whether a mutation took effect.
  if (response.redirected || !response.ok || response.headers.get('X-Shopify-API-Version') !== SHOPIFY_STOREFRONT_VERSION) {
    void response.body?.cancel().catch(() => {});
    if (response.redirected) return { kind: 'transport_error' };
    if (!response.ok) return { kind: 'http_error', status: response.status };
    return { kind: 'version_mismatch' };
  }
  try {
    const json = await readShopifyJson(response.body);
    return parseShopifyGraphql(operation.dataSchema, json);
  } catch {
    return { kind: 'invalid_response' };
  }
}
