import type { ApiConfig } from '../config.js';
import type { CommerceAdapter } from './adapter.js';
import { createFixtureAdapter, FixtureScenarioSchema } from './fixtures.js';
import { createShopifyPreviewCommerce, createShopifyTestCommerce } from './shopify-test.js';

/** No provider client is present before T30/T31 qualification. There is no live fallback. */
export function selectCommerceAdapter(config: ApiConfig, fixtureScenario: unknown = 'normal'): CommerceAdapter {
  if (config.ALVA_COMMERCE_MODE === 'shopify-test') return createShopifyTestCommerce(config);
  if (config.ALVA_COMMERCE_MODE === 'shopify-preview') return createShopifyPreviewCommerce(config);
  if (config.ALVA_COMMERCE_MODE !== 'fixture') throw new Error('Live commerce is not qualified.');
  if (!['local', 'test', 'preview'].includes(config.ALVA_DEPLOYMENT_ENV)) throw new Error('Fixture commerce is prohibited in production.');
  const scenario = FixtureScenarioSchema.safeParse(fixtureScenario);
  if (!scenario.success) throw new Error('Invalid fixture scenario configuration.');
  return createFixtureAdapter(scenario.data);
}
