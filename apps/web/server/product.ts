import 'server-only';
import { ProductSchema, SlugSchema, type Product } from '@alva/contracts';
import { loadWebConfig } from './config';
import { callApi } from './transport';

export async function readProduct(slug: string): Promise<Product | null> {
  if (!SlugSchema.safeParse(slug).success) return null;
  try {
    const response = await callApi(loadWebConfig(), { path: `/internal/v1/products/${encodeURIComponent(slug)}`, method: 'GET', readScope: true, schema: ProductSchema });
    if (!response.ok) return null;
    return ProductSchema.parse(await response.json());
  } catch { return null; }
}
