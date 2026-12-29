// VersoPad knowledge engine v1 (M11, plan §4 / detailed B14) — public API.
//
// Coordinator integration notes:
//  - Pure TypeScript, no dependencies, no UI, no storage. Lens picker /
//    Why sheet render LensDescription + WhyExplanation; they never need
//    to reimplement analysis.
//  - Nothing here is default-on: DEFAULT_LENS_IDS is empty, genre
//    bundles only preselect via resolveBundle(), and every flag names
//    its tradition and carries provenance + a how-to-disable line.
//  - Inputs are plain data (lines, section labels, chord symbols, key,
//    stress patterns, rhyme keys, onsets) so existing section/music
//    metadata and the rhyme analyzer can feed it without contract
//    changes. Missing input yields honest notes, never guesses.
export * from "./types";
export * from "./why";
export * from "./music";
export * from "./prosody";
export * from "./lenses";
export * from "./analyze";
// Depth modules (waves 3–7), barrelled wave 8. No export-name
// collisions across engine modules (audited wave 8), so star
// re-exports stay unambiguous.
export * from "./flow";
export * from "./gates";
export * from "./genrePacks";
export * from "./harmony";
export * from "./rapDepth";
export * from "./rhetoric";
export * from "./strata";
