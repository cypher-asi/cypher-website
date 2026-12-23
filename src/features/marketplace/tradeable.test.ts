import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const h = vi.hoisted(() => ({ readContract: vi.fn(), dropAvailability: vi.fn() }));
vi.mock('thirdweb', () => ({ getContract: vi.fn(() => ({})), readContract: h.readContract }));
vi.mock('./custody', () => ({ getReadContext: () => ({ client: 'C', chain: 'CH' }) }));
vi.mock('@/features/store/drops', () => ({ dropAvailability: h.dropAvailability }));

import { resolveEditionId } from '@/features/store/editions';
import { dropGoLiveAt, queuedDrops } from '@/sites/wilderworld/marketplace/daily-drops/schedule';
import { isDropVariant } from '@/sites/wilderworld/marketplace/drop-products';
import { assertTradeable } from './tradeable';

const CLOTHING = '0xae4df382b85cc8c6585f3701b0334b52845af393';
const TOKEN = BigInt(5);
const refusal = (message: RegExp) => ({ statusCode: 403, message: expect.stringMatching(message) });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00Z') }); // RIPPLE (008) is the live drop
  h.readContract.mockReset();
  h.dropAvailability.mockReset().mockResolvedValue({ total: 100, remaining: 5 });
});
afterEach(() => vi.useRealTimers());

const holdEdition = (productId: string, variantId: string) =>
  h.readContract.mockResolvedValue(resolveEditionId(productId, variantId).toUpperCase().replace('0X', '0x'));

describe('assertTradeable', () => {
  it.each([
    ['EYWR_016', 'MAT-EYWR_016-sand'],
    ['HDWR_021', 'MAT-HDWR_021-storm'],
    ['HDWR_020', 'MAT-HDWR_020-black'],
  ])('allows a retired drop (%s)', async (productId, variantId) => {
    holdEdition(productId, variantId);
    await expect(assertTradeable(CLOTHING, TOKEN)).resolves.toBeUndefined();
  });

  it('refuses the live drop while copies remain, and allows it once all are minted', async () => {
    holdEdition('EYWR_007', 'MAT-EYWR_007-cobalt');
    await expect(assertTradeable(CLOTHING, TOKEN)).rejects.toMatchObject(refusal(/sold out/));
    h.dropAvailability.mockResolvedValue({ total: 100, remaining: 0 });
    await expect(assertTradeable(CLOTHING, TOKEN)).resolves.toBeUndefined();
  });

  it('opens the last scheduled drop 24 hours after release, with no drop after it', async () => {
    const last = queuedDrops.reduce((a, b) => (a.releaseDate > b.releaseDate ? a : b));
    const opensAt = dropGoLiveAt(last.releaseDate).getTime() + 24 * 60 * 60 * 1000;
    holdEdition(last.assetId, last.variantId);
    vi.setSystemTime(opensAt - 1000);
    await expect(assertTradeable(CLOTHING, TOKEN)).rejects.toMatchObject(refusal(/24 hours/));
    vi.setSystemTime(opensAt);
    await expect(assertTradeable(CLOTHING, TOKEN)).resolves.toBeUndefined();
  });

  it('refuses regular catalogue clothing', async () => {
    holdEdition('HDWR_013', 'MAT-HDWR_013-acid');
    await expect(assertTradeable(CLOTHING, TOKEN)).rejects.toMatchObject(refusal(/cannot be traded/));
  });

  it('refuses an edition that is not in our catalogue', async () => {
    h.readContract.mockResolvedValue(`0x${'0'.repeat(64)}`);
    await expect(assertTradeable(CLOTHING, TOKEN)).rejects.toMatchObject(refusal(/cannot be traded/));
  });

  it('refuses every other collection without reading the chain', async () => {
    await expect(assertTradeable('0x693de821fc5999ac3738720f53763fe8aafaf6ac', TOKEN)).rejects.toMatchObject(refusal(/cannot be traded/));
    expect(h.readContract).not.toHaveBeenCalled();
  });

  it('fails when the chain cannot be read, rather than letting the trade through', async () => {
    h.readContract.mockRejectedValue(new Error('rpc down'));
    await expect(assertTradeable(CLOTHING, TOKEN)).rejects.toThrow('rpc down');
  });

  it('every queued drop is a drop variant with a registered edition', () => {
    for (const drop of queuedDrops) {
      expect(isDropVariant(drop.variantId)).toBe(true);
      expect(resolveEditionId(drop.assetId, drop.variantId)).toMatch(/^0x/);
    }
  });
});
