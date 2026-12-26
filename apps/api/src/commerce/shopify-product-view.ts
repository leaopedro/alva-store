import { ImageSchema, PRODUCT_IMAGE_LIMIT, ProductSchema, type Product } from '@alva/contracts';
import { shopifyBrlMinor, type ShopifyProductDetail } from './shopify-wire.js';

export class ShopifyProductMappingError extends Error {
  constructor(readonly code: 'incomplete_variants' | 'unsupported_product' | 'invalid_variant_identity' | 'invalid_variant_options' | 'missing_sku') {
    super(code);
  }
}

type SelectedOptions = Product['variants'][number]['options'];

export function normalizeShopifySelectedOptions(options: SelectedOptions, variantCount: number): SelectedOptions {
  const [option] = options;
  return variantCount === 1 && options.length === 1 && option?.name === 'Title' && option.value === 'Default Title'
    ? [] : options;
}

function productImages(product: ShopifyProductDetail, approvedMediaHosts: readonly string[]): Product['images'] {
  const images = new Map<string, Product['images'][number]>();
  for (const image of [product.featuredImage, ...product.images.nodes]) {
    if (!image || images.has(image.url) || /[\\\s]/u.test(image.url)) continue;
    const parsedUrl = URL.parse(image.url);
    const authority = /^https:\/\/([^/?#]+)/i.exec(image.url)?.[1]?.toLowerCase();
    if (!parsedUrl || !approvedMediaHosts.includes(parsedUrl.hostname) ||
        (authority !== parsedUrl.hostname && authority !== `${parsedUrl.hostname}:443`)) continue;
    const parsedImage = ImageSchema.safeParse({
      url: image.url, alt: image.altText ?? '', width: image.width, height: image.height,
    });
    if (parsedImage.success) {
      images.set(image.url, parsedImage.data);
      if (images.size === PRODUCT_IMAGE_LIMIT) break;
    }
  }
  return [...images.values()];
}

/** Projects one parsed Shopify detail response using the caller's approved category and image hosts. */
export function mapShopifyProductToAlva(input: {
  product: ShopifyProductDetail | null;
  category: Product['category'];
  approvedMediaHosts: readonly string[];
}): Product | null {
  const { product, category, approvedMediaHosts } = input;
  if (product === null) return null;
  const { nodes, pageInfo } = product.variants;
  if (pageInfo.hasPreviousPage || pageInfo.hasNextPage || nodes.length === 0) {
    throw new ShopifyProductMappingError('incomplete_variants');
  }
  if (product.requiresSellingPlan) throw new ShopifyProductMappingError('unsupported_product');

  const variantIds = new Set<string>();
  const skus = new Set<string>();
  const optionLabels = new Set<string>();
  const variants = nodes.map(variant => {
    if (variant.requiresComponents) throw new ShopifyProductMappingError('unsupported_product');
    if (!variant.sku?.trim()) throw new ShopifyProductMappingError('missing_sku');
    if (variant.product.id !== product.id || variantIds.has(variant.id) || skus.has(variant.sku)) {
      throw new ShopifyProductMappingError('invalid_variant_identity');
    }
    variantIds.add(variant.id);
    skus.add(variant.sku);
    const options = normalizeShopifySelectedOptions(variant.selectedOptions, nodes.length);
    const label = options.map(option => option.value).join(' · ').normalize('NFC').replace(/\s+/gu, ' ').trim();
    if (options.some(option => !option.name.trim() || !option.value.trim()) ||
        (nodes.length > 1 && (!label || optionLabels.has(label)))) {
      throw new ShopifyProductMappingError('invalid_variant_options');
    }
    optionLabels.add(label);
    return {
      id: variant.id,
      sku: variant.sku,
      options,
      price: { currency: 'BRL', minor: shopifyBrlMinor(variant.price) },
      availability: product.availableForSale && variant.availableForSale && !variant.currentlyNotInStock
        ? 'available' : 'unavailable',
    };
  });

  return ProductSchema.parse({
    id: product.id,
    slug: product.handle,
    name: product.title,
    category,
    description: product.description,
    images: productImages(product, approvedMediaHosts),
    variants,
    decorativeSwatches: [],
    tags: product.tags,
    characteristics: [],
  });
}
