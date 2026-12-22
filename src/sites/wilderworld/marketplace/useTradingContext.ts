'use client';
import { useEffect, useState } from 'react';
import type { TokenMarketIdentity, TradingContext } from './market-data';

const UNKNOWN: TradingContext = { ownership: 'unknown', usage: 'unknown' };

export type TradingContextState = { context: TradingContext; listableTokenId: string | null };

/**
 * Resolve the viewer's trading context for an edition from `/api/market/trading-context`
 * (wallet + ownership + equip-lock), so the panel's buy/list/cancel eligibility is real.
 * Pass `undefined` identity (e.g. trading disabled, or a non-edition variant) to skip the
 * fetch and stay unknown. `listableTokenId` is the token the viewer could list.
 */
export function useTradingContext(identity: TokenMarketIdentity | undefined): TradingContextState {
  const [state, setState] = useState<TradingContextState>({ context: UNKNOWN, listableTokenId: null });

  useEffect(() => {
    if (!identity?.editionGroup) {
      setState({ context: UNKNOWN, listableTokenId: null });
      return;
    }
    const controller = new AbortController();
    setState({ context: UNKNOWN, listableTokenId: null });
    const url =
      `/api/market/trading-context?collection=${encodeURIComponent(identity.contract)}` +
      `&editionId=${encodeURIComponent(identity.editionGroup)}`;
    fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: TradingContextState) => {
        if (!controller.signal.aborted) {
          setState({ context: body.context ?? UNKNOWN, listableTokenId: body.listableTokenId ?? null });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ context: UNKNOWN, listableTokenId: null });
      });
    return () => controller.abort();
  }, [identity?.contract, identity?.editionGroup]);

  return state;
}
