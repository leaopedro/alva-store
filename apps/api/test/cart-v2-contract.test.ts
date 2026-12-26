import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CartViewV2Schema } from '@alva/contracts';

const money = (minor: number) => ({ currency: 'BRL' as const, minor });

describe('cart v2 canonical amount contract', () => {
  it('preserves distinct provider amounts and estimate flags without deriving totals', () => {
    const value = {
      context: randomUUID(), revision: 3, lastIntentId: randomUUID(),
      lines: [{
        lineRef: 'opaque-line', canUpdateQuantity: true, canRemove: false,
        variantId: 'variant', productId: 'product', name: 'Bikini', optionsLabel: 'Único', quantity: 2,
        cost: { amountPerQuantity: money(10000), subtotalAmount: money(18000), totalAmount: money(17000) },
        discountAllocations: [{ amount: money(1000), targetType: 'LINE_ITEM', application: {
          allocationMethod: 'ACROSS', targetSelection: 'ALL', targetType: 'LINE_ITEM', totalAllocatedAmount: money(1000),
          value: { kind: 'amount', amount: money(1000) },
        } }], valid: true,
      }],
      cost: {
        checkoutChargeAmount: money(16000),
        subtotalAmount: { amount: money(18000), estimated: false },
        totalAmount: { amount: money(16000), estimated: true },
      },
      discountApplications: [{
        allocationMethod: 'ACROSS', targetSelection: 'ALL', targetType: 'LINE_ITEM', totalAllocatedAmount: money(1000),
        value: { kind: 'amount', amount: money(1000) },
      }],
      discountCodes: [{ code: 'SYNTHETIC', applicable: true }],
      appliedGiftCards: [{ lastCharacters: '1234', amountUsed: money(500), balance: money(9500), presentmentAmountUsed: money(500) }],
      units: 2, requiresReview: false, reviewToken: 'synthetic-review-token',
    };
    expect(CartViewV2Schema.parse(value)).toEqual(value);
  });

  it('rejects duplicate line references and inconsistent unit counts', () => {
    const line = {
      lineRef: 'same-line', canUpdateQuantity: true, canRemove: true,
      variantId: 'variant', productId: 'product', name: 'Bikini', optionsLabel: 'Único', quantity: 1,
      cost: { amountPerQuantity: money(10000), subtotalAmount: money(10000), totalAmount: money(10000) }, discountAllocations: [], valid: true,
    };
    const base = {
      context: randomUUID(), revision: 1, lastIntentId: null, lines: [line],
      cost: { checkoutChargeAmount: money(10000), subtotalAmount: { amount: money(10000), estimated: false }, totalAmount: { amount: money(10000), estimated: false } },
      discountApplications: [], discountCodes: [], appliedGiftCards: [],
      units: 1, requiresReview: false, reviewToken: 'synthetic-review-token',
    };
    expect(CartViewV2Schema.safeParse({ ...base, units: 2 }).success).toBe(false);
    expect(CartViewV2Schema.safeParse({ ...base, lines: [line, line], units: 2 }).success).toBe(false);
  });
});
