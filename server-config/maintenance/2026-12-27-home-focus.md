# Homepage discovery and six featured plans (2026-12-27)

Scope: the homepage family loader, showroom template, JS, CSS and pinned
manifest. Released together after a private backup. No changes to inventory,
offers, bookings, CRM, campaign settings or analytics. The full catalog is
still available through the finder. The separate Christmas block retains
its own eligibility and expiry.

## Maintaining the list

Update the ordered pairs in harmat_home_family_units and the matching
synthetic fixtures in 2026-12-27-test-home-picks.php together. Inspect both
plans in each pair before changing the Hungarian and Chinese captions.
Never copy a price or availability into the captions. A slot disappears
if neither public listing qualifies. The mobile view initially shows up
to three cards; desktop shows up to six. Do not re-enable the old homepage
rotation alongside the curated list.

## Release checks

- PHP lint, JS syntax, manifest hashes, synthetic replacements and omissions,
  finder, apartment choice and property tools checks passed.
- Compared public inventory before and after the switch: 124 records, 77
  available, no differences. Verified protected file hashes.
- Chrome at 1440 and 390 CSS pixels in HU and ZH: homepage, language switch,
  gallery, budget and room criteria, finder links, plans, mobile expansion,
  property links, virtual selectors, cookie banner and inquiry entry.
  No inquiry submissions. Local expiry check also covered 320 and 1200.
- Follow-up outside the homepage release: A1-4-L5 nests its cookie settings
  button inside .opal-wrapper. It overlaps the mobile inquiry link in both
  languages. An isolated CSS check extending the existing static positioning
  to that wrapper passed at 320, 390 and 1440, including reopening settings
  and checking the selected unit. Not applied to the live property template.

## Recovery

Use the private home-focus release receipt to verify the five deployed
hashes before restoring the five originals as a set. Stop on drift; never
restore inventory or overwrite unrelated updates. Purge page caches,
verify manifest pins, then repeat the homepage checks in both languages.
The pre-release source reference is d20fb48.
