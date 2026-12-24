import { expect, test } from '@playwright/test';

test('T13 quick product overlay announces pending state and recovers from a failed request', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let releaseProduct!: () => void;
  const productResponse = new Promise<void>(resolve => { releaseProduct = resolve; });
  await page.route('**/api/products/biquini-solar', async route => {
    await productResponse;
    await route.continue();
  });
  await page.goto('/colecao');
  await page.getByRole('link', { name: 'Ver Biquíni Solar', exact: true }).click();

  const pendingDialog = page.getByRole('dialog', { name: 'Carregando produto' });
  await expect(pendingDialog).toBeVisible();
  await expect(pendingDialog.getByRole('status')).toHaveText('Carregando produto…');
  await expect(page.locator('#site-background')).toHaveJSProperty('inert', true);
  await page.screenshot({ path: 'apps/web/.local-evidence/t13/390-product-pending.png' });
  releaseProduct();
  const productDialog = page.getByRole('dialog', { name: 'Detalhe do produto Biquíni Solar' });
  await expect(productDialog).toBeVisible();
  await expect(productDialog.getByRole('heading', { name: 'Biquíni Solar', level: 1 })).toBeVisible();

  let calls = 0;
  await page.route('**/api/products/kimono-mare', async route => {
    calls += 1;
    if (calls === 1) return route.fulfill({ status: 503, contentType: 'text/plain', body: 'private server detail' });
    await route.continue();
  });
  await page.getByRole('button', { name: 'Fechar detalhe do produto' }).click();
  await expect(page).toHaveURL('/colecao');
  await page.getByRole('link', { name: 'Ver Kimono Maré', exact: true }).click();
  const errorDialog = page.getByRole('dialog', { name: 'Falha ao carregar produto' });
  await expect(errorDialog).toBeVisible();
  await expect(errorDialog.getByRole('alert')).toHaveText('Tente novamente ou feche o detalhe.');
  await expect(errorDialog.getByText('private server detail')).toHaveCount(0);
  await page.screenshot({ path: 'apps/web/.local-evidence/t13/390-product-error.png' });
  await errorDialog.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('dialog', { name: 'Detalhe do produto Kimono Maré' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kimono Maré', level: 1 })).toBeVisible();
});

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
  expect(await page.getByRole('link', { name: 'Pular para o conteúdo' }).evaluate(link => (link.closest('#site-background') as HTMLElement | null)?.inert)).toBe(true);
  await expect(dialog.getByRole('button', { name: 'P', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(dialog.getByRole('button', { name: 'Adicionar à sacola' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'M', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'M', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('button', { name: 'Adicionar à sacola' })).toBeEnabled();
  await expect(dialog.getByRole('button', { name: 'G · indisponível', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Fechar detalhe do produto' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: /Adicionar aos favoritos: Biquíni Solar/ })).toBeFocused();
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

test('T31 synthetic optionless variant is labelled Único and selected in quick detail', async ({ page }) => {
  await page.route('**/api/products/argolas-lua', async route => {
    const response = await route.fetch();
    const product = await response.json();
    product.variants[0].options = [];
    await route.fulfill({ response, json: product });
  });
  await page.goto('/colecao?q=Lua');
  await page.getByRole('article').getByRole('link', { name: 'Ver produto' }).click();
  const detail = page.getByRole('dialog', { name: 'Detalhe do produto Argolas Lua' });
  await expect(detail.getByRole('button', { name: 'Único', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.getByRole('button', { name: 'Adicionar à sacola', exact: true })).toBeEnabled();
});

test('T12 single-option fixture is selected on direct URLs and the detail layout fits all source widths', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/produto/argolas-lua');
    await expect(page.getByRole('heading', { name: 'Argolas Lua', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Único', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const add = await page.getByRole('button', { name: 'Adicionar à sacola' }).boundingBox();
    const option = await page.getByRole('button', { name: 'Único', exact: true }).boundingBox();
    expect(add).not.toBeNull();
    expect(option).not.toBeNull();
    if (!add || !option) throw new Error('Product controls have no rendered geometry.');
    const collision = add.x < option.x + option.width && add.x + add.width > option.x
      && add.y < option.y + option.height && add.y + add.height > option.y;
    const metrics = await page.locator('[data-product-layout]').evaluate(layout => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      columns: getComputedStyle(layout).gridTemplateColumns.split(' ').length,
    }));
    expect(metrics).toEqual({ overflow: false, columns: width <= 720 ? 1 : 2 });
    expect(collision).toBe(false);
    if (width === 390) await page.screenshot({ path: 'apps/web/.local-evidence/t12/390-product-page.png', fullPage: true });
    if (width === 1440) await page.screenshot({ path: 'apps/web/.local-evidence/t13/1440-direct-product.png', fullPage: true });
  }
  const missingProduct = await page.goto('/produto/slug-inexistente');
  expect(missingProduct?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Não encontramos esta página.' })).toBeVisible();
  await page.goto('/contato');
  await expect(page.getByRole('heading', { name: 'Contato', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sacola (0)' })).toBeVisible();
});
