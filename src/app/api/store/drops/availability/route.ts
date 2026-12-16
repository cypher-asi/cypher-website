/**
 * GET /api/store/drops/availability?productId=&variantId= — live remaining for a
 * drop edition (cap minus minted, read on-chain). Display only; the cap is enforced
 * on-chain at mint. No auth: it returns only public on-chain counts.
 */
import { NextResponse } from 'next/server';
import { dropAvailability } from '@/features/store/drops';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get('productId');
  const variantId = searchParams.get('variantId');
  if (!productId || !variantId) {
    return NextResponse.json({ error: 'productId and variantId are required' }, { status: 400 });
  }
  try {
    const availability = await dropAvailability(productId, variantId);
    return NextResponse.json(availability, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'availability_unavailable' }, { status: 502 });
  }
}
