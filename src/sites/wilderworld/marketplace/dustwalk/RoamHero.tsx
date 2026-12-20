'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Film } from '../wokeley/VibeshiftHero';
import styles from '../wokeley/VibeshiftHero.module.css';
import roamStyles from './Roam.module.css';
import { RoamWordmark } from './RoamWordmark';
import { ROAM } from './drop';
import { useRoamAvailability, type RoamAvailability } from './useRoamAvailability';

export function RoamEdition({ product = false, availability }: { product?: boolean; availability: RoamAvailability }) {
  const { total, remaining } = availability;
  return <div className={product ? `${styles.stock} ${styles.purchase}` : styles.stock}
    role="group" aria-label={product ? 'Edition availability' : total === null ? 'Sold out' : remaining === null ? `Limited edition of ${total}; availability pending` : `${remaining} remaining out of an edition of ${total}`}
    style={{ '--left': `${remaining === null || !total ? 0 : remaining / total * 100}%` } as CSSProperties}>
    {product && <span className={styles.stat}>Edition <span className={styles.figure}>{total ?? '—'}</span></span>}
    <span className={styles.stat}>Remaining <span className={styles.figure}>
      {remaining ?? '—'}{!product && <span className={styles.secondary}> / {total ?? '—'}</span>}
    </span></span>
    <span aria-hidden className={styles.meter}/>
  </div>;
}

export function RoamHero() {
  const { availability } = useRoamAvailability();
  return <section className={styles.hero} aria-label="Featured boots">
    <Link href={ROAM.href} className={styles.entry} aria-label="Explore ROAM DUSTWALK">
      <h1 className={`${styles.name} ${roamStyles.heroName}`}>
        <RoamWordmark className={roamStyles.heroBrand}/>
        <span>DUSTWALK</span>
      </h1>
      <Film mediaBase={ROAM.media} label="ROAM DUSTWALK film"/>
    </Link>
    <div className={styles.offer}>
      <RoamEdition availability={availability}/>
      <Link className={`sci-btn sci-btn-primary ${styles.collect}`} href={ROAM.href}>Collect</Link>
    </div>
  </section>;
}
