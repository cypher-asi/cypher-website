import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import FangProduct from '@/sites/wilderworld/marketplace/facet/FangProduct';

export const metadata: Metadata = {
  title: 'FANG FACET',
  description: 'DAILY 005. FANG FACET in Storm. A digital helmet for Wilder World. $9 USD. Limited edition of 100.',
};
export default function FacetPage() {
  if (process.env.NEXT_PUBLIC_FACET_PREVIEW === '0') notFound();
  return <FangProduct/>;
}
