'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Icon, Logo, Sun } from './brand';
import { storefrontBrand } from '../config/storefront-brand';
import { categories, collectionHref } from './navigation';
import { useOverlayManager } from './overlay-context';
import styles from './site-header.module.css';

export function SiteHeader() {
  const { activeOverlay, toggleMenu, closeMenu } = useOverlayManager();
  const menuOpen = activeOverlay === 'menu';
  const menuButton = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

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
          <button className={`${styles.iconButton} ${styles.favorite}`} type="button" disabled aria-label={`${storefrontBrand.copy.favoritesLabel} — ${storefrontBrand.copy.favoritesUnavailable}`} title={storefrontBrand.copy.favoriteActionTitle}><Icon name="heart"/></button>
          <button className={styles.iconButton} type="button" disabled aria-label={`${storefrontBrand.copy.bagLabel} — ${storefrontBrand.copy.bagUnavailable}`} title={storefrontBrand.copy.purchasesUnavailableTitle}><Icon name="bag"/><span className={styles.badge} aria-hidden="true">0</span></button>
        </div>
      </div>
      <nav id="mobile-menu" className={styles.mobileNav} aria-label="Menu mobile" hidden={!menuOpen}>
        {links}
        <button type="button" disabled>{storefrontBrand.copy.mobileFavoritesUnavailable}</button>
      </nav>
    </header>
  </>;
}
