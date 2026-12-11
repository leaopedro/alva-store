'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { Product } from '@alva/contracts';
import { ProductDetail } from './product-detail';
import styles from './product-detail.module.css';

export function ProductOverlay({ product }: { product: Product }) {
  const router = useRouter();
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const focusable = () => [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex]:not([tabindex="-1"])') ?? [])];
    const first = focusable()[0];
    (first ?? dialog.current)?.focus();
    function keydown(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); router.back(); return; }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) { event.preventDefault(); dialog.current?.focus(); return; }
      const active = document.activeElement;
      if (event.shiftKey && (active === items[0] || active === dialog.current)) { event.preventDefault(); items.at(-1)?.focus(); }
      else if (!event.shiftKey && active === items.at(-1)) { event.preventDefault(); items[0]?.focus(); }
    }
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.documentElement.style.overflow = oldOverflow;
    };
  }, [router]);
  return <div className={styles.overlay} onMouseDown={event => { if (event.target === event.currentTarget) router.back(); }}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="product-title" tabIndex={-1} ref={dialog}>
      <button type="button" className={styles.close} aria-label="Fechar detalhe do produto" onClick={() => router.back()}>×</button>
      <ProductDetail product={product}/>
    </section>
  </div>;
}
