import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DustwalkPage from '@/app/dustwalk/page';
import { MarketplaceHome } from '../Marketplace';
import { findMarketProduct, productHref, filterProducts, shopProducts } from '../catalog';
import { dropEditionQuantity, dropPriceCents, isRetiredDrop } from '../drop-products';
import { resolvePathCompany } from '@/lib/companies/resolve';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dustwalk', notFound: () => { throw new Error('not found'); } }));
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button onClick={() => onPaid('delivered')}>mock-deliver</button>
    </div>,
}));
// DUSTWALK (004) is retired: sold out, trade only, final minted supply from chain.
const retired = (finalMinted = 64) => ({ ok: true, json: async () => ({ total: 100, remaining: 0, finalMinted }) });
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DRIFTER_PREVIEW', '0');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(retired()));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('DUSTWALK daily drop (retired)', () => {
  it('is retired, keeps its featured hero and tile, and preserves VIBESHIFT', async () => {
    const { container } = render(<MarketplaceHome/>);
    expect(isRetiredDrop('MAT-FTWR_015-wiami-sand')).toBe(true);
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
    await screen.findByLabelText('0 remaining out of an edition of 64');
  });

  it('shows the product sold out against its final minted supply, media intact', async () => {
    const { container } = render(<DustwalkPage/>);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Rotate boots' })).toHaveAttribute('data-folder', 'https://assets.wilderworldinfra.net/clothing/dustwalk/spin/');
    const sections = Array.from(container.querySelector('main')!.children);
    expect(sections[1]).toHaveAttribute('data-product-film');
    expect(container.querySelector('[data-editorials]')).toBeNull();
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    expect(await info.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/Edition.*64.*Remaining.*0/);
  });

  it('never permits checkout for the retired edition', async () => {
    render(<DustwalkPage/>);
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.queryByRole('dialog', { name: 'Buy DUSTWALK' })).toBeNull();
  });
});
