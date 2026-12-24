import {act,cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import ProductMarketPanel from './ProductMarketPanel';
import {WILD_CURRENCY} from './live-market';
import {marketTargetKey,type MarketReadAdapter,type TradingContext} from './market-data';
import {buyListing,cancelListing,listItem} from '@/features/marketplace/client';
import {UnconfirmedTradeError} from '@/features/marketplace/trade-error';

vi.mock('@/features/marketplace/client',()=>({buyListing:vi.fn(async()=>'0xhash'),cancelListing:vi.fn(async()=>'0xhash'),listItem:vi.fn(async()=>({transactionHash:'0xhash',listingId:'9'}))}));

const MARKET='0x0a11948377b4e386d18b6d092b7e5eca7b2b0e85';
const viewer='0x'+'11'.repeat(20), seller='0x'+'22'.repeat(20);
const identity={chainId:9369,contract:'0x'+'33'.repeat(20),editionGroup:'0x'+'ab'.repeat(32)};
const wild=(whole:number)=>(BigInt(whole)*BigInt(10)**BigInt(18)).toString();
const LEGACY='0x0bc542bd66170575a0970e0a27d10946e3f9f41c';
type Ask={listingId:number;maker?:string;price:number;market?:string;unfillable?:boolean};
function liveAdapter(asks:Ask[]):MarketReadAdapter {
  return {id:'test',read:vi.fn(async target=>{
    const at=new Date().toISOString(), before=new Date(Date.now()-60_000).toISOString(), later=new Date(Date.now()+86_400_000).toISOString();
    return {target,status:'live' as const,provider:'test',asOf:at,currency:WILD_CURRENCY,historyWindow:null,message:'',trades:[],
      orders:asks.map(ask=>({id:`9369-${ask.market??MARKET}-${ask.listingId}`,targetKey:marketTargetKey(target),side:'ask' as const,price:{amount:wild(ask.price),currency:WILD_CURRENCY},maker:ask.maker??seller,createdAt:before,checkedAt:at,expiresAt:later,status:'active' as const,provider:'test',unfillable:ask.unfillable}))};
  })};
}
const buyer:TradingContext={wallet:viewer,ownership:'not_owned',usage:'unlocked'};
const owner:TradingContext={wallet:viewer,ownership:'verified',usage:'unlocked'};
async function show(adapter:MarketReadAdapter|undefined,context?:TradingContext,listableTokenId?:string) {
  await act(async()=>{render(<ProductMarketPanel productId="item" variantId="silver" variantName="Silver" previewPriceCents={1200} identity={identity} adapter={adapter} tradingContext={context} listableTokenId={listableTokenId}/>);});
}

beforeEach(()=>{vi.clearAllMocks();});
afterEach(()=>{cleanup();vi.useRealTimers();});

describe('product market panel',()=>{
  it('never shows sample data, bids, USD payment or empty history sections',async()=>{
    await show(undefined);
    expect(screen.getByRole('status').textContent).toMatch(/not connected/);
    expect(screen.queryByText(/sample|demo/i)).toBeNull();
    expect(screen.queryByText(/bid/i)).toBeNull();
    expect(screen.queryByRole('button',{name:'USD'})).toBeNull();
    expect(screen.queryByText(/price history|trade history|last sale|volume|all versions/i)).toBeNull();
    expect(screen.getByRole('button',{name:'Buy now'})).toBeDisabled();
  });

  it('buys the lowest ask by its on-chain listing id',async()=>{
    await show(liveAdapter([{listingId:7,price:30},{listingId:12,price:20}]),buyer);
    const controls=within(screen.getByRole('complementary',{name:'Buy or list this item'}));
    expect(controls.getByText('20 WILD')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    await waitFor(()=>expect(screen.getByText('Purchase complete')).toBeTruthy());
    expect(buyListing).toHaveBeenCalledExactlyOnceWith('12',MARKET);
  });

  it('does not offer a purchase to a signed-out viewer or of the viewer\'s own listing',async()=>{
    await show(liveAdapter([{listingId:7,price:30}]));
    expect(screen.getByRole('button',{name:'Buy now'})).toBeDisabled();
    expect(screen.getByText('Connect and verify your wallet.')).toBeTruthy();
    cleanup();
    await show(liveAdapter([{listingId:7,price:30,maker:viewer}]),owner,'5');
    expect(screen.getByRole('button',{name:'Buy now'})).toBeDisabled();
  });

  it('lists only after a review, at exactly the reviewed WILD price',async()=>{
    await show(liveAdapter([]),owner,'935');
    fireEvent.click(screen.getByRole('tab',{name:'List'}));
    expect(screen.queryByRole('button',{name:'List now'})).toBeNull();
    fireEvent.change(screen.getByLabelText(/Your asking price/),{target:{value:'100.5'}});
    fireEvent.click(screen.getByRole('button',{name:'Review listing'}));
    const review=within(screen.getByLabelText('Listing review'));
    expect(review.getByText('Seller marketplace fee · 1%')).toBeTruthy();
    expect(review.getByText('1.005 WILD')).toBeTruthy();
    expect(review.getByText('99.495 WILD')).toBeTruthy();
    // Editing after a review withdraws it, so a changed price must be reviewed again.
    fireEvent.change(screen.getByLabelText(/Your asking price/),{target:{value:'200'}});
    expect(screen.queryByRole('button',{name:'List now'})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'Review listing'}));
    fireEvent.click(screen.getByRole('button',{name:'List now'}));
    await waitFor(()=>expect(screen.getByText('Your item is listed')).toBeTruthy());
    expect(listItem).toHaveBeenCalledExactlyOnceWith({nftContract:identity.contract,tokenId:'935',amount:'1',price:wild(200)});
  });

  it('never offers the item it just listed again, and re-reads ownership',async()=>{
    vi.useFakeTimers();
    const stale=vi.fn(), adapter=liveAdapter([]);
    const panel=(token:string|null,variant='silver')=><ProductMarketPanel productId="item" variantId={variant} variantName="Silver" identity={identity} adapter={adapter} tradingContext={owner} listableTokenId={token} onContextStale={stale}/>;
    let view!:ReturnType<typeof render>;
    await act(async()=>{view=render(panel('935'));});
    fireEvent.click(screen.getByRole('tab',{name:'List'}));
    fireEvent.change(screen.getByLabelText(/Your asking price/),{target:{value:'200'}});
    fireEvent.click(screen.getByRole('button',{name:'Review listing'}));
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'List now'}));});
    expect(screen.getByText('Your item is listed')).toBeTruthy();
    // The indexer still reports token 935 as free, also after leaving this colour and returning.
    expect(screen.getByRole('button',{name:'Review listing'})).toBeDisabled();
    expect(screen.getByText(/already listed this item/)).toBeTruthy();
    await act(async()=>{view.rerender(panel(null,'gold'));});
    await act(async()=>{view.rerender(panel('935'));});
    fireEvent.click(screen.getByRole('tab',{name:'List'}));
    expect(screen.getByRole('button',{name:'Review listing'})).toBeDisabled();
    await act(async()=>{await vi.advanceTimersByTimeAsync(26_000);});
    expect(stale).toHaveBeenCalledTimes(3);
    // A second copy of the same item is a different token and can be listed.
    await act(async()=>{view.rerender(panel('936'));});
    expect(screen.getByRole('button',{name:'Review listing'})).toBeEnabled();
  });

  it('rejects an invalid price and blocks listing an equipped item',async()=>{
    await show(liveAdapter([]),owner,'935');
    fireEvent.click(screen.getByRole('tab',{name:'List'}));
    fireEvent.change(screen.getByLabelText(/Your asking price/),{target:{value:'0'}});
    fireEvent.click(screen.getByRole('button',{name:'Review listing'}));
    expect(screen.getByRole('alert').textContent).toMatch(/greater than zero/);
    cleanup();
    await show(liveAdapter([]),{...owner,usage:'equipped'});
    fireEvent.click(screen.getByRole('tab',{name:'List'}));
    expect(screen.getByRole('button',{name:'Review listing'})).toBeDisabled();
  });

  it('cancels only the viewer\'s own listing',async()=>{
    await show(liveAdapter([{listingId:7,price:30},{listingId:12,price:40,maker:viewer}]),owner,'935');
    fireEvent.click(screen.getByRole('button',{name:/Cancel your listing/}));
    await waitFor(()=>expect(screen.getByText('Listing cancelled')).toBeTruthy());
    expect(cancelListing).toHaveBeenCalledExactlyOnceWith('12',MARKET);
    cleanup();
    await show(liveAdapter([{listingId:7,price:30}]),buyer);
    expect(screen.queryByRole('button',{name:/Cancel your listing/})).toBeNull();
  });

  it('never buys a previous-marketplace listing, even at a lower price',async()=>{
    await show(liveAdapter([{listingId:12,price:5,market:LEGACY},{listingId:12,price:40}]),buyer);
    expect(screen.getByText('5 WILD')).toBeTruthy();
    expect(screen.getByText(/not for sale here/)).toBeTruthy();
    expect(within(screen.getByRole('complementary')).getByText('40 WILD')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    await waitFor(()=>expect(buyListing).toHaveBeenCalledExactlyOnceWith('12',MARKET));
    cleanup();
    await show(liveAdapter([{listingId:12,price:5,market:LEGACY}]),buyer);
    expect(screen.getByRole('button',{name:'Buy now'})).toBeDisabled();
  });

  it('skips a cheaper listing that can no longer be bought, but its seller can cancel it',async()=>{
    const asks=[{listingId:1,price:5,unfillable:true},{listingId:2,price:40}];
    await show(liveAdapter(asks),buyer);
    expect(screen.getByText('Not available right now')).toBeTruthy();
    expect(within(screen.getByRole('complementary')).getByText('40 WILD')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    await waitFor(()=>expect(buyListing).toHaveBeenCalledExactlyOnceWith('2',MARKET));
    cleanup();
    await show(liveAdapter([{...asks[0],maker:viewer}]),buyer);
    expect(screen.getByRole('button',{name:'Buy now'})).toBeDisabled();
    expect(screen.getByRole('button',{name:'Cancel your listing · 5 WILD'})).toBeTruthy();
  });

  it('tells the buyer what is happening, then what they got and paid',async()=>{
    let settle=(_hash:string)=>{};
    vi.mocked(buyListing).mockImplementationOnce(()=>new Promise(resolve=>{settle=resolve;}));
    await show(liveAdapter([{listingId:12,price:20}]),buyer);
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    expect(screen.getByText('Buying…')).toBeTruthy();
    expect(screen.queryByRole('button',{name:'Dismiss message'})).toBeNull();
    await act(async()=>settle('0xhash'));
    expect(screen.queryByText('Buying…')).toBeNull();
    expect(screen.getByText('The item is now in your wallet. You paid 20 WILD.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Dismiss message'}));
    expect(screen.queryByText('Purchase complete')).toBeNull();
  });

  it('closes a success by itself, but keeps a problem until it is dismissed',async()=>{
    vi.useFakeTimers();
    await show(liveAdapter([{listingId:12,price:20}]),buyer);
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Buy now'}));});
    expect(screen.getByText('Purchase complete')).toBeTruthy();
    await act(async()=>{await vi.advanceTimersByTimeAsync(13_000);});
    expect(screen.queryByText('Purchase complete')).toBeNull();
    vi.mocked(buyListing).mockRejectedValueOnce(new Error('Already sold.'));
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Buy now'}));});
    await act(async()=>{await vi.advanceTimersByTimeAsync(20_000);});
    expect(screen.getByRole('alert').textContent).toMatch(/Purchase not completed.*Already sold/);
  });

  it('does not call a purchase failed when its result is unknown',async()=>{
    vi.mocked(buyListing).mockRejectedValueOnce(new UnconfirmedTradeError());
    await show(liveAdapter([{listingId:12,price:20}]),buyer);
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    await waitFor(()=>expect(screen.getByRole('alert').textContent).toMatch(/not confirmed yet.*may still have gone through/));
    expect(screen.queryByText('Purchase not completed')).toBeNull();
  });

  it('says why Buy is unavailable when nothing is for sale',async()=>{
    await show(liveAdapter([]),buyer);
    expect(screen.getByText('Nothing for sale right now. Check back later.')).toBeTruthy();
  });

  it('cancels each own listing on the marketplace it lives on',async()=>{
    await show(liveAdapter([{listingId:12,price:5,market:LEGACY,maker:viewer},{listingId:12,price:40,maker:viewer}]),buyer);
    fireEvent.click(screen.getByRole('button',{name:/5 WILD · Previous marketplace/}));
    await waitFor(()=>expect(screen.getByText('Listing cancelled')).toBeTruthy());
    expect(cancelListing).toHaveBeenCalledExactlyOnceWith('12',LEGACY);
    fireEvent.click(screen.getByRole('button',{name:'Cancel your listing · 40 WILD'}));
    await waitFor(()=>expect(cancelListing).toHaveBeenLastCalledWith('12',MARKET));
  });

  it('shows why a trade failed',async()=>{
    vi.mocked(buyListing).mockRejectedValueOnce(new Error("You don't have enough WILD to buy this item."));
    await show(liveAdapter([{listingId:7,price:30}]),buyer);
    fireEvent.click(screen.getByRole('button',{name:'Buy now'}));
    await waitFor(()=>expect(screen.getByRole('alert').textContent).toMatch(/enough WILD/));
  });

  it('keeps a live ask available while the page stays open',async()=>{
    vi.useFakeTimers();
    await show(liveAdapter([{listingId:7,price:30}]),buyer);
    for(let step=0;step<10;step++) await act(async()=>{await vi.advanceTimersByTimeAsync(20_000);});
    expect(screen.getAllByText('30 WILD').length).toBeGreaterThan(0);
    expect(screen.getByRole('button',{name:'Buy now'})).toBeEnabled();
  });

  it('removes a stale ask at its freshness deadline without user interaction',async()=>{
    vi.useFakeTimers();
    let reads=0;
    const live=liveAdapter([{listingId:7,price:30}]);
    // Only the first read succeeds, so nothing renews the ask.
    const adapter:MarketReadAdapter={id:'once',read:(target,signal)=>reads++?new Promise(()=>{}):live.read(target,signal)};
    await show(adapter,buyer);
    expect(screen.getAllByText('30 WILD').length).toBeGreaterThan(0);
    await act(async()=>{vi.advanceTimersByTime(60_002);});
    expect(screen.queryByText('30 WILD')).toBeNull();
    expect(screen.getByText('No current asks')).toBeTruthy();
  });
});
