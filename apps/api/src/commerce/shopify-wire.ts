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
const DetailProduct = CatalogProduct.extend({
  description: z.string(),
  tags: z.array(z.string()),
  requiresSellingPlan: z.boolean(),
  images: connection(Image),
  variants: connection(ProductVariant),
});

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
            }
            pageInfo { ${pageInfoFields} }
          }
        }
      }
      ${catalogProductFragment}
    `,
    dataSchema: z.object({ product: DetailProduct.nullable() }),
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

/** Partial data is never returned as a successful catalog response. */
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
