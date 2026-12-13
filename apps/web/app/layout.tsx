import type { Metadata } from 'next';
import { storefrontBrand, storefrontBrandStyle } from '../config/storefront-brand';
import { StorefrontShell } from '../ui/storefront-shell';
import './globals.css';
export const metadata: Metadata = { title: storefrontBrand.metadata.title, description: storefrontBrand.metadata.description, icons: { icon: storefrontBrand.assets.favicon } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" style={storefrontBrandStyle}><body><StorefrontShell>{children}</StorefrontShell></body></html>;
}
