import { CartViewSchema, CheckoutHandoffSchema, ErrorResponseSchema, type ApiError, type CartView, type Product } from '@alva/contracts';
import { CART_STATE_KEY, readCartState, writeCartState, type CartIntent, type CartState } from './cart-storage';

const LOCK_NAME = 'alva-cart';
const REQUEST_TIMEOUT = 15_000;
type Issue = ApiError['error']['code'] | 'browser' | 'storage' | 'storage_lost' | 'cookie_lost' | 'rate_limited' | 'unconfirmed';
type CartResponse = { ok: true; cart: CartView } | { ok: false; issue: Issue; rejected: boolean; retryAt?: number };
type Variant = Product['variants'][number];
type Edit = { kind: 'add'; variant: Variant } | { kind: 'quantity'; view: CartView; lineRef: string; quantity: number };

export type BagSnapshot = {
  cart: CartView | null;
  loading: boolean;
  working: boolean;
  issue?: Issue;
  pending: boolean;
  pendingCheckout: boolean;
  pendingIntentId?: string;
  canRetryWrite: boolean;
  coolingDown: boolean;
};
const initialSnapshot: BagSnapshot = { cart: null, loading: true, working: false, pending: false, pendingCheckout: false, canRetryWrite: false, coolingDown: false };

async function requestCart(path = '/api/cart', method = 'GET', body?: object): Promise<CartResponse> {
  try {
    const response = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 429) {
      const header = response.headers.get('Retry-After');
      const seconds = header && /^\d{1,4}$/.test(header) && Number(header) <= 3600 ? Number(header) : 2;
      return { ok: false, issue: 'rate_limited', rejected: true, retryAt: Date.now() + seconds * 1000 };
    }
    const payload: unknown = await response.json();
    if (response.status === 200) {
      const parsed = CartViewSchema.safeParse(payload);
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

function confirmsIntent(cart: CartView, intent: CartIntent) {
  if (cart.context !== intent.context || cart.revision !== intent.revision + 1 || cart.lastIntentId !== intent.id) return false;
  if (intent.kind === 'quantity') {
    const target = cart.lines.find(line => line.lineRef === intent.lineRef);
    return intent.quantity === 0
      ? target === undefined
      : target?.quantity === intent.quantity && target.unitPrice.minor === intent.expectedUnitPriceMinor
        && (target.valid || intent.quantity < intent.previousQuantity);
  }
  const [line, duplicate] = cart.lines.filter(line => line.variantId === intent.variantId);
  return Boolean(line?.valid && !duplicate && line.quantity === intent.quantity && line.unitPrice.minor === intent.expectedUnitPriceMinor);
}

function confirmsShopifyIntent(cart: CartView, intent: CartIntent) {
  if (cart.context !== intent.context || cart.lastIntentId !== intent.id) return false;
  if (intent.kind === 'quantity') {
    const target = cart.lines.find(line => line.lineRef === intent.lineRef);
    return intent.quantity === 0 ? target === undefined : target?.quantity === intent.quantity
      && target.unitPrice.minor === intent.expectedUnitPriceMinor
      && (target.valid || intent.quantity < intent.previousQuantity);
  }
  const [line, duplicate] = cart.lines.filter(line => line.variantId === intent.variantId);
  return Boolean(line?.valid && !duplicate && line.quantity === intent.quantity && line.unitPrice.minor === intent.expectedUnitPriceMinor);
}

function sameCartSnapshot(left: CartView, right: CartView) {
  const stable = (cart: CartView) => JSON.stringify({
    context: cart.context,
    revision: cart.revision,
    lines: cart.lines,
    subtotal: cart.subtotal,
    units: cart.units,
    requiresReview: cart.requiresReview,
    locked: cart.locked,
  });
  return stable(left) === stable(right);
}

function canReplay(cart: CartView, intent: CartIntent) {
  if (cart.locked) return false;
  if (intent.kind === 'create') return intent.rejected === true && cart.context === null;
  if (cart.context !== intent.context || cart.revision !== intent.revision || !cart.reviewToken) return false;
  if (intent.kind === 'quantity') {
    const line = cart.lines.find(item => item.lineRef === intent.lineRef);
    return Boolean(line?.editable && line.quantity === intent.previousQuantity && (
      intent.quantity === 0 || (line.unitPrice.minor === intent.expectedUnitPriceMinor && (
        intent.quantity < intent.previousQuantity || (line.valid && !cart.requiresReview)
      ))
    ));
  }
  if (cart.requiresReview) return false;
  const [line, duplicate] = cart.lines.filter(line => line.variantId === intent.variantId);
  return !line || (!duplicate && line.editable && line.valid && line.unitPrice.minor === intent.expectedUnitPriceMinor);
}

/** One instance per storefront shell. Web Locks coordinate instances in different tabs. */
export class CartClient {
  constructor(private readonly commerceMode: 'fixture' | 'shopify-preview' | 'shopify-test' | 'live' = 'fixture') {}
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

  private save(context: string | null, intent?: CartIntent, checkoutIntentId?: string) {
    this.lastState = writeCartState(context, intent, checkoutIntentId);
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
    if (state?.checkoutIntentId) {
      this.update({ loading: false, pending: true, pendingCheckout: true, pendingIntentId: state.checkoutIntentId, canRetryWrite: false, issue: 'unconfirmed' });
      return;
    }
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
    if (state?.checkoutIntentId) {
      this.update({ loading: false, pending: true, pendingCheckout: true, pendingIntentId: state.checkoutIntentId, canRetryWrite: false, issue: 'unconfirmed' });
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

  setQuantity(view: CartView, lineRef: string, quantity: number) {
    return this.mutate({ kind: 'quantity', view, lineRef, quantity });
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
      if (state?.intent || state?.checkoutIntentId) {
        const pendingId = state.intent?.id ?? state.checkoutIntentId;
        this.update({ issue: 'unconfirmed', pending: true, pendingCheckout: Boolean(state.checkoutIntentId), pendingIntentId: pendingId });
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
        if (!cart.context || !sameSnapshot || !line?.editable || !edit.view.reviewToken) {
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
          expectedUnitPriceMinor: line.unitPrice.minor,
        }, edit.view.reviewToken);
      }

      const lines = cart.lines.filter(line => line.variantId === edit.variant.id);
      const current = lines[0];
      if (lines.length > 1 || current?.editable === false) {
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
      if (current && current.unitPrice.minor !== price) {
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

    if (result.ok && (this.commerceMode === 'shopify-test' ? confirmsShopifyIntent(result.cart, sent) : confirmsIntent(result.cart, sent))) {
      if (this.commerceMode === 'shopify-test') {
        // In Shopify test mode lastIntentId is set only on this response after
        // the API's immediate fresh read confirms the exact target. Shopify
        // does not persist ALVA intent receipts for a later GET.
        this.save(result.cart.context);
        this.update({ cart: result.cart, pending: false, pendingIntentId: undefined, canRetryWrite: false, issue: undefined });
        return true;
      }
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

  /** Re-read the private cart under the same cross-tab lock before requesting hosted checkout. */
  async beginCheckout(displayed: CartView) {
    if (!navigator.locks || !this.active || this.snapshot.working || this.snapshot.pending || displayed.requiresReview || displayed.locked || !displayed.context || !displayed.reviewToken || !displayed.lines.length || displayed.lines.some(line => !line.valid)) {
      this.update({ issue: 'unconfirmed' });
      return false;
    }
    try {
      return await navigator.locks.request(LOCK_NAME, async () => {
        if (!this.active || this.snapshot.working || this.snapshot.pending) return false;
        let state: CartState | null;
        try { state = this.state(); } catch { this.update({ issue: 'storage_lost', pending: true }); return false; }
        if (state?.intent || state?.checkoutIntentId) { this.update({ issue: 'unconfirmed', pending: true, pendingIntentId: state.intent?.id ?? state.checkoutIntentId }); return false; }
        this.update({ working: true, issue: undefined });
        try {
          const fresh = await requestCart();
          if (!fresh.ok) { this.update({ working: false, issue: fresh.issue }); return false; }
          if (!sameCartSnapshot(fresh.cart, displayed) || fresh.cart.requiresReview || fresh.cart.locked || !fresh.cart.lines.length || fresh.cart.lines.some(line => !line.valid)) {
            this.save(fresh.cart.context);
            this.update({ cart: fresh.cart, working: false, issue: 'cart_conflict' });
            return false;
          }
          const marker = this.save(fresh.cart.context, undefined, crypto.randomUUID());
          this.update({ cart: fresh.cart, working: true, pending: true, pendingCheckout: true, pendingIntentId: marker.checkoutIntentId, canRetryWrite: false });
          let response: Response;
          try {
            response = await fetch('/api/checkout', {
              method: 'POST', credentials: 'same-origin', cache: 'no-store',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reviewToken: displayed.reviewToken }),
              signal: AbortSignal.timeout(15_000),
            });
          } catch {
            this.update({ cart: fresh.cart, working: false, issue: 'unconfirmed', pending: true });
            return false;
          }
          const payload: unknown = await response.json().catch(() => null);
          if (this.state()?.generation !== marker.generation) {
            this.update({ working: false, pending: true, issue: 'unconfirmed' });
            return false;
          }
          if (response.status === 200) {
            const handoff = CheckoutHandoffSchema.safeParse(payload);
            if (handoff.success) {
              window.location.assign(handoff.data.checkoutUrl);
              return true;
            }
          }
          const error = ErrorResponseSchema.safeParse(payload);
          if (error.success && [400, 403, 409, 429].includes(response.status)) {
            this.save(fresh.cart.context);
            this.update({ cart: fresh.cart, working: false, pending: false, pendingCheckout: false, pendingIntentId: undefined, issue: error.data.error.code });
            return false;
          }
          this.update({ cart: fresh.cart, working: false, issue: error.success ? error.data.error.code : 'unavailable' });
          this.update({ pending: true, pendingCheckout: true, pendingIntentId: marker.checkoutIntentId });
          return false;
        } catch {
          this.update({ working: false, issue: 'unavailable' });
          return false;
        }
      });
    } catch {
      this.update({ issue: 'browser' });
      return false;
    }
  }

  /** Explicitly retrieve an already-created Shopify hosted checkout URL after an uncertain handoff. */
  async resumeCheckout() {
    if (!navigator.locks || !this.active || this.snapshot.working || !this.snapshot.pendingCheckout) return false;
    try {
      return await navigator.locks.request(LOCK_NAME, async () => {
        const state = this.state();
        if (!state?.checkoutIntentId || this.snapshot.working) return false;
        this.update({ working: true, pending: true, pendingCheckout: true, issue: 'unconfirmed' });
        try {
          const response = await fetch('/api/checkout/continuation', {
            method: 'GET', credentials: 'same-origin', cache: 'no-store',
            signal: AbortSignal.timeout(15_000),
          });
          const payload: unknown = await response.json().catch(() => null);
          if (response.status === 200) {
            const handoff = CheckoutHandoffSchema.safeParse(payload);
            if (handoff.success) {
              window.location.assign(handoff.data.checkoutUrl);
              return true;
            }
          }
          this.update({ working: false, pending: true, pendingCheckout: true, pendingIntentId: state.checkoutIntentId, issue: 'unconfirmed' });
          return false;
        } catch {
          this.update({ working: false, pending: true, pendingCheckout: true, pendingIntentId: state.checkoutIntentId, issue: 'unconfirmed' });
          return false;
        }
      });
    } catch {
      this.update({ issue: 'browser', pending: true, pendingCheckout: true });
      return false;
    }
  }
}

export function canDiscardSession(issue: BagSnapshot['issue']) {
  return issue === 'cart_invalid' || issue === 'cart_missing';
}
