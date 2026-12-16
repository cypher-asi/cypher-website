import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import VibeshiftProduct from '@/sites/wilderworld/marketplace/wokeley/VibeshiftProduct';

export const metadata: Metadata = {
  title: 'WOKELEY VIBESHIFT',
  robots: { index: false, follow: false },
};

export default function WokeleyPage() {
  if (process.env.NEXT_PUBLIC_WOKELEY_PREVIEW !== '1') notFound();
  return <VibeshiftProduct />;
}
