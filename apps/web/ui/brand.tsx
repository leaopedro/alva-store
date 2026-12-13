import Image from 'next/image';
import type { SVGProps } from 'react';
import { storefrontBrand } from '../config/storefront-brand';

export function Logo({ width = 94 }: { width?: number }) {
  return <Image src={storefrontBrand.logo.src} alt={storefrontBrand.logo.alt} width={width} height={width * storefrontBrand.logo.height / storefrontBrand.logo.width} unoptimized />;
}

export function Sun({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M32 0v25m0 14v25M0 32h25m14 0h25M9 9l18 18m10 10 18 18M9 55l18-18m10-10L55 9"/><circle cx="32" cy="32" r="2.5" fill="currentColor" stroke="none"/></svg>;
}

export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: 'search' | 'heart' | 'bag' | 'menu' | 'close' }) {
  const paths = {
    search: <><circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/></>,
    heart: <path d="M20.8 4.8a5.6 5.6 0 0 0-7.9 0L12 5.7l-.9-.9a5.6 5.6 0 0 0-7.9 7.9L12 21l8.8-8.3a5.6 5.6 0 0 0 0-7.9Z"/>,
    bag: <><path d="M4.5 7.5h15v14h-15z"/><path d="M8.5 8V6a3.5 3.5 0 0 1 7 0v2"/></>,
    menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
    close: <path d="m5 5 14 14M5 19 19 5"/>,
  };
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
