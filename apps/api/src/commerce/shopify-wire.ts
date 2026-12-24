import { isIP } from 'node:net';
import { z } from 'zod';

/** Storefront API documents and response schemas. This module does not perform I/O. */
export const SHOPIFY_STOREFRONT_VERSION = '2026-10' as const;

const OpaqueId = z.string().min(1);
const PageInfo = z.object({
  hasNextPage: z.boolean(),
  endCursor: z.string().min(1).nullable(),
}).refine(page => !page.hasNextPage || page.endCursor !== null);

function connection<Node extends z.ZodType>(node: Node) {
  return z.object({ nodes: z.array(node), pageInfo: PageInfo });
}

export const ShopifyMoneyV2Schema = z.object({
  amount: z.string().regex(/^-?\d+(?:\.\d+)?$/),
  currencyCode: z.string().regex(/^[A-Z]{3}$/),
});

/** Convert the serialized Decimal without rounding or passing through a float. */
export function shopifyBrlMinor(input: unknown): number {
  const parsed = ShopifyMoneyV2Schema.safeParse(input);
  if (!parsed.success || parsed.data.currencyCode !== 'BRL' || parsed.data.amount.startsWith('-')) {
    throw new Error('Unsupported Shopify BRL amount.');
  }
  const [whole = '', fraction = ''] = parsed.data.amount.split('.');
  if (/[^0]/.test(fraction.slice(2))) throw new Error('Shopify BRL amount has a fraction of a cent.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.slice(0, 2).padEnd(2, '0'));
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Shopify BRL amount exceeds the supported range.');
  return Number(minor);
}

const Image = z.object({
  url: z.url(),
  altText: z.string().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});
const CatalogProduct = z.object({
  id: OpaqueId,
  handle: z.string().min(1),
  title: z.string(),
  availableForSale: z.boolean(),
  featuredImage: Image.nullable(),
  priceRange: z.object({ minVariantPrice: ShopifyMoneyV2Schema, maxVariantPrice: ShopifyMoneyV2Schema }),
});
const ProductVariant = z.object({
  id: OpaqueId,
  sku: z.string().nullable(),
  selectedOptions: z.array(z.object({ name: z.string(), value: z.string() })),
  availableForSale: z.boolean(),
  currentlyNotInStock: z.boolean(),
  requiresComponents: z.boolean(),
  price: ShopifyMoneyV2Schema,
  compareAtPrice: ShopifyMoneyV2Schema.nullable(),
  image: Image.nullable(),
});
const DetailImage = Image.extend({
  url: z.string(),
  width: z.number().nullish(),
  height: z.number().nullish(),
});
const DetailProductId = z.string().regex(/^gid:\/\/shopify\/Product\/[^/?#\s]+$/);
const DetailVariant = ProductVariant.extend({
  id: z.string().regex(/^gid:\/\/shopify\/ProductVariant\/[^/?#\s]+$/),
  image: DetailImage.nullable(),
  product: z.object({ id: DetailProductId }),
});
const DetailProduct = CatalogProduct.extend({
  id: DetailProductId,
  featuredImage: DetailImage.nullable(),
  description: z.string(),
  tags: z.array(z.string()),
  requiresSellingPlan: z.boolean(),
  images: connection(DetailImage),
  variants: connection(DetailVariant).extend({
    pageInfo: PageInfo.safeExtend({ hasPreviousPage: z.boolean() }),
  }),
});
export type ShopifyProductDetail = z.infer<typeof DetailProduct>;

const pageInfoFields = 'hasNextPage endCursor';
const imageFields = 'url altText width height';
const moneyFields = 'amount currencyCode';
const catalogProductFragment = `
  fragment AlvaCatalogProduct on Product {
    id
    handle
    title
    availableForSale
    featuredImage { ${imageFields} }
    priceRange {
      minVariantPrice { ${moneyFields} }
      maxVariantPrice { ${moneyFields} }
    }
  }
`;

export const SHOPIFY_CATALOG_OPERATIONS = {
  browse: {
    document: `
      query AlvaShopifyBrowse(
        $first: Int!, $after: String, $country: CountryCode!,
        $sortKey: ProductSortKeys, $reverse: Boolean
      ) @inContext(country: $country) {
        products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {
          nodes { ...AlvaCatalogProduct }
          pageInfo { ${pageInfoFields} }
        }
      }
      ${catalogProductFragment}
    `,
    dataSchema: z.object({ products: connection(CatalogProduct) }),
  },
  collection: {
    document: `
      query AlvaShopifyCollection(
        $handle: String!, $first: Int!, $after: String, $country: CountryCode!,
        $sortKey: ProductCollectionSortKeys, $reverse: Boolean
      ) @inContext(country: $country) {
        collection(handle: $handle) {
          id
          handle
          products(first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {
            nodes { ...AlvaCatalogProduct }
            pageInfo { ${pageInfoFields} }
          }
        }
      }
      ${catalogProductFragment}
    `,
    dataSchema: z.object({ collection: z.object({
      id: OpaqueId,
      handle: z.string().min(1),
      products: connection(CatalogProduct),
    }).nullable() }),
  },
  search: {
    document: `
      query AlvaShopifySearch(
        $query: String!, $first: Int!, $after: String, $country: CountryCode!,
        $productFilters: [ProductFilter!], $sortKey: SearchSortKeys, $reverse: Boolean
      ) @inContext(country: $country) {
        search(
          query: $query, types: [PRODUCT], first: $first, after: $after,
          productFilters: $productFilters, sortKey: $sortKey, reverse: $reverse
        ) {
          nodes {
            __typename
            ...AlvaCatalogProduct
          }
          totalCount
          pageInfo { ${pageInfoFields} }
        }
      }
      ${catalogProductFragment}
    `,
    dataSchema: z.object({ search: connection(CatalogProduct.extend({ __typename: z.literal('Product') }))
      .extend({ totalCount: z.number().int().min(0).max(1000) }) }),
  },
  product: {
    document: `
      query AlvaShopifyProduct(
        $handle: String!, $country: CountryCode!, $imagesFirst: Int!, $imagesAfter: String,
        $variantsFirst: Int!, $variantsAfter: String
      ) @inContext(country: $country) {
        product(handle: $handle) {
          ...AlvaCatalogProduct
          description
          tags
          requiresSellingPlan
          images(first: $imagesFirst, after: $imagesAfter) {
            nodes { ${imageFields} }
            pageInfo { ${pageInfoFields} }
          }
          variants(first: $variantsFirst, after: $variantsAfter) {
            nodes {
              id
              sku
              selectedOptions { name value }
              availableForSale
              currentlyNotInStock
              requiresComponents
              price { ${moneyFields} }
              compareAtPrice { ${moneyFields} }
              image { ${imageFields} }
              product { id }
            }
            pageInfo { ${pageInfoFields} hasPreviousPage }
          }
        }
      }
      ${catalogProductFragment}
    `,
    dataSchema: z.object({ product: DetailProduct.nullable() }),
  },
} as const;

// Preserve the full Cart ID, including its secret key. Only the server may consume it.
const CartCapability = OpaqueId.brand<'ShopifyCartCapability'>();
const HttpsUrl = z.url({ protocol: /^https$/ });
const CheckoutHostname = z.hostname().refine(hostname =>
  hostname.includes('.') && !hostname.endsWith('.') && isIP(hostname) === 0,
);
// This validates URL syntax only. Use the configured-host check before handoff.
const CheckoutUrl = z.string().refine(value => {
  const url = HttpsUrl.safeParse(value);
  return url.success && url.data === value;
});

/** Validate against Railway's account-qualified hostname and preserve the provider URL verbatim. */
export function validateShopifyCheckoutUrl(value: string, configuredHostname: string | undefined): string | null {
  const configured = CheckoutHostname.safeParse(configuredHostname);
  if (!configured.success || /[^\x21-\x7E]|\\/.test(value) || !CheckoutUrl.safeParse(value).success) return null;

  const hostname = configured.data.toLowerCase();
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1]?.toLowerCase();
  // Raw authority matching rejects credentials and alternate spellings the URL parser normalizes.
  if (authority !== hostname && authority !== `${hostname}:443`) return null;
  return new URL(value).hostname === hostname ? value : null;
}

const DiscountApplication = z.object({
  __typename: z.string(),
  allocationMethod: z.string(),
  targetSelection: z.string(),
  targetType: z.string(),
  totalAllocatedAmount: ShopifyMoneyV2Schema,
  value: z.discriminatedUnion('__typename', [
    ShopifyMoneyV2Schema.extend({ __typename: z.literal('MoneyV2') }),
    z.object({ __typename: z.literal('PricingPercentageValue'), percentage: z.number() }),
  ]),
});
const BaseCartLine = z.object({
  id: OpaqueId,
  viewKey: z.string().min(1).nullable(),
  quantity: z.number().int().nonnegative(),
  attributes: z.array(z.object({ key: z.string() })),
  merchandise: z.object({
    __typename: z.literal('ProductVariant'),
    id: OpaqueId,
    availableForSale: z.boolean(),
    currentlyNotInStock: z.boolean(),
    requiresComponents: z.boolean(),
    selectedOptions: ProductVariant.shape.selectedOptions,
    image: Image.nullable(),
    product: z.object({ id: OpaqueId, title: z.string(), requiresSellingPlan: z.boolean() }),
  }),
  cost: z.object({
    amountPerQuantity: ShopifyMoneyV2Schema,
    compareAtAmountPerQuantity: ShopifyMoneyV2Schema.nullable(),
    subtotalAmount: ShopifyMoneyV2Schema,
    totalAmount: ShopifyMoneyV2Schema,
  }),
  discountAllocations: z.array(z.object({
    discountedAmount: ShopifyMoneyV2Schema,
    targetType: z.string(),
    sourceDiscountApplication: DiscountApplication,
  })),
});
const CartLine = z.discriminatedUnion('__typename', [
  BaseCartLine.extend({
    __typename: z.literal('CartLine'),
    instructions: z.object({ canRemove: z.boolean(), canUpdateQuantity: z.boolean() }),
    parentRelationship: z.object({ parent: z.object({ id: OpaqueId }) }).nullable(),
  }),
  // Grouped merchandise is outside ALVA's ordinary fixed-set model.
  BaseCartLine.extend({ __typename: z.literal('ComponentizableCartLine') }),
]);
export const ShopifyCartSnapshotSchema = z.object({
  id: CartCapability,
  totalQuantity: z.number().int().nonnegative(),
  cost: z.object({
    checkoutChargeAmount: ShopifyMoneyV2Schema,
    subtotalAmount: ShopifyMoneyV2Schema,
    subtotalAmountEstimated: z.boolean(),
    totalAmount: ShopifyMoneyV2Schema,
    totalAmountEstimated: z.boolean(),
  }),
  discountApplications: z.array(DiscountApplication),
  discountCodes: z.array(z.object({ code: z.string(), applicable: z.boolean() })),
  appliedGiftCards: z.array(z.object({
    lastCharacters: z.string().max(16), amountUsed: ShopifyMoneyV2Schema, balance: ShopifyMoneyV2Schema,
    presentmentAmountUsed: ShopifyMoneyV2Schema,
  })),
  lines: connection(CartLine),
});
export type ShopifyCartSnapshot = z.infer<typeof ShopifyCartSnapshotSchema>;
// Preserve Shopify's costs and permissions without imposing ALVA CartView's arithmetic or edit flag.
const CartMutationPayload = z.object({
  cart: ShopifyCartSnapshotSchema.nullable(),
  userErrors: z.array(z.object({ code: z.string().nullable(), field: z.array(z.string()).nullable(), message: z.string() })),
  warnings: z.array(z.object({ code: z.string(), message: z.string(), target: OpaqueId })),
}).nullable();

const cartFragments = `
  fragment AlvaCartDiscountApplication on BaseCartDiscountApplication {
    __typename
    allocationMethod
    targetSelection
    targetType
    totalAllocatedAmount { ${moneyFields} }
    value {
      __typename
      ... on MoneyV2 { ${moneyFields} }
      ... on PricingPercentageValue { percentage }
    }
  }

  fragment AlvaCartValues on Cart {
    id
    totalQuantity
    cost {
      checkoutChargeAmount { ${moneyFields} }
      subtotalAmount { ${moneyFields} }
      subtotalAmountEstimated
      totalAmount { ${moneyFields} }
      totalAmountEstimated
    }
    discountApplications { ...AlvaCartDiscountApplication }
    discountCodes { code applicable }
      appliedGiftCards {
        lastCharacters
        amountUsed { ${moneyFields} }
        balance { ${moneyFields} }
        presentmentAmountUsed { ${moneyFields} }
      }
  }

  fragment AlvaCartLineValues on BaseCartLine {
    __typename
    id
    viewKey
    quantity
    attributes { key }
    merchandise {
      __typename
      ... on ProductVariant {
        id
        availableForSale
        currentlyNotInStock
        requiresComponents
        selectedOptions { name value }
        image { ${imageFields} }
        product { id title requiresSellingPlan }
      }
    }
    cost {
      amountPerQuantity { ${moneyFields} }
      compareAtAmountPerQuantity { ${moneyFields} }
      subtotalAmount { ${moneyFields} }
      totalAmount { ${moneyFields} }
    }
    discountAllocations(lineLevelOnly: false) {
      discountedAmount { ${moneyFields} }
      targetType
      sourceDiscountApplication { ...AlvaCartDiscountApplication }
    }
    ... on CartLine {
      instructions { canRemove canUpdateQuantity }
      parentRelationship { parent { id } }
    }
  }
`;
const cartLinePageFields = `
  nodes { ...AlvaCartLineValues }
  pageInfo { ${pageInfoFields} }
`;
const cartMutationFields = `
  cart {
    ...AlvaCartValues
    lines(first: $linesFirst) { ${cartLinePageFields} }
  }
  userErrors { code field message }
  warnings { code message target }
`;

/** Private response shapes. A parsed mutation payload is not confirmation of a cart change. */
export const SHOPIFY_CART_OPERATIONS = {
  read: {
    document: `
      query AlvaShopifyCart($cartId: ID!, $linesFirst: Int!, $linesAfter: String) {
        cart(id: $cartId) {
          ...AlvaCartValues
          lines(first: $linesFirst, after: $linesAfter) { ${cartLinePageFields} }
        }
      }
      ${cartFragments}
    `,
    dataSchema: z.object({ cart: ShopifyCartSnapshotSchema.nullable() }),
  },
  create: {
    document: `
      mutation AlvaShopifyCartCreate($input: CartInput!, $linesFirst: Int!) {
        cartCreate(input: $input) { ${cartMutationFields} }
      }
      ${cartFragments}
    `,
    dataSchema: z.object({ cartCreate: CartMutationPayload }),
  },
  add: {
    document: `
      mutation AlvaShopifyCartAdd($cartId: ID!, $lines: [CartLineInput!]!, $linesFirst: Int!) {
        cartLinesAdd(cartId: $cartId, lines: $lines) { ${cartMutationFields} }
      }
      ${cartFragments}
    `,
    dataSchema: z.object({ cartLinesAdd: CartMutationPayload }),
  },
  update: {
    document: `
      mutation AlvaShopifyCartUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!, $linesFirst: Int!) {
        cartLinesUpdate(cartId: $cartId, lines: $lines) { ${cartMutationFields} }
      }
      ${cartFragments}
    `,
    dataSchema: z.object({ cartLinesUpdate: CartMutationPayload }),
  },
  remove: {
    // Shopify requires exactly one of lineIds or viewKeys. The caller resolves it from the current cart.
    document: `
      mutation AlvaShopifyCartRemove($cartId: ID!, $lineIds: [ID!], $viewKeys: [String!], $linesFirst: Int!) {
        cartLinesRemove(cartId: $cartId, lineIds: $lineIds, viewKeys: $viewKeys) { ${cartMutationFields} }
      }
      ${cartFragments}
    `,
    dataSchema: z.object({ cartLinesRemove: CartMutationPayload }),
  },
  checkout: {
    // Retrieve only at the explicit handoff. Verify the configured HTTPS host before redirecting.
    document: `
      query AlvaShopifyCartCheckout($cartId: ID!) {
        cart(id: $cartId) { checkoutUrl }
      }
    `,
    dataSchema: z.object({ cart: z.object({ checkoutUrl: CheckoutUrl }).nullable() }),
  },
} as const;

const TopLevelErrorCode = z.enum([
  'THROTTLED', 'ACCESS_DENIED', 'SHOP_INACTIVE', 'INTERNAL_SERVER_ERROR', 'MAX_COMPLEXITY_EXCEEDED',
]);
const GraphqlEnvelope = z.object({
  data: z.record(z.string(), z.unknown()).nullable().optional(),
  errors: z.array(z.object({
    message: z.string(),
    extensions: z.object({ code: z.unknown().optional() }).optional(),
  })).min(1).optional(),
}).refine(({ data, errors }) => errors !== undefined || (data !== undefined && data !== null));

type ShopifyGraphqlResult<Data> =
  | { kind: 'ready'; data: Data }
  | { kind: 'invalid_response' }
  | { kind: 'graphql_error'; codes: (z.infer<typeof TopLevelErrorCode> | 'unknown')[]; hasPartialData: boolean };

/** Reject partial data before the caller interprets any catalog or cart result. */
export function parseShopifyGraphql<Data>(dataSchema: z.ZodType<Data>, input: unknown): ShopifyGraphqlResult<Data> {
  const envelope = GraphqlEnvelope.safeParse(input);
  if (!envelope.success) return { kind: 'invalid_response' };
  const { data, errors } = envelope.data;
  if (errors) {
    return {
      kind: 'graphql_error',
      codes: errors.map(error => {
        const code = TopLevelErrorCode.safeParse(error.extensions?.code);
        return code.success ? code.data : 'unknown';
      }),
      hasPartialData: data !== null && data !== undefined,
    };
  }
  const parsed = dataSchema.safeParse(data);
  return parsed.success ? { kind: 'ready', data: parsed.data } : { kind: 'invalid_response' };
}
