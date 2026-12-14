'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
import type { Product } from '@alva/contracts';
import { useShopState } from '../../ui/shop-state';
import { ProductCard } from './product-card';
import controls from '../../ui/controls.module.css';
import styles from './catalog.module.css';
import { storefrontBrand } from '../../config/storefront-brand';

export function FavoriteCollection({ products }: { products: Product[] }) {
  const { favorites, favoritesReady, favoritesPersistent } = useShopState();
  const saved = products.filter(product => favorites.includes(product.id));
  const sectionRef = useRef<HTMLElement>(null);
  const pendingFocus = useRef<{ targetId: string | null; trigger: HTMLButtonElement; movedFocus: HTMLElement | null } | undefined>(undefined);
  useLayoutEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = undefined;
    if (pending.movedFocus?.isConnected) {
      if (document.activeElement === document.body) pending.movedFocus.focus();
      return;
    }
    if (document.activeElement !== pending.trigger && document.activeElement !== document.body) return;
    if (pending.targetId === null) {
      sectionRef.current?.querySelector<HTMLAnchorElement>('a[href="/colecao"]')?.focus();
      return;
    }
    const target = [...(sectionRef.current?.querySelectorAll<HTMLElement>('[data-product-id]') ?? [])]
      .find(card => card.dataset.productId === pending.targetId);
    target?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [saved.length]);
  function focusAfterRemoval(productId: string, trigger: HTMLButtonElement) {
    const index = saved.findIndex(product => product.id === productId);
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const movedFocus = active && active !== trigger && active !== document.body ? active : null;
    pendingFocus.current = { targetId: saved[index + 1]?.id ?? saved[index - 1]?.id ?? null, trigger, movedFocus };
  }
  return <section ref={sectionRef} aria-label="Produtos favoritos">
    {!favoritesPersistent && <p role="status">Os favoritos só ficam disponíveis enquanto esta página estiver aberta.</p>}
    {!favoritesReady ? <p role="status">Carregando favoritos…</p> : <>
    <p className={styles.count} role="status" aria-live="polite">Favoritos · {saved.length} {saved.length === 1 ? 'peça' : 'peças'}</p>
    {saved.length ? <div className={styles.grid}>{saved.map(product => <ProductCard key={product.id} product={product} onFavoriteRemoved={trigger => focusAfterRemoval(product.id, trigger)}/>)}</div> : <div className={styles.state}><h2>{storefrontBrand.copy.favoritesEmptyTitle}</h2><p>{storefrontBrand.copy.favoritesEmptyText}</p><Link href="/colecao" className={`${controls.button} ${controls.secondary}`}>Ver produtos</Link></div>}
    </>}
  </section>;
}
