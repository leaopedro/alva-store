import { readCatalog } from '../../server/catalog';
import { FavoriteCollection } from '../../features/catalog/favorite-collection';
import { CollectionSection } from '../../ui/collection-section';

export const dynamic = 'force-dynamic';
export default async function FavoritesPage() {
  const result = await readCatalog();
  return <main id="main-content"><CollectionSection heading="h1">{result.ok ? <FavoriteCollection products={result.data.products}/> : <p role="status">Não foi possível carregar os produtos favoritos agora.</p>}</CollectionSection></main>;
}
