'use client';
import type { CSSProperties } from 'react';
import heroStyles from '../wokeley/VibeshiftHero.module.css';
import type { DropAvailability } from './useDropAvailability';
import type { QueuedDrop } from './schedule';
import { FangWordmark } from '../facet/FangWordmark';
import { RoamWordmark } from '../drifter/RoamWordmark';
import { dropMediaBase } from './drop-media';

const WORDMARK_CDN = 'https://assets.wilderworldinfra.net/clothing';
const brandKey = (brand: string) => brand.trim().toLowerCase().replace(/\s+/g, '-');

/**
 * The brand mark. Shipped brands reuse their already-shipped marks (FANG masks a
 * brand reference image, ROAM is an inline vector, WOKELEY an existing CDN SVG); a
 * new brand uses the `<brand>.svg` shipped alongside its drop media on the CDN. The
 * width class the mark sits in is sized for a wide vector, so a wordmark SVG fits
 * where plain brand text would wrap.
 */
export function DropWordmark({ drop, className }: { drop: QueuedDrop; className?: string }) {
  const key = brandKey(drop.brand);
  if (key === 'fang') return <FangWordmark className={className} />;
  if (key === 'roam') return <RoamWordmark className={className} />;
  const src = key === 'wokeley' ? `${WORDMARK_CDN}/wokeley/wokeley.svg` : `${dropMediaBase(drop)}/${key}.svg`;
  return <img className={className} src={src} alt={drop.brand} width={1920} height={300} />;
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
