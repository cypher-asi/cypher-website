import rawQueue from './queue-data.json';

/**
 * One queued daily drop, as authored in `queue-data.json`. The same shape the
 * drop page, checkout and on-chain registration all read, so a drop is pure data:
 * nothing per drop is hand-coded. `editionId` is filled once the edition is
 * registered on chain; `releaseDate` is the calendar day it goes live (at
 * {@link DROP_HOUR} {@link DROP_TIMEZONE}).
 */
export interface QueuedDrop {
  drop: string;
  assetId: string;
  name: string;
  brand: string;
  slug: string;
  category: string;
  description: string;
  variantId: string;
  variantName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  primaryMaterial: string;
  secondaryMaterial: string;
  accentMaterial: string;
  proposedReleaseDate: string;
  releaseDate: string;
  environment: string;
  priceUsd: number | null;
  editionCap: number | null;
  editionId: string | null;
  swatch: string;
  handoffLabel: string;
}

export const queuedDrops: QueuedDrop[] = rawQueue as QueuedDrop[];

/** Every drop goes live at noon Pacific, matching how the manual drops shipped. */
export const DROP_HOUR = 12;
export const DROP_TIMEZONE = 'America/Los_Angeles';

/**
 * The offset of `timeZone` from UTC at a given instant, in ms (negative when the
 * zone is behind UTC, so -8h for Pacific Standard Time). Read from the instant
 * itself via Intl, so it follows the zone's own DST rules rather than hard-coding
 * an offset that would be an hour wrong across a transition.
 */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const read: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') read[part.type] = Number(part.value);
  }
  const wallAsUtc = Date.UTC(read.year, read.month - 1, read.day, read.hour, read.minute, read.second);
  return wallAsUtc - instant.getTime();
}

/**
 * The exact instant a drop goes live: {@link DROP_HOUR}:00 wall-clock in
 * {@link DROP_TIMEZONE} on its `releaseDate`. DST-correct because the zone offset
 * is read at that day's noon (never near the overnight transition), so noon
 * Pacific maps to 20:00 UTC in winter and 19:00 UTC in summer without special
 * casing.
 */
export function dropGoLiveAt(
  releaseDate: string,
  hour = DROP_HOUR,
  timeZone = DROP_TIMEZONE,
): Date {
  const [year, month, day] = releaseDate.split('-').map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, 0, 0);
  // `wallAsUtc` is the wanted wall clock interpreted as UTC; the real instant is
  // that minus the zone's offset at the time (offset read at the instant itself,
  // which for a noon drop differs from the guess by whole hours only).
  const offset = timeZoneOffsetMs(new Date(wallAsUtc), timeZone);
  return new Date(wallAsUtc - offset);
}

/**
 * Which queued drop is on sale right now, which are done, and which are still to
 * come. Pure function of the queue and the current instant, so the site reveals
 * and retires drops by the clock with no per-drop deploy:
 *
 * - `live`     the single drop currently buyable (the latest whose go-live passed).
 * - `retired`  every earlier drop, superseded and now sold out / trade only.
 * - `upcoming` every drop still ahead of its go-live.
 * - `next` / `nextAt` the soonest upcoming drop and when it opens, for the countdown.
 */
export interface DropState {
  live: QueuedDrop | null;
  retired: QueuedDrop[];
  upcoming: QueuedDrop[];
  next: QueuedDrop | null;
  nextAt: Date | null;
}

export function computeDropState(drops: QueuedDrop[], now: Date): DropState {
  const timed = drops
    .map((drop) => ({ drop, at: dropGoLiveAt(drop.releaseDate) }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const released = timed.filter((entry) => entry.at.getTime() <= now.getTime());
  const future = timed.filter((entry) => entry.at.getTime() > now.getTime());

  return {
    live: released.length ? released[released.length - 1].drop : null,
    retired: released.slice(0, -1).map((entry) => entry.drop),
    upcoming: future.map((entry) => entry.drop),
    next: future.length ? future[0].drop : null,
    nextAt: future.length ? future[0].at : null,
  };
}

/**
 * The current instant for drop decisions. In production this is always the real
 * wall clock. Outside production a `NEXT_PUBLIC_DROP_CLOCK` ISO override stands in
 * for it, so a drop can be rehearsed locally (featured, revealed, retired, bought)
 * at any point in the schedule without waiting for its noon go-live.
 */
export function dropNow(): Date {
  if (process.env.NODE_ENV !== 'production') {
    // A constant millisecond offset applied to the real clock, for rehearsing a
    // drop locally without waiting for noon. Because it is a pure function of the
    // real clock, the server and the browser compute the same instant (no
    // hydration mismatch) and the clock advances for real (the countdown ticks and
    // a drop flips live as time crosses its go-live). Never set in production.
    const offset = Number(process.env.NEXT_PUBLIC_DROP_CLOCK_OFFSET_MS);
    if (Number.isFinite(offset) && offset !== 0) return new Date(Date.now() + offset);
  }
  return new Date();
}

/** The current drop state for the real queue. */
export function currentDropState(now: Date = dropNow()): DropState {
  return computeDropState(queuedDrops, now);
}

/** Look up a queued drop by its slug (or its drop number). */
export function findQueuedDrop(slug: string): QueuedDrop | undefined {
  return queuedDrops.find((drop) => drop.slug === slug || drop.drop === slug);
}

/** Whether a drop's go-live has passed, i.e. it is live now or already retired. */
export function dropIsRevealed(drop: QueuedDrop, now: Date = new Date()): boolean {
  return dropGoLiveAt(drop.releaseDate).getTime() <= now.getTime();
}
