import type { Metadata } from 'next';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';
import { isShopifyCatalogPreview } from '../server/config';
import { StorefrontShell } from '../ui/storefront-shell';
import './globals.css';
const catalogPreview = isShopifyCatalogPreview();
export const metadata: Metadata = { title: storefrontBrand.metadata.title, description: catalogPreview ? storefrontBrand.copy.catalogPreviewNotice : storefrontBrand.metadata.description, icons: { icon: storefrontBrand.assets.favicon } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" style={storefrontBrandStyle}><body><StorefrontShell catalogPreview={catalogPreview}>{children}</StorefrontShell></body></html>;
}
