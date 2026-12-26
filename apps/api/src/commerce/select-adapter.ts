import type { ApiConfig } from '../config.js';
import type { CommerceAdapter } from './adapter.js';
import { createFixtureAdapter, FixtureScenarioSchema } from './fixtures.js';
import { createShopifyPreviewAdapter } from './shopify-preview.js';
import { createShopifyTestCommerce } from './shopify-test.js';
import type { ShopifyFetch } from './shopify-transport.js';

export function selectCommerceAdapter(config: ApiConfig, fixtureScenario: unknown = 'normal', shopifyFetch: ShopifyFetch = fetch): CommerceAdapter {
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview') {
    if (config.ALVA_DEPLOYMENT_ENV !== 'preview' || !config.shopifyPreview) throw new Error('Invalid Shopify catalog preview configuration.');
    return createShopifyPreviewAdapter(config.shopifyPreview, shopifyFetch);
  }
  if (config.ALVA_COMMERCE_MODE === 'shopify-test') {
    if (config.ALVA_DEPLOYMENT_ENV !== 'preview' || !config.shopifyPreview || !config.ALVA_SHOPIFY_CHECKOUT_HOST) {
      throw new Error('Invalid Shopify cart test configuration.');
    }
    return createShopifyTestCommerce(config, shopifyFetch);
  }
  if (config.ALVA_COMMERCE_MODE !== 'fixture') throw new Error('Live commerce is not qualified.');
  if (!['local', 'test', 'preview'].includes(config.ALVA_DEPLOYMENT_ENV)) throw new Error('Fixture commerce is prohibited in production.');
  const scenario = FixtureScenarioSchema.safeParse(fixtureScenario);
  if (!scenario.success) throw new Error('Invalid fixture scenario configuration.');
  return createFixtureAdapter(scenario.data);
}
