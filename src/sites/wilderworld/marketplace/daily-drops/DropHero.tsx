'use client';
import Link from 'next/link';
import { Film } from '../wokeley/VibeshiftHero';
import styles from '../wokeley/VibeshiftHero.module.css';
import dropStyles from './drop-content.module.css';
import { DropEdition, DropWordmark } from './drop-ui';
import { dropMediaBase } from './drop-media';
import { useDropAvailability } from './useDropAvailability';
import type { QueuedDrop } from './schedule';

/**
 * The store takeover hero for a queued drop, identical in shape to the shipped
 * drops' heroes: the brand mark and name over the film, with the live edition
 * meter and a Collect link to the drop page.
 */
export function DropHero({ drop }: { drop: QueuedDrop }) {
  const { availability } = useDropAvailability(drop.assetId, drop.variantId, drop.editionCap ?? 0);
  const media = dropMediaBase(drop);
  const href = `/drops/${drop.slug}`;
  return <section className={styles.hero} aria-label={`Featured ${drop.category.toLowerCase()}`}>
    <Link href={href} className={styles.entry} aria-label={`Explore ${drop.brand} ${drop.name}`}>
      <h1 className={`${styles.name} ${dropStyles.heroName}`}>
        <DropWordmark brand={drop.brand} className={dropStyles.heroBrand}/>
        <span>{drop.name}</span>
      </h1>
      <Film mediaBase={media} label={`${drop.brand} ${drop.name} film`}/>
    </Link>
    <div className={styles.offer}>
      <DropEdition availability={availability}/>
      <Link className={`sci-btn sci-btn-primary ${styles.collect}`} href={href}>Collect</Link>
    </div>
  </section>;
}
