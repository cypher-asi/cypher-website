import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import DropProduct from '@/sites/wilderworld/marketplace/daily-drops/DropProduct';
import { dropIsRevealed, dropNow, findQueuedDrop } from '@/sites/wilderworld/marketplace/daily-drops/schedule';

// The reveal gate depends on the current time, so this route is evaluated per
// request rather than cached at build (a drop 404s until its noon-Pacific go-live).
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const drop = findQueuedDrop((await params).slug);
  if (!drop) return {};
  const price = drop.priceUsd === null ? '' : ` $${drop.priceUsd} USD.`;
  const cap = drop.editionCap ? ` Limited edition of ${drop.editionCap}.` : '';
  return {
    title: `${drop.brand} ${drop.name}`,
    description: `${drop.brand} ${drop.name} in ${[drop.primaryColor, drop.secondaryColor].filter(Boolean).join(' / ')}. A digital ${drop.category.toLowerCase()} for Wilder World.${price}${cap}`,
  };
}

export default async function Page({ params }: Props) {
  const drop = findQueuedDrop((await params).slug);
  if (!drop) notFound();
  // Hidden until it goes live, unless the queue preview flag is on (for staging).
  const preview = process.env.NEXT_PUBLIC_DROP_QUEUE_PREVIEW === '1';
  if (!preview && !dropIsRevealed(drop, dropNow())) notFound();
  // Deferred import: market-identity is server-only and stays off this module's top level.
  const { marketIdentity } = await import('@/sites/wilderworld/marketplace/market-identity');
  return <DropProduct drop={drop} identity={marketIdentity(drop.assetId, drop.variantId)} />;
}
