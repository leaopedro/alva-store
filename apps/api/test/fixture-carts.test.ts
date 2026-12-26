import { randomUUID } from 'node:crypto';
import { CART_COOKIE_NAME, CartViewSchema, CartViewV2Schema } from '@alva/contracts';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createFixtureAdapter, type FixtureScenario } from '../src/commerce/fixtures.js';

const origin = 'https://alva.test';
const config = loadConfig({
  ALVA_DEPLOYMENT_ENV: 'test', ALVA_COMMERCE_MODE: 'fixture', ALVA_PUBLIC_ORIGIN: origin,
  ALVA_SERVICE_OPERATIONS_TOKEN: 'o'.repeat(32), ALVA_SERVICE_READ_TOKEN: 'r'.repeat(32),
  ALVA_CART_COOKIE_KEY: 'a'.repeat(64), ALVA_CART_REVIEW_KEY: 'b'.repeat(64),
});
const cartPath = '/internal/v1/cart';
const opsHeaders = { authorization: `Bearer ${config.ALVA_SERVICE_OPERATIONS_TOKEN}` };
const writeHeaders = { ...opsHeaders, 'x-alva-origin': origin, 'x-alva-fetch-site': 'same-origin', 'content-type': 'application/json' };
const solarM = 'fixture-variant-solar-m';
const solarG = 'fixture-variant-solar-g';
const apps: ReturnType<typeof buildApp>[] = [];
const target = (variantId = solarM) => ({ context: randomUUID(), intentId: randomUUID(), quantity: 1, variantId, expectedUnitPriceMinor: 21990 });

function fixture(scenario?: FixtureScenario) {
  const app = buildApp(config, createFixtureAdapter(scenario));
  apps.push(app);
  return app;
}

async function create(app: ReturnType<typeof fixture>, body = target()) {
  const response = await app.inject({ method: 'POST', url: cartPath, headers: writeHeaders, payload: body });
  expect(response.statusCode).toBe(200);
  expect(response.headers['cache-control']).toBe('private, no-store');
  const cookieHeader = response.headers['set-cookie'];
  expect(typeof cookieHeader === 'string' && cookieHeader.startsWith(`${CART_COOKIE_NAME}=`) && cookieHeader.endsWith('; Path=/; Max-Age=86400; Secure; HttpOnly; SameSite=Lax')).toBe(true);
  const cookie = (cookieHeader as string).split(';')[0]!;
  return { cookie, view: CartViewSchema.parse(response.json()) };
}

function read(app: ReturnType<typeof fixture>, cookie?: string) {
  return app.inject({ method: 'GET', url: cartPath, headers: cookie ? { ...opsHeaders, cookie } : opsHeaders });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map(app => app.close()));
});

describe('fixture cart API', () => {
  it('negotiates cart v2 explicitly, retains v1 reads, and binds review receipts to each version', async () => {
    const app = fixture();
    const v2Headers = { ...writeHeaders, 'x-alva-cart-contract': 'v2' };
    const invalidVersion = await app.inject({ method: 'POST', url: cartPath, headers: { ...writeHeaders, 'x-alva-cart-contract': 'v3' }, payload: target() });
    expect(invalidVersion.statusCode).toBe(400);
    expect(invalidVersion.headers['set-cookie']).toBeUndefined();

    const empty = await app.inject({ method: 'GET', url: cartPath, headers: { ...opsHeaders, 'x-alva-cart-contract': 'v2' } });
    expect(CartViewV2Schema.parse(empty.json())).toMatchObject({ context: null, lines: [], cost: { checkoutChargeAmount: { minor: 0 }, subtotalAmount: { amount: { minor: 0 } }, totalAmount: { amount: { minor: 0 } } } });
    const createdV2 = await app.inject({ method: 'POST', url: cartPath, headers: v2Headers, payload: target() });
    expect(createdV2.statusCode).toBe(200);
    const cookieHeader = createdV2.headers['set-cookie'] as string;
    const cookie = cookieHeader.split(';')[0]!;
    const viewV2 = CartViewV2Schema.parse(createdV2.json());
    expect(viewV2.lines[0]).toMatchObject({ canUpdateQuantity: true, canRemove: true, cost: { amountPerQuantity: { minor: 21990 }, subtotalAmount: { minor: 21990 }, totalAmount: { minor: 21990 } } });

    const oldTab = await read(app, cookie);
    expect(CartViewSchema.parse(oldTab.json()).lines[0]).toHaveProperty('editable', true);
    const wrongVersionReceipt = await app.inject({ method: 'POST', url: `${cartPath}/lines`, headers: { ...writeHeaders, cookie }, payload: {
      context: viewV2.context, reviewToken: viewV2.reviewToken, quantity: 2, variantId: solarM, intentId: randomUUID(),
    } });
    expect(wrongVersionReceipt.statusCode).toBe(409);

    const update = await app.inject({ method: 'POST', url: `${cartPath}/lines`, headers: { ...v2Headers, cookie }, payload: {
      context: viewV2.context, reviewToken: viewV2.reviewToken, quantity: 2, expectedUnitPriceMinor: 21990, variantId: solarM, intentId: randomUUID(),
    } });
    expect(update.statusCode).toBe(200);
    const updatedV2 = CartViewV2Schema.parse(update.json());
    expect(updatedV2.cost.totalAmount.amount.minor).toBe(43980);
    const remove = await app.inject({ method: 'PUT', url: `${cartPath}/lines/${updatedV2.lines[0]!.lineRef}`, headers: { ...v2Headers, cookie }, payload: {
      context: updatedV2.context, reviewToken: updatedV2.reviewToken, quantity: 0, intentId: randomUUID(),
    } });
    expect(remove.statusCode).toBe(200);
    expect(CartViewV2Schema.parse(remove.json())).toMatchObject({ lines: [], units: 0, cost: { totalAmount: { amount: { minor: 0 } } } });
  });

  it('returns an empty cart without issuing a cookie and rejects unauthenticated or malformed writes', async () => {
    const app = fixture();
    const empty = await read(app);
    expect(empty.statusCode).toBe(200);
    expect(empty.headers['cache-control']).toBe('private, no-store');
    expect(empty.headers['set-cookie']).toBeUndefined();
    expect(empty.json()).toMatchObject({ context: null, lines: [], units: 0, subtotal: { minor: 0, currency: 'BRL' } });

    const denied = await app.inject({ method: 'POST', url: cartPath, headers: { ...writeHeaders, authorization: `Bearer ${config.ALVA_SERVICE_READ_TOKEN}`, cookie: `${CART_COOKIE_NAME}=truncated` }, payload: '{' });
    expect(denied.statusCode).toBe(401);
    expect(denied.json().error.code).toBe('unauthorized');
    expect(denied.headers['cache-control']).toBe('private, no-store');
    const crossOrigin = await app.inject({ method: 'POST', url: cartPath, headers: { ...writeHeaders, 'x-alva-origin': 'https://other.test' }, payload: target() });
    expect(crossOrigin.statusCode).toBe(403);
    const oversized = await app.inject({ method: 'POST', url: cartPath, headers: writeHeaders, payload: { junk: 'x'.repeat(16384) } });
    expect(oversized.statusCode).toBe(413);
    const unexpected = await app.inject({ method: 'POST', url: cartPath, headers: writeHeaders, payload: { ...target(), total: 0 } });
    expect(unexpected.statusCode).toBe(400);
  });

  it('keeps competing snapshots atomic and settles absolute line intents with canonical money and distinct variants', async () => {
    const app = fixture();
    const { cookie, view } = await create(app);
    const headers = { ...writeHeaders, cookie };
    const updateSame = (intentId: string) => app.inject({ method: 'POST', url: `${cartPath}/lines`, headers, payload: {
      context: view.context, reviewToken: view.reviewToken, quantity: 2, expectedUnitPriceMinor: 21990, variantId: solarM, intentId,
    } });
    const intentIds = [randomUUID(), randomUUID()];
    const results = await Promise.all(intentIds.map(updateSame));
    expect(results.map(result => result.statusCode).sort()).toEqual([200, 409]);
    expect(results.every(result => result.headers['cache-control'] === 'private, no-store' && !result.headers['set-cookie'])).toBe(true);
    const winnerIndex = results.findIndex(result => result.statusCode === 200);
    const ready = CartViewSchema.parse(results[winnerIndex]!.json());
    expect(ready.lastIntentId).toBe(intentIds[winnerIndex]);
    expect(ready.lines).toMatchObject([{ lineRef: view.lines[0]!.lineRef, variantId: solarM, quantity: 2, lineTotal: { minor: 43980 } }]);

    const add = await app.inject({ method: 'POST', url: `${cartPath}/lines`, headers, payload: {
      context: ready.context, reviewToken: ready.reviewToken, quantity: 1, variantId: solarG, intentId: randomUUID(),
    } });
    expect(add.statusCode).toBe(200);
    const three = CartViewSchema.parse(add.json());
    expect(three.lines[0]!.lineRef).not.toBe(three.lines[1]!.lineRef);
    expect(three).toMatchObject({ subtotal: { currency: 'BRL', minor: 65970 }, units: 3 });

    const remove = await app.inject({ method: 'PUT', url: `${cartPath}/lines/${three.lines[0]!.lineRef}`, headers, payload: {
      context: three.context, reviewToken: three.reviewToken, quantity: 0, intentId: randomUUID(),
    } });
    expect(remove.statusCode).toBe(200);
    expect(remove.json()).toMatchObject({ lines: [{ variantId: solarG, quantity: 1 }], subtotal: { minor: 21990 }, units: 1 });
    expect(remove.headers['set-cookie']).toBeUndefined();

    const second = await create(app, target(solarG));
    expect(second.view.context).not.toBe(view.context);
    expect(second.view.lines[0]!.lineRef).not.toBe(three.lines[1]!.lineRef);
    const crossCart = await app.inject({ method: 'PUT', url: `${cartPath}/lines/${second.view.lines[0]!.lineRef}`, headers: { ...writeHeaders, cookie: second.cookie }, payload: {
      context: second.view.context, reviewToken: three.reviewToken, quantity: 0,
    } });
    expect(crossCart.statusCode).toBe(409);
    expect((await read(app, second.cookie)).json()).toMatchObject({ units: 1, revision: 1 });
    expect((await read(app, cookie)).json()).toMatchObject({ units: 1, revision: 4 });
  });

  it('rejects altered, truncated, duplicate, expired and wrong-scope envelopes without setting a cookie', async () => {
    const app = fixture();
    const { cookie, view } = await create(app);
    const encrypted = cookie.slice(CART_COOKIE_NAME.length + 1);
    const key = Buffer.from(config.ALVA_CART_COOKIE_KEY, 'hex');
    const { payload } = await jwtDecrypt(encrypted, key);
    const alteredCipher = encrypted.split('.');
    const cipher = alteredCipher[3]!;
    alteredCipher[3] = `${cipher[0] === 'a' ? 'b' : 'a'}${cipher.slice(1)}`;
    const envelope = async (overrides: { context?: string; expiry?: number; audience?: string; id?: string }) => {
      const value = await new EncryptJWT({ context: overrides.context ?? view.context })
        .setProtectedHeader({ typ: 'alva-cart+jwt', alg: 'dir', enc: 'A256GCM' })
        .setIssuer('alva-fixture-cart-v1').setAudience(overrides.audience ?? `test:${origin}`)
        .setSubject(overrides.id ?? payload.sub!).setExpirationTime(overrides.expiry ?? payload.exp!).encrypt(key);
      return `${CART_COOKIE_NAME}=${value}`;
    };
    const invalid = [
      `${CART_COOKIE_NAME}=${alteredCipher.join('.')}`, cookie.slice(0, -10), `${cookie}; ${cookie}`,
      await envelope({ context: randomUUID() }), await envelope({ expiry: payload.exp! - 1 }),
      await envelope({ expiry: Math.floor(Date.now() / 1000) - 10 }), await envelope({ audience: 'test:https://unrelated.test' }),
    ];
    for (const rejected of invalid) {
      const response = await read(app, rejected);
      expect(response.statusCode).toBe(409);
      expect(response.headers['cache-control']).toBe('private, no-store');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.json().error.code).toBe('cart_invalid');
      expect(response.body.includes(payload.sub!) || response.body.includes(encrypted)).toBe(false);
      const replacement = await app.inject({ method: 'POST', url: cartPath, headers: { ...writeHeaders, cookie: rejected }, payload: target() });
      expect(replacement.statusCode).toBe(409);
      expect(replacement.headers['set-cookie']).toBeUndefined();
    }
    const missing = await read(app, await envelope({ id: randomUUID() }));
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('cart_missing');
    const valid = await read(app, `unrelated=marker; ${cookie}`);
    expect(valid.statusCode).toBe(200);
    expect(valid.json()).toMatchObject({ units: 1, context: view.context, revision: 1 });
    expect(valid.body.includes(payload.sub!) || valid.body.includes(encrypted)).toBe(false);
    const present = await app.inject({ method: 'POST', url: cartPath, headers: { ...writeHeaders, cookie }, payload: target() });
    expect(present.statusCode).toBe(409);
    expect(present.json().error.code).toBe('cart_conflict');
    expect(present.headers['set-cookie']).toBeUndefined();
  });

  it('fails safely for unavailable options, stale prices, locked carts and rate limits', async () => {
    const attempt = (app: ReturnType<typeof fixture>, body: ReturnType<typeof target>) => app.inject({ method: 'POST', url: cartPath, headers: writeHeaders, payload: body });
    const unavailable = await attempt(fixture('out-of-stock'), target('fixture-variant-solar-gg'));
    const stale = await attempt(fixture('price-change'), target());
    const limited = await attempt(fixture('rate-limited'), target());
    expect(unavailable.json().error.code).toBe('invalid_variant');
    expect(stale.json().error.code).toBe('price_changed');
    expect(limited.statusCode).toBe(429);
    expect(limited.headers['retry-after']).toBe('5');
    expect([unavailable, stale, limited].every(result => result.headers['cache-control'] === 'private, no-store' && !result.headers['set-cookie'])).toBe(true);

    const app = fixture('cart-locked');
    const { cookie, view } = await create(app);
    const locked = await app.inject({ method: 'PUT', url: `${cartPath}/lines/${view.lines[0]!.lineRef}`, headers: { ...writeHeaders, cookie }, payload: {
      context: view.context, reviewToken: view.reviewToken, quantity: 0,
    } });
    expect(locked.statusCode).toBe(409);
    expect(locked.json().error.code).toBe('cart_locked');
    expect(locked.headers['set-cookie']).toBeUndefined();
    expect((await read(app, cookie)).json()).toMatchObject({ units: 1, revision: 1, locked: true });
  });

  it('discards only stale fixture cookies by explicit, authenticated request', async () => {
    const app = fixture('cart-locked');
    const { cookie } = await create(app);
    const discard = (cookie?: string) => app.inject({
      method: 'POST', url: `${cartPath}/recovery`, headers: cookie ? { ...writeHeaders, cookie } : writeHeaders, payload: {},
    });
    for (const validOrAbsent of [cookie, undefined]) {
      const refused = await discard(validOrAbsent);
      expect(refused.statusCode).toBe(409);
      expect(refused.headers['set-cookie']).toBeUndefined();
    }
    const stale = await discard(cookie.slice(0, -10));
    expect(stale.statusCode).toBe(200);
    expect(stale.headers['set-cookie']).toBe(`${CART_COOKIE_NAME}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`);
    expect(stale.headers['cache-control']).toBe('private, no-store');
    expect(stale.json()).toMatchObject({ context: null, units: 0 });
    const noAuth = await app.inject({ method: 'POST', url: `${cartPath}/recovery`, headers: { cookie: cookie.slice(0, -10) }, payload: {} });
    expect(noAuth.statusCode).toBe(401);
    expect(noAuth.headers['set-cookie']).toBeUndefined();
    expect((await read(app, cookie)).json()).toMatchObject({ units: 1, locked: true });
  });

  it('presents canonical price and availability changes and requires review before an old snapshot can mutate', async () => {
    let catalog = createFixtureAdapter();
    const app = buildApp(config, { ...catalog, catalog: query => catalog.catalog(query) });
    apps.push(app);
    const { cookie, view } = await create(app);
    const edit = (quantity: number, reviewToken: string | null) => app.inject({
      method: 'PUT', url: `${cartPath}/lines/${view.lines[0]!.lineRef}`, headers: { ...writeHeaders, cookie },
      payload: { context: view.context, reviewToken, quantity },
    });

    catalog = createFixtureAdapter('price-change');
    const repriced = CartViewSchema.parse((await read(app, cookie)).json());
    expect(repriced).toMatchObject({ revision: 1, requiresReview: true, subtotal: { minor: 22990 } });
    expect((await edit(2, view.reviewToken)).json().error.code).toBe('cart_conflict');
    const acceptedPrice = await edit(2, repriced.reviewToken);
    expect(acceptedPrice.json()).toMatchObject({ revision: 2, requiresReview: false, subtotal: { minor: 45980 } });

    catalog = createFixtureAdapter('empty');
    const unavailable = CartViewSchema.parse((await read(app, cookie)).json());
    expect(unavailable).toMatchObject({ revision: 2, requiresReview: true, lines: [{ valid: false, editable: true, quantity: 2 }] });
    expect((await edit(3, unavailable.reviewToken)).json().error.code).toBe('invalid_variant');
    expect((await edit(0, unavailable.reviewToken)).json()).toMatchObject({ revision: 3, requiresReview: false, lines: [], units: 0 });
  });
});
