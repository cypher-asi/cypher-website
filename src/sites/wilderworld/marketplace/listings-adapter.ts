import {
  emptyMarket,
  type MarketReadAdapter,
  type MarketSnapshot,
  type MarketTarget,
} from './market-data';
import { listingsToSnapshot } from './live-market';
import type { MarketplaceListing } from '@/lib/indexer';

type ListingsResponse = { items?: MarketplaceListing[]; configured?: boolean };

/**
 * Live order-book adapter for the product trade panel. Fetches one edition's active
 * WILD asks from `/api/market/listings` (which holds the indexer key) and maps them
 * CLIENT-SIDE via `listingsToSnapshot`, so the returned snapshot's target — and its
 * on-chain identity — is exactly the one the panel passed in and validates against.
 *
 * - No on-chain identity (variant not tradeable), or trading not yet configured on
 *   this deployment → an unconfigured book (the panel shows sample/awaiting state).
 * - A transport or HTTP failure throws, so the panel surfaces "temporarily
 *   unavailable" and re-reads live.
 */
export function createListingsMarketAdapter(basePath = '/api/market/listings'): MarketReadAdapter {
  return {
    id: 'indexer-listings',
    async read(target: MarketTarget, signal?: AbortSignal): Promise<MarketSnapshot> {
      const identity = target.identity;
      if (!identity?.editionGroup) return emptyMarket(target);

      const url =
        `${basePath}?collection=${encodeURIComponent(identity.contract)}` +
        `&editionId=${encodeURIComponent(identity.editionGroup)}`;
      const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`Live market listings request failed (${res.status})`);

      const body = (await res.json()) as ListingsResponse;
      // Trading not wired on this deployment: present an unconfigured book, not an
      // empty "live" one that would imply the market exists with zero listings.
      if (body.configured === false) return emptyMarket(target);

      return listingsToSnapshot(target, body.items ?? [], new Date());
    },
  };
}

/**
 * A single shared adapter instance. The panel re-reads whenever its `adapter`
 * reference changes, so call sites must pass a STABLE adapter — this stateless
 * singleton — rather than creating one inline (which would refetch every render).
 */
export const liveMarketAdapter = createListingsMarketAdapter();
