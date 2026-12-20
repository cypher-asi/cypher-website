'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Film } from '../wokeley/VibeshiftHero';
import styles from '../wokeley/VibeshiftHero.module.css';
import fangStyles from './Fang.module.css';
import { FangWordmark } from './FangWordmark';
import { FANG } from './drop';
import { useFangAvailability, type FangAvailability } from './useFangAvailability';

export function FangEdition({ product = false, availability }: { product?: boolean; availability: FangAvailability }) {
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

export function FangHero() {
  const { availability } = useFangAvailability();
  return <section className={styles.hero} aria-label="Featured helmet">
    <Link href={FANG.href} className={styles.entry} aria-label="Explore FANG MARROW">
      <h1 className={`${styles.name} ${fangStyles.heroName}`}>
        <FangWordmark className={fangStyles.heroBrand}/>
        <span>MARROW</span>
      </h1>
      <Film mediaBase={FANG.media} label="FANG MARROW film"/>
    </Link>
    <div className={styles.offer}>
      <FangEdition availability={availability}/>
      <Link className={`sci-btn sci-btn-primary ${styles.collect}`} href={FANG.href}>Collect</Link>
    </div>
  </section>;
}
