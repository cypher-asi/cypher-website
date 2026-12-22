/**
 * GET /api/market/trading-context?collection=<addr>&editionId=<0x…32bytes>
 *
 * The authenticated viewer's trading context for one store edition — what the trade
 * panel needs to gate buy/list/cancel: their wallet, whether they own a token of the
 * edition, and whether a token is free (unequipped) to list. Also returns the token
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
  type IndexerInventoryResponse,
} from '@/lib/indexer';
import { isClothingTokenEquipped } from '@/features/marketplace/clothing-usage';
import type { TradingContext } from '@/sites/wilderworld/marketplace/market-data';

export const dynamic = 'force-dynamic';

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const EDITION = /^0x[0-9a-fA-F]{64}$/;
const enc = encodeURIComponent;

type TradingContextResponse = { context: TradingContext; listableTokenId: string | null };

function json(body: TradingContextResponse, status = 200) {
  return NextResponse.json(body, { status });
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

  // Find the first unlocked (unequipped) token — the one the viewer could list. An
  // equipped token is transfer-locked on-chain, so a listing of it could never fill.
  let listableTokenId: string | null = null;
  for (const token of tokens) {
    try {
      if (!(await isClothingTokenEquipped(collection, token.tokenId))) {
        listableTokenId = token.tokenId;
        break;
      }
    } catch {
      // An unreadable token is treated as not listable; keep scanning the rest.
    }
  }

  const usage: TradingContext['usage'] = listableTokenId ? 'unlocked' : 'equipped';
  return json({ context: { wallet, ownership: 'verified', usage }, listableTokenId });
}
