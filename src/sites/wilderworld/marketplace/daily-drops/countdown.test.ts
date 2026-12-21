import { describe, it, expect } from 'vitest';
import { formatCountdown } from './countdown';

describe('formatCountdown', () => {
  it('clamps zero and negative remainders', () => {
    expect(formatCountdown(0)).toBe('00:00:00');
    expect(formatCountdown(-5_000)).toBe('00:00:00');
  });

  it('formats sub-day remainders as HH:MM:SS', () => {
    expect(formatCountdown(5_000)).toBe('00:00:05');
    expect(formatCountdown(3_723_000)).toBe('01:02:03');
    expect(formatCountdown(86_399_000)).toBe('23:59:59');
  });

  it('prefixes whole days', () => {
    expect(formatCountdown(90_000_000)).toBe('1d 01:00:00');
    expect(formatCountdown(172_800_000)).toBe('2d 00:00:00');
  });

  it('floors partial seconds', () => {
    expect(formatCountdown(1_500)).toBe('00:00:01');
  });
});
