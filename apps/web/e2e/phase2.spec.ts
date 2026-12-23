import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { expect, test, type APIResponse, type BrowserContext, type Page } from '@playwright/test';
import { CART_COOKIE_NAME, CartViewSchema, CartViewV2Schema, type CartView } from '@alva/contracts';

const origin = 'http://127.0.0.1:3100';
const cartUrl = `${origin}/api/cart`;
const writeHeaders = { origin };
const solarM = 'fixture-variant-solar-m';
const solarG = 'fixture-variant-solar-g';
const pendingKey = 'alva-cart-state-v1';
const evidence = 'apps/web/.local-evidence/t23';

async function canonical(response: APIResponse): Promise<CartView> {
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toBe('private, no-store');
  return CartViewSchema.parse(await response.json());
}

async function read(context: BrowserContext) {
  const response = await context.request.get(cartUrl);
  expect(response.headersArray().some(header => header.name.toLowerCase() === 'set-cookie')).toBe(false);
  return canonical(response);
}

function addButton(page: Page) {
  return page.getByRole('button', { name: 'Adicionar à sacola' });
}

function drawer(page: Page) {
  return page.getByRole('dialog', { name: /Sua sacola/ });
}

async function addSolar(page: Page, size = 'M') {
  await page.goto('/produto/biquini-solar');
  await page.getByRole('button', { name: size, exact: true }).click();
  await expect(addButton(page)).toBeEnabled();
  await addButton(page).click();
  await expect(drawer(page)).toBeVisible();
}

async function checkBadge(page: Page, units: number) {
  await expect(page.getByRole('link', { name: `Sacola (${units})`, exact: true })).toBeVisible();
}

test('T20 / E2E-12–14: favorites cross cards, detail, filtered navigation and reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/colecao?categoria=beachwear&q=solar&ordem=menor-preco');
  const heart = page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' });
  await heart.click();
  await expect(page).toHaveURL(/categoria=beachwear.*q=solar/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: /Meus favoritos/ }).click();
  await expect(page).toHaveURL('/favoritos');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('article')).toHaveCount(1);
  await fs.mkdir(evidence, { recursive: true });
  await page.screenshot({ path: `${evidence}/favorites-1440.png`, fullPage: true });

  await page.goto('/produto/argolas-lua');
  await page.getByRole('button', { name: 'Adicionar aos favoritos: Argolas Lua' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/colecao?categoria=pratas');
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/favoritos');
  await expect(page.getByRole('article')).toHaveCount(2);
  const removeLua = page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' });
  await removeLua.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Você ainda não tem favoritos.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver produtos', exact: true })).toHaveAttribute('href', '/colecao');
  await expect(page.getByRole('link', { name: 'Ver produtos', exact: true })).toBeFocused();
});

test('T20: concurrent favorite changes in separate tabs preserve both products', async ({ page, context }) => {
  const second = await context.newPage();
  const third = await context.newPage();
  await Promise.all([page.goto('/colecao'), second.goto('/colecao'), third.goto('/colecao')]);
  await page.evaluate(() => {
    let release!: () => void;
    let resolveHeld!: () => void;
    const held = new Promise<void>(resolve => { resolveHeld = resolve; });
    const request = navigator.locks.request('alva-favorites', async () => {
      resolveHeld();
      await new Promise<void>(resolve => { release = resolve; });
    });
    (window as typeof window & { favoriteLock?: { held: Promise<void>; release: () => void; request: Promise<void> } }).favoriteLock = {
      held,
      release: () => release(),
      request,
    };
  });
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { held: Promise<void> } }).favoriteLock?.held);
  await Promise.all([
    page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' }).click(),
    second.getByRole('button', { name: 'Adicionar aos favoritos: Argolas Lua' }).click(),
    third.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' }).click(),
  ]);
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { release: () => void } }).favoriteLock?.release());
  await Promise.all([
    expect(page.getByText('Adicionado aos favoritos.', { exact: true })).toBeVisible(),
    expect(second.getByText('Adicionado aos favoritos.', { exact: true })).toBeVisible(),
    expect(third.getByText('Adicionado aos favoritos.', { exact: true })).toBeVisible(),
  ]);
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem('alva-demo-favorites-v1') ?? '[]') as string[]).sort())).toEqual(['fixture-product-lua', 'fixture-product-solar']);
  await second.reload();
  await expect(second.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'true');
  await expect(second.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    let release!: () => void;
    let resolveHeld!: () => void;
    const held = new Promise<void>(resolve => { resolveHeld = resolve; });
    const request = navigator.locks.request('alva-favorites', async () => {
      resolveHeld();
      await new Promise<void>(resolve => { release = resolve; });
    });
    (window as typeof window & { favoriteLock?: { held: Promise<void>; release: () => void; request: Promise<void> } }).favoriteLock = {
      held,
      release: () => release(),
      request,
    };
  });
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { held: Promise<void> } }).favoriteLock?.held);
  await Promise.all([
    page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' }).click(),
    third.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' }).click(),
  ]);
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { release: () => void } }).favoriteLock?.release());
  await Promise.all([
    expect(page.getByText('Removido dos favoritos.', { exact: true })).toBeVisible(),
    expect(third.getByText('Removido dos favoritos.', { exact: true })).toBeVisible(),
  ]);
  await expect(page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('alva-demo-favorites-v1') ?? '[]'))).toEqual(['fixture-product-lua']);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'false');
  await second.close();
  await third.close();
});

test('T20: a delayed favorite removal does not steal focus after the shopper moves on', async ({ page }) => {
  await page.goto('/produto/biquini-solar');
  await page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/favoritos');
  await page.evaluate(() => {
    let release!: () => void;
    let resolveHeld!: () => void;
    const held = new Promise<void>(resolve => { resolveHeld = resolve; });
    const request = navigator.locks.request('alva-favorites', async () => {
      resolveHeld();
      await new Promise<void>(resolve => { release = resolve; });
    });
    (window as typeof window & { favoriteLock?: { held: Promise<void>; release: () => void; request: Promise<void> } }).favoriteLock = {
      held,
      release: () => release(),
      request,
    };
  });
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { held: Promise<void> } }).favoriteLock?.held);
  const remove = page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' });
  await remove.focus();
  await page.keyboard.press('Enter');
  const next = page.getByRole('link', { name: 'Novidades' });
  await next.focus();
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { release: () => void } }).favoriteLock?.release());
  await expect(page.getByRole('heading', { name: 'Você ainda não tem favoritos.' })).toBeVisible();
  await expect(next).toBeFocused();
});

test('T20: delayed removal moves focus out of a favorite card that is removed', async ({ page }) => {
  await page.goto('/colecao');
  await page.getByRole('button', { name: 'Adicionar aos favoritos: Biquíni Solar' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Adicionar aos favoritos: Argolas Lua' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/favoritos');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.evaluate(() => {
    let release!: () => void;
    let resolveHeld!: () => void;
    const held = new Promise<void>(resolve => { resolveHeld = resolve; });
    const request = navigator.locks.request('alva-favorites', async () => {
      resolveHeld();
      await new Promise<void>(resolve => { release = resolve; });
    });
    (window as typeof window & { favoriteLock?: { held: Promise<void>; release: () => void; request: Promise<void> } }).favoriteLock = {
      held,
      release: () => release(),
      request,
    };
  });
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { held: Promise<void> } }).favoriteLock?.held);
  const solarCard = page.getByRole('article', { name: 'Biquíni Solar' });
  await solarCard.getByRole('button', { name: 'Remover dos favoritos: Biquíni Solar' }).focus();
  await page.keyboard.press('Enter');
  await solarCard.getByRole('link', { name: 'Biquíni Solar', exact: true }).focus();
  await page.evaluate(() => (window as typeof window & { favoriteLock?: { release: () => void } }).favoriteLock?.release());
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toBeFocused();
});

test('T20 / T22: denied local storage leaves favorites usable and protects bag edits', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Storage unavailable', 'SecurityError'); } });
  });
  await page.goto('/colecao?categoria=pratas');
  await page.getByRole('button', { name: 'Adicionar aos favoritos: Argolas Lua' }).click();
  await expect(page.getByRole('button', { name: 'Remover dos favoritos: Argolas Lua' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: /Meus favoritos/ }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.goto('/produto/argolas-lua');
  await expect(addButton(page)).toBeDisabled();
  await page.goto('/sacola');
  await expect(page.getByText(/navegador não permite|navegador não oferece/i)).toBeVisible();
  expect((await read(page.context())).units).toBe(0);
});

test('T21 / E2E-08–11 and 14: canonical drawer, exact arithmetic, badge, reload and explicit removal', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await addSolar(page);
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await expect(drawer(page).getByText('M', { exact: true })).toBeVisible();
  await expect(drawer(page).getByText(/219,90/).first()).toBeVisible();
  await expect(drawer(page).getByRole('region', { name: 'Resumo da sacola' }).getByText(/Shopify|Cobrança na finalização/)).toHaveCount(0);
  await expect(drawer(page).getByRole('button', { name: 'Finalizar compra' })).toBeDisabled();
  const first = await read(page.context());
  expect(first.lines.map(line => [line.variantId, line.quantity, line.unitPrice.minor, line.lineTotal.minor]))
    .toEqual([[solarM, 1, 21990, 21990]]);
  await page.keyboard.press('Escape');
  await expect(addButton(page)).toBeFocused();
  await checkBadge(page, 1);
  const bagLink = page.getByRole('link', { name: 'Sacola (1)', exact: true });
  await bagLink.focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page)).toBeVisible();
  await expect(page.locator('#site-background')).toHaveAttribute('inert', '');
  await page.keyboard.press('Escape');
  await expect(bagLink).toBeFocused();
  await addButton(page).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  await expect(drawer(page).getByText(/439,80/).last()).toBeVisible();
  const merged = await read(page.context());
  expect(merged.lines.length).toBe(1);
  expect(merged.lines[0]?.lineRef === first.lines[0]?.lineRef).toBe(true);
  expect(merged.subtotal.minor).toBe(43980);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'G', exact: true }).click();
  await addButton(page).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (3)' })).toBeVisible();
  const distinct = await read(page.context());
  expect(distinct.lines.map(line => [line.variantId, line.quantity])).toEqual([[solarM, 2], [solarG, 1]]);
  expect(distinct.subtotal.minor).toBe(65970);
  await fs.mkdir(evidence, { recursive: true });
  await page.screenshot({ path: `${evidence}/bag-1440.png`, animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(drawer(page)).toBeVisible();
  await page.screenshot({ path: `${evidence}/bag-390.png`, animations: 'disabled' });
  for (const width of [320, 375, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await drawer(page).evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await page.goto('/sacola');
  await expect(page.getByRole('heading', { name: 'Sua sacola (3)' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sua sacola (3)' })).toBeVisible();
  await page.getByRole('button', { name: 'Diminuir Biquíni Solar' }).last().click();
  await expect(page.getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  expect((await read(page.context())).subtotal.minor).toBe(43980);
  await page.getByRole('button', { name: 'Remover', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finalizar compra' })).toHaveCount(0);
  await checkBadge(page, 0);
  expect((await read(page.context())).subtotal.minor).toBe(0);
});

test('T21: multi-digit unit badge fits on mobile and desktop', async ({ page }) => {
  await addSolar(page);
  for (let units = 2; units <= 12; units++) {
    await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
    await expect(drawer(page).getByRole('heading', { name: `Sua sacola (${units})` })).toBeVisible();
  }
  const bagLink = page.getByRole('link', { name: 'Sacola (12)', exact: true });
  const badge = bagLink.locator('span').last();
  await expect(badge).toHaveText('12');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await fs.mkdir(evidence, { recursive: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(bagLink).toBeVisible();
    await expect(badge).toBeVisible();
    await expect(badge).toHaveCSS('display', 'grid');
    const box = await badge.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(20);
    expect(await badge.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: `${evidence}/bag-badge-12-${width}.png`, animations: 'disabled' });
  }
  await bagLink.focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Remover', exact: true }).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
});

test('T22: delayed bag removal preserves focus when the shopper moves to the drawer close button', async ({ page }) => {
  await addSolar(page);
  let releaseWrite!: () => void;
  let resolveWriteStarted!: () => void;
  const writeStarted = new Promise<void>(resolve => { resolveWriteStarted = resolve; });
  await page.route('**/api/cart/lines/*', async route => {
    resolveWriteStarted();
    await new Promise<void>(resolve => { releaseWrite = resolve; });
    await route.continue();
  });
  const dialog = drawer(page);
  const remove = dialog.getByRole('button', { name: 'Remover', exact: true });
  const close = dialog.getByRole('button', { name: 'Fechar sacola' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await writeStarted;
  await close.focus();
  releaseWrite();
  await expect(dialog.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await expect(close).toBeFocused();
});

test('T23: isolated browser contexts retain distinct private carts through interleaved errors and writes', async ({ browser }) => {
  const buyerA = await browser.newContext();
  const buyerB = await browser.newContext();
  try {
    const a = await buyerA.newPage();
    const b = await buyerB.newPage();
    await addSolar(a);
    await addSolar(b, 'G');
    const firstA = await read(buyerA);
    const firstB = await read(buyerB);
    expect(firstA.context !== firstB.context && firstA.lines[0]?.lineRef !== firstB.lines[0]?.lineRef).toBe(true);
    const cookieA = (await buyerA.cookies(origin)).find(item => item.name === CART_COOKIE_NAME);
    const cookieB = (await buyerB.cookies(origin)).find(item => item.name === CART_COOKIE_NAME);
    expect(Boolean(cookieA && cookieB && cookieA.value !== cookieB.value)).toBe(true);
    if (!cookieA || !cookieB) throw new Error('Fixture cart cookie missing.');
    expect({ secure: cookieA.secure, httpOnly: cookieA.httpOnly, sameSite: cookieA.sameSite, path: cookieA.path, domain: cookieA.domain })
      .toEqual({ secure: true, httpOnly: true, sameSite: 'Lax', path: '/', domain: '127.0.0.1' });
    expect(await a.evaluate(() => document.cookie.includes('__Host-alva-cart'))).toBe(false);
    const publicHtml = await (await buyerA.request.get(`${origin}/produto/biquini-solar`)).text();
    const browserStorage = await a.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    expect(!publicHtml.includes(cookieA.value) && !browserStorage.includes(cookieA.value) &&
      !a.url().includes(cookieA.value) && !publicHtml.includes(firstA.reviewToken ?? 'missing') &&
      !browserStorage.includes(firstA.reviewToken ?? 'missing')).toBe(true);

    for (const mutateCookie of [(value: string) => `${value[0] === 'a' ? 'b' : 'a'}${value.slice(1)}`, (value: string) => value.slice(0, 36)]) {
      await buyerB.addCookies([{ ...cookieB, value: mutateCookie(cookieB.value) }]);
      for (const response of [
        await buyerB.request.get(cartUrl),
        await buyerB.request.post(cartUrl, { headers: writeHeaders, data: { variantId: solarM, quantity: 1, context: randomUUID() } }),
      ]) {
        expect(response.status()).toBe(409);
        expect(response.headers()['cache-control']).toBe('private, no-store');
        expect(response.headers()['set-cookie']).toBeUndefined();
        expect((await response.json()).error.code).toBe('cart_invalid');
      }
      expect((await read(buyerA)).lines[0]?.variantId).toBe(solarM);
    }
    await buyerB.addCookies([cookieB]);
    await b.goto('/sacola');
    await expect(b.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
    await b.getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
    await expect(b.getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
    expect((await read(buyerA)).lines.map(line => [line.variantId, line.quantity])).toEqual([[solarM, 1]]);
    expect((await read(buyerB)).lines.map(line => [line.variantId, line.quantity])).toEqual([[solarG, 2]]);

    const noServiceCredential = await buyerA.request.get('http://127.0.0.1:4100/internal/v1/cart', { headers: { cookie: `${CART_COOKIE_NAME}=truncated` } });
    expect(noServiceCredential.status()).toBe(401);
    expect(noServiceCredential.headers()['cache-control']).toBe('private, no-store');
    expect((await noServiceCredential.json()).error.code).toBe('unauthorized');
  } finally {
    await buyerB.close();
    await buyerA.close();
  }
});

test('T22: two tabs serialize simultaneous first creation and same-variant additions', async ({ context, page }) => {
  const second = await context.newPage();
  let creates = 0;
  let additions = 0;
  context.on('request', request => {
    if (request.method() === 'POST' && request.url() === cartUrl) creates++;
    if (request.method() === 'POST' && request.url() === `${cartUrl}/lines`) additions++;
  });
  for (const tab of [page, second]) {
    await tab.goto('/produto/biquini-solar');
    await tab.getByRole('button', { name: 'M', exact: true }).click();
    await expect(addButton(tab)).toBeEnabled();
  }
  await Promise.all([addButton(page).click(), addButton(second).click()]);
  await expect.poll(async () => (await read(context)).units).toBe(2);
  expect(creates).toBe(1);
  expect(additions).toBe(1);
  for (const tab of [page, second]) {
    await expect(drawer(tab).getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
    await tab.keyboard.press('Escape');
  }
  await Promise.all([addButton(page).click(), addButton(second).click()]);
  await expect.poll(async () => (await read(context)).units).toBe(4);
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (4)' })).toBeVisible();
  await expect(drawer(second).getByRole('heading', { name: 'Sua sacola (4)' })).toBeVisible();
  expect(creates).toBe(1);
  expect(additions).toBe(3);
  expect((await read(context)).lines.map(line => [line.variantId, line.quantity])).toEqual([[solarM, 4]]);
});

test('T22: a late read from a displaced cart never replaces the new context', async ({ context, page }) => {
  await addSolar(page);
  await page.keyboard.press('Escape');
  const first = await read(context);
  const second = await context.newPage();
  await second.goto('/sacola');
  await expect(second.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();

  let ready!: () => void;
  let release!: () => void;
  let returned!: () => void;
  const held = new Promise<void>(resolve => { ready = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  const returnedOld = new Promise<void>(resolve => { returned = resolve; });
  await page.route('**/api/cart', async route => {
    const old = await route.fetch();
    ready();
    await gate;
    await route.fulfill({ response: old });
    returned();
  }, { times: 1 });

  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await held;
  try {
    await context.clearCookies({ name: CART_COOKIE_NAME });
    await second.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(second.getByText('A sessão da sua sacola foi perdida.')).toBeVisible();
    await second.getByRole('button', { name: 'Reconhecer perda' }).click();
    await expect(second.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
    await addSolar(second, 'G');
    const newCart = await read(context);
    expect(newCart.context !== first.context).toBe(true);
    await page.getByRole('link', { name: /Sacola/ }).first().click();
    await expect(drawer(page)).toBeVisible();
  } finally {
    release();
  }
  await returnedOld;
  await expect(drawer(page).getByText('G', { exact: true })).toBeVisible();
  await expect(drawer(page).getByText('M', { exact: true })).toHaveCount(0);
});

test('T22: rapid duplicate gestures during a pending write require a single absolute retry after reload', async ({ page }) => {
  await addSolar(page);
  const sent: { quantity: number; intentId: string }[] = [];
  await page.route('**/api/cart/lines/*', async route => {
    const data = route.request().postDataJSON() as { quantity: number; intentId: string };
    sent.push({ quantity: data.quantity, intentId: data.intentId });
    if (sent.length === 1) {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).evaluate(button => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  expect(sent.length).toBe(1);
  expect((await read(page.context())).units).toBe(1);
  await page.goto('/sacola');
  await expect(page.getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  await page.getByRole('button', { name: 'Tentar alteração novamente' }).click();
  await expect(page.getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  expect(sent.map(item => item.quantity)).toEqual([2, 2]);
  expect(Boolean(sent[0]?.intentId && sent[0].intentId === sent[1]?.intentId)).toBe(true);
  expect((await read(page.context())).units).toBe(2);
});

test('T22: a committed mutation with a lost response reconciles only from its canonical receipt', async ({ page }) => {
  await addSolar(page);
  const before = await read(page.context());
  await page.route('**/api/cart/lines/*', async route => {
    const committed = await route.fetch();
    expect(committed.status()).toBe(200);
    await route.abort();
  }, { times: 1 });
  await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
  await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  const after = await read(page.context());
  expect(after.revision).toBe(before.revision + 1);
  expect(after.units).toBe(2);
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toHaveCount(0);
});

test('T22: failed first-cart response and missing cookie do not trigger a second creation', async ({ page }) => {
  let writes = 0;
  await page.route('**/api/cart', async route => {
    if (route.request().method() === 'POST') {
      writes++;
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto('/produto/argolas-lua');
  await expect(addButton(page)).toBeEnabled();
  await addButton(page).click();
  await expect(page.getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  await page.goto('/sacola');
  await expect(page.getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  await page.getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(page.getByRole('button', { name: 'Tentar alteração novamente' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reconhecer perda' })).toHaveCount(0);
  expect((await read(page.context())).context).toBe(null);
  expect(writes).toBe(1);
});

test('T22: loss of local recovery metadata leaves existing canonical bag read-only', async ({ page }) => {
  await addSolar(page);
  await page.evaluate(key => localStorage.removeItem(key), pendingKey);
  await page.goto('/sacola');
  await expect(page.getByText(/dados de recuperação da sacola foram perdidos/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aumentar Biquíni Solar' })).toBeDisabled();
  expect((await read(page.context())).units).toBe(1);
});

test('T22: a stale cookie without its recovery generation cannot be explicitly discarded', async ({ page, context }) => {
  await addSolar(page);
  const stale = (await context.cookies(origin)).find(cookie => cookie.name === CART_COOKIE_NAME);
  if (!stale) throw new Error('Fixture cart cookie missing.');
  await context.clearCookies({ name: CART_COOKIE_NAME });
  await context.addCookies([{ ...stale, value: stale.value.slice(0, 36) }]);
  expect((await context.request.get(cartUrl)).status()).toBe(409);
  await page.evaluate(key => localStorage.removeItem(key), pendingKey);
  await page.goto('/sacola');
  await expect(page.getByText(/dados de recuperação da sacola foram perdidos/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descartar sessão de demonstração' })).toHaveCount(0);
});

test('T21/T22: invalid variant and stale price cannot create a cart; real cart conflict cannot overwrite it', async ({ context }) => {
  const candidate = { variantId: solarM, quantity: 1, expectedUnitPriceMinor: 21990, context: randomUUID() };
  for (const [data, code] of [
    [{ ...candidate, variantId: 'fixture-missing' }, 'invalid_variant'],
    [{ ...candidate, expectedUnitPriceMinor: 21989 }, 'price_changed'],
  ] as const) {
    const rejected = await context.request.post(cartUrl, { headers: writeHeaders, data });
    expect(rejected.status()).toBe(409);
    expect((await rejected.json()).error.code).toBe(code);
    expect(rejected.headers()['set-cookie']).toBeUndefined();
  }
  expect((await read(context)).context).toBe(null);
  const created = await canonical(await context.request.post(cartUrl, { headers: writeHeaders, data: candidate }));
  const changed = await canonical(await context.request.put(`${cartUrl}/lines/${created.lines[0]?.lineRef}`, {
    headers: writeHeaders,
    data: { quantity: 2, context: created.context, reviewToken: created.reviewToken },
  }));
  const stale = await context.request.put(`${cartUrl}/lines/${created.lines[0]?.lineRef}`, {
    headers: writeHeaders,
    data: { quantity: 0, context: created.context, reviewToken: created.reviewToken },
  });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).error.code).toBe('cart_conflict');
  expect(stale.headers()['cache-control']).toBe('private, no-store');
  expect((await read(context)).units).toBe(changed.units);
});

test('T22: bounded Retry-After and a broken image preserve the bag and deliberate absolute retry', async ({ page }) => {
  await addSolar(page);
  await page.route('**/fixtures/biquini-solar.webp', route => route.abort());
  await page.goto('/sacola');
  await expect(page.getByText('Imagem indisponível.')).toBeVisible();
  let cartReads = 0;
  await page.route('**/api/cart', async route => {
    if (route.request().method() === 'GET') cartReads++;
    await route.continue();
  });
  await expect(page.getByRole('button', { name: 'Aumentar Biquíni Solar' })).toBeVisible();
  const targets: number[] = [];
  await page.route('**/api/cart/lines/*', async route => {
    targets.push(route.request().postDataJSON().quantity as number);
    if (targets.length === 1) {
      await route.fulfill({ status: 429, body: 'fixture edge rate limit', headers: { 'Retry-After': '2' } });
    } else {
      await route.continue();
    }
  });
  await page.getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
  const consult = page.getByRole('button', { name: 'Consultar sacola' });
  await expect(consult).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  expect(targets).toEqual([2]);
  const persistedRetryAt = await page.evaluate(() => JSON.parse(localStorage.getItem('alva-cart-state-v1') ?? '{}').intent?.retryAt as number | undefined);
  expect(persistedRetryAt).toBeGreaterThan(Date.now());
  const readsBeforeReload = cartReads;
  await page.reload();
  await expect(page.getByText('Aguarde um momento antes de consultar a sacola novamente.', { exact: true })).toBeVisible();
  expect(cartReads).toBe(readsBeforeReload);
  await expect(consult).toBeEnabled();
  await consult.click();
  await page.getByRole('button', { name: 'Tentar alteração novamente' }).click();
  await expect(page.getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  expect(targets).toEqual([2, 2]);
});

test('T22: a definitively rejected write can be abandoned to recover from cookie loss', async ({ page }) => {
  await addSolar(page);
  const second = await page.context().newPage();
  await second.goto('/sacola');
  await expect(second.getByRole('button', { name: 'Remover' })).toBeVisible();
  await page.route('**/api/cart/lines/*', route => route.fulfill({ status: 429, body: 'fixture edge rate limit', headers: { 'Retry-After': '1' } }));
  await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
  await expect(page.getByRole('button', { name: 'Desistir desta alteração' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Desistir desta alteração' })).toBeEnabled();
  await page.context().clearCookies({ name: CART_COOKIE_NAME });
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(drawer(page).getByRole('button', { name: 'Desistir desta alteração' })).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Desistir desta alteração' }).click();
  await expect(drawer(page).getByRole('button', { name: 'Reconhecer perda' })).toBeVisible();
  await expect(second.getByRole('button', { name: 'Reconhecer perda' })).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Reconhecer perda' }).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' })).toHaveCount(0);
  await expect(second.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await second.close();
});

test('T22: missing and locked responses remain explicit and preserve prior visible items', async ({ page }) => {
  await addSolar(page);
  await page.route('**/api/cart/lines/*', async route => {
    await route.fulfill({ status: 409, json: { error: { code: 'cart_locked', message: 'Fixture locked.', reference: randomUUID() } } });
  });
  await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
  await expect(drawer(page).getByText('Sua sacola está bloqueada no momento.')).toBeVisible();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Remover' })).toBeDisabled();
  await page.route('**/api/cart', async route => {
    await route.fulfill({ status: 404, json: { error: { code: 'cart_missing', message: 'Fixture missing.', reference: randomUUID() } } });
  });
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(drawer(page).getByText('Sua sacola não está mais disponível.')).toBeVisible();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  expect((await read(page.context())).units).toBe(1);
});

test('T31 synthetic cart: the bag shows cart discounts and only promises available line actions', async ({ page }) => {
  await addSolar(page);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'G', exact: true }).click();
  await addButton(page).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (2)' })).toBeVisible();
  await page.route('**/api/cart', async route => {
    const response = await route.fetch();
    const view = CartViewV2Schema.parse(await response.json());
    const [updateOnly, removeOnly] = view.lines;
    if (!updateOnly || !removeOnly) throw new Error('Expected two fixture lines');
    updateOnly.valid = false;
    updateOnly.canRemove = false;
    removeOnly.valid = false;
    removeOnly.canUpdateQuantity = false;
    view.discountApplications = [100, 200].map(minor => ({
      allocationMethod: 'ACROSS', targetSelection: 'ALL', targetType: 'LINE_ITEM',
      totalAllocatedAmount: { currency: 'BRL', minor }, value: { kind: 'percentage', percentage: 10 },
    }));
    updateOnly.discountAllocations = [{
      targetType: 'LINE_ITEM', amount: { currency: 'BRL', minor: 200 }, application: view.discountApplications[1]!,
    }];
    await route.fulfill({ response, json: view });
  });
  await page.goto('/sacola');
  const lines = page.getByRole('list', { name: 'Itens da sacola' });
  const updateOnly = lines.getByRole('listitem').filter({ has: page.getByText('M', { exact: true }) });
  const removeOnly = lines.getByRole('listitem').filter({ has: page.getByText('G', { exact: true }) });
  await expect(updateOnly.getByText('Esta opção está indisponível e não pode ser alterada agora.')).toBeVisible();
  await expect(updateOnly.getByRole('button', { name: 'Diminuir Biquíni Solar' })).toBeDisabled();
  await expect(removeOnly.getByText('Esta opção está indisponível. Você pode removê-la.')).toBeVisible();
  await expect(removeOnly.getByRole('button', { name: 'Diminuir Biquíni Solar' })).toBeEnabled();
  await expect(updateOnly.getByText(/Desconto neste item:.*2,00/)).toBeVisible();
  const summary = page.getByRole('region', { name: 'Resumo da sacola' });
  await expect(summary.getByText(/Desconto em itens:.*1,00/)).toBeVisible();
  await expect(summary.getByText(/Desconto em itens:.*2,00/)).toBeVisible();
});

test('T22 / CA-PDP-07 fixture: unavailable option stays disabled and stale detail price needs review', async ({ page }) => {
  await page.route('**/api/products/biquini-solar', async route => {
    const response = await route.fetch();
    const body = await response.json();
    for (const variant of body.variants) {
      if (variant.id === solarM) variant.price.minor = 21989;
      if (variant.id === solarG) variant.availability = 'unavailable';
    }
    await route.fulfill({ response, json: body });
  });
  await page.goto('/colecao?q=solar');
  await page.getByRole('article').getByRole('link', { name: 'Ver produto' }).click();
  const detail = page.getByRole('dialog', { name: 'Detalhe do produto Biquíni Solar' });
  await expect(detail.getByRole('button', { name: 'G · indisponível', exact: true })).toBeDisabled();
  await expect(detail.getByRole('button', { name: 'Adicionar à sacola' })).toBeDisabled();
  await detail.getByRole('button', { name: 'M', exact: true }).click();
  await detail.getByRole('button', { name: 'Adicionar à sacola' }).click();
  await expect(page.getByText(/O preço mudou/)).toBeVisible();
  expect((await read(page.context())).units).toBe(0);
});

test('T22: a delayed write acknowledgement cannot confirm a displaced cart', async ({ browser, page, context }) => {
  await addSolar(page);
  const replacement = await browser.newContext();
  try {
    const otherPage = await replacement.newPage();
    await addSolar(otherPage, 'G');
    const replacementCookie = (await replacement.cookies(origin)).find(cookie => cookie.name === CART_COOKIE_NAME);
    if (!replacementCookie) throw new Error('Replacement fixture cart cookie missing.');
    await page.route('**/api/cart/lines/*', async route => {
      const committed = await route.fetch();
      expect(committed.status()).toBe(200);
      // Simulate a cookie identity change while the first cart's acknowledgement is in flight.
      await context.addCookies([replacementCookie]);
      await route.fulfill({ response: committed });
    }, { times: 1 });
    await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
    await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toBeVisible();
    await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
    await expect(drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' })).toBeDisabled();
    await expect(drawer(page).getByRole('button', { name: 'Tentar alteração novamente' })).toHaveCount(0);
    expect((await read(context)).lines.map(line => [line.variantId, line.quantity])).toEqual([[solarG, 1]]);
  } finally {
    await replacement.close();
  }
});

test('T22: a delayed recovery receipt cannot clear the pending intent after cookie-only loss', async ({ page, context }) => {
  await addSolar(page);
  await page.route('**/api/cart/lines/*', async route => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.abort();
  }, { times: 1 });
  await drawer(page).getByRole('button', { name: 'Aumentar Biquíni Solar' }).click();
  await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  expect((await read(context)).units).toBe(2);

  let release!: () => void;
  let arrived!: () => void;
  const held = new Promise<void>(resolve => { arrived = resolve; });
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/cart', async route => {
    const response = await route.fetch();
    arrived();
    await gate;
    await route.fulfill({ response });
  }, { times: 1 });
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await held;
  let freshRead;
  try {
    await context.clearCookies({ name: CART_COOKIE_NAME });
    freshRead = page.waitForResponse(async response =>
      response.url() === cartUrl && response.request().method() === 'GET'
      && (await response.json()).context === null);
  } finally {
    release();
  }
  await freshRead;
  await expect(drawer(page).getByText('Não foi possível confirmar a alteração.')).toBeVisible();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Descartar sessão de demonstração' })).toHaveCount(0);
  expect(await page.evaluate(key => Boolean(JSON.parse(localStorage.getItem(key) ?? '{}').intent), pendingKey)).toBe(true);
});

test('T22: explicit fixture recovery expires the stale cookie and requires a later add for creation', async ({ page, context }) => {
  await addSolar(page);
  const stale = (await context.cookies(origin)).find(cookie => cookie.name === CART_COOKIE_NAME);
  if (!stale) throw new Error('Fixture cart cookie missing.');
  await context.addCookies([{ ...stale, value: stale.value.slice(0, 36) }]);
  await page.goto('/sacola');
  await expect(page.getByText('Não foi possível validar a sessão da sacola.')).toBeVisible();
  expect((await context.request.get(cartUrl)).status()).toBe(409);
  await page.getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(page.getByText('Não foi possível validar a sessão da sacola.')).toBeVisible();
  const discard = page.waitForResponse(response => response.url() === `${cartUrl}/recovery` && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Descartar sessão de demonstração' }).click();
  const expired = await discard;
  expect(expired.status()).toBe(200);
  expect(expired.headers()['cache-control']).toBe('private, no-store');
  await expect(page.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  expect((await read(context)).context).toBe(null);
  expect((await context.cookies(origin)).some(cookie => cookie.name === CART_COOKIE_NAME)).toBe(false);
  await addSolar(page, 'G');
  expect((await read(context)).lines.map(line => [line.variantId, line.quantity])).toEqual([[solarG, 1]]);
});

test('E2E-24: keyboard bag focus returns to quick detail and to a visible trigger across the mobile breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/colecao?q=solar');
  await page.getByRole('article').getByRole('link', { name: 'Ver produto' }).click();
  const detail = page.getByRole('dialog', { name: 'Detalhe do produto Biquíni Solar' });
  await detail.getByRole('button', { name: 'M', exact: true }).click();
  const quickAdd = detail.getByRole('button', { name: 'Adicionar à sacola' });
  await quickAdd.focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page).getByText('Adicionado à sacola.', { exact: true })).toBeVisible();
  const close = drawer(page).getByRole('button', { name: 'Fechar sacola' });
  const continueShopping = drawer(page).getByRole('button', { name: 'Continuar comprando' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(continueShopping).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(close).toBeFocused();
  await page.setViewportSize({ width: 600, height: 844 });
  expect(await drawer(page).evaluate(element => element.clientWidth)).toBe(600);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-product-link="biquini-solar"]').first()).toBeFocused();

  await page.setViewportSize({ width: 390, height: 280 });
  await page.getByRole('article').getByRole('link', { name: 'Ver produto' }).click();
  const shortDetail = page.getByRole('dialog', { name: 'Detalhe do produto Biquíni Solar' });
  await shortDetail.getByRole('button', { name: 'M', exact: true }).click();
  await shortDetail.getByRole('button', { name: 'Adicionar à sacola' }).click();
  const shortDrawer = drawer(page);
  await expect(shortDrawer.getByRole('button', { name: 'Continuar comprando' })).toBeVisible();
  expect(await shortDrawer.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);
  await shortDrawer.getByRole('button', { name: 'Continuar comprando' }).scrollIntoViewIfNeeded();
  await expect(shortDrawer.getByRole('button', { name: 'Continuar comprando' })).toBeInViewport();
  await shortDrawer.getByRole('button', { name: 'Diminuir Biquíni Solar' }).click();
  await expect(shortDrawer.getByRole('heading', { name: 'Sua sacola (1)' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: 'Abrir menu' }).click();
  const menuBag = page.getByRole('navigation', { name: 'Menu mobile' }).getByRole('link', { name: 'Minha sacola (1)' });
  await menuBag.focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page)).toBeVisible();
  await page.setViewportSize({ width: 1200, height: 844 });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Sacola (1)', exact: true })).toBeFocused();
  await page.getByRole('link', { name: 'Sacola (1)', exact: true }).click();
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Diminuir Biquíni Solar' }).focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Ver produtos' })).toBeFocused();
  await addSolar(page);
  await expect(drawer(page).getByText('Adicionado à sacola.', { exact: true })).toBeVisible();
  const remove = drawer(page).getByRole('button', { name: 'Remover' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Ver produtos' })).toBeFocused();
  await expect(drawer(page).getByText('Adicionado à sacola.', { exact: true })).toHaveCount(0);
});

test('T22 cart-locked fixture: consulting and reloading preserve the canonical edit restriction', async ({ page }) => {
  test.skip(process.env.ALVA_FIXTURE_SCENARIO !== 'cart-locked', 'Use the explicit cart-locked fixture scenario.');
  await addSolar(page);
  await expect(drawer(page).getByText('Sua sacola está bloqueada no momento.')).toBeVisible();
  await expect(drawer(page).getByRole('button', { name: 'Remover' })).toBeDisabled();
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(drawer(page).getByRole('button', { name: 'Remover' })).toBeDisabled();
  await page.goto('/sacola');
  await expect(page.getByText('Sua sacola está bloqueada no momento.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aumentar Biquíni Solar' })).toBeDisabled();
  expect((await read(page.context())).locked).toBe(true);
  await expect(page.getByRole('button', { name: 'Descartar sessão de demonstração' })).toHaveCount(0);
  const session = (await page.context().cookies(origin)).find(cookie => cookie.name === CART_COOKIE_NAME);
  if (!session) throw new Error('Expected the locked fixture session to have a cookie.');
  await page.context().addCookies([{ ...session, value: session.value.slice(0, 36) }]);
  await page.getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(page.getByText('Não foi possível validar a sessão da sacola.')).toBeVisible();
  await page.getByRole('button', { name: 'Descartar sessão de demonstração' }).click();
  await expect(page.getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
  expect((await read(page.context())).context).toBe(null);
  await addSolar(page);
  await expect(drawer(page).getByText('Sua sacola está bloqueada no momento.')).toBeVisible();
  await page.context().clearCookies({ name: CART_COOKIE_NAME });
  await drawer(page).getByRole('button', { name: 'Consultar sacola' }).click();
  await expect(drawer(page).getByRole('button', { name: 'Reconhecer perda' })).toBeVisible();
  await drawer(page).getByRole('button', { name: 'Reconhecer perda' }).click();
  await expect(drawer(page).getByRole('heading', { name: 'Sua sacola está vazia.' })).toBeVisible();
});
