'use client';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { queuedDrops,dropHref,dropHomeHref,dropMedia,type QueuedDrop } from './queue';
import { QueueBrand } from './QueueBrand';
import { useQueuedMedia } from './useQueuedMedia';
import layout from '../Marketplace.module.css';
import grid from '../ProductGridControls.module.css';
import styles from './Queue.module.css';

function VideoReadiness({media}:{media:string}){
  const status=useQueuedMedia(media);
  return <span className={styles.videoStatus} role="status">{!status.loaded?'Checking video…':status.filmReady?'MP4 ready · Desktop + mobile':status.wideReady?'Desktop MP4 ready · Mobile rendering':status.tallReady?'Mobile MP4 ready · Desktop rendering':'MP4 pending render'}</span>;
}

export default function QueueDeck({drops=queuedDrops,title='Drop previews.'}:{drops?:QueuedDrop[];title?:string}={}){
  return <main className={layout.page}>
    <header className={styles.pageHead}>
      <span className={styles.eyebrow}>Daily drops · Review area</span>
      <h1>{title}</h1>
      <p>Choose a homepage or product page below. Each homepage features one drop, with Collect opening its matching product page.</p>
    </header>
    <section className={styles.deck} aria-label="Upcoming drops">
      <div className={`${layout.resultsGrid} ${grid.grid}`} data-density="comfortable">
        {drops.map(d=><div key={d.assetId}>
          <article aria-label={d.brand+' '+d.name} className={layout.productCard}>
            <Link className={layout.productImage} href={dropHomeHref(d)} aria-label={'Review '+d.brand+' '+d.name}>
              <img src={dropMedia(d)+'/thumbnail.webp'} alt={'Left-facing '+d.brand+' '+d.name} width={1440} height={930} loading="lazy" decoding="async"/>
            </Link>
            <div className={layout.productCopy}>
              <div className={styles.cardBrand}><QueueBrand brand={d.brand}/></div>
              <h2 className={layout.productName}><Link href={dropHomeHref(d)}>{d.name}</Link></h2>
              <div className={layout.productBottom}><span className={layout.release}>{d.category}</span><ArrowUpRight size={16} aria-hidden/></div>
            </div>
          </article>
          <div className={styles.previewLinks}>
            <Link href={dropHomeHref(d)} aria-label={'Homepage — '+d.brand+' '+d.name}>Homepage <ArrowUpRight size={14} aria-hidden/></Link>
            <Link href={dropHref(d)} aria-label={'Product page — '+d.brand+' '+d.name}>Product page <ArrowUpRight size={14} aria-hidden/></Link>
          </div>
          <p className={styles.schedule}><strong>Drop {d.drop}</strong> · {d.releaseDate}<br/>{d.environment} environment<VideoReadiness media={dropMedia(d)}/></p>
        </div>)}
      </div>
    </section>
  </main>;
}
