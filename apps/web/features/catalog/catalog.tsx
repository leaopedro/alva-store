'use client';

import Link from 'next/link';
import { useOptimistic, useTransition, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { CatalogQuery } from '@alva/contracts';
import { categories } from '../../ui/navigation';
import { useShopState } from '../../ui/shop-state';
import controls from '../../ui/controls.module.css';
import { ProductCard } from './product-card';
import { catalogHref, defaultCatalogQuery } from './query';
import { CatalogSkeleton } from './catalog-loading';
import type { CatalogResult } from './types';
import { CatalogRetry } from './catalog-retry';
import { storefrontBrand } from '../../config/storefront-brand';
import styles from './catalog.module.css';

export function Catalog({ query, result, base = '/colecao' }: { query: CatalogQuery; result: CatalogResult; base?: '/' | '/colecao' }) {
  const { catalogPreview, shopifyTest } = useShopState();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [currentQuery, setCurrentQuery] = useOptimistic(query);
  const hrefFor = (next: CatalogQuery) => catalogHref(next, base, base === '/');
  function navigate(next: CatalogQuery) {
    startTransition(() => { setCurrentQuery(next); router.push(hrefFor(next), { scroll: false }); });
  }
  function follow(event: MouseEvent<HTMLAnchorElement>, next: CatalogQuery) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault(); navigate(next);
  }
  const allCategories = [{ value: 'tudo' as const, label: 'Tudo' }, ...categories];
  return <div>
    <p className={styles.demo}>{catalogPreview ? storefrontBrand.copy.catalogPreviewNotice : shopifyTest ? storefrontBrand.copy.shopifyTestNotice : storefrontBrand.copy.catalogDemoNotice}</p>
    <div className={styles.toolbar}>
      <nav aria-label="Filtrar por categoria" className={styles.filters}>{allCategories.map(category => {
        const next = { ...currentQuery, categoria: category.value };
        return <Link key={category.value} prefetch={false} href={hrefFor(next)} scroll={false} className={styles.filter} aria-current={currentQuery.categoria === category.value ? 'true' : undefined} onClick={event => follow(event, next)}>{category.label}</Link>;
      })}</nav>
      <div className={styles.summary}>
        <p className={styles.count} role="status" aria-live="polite">{pending ? 'Carregando…' : result.ok ? `${result.data.total} ${result.data.total === 1 ? 'peça' : 'peças'}` : '—'}</p>
        <label><span className="sr-only">Ordenar produtos</span><select className={styles.sort} value={currentQuery.ordem} onChange={event => navigate({ ...currentQuery, ordem: event.target.value as CatalogQuery['ordem'] })}><option value="destaques">Destaques</option><option value="menor-preco">Menor preço</option><option value="maior-preco">Maior preço</option></select></label>
      </div>
    </div>
    {currentQuery.q && <div className={styles.query}><p>Resultados para “{currentQuery.q}”</p><Link className={controls.textLink} href={hrefFor({ ...currentQuery, q: '' })} scroll={false} onClick={event => follow(event, { ...currentQuery, q: '' })}>Limpar busca</Link></div>}
    <div aria-busy={pending}>
      {pending ? <CatalogSkeleton count={result.ok ? result.data.products.length || 6 : 6}/> : !result.ok ? <div className={styles.state}><h3>Não foi possível carregar os produtos.</h3><CatalogRetry retryAfterSeconds={result.retryAfterSeconds}/></div> : result.data.total === 0 ? <div className={styles.state}><h3>Nenhum produto encontrado.</h3><p>Tente outra busca ou categoria.</p><Link className={`${controls.button} ${controls.secondary}`} href={hrefFor(defaultCatalogQuery)} scroll={false} onClick={event => follow(event, defaultCatalogQuery)}>Ver todos os produtos</Link></div> : <div className={styles.grid}>{result.data.products.map(product => <ProductCard key={product.id} product={product}/>)}</div>}
    </div>
  </div>;
}
