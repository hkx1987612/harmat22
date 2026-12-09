# CRM traffic sources

Staged, not deployed. The authenticated sales overview and traffic details
render one manager-only snapshot. Android reads that exact overview via the
existing session; no separate public endpoint, ad changes, event writes,
customer attribution changes or new permissions. No GA4 credentials are sent
to the phone or the browser. Version 1.0.2 ignores the optional report markup.

Offline bilingual web preview and native debug fixtures:
`php apps/crm-android/tests/MobileFixtures.php`. Open the generated
`outputs/crm-traffic-sources-preview/zh.html` or `hu.html`. The counters are
synthetic, never a claim about actual campaign results.

Before any live activation, confirm the numeric GA4 property and the official
website's numeric stream, Hungary timezone, and a read-only identity for that
property. The measurement ID starting with G- is not the property ID. Use a
temporary access token with the analytics.readonly OAuth scope supplied via
the approved server's credential process, never in the repo or arguments.
`wp eval-file /private/path/refresh.php` runs a dry check with the environment
variables named in the script. Only the explicit `publish` argument changes
the non-autoloaded aggregate option, and only after all three queries succeed.
Do not install the fixture, preview files, refresh script or credentials under
the public web root. No scheduler is installed by this change.

Use the GA4 session metric, not clicks, views, users or qualified inquiries.
Today, 7 days and 30 days all end on the snapshot's Budapest date, including
the current incomplete day. Failed, stale, sampled or thresholded reports
are not zero traffic. Bare Facebook referrals do not prove paid vs organic.
Unknown traffic stays separate from known other sites. Page filters and
CRM inquiry reconciliation are outside this first panel.
