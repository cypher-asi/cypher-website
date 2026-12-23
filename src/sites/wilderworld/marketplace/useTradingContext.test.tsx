import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTradingContext } from './useTradingContext';

const identity = (edition: string) => ({
  chainId: 9369,
  contract: `0x${'33'.repeat(20)}`,
  editionGroup: `0x${edition.repeat(32)}`,
});
const owned = (listableTokenId: string | null) =>
  Response.json({
    context: { wallet: `0x${'11'.repeat(20)}`, ownership: 'verified', usage: 'unlocked' },
    listableTokenId,
  });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useTradingContext', () => {
  it('re-reads in place on refresh and starts over for another edition', async () => {
    const fetchMock = vi.fn(async () => owned('1'));
    vi.stubGlobal('fetch', fetchMock);
    const first = identity('ab');
    const { result, rerender } = renderHook(({ id }) => useTradingContext(id), {
      initialProps: { id: first },
    });
    await waitFor(() => expect(result.current.listableTokenId).toBe('1'));

    fetchMock.mockResolvedValueOnce(owned('2'));
    act(() => result.current.refresh());
    expect(result.current.listableTokenId).toBe('1');
    await waitFor(() => expect(result.current.listableTokenId).toBe('2'));

    fetchMock.mockReturnValueOnce(new Promise<Response>(() => {}));
    rerender({ id: identity('cd') });
    expect(result.current.listableTokenId).toBeNull();
    expect(result.current.context.ownership).toBe('unknown');
  });
});
