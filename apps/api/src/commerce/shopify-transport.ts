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
const operationLabels = new Map<object, string>([
  ...Object.entries(SHOPIFY_CATALOG_OPERATIONS).map(([name, operation]) => [operation, `catalog_${name}`] as const),
  ...Object.entries(SHOPIFY_CART_OPERATIONS).map(([name, operation]) => [operation, `cart_${name}`] as const),
]);
const diagnosticValidationCodes = [
  'argumentNotAccepted', 'undefinedField', 'variableNotUsed', 'variableMismatch',
  'variableRequiresValidType', 'missingRequiredArguments', 'argumentLiteralsIncompatible',
  'badValue', 'GRAPHQL_VALIDATION_FAILED', 'BAD_USER_INPUT',
] as const;

function validationCodes(json: unknown): string[] {
  if (json === null || typeof json !== 'object' || !('errors' in json) || !Array.isArray(json.errors)) return ['unknown'];
  return [...new Set(json.errors.slice(0, 8).map((error: unknown) => {
    if (error === null || typeof error !== 'object' || !('extensions' in error) ||
        error.extensions === null || typeof error.extensions !== 'object' || !('code' in error.extensions)) return 'unknown';
    const rawCode = error.extensions.code;
    // Return a local literal after exact matching, never the provider's value.
    return diagnosticValidationCodes.find(code => code === rawCode) ?? 'unknown';
  }))];
}
// Only schema field names may reach diagnostics; never stringify an issue or its input.
const diagnosticFields = new Set([
  'cart', 'cartCreate', 'cartLinesAdd', 'cartLinesUpdate', 'cartLinesRemove', 'checkoutUrl',
  'id', 'totalQuantity', 'cost', 'checkoutChargeAmount', 'subtotalAmount', 'subtotalAmountEstimated',
  'totalAmount', 'totalAmountEstimated', 'amount', 'currencyCode', 'discountApplications',
  'discountCodes', 'code', 'applicable', 'appliedGiftCards', 'lastCharacters', 'amountUsed',
  'balance', 'presentmentAmountUsed', 'lines', 'nodes', 'pageInfo', 'hasNextPage', 'endCursor',
  '__typename', 'viewKey', 'quantity', 'attributes', 'key', 'merchandise', 'availableForSale',
  'currentlyNotInStock', 'requiresComponents', 'selectedOptions', 'name', 'value', 'image',
  'url', 'altText', 'width', 'height', 'product', 'title', 'requiresSellingPlan',
  'amountPerQuantity', 'compareAtAmountPerQuantity', 'discountAllocations', 'discountedAmount',
  'targetType', 'sourceDiscountApplication', 'allocationMethod', 'targetSelection',
  'totalAllocatedAmount', 'percentage', 'instructions', 'canRemove', 'canUpdateQuantity',
  'parentRelationship', 'parent', 'userErrors', 'field', 'message', 'warnings', 'target',
]);

function schemaIssuePaths(issues: readonly z.core.$ZodIssue[]): string[] {
  return [...new Set(issues.slice(0, 8).map(issue => {
    if (issue.path.length > 12) return 'unavailable';
    const path = issue.path.map(segment => typeof segment === 'number' ? '*' :
      typeof segment === 'string' && diagnosticFields.has(segment) ? segment : null);
    return path.includes(null) ? 'unavailable' : path.join('.') || 'root';
  }))];
}

function diagnoseGraphqlFailure<Data>(
  operation: { dataSchema: z.ZodType<Data> }, status: number, json: unknown,
  result: ReturnType<typeof parseShopifyGraphql<Data>>,
): void {
  if (result.kind === 'ready') return;
  const diagnostic = { event: 'shopify_response_failure', operation: operationLabels.get(operation), status };
  if (result.kind === 'graphql_error') {
    // The parser returns only its fixed allowlist or 'unknown', never provider codes verbatim.
    console.warn({
      ...diagnostic, category: 'graphql_error', codes: [...new Set(result.codes)].slice(0, 6),
      validationCodes: validationCodes(json),
    });
    return;
  }
  if (json !== null && typeof json === 'object' && 'data' in json && !('errors' in json) &&
      json.data !== null && typeof json.data === 'object' && !Array.isArray(json.data)) {
    const parsed = operation.dataSchema.safeParse(json.data);
    if (!parsed.success) {
      console.warn({ ...diagnostic, category: 'invalid_response', reason: 'data_schema', paths: schemaIssuePaths(parsed.error.issues) });
      return;
    }
  }
  console.warn({ ...diagnostic, category: 'invalid_response', reason: 'envelope' });
}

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
    const result = parseShopifyGraphql(operation.dataSchema, json);
    diagnoseGraphqlFailure(operation, response.status, json, result);
    return result;
  } catch {
    console.warn({
      event: 'shopify_response_failure', operation: operationLabels.get(operation), status: response.status,
      category: 'invalid_response', reason: 'body_or_json',
    });
    return { kind: 'invalid_response' };
  }
}
