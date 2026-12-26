import 'server-only';
import { headers } from 'next/headers';
import type { z } from 'zod';
import { loadWebConfig } from './config';
import { callApi } from './transport';

export async function callCatalogApi(path: string, schema: z.ZodType, source?: Request | 'ssr') {
  const config = loadWebConfig();
  const catalogHeaders = config.ALVA_COMMERCE_MODE === 'shopify-preview' || config.ALVA_COMMERCE_MODE === 'shopify-test'
    ? source === 'ssr' ? await headers() : source?.headers
    : undefined;
  return callApi(config, { path, method: 'GET', readScope: true, schema, catalogHeaders });
}
