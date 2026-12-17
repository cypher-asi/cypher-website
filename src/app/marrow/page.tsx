import type { Metadata } from 'next';
import { FANG } from '@/sites/wilderworld/marketplace/marrow/drop';
import { notFound } from 'next/navigation';
import FangProduct from '@/sites/wilderworld/marketplace/marrow/FangProduct';

export const metadata: Metadata = {
  title: 'FANG MARROW',
  description: FANG.lore,
};
export default function MarrowPage() {
  if (process.env.NEXT_PUBLIC_MARROW_PREVIEW === '0') notFound();
  return <FangProduct/>;
}
