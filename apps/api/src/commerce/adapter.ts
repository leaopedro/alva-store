import type { CatalogQuery, CatalogResponse, Product } from '@alva/contracts';
export interface CommerceAdapter {
  readonly mode: 'fixture' | 'live';
  readonly fixtureCartLocked?: boolean;
  catalog(query: CatalogQuery): Promise<CatalogResponse>;
  product(slug: string): Promise<Product | null>;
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
