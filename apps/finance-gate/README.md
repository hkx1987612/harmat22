# Private finance viewer

Standalone private route with a dedicated Chinese login screen. Deploy only index.php, access.php, login.php, signin.php and screen.php together to /finance/. Back up the current route outside the document root before replacing it. The operator maintains a non-public directory (0700) for access.json, the CLI receiver, private compressed releases (0600), and login/ including sessions/. Never put the receiver, data, account entries, keys or backups into the web root or source control.

An approved WP login must match both its user ID and the digest of its login name, have the administrator role and manage_options, and pass wp_authenticate. A separate finance-only reader can be enrolled using a private Argon2id credential in login/reader.json. It grants no WP privileges. Five consecutive failures lock the finance login for 15 minutes. A successful login resets the counter.

The private path uses an independent eight-hour server-side session, a scoped browser cookie and per-session tickets on same-origin POSTs. Access is rechecked on every request. Responses are private and non-cacheable. Sign-out ends only the finance session. No public page changes, rewrite rules, sales-role grants, privileged login shortcuts or ledger write methods.

The user's local manual updater reads the verified source tables, recomputes balances, removes sensitive source fields, builds the browser export locally and publishes it using the existing authenticated site maintenance transport. No inbound sync endpoint. Login and Refresh read the latest verified website release, not Huoban. No agent or cron task.

Verify the live hostname and HTTPS, the standalone signed-out form, unauthorized POST rejection, restricted roles, allowlist, checksum, both layouts, sign-out and Back. Test lockout with isolated fixtures only. For data rollback verify the checksum and atomically restore previous.json to current.json. For UI rollback restore the complete previous route from its private backup; do not mix versions. Do not touch WP, the sales CRM or the accounting tables.
