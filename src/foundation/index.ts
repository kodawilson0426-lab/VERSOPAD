// VersoPad M10 foundation (lane 1/8) — barrel for coordinator wiring.
//
// Data-safety primitives: integrity checksums/manifests,
// additive migration registry (+ built-in 1.2.0/1.2.1 steps),
// resumption state model, autosave trust reducer; plus (waves 4–6,
// barrelled wave 8) global search, writing goals, and the shortcut
// registry. No UI, no bridge
// calls, no storage singletons — every module takes its store /
// clock / document shape from the caller so integration stays a
// wiring decision, not a refactor.

export * from "./integrity";
export * from "./migrations";
export * from "./resumption";
export * from "./autosaveTrust";
// No export-name collisions across foundation modules (audited
// wave 8), so star re-exports stay unambiguous.
export * from "./globalSearch";
export * from "./goals";
export * from "./shortcuts";
export * from "./dictation";
