import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import MarketOverview, {summarizeDemoMarkets, uniqueMarketVariants} from './MarketOverview';
import {createDemoMarket} from './demo-market';
import {USD} from './market-data';

const epoch=Date.parse('2026-11-08T12:00:00Z');
const variants=[{id:'silver',name:'Silver',previewPriceCents:1200},{id:'gold',name:'Gold',previewPriceCents:2400}];
afterEach(()=>{cleanup();vi.useRealTimers();});

describe('all-version demo market summary',()=>{
  it('totals exact sample sales within one 30-day window, never averages prices into a chart',()=>{
    const markets=variants.map(variant=>createDemoMarket({productId:'item',variantId:variant.id},variant.previewPriceCents,epoch));
    const summary=summarizeDemoMarkets(markets,epoch)!;
    const sales=markets.flatMap(market=>market.sales).filter(sale=>Date.parse(sale.timestamp)>=epoch-30*86_400_000&&Date.parse(sale.timestamp)<=epoch);
    expect(summary.volume.amount).toBe(sales.reduce((total,sale)=>total+BigInt(sale.price.amount)*BigInt(sale.quantity),BigInt(0)).toString());
    expect(summary.salesCount).toBe(sales.length);
    expect(summary.unitsSold).toBe(sales.reduce((total,sale)=>total+sale.quantity,0));
    expect(summary.minimumAsk.amount).toBe(markets.map(market=>market.lowestAsk.amount).sort((a,b)=>Number(BigInt(a)-BigInt(b)))[0]);
    expect(summary.maximumAsk.amount).toBe(markets.map(market=>market.lowestAsk.amount).sort((a,b)=>Number(BigInt(b)-BigInt(a)))[0]);
    render(<MarketOverview productId="item" variants={variants} selectedVariantId="silver" demo demoEpoch={epoch}/>);
    expect(screen.getByText(/Sample data · Combined activity/)).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.queryByRole('img',{name:/price chart/i})).toBeNull();
    expect(screen.getByText(/Price histories stay separate/)).toBeTruthy();
  });
  it('rejects mixed currencies and repeated target markets instead of inflating totals',()=>{
    const a=createDemoMarket({productId:'item',variantId:'silver'},1200,epoch);
    const b=createDemoMarket({productId:'item',variantId:'gold'},2400,epoch);
    expect(()=>summarizeDemoMarkets([a,a],epoch)).toThrow(/distinct demo/);
    expect(()=>summarizeDemoMarkets([a,{...b,volume:{...b.volume,currency:{...USD,symbol:'EUR'}}}],epoch)).toThrow(/currencies/);
    expect(()=>summarizeDemoMarkets([a,{...b,sales:[{...b.sales[0],price:{...b.sales[0].price,currency:{...USD,symbol:'EUR'}}}]}],epoch)).toThrow(/currencies/);
    expect(uniqueMarketVariants([...variants,variants[0],{id:' ',name:'Bad'}])).toEqual(variants);
    expect(summarizeDemoMarkets([],epoch)).toBeNull();
  });
  it('keeps connected overview quantities blank until per-version feeds are verified',()=>{
    render(<MarketOverview productId="item" variants={variants} selectedVariantId="silver" demo={false} demoEpoch={epoch}/>);
    expect(screen.getByText('All-version market data is not connected yet.')).toBeTruthy();
    expect(screen.queryByText('Combined volume · 30 days')).toBeNull();
    expect(screen.queryByText(/Sample data · Combined activity/)).toBeNull();
    expect(screen.getAllByText('—')).toHaveLength(6);
  });
});
