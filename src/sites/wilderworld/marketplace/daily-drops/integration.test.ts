import { describe, it, expect } from 'vitest';
import { resolvePathCompany } from '@/lib/companies/resolve';
import { dropGoLiveAt } from './schedule';
import {
  automatedDropEditionQuantity,
  automatedDropPriceCents,
  automatedQueue,
  automatedRetiredVariantIds,
  dropToProduct,
  featuredAutomatedDrop,
  revealedAutomatedProducts,
} from './integration';

const FACET_VARIANT = 'MAT-HDWR_021-storm';
const beforeSix = new Date(dropGoLiveAt('2026-12-21').getTime() - 1);
const atSix = dropGoLiveAt('2026-12-21');

describe('automatedQueue', () => {
  it('excludes the static drops (001-005) and owns 006 onward', () => {
    expect(automatedQueue.some((d) => d.assetId === 'HDWR_021')).toBe(false); // FACET, static
    expect(automatedQueue.some((d) => d.drop === '006')).toBe(true);
    expect(automatedQueue.every((d) => Number(d.drop) >= 6)).toBe(true);
  });
});

describe('dropToProduct', () => {
  it('shapes a queued drop like a store product', () => {
    const grin = automatedQueue.find((d) => d.drop === '006')!;
    const product = dropToProduct(grin);
    expect(product.id).toBe('MASK_020');
    expect(product.href).toBe('/drops/grin');
    expect(product.subcategory).toBe('headwear'); // Mask -> headwear
    expect(product.priceCents).toBe(900);
    expect(product.variants[0].id).toBe('MAT-MASK_020-porcelain');
    expect(product.variants[0].swatch).toMatch(/^#[0-9a-fA-F]{6}$/); // solid hex from the gradient
  });
});

describe('reveal and retire by the clock', () => {
  it('shows no automated drop before 006 goes live', () => {
    expect(revealedAutomatedProducts(beforeSix)).toEqual([]);
    expect(featuredAutomatedDrop(beforeSix)).toBeNull();
    expect(automatedRetiredVariantIds(beforeSix).has(FACET_VARIANT)).toBe(false);
  });

  it('at 006 go-live: 006 is featured and in the grid, FACET is retired', () => {
    const products = revealedAutomatedProducts(atSix);
    expect(products.map((p) => p.id)).toEqual(['MASK_020']);
    expect(featuredAutomatedDrop(atSix)?.drop).toBe('006');
    expect(automatedRetiredVariantIds(atSix).has(FACET_VARIANT)).toBe(true);
  });

  it('retires 006 once 007 goes live, and features 007', () => {
    const atSeven = dropGoLiveAt('2026-12-22');
    expect(featuredAutomatedDrop(atSeven)?.drop).toBe('007');
    expect(automatedRetiredVariantIds(atSeven).has('MAT-MASK_020-porcelain')).toBe(true);
    expect(revealedAutomatedProducts(atSeven).map((p) => p.id)).toContain('MASK_020');
  });
});

describe('drop route brand', () => {
  it('resolves /drops to Wilder World, so the drop page renders the store chrome on a direct load', () => {
    expect(resolvePathCompany('/drops/grin')).toBe('wilderworld');
  });
});

describe('checkout resolution', () => {
  it('resolves an automated drop price and cap, and ignores non-drops', () => {
    expect(automatedDropPriceCents('MASK_020')).toBe(900);
    expect(automatedDropPriceCents('NOT_A_DROP')).toBeUndefined();
    expect(automatedDropEditionQuantity('MAT-MASK_020-porcelain')).toBe(100);
    expect(automatedDropEditionQuantity('nope')).toBeUndefined();
  });
});
