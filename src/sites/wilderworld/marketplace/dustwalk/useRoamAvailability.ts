'use client';
import { useDropSupply, type DropSupply } from '../useDropSupply';
import { ROAM } from './drop';

export type RoamAvailability = DropSupply;
export function useRoamAvailability() {
  return useDropSupply(ROAM.productId, ROAM.variantId, ROAM.editionTotal);
}
