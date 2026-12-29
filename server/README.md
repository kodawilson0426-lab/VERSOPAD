# VersoPad sync server (PocketBase, optional, self-hosted)

An **optional** sync server for people who want multi-device VersoPad
sync with an account. VersoPad is local-first: no account, no server,
and no network are ever required to write. This package exists so
anyone can run their own sync endpoint for free on a tiny VPS or a
home machine. There is no official hosted instance in this repo, no
real endpoint, and no secret of any kind in this directory.

## Security model (the whole point)

- The server stores **ciphertext only**: one encrypted
  `.versopad-backup` bundle per user (see `src/sync/bundle.ts` —
  PBKDF2-SHA256/210k + AES-GCM-256, header bound as AAD). Titles,
  document counts, and text are inside the ciphertext.
- The server **never receives the bundle passphrase or any plaintext**.
  Encryption and decryption happen on the device. A stolen server
  database is a pile of encrypted bundles; its strength is each
  user's bundle passphrase strength.
- What the server does learn: account email, bundle size, upload
  timing, the bundle header's `createdAt`/`formatVersion`, and the
  client-supplied `deviceId` label. Nothing else is in the schema
  (see `schema.md`) — by design there is nowhere to put plaintext.
- Private documents inside a bundle stay double-encrypted (their own
  passphrase still applies after import).
- Transport must be HTTPS (reverse proxy below) even though payloads
  are encrypted, because account credentials/tokens travel on it.

## What PocketBase is

[PocketBase](https://pocketbase.io) is an MIT-licensed single binary:
SQLite + auth + file storage + realtime + admin UI. The binary is
**fetched at deploy time and never committed** (see `.gitignore`).
Pin an exact release and verify its checksum against the official
release page when you deploy; record the version you pinned in your
own deployment notes. This package deliberately does not hardcode a
version number that would silently go stale. (Data point, not a
pin: this schema + the VersoPad client were verified end-to-end
against PocketBase **0.40.6** on 2026-12-28 — schema import,
sign-in, encrypted upload/download round-trip, keep-both conflict,
wrong-passphrase rejection, and owner-only isolation including
protected-file downloads. See `docs/lanes/G7-cloud-verify.md`.)

## Option A — plain binary (simplest)

1. Download the PocketBase release for your platform from the
   official releases page, verify the published checksum, unzip it
   into this directory (the `pocketbase` binary is gitignored).
2. Create the superuser (admin) account:
   `./pocketbase superuser create <admin-email> <password>`
   (choose the password yourself; never commit it anywhere).
3. Start it: `./pocketbase serve --http=127.0.0.1:8090`
   Binding to localhost only is deliberate — put a TLS reverse proxy
   in front (below) before exposing it.
4. Open the admin UI through the proxy (or an SSH tunnel to
   `127.0.0.1:8090`), then apply the schema: import
   `pb_schema.json` (Settings → Import collections) **or** create the
   `bundles` collection by hand from `schema.md`, which is the
   authoritative spec if the import shape differs in your PocketBase
   version. Verify the API rules match `schema.md` exactly after
   import — owner-only on every operation — **and that the
   `ciphertext` file field is Protected**. With Protected off,
   anyone who learns a bundle's file URL can download the
   ciphertext without signing in (still encrypted, but needless
   exposure); the client already downloads via PocketBase file
   tokens, so Protected on is fully supported.
5. Create user accounts in the admin UI (recommended for a personal/
   family instance). **Public registration is open by default** in
   PocketBase (the `users` create rule starts empty = anyone may
   sign up — verified on 0.40.6), so for a personal instance set
   the `users` collection create rule to locked (admin-only) in
   the admin UI before exposing the server.
6. Point VersoPad's PocketBase sync (Sync panel) at your HTTPS URL
   and sign in with the account from step 5. Client contract:
   `client-adapter.md`.

## Option B — Docker Compose

`docker-compose.yml` + `Dockerfile` build an image that downloads a
**pinned** PocketBase release at build time and verifies its SHA-256.
Both build args are required; the build fails without them rather
than silently fetching "latest":

```bash
PB_VERSION=<exact version you pinned> \
PB_SHA256=<sha256 from the official release page> \
docker compose up -d --build
```

Data persists in the `pb_data` volume. The app port is published on
`127.0.0.1:8090` only; the optional `caddy` profile terminates TLS:

```bash
# Edit Caddyfile.example first (your real domain), rename to Caddyfile.
docker compose --profile tls up -d
```

Caddy obtains certificates automatically for a public domain. For a
home machine without a public domain, keep PocketBase on localhost
and reach it over your own VPN (e.g. Tailscale/WireGuard) instead of
exposing plain HTTP.

## Schema

`schema.md` is authoritative: the built-in `users` auth collection
plus one `bundles` collection (owner-only rules, one current bundle
per user, ciphertext file field). `pb_schema.json` is the same schema
in PocketBase's collection-import shape as a convenience — always
diff the imported result against `schema.md`, especially API rules
and the unique index, before letting anyone sync. Per-document sync
(`documents_enc`) is a documented future design in `schema.md`, not
part of this schema: it needs a key-management decision and its own
security review first.

`pb_migrations/` is intentionally empty except for its README: create
the schema once in the admin UI, then let PocketBase snapshot it as a
migration from your pinned version, rather than trusting a migration
file written against a different PocketBase API version.

## Backups and upgrades

- Back up `pb_data/` (SQLite DB + uploaded bundle files). PocketBase
  has a built-in backup in the admin UI (Settings → Backups); also
  copy `pb_data/` off-box on your own schedule. Remember every user's
  local library and bundle export work without this server — it is a
  mirror, never the only home for anyone's writing.
- Upgrade: stop the server, back up `pb_data/`, replace the binary
  with the new pinned release (checksum-verified), start, and check
  the admin UI + one test sync. Read the PocketBase changelog for
  migration notes between your versions.
- Restore: stop, put the backed-up `pb_data/` back, start with a
  binary version at least as new as the backup's.

## Hardening checklist for the operator

- [ ] HTTPS in front (Caddy profile or your own proxy); PocketBase
      itself bound to localhost.
- [ ] Strong, unique superuser password in a password manager;
      admin UI not publicly reachable if you can avoid it.
- [ ] Public registration off (it is ON by default) unless you
      intend to run a public instance (then: rate-limit auth at
      the proxy, set bundle size limits, and think about
      abuse/storage costs first).
- [ ] `bundles` API rules verified owner-only **and** `ciphertext`
      file field Protected, tested with a second account and
      unauthenticated (`schema.md`).
- [ ] `pb_data/` backups running and a restore tested once.
- [ ] Server clock roughly correct (bundle `createdAt` ordering and
      TLS both care).

## License note

PocketBase is MIT-licensed; running it does not put any of its code
in the VersoPad APK. This directory is original VersoPad
documentation/configuration. See `LICENSES.md` in the repo root.
