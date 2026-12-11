import 'server-only';
import type { CatalogQuery } from '@alva/contracts';
import { readCatalog } from '../../server/catalog';
import { Catalog } from './catalog';

export async function CatalogData({ query, base }: { query: CatalogQuery; base: '/' | '/colecao' }) {
  return <Catalog query={query} result={await readCatalog(query)} base={base}/>;
}
