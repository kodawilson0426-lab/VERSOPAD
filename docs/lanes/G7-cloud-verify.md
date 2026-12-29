# G7 — Cloud real-server verification + sync hardening (2026-12-28)

Scope: `src/sync/**`, `src/components/SyncPanel.tsx`, `server/**`,
`tests/sync.test.ts`, `tests/sync-providers.test.ts`,
`tests/wiring-sync.test.ts`, this note. No commit/push/version bump.
No accounts created anywhere external, no credentials sent anywhere
except to the two local scratch servers below (throwaway local
accounts). All scratch servers killed at the end; ports verified
closed.

## What was REAL vs double (exact)

**Real servers, local only:**

1. **WsgiDAV 4.4.1** (MIT; cheroot 11.1.2) installed into a throwaway
   venv at `/tmp/g7-venv` (nothing added to the repo), serving a
   filesystem root at `http://127.0.0.1:18080/dav/` with Basic auth.
   This is a real WebDAV implementation, not a mock: real
   PROPFIND/MKCOL/PUT/GET, real ETags, real 401/404/405.
2. **PocketBase 0.40.6** official release binary, downloaded from
   GitHub releases to `/tmp/g7-pb`, **SHA-256 verified** against the
   release `checksums.txt`
   (`0e1f6091…9373f  pocketbase_0.40.6_linux_amd64.zip: OK`).
   Two instances: one where the schema was imported then the
   `protected` flag flipped live, and a second fresh instance
   importing the shipped `server/pb_schema.json` as-is
   (`--automigrate=false`, scratch migrations dir).

Both were driven through the actual adapter code
(`WebDavSyncClient`, `PocketBaseProvider`) via a scratch vitest
harness in `/tmp/g7` (not committed): upload → download/decrypt
round-trip, keep-both conflict (fresh second device; remote bytes
asserted unchanged), wrong bundle passphrase → `DECRYPT_FAILED`,
wrong server password → `AUTH_FAILED`, ciphertext-only asserted on
every request body the adapters sent **and** by grepping the DAV
root and PocketBase storage on disk (no plaintext markers, bundle
header present). PocketBase additionally: wrong account password,
owner isolation (second account: empty list, view 404, download
`NOT_FOUND`), unauthenticated list returns empty.

**Doubles (labeled):** error injection a healthy server won't
produce on demand (403/409/507/500/302, malformed PROPFIND, hangs)
uses scripted `FetchLike` transports in `tests/sync.test.ts` /
`tests/sync-providers.test.ts`, clearly labeled as doubles. The
pre-existing in-test mock WebDAV / FakePocketBase remain, updated
where noted.

## Defects found on real servers (both fixed)

1. **WebDAV false conflict on every same-device re-upload
   (WsgiDAV).** WsgiDAV returns the PROPFIND `getetag` **unquoted**
   (`2728-…-881`) but the HTTP `ETag` header **quoted**
   (`"2728-…-881"`). The adapter stored the quoted form from PUT
   and string-compared it to the unquoted PROPFIND form → mismatch
   → keep-both conflict forever. The old in-test mock quoted both,
   hiding it. Fix: ETags canonicalized (`canonicalEtag`) everywhere
   they surface, compared by opaque part; `If-Match` sent only for
   strong quoted ETags (a weak `W/"…"` can never satisfy If-Match
   and would 412 forever, even after explicit overwrite).
2. **PocketBase ciphertext file was downloadable unauthenticated.**
   `server/pb_schema.json` left the file field `protected:false`;
   verified live that owner, other account, and **no account at
   all** could `GET /api/files/bundles/<id>/<filename>` and receive
   the ciphertext — owner-only API rules do not cover file
   downloads. Still encrypted, but needless exposure/offline-
   guessing surface, and `schema.md` claimed otherwise. Fix:
   `"protected": true` in `pb_schema.json`; client download now
   uses `POST /api/files/token` + `?token=` (180s, account-scoped;
   other account's token still 404s — verified), with a legacy
   fallback to the plain authenticated GET for deployments created
   before this schema. `schema.md`/`README.md`/`client-adapter.md`
   corrected, including: **public registration is ON by default**
   in PocketBase (`users` create rule starts empty) — lock it.

## Hardening (WebDAV error paths + PocketBase)

- **Redirects:** requests pass `redirect:"manual"`; a 3xx is a
  specific clean error, never success (a followed 301/302 rewrites
  PUT→GET). The native bridge ignores this and follows redirects
  itself, so WebDAV upload additionally **verifies after PUT** by
  reading the bundle back and comparing bytes exactly; mismatch →
  keep-both conflict, read-back 404 → clean error. Cost: one extra
  download per upload, deliberate.
- **Timeout:** per-request timeout (default 120s, configurable) on
  WebDAV + PocketBase, abort signal passed to the transport;
  timed-out PUT wording admits it may or may not have landed and
  names the keep-both check that settles it. SyncPanel's native
  transport now requests the bridge's 120s timeout (was 30s
  default via the httpRequest adapter path).
- **Status-specific errors:** 401 vs 403 (forbidden ≠ wrong
  password), 404, 409 folder conflict, 413, 423 locked, 429,
  507 out of storage/quota, 5xx — each plain-language, each stating
  nothing was overwritten. Shared provider `httpError` got the
  same treatment.
- **Malformed responses are errors, never guesses:** non-multistatus
  PROPFIND, empty multistatus, collection-where-file-should-be,
  href/name mismatch, out-of-range XML entities (previously a
  `RangeError` out of the parser), empty/oversize download body,
  and PocketBase non-JSON/malformed list responses (previously read
  as "no backup exists" → create-over risk).
- **Misc:** conflict-download race (remote vanishes mid-sync) →
  typed `CONFLICT` instead of misleading `NOT_FOUND`; collection
  listing uses trailing-slash URL (Apache mod_dav 301s the
  slash-less form) and rejects `..` segments; colon-in-username
  refused (unrepresentable in Basic auth); sync-state/deviceId
  length + control-char validation (multipart-injection guard);
  response-body read failure is `NETWORK_ERROR`, not empty text.

## Per-docType coverage (Jane: every milestone/workspace)

Sync/backup is whole-library and docType-agnostic by construction:
`encryptBundle` validates all six docTypes
(song/novel/poem/screenplay/journal/general) through one path,
private documents of **any** docType travel only as stored
ciphertext (unlocked private plaintext refused for every docType),
and `planImport` classification is identical per type. New tests
pin this: all six types × (plain + private-ciphertext) round-trip,
no title/body leakage in the bundle text, private-plaintext refusal
per type. WebDAV/PocketBase/provider adapters move the same bundle,
so coverage is uniform across transports and milestones.

## Error-honesty pattern (documented for reuse)

Written into `src/sync/providers/shared.ts` header: setup-needed
first-class with exact steps; typed errors with what happened /
what to check / what was NOT done; ambiguous outcomes admitted;
malformed success = error, never "empty"; transport errors generic
(no URLs/tokens/secrets); state advances only on verified success.

## Firebase Spark eligibility (verified, do not promise free)

Cloud Storage for Firebase is **not available on the free Spark
plan**: Google ended Spark bucket access (new buckets Sep 2024,
all buckets Feb 2026); Storage requires the pay-as-you-go Blaze
plan with a billing account linked, with a no-cost quota on Blaze
in some regions. The adapter setup text and SyncPanel copy said
"free Spark plan is enough" / "free tiers, no billing" — both
corrected to state the Blaze requirement and that VersoPad cannot
promise it stays free. **Coordinator action:** `docs/REGISTRATION-CLOUD.md`
(outside this lane's files) still says Spark + Cloud Storage and
must be fixed before Jane registers anything; under Jane's
$0/no-billing constraint Firebase Storage is effectively
ineligible — WebDAV/PocketBase/Drive/Dropbox are the free paths.

## SyncPanel responsive audit (Jane: all phones/tablets/foldables)

Static layout audit (no headless browser/device in this lane;
on-device visual verdict remains Jane's). Panel = single stacking
column inside the Library screen's centered 760px-max container;
no fixed widths in SyncPanel; actions wrap; inputs `width:100%`
border-box; text rem-based. Per size: 320×568 → card content
≈254px after parent+card padding, buttons wrap, inputs full-width;
360×640 / 412×915 same with more room; 800×1280 → capped 760px
centered, cards stack full-width; 915×412 landscape → same cap,
page scrolls, import plan list now capped `min(420px, 60dvh)` so
it cannot exceed screen height. Fixes applied: choice
(checkbox/radio) labels ≥44px tap target (was ~22px row), long
URLs/paths in hint/error/notice/meta text `overflow-wrap:anywhere`
(no clipping at 320px or large font scales), `minWidth:0` guards.
Buttons/inputs already ≥44px via `--vp-touch-target`. Font scale:
rem text grows, px targets stay ≥44px, wrapping absorbs growth.

## Tests actually run

- Real-server harness (scratch, `/tmp/g7`): WsgiDAV suite PASS,
  PocketBase suite PASS on both instances (incl. fresh import of
  shipped schema with `protected:true`).
- `npx vitest run tests/sync.test.ts tests/sync-providers.test.ts
  tests/wiring-sync.test.ts` → **72/72 PASS** (incl. 8 new WebDAV
  error-path, 3 PocketBase hardening, 2 per-docType tests).
- `npx tsc --noEmit` → clean for this lane's files; one error in
  `src/export/docx.ts` (parallel lane's in-progress edit, not
  touched here) appeared after the clean run.

## Residual risks

- Nextcloud/OpenCloud/Apache WebDAV not run live (only WsgiDAV);
  ETag/PROPFIND variance is handled defensively but a Nextcloud
  round-trip is still worth Jane's/operator's test.
- Native bridge follows redirects and caps responses at 32MB /
  requests at 64MB (bridge-owned, not this lane): verify-after-PUT
  catches redirect-rewrite, but a >32MB bundle download/verify via
  native transport will fail cleanly rather than succeed; bundle
  cap is 128MB. Coordinator may want bridge caps revisited.
- PocketBase probe-then-PATCH race remains (no server-side version
  hook); re-probe + keep-both narrows it, documented in adapter.
- File token travels in the download URL query (PocketBase design;
  180s, account-scoped) — proxy/server logs may retain it briefly.
- Drive/Dropbox/Firebase adapters remain mock-tested only until
  Jane registers them; Firebase additionally needs Blaze (above).
- SyncPanel responsive result is a static audit, not a device
  render; Jane's Note10+ + ideally one small/landscape check
  remain the visual gate.
