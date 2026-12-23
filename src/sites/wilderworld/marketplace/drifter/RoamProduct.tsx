'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { Film } from '../wokeley/VibeshiftHero';
import { RoamEdition } from './RoamHero';
import { ROAM } from './drop';
import { RoamWordmark } from './RoamWordmark';
import { useRoamAvailability, type RoamAvailability } from './useRoamAvailability';
import roamStyles from './Roam.module.css';
const media = ROAM.media;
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
const PRODUCT_ID = ROAM.productId;
const VARIANT_ID = ROAM.variantId;
const PRICE_CENTS = ROAM.priceCents;
const CHECKOUT_LINES: CartLine[] = [{ productId: PRODUCT_ID, variantId: VARIANT_ID, quantity: 1 }];

function PreviewDetails({ onBuy, availability, refresh }: { onBuy: () => void; availability: RoamAvailability; refresh: () => void }) {
  const soldOut = availability.remaining === 0;
  return <section className={product.info} aria-label="Product information">
    <p className={`${product.eyebrow} ${styles.eyebrow} ${roamStyles.brandLine}`}>
      <RoamWordmark className={roamStyles.productBrand}/>
      <span>Hat</span>
    </p>
    <h1 className={styles.title}>DRIFTER</h1>
    <p className={`${product.blurb} ${styles.intro}`}>The last light in Wiami catches the steel brim.<br/>By sunrise, DRIFTER is already somewhere else.</p>
    <section className={item.options} aria-label="Color">
      <div className={item.optionLabel}><p>Color <strong>Charcoal / Steel</strong></p></div>
      <div className={item.swatches}>
        <div className={styles.sample} aria-hidden="true">
          <span/><Check size={13} strokeWidth={2.5} className={item.selectedCheck}/>
        </div>
      </div>
    </section>
    <RoamEdition product availability={availability}/>
    <p className={styles.price}><strong>{formatUsd(PRICE_CENTS)}</strong> <span>USD</span></p>
    <button className={`sci-btn sci-btn-primary ${product.addButton}`} type="button" data-buy onClick={onBuy} disabled={availability.status !== 'ready' || soldOut}>
      {soldOut ? 'Sold out' : availability.status === 'loading' ? 'Checking availability' : availability.status === 'error' ? 'Unavailable' : <>Buy <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden/></>}
    </button>
    {availability.status === 'error' && <p className={roamStyles.availability} role="status">Availability is temporarily unavailable. <button className={roamStyles.retry} type="button" onClick={refresh}>Retry availability</button></p>}
    <section className={`${item.details} ${styles.disclosures}`} aria-label="Wilder World item details">
      <details className={item.disclosure}>
        <summary>Story <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>A charcoal western hat with a sculpted crown, curled brim and brushed metal hardware. Made for the long way through Wiami.</p>
        </div>
      </details>
      <details className={item.disclosure}>
        <summary>What's included <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>One cosmetic digital hat for inside Wilder World.</p>
          <dl className={item.facts}>
            <div><dt>Crown</dt><dd>Charcoal leather texture</dd></div>
            <div><dt>Brim</dt><dd>Curled brim with metal trim</dd></div>
            <div><dt>Hardware</dt><dd>Brushed metal band</dd></div>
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
function RoamCheckout({ delivery, onDelivered, onClose }: {
  delivery: StoreOrderStatus | null;
  onDelivered: (d: StoreOrderStatus) => void;
  onClose: () => void;
}) {
  const copy = delivery ? completionCopy(delivery, 1) : null;
  return <div className={styles.checkoutOverlay} role="dialog" aria-modal="true" aria-label="Buy DRIFTER">
    <div className={styles.checkoutPanel}>
      <button type="button" className={styles.checkoutClose} onClick={onClose} aria-label="Close checkout"><X size={20} aria-hidden/></button>
      {copy ? <div className={styles.checkoutDone} role="status">
        <Check size={30} aria-hidden/>
        <h2>{copy.heading}</h2>
        <p>{copy.body}</p>
        {delivery === 'delivered' && <p>It will appear in your in-game inventory. Make sure your Epic Games account is linked to your profile.</p>}
        <button type="button" className="sci-btn sci-btn-primary" onClick={onClose}>Done</button>
      </div> : <>
        <h2 className={styles.checkoutTitle}>DRIFTER <span>Charcoal / Steel</span></h2>
        <p className={styles.checkoutPrice}><strong>{formatUsd(PRICE_CENTS)}</strong> USD</p>
        <BagCheckout lines={CHECKOUT_LINES} totalCents={PRICE_CENTS} onPaid={onDelivered}/>
      </>}
    </div>
  </div>;
}

export default function RoamProduct() {
  const root = useRef<HTMLElement>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [delivery, setDelivery] = useState<StoreOrderStatus | null>(null);
  const { availability, refresh } = useRoamAvailability();
  useEffect(() => {
    if (root.current) return bindDropGallery(root.current, 'Charcoal and steel ROAM DRIFTER hat', 14);
  }, []);
  return <main ref={root} className={styles.page} data-drop-product="hdwr-047" style={{ '--drop-swatch': 'linear-gradient(130deg, #37322f 5%, #211f1e 54%, #b4ada1 55%, #77756e 85%)' } as CSSProperties}>
    <div className={`${product.page} ${styles.content}`}>
      <nav className={product.toolbar} aria-label="Product navigation">
        <div className={product.breadcrumb}>
          <Link href="/store" data-back><ArrowLeft size={14} aria-hidden/> Store</Link>
          <ChevronRight size={12} aria-hidden/>
          <Link href="/store/collections/clothing?category=hats">Hats</Link>
        </div>
        <button type="button" className={styles.save} data-save aria-label="Save on this device" title="Save on this device" aria-pressed="false">
          <Bookmark size={16} aria-hidden/><span data-save-label>Save</span>
        </button>
        <span className={styles.feedback} data-feedback role="status"/>
      </nav>
      <div className={product.layout}>
        <section className={product.media} aria-label="Product imagery" data-gallery>
          <div className={`${product.viewer} ${styles.stage} ${roamStyles.productStage}`} data-product-hero data-image-kind="product" data-stage>
            <button type="button" className={styles.expand} data-expand-view aria-label="Expand product view" title="Expand product view">
              <Maximize2 size={17} aria-hidden/><Minimize2 size={17} aria-hidden/>
            </button>
            <div className={styles.orbit} data-spin data-folder={media+'/spin/'} tabIndex={0} role="slider"
              aria-label="Rotate hat" aria-valuemin={0} aria-valuemax={355} aria-valuenow={35}
              aria-valuetext="35 degrees">
              <img data-subject src={media+'/spin/0014.webp'} alt="Left-facing charcoal ROAM DRIFTER hat at 35 degrees with a curled brim and steel hardware"
                width="1440" height="930" draggable={false} fetchPriority="high" />
            </div>
          </div>
          <dialog className={styles.zoom} data-zoom aria-label="Expanded product view"/>
        </section>
        <PreviewDetails onBuy={() => { setDelivery(null); setCheckoutOpen(true); }} availability={availability} refresh={refresh}/>
      </div>
      <DropMarket productId={PRODUCT_ID} variantId={VARIANT_ID} variantName="Charcoal / Steel" soldOut={availability.remaining === 0}/>
    </div>
    <section className={styles.film} data-product-film aria-label="DRIFTER film">
      <Film controls mediaBase={ROAM.media} label="ROAM DRIFTER film"/>
    </section>
    {checkoutOpen && <RoamCheckout delivery={delivery} onDelivered={status => { setDelivery(status); refresh(); }} onClose={() => setCheckoutOpen(false)}/>}
  </main>;
}
