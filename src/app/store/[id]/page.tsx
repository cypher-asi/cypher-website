import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ProductDetail from '@/sites/wilderworld/accessories/ProductDetail';
import { findIndividualProduct, individualStoreProducts } from '@/sites/wilderworld/accessories/fashion';
import { findMarketProduct } from '@/sites/wilderworld/marketplace/catalog';
import type { TokenMarketIdentity } from '@/sites/wilderworld/marketplace/market-data';

export function generateStaticParams() {
  const ids = new Set(individualStoreProducts.flatMap(product => [product.id, product.familyId]));
  return [...ids].filter(id => findIndividualProduct(id)).map(id => ({ id }));
}
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const product = findIndividualProduct((await params).id);
  return {
    title: `${product?.name ?? 'Accessory'} — Wilder World`,
    description: product?.description,
    robots: { index: false, follow: false },
  };
}
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = findIndividualProduct((await params).id);
  if (!product) notFound();
  // Resolve each variant's on-chain market identity (editionId) at build time; the
  // catalogue is server-only and stays off the client bundle. ProductDetail derives
  // its colour options from the same marketProduct.variants keyed here.
  const marketProduct = findMarketProduct(product.id);
  // Deferred import: market-identity is server-only (it pulls the catalogue). Loading
  // it lazily keeps it off this module's top level, so importing the page's
  // generateStaticParams/generateMetadata (e.g. in tests) doesn't trip server-only.
  const { marketIdentity } = await import('@/sites/wilderworld/marketplace/market-identity');
  const editionIdentities: Record<string, TokenMarketIdentity | null> = Object.fromEntries((marketProduct?.variants ?? []).map((v) => [v.id, marketIdentity(product.id, v.id)]));
  return <ProductDetail key={product.id} product={product} editionIdentities={editionIdentities} />;
}
