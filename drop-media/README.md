# Dom's media handoff: Drops 006–023

All 18 queued drops are committed as ordinary Git files in **`public/drops/<number>-<name>/`**, starting with [`public/drops/006-grin/`](../public/drops/006-grin/). The filenames match MARROW's media layout. No archive extraction, Git LFS, symlinks or external downloads are needed.

Each folder contains:

| Required asset | Files |
| --- | --- |
| Full 360-degree spinner | `spin/0000.webp` through `spin/0071.webp` (72 transparent frames) |
| Spinner settings | `spin/manifest.json` (initial frame `0014`, 1440 × 930) |
| Wide hero video and poster | `wide.mp4`, `wide.webm`, `wide.webp` |
| Tall hero video and poster | `tall.mp4`, `tall.webm`, `tall.webp` |
| Product tile and small thumbnail | `catalog.png`, `thumbnail.webp` |
| Wordmark for an unshipped brand | `<brand-slug>.svg` in the corresponding drop folder; see the table below |

There are 1,440 product media files, 18 spinner manifests and 10 wordmark files covering seven brand identities. Repeated new brands carry the same wordmark in each applicable drop folder. FANG, ROAM and WOKELEY reuse their already shipped marks. No lifestyle shots are included.

The 36 MP4s retain H.264 video and AAC 48 kHz synthwave audio. The 36 WebMs are silent VP9 web exports. All films are 10 seconds at 24 fps. MP4 dimensions are 2560 × 1440 wide and 1080 × 1920 tall; WebM dimensions are 1600 × 900 and 720 × 1280. Posters and spinner frames are WebP; the catalog tile is PNG.

## Pull and verify

```sh
git fetch origin frank/drop-media-006-023
git switch --create drop-media-review --track origin/frank/drop-media-006-023
node scripts/verify-next-drop-media.mjs
```

If the branch is already checked out, run `git pull --ff-only` and then the verifier. The verifier checks all required files, exact 72-frame sequences, file sizes, SHA-256 hashes and wordmark coverage. [The manifest](next-18-manifest.json) records every committed path and corresponding CDN key.

All original product media bytes match [PR #35](https://github.com/cypher-asi/cypher-website/pull/35), commit `ae72258bbbdf023521d1291378f065058defaa39`. Moving them into this layout does not re-encode or alter the renders. Spinner manifests describe the existing frame set. The new SVG wordmarks export the queue's existing D-DIN Bold brand text with 0.12em tracking into white paths on a transparent background. They require no installed font or external asset. WILDER WORLD reuses the existing official vector artwork from `public/images/wilder-world/wilder-world-wordmark.svg`. The font license is already in `src/app/fonts/d-din/OFL.txt`.

## Hosting handoff

Dom can pull and host each folder using the existing process. The current runtime expects the folder contents at `https://assets.wilderworldinfra.net/clothing/<slug>/`. For example:

```text
public/drops/006-grin/wide.mp4       -> clothing/grin/wide.mp4
public/drops/006-grin/spin/0014.webp -> clothing/grin/spin/0014.webp
```

Preserve filenames and use `video/mp4`, `video/webm`, `image/webp`, `image/png`, `image/svg+xml` and `application/json` content types as appropriate. Git delivery is complete; CDN publication is Dom's hosting step. Current automated pages still display brand text, so the supplied SVGs are available for his wordmark integration. This handoff does not change storefront, checkout or release code.

The [current queue data](../src/sites/wilderworld/marketplace/daily-drops/queue-data.json) already includes product names, brands, descriptions, colors, materials, $9 pricing and the 100-edition cap. Existing release scheduling is unchanged.

## Per-drop checklist

Every row below contains the complete 80-file media set plus spinner settings.

| Drop | Brand / product | Folder | Wordmark |
| --- | --- | --- | --- |
| 006 | FANG GRIN | [006-grin](../public/drops/006-grin/) | Reuse shipped mark |
| 007 | ROAM ARR MATEY | [007-arr-matey](../public/drops/007-arr-matey/) | Reuse shipped mark |
| 008 | WOKELEY RIPPLE | [008-ripple](../public/drops/008-ripple/) | Reuse shipped mark |
| 009 | UNION TIDES RELAY | [009-relay](../public/drops/009-relay/) | [union-tides.svg](../public/drops/009-relay/union-tides.svg) |
| 010 | WOKELEY ALTITUDE | [010-altitude](../public/drops/010-altitude/) | Reuse shipped mark |
| 011 | AFTERSAINT NIGHTPOET | [011-nightpoet](../public/drops/011-nightpoet/) | [aftersaint.svg](../public/drops/011-nightpoet/aftersaint.svg) |
| 012 | ROAM NORTHBOUND | [012-northbound](../public/drops/012-northbound/) | Reuse shipped mark |
| 013 | 2020 VISION PROXY | [013-proxy](../public/drops/013-proxy/) | [2020-vision.svg](../public/drops/013-proxy/2020-vision.svg) |
| 014 | MERCY STATIC AFTERHOURS | [014-afterhours](../public/drops/014-afterhours/) | [mercy-static.svg](../public/drops/014-afterhours/mercy-static.svg) |
| 015 | MOTOR DRIP REDSHIFT | [015-redshift](../public/drops/015-redshift/) | [motor-drip.svg](../public/drops/015-redshift/motor-drip.svg) |
| 016 | UNION TIDES NIGHTSHIFT | [016-nightshift](../public/drops/016-nightshift/) | [union-tides.svg](../public/drops/016-nightshift/union-tides.svg) |
| 017 | WILDER WORLD HOMEBASE | [017-homebase](../public/drops/017-homebase/) | [wilder-world.svg](../public/drops/017-homebase/wilder-world.svg) |
| 018 | PALM GHOST LOWTIDE | [018-lowtide](../public/drops/018-lowtide/) | [palm-ghost.svg](../public/drops/018-lowtide/palm-ghost.svg) |
| 019 | FANG HUSH | [019-hush](../public/drops/019-hush/) | Reuse shipped mark |
| 020 | ROAM DUSTSIGNAL | [020-dustsignal](../public/drops/020-dustsignal/) | Reuse shipped mark |
| 021 | AFTERSAINT FACELESS | [021-faceless](../public/drops/021-faceless/) | [aftersaint.svg](../public/drops/021-faceless/aftersaint.svg) |
| 022 | ROAM MONSOON | [022-monsoon](../public/drops/022-monsoon/) | Reuse shipped mark |
| 023 | MERCY STATIC RESONANCE | [023-resonance](../public/drops/023-resonance/) | [mercy-static.svg](../public/drops/023-resonance/mercy-static.svg) |
