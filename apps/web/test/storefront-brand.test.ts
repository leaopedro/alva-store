import { describe, expect, it } from 'vitest';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';

describe('storefront brand configuration', () => {
  it('derives shared shop labels and metadata from the central identity', () => {
    expect(storefrontBrand.logo.alt).toContain(storefrontBrand.name);
    expect(storefrontBrand.metadata.title).toContain(storefrontBrand.name);
    expect(storefrontBrand.metadata.title).toContain(storefrontBrand.location.name);
    expect(storefrontBrand.copy.newsletterTitle).toContain(storefrontBrand.name);
    expect(storefrontBrand.copy.storeIllustrationCaption).toContain(storefrontBrand.name);
  });

  it('maps the configured palette and typography to the global CSS tokens', () => {
    expect(storefrontBrandStyle['--background-page']).toBe(storefrontBrand.theme.colors.page);
    expect(storefrontBrandStyle['--brand-coral']).toBe(storefrontBrand.theme.colors.coral);
    expect(storefrontBrandStyle['--brand-olive']).toBe(storefrontBrand.theme.colors.olive);
    expect(storefrontBrandStyle['--font-body']).toBe(storefrontBrand.theme.typography.body);
    expect(storefrontBrandStyle['--font-editorial']).toBe(storefrontBrand.theme.typography.editorial);
  });
});
