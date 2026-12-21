import { render, screen, within, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DropProduct from './DropProduct';
import { automatedQueue } from './integration';
import { dropPriceCents } from './drop-media';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/drops/grin',
  notFound: () => { throw new Error('not found'); },
}));
// Stub the payment panel so we can read the line and total it is handed, without Stripe/auth.
vi.mock('../../accessories/BagCheckout', () => ({
  default: ({ lines, totalCents }: { lines: unknown; totalCents: number }) =>
    <div data-testid="bag-checkout" data-total={totalCents} data-lines={JSON.stringify(lines)}/>,
}));

const GRIN = automatedQueue.find((d) => d.drop === '006')!;
const PRICE = dropPriceCents(GRIN); // 900 cents

beforeEach(() => {
  // Availability reads 5 of 100 remaining, so the stepper caps at 5.
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ total: GRIN.editionCap, remaining: 5 }) }));
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('DropProduct multi-quantity', () => {
  it('shows a stepper bounded by remaining and multiplies the price', async () => {
    render(<DropProduct drop={GRIN}/>);
    const info = within(screen.getByLabelText('Product information'));
    const inc = await info.findByRole('button', { name: 'Increase quantity' });
    const dec = info.getByRole('button', { name: 'Decrease quantity' });
    // Starts at 1: unit price, no "each" note, decrement disabled.
    expect(info.getByText('$9')).toBeInTheDocument();
    expect(dec).toBeDisabled();
    expect(info.queryByText(/each/)).toBeNull();
    // Increment to 2: price doubles, the "each" note appears, decrement enabled.
    fireEvent.click(inc);
    expect(info.getByText('$18')).toBeInTheDocument();
    expect(info.getByText(/\$9 each/)).toBeInTheDocument();
    expect(dec).not.toBeDisabled();
    // Climb to the cap of 5: increment then disables and cannot be pushed past remaining.
    fireEvent.click(inc); fireEvent.click(inc); fireEvent.click(inc); // 3, 4, 5
    expect(info.getByText('$45')).toBeInTheDocument();
    expect(inc).toBeDisabled();
    fireEvent.click(inc); // no-op at the cap
    expect(info.getByText('$45')).toBeInTheDocument();
  });

  it('carries the chosen quantity into checkout', async () => {
    render(<DropProduct drop={GRIN}/>);
    const info = within(screen.getByLabelText('Product information'));
    const inc = await info.findByRole('button', { name: 'Increase quantity' });
    fireEvent.click(inc); fireEvent.click(inc); // quantity 3
    fireEvent.click(info.getByRole('button', { name: /Buy/ }));
    const bag = await screen.findByTestId('bag-checkout');
    expect(bag).toHaveAttribute('data-total', String(PRICE * 3));
    expect(JSON.parse(bag.getAttribute('data-lines')!)).toEqual([
      { productId: GRIN.assetId, variantId: GRIN.variantId, quantity: 3 },
    ]);
  });
});
