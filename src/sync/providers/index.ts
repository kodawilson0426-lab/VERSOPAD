/*
 * VersoPad cloud provider adapters (stream S10) — optional sync to a
 * user-owned Google Drive / Dropbox / Firebase account, encrypted
 * S9 bundles only, unconfigured-is-first-class. Coordinator wires
 * this barrel into src/sync/index.ts and the settings UI; see
 * docs/lanes/S10-cloud-providers.md.
 */
export * from "./types";
export * from "./oauth";
export * from "./google-drive";
export * from "./dropbox";
export * from "./firebase";
export * from "./pocketbase";
