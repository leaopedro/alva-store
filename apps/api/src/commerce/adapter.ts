import type { CatalogQuery, CatalogResponse, Product } from '@alva/contracts';
export type CommerceRequestContext = { buyerIp?: string };
export interface CommerceAdapter {
  readonly mode: 'fixture' | 'shopify-preview' | 'shopify-test' | 'live';
  readonly fixtureCartLocked?: boolean;
  readonly shopifyTestCarts?: {
    read(cookie: string | undefined, buyerIp: string): Promise<import('@alva/contracts').CartView>;
    create(cookie: string | undefined, target: import('@alva/contracts').CreateCart, buyerIp: string): Promise<{ result: import('@alva/contracts').CartView; setCookie: string }>;
    add(cookie: string | undefined, target: import('@alva/contracts').AddCartLine, buyerIp: string): Promise<import('@alva/contracts').CartView>;
    setQuantity(cookie: string | undefined, lineRef: string, target: import('@alva/contracts').SetCartQuantity, buyerIp: string): Promise<import('@alva/contracts').CartView>;
    checkout(cookie: string | undefined, reviewToken: string, buyerIp: string): Promise<{ checkoutUrl: string }>;
    continuation(cookie: string | undefined, buyerIp: string): Promise<{ checkoutUrl: string }>;
  };
  catalog(query: CatalogQuery, context?: CommerceRequestContext): Promise<CatalogResponse>;
  product(slug: string, context?: CommerceRequestContext): Promise<Product | null>;
}
export class CommerceUnavailableError extends Error {}
export class CommerceRateLimitedError extends CommerceUnavailableError {
  readonly statusCode = 429;
  readonly retryAfterSeconds = 5;
}
export const unavailableAdapter: CommerceAdapter = {
  mode: 'fixture',
  async catalog() { throw new CommerceUnavailableError(); },
  async product() { throw new CommerceUnavailableError(); },
};
