import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketplaceListing } from '@/lib/indexer';

vi.mock('server-only', () => ({}));
const CLOTHING = vi.hoisted(() => '0xaE4DF382b85CC8C6585F3701B0334B52845aF393');
const h = vi.hoisted(() => ({ readContract: vi.fn(), isClothingTokenEquipped: vi.fn() }));
vi.mock('thirdweb', () => ({ getContract: vi.fn(() => ({})), readContract: h.readContract }));
vi.mock('./custody', () => ({ getReadContext: () => ({ client: 'C', chain: 'CH' }) }));
vi.mock('./clothing-usage', () => ({ isClothingTokenEquipped: h.isClothingTokenEquipped }));
vi.mock('./tradeable', () => ({ CLOTHING_ADDRESS: CLOTHING }));

import { isFillable, markUnfillable } from './fillable';

const V1 = '0x0BC542bd66170575a0970E0A27d10946e3F9F41c';
const V2 = '0x0a11948377b4E386D18B6d092b7e5ecA7B2b0e85';
const SELLER = `0x${'a1'.repeat(20)}`;
const OTHER = `0x${'b2'.repeat(20)}`;
const ACCESS = { client: 'C', chain: 'CH' } as never;
const ITEM = { seller: SELLER, nftContract: CLOTHING, tokenId: BigInt(706) };

let owners: Map<number, string>;
let approvedForAll: boolean;
let approved: string;

beforeEach(() => {
  owners = new Map();
  approvedForAll = true;
  approved = `0x${'0'.repeat(40)}`;
  h.isClothingTokenEquipped.mockReset().mockResolvedValue(false);
  h.readContract.mockReset().mockImplementation(async ({ method, params }) => {
    if (method.includes('ownerOf')) return owners.get(Number(params[0])) ?? SELLER;
    return method.includes('isApprovedForAll') ? approvedForAll : approved;
  });
});

describe('isFillable', () => {
  const check = (item = ITEM) => isFillable(ACCESS, V2, item);

  it('accepts an item the seller holds, unequipped and approved', async () => {
    expect(await check()).toBe(true);
  });

  it('rejects an item that was moved, equipped, or whose approval was withdrawn', async () => {
    owners.set(706, OTHER);
    expect(await check()).toBe(false);
    owners.clear();
    h.isClothingTokenEquipped.mockResolvedValueOnce(true);
    expect(await check()).toBe(false);
    approvedForAll = false;
    expect(await check()).toBe(false);
    approved = V2.toLowerCase();
    expect(await check()).toBe(true);
  });

  it('rejects a token that no longer exists, but reports a failed read', async () => {
    h.readContract.mockRejectedValueOnce({ code: 3, message: 'execution reverted: custom error 0x7e273289' });
    expect(await check()).toBe(false);
    h.readContract.mockRejectedValueOnce(new Error('fetch failed'));
    await expect(check()).rejects.toThrow('fetch failed');
  });

  it('leaves other collections alone', async () => {
    expect(await check({ ...ITEM, nftContract: OTHER })).toBe(true);
    expect(h.readContract).not.toHaveBeenCalled();
  });
});

describe('markUnfillable', () => {
  const row = (tokenId: number, marketplace = V2) =>
    ({ id: `9369-${marketplace.toLowerCase()}-${tokenId}`, tokenId: String(tokenId), sellerAddress: SELLER, collectionAddress: CLOTHING }) as MarketplaceListing;
  const marked = (rows: MarketplaceListing[]) => rows.filter((l) => l.unfillable).map((l) => l.tokenId);
  const checked = () => h.readContract.mock.calls.filter(([c]) => c.method.includes('ownerOf')).length;

  it('marks the blocked listing and keeps every row in order', async () => {
    owners.set(1, OTHER);
    const result = await markUnfillable([row(1), row(2)], V2);
    expect(result.map((l) => l.tokenId)).toEqual(['1', '2']);
    expect(marked(result)).toEqual(['1']);
  });

  it('never checks listings on the previous marketplace, which holds items itself', async () => {
    expect(marked(await markUnfillable([row(1, V1)], V2))).toEqual([]);
    expect(h.readContract).not.toHaveBeenCalled();
  });

  it('looks past many blocked listings, and stops once enough can be bought', async () => {
    for (let id = 0; id < 25; id += 1) owners.set(id, OTHER);
    const result = await markUnfillable(Array.from({ length: 60 }, (_, id) => row(id)), V2);
    expect(marked(result)).toHaveLength(25);
    expect(checked()).toBe(30);
  });

  it('leaves a listing unmarked when the chain cannot be read', async () => {
    h.readContract.mockRejectedValue(new Error('fetch failed'));
    expect(marked(await markUnfillable([row(1)], V2))).toEqual([]);
  });
});
