'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { Product } from '@alva/contracts';
import { SiteHeader } from './site-header';
import { SiteFooter } from './site-footer';
import { ProductOverlay } from '../features/product/product-overlay';
import { OverlayContext, type OverlayKind } from './overlay-context';
import { ShopStateProvider } from './shop-state';

export function StorefrontShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [requestedSlug, setRequestedSlug] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [productLoadError, setProductLoadError] = useState(false);
  const [productRetry, setProductRetry] = useState(0);
  const [activeOverlay, setActiveOverlay] = useState<OverlayKind>(null);
  const returnFocusSlug = useRef<string | null>(null);
  const previousPath = useRef(pathname);
  const lastOverlaySlug = useRef<string | null>(null);
  const lastProduct = useRef<Product | null>(null);
  const popNavigation = useRef(false);
  useEffect(() => {
    const markPop = () => { popNavigation.current = true; };
    window.addEventListener('popstate', markPop);
    return () => window.removeEventListener('popstate', markPop);
  }, []);
  const routeSlug = pathname.startsWith('/produto/') ? decodeURIComponent(pathname.slice('/produto/'.length)) : null;
  const openProduct = useCallback((slug: string) => {
    returnFocusSlug.current = slug;
    lastOverlaySlug.current = slug;
    setActiveOverlay('product');
    setProduct(null);
    setRequestedSlug(slug);
  }, []);
  const toggleMenu = useCallback(() => setActiveOverlay(current => current === 'menu' ? null : 'menu'), []);
  const closeMenu = useCallback(() => setActiveOverlay(current => current === 'menu' ? null : current), []);
  useEffect(() => {
    const cameFromPop = popNavigation.current;
    popNavigation.current = false;
    if (!routeSlug) {
      if (previousPath.current.startsWith('/produto/')) {
        setRequestedSlug(null); setProduct(null); setProductLoadError(false);
        setActiveOverlay(null);
        if (returnFocusSlug.current) {
          const slug = returnFocusSlug.current;
          returnFocusSlug.current = null;
          requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-product-link="${slug}"]`)?.focus());
        }
        if (!cameFromPop) lastOverlaySlug.current = null;
      }
      previousPath.current = pathname;
      return;
    }
    previousPath.current = pathname;
    if (requestedSlug !== routeSlug) {
      setProduct(null);
      if (cameFromPop && lastOverlaySlug.current === routeSlug && lastProduct.current?.slug === routeSlug) {
        setProduct(lastProduct.current);
        setRequestedSlug(routeSlug);
        setActiveOverlay('product');
      }
      return;
    }
    let active = true;
    setProduct(null);
    setProductLoadError(false);
    void fetch(`/api/products/${encodeURIComponent(routeSlug)}`).then(async response => {
      if (!response.ok) throw new Error('Product unavailable');
      return response.json() as Promise<Product>;
    }).then(value => { if (active) { lastProduct.current = value; setProduct(value); } }).catch(() => { if (active) setProductLoadError(true); });
    return () => { active = false; };
  }, [pathname, routeSlug, requestedSlug, productRetry]);
  const context = useMemo(() => ({ activeOverlay, openProduct, toggleMenu, closeMenu }), [activeOverlay, openProduct, toggleMenu, closeMenu]);
  return <ShopStateProvider><OverlayContext.Provider value={context}>
    <div id="site-background" data-product-overlay={activeOverlay === 'product' ? 'open' : undefined} inert={activeOverlay === 'product' ? true : undefined}><a className="skip-link" href="#main-content">Pular para o conteúdo</a><SiteHeader/>{children}<SiteFooter/></div>
    {activeOverlay === 'product' && requestedSlug === routeSlug && routeSlug && <ProductOverlay key={routeSlug} product={product} error={productLoadError} onRetry={() => setProductRetry(count => count + 1)}/>}
  </OverlayContext.Provider></ShopStateProvider>;
}
