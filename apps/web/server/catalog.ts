import 'server-only';
import { CatalogQuerySchema, CatalogResponseSchema, type CatalogQuery } from '@alva/contracts';
import type { CatalogResult } from '../features/catalog/types';
import { loadWebConfig } from './config';
import { callApi } from './transport';
export async function readCatalog(query: CatalogQuery = CatalogQuerySchema.parse({})): Promise<CatalogResult> {
  try {
    const params = new URLSearchParams(CatalogQuerySchema.parse(query));
    const response = await callApi(loadWebConfig(), { path: `/internal/v1/catalog?${params}`, method: 'GET', readScope: true, schema: CatalogResponseSchema });
    if (!response.ok) {
      const retryAfter = response.headers.get('retry-after');
      return { ok: false as const, ...(response.status === 429 && retryAfter && /^\d{1,4}$/.test(retryAfter) ? { retryAfterSeconds: Math.min(Number(retryAfter), 3600) } : {}) };
    }
    return { ok: true as const, data: CatalogResponseSchema.parse(await response.json()) };
  } catch { return { ok: false as const }; }
}
