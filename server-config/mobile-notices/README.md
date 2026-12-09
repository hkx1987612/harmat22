# Mobile Website Inquiry Alerts

Staged only: this directory is not loaded by WordPress. Deploy explicitly and
only after backing up the live configuration and verifying the cache exclusion
for the exact `/sales/?harmat_mobile_notice=1` endpoint. Roll back by removing
the companion plugin; no CRM data migration is needed. Verify on a staging
instance with the site's actual authentication, host firewall and caching
before enabling for staff. Do not insert test inquiries into production.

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
