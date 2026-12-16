import quantities from './edition-quantities.json';
import { dropEditionQuantity } from './drop-products';

// Small browse projection of the existing proposal. Not inventory or mint authorization.
// Regenerate with scripts/generate-edition-quantities.mjs after edition changes.
const products: Record<string, Record<string, number>> = quantities.products;

export function getEditionQuantity(productId: string, variantId: string): number | null {
  const dropQuantity = dropEditionQuantity(variantId);
  if (dropQuantity !== undefined) return dropQuantity;
  if (!Object.hasOwn(products, productId)) return null;
  const variants = products[productId];
  if (!Object.hasOwn(variants, variantId)) return null;
  const quantity = variants[variantId];
  return Number.isSafeInteger(quantity) && quantity >= 0 ? quantity : null;
}
