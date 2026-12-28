/*
 * VersoPad cloud sync (stream S9) — optional, local-first.
 * Encrypted backup bundles first (any folder/Syncthing/share sheet),
 * WebDAV adapter second (user's own server, ciphertext only).
 * See docs/lanes/S9-cloud.md for APIs, security properties, and the
 * coordinator wiring notes (UI, Keystore credentials, INTERNET
 * permission only when WebDAV ships wired and working).
 */
export * from "./bundle";
export * from "./webdav";
export * from "./providers";
