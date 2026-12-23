/**
 * Launch flags for the clothing store v1.
 *
 * The secondary product-page panels (market activity chart and order book,
 * star ratings, ratings and reviews, and the trading summary card) render
 * sample data and are not wired to a live backend yet, so they stay hidden
 * until each one is connected to real data. The flag is read at the page call
 * sites, not inside the components, so the components and their unit tests are
 * untouched. Flip to true to bring the whole secondary layer back at once.
 */
export const STORE_SECONDARY_PANELS_ENABLED = false;

/**
 * Live WILD trading on the product market panel (order book + lowest ask, and —
 * once wired — list/buy/sell). Separate from the flag above so the trade panel can
 * go live while the still-simulated layers (ratings, reviews, local listings,
 * trading summary card) stay hidden. Gate the `ProductMarketPanel` on this; keep
 * the simulated panels on STORE_SECONDARY_PANELS_ENABLED. Flip true at go-live,
 * once the editionId indexer is deployed and the executor is wired.
 */
export const STORE_TRADING_ENABLED = false;

/**
 * Trading for the regular clothing catalogue. While false, only daily drops trade, and
 * only once sold out or 24 hours after release. Read by the product pages and by the server
 * check on list and buy (`tradeable.ts`), so the two always agree.
 */
export const STORE_CATALOGUE_TRADING_ENABLED: boolean = false;
