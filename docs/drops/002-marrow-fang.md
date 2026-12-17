# DAILY 002 / FANG MARROW — integration handoff

Approved by Frank for handoff to Dom, following the WOKELEY VIBESHIFT feature-branch workflow.

- Repository: [cypher-asi/cypher-website](https://github.com/cypher-asi/cypher-website)
- Branch: `frank/fang-marrow`
- Integration base: `master` at `68c21842796e229203435fed4bb6beaf2f7f923c`, verified unchanged on 17 December 2026.
- Product: `/marrow`; store hero and catalog tile both open this route.
- Temporary review: https://merger-music-operating-dat.trycloudflare.com/marrow (available while Frank's desktop preview is running).
- Offer: **$9 USD / 100 editions**. Product `HDWR_023`; variant `MAT-HDWR_023-bone`; variant name **Marrow Bone**.

## Approved copy and presentation

The first street crews in Wiami painted teeth on their visors. They were remembered as the FANG legends.

The brand is **FANG** and the product is **MARROW**. The supplied transparent FANG wordmark appears small above the larger product name. The helmet opens facing left at native frame `0014` (35 degrees), with the approved enlarged scale. The product page preserves the VIBESHIFT layout, 72-frame spinner, expanded view, Save, existing checkout component, film controls and two enlargable lifestyle images. Existing VIBESHIFT routes and catalog entries remain available.

## Media and metadata

Website-ready media are committed under `public/drops/002-marrow-fang/`: 72 transparent spin frames, catalog thumbnail, FANG artwork, wide/portrait MP4 and WebM files, posters and two lifestyle images. The reviewed site uses the blue film. The separately requested orange synthwave cinematic is available at https://merger-music-operating-dat.trycloudflare.com/cinematic.mp4 while the preview is running; it has not replaced the reviewed site film.

- [Catalog thumbnail: MAT_HDWR_023-bone.png](https://drive.google.com/file/d/15Dqxvd9ZUsGsS78uB7Za60swUtsQRhRh/view)
- [Catalog metadata: New Assets, row 3](https://docs.google.com/spreadsheets/d/1faUdQDWwuJjZzU_2PBs2EO-5gUnhlVEP6VSKi057LnI/edit#gid=1429409857&range=A3:AA3)
- Color/material traits: **Bone / CeramicComposite** outer plates; **Black / PolishedMetal** inner shell; **Charcoal / OpticalResinAndSatinAlloy** smoked visor. These match existing Colors And Materials values. Native mesh and shader parameters are unchanged.
- Lifestyle reproduction brief: [002-marrow-fang-lifestyle-prompts.md](002-marrow-fang-lifestyle-prompts.md).

## Validation

- Final handoff revision: 60 tests passed across seven focused drop, navigation, transition and catalog test files; `npm run typecheck` passed.
- Production build passed after the approved copy update.
- Previously completed: 48 desktop/mobile browser checks, all 72 spin frames, left-facing opening and enlarged viewer fit.
- Final desktop/phone copy checks passed for the product intro, Story and page metadata; no JavaScript errors. Google Sheets description readback matched the approved text.
- Video description tags match the approved copy; encoded audio/video streams were verified unchanged.

To review locally, install dependencies and run `npm run dev`, then open `/store` and `/marrow`. The store features MARROW by default; `NEXT_PUBLIC_MARROW_PREVIEW=0` restores the existing VIBESHIFT/standard-home fallback.

## Dom's integration and release work

This is a product handoff, not a production deployment. Dom owns integration and release timing. The edition ID, launch date, rarity, equipped in-game comparison and final native trait binding remain pending.

Register the edition mapping in `src/features/store/catalogue-ids.json`, confirm the approved product/variant and $9 price, then verify the live availability API. Buy deliberately remains disabled when registration is missing; remaining stock is never invented. Publish or confirm the production CDN media destination and update paths if needed.

Before launch, verify checkout success, cancellation, pending delivery, refunds, sold out, concurrent last-unit sales and delivery/equipping of the correct asset in the linked account. No Unreal project changes or customer email sends are included in this handoff.
