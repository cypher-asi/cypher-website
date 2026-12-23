import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { indexerFetch, equipped } = vi.hoisted(() => ({
  indexerFetch: vi.fn(),
  equipped: vi.fn(async (_collection: string, _tokenId: string) => false),
}));
const wallet = `0x${'11'.repeat(20)}`;
vi.mock('@/lib/indexer', () => ({
  indexerFetch,
  INDEXER_LIVE_REVALIDATE: 0,
  INDEXER_MARKET_LISTINGS_CAP: 200,
}));
vi.mock('@/features/marketplace/auth', () => ({
  authenticate: vi.fn(async () => ({ zeroWalletAddress: wallet })),
}));
vi.mock('@/features/marketplace/clothing-usage', () => ({ isClothingTokenEquipped: equipped }));

import { GET } from './route';

const V1 = '0x0bc542bd66170575a0970e0a27d10946e3f9f41c';
const V2 = '0x0a11948377b4e386d18b6d092b7e5eca7b2b0e85';
type Listed = { items: { id: string; tokenId: string }[]; total: number } | null;
const listings = (...rows: [string, string][]): Listed => ({
  items: rows.map(([market, tokenId], n) => ({ id: `9369-${market}-${n}`, tokenId })),
  total: rows.length,
});
async function read(tokens: string[], listed: Listed) {
  indexerFetch.mockImplementation(async (url: string) =>
    url.startsWith('/v1/inventory') ? { items: tokens.map((tokenId) => ({ tokenId })) } : listed,
  );
  const url =
    'https://store.test/api/market/trading-context' +
    `?collection=0x${'33'.repeat(20)}&editionId=0x${'ab'.repeat(32)}`;
  const body = await (await GET(new Request(url))).json();
  return [body.context.ownership, body.context.usage, body.listableTokenId];
}

describe('GET /api/market/trading-context', () => {
  beforeEach(() => {
    vi.stubEnv('NFT_MARKETPLACE_ADDRESS', V2);
    equipped.mockResolvedValue(false);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('offers a copy that is not listed yet', async () => {
    expect(await read(['1', '2'], listings([V2, '1']))).toEqual(['verified', 'unlocked', '2']);
    expect(indexerFetch.mock.calls.at(-1)?.[0]).toContain(`seller=${wallet}`);
  });

  it('offers nothing when every copy is listed, without calling it equipped', async () => {
    expect(await read(['1'], listings([V2, '1']))).toEqual(['verified', 'unlocked', null]);
  });

  it('ignores listings on the other marketplace', async () => {
    expect(await read(['1'], listings([V1, '1']))).toEqual(['verified', 'unlocked', '1']);
  });

  it('still reports an equipped item', async () => {
    equipped.mockResolvedValue(true);
    expect(await read(['1'], listings())).toEqual(['verified', 'equipped', null]);
  });

  it('offers nothing when the listings cannot be read in full', async () => {
    expect(await read(['1'], null)).toEqual(['verified', 'unknown', null]);
    expect(await read(['1'], { items: [], total: 1 })).toEqual(['verified', 'unknown', null]);
  });
});
