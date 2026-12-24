import { UnconfirmedTradeError } from './trade-error';

/**
 * Client-side calls to our marketplace trade routes (same-origin, so the session
 * cookie is sent automatically). Each resolves only after the tx is mined — a
 * returned hash is a settled trade — or throws with a user-facing message: the server's
 * reason when it refused, or {@link UnconfirmedTradeError} when the result is unknown.
 */
async function post<T>(path: string, body: unknown, fallback: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new UnconfirmedTradeError();
  }
  if (res.status >= 500) throw new UnconfirmedTradeError();
  if (!res.ok) throw new Error(await errorMessage(res, fallback));
  try {
    return (await res.json()) as T;
  } catch {
    throw new UnconfirmedTradeError();
  }
}

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    return data?.error || fallback;
  } catch {
    return fallback;
  }
}

async function execute(
  path: string,
  listingId: string,
  marketplace: string | undefined,
  fallback: string,
): Promise<string> {
  const data = await post<{ transactionHash?: string }>(path, { listingId, marketplace }, fallback);
  if (!data.transactionHash) throw new UnconfirmedTradeError();
  return data.transactionHash;
}

/**
 * Buy a listing outright. Returns the settled tx hash. `marketplace` is the contract the
 * listing lives on; without it the server assumes the current marketplace.
 */
export function buyListing(listingId: string, marketplace?: string): Promise<string> {
  return execute('/api/marketplace/buy', listingId, marketplace, 'The purchase could not be completed');
}

/** Cancel your own listing. Returns the settled tx hash. */
export function cancelListing(listingId: string, marketplace?: string): Promise<string> {
  return execute('/api/marketplace/cancel', listingId, marketplace, 'The listing could not be cancelled');
}

/**
 * List an item you own. `amount`/`price` are raw uint strings (price in WILD wei).
 * Returns the tx hash + the new listingId (parsed server-side from the Listed
 * event; null if the parse missed, in which case the client falls back to the
 * indexer refresh).
 */
export async function listItem(params: {
  nftContract: string;
  tokenId: string;
  amount: string;
  price: string;
}): Promise<{ transactionHash: string; listingId: string | null }> {
  const fallback = 'The listing could not be created';
  const data = await post<{ transactionHash?: string; listingId?: string | null }>(
    '/api/marketplace/list',
    params,
    fallback,
  );
  if (!data.transactionHash) throw new UnconfirmedTradeError();
  return { transactionHash: data.transactionHash, listingId: data.listingId ?? null };
}
