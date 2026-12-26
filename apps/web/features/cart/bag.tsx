'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import type { CartViewV2 } from '@alva/contracts';
import { storefrontBrand } from '../../config/storefront-brand';
import { Icon, Sun } from '../../ui/brand';
import controls from '../../ui/controls.module.css';
import { useModalDialog } from '../../ui/use-modal-dialog';
import { useShopState } from '../../ui/shop-state';
import { formatPrice } from '../catalog/presentation';
import { CatalogMedia } from '../catalog/product-media';
import { BagFeedback, bagEditingBlocked } from './bag-feedback';
import styles from './bag.module.css';

function BagLine({ view, line }: { view: CartViewV2; line: CartViewV2['lines'][number] }) {
  const { bag, cart } = useShopState();
  const optionId = useId();
  const locked = bagEditingBlocked(bag);
  const canReduce = !locked && line.canUpdateQuantity && line.quantity > 1;
  const canRemove = !locked && line.canRemove;
  const unavailableMessage = canReduce && canRemove
    ? 'Esta opção está indisponível. Você pode reduzir a quantidade ou removê-la.'
    : canReduce
      ? 'Esta opção está indisponível. Você pode reduzir a quantidade.'
      : canRemove
        ? 'Esta opção está indisponível. Você pode removê-la.'
        : 'Esta opção está indisponível e não pode ser alterada agora.';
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
      <p>{formatPrice(line.cost.amountPerQuantity.minor)} cada · subtotal {formatPrice(line.cost.subtotalAmount.minor)}</p>
      {line.discountAllocations.map((allocation, index) => <p key={`${allocation.targetType}-${index}`} className={styles.notice}>Desconto neste item: −{formatPrice(allocation.amount.minor)}</p>)}
      {!line.valid && <p className={styles.lineWarning}>{unavailableMessage}</p>}
      {!line.canUpdateQuantity && !line.canRemove && <p className={styles.lineWarning}>{line.editRestriction ?? 'Este item não pode ser alterado.'}</p>}
      {(line.canUpdateQuantity || line.canRemove) && <div className={styles.itemControls}>
        <div className={styles.quantity} role="group" aria-label={`Quantidade de ${line.name}`} aria-describedby={optionId}>
          <button type="button" aria-label={`Diminuir ${line.name}`} disabled={line.quantity === 1 ? !canRemove : !canReduce} onClick={event => changeQuantity(line.quantity - 1, event.currentTarget)}>−</button>
          <output aria-label="Quantidade">{line.quantity}</output>
          <button type="button" aria-label={`Aumentar ${line.name}`} disabled={locked || !line.canUpdateQuantity || !line.valid || line.quantity >= 999} onClick={() => changeQuantity(line.quantity + 1)}>+</button>
        </div>
        {line.canRemove && <button type="button" className={styles.remove} disabled={locked} onClick={event => changeQuantity(0, event.currentTarget)}>Remover</button>}
      </div>}
    </div>
    <strong className={styles.lineTotal}>{formatPrice(line.cost.totalAmount.minor)}</strong>
  </li>;
}

function BagItems({ onClose, added = false }: { onClose?: () => void; added?: boolean }) {
  const { bag, catalogPreview, shopifyTest } = useShopState();
  const view = bag.cart;
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    if (!added) return;
    setAnnouncement('Adicionado à sacola.');
    const timeout = setTimeout(() => setAnnouncement(''), 3000);
    return () => clearTimeout(timeout);
  }, [added]);
  if (catalogPreview) return <div className={styles.items}><p className={styles.notice}>{storefrontBrand.copy.catalogPreviewNotice}</p></div>;
  const message = view?.lines.length ? announcement : '';
  return <div className={styles.items}>
    <p className={styles.notice}>{shopifyTest ? storefrontBrand.copy.shopifyTestNotice : storefrontBrand.copy.bagDemoNotice}</p>
    <p role="status" className={message ? styles.notice : 'sr-only'}>{message}</p>
    <BagFeedback/>
    {view?.requiresReview && <p role="status" className={styles.notice}>Revise os itens e valores da sacola antes de continuar.</p>}
    {view?.discountCodes.map(({ code, applicable }) => <p key={code} className={styles.notice}>Código {code}: {applicable ? 'aplicável' : 'não aplicável'}.</p>)}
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
  const { bag, cart, catalogPreview, shopifyTest } = useShopState();
  const noticeId = useId();
  if (catalogPreview || !bag.cart?.lines.length) return null;
  return <section className={styles.summary} aria-label="Resumo da sacola">
    <p className={styles.subtotal}><span>Subtotal</span><strong>{formatPrice(bag.cart.cost.subtotalAmount.amount.minor)}{bag.cart.cost.subtotalAmount.estimated && <span className={styles.notice}> estimado</span>}</strong></p>
    <p className={styles.subtotal}><span>Total da sacola</span><strong>{formatPrice(bag.cart.cost.totalAmount.amount.minor)}{bag.cart.cost.totalAmount.estimated && <span className={styles.notice}> estimado</span>}</strong></p>
    {bag.cart.discountApplications.map((application, index) => <p key={`${application.targetType}-${index}`} className={styles.notice}>
      {application.targetType === 'LINE_ITEM' ? 'Desconto em itens' : application.targetType === 'SHIPPING_LINE' ? 'Desconto no frete' : 'Desconto aplicado'}: −{formatPrice(application.totalAllocatedAmount.minor)}
    </p>)}
    {bag.cart.appliedGiftCards.map((card, index) => <p key={`${card.lastCharacters}-${index}`} className={styles.notice}>
      Cartão-presente terminado em {card.lastCharacters}: débito de {formatPrice(card.amountUsed.minor)}, crédito aplicado de {formatPrice(card.presentmentAmountUsed.minor)}; saldo {formatPrice(card.balance.minor)}.
    </p>)}
    <p className={styles.notice}>Frete calculado na finalização.</p>
    <button type="button" className={`${controls.button} ${controls.primary} ${styles.checkout}`} disabled={!shopifyTest || bag.working || bag.pending || bag.cart.requiresReview || !bag.cart.reviewToken} onClick={() => { void cart.checkout(); }} aria-describedby={noticeId}>Finalizar compra</button>
    <p className={styles.notice} id={noticeId}>{shopifyTest ? 'A Shopify valida novamente a sacola antes de abrir o checkout hospedado.' : 'A finalização está indisponível na demonstração.'}</p>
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
