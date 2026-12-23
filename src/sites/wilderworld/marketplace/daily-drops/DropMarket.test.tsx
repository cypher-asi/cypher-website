import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const flags = vi.hoisted(() => ({ STORE_TRADING_ENABLED: true, STORE_CATALOGUE_TRADING_ENABLED: false, STORE_SECONDARY_PANELS_ENABLED: false }));
vi.mock('server-only', () => ({}));
vi.mock('../launch-flags', () => flags);
vi.mock('../DeferredProductSections', () => ({ ProductMarketPanel: ({ variantId }: { variantId: string }) => <div data-testid="market">{variantId}</div> }));

import { marketIdentity } from '../market-identity';
import { dropProducts } from '../drop-products';
import DropMarket, { staticDropIdentity } from './DropMarket';

const identity = { chainId: 9369, contract: '0xaE4DF382b85CC8C6585F3701B0334B52845aF393', editionGroup: `0x${'1'.repeat(64)}` };
const live = { productId: 'EYWR_007', variantId: 'MAT-EYWR_007-cobalt', variantName: 'Cobalt', identity };
const retired = { productId: 'HDWR_020', variantId: 'MAT-HDWR_020-black', variantName: 'Black', identity };

beforeEach(() => {
  flags.STORE_TRADING_ENABLED = true;
  vi.useFakeTimers({ now: new Date('2026-12-24T10:00:00Z') });
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('DropMarket', () => {
  it('stays hidden while the live drop still has copies', () => {
    render(<DropMarket {...live} soldOut={false}/>);
    expect(screen.queryByTestId('market')).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('opens when the live drop sells out', () => {
    render(<DropMarket {...live} soldOut/>);
    expect(screen.getByTestId('market')).toHaveTextContent('MAT-EYWR_007-cobalt');
  });

  it('opens for a retired drop even if availability could not be read', () => {
    render(<DropMarket {...retired} soldOut={false}/>);
    expect(screen.getByTestId('market')).toBeInTheDocument();
  });

  it('knows the same on-chain edition as the catalogue for every hand-built drop', () => {
    expect(dropProducts).toHaveLength(5);
    for (const { id, variants: [variant] } of dropProducts) {
      expect(marketIdentity(id, variant.id)).not.toBeNull();
      expect(staticDropIdentity(variant.id)).toEqual(marketIdentity(id, variant.id));
    }
  });

  it('stays hidden while trading is off, or without an on-chain edition', () => {
    render(<DropMarket {...retired} identity={null} soldOut/>);
    flags.STORE_TRADING_ENABLED = false;
    render(<DropMarket {...retired} soldOut/>);
    expect(screen.queryByTestId('market')).toBeNull();
  });
});
