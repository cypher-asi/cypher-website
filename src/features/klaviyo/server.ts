import 'server-only';
import { KLAVIYO_METRICS, KLAVIYO_REVISION } from '.';

/**
 * Server-side Klaviyo events for the store.
 *
 * Some of the store's email flows must fire from trusted server state, not the
 * browser. Right now that is Placed Order (the Post-Order and Winback triggers),
 * recorded once the card has been charged and the order booked paid, so Klaviyo
 * attributes the revenue and a buyer cannot spoof a purchase from the client.
 *
 * This posts to Klaviyo's Events API with the PRIVATE key, so it must never run
 * in the browser (guarded by 'server-only', and the key is not NEXT_PUBLIC). With
 * no key configured every call is a no-op, so the store works unchanged until
 * Klaviyo is switched on. It never throws: an order that is already paid must not
 * fail because an email event could not be sent.
 */

const EVENTS_ENDPOINT = 'https://a.klaviyo.com/api/events';

// The most a paid checkout will wait on this call. It is awaited so a frozen
// serverless function cannot drop the event, but a slow or unreachable Klaviyo
// must never hold up a purchase that is already charged and recorded, so the
// request is aborted past this and the event is dropped instead.
const SEND_TIMEOUT_MS = 4000;

// Read inside a function so it is resolved per call (and per test), never captured
// at module load. This is the PRIVATE key, server-only, distinct from the public
// onsite key the client uses.
const privateKey = (): string | undefined => process.env.KLAVIYO_PRIVATE_API_KEY;

/** One purchased line, in the shape Klaviyo's Placed Order "Items" expects. */
type PlacedOrderLine = {
  productId: string;
  variantId: string;
  quantity: number;
  /** Unit price in USD cents, from the approved pricebook. */
  priceCents: number;
};

/**
 * Record a Placed Order event for the buyer, once, from the server.
 *
 * `orderId` is the idempotency key: Klaviyo keeps only the first event with a
 * given unique_id for a profile and metric, so passing the payment intent id makes
 * a resend or an accidental double-submit record the order exactly once.
 * `totalCents` is the charged total, sent as the event value in dollars for
 * revenue attribution.
 *
 * Returns true only when Klaviyo accepted the event. Never throws and never
 * blocks the purchase: any problem returns false.
 */
export async function recordPlacedOrder(input: {
  email: string;
  orderId: string;
  totalCents: number;
  lines: PlacedOrderLine[];
}): Promise<boolean> {
  const key = privateKey();
  // Not configured yet, or no buyer email to attribute to: nothing to send.
  if (!key || !input.email) return false;

  // Abort a slow send so it cannot delay the purchase. An abort rejects the
  // fetch, which the catch below turns into a dropped event, never a throw.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);

  // Everything that could conceivably throw stays inside the try, so a paid
  // purchase can never fail because of how this event was built or sent.
  try {
    const body = {
      data: {
        type: 'event',
        attributes: {
          metric: { data: { type: 'metric', attributes: { name: KLAVIYO_METRICS.placedOrder } } },
          profile: { data: { type: 'profile', attributes: { email: input.email } } },
          properties: {
            OrderID: input.orderId,
            ItemCount: input.lines.reduce((sum, line) => sum + line.quantity, 0),
            Items: input.lines.map((line) => ({
              ProductID: line.productId,
              VariantID: line.variantId,
              Quantity: line.quantity,
              Price: line.priceCents / 100,
            })),
          },
          value: input.totalCents / 100,
          value_currency: 'USD',
          unique_id: input.orderId,
        },
      },
    };

    const res = await fetch(EVENTS_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Klaviyo-API-Key ${key}`,
        revision: KLAVIYO_REVISION,
        'content-type': 'application/vnd.api+json',
        accept: 'application/vnd.api+json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error(`[klaviyo] Placed Order event rejected: ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[klaviyo] Placed Order event failed to send:', err);
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
