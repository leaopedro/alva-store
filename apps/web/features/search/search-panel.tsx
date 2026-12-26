'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CatalogResponseSchema, type CatalogResponse } from '@alva/contracts';
import { storefrontBrand } from '../../config/storefront-brand';
import controls from '../../ui/controls.module.css';
import { useShopState } from '../../ui/shop-state';
import { ProductLink } from '../catalog/product-link';
import { ProductMedia } from '../catalog/product-media';
import { formatPrice, productPrice } from '../catalog/presentation';
import { catalogHref, defaultCatalogQuery } from '../catalog/query';
import styles from './search.module.css';

type SearchState = { kind: 'idle' } | { kind: 'loading'; query: string }
  | { kind: 'ready'; query: string; data: CatalogResponse }
  | { kind: 'error'; query: string; retryAt: number; offline?: boolean };

function SearchRetry({ retryAt, onRetry }: { retryAt: number; onRetry: () => void }) {
  const [waiting, setWaiting] = useState(() => retryAt > Date.now());
  useEffect(() => {
    const remaining = retryAt - Date.now();
    setWaiting(remaining > 0);
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setWaiting(false), remaining);
    return () => window.clearTimeout(timer);
  }, [retryAt]);
  return <button type="button" disabled={waiting} className={`${controls.button} ${controls.secondary}`} onClick={onRetry}>{waiting ? 'Aguarde um momento' : 'Tentar novamente'}</button>;
}

/** T12 may place this surface inside its managed search dialog. */
export function SearchPanel({ initialQuery = '', autoFocus = true, onNavigate, heading = 'h2', titleId }: {
  initialQuery?: string; autoFocus?: boolean; onNavigate?: () => void; heading?: 'h1' | 'h2'; titleId?: string;
}) {
  const { catalogPreview, shopifyTest } = useShopState();
  const router = useRouter();
  const inputId = useId();
  const [text, setText] = useState(initialQuery.slice(0, 120));
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  const [retry, setRetry] = useState(0);
  const generation = useRef(0);
  const blockedUntil = useRef(0);
  const query = text.trim();
  const Title = heading;

  useEffect(() => {
    const savedQuery = new URLSearchParams(window.location.search).get('q');
    if (savedQuery && savedQuery.slice(0, 120) !== initialQuery) setText(savedQuery.slice(0, 120));
  }, [initialQuery]);

  useEffect(() => {
    const current = ++generation.current;
    if (!query) return;
    const controller = new AbortController();
    let active = true;
    const timer = window.setTimeout(async () => {
      if (blockedUntil.current > Date.now()) {
        setState({ kind: 'error', query, retryAt: blockedUntil.current });
        return;
      }
      setState({ kind: 'loading', query });
      try {
        const response = await fetch(`/api/catalog?${new URLSearchParams({ q: query })}`, { signal: controller.signal, cache: 'no-store', credentials: 'same-origin', headers: { accept: 'application/json' } });
        if (!active || current !== generation.current) return;
        if (response.status === 429) {
          const value = response.headers.get('retry-after');
          const seconds = value && /^\d{1,4}$/.test(value) ? Math.min(Number(value), 3600) : 1;
          blockedUntil.current = Date.now() + seconds * 1000;
          setState({ kind: 'error', query, retryAt: blockedUntil.current });
          return;
        }
        if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) throw new Error('Search unavailable.');
        const result = CatalogResponseSchema.safeParse(await response.json());
        if (!result.success) throw new Error('Search unavailable.');
        if (active && current === generation.current) setState({ kind: 'ready', query, data: result.data });
      } catch {
        if (active && current === generation.current && !controller.signal.aborted) setState({ kind: 'error', query, retryAt: 0, offline: !navigator.onLine });
      }
    }, 300);
    return () => { active = false; window.clearTimeout(timer); controller.abort(); };
  }, [query, retry]);

  const visible = state.kind !== 'idle' && state.query === query ? state : null;
  return <section className={styles.panel} aria-labelledby={titleId || `${inputId}-title`}>
    <p className={controls.eyebrow}>BUSCA</p>
    <Title id={titleId || `${inputId}-title`} className={styles.title}>O que você está procurando?</Title>
    <p className={styles.demo}>{catalogPreview ? storefrontBrand.copy.catalogPreviewNotice : shopifyTest ? storefrontBrand.copy.shopifyTestNotice : storefrontBrand.copy.searchDemoNotice}</p>
    <form className={styles.form} onSubmit={event => {
      event.preventDefault();
      if (blockedUntil.current > Date.now()) { setState({ kind: 'error', query, retryAt: blockedUntil.current }); return; }
      onNavigate?.();
      router.push(catalogHref({ ...defaultCatalogQuery, q: query }));
    }}>
      <label className="sr-only" htmlFor={inputId}>Pesquisar produtos</label>
      <input id={inputId} type="search" value={text} maxLength={120} onChange={event => setText(event.target.value)} placeholder="Biquíni, prata, kimono…" autoComplete="off" autoFocus={autoFocus} aria-describedby={`${inputId}-status`}/>
      <button type="submit" className={`${controls.button} ${controls.primary}`}>Buscar</button>
    </form>
    <div id={`${inputId}-status`} role="status" aria-live="polite" className={styles.status}>
      {visible?.kind === 'loading' && 'Buscando…'}
      {visible?.kind === 'ready' && (visible.data.total ? `${visible.data.total} ${visible.data.total === 1 ? 'peça encontrada' : 'peças encontradas'}.` : 'Nenhum produto encontrado.')}
      {visible?.kind === 'error' && (visible.offline ? 'Sem conexão com a internet. Tente novamente.' : 'Não foi possível buscar agora. Tente novamente.')}
    </div>
    {visible?.kind === 'error' && <SearchRetry retryAt={visible.retryAt} onRetry={() => setRetry(value => value + 1)}/>}
    {visible?.kind === 'ready' && visible.data.products.length > 0 && <ul className={styles.suggestions} aria-label="Sugestões de produtos">{visible.data.products.map(product => {
      const price = productPrice(product);
      return <li key={product.id}><ProductLink product={product} className={styles.suggestion} onNavigate={() => {
        if (query) {
          const url = new URL(window.location.href);
          url.search = new URLSearchParams({ q: query }).toString();
          window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
        }
        onNavigate?.();
      }}><span className={styles.thumbnail}><ProductMedia product={product}/></span><span className={styles.suggestionText}><strong>{product.name}</strong><span>{price.variable ? 'A partir de ' : ''}{formatPrice(price.minor)}</span></span></ProductLink></li>;
    })}</ul>}
  </section>;
}
