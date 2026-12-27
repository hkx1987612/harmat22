# Public sales area and floorplan reconciliation, 2026-12-27

The current-listing hero now uses the positive numeric sales area from
`_harmat_sales_area`, already used by the public catalogue and comparisons.
No change to the inventory, prices, sales status, booking or quote handlers.
The previous fallback and four verified inactive exceptions remain in place.
The seasonal detail renderer accepts the old indoor and the new sales-area
basis only with the matching native unit rate. A1-F-L2's PDF stays at the
regular list price; the active offer and indoor-area reference stay separate.

## Publication checks
- Compare a fresh public finder row to the detail hero, room table, comparison
  data and the **visible** PDF sales total, full price and price per square metre.
  A promotional current price is not the regular price printed on the plan.
- For A1-2-L4, A1-4-L4, A1-4-L5 and A2-4-L5 the confirmed areas are 55.81,
  59.48, 47.83 and 47.83 m2, respectively. Both public PDF variants were
  corrected without changing their apartment totals. See the October 9 area
  decision and July 29 L5 correction. Do not recover superseded areas from
  the original pricing export.
- Both variants of A1-F-L5, A2-F-L5, A1-1-L8, A2-1-L8, A4-1-L8,
  A1-3-L1, A2-3-L1, A3-3-L1 and A4-3-L1 were
  cleaned of obsolete underlying price text. Validate rendered appearance
  as well as extracted text. Embedded subsets may lack newly used digits.
- Release checks: isolated hero comparison against 124 public inventory rows;
  HU and ZH preflight and live Chrome at 390 and 1440 px, including ground,
  upper floor, corrected plan, promotion and compare view. Verified downloads
  against staged hashes, correct area and rate for both language views.
  No real form submissions.

## Offline regressions
```sh
php server-config/maintenance/2026-12-27-test-sales-basis.php
php server-config/maintenance/2026-12-07-test-christmas-offer.php wp-mu-plugins/zz-harmat-home-christmas-offer.php --without-qa-plans --price-led --click-stats
```

## Rollback
The private deployment directory named `area-unify-20261227-484d500b4ccc48`
under the hosting account's off-webroot backup root contains `before.json`,
`manifest.json`, and the numbered before/after files. Match every target path,
owner, mode and SHA-256 to the manifest before restoring the respective
original. Stop on any intervening changes. Restore in reverse order, clearing
page and object caches and checking both languages. Never restore a database
snapshot for this presentation-only change. The original files, validation
data, generated documents and operational scripts are not stored in Git.
