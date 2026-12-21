'use client';
import { useEffect, useState } from 'react';
import { currentDropState, type QueuedDrop } from './schedule';

/**
 * A countdown string from a millisecond remainder: `HH:MM:SS`, prefixed with
 * `Nd ` once a day or more remains. Clamped at zero so a passed target reads
 * `00:00:00` rather than a negative.
 */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return days > 0 ? `${days}d ${clock}` : clock;
}

export interface Countdown {
  next: QueuedDrop | null;
  nextAt: Date | null;
  remainingMs: number;
  label: string;
}

/**
 * The live countdown to the next drop's noon-Pacific go-live, ticking once a
 * second. Returns a stable zero state until mounted so server and first client
 * render agree (no hydration mismatch); callers hide themselves when `next` is
 * null (the queue is exhausted).
 */
export function useDropCountdown(): Countdown {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, []);

  if (now === null) {
    // Not mounted yet: report no next drop so the countdown stays hidden until
    // the client ticks, rather than rendering a drop computed from a stale time.
    return { next: null, nextAt: null, remainingMs: 0, label: '--:--:--' };
  }
  const state = currentDropState(new Date(now));
  if (!state.next || !state.nextAt) {
    return { next: null, nextAt: null, remainingMs: 0, label: '--:--:--' };
  }
  const remainingMs = Math.max(0, state.nextAt.getTime() - now);
  return { next: state.next, nextAt: state.nextAt, remainingMs, label: formatCountdown(remainingMs) };
}
