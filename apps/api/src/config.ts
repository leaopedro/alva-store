import { z } from 'zod';
const Schema = z.object({
  ALVA_DEPLOYMENT_ENV: z.enum(['local', 'test', 'preview', 'production']),
  ALVA_COMMERCE_MODE: z.enum(['fixture', 'shopify-preview', 'shopify-test', 'live']),
  ALVA_PUBLIC_ORIGIN: z.url(),
  ALVA_SERVICE_READ_TOKEN: z.string().min(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: z.string().min(32),
  ALVA_CART_COOKIE_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  ALVA_CART_REVIEW_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  ALVA_SHOPIFY_STORE_DOMAIN: z.hostname().optional(),
  ALVA_SHOPIFY_STOREFRONT_TOKEN: z.string().min(1).optional(),
  ALVA_SHOPIFY_TEST_PRODUCT_HANDLE: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  ALVA_SHOPIFY_TEST_PRODUCT_SKU: z.string().min(1).max(160).optional(),
  ALVA_SHOPIFY_CHECKOUT_HOST: z.hostname().optional(),
  RAILWAY_ENVIRONMENT_NAME: z.string().optional(),
  RAILWAY_PROJECT_ID: z.string().optional(),
  RAILWAY_SERVICE_ID: z.string().optional(),
  ALVA_RAILWAY_STAGING_PROJECT_ID: z.string().optional(),
  ALVA_RAILWAY_STAGING_SERVICE_ID: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4100),
});
export type ApiConfig = z.infer<typeof Schema>;
export function loadConfig(env: NodeJS.ProcessEnv): ApiConfig {
  const result = Schema.safeParse(env);
  if (!result.success) throw new Error('Invalid API environment configuration.');
  const config = result.data;
  const origin = new URL(config.ALVA_PUBLIC_ORIGIN);
  if (origin.origin !== config.ALVA_PUBLIC_ORIGIN || origin.username || origin.password) throw new Error('Invalid public origin.');
  if (config.ALVA_SERVICE_READ_TOKEN === config.ALVA_SERVICE_OPERATIONS_TOKEN) throw new Error('Service scopes require distinct credentials.');
  if (config.ALVA_CART_COOKIE_KEY === config.ALVA_CART_REVIEW_KEY) throw new Error('Cart cookie encryption and review signing require distinct keys.');
  if (config.ALVA_DEPLOYMENT_ENV === 'production' && config.ALVA_COMMERCE_MODE !== 'live') throw new Error('Production requires qualified live commerce.');
  if (config.ALVA_DEPLOYMENT_ENV !== 'local' && config.ALVA_DEPLOYMENT_ENV !== 'test' && origin.protocol !== 'https:') throw new Error('Hosted environments require HTTPS.');
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview' || config.ALVA_COMMERCE_MODE === 'shopify-test') {
    if (!config.ALVA_SHOPIFY_STORE_DOMAIN || !config.ALVA_SHOPIFY_STOREFRONT_TOKEN
      || !config.ALVA_SHOPIFY_TEST_PRODUCT_HANDLE || !config.ALVA_SHOPIFY_TEST_PRODUCT_SKU) {
      throw new Error('Shopify preview requires its scoped Storefront configuration.');
    }
    if (config.ALVA_DEPLOYMENT_ENV !== 'preview') throw new Error('Shopify preview is restricted to a Vercel Preview deployment.');
    if (config.ALVA_COMMERCE_MODE === 'shopify-test') {
      if (!config.ALVA_SHOPIFY_CHECKOUT_HOST || config.RAILWAY_ENVIRONMENT_NAME !== 'staging'
        || !config.ALVA_RAILWAY_STAGING_PROJECT_ID || !config.ALVA_RAILWAY_STAGING_SERVICE_ID
        || config.RAILWAY_PROJECT_ID !== config.ALVA_RAILWAY_STAGING_PROJECT_ID
        || config.RAILWAY_SERVICE_ID !== config.ALVA_RAILWAY_STAGING_SERVICE_ID) {
        throw new Error('Shopify test mode requires the configured Railway staging project and service identity.');
      }
    }
  }
  return config;
}
