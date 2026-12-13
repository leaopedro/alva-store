import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { buildApp } from '../src/app.js';
import { createFixtureAdapter } from '../src/commerce/fixtures.js';
import { selectCommerceAdapter } from '../src/commerce/select-adapter.js';

const values = { ALVA_DEPLOYMENT_ENV: 'test', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: 'https://alva.test', ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32), ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64), PORT: '4100' } as NodeJS.ProcessEnv;

describe('mode isolation and API boundary', () => {
  it('fails closed for production fixture and unqualified live modes', () => {
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_DEPLOYMENT_ENV: 'production' }, 'normal')).toThrow();
    expect(() => selectCommerceAdapter({ ...loadConfig(values), ALVA_COMMERCE_MODE: 'live' }, 'normal')).toThrow();
    expect(() => loadConfig({ ...values, ALVA_DEPLOYMENT_ENV: 'production', ALVA_COMMERCE_MODE: 'fixture' })).toThrow();
    expect(() => loadConfig({ ...values, ALVA_CART_COOKIE_KEY: undefined })).toThrow();
    expect(() => loadConfig({ ...values, ALVA_CART_COOKIE_KEY: values.ALVA_CART_REVIEW_KEY })).toThrow();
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
