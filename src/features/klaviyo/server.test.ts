import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('server-only', () => ({}));

import { recordPlacedOrder } from './server';

const KEY = 'pk_private_test';

const ORDER = {
  email: 'buyer@example.com',
  orderId: 'pi_123',
  totalCents: 12000,
  lines: [
    { productId: 'jckt-1', variantId: 'red', quantity: 2, priceCents: 5000 },
    { productId: 'cap-9', variantId: 'blk', quantity: 1, priceCents: 2000 },
  ],
};

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 202 });
  vi.stubGlobal('fetch', fetchMock);
  process.env.KLAVIYO_PRIVATE_API_KEY = KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.KLAVIYO_PRIVATE_API_KEY;
  vi.restoreAllMocks();
});

describe('recordPlacedOrder', () => {
  it('posts a Placed Order to the Events API with the private key and revision', async () => {
    const ok = await recordPlacedOrder(ORDER);

    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://a.klaviyo.com/api/events');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe(`Klaviyo-API-Key ${KEY}`);
    expect(options.headers.revision).toBe('2026-10-15');
    expect(options.headers['content-type']).toBe('application/vnd.api+json');
  });

  it('passes an abort signal so a slow send cannot hang a paid checkout', async () => {
    await recordPlacedOrder(ORDER);

    const options = fetchMock.mock.calls[0][1];
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('sends the metric, buyer profile, revenue value and idempotency key', async () => {
    await recordPlacedOrder(ORDER);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    const attributes = body.data.attributes;
    expect(attributes.metric.data.attributes.name).toBe('Placed Order');
    expect(attributes.profile.data.attributes.email).toBe('buyer@example.com');
    // Revenue is the charged total in dollars, with the currency, for attribution.
    expect(attributes.value).toBe(120);
    expect(attributes.value_currency).toBe('USD');
    // The payment intent id dedupes the event, so a resend records the order once.
    expect(attributes.unique_id).toBe('pi_123');
    expect(attributes.properties.OrderID).toBe('pi_123');
  });

  it('includes each purchased line and the total item count', async () => {
    await recordPlacedOrder(ORDER);

    const { properties } = JSON.parse(fetchMock.mock.calls[0][1].body).data.attributes;
    expect(properties.ItemCount).toBe(3);
    expect(properties.Items).toEqual([
      { ProductID: 'jckt-1', VariantID: 'red', Quantity: 2, Price: 50 },
      { ProductID: 'cap-9', VariantID: 'blk', Quantity: 1, Price: 20 },
    ]);
  });

  it('is a no-op without a configured private key', async () => {
    delete process.env.KLAVIYO_PRIVATE_API_KEY;

    const ok = await recordPlacedOrder(ORDER);

    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does nothing without a buyer email to attribute to', async () => {
    const ok = await recordPlacedOrder({ ...ORDER, email: '' });

    expect(ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns false on a rejected response without throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false, status: 400 });

    await expect(recordPlacedOrder(ORDER)).resolves.toBe(false);
  });

  it('returns false when the request itself fails, never throwing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockRejectedValue(new Error('network down'));

    await expect(recordPlacedOrder(ORDER)).resolves.toBe(false);
  });
});
