import { expect, test } from '@playwright/test';

test('header search action opens the searchable storefront route', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Pesquisar produtos' }).click();
  await expect(page).toHaveURL('/busca');
  await expect(page.getByRole('searchbox', { name: 'Pesquisar produtos' })).toBeVisible();
});
import type { CatalogResponse } from '@alva/contracts';

test('E2E-01/02/03: home catalog, combined filters/order and browser history reproduce URL state', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Ver coleção', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(9);
  await expect(page.getByRole('status').filter({ hasText: /^9 peças$/ })).toBeVisible();
  const filters = page.getByRole('navigation', { name: 'Filtrar por categoria' });
  await filters.getByRole('link', { name: 'Pratas', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect(page.getByRole('article').first()).toHaveAttribute('aria-label', 'Anel Onda');
  await page.getByRole('region', { name: 'Conheça a coleção.' }).getByLabel('Ordenar produtos').selectOption('maior-preco');
  await expect(page.getByRole('article').first()).toHaveAttribute('aria-label', 'Argolas Lua');
  await expect(page).toHaveURL(/categoria=pratas&ordem=maior-preco#colecao$/);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Conheça a coleção.' }).getByLabel('Ordenar produtos')).toHaveValue('destaques');
  await expect(page.getByRole('article').first()).toHaveAttribute('aria-label', 'Anel Onda');
  await page.goForward();
  await expect(page.getByRole('article').first()).toHaveAttribute('aria-label', 'Argolas Lua');
  await page.goto('/colecao?categoria=pratas&q=Lua&ordem=menor-preco');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article')).toHaveAttribute('aria-label', 'Argolas Lua');
  await expect(page.getByRole('status').filter({ hasText: /^1 peça$/ })).toBeVisible();
  await page.goto('/colecao?categoria=invalid&ordem=invalid&extra=discard');
  await expect(page).toHaveURL('/colecao');
  await expect(page.getByRole('article')).toHaveCount(9);
  await page.getByRole('region', { name: 'Conheça a coleção.' }).getByLabel('Ordenar produtos').selectOption('menor-preco');
  await expect(page.getByRole('article').first()).toHaveAttribute('aria-label', 'Lenço Sol & Mar');
});

test('E2E-04/05: accent-insensitive suggestions, Enter results, clear and empty recovery', async ({ page }) => {
  await page.goto('/busca');
  const input = page.getByRole('searchbox', { name: 'Pesquisar produtos' });
  await input.fill('  BIQUINI  ');
  await expect(page.getByRole('list', { name: 'Sugestões de produtos' }).getByRole('link')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /Biquíni Solar/ })).toHaveAttribute('href', '/produto/biquini-solar');
  await input.press('Enter');
  await expect(page).toHaveURL('/colecao?q=BIQUINI');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.getByRole('link', { name: 'Limpar busca', exact: true }).click();
  await expect(page.getByRole('article')).toHaveCount(9);
  await page.goto('/colecao?q=amarracoes');
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('article')).toHaveAttribute('aria-label', 'Biquíni Solar');
  await page.goto('/colecao?q=acessorios');
  await expect(page.getByRole('article')).toHaveCount(3);
  await page.goto('/colecao?q=nenhum-item-correspondente');
  await expect(page.getByRole('heading', { name: 'Nenhum produto encontrado.' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^0 peças$/ })).toBeVisible();
  await page.getByRole('link', { name: 'Ver todos os produtos' }).click();
  await expect(page.getByRole('article')).toHaveCount(9);
});

test('search debounces and rejects a late response even when transport ignores cancellation', async ({ page, request }) => {
  const baseline = await (await request.get('/api/catalog')).json() as CatalogResponse;
  const solar = baseline.products.find(product => product.slug === 'biquini-solar')!;
  const kimono = baseline.products.find(product => product.slug === 'kimono-mare')!;
  const requests: string[] = [];
  let releaseOld: (() => void) | undefined;
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = (input, init) => typeof input === 'string' && input.startsWith('/api/catalog?') ? original(input, { ...init, signal: undefined }) : original(input, init);
  });
  await page.route('**/api/catalog?*', async route => {
    const q = new URL(route.request().url()).searchParams.get('q') || '';
    requests.push(q);
    if (q === 'bi') await new Promise<void>(resolve => { releaseOld = resolve; });
    await route.fulfill({ json: { products: [q === 'bi' ? solar : kimono], total: 1, nextCursor: null } });
  });
  await page.goto('/busca');
  const input = page.getByRole('searchbox');
  await input.fill('m'); await input.fill('ma'); await input.fill('mare');
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
  expect(requests).toEqual(['mare']);
  await input.fill('bi');
  await expect.poll(() => requests.includes('bi')).toBe(true);
  await input.fill('kimono');
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
  const oldResponse = page.waitForResponse(response => new URL(response.url()).searchParams.get('q') === 'bi');
  releaseOld?.(); await oldResponse;
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Biquíni Solar/ })).toHaveCount(0);
});

test('E2E-28: search errors preserve text and retry explicitly, respecting native Retry-After', async ({ page, request }) => {
  const baseline = await (await request.get('/api/catalog?q=kimono')).json() as CatalogResponse;
  let calls = 0;
  await page.route('**/api/catalog?*', async route => {
    calls++;
    if (calls === 1) return route.fulfill({ status: 503, contentType: 'text/html', body: '<h1>private infrastructure detail</h1>' });
    if (calls === 3) return route.fulfill({ status: 429, headers: { 'retry-after': '1' }, json: { error: 'limited' } });
    return route.fulfill({ json: baseline });
  });
  await page.goto('/busca');
  const input = page.getByRole('searchbox');
  await input.fill('kimono');
  await expect(page.getByText('Não foi possível buscar agora. Tente novamente.')).toBeVisible();
  await expect(input).toHaveValue('kimono');
  await expect(page.getByText('private infrastructure detail')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
  await input.fill('mare');
  await expect(page.getByRole('button', { name: 'Aguarde um momento', exact: true })).toBeDisabled();
  await input.press('Enter');
  await expect(page).toHaveURL('/busca');
  await input.fill('Maré');
  await expect(page.getByRole('button', { name: 'Tentar novamente', exact: true })).toBeEnabled({ timeout: 3000 });
  expect(calls).toBe(3);
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
  expect(calls).toBe(4);
});

test('hostile suggestion text and unsafe media remain inert in the browser', async ({ page, request }) => {
  const baseline = await (await request.get('/api/catalog?q=kimono')).json() as CatalogResponse;
  const product = baseline.products[0]!;
  product.name = '<script>globalThis.__alvaInjected=true</script>';
  product.images = [{ url: 'javascript:globalThis.__alvaInjected=true', alt: '<img onerror=alert(1)>', width: 512, height: 512 }, { url: 'https://unapproved.invalid/image.webp', alt: 'unsafe', width: 512, height: 512 }];
  const external: string[] = [];
  page.on('request', incoming => { if (new URL(incoming.url()).origin !== 'http://127.0.0.1:3100') external.push(incoming.url()); });
  await page.route('**/api/catalog?*', route => route.fulfill({ json: baseline }));
  await page.goto('/busca');
  await page.getByRole('searchbox').fill('hostile');
  await expect(page.getByText(product.name, { exact: true })).toBeVisible();
  await expect(page.getByText('Imagem indisponível.', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(globalThis, '__alvaInjected'))).toBeUndefined();
  expect(external).toEqual([]);
});

test('detected offline search preserves the query and recovers after reconnecting', async ({ page, context }) => {
  await page.goto('/busca');
  await context.setOffline(true);
  const input = page.getByRole('searchbox');
  await input.fill('kimono');
  await expect(page.getByText('Sem conexão com a internet. Tente novamente.', { exact: true })).toBeVisible();
  await expect(input).toHaveValue('kimono');
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('link', { name: /Kimono Maré/ })).toBeVisible();
});

test('E2E-26: a failed product image keeps its square placeholder', async ({ page }) => {
  await page.route('**/fixtures/biquini-solar.webp', route => route.abort());
  await page.goto('/colecao');
  const card = page.getByRole('article', { name: 'Biquíni Solar', exact: true });
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByText('Imagem indisponível.', { exact: true })).toBeVisible();
  const box = await card.getByRole('link', { name: 'Ver Biquíni Solar', exact: true }).boundingBox();
  expect(box).not.toBeNull(); expect(Math.abs(box!.width - box!.height)).toBeLessThan(1);
});

test('E2E-30: source-width grids, readable names/prices and current visual evidence', async ({ page }) => {
  const external: string[] = []; const errors: string[] = [];
  page.on('request', incoming => { if (new URL(incoming.url()).origin !== 'http://127.0.0.1:3100') external.push(incoming.url()); });
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('article')).toHaveCount(9);
    for (const img of await page.locator('#colecao img, #sobre img').all()) { await img.scrollIntoViewIfNeeded(); await img.evaluate(image => (image as HTMLImageElement).decode()); }
    const metrics = await page.getByRole('article').first().evaluate(article => {
      const grid = article.parentElement!;
      const title = article.querySelector('h3')!.getBoundingClientRect();
      const price = article.querySelector('h3')!.parentElement!.querySelector('p')!.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth > innerWidth, columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, collision: title.left < price.right && title.right > price.left && title.top < price.bottom && title.bottom > price.top };
    });
    expect(metrics).toEqual({ overflow: false, columns: width <= 720 ? 2 : 3, collision: false });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `apps/web/.local-evidence/t11/${width}.png`, fullPage: true });
  }
  expect(external).toEqual([]); expect(errors).toEqual([]);
});
