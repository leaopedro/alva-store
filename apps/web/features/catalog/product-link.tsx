'use client';

import Link from 'next/link';
import type { Product } from '@alva/contracts';
import type { ReactNode } from 'react';
import { useOverlayManager } from '../../ui/overlay-context';

/** Single permanent-link boundary for T12's catalog-opened detail navigation. */
export function ProductLink({ product, children, className, onNavigate, label }: {
  product: Product; children: ReactNode; className?: string; onNavigate?: () => void; label?: string;
}) {
  const { openProduct } = useOverlayManager();
  return <Link href={`/produto/${encodeURIComponent(product.slug)}`} prefetch={false} scroll={false} className={className} aria-label={label} onClick={event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) { openProduct(product.slug); onNavigate?.(); }
  }} data-product-link={product.slug}>{children}</Link>;
}
