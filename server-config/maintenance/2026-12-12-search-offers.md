# Apartment finder: public Christmas prices, 2026-12-12

## Release scope

- Search 1.2.7 reads verified, available, non-hidden items from the existing
  holiday helper, with matching ID, canonical link, published total and sales
  area. Only the local listing projection gets the promotional price. The
  range, sort order and optional holiday filter use that projection. The
  secondary search patch respects the filter, including on expiry.
- Preserved original totals and unit rates. No inventory, CRM, advertising,
  offer, payment, booking, language dictionary, media files or PDF edits.
  Seasonal cards use the existing homepage rendering for each apartment.
- Active search does not cache holiday markup. At the Budapest cutoff the
  open page restores the price and unit data, recalculates ranges and removes
  the offer-only filter. Recheck full-page cache on subsequent campaigns.
- Changes to labels, controls and card spacing are scoped to the finder.
  The related-property widget is not a second promotional data source.

## Evidence and recovery

- Compared protected fields across 10 public routes including the two virtual
  selectors, A1 building, listed properties, home and contact. Original
  records, status, native form signatures, price displays outside the search
  overlay and PDF links are protected by
  the release contract where present.
- The private backup, source metadata, before/after hashes and receipt are
  referenced from the ignored outputs/2026-12-12-search-release/release.json.
  Two backed-up sources match 2be0d6f after newline normalization.
- Roll back only this release with the verified backup directory from that
  receipt as the final argument to:
  python server-config/maintenance/2026-12-12-search-offers.py rollback BACKUP_DIRECTORY
  The recovery path rejects mismatched live sources; audit later edits first.
- The dated browser regression uses Playwright and installed Chrome:
  node server-config/maintenance/2026-12-12-search-offers-qa.cjs --live
  Run only during the approved campaign window while all three are eligible.
  It rejects POSTs and external requests. No real inquiry is submitted.
  Verified all nine routes in HU and ZH at 1440 and 390 CSS pixels in fresh
  Chrome contexts. Opened and dismissed the blank offer modal. No physical
  phone test. An isolated replay of the published markup passed the Budapest
  expiry and price-sort checks and 11 widths in both languages.
- In the 124-listing release snapshot, 70 million HUF with available status
  includes 19 instead of 17. With offer-only enabled this leaves only
  A1-1-L2 and A1-2-L2. A1-F-L2 joins at 70,696,831 HUF.
  These counts are observations, not inventory settings.
