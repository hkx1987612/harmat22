# Private finance viewer

This is a stand-alone route, not a WordPress content page. Deploy only index.php, access.php and screen.php to /finance/. Do not install the CLI receiver in a web directory. The authorized site operator maintains the private directory outside the web root (0700) containing access.json, the CLI receiver and immutable, private compressed releases (0600). Never track or publish that directory, private account entries, datasets or keys.

The access map is keyed by explicitly approved WP user ID with a digest of the login name; it is not a password. Both the administrator role and manage_options are also required. All report requests use an authenticated same-origin POST and a WordPress nonce. The entry page and HTML responses are private and non-cacheable. No public page changes, rewrite rules, sales-role grants, privileged login shortcuts or ledger write methods. HU and ZH entry text is equivalent. The private reviewed dashboard is Chinese.

The user's local manual updater reads the verified source tables, recomputes balances, removes sensitive source fields, builds the browser export locally and publishes it using the existing authenticated site maintenance transport. No inbound sync endpoint. Login and Refresh read the latest verified website release, not Huoban. No agent or cron task.

Verify the live hostname, HTTPS and the existing WP login redirect. Smoke-check the logged-out response, unauthorized POST 403, restricted role and allowlist checks, the checksum and both layout sizes. For data rollback verify the checksum and atomically restore previous.json to current.json on the server. For initial-route rollback move this new directory out of the web root into a private backup. Do not touch WP, the sales CRM or the accounting tables.
