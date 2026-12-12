import { describe, expect, it } from 'vitest';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';

describe('storefront brand configuration', () => {
  it('derives shared shop labels and metadata from the central identity', () => {
    expect(storefrontBrand.logo.alt).toContain(storefrontBrand.name);
    expect(storefrontBrand.assets.favicon).toMatch(/^\/brand\//);
    expect(storefrontBrand.metadata.title).toContain(storefrontBrand.name);
    expect(storefrontBrand.metadata.title).toContain(storefrontBrand.location.name);
    expect(storefrontBrand.copy.newsletterTitle).toContain(storefrontBrand.name);
    expect(storefrontBrand.copy.catalogDemoNotice).toBeTruthy();
    expect(storefrontBrand.copy.searchDemoNotice).toBeTruthy();
    expect(storefrontBrand.copy.productDemoNotice).toContain('Produtos e preços ilustrativos');
    expect(storefrontBrand.copy.favoriteAddLabel('Produto')).toContain('Produto');
    expect(storefrontBrand.copy.bagDemoNotice).toContain('Nenhum pagamento será cobrado');
    expect(storefrontBrand.copy.newsletterUnavailableNotice).toContain('Demonstração');
    expect(storefrontBrand.copy.storeIllustrationCaption).toContain(storefrontBrand.name);
  });

  it('maps the configured palette and typography to the global CSS tokens', () => {
    expect(storefrontBrandStyle['--background-page']).toBe(storefrontBrand.theme.colors.page);
    expect(storefrontBrandStyle['--brand-coral']).toBe(storefrontBrand.theme.colors.coral);
    expect(storefrontBrandStyle['--brand-olive']).toBe(storefrontBrand.theme.colors.olive);
    const normalizedOverlayText = storefrontBrand.theme.colors.overlayText.replace('#', '');
    const overlayRgb = Number.parseInt(normalizedOverlayText, 16);
    const expectedOverlayLabelBackground = `rgba(${(overlayRgb >> 16) & 255}, ${(overlayRgb >> 8) & 255}, ${overlayRgb & 255}, .72)`;
    expect(storefrontBrandStyle['--overlay-label-background']).toBe(expectedOverlayLabelBackground);
    expect(storefrontBrandStyle['--font-body']).toBe(storefrontBrand.theme.typography.body);
    expect(storefrontBrandStyle['--font-editorial']).toBe(storefrontBrand.theme.typography.editorial);
  });
});
