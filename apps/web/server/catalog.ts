import 'server-only';
import { CatalogResponseSchema } from '@alva/contracts';
import { loadWebConfig } from './config';
import { callApi } from './transport';
export async function readCatalog() {
  try {
    const response = await callApi(loadWebConfig(), { path: '/internal/v1/catalog', method: 'GET', readScope: true, schema: CatalogResponseSchema });
    if (!response.ok) return { ok: false as const };
    return { ok: true as const, data: CatalogResponseSchema.parse(await response.json()) };
  } catch { return { ok: false as const }; }
}
