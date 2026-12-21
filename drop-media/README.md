# Media handoff: Drops 006–023

All 18 remaining drops have ordinary, directly committed media files under `clothing/<slug>/`. Each drop contains both animation formats and orientations, posters, catalog/thumbnail images and the complete 72-frame spinner. No archive extraction or Git LFS download is required.

These are the reviewed media bytes from [PR #35](https://github.com/cypher-asi/cypher-website/pull/35), commit `ae72258bbbdf023521d1291378f065058defaa39`, reorganized for the CDN paths expected by the automated drops on current master. This handoff includes 1,440 product media files plus the existing ROAM SVG in `brands/roam.svg`.

## Retrieve and verify

```sh
git fetch origin frank/drop-media-006-023
git switch --create drop-media-review --track origin/frank/drop-media-006-023
node scripts/verify-next-drop-media.mjs
```

Run the verifier from the checkout. It checks all file sizes and SHA-256 hashes, the full 72-frame sequence for every drop, and the expected file inventory. [next-18-manifest.json](next-18-manifest.json) records each committed path, original source path and exact CDN object key.

## Publish to the existing CDN

Copy the contents of `drop-media/clothing/` to the existing CDN's `clothing/` prefix, preserving all relative paths. For example:

```text
drop-media/clothing/grin/wide.mp4
  -> https://assets.wilderworldinfra.net/clothing/grin/wide.mp4
drop-media/clothing/grin/spin/0014.webp
  -> https://assets.wilderworldinfra.net/clothing/grin/spin/0014.webp
```

The repository push does not publish the CDN objects. The preceding availability audit returned HTTP 403 for every sampled next-18 media URL; the three already shipped drops returned HTTP 200. CDN publication and public accessibility verification remain the deployment step. Use the existing CDN upload/cache process and the content types below; preserve the filenames exactly. No storefront path change is needed.

| Files per drop | Count | Use / content type |
| --- | ---: | --- |
| `wide.mp4`, `tall.mp4` | 2 | H.264 cinematic exports with AAC synthwave audio; `video/mp4` |
| `wide.webm`, `tall.webm` | 2 | Silent VP9 web playback exports; `video/webm` |
| `wide.webp`, `tall.webp` | 2 | Animation posters; `image/webp` |
| `catalog.png`, `thumbnail.webp` | 2 | Product/catalog imagery; `image/png`, `image/webp` |
| `spin/0000.webp` through `spin/0071.webp` | 72 | Full transparent 360-degree spinner; `image/webp` |

The `brands/roam.svg` file preserves the existing shared asset from PR #35. Current automated pages render brand names as text; this optional source asset is not an additional required CDN key. FANG's wordmark component and the existing WOKELEY branding remain in the current codebase. No new brand marks or lifestyle images are introduced.

## Drop index

The current [queue data](../src/sites/wilderworld/marketplace/daily-drops/queue-data.json) contains the product descriptions, names, brands, colors, materials, $9 price and 100-edition cap. The current [schedule](../src/sites/wilderworld/marketplace/daily-drops/schedule.ts) releases at noon Pacific on the dates below. This PR does not change release, availability, checkout or storefront behavior.

| Drop | Release date | Brand / product | Asset | Media folder |
| --- | --- | --- | --- | --- |
| 006 | 2026-12-21 | FANG GRIN | `MASK_020` | [grin](clothing/grin/) |
| 007 | 2026-12-22 | ROAM ARR MATEY | `HDWR_020` | [arr-matey](clothing/arr-matey/) |
| 008 | 2026-12-23 | WOKELEY RIPPLE | `EYWR_007` | [ripple](clothing/ripple/) |
| 009 | 2026-12-24 | UNION TIDES RELAY | `HDWR_031` | [relay](clothing/relay/) |
| 010 | 2026-12-25 | WOKELEY ALTITUDE | `EYWR_020` | [altitude](clothing/altitude/) |
| 011 | 2026-12-26 | AFTERSAINT NIGHTPOET | `HDWR_045` | [nightpoet](clothing/nightpoet/) |
| 012 | 2026-12-27 | ROAM NORTHBOUND | `HDWR_066` | [northbound](clothing/northbound/) |
| 013 | 2026-12-28 | 2020 VISION PROXY | `HDWR_072` | [proxy](clothing/proxy/) |
| 014 | 2026-12-29 | MERCY STATIC AFTERHOURS | `JWLR_003` | [afterhours](clothing/afterhours/) |
| 015 | 2026-12-30 | MOTOR DRIP REDSHIFT | `HDWR_040` | [redshift](clothing/redshift/) |
| 016 | 2026-12-31 | UNION TIDES NIGHTSHIFT | `HDWR_052` | [nightshift](clothing/nightshift/) |
| 017 | 2027-01-01 | WILDER WORLD HOMEBASE | `HDWR_073` | [homebase](clothing/homebase/) |
| 018 | 2027-01-02 | PALM GHOST LOWTIDE | `HDWR_074` | [lowtide](clothing/lowtide/) |
| 019 | 2027-01-03 | FANG HUSH | `MASK_016` | [hush](clothing/hush/) |
| 020 | 2027-01-04 | ROAM DUSTSIGNAL | `MASK_998` | [dustsignal](clothing/dustsignal/) |
| 021 | 2027-01-05 | AFTERSAINT FACELESS | `MASK_999` | [faceless](clothing/faceless/) |
| 022 | 2027-01-06 | ROAM MONSOON | `HDWR_027` | [monsoon](clothing/monsoon/) |
| 023 | 2027-01-07 | MERCY STATIC RESONANCE | `JWLR_004` | [resonance](clothing/resonance/) |

Source preview `status.json` files are intentionally omitted: they are local preview state, not delivery media. Source bytes were checked against PR #35's manifest before copying and checked again at the destination.
