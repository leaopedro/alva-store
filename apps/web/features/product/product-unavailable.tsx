'use client';

import { useRouter } from 'next/navigation';
import styles from './product-unavailable.module.css';

export function ProductUnavailable() {
  const router = useRouter();
  return <main className={styles.main}>
    <section className={styles.message} aria-labelledby="product-unavailable-title">
      <p className={styles.eyebrow}>Produto</p>
      <h1 id="product-unavailable-title">Não foi possível carregar este produto.</h1>
      <p role="alert">Tente novamente em instantes.</p>
      <button type="button" onClick={() => router.refresh()}>Tentar novamente</button>
    </section>
  </main>;
}
