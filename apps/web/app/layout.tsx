import type { Metadata } from 'next';
import { SiteHeader } from '../ui/site-header';
import { SiteFooter } from '../ui/site-footer';
import './globals.css';
export const metadata: Metadata = { title: 'ALVA · Praia do Rosa — demonstração', description: 'Roupas, moda praia, pratas e acessórios. Loja de teste da ALVA Praia do Rosa; produtos, preços e imagens ilustrativos.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><a className="skip-link" href="#main-content">Pular para o conteúdo</a><SiteHeader/>{children}<SiteFooter/></body></html>;
}
