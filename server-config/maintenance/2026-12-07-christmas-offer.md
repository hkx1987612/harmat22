# Homepage Christmas offer (2026-12-07)

The approved home offer presents six specified L2 homes, their original and
Christmas gross prices and savings, availability, and six existing project
interior renderings clearly marked as illustrations. Eligibility requires a
completed reservation by December 31, 2026 inclusive in Europe/Budapest; an
inquiry alone is not a reservation. The home section explicitly notes that
the apartment detail pages show prices before this promotion.

The removable, homepage-only plugin reads the same public apartment summary
as the normal listing. A hidden price, changed regular price or area, missing
or nonpublic listing, or unknown status removes that apartment from the offer.
Reserved and sold cards are labelled and no longer carry a promotional price.
The section disappears when nothing qualifies or when the time window ends.
During the window the public homepage uses no-store; the browser also removes
an expired display if revisited from history. No inventory, base-price,
contract, quote, booking, PDF, video, CRM or advertising writes.

Verified private backup:
`/home/harmath2/codex-backups/christmas-offer-20261207-c5038abb4aa941f08b9752f0595564e6`.
The original release source was SHA-256 `4452735477f293e03f5757ad5ba608d0fbad8d7963e28bfdf40c54eb0b80a208`.
Run `2026-12-07-deploy-christmas-offer.py --rollback <backup>` to remove only
the installed promotion source and purge cache; the artwork stays in place.

Local price, status, scope and midnight tests passed. Release verified
14 public routes, all 124 ordinary apartment search cards and the existing
form, SEO and shell; all six promotion photos and the original source files
were checked. Actual Chromium at 1440, 390 and 320 px confirmed layout,
photo loading, current status, and the original form's presence. The Chinese
language view and client-side expiry were checked separately. No form was
submitted. Browser evidence stays in ignored local outputs.

## Chinese switch hotfix

The anonymous homepage already used no-store, and the served language JS
and dictionary matched their published hashes. The homepage promotion's
language observer rewrote text on every root language attribute mutation.
The existing language runtime observed those writes and wrote the root
attributes again, preventing the browser from settling after the first click
or after loading a saved Chinese preference. Version 1.0.1 skips rewriting
the promotion when the selected language has not changed.

Both regression cases failed on 1.0.0 and pass on 1.0.1. Live desktop and
390px Chrome confirmed actual button clicks, round trip, reload and navigation
to a Chinese property page. The native blank form opened and closed without
submission. Prices, promotional conditions, content, form and SEO contracts
were unchanged on four public routes. PHP and promotion checks passed. The
older language suite passed 22 checks; its seven form fixture checks abort
on a stale unresolved PHP placeholder before executing form scenarios.

Private hotfix backup:
`/home/harmath2/codex-backups/christmas-language-20261207-51e75c2697fa4a84b0de6aa2c2fba534`.
Language hotfix SHA-256: `c96027382d6cefa3c537e7ac817e6e611934e36725b1ff4d11e322b9a4f05f3d`.
WordPress cache was cleared. The initial rollback command is byte-pinned
to 1.0.0 and must not be used to reinstall the known-broken language observer.

## Chinese copy correction

Version 1.0.2 corrects the Chinese presentation only. The six public room
lists all show one bedroom and a separate living room. The copy explicitly
labels the commercial area, distinguishes levels above the ground floor,
identifies Budapest District X, and makes December 31 inclusive. Prices,
availability, pictures, HU/EN text, language behavior and form contracts
were unchanged across four public routes. Live Chrome confirmed the Chinese
labels, narrow-width fit, and a switch back to Hungarian.

Private backup:
`/home/harmath2/codex-backups/christmas-zh-20261207-ce26f10efb1542ccb233773d1ea24d39`.
Chinese copy release SHA-256: `88dac81e5807189be334a805dc0eb822d43f3a8aa072e47d8ba53c73dec17d57`.

## A1-only promotion and price comparisons

Version 1.1.0 activates only A1-F-L2, A1-1-L2 and A1-2-L2. The A2 offers
are inactive; their ordinary listings and stock remain unchanged. The home
cards and those three detail pages show the same original and Christmas
gross totals and corresponding unit prices based on sales area. A1-F-L2's
earlier detail rate of 1,575,828 Ft/m² is retained as a separate reference
using 49.46 m² of internal area, not as the comparison basis.

The detail panel presents original figures read from the existing stock
source. It hides the duplicate native display cells only while the panel is
present. Its removal at expiry restores the unmodified native cells. Dates,
base prices, listings, floor plan PDFs, ad settings, CRM and native offer
and booking logic are untouched. On promotion pages cache is no-store.

Private backup:
`/home/harmath2/codex-backups/christmas-a1-20261207-5f8267cf0b3343dca917bd61c7f1f049`.
Current source SHA-256: `9b33032a8a5a74b3c4d57e15728c79476c6619cbb20dd111b5e919022b2e36ef`.
The original is 1.0.2 and a rollback could re-expose A2; do not restore it
without confirming that policy. Only the promotion module should be changed.

The release verified 14 live routes, exact prices, native forms and unaffected
content. Live Chromium verified the home scope, the three Chinese detail
panels on narrow screens, and the original quotation dialog without submission.

## Homepage bilingual floor-plan question

Version 1.2.0 adds the approved question and two existing official floor-plan
images above the original three homepage cards. It reads the displayed price
from the existing promotion rows and only shows the question while both named
units are available at the approved price and the quoted dimensions match.
Otherwise the original terms and current cards render without the question.
The existing language runtime, expiry, no-store and original interior
renderings remain in place. No asset, PDF, property, price, ad or form writes.

Preflight matched the two JPEGs byte-for-byte to the approved offline preview.
The verified private backup is
`/home/harmath2/codex-backups/christmas-qa-20261207-65d52e23405242dabae39b49e4137c4f`.
Released source SHA-256:
`bd7383fa77686cc42edcd44b06b353faa3ea78f0c3f3357b06f0b9d0076a0fb9`.
PHP and language tests passed. Release verified 14 live routes, all 124
search cards and identical native form and SEO contracts. Chrome verified
1440, 390 and 320 px layouts, HU/ZH round trips, both official images and the
desktop zoom opening and closing in the site's lightbox. No form was sent.

Recovery: run `2026-12-07-deploy-christmas-qa.py --rollback <private backup>`
to restore only the pre-question 1.1.0 file and purge cache. Do not use the
earlier promotion removal command for a question-only rollback.

## Homepage floor-plan figures removed

Version 1.2.1 removes only the two floor-plan figures and their zoom links
from the homepage question. The question, reservation deadline, two prices,
detail links, and three interior photos remain. Original detail-page floor
plans and PDFs are untouched. PHP, language, and 14-route comparison checks
passed, with a live desktop and narrow Chrome layout check.

For source-only rollback, run
`2026-12-08-remove-christmas-qa-plans.py --rollback <private backup>` with
the verified backup at
`/home/harmath2/codex-backups/christmas-qa-no-plans-20261208-7cd7d6f7a93f41ec9389a820dfd7e486`.

## Price-led homepage offer

Version 1.2.2 puts the gross 1,050,000 Ft/m² rate for A1-1-L2 and A1-2-L2
in the homepage Christmas headline. The comparison with 1.1 million Ft/m²
states the 57.36 m² sales-area basis. Both links are named and point directly
to the existing detail pages. The original three promotion cards, prices,
December 31 reservation deadline, PDFs and forms remain unchanged. The new
headline falls back to the general banner when either listing no longer qualifies.

Isolated preview and live Chrome passed at 1440, 390 and 320 px, including
Hungarian/Chinese switching. Both links were opened on desktop and at 390 px,
and both detail prices matched. Fourteen route comparisons, PHP tests and
the language regression suite passed. Both links were already in the public
property sitemap; no indexing request or ad change was made.

Source-only rollback: `2026-12-08-deploy-christmas-price-lead.py --rollback <private backup>`.
Verified backup:
`/home/harmath2/codex-backups/christmas-price-lead-20261208-370e23d579644d9a8442784edfa74f95`.
Release SHA-256: `0dc6767880d31a7cfdc029f9ed80f1846fb7f7c35f7aedac8a5f73a274411b0d`.

## First-party detail click counters

Version 1.2.3 separately counts consented, trusted clicks on the two homepage
Christmas links for each of A1-1-L2 and A1-2-L2. Both the featured and original
promotion cards count toward the same unit. The third unit and links outside
the promotion do not count. The request sends only the unit code and uses the
existing analytics-consent cookie. Storage is an atomic total per Budapest
date and unit; no user ID, source attribution or retroactive data is stored.

Read totals with `2026-12-08-deploy-christmas-click-stats.py --read 2026-12-08 2026-12-09`.
December 8 starts at release. The one-time December 9 review distinguishes these
clicks from Google Ads clicks and pageviews. PHP and isolated desktop/mobile
Chromium tests covered consent, routing and attribution to the correct unit.
The 14-route production comparison and REST discovery passed with no test POST.

Source-only rollback: `2026-12-08-deploy-christmas-click-stats.py --rollback <private backup>`.
Verified backup:
`/home/harmath2/codex-backups/christmas-click-stats-20261208-a944839a31444aa7ba2194a704e4e788`.
Release SHA-256: `2def2f04db03af7633c17791aeb480297f1eb3979c0c42c725e0e2371243daf4`.
