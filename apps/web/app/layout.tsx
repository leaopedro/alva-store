import type { Metadata } from 'next';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';
import { StorefrontShell } from '../ui/storefront-shell';
import './globals.css';
export const metadata: Metadata = { title: storefrontBrand.metadata.title, description: storefrontBrand.metadata.description, icons: { icon: storefrontBrand.assets.favicon } };
function commerceMode() {
  const mode = process.env.ALVA_COMMERCE_MODE;
  return mode === 'shopify-preview' || mode === 'shopify-test' || mode === 'live' ? mode : 'fixture';
}
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" style={storefrontBrandStyle}><body><StorefrontShell commerceMode={commerceMode()}>{children}</StorefrontShell></body></html>;
}
