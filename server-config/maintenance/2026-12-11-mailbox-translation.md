# CRM web mailbox translation

The manager-only Sales and Julia message details may translate visible text
using the local browser Translator API. They never use a network translation
service or store the translated message. The browser may first download
language packs. Chrome 136 is not supported; it keeps the original usable and
displays an upgrade notice. The embedded desktop browser completed the tested
HU/ZH directions. No attachments or Android package were changed.

Verification:

- `php server-config/maintenance/2026-12-11-test-mailbox-translation.php`
  checks the two control languages and safe HTML-only plain-text extraction.
- Real browser translation of synthetic messages in both directions passed.
  Switching between original and translation leaves the original intact.
- Live web verification confirmed controls in both private mailboxes,
  staff/guest denial, Julia GET-only behavior, unchanged Sales compose and
  forwarding, and no-store login responses. No email was sent or exported.

Source backup:
`/home/harmath2/codex-backups/mailbox-translation-20261211-065012Z-38c4e2bc`.
The deploy runner automatically restores the prior state if verification fails.
For a later rollback, use the hashes and modes in the private release manifest.
Verify the current files match that release, atomically restore the three
backed-up PHP sources, then remove only the two matching translation helpers.
Do not restore or change mail data, credentials, or forwarding.
