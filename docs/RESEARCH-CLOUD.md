# Cloud storage / sync research (2026-12-28)

Jane asked for 100% free online servers / open-source servers for cloud
storage. VersoPad stays local-first: cloud is optional sync/backup,
never mandatory, never an account wall, and journal/private content is
client-side encrypted before anything leaves the device.

## Options checked (licenses/pricing as of Dec 2026 sources)

### Self-hosted open-source servers (free software; hosting is the cost)
- **Nextcloud** — AGPL-3.0 server, WebDAV, desktop/mobile clients,
  end-to-end encryption via clients. Full Dropbox/Workspace replacement.
  We would not embed AGPL code; our original client talks WebDAV.
- **OpenCloud / ownCloud Infinite Scale** — Apache-2.0, Go, filesystem
  storage, no database needed, WebDAV. Lighter than Nextcloud.
- **Seafile Community** — AGPL-3.0 server core, fast delta sync,
  encrypted libraries; Pro edition proprietary (free ≤3 users).
- **PocketBase** — MIT, single executable: SQLite + auth + file storage
  + realtime + admin UI. Best candidate for an optional official
  VersoPad sync server later; runs on a tiny VPS or home machine.
- **Supabase self-hosted** — Apache-2.0, Postgres + storage + auth;
  many containers, heavier operations.
- **Appwrite self-hosted** — BSD-3, Docker, auth/db/storage/functions.
- **Apache CouchDB** — Apache-2.0, replication protocol designed for
  offline-first sync; pairs with PouchDB-style clients.

### No-server option
- **Syncthing** — MPL-2.0, peer-to-peer folder sync, transfers always
  encrypted, no cloud account, no server cost. Syncs encrypted backup
  bundles between Jane's own devices. Not a backup by itself (deletes
  propagate), so versioned bundles matter.

### Free hosted tiers (open-source products, hosted by vendor)
- **Appwrite Cloud free** — 2 projects, 2 GB storage, 75K MAU;
  pauses after ~1 week inactivity.
- **Supabase free** — 2 projects, 500 MB DB, 1 GB storage, 50K MAU;
  pauses after ~1 week inactivity.
- Pause/limit risk makes these unsuitable as the only home for user
  writing; fine as optional mirrors, never mandatory.

## Recommendation
1. **Sync adapter interface** in the contract (original code):
   encrypted bundle export/import first (works with any folder,
   Syncthing, USB, share sheet) — zero server, zero cost, ships first.
2. **WebDAV adapter** next: works with Nextcloud/OpenCloud/ownCloud
   and many free hosts; client-side encryption before upload.
3. **PocketBase VersoPad server** later if real multi-device sync with
   accounts is wanted: MIT, one binary, self-hostable by anyone,
   free hosted tier only if a sustainable free host exists.
4. Never: mandatory cloud, paid-only storage, plaintext journal upload,
   AGPL/GPL code embedded in the APK.
