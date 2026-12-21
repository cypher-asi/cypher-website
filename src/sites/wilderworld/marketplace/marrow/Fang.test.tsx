import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MarrowPage from '@/app/marrow/page';
import { MarketplaceHome } from '../Marketplace';
import { findMarketProduct, productHref, filterProducts, shopProducts } from '../catalog';
import { dropEditionQuantity, dropPriceCents, isRetiredDrop } from '../drop-products';
import { resolvePathCompany } from '@/lib/companies/resolve';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/marrow', notFound: () => { throw new Error('not found'); } }));
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents, onPaid }: { lines: unknown; totalCents: number; onPaid: (d: string) => void }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}>
      <button onClick={() => onPaid('delivered')}>mock-deliver</button>
    </div>,
}));
// MARROW (002) is retired: sold out, trade only, final minted supply from chain.
const retired = (finalMinted = 58) => ({ ok: true, json: async () => ({ total: 100, remaining: 0, finalMinted }) });
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_FACET_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DUSTWALK_PREVIEW', '0');
  vi.stubEnv('NEXT_PUBLIC_DRIFTER_PREVIEW', '0');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(retired()));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('MARROW daily drop (retired)', () => {
  it('is retired, keeps its featured hero and tile, and preserves VIBESHIFT', async () => {
    const { container } = render(<MarketplaceHome/>);
    expect(isRetiredDrop('MAT-HDWR_023-bone')).toBe(true);
    expect(screen.getByRole('link', { name: 'Collect' })).toHaveAttribute('href', '/marrow');
    expect(screen.getByRole('link', { name: 'Explore FANG MARROW' })).toHaveAttribute('href', '/marrow');
    expect(container.querySelector('#all-products article a')?.getAttribute('href')).toContain('/marrow');
    const helmet = findMarketProduct('HDWR_023')!;
    expect(productHref(helmet)).toBe('/marrow');
    expect(dropPriceCents(helmet.id)).toBe(900);
    expect(dropEditionQuantity('MAT-HDWR_023-bone')).toBe(100);
    expect(filterProducts(shopProducts, { subcategory: 'helmets' })).toContain(helmet);
    expect(findMarketProduct('EYWR_016')?.href).toBe('/wokeley');
    expect(resolvePathCompany('/marrow')).toBe('wilderworld');
    await screen.findByLabelText('0 remaining out of an edition of 58');
  });

  it('shows the product sold out against its final minted supply, media and editorials intact', async () => {
    const { container } = render(<MarrowPage/>);
    const info = within(screen.getByLabelText('Product information'));
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Rotate helmet' })).toHaveAttribute('data-folder', 'https://assets.wilderworldinfra.net/clothing/marrow/spin/');
    const sections = Array.from(container.querySelector('main')!.children);
    expect(sections[1]).toHaveAttribute('data-product-film');
    expect(sections[2]).toHaveAttribute('data-editorials');
    expect(container.querySelectorAll('[data-editorial]')).toHaveLength(2);
    expect(container.querySelectorAll('video source')).toHaveLength(4);
    expect(await info.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(info.getByLabelText('Edition availability')).toHaveTextContent(/Edition.*58.*Remaining.*0/);
  });

  it('never permits checkout for the retired edition', async () => {
    render(<MarrowPage/>);
    expect(await screen.findByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.queryByRole('dialog', { name: 'Buy MARROW' })).toBeNull();
  });
});
