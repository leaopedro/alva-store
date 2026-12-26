import 'server-only';
import { ProductSchema, SlugSchema, type Product } from '@alva/contracts';
import { callCatalogApi } from './catalog-api';

export type ProductResult = { kind: 'found'; product: Product } | { kind: 'not-found' } | { kind: 'unavailable' };

export async function readProduct(slug: string): Promise<ProductResult> {
  if (!SlugSchema.safeParse(slug).success) return { kind: 'not-found' };
  try {
    const response = await callCatalogApi(`/internal/v1/products/${encodeURIComponent(slug)}`, ProductSchema, 'ssr');
    if (response.status === 404) return { kind: 'not-found' };
    if (!response.ok) return { kind: 'unavailable' };
    const parsed = ProductSchema.safeParse(await response.json());
    return parsed.success ? { kind: 'found', product: parsed.data } : { kind: 'unavailable' };
  } catch { return { kind: 'unavailable' }; }
}
