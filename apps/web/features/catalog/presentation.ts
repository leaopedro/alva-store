import type { Product } from '@alva/contracts';

export const categoryLabels = { beachwear: 'Beachwear', moda: 'Moda', pratas: 'Pratas', acessorios: 'Acessórios' } as const;
// No remote origin is approved yet. Qualification may populate this public allowlist.
export const approvedCatalogMediaHosts: readonly string[] = [];

export function permittedCatalogMedia(url: string, hosts: readonly string[] = approvedCatalogMediaHosts) {
  if (/^\/fixtures\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port
      && hosts.includes(parsed.hostname);
  } catch { return false; }
}

export function validSwatch(color: string) { return /^#[a-fA-F0-9]{6}$/.test(color); }

export function productPrice(product: Product) {
  const prices = product.variants.map(variant => variant.price.minor);
  return { minor: Math.min(...prices), variable: new Set(prices).size > 1 };
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export function formatPrice(minor: number) {
  const cents = BigInt(minor);
  const fraction = String(cents % 100n).padStart(2, '0');
  return brl.formatToParts(cents / 100n).map(part => part.type === 'fraction' ? fraction : part.value).join('');
}
