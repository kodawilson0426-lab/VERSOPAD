// VersoPad audio (S2, M3 + phase 2; hardened G2) — public surface.
// Pure math: music.ts + peaks.ts + lineFollow.ts. Browser shells:
// metronome.ts, beatPlayer.ts, recorder.ts, takes.ts, beatStore.ts,
// exportTake.ts (shared IndexedDB schema in db.ts). All imports are
// Node-safe; browser APIs are touched lazily on explicit user action.
//
// REUSABLE PATTERN for any future mic/audio surface (voice notes,
// dictation, screenplay table reads, journal audio, …) — full text in
// docs/lanes/G2-audio.md. In short: request permission only on an
// explicit tap; model starting/recording/stopping explicitly and
// ignore extra taps while busy; read DOMException names structurally
// (not instanceof Error); always release tracks/timers/contexts on
// every exit path; salvage partial work on interruption/backgrounding
// instead of losing it; never leave the UI believing a failed async
// operation is still running; sanitize anything read back from
// storage; and be honest about privacy (non-private take audio is
// unencrypted like its document; private takes are encrypted at rest
// under the session passphrase — takeCrypto.ts, lane H1 — and every
// encrypted operation refuses while locked).
export * from "./music";
export * from "./peaks";
export * from "./lineFollow";
export * from "./metronome";
export * from "./beatPlayer";
export * from "./recorder";
export * from "./takes";
export * from "./takeCrypto";
export * from "./beatStore";
export * from "./exportTake";
