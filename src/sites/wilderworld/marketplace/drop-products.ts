import type { MarketProduct } from './catalog';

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
  return drop && typeof drop.priceCents === 'number' ? drop.priceCents : undefined;
}

// Edition cap per drop variant (the same cap registered on chain). Shown on the browse
// tile like any product's quantity; the drop's own page reads live remaining from chain.
const DROP_EDITION_QUANTITY: Record<string, number> = {
  'MAT-EYWR_016-sand': 100,
};

/** The edition size for a drop variant, or undefined if it is not a drop variant. */
export function dropEditionQuantity(variantId: string): number | undefined {
  // Object.hasOwn guards against inherited keys ('constructor', 'prototype', …).
  return Object.hasOwn(DROP_EDITION_QUANTITY, variantId) ? DROP_EDITION_QUANTITY[variantId] : undefined;
}

export const dropProducts: MarketProduct[] = [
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
