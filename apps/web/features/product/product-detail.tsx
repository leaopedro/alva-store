'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import type { Product } from '@alva/contracts';
import controls from '../../ui/controls.module.css';
import { storefrontBrand } from '../../config/storefront-brand';
import { useShopState } from '../../ui/shop-state';
import { useOverlayManager } from '../../ui/overlay-context';
import { bagEditingBlocked, bagIssueMessage } from '../cart/bag-feedback';
import { FavoriteButton } from '../catalog/favorite-button';
import { categoryLabels, formatPrice, permittedCatalogMedia } from '../catalog/presentation';
import styles from './product-detail.module.css';

export function ProductDetail({ product }: { product: Product }) {
  const { bag, cart, commerceMode } = useShopState();
  const { openBag } = useOverlayManager();
  const mounted = useRef(false);
  const demoNoticeId = useId();
  const [attempted, setAttempted] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => product.variants.length === 1 && product.variants[0]?.availability === 'available' ? product.variants[0].id : null);
  const image = product.images.find(candidate => permittedCatalogMedia(candidate.url));
  const selectedVariant = product.variants.find(variant => variant.id === selected && variant.availability === 'available');
  const labels = [...new Set(product.variants.flatMap(variant => variant.options.map(option => option.name)))];
  const optionText = (variant: Product['variants'][number]) => variant.options.map(option => option.value).join(' · ');
  const blocked = commerceMode === 'shopify-preview' || commerceMode === 'live' || bagEditingBlocked(bag);
  const showIssue = bag.issue && (attempted || blocked);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function addToBag(event: MouseEvent<HTMLButtonElement>) {
    if (!selectedVariant) return;
    const trigger = event.currentTarget;
    setAttempted(true);
    if (await cart.add(selectedVariant) && mounted.current) openBag(trigger, true);
  }

  return <main id="main-content" className={styles.main}>
    <div className={styles.layout} data-product-layout>
      <div className={styles.media}>{image ? <Image src={image.url} alt={image.alt || product.name} width={image.width} height={image.height} unoptimized priority/> : <span className={styles.placeholder}>Imagem indisponível.</span>}</div>
      <section className={styles.copy} aria-labelledby="product-title">
        <p className={styles.eyebrow}>{categoryLabels[product.category]}</p>
        <h1 id="product-title">{product.name}</h1>
        <p className={styles.price}>{formatPrice(selectedVariant?.price.minor ?? Math.min(...product.variants.map(variant => variant.price.minor)))}</p>
        <p className={styles.description}>{product.description}</p>
        <p className={styles.optionLabel}>{labels.length ? `Selecione ${labels.join(' e ').toLocaleLowerCase('pt-BR')}` : 'Selecione uma opção'}</p>
        <div className={styles.options} role="group" aria-label="Opções do produto">{product.variants.map(variant => {
          const available = variant.availability === 'available';
          return <button key={variant.id} type="button" className={styles.option} aria-pressed={selected === variant.id} disabled={!available} onClick={() => setSelected(variant.id)}>{optionText(variant)}{!available ? ' · indisponível' : ''}</button>;
        })}</div>
        <p className={styles.availability} role="status">{product.variants.every(variant => variant.availability === 'unavailable') ? 'Produto indisponível no momento.' : selected && !selectedVariant ? 'Esta opção está indisponível. Escolha outra opção.' : !selected ? 'Escolha uma opção disponível para continuar.' : 'Opção disponível.'}</p>
        <div className={styles.actions}><button className={`${controls.button} ${controls.primary}`} type="button" disabled={!selectedVariant || blocked} aria-describedby={demoNoticeId} onClick={addToBag}>{storefrontBrand.copy.productAddToBagLabel}</button><FavoriteButton productId={product.id} productName={product.name} className={`${controls.button} ${controls.secondary} ${styles.favorite}`}/></div>
        {attempted && bag.working && <p role="status" className={styles.bagStatus}>Atualizando sua sacola…</p>}
        {showIssue && bag.issue && !bag.working && <div className={styles.bagStatus}>
          <p role="alert">{bagIssueMessage(bag.issue)}</p>
          {bag.issue === 'price_changed'
            ? <button type="button" onClick={() => window.location.reload()}>Recarregar produto</button>
            : <button type="button" onClick={event => openBag(event.currentTarget)}>Revisar sacola</button>}
        </div>}
        <p className={styles.demo} id={demoNoticeId}>{commerceMode === 'shopify-preview' ? 'Prévia do catálogo Shopify. A sacola e o checkout estão desativados.' : commerceMode === 'shopify-test' ? 'Ambiente de teste Shopify. Pagamentos devem permanecer no modo de teste Appmax.' : storefrontBrand.copy.productDemoNotice}</p>
      </section>
    </div>
  </main>;
}
