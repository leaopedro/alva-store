import type { CatalogResponse } from '@alva/contracts';
export type CatalogResult = { ok: true; data: CatalogResponse } | { ok: false; retryAfterSeconds?: number };
