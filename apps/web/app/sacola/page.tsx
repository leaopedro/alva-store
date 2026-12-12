'use client';

import Link from 'next/link';
import { useShopState } from '../../ui/shop-state';
import { storefrontBrand } from '../../config/storefront-brand';
import { formatPrice } from '../../features/catalog/presentation';
import controls from '../../ui/controls.module.css';
import styles from './sacola.module.css';

export default function BagPage() {
  const { bag, setQuantity } = useShopState();
  const units = bag.reduce((total, line) => total + line.quantity, 0);
  const subtotal = bag.reduce((total, line) => total + line.priceMinor * line.quantity, 0);
  return <main id="main-content" className={styles.main}>
    <p className={styles.eyebrow}>Demonstração local</p>
    <h1>Sua sacola ({units})</h1>
    <p className={styles.notice}>{storefrontBrand.copy.bagDemoNotice}</p>
    {bag.length === 0 ? <section className={styles.empty}><h2>{storefrontBrand.copy.bagEmptyTitle}</h2><p>{storefrontBrand.copy.bagEmptyText}</p><Link href="/colecao" className={`${controls.button} ${controls.secondary}`}>Ver produtos</Link></section> : <>
      <ul className={styles.lines}>{bag.map(line => <li key={`${line.productId}:${line.variantId}`} className={styles.line}>
        <div><h2>{line.productName}</h2><p>{line.option}</p><p>{formatPrice(line.priceMinor)} cada</p></div>
        <div className={styles.quantity} aria-label={`Quantidade de ${line.productName}`}><button type="button" aria-label={`Diminuir ${line.productName}`} onClick={() => setQuantity(line.productId, line.variantId, line.quantity - 1)}>−</button><output aria-label="Quantidade">{line.quantity}</output><button type="button" aria-label={`Aumentar ${line.productName}`} onClick={() => setQuantity(line.productId, line.variantId, line.quantity + 1)}>+</button></div>
        <strong>{formatPrice(line.priceMinor * line.quantity)}</strong>
        <button className={styles.remove} type="button" onClick={() => setQuantity(line.productId, line.variantId, 0)}>Remover</button>
      </li>)}</ul>
      <section className={styles.summary} aria-label="Resumo demonstrativo"><p><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></p><p>Frete calculado na finalização.</p><p className={styles.notice}>Esta versão de demonstração não finaliza compras nem cobra pagamentos.</p></section>
    </>}
  </main>;
}
