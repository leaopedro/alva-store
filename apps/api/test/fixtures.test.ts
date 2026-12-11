import { describe, expect, it } from 'vitest';
import { baselineFixtureProducts, hostileFixtureProduct } from '../src/commerce/fixture-data.js';
import { createFixtureAdapter, normalizeFixtureProduct } from '../src/commerce/fixtures.js';
import { CommerceRateLimitedError, CommerceUnavailableError } from '../src/commerce/adapter.js';

const query = (categoria: 'tudo' | 'pratas' = 'tudo', q = '', ordem: 'destaques' | 'menor-preco' | 'maior-preco' = 'destaques') => ({ categoria, q, ordem });

describe('fixture commerce boundary', () => {
  it('serves the nine illustrative products and exact source prices', async () => {
    const result = await createFixtureAdapter().catalog(query());
    expect(result.total).toBe(9);
    expect(result.products.map((item) => item.variants[0]?.price.minor)).toEqual([21990, 28990, 15990, 19990, 32990, 18990, 24990, 8990, 16990]);
  });
  it('filters category, accent-folded text and numeric prices', async () => {
    const adapter = createFixtureAdapter();
    expect((await adapter.catalog(query('pratas'))).products.map((item) => item.name)).toEqual(['Anel Onda', 'Argolas Lua']);
    expect((await adapter.catalog(query('tudo', '  BIQUINI  '))).total).toBe(2);
    expect((await adapter.catalog(query('tudo', 'amarracoes'))).total).toBe(1);
    expect((await adapter.catalog(query('tudo', '', 'menor-preco'))).products[0]?.name).toBe('Lenço Sol & Mar');
  });
  it('keeps each requested fault scenario explicit and isolated', async () => {
    expect((await createFixtureAdapter('empty').catalog(query())).total).toBe(0);
    expect((await createFixtureAdapter('missing-image').product('biquini-solar'))?.images).toEqual([]);
    expect((await createFixtureAdapter('price-change').product('biquini-solar'))?.variants[0]?.price.minor).toBe(22990);
    expect((await createFixtureAdapter('out-of-stock').product('biquini-solar'))?.variants.at(-1)?.availability).toBe('unavailable');
    await expect(createFixtureAdapter('error').catalog(query())).rejects.toBeInstanceOf(CommerceUnavailableError);
    await expect(createFixtureAdapter('rate-limited').catalog(query())).rejects.toBeInstanceOf(CommerceRateLimitedError);
  });
  it('escapes hostile text by preserving it as plain data and removes unsafe media/styles', () => {
    const hostile = normalizeFixtureProduct(hostileFixtureProduct());
    expect(hostile.name).toContain('<script>');
    expect(hostile.description).toContain('onerror');
    expect(hostile.images).toEqual([]);
    expect(hostile.decorativeSwatches).toHaveLength(1);
  });
  it('fixture source rows remain independent across adapter instances', async () => {
    const stock = createFixtureAdapter('out-of-stock');
    const normal = createFixtureAdapter();
    expect((await stock.product('biquini-solar'))?.variants.at(-1)?.availability).toBe('unavailable');
    expect((await normal.product('biquini-solar'))?.variants.at(-1)?.availability).toBe('available');
    expect(baselineFixtureProducts()).toHaveLength(9);
  });
});
