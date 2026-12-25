'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { CartView } from '@alva/contracts';
import { storefrontBrand } from '../../config/storefront-brand';
import { Icon, Sun } from '../../ui/brand';
import controls from '../../ui/controls.module.css';
import { useModalDialog } from '../../ui/use-modal-dialog';
import { useShopState } from '../../ui/shop-state';
import { formatPrice } from '../catalog/presentation';
import { CatalogMedia } from '../catalog/product-media';
import { BagFeedback, bagEditingBlocked } from './bag-feedback';
import styles from './bag.module.css';

function BagLine({ view, line }: { view: CartView; line: CartView['lines'][number] }) {
  const { bag, cart } = useShopState();
  const optionId = useId();
  const locked = !line.editable || bagEditingBlocked(bag);
  const changeQuantity = (quantity: number, trigger?: HTMLButtonElement) => {
    const items = trigger?.closest<HTMLElement>(`.${styles.items}`);
    void cart.setQuantity(view, line.lineRef, quantity).then(confirmed => {
      if (quantity !== 0 || !confirmed || !items) return;
      if (document.activeElement !== document.body && document.activeElement !== trigger) return;
      requestAnimationFrame(() => {
        if (document.activeElement !== document.body && document.activeElement !== trigger) return;
        const next = items.querySelector<HTMLElement>(`.${styles.line} button:not(:disabled), button:not(:disabled), a[href]`);
        next?.focus();
      });
    });
  };
  return <li className={styles.line}>
    <div className={styles.media}><CatalogMedia image={line.image} name={line.name}/></div>
    <div className={styles.item}>
      <h2>{line.name}</h2>
      <p id={optionId}>{line.optionsLabel}</p>
      <p>{formatPrice(line.unitPrice.minor)} cada</p>
      {!line.valid && <p className={styles.lineWarning}>Esta opção está indisponível. Você pode reduzir a quantidade ou removê-la.</p>}
      {!line.editable && <p className={styles.lineWarning}>{line.editRestriction ?? 'Este item não pode ser alterado.'}</p>}
      {line.editable && <div className={styles.itemControls}>
        <div className={styles.quantity} role="group" aria-label={`Quantidade de ${line.name}`} aria-describedby={optionId}>
          <button type="button" aria-label={`Diminuir ${line.name}`} disabled={locked} onClick={event => changeQuantity(line.quantity - 1, event.currentTarget)}>−</button>
          <output aria-label="Quantidade">{line.quantity}</output>
          <button type="button" aria-label={`Aumentar ${line.name}`} disabled={locked || !line.valid || line.quantity >= 999} onClick={() => changeQuantity(line.quantity + 1)}>+</button>
        </div>
        <button type="button" className={styles.remove} disabled={locked} onClick={event => changeQuantity(0, event.currentTarget)}>Remover</button>
      </div>}
    </div>
    <strong className={styles.lineTotal}>{formatPrice(line.lineTotal.minor)}</strong>
  </li>;
}

function BagItems({ onClose, added = false }: { onClose?: () => void; added?: boolean }) {
  const { bag, commerceMode } = useShopState();
  const view = bag.cart;
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (!added) return;
    setAnnouncement('Adicionado à sacola.');
    const timeout = setTimeout(() => setAnnouncement(''), 3000);
    return () => clearTimeout(timeout);
  }, [added]);
  const message = view?.lines.length ? announcement : '';
  return <div className={styles.items}>
    <p className={styles.notice}>{commerceMode === 'shopify-preview' ? 'Prévia do catálogo Shopify. A sacola e o checkout estão desativados.' : commerceMode === 'shopify-test' ? 'Sacola de teste Shopify para Bikini 01. Pagamentos devem permanecer no modo de teste Appmax.' : storefrontBrand.copy.bagDemoNotice}</p>
    <p role="status" className={message ? styles.notice : 'sr-only'}>{message}</p>
    <BagFeedback/>
    {view?.requiresReview && <p role="status" className={styles.notice}>Revise os itens e valores da sacola antes de continuar.</p>}
    {view?.lines.length ? <ul className={styles.lines} aria-label="Itens da sacola" aria-busy={bag.working}>
      {view.lines.map(line => <BagLine key={line.lineRef} line={line} view={view}/>)}
    </ul> : view && !bag.issue && !bag.working && <section className={styles.empty}>
      <Sun className={styles.emptyIcon}/>
      <h2>{storefrontBrand.copy.bagEmptyTitle}</h2>
      <p>{storefrontBrand.copy.bagEmptyText}</p>
      {onClose
        ? <button type="button" className={`${controls.button} ${controls.secondary}`} onClick={onClose}>Ver produtos</button>
        : <Link href="/colecao" className={`${controls.button} ${controls.secondary}`}>Ver produtos</Link>}
    </section>}
  </div>;
}

function BagSummary({ onClose }: { onClose?: () => void }) {
  const { bag, cart, commerceMode } = useShopState();
  const noticeId = useId();
  const [checkoutWorking, setCheckoutWorking] = useState(false);
  if (!bag.cart?.lines.length) return null;
  const checkoutEnabled = commerceMode === 'shopify-test' && !bag.loading && !bag.working && !bag.pending && !bag.coolingDown && !bag.cart.locked && !bag.cart.requiresReview && bag.cart.lines.every(line => line.valid);
  async function beginCheckout() {
    if (!bag.cart || !checkoutEnabled) return;
    setCheckoutWorking(true);
    await cart.beginCheckout(bag.cart);
    setCheckoutWorking(false);
  }
  const notice = commerceMode === 'shopify-test'
    ? 'Você será direcionada ao checkout hospedado da Shopify em modo de teste.'
    : commerceMode === 'shopify-preview'
      ? 'A finalização está desativada na prévia do catálogo.'
      : 'A finalização está indisponível na demonstração.';
  return <section className={styles.summary} aria-label="Resumo da sacola">
    <p className={styles.subtotal}><span>Subtotal</span><strong>{formatPrice(bag.cart.subtotal.minor)}</strong></p>
    <p className={styles.notice}>Frete calculado na finalização.</p>
    <button type="button" className={`${controls.button} ${controls.primary} ${styles.checkout}`} disabled={!checkoutEnabled || checkoutWorking} aria-describedby={noticeId} onClick={() => { void beginCheckout(); }}>{checkoutWorking ? 'Abrindo checkout…' : 'Finalizar compra'}</button>
    <p className={styles.notice} id={noticeId}>{notice}</p>
    {onClose
      ? <button type="button" className={styles.continue} onClick={onClose}>Continuar comprando</button>
      : <Link href="/colecao" className={styles.continue}>Continuar comprando</Link>}
  </section>;
}

export function BagPageContent() {
  const { bag } = useShopState();
  return <main id="main-content" className={styles.main}>
    <h1>Sua sacola ({bag.cart?.units ?? 0})</h1>
    <BagItems/>
    <BagSummary/>
  </main>;
}

export function BagDrawer({ onClose, added }: { onClose: () => void; added: boolean }) {
  const { bag } = useShopState();
  const dialog = useRef<HTMLElement>(null);
  const title = useId();
  useModalDialog(dialog, onClose);
  return <div className={styles.overlay} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={styles.drawer} ref={dialog} role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1}>
      <header className={styles.drawerHeader}>
        <h2 id={title}>Sua sacola ({bag.cart?.units ?? 0})</h2>
        <button className={styles.close} type="button" aria-label="Fechar sacola" onClick={onClose}><Icon name="close"/></button>
      </header>
      <BagItems onClose={onClose} added={added}/>
      <BagSummary onClose={onClose}/>
    </section>
  </div>;
}
