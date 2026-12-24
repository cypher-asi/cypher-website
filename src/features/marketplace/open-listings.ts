/**
 * Stops one item being listed twice. The contract accepts a second listing of an item that is
 * already for sale; once one of them sells, the other stays open but can never fill, and it
 * would come back to life if the seller ever got the item back.
 *
 * The indexer knows a seller's listings but runs a few seconds behind, so the newest listings
 * are also read from the contract. The contract decides whether any of them is still open.
 */
import 'server-only';
import { getContract, readContract } from 'thirdweb';
import {
  indexerFetch,
  INDEXER_LIVE_REVALIDATE,
  INDEXER_MARKET_LISTINGS_CAP,
  type MarketplaceListingsResponse,
} from '@/lib/indexer';
import { listingsOnMarketplace } from '@/sites/wilderworld/marketplace/live-market';
import type { CustodialSigner } from './custody';
import { MarketplaceError } from './http';
import { sameAddress } from './listing-id';

const NEXT_LISTING_ID_METHOD = 'function nextListingId() view returns (uint256)';
const LISTINGS_METHOD =
  'function listings(uint256) view returns (address, address, uint256, uint256, uint256, uint8, bool)';
const ZERO_ADDRESS = `0x${'0'.repeat(40)}`;

/** How many of the newest listings to read from the contract, to cover the indexer's delay. */
const RECENT_LISTINGS = 25;

interface Item {
  seller: string;
  nftContract: string;
  tokenId: bigint;
}

const itemKey = ({ seller, nftContract, tokenId }: Item) =>
  `${seller}-${nftContract}-${tokenId}`.toLowerCase();

const listingInProgress = new Set<string>();
// The last listing made here for each item. An RPC node can lag behind the one that confirmed it.
const lastListed = new Map<string, bigint>();

const unavailable = () =>
  new MarketplaceError(503, 'Could not check your current listings. Please try again in a moment.');

/** Run `list` only if the item has no open listing, and only once at a time per item. */
export async function withSingleListing<T extends { listingId: string | null }>(
  signer: CustodialSigner,
  item: Item,
  list: () => Promise<T>,
): Promise<T> {
  const key = itemKey(item);
  if (listingInProgress.has(key)) {
    throw new MarketplaceError(409, 'This item is already being listed. Please wait a moment.');
  }
  listingInProgress.add(key);
  try {
    if (await hasOpenListing(signer, item)) {
      throw new MarketplaceError(
        409,
        'This item is already listed. Cancel that listing before listing it again.',
      );
    }
    const result = await list();
    if (result.listingId !== null) lastListed.set(key, BigInt(result.listingId));
    return result;
  } finally {
    listingInProgress.delete(key);
  }
}

async function hasOpenListing(signer: CustodialSigner, item: Item): Promise<boolean> {
  const marketplace = getContract({
    client: signer.client,
    chain: signer.chain,
    address: signer.config.marketplaceAddress,
  });
  const previous = lastListed.get(itemKey(item));

  const [indexed, nextListingId] = await Promise.all([
    indexedListingIds(signer.config.marketplaceAddress, item),
    readContract({ contract: marketplace, method: NEXT_LISTING_ID_METHOD, params: [] }),
  ]);

  const ids = new Set<bigint>(indexed);
  if (previous !== undefined) ids.add(previous);
  for (let back = 1; back <= RECENT_LISTINGS && BigInt(back) <= nextListingId; back += 1) {
    ids.add(nextListingId - BigInt(back));
  }

  const open = await Promise.all(
    [...ids].map(async (id) => {
      const [seller, nftContract, tokenId, , , , active] = await readContract({
        contract: marketplace,
        method: LISTINGS_METHOD,
        params: [id],
      });
      // We made this listing, so an empty answer means this node has not caught up yet.
      if (id === previous && sameAddress(seller, ZERO_ADDRESS)) return true;
      return (
        active &&
        tokenId === item.tokenId &&
        sameAddress(seller, item.seller) &&
        sameAddress(nftContract, item.nftContract)
      );
    }),
  );
  return open.includes(true);
}

/** This seller's open listings of the item, as the indexer knows them. */
async function indexedListingIds(marketplace: string, item: Item): Promise<bigint[]> {
  const page = async (offset: number) => {
    const res = await indexerFetch<MarketplaceListingsResponse>(
      `/v1/marketplace/listings?seller=${encodeURIComponent(item.seller)}` +
        `&collection=${encodeURIComponent(item.nftContract)}&status=active` +
        `&limit=${INDEXER_MARKET_LISTINGS_CAP}&offset=${offset}`,
      INDEXER_LIVE_REVALIDATE,
    );
    // Without this list an older listing could be missed, so do not guess.
    if (!res) throw unavailable();
    return res;
  };

  const first = await page(0);
  const offsets: number[] = [];
  for (let at = INDEXER_MARKET_LISTINGS_CAP; at < first.total; at += INDEXER_MARKET_LISTINGS_CAP) {
    offsets.push(at);
  }
  const rest = await Promise.all(offsets.map(page));
  const listings = [first, ...rest].flatMap((res) => res.items);
  return listingsOnMarketplace(listings, marketplace)
    .filter((listing) => listing.tokenId === item.tokenId.toString())
    .map((listing) => BigInt(listing.listingId));
}
