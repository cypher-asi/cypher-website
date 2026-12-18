import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import RoamProduct from '@/sites/wilderworld/marketplace/drifter/RoamProduct';

export const metadata: Metadata = {
  title: 'ROAM DRIFTER',
  description: 'DAILY 003. ROAM DRIFTER in Charcoal / Steel. A digital hat for Wilder World. $9 USD. Limited edition of 100.',
};
export default function DrifterPage() {
  if (process.env.NEXT_PUBLIC_DRIFTER_PREVIEW === '0') notFound();
  return <RoamProduct/>;
}
