import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { CollectionSection } from '../ui/collection-section';
import { About, CategoryStrip, Hero, Newsletter } from '../ui/home-sections';
import { CatalogData } from '../features/catalog/catalog-data';
import { CatalogLoading } from '../features/catalog/catalog-loading';
import { catalogHref, isCanonicalQuery, normalizeCatalogQuery, type PageSearchParams } from '../features/catalog/query';
export const dynamic = 'force-dynamic';
export default async function Home({ searchParams }: { searchParams: Promise<PageSearchParams> }) {
  const params = await searchParams;
  const query = normalizeCatalogQuery(params);
  if (!isCanonicalQuery(params, query)) redirect(catalogHref(query, '/'));
  return <main id="main-content"><Hero/><CategoryStrip/><CollectionSection>
    <Suspense fallback={<CatalogLoading/>}><CatalogData query={query} base="/"/></Suspense>
  </CollectionSection><About/><Newsletter/></main>;
}
