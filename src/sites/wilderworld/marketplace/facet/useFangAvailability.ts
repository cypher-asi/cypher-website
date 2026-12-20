'use client';
import { useDropSupply, type DropSupply } from '../useDropSupply';
import { FANG } from './drop';

export type FangAvailability = DropSupply;
export function useFangAvailability() {
  return useDropSupply(FANG.productId, FANG.variantId, FANG.editionTotal);
}
