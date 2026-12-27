# Public inquiry picker, 2026-12-27

Only the finder/related renderer, mobile actions and public modal changed.
Recommendations contribute at most three public, available, visible-price
records. The modal still handles promotional display and expiry separately
from the regular amount. Missing units do not get options invented from URLs.
An explicit unavailable status takes priority over a compact duplicate.
Keep the assistant inline on narrow finder and building selector pages.

## Checks
- Run the 2026-12-27-test-home-finder PHP and Python fixtures, property tools,
  apartment choice, sales basis and 2026-12-17-test-mobile-offer (PHP CLI
  with pdo_sqlite and mbstring). Use synthetic data only.
- HU and ZH Chrome at 390 (mobile emulation) and 1440 px, before and after:
  home, finder, regular and seasonal units, both selector entry pages,
  building A1 and contact. 32 modal checks each round, including all three
  recommendations on A1-1-L4, returning to the original and a reserved link.
  Existing localized labels and room patterns cover the new summary.
- Post-release: replayed both rendered languages in a disconnected context
  to verify phone-only, email-only, date omission and required field focus.
  No live submissions. All 124 inventory rows and protected file hashes
  were unchanged.

## Recovery
Base: f535f08. The private snapshot receipt, verification and rollback tool
are local in outputs/2026-12-27-inquiry-release. From the repository root,
run python outputs/2026-12-27-inquiry-release/deploy.py verify before using
the rollback mode. Only restore the three files while the released hashes
still match. Never roll back the database or copy backup data into Git.
