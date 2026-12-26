import type { AddCartLine, CartViewV2, CatalogQuery, CatalogResponse, CreateCart, Product, SetCartQuantity } from '@alva/contracts';

export interface ShopifyTestCarts {
  read(cookie: string | undefined, buyerIp: string): Promise<CartViewV2>;
  create(cookie: string | undefined, target: CreateCart, buyerIp: string): Promise<{ result: CartViewV2; setCookie: string }>;
  add(cookie: string | undefined, target: AddCartLine, buyerIp: string): Promise<{ result: CartViewV2; setCookie: string }>;
  setQuantity(cookie: string | undefined, lineRef: string, target: SetCartQuantity, buyerIp: string): Promise<{ result: CartViewV2; setCookie: string }>;
  checkout(cookie: string | undefined, reviewToken: string, buyerIp: string): Promise<{ checkoutUrl: string }>;
  continuation(cookie: string | undefined, buyerIp: string): Promise<{ checkoutUrl: string }>;
}

export class ShopifyCartOperationError extends Error {
  constructor(readonly statusCode: 404 | 409, readonly code: 'cart_invalid' | 'cart_missing' | 'cart_conflict' | 'cart_locked' | 'invalid_variant' | 'price_changed' | 'quantity_limit') {
    super('Shopify cart operation could not be confirmed.');
  }
}

export interface CommerceAdapter {
  readonly mode: 'fixture' | 'shopify-preview' | 'shopify-test';
  readonly fixtureCartLocked?: boolean;
  readonly shopifyTestCarts?: ShopifyTestCarts;
  catalog(query: CatalogQuery, buyerIp?: string): Promise<CatalogResponse>;
  product(slug: string, buyerIp?: string): Promise<Product | null>;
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
