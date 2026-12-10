# Reviewed public Chinese sales and construction copy

Approved scope: the December 10 desktop/mobile sales copy preview, plus
source-checked wording from the full public site audit, especially the
construction journal. The HTML defaults to Hungarian. `reviewed-copy.js`
applies reviewed dictionary replacements and narrowly scoped display labels
only when the existing Chinese translator initializes; reverting language
restores the original wording. No new endpoints or data stores.

- Rescanned all 145 public sitemap routes (21 non-property, 124 properties).
  The new dictionary layer matched 35 exact source entries in the capture;
  journal inventory found 19 dictionary entries and 10 direct bilingual
  labels. This counts source texts, not unique issues or every UI state.
- Journal examples: `地下室层模板施工` -> `地下室支模施工`;
  `设置支护作业空间` -> `基坑支护及作业面布置`. Video dates, source files,
  finished percentages and existing notices are retained.
- Actual prices, conditions, stock, price-filter semantics, property PDFs,
  configured payments, source-language copy, quote and appointment flows are
  unchanged. Do not change `主体结构封顶`, payment timing, or garden rights
  without contract or sales confirmation.
- Tests: PHP 306 scope checks across 52 cases; Chromium 1440/390 px copies of
  12 routes, switching the native language and opening/closing an empty quote
  without submitting it. The release script repeats those browser checks on
  live public pages, comparing the original form, prices, payments, PDFs, SEO
  and construction media to pre-release captures. All 24 live viewport/route
  checks and source comparisons passed after activation and cache clearing.

Source-only recovery (no database restore):

```text
python server-config/maintenance/2026-12-10-deploy-reviewed-copy.py --rollback <verified-private-backup>
```

The exact path and readback are in the ignored local release receipt. Raw
snapshots, screenshots and rollout receipts stay local; do not commit them.
