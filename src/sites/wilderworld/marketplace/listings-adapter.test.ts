import { afterEach, describe, expect, it, vi } from 'vitest';
import { createListingsMarketAdapter } from './listings-adapter';
import { WILD_CURRENCY } from './live-market';
import { validateSnapshot, type MarketTarget } from './market-data';
import type { MarketplaceListing } from '@/lib/indexer';

const CLOTHING = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const EDITION = '0x' + 'ab'.repeat(32);
const target: MarketTarget = {
  productId: 'MASK_020',
  variantId: 'MAT-MASK_020-porcelain',
  identity: { chainId: 9369, contract: CLOTHING, editionGroup: EDITION },
};
const noIdentity: MarketTarget = { productId: 'MASK_020', variantId: 'MAT-MASK_020-porcelain' };

function row(over: Partial<MarketplaceListing> = {}): MarketplaceListing {
  return {
    id: '9369-0xmarket-1', listingId: '1', sellerAddress: '0x' + '11'.repeat(20),
    collectionAddress: CLOTHING, tokenId: '935', amount: 1, chainId: 9369,
    paymentToken: WILD_CURRENCY.contract!, priceRaw: '1000000000000000000', priceFormatted: '1',
    status: 'active', buyerAddress: null, createdAt: '2026-12-20T00:00:00.000Z', expiresAt: null,
    nft: null, ...over,
  };
}

function stubFetch(body: unknown, ok = true, status = 200) {
  const fn = vi.fn().mockResolvedValue({ ok, status, json: async () => body });
  globalThis.fetch = fn as unknown as typeof fetch;
  return fn;
}

afterEach(() => vi.restoreAllMocks());

describe('createListingsMarketAdapter', () => {
  it('returns an unconfigured book when the target has no on-chain identity', async () => {
    const fn = stubFetch({ items: [], configured: true });
    const snap = await createListingsMarketAdapter().read(noIdentity);
    expect(snap.status).toBe('unconfigured');
    expect(fn).not.toHaveBeenCalled(); // short-circuits before any fetch
  });

  it('returns an unconfigured book when trading is not configured on this deployment', async () => {
    stubFetch({ items: [], configured: false });
    const snap = await createListingsMarketAdapter().read(target);
    expect(snap.status).toBe('unconfigured');
  });

  it('maps configured listings into a validateSnapshot-clean live book', async () => {
    stubFetch({ items: [row()], configured: true });
    const snap = await createListingsMarketAdapter().read(target);
    expect(snap.status).toBe('live');
    expect(snap.orders).toHaveLength(1);
    expect(() => validateSnapshot(snap, target)).not.toThrow();
  });

  it('queries the route with the edition identity', async () => {
    const fn = stubFetch({ items: [], configured: true });
    await createListingsMarketAdapter('/api/market/listings').read(target);
    const url = String(fn.mock.calls[0][0]);
    expect(url).toContain(`collection=${encodeURIComponent(CLOTHING)}`);
    expect(url).toContain(`editionId=${encodeURIComponent(EDITION)}`);
  });

  it('throws on a non-ok response so the panel shows unavailable', async () => {
    stubFetch({}, false, 502);
    await expect(createListingsMarketAdapter().read(target)).rejects.toThrow();
  });
});
