import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DrifterPage from '@/app/drifter/page';
import { MarketplaceHome } from '../Marketplace';
import { findMarketProduct, productHref, filterProducts, shopProducts } from '../catalog';
import { dropEditionQuantity, dropPriceCents, isRetiredDrop } from '../drop-products';
import { resolvePathCompany } from '@/lib/companies/resolve';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/drifter', notFound: () => { throw new Error('not found'); } }));
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button onClick={() => onPaid('delivered')}>mock-deliver</button>
    </div>,
}));
// DRIFTER (003) is a retired drop: sold out, trade only, with its final minted
// supply read from chain. The availability API returns remaining 0 plus the
// final minted count for a retired edition.
const retired = (finalMinted = 73) => ({ ok: true, json: async () => ({ total: 100, remaining: 0, finalMinted }) });
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DUSTWALK_PREVIEW', '0');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(retired()));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('DRIFTER daily drop (retired)', () => {
  it('is retired, keeps its featured hero and tile, and preserves VIBESHIFT', async () => {
    const { container } = render(<MarketplaceHome/>);
    expect(isRetiredDrop('MAT-HDWR_047-charcoal')).toBe(true);
    expect(screen.getByRole('link', { name: 'Collect' })).toHaveAttribute('href', '/drifter');
    expect(screen.getByRole('link', { name: 'Explore ROAM DRIFTER' })).toHaveAttribute('href', '/drifter');
    expect(container.querySelector('#all-products article a')?.getAttribute('href')).toContain('/drifter');
    const hat = findMarketProduct('HDWR_047')!;
    expect(productHref(hat)).toBe('/drifter');
    expect(dropPriceCents(hat.id)).toBe(900);
    expect(dropEditionQuantity('MAT-HDWR_047-charcoal')).toBe(100);
    expect(filterProducts(shopProducts, { subcategory: 'hats' })).toContain(hat);
    expect(findMarketProduct('EYWR_016')?.href).toBe('/wokeley');
    expect(resolvePathCompany('/drifter')).toBe('wilderworld');
    // Retired: the featured edition reads sold out against its final minted supply.
    await screen.findByLabelText('0 remaining out of an edition of 73');
  });

  it('shows the product sold out against its final minted supply, media intact', async () => {
    const { container } = render(<DrifterPage/>);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Rotate hat' })).toHaveAttribute('data-folder', 'https://assets.wilderworldinfra.net/clothing/drifter/spin/');
    const sections = Array.from(container.querySelector('main')!.children);
    expect(sections[1]).toHaveAttribute('data-product-film');
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    expect(await info.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/Edition.*73.*Remaining.*0/);
  });

  it('never permits checkout for the retired edition', async () => {
    render(<DrifterPage/>);
    const buy = await screen.findByRole('button', { name: 'Sold out' });
    expect(buy).toBeDisabled();
    expect(screen.queryByRole('dialog', { name: 'Buy DRIFTER' })).toBeNull();
  });
});
