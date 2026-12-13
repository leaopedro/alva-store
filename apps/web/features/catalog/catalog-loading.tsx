import styles from './catalog.module.css';

export function CatalogSkeleton({ count = 6 }: { count?: number }) {
  return <div className={styles.grid} aria-hidden="true">{Array.from({ length: count }, (_, index) => <div key={index}><div className={styles.skeletonPhoto}/><div className={styles.skeletonLine}/><div className={styles.skeletonLine}/><div className={styles.skeletonButton}/></div>)}</div>;
}

export function CatalogLoading() {
  return <div aria-busy="true"><p role="status" className={styles.demo}>Carregando produtos…</p><CatalogSkeleton/></div>;
}
