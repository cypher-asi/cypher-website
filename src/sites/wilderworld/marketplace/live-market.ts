/**
 * Live marketplace read model: turn the indexer's order-book listings for one
 * store edition into a provenance-checked `MarketSnapshot` the trade panel renders.
 *
 * This file is pure and client-safe: no server-only imports, `now` is injected,
 * and the mapping is the single source of truth exercised by the unit tests. The
 * server route (which holds the indexer key and resolves the on-chain identity)
 * calls `listingsToSnapshot`; the client adapter fetches that route's result.
 */
import type {
  MarketCurrency,
  MarketOrder,
  MarketSnapshot,
  MarketTarget,
} from './market-data';
import { marketTargetKey } from './market-data';
import type { MarketplaceListing } from '@/lib/indexer';

/** WILD on Z-Chain mainnet (18 decimals): the settlement currency for every store listing. */
export const WILD_CURRENCY: MarketCurrency = {
  symbol: 'WILD',
  decimals: 18,
  kind: 'erc20',
  chainId: 9369,
  contract: '0x376F41Bb278253457A0073e0ce93Ec457F09fc00',
};

const WILD_CONTRACT = WILD_CURRENCY.contract!.toLowerCase();
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
/** On-chain listings carry no expiry; model "no expiry" as a far-future instant so
 *  the order stays active (validation needs expiresAt > createdAt; the live filter
 *  needs expiresAt > now). */
const NO_EXPIRY_MS = 100 * 365 * 24 * 60 * 60 * 1000; // ~100 years

/**
 * Keep only the listings that live on one marketplace contract.
 *
 * The indexer serves v1 and v2 listings together, and each contract numbers its own
 * listings from zero. The trade rail settles on a single contract and is given only
 * the listing number, so a listing from the other contract would buy or cancel an
 * unrelated listing that happens to share its number.
 */
export function listingsOnMarketplace(
  listings: readonly MarketplaceListing[],
  marketplace: string,
): MarketplaceListing[] {
  const wanted = marketplace.toLowerCase();
  // Indexer id: `{chainId}-{marketplace}-{listingId}`.
  return listings.filter((l) => l.id.split('-')[1]?.toLowerCase() === wanted);
}

function isPositiveUint(raw: string): boolean {
  try {
    return BigInt(raw) > BigInt(0);
  } catch {
    return false;
  }
}

/**
 * Map active WILD listings for one edition into a validated LIVE snapshot (asks only;
 * v1/v2 are fixed-price, no bids). Listings that are not WILD-priced, not active, have
 * a non-positive price, a malformed seller or an unparseable creation time are dropped
 * rather than poisoning the whole book. Trades are empty here — trade history is a
 * separate follow-up (the indexer does not yet carry the Sold log index validation needs).
 *
 * The returned snapshot is self-consistent for `validateSnapshot(snap, target, now)`:
 * caller must pass a `target` that already carries its on-chain `identity`.
 */
export function listingsToSnapshot(
  target: MarketTarget,
  listings: readonly MarketplaceListing[],
  now: Date,
): MarketSnapshot {
  const key = marketTargetKey(target);
  const asOf = now.toISOString();
  const nowMs = now.getTime();
  const orders: MarketOrder[] = [];
  const seen = new Set<string>();

  for (const l of listings) {
    if (!l || l.paymentToken?.toLowerCase() !== WILD_CONTRACT) continue;
    if (l.status !== 'active') continue;
    if (!ADDRESS.test(l.sellerAddress)) continue;
    if (!isPositiveUint(l.priceRaw)) continue;
    if (seen.has(l.id)) continue;

    const createdMs = Date.parse(l.createdAt);
    if (!Number.isFinite(createdMs)) continue;
    // Guard against source clock skew: an order created "after" the snapshot
    // would fail validation, so clamp it to the snapshot instant.
    const createdIso = new Date(Math.min(createdMs, nowMs)).toISOString();

    const rawExpiry = l.expiresAt ? Date.parse(l.expiresAt) : NaN;
    // Use the listing's expiry only when it is sane (parseable and after creation);
    // otherwise treat the listing as non-expiring.
    const expiresMs =
      Number.isFinite(rawExpiry) && rawExpiry > Date.parse(createdIso)
        ? rawExpiry
        : nowMs + NO_EXPIRY_MS;

    orders.push({
      // `l.id` is the globally unique `{chainId}-{marketplace}-{listingId}`, so asks
      // from v1 and v2 for the same edition never collide in one book.
      id: l.id,
      targetKey: key,
      side: 'ask',
      price: { amount: l.priceRaw, currency: WILD_CURRENCY },
      maker: l.sellerAddress,
      createdAt: createdIso,
      expiresAt: new Date(expiresMs).toISOString(),
      checkedAt: asOf,
      status: 'active',
      provider: 'indexer',
    });
    seen.add(l.id);
  }

  return {
    target,
    status: 'live',
    provider: 'indexer',
    asOf,
    currency: WILD_CURRENCY,
    orders,
    trades: [],
    historyWindow: null,
    message: orders.length ? 'Live order book.' : 'No active listings for this item yet.',
  };
}
