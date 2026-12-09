# Mobile Website Inquiry Alerts

The companion plugin is live at `wp-content/mu-plugins/zz-harmat-mobile-inquiry-notices.php`.
Use `python server-config/mobile-notices/deploy.py --deploy` only for an
authorized new install. The release guard records prior absence, tests the
production WordPress runtime in a read-only transaction, and verifies the
exact `/sales/?harmat_mobile_notice=1` endpoint denies anonymous requests
without caching. The app still needs an explicit opt-in and device permission.
Do not insert test inquiries into production.

Release backup: `/home/harmath2/codex-backups/mobile-inquiry-notices-b2293d5ef1c24de4832df1068e8af746`.
Rollback uses `deploy.py --rollback <exact backup path>` and only removes the
matching plugin bytes. No CRM data migration or database restore is needed.

- A manager explicitly pairs in the app using a verified first-party session.
  Pairing stores one hashed token per manager as private WordPress user meta.
- A notice token returns only the latest supported website inquiry ID as an
  opaque cursor. It cannot retrieve or modify a lead, quote or appointment.
  The app starts at the current cursor and never alerts on old inquiries.
- The token is bound to the manager, WordPress session, password state and
  expiry, capped at 14 days. Re-pairing replaces it. Local disable removes it
  from the phone; server-side logout/revocation also invalidates it.
- Android schedules periodic checks; more than one new inquiry between checks
  can produce one generic notification. It is not a real-time push channel.
- Do not log request cookies, notice tokens, or pairing response bodies.

Offline verification: `php server-config/mobile-notices/test-inquiry-notices.php`.
