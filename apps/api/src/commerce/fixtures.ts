import { CatalogResponseSchema, ProductSchema, type CatalogQuery, type Product } from '@alva/contracts';
import { z } from 'zod';
import { CommerceRateLimitedError, CommerceUnavailableError, type CommerceAdapter } from './adapter.js';
import { baselineFixtureProducts, hostileFixtureProduct } from './fixture-data.js';

export const FixtureScenarioSchema = z.enum(['normal', 'out-of-stock', 'price-change', 'missing-image', 'empty', 'error', 'rate-limited', 'hostile', 'cart-locked']);
export type FixtureScenario = z.infer<typeof FixtureScenarioSchema>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function permittedMedia(url: string, allowedHttpsHosts: readonly string[]): boolean {
  if (/^\/fixtures\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(url)) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
      && !parsed.port && allowedHttpsHosts.includes(parsed.hostname);
  } catch { return false; }
}

/** Filters unusable presentation fields; Zod rejects every other invalid wire field. No fetch occurs. */
export function normalizeFixtureProduct(raw: unknown, allowedHttpsHosts: readonly string[] = []): Product {
  if (!isRecord(raw)) return ProductSchema.parse(raw);
  const images = Array.isArray(raw.images)
    ? raw.images.filter((image: unknown) => isRecord(image) && typeof image.url === 'string' && permittedMedia(image.url, allowedHttpsHosts))
    : raw.images;
  const decorativeSwatches = Array.isArray(raw.decorativeSwatches)
    ? raw.decorativeSwatches.filter((swatch: unknown) => isRecord(swatch) && typeof swatch.color === 'string' && /^#[a-fA-F0-9]{6}$/.test(swatch.color))
    : raw.decorativeSwatches;
  return ProductSchema.parse({ ...raw, images, decorativeSwatches });
}

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g, ' ');
}
const categoryNames = { beachwear: 'Beachwear', moda: 'Moda', pratas: 'Pratas', acessorios: 'Acessórios' } as const;
function lowestPrice(product: Product) { return Math.min(...product.variants.map((variant) => variant.price.minor)); }

export function createFixtureAdapter(scenario: FixtureScenario = 'normal'): CommerceAdapter {
  const products = scenario === 'empty' ? [] : baselineFixtureProducts();
  const first = products[0];
  if (first && scenario === 'out-of-stock') {
    const lastVariant = first.variants.at(-1);
    if (lastVariant) lastVariant.availability = 'unavailable';
  }
  if (first && scenario === 'price-change') {
    for (const variant of first.variants) variant.price.minor += 1000;
  }
  if (first && scenario === 'missing-image') first.images = [];
  if (scenario === 'hostile') products[0] = normalizeFixtureProduct(hostileFixtureProduct());
  const canonical = products.map((product) => normalizeFixtureProduct(product));

  function checkScenario() {
    if (scenario === 'error') throw new CommerceUnavailableError('Fixture service unavailable.');
    if (scenario === 'rate-limited') throw new CommerceRateLimitedError('Fixture rate limit.');
  }
  return {
    mode: 'fixture',
    fixtureCartLocked: scenario === 'cart-locked',
    async catalog(query: CatalogQuery) {
      checkScenario();
      const needle = searchable(query.q);
      const result = canonical.filter((product) => (query.categoria === 'tudo' || product.category === query.categoria)
        && (!needle || searchable([product.name, categoryNames[product.category], product.description, ...product.tags].join(' ')).includes(needle)));
      if (query.ordem !== 'destaques') result.sort((left, right) => (lowestPrice(left) - lowestPrice(right)) * (query.ordem === 'menor-preco' ? 1 : -1));
      return CatalogResponseSchema.parse({ products: result, total: result.length, nextCursor: null });
    },
    async product(slug: string) {
      checkScenario();
      const product = canonical.find((item) => item.slug === slug);
      return product ? ProductSchema.parse(product) : null;
    },
  };
}
