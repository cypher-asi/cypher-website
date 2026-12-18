'use client';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { HomeProductCatalog } from '../Marketplace';
import { Film } from '../wokeley/VibeshiftHero';
import { QueueBrand } from './QueueBrand';
import { useQueuedMedia,usePortraitFilm } from './useQueuedMedia';
import { dropHref,dropMedia,type QueuedDrop } from './queue';
import hero from '../wokeley/VibeshiftHero.module.css';
import layout from '../Marketplace.module.css';
import styles from './Queue.module.css';

const accents:Record<string,string>={ember:'#4d240c',glacier:'#113549',ultraviolet:'#29154a',vermilion:'#47130f',lagoon:'#0a3935'};

export function QueueHero({drop}:{drop:QueuedDrop}){
  const media=dropMedia(drop);const status=useQueuedMedia(media);const title=drop.brand+' '+drop.name;
  const portrait=usePortraitFilm();const filmReady=portrait?status.tallReady:status.wideReady;
  return <section className={hero.hero} aria-label={'Featured '+drop.category.toLowerCase()}>
    <Link href={dropHref(drop)} className={hero.entry} aria-label={'Explore '+title}>
      <h1 className={`${hero.name} ${styles.heroName}`} style={{'--title-width-factor':Math.max(5,drop.name.length*.64)} as CSSProperties}>
        <div className={styles.heroBrand}><QueueBrand brand={drop.brand}/></div>
        <span>{drop.name}</span>
      </h1>
      {filmReady?<Film key={media} mediaBase={media} label={title+' film'}/>:<div className={styles.heroStill} style={{'--queue-accent':accents[drop.environment]} as CSSProperties}>
        <img src={media+'/spin/0014.webp'} alt="" width={1440} height={930} fetchPriority="high"/>
      </div>}
    </Link>
    <div className={hero.offer}>
      <div className={hero.stock} role="group" aria-label={'Limited edition of '+(drop.editionCap??'—')+'; availability pending'} style={{'--left':'0%'} as CSSProperties}>
        <span className={hero.stat}>Remaining <span className={hero.figure}>—<span className={hero.secondary}> / {drop.editionCap??'—'}</span></span></span>
        <span aria-hidden className={hero.meter}/>
      </div>
      <Link className={`sci-btn sci-btn-primary ${hero.collect}`} href={dropHref(drop)}>Collect</Link>
    </div>
  </section>;
}

function FeaturedCard({drop}:{drop:QueuedDrop}){
  return <article aria-label={drop.name} className={layout.productCard}>
    <Link href={dropHref(drop)} className={layout.productImage} aria-label={'View '+drop.brand+' '+drop.name}>
      <img src={dropMedia(drop)+'/thumbnail.webp'} alt={drop.brand+' '+drop.name} width={1440} height={930} loading="lazy" decoding="async"/>
    </Link>
    <div className={layout.productCopy}>
      <p className={layout.productCategory}>{drop.brand}</p>
      <h2 className={layout.productName}><Link href={dropHref(drop)}>{drop.name}</Link></h2>
      <div className={layout.productBottom}><span className={layout.productPrice}><strong>${drop.priceUsd}</strong></span><ArrowUpRight size={16} aria-hidden/></div>
      <dl className={layout.cardStock} aria-label={drop.variantName+' edition supply'}><div><dt>Quantity</dt><dd>{drop.editionCap??'—'}</dd></div></dl>
    </div>
  </article>;
}

export default function QueueHomepage({drop}:{drop:QueuedDrop}){
  return <main className={layout.page}>
    <QueueHero drop={drop}/>
    <HomeProductCatalog featuredProductId={drop.assetId} featuredCard={<FeaturedCard drop={drop}/>}/>
  </main>;
}
