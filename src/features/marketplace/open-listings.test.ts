import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('./config', () => ({ getMarketplaceConfig: vi.fn() }));
const h = vi.hoisted(() => ({ readContract: vi.fn(), indexerFetch: vi.fn() }));
vi.mock('thirdweb', () => ({ getContract: vi.fn(() => ({})), readContract: h.readContract }));
vi.mock('@/lib/indexer', async (original) => ({
  ...(await original<typeof import('@/lib/indexer')>()),
  indexerFetch: h.indexerFetch,
}));

import type { CustodialSigner } from './custody';
import type { MarketplaceError } from './http';

const V1 = '0x0BC542bd66170575a0970E0A27d10946e3F9F41c';
const V2 = '0x0a11948377b4E386D18B6d092b7e5ecA7B2b0e85';
const ZERO = `0x${'0'.repeat(40)}`;
const SELLER = `0x${'a1'.repeat(20)}`;
const NFT = `0x${'c1'.repeat(20)}`;
const SIGNER = { client: 'C', chain: 'CH', config: { marketplaceAddress: V2 } } as unknown as CustodialSigner;
const ITEM = { seller: SELLER, nftContract: NFT, tokenId: BigInt(706) };

type Row = { seller?: string; nft?: string; token?: number; active?: boolean };
let onChain: Map<number, Row>;
let nextId: number;
let withSingleListing: typeof import('./open-listings').withSingleListing;

const row = (id: number, marketplace = V2) => ({
  id: `9369-${marketplace.toLowerCase()}-${id}`,
  listingId: String(id),
  tokenId: '706',
});
const list = vi.fn();

async function status(run: () => Promise<unknown>): Promise<number> {
  try {
    await run();
  } catch (err) {
    return (err as MarketplaceError).statusCode;
  }
  return 200;
}

beforeEach(async () => {
  vi.resetModules();
  ({ withSingleListing } = await import('./open-listings'));
  onChain = new Map();
  nextId = 0;
  list.mockReset().mockResolvedValue({ listingId: null });
  h.indexerFetch.mockReset().mockResolvedValue({ items: [], total: 0 });
  h.readContract.mockReset().mockImplementation(async ({ method, params }) => {
    if (method.includes('nextListingId')) return BigInt(nextId);
    const found = onChain.get(Number(params[0]));
    if (!found) return [ZERO, ZERO, BigInt(0), BigInt(0), BigInt(0), 0, false];
    return [found.seller ?? SELLER, found.nft ?? NFT, BigInt(found.token ?? 706), BigInt(1), BigInt(1), 0, found.active ?? true];
  });
});

const attempt = () => status(() => withSingleListing(SIGNER, ITEM, list));

describe('withSingleListing', () => {
  it('lists an item that has never been listed', async () => {
    expect(await attempt()).toBe(200);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('refuses a second listing the indexer has not seen yet', async () => {
    onChain.set(1, {});
    nextId = 2;
    expect(await attempt()).toBe(409);
    expect(list).not.toHaveBeenCalled();
  });

  it('refuses when only the indexer still remembers an old open listing', async () => {
    onChain.set(3, {});
    nextId = 500;
    h.indexerFetch.mockResolvedValue({ items: [row(3)], total: 1 });
    expect(await attempt()).toBe(409);
  });

  it('allows relisting straight after a cancel, even while the indexer still shows it', async () => {
    onChain.set(1, { active: false });
    nextId = 2;
    h.indexerFetch.mockResolvedValue({ items: [row(1)], total: 1 });
    expect(await attempt()).toBe(200);
  });

  it('ignores other sellers, other items and the previous marketplace', async () => {
    onChain.set(0, { seller: `0x${'b2'.repeat(20)}` });
    onChain.set(1, { token: 707 });
    onChain.set(2, { nft: `0x${'d3'.repeat(20)}` });
    nextId = 3;
    h.indexerFetch.mockResolvedValue({ items: [row(900, V1)], total: 1 });
    onChain.set(900, {});
    expect(await attempt()).toBe(200);
  });

  it('refuses rather than guesses when the indexer cannot answer', async () => {
    h.indexerFetch.mockResolvedValue(null);
    expect(await attempt()).toBe(503);
    expect(list).not.toHaveBeenCalled();
  });

  it('reads every page of a large seller', async () => {
    onChain.set(3, {});
    nextId = 900;
    h.indexerFetch.mockImplementation(async (url: string) => ({ items: url.endsWith('offset=200') ? [row(3)] : [], total: 201 }));
    expect(await attempt()).toBe(409);
  });

  it('sends one listing when List is pressed twice at once, and frees the item after a failure', async () => {
    list.mockRejectedValueOnce(new Error('send failed'));
    const results = await Promise.all([attempt(), attempt()]);
    expect(results).toContain(409);
    expect(list).toHaveBeenCalledTimes(1);
    expect(await attempt()).toBe(200);
  });

  it('remembers its own listing when the node reading it is behind', async () => {
    list.mockResolvedValueOnce({ listingId: '5' });
    expect(await attempt()).toBe(200);
    expect(await attempt()).toBe(409);
    onChain.set(5, { active: false });
    expect(await attempt()).toBe(200);
  });
});
