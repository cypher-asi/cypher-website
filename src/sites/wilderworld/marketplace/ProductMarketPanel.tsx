'use client';

import {useEffect, useId, useMemo, useRef, useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import { MARKETPLACE_FEE_POLICY, marketplaceFeeBreakdown } from '@/lib/marketplace-fees';
import {
  actionEligibility, emptyMarket, formatMoney, marketStats, marketTargetKey,
  MAX_QUOTE_AGE_MS, parseMoney, unconfiguredMarketAdapter, USD, validateSnapshot,
  type AtomicMoney, type MarketReadAdapter, type MarketSnapshot,
  type MarketTarget, type TokenMarketIdentity, type TradingContext,
} from './market-data';
import { WILD_CURRENCY } from './live-market';
import styles from './ProductMarketPanel.module.css';
import { buyListing, cancelListing, listItem } from '@/features/marketplace/client';
import { isLegacyListing, parseListingId } from '@/features/marketplace/listing-id';

export type ProductMarketPanelProps = {
  productId:string;
  variantId:string;
  variantName:string;
  previewPriceCents?:number|null;
  /** Only supply an identity from an approved source-to-token registry. */
  identity?:TokenMarketIdentity;
  adapter?:MarketReadAdapter;
  tradingContext?:TradingContext;
  /** The viewer's own token for this edition that is free to list, from the trading-context route. */
  listableTokenId?:string|null;
  /** Called when a trade may have changed the viewer's ownership, so the context is re-read. */
  onContextStale?:()=>void;
};
/** A listing made on this page: the indexer does not report it until some blocks later. */
type RecentListing = {tokenKey:string; listingId:string|null};
const tokenKey = (contract:string,tokenId:string) => `${contract.toLowerCase()}:${tokenId}`;
/** Re-read a live book well inside MAX_QUOTE_AGE_MS, after which its asks are dropped as stale. */
const BOOK_REFRESH_MS = 30_000;
const unknownContext:TradingContext = {ownership:'unknown',usage:'unknown'};
const dateLabel = (iso:string) => new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const shortAddress = (address:string) => `${address.slice(0,6)}…${address.slice(-4)}`;
/** Listings on the previous marketplace, or whose item can no longer change hands, can only be cancelled, so they never set the price or get bought. */
const buyableMarket = (snapshot:MarketSnapshot):MarketSnapshot => ({...snapshot,orders:snapshot.orders.filter(order=>!order.unfillable&&!isLegacyListing(order.id))});

function ListingReview({price}:{price:AtomicMoney}) {
  const quote=marketplaceFeeBreakdown(BigInt(price.amount));
  const money=(value:bigint)=>formatMoney({...price,amount:value.toString()});
  return <div className={styles.feePreview} aria-label="Listing review">
    <dl><div><dt>Asking price</dt><dd>{formatMoney(price)}</dd></div>
      <div><dt>{`Seller marketplace fee · ${MARKETPLACE_FEE_POLICY.sellerFeeBps/100}%`}</dt><dd>{money(quote.sellerFeeMinor)}</dd></div>
      <div><dt>Proceeds after marketplace fee</dt><dd>{money(quote.sellerProceedsMinor)}</dd></div></dl>
    <p>Any collection royalties are separate and not included.</p>
  </div>;
}

function TradeControls({target,snapshot,context,variantName,previewPriceCents,now,listableTokenId,recentListings,onListed,onCancelled,onTraded}:{target:MarketTarget;snapshot:MarketSnapshot;context:TradingContext;variantName:string;previewPriceCents?:number|null;now:number;listableTokenId?:string|null;recentListings:RecentListing[];onListed:(listing:RecentListing)=>void;onCancelled:(listingId:string)=>void;onTraded:()=>void}) {
  const [side,setSide] = useState<'buy'|'list'>('buy');
  const [amount,setAmount] = useState('');
  // The reviewed asking price in WILD wei. Editing the amount clears it, so what is
  // submitted is always exactly what was reviewed.
  const [price,setPrice] = useState<AtomicMoney|null>(null);
  const [error,setError] = useState('');
  const [submitting,setSubmitting] = useState(false);
  const [settled,setSettled] = useState<string|null>(null);
  const [submitError,setSubmitError] = useState('');
  const inputId = useId();
  const buyable = buyableMarket(snapshot);
  const stats = marketStats(buyable,now);
  const identity = target.identity;
  const gate = actionEligibility(side,buyable,context,now);
  // Buying accepts the lowest ask.
  const lowest = stats.asks[0];
  const buyTarget = lowest?parseListingId(lowest.id):null;
  // The viewer's own live asks for this edition (matched by wallet), on either marketplace,
  // so they can cancel each one.
  const wallet = context.wallet?.toLowerCase();
  const myAsks = wallet ? marketStats(snapshot,now).asks.filter(ask=>ask.maker.toLowerCase()===wallet) : [];
  const justListed = Boolean(identity&&listableTokenId&&recentListings.some(item=>item.tokenKey===tokenKey(identity.contract,listableTokenId)));
  const canList = gate.canPrepare&&Boolean(identity&&listableTokenId)&&!justListed;
  const allListed = side==='list'&&gate.canPrepare&&!canList;
  const reasons = allListed?['You have already listed this item. Cancel that listing to change its price.']:gate.reasons;

  async function runTrade(action:()=>Promise<unknown>,success:string,fallback:string) {
    if (submitting) return;
    setSubmitting(true); setSubmitError(''); setSettled(null);
    try { await action(); setSettled(success); setAmount(''); setPrice(null); onTraded(); }
    catch (err) { setSubmitError(err instanceof Error ? err.message : fallback); }
    finally { setSubmitting(false); }
  }
  function handleBuy() {
    if (!buyTarget) return;
    void runTrade(()=>buyListing(buyTarget.listingId,buyTarget.marketplace),'Purchase settled.','The purchase could not be completed.');
  }
  function handleList() {
    if (!identity || !listableTokenId || !price) return;
    void runTrade(async()=>{
      const {listingId}=await listItem({nftContract:identity.contract,tokenId:listableTokenId,amount:'1',price:price.amount});
      onListed({tokenKey:tokenKey(identity.contract,listableTokenId),listingId});
    },'Listing created.','The listing could not be created.');
  }
  function handleCancel(orderId:string) {
    const listing=parseListingId(orderId);
    if (!listing) return;
    void runTrade(async()=>{
      await cancelListing(listing.listingId,listing.marketplace);
      if (!isLegacyListing(orderId)) onCancelled(listing.listingId);
    },'Listing cancelled.','The listing could not be cancelled.');
  }
  function reviewListing(event:React.FormEvent) {
    event.preventDefault();
    try {setPrice(parseMoney(amount,WILD_CURRENCY));setError('');}
    catch(err){setPrice(null);setError(err instanceof Error?err.message:'Check the amount.');}
  }
  function choose(value:'buy'|'list') {
    setSide(value);setAmount('');setPrice(null);setError('');setSubmitError('');setSettled(null);
  }

  return <aside className={styles.trade} aria-label="Buy or list this item">
    <div className={styles.tradeTabs} role="tablist" aria-label="Trade direction">
      {(['buy','list'] as const).map(value=><button type="button" key={value} role="tab" aria-selected={side===value} disabled={submitting} onClick={()=>choose(value)}>{value==='buy'?'Buy':'List'}</button>)}
    </div>
    <div className={styles.tradeBody}>
      <p className={styles.eyebrow}>Lowest ask</p>
      <div className={styles.tradePrice}>{formatMoney(stats.lowestAsk)}</div>
      <p className={styles.selectedFinish}>{variantName}</p>
      {side==='buy'
        ?<button type="button" className={styles.tradeAction} disabled={submitting||!gate.canPrepare||!buyTarget} onClick={handleBuy}>{submitting?'Confirming…':'Buy now'}<ArrowUpRight size={16}/></button>
        :<form className={styles.draftForm} onSubmit={reviewListing}>
          <label htmlFor={inputId}>Your asking price <span>WILD</span></label>
          <input id={inputId} inputMode="decimal" autoComplete="off" placeholder="Enter amount" value={amount} disabled={submitting} onChange={event=>{setAmount(event.target.value);setPrice(null);setError('');}} aria-invalid={Boolean(error)}/>
          {error&&<p className={styles.formError} role="alert">{error}</p>}
          {price
            ?<><ListingReview price={price}/><button type="button" className={styles.tradeAction} disabled={submitting||!canList} onClick={handleList}>{submitting?'Confirming…':'List now'}<ArrowUpRight size={16}/></button></>
            :<button type="submit" className={styles.saveDraft} disabled={submitting||!canList}>Review listing</button>}
        </form>}
      {settled&&<p className={styles.actionNote} role="status">{settled}</p>}
      {submitError&&<p className={styles.formError} role="alert">{submitError}</p>}
      {myAsks.map(ask=><button key={ask.id} type="button" className={styles.draftAction} disabled={submitting} onClick={()=>handleCancel(ask.id)}>{submitting?'Confirming…':`Cancel your listing · ${formatMoney(ask.price)}${isLegacyListing(ask.id)?' · Previous marketplace':''}`}<ArrowUpRight size={16}/></button>)}
      <p className={styles.actionNote}>1% seller marketplace fee · No buyer marketplace fee.</p>
      {reasons.length>0&&<details className={styles.requirements}><summary>Before you can trade</summary><ul>{reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></details>}
      {typeof previewPriceCents==='number'&&Number.isSafeInteger(previewPriceCents)&&previewPriceCents>=0&&<p className={styles.referencePrice}>Store price <strong>{formatMoney({amount:String(previewPriceCents),currency:USD})}</strong><span>Separate from resale asks.</span></p>}
    </div>
  </aside>;
}

export default function ProductMarketPanel({productId,variantId,variantName,previewPriceCents,identity,adapter=unconfiguredMarketAdapter,tradingContext=unknownContext,listableTokenId=null,onContextStale}:ProductMarketPanelProps) {
  const identityKey = identity ? JSON.stringify(identity) : '';
  const target = useMemo<MarketTarget>(()=>({productId,variantId,...(identity?{identity}:{} )}),[productId,variantId,identityKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = marketTargetKey(target);
  const [snapshot,setSnapshot] = useState<MarketSnapshot>(()=>emptyMarket(target));
  const [loading,setLoading] = useState(false);
  const [now,setNow] = useState(()=>Date.now());
  const [refreshNonce,setRefreshNonce] = useState(0);
  const [tradeTick,setTradeTick] = useState(0);
  // Held here, not in the controls, so it survives switching to another colour and back.
  const [recentListings,setRecentListings] = useState<RecentListing[]>([]);
  const contextStale = useRef(onContextStale);
  useEffect(()=>{contextStale.current=onContextStale;},[onContextStale]);
  // Clear stale data only when the target or adapter changes — not on a post-trade
  // refresh, which keeps the user's current view.
  useEffect(()=>{setSnapshot(emptyMarket(target));},[adapter,key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Load the market data; also re-runs after a trade (refreshNonce) to pull the new book.
  useEffect(()=>{
    const controller = new AbortController();
    setLoading(true);
    adapter.read(target,controller.signal).then(value=>{if(!controller.signal.aborted){setNow(Date.now());setSnapshot(validateSnapshot(value,target));}}).catch(()=>{if(!controller.signal.aborted)setSnapshot({...emptyMarket(target),status:'unavailable',message:'Market data is temporarily unavailable. Please try again later.'});}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[adapter,key,refreshNonce]); // eslint-disable-line react-hooks/exhaustive-deps
  // After a trade, re-read the book and the viewer's ownership a few times over ~25s. The order-book indexer only
  // reflects the Listed/Sold/Cancelled event after finality (several blocks), so a single
  // immediate refetch would miss it; this reconciles the panel without a page reload.
  useEffect(()=>{
    if(!tradeTick)return;
    const timers=[5000,12000,25000].map(ms=>setTimeout(()=>{setRefreshNonce(value=>value+1);contextStale.current?.();},ms));
    return()=>timers.forEach(clearTimeout);
  },[tradeTick]);
  // Keep a live book current while the page is open. A hidden tab is not polled, and
  // catches up as soon as it is shown again.
  const live = snapshot.status==='live';
  useEffect(()=>{
    if(!live)return;
    const refresh=()=>{if(!document.hidden)setRefreshNonce(value=>value+1);};
    const timer=setInterval(refresh,BOOK_REFRESH_MS);
    document.addEventListener('visibilitychange',refresh);
    return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);};
  },[live]);
  useEffect(()=>{
    if(snapshot.status!=='live')return;
    let timer:ReturnType<typeof setTimeout>;
    const tick=()=>{
      const currentTime=Date.now();setNow(currentTime);
      const deadlines=snapshot.orders.flatMap(order=>[Date.parse(order.checkedAt)+MAX_QUOTE_AGE_MS+1,Date.parse(order.expiresAt)]).filter(time=>time>currentTime);
      timer=setTimeout(tick,Math.min(30_000,...deadlines.map(time=>time-currentTime)));
    };
    tick();return()=>clearTimeout(timer);
  },[snapshot]);
  const current = marketTargetKey(snapshot.target)===key?snapshot:emptyMarket(target);
  const {asks} = marketStats(current,now);
  const titleId = useId();
  return <section className={styles.panel} aria-labelledby={titleId} data-market-key={key} data-market-mode={current.status}>
    <header className={styles.header}><h2 id={titleId}>Market</h2></header>
    <p className={styles.marketStatus} role="status">{loading&&current.status!=='live'?'Checking market availability…':current.status==='live'?`Live listings · Updated ${current.asOf?dateLabel(current.asOf):'—'}`:current.message}</p>
    <div className={styles.body}>
      <div className={styles.activity}>
        <div className={styles.bookHeader}><span>Asks</span><span>Price</span></div>
        {asks.length?asks.slice(0,5).map(order=><div key={order.id} className={styles.bookRow}><span title={order.maker}>{shortAddress(order.maker)}{isLegacyListing(order.id)?<small>Previous marketplace · not for sale here</small>:order.unfillable&&<small>Not available right now</small>}</span><strong>{formatMoney(order.price)}</strong></div>):<p className={styles.bookEmpty}>{current.status==='live'?'No current asks':'Awaiting live market data'}</p>}
      </div>
      <TradeControls key={key} target={target} snapshot={current} context={tradingContext} variantName={variantName} previewPriceCents={previewPriceCents} now={now} listableTokenId={listableTokenId} recentListings={recentListings} onListed={item=>setRecentListings(items=>[...items,item])} onCancelled={id=>setRecentListings(items=>items.filter(item=>item.listingId!==null&&item.listingId!==id))} onTraded={()=>setTradeTick(value=>value+1)}/>
    </div>
  </section>;
}
