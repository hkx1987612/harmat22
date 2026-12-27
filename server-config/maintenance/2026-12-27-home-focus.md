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
  button inside .opal-wrapper. It overlapped the mobile inquiry link in both
  languages. An isolated CSS check extending the existing static positioning
  to that wrapper passed at 320, 390 and 1440, including reopening settings
  and checking the selected unit. See the separate stylesheet fix below.

## Follow-up: first interaction and featured clicks

The mobile sales stylesheet now also handles the theme wrapper above.
The settings button remains usable at the bottom of the page. No cookie,
consent, contact, offer or appointment handling was changed.

The existing consent-gated funnel transport now accepts a distinct pair
of fields (featured, device). Both plan and detail links count. Only the
current curated units are eligible, including replacements. On the homepage
only, bind this script before the first touch, not after delayed scripts
start loading. Sending still requires the current analytics consent.

For a read-only review use the site's options table and a prepared LIKE
prefix via $wpdb->esc_like('harmat_featured_').'%', reading only option_name
and option_value. Keys end in YYYY-MM-DD_UNIT_DEVICE (Budapest date).
The value is an atomic click count, never a unique visitor or lead count.
Keep replacement units and mobile, desktop and other separate. No join key
or attribution to an inquiry is stored. The first date is partial. An absent
key does not prove a listing was displayed. Retention uses the existing
scheduled cleanup with a 32-day cutoff. No automatic changes to ranking.

Check the sibling test-inquiry-funnel.php and .py fixtures, both locales,
the direct link to #hhf-apartments-title as the first interaction, and
A1-4-L5 with cookie settings reopened. Intercept the beacons locally; do not
send synthetic visits, offers or leads to production. Roll back this update
in reverse order (first-interaction receipt, then counters receipt) before
any older homepage rollback. Check hashes and inventory at each step.

## Post-holiday home handover

The approved home categories are now staged on the site. Show them at
2027-01-01 00:00 Europe/Budapest (2026-12-31 23:00 UTC), using the existing
promotion deadline. Earlier responses contain an inert template using the
regular prices; open tabs handle the deadline, visibility and page restore.
After the deadline, render the categories directly. The old promotion owns
its own expiry; remove its navigation link from both sticky header copies.

Derive counts and starting prices from current public stock. Never infer
garden access from the floor alone. Use the reviewed A4-F-L3/A3-F-L3 plans.
Use the three-room finder only when every matched unit has two bedrooms;
otherwise link to an individual verified unit. Omit empty categories.

Checked the transition and fresh post-deadline render in HU/ZH and simulated
the boundary in Chrome against deployed HTML at 390 and 1440 CSS pixels.
Do not move the production clock or modify prices to test. Recovery: the
private themes receipt for the loader, manifest, CSS and JS together,
checking hashes first; pre-release source a41c5a7. Purge caches and verify
public inventory again. No operational data restore.

## Recovery

Use the private home-focus release receipt to verify the five deployed
hashes before restoring the five originals as a set. Stop on drift; never
restore inventory or overwrite unrelated updates. Purge page caches,
verify manifest pins, then repeat the homepage checks in both languages.
The pre-release source reference is d20fb48.
