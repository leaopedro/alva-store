import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { storefrontBrand } from '../config/storefront-brand';

const widths = [320, 375, 390, 768, 1024, 1280, 1440];
const evidenceDirectory = path.resolve('apps/web/.local-evidence/t13');

test('T13 visual QA records the main routes and checks the source widths', async ({ page }) => {
  const pageErrors: string[] = [];
  const externalRequests: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:3100') externalRequests.push(request.url());
  });

  const routes = [
    { key: 'home', path: '/', ready: () => page.getByRole('heading', { level: 1 }) },
    { key: 'catalog', path: '/colecao', ready: () => page.getByRole('article').first() },
    { key: 'search', path: '/busca', ready: () => page.getByRole('heading', { name: 'O que você está procurando?' }) },
    { key: 'product', path: '/produto/biquini-solar', ready: () => page.getByRole('heading', { name: 'Biquíni Solar', level: 1 }) },
    { key: 'delivery', path: '/entregas-e-trocas', ready: () => page.getByRole('heading', { name: 'Entregas e trocas' }) },
    { key: 'contact', path: '/contato', ready: () => page.getByRole('heading', { name: 'Contato' }) },
  ];
  const matrix: Array<{ route: string; width: number; documentWidth: number; logoCenterDelta: number }> = [];
  await fs.mkdir(evidenceDirectory, { recursive: true });

  for (const route of routes) {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(route.path);
    await expect(route.ready()).toBeVisible();
    if (route.key === 'home' || route.key === 'catalog') await expect(page.getByRole('article')).toHaveCount(9);
    await expect(page).toHaveTitle(storefrontBrand.metadata.title);
    await expect(page.getByRole('link', { name: `${storefrontBrand.name} · Voltar à página inicial` }).first()).toBeVisible();
    if (route.key === 'home') {
      await expect(page.getByRole('heading', { name: `Oi, somos ${storefrontBrand.name}.` })).toBeVisible();
      await expect(page.getByRole('heading', { name: `Novidades da ${storefrontBrand.name}` })).toBeVisible();
      await expect(page.getByText(storefrontBrand.copy.newsletterUnavailableNotice)).toBeVisible();
      const renderedTheme = await page.locator('html').evaluate(element => {
        const style = getComputedStyle(element);
        return {
          page: style.getPropertyValue('--background-page').trim(),
          coral: style.getPropertyValue('--brand-coral').trim(),
          editorial: style.getPropertyValue('--font-editorial').trim(),
        };
      });
      expect(renderedTheme.page).toBe(storefrontBrand.theme.colors.page);
      expect(renderedTheme.coral).toBe(storefrontBrand.theme.colors.coral);
      expect(renderedTheme.editorial).toBe(storefrontBrand.theme.typography.editorial);
    }
    if (route.key === 'catalog') await expect(page.getByText(storefrontBrand.copy.catalogDemoNotice)).toBeVisible();
    if (route.key === 'search') await expect(page.getByText(storefrontBrand.copy.searchDemoNotice)).toBeVisible();
    if (route.key === 'product') {
      await expect(page.getByText(storefrontBrand.copy.productDemoNotice)).toBeVisible();
      await expect(page.getByRole('button', { name: storefrontBrand.copy.productAddToBagLabel })).toBeDisabled();
    }
    const images = await page.locator('main img').all();
    for (const image of images) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    }
    await page.evaluate(() => window.scrollTo(0, 0));

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      if (route.key === 'home') {
        const campaign = page.getByRole('img', { name: /Imagem conceitual de campanha/ });
        const expectedAsset = width <= 720 ? 'campaign-768.webp' : 'campaign-1536.webp';
        await expect.poll(() => campaign.evaluate(element => (element as HTMLImageElement).currentSrc)).toContain(expectedAsset);
        await campaign.evaluate(element => (element as HTMLImageElement).decode());
      }
      const geometry = await page.evaluate(() => {
        const logo = document.querySelector('header a[aria-label$="Voltar à página inicial"]')?.getBoundingClientRect();
        return {
          documentWidth: document.documentElement.scrollWidth,
          logoCenterDelta: logo ? Math.abs(logo.left + logo.width / 2 - window.innerWidth / 2) : Number.POSITIVE_INFINITY,
        };
      });
      expect(geometry.documentWidth, `${route.key} horizontal overflow at ${width}px`).toBeLessThanOrEqual(width);
      expect(geometry.logoCenterDelta, `${route.key} header logo centering at ${width}px`).toBeLessThanOrEqual(2);
      matrix.push({ route: route.key, width, ...geometry });

      if (width === 390 || width === 1440) {
        await page.screenshot({ path: path.join(evidenceDirectory, `${route.key}-${width}.png`), fullPage: true, animations: 'disabled' });
        if (route.key === 'home') {
          await page.locator('#sobre').screenshot({ path: path.join(evidenceDirectory, `about-${width}.png`), animations: 'disabled' });
        }
      }
    }
  }

  expect(pageErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  await fs.writeFile(path.join(evidenceDirectory, 'responsive-matrix.json'), `${JSON.stringify({ widths, matrix, externalRequests, pageErrors }, null, 2)}\n`);
});

test('T13 E2E-23: mobile menu, favorites, fixture bag, and search are available', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menuButton = page.getByRole('button', { name: 'Abrir menu' });
  await menuButton.click();
  const menu = page.getByRole('navigation', { name: 'Menu mobile' });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Meus favoritos (0)' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Minha sacola (0)' })).toBeVisible();

  await menu.getByRole('link', { name: 'Pratas', exact: true }).click();
  await expect(page).toHaveURL(/categoria=pratas/);
  await expect(page.getByRole('article')).toHaveCount(2);
  const firstCard = page.getByRole('article').first();
  const favorite = firstCard.locator('button[aria-pressed]');
  await favorite.focus();
  await page.keyboard.press('Space');
  await expect(favorite).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => favorite.locator('svg').evaluate(icon => getComputedStyle(icon).fill)).toBe('rgb(215, 92, 47)');
  await expect(page).toHaveURL(/categoria=pratas/);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await page.getByRole('navigation', { name: 'Menu mobile' }).getByRole('link', { name: 'Meus favoritos (1)' }).click();
  await expect(page).toHaveURL('/favoritos');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('article').getByRole('button', { name: /Remover dos favoritos:/ }).click();
  await expect(page.getByRole('heading', { name: 'Você ainda não tem favoritos.' })).toBeVisible();

  await page.getByRole('link', { name: 'Pesquisar produtos' }).click();
  await expect(page).toHaveURL('/busca');
  const search = page.getByRole('searchbox', { name: 'Pesquisar produtos' });
  await search.fill('Lua');
  const suggestion = page.getByRole('list', { name: 'Sugestões de produtos' }).getByRole('link', { name: /Argolas Lua/ });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(page).toHaveURL('/produto/argolas-lua');
  await expect(page.getByRole('dialog', { name: 'Detalhe do produto Argolas Lua' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/busca?q=Lua');
  await expect(page.getByRole('searchbox', { name: 'Pesquisar produtos' })).toHaveValue('Lua');

  await page.goto('/produto/argolas-lua');
  const addToBag = page.getByRole('button', { name: 'Adicionar à sacola' });
  await expect(addToBag).toBeEnabled();
  await addToBag.click();
  const bag = page.getByRole('dialog', { name: /Sua sacola/ });
  await expect(bag.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await expect(bag.getByText('Argolas Lua', { exact: true })).toBeVisible();
  await expect(bag.getByText(/189,90/).first()).toBeVisible();
  await page.goto('/sacola');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await page.evaluate(() => localStorage.setItem('alva-demo-favorites-v1', '{malformed'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await page.getByRole('link', { name: `${storefrontBrand.name} · Voltar à página inicial` }).first().click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sacola (1)' })).toBeVisible();
  const homeFavorite = page.getByRole('article').first().locator('button[aria-pressed]');
  await homeFavorite.click();
  await expect(homeFavorite).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Ver coleção', exact: true }).click();
  await expect(page).toHaveURL('/#colecao');
  await expect(page.getByRole('link', { name: 'Sacola (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Menu mobile' }).getByRole('link', { name: 'Meus favoritos (1)' })).toBeVisible();
  await page.getByRole('link', { name: 'Pesquisar produtos' }).click();
  const preservedSearch = page.getByRole('searchbox', { name: 'Pesquisar produtos' });
  await preservedSearch.fill('Lua');
  await preservedSearch.press('Enter');
  await expect(page).toHaveURL('/colecao?q=Lua');
  await page.getByRole('link', { name: 'Limpar busca', exact: true }).click();
  await expect(page).toHaveURL('/colecao');
  await expect(page.getByRole('link', { name: 'Sacola (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Menu mobile' }).getByRole('link', { name: 'Meus favoritos (1)' })).toBeVisible();
});
