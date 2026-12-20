import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import WokeleyPage from '@/app/wokeley/page';
import { MarketplaceHome } from '../Marketplace';
import WilderShoppingNav from '../WilderShoppingNav';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/wokeley',
  notFound: () => { throw new Error('not found'); },
}));

// The Buy button now opens the store's real BagCheckout. Stub it so this review
// test exercises the wiring (line + price handed to checkout) without pulling in
// auth/Stripe; BagCheckout has its own tests.
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button type="button" onClick={() => onPaid('delivered')}>mock-deliver</button>
      <button type="button" onClick={() => onPaid('refunded')}>mock-refund</button>
    </div>,
}));

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DUSTWALK_PREVIEW', '0'); vi.stubEnv('NEXT_PUBLIC_DRIFTER_PREVIEW', '0'); vi.stubEnv('NEXT_PUBLIC_MARROW_PREVIEW', '0'); });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('WOKELEY private review', () => {
  it('changes only the discovery slot, keeping the navigation and original grid photos', () => {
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
    // Availability loads live (cap minus minted); before the fetch resolves it shows the full edition.
    expect(screen.getByLabelText('100 remaining out of an edition of 100')).toBeInTheDocument();
    expect(screen.queryByText(/shop the simulation/i)).toBeNull();
  });

  it('shows the edition inventory and price, and opens real checkout from Buy', () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    const { container } = render(<><WilderShoppingNav/><WokeleyPage/></>);
    expect(container.querySelectorAll('header')).toHaveLength(1);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/Edition.*100.*Remaining.*100/);
    expect(info.getByRole('heading', {name:'VIBESHIFT'})).toBeInTheDocument();
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(info.queryByText('Edition details')).toBeNull();
    expect(info.getByText(/Originally developed for Wiami’s underground runners/)).toBeInTheDocument();
    expect(info.getByText('One cosmetic digital eyewear design for inside Wilder World.')).toBeInTheDocument();
    // Buy opens the real checkout with the single Sand edition line at $9.
    fireEvent.click(info.getByRole('button', {name:'Buy'}));
    const checkout = screen.getByRole('dialog', {name:'Buy VIBESHIFT'});
    const bag = within(checkout).getByTestId('bag-checkout');
    expect(bag).toHaveAttribute('data-total', '900');
    expect(JSON.parse(bag.getAttribute('data-lines') ?? '[]')).toEqual([{ productId: 'EYWR_016', variantId: 'MAT-EYWR_016-sand', quantity: 1 }]);
    expect(container.querySelector('#drop-availability')).not.toHaveAttribute('open');
    expect(container.querySelectorAll('[data-editorial]')).toHaveLength(2);
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    fireEvent.click(screen.getByLabelText('Save on this device'));
    expect(screen.getByLabelText('Remove from saved')).toHaveAttribute('aria-pressed', 'true');
  });

  it('reflects the real delivery outcome and never claims ownership on a refund', () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    render(<WokeleyPage/>);
    fireEvent.click(within(screen.getByLabelText('Product information')).getByRole('button', {name:'Buy'}));
    fireEvent.click(screen.getByRole('button', {name:'mock-refund'}));
    const done = within(screen.getByRole('dialog', {name:'Buy VIBESHIFT'}));
    expect(done.getByRole('heading', {name: /refunded/i})).toBeInTheDocument();
    expect(done.queryByText(/in-game inventory/i)).toBeNull();
    expect(done.queryByText(/you own/i)).toBeNull();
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
