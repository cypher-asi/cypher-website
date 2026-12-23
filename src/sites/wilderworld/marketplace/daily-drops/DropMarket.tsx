'use client';

import { useEffect, useState } from 'react';
import { ProductMarketPanel } from '../DeferredProductSections';
import { isDropTradingOpen } from '../drop-products';
import { STORE_TRADING_ENABLED } from '../launch-flags';
import { liveMarketAdapter } from '../listings-adapter';
import type { TokenMarketIdentity } from '../market-data';
import { useTradingContext } from '../useTradingContext';
import { useRevealTick } from './countdown';
import { STATIC_DROP_EDITIONS } from './static-drop-editions';

const CLOTHING_ADDRESS = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const Z_CHAIN_MAINNET = 9369;

/** The market identity of a hand-built drop, or undefined for any other variant. */
export function staticDropIdentity(variantId: string): TokenMarketIdentity | undefined {
  if (!Object.hasOwn(STATIC_DROP_EDITIONS, variantId)) return undefined;
  return { chainId: Z_CHAIN_MAINNET, contract: CLOTHING_ADDRESS, editionGroup: STATIC_DROP_EDITIONS[variantId] };
}

export type DropMarketProps = {
  productId: string;
  variantId: string;
  variantName: string;
  /** Every copy of the drop has been minted. */
  soldOut: boolean;
  /** The drop's on-chain edition, from the server page. Hand-built drops leave it out. */
  identity?: TokenMarketIdentity | null;
};

/**
 * Player trading on a daily drop's page. It opens once every copy is sold, or 24
 * hours after release, so resale does not compete with our own sale. The server enforces the same rule.
 */
export default function DropMarket({ productId, variantId, variantName, soldOut, identity }: DropMarketProps) {
  // The 24 hours follow the clock, so it is read after mount: some drop pages are built
  // statically, and the first client render must match them. The tick covers open tabs.
  const revealTick = useRevealTick();
  const [timeOpen, setTimeOpen] = useState(false);
  useEffect(() => setTimeOpen(isDropTradingOpen(variantId)), [variantId, revealTick]);

  const openIdentity = STORE_TRADING_ENABLED && (soldOut || timeOpen) ? identity ?? staticDropIdentity(variantId) : undefined;
  const { context, listableTokenId, refresh } = useTradingContext(openIdentity);
  if (!openIdentity) return null;
  return <ProductMarketPanel productId={productId} variantId={variantId} variantName={variantName} identity={openIdentity} adapter={liveMarketAdapter} tradingContext={context} listableTokenId={listableTokenId} onContextStale={refresh}/>;
}
