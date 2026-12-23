'use client';

import {useEffect, useId, useMemo, useState} from 'react';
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
};
/** Re-read a live book well inside MAX_QUOTE_AGE_MS, after which its asks are dropped as stale. */
const BOOK_REFRESH_MS = 30_000;
const unknownContext:TradingContext = {ownership:'unknown',usage:'unknown'};
const dateLabel = (iso:string) => new Date(iso).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const shortAddress = (address:string) => `${address.slice(0,6)}…${address.slice(-4)}`;
/** The on-chain listingId is the last segment of the indexer id `{chainId}-{marketplace}-{listingId}`. */
const onChainListingId = (orderId?:string) => orderId?.split('-').pop() ?? null;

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

function TradeControls({target,snapshot,context,variantName,previewPriceCents,now,listableTokenId,onTraded}:{target:MarketTarget;snapshot:MarketSnapshot;context:TradingContext;variantName:string;previewPriceCents?:number|null;now:number;listableTokenId?:string|null;onTraded?:()=>void}) {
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
  const stats = marketStats(snapshot,now);
  const identity = target.identity;
  const gate = actionEligibility(side,snapshot,context,now);
  // Buying accepts the lowest ask.
  const buyListingId = onChainListingId(stats.asks[0]?.id);
  // The viewer's own live ask for this edition (matched by wallet), so they can cancel it.
  const wallet = context.wallet?.toLowerCase();
  const myListingId = wallet ? onChainListingId(stats.asks.find(ask=>ask.maker.toLowerCase()===wallet)?.id) : null;
  const canList = gate.canPrepare&&Boolean(identity&&listableTokenId);

  async function runTrade(action:()=>Promise<unknown>,success:string,fallback:string) {
    if (submitting) return;
    setSubmitting(true); setSubmitError(''); setSettled(null);
    try { await action(); setSettled(success); setAmount(''); setPrice(null); onTraded?.(); }
    catch (err) { setSubmitError(err instanceof Error ? err.message : fallback); }
    finally { setSubmitting(false); }
  }
  function handleBuy() {
    if (!buyListingId) return;
    void runTrade(()=>buyListing(buyListingId),'Purchase settled.','The purchase could not be completed.');
  }
  function handleList() {
    if (!identity || !listableTokenId || !price) return;
    void runTrade(()=>listItem({nftContract:identity.contract,tokenId:listableTokenId,amount:'1',price:price.amount}),'Listing created.','The listing could not be created.');
  }
  function handleCancel() {
    if (!myListingId) return;
    void runTrade(()=>cancelListing(myListingId),'Listing cancelled.','The listing could not be cancelled.');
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
        ?<button type="button" className={styles.tradeAction} disabled={submitting||!gate.canPrepare||!buyListingId} onClick={handleBuy}>{submitting?'Confirming…':'Buy now'}<ArrowUpRight size={16}/></button>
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
      {myListingId&&<button type="button" className={styles.draftAction} disabled={submitting} onClick={handleCancel}>{submitting?'Confirming…':'Cancel your listing'}<ArrowUpRight size={16}/></button>}
      <p className={styles.actionNote}>1% seller marketplace fee · No buyer marketplace fee.</p>
      {gate.reasons.length>0&&<details className={styles.requirements}><summary>Before you can trade</summary><ul>{gate.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></details>}
      {typeof previewPriceCents==='number'&&Number.isSafeInteger(previewPriceCents)&&previewPriceCents>=0&&<p className={styles.referencePrice}>Store price <strong>{formatMoney({amount:String(previewPriceCents),currency:USD})}</strong><span>Separate from resale asks.</span></p>}
    </div>
  </aside>;
}

export default function ProductMarketPanel({productId,variantId,variantName,previewPriceCents,identity,adapter=unconfiguredMarketAdapter,tradingContext=unknownContext,listableTokenId=null}:ProductMarketPanelProps) {
  const identityKey = identity ? JSON.stringify(identity) : '';
  const target = useMemo<MarketTarget>(()=>({productId,variantId,...(identity?{identity}:{} )}),[productId,variantId,identityKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = marketTargetKey(target);
  const [snapshot,setSnapshot] = useState<MarketSnapshot>(()=>emptyMarket(target));
  const [loading,setLoading] = useState(false);
  const [now,setNow] = useState(()=>Date.now());
  const [refreshNonce,setRefreshNonce] = useState(0);
  const [tradeTick,setTradeTick] = useState(0);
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
  // After a trade, re-read the book a few times over ~25s. The order-book indexer only
  // reflects the Listed/Sold/Cancelled event after finality (several blocks), so a single
  // immediate refetch would miss it; this reconciles the panel without a page reload.
  useEffect(()=>{
    if(!tradeTick)return;
    const timers=[5000,12000,25000].map(ms=>setTimeout(()=>setRefreshNonce(value=>value+1),ms));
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
        {asks.length?asks.slice(0,5).map(order=><div key={order.id} className={styles.bookRow}><span title={order.maker}>{shortAddress(order.maker)}</span><strong>{formatMoney(order.price)}</strong></div>):<p className={styles.bookEmpty}>{current.status==='live'?'No current asks':'Awaiting live market data'}</p>}
      </div>
      <TradeControls key={key} target={target} snapshot={current} context={tradingContext} variantName={variantName} previewPriceCents={previewPriceCents} now={now} listableTokenId={listableTokenId} onTraded={()=>setTradeTick(value=>value+1)}/>
    </div>
  </section>;
}
