'use client';
import { useCallback, useEffect, useState } from 'react';
import { ROAM } from './drop';

export type RoamAvailability = { status: 'loading' | 'ready' | 'error'; remaining: number | null; total: number };
export function useRoamAvailability() {
  const [revision, setRevision] = useState(0);
  const [availability, setAvailability] = useState<RoamAvailability>({ status: 'loading', remaining: null, total: ROAM.editionTotal });
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setAvailability({ status: 'loading', remaining: null, total: ROAM.editionTotal });
    fetch(`/api/store/drops/availability?productId=${ROAM.productId}&variantId=${ROAM.variantId}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Availability unavailable');
        const data = await response.json();
        if (data.total !== ROAM.editionTotal || !Number.isSafeInteger(data.remaining) || data.remaining < 0 || data.remaining > data.total) throw new Error('Invalid edition availability');
        if (!controller.signal.aborted) setAvailability({ status: 'ready', remaining: data.remaining, total: data.total });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailability({ status: 'error', remaining: null, total: ROAM.editionTotal }); });
    return () => controller.abort();
  }, [revision]);
  return { availability, refresh };
}
