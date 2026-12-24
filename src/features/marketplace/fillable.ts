/**
 * Whether a listing can still be bought. A listed item stays in the seller's wallet, so a
 * listing can outlive the sale it promises: the seller may have moved the item, equipped it
 * in game (which locks transfers), or withdrawn the marketplace's permission to move it.
 * Buying such a listing always reverts, so Buy has to skip it.
 */
import 'server-only';
import { getContract, readContract } from 'thirdweb';
import type { MarketplaceListing } from '@/lib/indexer';
import { isClothingTokenEquipped } from './clothing-usage';
import { getReadContext, type ReadContext } from './custody';
import { parseListingId, sameAddress } from './listing-id';
import { CLOTHING_ADDRESS } from './tradeable';

const OWNER_METHOD = 'function ownerOf(uint256 tokenId) view returns (address)';
const APPROVED_FOR_ALL_METHOD =
  'function isApprovedForAll(address owner, address operator) view returns (bool)';
const APPROVED_METHOD = 'function getApproved(uint256 tokenId) view returns (address)';
const REVERTED = /revert/i;

/** Listings are checked in small groups, cheapest first, until this many can be bought. */
const GROUP_SIZE = 10;
const ENOUGH_FILLABLE = 5;

export interface ListedItem {
  seller: string;
  nftContract: string;
  tokenId: bigint;
}

type ReadAccess = Pick<ReadContext, 'client' | 'chain'>;

/** Throws when the chain cannot be read; the caller decides what that means. */
export async function isFillable(
  { client, chain }: ReadAccess,
  marketplace: string,
  { seller, nftContract, tokenId }: ListedItem,
): Promise<boolean> {
  // Only clothing trades today, and these are its rules.
  if (!sameAddress(nftContract, CLOTHING_ADDRESS)) return true;

  const contract = getContract({ client, chain, address: nftContract });
  let owner: string;
  try {
    owner = await readContract({ contract, method: OWNER_METHOD, params: [tokenId] });
  } catch (err) {
    // ownerOf reverts for a token that no longer exists. thirdweb throws the node's plain
    // error object here, not an Error.
    if (REVERTED.test(String((err as { message?: unknown } | null)?.message))) return false;
    throw err;
  }
  if (!sameAddress(owner, seller)) return false;

  const [equipped, approvedForAll, approved] = await Promise.all([
    isClothingTokenEquipped(nftContract, tokenId.toString()),
    readContract({ contract, method: APPROVED_FOR_ALL_METHOD, params: [seller, marketplace] }),
    readContract({ contract, method: APPROVED_METHOD, params: [tokenId] }),
  ]);
  return !equipped && (approvedForAll || sameAddress(approved, marketplace));
}

/**
 * Mark the listings on `marketplace` that can no longer be bought. `listings` must be sorted
 * by price. Checking stops once enough of the cheapest can be bought, because Buy only ever
 * takes the cheapest one. They are marked, not removed: their sellers still need to see and
 * cancel them. A listing that could not be checked is left unmarked.
 */
export async function markUnfillable(
  listings: MarketplaceListing[],
  marketplace: string,
): Promise<MarketplaceListing[]> {
  const candidates = listings.filter((l) => sameAddress(parseListingId(l.id)?.marketplace, marketplace));
  if (candidates.length === 0) return listings;
  const context = getReadContext();
  const unfillable = new Set<string>();

  const checkFrom = async (start: number, fillable: number): Promise<void> => {
    const group = candidates.slice(start, start + GROUP_SIZE);
    if (group.length === 0 || fillable >= ENOUGH_FILLABLE) return;
    const results = await Promise.all(
      group.map((l) =>
        isFillable(context, marketplace, {
          seller: l.sellerAddress,
          nftContract: l.collectionAddress,
          tokenId: BigInt(l.tokenId),
        }).catch(() => true),
      ),
    );
    results.forEach((ok, i) => {
      if (!ok) unfillable.add(group[i].id);
    });
    await checkFrom(start + GROUP_SIZE, fillable + results.filter(Boolean).length);
  };
  await checkFrom(0, 0);

  return listings.map((l) => (unfillable.has(l.id) ? { ...l, unfillable: true } : l));
}
