import { z } from 'zod';

export const CART_STATE_KEY = 'alva-cart-state-v1';
const intentFields = {
  id: z.uuid(),
  context: z.uuid(),
  revision: z.int().nonnegative(),
  quantity: z.int().min(0).max(999),
  retryAt: z.int().nonnegative().optional(),
  rejected: z.boolean().optional(),
};
const addFields = {
  ...intentFields,
  variantId: z.string().min(1).max(160),
  expectedUnitPriceMinor: z.int().nonnegative(),
};
const IntentSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...addFields, kind: z.literal('create') }),
  z.strictObject({ ...addFields, kind: z.literal('add') }),
  z.strictObject({
    ...intentFields,
    kind: z.literal('quantity'),
    lineRef: z.string().min(1).max(160),
    previousQuantity: z.int().min(1).max(999),
    expectedUnitPriceMinor: z.int().nonnegative(),
  }),
]);
const CartStateSchema = z.strictObject({ generation: z.uuid(), context: z.uuid().nullable(), intent: IntentSchema.optional(), checkoutIntentId: z.uuid().optional() });
export type CartIntent = z.infer<typeof IntentSchema>;
export type CartState = z.infer<typeof CartStateSchema>;

export function readCartState(): CartState | null {
  const raw = localStorage.getItem(CART_STATE_KEY);
  return raw === null ? null : CartStateSchema.parse(JSON.parse(raw));
}

export function writeCartState(context: string | null, intent?: CartIntent, checkoutIntentId?: string): CartState {
  const next = { generation: crypto.randomUUID(), context, intent, checkoutIntentId };
  localStorage.setItem(CART_STATE_KEY, JSON.stringify(next));
  return next;
}
