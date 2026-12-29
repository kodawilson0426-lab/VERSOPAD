# Cloud registration pack — Drive / Dropbox / Firebase

Prepared 2026-12-28. Registration itself must be done signed in as
Jane (his accounts, his terms acceptance) — everything below is ready
to paste so the session takes minutes. Adapters stay optional;
encrypted bundles only.

**Free paths first ($0, no billing account):** WebDAV (your own
server), PocketBase (self-hosted), Google Drive, and Dropbox below
all work without linking a billing account. **Firebase is the
exception** — see its section: Cloud Storage for Firebase requires
the pay-as-you-go Blaze plan with a billing account linked, so under
a $0 / no-billing constraint Firebase Storage is ineligible. Do not
register Firebase expecting the free Spark plan to cover Storage.

## Shared values
- App name: VersoPad
- Package: com.coldakoda.versopad
- Debug signing SHA-1: a5:6a:f0:da:de:7a:63:5f:6c:95:7d:9d:50:28:03:c8:14:57:c3:91
- Debug signing SHA-256: 08:ba:b2:ef:6a:bf:08:c3:e8:22:35:67:09:21:26:1f:4d:5a:69:74:95:0c:25:41:51:ef:ec:b9:53:14:ae:dd
- Release SHA-1/SHA-256: add after Jane creates the release keystore
  (M9, secure entry). Register debug now, release later in same projects.
- Description: Local-first creative writing studio. Optional encrypted
  backup/sync of the user's own writing to their own cloud account.
- Privacy note: writing is encrypted on-device before upload; VersoPad
  servers (none) never receive plaintext or keys.

## Google Drive (Google Cloud Console)
1. Create project "VersoPad".
2. Enable Google Drive API.
3. OAuth consent screen: External, app name VersoPad, support email
   Jane's; scopes minimal: drive.appdata (hidden app folder) preferred,
   drive.file only if user-visible folder is wanted.
4. Credentials → OAuth client ID → Android: package + debug SHA-1.
5. Keep consent screen in Testing with Jane as test user until release;
   verification only needed for public launch with sensitive scopes.

## Dropbox (Dropbox App Console)
1. Create app: Scoped access, App folder access (not full Dropbox).
2. Name: VersoPad (if taken, VersoPad by colda koda).
3. Permissions: files.content.write, files.content.read,
   files.metadata.read (app folder only).
4. OAuth redirect URI (exact, adapter config must match):
   `com.coldakoda.versopad://oauth/dropbox`
   (Google, if a web-type client is used instead of Android type:
   `com.coldakoda.versopad://oauth/google`.)
5. Development status is fine for Jane's own use; production approval
   only needed beyond 500 linked users.

## Firebase — requires Blaze billing; skip under $0/no-billing

Corrected 2026-12-28 (lane IC, per G7 verification): **Cloud Storage
for Firebase is not available on the free Spark plan.** Google ended
Spark bucket access (new buckets Sep 2024, all buckets Feb 2026).
Storage requires the pay-as-you-go **Blaze** plan with a **billing
account linked**; Blaze includes a no-cost quota in some regions,
but that is not a promise it stays free — usage beyond quota, or a
region without it, bills the linked account. Under Jane's $0 /
no-billing constraint, Firebase Storage is therefore **ineligible**;
use WebDAV, PocketBase, Drive, or Dropbox instead (above / in-app).

Only if Jane explicitly decides to link billing anyway:
1. Create project "VersoPad" and upgrade it to Blaze (billing account
   linked). Set a budget alert first; verify the bucket region's
   no-cost quota terms in the console before uploading anything.
2. Add Android app: package com.coldakoda.versopad + debug SHA-1.
   (The current REST adapter does not read google-services.json;
   download it only if a native Firebase SDK is adopted later, and
   keep it out of the public repo until Jane decides repo visibility.)
3. Enable Authentication (email/Google) and Cloud Storage;
   default-deny security rules, per-user paths only.
4. Only encrypted bundles stored; rules must never allow public read.

## After registration
- Put client IDs in local config (gitignored; google-services.json
  only if a native Firebase SDK is adopted later),
  flip adapters from "setup needed" to live, test sign-in + encrypted
  bundle round-trip on Jane's Note10+.
- Record project IDs (not secrets) in STATE.md.
