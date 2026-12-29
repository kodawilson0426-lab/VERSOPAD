// VersoPad screenplay ensemble depth (wave 20 / lane 6) — a
// descriptive map of the cast as a system rather than as a list of
// speakers: who is present in which scenes and in what mode
// (speaking, cued but silent, named in action, talked about while
// absent, voice-only), how speaking time and scene presence are
// shared across the company, who actually meets whom on the page
// (and which pairs never share a scene), how the cast of a scene
// turns over into the next, which groupings recur, and where each
// member enters, disappears, returns, and leaves.
//
// This is the ensemble companion to the per-speaker dialogue stats
// in ./depth and the exchange shapes in ./subtextDepth: those read
// speakers and speeches; this one reads the company — co-presence
// as a network (partners, components, bridges, articulation
// points), balance as distribution shape (shares, Gini, entropy,
// effective cast size), and presence over time (entrances, absence
// runs, returns, thirds of the script). Collective and joint cues
// ("ALL", "MARA AND JON") are read as what they are — a group
// speaking, not a person — and kept out of the person network
// unless the caller asks otherwise. Names that appear only in
// action, in the uppercase form Fountain uses to introduce a
// character, are listed as action-only candidates: people the
// script may be staging without ever giving a line.
//
// Descriptive only, throughout: a concentrated cast and an even
// one, a member who never meets another, a late entrance, and a
// long absence are reported as shapes, never as faults. Nothing
// here scores, grades, or ranks a script or a member, and no
// observation tells the writer what to change.
//
// Pure functions, no deps, no mutation of the input script. Word
// counts strip inline [[notes]] and Fountain emphasis markers (they
// do not print or get spoken). Speaker identity groups
// case-insensitively ("MARA" / "@Mara" are one member); the display
// name is the first form seen. Lyrics count as spoken lines unless
// includeLyrics is false. Presence in a scene means speaking in it
// (a counted speech under the member's cue); being named in action
// or dialogue is reported separately and never silently promoted
// to presence.

import type {
  ScreenplayElement,
  ScreenplayScript,
} from "./fountain";
import {
  screenplayExtensionKind,
  type ScreenplayExtensionKind,
} from "./subtextDepth";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayEnsembleOptions {
  /** Count lyrics elements as spoken lines of their cue's speech
   *  (default true). When false, a lyrics-only cue is an empty cue. */
  includeLyrics?: boolean;
  /** Consecutive speaking-absent scenes between two appearances at
   *  or above which a return is listed as a long-absence return
   *  (default 3, clamped 1..50). Descriptive shape only. */
  longAbsenceScenes?: number;
  /** Share of numbered scenes a member must speak in to sit in the
   *  "core" presence band (default 0.5, clamped 0.1..1). Bands
   *  describe presence frequency, nothing else. */
  coreSceneShare?: number;
  /** Scenes a trio or exact cast set must recur in to be listed as
   *  a recurring constellation (default 2, clamped 2..50). */
  recurringGroupMinScenes?: number;
  /** Cap on the never-meet pair list (default 50, clamped 0..500).
   *  The summary always carries the full count. */
  maxNeverMeetPairs?: number;
  /** Include collective/joint cues as nodes in the co-presence
   *  network and pair list (default false: a group cue is not a
   *  person, and "ALL" would otherwise meet everyone). */
  includeCollectiveInNetwork?: boolean;
  /** Action elements an uppercase action-only name must appear in
   *  to be listed on repetition alone (default 2, clamped 1..20).
   *  A name introduced with a parenthetical — "WREN (20s)" — is
   *  listed on a single appearance regardless. */
  actionOnlyMinElements?: number;
}

interface ResolvedOptions {
  includeLyrics: boolean;
  longAbsenceScenes: number;
  coreSceneShare: number;
  recurringGroupMinScenes: number;
  maxNeverMeetPairs: number;
  includeCollectiveInNetwork: boolean;
  actionOnlyMinElements: number;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function resolveOptions(
  options: ScreenplayEnsembleOptions,
): ResolvedOptions {
  const core = options.coreSceneShare;
  return {
    includeLyrics: options.includeLyrics !== false,
    longAbsenceScenes: clampInt(options.longAbsenceScenes, 3, 1, 50),
    coreSceneShare:
      core === undefined || !Number.isFinite(core)
        ? 0.5
        : Math.min(1, Math.max(0.1, core)),
    recurringGroupMinScenes: clampInt(
      options.recurringGroupMinScenes, 2, 2, 50),
    maxNeverMeetPairs: clampInt(options.maxNeverMeetPairs, 50, 0, 500),
    includeCollectiveInNetwork:
      options.includeCollectiveInNetwork === true,
    actionOnlyMinElements: clampInt(
      options.actionOnlyMinElements, 2, 1, 20),
  };
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Fraction 0..1 rounded to 4 places; 0 when the denominator is 0. */
function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, 4);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return round(value, 4);
}

/**
 * Text with inline [[notes]] and emphasis markers masked by spaces.
 * Length is preserved, so match spans index into the original text.
 * Curly apostrophes become straight ones (also length-preserving).
 */
function maskText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, (match) => " ".repeat(match.length))
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, (match) => " ".repeat(match.length))
    .replace(/[‘’]/g, "'");
}

function wordTokens(text: string): string[] {
  return maskText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function countWords(text: string): number {
  return wordTokens(text).length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Case-insensitive identity key for a cue name. */
function memberKeyOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ").toUpperCase();
}

function displayNameOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ");
}

// ---------------------------------------------------------------------------
// Cue kinds: a cue is not always a person
// ---------------------------------------------------------------------------

export const SCREENPLAY_ENSEMBLE_CUE_KINDS = [
  "individual",
  "role",
  "numbered",
  "collective",
  "joint",
] as const;
export type ScreenplayEnsembleCueKind =
  (typeof SCREENPLAY_ENSEMBLE_CUE_KINDS)[number];

export interface ScreenplayEnsembleCueKindDef {
  kind: ScreenplayEnsembleCueKind;
  label: string;
  description: string;
  /** True when the cue stands for one person on stage. */
  personLike: boolean;
}

export const SCREENPLAY_ENSEMBLE_CUE_KIND_DEFS:
  readonly ScreenplayEnsembleCueKindDef[] = [
    {
      kind: "individual",
      label: "Individual",
      description: "A named person: MARA, DR. VANCE, TOMAS.",
      personLike: true,
    },
    {
      kind: "role",
      label: "Role",
      description:
        "One person named by function rather than by name: " +
        "WAITER, THE STRANGER, OLD MAN.",
      personLike: true,
    },
    {
      kind: "numbered",
      label: "Numbered",
      description:
        "One of a numbered set: GUARD 1, MAN #2. Each number is " +
        "its own member; the set is not merged.",
      personLike: true,
    },
    {
      kind: "collective",
      label: "Collective",
      description:
        "A group speaking as one cue: ALL, CROWD, CHORUS, STUDENTS.",
      personLike: false,
    },
    {
      kind: "joint",
      label: "Joint",
      description:
        "Named people sharing one cue: MARA AND JON, MARA/JON. " +
        "The speech belongs to the cue, not split between them.",
      personLike: false,
    },
  ];

const COLLECTIVE_CUES: ReadonlySet<string> = new Set([
  "ALL", "EVERYONE", "EVERYBODY", "CROWD", "CHORUS", "CHOIR",
  "BOTH", "TOGETHER", "VOICES", "PEOPLE", "CHILDREN", "STUDENTS",
  "SOLDIERS", "SINGERS", "DANCERS", "GUESTS", "VILLAGERS",
  "WORKERS", "PASSENGERS", "AUDIENCE", "CREW", "TEAM", "GROUP",
  "OTHERS", "REST", "COMPANY", "ENSEMBLE", "CAST", "MOB", "ARMY",
  "CLASS", "CONGREGATION", "PARISHIONERS", "TOWNSPEOPLE",
  "ONLOOKERS", "BYSTANDERS", "PRISONERS", "GUARDS", "OFFICERS",
  "WOMEN", "MEN", "GIRLS", "BOYS", "KIDS", "FANS", "PROTESTERS",
]);

const ROLE_WORDS: ReadonlySet<string> = new Set([
  "MAN", "WOMAN", "BOY", "GIRL", "CHILD", "STRANGER", "WAITER",
  "WAITRESS", "BARTENDER", "GUARD", "OFFICER", "DOCTOR", "NURSE",
  "TEACHER", "DRIVER", "CLERK", "COP", "SOLDIER", "PRIEST",
  "MOTHER", "FATHER", "SISTER", "BROTHER", "HUSBAND", "WIFE",
  "DAUGHTER", "SON", "GRANDMOTHER", "GRANDFATHER", "LADY",
  "GENTLEMAN", "ELDER", "CAPTAIN", "DETECTIVE", "JUDGE", "LAWYER",
  "REPORTER", "ANCHOR", "HOST", "ANNOUNCER", "NARRATOR", "VOICE",
  "FIGURE", "SHADOW", "GHOST", "KING", "QUEEN", "PRINCE",
  "PRINCESS", "WITCH", "WIZARD", "SAILOR", "FARMER", "BAKER",
  "COOK", "JANITOR", "LIBRARIAN", "PILOT", "CONDUCTOR", "PORTER",
]);

const ROLE_MODIFIERS: ReadonlySet<string> = new Set([
  "THE", "OLD", "YOUNG", "LITTLE", "TALL", "SHORT", "FIRST",
  "SECOND", "THIRD", "OTHER", "ANOTHER", "MYSTERIOUS", "MASKED",
  "HOODED", "DARK", "PALE", "THIN", "FAT", "BLIND", "DEAF",
]);

/**
 * Read a cue name descriptively: one named person, one person named
 * by role, one of a numbered set, a collective, or a joint cue.
 * Tolerates a trailing extension ("ALL (O.S.)") and a leading "@".
 * The classification is a surface reading of the cue text; a
 * collective-sounding surname ("MARLA CROWD") stays individual
 * because only a whole-cue match counts as collective.
 */
export function classifyEnsembleCue(
  name: string,
): ScreenplayEnsembleCueKind {
  let normalized = memberKeyOf(name);
  // Tolerate an extension left attached to the name.
  normalized = normalized.replace(/\s*\([^()]*\)\s*$/, "").trim();
  if (normalized.length === 0) return "individual";
  if (
    /\s+(?:AND|&)\s+/.test(normalized) ||
    /^[A-Z][A-Z .'-]*\/[A-Z][A-Z .'-]*$/.test(normalized)
  ) {
    return "joint";
  }
  if (COLLECTIVE_CUES.has(normalized)) return "collective";
  if (
    normalized.startsWith("THE ") &&
    COLLECTIVE_CUES.has(normalized.slice(4))
  ) {
    return "collective";
  }
  const words = normalized.split(" ");
  const last = words[words.length - 1];
  const numberedTail =
    /^#?\d+$/.test(last) ||
    (/^(?:I|II|III|IV|V|VI|VII|VIII|IX|X)$/.test(last) &&
      words.length > 1 &&
      ROLE_WORDS.has(words[words.length - 2]));
  if (numberedTail && words.length > 1) return "numbered";
  const roleWords = words.filter((word) => !ROLE_MODIFIERS.has(word));
  if (
    roleWords.length >= 1 &&
    roleWords.length <= 2 &&
    roleWords.every((word) => ROLE_WORDS.has(word))
  ) {
    return "role";
  }
  return "individual";
}

function isPersonLike(kind: ScreenplayEnsembleCueKind): boolean {
  return kind !== "collective" && kind !== "joint";
}

// ---------------------------------------------------------------------------
// Balance: distribution shape of a set of shares
// ---------------------------------------------------------------------------

export interface EnsembleBalance {
  /** Values counted, zeroes included. */
  count: number;
  total: number;
  /** Largest value's share of the total (0 when the total is 0). */
  topShare: number;
  /** Combined share of the three largest values. */
  topThreeShare: number;
  /** Gini coefficient 0..1: 0 is perfectly even, near 1 is one
   *  value carrying everything. A shape, not a verdict. */
  gini: number;
  /** Shannon entropy (natural log) of the shares. */
  entropy: number;
  /** Entropy over its maximum for this count (0..1; 0 when fewer
   *  than two values or the total is 0). */
  normalizedEntropy: number;
  /** exp(entropy): the number of equal shares that would carry the
   *  same spread — "the cast speaks like N equal voices". */
  effectiveCount: number;
}

/**
 * Distribution shape of non-negative values (spoken words per
 * member, scenes per member, …). Non-finite and negative values are
 * ignored; zeroes count toward `count` and the Gini but add no
 * entropy. An all-zero or empty input reads as total 0 with every
 * shape measure 0.
 */
export function ensembleBalance(
  values: readonly number[],
): EnsembleBalance {
  const clean = values.filter(
    (value) => Number.isFinite(value) && value >= 0,
  );
  const count = clean.length;
  const total = clean.reduce((a, b) => a + b, 0);
  if (count === 0 || total === 0) {
    return {
      count,
      total: round(total, 4),
      topShare: 0,
      topThreeShare: 0,
      gini: 0,
      entropy: 0,
      normalizedEntropy: 0,
      effectiveCount: 0,
    };
  }
  const descending = [...clean].sort((a, b) => b - a);
  const ascending = [...clean].sort((a, b) => a - b);
  const weighted = ascending.reduce(
    (sum, value, index) => sum + (index + 1) * value, 0);
  const gini = (2 * weighted) / (count * total) - (count + 1) / count;
  let entropy = 0;
  for (const value of clean) {
    if (value === 0) continue;
    const p = value / total;
    entropy -= p * Math.log(p);
  }
  return {
    count,
    total: round(total, 4),
    topShare: share(descending[0], total),
    topThreeShare: share(
      descending.slice(0, 3).reduce((a, b) => a + b, 0), total),
    gini: round(Math.min(1, Math.max(0, gini)), 4),
    entropy: round(entropy, 4),
    normalizedEntropy: count > 1
      ? round(entropy / Math.log(count), 4)
      : 0,
    effectiveCount: round(Math.exp(entropy), 4),
  };
}

// ---------------------------------------------------------------------------
// Presence bands
// ---------------------------------------------------------------------------

export type EnsemblePresenceBand =
  | "core"
  | "recurring"
  | "single-scene"
  | "prelude-only"
  | "cue-only";

export interface EnsemblePresenceBandDef {
  band: EnsemblePresenceBand;
  label: string;
  description: string;
}

export const ENSEMBLE_PRESENCE_BAND_DEFS:
  readonly EnsemblePresenceBandDef[] = [
    {
      band: "core",
      label: "Core presence",
      description:
        "Speaks in at least the core share of numbered scenes " +
        "(half by default).",
    },
    {
      band: "recurring",
      label: "Recurring",
      description: "Speaks in two or more numbered scenes, below " +
        "the core share.",
    },
    {
      band: "single-scene",
      label: "Single scene",
      description: "Speaks in exactly one numbered scene.",
    },
    {
      band: "prelude-only",
      label: "Prelude only",
      description:
        "Speaks only before the first scene heading (a voice " +
        "over the opening, most often).",
    },
    {
      band: "cue-only",
      label: "Cue only",
      description:
        "Cued but never speaks a counted line — staged, " +
        "interrupted before speaking, or a cue awaiting dialogue.",
    },
  ];

// ---------------------------------------------------------------------------
// Speech / cue extraction
// ---------------------------------------------------------------------------

interface CueRecord {
  memberKey: string;
  sceneIndex: number | null;
  elementIndex: number;
  extensionKind: ScreenplayExtensionKind;
  dual: boolean;
  spoke: boolean;
}

interface SpeechRecord {
  index: number;
  memberKey: string;
  sceneIndex: number | null;
  cueElementIndex: number;
  words: number;
  dialogueWords: number;
  lyricsWords: number;
  extensionKind: ScreenplayExtensionKind;
  dual: boolean;
  text: string;
}

interface SceneHeadingRecord {
  index: number;
  number: string;
  heading: string;
  elementIndex: number;
}

interface Extraction {
  speeches: SpeechRecord[];
  cues: CueRecord[];
  orphanBlocks: number[];
  sceneHeadings: SceneHeadingRecord[];
  /** Scene membership per element (null = prelude). */
  elementScene: (number | null)[];
  /** Display name per member key, first form seen. */
  displayNames: Map<string, string>;
  /** Member keys in first-cue order. */
  memberOrder: string[];
}

function extract(
  script: ScreenplayScript,
  resolved: ResolvedOptions,
): Extraction {
  const displayNames = new Map<string, string>();
  const memberOrder: string[] = [];
  const sceneHeadings: SceneHeadingRecord[] = [];
  const elementScene: (number | null)[] = [];
  const cues: CueRecord[] = [];
  const speeches: SpeechRecord[] = [];
  const orphanBlocks: number[] = [];
  let sceneIndex: number | null = null;
  let current: {
    cue: CueRecord;
    dialogueWords: number;
    lyricsWords: number;
    texts: string[];
  } | null = null;

  const closeSpeech = () => {
    if (current && current.texts.length > 0) {
      current.cue.spoke = true;
      speeches.push({
        index: speeches.length,
        memberKey: current.cue.memberKey,
        sceneIndex: current.cue.sceneIndex,
        cueElementIndex: current.cue.elementIndex,
        words: current.dialogueWords + current.lyricsWords,
        dialogueWords: current.dialogueWords,
        lyricsWords: current.lyricsWords,
        extensionKind: current.cue.extensionKind,
        dual: current.cue.dual,
        text: current.texts.join("\n"),
      });
    }
    current = null;
  };

  script.elements.forEach((element: ScreenplayElement, elementIndex) => {
    if (element.type === "scene_heading") {
      closeSpeech();
      sceneIndex = sceneHeadings.length + 1;
      sceneHeadings.push({
        index: sceneIndex,
        number: element.sceneNumber ?? String(sceneIndex),
        heading: element.text,
        elementIndex,
      });
      elementScene.push(sceneIndex);
      return;
    }
    elementScene.push(sceneIndex);
    switch (element.type) {
      case "character": {
        closeSpeech();
        const key = memberKeyOf(element.text);
        if (!displayNames.has(key)) {
          displayNames.set(key, displayNameOf(element.text));
          memberOrder.push(key);
        }
        const cue: CueRecord = {
          memberKey: key,
          sceneIndex,
          elementIndex,
          extensionKind: screenplayExtensionKind(element.extension),
          dual: element.dual === true,
          spoke: false,
        };
        cues.push(cue);
        current = { cue, dialogueWords: 0, lyricsWords: 0, texts: [] };
        break;
      }
      case "dialogue":
      case "lyrics": {
        const counted =
          element.type === "dialogue" || resolved.includeLyrics;
        if (current && counted) {
          if (element.type === "dialogue") {
            current.dialogueWords += countWords(element.text);
          } else {
            current.lyricsWords += countWords(element.text);
          }
          current.texts.push(element.text);
        } else if (!current) {
          orphanBlocks.push(elementIndex);
        }
        break;
      }
      case "parenthetical":
      case "note":
      case "boneyard": {
        // Inside (or beside) a speech: does not break it.
        break;
      }
      default: {
        closeSpeech();
      }
    }
  });
  closeSpeech();
  return {
    speeches,
    cues,
    orphanBlocks,
    sceneHeadings,
    elementScene,
    displayNames,
    memberOrder,
  };
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export interface EnsembleMentionCount {
  speaker: string;
  count: number;
}

export interface EnsembleAbsenceRun {
  /** First numbered scene of the absence. */
  fromScene: number;
  /** Last numbered scene of the absence. */
  toScene: number;
  scenes: number;
}

export interface EnsembleThirdPresence {
  /** 1, 2, or 3 — which third of the numbered scenes. */
  third: number;
  scenes: number[];
  speeches: number;
  words: number;
}

export interface EnsembleMember {
  /** Display name: first form seen in the script. */
  name: string;
  key: string;
  kind: ScreenplayEnsembleCueKind;
  personLike: boolean;
  band: EnsemblePresenceBand;
  cues: number;
  speeches: number;
  emptyCues: number;
  dualCues: number;
  words: number;
  dialogueWords: number;
  lyricsWords: number;
  /** Share of all spoken words, collective cues included. */
  wordShare: number;
  /** Share of person-like spoken words; null for collective/joint. */
  personWordShare: number | null;
  speechShare: number;
  meanSpeechWords: number | null;
  medianSpeechWords: number | null;
  longestSpeechWords: number | null;
  /** Numbered scenes spoken in, ascending. */
  scenesSpeaking: number[];
  /** Numbered scenes cued in (speaking or not), ascending. */
  scenesCued: number[];
  sceneCount: number;
  /** sceneCount over numbered scenes. */
  sceneShare: number;
  preludeSpeeches: number;
  firstScene: number | null;
  lastScene: number | null;
  firstCueElementIndex: number;
  lastCueElementIndex: number;
  /** 1-based order of first speech among speaking members. */
  entranceOrder: number | null;
  /** 1-based order of last speech, earliest exit first. */
  exitOrder: number | null;
  /** lastScene - firstScene + 1; 0 with no speaking scene. */
  spanScenes: number;
  /** sceneCount over spanScenes; 0 with no speaking scene. */
  activeShareWithinSpan: number;
  /** Absence runs between first and last speaking scene. */
  absenceRuns: EnsembleAbsenceRun[];
  longestAbsenceScenes: number;
  /** Returns after an absence of at least one scene. */
  returns: number;
  /** Returns after an absence at/above the long-absence option. */
  longAbsenceReturns: number;
  scenesBeforeFirst: number;
  scenesAfterLast: number;
  thirds: EnsembleThirdPresence[];
  voiceOverSpeeches: number;
  offScreenSpeeches: number;
  continuedSpeeches: number;
  /** Every speech is voice-over or off-screen. */
  voiceOnly: boolean;
  /** Name occurrences in action elements (full name or a unique
   *  name token; possessives count). */
  actionMentions: number;
  actionMentionElements: number;
  actionMentionScenes: number[];
  /** Name occurrences in other members' speeches. */
  dialogueMentionsReceived: number;
  dialogueMentionScenes: number[];
  selfMentions: number;
  mentionedBy: EnsembleMentionCount[];
  mentionsOthers: EnsembleMentionCount[];
  /** Numbered scenes where the member is named (action or
   *  dialogue) but does not speak — talked about while absent. */
  absentMentionScenes: number[];
  /** Distinct co-presence partners in the person network. */
  partners: number;
  /** Sum of scenes-together over all partners. */
  weightedPartnerScenes: number;
  strongestPartner: {
    name: string;
    scenesTogether: number;
    /** scenesTogether over this member's sceneCount. */
    shareOfScenes: number;
  } | null;
  /** Numbered scenes where this member is the only person speaking. */
  soloScenes: number[];
  largestSceneCast: number | null;
  meanSceneCastSize: number | null;
}

export type EnsembleSceneSizeClass =
  | "no-speakers"
  | "solo"
  | "duo"
  | "trio"
  | "quartet"
  | "large";

export interface EnsembleSceneTurnover {
  retained: string[];
  joined: string[];
  departed: string[];
  /** |retained| over |previous ∪ current| person cast; 1 when both
   *  scenes have no person speaking. */
  jaccard: number;
}

export interface EnsembleSceneRow {
  /** 1-based scene index, or null for the prelude row. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  speeches: number;
  words: number;
  /** Speaking members in first-speech order, collective included. */
  speakers: string[];
  /** Person-like speaking members in first-speech order. */
  personCast: string[];
  collectiveCues: string[];
  /** Person-like cast size. */
  castSize: number;
  sizeClass: EnsembleSceneSizeClass;
  /** Members whose first speaking numbered scene is this one. */
  newSpeakers: string[];
  /** Members who spoke in an earlier scene, sat out the previous
   *  scene, and speak again here. */
  returningSpeakers: string[];
  /** Core-band members who do not speak in this scene. */
  coreAbsent: string[];
  actionMentioned: string[];
  dialogueMentioned: string[];
  /** Named in the scene but not speaking in it. */
  mentionedAbsent: string[];
  topSpeaker: { name: string; words: number; share: number } | null;
  /** Herfindahl concentration of the scene's spoken-word shares. */
  concentration: number;
  /** Consecutive-speech handovers to a different speaker. */
  speakerSwitches: number;
  longestSameSpeakerRun: number;
  turnoverFromPrevious: EnsembleSceneTurnover | null;
  actionElements: number;
  actionWords: number;
}

export interface EnsemblePair {
  speakers: [string, string];
  scenesTogether: number[];
  count: number;
  /** scenesTogether over the union of both members' scenes. */
  jaccardScenes: number;
  shareOfFirstScenes: number;
  shareOfSecondScenes: number;
  /** Consecutive-speech handovers between the pair, either way,
   *  within one scene (prelude included). */
  exchanges: number;
  firstToSecond: number;
  secondToFirst: number;
  /** 1 when handovers split evenly, 0 when they run one way;
   *  0 when there are no exchanges. */
  exchangeBalance: number;
  /** Words each spoke in the scenes they share, in speakers order. */
  wordsTogether: [number, number];
  firstTogetherScene: number | null;
  lastTogetherScene: number | null;
  /** Dialogue mentions of each other, in speakers order:
   *  [first mentions second, second mentions first]. */
  mentionsEachOther: [number, number];
  /** Numbered scenes where action names both members. */
  actionCoMentionScenes: number[];
}

export interface EnsembleNeverMeetPair {
  speakers: [string, string];
  /** Speaking numbered scenes of each, in speakers order. */
  sceneCounts: [number, number];
  combinedWords: number;
}

export interface EnsembleConstellation {
  kind: "trio" | "exact-cast";
  members: string[];
  scenes: number[];
  count: number;
}

export interface EnsembleComponent {
  members: string[];
  size: number;
  /** Co-presence edges inside the component. */
  edges: number;
  /** Union of members' speaking numbered scenes. */
  scenes: number[];
}

export interface EnsembleBridge {
  speakers: [string, string];
  scenesTogether: number;
}

export interface EnsembleNetwork {
  nodes: number;
  edges: number;
  /** Edges over possible edges (0 with fewer than two nodes). */
  density: number;
  components: EnsembleComponent[];
  /** Members who share no scene with anyone in the network. */
  isolates: string[];
  /** Members whose removal splits their component in two — the
   *  only bridge between two parts of the company. */
  articulationPoints: string[];
  /** Co-presence edges whose removal disconnects their endpoints. */
  bridges: EnsembleBridge[];
}

export interface EnsembleActionOnlyCandidate {
  name: string;
  /** Uppercase name occurrences in action. */
  mentions: number;
  elements: number;
  scenes: number[];
  elementIndexes: number[];
  /** "introduced": a parenthetical follows the name at least once
   *  ("WREN (20s)"); "repeated": listed on repetition alone;
   *  "introduced-and-repeated": both. */
  basis: "introduced" | "repeated" | "introduced-and-repeated";
}

export interface EnsembleThirdSummary {
  third: number;
  scenes: number[];
  /** Person-like members speaking in the third. */
  speakers: string[];
  speeches: number;
  words: number;
  /** Members whose first speaking numbered scene falls here. */
  introductions: string[];
}

export type EnsembleObservationCode =
  | "no-speeches"
  | "single-speaker"
  | "orphan-dialogue"
  | "empty-cue"
  | "collective-cue"
  | "voice-only-member"
  | "isolate"
  | "disconnected-ensemble"
  | "never-meet-pairs"
  | "late-introduction"
  | "long-absence-return"
  | "action-only-candidate"
  | "mentioned-but-absent"
  | "scene-without-speakers";

export interface EnsembleObservation {
  code: EnsembleObservationCode;
  message: string;
  /** Scene indexes, element indexes, or counts the message rests on. */
  refs: number[];
  speakers: string[];
}

export interface EnsembleSummary {
  elements: number;
  scenes: number;
  speeches: number;
  /** Distinct cue names, collective and joint included. */
  speakers: number;
  personSpeakers: number;
  collectiveSpeakers: number;
  cues: number;
  emptyCues: number;
  orphanBlocks: number;
  words: number;
  dialogueWords: number;
  lyricsWords: number;
  actionElements: number;
  actionWords: number;
  /** Person-like cast size per numbered scene. */
  meanCastSize: number | null;
  medianCastSize: number | null;
  minCastSize: number | null;
  maxCastSize: number | null;
  soloScenes: number;
  duoScenes: number;
  trioScenes: number;
  quartetScenes: number;
  largeScenes: number;
  scenesWithoutSpeakers: number;
  /** Mean cast-turnover Jaccard over consecutive numbered scenes. */
  meanTurnoverJaccard: number | null;
  thirds: EnsembleThirdSummary[];
  /** Spoken-word distribution over person-like speaking members. */
  wordBalance: EnsembleBalance;
  /** Speaking-scene distribution over person-like members who
   *  speak in at least one numbered scene. */
  sceneBalance: EnsembleBalance;
  topSpeaker: { name: string; words: number; share: number } | null;
  pairsMeeting: number;
  neverMeetPairs: number;
  recurringConstellations: number;
  actionMentions: number;
  dialogueMentions: number;
  absentMentionScenes: number;
  actionOnlyCandidates: number;
}

export interface ScreenplayEnsembleReport {
  descriptiveOnly: true;
  summary: EnsembleSummary;
  /** Every cue name, most spoken words first. */
  members: EnsembleMember[];
  /** Prelude row when prelude material exists, then one row per scene. */
  scenes: EnsembleSceneRow[];
  /** Co-presence pairs, most scenes together first. */
  pairs: EnsemblePair[];
  /** Person pairs who both speak in numbered scenes but never
   *  share one, largest combined words first (capped by option). */
  neverMeetPairs: EnsembleNeverMeetPair[];
  constellations: EnsembleConstellation[];
  network: EnsembleNetwork;
  actionOnlyCandidates: EnsembleActionOnlyCandidate[];
  observations: EnsembleObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Mention scanning
// ---------------------------------------------------------------------------

const NAME_TITLE_TOKENS: ReadonlySet<string> = new Set([
  "DR", "MR", "MRS", "MS", "MISS", "PROFESSOR", "CAPTAIN",
  "DETECTIVE", "LIEUTENANT", "SERGEANT", "GENERAL", "COLONEL",
  "FATHER", "MOTHER", "SISTER", "BROTHER", "AUNT", "UNCLE",
  "THE", "OLD", "YOUNG", "LITTLE",
]);

interface MentionTarget {
  key: string;
  /** Full normalized name, e.g. "DR. MARA VANCE". */
  fullName: string;
  /** Unique name tokens that also count as a mention ("MARA"). */
  aliases: string[];
}

/**
 * Mention targets for person-like members. A name token counts as
 * an alias only when exactly one person-like member carries it, so
 * "JON" never credits both JON SMITH and JON REYES. Titles and
 * short tokens are never aliases. Collective and joint cues are
 * not mention targets ("all" is a word, not a name).
 */
function buildMentionTargets(
  memberKeys: readonly string[],
  kindOf: (key: string) => ScreenplayEnsembleCueKind,
): MentionTarget[] {
  const personKeys = memberKeys.filter((key) => isPersonLike(kindOf(key)));
  const tokenOwners = new Map<string, Set<string>>();
  const tokensOf = new Map<string, string[]>();
  for (const key of personKeys) {
    const tokens = key
      .split(/[^A-Z0-9']+/)
      .filter(
        (token) =>
          token.length >= 3 &&
          !NAME_TITLE_TOKENS.has(token) &&
          !/^\d+$/.test(token),
      );
    tokensOf.set(key, tokens);
    for (const token of new Set(tokens)) {
      let owners = tokenOwners.get(token);
      if (!owners) {
        owners = new Set();
        tokenOwners.set(token, owners);
      }
      owners.add(key);
    }
  }
  return personKeys.map((key) => ({
    key,
    fullName: key,
    aliases: (tokensOf.get(key) ?? []).filter(
      (token) => tokenOwners.get(token)?.size === 1 && token !== key,
    ),
  }));
}

/**
 * Occurrences of each target's name in one text. Full-name matches
 * are counted first and masked out, so "MARA VANCE" is one mention
 * of MARA VANCE, not also one of the alias MARA. A possessive
 * ("Mara's") counts. Matching is case-insensitive and
 * word-boundaried; a member whose name is a common word (WILL,
 * GRACE) will collect that word's ordinary uses — a stated limit
 * of surface matching.
 */
function countMentions(
  text: string,
  targets: readonly MentionTarget[],
): Map<string, number> {
  const masked = maskText(text).toUpperCase().split("");
  const counts = new Map<string, number>();
  const scan = (pattern: string, key: string) => {
    const joined = masked.join("");
    const regex = new RegExp(
      `(?<![A-Z0-9'])${escapeRegExp(pattern).replace(/ /g, "\\s+")}` +
        `(?![A-Z0-9])`,
      "g",
    );
    let found: RegExpExecArray | null;
    while ((found = regex.exec(joined)) !== null) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      for (let i = found.index; i < found.index + found[0].length; i++) {
        masked[i] = " ";
      }
      if (regex.lastIndex === found.index) regex.lastIndex += 1;
    }
  };
  // Longest full names first, so a longer name claims its span
  // before a shorter name inside it can.
  const byLength = [...targets].sort(
    (a, b) => b.fullName.length - a.fullName.length,
  );
  for (const target of byLength) scan(target.fullName, target.key);
  for (const target of targets) {
    for (const alias of target.aliases) scan(alias, target.key);
  }
  return counts;
}

// ---------------------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------------------

function sizeClassOf(castSize: number): EnsembleSceneSizeClass {
  switch (castSize) {
    case 0: return "no-speakers";
    case 1: return "solo";
    case 2: return "duo";
    case 3: return "trio";
    case 4: return "quartet";
    default: return "large";
  }
}

/** Which third of the numbered scenes a scene falls in (1..3). */
function thirdOf(sceneIndex: number, sceneTotal: number): number {
  if (sceneTotal <= 0) return 1;
  return Math.min(3, Math.floor(((sceneIndex - 1) * 3) / sceneTotal) + 1);
}

interface MemberAcc {
  key: string;
  name: string;
  kind: ScreenplayEnsembleCueKind;
  cues: CueRecord[];
  speeches: SpeechRecord[];
  scenesSpeaking: Set<number>;
  scenesCued: Set<number>;
  sceneWords: Map<number, number>;
  actionMentions: number;
  actionMentionElements: Set<number>;
  actionMentionScenes: Set<number>;
  dialogueMentionsReceived: number;
  dialogueMentionScenes: Set<number>;
  selfMentions: number;
  mentionedBy: Map<string, number>;
  mentionsOthers: Map<string, number>;
}

/**
 * The full descriptive report: members with presence bands and
 * mention modes, scene rows with cast turnover, co-presence pairs,
 * never-meet pairs, recurring constellations, the co-presence
 * network with its components/bridges/articulation points,
 * action-only candidates, and factual observations. No score or
 * advice anywhere.
 */
export function buildScreenplayEnsembleReport(
  script: ScreenplayScript,
  options: ScreenplayEnsembleOptions = {},
): ScreenplayEnsembleReport {
  const resolved = resolveOptions(options);
  const extraction = extract(script, resolved);
  const { speeches, cues, sceneHeadings, elementScene } = extraction;
  const sceneTotal = sceneHeadings.length;
  const displayOf = (key: string) =>
    extraction.displayNames.get(key) ?? key;
  const kindOf = (key: string) => classifyEnsembleCue(displayOf(key));

  // --- Member accumulators -------------------------------------------
  const accs = new Map<string, MemberAcc>();
  for (const key of extraction.memberOrder) {
    accs.set(key, {
      key,
      name: displayOf(key),
      kind: kindOf(key),
      cues: [],
      speeches: [],
      scenesSpeaking: new Set(),
      scenesCued: new Set(),
      sceneWords: new Map(),
      actionMentions: 0,
      actionMentionElements: new Set(),
      actionMentionScenes: new Set(),
      dialogueMentionsReceived: 0,
      dialogueMentionScenes: new Set(),
      selfMentions: 0,
      mentionedBy: new Map(),
      mentionsOthers: new Map(),
    });
  }
  for (const cue of cues) {
    const acc = accs.get(cue.memberKey);
    if (!acc) continue;
    acc.cues.push(cue);
    if (cue.sceneIndex !== null) acc.scenesCued.add(cue.sceneIndex);
  }
  for (const speech of speeches) {
    const acc = accs.get(speech.memberKey);
    if (!acc) continue;
    acc.speeches.push(speech);
    if (speech.sceneIndex !== null) {
      acc.scenesSpeaking.add(speech.sceneIndex);
      acc.sceneWords.set(
        speech.sceneIndex,
        (acc.sceneWords.get(speech.sceneIndex) ?? 0) + speech.words,
      );
    }
  }

  // --- Mentions --------------------------------------------------------
  const targets = buildMentionTargets(extraction.memberOrder, kindOf);
  const actionMentionedByScene = new Map<string, Set<string>>();
  const dialogueMentionedByScene = new Map<string, Set<string>>();
  const sceneKeyOf = (sceneIndex: number | null) => String(sceneIndex);
  const noteSceneMention = (
    map: Map<string, Set<string>>,
    sceneIndex: number | null,
    key: string,
  ) => {
    const sceneKey = sceneKeyOf(sceneIndex);
    let set = map.get(sceneKey);
    if (!set) {
      set = new Set();
      map.set(sceneKey, set);
    }
    set.add(key);
  };

  let actionElements = 0;
  let actionWords = 0;
  const actionByScene = new Map<
    string, { elements: number; words: number }
  >();
  script.elements.forEach((element, elementIndex) => {
    if (element.type !== "action") return;
    actionElements += 1;
    const words = countWords(element.text);
    actionWords += words;
    const sceneIndex = elementScene[elementIndex];
    const bucket = actionByScene.get(sceneKeyOf(sceneIndex)) ??
      { elements: 0, words: 0 };
    bucket.elements += 1;
    bucket.words += words;
    actionByScene.set(sceneKeyOf(sceneIndex), bucket);
    for (const [key, count] of countMentions(element.text, targets)) {
      const acc = accs.get(key);
      if (!acc) continue;
      acc.actionMentions += count;
      acc.actionMentionElements.add(elementIndex);
      if (sceneIndex !== null) acc.actionMentionScenes.add(sceneIndex);
      noteSceneMention(actionMentionedByScene, sceneIndex, key);
    }
  });

  let dialogueMentionsTotal = 0;
  for (const speech of speeches) {
    for (const [key, count] of countMentions(speech.text, targets)) {
      const acc = accs.get(key);
      if (!acc) continue;
      if (key === speech.memberKey) {
        acc.selfMentions += count;
        continue;
      }
      dialogueMentionsTotal += count;
      acc.dialogueMentionsReceived += count;
      if (speech.sceneIndex !== null) {
        acc.dialogueMentionScenes.add(speech.sceneIndex);
      }
      acc.mentionedBy.set(
        speech.memberKey,
        (acc.mentionedBy.get(speech.memberKey) ?? 0) + count,
      );
      const speakerAcc = accs.get(speech.memberKey);
      if (speakerAcc) {
        speakerAcc.mentionsOthers.set(
          key, (speakerAcc.mentionsOthers.get(key) ?? 0) + count);
      }
      noteSceneMention(dialogueMentionedByScene, speech.sceneIndex, key);
    }
  }

  // --- Scene casts -----------------------------------------------------
  interface SceneCast {
    sceneIndex: number | null;
    speeches: SpeechRecord[];
    speakerKeys: string[];
    personKeys: string[];
  }
  const castOf = (sceneIndex: number | null): SceneCast => {
    const sceneSpeeches = speeches.filter(
      (speech) => speech.sceneIndex === sceneIndex);
    const speakerKeys: string[] = [];
    for (const speech of sceneSpeeches) {
      if (!speakerKeys.includes(speech.memberKey)) {
        speakerKeys.push(speech.memberKey);
      }
    }
    return {
      sceneIndex,
      speeches: sceneSpeeches,
      speakerKeys,
      personKeys: speakerKeys.filter(
        (key) => isPersonLike(kindOf(key))),
    };
  };
  const numberedCasts = sceneHeadings.map((heading) =>
    castOf(heading.index));
  const preludeCast = castOf(null);
  const hasPrelude = elementScene.some((scene) => scene === null) &&
    script.elements.length > 0 &&
    (sceneTotal === 0 || elementScene[0] === null);

  const firstSpeakingScene = new Map<string, number>();
  const lastSpeakingScene = new Map<string, number>();
  for (const acc of accs.values()) {
    const scenes = [...acc.scenesSpeaking].sort((a, b) => a - b);
    if (scenes.length > 0) {
      firstSpeakingScene.set(acc.key, scenes[0]);
      lastSpeakingScene.set(acc.key, scenes[scenes.length - 1]);
    }
  }

  const bandOf = (acc: MemberAcc): EnsemblePresenceBand => {
    if (acc.speeches.length === 0) return "cue-only";
    if (acc.scenesSpeaking.size === 0) return "prelude-only";
    if (
      sceneTotal > 0 &&
      acc.scenesSpeaking.size / sceneTotal >= resolved.coreSceneShare
    ) {
      return "core";
    }
    return acc.scenesSpeaking.size >= 2 ? "recurring" : "single-scene";
  };
  const coreKeys = new Set(
    [...accs.values()]
      .filter((acc) => bandOf(acc) === "core")
      .map((acc) => acc.key),
  );

  // --- Pairs and network ----------------------------------------------
  const networkKeys = extraction.memberOrder.filter((key) => {
    const acc = accs.get(key);
    if (!acc || acc.speeches.length === 0) return false;
    return isPersonLike(acc.kind) || resolved.includeCollectiveInNetwork;
  });
  const pairId = (a: string, b: string) => `${a}\u0000${b}`;
  interface PairAcc {
    a: string;
    b: string;
    scenesTogether: number[];
    aToB: number;
    bToA: number;
  }
  const pairAccs = new Map<string, PairAcc>();
  const pairAccOf = (x: string, y: string): PairAcc => {
    const [a, b] = displayOf(x).localeCompare(displayOf(y)) <= 0
      ? [x, y] : [y, x];
    const id = pairId(a, b);
    let pair = pairAccs.get(id);
    if (!pair) {
      pair = { a, b, scenesTogether: [], aToB: 0, bToA: 0 };
      pairAccs.set(id, pair);
    }
    return pair;
  };
  const networkSet = new Set(networkKeys);
  for (const cast of numberedCasts) {
    const present = cast.speakerKeys.filter((key) => networkSet.has(key));
    for (let i = 0; i < present.length; i++) {
      for (let j = i + 1; j < present.length; j++) {
        pairAccOf(present[i], present[j]).scenesTogether.push(
          cast.sceneIndex as number);
      }
    }
  }
  for (let i = 0; i + 1 < speeches.length; i++) {
    const from = speeches[i];
    const to = speeches[i + 1];
    if (from.sceneIndex !== to.sceneIndex) continue;
    if (from.memberKey === to.memberKey) continue;
    if (!networkSet.has(from.memberKey) || !networkSet.has(to.memberKey)) {
      continue;
    }
    const pair = pairAccOf(from.memberKey, to.memberKey);
    if (pair.a === from.memberKey) pair.aToB += 1;
    else pair.bToA += 1;
  }
  // Pairs that only exchange in the prelude never share a numbered
  // scene; they are not co-presence pairs and stay out of the list.
  const meetingPairs = [...pairAccs.values()].filter(
    (pair) => pair.scenesTogether.length > 0);

  const adjacency = new Map<string, Set<string>>();
  for (const key of networkKeys) adjacency.set(key, new Set());
  for (const pair of meetingPairs) {
    adjacency.get(pair.a)?.add(pair.b);
    adjacency.get(pair.b)?.add(pair.a);
  }
  const componentKeysOf = (
    nodes: readonly string[],
    removedNode: string | null,
    removedEdge: readonly [string, string] | null,
  ): string[][] => {
    const nodeSet = new Set(nodes.filter((key) => key !== removedNode));
    const seen = new Set<string>();
    const components: string[][] = [];
    for (const start of nodes) {
      if (!nodeSet.has(start) || seen.has(start)) continue;
      const component: string[] = [];
      const queue = [start];
      seen.add(start);
      while (queue.length > 0) {
        const node = queue.pop() as string;
        component.push(node);
        for (const next of adjacency.get(node) ?? []) {
          if (!nodeSet.has(next) || seen.has(next)) continue;
          if (
            removedEdge &&
            ((node === removedEdge[0] && next === removedEdge[1]) ||
              (node === removedEdge[1] && next === removedEdge[0]))
          ) {
            continue;
          }
          seen.add(next);
          queue.push(next);
        }
      }
      components.push(component);
    }
    return components;
  };
  const rawComponents = componentKeysOf(networkKeys, null, null);
  const components: EnsembleComponent[] = rawComponents
    .map((keys) => {
      const keySet = new Set(keys);
      const scenes = new Set<number>();
      for (const key of keys) {
        for (const scene of accs.get(key)?.scenesSpeaking ?? []) {
          scenes.add(scene);
        }
      }
      return {
        members: keys.map(displayOf).sort((a, b) => a.localeCompare(b)),
        size: keys.length,
        edges: meetingPairs.filter(
          (pair) => keySet.has(pair.a) && keySet.has(pair.b)).length,
        scenes: [...scenes].sort((a, b) => a - b),
      };
    })
    .sort(
      (a, b) =>
        b.size - a.size ||
        (a.members[0] ?? "").localeCompare(b.members[0] ?? ""),
    );
  const isolates = networkKeys
    .filter((key) => (adjacency.get(key)?.size ?? 0) === 0)
    .map(displayOf)
    .sort((a, b) => a.localeCompare(b));
  const articulationPoints = networkKeys
    .filter(
      (key) =>
        componentKeysOf(networkKeys, key, null).length >
        rawComponents.length,
    )
    .map(displayOf)
    .sort((a, b) => a.localeCompare(b));
  const bridges: EnsembleBridge[] = meetingPairs
    .filter((pair) => {
      const without = componentKeysOf(
        networkKeys, null, [pair.a, pair.b]);
      return !without.some(
        (component) =>
          component.includes(pair.a) && component.includes(pair.b));
    })
    .map((pair) => ({
      speakers: [displayOf(pair.a), displayOf(pair.b)] as [string, string],
      scenesTogether: pair.scenesTogether.length,
    }))
    .sort(
      (a, b) =>
        a.speakers[0].localeCompare(b.speakers[0]) ||
        a.speakers[1].localeCompare(b.speakers[1]),
    );
  const network: EnsembleNetwork = {
    nodes: networkKeys.length,
    edges: meetingPairs.length,
    density: networkKeys.length > 1
      ? round(
          (2 * meetingPairs.length) /
            (networkKeys.length * (networkKeys.length - 1)),
          4,
        )
      : 0,
    components,
    isolates,
    articulationPoints,
    bridges,
  };

  const pairs: EnsemblePair[] = meetingPairs
    .map((pair) => {
      const accA = accs.get(pair.a) as MemberAcc;
      const accB = accs.get(pair.b) as MemberAcc;
      const union = new Set([
        ...accA.scenesSpeaking, ...accB.scenesSpeaking]);
      const exchanges = pair.aToB + pair.bToA;
      const wordsInShared = (acc: MemberAcc) =>
        pair.scenesTogether.reduce(
          (sum, scene) => sum + (acc.sceneWords.get(scene) ?? 0), 0);
      const actionCoMentionScenes: number[] = [];
      for (let scene = 1; scene <= sceneTotal; scene++) {
        const mentioned = actionMentionedByScene.get(sceneKeyOf(scene));
        if (mentioned?.has(pair.a) && mentioned?.has(pair.b)) {
          actionCoMentionScenes.push(scene);
        }
      }
      return {
        speakers: [displayOf(pair.a), displayOf(pair.b)] as
          [string, string],
        scenesTogether: [...pair.scenesTogether],
        count: pair.scenesTogether.length,
        jaccardScenes: share(pair.scenesTogether.length, union.size),
        shareOfFirstScenes: share(
          pair.scenesTogether.length, accA.scenesSpeaking.size),
        shareOfSecondScenes: share(
          pair.scenesTogether.length, accB.scenesSpeaking.size),
        exchanges,
        firstToSecond: pair.aToB,
        secondToFirst: pair.bToA,
        exchangeBalance: exchanges > 0
          ? round(1 - Math.abs(pair.aToB - pair.bToA) / exchanges, 4)
          : 0,
        wordsTogether: [wordsInShared(accA), wordsInShared(accB)] as
          [number, number],
        firstTogetherScene: pair.scenesTogether[0] ?? null,
        lastTogetherScene:
          pair.scenesTogether[pair.scenesTogether.length - 1] ?? null,
        mentionsEachOther: [
          accA.mentionsOthers.get(pair.b) ?? 0,
          accB.mentionsOthers.get(pair.a) ?? 0,
        ] as [number, number],
        actionCoMentionScenes,
      };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.exchanges - a.exchanges ||
        a.speakers[0].localeCompare(b.speakers[0]) ||
        a.speakers[1].localeCompare(b.speakers[1]),
    );

  // Never-meet pairs are a person-ensemble fact regardless of the
  // network option: both speak in numbered scenes, never the same.
  const sceneSpeakers = extraction.memberOrder.filter((key) => {
    const acc = accs.get(key);
    return acc !== undefined && isPersonLike(acc.kind) &&
      acc.scenesSpeaking.size > 0;
  });
  const metPairIds = new Set(
    meetingPairs.map((pair) => pairId(pair.a, pair.b)));
  const allNeverMeet: EnsembleNeverMeetPair[] = [];
  for (let i = 0; i < sceneSpeakers.length; i++) {
    for (let j = i + 1; j < sceneSpeakers.length; j++) {
      const x = sceneSpeakers[i];
      const y = sceneSpeakers[j];
      const [a, b] = displayOf(x).localeCompare(displayOf(y)) <= 0
        ? [x, y] : [y, x];
      if (metPairIds.has(pairId(a, b))) continue;
      // A pair can meet while collective cues are in the network
      // only if both are person-like, so the check above is exact;
      // still, verify directly against scene sets.
      const accA = accs.get(a) as MemberAcc;
      const accB = accs.get(b) as MemberAcc;
      const shareScene = [...accA.scenesSpeaking].some(
        (scene) => accB.scenesSpeaking.has(scene));
      if (shareScene) continue;
      const wordsOf = (acc: MemberAcc) =>
        acc.speeches.reduce((sum, speech) => sum + speech.words, 0);
      allNeverMeet.push({
        speakers: [displayOf(a), displayOf(b)],
        sceneCounts: [accA.scenesSpeaking.size, accB.scenesSpeaking.size],
        combinedWords: wordsOf(accA) + wordsOf(accB),
      });
    }
  }
  allNeverMeet.sort(
    (a, b) =>
      b.combinedWords - a.combinedWords ||
      a.speakers[0].localeCompare(b.speakers[0]) ||
      a.speakers[1].localeCompare(b.speakers[1]),
  );
  const neverMeetPairs = allNeverMeet.slice(
    0, resolved.maxNeverMeetPairs);

  // --- Constellations ---------------------------------------------------
  const constellationMap = new Map<string, EnsembleConstellation>();
  const noteConstellation = (
    kind: EnsembleConstellation["kind"],
    keys: readonly string[],
    sceneIndex: number,
  ) => {
    const members = keys.map(displayOf).sort((a, b) => a.localeCompare(b));
    const id = `${kind}\u0000${members.join("\u0000")}`;
    let entry = constellationMap.get(id);
    if (!entry) {
      entry = { kind, members, scenes: [], count: 0 };
      constellationMap.set(id, entry);
    }
    entry.scenes.push(sceneIndex);
    entry.count = entry.scenes.length;
  };
  for (const cast of numberedCasts) {
    const sceneIndex = cast.sceneIndex as number;
    if (cast.personKeys.length >= 3) {
      noteConstellation("exact-cast", cast.personKeys, sceneIndex);
    }
    const person = cast.personKeys;
    for (let i = 0; i < person.length; i++) {
      for (let j = i + 1; j < person.length; j++) {
        for (let k = j + 1; k < person.length; k++) {
          noteConstellation(
            "trio", [person[i], person[j], person[k]], sceneIndex);
        }
      }
    }
  }
  const constellations = [...constellationMap.values()]
    .filter((entry) => entry.count >= resolved.recurringGroupMinScenes)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.members.length - a.members.length ||
        a.members.join(", ").localeCompare(b.members.join(", ")),
    );

  // --- Action-only candidates ------------------------------------------
  const knownNameTokens = new Set<string>();
  for (const key of extraction.memberOrder) {
    knownNameTokens.add(key);
    for (const token of key.split(/[^A-Z0-9']+/)) {
      if (token.length >= 3) knownNameTokens.add(token);
    }
  }
  const actionOnlyCandidates = findActionOnlyCandidates(
    script, elementScene, knownNameTokens, resolved);

  // --- Members -----------------------------------------------------------
  const totalWords = speeches.reduce((sum, speech) => sum + speech.words, 0);
  const personWords = speeches
    .filter((speech) => isPersonLike(kindOf(speech.memberKey)))
    .reduce((sum, speech) => sum + speech.words, 0);
  const speakingKeys = extraction.memberOrder.filter(
    (key) => (accs.get(key)?.speeches.length ?? 0) > 0);
  const entranceOrder = new Map<string, number>();
  [...speakingKeys]
    .sort(
      (a, b) =>
        (accs.get(a)?.speeches[0].cueElementIndex ?? 0) -
        (accs.get(b)?.speeches[0].cueElementIndex ?? 0),
    )
    .forEach((key, index) => entranceOrder.set(key, index + 1));
  const exitOrder = new Map<string, number>();
  [...speakingKeys]
    .sort((a, b) => {
      const speechesA = accs.get(a)?.speeches ?? [];
      const speechesB = accs.get(b)?.speeches ?? [];
      return (
        (speechesA[speechesA.length - 1]?.cueElementIndex ?? 0) -
        (speechesB[speechesB.length - 1]?.cueElementIndex ?? 0)
      );
    })
    .forEach((key, index) => exitOrder.set(key, index + 1));

  const partnerStats = new Map<
    string,
    { partners: number; weighted: number; strongest: string | null;
      strongestScenes: number }
  >();
  for (const key of networkKeys) {
    partnerStats.set(key, {
      partners: adjacency.get(key)?.size ?? 0,
      weighted: 0,
      strongest: null,
      strongestScenes: 0,
    });
  }
  for (const pair of meetingPairs) {
    for (const [key, other] of [[pair.a, pair.b], [pair.b, pair.a]]) {
      const stats = partnerStats.get(key);
      if (!stats) continue;
      stats.weighted += pair.scenesTogether.length;
      if (
        pair.scenesTogether.length > stats.strongestScenes ||
        (pair.scenesTogether.length === stats.strongestScenes &&
          stats.strongest !== null &&
          displayOf(other).localeCompare(displayOf(stats.strongest)) < 0)
      ) {
        stats.strongest = other;
        stats.strongestScenes = pair.scenesTogether.length;
      }
    }
  }

  const mentionCounts = (
    map: Map<string, number>,
  ): EnsembleMentionCount[] =>
    [...map.entries()]
      .map(([key, count]) => ({ speaker: displayOf(key), count }))
      .sort(
        (a, b) =>
          b.count - a.count || a.speaker.localeCompare(b.speaker));

  const members: EnsembleMember[] = [...accs.values()]
    .map((acc) => {
      const words = acc.speeches.reduce(
        (sum, speech) => sum + speech.words, 0);
      const speechWordCounts = acc.speeches.map((speech) => speech.words);
      const scenesSpeaking = [...acc.scenesSpeaking].sort((a, b) => a - b);
      const firstScene = scenesSpeaking[0] ?? null;
      const lastScene = scenesSpeaking[scenesSpeaking.length - 1] ?? null;
      const absenceRuns: EnsembleAbsenceRun[] = [];
      for (let i = 0; i + 1 < scenesSpeaking.length; i++) {
        const gap = scenesSpeaking[i + 1] - scenesSpeaking[i] - 1;
        if (gap > 0) {
          absenceRuns.push({
            fromScene: scenesSpeaking[i] + 1,
            toScene: scenesSpeaking[i + 1] - 1,
            scenes: gap,
          });
        }
      }
      const absentMentionScenes = [
        ...new Set([
          ...acc.actionMentionScenes, ...acc.dialogueMentionScenes]),
      ]
        .filter((scene) => !acc.scenesSpeaking.has(scene))
        .sort((a, b) => a - b);
      const thirds: EnsembleThirdPresence[] = [1, 2, 3].map((third) => {
        const inThird = acc.speeches.filter(
          (speech) =>
            speech.sceneIndex !== null &&
            thirdOf(speech.sceneIndex, sceneTotal) === third);
        return {
          third,
          scenes: scenesSpeaking.filter(
            (scene) => thirdOf(scene, sceneTotal) === third),
          speeches: inThird.length,
          words: inThird.reduce((sum, speech) => sum + speech.words, 0),
        };
      });
      const castSizes = scenesSpeaking.map(
        (scene) => numberedCasts[scene - 1]?.personKeys.length ?? 0);
      const soloScenes = scenesSpeaking.filter(
        (scene) =>
          (numberedCasts[scene - 1]?.personKeys.length ?? 0) === 1);
      const stats = partnerStats.get(acc.key);
      const extensionCount = (kind: ScreenplayExtensionKind) =>
        acc.speeches.filter(
          (speech) => speech.extensionKind === kind).length;
      return {
        name: acc.name,
        key: acc.key,
        kind: acc.kind,
        personLike: isPersonLike(acc.kind),
        band: bandOf(acc),
        cues: acc.cues.length,
        speeches: acc.speeches.length,
        emptyCues: acc.cues.filter((cue) => !cue.spoke).length,
        dualCues: acc.cues.filter((cue) => cue.dual).length,
        words,
        dialogueWords: acc.speeches.reduce(
          (sum, speech) => sum + speech.dialogueWords, 0),
        lyricsWords: acc.speeches.reduce(
          (sum, speech) => sum + speech.lyricsWords, 0),
        wordShare: share(words, totalWords),
        personWordShare: isPersonLike(acc.kind)
          ? share(words, personWords)
          : null,
        speechShare: share(acc.speeches.length, speeches.length),
        meanSpeechWords: mean(speechWordCounts),
        medianSpeechWords: median(speechWordCounts),
        longestSpeechWords: speechWordCounts.length > 0
          ? Math.max(...speechWordCounts)
          : null,
        scenesSpeaking,
        scenesCued: [...acc.scenesCued].sort((a, b) => a - b),
        sceneCount: scenesSpeaking.length,
        sceneShare: share(scenesSpeaking.length, sceneTotal),
        preludeSpeeches: acc.speeches.filter(
          (speech) => speech.sceneIndex === null).length,
        firstScene,
        lastScene,
        firstCueElementIndex: acc.cues[0]?.elementIndex ?? -1,
        lastCueElementIndex:
          acc.cues[acc.cues.length - 1]?.elementIndex ?? -1,
        entranceOrder: entranceOrder.get(acc.key) ?? null,
        exitOrder: exitOrder.get(acc.key) ?? null,
        spanScenes: firstScene !== null && lastScene !== null
          ? lastScene - firstScene + 1
          : 0,
        activeShareWithinSpan: firstScene !== null && lastScene !== null
          ? share(scenesSpeaking.length, lastScene - firstScene + 1)
          : 0,
        absenceRuns,
        longestAbsenceScenes: absenceRuns.reduce(
          (max, run) => Math.max(max, run.scenes), 0),
        returns: absenceRuns.length,
        longAbsenceReturns: absenceRuns.filter(
          (run) => run.scenes >= resolved.longAbsenceScenes).length,
        scenesBeforeFirst: firstScene !== null ? firstScene - 1 : 0,
        scenesAfterLast: lastScene !== null ? sceneTotal - lastScene : 0,
        thirds,
        voiceOverSpeeches: extensionCount("voice-over"),
        offScreenSpeeches: extensionCount("off-screen"),
        continuedSpeeches: extensionCount("continued"),
        voiceOnly: acc.speeches.length > 0 &&
          acc.speeches.every(
            (speech) =>
              speech.extensionKind === "voice-over" ||
              speech.extensionKind === "off-screen"),
        actionMentions: acc.actionMentions,
        actionMentionElements: acc.actionMentionElements.size,
        actionMentionScenes: [...acc.actionMentionScenes].sort(
          (a, b) => a - b),
        dialogueMentionsReceived: acc.dialogueMentionsReceived,
        dialogueMentionScenes: [...acc.dialogueMentionScenes].sort(
          (a, b) => a - b),
        selfMentions: acc.selfMentions,
        mentionedBy: mentionCounts(acc.mentionedBy),
        mentionsOthers: mentionCounts(acc.mentionsOthers),
        absentMentionScenes,
        partners: stats?.partners ?? 0,
        weightedPartnerScenes: stats?.weighted ?? 0,
        strongestPartner: stats?.strongest
          ? {
              name: displayOf(stats.strongest),
              scenesTogether: stats.strongestScenes,
              shareOfScenes: share(
                stats.strongestScenes, scenesSpeaking.length),
            }
          : null,
        soloScenes,
        largestSceneCast: castSizes.length > 0
          ? Math.max(...castSizes)
          : null,
        meanSceneCastSize: mean(castSizes),
      };
    })
    .sort(
      (a, b) =>
        b.words - a.words ||
        b.speeches - a.speeches ||
        a.name.localeCompare(b.name),
    );
  const memberByKey = new Map(members.map((member) => [member.key, member]));

  // --- Scene rows ---------------------------------------------------------
  const sceneRowOf = (
    cast: SceneCast,
    heading: SceneHeadingRecord | null,
    previous: SceneCast | null,
  ): EnsembleSceneRow => {
    const sceneIndex = cast.sceneIndex;
    const words = cast.speeches.reduce(
      (sum, speech) => sum + speech.words, 0);
    const wordsBySpeaker = new Map<string, number>();
    for (const speech of cast.speeches) {
      wordsBySpeaker.set(
        speech.memberKey,
        (wordsBySpeaker.get(speech.memberKey) ?? 0) + speech.words,
      );
    }
    let topSpeaker: EnsembleSceneRow["topSpeaker"] = null;
    for (const [key, speakerWords] of wordsBySpeaker) {
      if (
        topSpeaker === null ||
        speakerWords > topSpeaker.words ||
        (speakerWords === topSpeaker.words &&
          displayOf(key).localeCompare(topSpeaker.name) < 0)
      ) {
        topSpeaker = {
          name: displayOf(key),
          words: speakerWords,
          share: share(speakerWords, words),
        };
      }
    }
    let speakerSwitches = 0;
    let longestRun = cast.speeches.length > 0 ? 1 : 0;
    let run = 1;
    for (let i = 1; i < cast.speeches.length; i++) {
      if (cast.speeches[i].memberKey !== cast.speeches[i - 1].memberKey) {
        speakerSwitches += 1;
        run = 1;
      } else {
        run += 1;
        longestRun = Math.max(longestRun, run);
      }
    }
    const actionMentioned = [
      ...(actionMentionedByScene.get(sceneKeyOf(sceneIndex)) ?? []),
    ].map(displayOf).sort((a, b) => a.localeCompare(b));
    const dialogueMentioned = [
      ...(dialogueMentionedByScene.get(sceneKeyOf(sceneIndex)) ?? []),
    ].map(displayOf).sort((a, b) => a.localeCompare(b));
    const speakingSet = new Set(cast.speakerKeys);
    const mentionedAbsent = [
      ...new Set([
        ...(actionMentionedByScene.get(sceneKeyOf(sceneIndex)) ?? []),
        ...(dialogueMentionedByScene.get(sceneKeyOf(sceneIndex)) ?? []),
      ]),
    ]
      .filter((key) => !speakingSet.has(key))
      .map(displayOf)
      .sort((a, b) => a.localeCompare(b));
    let turnover: EnsembleSceneTurnover | null = null;
    if (previous !== null && sceneIndex !== null) {
      const previousSet = new Set(previous.personKeys);
      const currentSet = new Set(cast.personKeys);
      const retained = cast.personKeys.filter((key) => previousSet.has(key));
      const joined = cast.personKeys.filter((key) => !previousSet.has(key));
      const departed = previous.personKeys.filter(
        (key) => !currentSet.has(key));
      const unionSize = new Set([...previousSet, ...currentSet]).size;
      turnover = {
        retained: retained.map(displayOf),
        joined: joined.map(displayOf),
        departed: departed.map(displayOf),
        jaccard: unionSize === 0 ? 1 : share(retained.length, unionSize),
      };
    }
    const actionBucket = actionByScene.get(sceneKeyOf(sceneIndex)) ??
      { elements: 0, words: 0 };
    return {
      sceneIndex,
      sceneNumber: heading?.number ?? null,
      heading: heading?.heading ?? null,
      speeches: cast.speeches.length,
      words,
      speakers: cast.speakerKeys.map(displayOf),
      personCast: cast.personKeys.map(displayOf),
      collectiveCues: cast.speakerKeys
        .filter((key) => !isPersonLike(kindOf(key)))
        .map(displayOf),
      castSize: cast.personKeys.length,
      sizeClass: sizeClassOf(cast.personKeys.length),
      newSpeakers: sceneIndex === null
        ? []
        : cast.speakerKeys
            .filter((key) => firstSpeakingScene.get(key) === sceneIndex)
            .map(displayOf),
      returningSpeakers: sceneIndex === null || sceneIndex <= 1
        ? []
        : cast.speakerKeys
            .filter((key) => {
              const first = firstSpeakingScene.get(key);
              if (first === undefined || first >= sceneIndex) return false;
              const previousCast = numberedCasts[sceneIndex - 2];
              return !(previousCast?.speakerKeys.includes(key) ?? false);
            })
            .map(displayOf),
      coreAbsent: sceneIndex === null
        ? []
        : [...coreKeys]
            .filter((key) => !speakingSet.has(key))
            .map(displayOf)
            .sort((a, b) => a.localeCompare(b)),
      actionMentioned,
      dialogueMentioned,
      mentionedAbsent,
      topSpeaker,
      concentration: words > 0
        ? round(
            [...wordsBySpeaker.values()].reduce(
              (sum, speakerWords) => sum + (speakerWords / words) ** 2, 0),
            4,
          )
        : 0,
      speakerSwitches,
      longestSameSpeakerRun: longestRun,
      turnoverFromPrevious: turnover,
      actionElements: actionBucket.elements,
      actionWords: actionBucket.words,
    };
  };
  const sceneRows: EnsembleSceneRow[] = [];
  if (hasPrelude) sceneRows.push(sceneRowOf(preludeCast, null, null));
  numberedCasts.forEach((cast, index) => {
    sceneRows.push(sceneRowOf(
      cast,
      sceneHeadings[index],
      index > 0 ? numberedCasts[index - 1] : null,
    ));
  });

  // --- Summary --------------------------------------------------------------
  const castSizes = numberedCasts.map((cast) => cast.personKeys.length);
  const thirdsSummary: EnsembleThirdSummary[] = [1, 2, 3].map((third) => {
    const scenesInThird = sceneHeadings
      .map((heading) => heading.index)
      .filter((scene) => thirdOf(scene, sceneTotal) === third);
    const speechesInThird = speeches.filter(
      (speech) =>
        speech.sceneIndex !== null &&
        thirdOf(speech.sceneIndex, sceneTotal) === third);
    const speakerKeys = new Set(
      speechesInThird
        .map((speech) => speech.memberKey)
        .filter((key) => isPersonLike(kindOf(key))));
    return {
      third,
      scenes: scenesInThird,
      speakers: [...speakerKeys].map(displayOf)
        .sort((a, b) => a.localeCompare(b)),
      speeches: speechesInThird.length,
      words: speechesInThird.reduce(
        (sum, speech) => sum + speech.words, 0),
      introductions: extraction.memberOrder
        .filter((key) => {
          const first = firstSpeakingScene.get(key);
          return first !== undefined &&
            thirdOf(first, sceneTotal) === third;
        })
        .map(displayOf),
    };
  });
  const personSpeaking = members.filter(
    (member) => member.personLike && member.speeches > 0);
  const wordBalance = ensembleBalance(
    personSpeaking.map((member) => member.words));
  const sceneBalance = ensembleBalance(
    personSpeaking
      .filter((member) => member.sceneCount > 0)
      .map((member) => member.sceneCount));
  const topPerson = [...personSpeaking].sort(
    (a, b) => b.words - a.words || a.name.localeCompare(b.name))[0];
  const turnoverJaccards = sceneRows
    .map((row) => row.turnoverFromPrevious?.jaccard)
    .filter((value): value is number => value !== undefined);

  const summary: EnsembleSummary = {
    elements: script.elements.length,
    scenes: sceneTotal,
    speeches: speeches.length,
    speakers: members.length,
    personSpeakers: members.filter((member) => member.personLike).length,
    collectiveSpeakers: members.filter(
      (member) => !member.personLike).length,
    cues: cues.length,
    emptyCues: cues.filter((cue) => !cue.spoke).length,
    orphanBlocks: extraction.orphanBlocks.length,
    words: totalWords,
    dialogueWords: speeches.reduce(
      (sum, speech) => sum + speech.dialogueWords, 0),
    lyricsWords: speeches.reduce(
      (sum, speech) => sum + speech.lyricsWords, 0),
    actionElements,
    actionWords,
    meanCastSize: mean(castSizes),
    medianCastSize: median(castSizes),
    minCastSize: castSizes.length > 0 ? Math.min(...castSizes) : null,
    maxCastSize: castSizes.length > 0 ? Math.max(...castSizes) : null,
    soloScenes: castSizes.filter((size) => size === 1).length,
    duoScenes: castSizes.filter((size) => size === 2).length,
    trioScenes: castSizes.filter((size) => size === 3).length,
    quartetScenes: castSizes.filter((size) => size === 4).length,
    largeScenes: castSizes.filter((size) => size >= 5).length,
    scenesWithoutSpeakers: castSizes.filter((size) => size === 0).length,
    meanTurnoverJaccard: mean(turnoverJaccards),
    thirds: thirdsSummary,
    wordBalance,
    sceneBalance,
    topSpeaker: topPerson
      ? {
          name: topPerson.name,
          words: topPerson.words,
          share: share(topPerson.words, personWords),
        }
      : null,
    pairsMeeting: pairs.length,
    neverMeetPairs: allNeverMeet.length,
    recurringConstellations: constellations.length,
    actionMentions: members.reduce(
      (sum, member) => sum + member.actionMentions, 0),
    dialogueMentions: dialogueMentionsTotal,
    absentMentionScenes: members.reduce(
      (sum, member) => sum + member.absentMentionScenes.length, 0),
    actionOnlyCandidates: actionOnlyCandidates.length,
  };

  // --- Observations ---------------------------------------------------------
  const observations: EnsembleObservation[] = [];
  const observe = (
    code: EnsembleObservationCode,
    message: string,
    refs: number[] = [],
    speakers: string[] = [],
  ) => observations.push({ code, message, refs, speakers });

  if (speeches.length === 0) {
    observe("no-speeches", "No speeches in the script.");
  } else if (members.filter((member) => member.speeches > 0).length === 1) {
    const only = members.find((member) => member.speeches > 0);
    observe(
      "single-speaker",
      `One speaking member: ${only?.name ?? ""}.`,
      [],
      only ? [only.name] : [],
    );
  }
  if (extraction.orphanBlocks.length > 0) {
    observe(
      "orphan-dialogue",
      `${extraction.orphanBlocks.length} spoken block(s) have no cue ` +
        "and belong to no member.",
      [...extraction.orphanBlocks],
    );
  }
  for (const member of members) {
    if (member.emptyCues > 0) {
      observe(
        "empty-cue",
        `${member.name} is cued ${member.emptyCues} time(s) with no ` +
          "counted dialogue following.",
        accs.get(member.key)?.cues
          .filter((cue) => !cue.spoke)
          .map((cue) => cue.elementIndex) ?? [],
        [member.name],
      );
    }
  }
  for (const member of members) {
    if (!member.personLike && member.speeches > 0) {
      observe(
        "collective-cue",
        `${member.name} speaks as a ${member.kind} cue ` +
          `(${member.speeches} speech(es)); its words are not ` +
          "divided among individuals.",
        [],
        [member.name],
      );
    }
  }
  for (const member of members) {
    if (member.voiceOnly) {
      observe(
        "voice-only-member",
        `${member.name} is heard only in voice-over or off-screen ` +
          `(${member.speeches} speech(es)).`,
        [],
        [member.name],
      );
    }
  }
  for (const name of network.isolates) {
    observe(
      "isolate",
      `${name} shares no numbered scene with any other member ` +
        "of the network.",
      memberByKey.get(memberKeyOf(name))?.scenesSpeaking ?? [],
      [name],
    );
  }
  if (network.components.length > 1) {
    observe(
      "disconnected-ensemble",
      `The co-presence network has ${network.components.length} ` +
        "separate components; no scene connects them.",
      [network.components.length],
      network.components.flatMap((component) => component.members),
    );
  }
  if (allNeverMeet.length > 0) {
    observe(
      "never-meet-pairs",
      `${allNeverMeet.length} person pair(s) speak in numbered ` +
        "scenes but never share one.",
      [allNeverMeet.length],
      [...new Set(allNeverMeet.flatMap((pair) => pair.speakers))],
    );
  }
  if (sceneTotal >= 3) {
    for (const member of members) {
      if (
        member.firstScene !== null &&
        thirdOf(member.firstScene, sceneTotal) === 3
      ) {
        observe(
          "late-introduction",
          `${member.name} first speaks in scene ${member.firstScene}, ` +
            "in the final third of the scenes.",
          [member.firstScene],
          [member.name],
        );
      }
    }
  }
  for (const member of members) {
    for (const run of member.absenceRuns) {
      if (run.scenes >= resolved.longAbsenceScenes) {
        observe(
          "long-absence-return",
          `${member.name} returns after ${run.scenes} scene(s) away ` +
            `(absent scenes ${run.fromScene}–${run.toScene}).`,
          [run.fromScene, run.toScene],
          [member.name],
        );
      }
    }
  }
  for (const candidate of actionOnlyCandidates) {
    observe(
      "action-only-candidate",
      `${candidate.name} is named in action ` +
        `(${candidate.mentions} mention(s)) and never cued.`,
      [...candidate.elementIndexes],
      [candidate.name],
    );
  }
  for (const member of members) {
    if (member.absentMentionScenes.length > 0) {
      observe(
        "mentioned-but-absent",
        `${member.name} is named in scene(s) ` +
          `${member.absentMentionScenes.join(", ")} without ` +
          "speaking in them.",
        [...member.absentMentionScenes],
        [member.name],
      );
    }
  }
  for (const row of sceneRows) {
    if (row.sceneIndex !== null && row.castSize === 0) {
      observe(
        "scene-without-speakers",
        `Scene ${row.sceneNumber} has no person speaking in it.`,
        [row.sceneIndex],
      );
    }
  }

  return {
    descriptiveOnly: true,
    summary,
    members,
    scenes: sceneRows,
    pairs,
    neverMeetPairs,
    constellations,
    network,
    actionOnlyCandidates,
    observations,
    method: [
      "Presence in a scene means speaking in it: a counted speech " +
        "under the member's cue. Being named in action or dialogue " +
        "is reported separately and is not presence.",
      "Speaker identity groups case-insensitively; the display " +
        "name is the first form seen. A cue with no counted " +
        "dialogue is an empty cue, and spoken blocks with no cue " +
        "belong to no member.",
      `Lyrics are ${resolved.includeLyrics ? "counted" : "not counted"} ` +
        "as spoken lines.",
      "Collective and joint cues (ALL, MARA AND JON) are members " +
        "of the cast list but not persons: their words are not " +
        "divided, and they sit outside the co-presence network " +
        (resolved.includeCollectiveInNetwork
          ? "unless included by option, as here."
          : "unless the caller includes them."),
      "Mentions match the full cue name or a name token carried " +
        "by exactly one person-like member, case-insensitively, " +
        "possessives included. A member whose name is a common " +
        "word (WILL, GRACE) collects that word's ordinary uses.",
      "Balance reads distribution shape only: shares, the Gini " +
        "coefficient, Shannon entropy, and the effective cast " +
        "size (the number of equal voices with the same spread). " +
        "Word balance covers person-like speaking members; scene " +
        "balance covers those who speak in a numbered scene.",
      "Co-presence edges join members who speak in the same " +
        "numbered scene. Components, isolates, bridges, and " +
        "articulation points describe that graph as written.",
      "Action-only candidates are uppercase names in action — " +
        "the form Fountain uses to introduce a character — that " +
        "match no cue, listed when introduced with a " +
        "parenthetical or repeated across action elements. A " +
        "capitalized object or place can appear here; the " +
        "evidence elements are listed with each candidate.",
      "Presence bands, thirds, absence runs, and turnover " +
        "describe where members are across the scenes. No shape " +
        "reported here is a quality or a suggestion.",
    ],
  };
}

// ---------------------------------------------------------------------------
// Action-only candidates
// ---------------------------------------------------------------------------

const ACTION_ONLY_STOPWORDS: ReadonlySet<string> = new Set([
  "INT", "EXT", "DAY", "NIGHT", "MORNING", "EVENING", "AFTERNOON",
  "DUSK", "DAWN", "CONTINUOUS", "LATER", "THE", "AND", "BUT",
  "THEN", "SUDDENLY", "CUT", "FADE", "BLACK", "WHITE", "RED",
  "BLUE", "GREEN", "ALL", "EVERYONE", "EVERYBODY", "CROWD",
  "CHORUS", "LIGHT", "LIGHTS", "DOOR", "WINDOW", "TABLE",
  "CHAIR", "ROOM", "HOUSE", "STREET", "CITY", "TOWN", "SIGN",
  "LETTER", "PHONE", "CAR", "BOAT", "SHIP", "TRAIN", "ROAD",
  "HILL", "RIVER", "SEA", "SKY", "SUN", "MOON", "RAIN", "SNOW",
  "WIND", "FIRE", "SMOKE", "DARK", "DARKNESS", "SILENCE",
  "SOUND", "MUSIC", "VOICE", "VOICES", "HAND", "HANDS", "FACE",
  "EYES", "HEAD", "HEART", "BLOOD", "GUN", "KNIFE", "KEY",
  "CLOSE", "WIDE", "ANGLE", "SHOT", "POV", "SUPER", "TITLE",
  "END", "BEGIN", "FLASHBACK", "DREAM", "MONTAGE", "SERIES",
  "BEAT", "PAUSE", "CONTINUED", "MORE", "OFF", "OVER",
]);

/**
 * Uppercase names in action that match no cue — the form Fountain
 * uses to introduce a character ("WREN (20s) waves"). A candidate
 * is listed when a parenthetical follows the name at least once
 * (an introduction) or when it recurs across enough action
 * elements (the option). Sequences containing a known member's
 * name token, and sequences made only of stopwords (times,
 * objects, camera language), are not candidates. This is a
 * surface heuristic: a capitalized place or object can be listed,
 * which is why every candidate carries its evidence elements.
 */
function findActionOnlyCandidates(
  script: ScreenplayScript,
  elementScene: readonly (number | null)[],
  knownNameTokens: ReadonlySet<string>,
  resolved: ResolvedOptions,
): EnsembleActionOnlyCandidate[] {
  interface CandidateAcc {
    name: string;
    mentions: number;
    elements: Set<number>;
    scenes: Set<number>;
    introduced: boolean;
  }
  const byName = new Map<string, CandidateAcc>();
  const sequencePattern =
    /(?<![A-Za-z])[A-Z][A-Z'’-]{2,}(?:\s+(?:[A-Z][A-Z'’-]{2,}|[A-Z]\.)){0,2}(?![A-Za-z])/g;

  script.elements.forEach((element, elementIndex) => {
    if (element.type !== "action") return;
    const masked = maskText(element.text);
    let found: RegExpExecArray | null;
    sequencePattern.lastIndex = 0;
    while ((found = sequencePattern.exec(masked)) !== null) {
      const raw = found[0].replace(/\s+/g, " ").trim();
      const words = raw.split(" ").map((word) => word.replace(/\.$/, ""));
      // Trim stopwords from the edges ("THE WREN" -> "WREN",
      // "WREN SMILES" keeps both: SMILES is not a stopword, and a
      // two-word candidate is a name-shaped guess either way).
      let start = 0;
      let end = words.length;
      while (start < end && ACTION_ONLY_STOPWORDS.has(words[start])) {
        start += 1;
      }
      while (end > start && ACTION_ONLY_STOPWORDS.has(words[end - 1])) {
        end -= 1;
      }
      const kept = words.slice(start, end);
      if (kept.length === 0) continue;
      if (kept.every((word) => ACTION_ONLY_STOPWORDS.has(word))) continue;
      if (kept.some((word) => knownNameTokens.has(word))) continue;
      if (kept.some((word) => COLLECTIVE_CUES.has(word))) continue;
      const name = kept.join(" ");
      const after = masked.slice(found.index + found[0].length);
      const introduced = /^\s*\([^)]*\)/.test(after) &&
        kept.length === words.length;
      let acc = byName.get(name);
      if (!acc) {
        acc = {
          name,
          mentions: 0,
          elements: new Set(),
          scenes: new Set(),
          introduced: false,
        };
        byName.set(name, acc);
      }
      acc.mentions += 1;
      acc.elements.add(elementIndex);
      const scene = elementScene[elementIndex];
      if (scene !== null && scene !== undefined) acc.scenes.add(scene);
      if (introduced) acc.introduced = true;
    }
  });

  return [...byName.values()]
    .filter(
      (acc) =>
        acc.introduced ||
        acc.elements.size >= resolved.actionOnlyMinElements,
    )
    .map((acc) => ({
      name: acc.name,
      mentions: acc.mentions,
      elements: acc.elements.size,
      scenes: [...acc.scenes].sort((a, b) => a - b),
      elementIndexes: [...acc.elements].sort((a, b) => a - b),
      basis: acc.introduced &&
          acc.elements.size >= resolved.actionOnlyMinElements
        ? "introduced-and-repeated" as const
        : acc.introduced
          ? "introduced" as const
          : "repeated" as const,
    }))
    .sort(
      (a, b) =>
        b.mentions - a.mentions || a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Markdown rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayEnsembleOptions {
  /** Member rows to print (default all); the remainder is counted. */
  maxMembers?: number;
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Pair rows to print (default all); the remainder is counted. */
  maxPairs?: number;
  includeScenes?: boolean;
  includePairs?: boolean;
  includeObservations?: boolean;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function capped<T>(items: readonly T[], max: number | undefined): T[] {
  if (max === undefined || !Number.isFinite(max)) return [...items];
  return items.slice(0, Math.max(0, Math.floor(max)));
}

function sceneList(scenes: readonly number[]): string {
  return scenes.length > 0 ? scenes.join(", ") : "—";
}

/** Render the report as a plain Markdown sheet. */
export function renderScreenplayEnsembleReport(
  report: ScreenplayEnsembleReport,
  options: RenderScreenplayEnsembleOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Ensemble depth — the cast as a system");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Members: ${summary.speakers} (${summary.personSpeakers} ` +
      `person-like, ${summary.collectiveSpeakers} collective/joint) · ` +
      `Scenes: ${summary.scenes} · Speeches: ${summary.speeches} · ` +
      `Spoken words: ${summary.words}`,
  );
  lines.push(
    `- Cast size per scene: mean ${summary.meanCastSize ?? "—"}, ` +
      `median ${summary.medianCastSize ?? "—"}, range ` +
      `${summary.minCastSize ?? "—"}–${summary.maxCastSize ?? "—"} ` +
      `(solo ${summary.soloScenes}, duo ${summary.duoScenes}, ` +
      `trio ${summary.trioScenes}, quartet ${summary.quartetScenes}, ` +
      `large ${summary.largeScenes}, ` +
      `no speakers ${summary.scenesWithoutSpeakers})`,
  );
  lines.push(
    `- Word balance (person-like): effective cast ` +
      `${summary.wordBalance.effectiveCount} of ` +
      `${summary.wordBalance.count}, Gini ${summary.wordBalance.gini}, ` +
      `top share ${percent(summary.wordBalance.topShare)}, ` +
      `top three ${percent(summary.wordBalance.topThreeShare)}`,
  );
  lines.push(
    `- Network: ${report.network.nodes} members, ` +
      `${report.network.edges} co-presence edges, density ` +
      `${report.network.density}, ` +
      `${report.network.components.length} component(s), ` +
      `isolates: ${report.network.isolates.join(", ") || "none"}`,
  );
  lines.push(
    `- Pairs meeting: ${summary.pairsMeeting} · Never-meet pairs: ` +
      `${summary.neverMeetPairs} · Recurring constellations: ` +
      `${summary.recurringConstellations} · Mean cast turnover ` +
      `Jaccard: ${summary.meanTurnoverJaccard ?? "—"}`,
  );
  lines.push(
    `- Mentions: ${summary.actionMentions} in action, ` +
      `${summary.dialogueMentions} in dialogue, ` +
      `${summary.absentMentionScenes} member-scene(s) named while ` +
      `absent · Action-only candidates: ` +
      `${summary.actionOnlyCandidates}`,
  );
  if (summary.orphanBlocks > 0 || summary.emptyCues > 0) {
    lines.push(
      `- Outside speeches: ${summary.orphanBlocks} orphan spoken ` +
        `block(s), ${summary.emptyCues} cue(s) with no counted ` +
        "dialogue",
    );
  }

  lines.push("");
  lines.push("## Members");
  if (report.members.length === 0) {
    lines.push("No cue names in the script.");
  } else {
    lines.push(
      "| Member | Kind | Band | Speeches | Words | Word share | " +
        "Scenes | Partners | Named while absent |",
    );
    lines.push(
      "| --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |",
    );
    const shown = capped(report.members, options.maxMembers);
    for (const member of shown) {
      lines.push(
        `| ${cell(member.name)} | ${member.kind} | ${member.band} | ` +
          `${member.speeches} | ${member.words} | ` +
          `${percent(member.wordShare)} | ` +
          `${sceneList(member.scenesSpeaking)} | ${member.partners} | ` +
          `${sceneList(member.absentMentionScenes)} |`,
      );
    }
    if (shown.length < report.members.length) {
      lines.push(
        `…and ${report.members.length - shown.length} more member(s).`);
    }
  }

  if (options.includeScenes !== false) {
    lines.push("");
    lines.push("## Scenes");
    if (report.scenes.length === 0) {
      lines.push("No scenes or prelude material in the script.");
    } else {
      lines.push(
        "| Scene | Cast | Size | Speeches | Words | New | Returning | " +
          "Named while absent | Turnover |",
      );
      lines.push(
        "| --- | --- | --- | ---: | ---: | --- | --- | --- | ---: |",
      );
      const shown = capped(report.scenes, options.maxScenes);
      for (const row of shown) {
        const label = row.sceneIndex === null
          ? "Prelude"
          : `${row.sceneNumber} — ${row.heading ?? ""}`;
        lines.push(
          `| ${cell(label)} | ${cell(row.personCast.join(", ") || "—")} | ` +
            `${row.sizeClass} (${row.castSize}) | ${row.speeches} | ` +
            `${row.words} | ${cell(row.newSpeakers.join(", ") || "—")} | ` +
            `${cell(row.returningSpeakers.join(", ") || "—")} | ` +
            `${cell(row.mentionedAbsent.join(", ") || "—")} | ` +
            `${row.turnoverFromPrevious?.jaccard ?? "—"} |`,
        );
      }
      if (shown.length < report.scenes.length) {
        lines.push(
          `…and ${report.scenes.length - shown.length} more scene(s).`);
      }
    }
  }

  if (options.includePairs !== false) {
    lines.push("");
    lines.push("## Co-presence pairs");
    if (report.pairs.length === 0) {
      lines.push("No two members share a numbered scene.");
    } else {
      lines.push(
        "| Pair | Scenes together | Jaccard | Exchanges | " +
          "Words together | Mentions of each other |",
      );
      lines.push("| --- | ---: | ---: | ---: | --- | --- |");
      const shown = capped(report.pairs, options.maxPairs);
      for (const pair of shown) {
        lines.push(
          `| ${cell(pair.speakers.join(" / "))} | ${pair.count} ` +
            `(${sceneList(pair.scenesTogether)}) | ` +
            `${pair.jaccardScenes} | ${pair.exchanges} ` +
            `(${pair.firstToSecond} / ${pair.secondToFirst}) | ` +
            `${pair.wordsTogether[0]} / ${pair.wordsTogether[1]} | ` +
            `${pair.mentionsEachOther[0]} / ` +
            `${pair.mentionsEachOther[1]} |`,
        );
      }
      if (shown.length < report.pairs.length) {
        lines.push(
          `…and ${report.pairs.length - shown.length} more pair(s).`);
      }
    }

    if (report.neverMeetPairs.length > 0) {
      lines.push("");
      lines.push("## Never-meet pairs");
      for (const pair of report.neverMeetPairs) {
        lines.push(
          `- ${cell(pair.speakers.join(" / "))} — scenes ` +
            `${pair.sceneCounts[0]} and ${pair.sceneCounts[1]}, ` +
            `${pair.combinedWords} combined words, no shared scene`,
        );
      }
      if (report.neverMeetPairs.length < summary.neverMeetPairs) {
        lines.push(
          `…and ${summary.neverMeetPairs - report.neverMeetPairs.length} ` +
            "more never-meet pair(s) not listed.",
        );
      }
    }

    if (report.constellations.length > 0) {
      lines.push("");
      lines.push("## Recurring constellations");
      for (const entry of report.constellations) {
        lines.push(
          `- ${entry.kind}: ${cell(entry.members.join(", "))} — ` +
            `scenes ${sceneList(entry.scenes)}`,
        );
      }
    }
  }

  if (report.actionOnlyCandidates.length > 0) {
    lines.push("");
    lines.push("## Action-only candidates");
    for (const candidate of report.actionOnlyCandidates) {
      lines.push(
        `- ${cell(candidate.name)} — ${candidate.mentions} mention(s) ` +
          `in ${candidate.elements} action element(s), scenes ` +
          `${sceneList(candidate.scenes)} (${candidate.basis})`,
      );
    }
  }

  if (options.includeObservations !== false) {
    lines.push("");
    lines.push("## Observations");
    if (report.observations.length === 0) {
      lines.push("No observations.");
    } else {
      for (const observation of report.observations) {
        lines.push(`- ${observation.message}`);
      }
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const line of report.method) lines.push(`- ${line}`);
  return lines.join("\n");
}
