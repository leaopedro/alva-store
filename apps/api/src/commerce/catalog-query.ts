import type { CatalogQuery, Product } from '@alva/contracts';

const categoryNames = { beachwear: 'Beachwear', moda: 'Moda', pratas: 'Pratas', acessorios: 'Acessórios' } as const;

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ');
}

export function filterCatalogProducts(products: readonly Product[], query: CatalogQuery): Product[] {
  const needle = searchable(query.q);
  return products.filter(product => (query.categoria === 'tudo' || product.category === query.categoria)
    && (!needle || searchable([product.name, categoryNames[product.category], product.description, ...product.tags].join(' ')).includes(needle)));
}
