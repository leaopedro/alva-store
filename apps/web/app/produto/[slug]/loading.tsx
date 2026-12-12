import styles from './loading.module.css';

export default function LoadingProduct() {
  return <main className={styles.main} aria-busy="true">
    <p className={styles.status} role="status" aria-live="polite">Carregando produto…</p>
    <div className={styles.layout} aria-hidden="true">
      <div className={styles.media}/>
      <div className={styles.details}>
        <span className={styles.line}/>
        <span className={`${styles.line} ${styles.title}`}/>
        <span className={`${styles.line} ${styles.price}`}/>
        <span className={`${styles.line} ${styles.description}`}/>
        <span className={`${styles.line} ${styles.descriptionShort}`}/>
        <span className={styles.action}/>
      </div>
    </div>
  </main>;
}
