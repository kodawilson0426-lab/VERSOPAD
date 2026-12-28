// VersoPad audio (S2, M3 + phase 2) — public surface.
// Pure math: music.ts + peaks.ts + lineFollow.ts. Browser shells:
// metronome.ts, beatPlayer.ts, recorder.ts, takes.ts, beatStore.ts,
// exportTake.ts (shared IndexedDB schema in db.ts). All imports are
// Node-safe; browser APIs are touched lazily on explicit user action.
export * from "./music";
export * from "./peaks";
export * from "./lineFollow";
export * from "./metronome";
export * from "./beatPlayer";
export * from "./recorder";
export * from "./takes";
export * from "./beatStore";
export * from "./exportTake";
