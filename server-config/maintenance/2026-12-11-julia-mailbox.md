# Julia CRM mailbox

The existing manager-only sales portal now links to
`/sales/?view=mailbox&account=julia`. Existing sales staff and guests cannot use
this view. Chinese and Hungarian labels are supported.

The approved business mailbox uses the existing hosting account's local
Maildir access. No mailbox password, new login, or permission reconfiguration
was needed. The fixed, private reader serves Inbox and Sent, 30 entries per
page, with safely escaped plain text. It never writes to Maildir, opens
attachments or remote images, modifies read flags, or calls the sales sender.
The controller rejects submissions before any send operation. No message
content was exported or persisted by this release.

Deployment: `python server-config/maintenance/2026-12-11-deploy-julia-mailbox.py`.
The runner checks the reviewed live baseline, backs it up, tests fixture
parsing and page boundaries, lints both PHP files, verifies real role gates,
and rolls back a failed deployment. The live public login response did not
disclose the mailbox and was marked no-store. An already-authenticated
manager browser verified the Inbox, Sent and message detail. Existing sales
compose and the forwarding hash remained unchanged. No test mail was sent.

Recovery snapshot: `/home/harmath2/codex-backups/julia-mailbox-20261211-063038Z-55eb641c`.
For later rollback, first compare the live controller and backup against
their hashes in the release manifest. Restore the backed-up controller
atomically with its recorded metadata, then remove only the matching Julia
view and private reader. Do not restore or change any mailbox data,
permissions, forwarding rules, or sales credentials.
