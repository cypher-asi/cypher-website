import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import VibeshiftProduct from '@/sites/wilderworld/marketplace/wokeley/VibeshiftProduct';

export const metadata: Metadata = {
  title: 'WOKELEY VIBESHIFT',
};

export default function WokeleyPage() {
  // Live by default; NEXT_PUBLIC_WOKELEY_PREVIEW=0 hides the drop alongside the home hero.
  if (process.env.NEXT_PUBLIC_WOKELEY_PREVIEW === '0') notFound();
  return <VibeshiftProduct />;
}
