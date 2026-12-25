import { describe, expect, it } from 'vitest';
import { mutate } from '../server/facade';
import { callApi } from '../server/transport';

const origin = 'https://alva.test';
const headers = { origin, 'content-type': 'application/json' };
process.env.ALVA_DEPLOYMENT_ENV = 'test';
process.env.ALVA_COMMERCE_MODE = 'fixture';
process.env.ALVA_PUBLIC_ORIGIN = origin;
process.env.ALVA_API_URL = 'http://127.0.0.1:4100';
process.env.ALVA_SERVICE_READ_TOKEN = 'r'.repeat(32);
process.env.ALVA_SERVICE_OPERATIONS_TOKEN = 'o'.repeat(32);

describe('web mutation request errors', () => {
  it('returns 400 for malformed JSON without contacting the API', async () => {
    const response = await mutate(new Request(`${origin}/api/cart`, { method: 'POST', headers, body: '{' }), 'cart');
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('invalid_request');
  });
  it('returns 413 for oversized JSON without contacting the API', async () => {
    const response = await mutate(new Request(`${origin}/api/cart`, { method: 'POST', headers, body: JSON.stringify({ variantId: 'x'.repeat(17000), quantity: 1, context: '00000000-0000-4000-8000-000000000000' }) }), 'cart');
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe('too_large');
  });
  it('preserves only bounded integer Retry-After guidance from API 429', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => Response.json({ error: { code: 'unavailable', message: 'Unavailable.', reference: '00000000-0000-4000-8000-000000000000' } }, { status: 429, headers: { 'Retry-After': '30' } });
    try {
      const response = await callApi({ ALVA_DEPLOYMENT_ENV: 'test', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: origin, ALVA_API_URL: 'http://127.0.0.1:4100', ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32), ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32) }, { path: '/internal/v1/catalog', method: 'GET', readScope: true });
      expect(response.status).toBe(429);
      expect(response.headers.get('retry-after')).toBe('30');
    } finally { globalThis.fetch = originalFetch; }
  });
});
