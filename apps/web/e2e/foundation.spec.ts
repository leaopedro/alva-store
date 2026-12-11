import { expect, test } from '@playwright/test';
test('foundation renders honest fixture status through two services', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Loja em preparação.' })).toBeVisible();
  await expect(page.getByText('Ambiente de demonstração. Produtos e preços ilustrativos.')).toBeVisible();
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
});
