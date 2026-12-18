'use client';
import { useEffect,useRef,type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft,Bookmark,Check,ChevronDown,ChevronRight,Maximize2,Minimize2 } from 'lucide-react';
import { Film } from '../wokeley/VibeshiftHero';
import { bindDropGallery } from '../wokeley/drop-gallery';
import { QueueBrand } from './QueueBrand';
import { dropMedia,dropHomeHref,type QueuedDrop } from './queue';
import { useQueuedMedia,usePortraitFilm } from './useQueuedMedia';
import product from '../../accessories/ProductDetail.module.css';
import item from '../GameProductDetails.module.css';
import styles from '../wokeley/VibeshiftProduct.module.css';
import hero from '../wokeley/VibeshiftHero.module.css';
import queueStyles from './Queue.module.css';

export default function QueueProduct({drop}:{drop:QueuedDrop}){
  const root=useRef<HTMLElement>(null);const media=dropMedia(drop);const status=useQueuedMedia(media);
  const portrait=usePortraitFilm();const filmReady=portrait?status.tallReady:status.wideReady;
  const title=drop.brand+' '+drop.name;
  useEffect(()=>{if(root.current)return bindDropGallery(root.current,title+' '+drop.category.toLowerCase(),14);},[title,drop.category ]);
  return <main ref={root} className={styles.page} data-drop-product={drop.assetId.toLowerCase()} style={{'--drop-swatch':drop.swatch} as CSSProperties}>
    <div className={`${product.page} ${styles.content}`}>
      <nav className={product.toolbar} aria-label="Product navigation">
        <div className={product.breadcrumb}><Link href={dropHomeHref(drop)} data-back><ArrowLeft size={14} aria-hidden/> Store</Link><ChevronRight size={12} aria-hidden/><span>{drop.category}</span></div>
        <button type="button" className={styles.save} data-save aria-label="Save on this device" title="Save on this device" aria-pressed="false"><Bookmark size={16} aria-hidden/><span data-save-label>Save</span></button>
        <span className={styles.feedback} data-feedback role="status"/>
      </nav>
      <div className={product.layout}>
        <section className={product.media} aria-label="Product imagery" data-gallery>
          <div className={`${product.viewer} ${styles.stage} ${queueStyles.productStage}`} data-product-hero data-image-kind="product" data-stage>
            <button type="button" className={styles.expand} data-expand-view aria-label="Expand product view" title="Expand product view"><Maximize2 size={17} aria-hidden/><Minimize2 size={17} aria-hidden/></button>
            <div className={styles.orbit} data-spin data-folder={media+'/spin/'} tabIndex={0} role="slider" aria-label={'Rotate '+drop.category.toLowerCase()} aria-valuemin={0} aria-valuemax={355} aria-valuenow={35} aria-valuetext="35 degrees">
              <img data-subject src={media+'/spin/0014.webp'} alt={'Left-facing '+title+' at 35 degrees'} width={1440} height={930} draggable={false} fetchPriority="high"/>
            </div>
          </div>
          <dialog className={styles.zoom} data-zoom aria-label="Expanded product view"/>
        </section>
        <section className={product.info} aria-label="Product information">
          <div className={`${product.eyebrow} ${styles.eyebrow} ${queueStyles.brandLine}`}><QueueBrand brand={drop.brand}/><span>{drop.category}</span></div>
          <h1 className={styles.title}>{drop.name}</h1>
          <p className={`${product.blurb} ${styles.intro}`}>{drop.description}</p>
          <section className={item.options} aria-label="Color">
            <div className={item.optionLabel}><p>Color <strong>{drop.primaryColor} / {drop.secondaryColor}</strong></p></div>
            <div className={item.swatches}><div className={styles.sample} aria-hidden="true"><span/><Check size={13} strokeWidth={2.5} className={item.selectedCheck}/></div></div>
          </section>
          <div className={`${hero.stock} ${hero.purchase}`} role="group" aria-label="Edition availability" style={{'--left':'0%'} as CSSProperties}>
            <span className={hero.stat}>Edition <span className={hero.figure}>{drop.editionCap??'—'}</span></span>
            <span className={hero.stat}>Remaining <span className={hero.figure}>—</span></span><span aria-hidden className={hero.meter}/>
          </div>
          <p className={styles.price}><strong>{drop.priceUsd===null?'—':'$'+drop.priceUsd}</strong> <span>USD</span></p>
          <button className={`sci-btn sci-btn-primary ${product.addButton}`} type="button" disabled>Coming soon</button>
          <section className={`${item.details} ${styles.disclosures}`} aria-label="Wilder World item details">
            <details className={item.disclosure}><summary>Story <ChevronDown size={16} aria-hidden/></summary><div className={item.disclosureContent}><p>{drop.description}</p></div></details>
            <details className={item.disclosure}><summary>What's included <ChevronDown size={16} aria-hidden/></summary><div className={item.disclosureContent}><p>One cosmetic digital item for inside Wilder World.</p><dl className={item.facts}><div><dt>Item</dt><dd>{drop.category}</dd></div><div><dt>Color</dt><dd>{drop.primaryColor} / {drop.secondaryColor}</dd></div><div><dt>Brand</dt><dd>{drop.brand}</dd></div></dl></div></details>
            <details className={item.disclosure}><summary>Availability &amp; delivery <ChevronDown size={16} aria-hidden/></summary><div className={item.disclosureContent}><p>This drop is being prepared. Release details will be announced when confirmed.</p><p>Accessible in your in-game inventory once purchased. Please make sure your Epic Games account is properly linked to your profile.</p></div></details>
          </section>
        </section>
      </div>
    </div>
    {filmReady&&<section className={styles.film} data-product-film aria-label={title+' film'}><Film key={media} controls mediaBase={media} label={title+' film'}/></section>}
  </main>;
}
