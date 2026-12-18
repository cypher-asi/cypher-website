import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import RoamProduct from '@/sites/wilderworld/marketplace/dustwalk/RoamProduct';

export const metadata: Metadata = {
  title: 'ROAM DUSTWALK',
  description: 'DAILY 004. ROAM DUSTWALK in Wiami Sand. A digital boot for Wilder World. $9 USD. Limited edition of 100.',
};
export default function DustwalkPage() {
  if (process.env.NEXT_PUBLIC_DUSTWALK_PREVIEW === '0') notFound();
  return <RoamProduct/>;
}
