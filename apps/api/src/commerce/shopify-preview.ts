import type { Product } from '@alva/contracts';
import type { ShopifyPreviewConfig } from '../config.js';
import { CommerceRateLimitedError, CommerceUnavailableError, type CommerceAdapter } from './adapter.js';
import { filterCatalogProducts } from './catalog-query.js';
import { mapShopifyProductToAlva } from './shopify-product-view.js';
import { sendShopifyBuyerOperation, type ShopifyFetch } from './shopify-transport.js';
import { SHOPIFY_CATALOG_OPERATIONS } from './shopify-wire.js';

export function createShopifyPreviewAdapter(config: ShopifyPreviewConfig, send: ShopifyFetch): CommerceAdapter {
  const {
    ALVA_SHOPIFY_STORE_DOMAIN: shopDomain,
    SHOPIFY_STOREFRONT_PRIVATE_TOKEN: privateToken,
    ALVA_SHOPIFY_PREVIEW_PRODUCT_HANDLE: handle,
    ALVA_SHOPIFY_PREVIEW_PRODUCT_SKU: sku,
    ALVA_SHOPIFY_PREVIEW_PRODUCT_CATEGORY: category,
  } = config;

  async function readApprovedProduct(buyerIp?: string): Promise<Product> {
    const response = await sendShopifyBuyerOperation({ shopDomain, privateToken }, {
      buyerIp,
      operation: SHOPIFY_CATALOG_OPERATIONS.product,
      variables: { handle, country: 'BR', imagesFirst: 1, variantsFirst: 1 },
    }, send);
    if (response.kind === 'http_error' && response.status === 429) throw new CommerceRateLimitedError();
    if (response.kind === 'graphql_error' && response.codes.includes('THROTTLED')) throw new CommerceRateLimitedError();
    if (response.kind !== 'ready') throw new CommerceUnavailableError();
    const product = mapShopifyProductToAlva({ product: response.data.product, category, approvedMediaHosts: [] });
    if (!product || product.slug !== handle || product.variants.length !== 1 || product.variants[0]?.sku !== sku) {
      throw new CommerceUnavailableError();
    }
    return product;
  }

  return {
    mode: 'shopify-preview',
    async catalog(query, buyerIp) {
      const products = query.categoria === 'tudo' || query.categoria === category
        ? filterCatalogProducts([await readApprovedProduct(buyerIp)], query)
        : [];
      return { products, total: products.length, nextCursor: null };
    },
    async product(slug, buyerIp) {
      return slug === handle ? readApprovedProduct(buyerIp) : null;
    },
  };
}
