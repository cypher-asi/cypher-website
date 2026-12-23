'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Bookmark, Check, ChevronDown, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import { Film } from '../wokeley/VibeshiftHero';
import { bindDropGallery } from '../wokeley/drop-gallery';
import BagCheckout from '../../accessories/BagCheckout';
import { completionCopy } from '../../accessories/completion-copy';
import { formatUsd } from '../../accessories/pricing';
import type { CartLine, StoreOrderStatus } from '@/features/store/types';
import product from '../../accessories/ProductDetail.module.css';
import item from '../GameProductDetails.module.css';
import type { TokenMarketIdentity } from '../market-data';
import DropMarket from './DropMarket';
import styles from '../wokeley/VibeshiftProduct.module.css';
import dropStyles from './drop-content.module.css';
import { DropEdition, DropWordmark } from './drop-ui';
import { dropColorway, dropMediaBase, dropPriceCents } from './drop-media';
import { useDropAvailability, type DropAvailability } from './useDropAvailability';
import type { QueuedDrop } from './schedule';

/** "CeramicComposite" -> "Ceramic Composite" for the material facts. */
const humanize = (value: string) => value.replace(/([a-z])([A-Z])/g, '$1 $2');

/** The "What's included" facts, derived from the drop's colours and materials. */
function includedFacts(drop: QueuedDrop) {
  return [
    { part: 'Primary', color: drop.primaryColor, material: drop.primaryMaterial },
    { part: 'Secondary', color: drop.secondaryColor, material: drop.secondaryMaterial },
    { part: 'Accent', color: drop.accentColor, material: drop.accentMaterial },
  ]
    .map((fact) => ({ part: fact.part, value: [fact.color, fact.material && humanize(fact.material)].filter(Boolean).join(' · ') }))
    .filter((fact) => fact.value.length > 0);
}

function DropDetails({ drop, onBuy, availability, refresh, quantity, onQuantity, max }: {
  drop: QueuedDrop;
  onBuy: () => void;
  availability: DropAvailability;
  refresh: () => void;
  quantity: number;
  onQuantity: (next: number) => void;
  /** Largest quantity the buyer may order: the lower of remaining supply and the line cap. */
  max: number;
}) {
  const soldOut = availability.remaining === 0;
  const price = dropPriceCents(drop);
  const facts = includedFacts(drop);
  return <section className={product.info} aria-label="Product information">
    <p className={`${product.eyebrow} ${styles.eyebrow} ${dropStyles.brandLine}`}>
      <DropWordmark drop={drop} className={dropStyles.productBrand}/>
      <span>{drop.category}</span>
    </p>
    <h1 className={styles.title}>{drop.name}</h1>
    <p className={`${product.blurb} ${styles.intro}`}>{drop.description}</p>
    <section className={item.options} aria-label="Color">
      <div className={item.optionLabel}><p>Color <strong>{dropColorway(drop)}</strong></p></div>
      <div className={item.swatches}>
        <div className={styles.sample} aria-hidden="true">
          <span/><Check size={13} strokeWidth={2.5} className={item.selectedCheck}/>
        </div>
      </div>
    </section>
    <DropEdition product availability={availability}/>
    <p className={styles.price}><strong>{formatUsd(price * quantity)}</strong> <span>USD</span>{quantity > 1 && <small className={dropStyles.unitPrice}> ({formatUsd(price)} each)</small>}</p>
    {availability.status === 'ready' && !soldOut && max > 1 && <div className={dropStyles.quantity} role="group" aria-label="Quantity">
      <span className={dropStyles.quantityLabel}>Quantity</span>
      <div className={dropStyles.quantityControl}>
        <button type="button" onClick={() => onQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity">&minus;</button>
        <output aria-live="polite">{quantity}</output>
        <button type="button" onClick={() => onQuantity(quantity + 1)} disabled={quantity >= max} aria-label="Increase quantity">+</button>
      </div>
    </div>}
    <button className={`sci-btn sci-btn-primary ${product.addButton}`} type="button" data-buy onClick={onBuy} disabled={availability.status !== 'ready' || soldOut}>
      {soldOut ? 'Sold out' : availability.status === 'loading' ? 'Checking availability' : availability.status === 'error' ? 'Unavailable' : <>Buy <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden/></>}
    </button>
    {availability.status === 'error' && <p className={dropStyles.availability} role="status">Availability is temporarily unavailable. <button className={dropStyles.retry} type="button" onClick={refresh}>Retry availability</button></p>}
    <section className={`${item.details} ${styles.disclosures}`} aria-label="Wilder World item details">
      <details className={item.disclosure}>
        <summary>Story <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}><p>{drop.description}</p></div>
      </details>
      <details className={item.disclosure}>
        <summary>What&apos;s included <ChevronDown size={16} aria-hidden/></summary>
        <div className={item.disclosureContent}>
          <p>One cosmetic digital {drop.category.toLowerCase()} for inside Wilder World.</p>
          {facts.length > 0 && <dl className={item.facts}>
            {facts.map((fact) => <div key={fact.part}><dt>{fact.part}</dt><dd>{fact.value}</dd></div>)}
          </dl>}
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

function DropCheckout({ drop, delivery, onDelivered, onClose, quantity }: {
  drop: QueuedDrop;
  delivery: StoreOrderStatus | null;
  onDelivered: (status: StoreOrderStatus) => void;
  onClose: () => void;
  quantity: number;
}) {
  const price = dropPriceCents(drop);
  const totalCents = price * quantity;
  const lines: CartLine[] = [{ productId: drop.assetId, variantId: drop.variantId, quantity }];
  const copy = delivery ? completionCopy(delivery, quantity) : null;
  return <div className={styles.checkoutOverlay} role="dialog" aria-modal="true" aria-label={`Buy ${drop.name}`}>
    <div className={styles.checkoutPanel}>
      <button type="button" className={styles.checkoutClose} onClick={onClose} aria-label="Close checkout"><X size={20} aria-hidden/></button>
      {copy ? <div className={styles.checkoutDone} role="status">
        <Check size={30} aria-hidden/>
        <h2>{copy.heading}</h2>
        <p>{copy.body}</p>
        {delivery === 'delivered' && <p>It will appear in your in-game inventory. Make sure your Epic Games account is linked to your profile.</p>}
        <button type="button" className="sci-btn sci-btn-primary" onClick={onClose}>Done</button>
      </div> : <>
        <h2 className={styles.checkoutTitle}>{drop.name} <span>{dropColorway(drop)}</span></h2>
        <p className={styles.checkoutPrice}><strong>{formatUsd(totalCents)}</strong> USD{quantity > 1 && <span> · {quantity} items</span>}</p>
        <BagCheckout lines={lines} totalCents={totalCents} onPaid={onDelivered}/>
      </>}
    </div>
  </div>;
}

export default function DropProduct({ drop, identity }: { drop: QueuedDrop; identity?: TokenMarketIdentity | null }) {
  const root = useRef<HTMLElement>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [delivery, setDelivery] = useState<StoreOrderStatus | null>(null);
  const [quantity, setQuantity] = useState(1);
  // The quantity locked in at Buy time, so the open checkout (line, total, and the
  // completion copy) is unaffected by the stepper clamping after a post-sale refresh.
  const [checkoutQuantity, setCheckoutQuantity] = useState(1);
  const { availability, refresh } = useDropAvailability(drop.assetId, drop.variantId, drop.editionCap ?? 0);
  // Never let the buyer order more than exists, nor past the checkout line cap (99).
  const max = availability.status === 'ready' && availability.remaining != null
    ? Math.min(availability.remaining, 99)
    : 1;
  // Clamp down if live remaining drops below the current pick (e.g. after a refresh).
  useEffect(() => { setQuantity((q) => Math.min(Math.max(1, q), Math.max(1, max))); }, [max]);
  const media = dropMediaBase(drop);
  const label = `${drop.brand} ${drop.name} ${drop.category.toLowerCase()}`;
  useEffect(() => {
    if (root.current) return bindDropGallery(root.current, label, 14);
  }, [label]);
  return <main ref={root} className={styles.page} data-drop-product={drop.assetId.toLowerCase()} style={{ '--drop-swatch': drop.swatch } as CSSProperties}>
    <div className={`${product.page} ${styles.content}`}>
      <nav className={product.toolbar} aria-label="Product navigation">
        <div className={product.breadcrumb}>
          <Link href="/store" data-back><ArrowLeft size={14} aria-hidden/> Store</Link>
          <ChevronRight size={12} aria-hidden/>
          <Link href="/store/collections/clothing">{drop.category}</Link>
        </div>
        <button type="button" className={styles.save} data-save aria-label="Save on this device" title="Save on this device" aria-pressed="false">
          <Bookmark size={16} aria-hidden/><span data-save-label>Save</span>
        </button>
        <span className={styles.feedback} data-feedback role="status"/>
      </nav>
      <div className={product.layout}>
        <section className={product.media} aria-label="Product imagery" data-gallery>
          <div className={`${product.viewer} ${styles.stage} ${dropStyles.productStage}`} data-product-hero data-image-kind="product" data-stage>
            <button type="button" className={styles.expand} data-expand-view aria-label="Expand product view" title="Expand product view">
              <Maximize2 size={17} aria-hidden/><Minimize2 size={17} aria-hidden/>
            </button>
            <div className={styles.orbit} data-spin data-folder={media + '/spin/'} tabIndex={0} role="slider"
              aria-label={`Rotate ${drop.category.toLowerCase()}`} aria-valuemin={0} aria-valuemax={355} aria-valuenow={35} aria-valuetext="35 degrees">
              <img data-subject src={media + '/spin/0014.webp'} alt={`${label} at 35 degrees`} width="1440" height="930" draggable={false} fetchPriority="high"/>
            </div>
          </div>
          <dialog className={styles.zoom} data-zoom aria-label="Expanded product view"/>
        </section>
        <DropDetails drop={drop} onBuy={() => { setDelivery(null); setCheckoutQuantity(quantity); setCheckoutOpen(true); }} availability={availability} refresh={refresh} quantity={quantity} onQuantity={(next) => setQuantity(Math.min(Math.max(1, next), max))} max={max}/>
      </div>
      <DropMarket productId={drop.assetId} variantId={drop.variantId} variantName={dropColorway(drop)} soldOut={availability.remaining === 0} identity={identity}/>
    </div>
    <section className={styles.film} data-product-film aria-label={`${drop.name} film`}>
      <Film controls mediaBase={media} label={`${drop.brand} ${drop.name} film`}/>
    </section>
    {checkoutOpen && <DropCheckout drop={drop} delivery={delivery} quantity={checkoutQuantity} onDelivered={(status) => { setDelivery(status); refresh(); }} onClose={() => setCheckoutOpen(false)}/>}
  </main>;
}
