import { ProductSchema, SlugSchema } from '@alva/contracts';
import { z } from 'zod';
import { isShopifyStoreDomain } from './commerce/shopify-transport.js';

const Schema = z.object({
  ALVA_DEPLOYMENT_ENV: z.enum(['local', 'test', 'preview', 'production']),
  ALVA_COMMERCE_MODE: z.enum(['fixture', 'live', 'shopify-preview']),
  ALVA_PUBLIC_ORIGIN: z.url(),
  ALVA_SERVICE_READ_TOKEN: z.string().min(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: z.string().min(32),
  ALVA_CART_COOKIE_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  ALVA_CART_REVIEW_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  PORT: z.coerce.number().int().min(1).max(65535).default(4100),
});
const ShopifyPreviewSchema = z.object({
  ALVA_SHOPIFY_STORE_DOMAIN: z.string().refine(isShopifyStoreDomain),
  SHOPIFY_STOREFRONT_PRIVATE_TOKEN: z.string().min(1).refine(token => !/[^\x21-\x7e]/.test(token)),
  ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE: SlugSchema,
  ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU: ProductSchema.shape.variants.element.shape.sku.refine(sku => sku === sku.trim() && !/\p{Cc}/u.test(sku)),
  ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY: ProductSchema.shape.category,
});
export type ShopifyPreviewConfig = z.infer<typeof ShopifyPreviewSchema>;
export type ApiConfig = z.infer<typeof Schema> & { shopifyPreview?: ShopifyPreviewConfig };
export function loadConfig(env: NodeJS.ProcessEnv): ApiConfig {
  const result = Schema.safeParse(env);
  if (!result.success) throw new Error('Invalid API environment configuration.');
  const config = result.data;
  const origin = new URL(config.ALVA_PUBLIC_ORIGIN);
  if (origin.origin !== config.ALVA_PUBLIC_ORIGIN || origin.username || origin.password) throw new Error('Invalid public origin.');
  if (config.ALVA_SERVICE_READ_TOKEN === config.ALVA_SERVICE_OPERATIONS_TOKEN) throw new Error('Service scopes require distinct credentials.');
  if (config.ALVA_CART_COOKIE_KEY === config.ALVA_CART_REVIEW_KEY) throw new Error('Cart cookie encryption and review signing require distinct keys.');
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview' && config.ALVA_DEPLOYMENT_ENV !== 'preview') {
    throw new Error('Shopify catalog preview requires a Preview environment.');
  }
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview' && (
    env.RAILWAY_ENVIRONMENT_NAME !== 'staging' || env.RAILWAY_SERVICE_NAME !== 'alva-api-staging'
  )) throw new Error('Shopify catalog preview requires the authorized Railway staging service.');
  if (config.ALVA_DEPLOYMENT_ENV === 'production' && config.ALVA_COMMERCE_MODE !== 'live') throw new Error('Production requires qualified live commerce.');
  if (config.ALVA_DEPLOYMENT_ENV !== 'local' && config.ALVA_DEPLOYMENT_ENV !== 'test' && origin.protocol !== 'https:') throw new Error('Hosted environments require HTTPS.');
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview') {
    const shopify = ShopifyPreviewSchema.safeParse(env);
    if (!shopify.success) throw new Error('Invalid Shopify catalog preview configuration.');
    return { ...config, shopifyPreview: shopify.data };
  }
  return config;
}
