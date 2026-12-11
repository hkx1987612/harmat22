# Manager-only CRM sales mailbox

- Released only the private `/sales/?view=mailbox` page after a single synthetic self-addressed message passed SMTP, IMAP inbox, and Sent archive checks. No customer was contacted. The synthetic message was retained as the check receipt.
- The existing `harmat_manage_sales` permission gates the navigation, listing, reading, composing, and SMTP submission. The server verifies the send nonce, fixes the sender, and claims the send token before SMTP so a retry cannot re-send it. No public mailbox endpoint was added. Message bodies are plain text and are not passed through CRM UI translation.
- Live checks used the actual manager and staff capabilities: manager link, Chinese inbox, Hungarian Sent, and compose; ordinary staff denied and no link; guests denied and HTTP returned a no-store login page. Thirty-seven offline assertions passed. No public website copy, ads, budget, or original Sieve forwarding rule was changed.
- The authorized mailbox credential is in the host's private pre-existing account area outside the web root with mode 0600. Neither credential bytes nor message contents are copied into Git, local reports, or backups. The release intentionally preserves the live controller's unrelated pre-existing differences from repository commit `2987547`.

Guarded rollback (restores only the pre-release CRM controller, removes the two release-owned adapters, and returns the mailbox configuration to the private staging filename):

```sh
python server-config/maintenance/2026-12-11-deploy-sales-mailbox.py --rollback /home/harmath2/codex-backups/sales-mailbox-20261211-061004Z-6fb38ee9
```
