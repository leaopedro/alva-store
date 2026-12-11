import { CatalogQuerySchema, type CatalogQuery } from '@alva/contracts';

export type PageSearchParams = Record<string, string | string[] | undefined>;
export const defaultCatalogQuery: CatalogQuery = { categoria: 'tudo', q: '', ordem: 'destaques' };

export function normalizeCatalogQuery(params: PageSearchParams): CatalogQuery {
  const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
  return CatalogQuerySchema.parse({
    categoria: first(params.categoria),
    ordem: first(params.ordem),
    q: (first(params.q) ?? '').trim().slice(0, 120),
  });
}

export function catalogParams(query: CatalogQuery) {
  const params = new URLSearchParams();
  if (query.categoria !== 'tudo') params.set('categoria', query.categoria);
  if (query.q) params.set('q', query.q);
  if (query.ordem !== 'destaques') params.set('ordem', query.ordem);
  return params;
}

export function catalogHref(query: CatalogQuery, base: '/' | '/colecao' = '/colecao', anchor = false) {
  const search = catalogParams(query).toString();
  return `${base}${search ? `?${search}` : ''}${anchor ? '#colecao' : ''}`;
}

export function isCanonicalQuery(params: PageSearchParams, query: CatalogQuery) {
  const canonical = catalogParams(query);
  return Object.entries(params).every(([key, value]) => typeof value === 'string' && canonical.get(key) === value)
    && Array.from(canonical.keys()).every(key => params[key] === canonical.get(key));
}
