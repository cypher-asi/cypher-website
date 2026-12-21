'use client';
import type { CSSProperties } from 'react';
import heroStyles from '../wokeley/VibeshiftHero.module.css';
import dropStyles from './drop-content.module.css';
import type { QueuedDrop } from './schedule';
import type { DropAvailability } from './useDropAvailability';

/** The CDN base for a drop's media, the same convention the shipped drops use. */
export function dropMediaBase(drop: QueuedDrop): string {
  return `https://assets.wilderworldinfra.net/clothing/${drop.slug}`;
}

/** The checkout price in cents. The source of truth stays the queue row. */
export function dropPriceCents(drop: QueuedDrop): number {
  return Math.round((drop.priceUsd ?? 0) * 100);
}

export function dropColorway(drop: QueuedDrop): string {
  return [drop.primaryColor, drop.secondaryColor].filter(Boolean).join(' / ');
}

/**
 * The brand mark. The shipped drops use a per-brand SVG; the automated drops
 * render the brand as styled text until a wordmark asset ships with the media,
 * which keeps every queued drop renderable with no missing-asset gaps.
 */
export function DropWordmark({ brand, className }: { brand: string; className?: string }) {
  return <span className={`${dropStyles.wordmark} ${className ?? ''}`.trim()}>{brand}</span>;
}

/**
 * The edition availability meter, identical to the shipped drops': remaining of
 * a capped edition, read live on chain. `product` selects the fuller product-page
 * layout over the compact hero one.
 */
export function DropEdition({ product = false, availability }: { product?: boolean; availability: DropAvailability }) {
  const { total, remaining } = availability;
  return <div
    className={product ? `${heroStyles.stock} ${heroStyles.purchase}` : heroStyles.stock}
    role="group"
    aria-label={product ? 'Edition availability' : remaining === null ? `Limited edition of ${total}; availability pending` : `${remaining} remaining out of an edition of ${total}`}
    style={{ '--left': `${remaining === null || !total ? 0 : (remaining / total) * 100}%` } as CSSProperties}
  >
    {product && <span className={heroStyles.stat}>Edition <span className={heroStyles.figure}>{total ?? '—'}</span></span>}
    <span className={heroStyles.stat}>Remaining <span className={heroStyles.figure}>
      {remaining ?? '—'}{!product && <span className={heroStyles.secondary}> / {total ?? '—'}</span>}
    </span></span>
    <span aria-hidden className={heroStyles.meter}/>
  </div>;
}
