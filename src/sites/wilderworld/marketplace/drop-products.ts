import type { MarketProduct } from './catalog';
import { FANG } from './marrow/drop';
import { ROAM } from './drifter/drop';
import { ROAM as DUSTWALK } from './dustwalk/drop';
import { FANG as FACET } from './facet/drop';
import {
  automatedDropEditionQuantity,
  automatedDropPriceCents,
  automatedRetiredVariantIds,
  dropExclusiveSaleOver,
  isAutomatedDropVariant,
} from './daily-drops/integration';

/**
 * Daily clothing drops that live on their own bespoke page rather than the shared
 * clothing pipeline.
 *
 * These are appended to `marketProducts` AFTER `applyMaterialConcepts`/`clothingFit`
 * run, so a drop's single real edition is never reshaped into material concepts (it
 * has none) or stripped of its variants. Each drop still appears in the grid and its
 * category like any product, but its `href` points at the drop's own page, so the
 * tile and the homepage hero both lead to the same bespoke experience.
 *
 * Checkout resolves a drop exactly like any product: its price lives in
 * `preview-prices.json` (`products[<productId>]`) and its on-chain edition in
 * `catalogue-ids.json` (`sourceId`/`colorway`), both keyed by the ids below.
 */

const VIBESHIFT_RENDER =
  'https://assets.wilderworldinfra.net/clothing/images/MAT-EYWR_016-sand.png';

/** The approved checkout price for a drop, or undefined if `productId` is not a drop. */
export function dropPriceCents(productId: string): number | undefined {
  const drop = dropProducts.find((product) => product.id === productId);
  if (drop && typeof drop.priceCents === 'number') return drop.priceCents;
  // Automated daily drops carry their price on the queue row, not in dropProducts.
  return automatedDropPriceCents(productId);
}

// Edition cap per drop variant (the same cap registered on chain). Shown on the browse
// tile like any product's quantity; the drop's own page reads live remaining from chain.
const DROP_EDITION_QUANTITY: Record<string, number> = {
  'MAT-EYWR_016-sand': 100,
  [FANG.variantId]: FANG.editionTotal,
  [ROAM.variantId]: ROAM.editionTotal,
  [DUSTWALK.variantId]: DUSTWALK.editionTotal,
  [FACET.variantId]: FACET.editionTotal,
};

/** The edition size for a drop variant, or undefined if it is not a drop variant. */
export function dropEditionQuantity(variantId: string): number | undefined {
  // Object.hasOwn guards against inherited keys ('constructor', 'prototype', …).
  if (Object.hasOwn(DROP_EDITION_QUANTITY, variantId)) return DROP_EDITION_QUANTITY[variantId];
  // Automated daily drops carry their cap on the queue row.
  return automatedDropEditionQuantity(variantId);
}

/** True when a variant is a daily drop, whether upcoming, live or retired. */
export function isDropVariant(variantId: string): boolean {
  return Object.hasOwn(DROP_EDITION_QUANTITY, variantId) || isAutomatedDropVariant(variantId);
}

// Drops retired from sale. They stay visible in the store but read "sold out" and the
// buy is disabled (UI via availability, and the checkout server-side), so they move to
// the secondary market. Nothing is burned on chain; this just blocks the only mint
// path, our checkout. Each day the prior drop's variant is added here.
const RETIRED_DROP_VARIANTS = new Set<string>(['MAT-EYWR_016-sand', 'MAT-HDWR_023-bone', 'MAT-HDWR_047-charcoal', 'MAT-FTWR_015-wiami-sand']);

/** True when a drop variant is retired from sale (sold out, trade only). */
export function isRetiredDrop(variantId: string): boolean {
  // The static set covers 001-004; the automated set retires the previous drop
  // (including the last static drop, FACET) the moment a new one goes live.
  return RETIRED_DROP_VARIANTS.has(variantId) || automatedRetiredVariantIds().has(variantId);
}

/**
 * True when players may trade a drop that has not sold every copy: 24 hours after its
 * go-live, or once it is retired. A drop that sells every copy opens at once; callers
 * check that against live supply.
 */
export function isDropTradingOpen(variantId: string): boolean {
  return isRetiredDrop(variantId) || dropExclusiveSaleOver(variantId);
}

export const dropProducts: MarketProduct[] = [
  {
    id: FACET.productId,
    name: 'FACET',
    department: 'clothing',
    subcategory: 'headwear',
    description: FACET.lore,
    image: FACET.media + '/catalog.png',
    gallery: [FACET.media + '/catalog.png'],
    variants: [{ id: FACET.variantId, name: 'Storm / Black', image: FACET.media + '/catalog.png', thumbnail: FACET.media + '/thumbnail.webp', swatch: '#49535C', status: 'Available' }],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: ['HDWR_021'],
    priceCents: FACET.priceCents,
    brand: 'FANG',
    gender: 'Unisex',
    href: FACET.href,
  },
  {
    id: DUSTWALK.productId,
    name: 'DUSTWALK',
    department: 'clothing',
    subcategory: 'footwear',
    description: DUSTWALK.lore,
    image: DUSTWALK.media + '/catalog.png',
    gallery: [DUSTWALK.media + '/catalog.png'],
    variants: [{ id: DUSTWALK.variantId, name: 'Wiami Sand / Stone Sand', image: DUSTWALK.media + '/catalog.png', thumbnail: DUSTWALK.media + '/thumbnail.webp', swatch: '#B09A77', status: 'Available' }],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: ['FTWR_015'],
    priceCents: DUSTWALK.priceCents,
    brand: 'ROAM',
    gender: 'Unisex',
    href: DUSTWALK.href,
  },
  {
    id: ROAM.productId,
    name: 'DRIFTER',
    department: 'clothing',
    subcategory: 'headwear',
    description: ROAM.lore,
    image: ROAM.media + '/catalog.png',
    gallery: [ROAM.media + '/catalog.png'],
    variants: [{ id: ROAM.variantId, name: 'Charcoal / Steel', image: ROAM.media + '/catalog.png', thumbnail: ROAM.media + '/thumbnail.webp', swatch: '#34302d', status: 'Available' }],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: ['HDWR_047'],
    priceCents: ROAM.priceCents,
    brand: 'ROAM',
    gender: 'Unisex',
    href: ROAM.href,
  },
  {
    id: FANG.productId,
    name: 'MARROW',
    department: 'clothing',
    subcategory: 'headwear',
    description: FANG.lore,
    image: FANG.media + '/catalog.png',
    gallery: [FANG.media + '/catalog.png'],
    variants: [{ id: FANG.variantId, name: 'Bone / Smoke', image: FANG.media + '/catalog.png', thumbnail: FANG.media + '/thumbnail.webp', swatch: '#e6dfd2', status: 'Available' }],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: ['HDWR_023'],
    priceCents: FANG.priceCents,
    brand: 'FANG',
    gender: 'Unisex',
    href: FANG.href,
  },
  {
    id: 'EYWR_016',
    name: 'VIBESHIFT',
    department: 'clothing',
    subcategory: 'eyewear',
    description:
      'Originally developed for Wiami’s underground runners, the Vibeshift Workleys distort the boundaries between perception and reality.',
    image: VIBESHIFT_RENDER,
    gallery: [VIBESHIFT_RENDER],
    variants: [
      {
        id: 'MAT-EYWR_016-sand',
        name: 'Vibeshift Sand',
        image: VIBESHIFT_RENDER,
        swatch: '#c9b48a',
        status: 'Available',
      },
    ],
    status: 'Available',
    imageKind: 'product',
    sourceAssets: [],
    sourceIds: ['EYWR_016'],
    priceCents: 900,
    brand: 'WOKELEY',
    gender: 'Unisex',
    href: '/wokeley',
  },
];
