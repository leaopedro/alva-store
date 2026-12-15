'use client';

import Link from 'next/link';
import { useEffect, useRef, type MouseEvent } from 'react';
import { Icon, Logo, Sun } from './brand';
import { storefrontBrand } from '../config/storefront-brand';
import { categories, collectionHref } from './navigation';
import { useOverlayManager } from './overlay-context';
import styles from './site-header.module.css';
import { useShopState } from './shop-state';

export function SiteHeader() {
  const { activeOverlay, toggleMenu, closeMenu, openBag } = useOverlayManager();
  const { favorites, bag } = useShopState();
  const units = bag.cart?.units ?? 0;
  const menuOpen = activeOverlay === 'menu';
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  function handleBagLink(event: MouseEvent<HTMLAnchorElement>, returnToMenu = false) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openBag(returnToMenu ? menuButton.current ?? event.currentTarget : event.currentTarget);
  }

  useEffect(() => {
    if (!menuOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') { closeMenu(); menuButton.current?.focus(); }
    }
    function closeOutside(event: PointerEvent) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) closeMenu();
    }
    const desktop = window.matchMedia('(min-width: 901px)');
    function closeOnDesktop() { if (desktop.matches) closeMenu(); }
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOutside);
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerdown', closeOutside);
      desktop.removeEventListener('change', closeOnDesktop);
    };
  }, [menuOpen, closeMenu]);

  const links = <><Link href={collectionHref()} onClick={closeMenu}>Novidades</Link>{categories.map(category => <Link key={category.value} href={collectionHref(category.value)} onClick={closeMenu}>{category.label}</Link>)}</>;

  return <>
    <div className={styles.topbar}><Sun/><span>{storefrontBrand.location.short}</span><Sun/></div>
    <header className={styles.header} ref={header}>
      <div className={styles.row}>
        <nav className={styles.desktopNav} aria-label="Navegação principal">{links}</nav>
        <button ref={menuButton} type="button" className={`${styles.iconButton} ${styles.menuButton}`} aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'} aria-controls="mobile-menu" aria-expanded={menuOpen} onClick={toggleMenu}><Icon name={menuOpen ? 'close' : 'menu'}/></button>
        <Link className={styles.logo} href="/" aria-label={`${storefrontBrand.name} · Voltar à página inicial`} onClick={closeMenu}><Logo/></Link>
        <div className={styles.actions}>
          <Link className={styles.iconButton} href="/busca" aria-label="Pesquisar produtos" title="Pesquisar produtos" onClick={closeMenu}><Icon name="search"/></Link>
          <Link className={`${styles.iconButton} ${styles.favorite}`} href="/favoritos" aria-label={`${storefrontBrand.copy.favoritesLabel} (${favorites.length})`} title={storefrontBrand.copy.favoritesLabel} onClick={closeMenu}><Icon name="heart"/><span className={styles.badge} aria-hidden="true">{favorites.length}</span></Link>
          <Link className={styles.iconButton} href="/sacola" aria-label={`${storefrontBrand.copy.bagLabel} (${units})`} aria-haspopup="dialog" title={storefrontBrand.copy.bagLabel} onClick={handleBagLink} data-bag-trigger><Icon name="bag"/><span className={styles.badge} aria-hidden="true">{units}</span></Link>
        </div>
      </div>
      <nav id="mobile-menu" className={styles.mobileNav} aria-label="Menu mobile" hidden={!menuOpen}>
        {links}
        <Link href="/favoritos" onClick={closeMenu}>Meus favoritos ({favorites.length})</Link>
        <Link href="/sacola" aria-haspopup="dialog" onClick={event => handleBagLink(event, true)}>Minha sacola ({units})</Link>
      </nav>
    </header>
  </>;
}
