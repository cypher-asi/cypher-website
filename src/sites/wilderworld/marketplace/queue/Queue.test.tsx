import { act,fireEvent,render,screen,within } from '@testing-library/react';
import { afterEach,beforeEach,describe,expect,it,vi } from 'vitest';
import QueueDeck from './QueueDeck';
import QueueProduct from './QueueProduct';
import QueueHomepage,{QueueHero} from './QueueHomepage';
import WilderShoppingNav from '../WilderShoppingNav';
import { queuedDrops,dropHref,dropHomeHref,findQueuedDrop,previewHomeForPath } from './queue';
import { resolvePathCompany } from '@/lib/companies/resolve';
import DeckPage from '@/app/drop-queue/page';
import ProductPage from '@/app/drop-queue/[slug]/page';
import HomePage from '@/app/drop-queue/[slug]/home/page';
const navigation=vi.hoisted(()=>({push:vi.fn(),path:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:navigation.push}),usePathname:navigation.path,notFound:()=>{throw new Error('NEXT_NOT_FOUND');}}));
vi.mock('../StoreAccountLink',()=>({default:()=> <a href="/store/account">Account</a>}));
beforeEach(()=>{navigation.path.mockReturnValue('/drop-queue');navigation.push.mockClear();vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({filmReady:false,editorialsReady:false})}));});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
describe('daily-drop production queue',()=>{
  it('provides one correctly named card and route for every tracker asset',async()=>{
    render(<QueueDeck/>);
    await act(async()=>{});
    expect(screen.getAllByRole('article')).toHaveLength(21);
    expect(new Set(queuedDrops.map(d=>d.assetId)).size).toBe(21);
    expect(new Set(queuedDrops.map(d=>d.slug)).size).toBe(21);
    for(const drop of queuedDrops){
      expect(screen.getByRole('link',{name:'Review '+drop.brand+' '+drop.name})).toHaveAttribute('href',dropHomeHref(drop));
      expect(screen.getByRole('link',{name:'Homepage — '+drop.brand+' '+drop.name})).toHaveAttribute('href',dropHomeHref(drop));
      expect(screen.getByRole('link',{name:'Product page — '+drop.brand+' '+drop.name})).toHaveAttribute('href',dropHref(drop));
      expect(findQueuedDrop(drop.drop)).toBe(drop);
    }
    expect(resolvePathCompany('/drop-queue/dustwalk')).toBe('wilderworld');
    expect(screen.getAllByText('MP4 pending render')).toHaveLength(21);
  });
  it('opens on the matching left-facing frame and keeps an unregistered edition unavailable',()=>{
    const drop=queuedDrops.find(d=>d.name==='DUSTWALK')!;const {container}=render(<QueueProduct drop={drop}/>);
    expect(screen.getByRole('slider',{name:'Rotate boots'})).toHaveAttribute('aria-valuenow','35');
    expect(container.querySelector('[data-subject]')).toHaveAttribute('src','/drops/queue/004/spin/0014.webp');
    const info=within(screen.getByLabelText('Product information'));expect(info.getByRole('heading',{name:'DUSTWALK'})).toBeVisible();
    expect(info.getByRole('button',{name:'Coming soon'})).toBeDisabled();expect(info.getByText('$9')).toBeVisible();
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/Edition.*100.*Remaining.*—/);
    expect(screen.queryByRole('dialog',{name:/Buy/})).toBeNull();
    expect(screen.getByRole('link',{name:'Store'})).toHaveAttribute('href',dropHomeHref(drop));
    expect(container.textContent).not.toMatch(/next in queue|drop queue|drop previews/i);
  });
  it('features just the selected drop and pairs its hero and first catalog card with its product',async()=>{
    const drop=queuedDrops.find(d=>d.name==='DUSTSIGNAL')!;
    const {container}=render(<QueueHomepage drop={drop}/>);
    await act(async()=>{});
    expect(screen.getByRole('heading',{level:1})).toHaveAccessibleName('ROAM DUSTSIGNAL');
    expect(screen.getByRole('link',{name:'Collect'})).toHaveAttribute('href',dropHref(drop));
    expect(screen.getByRole('link',{name:'Explore '+drop.brand+' '+drop.name})).toHaveAttribute('href',dropHref(drop));
    const catalog=screen.getByRole('region',{name:'Make it yours'});
    expect(within(catalog).getAllByRole('article')[0]).toHaveAttribute('aria-label',drop.name);
    expect(within(catalog).getByRole('link',{name:'View '+drop.brand+' '+drop.name})).toHaveAttribute('href',dropHref(drop));
    expect(container.textContent).not.toMatch(/next in queue|drop queue|drop previews|December|January/i);
    const previewLinks=[...container.querySelectorAll('a[href^="/drop-queue"]')];
    expect(previewLinks.length).toBeGreaterThan(2);
    expect(previewLinks.every(link=>link.getAttribute('href')===dropHref(drop))).toBe(true);
  });
  it('uses the matching homepage for preview logo clicks while retaining the live homepage default',()=>{
    vi.stubEnv('NEXT_PUBLIC_DROP_QUEUE_PREVIEW','1');vi.useFakeTimers();
    const drop=queuedDrops[0];navigation.path.mockReturnValue(dropHref(drop));
    const {rerender}=render(<WilderShoppingNav/>);
    const logo=screen.getByRole('link',{name:'Wilder World home'});
    expect(logo).toHaveAttribute('href',dropHomeHref(drop));
    fireEvent.click(logo);act(()=>vi.advanceTimersByTime(140));
    expect(navigation.push).toHaveBeenCalledWith(dropHomeHref(drop));
    vi.stubEnv('NEXT_PUBLIC_DROP_QUEUE_PREVIEW','0');rerender(<WilderShoppingNav/>);
    expect(screen.getByRole('link',{name:'Wilder World home'})).toHaveAttribute('href','/');
  });
  it('resolves homepage pairing only for known preview routes',()=>{
    for(const drop of queuedDrops){
      expect(previewHomeForPath(dropHref(drop))).toBe(dropHomeHref(drop));
      expect(previewHomeForPath(dropHomeHref(drop))).toBe(dropHomeHref(drop));
    }
    for(const path of ['/','/store','/drop-queue','/drop-queue/unknown','/drop-queue/drifter/other'])expect(previewHomeForPath(path)).toBe('/');
  });
  it('keeps all review pages inaccessible with previews disabled, and rejects unknown drops',async()=>{
    const params=Promise.resolve({slug:queuedDrops[0].slug});
    vi.stubEnv('NEXT_PUBLIC_DROP_QUEUE_PREVIEW','0');
    expect(()=>DeckPage()).toThrow('NEXT_NOT_FOUND');
    await expect(ProductPage({params})).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(HomePage({params})).rejects.toThrow('NEXT_NOT_FOUND');
    vi.stubEnv('NEXT_PUBLIC_DROP_QUEUE_PREVIEW','1');
    await expect(ProductPage({params:Promise.resolve({slug:'missing'})})).rejects.toThrow('NEXT_NOT_FOUND');
    await expect(HomePage({params:Promise.resolve({slug:'missing'})})).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('cinematic availability while renders finish',()=>{
  beforeEach(()=>{
    vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
    vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
  });
  it('shows a finished desktop film without waiting for the portrait render',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({wideReady:true,tallReady:false,filmReady:false})}));
    const {container}=render(<QueueHero drop={queuedDrops[0]}/>);await act(async()=>{});
    expect(container.querySelector('video source[src="/drops/queue/003/wide.mp4"]')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/rendering|pending render|queue/i);
  });
  it('keeps the phone still until its portrait film is ready, then updates without a reload',async()=>{
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia',vi.fn((query:string)=>({matches:query.includes('max-aspect-ratio'),addEventListener:vi.fn(),removeEventListener:vi.fn()})));
    let tallReady=false;
    vi.stubGlobal('fetch',vi.fn().mockImplementation(async()=>({ok:true,json:async()=>({wideReady:true,tallReady,filmReady:tallReady})})));
    const {container}=render(<QueueHero drop={queuedDrops[0]}/>);await act(async()=>{});
    expect(container.querySelector('video')).toBeNull();
    tallReady=true;await act(async()=>{vi.advanceTimersByTime(30000);});
    expect(container.querySelector('video source[src="/drops/queue/003/tall.mp4"]')).toBeInTheDocument();
  });
  it('does not carry a previous product film into a drop whose render is pending',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockImplementation(async(url:string)=>({ok:true,json:async()=>({filmReady:url.includes('/003/')})})));
    const {container,rerender}=render(<QueueHero drop={queuedDrops[0]}/>);await act(async()=>{});
    expect(container.querySelector('video')).toBeInTheDocument();
    rerender(<QueueHero drop={queuedDrops[1]}/>);await act(async()=>{});
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('img[src="/drops/queue/004/spin/0014.webp"]')).toBeInTheDocument();
  });
});
