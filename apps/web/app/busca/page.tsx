import { SearchPanel } from '../../features/search/search-panel';
import { normalizeCatalogQuery, type PageSearchParams } from '../../features/catalog/query';
import styles from '../../features/search/search.module.css';

export const dynamic = 'force-dynamic';
export default async function SearchPage({ searchParams }: { searchParams: Promise<PageSearchParams> }) {
  const query = normalizeCatalogQuery(await searchParams);
  return <main id="main-content" className={styles.page}><SearchPanel key={query.q} heading="h1" initialQuery={query.q}/></main>;
}
