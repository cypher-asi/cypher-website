/* ---------------------------------------------------------------------------
   Server-only indexer API helpers.

   The base URL and key are read from `INDEXER_API_URL` / `INDEXER_API_KEY`
   and only ever used here (inside route handlers), so they never reach the
   browser. Callers should treat missing config as an empty result rather
   than an error, mirroring the graceful fallback in `opensea.ts`.
   --------------------------------------------------------------------------- */
import { parseListingId } from '@/features/marketplace/listing-id';
import type { MarketNft } from './opensea';

export const INDEXER_REVALIDATE = 300;

// Cache setting for the fetches that back live-state surfaces — the Listed grid,
// Yours, and the floor/listed/volume stats. These must read LIVE (no Data Cache):
// the order-book processor indexes a beat behind chain head, so after a trade the
// client invalidates and *polls* these reads until the new state lands — a cached
// read (even a few seconds of stale-while-revalidate) would keep serving pre-trade
// data and defeat the poll. `0` = no-store in `indexerFetch`. Normal browsing is
// throttled by the client-side staleTime instead. Collection metadata
// (name/supply/owners) and trait aggregation change on mints/transfers, not
// trades, so they keep their longer cache windows.
export const INDEXER_LIVE_REVALIDATE = 0;

// Trait aggregation walks the whole collection (many indexer calls), so cache
// those page fetches for much longer — traits change rarely, and this keeps the
// expensive walk to ~once/hour per collection instead of on every cold view.
export const INDEXER_TRAITS_REVALIDATE = 3600;

// ETH-mainnet holdings are read-only here (not traded on this marketplace), so
// they need no live/no-store read — mainnet balances only change on external
// transfers, never on an action in this app. A short Data Cache window collapses
// the (wallet × collection) fan-out across repeated renders and across users,
// while staying fresh enough for a holdings view. Link/unlink still invalidate
// the client cache immediately, so a newly linked wallet's assets show at once.
export const INDEXER_ETH_HOLDINGS_REVALIDATE = 60;

export function hasIndexerConfig(): boolean {
  return Boolean(process.env.INDEXER_API_URL && process.env.INDEXER_API_KEY);
}

/** Fetch a JSON endpoint from the indexer. Returns null on any failure. */
export async function indexerFetch<T>(
  path: string,
  revalidate: number = INDEXER_REVALIDATE
): Promise<T | null> {
  const baseUrl = process.env.INDEXER_API_URL;
  const key = process.env.INDEXER_API_KEY;
  if (!baseUrl || !key) return null;
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: { 'x-api-key': key, accept: 'application/json' },
      // revalidate <= 0 → read live (no Data Cache); the trade-reflecting surfaces
      // pass 0 so a post-trade poll always sees the freshly-indexed state.
      ...(revalidate > 0 ? { next: { revalidate } } : { cache: 'no-store' as const }),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export type IndexerAttribute = {
  trait_type: string;
  value: unknown;
};

export type IndexerAsset = {
  id: string;
  collectionAddress: string;
  collectionName: string;
  tokenId: string;
  ownerAddress: string;
  chainId: number;
  tokenStandard: string;
  balance: string;
  tokenUri: string | null;
  metadata: {
    asset_id?: string;
    tag?: string;
    name?: string;
    description?: string;
    image?: string;
    animationUrl?: string;
    attributes?: IndexerAttribute[] | null;
  } | null;
};

export type IndexerInventoryResponse = {
  items: IndexerAsset[];
  // Optional so a degraded envelope still parses; `total` is the primary
  // pagination driver, with a short-page heuristic as runtime fallback.
  total?: number;
  limit?: number;
  offset?: number;
};

/**
 * Shape of `GET /v1/inventory/attributes/counts` — every trait type with its
 * values and per-value item counts, aggregated server-side in one query.
 * Trait types come back alphabetical, values sorted by count desc.
 */
export type IndexerAttributeCounts = {
  attributes: Array<{
    traitType: string;
    values: Array<{ value: string; count: number }>;
  }>;
};

/** Page size for the browse grid — matches the ETH grid cadence and keeps the
 * initial render light (each Z-Chain image is multi-MB, so fewer per page). */
export const INDEXER_GRID_LIMIT = 50;

/** Page size for full-collection walks (item lookup, trait aggregation) —
 * larger to minimise round-trips. */
export const INDEXER_PAGE_LIMIT = 200;

/**
 * Active listings pulled in one shot for the "listed" grid. The grid collapses
 * single-unit listings to one floor card per token and shows bundles separately,
 * which needs the whole active set at once (correct floor-dedupe can't be done
 * across offset pages). This equals the listings endpoint's own per-request max,
 * so it's a single call; the marketplace is far below it today. If a collection
 * ever exceeds it, the grid shows the cheapest CAP listings and the route logs a
 * truncation warning — page the endpoint here if that ever becomes real. */
export const INDEXER_MARKET_LISTINGS_CAP = 200;

/**
 * Whether more inventory pages remain after the page just fetched. Exact when
 * the envelope carries `total`; otherwise falls back to the full-page
 * heuristic (a page shorter than `limit` means the collection is exhausted).
 */
export function hasMoreInventory(
  page: IndexerInventoryResponse,
  offset: number,
  limit: number = INDEXER_PAGE_LIMIT
): boolean {
  return typeof page.total === 'number'
    ? offset + page.items.length < page.total
    : page.items.length === limit;
}

/**
 * Resolve a metadata media URI to a fetchable URL. Rewrites `ar://` to arweave and
 * `ipfs://` (and the `ipfs://ipfs/` double prefix) to a public gateway, keeps the
 * immutable CID but swaps the rate-limiting dweb/ipfs.io gateways for the verified
 * public image gateway, passes other http(s) through, and returns null otherwise.
 */
export function resolveMediaUrl(uri: string | null | undefined): string | null {
  if (!uri) return null;
  if (uri.startsWith('ar://')) {
    const path = uri.slice(5);
    return /^[A-Za-z0-9_-]{43}(?:\/[A-Za-z0-9_./-]*)?$/.test(path) && !path.split('/').includes('..') ? 'https://arweave.net/' + path : null;
  }
  if (uri.startsWith('ipfs://')) {
    const rest = uri.slice('ipfs://'.length).replace(/^ipfs\//, '');
    return `https://ipfs.filebase.io/ipfs/${rest}`;
  }
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    try {
      const url = new URL(uri);
      // The explorer's default dweb/ipfs.io gateway is rate-limiting artwork.
      // Keep the immutable CID and use the verified public image gateway.
      if (['dweb.link','ipfs.io','gateway.ipfs.io'].includes(url.hostname) && url.pathname.startsWith('/ipfs/')) return 'https://ipfs.filebase.io' + url.pathname;
    } catch { return null; }
    return uri;
  }
  return null;
}

/** Convert an indexer asset to the shared `MarketNft` shape. */
export function normalizeIndexerAsset(
  asset: IndexerAsset,
  collectionSlug: string,
  chain: string,
  owned = false
): MarketNft {
  const metadata = asset.metadata;
  const balance = Number(asset.balance);
  return {
    identifier: asset.tokenId,
    sourceAssetId: typeof metadata?.asset_id === 'string' ? metadata.asset_id : null,
    instanceTag: typeof metadata?.tag === 'string' ? metadata.tag : null,
    name: metadata?.name || `#${asset.tokenId}`,
    image: resolveMediaUrl(metadata?.image),
    collectionSlug,
    contract: asset.collectionAddress,
    chain,
    // The indexer carries no listings/prices; OpenSea supplies live pricing.
    priceEth: null,
    traits: (metadata?.attributes ?? [])
      .filter((a) => Boolean(a.trait_type))
      .map((a) => ({ type: a.trait_type, value: String(a.value) })),
    // "Yours" view: the connected user holds this and can list it.
    ...(owned ? { owned: true, balance: Number.isFinite(balance) ? balance : 1 } : {}),
  };
}

/** A row from `GET /v1/marketplace/listings` (the order-book read API). */
export type MarketplaceListing = {
  id: string;
  listingId: string;
  sellerAddress: string;
  collectionAddress: string;
  tokenId: string;
  amount: number;
  chainId: number;
  paymentToken: string;
  priceRaw: string;
  priceFormatted: string | null;
  status: string;
  buyerAddress: string | null;
  createdAt: string;
  expiresAt: string | null;
  nft: {
    tokenUri: string | null;
    metadata: {
      name?: string | null;
      image?: string | null;
      description?: string | null;
      animationUrl?: string | null;
      attributes?: IndexerAttribute[] | null;
    } | null;
  } | null;
  /** Added by our listings route, not the indexer: the item can no longer change hands. */
  unfillable?: boolean;
};

export type MarketplaceListingsResponse = {
  items: MarketplaceListing[];
  total: number;
  limit: number;
  offset: number;
};

/** A row from `GET /v1/marketplace/collections` — per-collection order-book stats. */
export type MarketplaceCollectionStat = {
  collectionAddress: string;
  collectionName: string;
  activeListings: number;
  floorPriceRaw: string | null;
  floorPriceFormatted: string | null;
};

export type MarketplaceCollectionsResponse = { collections: MarketplaceCollectionStat[] };

/** WILD (18-decimal) amount from a raw uint256 string, or null. Precision is
 * fine for display-scale values (well under 2^53 / 1e18 ≈ 9M WILD). */
export function wildFromRaw(raw: string | null | undefined): number | null {
  if (!raw) return null;
  try {
    return Number(BigInt(raw)) / 1e18;
  } catch {
    return null;
  }
}

/**
 * Convert an active marketplace listing to the shared `MarketNft` shape, carrying
 * the WILD price + listing fields the ETH path doesn't have. `priceEth` stays null
 * (Z-Chain settles in WILD); the card/modal read `priceWild` instead.
 */
export function normalizeMarketplaceListing(
  listing: MarketplaceListing,
  collectionSlug: string,
  chain: string,
  fungible = false
): MarketNft {
  const metadata = listing.nft?.metadata;
  return {
    identifier: listing.tokenId,
    name: metadata?.name || `#${listing.tokenId}`,
    image: resolveMediaUrl(metadata?.image),
    collectionSlug,
    contract: listing.collectionAddress,
    chain,
    priceEth: null,
    // Traits now come through from the listings endpoint (same metadata as the
    // inventory-sourced views), so the Listed grid shows + filters on them.
    traits: (metadata?.attributes ?? [])
      .filter((a) => Boolean(a.trait_type))
      .map((a) => ({ type: a.trait_type, value: String(a.value) })),
    listingId: listing.listingId,
    marketplace: parseListingId(listing.id)?.marketplace,
    priceWild: { raw: listing.priceRaw, formatted: listing.priceFormatted },
    sellerAddress: listing.sellerAddress.toLowerCase(),
    status: listing.status,
    amount: listing.amount,
    fungible,
  };
}
