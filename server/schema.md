# PocketBase schema — encrypted bundles only (authoritative spec)

If `pb_schema.json` (import convenience) and this file ever disagree,
**this file wins** and the import must be fixed to match. The design
rule from `docs/lanes/S9-cloud.md` §5: the server stores ciphertext
plus the minimum metadata needed for conflict detection. There is no
field anywhere that could hold document plaintext, a title, or a
passphrase.

## Collections

### `users` (PocketBase built-in auth collection)

- Email + password auth (OAuth providers optional, operator's choice).
- The account exists only for this hosted instance; self-hosters are
  their own admin. VersoPad itself never requires an account.
- Personal/family instance: create accounts in the admin UI and lock
  the create rule (no public registration).
- No profile fields beyond PocketBase defaults. Do not add name/bio/
  avatar requirements — the server does not need to know who anyone
  is beyond an account id.

### `bundles` (base collection) — one current bundle per user

This is the WebDAV-equivalent design: exactly one current encrypted
library bundle per account, replaced in place on upload, with a
version counter for keep-both conflict detection (client contract in
`client-adapter.md`). History/rollback on the server is deliberately
out of scope; versioned local bundle exports remain the rollback
path, exactly as with folder/WebDAV sync.

| Field | Type | Required | Notes |
|---|---|---|---|
| `user` | relation → `users`, single | yes | Owner. Cascade-delete with the user. |
| `deviceId` | text (max 128) | yes | Client-generated device label/id from inside the bundle flow; an opaque string, never a hardware serial. |
| `formatVersion` | number (int ≥ 1) | yes | Bundle `formatVersion` from the (unauthenticated) header, so clients can refuse a future format before prompting for a passphrase. |
| `bundleCreatedAt` | date | yes | Bundle header `createdAt`. Display/conflict context only; never trusted for ordering over `version`. |
| `ciphertext` | file, single, **protected** | yes | The exact `.versopad-backup` text bytes. Max size 134217728 (128 MiB, matching the client bundle cap in `src/sync/bundle.ts`). Do not restrict MIME types to a list that rejects `application/vnd.versopad.backup+json`; content is validated client-side by decryption, never server-side. **`protected` must be ON**: verified on PocketBase 0.40.6 (lane G7) that with it off, anyone who learns the file URL can download the ciphertext unauthenticated — the owner-only API rules do not cover file downloads. With it on, even the owner's auth header gets 404; the client downloads via a short-lived file token (`POST /api/files/token`, then `GET /api/files/…?token=…`), which PocketBase scopes to the owning account. |
| `contentHash` | text (max 128) | yes | Hex SHA-256 of the ciphertext file bytes, computed by the client. ETag-equivalent for conflict detection; reveals nothing about plaintext (ciphertext is randomized per encrypt). |
| `version` | number (int ≥ 1) | yes | Monotonic counter, incremented by the client on each accepted upload (read-modify-write guarded by the conflict check in `client-adapter.md`). |
| `created` / `updated` | autodate | auto | PocketBase-managed. |

Indexes:

- **Unique index on `user`** — one current bundle per account,
  enforced by the database, not just by client politeness.

API rules (all five, exactly this owner-only shape):

```
listRule:   @request.auth.id != "" && user = @request.auth.id
viewRule:   @request.auth.id != "" && user = @request.auth.id
createRule: @request.auth.id != "" && user = @request.auth.id
updateRule: @request.auth.id != "" && user = @request.auth.id
deleteRule: @request.auth.id != "" && user = @request.auth.id
```

No public rule, no `@request.auth.id != ""`-only rule (that would let
any account read everyone's ciphertext — still encrypted, but
metadata and offline-guessing surface must stay owner-only). File
downloads do **not** inherit the view rule: they are governed by the
file field's `protected` flag (above). Before going live, verify
with a second test account **and** with no account at all that
neither can list, view, or download the first account's bundle —
including a direct `GET /api/files/bundles/<id>/<filename>` with no
token and with the second account's file token; both must 404
(verified exactly this way on PocketBase 0.40.6, lane G7).

## What is deliberately NOT here

- **No `documents` / plaintext collection of any kind.** Ever. If a
  future feature seems to need one, it needs a new security review,
  not a schema tweak.
- **No passphrase, key, or recovery fields.** There is no recovery;
  the UI says so.
- **No sharing/public-link fields.** Sharing a document is an explicit
  export from the device.

## Future: per-document sync (`documents_enc`) — design only, do not create

Later, per-document encrypted objects would remove whole-bundle
conflicts:

- `documents_enc`: `user` (relation), `docId` (text), `updatedAt`
  (date), `contentHash` (text), `ciphertext` (file/text, per-document
  envelope in the same PBKDF2/AES-GCM scheme with docId AAD),
  `deleted` (bool tombstone). Owner-only rules as above; unique index
  on (`user`, `docId`).
- Blocked on a key-management decision first (per-device keys vs one
  library passphrase, and what happens on device loss) and its own
  security review. Do not create this collection as part of the
  bundle schema; a half-designed per-doc store is how plaintext
  leaks happen.
