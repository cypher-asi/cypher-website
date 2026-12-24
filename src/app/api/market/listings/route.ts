import { NextResponse } from 'next/server';
import {
  hasIndexerConfig,
  indexerFetch,
  INDEXER_LIVE_REVALIDATE,
  INDEXER_MARKET_LISTINGS_CAP,
  type MarketplaceListing,
  type MarketplaceListingsResponse,
} from '@/lib/indexer';
import { markUnfillable } from '@/features/marketplace/fillable';
import { LEGACY_MARKETPLACE_ADDRESS } from '@/features/marketplace/listing-id';
import { listingsOnMarketplace } from '@/sites/wilderworld/marketplace/live-market';

export const revalidate = 0;

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const EDITION = /^0x[0-9a-fA-F]{64}$/;
const enc = encodeURIComponent;

/**
 * GET /api/market/listings?collection=<addr>&editionId=<0x…32bytes>
 *
 * Active WILD asks for ONE store edition — the live order book behind a product's
 * trade panel. Edition-scoped (not whole-collection): the indexer filters listings
 * to the tokens minted into that edition. Returns the raw listing rows and lets the
 * client map + validate them into a MarketSnapshot, so the snapshot's on-chain
 * identity stays authored by the panel (and matches what it validates against).
 *
 * Returns listings on the current marketplace (`NFT_MARKETPLACE_ADDRESS`) and on the
 * previous one, whose sellers still need to see and cancel theirs. The panel tells them
 * apart by the listing id. Listings on any other contract are left out. A listing that can
 * no longer be bought is marked `unfillable`, so Buy skips it.
 *
 * `configured:false` means trading is not wired on this deployment yet (no indexer
 * or marketplace config) → the panel stays unconfigured rather than showing an empty "live" book.
 * A genuine upstream failure is a loud 502 so the panel shows "unavailable".
 */
export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const collection = searchParams.get('collection');
  const editionId = searchParams.get('editionId');

  if (!collection || !ADDRESS.test(collection) || !editionId || !EDITION.test(editionId)) {
    return NextResponse.json({ items: [], configured: true, error: true }, { status: 400 });
  }

  const marketplace = process.env.NFT_MARKETPLACE_ADDRESS;
  if (!hasIndexerConfig() || !marketplace) {
    return NextResponse.json({ items: [] as MarketplaceListing[], configured: false, error: false });
  }

  const url =
    `/v1/marketplace/listings?collection=${enc(collection)}&editionId=${enc(editionId)}` +
    `&status=active&sort=price_asc&limit=${INDEXER_MARKET_LISTINGS_CAP}`;
  const res = await indexerFetch<MarketplaceListingsResponse>(url, INDEXER_LIVE_REVALIDATE);
  if (!res) {
    return NextResponse.json({ items: [], configured: true, error: true }, { status: 502 });
  }
  const listings = listingsOnMarketplace(res.items, marketplace, LEGACY_MARKETPLACE_ADDRESS);
  return NextResponse.json({
    items: await markUnfillable(listings, marketplace),
    configured: true,
    error: false,
  });
}
