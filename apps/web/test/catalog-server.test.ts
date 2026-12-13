import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCatalog } from '../server/catalog';
import { callApi } from '../server/transport';

vi.mock('../server/config', () => ({ loadWebConfig: () => ({}) }));
vi.mock('../server/transport', () => ({ callApi: vi.fn() }));

beforeEach(() => vi.mocked(callApi).mockReset());
describe('public SSR catalog boundary', () => {
  it('forwards only a validated fixed-path query with read scope', async () => {
    vi.mocked(callApi).mockResolvedValue(Response.json({ products: [], total: 0, nextCursor: null }));
    expect(await readCatalog({ categoria: 'pratas', q: '<script>&', ordem: 'menor-preco' })).toEqual({ ok: true, data: { products: [], total: 0, nextCursor: null } });
    expect(callApi).toHaveBeenCalledWith({}, expect.objectContaining({ path: '/internal/v1/catalog?categoria=pratas&q=%3Cscript%3E%26&ordem=menor-preco', method: 'GET', readScope: true }));
  });
  it('models unavailable/invalid responses without exposing infrastructure data', async () => {
    vi.mocked(callApi).mockRejectedValueOnce(new Error('internal credential or endpoint detail'));
    expect(await readCatalog()).toEqual({ ok: false });
    vi.mocked(callApi).mockResolvedValueOnce(Response.json({ invalid: true }));
    expect(await readCatalog()).toEqual({ ok: false });
  });
  it('preserves the bounded native retry wait for a rate-limited read', async () => {
    vi.mocked(callApi).mockResolvedValue(Response.json({}, { status: 429, headers: { 'retry-after': '2' } }));
    expect(await readCatalog()).toEqual({ ok: false, retryAfterSeconds: 2 });
  });
});
