import type { QueuedDrop } from './schedule';

/** The CDN base for a drop's media, the same convention the shipped drops use. */
export function dropMediaBase(drop: QueuedDrop): string {
  return `https://assets.wilderworldinfra.net/clothing/${drop.slug}`;
}

/** The checkout price in cents. The source of truth stays the queue row. */
export function dropPriceCents(drop: QueuedDrop): number {
  return Math.round((drop.priceUsd ?? 0) * 100);
}

/** The colourway label, e.g. "Porcelain / Cobalt". */
export function dropColorway(drop: QueuedDrop): string {
  return [drop.primaryColor, drop.secondaryColor].filter(Boolean).join(' / ');
}
