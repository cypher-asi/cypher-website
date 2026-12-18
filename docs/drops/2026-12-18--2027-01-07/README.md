# Daily drops: December 18, 2026 – January 7, 2027

Twenty-one dated drop handoffs for Dom: one release every day from December 18 through January 7, including weekends. Each includes the reviewed code, catalog images, 72-frame spin, both film formats and posters in verified repository media packages. All 21 product pages omit lifestyle images, as requested.

Dates are confirmed in America/New_York. The offer is $9 USD and 100 editions per drop. Exact launch times, edition registration and production deployment remain for Dom to complete; these dates do not automatically activate sales.

| Date | Drop | Brand / model | Asset | Product route | Details |
| --- | --- | --- | --- | --- | --- |
| 2026-12-18 | 003 | ROAM DRIFTER | `HDWR_047` | `/drifter` | [Release record](2026-12-18-drop-003-drifter.json) |
| 2026-12-19 | 004 | ROAM DUSTWALK | `FTWR_015` | `/drop-queue/dustwalk` | [Release record](2026-12-19-drop-004-dustwalk.json) |
| 2026-12-20 | 005 | FANG FACET | `HDWR_021` | `/drop-queue/facet` | [Release record](2026-12-20-drop-005-facet.json) |
| 2026-12-21 | 006 | FANG GRIN | `MASK_020` | `/drop-queue/grin` | [Release record](2026-12-21-drop-006-grin.json) |
| 2026-12-22 | 007 | ROAM ARR MATEY | `HDWR_020` | `/drop-queue/arr-matey` | [Release record](2026-12-22-drop-007-arr-matey.json) |
| 2026-12-23 | 008 | WOKELEY RIPPLE | `EYWR_007` | `/drop-queue/ripple` | [Release record](2026-12-23-drop-008-ripple.json) |
| 2026-12-24 | 009 | UNION TIDES RELAY | `HDWR_031` | `/drop-queue/relay` | [Release record](2026-12-24-drop-009-relay.json) |
| 2026-12-25 | 010 | WOKELEY ALTITUDE | `EYWR_020` | `/drop-queue/altitude` | [Release record](2026-12-25-drop-010-altitude.json) |
| 2026-12-26 | 011 | AFTERSAINT NIGHTPOET | `HDWR_045` | `/drop-queue/nightpoet` | [Release record](2026-12-26-drop-011-nightpoet.json) |
| 2026-12-27 | 012 | ROAM NORTHBOUND | `HDWR_066` | `/drop-queue/northbound` | [Release record](2026-12-27-drop-012-northbound.json) |
| 2026-12-28 | 013 | 2020 VISION PROXY | `HDWR_072` | `/drop-queue/proxy` | [Release record](2026-12-28-drop-013-proxy.json) |
| 2026-12-29 | 014 | MERCY STATIC AFTERHOURS | `JWLR_003` | `/drop-queue/afterhours` | [Release record](2026-12-29-drop-014-afterhours.json) |
| 2026-12-30 | 015 | MOTOR DRIP REDSHIFT | `HDWR_040` | `/drop-queue/redshift` | [Release record](2026-12-30-drop-015-redshift.json) |
| 2026-12-31 | 016 | UNION TIDES NIGHTSHIFT | `HDWR_052` | `/drop-queue/nightshift` | [Release record](2026-12-31-drop-016-nightshift.json) |
| 2027-01-01 | 017 | WILDER WORLD HOMEBASE | `HDWR_073` | `/drop-queue/homebase` | [Release record](2027-01-01-drop-017-homebase.json) |
| 2027-01-02 | 018 | PALM GHOST LOWTIDE | `HDWR_074` | `/drop-queue/lowtide` | [Release record](2027-01-02-drop-018-lowtide.json) |
| 2027-01-03 | 019 | FANG HUSH | `MASK_016` | `/drop-queue/hush` | [Release record](2027-01-03-drop-019-hush.json) |
| 2027-01-04 | 020 | ROAM DUSTSIGNAL | `MASK_998` | `/drop-queue/dustsignal` | [Release record](2027-01-04-drop-020-dustsignal.json) |
| 2027-01-05 | 021 | AFTERSAINT FACELESS | `MASK_999` | `/drop-queue/faceless` | [Release record](2027-01-05-drop-021-faceless.json) |
| 2027-01-06 | 022 | ROAM MONSOON | `HDWR_027` | `/drop-queue/monsoon` | [Release record](2027-01-06-drop-022-monsoon.json) |
| 2027-01-07 | 023 | MERCY STATIC RESONANCE | `JWLR_004` | `/drop-queue/resonance` | [Release record](2027-01-07-drop-023-resonance.json) |

## Review and run

The branch is `frank/daily-drops-2026-12-18`, based on master `4fa2e050ffcb47687b21517c9c8a51598e6e96f4`. It preserves the current MARROW CDN path, registered edition, retired VIBESHIFT behavior and existing checkout handling.

Install dependencies with `npm ci`. Its postinstall step reconstructs all media from `drop-media/` and verifies every SHA-256 checksum. The same check runs before `npm run build` and `npm run dev`; `npm run prepare:drops` can also be run directly. The media paths are ordinary generated files, with no symlinks or external downloads. Set `NEXT_PUBLIC_DROP_QUEUE_PREVIEW=1` when running or building the review site. Open `/drop-queue` for all twenty-one dated cards or `/drop-queue/next-six` for December 19–24. Every card pairs a homepage and product page. `/store` and `/drifter` show the DRIFTER integration; `NEXT_PUBLIC_DRIFTER_PREVIEW=0` restores the prior featured drop and disables its route. Queue routes stay disabled by default and are excluded from indexing.

Temporary review links, dependent on Frank's running preview computer:
- [DRIFTER](https://tickets-lot-island-minimize.trycloudflare.com/drifter)
- [December 19–24](https://eligibility-tapes-beneficial-instructors.trycloudflare.com/drop-queue/next-six)

## Integration and release

The queue products intentionally show Coming soon; they are review pages, not registered sale variants. DRIFTER uses the existing checkout flow and stays unavailable until its edition can resolve. No stock counts or edition IDs have been invented. The dates in `schedule.json` and the individual release records are the handoff schedule.

For each date, register and verify the exact product/variant/edition and price; integrate the selected queued homepage/product into its permanent route and featured slot; publish or confirm CDN media paths; confirm the launch time in America/New_York; and test live availability, sold out, checkout and linked-account delivery. Keep earlier drop routes and retirement rules intact. Deploy only after these checks pass. Lifestyle images are explicitly omitted for all 21 product pages.

Media inventory and SHA-256 checksums are recorded in `media-manifest.json`. No local junction, generated prompt, unselected lifestyle image, local token, tunnel binary or environment file is part of the handoff.

Validation results are recorded in `validation.json`: all 21 catalog metadata rows, release dates, visible sheet thumbnails and matching Drive thumbnails were verified. All 21 product pages passed desktop and mobile checks, including actual animation playback, working turntables and no lifestyle imagery. The production build and focused test suites pass; all 1,785 packaged media files were reconstructed and checksum verified.

The [live catalog sheet](https://docs.google.com/spreadsheets/d/1faUdQDWwuJjZzU_2PBs2EO-5gUnhlVEP6VSKi057LnI/edit) contains catalog metadata in **New Assets**, visible thumbnails in **Asset Creation Tracker**, and confirmed dates in **Launch Queue**.
