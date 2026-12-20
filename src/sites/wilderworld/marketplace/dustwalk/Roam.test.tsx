import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DustwalkPage from '@/app/dustwalk/page';
import { MarketplaceHome } from '../Marketplace';
import { findMarketProduct, productHref, filterProducts, shopProducts } from '../catalog';
import { dropEditionQuantity, dropPriceCents } from '../drop-products';
import { resolvePathCompany } from '@/lib/companies/resolve';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dustwalk', notFound: () => { throw new Error('not found'); } }));
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button onClick={() => onPaid('delivered')}>mock-deliver</button>
      <button onClick={() => onPaid('refunded')}>mock-refund</button>
    </div>,
}));
const available = (remaining = 100) => ({ ok: true, json: async () => ({ total: 100, remaining }) });
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DRIFTER_PREVIEW', '0');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(available()));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('DUSTWALK daily drop', () => {
  it('uses the same featured slot, links the boot tile to the product, and preserves VIBESHIFT', async () => {
    const { container } = render(<MarketplaceHome/>);
    expect(screen.getByRole('link', { name: 'Collect' })).toHaveAttribute('href', '/dustwalk');
    expect(screen.getByRole('link', { name: 'Explore ROAM DUSTWALK' })).toHaveAttribute('href', '/dustwalk');
    expect(container.querySelector('#all-products article a')?.getAttribute('href')).toContain('/dustwalk');
    const boot = findMarketProduct('FTWR_015')!;
    expect(productHref(boot)).toBe('/dustwalk');
    expect(dropPriceCents(boot.id)).toBe(900);
    expect(dropEditionQuantity('MAT-FTWR_015-wiami-sand')).toBe(100);
    expect(filterProducts(shopProducts, { subcategory: 'footwear' })).toContain(boot);
    expect(findMarketProduct('EYWR_016')?.href).toBe('/wokeley');
    expect(resolvePathCompany('/dustwalk')).toBe('wilderworld');
    await screen.findByLabelText('100 remaining out of an edition of 100');
  });

  it('keeps the spinner, film, and exact checkout offer without lifestyle images', async () => {
    const { container } = render(<DustwalkPage/>);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Rotate boots' })).toHaveAttribute('data-folder', 'https://assets.wilderworldinfra.net/clothing/dustwalk/spin/');
    const sections = Array.from(container.querySelector('main')!.children);
    expect(sections[1]).toHaveAttribute('data-product-film');
    expect(container.querySelector('[data-editorials]')).toBeNull();
    expect(container.querySelectorAll('[data-editorial]')).toHaveLength(0);
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    fireEvent.click(await info.findByRole('button', { name: 'Buy' }));
    const bag = within(screen.getByRole('dialog', { name: 'Buy DUSTWALK' })).getByTestId('bag-checkout');
    expect(bag).toHaveAttribute('data-total', '900');
    expect(JSON.parse(bag.getAttribute('data-lines')!)).toEqual([{ productId: 'FTWR_015', variantId: 'MAT-FTWR_015-wiami-sand', quantity: 1 }]);
    fireEvent.click(screen.getByRole('button', { name: 'mock-refund' }));
    expect(await screen.findByRole('heading', { name: /refunded/i })).toBeInTheDocument();
    expect(within(screen.getByRole('dialog', { name: 'Buy DUSTWALK' })).queryByText(/in-game inventory/i)).toBeNull();
  });

  it('never guesses stock or permits checkout when live availability fails, and supports retry', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'));
    render(<DustwalkPage/>);
    expect(screen.getByRole('button', { name: 'Checking availability' })).toBeDisabled();
    expect(await screen.findByRole('button', { name: 'Unavailable' })).toBeDisabled();
    expect(screen.getByLabelText('Edition availability')).toHaveTextContent(/Remaining.*—/);
    fireEvent.click(screen.getByRole('button', { name: 'Retry availability' }));
    expect(await screen.findByRole('button', { name: 'Buy' })).toBeEnabled();
  });

  it('blocks sold-out and mismatched editions', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(available(0) as Response);
    const { unmount } = render(<DustwalkPage/>);
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    unmount();
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ total: 600, remaining: 600 }) } as Response);
    render(<DustwalkPage/>);
    expect(await screen.findByRole('button', { name: 'Unavailable' })).toBeDisabled();
  });

  it('refreshes the remaining count after delivery', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(available(1) as Response).mockResolvedValueOnce(available(0) as Response);
    render(<DustwalkPage/>);
    fireEvent.click(await screen.findByRole('button', { name: 'Buy' }));
    fireEvent.click(screen.getByRole('button', { name: 'mock-deliver' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
  });
});
