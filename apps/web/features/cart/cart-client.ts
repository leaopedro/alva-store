import { CartViewV2Schema, CheckoutHandoffSchema, ErrorResponseSchema, type ApiError, type CartViewV2, type Product } from '@alva/contracts';
import { CART_STATE_KEY, readCartState, writeCartState, type CartIntent, type CartState } from './cart-storage';

const LOCK_NAME = 'alva-cart';
const REQUEST_TIMEOUT = 15_000;
type Issue = ApiError['error']['code'] | 'browser' | 'storage' | 'storage_lost' | 'cookie_lost' | 'rate_limited' | 'unconfirmed';
type CartResponse = { ok: true; cart: CartViewV2 } | { ok: false; issue: Issue; rejected: boolean; retryAt?: number };
type Variant = Product['variants'][number];
type Edit = { kind: 'add'; variant: Variant } | { kind: 'quantity'; view: CartViewV2; lineRef: string; quantity: number };

export type BagSnapshot = {
  cart: CartViewV2 | null;
  loading: boolean;
  working: boolean;
  issue?: Issue;
  pending: boolean;
  pendingIntentId?: string;
  canRetryWrite: boolean;
  coolingDown: boolean;
};
const initialSnapshot: BagSnapshot = { cart: null, loading: true, working: false, pending: false, canRetryWrite: false, coolingDown: false };

async function requestCart(path = '/api/cart', method = 'GET', body?: object): Promise<CartResponse> {
  try {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      headers: { 'X-Alva-Cart-Version': 'v2', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 429) {
      const header = response.headers.get('Retry-After');
      const seconds = header && /^\d{1,4}$/.test(header) && Number(header) <= 3600 ? Number(header) : 2;
      return { ok: false, issue: 'rate_limited', rejected: true, retryAt: Date.now() + seconds * 1000 };
    }
    const payload: unknown = await response.json();
    if (response.status === 200) {
      const parsed = CartViewV2Schema.safeParse(payload);
      if (parsed.success) return { ok: true, cart: parsed.data };
    }
    const parsed = ErrorResponseSchema.safeParse(payload);
    if (parsed.success && [400, 403, 404, 409, 413].includes(response.status)) {
      return { ok: false, issue: parsed.data.error.code, rejected: true };
    }
  } catch {
    // A timeout or malformed response may follow a successfully committed write.
  }
  return { ok: false, issue: 'unavailable', rejected: false };
}

function sendIntent(intent: CartIntent, reviewToken: string | null) {
  const body = { context: intent.context, quantity: intent.quantity, intentId: intent.id };
  if (intent.kind === 'quantity') {
    return requestCart(`/api/cart/lines/${encodeURIComponent(intent.lineRef)}`, 'PUT', { ...body, reviewToken });
  }
  const addBody = { ...body, variantId: intent.variantId, expectedUnitPriceMinor: intent.expectedUnitPriceMinor };
  return intent.kind === 'create'
    ? requestCart('/api/cart', 'POST', addBody)
    : requestCart('/api/cart/lines', 'POST', { ...addBody, reviewToken });
}

function confirmsIntent(cart: CartViewV2, intent: CartIntent) {
  if (cart.context !== intent.context || cart.revision !== intent.revision + 1 || cart.lastIntentId !== intent.id) return false;
  if (intent.kind === 'quantity') {
    const target = cart.lines.find(line => line.lineRef === intent.lineRef);
    return intent.quantity === 0
      ? target === undefined
      : target?.quantity === intent.quantity && target.cost.amountPerQuantity.minor === intent.expectedUnitPriceMinor
        && (target.valid || intent.quantity < intent.previousQuantity);
  }
  const [line, duplicate] = cart.lines.filter(line => line.variantId === intent.variantId);
  return Boolean(line?.valid && !duplicate && line.quantity === intent.quantity && line.cost.amountPerQuantity.minor === intent.expectedUnitPriceMinor);
}

function canReplay(cart: CartViewV2, intent: CartIntent) {
  if (cart.locked) return false;
  if (intent.kind === 'create') return intent.rejected === true && cart.context === null;
  if (cart.context !== intent.context || cart.revision !== intent.revision || !cart.reviewToken) return false;
  if (intent.kind === 'quantity') {
    const line = cart.lines.find(item => item.lineRef === intent.lineRef);
    return Boolean((intent.quantity === 0 ? line?.canRemove : line?.canUpdateQuantity) && line?.quantity === intent.previousQuantity && (
      intent.quantity === 0 || (line.cost.amountPerQuantity.minor === intent.expectedUnitPriceMinor && (
        intent.quantity < intent.previousQuantity || (line.valid && !cart.requiresReview)
      ))
    ));
  }
  if (cart.requiresReview) return false;
  const [line, duplicate] = cart.lines.filter(line => line.variantId === intent.variantId);
  return !line || (!duplicate && line.canUpdateQuantity && line.valid && line.cost.amountPerQuantity.minor === intent.expectedUnitPriceMinor);
}

/** One instance per storefront shell. Web Locks coordinate instances in different tabs. */
export class CartClient {
  private snapshot = initialSnapshot;
  private readonly listeners = new Set<() => void>();
  private lastState: CartState | null = null;
  private requestGeneration = 0;
  private active = false;
  private retryAt = 0;
  private retryTimer?: ReturnType<typeof setTimeout>;

  getSnapshot = () => this.snapshot;
  getServerSnapshot = () => initialSnapshot;
  subscribe = (change: () => void) => {
    this.listeners.add(change);
    return () => { this.listeners.delete(change); };
  };

  connect() {
    this.active = true;
    const refresh = () => { void this.refresh(); };
    const resume = () => { if (document.visibilityState === 'visible') refresh(); };
    const storage = (event: StorageEvent) => {
      if (event.key === CART_STATE_KEY || event.key === null) refresh();
    };
    window.addEventListener('storage', storage);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', resume);
    refresh();
    return () => {
      this.active = false;
      this.requestGeneration++;
      clearTimeout(this.retryTimer);
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', resume);
    };
  }

  private update(change: Partial<BagSnapshot>) {
    this.snapshot = { ...this.snapshot, ...change };
    this.listeners.forEach(listener => listener());
  }

  private state() {
    const state = readCartState();
    if (!state && this.lastState?.intent) throw new Error('Pending cart state was removed.');
    if (state) this.lastState = state;
    return state;
  }

  private save(context: string | null, intent?: CartIntent) {
    this.lastState = writeCartState(context, intent);
    return this.lastState;
  }

  private coolDown(until: number) {
    this.retryAt = until;
    clearTimeout(this.retryTimer);
    const remaining = until - Date.now();
    this.update({ coolingDown: remaining > 0 });
    if (remaining > 0) this.retryTimer = setTimeout(() => this.update({ coolingDown: false }), remaining);
  }

  private async confirmReceipt(marker: CartState, isCurrent: () => boolean = () => this.active) {
    const intent = marker.intent;
    if (!intent) return false;

    // An earlier response can carry this exact receipt while the active
    // browser cookie already points elsewhere. Verify it under the same lock.
    const current = await requestCart();
    if (!isCurrent()) return false;
    const state = this.state();
    if (state?.generation !== marker.generation || state.intent?.id !== intent.id
      || !current.ok || !confirmsIntent(current.cart, intent)) {
      if (!current.ok && current.retryAt) this.coolDown(current.retryAt);
      this.update({ loading: false, pending: true, pendingIntentId: intent.id, canRetryWrite: false, issue: 'unconfirmed' });
      return false;
    }
    const { cart } = current;
    this.save(cart.context);
    this.update({ cart, loading: false, pending: false, pendingIntentId: undefined, canRetryWrite: false, issue: cart.locked ? 'cart_locked' : undefined });
    return true;
  }

  private async handleRead(result: CartResponse, state: CartState | null, isCurrent?: () => boolean) {
    const intent = state?.intent;
    if (!result.ok) {
      if (result.retryAt) this.coolDown(result.retryAt);
      const rejectedSessionLost = Boolean(intent?.rejected && state && canDiscardSession(result.issue));
      if (rejectedSessionLost) this.save(state!.context);
      const issue = !state && canDiscardSession(result.issue) ? 'storage_lost' : result.issue;
      this.update({
        loading: false,
        pending: Boolean(intent) && !rejectedSessionLost,
        pendingIntentId: intent && !rejectedSessionLost ? intent.id : undefined,
        canRetryWrite: false,
        issue: intent && !rejectedSessionLost ? intent.rejected ? 'rate_limited' : 'unconfirmed' : issue,
      });
      return;
    }
    const { cart } = result;
    if (intent) {
      if (confirmsIntent(cart, intent)) {
        await this.confirmReceipt(state, isCurrent);
      } else {
        if (intent.retryAt && intent.retryAt > Date.now()) this.coolDown(intent.retryAt);
        this.update({
          cart: cart.context === state.context ? cart : this.snapshot.cart,
          issue: cart.context === state.context && cart.locked ? 'cart_locked' : intent.rejected ? 'rate_limited' : 'unconfirmed',
          loading: false,
          pending: true,
          pendingIntentId: intent.id,
          canRetryWrite: canReplay(cart, intent),
        });
      }
      return;
    }
    const knownContext = state ? state.context : this.lastState?.context;
    if (knownContext && cart.context === null) {
      this.update({ loading: false, pending: false, pendingIntentId: undefined, canRetryWrite: false, issue: 'cookie_lost' });
      return;
    }
    if (!state && cart.context) {
      // Private contents can be read, but losing the browser marker prevents
      // proving whether an earlier write is still outstanding.
      this.update({ cart, loading: false, issue: 'storage_lost' });
      return;
    }
    const changedCart = Boolean(knownContext && cart.context !== knownContext);
    if (!state || cart.context !== state.context) this.save(cart.context);
    this.update({ cart, loading: false, pending: false, canRetryWrite: false, issue: cart.locked ? 'cart_locked' : changedCart ? 'cart_conflict' : undefined });
  }

  async refresh() {
    if (!this.active || this.snapshot.working || Date.now() < this.retryAt) return;
    const requestGeneration = ++this.requestGeneration;
    const isCurrent = () => requestGeneration === this.requestGeneration && this.active;
    let state: CartState | null;
    const locks = navigator.locks;
    try {
      state = this.state();
    } catch {
      const result = await requestCart();
      if (isCurrent()) {
        const pending = this.lastState?.intent;
        const cart = result.ok && (!pending || result.cart.context === pending.context) ? result.cart : this.snapshot.cart;
        this.update({ cart, loading: false, issue: 'storage', canRetryWrite: false });
      }
      return;
    }
    const intent = state?.intent;
    if (intent?.retryAt && intent.retryAt > Date.now()) {
      this.coolDown(intent.retryAt);
      this.update({ loading: false, pending: true, pendingIntentId: intent.id, canRetryWrite: false, issue: intent.rejected ? 'rate_limited' : 'unconfirmed' });
      return;
    }
    const result = await requestCart();
    if (!isCurrent()) return;
    if (!locks) {
      this.update({ cart: result.ok ? result.cart : this.snapshot.cart, loading: false, issue: 'browser' });
      return;
    }
    let displaced = false;
    try {
      await locks.request(LOCK_NAME, async () => {
        if (!isCurrent()) return;
        const current = this.state();
        if (state?.generation !== current?.generation) {
          displaced = true;
          return;
        }
        await this.handleRead(result, current, isCurrent);
      });
    } catch {
      if (isCurrent()) {
        this.update({ loading: false, issue: 'storage', canRetryWrite: false });
      }
    }
    if (displaced) void this.refresh();
  }

  add(variant: Variant) {
    return this.mutate({ kind: 'add', variant });
  }

  setQuantity(view: CartViewV2, lineRef: string, quantity: number) {
    return this.mutate({ kind: 'quantity', view, lineRef, quantity });
  }

  async checkout() {
    return this.withLock(async () => {
      const state = this.state();
      if (state?.intent) {
        this.update({ pending: true, pendingIntentId: state.intent.id, issue: 'unconfirmed' });
        return false;
      }
      const read = await requestCart();
      if (this.state()?.generation !== state?.generation) {
        this.update({ issue: 'cart_conflict' });
        return false;
      }
      await this.handleRead(read, state);
      if (!read.ok || read.cart.context === null || !read.cart.lines.length || read.cart.requiresReview || read.cart.lines.some(line => !line.valid)) {
        this.update({ issue: read.ok ? 'cart_locked' : read.issue });
        return false;
      }
      try {
        const response = await fetch('/api/checkout', {
          method: 'POST', credentials: 'same-origin', cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT),
          headers: { 'Content-Type': 'application/json', 'X-Alva-Cart-Version': 'v2' },
          body: JSON.stringify({ reviewToken: read.cart.reviewToken }),
        });
        const payload: unknown = await response.json();
        if (response.status === 200) {
          const handoff = CheckoutHandoffSchema.safeParse(payload);
          if (handoff.success) {
            window.location.assign(handoff.data.checkoutUrl);
            return true;
          }
        }
        const error = ErrorResponseSchema.safeParse(payload);
        this.update({ issue: error.success ? error.data.error.code : 'unavailable' });
      } catch {
        this.update({ issue: 'unavailable' });
      }
      return false;
    });
  }

  private async withLock(task: () => Promise<boolean>) {
    if (!this.active || this.snapshot.working || this.snapshot.loading || Date.now() < this.retryAt) return false;
    const locks = navigator.locks;
    if (!locks) {
      this.update({ issue: 'browser' });
      return false;
    }
    this.requestGeneration++;
    this.update({ working: true });
    try {
      return await locks.request(LOCK_NAME, () => this.active ? task() : false);
    } catch {
      this.update({ issue: 'storage', canRetryWrite: false });
      return false;
    } finally {
      this.update({ working: false });
    }
  }

  private async mutate(edit: Edit) {
    return this.withLock(async () => {
      const state = this.state();
      if (state?.intent) {
        this.update({ issue: 'unconfirmed', pending: true, pendingIntentId: state.intent.id });
        return false;
      }
      const read = await requestCart();
      if (this.state()?.generation !== state?.generation) {
        this.update({ issue: 'cart_conflict' });
        return false;
      }
      await this.handleRead(read, state);
      if (!read.ok || this.snapshot.issue) return false;

      const { cart } = read;
      const base = { id: crypto.randomUUID(), context: cart.context ?? crypto.randomUUID(), revision: cart.revision };
      if (edit.kind === 'quantity') {
        const line = cart.lines.find(item => item.lineRef === edit.lineRef);
        const sameSnapshot = edit.view.context === cart.context && edit.view.revision === cart.revision;
        const permission = edit.quantity === 0 ? line?.canRemove : line?.canUpdateQuantity;
        if (!cart.context || !sameSnapshot || !line || !permission || !edit.view.reviewToken) {
          this.update({ issue: 'cart_conflict' });
          return false;
        }
        if (!Number.isSafeInteger(edit.quantity) || edit.quantity < 0 || edit.quantity > 999) {
          this.update({ issue: 'quantity_limit' });
          return false;
        }
        if (!line.valid && edit.quantity >= line.quantity) {
          this.update({ issue: 'invalid_variant' });
          return false;
        }
        return this.commit(cart.context, {
          ...base,
          kind: 'quantity',
          lineRef: edit.lineRef,
          quantity: edit.quantity,
          previousQuantity: line.quantity,
          expectedUnitPriceMinor: line.cost.amountPerQuantity.minor,
        }, edit.view.reviewToken);
      }

      const lines = cart.lines.filter(line => line.variantId === edit.variant.id);
      const current = lines[0];
      if (lines.length > 1 || current?.canUpdateQuantity === false) {
        this.update({ issue: 'cart_conflict' });
        return false;
      }
      if (edit.variant.availability !== 'available' || current?.valid === false) {
        this.update({ issue: 'invalid_variant' });
        return false;
      }
      const quantity = (current?.quantity ?? 0) + 1;
      if (quantity > 999) {
        this.update({ issue: 'quantity_limit' });
        return false;
      }
      const price = edit.variant.price.minor;
      if (current && current.cost.amountPerQuantity.minor !== price) {
        this.update({ issue: 'price_changed' });
        return false;
      }
      return this.commit(cart.context, {
        ...base, kind: cart.context ? 'add' : 'create', variantId: edit.variant.id, quantity, expectedUnitPriceMinor: price,
      }, cart.reviewToken);
    });
  }

  private async commit(context: string | null, intent: CartIntent, reviewToken: string | null, previouslyUncertain = false) {
    const sent = { ...intent, rejected: false, retryAt: undefined };
    const marker = this.save(context, sent);
    this.update({ pending: true, pendingIntentId: sent.id, canRetryWrite: false, issue: undefined });
    const result = await sendIntent(sent, reviewToken);
    if (this.state()?.generation !== marker.generation) {
      this.update({ issue: 'unconfirmed' });
      return false;
    }

    if (result.ok && confirmsIntent(result.cart, sent)) {
      return this.confirmReceipt(marker);
    } else if (!result.ok && result.retryAt) {
      this.save(context, { ...sent, retryAt: result.retryAt, rejected: !previouslyUncertain });
      this.coolDown(result.retryAt);
      this.update({ issue: previouslyUncertain ? 'unconfirmed' : 'rate_limited' });
      return false;
    } else if (!result.ok && result.rejected && !previouslyUncertain) {
      this.save(context);
      this.update({ issue: result.issue, pending: false, pendingIntentId: undefined });
      return false;
    }
    this.update({ issue: 'unconfirmed' });
    return false;
  }

  async retryWrite(expectedIntentId?: string) {
    let refreshAfterLock = false;
    const retried = await this.withLock(async () => {
      const state = this.state();
      const intent = state?.intent;
      if (!intent || intent.id !== expectedIntentId) {
        refreshAfterLock = true;
        if (intent) this.update({ pending: true, pendingIntentId: intent.id, canRetryWrite: false, issue: intent.rejected ? 'rate_limited' : 'unconfirmed' });
        return false;
      }
      if (intent.retryAt && Date.now() < intent.retryAt) {
        this.coolDown(intent.retryAt);
        return false;
      }
      const result = await requestCart();
      if (this.state()?.generation !== state.generation) {
        this.update({ issue: 'unconfirmed' });
        return false;
      }
      await this.handleRead(result, state);
      if (!result.ok || confirmsIntent(result.cart, intent) || !canReplay(result.cart, intent)) return false;
      return this.commit(state.context, intent, result.cart.reviewToken, !intent.rejected);
    });
    if (refreshAfterLock) void this.refresh();
    return retried;
  }

  async abandonRejectedWrite(expectedIntentId?: string) {
    let refreshAfterLock = false;
    const abandoned = await this.withLock(async () => {
      const state = this.state();
      if (!state?.intent?.rejected || state.intent.id !== expectedIntentId) {
        refreshAfterLock = !state?.intent || state.intent.id !== expectedIntentId;
        if (state?.intent) this.update({ pending: true, pendingIntentId: state.intent.id, canRetryWrite: false, issue: state.intent.rejected ? 'rate_limited' : 'unconfirmed' });
        return false;
      }
      if (state.intent.retryAt && Date.now() < state.intent.retryAt) {
        this.coolDown(state.intent.retryAt);
        this.update({ loading: false, pending: true, canRetryWrite: false, issue: 'rate_limited' });
        return false;
      }
      const marker = this.save(state.context);
      this.update({ pending: false, pendingIntentId: undefined, canRetryWrite: false, issue: undefined });
      const result = await requestCart();
      if (this.state()?.generation !== marker.generation) return false;
      await this.handleRead(result, marker);
      return true;
    });
    if (refreshAfterLock) void this.refresh();
    return abandoned;
  }

  async acknowledgeLoss() {
    return this.withLock(async () => {
      if (this.snapshot.issue !== 'cookie_lost') return false;
      const state = this.state();
      if (state?.intent) return false;
      const result = await requestCart();
      if (this.state()?.generation !== state?.generation) return false;
      if (result.ok && result.cart.context === null) {
        this.save(null);
        this.update({ cart: result.cart, issue: undefined });
        return true;
      }
      await this.handleRead(result, state);
      return false;
    });
  }

  async discardSession() {
    return this.withLock(async () => {
      if (!canDiscardSession(this.snapshot.issue)) return false;
      const state = this.state();
      if (!state || state.intent) return false;
      const sameGeneration = () => this.active && this.state()?.generation === state.generation;

      const existing = await requestCart();
      if (!sameGeneration()) return false;
      if (existing.ok || !canDiscardSession(existing.issue)) {
        await this.handleRead(existing, state);
        return false;
      }

      const discarded = await requestCart('/api/cart/recovery', 'POST', {});
      if (!sameGeneration()) return false;
      if (!discarded.ok || discarded.cart.context !== null) {
        await this.handleRead(discarded, state);
        return false;
      }

      const current = await requestCart();
      if (!sameGeneration()) return false;
      if (current.ok && current.cart.context === null) {
        this.save(null);
        this.update({ cart: current.cart, issue: undefined });
        return true;
      }
      await this.handleRead(current, state);
      return false;
    });
  }
}

export function canDiscardSession(issue: BagSnapshot['issue']) {
  return issue === 'cart_invalid' || issue === 'cart_missing';
}
