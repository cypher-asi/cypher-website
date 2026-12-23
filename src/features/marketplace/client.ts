/**
 * Client-side calls to our marketplace trade routes (same-origin, so the session
 * cookie is sent automatically). Each resolves only after the tx is mined — a
 * returned hash is a settled trade — or throws with a user-facing message.
 */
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
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ listingId, marketplace }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, fallback));
  const data = (await res.json()) as { transactionHash?: string };
  if (!data.transactionHash) throw new Error(fallback);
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
  const res = await fetch('/api/marketplace/list', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error(await errorMessage(res, fallback));
  const data = (await res.json()) as { transactionHash?: string; listingId?: string | null };
  if (!data.transactionHash) throw new Error(fallback);
  return { transactionHash: data.transactionHash, listingId: data.listingId ?? null };
}
