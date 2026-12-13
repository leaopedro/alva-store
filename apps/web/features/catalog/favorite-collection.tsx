'use client';

import Link from 'next/link';
import type { Product } from '@alva/contracts';
import { useShopState } from '../../ui/shop-state';
import { ProductCard } from './product-card';
import controls from '../../ui/controls.module.css';
import styles from './catalog.module.css';
import { storefrontBrand } from '../../config/storefront-brand';

export function FavoriteCollection({ products }: { products: Product[] }) {
  const { favorites, favoritesReady, favoritesPersistent } = useShopState();
  const saved = products.filter(product => favorites.includes(product.id));
  return <section aria-label="Produtos favoritos">
    {!favoritesPersistent && <p role="status">Os favoritos só ficam disponíveis enquanto esta página estiver aberta.</p>}
    {!favoritesReady ? <p role="status">Carregando favoritos…</p> : <>
    <p className={styles.count} role="status" aria-live="polite">Favoritos · {saved.length} {saved.length === 1 ? 'peça' : 'peças'}</p>
    {saved.length ? <div className={styles.grid}>{saved.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className={styles.state}><h2>{storefrontBrand.copy.favoritesEmptyTitle}</h2><p>{storefrontBrand.copy.favoritesEmptyText}</p><Link href="/colecao" className={`${controls.button} ${controls.secondary}`}>Ver produtos</Link></div>}
    </>}
  </section>;
}
