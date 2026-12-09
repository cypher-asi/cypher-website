/**
 * Klaviyo onsite integration for the Wilder World store.
 *
 * Drives the store's event-triggered email flows (Viewed Product, Added to
 * Cart, Started Checkout, Placed Order) by sending onsite events to Klaviyo and
 * identifying the shopper by email. It is separate from the analytics boundary,
 * which is for product analytics: Klaviyo needs its own identify step and exact
 * metric names, and runs alongside any analytics provider rather than in place
 * of it.
 *
 * The onsite object is an array-backed queue before klaviyo.js loads and a full
 * object after. Every call goes through `push(['method', ...args])`, which both
 * states accept, so an event fired before the script has loaded is replayed once
 * it does.
 *
 * Privacy: honours Do Not Track, Global Privacy Control, and the site's
 * analytics opt-out. When tracking is not allowed the script is never loaded and
 * every call is a no-op. Every method is wrapped so analytics can never crash
 * the page.
 */

/**
 * The exact Klaviyo metric names the store's flows trigger on. They must match
 * the flow triggers in Klaviyo, so they live here once rather than as literals
 * at each call site.
 */
export const KLAVIYO_METRICS = {
  viewedProduct: 'Viewed Product',
  addedToCart: 'Added to Cart',
  startedCheckout: 'Started Checkout',
  placedOrder: 'Placed Order',
} as const;

// Read inside a function so Next inlines the NEXT_PUBLIC_ value into the client
// bundle (a static member access, never a dynamic lookup), and so tests can set
// it per case.
const publicKey = (): string | undefined =>
  process.env.NEXT_PUBLIC_KLAVIYO_PUBLIC_KEY;

// The Klaviyo list the newsletter signup subscribes to (its list id). Public, and
// read like the key so it can be set per environment and inlined by Next.
const newsletterListId = (): string | undefined =>
  process.env.NEXT_PUBLIC_KLAVIYO_NEWSLETTER_LIST_ID;

/** The JSON:API revision the Klaviyo payloads here and on the server target. */
export const KLAVIYO_REVISION = '2026-10-15';

// The same opt-out the rest of the site's tracking honours.
const OPT_OUT_KEY = 'cypher-analytics-opt-out';

type KlaviyoQueue = { push: (args: unknown[]) => void };

declare global {
  interface Window {
    klaviyo?: KlaviyoQueue;
    // Klaviyo's real onsite queue. klaviyo.js drains this; window.klaviyo is a
    // proxy whose calls forward into it.
    _klOnsite?: unknown[];
  }
}

/**
 * Install Klaviyo's onsite queue the way its official snippet does.
 *
 * The queue klaviyo.js actually drains is `window._klOnsite`; `window.klaviyo` is
 * a proxy whose calls forward into it. Seeding `window.klaviyo` as a bare array
 * instead (what this used to do) left every event in an array klaviyo.js never
 * reads and, being truthy, stopped klaviyo.js installing its own handler, so
 * nothing was ever sent. Only runs when there is no `window.klaviyo` yet, the same
 * guard the official snippet uses.
 */
function ensureKlaviyoQueue(): void {
  if (window.klaviyo) return;

  const queue: unknown[] = (window._klOnsite ??= []);

  try {
    window.klaviyo = new Proxy({} as KlaviyoQueue, {
      get(_target, method: string | symbol) {
        if (method === 'push') {
          return (...args: unknown[]) => queue.push(...args);
        }
        return (...args: unknown[]) => {
          const callback =
            typeof args.at(-1) === 'function'
              ? (args.pop() as (result: unknown) => void)
              : undefined;
          return new Promise((resolve) => {
            queue.push([
              method,
              ...args,
              (result: unknown) => {
                callback?.(result);
                resolve(result);
              },
            ]);
          });
        };
      },
    });
  } catch {
    // No Proxy support (a very old browser): push straight to the queue.
    window.klaviyo = { push: (args: unknown[]) => queue.push(args) };
  }
}

/** True when the browser signals Do Not Track or Global Privacy Control. */
function browserSignalsDNT(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
}

/** True when the visitor has opted out via the site's analytics toggle. */
function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === 'true';
  } catch {
    return false;
  }
}

/** Whether onsite tracking may run at all: a key is set and consent allows it. */
function trackingAllowed(): boolean {
  return Boolean(publicKey()) && !browserSignalsDNT() && !isOptedOut();
}

let initialized = false;

/**
 * Load klaviyo.js once, for a visitor who allows tracking on a site that has a
 * key. Safe to call on every mount: it does nothing after the first load, in a
 * server render, without a key, or when the visitor has opted out.
 */
export function initKlaviyo(): void {
  if (typeof window === 'undefined') return;
  if (initialized) return;
  if (!trackingAllowed()) return;

  try {
    // Set up the onsite queue so events fired before klaviyo.js loads are queued
    // for it to drain, then load the script.
    ensureKlaviyoQueue();

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://static.klaviyo.com/onsite/js/${publicKey()}/klaviyo.js`;
    document.head.appendChild(script);

    initialized = true;
  } catch {
    // Never let analytics break the page.
  }
}

/** Queue a call for Klaviyo, working both before and after the script loads. */
function enqueue(args: unknown[]): void {
  if (typeof window === 'undefined') return;
  if (!trackingAllowed()) return;

  try {
    ensureKlaviyoQueue();
    window.klaviyo?.push(args);
  } catch {
    // Never let analytics break the page.
  }
}

/**
 * Attach the visitor's identity to their onsite activity, by email. Klaviyo only
 * records events once it knows the profile, so identify before the first event
 * that must reach a flow. The store has the email at checkout.
 */
export function identify(
  email: string,
  properties: Record<string, unknown> = {}
): void {
  if (!email) return;
  enqueue(['identify', { email, ...properties }]);
}

/** Record an onsite event (a Klaviyo metric) for the current profile. */
export function track(
  metric: string,
  properties: Record<string, unknown> = {}
): void {
  enqueue(['track', metric, properties]);
}

/**
 * Whether the newsletter signup can run: a public key and a target list are both
 * configured. The signup form uses this to stay hidden until Klaviyo is wired up,
 * rather than render a control that cannot work.
 */
export function newsletterEnabled(): boolean {
  return Boolean(publicKey() && newsletterListId());
}

/**
 * Subscribe an email to the newsletter list, opting it in to email marketing (the
 * consent that triggers the welcome flow). Uses Klaviyo's client-side subscription
 * endpoint with the PUBLIC key, never a private key in the browser.
 *
 * This is an explicit first-party action the visitor took, not passive tracking, so
 * unlike track and identify it is deliberately NOT gated by Do Not Track or the
 * analytics opt-out. It still no-ops (returns false) when unconfigured, given no
 * email, or on any failure, and never throws, so the form can show a clean outcome.
 */
export async function subscribeToNewsletter(email: string): Promise<boolean> {
  const key = publicKey();
  const listId = newsletterListId();
  if (!key || !listId || !email) return false;

  try {
    const res = await fetch(
      `https://a.klaviyo.com/client/subscriptions?company_id=${key}`,
      {
        method: 'POST',
        headers: {
          revision: KLAVIYO_REVISION,
          'content-type': 'application/vnd.api+json',
          accept: 'application/vnd.api+json',
        },
        body: JSON.stringify({
          data: {
            type: 'subscription',
            attributes: {
              custom_source: 'Wilder World site footer',
              profile: {
                data: {
                  type: 'profile',
                  attributes: {
                    email,
                    subscriptions: { email: { marketing: { consent: 'SUBSCRIBED' } } },
                  },
                },
              },
            },
            relationships: { list: { data: { type: 'list', id: listId } } },
          },
        }),
      }
    );
    return res.ok;
  } catch {
    // The form surfaces the failure to the visitor; never crash the page.
    return false;
  }
}
