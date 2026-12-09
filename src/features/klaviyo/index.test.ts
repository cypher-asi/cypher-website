import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'NEXT_PUBLIC_KLAVIYO_PUBLIC_KEY';
const LIST = 'NEXT_PUBLIC_KLAVIYO_NEWSLETTER_LIST_ID';
const original = process.env[KEY];
const originalList = process.env[LIST];

function klaviyoScripts() {
  return document.querySelectorAll('script[src*="klaviyo"]');
}

function queue(): unknown[] | undefined {
  // The real onsite queue klaviyo.js drains; window.klaviyo is a proxy onto it.
  return (window as { _klOnsite?: unknown[] })._klOnsite;
}

beforeEach(() => {
  // Fresh module each test, so the one-time init guard resets.
  vi.resetModules();
  for (const s of klaviyoScripts()) s.remove();
  delete (window as { klaviyo?: unknown }).klaviyo;
  delete (window as { _klOnsite?: unknown })._klOnsite;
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
  if (originalList === undefined) delete process.env[LIST];
  else process.env[LIST] = originalList;
  vi.unstubAllGlobals();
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

describe('newsletter signup', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true, status: 202 });
    vi.stubGlobal('fetch', fetchMock);
  });

  it('is enabled only when both the key and the list are configured', async () => {
    process.env[KEY] = 'TESTKEY';
    delete process.env[LIST];
    let k = await import('./index');
    expect(k.newsletterEnabled()).toBe(false);

    vi.resetModules();
    process.env[LIST] = 'TEST_LIST_ID';
    k = await import('./index');
    expect(k.newsletterEnabled()).toBe(true);
  });

  it('subscribes the email to the list with marketing consent via the public key', async () => {
    process.env[KEY] = 'TESTKEY';
    process.env[LIST] = 'TEST_LIST_ID';
    const k = await import('./index');

    const ok = await k.subscribeToNewsletter('fan@example.com');

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://a.klaviyo.com/client/subscriptions?company_id=TESTKEY');
    expect(options.headers.revision).toBe('2026-10-15');
    const body = JSON.parse(options.body);
    expect(body.data.type).toBe('subscription');
    expect(body.data.attributes.profile.data.attributes.email).toBe('fan@example.com');
    expect(body.data.attributes.profile.data.attributes.subscriptions.email.marketing.consent).toBe('SUBSCRIBED');
    expect(body.data.relationships.list.data).toEqual({ type: 'list', id: 'TEST_LIST_ID' });
  });

  it('still subscribes when Do Not Track is on, as an explicit opt-in', async () => {
    process.env[KEY] = 'TESTKEY';
    process.env[LIST] = 'TEST_LIST_ID';
    Object.defineProperty(window.navigator, 'doNotTrack', { value: '1', configurable: true });
    const k = await import('./index');

    const ok = await k.subscribeToNewsletter('fan@example.com');

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a list configured', async () => {
    process.env[KEY] = 'TESTKEY';
    delete process.env[LIST];
    const k = await import('./index');

    expect(await k.subscribeToNewsletter('fan@example.com')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does nothing without an email', async () => {
    process.env[KEY] = 'TESTKEY';
    process.env[LIST] = 'TEST_LIST_ID';
    const k = await import('./index');

    expect(await k.subscribeToNewsletter('')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns false on a rejected response and when the request throws', async () => {
    process.env[KEY] = 'TESTKEY';
    process.env[LIST] = 'TEST_LIST_ID';
    const k = await import('./index');

    fetchMock.mockResolvedValueOnce({ ok: false, status: 400 });
    expect(await k.subscribeToNewsletter('fan@example.com')).toBe(false);

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await k.subscribeToNewsletter('fan@example.com')).toBe(false);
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
