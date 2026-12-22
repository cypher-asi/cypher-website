import { notFound } from 'next/navigation';
import { MarketplaceProduct } from '@/sites/wilderworld/marketplace/MarketplaceProduct';
import { findMarketProduct,marketProducts } from '@/sites/wilderworld/marketplace/catalog';
import { marketIdentity } from '@/sites/wilderworld/marketplace/market-identity';
import type { TokenMarketIdentity } from '@/sites/wilderworld/marketplace/market-data';
export function generateStaticParams(){return marketProducts.filter(p=>!p.href).map(p=>({id:p.id}));}
export async function generateMetadata({params}:{params:Promise<{id:string}>}) {const product=findMarketProduct((await params).id);return {title:`${product?.name??'Product'} — Wilder World`,description:product?.description,robots:{index:false,follow:false}};}
export default async function ProductPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{variant?:string}>}) {
 const {id}=await params;
 const product=findMarketProduct(id);
 if(!product)notFound();
 const initialVariant=(await searchParams).variant;
 // Resolve each variant's on-chain market identity (editionId) at build time: the
 // catalogue is server-only and must stay off the client bundle, so the panel reads
 // the selected variant's identity from this map. Non-edition variants resolve null.
 const editionIdentities:Record<string,TokenMarketIdentity|null>=Object.fromEntries(product.variants.map(v=>[v.id,marketIdentity(product.id,v.id)]));
 return <MarketplaceProduct key={`${id}:${initialVariant??''}`} id={id} initialVariant={initialVariant} editionIdentities={editionIdentities}/>;
}
