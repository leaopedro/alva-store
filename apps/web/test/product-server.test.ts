import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readProduct } from '../server/product';
import { callApi } from '../server/transport';

vi.mock('../server/config', () => ({ loadWebConfig: () => ({}) }));
vi.mock('../server/transport', () => ({ callApi: vi.fn() }));

beforeEach(() => vi.mocked(callApi).mockReset());

describe('direct product server boundary', () => {
  it('keeps a genuine API 404 as not found', async () => {
    vi.mocked(callApi).mockResolvedValue(Response.json({ error: { code: 'not_found' } }, { status: 404 }));
    expect(await readProduct('missing-product')).toEqual({ kind: 'not-found' });
  });

  it('keeps invalid slugs as not found without calling the API', async () => {
    expect(await readProduct('bad/slug')).toEqual({ kind: 'not-found' });
    expect(callApi).not.toHaveBeenCalled();
  });

  it.each([
    ['temporary 503', () => Response.json({ error: { code: 'unavailable' } }, { status: 503 })],
    ['transport timeout', () => Promise.reject(new Error('private endpoint detail'))],
    ['invalid product payload', () => Response.json({ name: '<script>private</script>' })],
  ])('returns a retryable unavailable result for %s', async (_label, response) => {
    vi.mocked(callApi).mockImplementationOnce(response as never);
    expect(await readProduct('biquini-solar')).toEqual({ kind: 'unavailable' });
  });
});
