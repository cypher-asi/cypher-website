'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { Film, Edition, media } from './VibeshiftHero';
import { bindDropGallery } from './drop-gallery';
import product from '../../accessories/ProductDetail.module.css';
import item from '../GameProductDetails.module.css';
import styles from './VibeshiftProduct.module.css';

const editorials = [
  ['blue-hour', 'A Wilder wearing the sand goggles under blue light, with palms reflected in the visor'],
  ['sunset', 'Close-up of the sand frame and smoke visor reflecting Wiami at sunset'],
] as const;

function EditorialStrip() {
  return <section className={styles.editorials} data-editorials aria-label="VIBESHIFT in Wiami">
    {editorials.map(([name, alt]) => <button type="button" key={name} data-editorial={name}
      aria-label={'Enlarge photo. ' + alt} aria-haspopup="dialog">
      <img src={media+'/'+name+'.webp'} alt={alt} width={1122} height={1402}
        loading="lazy" decoding="async" draggable={false}/>
    </button>)}
    <dialog className={styles.lightbox} data-editorial-dialog aria-label="VIBESHIFT in Wiami">
      <button type="button" data-editorial-close aria-label="Close photo"><X size={20} aria-hidden/></button>
      <div data-editorial-photo aria-live="polite"/>
    </dialog>
  </section>;
}

function PreviewDetails() {
  return <section className={product.info} aria-label="Product information">
    <p className={`${product.eyebrow} ${styles.eyebrow}`}>
      <img className={styles.brand} src={media + "/wokeley.svg"} alt="WOKELEY" width="1920" height="300"/>
      <span>Eyewear</span>
    </p>
    <h1 className={styles.title}>VIBESHIFT</h1>
    <p className={`${product.blurb} ${styles.intro}`}>They found the visor in a Forum wreck.<br/>The red lights came on by themselves.</p>
    <section className={item.options} aria-label="Color">
      <div className={item.optionLabel}><p>Color <strong>Sand / Smoke</strong></p></div>
      <div className={item.swatches}>
        <div className={styles.sample} aria-hidden="true">
          <span/><Check size={13} strokeWidth={2.5} className={item.selectedCheck}/>
        </div>
      </div>
    </section>
    <Edition product/>
    <button className={`sci-btn sci-btn-primary ${product.addButton}`} type="button" data-buy aria-controls="drop-availability">
      Buy <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden/>
    </button>
    <section className={`${item.details} ${styles.disclosures}`} aria-label="Wilder World item details">
      <details className={item.disclosure}>
        <summary>Story <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>Originally developed for Wiami’s underground runners, the Vibeshift Workleys distort the boundaries between perception and reality.</p>
        </div>
      </details>
      <details className={item.disclosure}>
        <summary>What's included <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>One cosmetic digital eyewear design for inside Wilder World.</p>
          <dl className={item.facts}>
            <div><dt>Frame</dt><dd>Sand with worn edges</dd></div>
            <div><dt>Visor</dt><dd>Smoked wraparound</dd></div>
            <div><dt>Band</dt><dd>Full rear strap</dd></div>
          </dl>
        </div>
      </details>
      <details className={item.disclosure} id="drop-availability">
        <summary>Availability &amp; delivery <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>Accessible in your in-game inventory once purchased.</p>
          <p>Please make sure your Epic Games account is properly linked to your profile.</p>
        </div>
      </details>
    </section>
  </section>;
}

export default function VibeshiftProduct() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    if (root.current) return bindDropGallery(root.current);
  }, []);
  return <main ref={root} className={styles.page} data-drop-product="eywr-016">
    <div className={`${product.page} ${styles.content}`}>
      <nav className={product.toolbar} aria-label="Product navigation">
        <div className={product.breadcrumb}>
          <Link href="/store" data-back><ArrowLeft size={14} aria-hidden/> Store</Link>
          <ChevronRight size={12} aria-hidden/>
          <Link href="/store/collections/clothing?category=eyewear">Eyewear</Link>
        </div>
        <button type="button" className={styles.save} data-save aria-label="Save on this device" title="Save on this device" aria-pressed="false">
          <Bookmark size={16} aria-hidden/><span data-save-label>Save</span>
        </button>
        <span className={styles.feedback} data-feedback role="status"/>
      </nav>
      <div className={product.layout}>
        <section className={product.media} aria-label="Product imagery" data-gallery>
          <div className={`${product.viewer} ${styles.stage}`} data-product-hero data-image-kind="product" data-stage>
            <button type="button" className={styles.expand} data-expand-view aria-label="Expand product view" title="Expand product view">
              <Maximize2 size={17} aria-hidden/><Minimize2 size={17} aria-hidden/>
            </button>
            <div className={styles.orbit} data-spin data-folder={media+'/spin/'} tabIndex={0} role="slider"
              aria-label="Rotate goggles" aria-valuemin={0} aria-valuemax={355} aria-valuenow={325}
              aria-valuetext="325 degrees">
              <img data-subject src={media+'/spin/0000.webp'} alt="Sand VIBESHIFT goggles with a wraparound smoke visor and two red lights"
                width="1440" height="930" draggable={false} fetchPriority="high" />
            </div>
          </div>
          <dialog className={styles.zoom} data-zoom aria-label="Expanded product view"/>
        </section>
        <PreviewDetails/>
      </div>
    </div>
    <section className={styles.film} data-product-film aria-label="VIBESHIFT film">
      <Film controls/>
    </section>
    <EditorialStrip/>
  </main>;
}
