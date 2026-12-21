'use client';
import { useCallback, useEffect, useState } from 'react';

export type DropAvailability = {
  status: 'loading' | 'ready' | 'error';
  remaining: number | null;
  total: number;
};

/**
 * Live remaining supply for one drop edition, read on chain through the store's
 * existing drops availability API. The generic counterpart of each hand-coded
 * `use<Brand>Availability`: it takes the drop's ids and cap rather than closing
 * over a single drop, so one hook serves every queued drop.
 */
export function useDropAvailability(productId: string, variantId: string, total: number) {
  const [revision, setRevision] = useState(0);
  const [availability, setAvailability] = useState<DropAvailability>({ status: 'loading', remaining: null, total });
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setAvailability({ status: 'loading', remaining: null, total });
    fetch(`/api/store/drops/availability?productId=${encodeURIComponent(productId)}&variantId=${encodeURIComponent(variantId)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Availability unavailable');
        const data = await response.json();
        if (data.total !== total || !Number.isSafeInteger(data.remaining) || data.remaining < 0 || data.remaining > data.total) {
          throw new Error('Invalid edition availability');
        }
        if (!controller.signal.aborted) setAvailability({ status: 'ready', remaining: data.remaining, total: data.total });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability({ status: 'error', remaining: null, total });
      });
    return () => controller.abort();
  }, [productId, variantId, total, revision]);
  return { availability, refresh };
}
