import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'NEXT_PUBLIC_KLAVIYO_PUBLIC_KEY';
const original = process.env[KEY];

function klaviyoScripts() {
  return document.querySelectorAll('script[src*="klaviyo"]');
}

function queue(): unknown[] | undefined {
  return (window as { klaviyo?: unknown[] }).klaviyo;
}

beforeEach(() => {
  // Fresh module each test, so the one-time init guard resets.
  vi.resetModules();
  for (const s of klaviyoScripts()) s.remove();
  delete (window as { klaviyo?: unknown }).klaviyo;
  try {
    localStorage.clear();
  } catch {
    // ignore
  }
  Object.defineProperty(window.navigator, 'doNotTrack', {
    value: undefined,
    configurable: true,
  });
});

afterEach(() => {
  if (original === undefined) delete process.env[KEY];
  else process.env[KEY] = original;
});

describe('initKlaviyo', () => {
  it('loads no script and stays a no-op without a key', async () => {
    delete process.env[KEY];
    const k = await import('./index');

    k.initKlaviyo();
    k.track('Viewed Product', { x: 1 });

    expect(klaviyoScripts()).toHaveLength(0);
    expect(queue()).toBeUndefined();
  });

  it('loads klaviyo.js once with the public key', async () => {
    process.env[KEY] = 'TESTKEY';
    const k = await import('./index');

    k.initKlaviyo();
    k.initKlaviyo();

    const scripts = klaviyoScripts();
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.getAttribute('src')).toBe(
      'https://static.klaviyo.com/onsite/js/TESTKEY/klaviyo.js'
    );
  });

  it('does not load when the visitor has opted out', async () => {
    process.env[KEY] = 'TESTKEY';
    localStorage.setItem('cypher-analytics-opt-out', 'true');
    const k = await import('./index');

    k.initKlaviyo();

    expect(klaviyoScripts()).toHaveLength(0);
  });

  it('does not load when Do Not Track is on', async () => {
    process.env[KEY] = 'TESTKEY';
    Object.defineProperty(window.navigator, 'doNotTrack', {
      value: '1',
      configurable: true,
    });
    const k = await import('./index');

    k.initKlaviyo();

    expect(klaviyoScripts()).toHaveLength(0);
  });
});

describe('track and identify', () => {
  it('queues a track call with the metric and properties', async () => {
    process.env[KEY] = 'TESTKEY';
    const k = await import('./index');

    k.track('Added to Cart', { ProductID: 'TPWR_002' });

    expect(queue()).toEqual([['track', 'Added to Cart', { ProductID: 'TPWR_002' }]]);
  });

  it('queues an identify call carrying the email', async () => {
    process.env[KEY] = 'TESTKEY';
    const k = await import('./index');

    k.identify('buyer@example.com', { $first_name: 'A' });

    expect(queue()).toEqual([
      ['identify', { email: 'buyer@example.com', $first_name: 'A' }],
    ]);
  });

  it('ignores an identify with no email', async () => {
    process.env[KEY] = 'TESTKEY';
    const k = await import('./index');

    k.identify('');

    expect(queue()).toBeUndefined();
  });

  it('does not queue when the visitor has opted out', async () => {
    process.env[KEY] = 'TESTKEY';
    localStorage.setItem('cypher-analytics-opt-out', 'true');
    const k = await import('./index');

    k.track('Viewed Product');

    expect(queue()).toBeUndefined();
  });
});

describe('KLAVIYO_METRICS', () => {
  it('matches the names the store flows trigger on', async () => {
    const { KLAVIYO_METRICS } = await import('./index');

    expect(KLAVIYO_METRICS).toEqual({
      viewedProduct: 'Viewed Product',
      addedToCart: 'Added to Cart',
      startedCheckout: 'Started Checkout',
      placedOrder: 'Placed Order',
    });
  });
});
