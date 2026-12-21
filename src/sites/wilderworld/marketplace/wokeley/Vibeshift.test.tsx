import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import WokeleyPage from '@/app/wokeley/page';
import { MarketplaceHome } from '../Marketplace';
import WilderShoppingNav from '../WilderShoppingNav';
import { isRetiredDrop } from '../drop-products';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/wokeley',
  notFound: () => { throw new Error('not found'); },
}));

vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button type="button" onClick={() => onPaid('delivered')}>mock-deliver</button>
    </div>,
}));

// VIBESHIFT (001) is a retired drop: sold out, trade only, with its final minted
// supply read from chain (remaining 0 plus the final minted count).
const retired = (finalMinted = 81) => ({ ok: true, json: async () => ({ total: 100, remaining: 0, finalMinted }) });
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DUSTWALK_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DRIFTER_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_MARROW_PREVIEW', '0');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(retired()));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('WOKELEY private review (retired)', () => {
  it('changes only the discovery slot, keeping the navigation and original grid photos', async () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '0');
    expect(WokeleyPage).toThrow('not found');
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { container, rerender } = render(<MarketplaceHome/>);
    expect(screen.getByRole('heading', {name: /shop the simulation/i})).toBeInTheDocument();
    expect(container.querySelector('video[src*="wokeley"], img[src*="wokeley"]')).toBeNull();
    const snapshots = () => Array.from(container.querySelectorAll('#all-products article'))
      .map(el => [el.getAttribute('aria-label'), el.querySelector('img')?.getAttribute('src')]);
    const before = snapshots();
    expect(before).toHaveLength(24);
    const header = container.querySelector('header');
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    rerender(<MarketplaceHome/>);
    expect(container.querySelector('header')).toBe(header);
    expect(play).toHaveBeenCalled();
    expect(snapshots()).toEqual(before);
    expect(screen.getByRole('link', {name:'Collect'})).toHaveAttribute('href', '/wokeley');
    expect(isRetiredDrop('MAT-EYWR_016-sand')).toBe(true);
    // Retired: the featured edition reads sold out against its final minted supply.
    expect(await screen.findByLabelText('0 remaining out of an edition of 81')).toBeInTheDocument();
    expect(screen.queryByText(/shop the simulation/i)).toBeNull();
  });

  it('shows the edition sold out at its final minted supply, price, and editorials', async () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    const { container } = render(<><WilderShoppingNav/><WokeleyPage/></>);
    expect(container.querySelectorAll('header')).toHaveLength(1);
    const info = within(screen.getByLabelText('Product information'));
    expect(await info.findByLabelText('Edition availability')).toHaveTextContent(/Edition.*81.*Remaining.*0/);
    expect(info.getByRole('heading', {name:'VIBESHIFT'})).toBeInTheDocument();
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(info.getByText(/Originally developed for Wiami’s underground runners/)).toBeInTheDocument();
    expect(info.getByText('One cosmetic digital eyewear design for inside Wilder World.')).toBeInTheDocument();
    // Sold out and trade only: the buy is disabled and no checkout opens.
    expect(info.getByRole('button', {name:'Sold out'})).toBeDisabled();
    expect(screen.queryByRole('dialog', {name:'Buy VIBESHIFT'})).toBeNull();
    expect(container.querySelectorAll('[data-editorial]')).toHaveLength(2);
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    fireEvent.click(screen.getByLabelText('Save on this device'));
    expect(screen.getByLabelText('Remove from saved')).toHaveAttribute('aria-pressed', 'true');
  });

  it('retains the original product image while a new angle loads', () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    const { container } = render(<WokeleyPage/>);
    const spin = screen.getByRole('slider', {name:'Rotate goggles'});
    const photo = container.querySelector('[data-subject]');
    expect(spin).toHaveAttribute('aria-valuenow', '325');
    fireEvent.keyDown(spin, { key:'ArrowRight' });
    expect(photo?.getAttribute('src')).toMatch(/\/clothing\/wokeley\/spin\/0000\.webp$/);
  });
});
