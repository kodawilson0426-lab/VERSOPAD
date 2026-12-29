// VersoPad knowledge engine v1 (M11, plan §4 / detailed B14) — core types.
//
// Governing rules encoded in the types themselves (§4.0):
//  - A lens is data: {layer, school/tradition, era, genre tags, rules,
//    explanation}. Genre packs only preselect a visible bundle; any lens
//    can be swapped onto any document (country song + neo-Riemannian,
//    sonnet scanned as rap flow).
//  - Analysis is description against a chosen lens, never a grade. There
//    is deliberately no score, rank, severity, or error field anywhere in
//    this module: a flag names the tradition it comes from and describes
//    what that tradition would notice. Dialect and code-switching are
//    systems, described as such, never flagged as mistakes.
//  - Every flag/suggestion carries a Why (§4.8) with provenance fields.
//  - No copyrighted ingestion: tables below are facts (pitch sets, chord
//    spellings, meter patterns, form shapes) in original wording, each
//    row carrying its provenance/license lane.

/** Where a data row came from, and what may ship (§4.5/§4.14). */
export interface Provenance {
  /** Human-readable origin, e.g. "original authored table of standard facts". */
  source: string;
  /**
   * License lane. "original" = our own wording/data; "public-domain-facts"
   * = facts/systems from public-domain treatises, re-expressed originally;
   * "open-license" = permissive open data (none required by v1 core).
   * Share-alike / non-commercial / copyleft material never enters here.
   */
  licenseLane: "original" | "public-domain-facts" | "open-license";
  /** Dataset/table version so updates can be diffed and attributed. */
  version: string;
  /** Honest limits, e.g. authored approximation of a living tradition. */
  note?: string;
}

export const ENGINE_DATA_VERSION = "engine-v1.0.0";

export const ORIGINAL_PROVENANCE: Provenance = {
  source: "Original authored table of standard craft facts; explanations written for VersoPad",
  licenseLane: "original",
  version: ENGINE_DATA_VERSION,
};

export const PD_FACTS_PROVENANCE: Provenance = {
  source:
    "Facts and systems from public-domain treatises (pre-1930), re-expressed in original wording; no text, examples, or arrangement copied",
  licenseLane: "public-domain-facts",
  version: ENGINE_DATA_VERSION,
};

export type WorkspaceId =
  | "song"
  | "poem"
  | "novel"
  | "screenplay"
  | "journal"
  | "general";

export type LensCategory = "genre" | "era" | "theory" | "form";

/**
 * Rule kinds the analyzer knows how to interpret. A lens is pure data:
 * it picks rule kinds and parameters, it never carries code. Adding a
 * user/custom lens therefore needs no new code path, and disabling a
 * lens removes exactly the flags its rules produced.
 */
export type LensRuleKind =
  | "functional-cadence"
  | "progression-pattern"
  | "scale-membership"
  | "parallel-motion"
  | "plr-neighbor"
  | "modal-vamp"
  | "jazz-guide-tones"
  | "form-sections"
  | "syllable-pattern"
  | "stress-meter"
  | "rhyme-scheme-pattern"
  | "repetition-figure"
  | "hook-title"
  | "flow-density"
  | "variety-features"
  | "usage-note"
  | "groove-pattern"
  | "line-final-vowel"
  | "call-response";

export const LENS_RULE_KINDS: readonly LensRuleKind[] = [
  "functional-cadence",
  "progression-pattern",
  "scale-membership",
  "parallel-motion",
  "plr-neighbor",
  "modal-vamp",
  "jazz-guide-tones",
  "form-sections",
  "syllable-pattern",
  "stress-meter",
  "rhyme-scheme-pattern",
  "repetition-figure",
  "hook-title",
  "flow-density",
  "variety-features",
  "usage-note",
  "groove-pattern",
  "line-final-vowel",
  "call-response",
];

export interface LensRule {
  id: string;
  kind: LensRuleKind;
  /** Plain-language label shown in the Why inspector. */
  label: string;
  /**
   * Data parameters for the rule kind, e.g. {progressionId: "ii-v-i"},
   * {pattern: [5, 7, 5]}, {scheme: "AABB"}, {stance: "idiomatic"}.
   * Values are JSON-shaped so lens bundles can be shared as data files.
   */
  params?: Readonly<Record<string, string | number | boolean | readonly (string | number)[]>>;
  /** Original one-line note on what this tradition notices here. */
  note: string;
}

export interface Lens {
  id: string;
  name: string;
  category: LensCategory;
  /** Plan layer, e.g. "M-L5" (harmony schools) or "E-L2" (prosody). */
  layer: string;
  /** The tradition/school this lens speaks for. Every flag names it. */
  tradition: string;
  era: string;
  genreTags: readonly string[];
  /** Workspaces this lens is offered in; never default-on anywhere. */
  workspaces: readonly WorkspaceId[];
  /** Neutral description: what it notices, even-handedly. */
  description: string;
  /** What this lens takes for granted (shown in Why). */
  assumptions: readonly string[];
  /** Where it does not apply (shown in Why). */
  limits: readonly string[];
  rules: readonly LensRule[];
  provenance: Provenance;
  /**
   * Always false in shipped data: no lens is default-on, in any
   * workspace (§4.7 bias test). Genre bundles preselect visibly and
   * the writer can remove any of them; that is a separate, explicit act.
   */
  defaultEnabled: false;
}

/** A visible, removable preselection of lenses for a genre (§4.4). */
export interface LensBundle {
  id: string;
  label: string;
  genreTags: readonly string[];
  lensIds: readonly string[];
  description: string;
  provenance: Provenance;
}

/** Everything the engine can describe. All fields optional; a rule whose
 * input is absent reports an honest note instead of guessing. */
export interface EngineInput {
  lines?: readonly string[];
  /** Section labels in order, e.g. ["verse", "chorus", "verse", "chorus"]
   * or letter form ["A", "A", "B", "A"]. */
  sectionLabels?: readonly string[];
  title?: string;
  /** Chord symbols in order, e.g. ["Dm7", "G7", "Cmaj7"]. */
  chords?: readonly string[];
  /** Document key. Absent key is never guessed silently (B14). */
  key?: { tonic: string; scaleId?: string };
  /** Time signature, e.g. "4/4", "6/8", "7/8". */
  meter?: string;
  bpm?: number;
  /** Per-line stress digits ("0101", 0 weak / 1 strong / 2 secondary),
   * from dictionary or writer override. Absent = not estimated. */
  stressPatterns?: readonly string[];
  /** Per-line rhyme keys (same key = rhyming), from the rhyme analyzer.
   * Absent = end-word spelling heuristic, labeled estimated. */
  rhymeKeys?: readonly string[];
  /** Onset positions within one bar, in beats (0 = downbeat). */
  onsets?: readonly number[];
}

/**
 * Why-inspector explanation (§4.8): tradition, assumptions, limits,
 * how to turn it off, and provenance — in original wording.
 */
export interface WhyExplanation {
  headline: string;
  lensId: string;
  lensName: string;
  /** Tradition/school the observation comes from. Always present. */
  tradition: string;
  layer: string;
  era: string;
  ruleId: string;
  ruleLabel: string;
  assumptions: readonly string[];
  limits: readonly string[];
  /** How the writer turns this off. Always present. */
  howToDisable: string;
  provenance: Provenance;
  /** 0..1 confidence in the underlying measurement (not a quality grade). */
  confidence: number;
  /** True when a heuristic/dictionary estimate fed this observation. */
  estimated: boolean;
}

export type FlagKind = "observation" | "convention-note" | "variety-note";

/**
 * One descriptive flag. Note the absence of severity/score/error:
 * a flag says what a named tradition would notice, nothing more.
 */
export interface EngineFlag {
  id: string;
  lensId: string;
  /** Copied from the lens so a flag can never lose its tradition. */
  tradition: string;
  ruleId: string;
  kind: FlagKind;
  message: string;
  /** What the flag is about, e.g. "line 3" or "Dm7 → G7". */
  subject?: string;
  why: WhyExplanation;
}

/** The full description of one input under one lens. Two lenses over the
 * same input yield two of these, side by side, with no winner (§4.7). */
export interface LensDescription {
  lensId: string;
  lensName: string;
  tradition: string;
  category: LensCategory;
  status: "described" | "unavailable";
  /** Present when status is "unavailable" (unknown lens, missing data). */
  unavailableReason?: string;
  summary: string;
  flags: readonly EngineFlag[];
  /** Honest gaps: inputs a rule needed but did not get. Never guesses. */
  notes: readonly string[];
}
