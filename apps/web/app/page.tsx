import { readCatalog } from '../server/catalog';
import styles from './page.module.css';
export const dynamic = 'force-dynamic';
export default async function Home() { const catalog = await readCatalog(); return <main className={styles.main}><p>ALVA · PRAIA DO ROSA</p><h1 className={styles.title}>Loja em preparação.</h1><p>Ambiente de demonstração. Produtos e preços ilustrativos.</p><p role="status">{catalog.ok ? `Conexão local disponível · ${catalog.data.total} peças de demonstração.` : 'Não foi possível carregar agora.'}</p><p className={styles.note}>Compras, pagamentos e cadastros reais estão desativados neste ambiente.</p></main>; }
