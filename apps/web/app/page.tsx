import { readCatalog } from '../server/catalog';
import { CollectionSection } from '../ui/collection-section';
import { About, CategoryStrip, Hero, Newsletter } from '../ui/home-sections';
import { RetryButton } from '../ui/retry-button';
import styles from './page.module.css';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const catalog = await readCatalog();
  return <main id="main-content"><Hero/><CategoryStrip/><CollectionSection>
    <div className={styles.catalogSlot}>
      <p>Ambiente de demonstração. Produtos e preços ilustrativos.</p>
      <p role="status">{catalog.ok ? `${catalog.data.total} ${catalog.data.total === 1 ? 'peça' : 'peças'} de demonstração. A coleção estará disponível em breve.` : 'Não foi possível carregar agora.'}</p>
      {!catalog.ok && <RetryButton/>}
      <p className={styles.demoNote}>Compras, pagamentos e cadastros reais estão desativados neste ambiente.</p>
    </div>
  </CollectionSection><About/><Newsletter/></main>;
}
