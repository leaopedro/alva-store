import { expect, test } from '@playwright/test';

test('T12 product detail uses fixture variants, intercepted URL history, focus containment and restoration', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.route('**/api/products/biquini-solar', async route => {
    const response = await route.fetch();
    const data = await response.json();
    const unavailable = data.variants.find((variant: { options: { value: string }[] }) => variant.options[0]?.value === 'G');
    unavailable.availability = 'unavailable';
    await route.fulfill({ response, json: data });
  });
  await page.goto('/colecao');
  const opener = page.getByRole('link', { name: 'Ver Biquíni Solar', exact: true });
  await opener.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  await opener.focus();
  await opener.click();
  await expect(page).toHaveURL('/produto/biquini-solar');
  const dialog = page.getByRole('dialog', { name: 'Biquíni Solar' });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: 'apps/web/.local-evidence/t12/1440-product-overlay.png' });
  await expect(page.locator('#site-background')).toHaveJSProperty('inert', true);
  await expect(dialog.getByRole('button', { name: 'P', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(dialog.getByRole('button', { name: 'Adicionar à sacola · indisponível na demonstração' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'M', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'M', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('button', { name: 'G · indisponível', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Fechar detalhe do produto' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'GG', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/colecao');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#site-background')).toHaveJSProperty('inert', false);
  await expect(opener).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
  await page.goForward();
  await expect(page).toHaveURL('/produto/biquini-solar');
  const reopened = page.getByRole('dialog', { name: 'Biquíni Solar' });
  await expect(reopened).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: 'apps/web/.local-evidence/t12/390-product-overlay.png' });
});

test('T12 single-option fixture is selected on direct URLs and the detail layout fits all source widths', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/produto/argolas-lua');
    await expect(page.getByRole('heading', { name: 'Argolas Lua', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Único', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const metrics = await page.locator('[data-product-layout]').evaluate(layout => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      columns: getComputedStyle(layout).gridTemplateColumns.split(' ').length,
      collision: (() => {
        const first = layout.querySelector('[aria-describedby="demo-note"]')!.getBoundingClientRect();
        const second = layout.querySelector('[aria-label="Favoritos indisponíveis na demonstração"]')!.getBoundingClientRect();
        return first.right > second.left && first.left < second.right && first.bottom > second.top && first.top < second.bottom;
      })(),
    }));
    expect(metrics).toEqual({ overflow: false, columns: width <= 720 ? 1 : 2, collision: false });
    if (width === 390) await page.screenshot({ path: 'apps/web/.local-evidence/t12/390-product-page.png', fullPage: true });
  }
  await page.goto('/produto/slug-inexistente');
  await expect(page.getByRole('heading', { name: 'Não encontramos esta página.' })).toBeVisible();
  await page.goto('/contato');
  await expect(page.getByRole('heading', { name: 'Contato', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sacola — compras indisponíveis na demonstração' })).toBeVisible();
});
