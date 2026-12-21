import { describe, it, expect } from 'vitest';
import {
  computeDropState,
  currentDropState,
  dropGoLiveAt,
  queuedDrops,
  type QueuedDrop,
} from './schedule';

/** A minimal queue row; the schedule only reads `releaseDate` and `drop`. */
function drop(id: string, releaseDate: string): QueuedDrop {
  return { drop: id, slug: id, releaseDate } as QueuedDrop;
}

describe('dropGoLiveAt', () => {
  it('maps noon Pacific to 20:00 UTC in winter (PST)', () => {
    expect(dropGoLiveAt('2026-12-18').toISOString()).toBe('2026-12-18T20:00:00.000Z');
  });

  it('maps noon Pacific to 19:00 UTC in summer (PDT), so DST is handled', () => {
    expect(dropGoLiveAt('2026-07-01').toISOString()).toBe('2026-07-01T19:00:00.000Z');
  });
});

describe('computeDropState', () => {
  const queue = [drop('A', '2026-12-18'), drop('B', '2026-12-19'), drop('C', '2026-12-20')];
  const liveAt = (d: string) => dropGoLiveAt(d);

  it('before the first go-live: nothing live, first drop is next', () => {
    const state = computeDropState(queue, new Date(liveAt('2026-12-18').getTime() - 1));
    expect(state.live).toBeNull();
    expect(state.retired).toEqual([]);
    expect(state.upcoming.map((d) => d.drop)).toEqual(['A', 'B', 'C']);
    expect(state.next?.drop).toBe('A');
    expect(state.nextAt?.toISOString()).toBe('2026-12-18T20:00:00.000Z');
  });

  it('exactly at a go-live: that drop is live, earlier ones retired', () => {
    const state = computeDropState(queue, liveAt('2026-12-19'));
    expect(state.live?.drop).toBe('B');
    expect(state.retired.map((d) => d.drop)).toEqual(['A']);
    expect(state.upcoming.map((d) => d.drop)).toEqual(['C']);
    expect(state.next?.drop).toBe('C');
  });

  it('one ms before a go-live: the prior drop is still live', () => {
    const state = computeDropState(queue, new Date(liveAt('2026-12-19').getTime() - 1));
    expect(state.live?.drop).toBe('A');
    expect(state.next?.drop).toBe('B');
  });

  it('after the last go-live: last drop is live, nothing next', () => {
    const state = computeDropState(queue, new Date(liveAt('2026-12-20').getTime() + 60_000));
    expect(state.live?.drop).toBe('C');
    expect(state.retired.map((d) => d.drop)).toEqual(['A', 'B']);
    expect(state.upcoming).toEqual([]);
    expect(state.next).toBeNull();
    expect(state.nextAt).toBeNull();
  });

  it('is order-independent (sorts by go-live, not array order)', () => {
    const shuffled = [drop('C', '2026-12-20'), drop('A', '2026-12-18'), drop('B', '2026-12-19')];
    const state = computeDropState(shuffled, liveAt('2026-12-19'));
    expect(state.live?.drop).toBe('B');
    expect(state.retired.map((d) => d.drop)).toEqual(['A']);
  });
});

describe('currentDropState against the real queue', () => {
  it('reveals drop 006 at noon Pacific on 2026-12-21 and retires 005', () => {
    const noonPT = dropGoLiveAt('2026-12-21'); // 2026-12-21T20:00:00Z
    expect(currentDropState(noonPT).live?.drop).toBe('006');
    expect(currentDropState(new Date(noonPT.getTime() - 1)).live?.drop).toBe('005');
  });

  it('the queue is sorted one-per-day with no gaps in release dates', () => {
    const dates = [...queuedDrops]
      .map((d) => d.releaseDate)
      .sort((a, b) => a.localeCompare(b));
    for (let i = 1; i < dates.length; i += 1) {
      const prev = dropGoLiveAt(dates[i - 1]);
      const next = dropGoLiveAt(dates[i]);
      const days = Math.round((next.getTime() - prev.getTime()) / 86_400_000);
      expect(days).toBe(1);
    }
  });
});
