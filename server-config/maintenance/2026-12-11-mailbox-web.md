# Web CRM mailbox layout and search

Only the existing manager-only sales mailbox view changed. The Android app,
sales SMTP and archive transport, quote/appointment flows and forwarding are
unchanged. Julia remains read-only. The Android HTML contract keeps the outer
panel, direct list links, page parameters and direct article paragraphs.

The web UI uses a sidebar, a persistent mail list and a reading pane. Search
can match sender or subject quickly or combine sender, subject and inclusive
Budapest dates. When first used, search loads at most 300 recent header
summaries for the selected folder and mailbox. No body or attachments are in
that response. The private no-store route checks the existing manager gate
and binds its nonce to the mailbox, folder and manager session. Search terms
are filtered in the browser, never passed in URL parameters; filter fields
persist in the same browser tab for 15 minutes under the session-bound key.
The interface reports when the 300-message limit applies.

The existing on-device translation controls are now above the message body.
No new translation service or data sharing was enabled. The installed browser
can display a compatibility notice if its Translator API is unavailable.
Attachment access policy, file-type checks and bound tokens are unchanged.
The attachment response now leaves the portal HTML buffer and sends an exact
byte length; this corrected an empty HTTP image response found in live QA.

Verification: synthetic PHP/Chromium search, folder scoping, dates, forwarding
preservation, unchanged send tests, translation toggle, attachment fixtures,
live guest/staff denial and Julia POST denial. Signed-in browser verified ZH/HU
on both accounts at desktop and mobile CSS widths; actual Julia image decoded
and PDF loaded in the native viewer. Sales compose rendered without sending an
email. No physical phone test. The browser's previous viewport was restored.

Main release rollback:
`python server-config/maintenance/2026-12-11-deploy-mailbox-web.py --rollback BACKUP`
with `/home/harmath2/codex-backups/mailbox-web-20261211-182728Z-7c551b12`.
The helper checks the release hashes before restoring files. The attachment
response has separate private snapshots `mailbox-preview-response-20261211-183242Z-4e4d38d6`
(original) and `mailbox-preview-response-20261211-183423Z-4c53535a` (before
buffer fix). For a separate attachment rollback, verify the live file hash
against the latter receipt and restore the original from the first snapshot,
preserving file permissions. No mail or forwarding data needs restoring.

## Larger Type and Flat Layout

Only `mailbox-web.css` was changed on the server. It is rendered inline on
private, non-cacheable mailbox pages, so no shared cache purge was needed.
Live signed-in checks covered ZH/HU desktop and phone-width layouts, including
reader type, column stacking and the read-only marker. The rollout verified
unchanged transport, attachment, translation and forwarding hashes.

To restore the previous appearance, use
`python server-config/maintenance/2026-12-11-deploy-mailbox-style.py --rollback BACKUP`.
Restore `/home/harmath2/codex-backups/mailbox-style-20261211-191811Z-caa2bf1b`
first, then `/home/harmath2/codex-backups/mailbox-style-20261211-191616Z-85b15ae7`
to restore the layout from before this style release. Both steps check hashes
before replacing the stylesheet and leave the mailbox data untouched.
