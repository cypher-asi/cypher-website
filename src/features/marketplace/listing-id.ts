/**
 * Which marketplace contract a listing lives on.
 *
 * Each contract numbers its own listings from zero, so a listing number means nothing
 * without its contract. The indexer id carries both: `{chainId}-{marketplace}-{listingId}`.
 */

/**
 * The first marketplace (v1) on Z-Chain. It holds listed items in escrow, so its sellers
 * must always be able to cancel. New listings and purchases use the configured marketplace.
 */
export const LEGACY_MARKETPLACE_ADDRESS = '0x0BC542bd66170575a0970E0A27d10946e3F9F41c';

export function sameAddress(a: string | undefined, b: string | undefined): boolean {
  return Boolean(a && b) && a?.toLowerCase() === b?.toLowerCase();
}

export function parseListingId(id: string): { marketplace: string; listingId: string } | null {
  const [, marketplace, listingId, ...rest] = id.split('-');
  if (!marketplace || !listingId || rest.length > 0) return null;
  return { marketplace, listingId };
}

export function isLegacyListing(id: string): boolean {
  return sameAddress(parseListingId(id)?.marketplace, LEGACY_MARKETPLACE_ADDRESS);
}
