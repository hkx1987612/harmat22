# Private CRM Android release channel

Release: 1.0.9-test, version code 10, package hu.harmat22.crm.mobile. The first
update-aware APK is installed manually from NAS; 1.0.8 has no in-app entry.
The signed-in Settings menu has Check for updates in Chinese and Hungarian.
User action is required for Android installation. No public APK URL, silent
install, background polling, or change to CRM records and business actions.

The two GET/HEAD operations are
`/sales/?crm_app_update=manifest` and
`/sales/?crm_app_update=apk&v=<code>&sha=<sha256>`. They share the original
CRM sales authentication, roles and initial-password checks. Client requests
use a fixed HTTPS origin with no redirects. The active approved manifest and
versioned APK are in an owner-only directory outside the web root. The server
pins downloads to the current release and verifies file size and SHA-256.
The app also checks size, digest, manifest/actual package version, minimum
SDK and same signer before opening the Android installer. Keep the existing
signing identity and increment the version code for each later release.

Verified: package signature, no debug fixtures in release, original 1.0.8
covered by 1.0.9 without uninstalling on an Android 15 emulator; synthetic
same-signer higher package reaches the Android confirmation, then cancellation
leaves the old version installed. The live route returned the approved manifest
in an existing company CRM session. Separate server tests checked manager/staff
access, guest/agent denial, stale-version and wrong-hash rejection and exact
file readback. The private NAS copy was verified. No physical phone installation.

Recovery snapshot:
`/home/harmath2/codex-backups/crm-app-update-20261211-101533Z-49ace1be`.
The deployment runner backs up the actual live source, restricts the patch to
the update routing block, preserves live differences, and rolls back if
readback fails. To suspend distribution without affecting installed apps,
make the private active manifest unavailable. To fully revert, restore the
backed-up controller only if the release manifest's hashes match and remove
the update helper after confirmation. Retain the approved APK on NAS. Do not
revoke user sessions or restore CRM records.
