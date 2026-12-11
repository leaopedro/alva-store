import type { ReactNode } from 'react';
import Link from 'next/link';
import controls from './controls.module.css';
import styles from './information-page.module.css';

export function InformationPage({ title, children }: { title: string; children: ReactNode }) {
  return <main id="main-content" className={styles.main}><p className={controls.eyebrow}>ALVA · PRAIA DO ROSA</p><h1>{title}</h1><div className={styles.copy}>{children}</div><Link href="/" className={`${controls.button} ${controls.secondary}`}>Voltar à loja</Link></main>;
}
