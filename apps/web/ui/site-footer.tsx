import Link from 'next/link';
import { Logo } from './brand';
import { storefrontBrand } from '../config/storefront-brand';
import { categories, collectionHref } from './navigation';
import { useShopState } from './shop-state';
import styles from './site-footer.module.css';

export function SiteFooter() {
  const { catalogPreview, shopifyTest } = useShopState();
  return <footer className={styles.footer}>
    <div className={styles.columns}>
      <div className={styles.brand}><Link href="/" aria-label={`${storefrontBrand.name} · Voltar à página inicial`}><Logo width={104}/></Link><p>{storefrontBrand.tagline}</p></div>
      <nav aria-label="Comprar"><h2>Comprar</h2>{categories.map(category => <Link key={category.value} href={collectionHref(category.value)}>{category.label}</Link>)}</nav>
      <nav aria-label={`Sobre ${storefrontBrand.name}`}><h2>Sobre a {storefrontBrand.name}</h2><Link href="/#sobre">Sobre a {storefrontBrand.name}</Link><Link href="/entregas-e-trocas">Entregas e trocas</Link><Link href="/contato">Contato</Link></nav>
      <div><h2>Onde estamos</h2><p>{storefrontBrand.location.name}<br/>{storefrontBrand.location.municipality}, {storefrontBrand.location.state}<br/>{storefrontBrand.location.country}</p></div>
    </div>
    <div className={styles.bottom}><p>© {storefrontBrand.name} — {storefrontBrand.location.name}</p><p>{catalogPreview ? storefrontBrand.copy.catalogPreviewNotice : shopifyTest ? storefrontBrand.copy.shopifyTestNotice : storefrontBrand.copy.demoNotice}</p></div>
  </footer>;
}
