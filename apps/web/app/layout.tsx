import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'ALVA — ambiente de demonstração', description: 'Fundação local da ALVA Praia do Rosa. Produtos e preços ilustrativos.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-BR"><body>{children}</body></html>; }
