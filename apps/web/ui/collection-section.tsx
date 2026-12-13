import type { ReactNode } from 'react';
import controls from './controls.module.css';
import styles from './collection-section.module.css';

/** T11 supplies the catalog controls/grid inside this source-aligned frame. */
export function CollectionSection({ children, heading = 'h2' }: { children: ReactNode; heading?: 'h1' | 'h2' }) {
  const Title = heading;
  return <section id="colecao" className={styles.collection} aria-labelledby="collection-title">
    <div className={styles.heading}><div><p className={controls.eyebrow}>COLEÇÃO</p><Title id="collection-title">Conheça a coleção.</Title></div><p>Roupas, moda praia, pratas e acessórios.</p></div>
    {children}
  </section>;
}
