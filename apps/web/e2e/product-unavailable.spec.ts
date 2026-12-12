import { expect, test } from '@playwright/test';

test.skip(process.env.ALVA_FIXTURE_SCENARIO !== 'error', 'Run with ALVA_FIXTURE_SCENARIO=error to exercise direct SSR recovery.');

test('direct product temporary API failure is retryable, not a not-found page', async ({ page }) => {
  const apiResponse = await page.request.get('/api/products/argolas-lua');
  expect(apiResponse.status()).toBe(503);
  await page.goto('/produto/argolas-lua');
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar este produto.' })).toBeVisible();
  await expect(page.getByText('Tente novamente em instantes.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Não encontramos esta página.' })).toHaveCount(0);

  const refresh = page.waitForRequest(request => new URL(request.url()).searchParams.has('_rsc'));
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await refresh;
  await expect(page.getByRole('heading', { name: 'Não foi possível carregar este produto.' })).toBeVisible();
  await expect(page).toHaveURL('/produto/argolas-lua');
});
