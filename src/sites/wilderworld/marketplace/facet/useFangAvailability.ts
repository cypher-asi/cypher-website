'use client';
import { useCallback, useEffect, useState } from 'react';
import { FANG } from './drop';

export type FangAvailability = { status: 'loading' | 'ready' | 'error'; remaining: number | null; total: number };
export function useFangAvailability() {
  const [revision, setRevision] = useState(0);
  const [availability, setAvailability] = useState<FangAvailability>({ status: 'loading', remaining: null, total: FANG.editionTotal });
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setAvailability({ status: 'loading', remaining: null, total: FANG.editionTotal });
    fetch(`/api/store/drops/availability?productId=${FANG.productId}&variantId=${FANG.variantId}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Availability unavailable');
        const data = await response.json();
        if (data.total !== FANG.editionTotal || !Number.isSafeInteger(data.remaining) || data.remaining < 0 || data.remaining > data.total) throw new Error('Invalid edition availability');
        if (!controller.signal.aborted) setAvailability({ status: 'ready', remaining: data.remaining, total: data.total });
      })
      .catch(() => { if (!controller.signal.aborted) setAvailability({ status: 'error', remaining: null, total: FANG.editionTotal }); });
    return () => controller.abort();
  }, [revision]);
  return { availability, refresh };
}
