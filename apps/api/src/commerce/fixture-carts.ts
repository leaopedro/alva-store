import { randomUUID } from 'node:crypto';
import { CartViewSchema, CartViewV2Schema, type AddCartLine, type ApiError, type CartView, type CartViewV2, type CreateCart, type Product, type SetCartQuantity } from '@alva/contracts';
import type { ApiConfig } from '../config.js';
import type { CommerceAdapter } from './adapter.js';
import { cartIdentity, type CartIdentity } from './cart-identity.js';

type CartLine = CartView['lines'][number];
type StoredCart = CartIdentity & { revision: number; lastIntentId: string | null; lines: CartLine[] };
type FixtureVariant = { product: Product; variant: Product['variants'][number] };
type VariantIndex = Map<string, FixtureVariant>;
const MAX_CARTS = 1024;

const cartErrors = {
  cart_invalid: 'Não foi possível recuperar esta sacola neste navegador.',
  cart_missing: 'A sacola não está mais disponível nesta sessão.',
  cart_conflict: 'A sacola mudou. Confira os itens antes de tentar novamente.',
  cart_locked: 'As alterações desta sacola estão bloqueadas. Confira a sacola antes de continuar.',
  invalid_variant: 'Esta opção não está disponível para adicionar à sacola.',
  price_changed: 'O preço mudou. Confira o valor atualizado antes de adicionar.',
  quantity_limit: 'A quantidade ou o valor excede o limite da sacola.',
} satisfies Partial<Record<ApiError['error']['code'], string>>;

export class FixtureCartError extends Error {
  readonly statusCode: 404 | 409;
  constructor(readonly code: keyof typeof cartErrors) {
    super(cartErrors[code]);
    this.statusCode = code === 'cart_missing' ? 404 : 409;
  }
}

function money(minor: bigint) {
  if (minor < 0n || minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new FixtureCartError('quantity_limit');
  return { minor: Number(minor), currency: 'BRL' } as const;
}

const emptyCart: CartView = {
  context: null, revision: 0, lastIntentId: null, lines: [], subtotal: money(0n), units: 0, requiresReview: false, reviewToken: null,
};
const emptyCartV2: CartViewV2 = {
  context: null, revision: 0, lastIntentId: null, lines: [],
  cost: { checkoutChargeAmount: money(0n), subtotalAmount: { amount: money(0n), estimated: false }, totalAmount: { amount: money(0n), estimated: false } },
  discountApplications: [], discountCodes: [], appliedGiftCards: [],
  units: 0, requiresReview: false, reviewToken: null,
};

function lineFor(item: FixtureVariant, quantity: number, lineRef: string): CartLine {
  const { product, variant } = item;
  return {
    lineRef, editable: true, productId: product.id, variantId: variant.id, name: product.name,
    optionsLabel: variant.options.map(option => option.value).join(' · ') || 'Único', image: product.images[0],
    quantity, unitPrice: variant.price, lineTotal: money(BigInt(variant.price.minor) * BigInt(quantity)),
    valid: variant.availability === 'available',
  };
}

function updatedLine(line: CartLine, item: FixtureVariant | undefined, quantity: number): CartLine {
  if (!item) return { ...line, quantity, lineTotal: money(BigInt(line.unitPrice.minor) * BigInt(quantity)), valid: false };
  return { ...lineFor(item, quantity, line.lineRef), editable: line.editable, editRestriction: line.editRestriction };
}

function snapshot(cart: StoredCart, variants: VariantIndex) {
  const lines = cart.lines.map(line => updatedLine(line, variants.get(line.variantId), line.quantity));
  const requiresReview = lines.some((line, index) => !line.valid || line.unitPrice.minor !== cart.lines[index]!.unitPrice.minor);
  return {
    revision: cart.revision, lines, requiresReview,
    subtotal: money(lines.reduce((total, line) => total + BigInt(line.lineTotal.minor), 0n)),
    units: lines.reduce((total, line) => total + line.quantity, 0),
  };
}

function addLine(variants: VariantIndex, target: CreateCart, previous: CartLine[]) {
  const item = variants.get(target.variantId);
  if (!item || item.variant.availability !== 'available') throw new FixtureCartError('invalid_variant');
  if (target.expectedUnitPriceMinor !== undefined && target.expectedUnitPriceMinor !== item.variant.price.minor) throw new FixtureCartError('price_changed');
  const matches = previous.filter(line => line.variantId === target.variantId);
  const existing = matches[0];
  if (matches.length > 1 || existing?.editable === false) throw new FixtureCartError('cart_conflict');
  return existing
    ? previous.map(current => current === existing ? updatedLine(existing, item, target.quantity) : current)
    : [...previous, lineFor(item, target.quantity, randomUUID())];
}

export function createFixtureCarts(config: ApiConfig, commerce: CommerceAdapter) {
  const identity = cartIdentity(config);
  // Process-local fixture data. Its lifetime cannot exceed the cookie lifetime.
  const carts = new Map<string, StoredCart>();

  async function catalogVariants(): Promise<VariantIndex> {
    const { products } = await commerce.catalog({ categoria: 'tudo', q: '', ordem: 'destaques' });
    const index: VariantIndex = new Map();
    for (const product of products) {
      for (const variant of product.variants) {
        if (index.has(variant.id)) throw new Error('Ambiguous fixture variant.');
        index.set(variant.id, { product, variant });
      }
    }
    return index;
  }

  async function readIdentity(cookie?: string) {
    const decoded = await identity.read(cookie);
    if (decoded === 'invalid') throw new FixtureCartError('cart_invalid');
    return decoded;
  }

  function findCart(credential: CartIdentity | null) {
    if (!credential) throw new FixtureCartError('cart_missing');
    const cart = carts.get(credential.id);
    if (!cart) throw new FixtureCartError('cart_missing');
    if (credential.context !== cart.context || credential.expiresAt !== cart.expiresAt || cart.expiresAt * 1000 <= Date.now()) throw new FixtureCartError('cart_invalid');
    return cart;
  }

  function view(cart: StoredCart, variants: VariantIndex, cartVersion: 'v1' | 'v2' = 'v1') {
    const current = snapshot(cart, variants);
    if (cartVersion === 'v1') return CartViewSchema.parse({
      context: cart.context, lastIntentId: cart.lastIntentId, ...current,
      locked: commerce.fixtureCartLocked, reviewToken: identity.review(cart, current),
    });
    const v2Snapshot = {
      revision: current.revision,
      lastIntentId: cart.lastIntentId,
      lines: current.lines.map(line => ({
        lineRef: line.lineRef, canUpdateQuantity: line.editable, canRemove: line.editable,
        editRestriction: line.editRestriction, variantId: line.variantId, productId: line.productId,
        name: line.name, optionsLabel: line.optionsLabel, image: line.image, quantity: line.quantity,
        cost: { amountPerQuantity: line.unitPrice, subtotalAmount: line.lineTotal, totalAmount: line.lineTotal },
        discountAllocations: [], valid: line.valid,
      })),
      cost: {
        checkoutChargeAmount: current.subtotal,
        subtotalAmount: { amount: current.subtotal, estimated: false },
        totalAmount: { amount: current.subtotal, estimated: false },
      },
      discountApplications: [], discountCodes: [], appliedGiftCards: [],
      units: current.units, requiresReview: current.requiresReview,
    };
    return CartViewV2Schema.parse({
      context: cart.context, ...v2Snapshot,
      locked: commerce.fixtureCartLocked, reviewToken: identity.review(cart, v2Snapshot, 'v2'),
    });
  }

  async function update(cookie: string | undefined, target: AddCartLine | SetCartQuantity, change: (cart: StoredCart, variants: VariantIndex) => CartLine[], cartVersion: 'v1' | 'v2' = 'v1') {
    const credential = await readIdentity(cookie);
    findCart(credential);
    if (credential?.context !== target.context) throw new FixtureCartError('cart_conflict');
    if (commerce.fixtureCartLocked) throw new FixtureCartError('cart_locked');
    const variants = await catalogVariants();
    // All asynchronous work has finished. Compare the latest snapshot and
    // publish its replacement in one turn, so a late retry cannot overwrite it.
    const cart = findCart(credential);
    const reviewView = cartVersion === 'v1' ? snapshot(cart, variants) : (() => {
      const current = snapshot(cart, variants);
      return {
        revision: current.revision,
        lastIntentId: cart.lastIntentId,
        lines: current.lines.map(line => ({
          lineRef: line.lineRef, canUpdateQuantity: line.editable, canRemove: line.editable,
          editRestriction: line.editRestriction, variantId: line.variantId, productId: line.productId,
          name: line.name, optionsLabel: line.optionsLabel, image: line.image, quantity: line.quantity,
          cost: { amountPerQuantity: line.unitPrice, subtotalAmount: line.lineTotal, totalAmount: line.lineTotal },
          discountAllocations: [], valid: line.valid,
        })),
        cost: {
          checkoutChargeAmount: current.subtotal,
          subtotalAmount: { amount: current.subtotal, estimated: false },
          totalAmount: { amount: current.subtotal, estimated: false },
        },
        discountApplications: [], discountCodes: [], appliedGiftCards: [],
        units: current.units, requiresReview: current.requiresReview,
      };
    })();
    if (!identity.matchesReview(target.reviewToken, cart, reviewView, cartVersion)) throw new FixtureCartError('cart_conflict');
    const next = { ...cart, revision: cart.revision + 1, lastIntentId: target.intentId ?? null, lines: change(cart, variants) };
    const result = view(next, variants, cartVersion);
    carts.set(next.id, next);
    return result;
  }

  return {
    async read(cookie?: string, cartVersion: 'v1' | 'v2' = 'v1') {
      const credential = await readIdentity(cookie);
      if (!credential) return cartVersion === 'v1' ? emptyCart : emptyCartV2;
      findCart(credential);
      const variants = await catalogVariants();
      return view(findCart(credential), variants, cartVersion);
    },
    async create(cookie: string | undefined, target: CreateCart, cartVersion: 'v1' | 'v2' = 'v1') {
      const existing = await readIdentity(cookie);
      if (existing) {
        findCart(existing);
        throw new FixtureCartError('cart_conflict');
      }
      const variants = await catalogVariants();
      const cart = {
        id: randomUUID(), context: target.context, expiresAt: identity.expiry(),
        revision: 1, lastIntentId: target.intentId ?? null, lines: addLine(variants, target, []),
      };
      const result = view(cart, variants, cartVersion);
      const setCookie = await identity.issue(cart);
      if (carts.size >= MAX_CARTS) {
        for (const [id, stored] of carts) if (stored.expiresAt * 1000 <= Date.now()) carts.delete(id);
        if (carts.size >= MAX_CARTS) throw new Error('Fixture cart capacity reached.');
      }
      carts.set(cart.id, cart);
      return { result, setCookie };
    },
    async discardStaleSession(cookie?: string, cartVersion: 'v1' | 'v2' = 'v1') {
      const empty = cartVersion === 'v1' ? emptyCart : emptyCartV2;
      const credential = await identity.read(cookie);
      if (credential === null) throw new FixtureCartError('cart_conflict');
      if (credential !== 'invalid') {
        // Expire only a definitively stale fixture session. An active cart
        // (including a locked cart) must remain attached to its browser.
        try {
          findCart(credential);
        } catch (error) {
          if (!(error instanceof FixtureCartError)) throw error;
          return { result: empty, setCookie: identity.expire() };
        }
        throw new FixtureCartError('cart_conflict');
      }
      return { result: empty, setCookie: identity.expire() };
    },
    add(cookie: string | undefined, target: AddCartLine, cartVersion: 'v1' | 'v2' = 'v1') {
      return update(cookie, target, (cart, variants) => addLine(variants, target, cart.lines), cartVersion);
    },
    setQuantity(cookie: string | undefined, lineRef: string, target: SetCartQuantity, cartVersion: 'v1' | 'v2' = 'v1') {
      return update(cookie, target, (cart, variants) => {
        const line = cart.lines.find(current => current.lineRef === lineRef);
        if (!line || !line.editable) throw new FixtureCartError('cart_conflict');
        if (target.quantity === 0) return cart.lines.filter(current => current !== line);
        const item = variants.get(line.variantId);
        if (target.quantity > line.quantity && item?.variant.availability !== 'available') throw new FixtureCartError('invalid_variant');
        return cart.lines.map(current => current === line ? updatedLine(line, item, target.quantity) : current);
      }, cartVersion);
    },
  };
}
