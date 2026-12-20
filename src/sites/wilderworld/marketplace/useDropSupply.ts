'use client';
import { useCallback, useEffect, useState } from 'react';
import { isRetiredDrop } from './drop-products';

export type DropSupply = {
  status: 'loading' | 'ready' | 'error';
  remaining: number | null;
  total: number | null;
};

export function readSupply(data: { total: number; remaining: number; finalMinted?: number }, cap: number, retired: boolean): DropSupply {
  if (data.total !== cap || !Number.isSafeInteger(data.remaining) || data.remaining < 0 || data.remaining > cap) {
    throw new Error('Invalid edition availability');
  }
  if (!retired) return { status: 'ready', remaining: data.remaining, total: cap };
  const minted = data.finalMinted;
  if (data.remaining !== 0 || minted === undefined || !Number.isSafeInteger(minted) || minted < 0 || minted > cap) {
    throw new Error('Unverified retired edition');
  }
  return { status: 'ready', remaining: 0, total: minted };
}

export function useDropSupply(productId: string, variantId: string, cap: number) {
  const retired = isRetiredDrop(variantId);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const [availability, setAvailability] = useState<DropSupply>({
    status: 'loading', remaining: retired ? 0 : null, total: retired ? null : cap,
  });
  useEffect(() => {
    const controller = new AbortController();
    const initial = { remaining: retired ? 0 : null, total: retired ? null : cap };
    setAvailability({ status: 'loading', ...initial });
    const query = new URLSearchParams({ productId, variantId });
    fetch('/api/store/drops/availability?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Availability unavailable');
        const supply = readSupply(await response.json(), cap, retired);
        if (!controller.signal.aborted) setAvailability(supply);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability({ status: 'error', ...initial });
      });
    return () => controller.abort();
  }, [productId, variantId, cap, retired, revision]);
  return { availability, refresh };
}
