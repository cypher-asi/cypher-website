'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { Film } from '../wokeley/VibeshiftHero';
import { FangEdition } from './FangHero';
import { FANG } from './drop';
import { FangWordmark } from './FangWordmark';
import { useFangAvailability, type FangAvailability } from './useFangAvailability';
import fangStyles from './Fang.module.css';
const media = FANG.media;
import { bindDropGallery } from '../wokeley/drop-gallery';
import BagCheckout from '../../accessories/BagCheckout';
import { completionCopy } from '../../accessories/completion-copy';
import { formatUsd } from '../../accessories/pricing';
import type { CartLine, StoreOrderStatus } from '@/features/store/types';
import product from '../../accessories/ProductDetail.module.css';
import item from '../GameProductDetails.module.css';
import DropMarket from '../daily-drops/DropMarket';
import styles from '../wokeley/VibeshiftProduct.module.css';

// The one on-chain edition this drop sells. Price and editionId resolve server-side
// from the drop layer / catalogue-ids.json, keyed by these same ids.
const PRODUCT_ID = FANG.productId;
const VARIANT_ID = FANG.variantId;
const PRICE_CENTS = FANG.priceCents;
const CHECKOUT_LINES: CartLine[] = [{ productId: PRODUCT_ID, variantId: VARIANT_ID, quantity: 1 }];

const editorials = [
  ['blue-hour', 'A Wilder rider wearing the bone FANG MARROW helmet at blue hour in Wiami'],
  ['sunset', 'Close-up of the FANG MARROW helmet with Wiami sunset reflected in its smoked visor'],
] as const;

function EditorialStrip() {
  return <section className={styles.editorials} data-editorials aria-label="MARROW in Wiami">
    {editorials.map(([name, alt]) => <button type="button" key={name} data-editorial={name}
      aria-label={'Enlarge photo. ' + alt} aria-haspopup="dialog">
      <img src={media+'/'+name+'.webp'} alt={alt} width={1122} height={1402}
        loading="lazy" decoding="async" draggable={false}/>
    </button>)}
    <dialog className={styles.lightbox} data-editorial-dialog aria-label="MARROW in Wiami">
      <button type="button" data-editorial-close aria-label="Close photo"><X size={20} aria-hidden/></button>
      <div data-editorial-photo aria-live="polite"/>
    </dialog>
  </section>;
}

function PreviewDetails({ onBuy, availability, refresh }: { onBuy: () => void; availability: FangAvailability; refresh: () => void }) {
  const soldOut = availability.remaining === 0;
  return <section className={product.info} aria-label="Product information">
    <p className={`${product.eyebrow} ${styles.eyebrow} ${fangStyles.brandLine}`}>
      <FangWordmark className={fangStyles.productBrand}/>
      <span>Helmet</span>
    </p>
    <h1 className={styles.title}>MARROW</h1>
    <p className={`${product.blurb} ${styles.intro}`}>{FANG.lore}</p>
    <section className={item.options} aria-label="Color">
      <div className={item.optionLabel}><p>Color <strong>Bone / Smoke</strong></p></div>
      <div className={item.swatches}>
        <div className={styles.sample} aria-hidden="true">
          <span/><Check size={13} strokeWidth={2.5} className={item.selectedCheck}/>
        </div>
      </div>
    </section>
    <FangEdition product availability={availability}/>
    <p className={styles.price}><strong>{formatUsd(PRICE_CENTS)}</strong> <span>USD</span></p>
    <button className={`sci-btn sci-btn-primary ${product.addButton}`} type="button" data-buy onClick={onBuy} disabled={availability.status !== 'ready' || soldOut}>
      {soldOut ? 'Sold out' : availability.status === 'loading' ? 'Checking availability' : availability.status === 'error' ? 'Unavailable' : <>Buy <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden/></>}
    </button>
    {availability.status === 'error' && <p className={fangStyles.availability} role="status">Availability is temporarily unavailable. <button className={fangStyles.retry} type="button" onClick={refresh}>Retry availability</button></p>}
    <section className={`${item.details} ${styles.disclosures}`} aria-label="Wilder World item details">
      <details className={item.disclosure}>
        <summary>Story <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>{FANG.lore}</p>
        </div>
      </details>
      <details className={item.disclosure}>
        <summary>What's included <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>One cosmetic digital helmet for inside Wilder World.</p>
          <dl className={item.facts}>
            <div><dt>Shell</dt><dd>Bone-coloured segmented plates</dd></div>
            <div><dt>Visor</dt><dd>Smoked wraparound</dd></div>
            <div><dt>Interior</dt><dd>Black inner shell</dd></div>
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

// Checkout for the single drop edition. Reuses the store's proven BagCheckout
// (sign-in + wallet + card -> settlePurchase mint), presented in an overlay on the
// drop page. The completion state reflects the real delivery outcome (a paid order
// can come back undelivered or refunded), reusing the store's own outcome copy.
function FangCheckout({ delivery, onDelivered, onClose }: {
  delivery: StoreOrderStatus | null;
  onDelivered: (d: StoreOrderStatus) => void;
  onClose: () => void;
}) {
  const copy = delivery ? completionCopy(delivery, 1) : null;
  return <div className={styles.checkoutOverlay} role="dialog" aria-modal="true" aria-label="Buy MARROW">
    <div className={styles.checkoutPanel}>
      <button type="button" className={styles.checkoutClose} onClick={onClose} aria-label="Close checkout"><X size={20} aria-hidden/></button>
      {copy ? <div className={styles.checkoutDone} role="status">
        <Check size={30} aria-hidden/>
        <h2>{copy.heading}</h2>
        <p>{copy.body}</p>
        {delivery === 'delivered' && <p>It will appear in your in-game inventory. Make sure your Epic Games account is linked to your profile.</p>}
        <button type="button" className="sci-btn sci-btn-primary" onClick={onClose}>Done</button>
      </div> : <>
        <h2 className={styles.checkoutTitle}>MARROW <span>Bone / Smoke</span></h2>
        <p className={styles.checkoutPrice}><strong>{formatUsd(PRICE_CENTS)}</strong> USD</p>
        <BagCheckout lines={CHECKOUT_LINES} totalCents={PRICE_CENTS} onPaid={onDelivered}/>
      </>}
    </div>
  </div>;
}

export default function FangProduct() {
  const root = useRef<HTMLElement>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [delivery, setDelivery] = useState<StoreOrderStatus | null>(null);
  const { availability, refresh } = useFangAvailability();
  useEffect(() => {
    if (root.current) return bindDropGallery(root.current, 'Bone and smoke FANG MARROW helmet', 14);
  }, []);
  return <main ref={root} className={styles.page} data-drop-product="hdwr-023" style={{ '--drop-swatch': 'linear-gradient(130deg, #ede9df 5%, #c5bdae 54%, #25292c 55%, #101519 85%)' } as CSSProperties}>
    <div className={`${product.page} ${styles.content}`}>
      <nav className={product.toolbar} aria-label="Product navigation">
        <div className={product.breadcrumb}>
          <Link href="/store" data-back><ArrowLeft size={14} aria-hidden/> Store</Link>
          <ChevronRight size={12} aria-hidden/>
          <Link href="/store/collections/clothing?category=helmets">Helmets</Link>
        </div>
        <button type="button" className={styles.save} data-save aria-label="Save on this device" title="Save on this device" aria-pressed="false">
          <Bookmark size={16} aria-hidden/><span data-save-label>Save</span>
        </button>
        <span className={styles.feedback} data-feedback role="status"/>
      </nav>
      <div className={product.layout}>
        <section className={product.media} aria-label="Product imagery" data-gallery>
          <div className={`${product.viewer} ${styles.stage} ${fangStyles.productStage}`} data-product-hero data-image-kind="product" data-stage>
            <button type="button" className={styles.expand} data-expand-view aria-label="Expand product view" title="Expand product view">
              <Maximize2 size={17} aria-hidden/><Minimize2 size={17} aria-hidden/>
            </button>
            <div className={styles.orbit} data-spin data-folder={media+'/spin/'} tabIndex={0} role="slider"
              aria-label="Rotate helmet" aria-valuemin={0} aria-valuemax={355} aria-valuenow={35}
              aria-valuetext="35 degrees">
              <img data-subject src={media+'/spin/0014.webp'} alt="Left-facing bone FANG MARROW helmet at 35 degrees with segmented plates and a smoked visor"
                width="1440" height="930" draggable={false} fetchPriority="high" />
            </div>
          </div>
          <dialog className={styles.zoom} data-zoom aria-label="Expanded product view"/>
        </section>
        <PreviewDetails onBuy={() => { setDelivery(null); setCheckoutOpen(true); }} availability={availability} refresh={refresh}/>
      </div>
      <DropMarket productId={PRODUCT_ID} variantId={VARIANT_ID} variantName="Bone / Smoke" soldOut={availability.remaining === 0}/>
    </div>
    <section className={styles.film} data-product-film aria-label="MARROW film">
      <Film controls mediaBase={FANG.media} label="FANG MARROW film"/>
    </section>
    <EditorialStrip/>
    {checkoutOpen && <FangCheckout delivery={delivery} onDelivered={status => { setDelivery(status); refresh(); }} onClose={() => setCheckoutOpen(false)}/>}
  </main>;
}
