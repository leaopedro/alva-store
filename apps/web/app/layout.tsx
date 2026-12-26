import type { Metadata } from 'next';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';
import { isShopifyCatalogPreview, isShopifyTestMode } from '../server/config';
import { StorefrontShell } from '../ui/storefront-shell';
import './globals.css';
const catalogPreview = isShopifyCatalogPreview();
const shopifyTest = isShopifyTestMode();
export const metadata: Metadata = { title: storefrontBrand.metadata.title, description: catalogPreview ? storefrontBrand.copy.catalogPreviewNotice : storefrontBrand.metadata.description, icons: { icon: storefrontBrand.assets.favicon } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" style={storefrontBrandStyle}><body><StorefrontShell catalogPreview={catalogPreview} shopifyTest={shopifyTest}>{children}</StorefrontShell></body></html>;
}
