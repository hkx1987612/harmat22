# Harmat CRM Android - Connected Read Client

Native Android9/API28+ application, package `hu.harmat22.crm.mobile`.
Separate from the existing offline preview and older maintenance app.

Current internal test version: `1.1.3-test` (versionCode 14). Same package and
private signing identity as 1.1.2-test. The existing biometric vault, seven-day
inactivity record and screenshot preference are retained on update.
The optional manager traffic breakdown needs the staged CRM web report to be
enabled. Until then the installed app uses the existing daily traffic view.

The manager inbox can display the server's pre-generated synthetic HU/ZH mail
samples separately from live messages. Sales demo drafts are editable in memory
only; the Julia account never offers a draft. No send, model or IMAP request
is made when opening a sample. The live reader is separate, as described below.

On Enquiries, managers with an existing attribution report link can open
the CRM's default 14-day breakdown. It shows the report dates, records,
deduplicated confirmed customers and unmatched sources, not ad click counts.
No new campaign inference is done on the phone. Unknown or inconsistent
report totals are not silently replaced with zero. Sales deals are sorted by
last update. A viewing stage is not proof of an actual visit.

Inventory matches the public /lakaskereso/ sale cards to authorized CRM rows
by exact unit, availability, public price and expiry. The catalog GET sends
no CRM session header. The optional selector and gross price order are
available with verified data. Failure leaves inventory readable and marked
unverified. Neither price source nor any customer document is written.

## Connection

The application reads the existing authenticated `/sales/` HTML using jsoup,
not a new CRM business-data API. The optional notification endpoint is
maintained separately under `server-config/mobile-notices`.
It displays only what the signed-in account's existing server-side object/role
checks already return: overview/daily visits, enquiries, client files, sales
deals and apartment inventory. The app has no business POST, edit, delete,
quote/PDF, booking, export or customer-file download action. A phone-side view
does not create a new server read-only role; the account retains its normal
website permissions. Do not describe a hidden WebView button as authorization.

On the overview, the mailbox button follows the server's manager-only
navigation. Both Sales and Julia have Inbox, Sent and plain-text message views
in the app; Julia also supports paging and remains read-only. Only server
preview links for this exact account/folder/message/part are eligible. The
user can open images and PDFs up to 8 MiB in an isolated Android service.
The private descriptor is unlinked before writing. There is no external viewer,
remote image fetch, message link handling, send operation or arbitrary URL.
On opening an inbox message the authenticated reader uses the server's signed
message ticket for a fixed GET back to the same CRM. Only the server calls
OpenAI with the prepared message body. The interface language (HU or ZH)
selects the translation and summary. Sales suggestions can be edited in memory
and copied manually, never sent by the app. No suggestions for Julia or sent
mail. ML Kit Translate remains a separate local option.
Mail is not cached in the app;
the mail view and its navigation state are dropped when the app locks.

An isolated WebView is used only for the existing first-time account sign-in.
It does not expose the CRM as an alleged read-only website wrapper. Authenticated
cookies move to an in-memory native reader; the WebView is destroyed and its
cookies/cache/storage cleared. Only the exact HTTPS harmat22.hu origin is used;
no SSL-error override, arbitrary URLs, JS bridge, third-party auth or subresource
cookies, or business navigation in the login view. Initial password changes/security challenges unsupported by this
isolated login should be completed by the user in the official website first.
The WebView identifies those redirects and offers the official login in the
browser without transferring credentials. Native reads start only after an
allowed sales-page load finishes and the first-party cookie is visible.
Android Autofill sees the account and password fields on the official origin.
The locally rendered form cannot submit. Only the native Login button serializes
the fields to the official login POST with the server nonce. Credentials exist
only transiently when encoding that request and are not logged or stored by the
app. Chrome settings are unchanged.

CRM reads are fixed GETs for five CRM views, the manager report, and the two
allowlisted mailbox readers, bound assistant requests and previews, without automatic
redirects, disk response caching or arbitrary query parameters. Existing
`sales_lang` selection uses the portal's normal language-preference behavior.
Confirmed session expiry or unauthorized role returns to sign-in. A network
error, unexpected redirect, or generic access denial does not erase the sealed
session. Unknown HTML fails visibly rather than silently showing stale/demo/zero
customer data.
HTML changes can require an app update; this adapter is not a stable API contract.
List parsing pins the known HU/ZH semantic column order (including optional
deal commission) and the exact empty-state panel/text for each view. Unknown
headers, misplaced empty widgets and empty placeholder tables fail closed.

## Fingerprint And Privacy

- The optional recovery vault uses an auth-per-use Class3 biometric AES256/GCM
  key and the system BiometricPrompt CryptoObject. No app fingerprint collection.
  Successful authorized CRM use also refreshes an encrypted recent-session
  record tied to that vault and to the unlocked phone. Returning before seven
  days of inactivity normally rechecks the server without an app fingerprint
  prompt. The device must have a secure lock screen. If the device key cannot
  be used (including some OEM/OS lock configurations), fingerprint is required.
- App background/screen-off clears decrypted records and cookies, dismisses
  dialogs, and cancels pending reads. The foreground can only restore via a
  fresh trusted record and another server read, or explicit authentication.
  After seven idle days or manual lock, use the fingerprint recovery path.
  Cancellation stays locked. Clock rollback or inconsistent boot metadata
  blocks automatic restore; server expiry still requires normal sign-in.
- All application dialogs are tracked/dismissed on lock; actions carry their
  screen generation. Login WebView and biometric callbacks also carry an owner
  identity/epoch so an old cancellation or error cannot finish a newer operation.
- New biometric enrollment, key invalidation, missing keys or decryption failure
  require account sign-in again. Biometrics never bypass server session expiry.
  The existing portal's optional Remember me setting can reduce sign-in frequency.
- Switching accounts discards the previous local biometric session first.
- No application-managed customer cache, plaintext saved native auth session,
  analytics SDK, cloud backup, device transfer or saved Activity/WebView state.
  Android's WebView can temporarily write login cookies in its private sandbox;
  they are cleared on login completion/cancel and app startup. Do not claim a
  forensic guarantee that the system WebView never writes plaintext internally.
- Production screenshots are off by default. Choose Settings > Screenshot
  settings while signed in to permit system capture of open CRM pages.
  Screen recording may also become possible while capture is enabled; the app
  does not take or store screenshots itself. Sign-out resets this preference.
  Lock and background reapply FLAG_SECURE; Android13+ separately disables the
  recent-task screenshot. Device or enterprise restrictions still apply.
- Local sign-out removes this device's stored session/key; it does not revoke
  other website sessions. Server role revocation/logout is honored by next read.
- No phone contacts, location, microphone, camera or external-storage permission.
  A network connection and an available CRM server are required.

## Optional Inquiry Alerts

The official site now serves the opt-in notice endpoint. No app upgrade is
necessary to turn it on from settings; allow the Android notification prompt.
The production server is checked, but first real delivery must be confirmed on
the opted-in phone.

Only a signed-in sales manager may opt in. Android polls a dedicated endpoint
on its periodic schedule (configured at 15 minutes; execution can be deferred).
It uses a separate Keystore-encrypted token, not the CRM session. The response is
an inquiry cursor only; notifications contain no customer details and open the
locked inquiries view. Pairing is the sole notification POST, and does not
create an inquiry or modify customer records. A later pairing replaces the
earlier pairing for the same manager. When the bound session expires or is
revoked, sign in and enable notifications again. This is not instant push.

## Private Updates

With 1.0.9 or later, in the signed-in app, open Settings > Check for
updates. Metadata and APK reads use the fixed authenticated company CRM
endpoint, without redirects or any URL from the manifest. Only a strictly newer
compatible release with the same package and signing certificate, matching
size and SHA-256, can be passed to Android's installer.

The installed version controls the upgrade experience: 1.0.9 and 1.1.0 still
require manual installer confirmation to install this build. Starting with
1.1.1, the user explicitly chooses Update now for each new version. The app
reports downloaded bytes, then checks the signed package and prepares an
Android PackageInstaller session constrained to the current package. Only
that session receives the verified APK. Cancel or leave before commit to
stop the operation. There is no polling, remote trigger or unattended download.

Android 12+ may allow the self-update to complete without another tap after
the user grants installation-source permission. Older Android versions and
devices requiring additional consent use the system confirmation screen.
The app may close during replacement. Reopen normally instead of uninstalling.
UpdateSmoke runs exclusively against synthetic emulator packages; it checks
permission denial, progress, cancellation, mandatory confirmation, and an
actual same-signer self-update on a compatible emulator.
Private distribution operation and rollback:
`server-config/maintenance/2026-12-11-crm-app-update.md`.

## Build And Test

PowerShell7+, JDK17, Gradle8.10.2, AGP8.7.3, SDK35. HTML parser pinned jsoup1.18.3 from
Maven Central for compatibility; it is not claimed to be the latest release.
Existing offline preview sources are unchanged. Native Android biometric APIs
avoid adding another authentication service or handling raw biometric templates.
The release includes the jsoup MIT notice in `assets/THIRD_PARTY_NOTICES.txt`
and the AndroidX license in `assets/ANDROIDX-LICENSE.txt`.

```powershell
php tests/MobileFixtures.php
gradle :mobile:assembleDebug :mobile:assembleRelease :mobile:lintRelease --offline --console=plain
./tests/MobileSmoke.ps1 -OutputDirectory C:/path/to/ignored/qa
./tests/MobileSmoke.ps1 -Compact -OutputDirectory C:/path/to/ignored/qa-compact
./tests/EdgeSmoke.ps1 -OutputDirectory C:/path/to/ignored/qa-edge
./tests/BiometricSmoke.ps1 -OutputDirectory C:/path/to/ignored/qa-biometric
./tests/InquiryNoticeSmoke.ps1
./BuildMobile.ps1 -OutputDirectory C:/path/to/ignored/1.1.3-test
./tests/ReleaseLoginSmoke.ps1 -OutputDirectory C:/path/to/ignored/qa-login
./tests/ReleaseLoginSmoke.ps1 -Compact -AutofillFields -OutputDirectory C:/path/to/ignored/qa-login-compact
./tests/PrepareUpdateFixture.ps1
# Install the resulting .qa - not the signed production package - on the test emulator.
./tests/UpdateSmoke.ps1 -OutputDirectory C:/path/to/ignored/qa-update
```

The fixture generator uses the existing offline WP harness and CURRENT portal
renderer, producing 20 role/language/view cases plus 24 synthetic mailbox
variants, never a production connection.
Debug fixture assets are generated/ignored; release excludes them. Debug package
`.qa` cannot replace the signed user package. Demo intent has no effect in release.
The update fixture builds a same-signature debug APK with a higher version code
and verifies the user-facing system confirmation without approving installation.
`MobileParserTest.java` tests schema, role output, totals and URL/cookie policy
against those fixtures. Native UI tests require an emulator, never a real phone.
BiometricSmoke assumes a disposable emulator with a synthetic fingerprint already
enrolled (ID1 by default). It exercises return and restart within the window,
synthetic seven-day expiration, explicit lock, capture settings and sign-out.
Restore the original emulator PIN/enrollment after testing. SessionIdleTest can
check timestamp boundaries and rollback independently of Android.
ReleaseLoginSmoke requires a fresh installed release profile without saved real
sessions; it checks the public login page/scroll/focus/cancel without entering
credentials or submitting a form. The WebView alone owns login-page scrolling.
EdgeSmoke checks background settings/confirmation cleanup and offline login;
its320dp/200% screenshot still needs actual visual review. Navigation uses
content-driven height with a66dp minimum and wrapping labels, not a fixed height.
`CallbackOwnerTest.java` tests deterministic old-A/new-B callback ordering in
plain Java; it is not a claim of complete OEM biometric race certification.

Phone releases package ARM64 and ARMv7, debug targets x86_64 emulators.
Compress dex and JNI libraries to stay under the 16 MiB private channel cap.
Resolve the pinned ML Kit dependency and Kotlin BOM once before offline builds.
BuildMobile creates/reuses a private RSA3072 signing identity under the current
Windows user's LOCALAPPDATA/HarmatCRM/Signing. Its password is Windows-DPAPI
protected; neither key nor password enters Git or the APK. Preserve that local
identity for future updates. No Play Store account, fee or publication is used.
APK filenames are derived from the unsigned manifest version; output defaults
to the ignored1.0.1 delivery directory. Previous signed packages are preserved.

Runtime validation on API35 does not certify every Android9+ physical device.
First actual company login and fingerprint enrollment on the user's phone remain
acceptance steps. Do not claim real client records were verified using fixtures.

Official references:
- https://developer.android.com/identity/sign-in/biometric-auth
- https://developer.android.com/privacy-and-security/keystore
- https://jsoup.org/
