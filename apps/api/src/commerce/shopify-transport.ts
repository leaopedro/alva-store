import { isIP } from 'node:net';
import type { z } from 'zod';
import {
  parseShopifyGraphql, SHOPIFY_CART_OPERATIONS, SHOPIFY_CATALOG_OPERATIONS, SHOPIFY_STOREFRONT_VERSION,
} from './shopify-wire.js';

const SHOP_DOMAIN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/i;
const STOREFRONT_TIMEOUT_MS = 8000;
const storefrontOperations = new Set<object>([
  ...Object.values(SHOPIFY_CATALOG_OPERATIONS), ...Object.values(SHOPIFY_CART_OPERATIONS),
]);

type ShopifyTransportFailure =
  | { kind: 'invalid_config' | 'buyer_ip_unavailable' | 'invalid_request' | 'transport_error' | 'version_mismatch' }
  | { kind: 'http_error'; status: number };

/** Buyer requests only. The caller must obtain buyerIp from authenticated, trusted ingress. */
export async function sendShopifyBuyerOperation<Data>(
  config: { shopDomain?: string; privateToken?: string },
  input: {
    buyerIp?: string;
    operation: { document: string; dataSchema: z.ZodType<Data> };
    variables: Readonly<Record<string, unknown>>;
  },
  send: (url: URL, init: RequestInit) => Promise<Response>,
): Promise<ReturnType<typeof parseShopifyGraphql<Data>> | ShopifyTransportFailure> {
  const { shopDomain, privateToken } = config;
  if (!shopDomain || shopDomain !== shopDomain.trim() || !SHOP_DOMAIN.test(shopDomain) ||
      !privateToken || /[^\x21-\x7e]/.test(privateToken)) {
    return { kind: 'invalid_config' };
  }
  const { buyerIp, operation, variables } = input;
  if (typeof buyerIp !== 'string' || buyerIp.includes('%') || isIP(buyerIp) === 0) return { kind: 'buyer_ip_unavailable' };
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
    const json: unknown = await response.json();
    return parseShopifyGraphql(operation.dataSchema, json);
  } catch {
    return { kind: 'invalid_response' };
  }
}
