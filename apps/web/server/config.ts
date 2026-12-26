import 'server-only';
import { z } from 'zod';

const EnvSchema = z.object({
  ALVA_DEPLOYMENT_ENV: z.enum(['local', 'test', 'preview', 'production']),
  ALVA_COMMERCE_MODE: z.enum(['fixture', 'shopify-preview', 'shopify-test']).optional(),
  ALVA_PUBLIC_ORIGIN: z.url(),
  ALVA_API_URL: z.url(),
  ALVA_SERVICE_READ_TOKEN: z.string().min(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: z.string().min(32),
});
const vercelPreviewHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/;

export function isShopifyCatalogPreview() {
  return process.env.ALVA_COMMERCE_MODE === 'shopify-preview';
}

export function isShopifyTestMode() {
  return process.env.ALVA_COMMERCE_MODE === 'shopify-test';
}

export function loadWebConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) throw new Error('Invalid web service configuration.');
  const config = parsed.data;
  const origin = new URL(config.ALVA_PUBLIC_ORIGIN); const api = new URL(config.ALVA_API_URL);
  if (origin.origin !== config.ALVA_PUBLIC_ORIGIN || api.origin !== config.ALVA_API_URL || api.username || api.password || config.ALVA_SERVICE_READ_TOKEN === config.ALVA_SERVICE_OPERATIONS_TOKEN) throw new Error('Invalid web service boundary.');
  const local = ['local', 'test'].includes(config.ALVA_DEPLOYMENT_ENV);
  if (local ? !['https:', 'http:'].includes(api.protocol) || (api.protocol === 'http:' && !['127.0.0.1', 'localhost', '[::1]'].includes(api.hostname)) : api.protocol !== 'https:' || origin.protocol !== 'https:') throw new Error('Invalid service transport.');
  if (['shopify-preview', 'shopify-test'].includes(config.ALVA_COMMERCE_MODE ?? '') && (
    config.ALVA_DEPLOYMENT_ENV !== 'preview' || env.VERCEL !== '1' || env.VERCEL_ENV !== 'preview'
    || !vercelPreviewHost.test(origin.host)
  )) throw new Error('Invalid Shopify preview deployment.');
  return config;
}
export type WebConfig = ReturnType<typeof loadWebConfig>;
