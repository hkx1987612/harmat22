# Inquiry funnel, 2026-12-27

Independent MU loader and assets. No edits to the CRM controller, offer,
pricing, appointment or ad scripts. The production controller differs from
the working tree; never overwrite it with the Git version for this feature.
Manager-only /sales/?view=traffic renders the aggregate between the summary
and popular pages. The CRM language controls the HU/ZH report. No public
read API. Current analytics consent is required; decline, DNT and GPC are
excluded. Reset the per-tab token on withdrawal or after 30 minutes idle.
No form contents, lead IDs, customer data, IP or URLs in the funnel table.

## Measurement
- Origin: 1798383831, 2026-12-27 16:03:51 Budapest. Use the first seven
  elapsed days [1798383831,1798988631), not seven full calendar days.
  Wait at least 30 more minutes. CLI: wp eval
  'echo wp_json_encode(harmat_if_report(1798383831,1798988631));'
- Anonymous tab sessions, not unique customers. Consent, browser support
  and network delivery constrain coverage. Cohort by first event, not unit.
  Inactive sessions only. Detail, open, first edit, save bits 1/2/4/8.
  Only an accepted CRM REST result with a positive ID can set 8. No tracking
  or advertising callback is invoked by the report. Direct saves and saves
  missing an edit signal are flagged separately; the latter can overlap
  direct saves. Do not sum those categories. Other devices are not assigned
  to desktop. Distinguish largest absolute loss and largest relative loss.
- Dedicated table, 32-day retention via wp_scheduled_delete; no historical
  reconstruction. Install only once with harmat_if_install() via WP CLI
  before enabling the loader. Never run against another deployment's table.
- Local protected originals and deployment receipt:
  outputs/2026-12-27-funnel-live/. Rollback with deploy.py rollback from
  that directory only if hashes still match. This disables the loader and
  preserves collected data. Arrange expiry of the remaining table if retired.

## Checks
Run the sibling 2026-12-27-test-inquiry-funnel.php and .py with PHP CLI
and Python Playwright. Check both device sizes and languages, CSV and periods,
manager/staff gates and ignored/failed submissions. Temporary SQL only in
staging. After activation: anonymous GETs only on public pages, deployed
widget with aggregate data in isolated HTML, deployed form replay offline;
no production test lead. A signed-in full portal check requires manager login.
