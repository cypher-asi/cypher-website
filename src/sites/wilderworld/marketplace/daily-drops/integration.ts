import type { MarketProduct } from '../catalog';
import { computeDropState, dropGoLiveAt, dropNow, queuedDrops, type QueuedDrop } from './schedule';
import { dropMediaBase, dropPriceCents } from './drop-media';

/**
 * Asset ids already shipped as hand-built static drops (001-005). The automation
 * owns every queued drop after these; it never re-renders or duplicates them, so
 * their bespoke pages and URLs stay exactly as they are.
 */
export const STATIC_DROP_ASSET_IDS = new Set(['EYWR_016', 'HDWR_023', 'HDWR_047', 'FTWR_015', 'HDWR_021']);

/** The drops the automation owns: every queued drop that is not a static drop. */
export const automatedQueue: QueuedDrop[] = queuedDrops.filter((drop) => !STATIC_DROP_ASSET_IDS.has(drop.assetId));

/** Map a catalogue category to a store subcategory, defaulting to the lowercased category. */
const SUBCATEGORY: Record<string, string> = {
  hat: 'headwear',
  headwear: 'headwear',
  cap: 'headwear',
  helmet: 'headwear',
  mask: 'headwear',
  footwear: 'footwear',
  shoe: 'footwear',
  boots: 'footwear',
  glasses: 'eyewear',
  eyewear: 'eyewear',
  sunglasses: 'eyewear',
};
function subcategoryOf(drop: QueuedDrop): string {
  return SUBCATEGORY[drop.category.toLowerCase()] ?? drop.category.toLowerCase();
}

/** The first solid colour in a swatch gradient string, for the grid tile swatch. */
function firstHex(swatch: string): string {
  return /#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}/.exec(swatch)?.[0] ?? '#888888';
}

/** A queued drop as a store grid product, matching the static drops' shape. */
export function dropToProduct(drop: QueuedDrop): MarketProduct {
  const media = dropMediaBase(drop);
  return {
    id: drop.assetId,
    name: drop.name,
    department: 'clothing',
    subcategory: subcategoryOf(drop),
    description: drop.description,
    image: `${media}/catalog.png`,
    gallery: [`${media}/catalog.png`],
    variants: [{
      id: drop.variantId,
      name: drop.variantName,
      image: `${media}/catalog.png`,
      thumbnail: `${media}/thumbnail.webp`,
      swatch: firstHex(drop.swatch),
      status: 'Available',
    }],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: [drop.assetId],
    priceCents: dropPriceCents(drop),
    brand: drop.brand,
    gender: 'Unisex',
    href: `/drops/${drop.slug}`,
  };
}

/**
 * The automated drops to show in the grid right now: the live one and every
 * retired one, newest first, as store products. Future drops stay out until
 * their go-live. Static drops (001-005) are not included; they are already in
 * the catalogue.
 */
export function revealedAutomatedProducts(now: Date = dropNow()): MarketProduct[] {
  const state = computeDropState(automatedQueue, now);
  // state.retired is oldest-first; reverse it so retired drops read newest-first,
  // i.e. a just-retired drop sits right after the live one and older drops push
  // down in order (matching this function's "newest first" contract above).
  const revealed = [...(state.live ? [state.live] : []), ...[...state.retired].reverse()];
  return revealed.map(dropToProduct);
}

/**
 * The automated drop to feature in the store takeover, or null when the current
 * live drop is a static one (then the existing static hero shows instead).
 */
export function featuredAutomatedDrop(now: Date = dropNow()): QueuedDrop | null {
  const live = computeDropState(queuedDrops, now).live;
  return live && !STATIC_DROP_ASSET_IDS.has(live.assetId) ? live : null;
}

/**
 * Variant ids that are retired right now: every revealed drop across the whole
 * timeline except the single current live one. This is what flips the previous
 * drop (including the last static drop, e.g. FACET, when the first automated
 * drop goes live) to sold out, read live from the clock.
 */
export function automatedRetiredVariantIds(now: Date = dropNow()): Set<string> {
  const state = computeDropState(queuedDrops, now);
  return new Set(state.retired.map((drop) => drop.variantId));
}

/** The checkout price in cents for an automated drop's productId, else undefined. */
export function automatedDropPriceCents(productId: string): number | undefined {
  const drop = automatedQueue.find((entry) => entry.assetId === productId);
  return drop ? dropPriceCents(drop) : undefined;
}

/** Whether a productId belongs to an automated drop (live, retired or upcoming). */
export function isAutomatedDrop(productId: string): boolean {
  return automatedQueue.some((entry) => entry.assetId === productId);
}

/** How long a drop is ours alone to sell before players may trade it. */
const EXCLUSIVE_SALE_MS = 24 * 60 * 60 * 1000;

/** Whether a queued drop went live at least 24 hours ago, with or without a drop after it. */
export function dropExclusiveSaleOver(variantId: string, now: Date = dropNow()): boolean {
  const drop = queuedDrops.find((entry) => entry.variantId === variantId);
  return drop !== undefined && now.getTime() >= dropGoLiveAt(drop.releaseDate).getTime() + EXCLUSIVE_SALE_MS;
}

/** Whether a variantId belongs to an automated drop (live, retired or upcoming). */
export function isAutomatedDropVariant(variantId: string): boolean {
  return automatedQueue.some((entry) => entry.variantId === variantId);
}

/** An automated drop as a store product by its productId, for catalogue lookups. */
export function automatedProductById(productId: string): MarketProduct | undefined {
  const drop = automatedQueue.find((entry) => entry.assetId === productId);
  return drop ? dropToProduct(drop) : undefined;
}

/**
 * Whether an automated drop's productId is the one on sale right now, i.e. the
 * current live automated drop. False for an upcoming drop (before its go-live)
 * and for a retired one, so checkout can refuse a buy that is not yet open.
 */
export function automatedDropLiveNow(productId: string, now: Date = dropNow()): boolean {
  return featuredAutomatedDrop(now)?.assetId === productId;
}

/** The edition cap for an automated drop's variantId, else undefined. */
export function automatedDropEditionQuantity(variantId: string): number | undefined {
  const drop = automatedQueue.find((entry) => entry.variantId === variantId);
  return drop?.editionCap ?? undefined;
}
