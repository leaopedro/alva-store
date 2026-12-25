import 'server-only';
import { z } from 'zod';
const EnvSchema = z.object({ ALVA_DEPLOYMENT_ENV: z.enum(['local', 'test', 'preview', 'production']), ALVA_COMMERCE_MODE: z.enum(['fixture', 'shopify-preview', 'shopify-test', 'live']), ALVA_PUBLIC_ORIGIN: z.url(), ALVA_API_URL: z.url(), ALVA_SERVICE_READ_TOKEN: z.string().min(32), ALVA_SERVICE_OPERATIONS_TOKEN: z.string().min(32) });
export function loadWebConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) throw new Error('Invalid web service configuration.');
  const config = parsed.data;
  const origin = new URL(config.ALVA_PUBLIC_ORIGIN); const api = new URL(config.ALVA_API_URL);
  if (origin.origin !== config.ALVA_PUBLIC_ORIGIN || api.origin !== config.ALVA_API_URL || api.username || api.password || config.ALVA_SERVICE_READ_TOKEN === config.ALVA_SERVICE_OPERATIONS_TOKEN) throw new Error('Invalid web service boundary.');
  const local = ['local', 'test'].includes(config.ALVA_DEPLOYMENT_ENV);
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview' && config.ALVA_DEPLOYMENT_ENV !== 'preview') throw new Error('Shopify catalog preview requires a Vercel Preview deployment.');
  if (config.ALVA_COMMERCE_MODE === 'shopify-test' && config.ALVA_DEPLOYMENT_ENV !== 'preview') throw new Error('Shopify test commerce requires a Vercel Preview deployment.');
  if (['shopify-preview', 'shopify-test'].includes(config.ALVA_COMMERCE_MODE) && (env.VERCEL_ENV !== 'preview' || env.VERCEL !== '1')) throw new Error('Shopify preview modes require native Vercel Preview identity.');
  if (config.ALVA_COMMERCE_MODE === 'live' && config.ALVA_DEPLOYMENT_ENV !== 'production') throw new Error('Live commerce requires the production deployment.');
  if (config.ALVA_DEPLOYMENT_ENV === 'production' && config.ALVA_COMMERCE_MODE !== 'live') throw new Error('Production requires live commerce.');
  if (local ? !['https:', 'http:'].includes(api.protocol) || (api.protocol === 'http:' && !['127.0.0.1', 'localhost', '[::1]'].includes(api.hostname)) : api.protocol !== 'https:' || origin.protocol !== 'https:') throw new Error('Invalid service transport.');
  return config;
}
export type WebConfig = ReturnType<typeof loadWebConfig>;
