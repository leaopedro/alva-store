import type { Metadata } from 'next';
import { StorefrontShell } from '../ui/storefront-shell';
import './globals.css';
export const metadata: Metadata = { title: 'ALVA · Praia do Rosa — demonstração', description: 'Roupas, moda praia, pratas e acessórios. Loja de teste da ALVA Praia do Rosa; produtos, preços e imagens ilustrativos.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><a className="skip-link" href="#main-content">Pular para o conteúdo</a><StorefrontShell>{children}</StorefrontShell></body></html>;
}
