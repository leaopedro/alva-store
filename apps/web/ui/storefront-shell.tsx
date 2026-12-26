'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { Product } from '@alva/contracts';
import { SiteHeader } from './site-header';
import { SiteFooter } from './site-footer';
import { ProductOverlay } from '../features/product/product-overlay';
import { BagDrawer } from '../features/cart/bag';
import { OverlayContext, type OverlayKind } from './overlay-context';
import { ShopStateProvider } from './shop-state';

function canRestoreFocus(element: HTMLElement | null) {
  if (!element?.isConnected || element.closest('[hidden], [inert]') || element.matches(':disabled')) return false;
  if (getComputedStyle(element).visibility !== 'visible') return false;
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0;
}

export function StorefrontShell({ children, catalogPreview, shopifyTest }: { children: ReactNode; catalogPreview: boolean; shopifyTest: boolean }) {
  const pathname = usePathname();
  const [requestedSlug, setRequestedSlug] = useState<string | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [productLoadError, setProductLoadError] = useState(false);
  const [productRetry, setProductRetry] = useState(0);
  const [activeOverlay, setActiveOverlay] = useState<Exclude<OverlayKind, 'bag'>>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagAdded, setBagAdded] = useState(false);
  const bagHistoryOpen = useRef(false);
  const bagClosing = useRef(false);
  const bagTrigger = useRef<HTMLElement | null>(null);
  const restoreBagFocus = useRef(false);
  const bagReturnSlug = useRef<string | null>(null);
  const returnFocusSlug = useRef<string | null>(null);
  const previousPath = useRef(pathname);
  const lastOverlaySlug = useRef<string | null>(null);
  const lastProduct = useRef<Product | null>(null);
  const popNavigation = useRef(false);
  useEffect(() => {
    function markPop(event: PopStateEvent) {
      const open = event.state?.alvaBag === true;
      if (!open && bagHistoryOpen.current) {
        restoreBagFocus.current = true;
        setBagAdded(false);
      }
      bagHistoryOpen.current = open;
      bagClosing.current = false;
      setBagOpen(open);
      popNavigation.current = true;
    }
    bagHistoryOpen.current = window.history.state?.alvaBag === true;
    setBagOpen(bagHistoryOpen.current);
    window.addEventListener('popstate', markPop);
    return () => window.removeEventListener('popstate', markPop);
  }, []);
  useEffect(() => {
    if (bagOpen || !restoreBagFocus.current) return;
    restoreBagFocus.current = false;
    let secondFrame = 0;
    const frame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => {
        const slug = bagReturnSlug.current;
        const product = slug ? document.querySelector<HTMLElement>(`[data-product-link="${CSS.escape(slug)}"]`) : null;
        const trigger = bagTrigger.current;
        const target = canRestoreFocus(product) ? product : canRestoreFocus(trigger) ? trigger : document.querySelector<HTMLElement>('[data-bag-trigger]');
        if (canRestoreFocus(target)) target?.focus({ preventScroll: true });
        bagReturnSlug.current = null;
      });
    });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(secondFrame); };
  }, [bagOpen]);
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
  const openBag = useCallback((trigger?: HTMLElement, confirmedAddition = false) => {
    if (confirmedAddition) setBagAdded(true);
    if (bagHistoryOpen.current) return;
    if (confirmedAddition && activeOverlay === 'product') {
      // The bag takes the product overlay's history entry. Closing it goes
      // directly back to the collection or search that opened the detail.
      const slug = lastOverlaySlug.current;
      bagReturnSlug.current = slug;
      bagTrigger.current = slug
        ? document.querySelector<HTMLElement>(`[data-product-link="${CSS.escape(slug)}"]`)
        : trigger ?? null;
      window.history.replaceState({ alvaBag: true }, '', window.location.href);
      lastOverlaySlug.current = null;
      setRequestedSlug(null);
      setActiveOverlay(null);
    } else {
      bagReturnSlug.current = null;
      bagTrigger.current = trigger ?? null;
      window.history.pushState({ alvaBag: true }, '', window.location.href);
    }
    bagHistoryOpen.current = true;
    setBagOpen(true);
    closeMenu();
  }, [activeOverlay, closeMenu]);
  const closeBag = useCallback(() => {
    if (bagHistoryOpen.current && !bagClosing.current) {
      bagClosing.current = true;
      window.history.back();
    }
  }, []);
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
  const context = useMemo(() => ({ activeOverlay: bagOpen ? 'bag' as const : activeOverlay, openProduct, openBag, toggleMenu, closeMenu }), [activeOverlay, bagOpen, openProduct, openBag, toggleMenu, closeMenu]);
  return <ShopStateProvider catalogPreview={catalogPreview} shopifyTest={shopifyTest}><OverlayContext.Provider value={context}>
    <div id="site-background" data-product-overlay={activeOverlay === 'product' ? 'open' : undefined} inert={activeOverlay === 'product' || bagOpen}><a className="skip-link" href="#main-content">Pular para o conteúdo</a><SiteHeader/>{children}<SiteFooter/></div>
    {activeOverlay === 'product' && requestedSlug === routeSlug && routeSlug && <ProductOverlay key={routeSlug} product={product} error={productLoadError} suspended={bagOpen} onRetry={() => setProductRetry(count => count + 1)}/>}
    {bagOpen && <BagDrawer onClose={closeBag} added={bagAdded}/>}
  </OverlayContext.Provider></ShopStateProvider>;
}
