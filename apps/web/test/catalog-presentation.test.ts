import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Product } from '@alva/contracts';
import { catalogHref, isCanonicalQuery, normalizeCatalogQuery } from '../features/catalog/query';
import { formatPrice, permittedCatalogMedia, productPrice, validSwatch } from '../features/catalog/presentation';
import { ProductCard } from '../features/catalog/product-card';
import { ProductDetail } from '../features/product/product-detail';
import { BagPageContent } from '../features/cart/bag';
import { ShopStateProvider } from '../ui/shop-state';

function product(): Product {
  return { id: 'test', slug: 'test', name: 'Produto de teste', category: 'moda', description: '', images: [], tags: [], characteristics: [], decorativeSwatches: [], variants: [{ id: 'test-v1', sku: 'TEST-V1', options: [{ name: 'Tamanho', value: 'Único' }], price: { currency: 'BRL', minor: 8990 }, availability: 'available' }] };
}

describe('catalog URLs and presentation boundary', () => {
  it('canonicalizes unknown/repeated/default params and bounds escaped queries', () => {
    const query = normalizeCatalogQuery({ categoria: 'inventada', ordem: 'impossivel', q: ['  Biquíni & pratas  ', 'ignored'], unknown: 'discard' });
    expect(query).toEqual({ categoria: 'tudo', ordem: 'destaques', q: 'Biquíni & pratas' });
    expect(catalogHref(query)).toBe('/colecao?q=Biqu%C3%ADni+%26+pratas');
    expect(isCanonicalQuery({ q: 'Biquíni & pratas' }, query)).toBe(true);
    expect(isCanonicalQuery({ q: ['Biquíni & pratas'], ordem: 'destaques' }, query)).toBe(false);
    expect(normalizeCatalogQuery({ q: 'x'.repeat(200) }).q).toHaveLength(120);
  });
  it('keeps category, query and order together in the same home URL', () => {
    expect(catalogHref({ categoria: 'pratas', q: 'Lua', ordem: 'maior-preco' }, '/', true)).toBe('/?categoria=pratas&q=Lua&ordem=maior-preco#colecao');
  });
  it('permits exact local fixture paths and qualified HTTPS hosts only', () => {
    expect(permittedCatalogMedia('/fixtures/biquini-solar.webp')).toBe(true);
    expect(permittedCatalogMedia('https://approved.invalid/image.webp', ['approved.invalid'])).toBe(true);
    for (const value of ['javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//approved.invalid/image.webp', 'http://approved.invalid/image.webp', 'https://approved.invalid.evil.invalid/a', 'https://user:pass@approved.invalid/a', 'https://approved.invalid:444/a', '/fixtures/../secret.webp', '/fixtures/test.webp?redirect=x']) expect(permittedCatalogMedia(value, ['approved.invalid'])).toBe(false);
    expect(permittedCatalogMedia('https://approved.invalid/image.webp')).toBe(false);
  });
  it('formats integer cents and distinguishes a real range from a fixed price', () => {
    const item = product();
    expect(formatPrice(8990).replace(/\s/g, ' ')).toBe('R$ 89,90');
    expect(formatPrice(Number.MAX_SAFE_INTEGER).replace(/\s/g, ' ')).toBe('R$ 90.071.992.547.409,91');
    expect(productPrice(item)).toEqual({ minor: 8990, variable: false });
    item.variants.push({ ...item.variants[0]!, id: 'test-v2', price: { currency: 'BRL', minor: 21990 } });
    expect(productPrice(item)).toEqual({ minor: 8990, variable: true });
  });
  it('renders hostile names/tags as text and excludes unsafe media/style in actual card markup', () => {
    const item = product();
    item.name = '<script>globalThis.__alvaInjected=true</script>';
    item.tags = ['<a href="javascript:alert(1)">Oferta</a>'];
    item.images = [{ url: 'javascript:alert(1)', alt: '<svg onload=alert(1)>', width: 512, height: 512 }];
    item.decorativeSwatches = [{ label: 'unsafe', color: 'red;background-image:url(javascript:alert(1))' }, { label: 'valid', color: '#D75C2F' }];
    const html = renderToStaticMarkup(createElement(ShopStateProvider, null, createElement(ProductCard, { product: item })));
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;a href=');
    expect(html).not.toMatch(/<script|<img|background-image|href="javascript:/);
    expect(html).toContain('Imagem indisponível.');
    expect(html).toContain('background-color:#D75C2F');
    expect(validSwatch('red;background:url(x)')).toBe(false);
  });
  it('presents the Shopify preview price while disabling purchase and fixture cart controls', () => {
    const detail = renderToStaticMarkup(createElement(ShopStateProvider, {
      catalogPreview: true, children: createElement(ProductDetail, { product: product() }),
    }));
    expect(detail).toContain('R$ 89,90');
    expect(detail).toMatch(/<button[^>]*\bdisabled=""[^>]*>Adicionar à sacola<\/button>/);
    expect(detail).toContain('Prévia do catálogo Shopify');
    expect(detail).not.toContain('Produtos e preços ilustrativos');

    const bag = renderToStaticMarkup(createElement(ShopStateProvider, {
      catalogPreview: true, children: createElement(BagPageContent),
    }));
    expect(bag).toContain('Sacola e compras indisponíveis');
    expect(bag).not.toContain('Finalizar compra');
  });
});
