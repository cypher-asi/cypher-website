import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WokeleyPage from '@/app/wokeley/page';
import { MarketplaceHome } from '../Marketplace';
import WilderShoppingNav from '../WilderShoppingNav';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/wokeley',
  notFound: () => { throw new Error('not found'); },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('WOKELEY private review', () => {
  it('changes only the discovery slot, keeping the navigation and original grid photos', () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '');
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
    expect(screen.getByLabelText('24 remaining out of an edition of 100')).toBeInTheDocument();
    expect(screen.queryByText(/shop the simulation/i)).toBeNull();
  });

  it('keeps preview inventory in the Buy column and does not initiate checkout', () => {
    vi.stubEnv('NEXT_PUBLIC_WOKELEY_PREVIEW', '1');
    const { container } = render(<><WilderShoppingNav/><WokeleyPage/></>);
    expect(container.querySelectorAll('header')).toHaveLength(1);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/100.*24/);
    expect(info.getByRole('heading', {name:'VIBESHIFT'})).toBeInTheDocument();
    expect(info.queryByText('Edition details')).toBeNull();
    expect(info.getByText(/Originally developed for Wiami’s underground runners/)).toBeInTheDocument();
    expect(info.getByText('One cosmetic digital eyewear design for inside Wilder World.')).toBeInTheDocument();
    fireEvent.click(info.getByRole('button', {name:'Buy'}));
    expect(container.querySelector('#drop-availability')).toHaveAttribute('open');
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
    expect(photo).toHaveAttribute('src','/wokeley-review/spin/0000.webp');
  });
});
