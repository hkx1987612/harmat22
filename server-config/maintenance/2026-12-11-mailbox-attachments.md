# Private CRM web mail previews

Managers can view attached JPEG, PNG, GIF, WebP and PDF files from the existing
Sales and Julia Inbox and Sent views. Embedded raster parts also appear as
attachments. Images open on click in the same page; PDFs open in the native
browser viewer in a separate tab. No caller-supplied URLs, SVG, HTML attachments,
or remote tracking images are rendered. Translation remains for message text,
not images or documents.

The preview links require an authenticated manager and a nonce bound to the
account, folder, message, MIME part and, for Julia, the listing page. Preview
requests do not send mail, change flags, or write mail state. Responses use
no-store, an allowlisted verified MIME type, no sniffing and same-origin
resource policy. The decoded attachment limit is 8 MiB; Julia additionally
caps the entire source email at 12 MiB. No Android changes.

Checks: synthetic browser PNG dialog and PDF viewer, Hungarian labels, HTTP
headers and rejected requests, nested MIME and isolated Maildir fixture,
production manager/staff/guest checks and unchanged compose/translation.
A bounded read-only look at recent actual mail verified a Julia image and
PDF. No previewable Sales attachment was verified in that sample. No mail or
attachment contents were sent, exported, persisted by the feature, or
committed.

Recovery snapshot:
`/home/harmath2/codex-backups/mailbox-attachments-20261211-070626Z-faacc17b`.
The deploy runner verifies the original and updated hashes and automatically
rolls back on failure. For a later rollback, use the private manifest. Restore
the CRM controller first, then its PHP readers and the private Julia runner,
using the recorded modes and hashes; finally remove the two matching
attachment helpers. Do not restore or change mail data, credentials, or
forwarding.
