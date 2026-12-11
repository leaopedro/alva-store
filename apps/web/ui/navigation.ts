export const categories = [
  { value: 'beachwear', label: 'Beachwear' },
  { value: 'moda', label: 'Moda' },
  { value: 'pratas', label: 'Pratas' },
  { value: 'acessorios', label: 'Acessórios' },
] as const;

export function collectionHref(category?: string) {
  return category ? `/colecao?categoria=${encodeURIComponent(category)}` : '/colecao';
}
