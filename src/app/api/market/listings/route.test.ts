import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { indexerFetch, hasIndexerConfig } = vi.hoisted(() => ({
  indexerFetch: vi.fn(),
  hasIndexerConfig: vi.fn(() => true),
}));
vi.mock('@/lib/indexer', () => ({
  indexerFetch,
  hasIndexerConfig,
  INDEXER_LIVE_REVALIDATE: 0,
  INDEXER_MARKET_LISTINGS_CAP: 200,
}));

import { GET } from './route';

const V1 = '0x0bc542bd66170575a0970e0a27d10946e3f9f41c';
const V2 = '0x0a11948377b4E386D18B6d092b7e5ecA7B2b0e85';
const url =
  'https://store.test/api/market/listings' +
  `?collection=0x${'33'.repeat(20)}&editionId=0x${'ab'.repeat(32)}`;
const read = async () => (await GET(new Request(url))).json();

describe('GET /api/market/listings', () => {
  beforeEach(() => {
    vi.stubEnv('NFT_MARKETPLACE_ADDRESS', V2);
    indexerFetch.mockResolvedValue({
      items: [
        { id: `9369-${V1}-12` },
        { id: `9369-${V2.toLowerCase()}-12` },
        { id: `9369-0x${'99'.repeat(20)}-12` },
      ],
    });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('returns both of our marketplaces and nothing else', async () => {
    expect((await read()).items).toEqual([
      { id: `9369-${V1}-12` },
      { id: `9369-${V2.toLowerCase()}-12` },
    ]);
  });

  it('is unconfigured when no marketplace is set', async () => {
    vi.stubEnv('NFT_MARKETPLACE_ADDRESS', '');
    expect(await read()).toEqual({ items: [], configured: false, error: false });
  });
});
