# D3 Docs / licenses / listing — lane report (phase 3, 2026-12-28)

Docs-only lane. No code edited, no commit/push, nothing paid, no store
or provider account touched.

Files owned and delivered:

- `LICENSES.md` — new "Optional cloud providers and self-hosted sync"
  section from S10 §6 findings
- `README.md` — rewritten to current 0.4.0 state
- `docs/LISTING.md` — new store-listing draft
- `docs/RELEASE.md` — checklist state + privacy/listing sections updated
- `docs/lanes/D3-docs.md` — this report

Read first, per task: `docs/lanes/S10-cloud-providers.md` (§6 license
findings), `LICENSES.md`, `README.md`, `docs/RELEASE.md`,
`docs/REGISTRATION-CLOUD.md`, `STATE.md`. Cross-checked against the
tree as landed: `package.json` (0.4.0), `android/app/build.gradle`
(versionCode 4), `AndroidManifest.xml` (RECORD_AUDIO,
MODIFY_AUDIO_SETTINGS, INTERNET), `server/README.md` (PocketBase MIT,
binary fetched at deploy, no client adapter yet),
`docs/lanes/C1-cloud-ui.md` + `src/components/SyncPanel.tsx` (WebDAV
wired with Keystore credential store; provider Connect disabled —
"setup needed" / "not wired yet"), Gradle wrapper properties (9.8.2),
`docs/lanes/L1-toolchain.md` (JDK 21 path, `truststore-jdk21.jks`),
dataset assets on disk, and `scripts/verify-apk.sh` defaults.

## 1. LICENSES.md

- Drive/Dropbox/Firebase entries from S10 §6: no SDK embedded (original
  REST client code; no `google-services.json`), no keys/IDs/secrets/
  bucket embedded, encrypted-bundles-only, optional/never-mandatory,
  nominative trademark use only, no logos. Per-provider ToS and
  verification flags kept as flags, not legal conclusions: Google APIs
  ToS + User Data Policy/Limited Use, `drive.appdata` scope
  classification and consent-screen verification/privacy-policy URL;
  Dropbox Developer Terms, development-status linked-user cap and
  production approval, branding guidelines; Firebase ToS/Google Cloud
  terms, Spark-vs-Blaze free-plan eligibility flag (verify before
  promising free), per-user security rules load-bearing. Coordinator
  must verify each against current terms before public release.
- WebDAV note (original client; server license never enters APK) and
  PocketBase MIT as server package only (`server/`, binary fetched at
  deploy/checksum-pinned, never committed, not in APK, no hosted
  instance, no client adapter yet).
- CMUdict/WordNet entries re-confirmed against the shipped notices:
  `cmudict-LICENSE.txt` matches the recorded BSD-2-style grant/commit;
  `wordnet-LICENSE.txt` + TSV `#` header match the Princeton 3.1
  grant/SHA/no-advertising condition; `public/wordnet.tsv` is
  10,569,032 bytes on disk as recorded. Confirmation note added.

## 2. README.md

- Version corrected 0.2.0 → 0.4.0/versionCode 4; removed stale
  "no cloud / no network calls" framing. Off-device-verified vs
  on-device-pending stated up front.
- Feature map table per docType (song flagship; novel/poem/
  screenplay/journal/general) plus all-types tools, export set
  (TXT/MD/DOCX/PDF/EPUB/JSON, Fountain screenplay-only), analysis
  honesty rules (estimated labeling, overrides, no guessing).
- Cloud posture: bundle export/import + WebDAV wired; Drive/Dropbox/
  Firebase setup-needed with Connect not wired (never fake-connect);
  PocketBase server package only. Encrypted-only, keep-both,
  no VersoPad account/server.
- Privacy posture: on-device SQLite, private-entry encryption,
  permission justifications (RECORD_AUDIO runtime-only, INTERNET
  sync-only, cleartext forbidden), no analytics/ads/tracking.
- Build/run/test accurate to tonight: Node 24, Temurin JDK
  21.0.13.1+2, Gradle 9.8.2 wrapper (explicitly not the 8.7 install),
  AGP 9.4.1, SDK/build-tools 37, NDK r27c, `truststore-jdk21.jks`
  env block, `npm run dev` fallback caveats, CMUdict **and WordNet**
  regeneration commands (`--offline`/`--check`, SHA pin, 0.3.0
  snapshot exclusion note), verify-apk env overrides (script defaults
  still expect 0.2.0/2 — flagged in README; script not in D3 ownership).

## 3. docs/LISTING.md (new)

Title, ≤80-char short description, full description, feature bullets,
category/rating/contact/price as pending-Jane items (no invented URL,
email, or price), privacy/data-safety answers draft (no developer
collection; optional user-directed encrypted transfer disclosed
accurately; HTTPS-only; deletion; no accounts), RECORD_AUDIO/INTERNET
justifications, 9-shot screenshot shot-list (real device, original
sample text, no third-party lyrics/logos), and a pre-submission
honesty checklist. Device-unverified items (mic/beat, WebDAV real
server) and pending items (provider sync, privacy URL) are marked
inline; explicit "not to claim yet" list included.

## 4. docs/RELEASE.md

- Header update: listing draft exists, 0.4.0 state, unsigned verified,
  signing + on-device acceptance pending.
- Checklist now carries state: checked = 0.4.0 version bump, 616/616
  tests/typecheck/build at checkpoint, unsigned R8 release verified;
  unchecked gates with owners = final license audit + provider-terms
  verification, Jane on-device acceptance, R8 smoke test, Jane
  signing (no keystore exists; no agent creates one), mapping archive
  from the signed build, secrets check, data-safety re-verification,
  listing completion (contact/privacy URL/price/screenshots/
  submission), provider registration/wiring only if shipping enabled.
- Privacy section corrected from the stale "no uses-permission
  entries" to the actual 0.4.0 permissions with justifications;
  listing stub replaced with pointer to `docs/LISTING.md`.

## Verification

No tests needed (docs only). Markdown/link check run over the five
owned files: every backticked repo path and relative reference checked
for existence on disk. Result: no broken Markdown links; all
backticked paths exist except `android/keystore.properties` in
`docs/RELEASE.md`, which is intentionally absent (gitignored secret
file Jane creates at signing time — the doc describes creating it).
No broken relative links introduced. Concurrent lanes had other files
modified in the tree during this lane; D3 touched only its five files.
