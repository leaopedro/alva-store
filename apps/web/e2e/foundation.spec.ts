import { expect, test } from '@playwright/test';
test('foundation renders honest fixture status through two services', async ({ page, request }) => {
  const externalRequests: string[] = [];
  page.on('request', incoming => {
    if (new URL(incoming.url()).origin !== 'http://127.0.0.1:3100') externalRequests.push(incoming.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Verão no Rosa.' })).toBeVisible();
  await expect(page.getByText('Ambiente de demonstração. Produtos e preços ilustrativos.').first()).toBeVisible();
  const catalog = await request.get('/api/catalog');
  expect(catalog.status()).toBe(200);
  expect(catalog.headers()['cache-control']).toContain('no-store');
  const direct = await request.get('http://127.0.0.1:4100/internal/v1/catalog');
  expect(direct.status()).toBe(401);
  for (const method of ['GET', 'HEAD', 'OPTIONS'] as const) {
    const response = await request.fetch('/api/checkout', { method });
    expect([200, 204, 405]).toContain(response.status());
    expect(response.headers()['location']).toBeUndefined();
  }
  const checkout = await request.post('/api/checkout', { headers: { origin: 'http://127.0.0.1:3100' }, data: { reviewToken: 'non-capability-test-reference' } });
  expect(checkout.status()).toBe(503);
  expect(checkout.headers()['location']).toBeUndefined();
  expect(checkout.headers()['cache-control']).toBe('private, no-store');
  const newsletter = await request.post('/api/newsletter', {
    headers: { origin: 'http://127.0.0.1:3100' },
    data: { email: 'fixture@example.invalid', policyReference: 'fixture-policy' },
  });
  expect(newsletter.status()).toBe(503);
  expect(newsletter.headers()['cache-control']).toBe('private, no-store');
  expect(newsletter.headers()['location']).toBeUndefined();
  for (const endpoint of ['health', 'ready']) {
    const response = await request.get(`http://127.0.0.1:4100/${endpoint}`);
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', contractVersion: 'v1' });
  }
  expect(externalRequests).toEqual([]);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: `.local-evidence/foundation/${width}.png`, fullPage: true });
  }
});
