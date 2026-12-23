import 'server-only';
import { resolveEditionId } from '@/features/store/editions';
import type { TokenMarketIdentity } from './market-data';

// WilderClothing on Z-Chain mainnet — every store clothing edition lives here.
const CLOTHING_ADDRESS = '0xaE4DF382b85CC8C6585F3701B0334B52845aF393';
const Z_CHAIN_MAINNET = 9369;

/**
 * The on-chain market identity for a store product + variant: the WilderClothing
 * edition the variant mints into, keyed by `editionGroup = editionId`. The edition
 * aggregates every token of that colorway, which is the unit the trade panel's order
 * book is scoped to.
 *
 * Resolved from the committed `catalogue-ids.json` (via `resolveEditionId`), the same
 * on-chain-verified mapping the mint path uses — so trading and minting always agree
 * on which edition a variant is. Returns null when the variant maps to no committed
 * edition (not tradeable yet), so the panel stays unconfigured rather than guessing.
 *
 * Server-only: `resolveEditionId` pulls in the full catalogue, which must not ship to
 * the browser. Resolve identity in the product page (server) and pass it to the panel.
 */
export function marketIdentity(productId: string, variantId: string): TokenMarketIdentity | null {
  try {
    const editionId = resolveEditionId(productId, variantId);
    return { chainId: Z_CHAIN_MAINNET, contract: CLOTHING_ADDRESS, editionGroup: editionId };
  } catch {
    return null;
  }
}
