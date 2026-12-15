'use client';

import { useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { Product } from '@alva/contracts';
import { useModalDialog } from '../../ui/use-modal-dialog';
import { ProductDetail } from './product-detail';
import styles from './product-detail.module.css';

export function ProductOverlay({ product, error, onRetry, suspended }: { product: Product | null; error: boolean; onRetry: () => void; suspended: boolean }) {
  const router = useRouter();
  const dialog = useRef<HTMLElement>(null);
  const close = useCallback(() => router.back(), [router]);
  useModalDialog(dialog, close, !suspended);
  return <div className={styles.overlay} hidden={suspended} onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-label={product ? `Detalhe do produto ${product.name}` : error ? 'Falha ao carregar produto' : 'Carregando produto'} tabIndex={-1} ref={dialog}>
      <button type="button" className={styles.close} aria-label="Fechar detalhe do produto" onClick={close}>×</button>
      {product ? <ProductDetail product={product}/> : <div className={styles.loadState}>
        {error ? <><h2>Não foi possível carregar este produto.</h2><p role="alert">Tente novamente ou feche o detalhe.</p><button type="button" onClick={onRetry}>Tentar novamente</button></> : <p role="status" aria-live="polite">Carregando produto…</p>}
      </div>}
    </section>
  </div>;
}
