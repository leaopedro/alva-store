import { describe, expect, it } from 'vitest';
import { PRODUCT_IMAGE_LIMIT } from '@alva/contracts';
import { z } from 'zod';
import {
  parseShopifyGraphql,
  SHOPIFY_CART_OPERATIONS,
  SHOPIFY_CATALOG_OPERATIONS,
  SHOPIFY_STOREFRONT_VERSION,
  shopifyBrlMinor,
  validateShopifyCheckoutUrl,
} from '../src/commerce/shopify-wire.js';
import { mapShopifyCartToAlvaV2, resolveShopifyCartLine, ShopifyCartMappingError } from '../src/commerce/shopify-cart-view.js';
import { mapShopifyProductToAlva, ShopifyProductMappingError } from '../src/commerce/shopify-product-view.js';

const syntheticMoney = { amount: '19.95', currencyCode: 'BRL' };
const syntheticPage = { hasNextPage: false, endCursor: null };
const syntheticDetailVariantPage = { ...syntheticPage, hasPreviousPage: false };
const syntheticImage = {
  url: 'https://cdn.example.invalid/synthetic-item.png', altText: 'Synthetic item', width: 320, height: 320,
};
const syntheticCatalogProduct = {
  id: 'gid://shopify/Product/synthetic-01',
  handle: 'synthetic-item',
  title: 'Synthetic item',
  availableForSale: true,
  featuredImage: syntheticImage,
  priceRange: { minVariantPrice: syntheticMoney, maxVariantPrice: syntheticMoney },
};
const syntheticVariant = {
  id: 'gid://shopify/ProductVariant/synthetic-01',
  sku: 'SYNTH-01',
  selectedOptions: [{ name: 'Tamanho', value: 'Único' }],
  availableForSale: true,
  currentlyNotInStock: false,
  requiresComponents: false,
  price: syntheticMoney,
  compareAtPrice: null,
  image: syntheticImage,
  product: { id: syntheticCatalogProduct.id },
};
const syntheticDefaultOptions = [{ name: 'Title', value: 'Default Title' }];
const syntheticMoneyDiscount = {
  __typename: 'CartAutomaticDiscountApplication',
  allocationMethod: 'ACROSS',
  targetSelection: 'ALL',
  targetType: 'LINE_ITEM',
  totalAllocatedAmount: { amount: '2.00', currencyCode: 'BRL' },
  value: { __typename: 'MoneyV2', amount: '2.00', currencyCode: 'BRL' },
};
const syntheticPercentageDiscount = {
  __typename: 'CartCodeDiscount',
  allocationMethod: 'ACROSS',
  targetSelection: 'ALL',
  targetType: 'LINE_ITEM',
  totalAllocatedAmount: { amount: '1.00', currencyCode: 'BRL' },
  value: { __typename: 'PricingPercentageValue', percentage: 5 },
};
const syntheticDetailProduct = {
  ...syntheticCatalogProduct,
  description: 'Synthetic description.',
  tags: ['synthetic'],
  requiresSellingPlan: false,
  images: { nodes: [syntheticImage], pageInfo: syntheticPage },
  variants: { nodes: [syntheticVariant], pageInfo: syntheticDetailVariantPage },
};
const syntheticCartLine = {
  __typename: 'CartLine',
  id: 'gid://shopify/CartLine/synthetic-01',
  viewKey: null,
  quantity: 2,
  attributes: [],
  merchandise: {
    __typename: 'ProductVariant',
    id: syntheticVariant.id,
    availableForSale: true,
    currentlyNotInStock: false,
    requiresComponents: false,
    selectedOptions: syntheticVariant.selectedOptions,
    image: syntheticImage,
    product: { id: syntheticCatalogProduct.id, title: syntheticCatalogProduct.title, requiresSellingPlan: false },
  },
  cost: {
    amountPerQuantity: syntheticMoney,
    compareAtAmountPerQuantity: null,
    subtotalAmount: { amount: '39.90', currencyCode: 'BRL' },
    totalAmount: { amount: '37.90', currencyCode: 'BRL' },
  },
  discountAllocations: [{
    discountedAmount: { amount: '2.00', currencyCode: 'BRL' },
    targetType: 'LINE_ITEM',
    sourceDiscountApplication: syntheticMoneyDiscount,
  }],
  instructions: { canRemove: true, canUpdateQuantity: false },
  parentRelationship: null,
};
const syntheticCart = {
  id: 'gid://shopify/Cart/synthetic-cart?key=synthetic-key',
  totalQuantity: 2,
  cost: {
    checkoutChargeAmount: { amount: '33.90', currencyCode: 'BRL' },
    subtotalAmount: syntheticCartLine.cost.subtotalAmount,
    subtotalAmountEstimated: false,
    totalAmount: { amount: '36.90', currencyCode: 'BRL' },
    totalAmountEstimated: false,
  },
  discountApplications: [syntheticMoneyDiscount, syntheticPercentageDiscount],
  discountCodes: [{ code: 'SYNTHETIC-CODE', applicable: true }],
  appliedGiftCards: [{ lastCharacters: '1234', amountUsed: { amount: '3.00', currencyCode: 'BRL' }, balance: { amount: '7.00', currencyCode: 'BRL' }, presentmentAmountUsed: { amount: '3.00', currencyCode: 'BRL' } }],
  lines: { nodes: [syntheticCartLine], pageInfo: syntheticPage },
};
const syntheticOtherLine = { ...syntheticCartLine, id: 'gid://shopify/CartLine/synthetic-02' };
const syntheticAlvaProduct = {
  id: syntheticCatalogProduct.id, slug: 'synthetic-item', name: 'Synthetic item', category: 'beachwear' as const,
  description: 'Synthetic product.',
  images: [{ url: syntheticImage.url, alt: syntheticImage.altText!, width: syntheticImage.width!, height: syntheticImage.height! }],
  variants: [{ id: syntheticVariant.id, sku: syntheticVariant.sku!, options: syntheticVariant.selectedOptions,
    price: { currency: 'BRL' as const, minor: 1995 }, availability: 'available' as const }],
  decorativeSwatches: [], tags: [], characteristics: [],
};

function mapSyntheticProduct(rawProduct: unknown) {
  const { product } = SHOPIFY_CATALOG_OPERATIONS.product.dataSchema.parse({ product: rawProduct });
  return mapShopifyProductToAlva({ product, category: 'moda', approvedMediaHosts: ['cdn.example.invalid'] });
}

describe('Shopify product detail projection (synthetic only)', () => {
  it('preserves ordinary IDs, SKU and plain data while mapping a single default variant to Único', () => {
    const description = 'Synthetic <script>alert("plain text")</script>.';
    const product = mapSyntheticProduct({
      ...syntheticDetailProduct,
      description,
      variants: {
        ...syntheticDetailProduct.variants,
        nodes: [{ ...syntheticVariant, selectedOptions: syntheticDefaultOptions }],
      },
    });
    expect(product).toEqual({
      id: syntheticDetailProduct.id,
      slug: syntheticDetailProduct.handle,
      name: syntheticDetailProduct.title,
      category: 'moda',
      description,
      images: syntheticAlvaProduct.images,
      variants: [{ ...syntheticAlvaProduct.variants[0], options: [] }],
      tags: ['synthetic'],
      decorativeSwatches: [],
      characteristics: [],
    });

    const cart = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: {
      ...syntheticCart,
      lines: {
        nodes: [{ ...syntheticCartLine, merchandise: { ...syntheticCartLine.merchandise, selectedOptions: syntheticDefaultOptions } }],
        pageInfo: syntheticPage,
      },
    } }).cart!;
    expect(mapShopifyCartToAlvaV2({
      cart, products: [product!], lineReferenceKey: Buffer.alloc(32),
      state: { context: '00000000-0000-4000-8000-000000000001', revision: 1, lastIntentId: null, requiresReview: false, reviewToken: 'synthetic-review' },
    }).lines).toMatchObject([{ optionsLabel: 'Único', valid: true, canUpdateQuantity: false, canRemove: true }]);
  });

  it('preserves genuine options, differently priced variants and default-like labels outside the exact placeholder', () => {
    const small = {
      ...syntheticVariant,
      selectedOptions: [{ name: 'Tamanho', value: 'P' }, { name: 'Cor', value: 'Areia' }],
    };
    const medium = {
      ...small,
      id: 'gid://shopify/ProductVariant/synthetic-02',
      sku: 'SYNTH-02',
      selectedOptions: [{ name: 'Tamanho', value: 'M' }, { name: 'Cor', value: 'Areia' }],
      price: { amount: '20.0100', currencyCode: 'BRL' },
    };
    const mapped = mapSyntheticProduct({
      ...syntheticDetailProduct,
      variants: { ...syntheticDetailProduct.variants, nodes: [small, medium] },
    });
    expect(mapped?.variants).toEqual([
      { ...syntheticAlvaProduct.variants[0], options: small.selectedOptions },
      { id: medium.id, sku: medium.sku, options: medium.selectedOptions, price: { currency: 'BRL', minor: 2001 }, availability: 'available' },
    ]);

    const genuineOptions = [{ name: 'Title', value: 'Default title' }];
    for (const nodes of [
      [{ ...small, selectedOptions: genuineOptions }],
      [{ ...small, selectedOptions: syntheticDefaultOptions }, medium],
    ]) {
      expect(mapSyntheticProduct({
        ...syntheticDetailProduct, variants: { ...syntheticDetailProduct.variants, nodes },
      })?.variants[0]?.options).toEqual(nodes[0]?.selectedOptions);
    }
  });

  it('invalidates a fresh cart backorder even when mapped product availability is stale', () => {
    const product = mapSyntheticProduct(syntheticDetailProduct)!;
    const cart = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: {
      ...syntheticCart,
      lines: {
        nodes: [{ ...syntheticCartLine, merchandise: { ...syntheticCartLine.merchandise, currentlyNotInStock: true } }],
        pageInfo: syntheticPage,
      },
    } }).cart!;
    expect(product.variants[0]?.availability).toBe('available');
    expect(mapShopifyCartToAlvaV2({
      cart, products: [product], lineReferenceKey: Buffer.alloc(32),
      state: { context: '00000000-0000-4000-8000-000000000001', revision: 1, lastIntentId: null, requiresReview: false, reviewToken: 'synthetic-review' },
    }).lines).toMatchObject([{ valid: false }]);
  });

  it('keeps featured and gallery images in order using approved exact HTTPS hosts and usable dimensions', () => {
    const second = { ...syntheticImage, url: 'https://cdn.example.invalid/synthetic-alt.png', altText: null };
    const unapprovedUrls = [
      'not a URL',
      'http://cdn.example.invalid/synthetic.png',
      'https://sub.cdn.example.invalid/synthetic.png',
      'https://cdn.example.invalid.another.invalid/synthetic.png',
      'https://cdn.example.invalid:8443/synthetic.png',
      'https://user@cdn.example.invalid/synthetic.png',
      'https://@cdn.example.invalid/synthetic.png',
      'https://%63dn.example.invalid/synthetic.png',
      'https:///cdn.example.invalid/synthetic.png',
    ];
    const gallery = {
      nodes: [
        syntheticImage,
        ...unapprovedUrls.map(url => ({ ...syntheticImage, url })),
        { ...second, width: null },
        { ...second, height: undefined },
        second,
      ],
      pageInfo: syntheticPage,
    };
    expect(mapSyntheticProduct({ ...syntheticDetailProduct, images: gallery })?.images).toEqual([
      syntheticAlvaProduct.images[0],
      { url: second.url, alt: '', width: second.width, height: second.height },
    ]);
    expect(mapSyntheticProduct({
      ...syntheticDetailProduct, featuredImage: { ...syntheticImage, url: 'not a URL' },
      images: { ...gallery, nodes: gallery.nodes.slice(1, -1) },
    })?.images).toEqual([]);
  });

  it('retains the featured image and earliest approved gallery images up to the presentation limit', () => {
    const gallery = Array.from({ length: PRODUCT_IMAGE_LIMIT }, (_, index) => ({
      ...syntheticImage, url: `https://cdn.example.invalid/gallery-${index}.png`,
    }));
    const mapped = mapSyntheticProduct({
      ...syntheticDetailProduct,
      images: { nodes: gallery, pageInfo: syntheticPage },
    });
    expect(mapped?.images.map(image => image.url)).toEqual([
      syntheticImage.url, ...gallery.slice(0, PRODUCT_IMAGE_LIMIT - 1).map(image => image.url),
    ]);
  });

  it.each([
    { productAvailable: true, variantAvailable: true, backorder: false, availability: 'available' },
    { productAvailable: true, variantAvailable: true, backorder: true, availability: 'unavailable' },
    { productAvailable: true, variantAvailable: false, backorder: false, availability: 'unavailable' },
    { productAvailable: false, variantAvailable: true, backorder: false, availability: 'unavailable' },
  ])('maps sale availability $productAvailable/$variantAvailable with backorder $backorder', ({ productAvailable, variantAvailable, backorder, availability }) => {
    const product = mapSyntheticProduct({
      ...syntheticDetailProduct, availableForSale: productAvailable,
      variants: {
        ...syntheticDetailProduct.variants,
        nodes: [{ ...syntheticVariant, availableForSale: variantAvailable, currentlyNotInStock: backorder }],
      },
    });
    expect(product?.variants[0]?.availability).toBe(availability);
  });

  it.each([
    { name: 'previous variant page', pageInfo: { ...syntheticDetailVariantPage, hasPreviousPage: true } },
    { name: 'next variant page', pageInfo: { ...syntheticDetailVariantPage, hasNextPage: true, endCursor: 'synthetic-next' } },
  ])('rejects a $name', ({ pageInfo }) => {
    expect(() => mapSyntheticProduct({
      ...syntheticDetailProduct, variants: { ...syntheticDetailProduct.variants, pageInfo },
    })).toThrowError(new ShopifyProductMappingError('incomplete_variants'));
  });

  it('preserves a missing product and rejects a product with no variants', () => {
    expect(mapSyntheticProduct(null)).toBeNull();
    expect(() => mapSyntheticProduct({
      ...syntheticDetailProduct, variants: { ...syntheticDetailProduct.variants, nodes: [] },
    })).toThrowError(new ShopifyProductMappingError('incomplete_variants'));
  });

  it.each([null, '', ' \t'])('rejects an absent or blank SKU (%j)', sku => {
    expect(() => mapSyntheticProduct({
      ...syntheticDetailProduct, variants: { ...syntheticDetailProduct.variants, nodes: [{ ...syntheticVariant, sku }] },
    })).toThrowError(new ShopifyProductMappingError('missing_sku'));
  });

  it('rejects selling plans and variants requiring components', () => {
    const error = new ShopifyProductMappingError('unsupported_product');
    expect(() => mapSyntheticProduct({ ...syntheticDetailProduct, requiresSellingPlan: true })).toThrowError(error);
    expect(() => mapSyntheticProduct({
      ...syntheticDetailProduct,
      variants: { ...syntheticDetailProduct.variants, nodes: [{ ...syntheticVariant, requiresComponents: true }] },
    })).toThrowError(error);
  });

  it('rejects duplicate variant IDs, duplicate SKUs and variants belonging to another product', () => {
    const error = new ShopifyProductMappingError('invalid_variant_identity');
    for (const nodes of [
      [syntheticVariant, { ...syntheticVariant, sku: 'SYNTH-02' }],
      [syntheticVariant, { ...syntheticVariant, id: 'gid://shopify/ProductVariant/synthetic-02' }],
      [{ ...syntheticVariant, product: { id: 'gid://shopify/Product/synthetic-02' } }],
    ]) {
      expect(() => mapSyntheticProduct({
        ...syntheticDetailProduct, variants: { ...syntheticDetailProduct.variants, nodes },
      })).toThrowError(error);
    }
  });

  it.each([
    { name: 'empty options', selectedOptions: [] },
    { name: 'blank value', selectedOptions: [{ name: 'Tamanho', value: ' ' }] },
    { name: 'matching customer-visible label', selectedOptions: [{ name: 'Cor', value: 'Único' }] },
  ])('rejects a second variant with $name', ({ selectedOptions }) => {
    const alternate = {
      ...syntheticVariant, id: 'gid://shopify/ProductVariant/synthetic-02', sku: 'SYNTH-02', selectedOptions,
    };
    expect(() => mapSyntheticProduct({
      ...syntheticDetailProduct,
      variants: { nodes: [syntheticVariant, alternate], pageInfo: syntheticDetailVariantPage },
    })).toThrowError(new ShopifyProductMappingError('invalid_variant_options'));
  });
});

describe('Shopify Storefront wire contract (synthetic only)', () => {
  it('pins the selected stable API version', () => {
    expect(SHOPIFY_STOREFRONT_VERSION).toBe('2026-10');
  });

  it('keeps catalog operations fixed and bounded to their documented result shapes', () => {
    expect(SHOPIFY_CATALOG_OPERATIONS.browse.document).toContain('query AlvaShopifyBrowse');
    expect(SHOPIFY_CATALOG_OPERATIONS.browse.document).toContain('products(first: $first, after: $after');
    expect(SHOPIFY_CATALOG_OPERATIONS.browse.document).toContain('@inContext(country: $country)');
    expect(SHOPIFY_CATALOG_OPERATIONS.collection.document).toContain('collection(handle: $handle)');
    expect(SHOPIFY_CATALOG_OPERATIONS.collection.document).toContain('products(first: $first, after: $after');
    expect(SHOPIFY_CATALOG_OPERATIONS.search.document).toContain('types: [PRODUCT]');
    expect(SHOPIFY_CATALOG_OPERATIONS.search.document).toContain('totalCount');
    expect(SHOPIFY_CATALOG_OPERATIONS.product.document).toContain('product(handle: $handle)');
    expect(SHOPIFY_CATALOG_OPERATIONS.product.document).toContain('variants(first: $variantsFirst, after: $variantsAfter)');
    expect(SHOPIFY_CATALOG_OPERATIONS.product.document).toContain('pageInfo { hasNextPage endCursor hasPreviousPage }');
    for (const operation of Object.values(SHOPIFY_CATALOG_OPERATIONS)) {
      expect(operation.document).not.toMatch(/\bmutation\b|\bcheckoutUrl\b/);
      expect(operation.dataSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  it('keeps cart documents fixed to read, explicit mutations, and checkout handoff', () => {
    expect(SHOPIFY_CART_OPERATIONS.read.document).toContain('query AlvaShopifyCart(');
    expect(SHOPIFY_CART_OPERATIONS.create.document).toContain('mutation AlvaShopifyCartCreate');
    expect(SHOPIFY_CART_OPERATIONS.add.document).toContain('cartLinesAdd(cartId: $cartId, lines: $lines)');
    expect(SHOPIFY_CART_OPERATIONS.update.document).toContain('cartLinesUpdate(cartId: $cartId, lines: $lines)');
    expect(SHOPIFY_CART_OPERATIONS.remove.document).toContain('cartLinesRemove(cartId: $cartId, lineIds: $lineIds)');
    expect(SHOPIFY_CART_OPERATIONS.checkout.document).toContain('query AlvaShopifyCartCheckout');
    expect(SHOPIFY_CART_OPERATIONS.checkout.document).toContain('cart(id: $cartId) { checkoutUrl }');
    expect(SHOPIFY_CART_OPERATIONS.checkout.dataSchema.safeParse({ cart: { checkoutUrl: 'http://shop.example.invalid/checkout' } }).success).toBe(false);
    expect(SHOPIFY_CART_OPERATIONS.checkout.dataSchema.safeParse({ cart: { checkoutUrl: 'https://shop.example.invalid/checkout' } }).success).toBe(true);
    expect(SHOPIFY_CART_OPERATIONS.remove.document).toContain('$lineIds: [ID!]!');
    expect(SHOPIFY_CART_OPERATIONS.remove.document).not.toContain('viewKeys');
  });

  it('parses representative synthetic catalog responses with the exported operation schemas', () => {
    const cases = [
      [SHOPIFY_CATALOG_OPERATIONS.browse.dataSchema, { products: { nodes: [syntheticCatalogProduct], pageInfo: syntheticPage } }],
      [SHOPIFY_CATALOG_OPERATIONS.collection.dataSchema, { collection: {
        id: 'gid://shopify/Collection/synthetic-01', handle: 'synthetic-collection',
        products: { nodes: [syntheticCatalogProduct], pageInfo: syntheticPage },
      } }],
      [SHOPIFY_CATALOG_OPERATIONS.search.dataSchema, { search: {
        nodes: [{ ...syntheticCatalogProduct, __typename: 'Product' }], totalCount: 1, pageInfo: syntheticPage,
      } }],
      [SHOPIFY_CATALOG_OPERATIONS.product.dataSchema, { product: syntheticDetailProduct }],
    ] as const;
    for (const [schema, data] of cases) {
      expect(parseShopifyGraphql(schema, { data }).kind).toBe('ready');
    }

    const invalidProduct = { ...syntheticDetailProduct,
      priceRange: { minVariantPrice: { ...syntheticMoney, currencyCode: 'US' }, maxVariantPrice: syntheticMoney },
    };
    expect(parseShopifyGraphql(SHOPIFY_CATALOG_OPERATIONS.product.dataSchema, { data: { product: invalidProduct } }))
      .toEqual({ kind: 'invalid_response' });
    const invalidPage = { products: { nodes: [syntheticCatalogProduct], pageInfo: { hasNextPage: true, endCursor: null } } };
    expect(parseShopifyGraphql(SHOPIFY_CATALOG_OPERATIONS.browse.dataSchema, { data: invalidPage }))
      .toEqual({ kind: 'invalid_response' });
    const invalidVariant = { ...syntheticDetailProduct, variants: {
      nodes: [{ ...syntheticVariant, price: { amount: 'not-money', currencyCode: 'BRL' } }], pageInfo: syntheticDetailVariantPage,
    } };
    expect(parseShopifyGraphql(SHOPIFY_CATALOG_OPERATIONS.product.dataSchema, { data: { product: invalidVariant } }))
      .toEqual({ kind: 'invalid_response' });
    const missingVariantPageInfo = { ...syntheticDetailProduct, variants: { nodes: [syntheticVariant], pageInfo: syntheticPage } };
    expect(parseShopifyGraphql(SHOPIFY_CATALOG_OPERATIONS.product.dataSchema, { data: { product: missingVariantPageInfo } }))
      .toEqual({ kind: 'invalid_response' });
  });

  it('parses synthetic cart read and mutation payloads including permissions, costs, warnings, and user errors', () => {
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.read.dataSchema, { data: { cart: syntheticCart } }))
      .toEqual({ kind: 'ready', data: { cart: syntheticCart } });
    const mutationData = {
      cartCreate: {
        cart: syntheticCart,
        userErrors: [{ code: null, field: ['input'], message: 'Synthetic validation message.' }],
        warnings: [{ code: 'SYNTHETIC_WARNING', message: 'Synthetic warning.', target: syntheticCartLine.id }],
      },
    };
    for (const operation of [SHOPIFY_CART_OPERATIONS.create, SHOPIFY_CART_OPERATIONS.add,
      SHOPIFY_CART_OPERATIONS.update, SHOPIFY_CART_OPERATIONS.remove]) {
      const key = Object.keys(operation.dataSchema.shape)[0]!;
      const data = { [key]: mutationData.cartCreate };
      expect(parseShopifyGraphql(operation.dataSchema, { data })).toEqual({ kind: 'ready', data });
    }
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.create.dataSchema, { data: {
      cartCreate: { ...mutationData.cartCreate, cart: { ...syntheticCart, lines: {
        nodes: [{ ...syntheticCartLine, instructions: { canRemove: true, canUpdateQuantity: 'yes' } }], pageInfo: syntheticPage,
      } } },
    } })).toEqual({ kind: 'invalid_response' });
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.read.dataSchema, { data: {
      cart: { ...syntheticCart, cost: { ...syntheticCart.cost, totalAmount: { amount: 'not-money', currencyCode: 'BRL' } } },
    } })).toEqual({ kind: 'invalid_response' });
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.read.dataSchema, { data: {
      cart: { ...syntheticCart, lines: { nodes: [syntheticCartLine], pageInfo: { hasNextPage: true, endCursor: null } } },
    } })).toEqual({ kind: 'invalid_response' });
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.read.dataSchema, { data: {
      cart: { ...syntheticCart, appliedGiftCards: [{ ...syntheticCart.appliedGiftCards[0], presentmentAmountUsed: { amount: '3.00', currencyCode: 'US' } }] },
    } })).toEqual({ kind: 'invalid_response' });
    expect(parseShopifyGraphql(SHOPIFY_CART_OPERATIONS.read.dataSchema, { data: {
      cart: { ...syntheticCart, discountApplications: [{ ...syntheticPercentageDiscount,
        value: { __typename: 'PricingPercentageValue', percentage: 'five' },
      }] },
    } })).toEqual({ kind: 'invalid_response' });
  });

  it('maps a complete provider cart to v2 without exposing cart or line capabilities', () => {
    const cart = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: syntheticCart }).cart!;
    const key = Buffer.alloc(32, 7);
    const view = mapShopifyCartToAlvaV2({
      cart, lineReferenceKey: key, products: [syntheticAlvaProduct],
      state: { context: '00000000-0000-4000-8000-000000000001', revision: 4, lastIntentId: '00000000-0000-4000-8000-000000000002', requiresReview: true, reviewToken: 'synthetic-review' },
    });
    expect(view).toMatchObject({
      requiresReview: true, units: 2,
      cost: {
        checkoutChargeAmount: { currency: 'BRL', minor: 3390 },
        subtotalAmount: { amount: { minor: 3990 }, estimated: false },
        totalAmount: { amount: { minor: 3690 }, estimated: false },
      },
      discountApplications: [
        { targetType: 'LINE_ITEM', totalAllocatedAmount: { currency: 'BRL', minor: 200 }, value: { kind: 'amount', amount: { currency: 'BRL', minor: 200 } } },
        { targetType: 'LINE_ITEM', totalAllocatedAmount: { currency: 'BRL', minor: 100 }, value: { kind: 'percentage', percentage: 5 } },
      ],
      discountCodes: [{ code: 'SYNTHETIC-CODE', applicable: true }],
      appliedGiftCards: [{ lastCharacters: '1234', amountUsed: { currency: 'BRL', minor: 300 }, balance: { currency: 'BRL', minor: 700 }, presentmentAmountUsed: { currency: 'BRL', minor: 300 } }],
      lines: [{
        canUpdateQuantity: false, canRemove: true, quantity: 2, valid: true,
        cost: { amountPerQuantity: { minor: 1995 }, subtotalAmount: { minor: 3990 }, totalAmount: { minor: 3790 } },
        discountAllocations: [{ amount: { currency: 'BRL', minor: 200 }, targetType: 'LINE_ITEM' }],
      }],
    });
    const lineRef = view.lines[0]!.lineRef;
    expect(lineRef).not.toContain(syntheticCart.lines.nodes[0]!.id);
    expect(JSON.stringify(view)).not.toContain(syntheticCart.id);
    expect(JSON.stringify(view)).not.toContain(syntheticCart.lines.nodes[0]!.id);
    expect(JSON.stringify(view)).not.toContain('synthetic-key');
    expect(resolveShopifyCartLine(cart, key, lineRef, 'remove')).toEqual({ lineId: syntheticCartLine.id, viewKey: null });
    expect(() => resolveShopifyCartLine(cart, key, lineRef, 'update')).toThrowError(ShopifyCartMappingError);
  });

  it.each([
    {
      name: 'a page with more lines', code: 'incomplete_cart', totalQuantity: 2,
      nodes: [syntheticCartLine], pageInfo: { hasNextPage: true, endCursor: 'synthetic-cursor' },
    },
    {
      name: 'a terminal page missing units', code: 'incomplete_cart', totalQuantity: 4,
      nodes: [syntheticCartLine], pageInfo: syntheticPage,
    },
    {
      name: 'duplicated IDs on other lines', code: 'invalid_reference', totalQuantity: 6,
      nodes: [syntheticCartLine, syntheticOtherLine, syntheticOtherLine], pageInfo: syntheticPage,
    },
    {
      name: 'a target line requiring components', code: 'unsupported_line', totalQuantity: 2,
      nodes: [{ ...syntheticCartLine, merchandise: { ...syntheticCartLine.merchandise, requiresComponents: true } }],
      pageInfo: syntheticPage,
    },
    {
      name: 'another line requiring a selling plan', code: 'unsupported_line', totalQuantity: 4,
      nodes: [syntheticCartLine, {
        ...syntheticOtherLine, merchandise: {
          ...syntheticOtherLine.merchandise, product: { ...syntheticOtherLine.merchandise.product, requiresSellingPlan: true },
        },
      }],
      pageInfo: syntheticPage,
    },
  ] as const)('rejects $name before projecting or resolving a cart', ({ code, totalQuantity, nodes, pageInfo }) => {
    const lineReferenceKey = Buffer.alloc(32);
    const state = { context: '00000000-0000-4000-8000-000000000001', revision: 1, lastIntentId: null, requiresReview: true, reviewToken: 'synthetic-review' };
    const complete = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: syntheticCart }).cart!;
    const input = { lineReferenceKey, products: [syntheticAlvaProduct], state };
    const lineRef = mapShopifyCartToAlvaV2({ cart: complete, ...input }).lines[0]!.lineRef;
    const cart = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: {
      ...syntheticCart, totalQuantity, lines: { nodes, pageInfo },
    } }).cart!;

    const error = new ShopifyCartMappingError(code);
    expect(() => mapShopifyCartToAlvaV2({ cart, ...input })).toThrowError(error);
    expect(() => resolveShopifyCartLine(cart, lineReferenceKey, lineRef, 'remove')).toThrowError(error);
  });

  it('fails closed on unmapped merchandise', () => {
    const state = { context: '00000000-0000-4000-8000-000000000001', revision: 1, lastIntentId: null, requiresReview: true, reviewToken: 'synthetic-review' };
    const cart = SHOPIFY_CART_OPERATIONS.read.dataSchema.parse({ cart: syntheticCart }).cart!;
    expect(() => mapShopifyCartToAlvaV2({ cart, lineReferenceKey: Buffer.alloc(32), products: [], state }))
      .toThrowError(new ShopifyCartMappingError('unmapped_variant'));
  });

  it('converts exact BRL decimal strings to minor units without floating point rounding', () => {
    expect(shopifyBrlMinor({ amount: '0', currencyCode: 'BRL' })).toBe(0);
    expect(shopifyBrlMinor({ amount: '12', currencyCode: 'BRL' })).toBe(1200);
    expect(shopifyBrlMinor({ amount: '12.3', currencyCode: 'BRL' })).toBe(1230);
    expect(shopifyBrlMinor({ amount: '12.34', currencyCode: 'BRL' })).toBe(1234);
    expect(shopifyBrlMinor({ amount: '90071992547409.91', currencyCode: 'BRL' })).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('preserves the opaque checkout URL when the configured HTTPS hostname matches', () => {
    for (const authority of ['checkout.example.invalid', 'CHECKOUT.example.invalid:443']) {
      const url = `https://${authority}/synthetic/%2f?key=synthetic%2Bvalue&one=1&one=2`;
      expect(validateShopifyCheckoutUrl(url, 'checkout.example.invalid')).toBe(url);
    }
  });

  it('rejects checkout URLs outside the configured HTTPS authority', () => {
    const hostname = 'checkout.example.invalid';
    for (const value of [
      'http://checkout.example.invalid/synthetic',
      '//checkout.example.invalid/synthetic',
      'https:///checkout.example.invalid/synthetic',
      'https://unrelated.example.invalid/synthetic',
      'https://checkout.example.invalid.unrelated.invalid/synthetic',
      'https://sub.checkout.example.invalid/synthetic',
      'https://checkout.example.invalid:8443/synthetic',
      'https://user:secret@checkout.example.invalid/synthetic',
      'https://@checkout.example.invalid/synthetic',
      'https://checkout.example.invalid@unrelated.example.invalid/synthetic',
      'https://%63heckout.example.invalid/synthetic',
      'https://checkout.example.invalid\\synthetic',
      'https://checkout.example.invalid/synthetic\n',
    ]) expect(validateShopifyCheckoutUrl(value, hostname)).toBeNull();
  });

  it('requires an explicit bare hostname before approving a checkout URL', () => {
    const url = 'https://checkout.example.invalid/synthetic';
    for (const hostname of [undefined, '', 'https://checkout.example.invalid']) {
      expect(validateShopifyCheckoutUrl(url, hostname)).toBeNull();
    }
    for (const malformed of [
      '*.example.invalid', 'checkout..example.invalid', 'check_out.example.invalid',
      'checkout.example.invalid.', 'checkout.example.invalid:443', 'localhost', '127.0.0.1', '[::1]',
    ]) {
      expect(validateShopifyCheckoutUrl(`https://${malformed}/synthetic`, malformed)).toBeNull();
    }
  });

  it('rejects invalid, negative, non-BRL, sub-cent, and unsafe-range money values', () => {
    for (const input of [
      null,
      { amount: 'NaN', currencyCode: 'BRL' },
      { amount: '-0.01', currencyCode: 'BRL' },
      { amount: '1.001', currencyCode: 'BRL' },
      { amount: '1.0001', currencyCode: 'BRL' },
      { amount: '1.00', currencyCode: 'USD' },
      { amount: '90071992547409.92', currencyCode: 'BRL' },
    ]) expect(() => shopifyBrlMinor(input)).toThrow();
  });

  it('parses a valid GraphQL envelope against the selected data schema', () => {
    const schema = z.object({ count: z.number().int() });
    expect(parseShopifyGraphql(schema, { data: { count: 3 } })).toEqual({ kind: 'ready', data: { count: 3 } });
    expect(parseShopifyGraphql(schema, { data: { count: 3, ignored: true } })).toEqual({ kind: 'ready', data: { count: 3 } });
  });

  it('reports top-level and partial GraphQL errors without accepting partial data', () => {
    const schema = z.object({ count: z.number().int() });
    expect(parseShopifyGraphql(schema, {
      data: { count: 3 }, errors: [{ message: 'Synthetic throttling', extensions: { code: 'THROTTLED' } }],
    })).toEqual({ kind: 'graphql_error', codes: ['THROTTLED'], hasPartialData: true });
    expect(parseShopifyGraphql(schema, {
      data: null, errors: [{ message: 'Synthetic unknown', extensions: { code: 'FUTURE_CODE' } }],
    })).toEqual({ kind: 'graphql_error', codes: ['unknown'], hasPartialData: false });
    expect(parseShopifyGraphql(schema, {
      errors: [{ message: 'Synthetic access error', extensions: { code: 'ACCESS_DENIED' } }],
    })).toEqual({ kind: 'graphql_error', codes: ['ACCESS_DENIED'], hasPartialData: false });
  });

  it('rejects malformed envelopes and missing or schema-invalid data', () => {
    const schema = z.object({ count: z.number().int() });
    for (const input of [
      null,
      {},
      { data: null },
      { data: { count: '3' } },
      { errors: [] },
      { data: { count: 3 }, errors: [] },
    ]) expect(parseShopifyGraphql(schema, input)).toEqual({ kind: 'invalid_response' });
  });
});
