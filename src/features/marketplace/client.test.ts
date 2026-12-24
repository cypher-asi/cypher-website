import { afterEach, describe, expect, it, vi } from 'vitest';
import { buyListing, listItem } from './client';
import { UnconfirmedTradeError } from './trade-error';

const respond = (body: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());

describe('trade requests', () => {
  it('returns the settled transaction', async () => {
    respond({ transactionHash: '0xabc' });
    expect(await buyListing('4')).toBe('0xabc');
  });

  it('shows the reason when the server refuses', async () => {
    respond({ error: "You don't have enough WILD to buy this item." }, 400);
    await expect(buyListing('4')).rejects.toThrow('enough WILD');
  });

  it('never calls a trade failed when its result is unknown', async () => {
    respond({ error: 'internal_error' }, 500);
    await expect(buyListing('4')).rejects.toBeInstanceOf(UnconfirmedTradeError);
    respond('<html>Bad gateway</html>', 502);
    await expect(buyListing('4')).rejects.toBeInstanceOf(UnconfirmedTradeError);
    respond('cut off');
    await expect(buyListing('4')).rejects.toBeInstanceOf(UnconfirmedTradeError);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(listItem({ nftContract: '0x1', tokenId: '1', amount: '1', price: '1' })).rejects.toBeInstanceOf(UnconfirmedTradeError);
  });
});
