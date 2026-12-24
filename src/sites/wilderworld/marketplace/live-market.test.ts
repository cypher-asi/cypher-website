import { describe, expect, it } from 'vitest';
import { listingsOnMarketplace, listingsToSnapshot, WILD_CURRENCY } from './live-market';
import { marketStats, validateSnapshot, type MarketTarget } from './market-data';
import type { MarketplaceListing } from '@/lib/indexer';

const CLOTHING = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const target: MarketTarget = {
  productId: 'MASK_020',
  variantId: 'MAT-MASK_020-porcelain',
  identity: { chainId: 9369, contract: CLOTHING, editionGroup: '0x' + 'ab'.repeat(32) },
};
const now = new Date('2026-12-22T12:00:00.000Z');
const nowMs = now.getTime();

function listing(over: Partial<MarketplaceListing> = {}): MarketplaceListing {
  return {
    id: '9369-0xmarket-1',
    listingId: '1',
    sellerAddress: '0x' + '11'.repeat(20),
    collectionAddress: CLOTHING,
    tokenId: '935',
    amount: 1,
    chainId: 9369,
    paymentToken: WILD_CURRENCY.contract!,
    priceRaw: '1000000000000000000',
    priceFormatted: '1',
    status: 'active',
    buyerAddress: null,
    createdAt: '2026-12-20T00:00:00.000Z',
    expiresAt: null,
    nft: null,
    ...over,
  };
}

describe('listingsToSnapshot', () => {
  it('builds a validateSnapshot-clean live book from WILD asks, sorted by price', () => {
    const snap = listingsToSnapshot(
      target,
      [
        listing({ id: '9369-0xmarket-1', listingId: '1', priceRaw: '3000000000000000000' }),
        listing({ id: '9369-0xmarket-2', listingId: '2', priceRaw: '1000000000000000000' }),
      ],
      now,
    );
    expect(() => validateSnapshot(snap, target, nowMs)).not.toThrow();
    expect(snap.status).toBe('live');
    expect(snap.currency).toEqual(WILD_CURRENCY);
    expect(snap.orders).toHaveLength(2);
    expect(snap.orders.every((o) => o.side === 'ask' && o.status === 'active')).toBe(true);

    const stats = marketStats(snap, nowMs);
    expect(stats.lowestAsk?.amount).toBe('1000000000000000000');
    expect(stats.asks).toHaveLength(2);
    expect(stats.trades).toHaveLength(0);
  });

  it('drops non-WILD, inactive, zero-price and malformed-seller listings without poisoning the book', () => {
    const snap = listingsToSnapshot(
      target,
      [
        listing({ id: 'a', paymentToken: '0x' + '99'.repeat(20) }),
        listing({ id: 'b', status: 'sold' }),
        listing({ id: 'c', priceRaw: '0' }),
        listing({ id: 'd', sellerAddress: 'not-an-address' }),
        listing({ id: 'e', createdAt: 'nonsense' }),
      ],
      now,
    );
    expect(snap.orders).toHaveLength(0);
    expect(() => validateSnapshot(snap, target, nowMs)).not.toThrow();
  });

  it('models a null/invalid expiry as a far-future active order', () => {
    const snap = listingsToSnapshot(target, [listing({ expiresAt: null })], now);
    expect(snap.orders).toHaveLength(1);
    expect(new Date(snap.orders[0].expiresAt).getTime()).toBeGreaterThan(nowMs);
    expect(() => validateSnapshot(snap, target, nowMs)).not.toThrow();
    // Far-future, active, fresh check → survives the live-order filter.
    expect(marketStats(snap, nowMs).asks).toHaveLength(1);
  });

  it('clamps a future-dated creation time back to the snapshot instant', () => {
    const snap = listingsToSnapshot(
      target,
      [listing({ createdAt: '2027-06-01T00:00:00.000Z' })],
      now,
    );
    expect(snap.orders).toHaveLength(1);
    expect(Date.parse(snap.orders[0].createdAt)).toBeLessThanOrEqual(nowMs);
    expect(() => validateSnapshot(snap, target, nowMs)).not.toThrow();
  });

  it('carries the mark of a listing that can no longer be bought', () => {
    const { orders } = listingsToSnapshot(target, [listing({ unfillable: true })], now);
    expect(orders[0].unfillable).toBe(true);
    expect(listingsToSnapshot(target, [listing()], now).orders[0]).not.toHaveProperty('unfillable');
  });

  it('dedupes a listing id that appears twice', () => {
    const snap = listingsToSnapshot(target, [listing({ id: 'dup' }), listing({ id: 'dup' })], now);
    expect(snap.orders).toHaveLength(1);
  });

  it('returns an empty but valid live book when there are no listings', () => {
    const snap = listingsToSnapshot(target, [], now);
    expect(snap.orders).toHaveLength(0);
    expect(snap.status).toBe('live');
    expect(() => validateSnapshot(snap, target, nowMs)).not.toThrow();
  });
});

describe('listingsOnMarketplace', () => {
  const V1 = '0x0bc542bd66170575a0970e0a27d10946e3f9f41c';
  const V2 = '0x0a11948377b4E386D18B6d092b7e5ecA7B2b0e85';

  it('keeps one marketplace when both use the same listing number', () => {
    const rows = [
      listing({ id: `9369-${V1}-12`, listingId: '12', priceRaw: '1' }),
      listing({ id: `9369-${V2.toLowerCase()}-12`, listingId: '12', priceRaw: '2' }),
    ];
    expect(listingsOnMarketplace(rows, V2).map((l) => l.priceRaw)).toEqual(['2']);
    expect(listingsOnMarketplace(rows, V1).map((l) => l.priceRaw)).toEqual(['1']);
  });

  it('drops a listing whose marketplace cannot be read', () => {
    expect(listingsOnMarketplace([listing({ id: '12' })], V2)).toEqual([]);
  });
});
