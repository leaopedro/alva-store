import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { createFixtureAdapter } from '../src/commerce/fixtures.js';
import { selectCommerceAdapter } from '../src/commerce/select-adapter.js';
import { validateShopifyCheckoutUrl } from '../src/commerce/shopify-wire.js';

const values = { ALVA_DEPLOYMENT_ENV: 'test', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: 'https://alva.test', ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32), ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64), PORT: '4100' } as NodeJS.ProcessEnv;

describe('mode isolation and API boundary', () => {
  it('fails closed for production fixture and unqualified live modes', () => {
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_DEPLOYMENT_ENV: 'production' }, 'normal')).toThrow();
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_COMMERCE_MODE: 'live' }, 'normal')).toThrow();
    expect(() => loadConfig({ ...values, ALVA_DEPLOYMENT_ENV: 'production', ALVA_COMMERCE_MODE: 'fixture' })).toThrow();
    expect(() => loadConfig({ ...values, ALVA_CART_COOKIE_KEY: undefined })).toThrow();
    expect(() => loadConfig({ ...values, ALVA_CART_COOKIE_KEY: values.ALVA_CART_REVIEW_KEY })).toThrow();
  });
  it('requires Shopify test mode to match one staging Railway service and exact preview origin', () => {
    const staging = {
      ...values,
      ALVA_DEPLOYMENT_ENV: 'preview',
      ALVA_COMMERCE_MODE: 'shopify-test',
      ALVA_SHOPIFY_STORE_DOMAIN: 'example.myshopify.com',
      ALVA_SHOPIFY_STOREFRONT_TOKEN: 'storefront-test-token',
      ALVA_SHOPIFY_TEST_PRODUCT_HANDLE: 'bikini-01',
      ALVA_SHOPIFY_TEST_PRODUCT_SKU: 'BIKINI-01',
      ALVA_SHOPIFY_CHECKOUT_HOST: 'checkout.alva.test',
      RAILWAY_ENVIRONMENT_NAME: 'staging',
      RAILWAY_PROJECT_ID: 'project-staging',
      RAILWAY_SERVICE_ID: 'service-staging',
      ALVA_RAILWAY_STAGING_PROJECT_ID: 'project-staging',
      ALVA_RAILWAY_STAGING_SERVICE_ID: 'service-staging',
    } as NodeJS.ProcessEnv;
    expect(loadConfig(staging).ALVA_COMMERCE_MODE).toBe('shopify-test');
    expect(() => loadConfig({ ...staging, ALVA_DEPLOYMENT_ENV: 'production' })).toThrow();
    expect(() => loadConfig({ ...staging, RAILWAY_ENVIRONMENT_NAME: 'production' })).toThrow();
    expect(() => loadConfig({ ...staging, RAILWAY_SERVICE_ID: 'service-production' })).toThrow();
    expect(() => loadConfig({ ...staging, ALVA_SHOPIFY_CHECKOUT_HOST: undefined })).toThrow();
  });
  it('accepts only the exact configured HTTPS checkout host', () => {
    expect(validateShopifyCheckoutUrl('https://checkout.alva.test/checkouts/opaque?key=redacted', 'checkout.alva.test'))
      .toBe('https://checkout.alva.test/checkouts/opaque?key=redacted');
    expect(validateShopifyCheckoutUrl('https://checkout.alva.test.attacker.invalid/path', 'checkout.alva.test')).toBeNull();
    expect(validateShopifyCheckoutUrl('https://sub.checkout.alva.test/path', 'checkout.alva.test')).toBeNull();
    expect(validateShopifyCheckoutUrl('http://checkout.alva.test/path', 'checkout.alva.test')).toBeNull();
    expect(validateShopifyCheckoutUrl('https://user@checkout.alva.test/path', 'checkout.alva.test')).toBeNull();
    expect(validateShopifyCheckoutUrl('https://checkout.alva.test:8443/path', 'checkout.alva.test')).toBeNull();
    expect(validateShopifyCheckoutUrl('https://checkout.alva.test/path#fragment', 'checkout.alva.test')).toBeNull();
  });
  it('does not initiate checkout or newsletter in the foundation', async () => {
    const app = buildApp(loadConfig(values), createFixtureAdapter());
    const response = await app.inject({ method: 'POST', url: '/internal/v1/checkout', headers: { authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`, 'x-alva-origin': 'https://alva.test', 'x-alva-fetch-site': 'same-origin', 'content-type': 'application/json' }, payload: { reviewToken: 'review' } });
    expect(response.statusCode).toBe(503);
    expect(response.headers['cache-control']).toBe('private, no-store');
    const invalid = await app.inject({ method: 'POST', url: '/internal/v1/newsletter', headers: { authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}`, 'x-alva-origin': 'https://alva.test', 'x-alva-fetch-site': 'same-origin', 'content-type': 'application/json' }, payload: { email: 'not-an-email', policyReference: 'fixture' } });
    expect(invalid.statusCode).toBe(400);
    await app.close();
  });
  it('serves catalog only through read scope and preserves 429 retry guidance', async () => {
    const app = buildApp(loadConfig(values), createFixtureAdapter('rate-limited'));
    const denied = await app.inject({ method: 'GET', url: '/internal/v1/catalog', headers: { authorization: `Bearer ${values.ALVA_SERVICE_OPERATIONS_TOKEN}` } });
    expect(denied.statusCode).toBe(401);
    const limited = await app.inject({ method: 'GET', url: '/internal/v1/catalog', headers: { authorization: `Bearer ${values.ALVA_SERVICE_READ_TOKEN}` } });
    expect(limited.statusCode).toBe(429);
    expect(limited.headers['retry-after']).toBe('5');
    await app.close();
  });
});
