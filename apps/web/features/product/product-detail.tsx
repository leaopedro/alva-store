'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Product } from '@alva/contracts';
import controls from '../../ui/controls.module.css';
import { storefrontBrand } from '../../config/storefront-brand';
import { useShopState } from '../../ui/shop-state';
import { FavoriteButton } from '../catalog/favorite-button';
import { categoryLabels, formatPrice, permittedCatalogMedia } from '../catalog/presentation';
import styles from './product-detail.module.css';

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const { addToBag } = useShopState();
  const [selected, setSelected] = useState<string | null>(() => product.variants.length === 1 && product.variants[0]?.availability === 'available' ? product.variants[0].id : null);
  const image = product.images.find(candidate => permittedCatalogMedia(candidate.url));
  const selectedVariant = product.variants.find(variant => variant.id === selected && variant.availability === 'available');
  const labels = [...new Set(product.variants.flatMap(variant => variant.options.map(option => option.name)))];
  const optionText = (variant: Product['variants'][number]) => variant.options.map(option => option.value).join(' · ');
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
        <div className={styles.actions}><button className={`${controls.button} ${controls.primary}`} type="button" disabled={!selectedVariant} aria-describedby="demo-note" onClick={() => { if (!selectedVariant) return; addToBag(product, selectedVariant.id); router.push('/sacola'); }}>{storefrontBrand.copy.productAddToBagLabel}</button><FavoriteButton productId={product.id} productName={product.name} className={`${controls.button} ${controls.secondary} ${styles.favorite}`}/></div>
        <p className={styles.demo} id="demo-note">{storefrontBrand.copy.productDemoNotice}</p>
      </section>
    </div>
  </main>;
}
