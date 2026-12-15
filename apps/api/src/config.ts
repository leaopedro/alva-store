import { z } from 'zod';
const Schema = z.object({
  ALVA_DEPLOYMENT_ENV: z.enum(['local', 'test', 'preview', 'production']),
  ALVA_COMMERCE_MODE: z.enum(['fixture', 'live']),
  ALVA_PUBLIC_ORIGIN: z.url(),
  ALVA_SERVICE_READ_TOKEN: z.string().min(32),
  ALVA_SERVICE_OPERATIONS_TOKEN: z.string().min(32),
  ALVA_CART_COOKIE_KEY: z.string().regex(/^[0-9a-f]{64}$/),
  ALVA_CART_REVIEW_KEY: z.string().regex(/^[0-9a-f]{64}$/),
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
  return config;
}
