/**
 * POST /api/marketplace/buy — custodially buy an active listing, settled in
 * WILD. Authenticate the ZERO token → validate input → execute the buy (approve
 * the authoritative on-chain price + buy) as one sponsored, atomically-batched
 * UserOp.
 *
 * Body: { listingId: uint string, marketplace?: address the listing lives on }
 */
import { NextResponse } from 'next/server';
import { authenticate } from '@/features/marketplace/auth';
import { executeBuy } from '@/features/marketplace/trades';
import {
  marketplaceErrorResponse,
  parseAddress,
  parseUint,
  readJsonObject,
} from '@/features/marketplace/http';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const identity = await authenticate(request);
    const body = await readJsonObject(request);

    const listingId = parseUint(body.listingId, 'listingId', 0);

    const marketplace =
      body.marketplace === undefined ? undefined : parseAddress(body.marketplace, 'marketplace');

    const transactionHash = await executeBuy(identity, listingId, marketplace);
    return NextResponse.json({ ok: true, transactionHash });
  } catch (err) {
    return marketplaceErrorResponse(err);
  }
}
