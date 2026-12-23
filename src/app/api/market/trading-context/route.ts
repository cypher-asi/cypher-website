/**
 * GET /api/market/trading-context?collection=<addr>&editionId=<0x…32bytes>
 *
 * The authenticated viewer's trading context for one store edition — what the trade
 * panel needs to gate buy/list/cancel: their wallet, whether they own a token of the
 * edition, and whether a token is free (unequipped and not already listed) to list. Also returns the token
 * id they could list (the panel is edition-scoped, but list() is token-specific).
 *
 * Unauthenticated is not an error: it returns an unknown context so the panel shows
 * "connect your wallet". All values are the viewer's own / public on-chain data.
 */
import { NextResponse } from 'next/server';
import { authenticate } from '@/features/marketplace/auth';
import {
  indexerFetch,
  INDEXER_LIVE_REVALIDATE,
  INDEXER_MARKET_LISTINGS_CAP,
  type IndexerInventoryResponse,
  type MarketplaceListingsResponse,
} from '@/lib/indexer';
import { isClothingTokenEquipped } from '@/features/marketplace/clothing-usage';
import { listingsOnMarketplace } from '@/sites/wilderworld/marketplace/live-market';
import type { TradingContext } from '@/sites/wilderworld/marketplace/market-data';

export const dynamic = 'force-dynamic';

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const EDITION = /^0x[0-9a-fA-F]{64}$/;
const enc = encodeURIComponent;

type TradingContextResponse = { context: TradingContext; listableTokenId: string | null };

function json(body: TradingContextResponse, status = 200) {
  return NextResponse.json(body, { status });
}

/**
 * Token ids of this edition the wallet already has listed, or null when that cannot be
 * established. The marketplace keeps a listed item in the seller's wallet and accepts a
 * second listing of it, so ownership alone does not mean a token is free to list.
 */
async function listedTokenIds(wallet: string, collection: string, editionId: string) {
  const marketplace = process.env.NFT_MARKETPLACE_ADDRESS;
  if (!marketplace) return null;
  const res = await indexerFetch<MarketplaceListingsResponse>(
    `/v1/marketplace/listings?seller=${enc(wallet)}&collection=${enc(collection)}` +
      `&editionId=${enc(editionId)}&status=active&limit=${INDEXER_MARKET_LISTINGS_CAP}`,
    INDEXER_LIVE_REVALIDATE,
  );
  // A truncated page could hide a listing, so it is not proof that a token is free.
  if (!res || res.total > res.items.length) return null;
  return new Set(listingsOnMarketplace(res.items, marketplace).map((l) => l.tokenId));
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const collection = searchParams.get('collection');
  const editionId = searchParams.get('editionId');
  if (!collection || !ADDRESS.test(collection) || !editionId || !EDITION.test(editionId)) {
    return json({ context: { ownership: 'unknown', usage: 'unknown' }, listableTokenId: null }, 400);
  }

  let wallet: string | null = null;
  try {
    wallet = (await authenticate(request)).zeroWalletAddress.toLowerCase();
  } catch {
    // Not signed in → no wallet; panel prompts to connect. Not an error.
    return json({ context: { ownership: 'unknown', usage: 'unknown' }, listableTokenId: null });
  }

  // The viewer's tokens of this edition (inventory filtered by editionId).
  const inv = await indexerFetch<IndexerInventoryResponse>(
    `/v1/inventory?wallet=${enc(wallet)}&collection=${enc(collection)}&editionId=${enc(editionId)}&chainId=9369&limit=50`,
    INDEXER_LIVE_REVALIDATE,
  );
  const tokens = inv?.items ?? [];
  if (tokens.length === 0) {
    // Not an owner: usage (the viewer's own equip-lock) is irrelevant to buying, the
    // only action open to them, so report 'unlocked' to keep Buy enabled. List/sell
    // stay gated on ownership regardless.
    return json({ context: { wallet, ownership: 'not_owned', usage: 'unlocked' }, listableTokenId: null });
  }

  const listed = await listedTokenIds(wallet, collection, editionId);
  if (!listed) {
    return json({ context: { wallet, ownership: 'verified', usage: 'unknown' }, listableTokenId: null });
  }

  // Find the first unlisted, unlocked (unequipped) token — the one the viewer could list. An
  // equipped token is transfer-locked on-chain, so a listing of it could never fill.
  let listableTokenId: string | null = null;
  for (const token of tokens) {
    if (listed.has(token.tokenId)) continue;
    try {
      if (!(await isClothingTokenEquipped(collection, token.tokenId))) {
        listableTokenId = token.tokenId;
        break;
      }
    } catch {
      // An unreadable token is treated as not listable; keep scanning the rest.
    }
  }

  // Everything already listed is not an equip lock: the panel explains that case itself.
  const hasListed = tokens.some((token) => listed.has(token.tokenId));
  const usage: TradingContext['usage'] = listableTokenId || hasListed ? 'unlocked' : 'equipped';
  return json({ context: { wallet, ownership: 'verified', usage }, listableTokenId });
}
