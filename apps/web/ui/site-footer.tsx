import Link from 'next/link';
import { Logo } from './brand';
import { categories, collectionHref } from './navigation';
import styles from './site-footer.module.css';

export function SiteFooter() {
  return <footer className={styles.footer}>
    <div className={styles.columns}>
      <div className={styles.brand}><Link href="/" aria-label="ALVA · Voltar à página inicial"><Logo width={104}/></Link><p>Vista sua natureza.</p></div>
      <nav aria-label="Comprar"><h2>Comprar</h2>{categories.map(category => <Link key={category.value} href={collectionHref(category.value)}>{category.label}</Link>)}</nav>
      <nav aria-label="Sobre a ALVA"><h2>Sobre a ALVA</h2><Link href="/#sobre">Sobre a ALVA</Link><Link href="/entregas-e-trocas">Entregas e trocas</Link><Link href="/contato">Contato</Link></nav>
      <div><h2>Onde estamos</h2><p>Praia do Rosa<br/>Imbituba, Santa Catarina<br/>Brasil</p></div>
    </div>
    <div className={styles.bottom}><p>© ALVA — Praia do Rosa</p><p>Loja de teste · Produtos e preços ilustrativos</p></div>
  </footer>;
}
