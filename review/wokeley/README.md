# WOKELEY VIBESHIFT

Private design review for Dom. This branch starts from `feat/wilder-store` at `1e5e748` and preserves the back-to-top and page-transition fixes. The visual reference is the private review at `eb8bbdda`.

## Local review

Use a private development checkout with dependencies installed. From its root run

```sh
node review/wokeley/start.mjs
```

Open [the store](http://127.0.0.1:3416/store) and follow Collect to [VIBESHIFT](http://127.0.0.1:3416/wokeley). The [Wilder World landing page](http://127.0.0.1:3416/?company=wilderworld) shows the same feature. The launcher stages the media in the local checkout under `public/wokeley-review`, ignored by Git. Use a clean checkout for builds and keep these renders and portraits private pending approval.

The launcher alone enables `NEXT_PUBLIC_WOKELEY_PREVIEW=1`. With it unset, both storefronts retain StoreDiscovery and the product URL returns 404. The existing shopping header, product photos, catalog order, filters, loading, footer and checkout stay in place.

## Integration

- The media corresponds to `SK_EYWR_016`, `eywr-016`, Sand / Smoke. The story retains Frank's spelling “Vibeshift Workleys” and the wordmark reads WOKELEY.
- The viewer uses 72 original transparent WebP angles. The film uses the reviewed wide and portrait sources. Only blue hour and sunset appear below it.
- The edition of 100 and 24 remaining are fixed review values. Buy opens Availability & delivery. Save uses local browser storage.
- Before release, confirm media rights and the catalog variant, bind real availability and pricing, connect checkout and validate linked-account inventory delivery. This branch provides no live product, contract, mint, schema or fulfillment changes.

Run the focused tests with `npm test -- Vibeshift.test shopping-entrypoints.test StorePageTransition.test` and `npm run typecheck`.
