import { createHmac } from 'node:crypto';
import { CartViewV2Schema, type CartViewV2, type Product } from '@alva/contracts';
import { normalizeShopifySelectedOptions } from './shopify-product-view.js';
import { shopifyBrlMinor, type ShopifyCartSnapshot } from './shopify-wire.js';

export class ShopifyCartMappingError extends Error {
  constructor(readonly code: 'incomplete_cart' | 'unsupported_line' | 'unmapped_variant' | 'invalid_metadata' | 'invalid_reference' | 'permission_denied') {
    super(code);
  }
}

function lineReference(key: Uint8Array, cartId: string, lineId: string) {
  if (key.byteLength < 32) throw new ShopifyCartMappingError('invalid_metadata');
  return `sl_${createHmac('sha256', key).update(`alva-cart-line-v2\0${cartId}\0${lineId}`).digest('base64url').slice(0, 40)}`;
}

function completeCartLines(cart: ShopifyCartSnapshot) {
  if (cart.lines.pageInfo.hasNextPage) throw new ShopifyCartMappingError('incomplete_cart');
  const lineIds = new Set<string>();
  let units = 0;
  const lines = cart.lines.nodes.map(line => {
    if (line.__typename !== 'CartLine' || line.parentRelationship !== null || line.quantity < 1 ||
        line.merchandise.requiresComponents || line.merchandise.product.requiresSellingPlan) {
      throw new ShopifyCartMappingError('unsupported_line');
    }
    if (lineIds.has(line.id)) throw new ShopifyCartMappingError('invalid_reference');
    lineIds.add(line.id);
    units += line.quantity;
    return line;
  });
  if (units !== cart.totalQuantity) throw new ShopifyCartMappingError('incomplete_cart');
  return lines;
}

/** Private helper for resolving the shopper's opaque lineRef against a fresh Shopify cart. */
export function resolveShopifyCartLine(cart: ShopifyCartSnapshot, key: Uint8Array, lineRef: string, action: 'update' | 'remove') {
  const matches = completeCartLines(cart).filter(line => lineReference(key, cart.id, line.id) === lineRef);
  if (matches.length !== 1) throw new ShopifyCartMappingError('invalid_reference');
  const line = matches[0]!;
  if (!(action === 'remove' ? line.instructions.canRemove : line.instructions.canUpdateQuantity)) {
    throw new ShopifyCartMappingError('permission_denied');
  }
  return { lineId: line.id, viewKey: line.viewKey };
}

function optionsMatch(provider: { name: string; value: string }[], product: Product['variants'][number]['options']) {
  return provider.length === product.length && provider.every((option, index) =>
    option.name === product[index]?.name && option.value === product[index]?.value,
  );
}

function mapDiscountApplication(application: ShopifyCartSnapshot['discountApplications'][number]) {
  return {
    allocationMethod: application.allocationMethod,
    targetSelection: application.targetSelection,
    targetType: application.targetType,
    totalAllocatedAmount: { currency: 'BRL' as const, minor: shopifyBrlMinor(application.totalAllocatedAmount) },
    value: application.value.__typename === 'MoneyV2'
      ? { kind: 'amount' as const, amount: { currency: 'BRL' as const, minor: shopifyBrlMinor(application.value) } }
      : { kind: 'percentage' as const, percentage: application.value.percentage },
  };
}

/** Maps a complete parsed provider cart to v2 without exposing its cart or line capabilities. */
export function mapShopifyCartToAlvaV2(input: {
  cart: ShopifyCartSnapshot;
  lineReferenceKey: Uint8Array;
  products: readonly Product[];
  state: Pick<CartViewV2, 'context' | 'revision' | 'lastIntentId' | 'requiresReview' | 'reviewToken'>;
  locked?: boolean;
}): CartViewV2 {
  const { cart, lineReferenceKey, products, state, locked } = input;
  // State provenance is the caller's responsibility: only trusted Railway cookie/receipt state may populate it.
  if (!state.context || state.revision < 1 || lineReferenceKey.byteLength < 32) {
    throw new ShopifyCartMappingError('invalid_metadata');
  }
  const lines = completeCartLines(cart).map(providerLine => {
    const matches = products.flatMap(product => product.variants
      .filter(variant => variant.id === providerLine.merchandise.id)
      .map(variant => ({ product, variant })));
    if (matches.length !== 1) throw new ShopifyCartMappingError('unmapped_variant');
    const { product, variant } = matches[0]!;
    const providerOptions = providerLine.merchandise.selectedOptions;
    const options = variant.options.length === 0
      ? normalizeShopifySelectedOptions(providerOptions, product.variants.length) : providerOptions;
    if (product.id !== providerLine.merchandise.product.id || !optionsMatch(options, variant.options)) {
      throw new ShopifyCartMappingError('unmapped_variant');
    }
    return {
      lineRef: lineReference(lineReferenceKey, cart.id, providerLine.id),
      canUpdateQuantity: providerLine.instructions.canUpdateQuantity,
      canRemove: providerLine.instructions.canRemove,
      ...(!providerLine.instructions.canUpdateQuantity && !providerLine.instructions.canRemove
        ? { editRestriction: 'Este item não pode ser alterado agora.' } : {}),
      variantId: variant.id,
      productId: product.id,
      name: product.name,
      optionsLabel: variant.options.map(option => option.value).join(' · ') || 'Único',
      ...(product.images[0] ? { image: product.images[0] } : {}),
      quantity: providerLine.quantity,
      cost: {
        amountPerQuantity: { currency: 'BRL' as const, minor: shopifyBrlMinor(providerLine.cost.amountPerQuantity) },
        subtotalAmount: { currency: 'BRL' as const, minor: shopifyBrlMinor(providerLine.cost.subtotalAmount) },
        totalAmount: { currency: 'BRL' as const, minor: shopifyBrlMinor(providerLine.cost.totalAmount) },
      },
      discountAllocations: providerLine.discountAllocations.map(allocation => ({
        amount: { currency: 'BRL' as const, minor: shopifyBrlMinor(allocation.discountedAmount) },
        targetType: allocation.targetType,
        application: mapDiscountApplication(allocation.sourceDiscountApplication),
      })),
      valid: providerLine.merchandise.availableForSale && !providerLine.merchandise.currentlyNotInStock
        && variant.availability === 'available',
    };
  });
  return CartViewV2Schema.parse({
    ...state,
    lines,
    cost: {
      checkoutChargeAmount: { currency: 'BRL', minor: shopifyBrlMinor(cart.cost.checkoutChargeAmount) },
      subtotalAmount: { amount: { currency: 'BRL', minor: shopifyBrlMinor(cart.cost.subtotalAmount) }, estimated: cart.cost.subtotalAmountEstimated },
      totalAmount: { amount: { currency: 'BRL', minor: shopifyBrlMinor(cart.cost.totalAmount) }, estimated: cart.cost.totalAmountEstimated },
    },
    discountApplications: cart.discountApplications.map(mapDiscountApplication),
    discountCodes: cart.discountCodes,
    appliedGiftCards: cart.appliedGiftCards.map(card => ({
      lastCharacters: card.lastCharacters,
      amountUsed: { currency: 'BRL' as const, minor: shopifyBrlMinor(card.amountUsed) },
      balance: { currency: 'BRL' as const, minor: shopifyBrlMinor(card.balance) },
      presentmentAmountUsed: { currency: 'BRL' as const, minor: shopifyBrlMinor(card.presentmentAmountUsed) },
    })),
    units: cart.totalQuantity,
    ...(locked === undefined ? {} : { locked }),
  });
}
