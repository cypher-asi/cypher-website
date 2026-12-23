/**
 * POST /api/marketplace/cancel — custodially cancel the caller's own active
 * listing, returning the escrowed NFT. Authenticate the ZERO token → validate
 * input → execute the cancel as one sponsored UserOp. Seller-only is enforced
 * on-chain.
 *
 * Body: { listingId: uint string, marketplace?: address the listing lives on }
 */
import { NextResponse } from 'next/server';
import { authenticate } from '@/features/marketplace/auth';
import { executeCancel } from '@/features/marketplace/trades';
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

    const transactionHash = await executeCancel(identity, listingId, marketplace);
    return NextResponse.json({ ok: true, transactionHash });
  } catch (err) {
    return marketplaceErrorResponse(err);
  }
}
