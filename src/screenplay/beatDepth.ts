// VersoPad screenplay beat depth (wave 19 / lane 5) — a descriptive
// map of a screenplay's story beats: where they sit, what surface
// shape they take, how they are spaced, and how they distribute
// across scenes, acts, and characters.
//
// Two kinds of beat are read, and they are never blurred together:
//
// - Declared beats are the writer's own outline material: non-act
//   Fountain sections ("## Midpoint — Mara decides"), synopses
//   ("= Mara finds the letter"), notes tagged as beats
//   ("[[beat: setup — the locked drawer]]", standalone or inline in
//   action/dialogue), and centered landmark lines ("> MIDPOINT <").
//   Act sections are acts, not beats. A declared beat may name a
//   canonical landmark (opening image, inciting incident, midpoint,
//   climax, ...); the landmark is recorded as written, wherever it
//   falls in the script.
// - Detected beats are surface plot-event markers in the printed
//   script itself — an entrance, a discovery, a refusal, a handover,
//   a deadline named out loud — found by a fixed phrase lexicon in
//   action, dialogue, lyrics, and centered text. A marker is a
//   surface shape ("enters", "i won't", "phone rings"), never a
//   claim that the moment turns the story; the writer's declared
//   beats are the authority on that, and detected markers are
//   reported beside them, not merged into them.
//
// Landmark windows are reference positions (the share of the script
// where that landmark conventionally sits in three-act beat sheets),
// stated so a declared landmark's actual position can be read
// against them. They are not targets: a midpoint at 38% and a
// midpoint at 50% are reported in the same neutral terms, and a
// landmark nobody declared is simply undeclared.
//
// Descriptive only, throughout: nothing here scores, grades, ranks,
// or advises. A script with no declared beats, a long beat-free
// stretch, and a cluster of beats in one scene are shapes, reported
// as shapes. Pure functions, no deps beyond the Fountain engine and
// the act-label parser, no mutation of the input script. Inline
// [[notes]] and emphasis markers are masked before marker matching
// (they do not print), with masking length-preserving so match
// spans index into the original element text. Page positions come
// from the same pagination estimate as paginateScript.

import {
  extractScenes,
  isActSection,
  paginateScript,
} from "./fountain";
import type {
  SceneInfo,
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
  ScenePageBreakRule,
} from "./fountain";
import { formatEighths, parseActLabel } from "./depth";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayBeatOptions {
  /** Read detected surface markers in action/dialogue/etc.
   *  (default true). */
  includeDetected?: boolean;
  /** Read declared beats from sections/synopses/notes/centered
   *  landmark lines (default true). */
  includeDeclared?: boolean;
  /** Count non-act section headings as declared beats
   *  (default true). */
  sectionsAsBeats?: boolean;
  /** Count synopsis elements as declared beats (default true).
   *  Turn off when synopses are used as scene descriptions rather
   *  than outline beats. */
  synopsesAsBeats?: boolean;
  /** Scan lyrics elements for detected markers (default true). */
  includeLyrics?: boolean;
  /** A gap between consecutive beats of at least this many
   *  estimated pages is listed as a long-gap observation
   *  (default 10, clamped 1..100). Descriptive shape only. */
  longGapPages?: number;
  /** Consecutive beats at most this many elements apart chain
   *  into one cluster (default 6, clamped 1..50). */
  clusterWindowElements?: number;
  /** A chain of at least this many beats counts as a cluster
   *  (default 3, clamped 2..20). */
  clusterMinBeats?: number;
  /** A run of at least this many consecutive beat-free scenes is
   *  listed as a quiet-scene-run observation
   *  (default 3, clamped 2..50). */
  quietRunMinScenes?: number;
  /** Pagination estimate pass-through (see paginateScript). */
  linesPerPage?: number;
  scenePageBreak?: ScenePageBreakRule;
  actPageBreak?: boolean;
}

interface ResolvedOptions {
  includeDetected: boolean;
  includeDeclared: boolean;
  sectionsAsBeats: boolean;
  synopsesAsBeats: boolean;
  includeLyrics: boolean;
  longGapPages: number;
  clusterWindowElements: number;
  clusterMinBeats: number;
  quietRunMinScenes: number;
  linesPerPage?: number;
  scenePageBreak?: ScenePageBreakRule;
  actPageBreak?: boolean;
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

function clampNumber(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function resolveOptions(
  options: ScreenplayBeatOptions,
): ResolvedOptions {
  return {
    includeDetected: options.includeDetected !== false,
    includeDeclared: options.includeDeclared !== false,
    sectionsAsBeats: options.sectionsAsBeats !== false,
    synopsesAsBeats: options.synopsesAsBeats !== false,
    includeLyrics: options.includeLyrics !== false,
    longGapPages: clampNumber(options.longGapPages, 10, 1, 100),
    clusterWindowElements: clampInt(options.clusterWindowElements, 6, 1, 50),
    clusterMinBeats: clampInt(options.clusterMinBeats, 3, 2, 20),
    quietRunMinScenes: clampInt(options.quietRunMinScenes, 3, 2, 50),
    linesPerPage: options.linesPerPage,
    scenePageBreak: options.scenePageBreak,
    actPageBreak: options.actPageBreak,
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

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export interface ScreenplayBeatDistribution {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function distribution(
  values: readonly number[],
  places = 4,
): ScreenplayBeatDistribution {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    count: values.length,
    mean: round(values.reduce((a, b) => a + b, 0) / values.length, places),
    median: round(median, places),
    min: round(sorted[0], places),
    max: round(sorted[sorted.length - 1], places),
  };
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

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function excerpt(text: string, max = 240): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.lastIndexOf(" ", max);
  return `${flat.slice(0, cut > 0 ? cut : max)}…`;
}

// ---------------------------------------------------------------------------
// Beat category taxonomy
// ---------------------------------------------------------------------------

export const SCREENPLAY_BEAT_CATEGORIES = [
  "entrance",
  "exit",
  "discovery",
  "revelation",
  "recognition",
  "decision",
  "refusal",
  "confrontation",
  "pursuit",
  "violence",
  "harm",
  "message",
  "handover",
  "promise",
  "deadline",
  "goal",
  "reversal",
  "intimacy",
  "setup",
  "payoff",
  "unclassified",
] as const;
export type ScreenplayBeatCategory =
  (typeof SCREENPLAY_BEAT_CATEGORIES)[number];

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_BEAT_CATEGORIES.map((category, index) => [category, index]),
);

export interface ScreenplayBeatCategoryDef {
  category: ScreenplayBeatCategory;
  label: string;
  /** What surface shape the markers describe. */
  description: string;
  /** Marker phrases, matched word-boundaried and case-insensitively.
   *  Empty for "unclassified" (declared beats with no marker). */
  markers: readonly string[];
}

export const SCREENPLAY_BEAT_CATEGORY_DEFS:
  readonly ScreenplayBeatCategoryDef[] = [
  {
    category: "entrance",
    label: "Entrance",
    description: "Someone arrives, enters, returns, or appears.",
    markers: [
      "enters", "entered", "entering", "walks in", "walked in",
      "comes in", "came in", "arrives", "arrived", "arriving",
      "appears", "appeared", "steps in", "stepped in", "bursts in",
      "burst in", "slips in", "slipped in", "returns", "returned",
      "shows up", "showed up", "joins them", "is back", "i'm back",
      "we're back", "he's back", "she's back",
    ],
  },
  {
    category: "exit",
    label: "Exit",
    description: "Someone leaves, departs, disappears, or is sent out.",
    markers: [
      "exits", "exited", "leaves", "left", "leaving", "walks out",
      "walked out", "storms out", "stormed out", "runs out", "ran out",
      "departs", "departed", "drives away", "drove away", "heads out",
      "headed out", "slips out", "slipped out", "disappears",
      "disappeared", "vanishes", "vanished", "i'm leaving",
      "we're leaving", "get out of", "walks away", "walked away",
    ],
  },
  {
    category: "discovery",
    label: "Discovery",
    description: "Someone finds, notices, or realizes something.",
    markers: [
      "discovers", "discovered", "finds", "found", "notices",
      "noticed", "realizes", "realized", "realises", "realised",
      "spots", "spotted", "uncovers", "uncovered", "stumbles on",
      "stumbled on", "comes across", "came across", "look at this",
      "what's this", "there it is", "it was there all along",
      "sees that", "saw that",
    ],
  },
  {
    category: "revelation",
    label: "Revelation",
    description: "Someone discloses, confesses, or admits something.",
    markers: [
      "reveals", "revealed", "confesses", "confessed", "admits",
      "admitted", "the truth is", "i lied", "it was me", "i did it",
      "tells her the truth", "tells him the truth",
      "tells them the truth", "told her the truth",
      "told him the truth", "told them the truth",
      "i have to tell you", "there's something i have to tell",
      "there is something i have to tell", "comes clean", "came clean",
    ],
  },
  {
    category: "recognition",
    label: "Recognition",
    description: "Someone recognizes a person or face.",
    markers: [
      "recognizes", "recognized", "recognises", "recognised",
      "it's you", "i know you", "that face", "knows that face",
      "knew that face", "familiar face", "haven't we met",
      "we've met before", "we have met before",
    ],
  },
  {
    category: "decision",
    label: "Decision",
    description: "Someone decides, chooses, agrees, or commits.",
    markers: [
      "decides", "decided", "chooses", "chose", "chosen", "agrees",
      "agreed", "accepts", "accepted", "volunteers", "volunteered",
      "i'll do it", "we'll do it", "let's do it", "i'm in",
      "count me in", "makes up her mind", "makes up his mind",
      "makes up their mind", "made up her mind", "made up his mind",
      "made up their mind", "it's settled", "we have a deal",
      "signs the", "signed the",
    ],
  },
  {
    category: "refusal",
    label: "Refusal",
    description: "Someone refuses, rejects, or declines.",
    markers: [
      "refuses", "refused", "refusing", "i won't", "we won't",
      "i will not", "we will not", "not a chance", "no way",
      "i'm not doing", "we're not doing", "turns down", "turned down",
      "rejects", "rejected", "shakes her head", "shakes his head",
      "shakes their head", "shook her head", "shook his head",
      "shook their head", "count me out", "i'm out",
    ],
  },
  {
    category: "confrontation",
    label: "Confrontation",
    description: "Someone confronts, accuses, demands, or threatens.",
    markers: [
      "confronts", "confronted", "accuses", "accused", "demands",
      "demanded", "threatens", "threatened", "argues", "argued",
      "shouts at", "shouted at", "yells at", "yelled at",
      "how dare you", "you lied", "you knew", "answer me",
      "tell me the truth", "blocks her path", "blocks his path",
      "blocks their path", "stands in her way", "stands in his way",
      "stands in their way", "gets in her face", "gets in his face",
      "gets in their face",
    ],
  },
  {
    category: "pursuit",
    label: "Pursuit / flight",
    description: "Someone chases, flees, escapes, hides, or follows.",
    markers: [
      "chases", "chased", "chasing", "runs", "ran", "running",
      "flees", "fled", "fleeing", "escapes", "escaped", "escaping",
      "hides", "hid", "hiding", "pursues", "pursued", "follows",
      "followed", "following", "races", "raced", "sprints",
      "sprinted", "after him", "after her", "after them",
    ],
  },
  {
    category: "violence",
    label: "Violence",
    description: "A blow, shot, attack, or killing is written.",
    markers: [
      "hits", "hit", "punches", "punched", "slaps", "slapped",
      "kicks", "kicked", "shoots", "shot", "shooting", "fires",
      "fired", "stabs", "stabbed", "attacks", "attacked", "lunges",
      "lunged", "tackles", "tackled", "strangles", "strangled",
      "chokes", "choked", "kills", "killed", "killing", "murders",
      "murdered", "beats him", "beats her", "beats them",
      "pulls the trigger", "pulls a gun", "draws his gun",
      "draws her gun", "draws their gun", "draws a knife",
    ],
  },
  {
    category: "harm",
    label: "Harm / death",
    description: "Injury, collapse, or death is written.",
    markers: [
      "bleeds", "bleeding", "bled", "collapses", "collapsed",
      "dies", "died", "is dead", "was dead", "wounded", "injured",
      "falls to the ground", "fell to the ground", "hits the ground",
      "hit the ground", "unconscious", "doesn't move",
      "does not move", "not breathing", "drowns", "drowned",
      "catches fire", "caught fire",
    ],
  },
  {
    category: "message",
    label: "Message / signal",
    description: "A call, text, knock, alarm, or letter arrives.",
    markers: [
      "phone rings", "phone buzzes", "phone vibrates", "a text",
      "text arrives", "message arrives", "letter arrives",
      "knock at the door", "knocks", "knocked", "doorbell rings",
      "alarm sounds", "alarm blares", "sirens", "incoming call",
      "call comes in", "email arrives", "notification",
    ],
  },
  {
    category: "handover",
    label: "Handover",
    description: "An object changes hands, is taken, or is dropped.",
    markers: [
      "hands", "handed", "gives", "gave", "given", "passes",
      "passed", "takes", "took", "taken", "steals", "stole",
      "stolen", "grabs", "grabbed", "snatches", "snatched", "drops",
      "dropped", "picks up", "picked up", "pockets", "pocketed",
      "hands over", "handed over", "gives back", "gave back",
      "returns the", "returned the",
    ],
  },
  {
    category: "promise",
    label: "Promise",
    description: "Someone promises, swears, or vows.",
    markers: [
      "promises", "promised", "swears", "swore", "vows", "vowed",
      "i promise", "you have my word", "my word", "i swear",
      "on my life",
    ],
  },
  {
    category: "deadline",
    label: "Deadline / clock",
    description: "A time limit is named or a clock is written.",
    markers: [
      "deadline", "midnight", "before dawn", "by morning",
      "by nightfall", "in an hour", "one hour", "two hours",
      "24 hours", "twenty-four hours", "countdown",
      "time is running out", "running out of time",
      "before it's too late", "at sunrise", "at sunset",
      "by tomorrow", "the clock", "clock ticks",
    ],
  },
  {
    category: "goal",
    label: "Stated goal",
    description: "An objective or plan is stated outright.",
    markers: [
      "we need to", "i need to", "we have to", "i have to",
      "we must", "i must", "the plan is", "our only chance",
      "the only way", "we're going to", "i'm going to",
      "has to find", "have to find", "need to find", "must find",
      "going to find", "wants to", "all i want",
    ],
  },
  {
    category: "reversal",
    label: "Reversal",
    description: "A sudden turn, betrayal, trap, or too-late is written.",
    markers: [
      "suddenly", "without warning", "too late", "already gone",
      "it's empty", "is empty", "was a trap", "is a trap",
      "betrayed", "betrays", "double-cross", "double-crossed",
      "turns on him", "turns on her", "turns on them", "wrong man",
      "wrong woman", "wrong person", "never existed", "was never",
    ],
  },
  {
    category: "intimacy",
    label: "Intimacy",
    description: "A kiss, embrace, or held hand is written.",
    markers: [
      "kisses", "kissed", "kissing", "embraces", "embraced", "hugs",
      "hugged", "holds her hand", "holds his hand",
      "holds their hand", "takes her hand", "takes his hand",
      "takes their hand", "in his arms", "in her arms",
      "falls in love", "fell in love", "i love you",
    ],
  },
  {
    category: "setup",
    label: "Setup",
    description: "A setup or plant is named (chiefly declared beats).",
    markers: ["setup", "set-up", "set up", "plants", "planted"],
  },
  {
    category: "payoff",
    label: "Payoff",
    description: "A payoff or callback is named (chiefly declared).",
    markers: [
      "payoff", "pay-off", "pays off", "paid off", "callback",
      "call-back",
    ],
  },
  {
    category: "unclassified",
    label: "Unclassified",
    description: "A declared beat whose text carries no marker.",
    markers: [],
  },
];

// ---------------------------------------------------------------------------
// Canonical landmarks
// ---------------------------------------------------------------------------

export const SCREENPLAY_BEAT_LANDMARKS = [
  "opening-image",
  "inciting-incident",
  "debate",
  "first-turning-point",
  "midpoint",
  "all-is-lost",
  "second-turning-point",
  "climax",
  "final-image",
] as const;
export type ScreenplayBeatLandmark =
  (typeof SCREENPLAY_BEAT_LANDMARKS)[number];

const LANDMARK_ORDER = new Map<string, number>(
  SCREENPLAY_BEAT_LANDMARKS.map((landmark, index) => [landmark, index]),
);

export interface ScreenplayBeatLandmarkDef {
  landmark: ScreenplayBeatLandmark;
  label: string;
  /** Written forms recognized in declared beat text. */
  aliases: readonly string[];
  /** Reference window as a share of estimated pages (0..1).
   *  A position to read against, never a target. */
  windowStart: number;
  windowEnd: number;
  windowCenter: number;
  description: string;
}

export const SCREENPLAY_BEAT_LANDMARK_DEFS:
  readonly ScreenplayBeatLandmarkDef[] = [
  {
    landmark: "opening-image",
    label: "Opening image",
    aliases: ["opening image", "opening shot", "first image"],
    windowStart: 0,
    windowEnd: 0.04,
    windowCenter: 0.01,
    description: "The first image or moment of the script.",
  },
  {
    landmark: "inciting-incident",
    label: "Inciting incident",
    aliases: [
      "inciting incident", "inciting event", "catalyst",
      "call to adventure", "the call",
    ],
    windowStart: 0.05,
    windowEnd: 0.15,
    windowCenter: 0.1,
    description: "The event that sets the story in motion.",
  },
  {
    landmark: "debate",
    label: "Debate / refusal",
    aliases: [
      "debate", "refusal of the call", "refusing the call",
      "reluctance",
    ],
    windowStart: 0.12,
    windowEnd: 0.2,
    windowCenter: 0.16,
    description: "Hesitation or refusal before committing.",
  },
  {
    landmark: "first-turning-point",
    label: "First turning point",
    aliases: [
      "first turning point", "turning point one", "turning point 1",
      "break into two", "act one break", "act 1 break",
      "end of act one", "end of act 1", "lock-in", "lock in",
    ],
    windowStart: 0.2,
    windowEnd: 0.3,
    windowCenter: 0.25,
    description: "Commitment to the central undertaking.",
  },
  {
    landmark: "midpoint",
    label: "Midpoint",
    aliases: ["midpoint", "mid-point", "point of no return"],
    windowStart: 0.45,
    windowEnd: 0.55,
    windowCenter: 0.5,
    description: "The middle turn: stakes or knowledge change.",
  },
  {
    landmark: "all-is-lost",
    label: "All is lost",
    aliases: [
      "all is lost", "all-is-lost", "dark night of the soul",
      "dark night", "lowest point", "bad guys close in",
    ],
    windowStart: 0.6,
    windowEnd: 0.72,
    windowCenter: 0.66,
    description: "The low point before the final push.",
  },
  {
    landmark: "second-turning-point",
    label: "Second turning point",
    aliases: [
      "second turning point", "turning point two",
      "turning point 2", "break into three", "act two break",
      "act 2 break", "end of act two", "end of act 2",
    ],
    windowStart: 0.7,
    windowEnd: 0.8,
    windowCenter: 0.75,
    description: "The turn into the final movement.",
  },
  {
    landmark: "climax",
    label: "Climax",
    aliases: ["climax", "final confrontation", "showdown"],
    windowStart: 0.85,
    windowEnd: 0.97,
    windowCenter: 0.92,
    description: "The decisive confrontation or choice.",
  },
  {
    landmark: "final-image",
    label: "Final image",
    aliases: [
      "final image", "closing image", "final shot", "closing shot",
      "denouement", "dénouement", "resolution",
    ],
    windowStart: 0.96,
    windowEnd: 1,
    windowCenter: 0.99,
    description: "The last image or settling moment.",
  },
];

interface PhraseHit {
  evidence: string;
  start: number;
  end: number;
}

/** Every occurrence of each phrase, word-boundaried, in text order.
 *  A hit fully inside a longer hit of the same phrase list is one
 *  signal, not two ("returns the" over "returns" within a list). */
function phraseHits(text: string, phrases: readonly string[]): PhraseHit[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  const hits: PhraseHit[] = [];
  for (const phrase of phrases) {
    const pattern = new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase.toLowerCase()).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
      "g",
    );
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      hits.push({
        evidence: text.slice(found.index, found.index + found[0].length),
        start: found.index,
        end: found.index + found[0].length,
      });
      if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
    }
  }
  const kept = hits.filter(
    (hit, index) =>
      !hits.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.start <= hit.start &&
          other.end >= hit.end &&
          other.end - other.start > hit.end - hit.start,
      ),
  );
  return kept.sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * The canonical landmark named in a piece of declared text, or null.
 * The earliest alias wins; at the same position the longest alias
 * wins ("dark night of the soul" over "dark night").
 */
export function parseBeatLandmark(
  text: string,
): ScreenplayBeatLandmark | null {
  let best: { landmark: ScreenplayBeatLandmark; start: number; length: number }
    | null = null;
  for (const def of SCREENPLAY_BEAT_LANDMARK_DEFS) {
    for (const hit of phraseHits(text, def.aliases)) {
      const length = hit.end - hit.start;
      if (
        best === null ||
        hit.start < best.start ||
        (hit.start === best.start && length > best.length)
      ) {
        best = { landmark: def.landmark, start: hit.start, length };
      }
    }
  }
  return best?.landmark ?? null;
}

// ---------------------------------------------------------------------------
// Marker classification
// ---------------------------------------------------------------------------

export interface ScreenplayBeatMatch {
  category: ScreenplayBeatCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text classified (start inclusive). */
  start: number;
  end: number;
}

/**
 * Every beat-category marker in a piece of text, in text order.
 * Overlapping markers resolve to the longest span ("takes her
 * hand" is intimacy, not also a handover "takes"); non-overlapping
 * markers of different categories all stand ("confesses he killed
 * him" is a revelation and a violence marker). Inline [[notes]]
 * and emphasis are masked, so spans index into the original text.
 */
export function classifyBeatText(text: string): ScreenplayBeatMatch[] {
  const all: ScreenplayBeatMatch[] = [];
  for (const def of SCREENPLAY_BEAT_CATEGORY_DEFS) {
    if (def.markers.length === 0) continue;
    for (const hit of phraseHits(text, def.markers)) {
      all.push({ category: def.category, ...hit });
    }
  }
  const byLength = [...all].sort(
    (a, b) =>
      (b.end - b.start) - (a.end - a.start) ||
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.start - b.start,
  );
  const kept: ScreenplayBeatMatch[] = [];
  for (const match of byLength) {
    const overlaps = kept.some(
      (other) => match.start < other.end && other.start < match.end,
    );
    if (!overlaps) kept.push(match);
  }
  return kept.sort(
    (a, b) =>
      a.start - b.start ||
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0),
  );
}

/** Categories present in text, in first-match order. */
function categoriesOf(matches: readonly ScreenplayBeatMatch[]):
  ScreenplayBeatCategory[] {
  const seen: ScreenplayBeatCategory[] = [];
  for (const match of matches) {
    if (!seen.includes(match.category)) seen.push(match.category);
  }
  return seen;
}

// ---------------------------------------------------------------------------
// Declared beats
// ---------------------------------------------------------------------------

export type ScreenplayDeclaredBeatKind =
  | "section"
  | "synopsis"
  | "note"
  | "inline-note"
  | "centered";

export interface DeclaredBeatParse {
  declared: boolean;
  kind: ScreenplayDeclaredBeatKind | null;
  /** Beat label with any "beat:" style tag stripped; null when the
   *  element is not a declared beat. */
  label: string | null;
  landmark: ScreenplayBeatLandmark | null;
  /** Primary category from the label's markers, or "unclassified". */
  category: ScreenplayBeatCategory | null;
  categories: ScreenplayBeatCategory[];
  matches: ScreenplayBeatMatch[];
}

const BEAT_TAG =
  /^\s*(beat|turn|landmark)\b\s*[:\-–—]?\s*/i;
const BEAT_TAG_KEEP =
  /^\s*(setup|set-up|set up|payoff|pay-off|pay off)\b\s*[:\-–—]?\s*/i;

function parseDeclaredText(
  rawText: string,
  kind: ScreenplayDeclaredBeatKind,
): DeclaredBeatParse {
  const text = rawText.replace(/\s+/g, " ").trim();
  // "beat:" / "turn:" tags are filing labels, stripped from the
  // label. "setup:" / "payoff:" stay in the label: they are the
  // category, and the label should still read as written.
  const label = text.replace(BEAT_TAG, "").trim() || text;
  const matches = classifyBeatText(label);
  const categories = categoriesOf(matches);
  return {
    declared: true,
    kind,
    label,
    landmark: parseBeatLandmark(label),
    category: categories[0] ?? "unclassified",
    categories: categories.length > 0 ? categories : ["unclassified"],
    matches,
  };
}

const NOT_DECLARED: DeclaredBeatParse = {
  declared: false,
  kind: null,
  label: null,
  landmark: null,
  category: null,
  categories: [],
  matches: [],
};

/** A note's inner text declares a beat when it is tagged as one
 *  ("beat: ...", "setup — ...") or names a landmark. */
function noteDeclaresBeat(innerText: string): boolean {
  const text = innerText.trim();
  return BEAT_TAG.test(text) ||
    BEAT_TAG_KEEP.test(text) ||
    parseBeatLandmark(text) !== null;
}

/**
 * Whether one element is a declared beat, and its reading.
 * Non-act sections and synopses always declare; notes declare when
 * tagged or naming a landmark; centered text declares when tagged
 * or naming a landmark; act sections never declare (they are acts).
 * Report options can still gate sections/synopses out of a report.
 */
export function parseDeclaredBeat(
  element: ScreenplayElement,
): DeclaredBeatParse {
  switch (element.type) {
    case "section":
      return isActSection(element)
        ? NOT_DECLARED
        : parseDeclaredText(element.text, "section");
    case "synopsis":
      return parseDeclaredText(element.text, "synopsis");
    case "note":
      return noteDeclaresBeat(element.text)
        ? parseDeclaredText(element.text, "note")
        : NOT_DECLARED;
    case "centered": {
      const text = element.text.trim();
      return BEAT_TAG.test(text) || BEAT_TAG_KEEP.test(text) ||
          parseBeatLandmark(text) !== null
        ? parseDeclaredText(element.text, "centered")
        : NOT_DECLARED;
    }
    default:
      return NOT_DECLARED;
  }
}

export interface InlineBeatNote extends DeclaredBeatParse {
  /** The note as written, brackets included. */
  raw: string;
  /** Span of the [[...]] in the element text. */
  start: number;
  end: number;
}

/** Declared beats carried by inline [[...]] notes inside an
 *  element's text (action, dialogue, ...), in text order. */
export function extractInlineBeatNotes(text: string): InlineBeatNote[] {
  const notes: InlineBeatNote[] = [];
  const pattern = /\[\[([\s\S]*?)\]\]/g;
  let found: RegExpExecArray | null;
  while ((found = pattern.exec(text)) !== null) {
    if (!noteDeclaresBeat(found[1])) continue;
    notes.push({
      ...parseDeclaredText(found[1], "inline-note"),
      raw: found[0],
      start: found.index,
      end: found.index + found[0].length,
    });
  }
  return notes;
}

// ---------------------------------------------------------------------------
// Beat inventory
// ---------------------------------------------------------------------------

export type ScreenplayBeatSource = "declared" | "detected";

export interface ScreenplayBeatGap {
  elements: number;
  /** Estimated pages between the two beats' positions. */
  pages: number;
  /** Scene-index distance (prelude counts as scene 0). */
  scenes: number;
}

export interface ScreenplayBeat {
  /** "beat-1", "beat-2", ... in script order. */
  id: string;
  /** 0-based position among beats. */
  index: number;
  source: ScreenplayBeatSource;
  /** Declared beats only: where the writer declared it. */
  declaredKind: ScreenplayDeclaredBeatKind | null;
  category: ScreenplayBeatCategory;
  /** Every category the beat's text carries, primary first. A
   *  detected beat carries exactly one (one beat per category per
   *  element); a declared beat may carry several. */
  categories: ScreenplayBeatCategory[];
  landmark: ScreenplayBeatLandmark | null;
  /** Declared label as written (tag stripped); null when detected. */
  label: string | null;
  elementIndex: number;
  elementType: ScreenplayElementType;
  /** 1-based scene the beat falls in; null in the prelude (before
   *  the first scene heading). A section/synopsis declared beat
   *  directly introducing a scene belongs to that scene. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  sceneHeading: string | null;
  /** Nearest preceding act section, as written, or null. */
  actLabel: string | null;
  actNumber: number | null;
  /** Speaker for dialogue/lyrics beats; null otherwise. */
  speaker: string | null;
  /** Known speakers named in the beat's text (plus the speaker),
   *  in first-cue order of the script. */
  characters: string[];
  /** Evidence excerpt: the declared label, or the element text. */
  evidence: string;
  /** Marker spans. Detected: in the element text. Declared: in
   *  the label. */
  matches: ScreenplayBeatMatch[];
  markerCount: number;
  /** Fractional 1-based page position (pagination estimate). */
  pageEstimate: number;
  /** Position as a share of estimated pages, 0..1. */
  pageShare: number;
  /** Position as a share of elements, 0..1. */
  elementShare: number;
  gapFromPrevious: ScreenplayBeatGap | null;
}

interface SpeakerInfo {
  display: string;
  key: string;
}

function collectSpeakers(
  elements: readonly ScreenplayElement[],
): SpeakerInfo[] {
  const speakers: SpeakerInfo[] = [];
  const seen = new Set<string>();
  for (const element of elements) {
    if (element.type !== "character") continue;
    const display = element.text.replace(/\s+/g, " ").trim();
    const key = display.toUpperCase();
    if (display === "" || seen.has(key)) continue;
    seen.add(key);
    speakers.push({ display, key });
  }
  return speakers;
}

function namedCharacters(
  text: string,
  speakers: readonly SpeakerInfo[],
  speaker: string | null,
): string[] {
  const masked = maskText(text);
  const named: string[] = [];
  for (const info of speakers) {
    const pattern = new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(info.display.toLowerCase()).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
      "i",
    );
    if (pattern.test(masked)) named.push(info.display);
  }
  if (speaker !== null) {
    const display = speakers.find(
      (info) => info.key === speaker.toUpperCase(),
    )?.display ?? speaker;
    if (!named.includes(display)) {
      // Speaker first: they are certainly in the beat.
      named.unshift(display);
    } else {
      named.splice(named.indexOf(display), 1);
      named.unshift(display);
    }
  }
  return named;
}

interface ActSpan {
  kind: "preamble" | "act" | "whole";
  index: number;
  label: string;
  actNumber: number | null;
  elementIndex: number | null;
  start: number;
  endExclusive: number;
}

function actSpans(elements: readonly ScreenplayElement[]): ActSpan[] {
  const actIndexes = elements
    .map((element, index) => (isActSection(element) ? index : -1))
    .filter((index) => index >= 0);
  if (elements.length === 0) return [];
  if (actIndexes.length === 0) {
    return [{
      kind: "whole",
      index: 0,
      label: "Whole script",
      actNumber: null,
      elementIndex: null,
      start: 0,
      endExclusive: elements.length,
    }];
  }
  const spans: ActSpan[] = [];
  if (actIndexes[0] > 0) {
    spans.push({
      kind: "preamble",
      index: 0,
      label: "Before Act One",
      actNumber: null,
      elementIndex: null,
      start: 0,
      endExclusive: actIndexes[0],
    });
  }
  actIndexes.forEach((elementIndex, position) => {
    const label = elements[elementIndex].text.replace(/\s+/g, " ").trim();
    spans.push({
      kind: "act",
      index: position + 1,
      label,
      actNumber: parseActLabel(label).number,
      elementIndex,
      start: elementIndex,
      endExclusive: actIndexes[position + 1] ?? elements.length,
    });
  });
  return spans;
}

interface Analysis {
  resolved: ResolvedOptions;
  beats: ScreenplayBeat[];
  scenes: SceneInfo[];
  spans: ActSpan[];
  estimatedPages: number;
  /** 0-based elapsed-pages position of each element. */
  pagePositions: number[];
  speakers: SpeakerInfo[];
}

function analyze(
  script: ScreenplayScript,
  options: ScreenplayBeatOptions,
): Analysis {
  const resolved = resolveOptions(options);
  const elements = script.elements;
  const pagination = paginateScript(script, {
    linesPerPage: resolved.linesPerPage,
    scenePageBreak: resolved.scenePageBreak,
    actPageBreak: resolved.actPageBreak,
  });
  const scenes = extractScenes(script, {
    linesPerPage: resolved.linesPerPage,
    scenePageBreak: resolved.scenePageBreak,
    actPageBreak: resolved.actPageBreak,
  });
  const estimatedPages = pagination.estimatedPages;
  const pagePositions = elements.map((_, index) => {
    const placement = pagination.placements[index];
    if (!placement) return 0;
    return (placement.page - 1) +
      placement.lineOffset / pagination.linesPerPage;
  });
  const speakers = collectSpeakers(elements);
  const spans = actSpans(elements);

  // Scene lookup: heading element index -> scene; an element belongs
  // to the last scene whose heading is at or before it.
  const sceneAt = (elementIndex: number): SceneInfo | null => {
    let current: SceneInfo | null = null;
    for (const scene of scenes) {
      if (scene.elementIndex <= elementIndex) current = scene;
      else break;
    }
    return current;
  };
  // A section/synopsis run directly before a heading introduces
  // that scene (same rule as the beat board's reorder).
  const introducedScene = (elementIndex: number): SceneInfo | null => {
    for (let i = elementIndex + 1; i < elements.length; i += 1) {
      const type = elements[i].type;
      if (type === "section" || type === "synopsis") continue;
      if (type === "scene_heading") {
        return scenes.find((scene) => scene.elementIndex === i) ?? null;
      }
      return null;
    }
    return null;
  };
  const actAt = (elementIndex: number): ActSpan | null =>
    spans.find(
      (span) =>
        span.kind === "act" &&
        elementIndex >= span.start &&
        elementIndex < span.endExclusive,
    ) ?? null;

  const beats: ScreenplayBeat[] = [];
  const pushBeat = (partial: Omit<
    ScreenplayBeat,
    "id" | "index" | "pageEstimate" | "pageShare" | "elementShare" |
    "gapFromPrevious" | "markerCount"
  >) => {
    const pagePosition = pagePositions[partial.elementIndex] ?? 0;
    beats.push({
      ...partial,
      id: `beat-${beats.length + 1}`,
      index: beats.length,
      markerCount: partial.matches.length,
      pageEstimate: round(pagePosition + 1, 4),
      pageShare: estimatedPages > 0
        ? round(clamp01(pagePosition / estimatedPages), 4)
        : 0,
      elementShare: elements.length > 1
        ? round(partial.elementIndex / (elements.length - 1), 4)
        : 0,
      gapFromPrevious: null,
    });
  };

  let speaker: string | null = null;
  elements.forEach((element, elementIndex) => {
    if (element.type === "character") {
      speaker = element.text.replace(/\s+/g, " ").trim() || null;
    } else if (
      element.type !== "dialogue" &&
      element.type !== "parenthetical" &&
      element.type !== "lyrics"
    ) {
      speaker = null;
    }
    const elementSpeaker =
      element.type === "dialogue" || element.type === "lyrics"
        ? speaker
        : null;

    const declared = resolved.includeDeclared
      ? parseDeclaredBeat(element)
      : NOT_DECLARED;
    const declaredGated =
      (declared.kind === "section" && !resolved.sectionsAsBeats) ||
      (declared.kind === "synopsis" && !resolved.synopsesAsBeats);

    if (declared.declared && !declaredGated) {
      const scene =
        declared.kind === "section" || declared.kind === "synopsis"
          ? introducedScene(elementIndex) ?? sceneAt(elementIndex)
          : sceneAt(elementIndex);
      const act = actAt(elementIndex);
      pushBeat({
        source: "declared",
        declaredKind: declared.kind,
        category: declared.category ?? "unclassified",
        categories: declared.categories,
        landmark: declared.landmark,
        label: declared.label,
        elementIndex,
        elementType: element.type,
        sceneIndex: scene?.index ?? null,
        sceneNumber: scene?.number ?? null,
        sceneHeading: scene?.heading ?? null,
        actLabel: act?.label ?? null,
        actNumber: act?.actNumber ?? null,
        speaker: null,
        characters: namedCharacters(declared.label ?? "", speakers, null),
        evidence: excerpt(declared.label ?? element.text),
        matches: declared.matches,
      });
      // A declared element is outline material; its text is not
      // also scanned for detected markers.
      return;
    }

    // Inline declared beats ride inside printed elements.
    if (resolved.includeDeclared) {
      for (const note of extractInlineBeatNotes(element.text)) {
        const scene = sceneAt(elementIndex);
        const act = actAt(elementIndex);
        pushBeat({
          source: "declared",
          declaredKind: "inline-note",
          category: note.category ?? "unclassified",
          categories: note.categories,
          landmark: note.landmark,
          label: note.label,
          elementIndex,
          elementType: element.type,
          sceneIndex: scene?.index ?? null,
          sceneNumber: scene?.number ?? null,
          sceneHeading: scene?.heading ?? null,
          actLabel: act?.label ?? null,
          actNumber: act?.actNumber ?? null,
          speaker: elementSpeaker,
          characters: namedCharacters(
            note.label ?? "",
            speakers,
            elementSpeaker,
          ),
          evidence: excerpt(note.label ?? note.raw),
          matches: note.matches,
        });
      }
    }

    if (!resolved.includeDetected) return;
    const scannable =
      element.type === "action" ||
      element.type === "dialogue" ||
      element.type === "centered" ||
      (element.type === "lyrics" && resolved.includeLyrics);
    if (!scannable) return;

    const matches = classifyBeatText(element.text);
    const byCategory = new Map<ScreenplayBeatCategory, ScreenplayBeatMatch[]>();
    for (const match of matches) {
      const list = byCategory.get(match.category) ?? [];
      list.push(match);
      byCategory.set(match.category, list);
    }
    // One detected beat per category per element, ordered by the
    // category's first marker in the text.
    const ordered = [...byCategory.entries()].sort(
      (a, b) => a[1][0].start - b[1][0].start,
    );
    for (const [category, categoryMatches] of ordered) {
      const scene = sceneAt(elementIndex);
      const act = actAt(elementIndex);
      pushBeat({
        source: "detected",
        declaredKind: null,
        category,
        categories: [category],
        landmark: null,
        label: null,
        elementIndex,
        elementType: element.type,
        sceneIndex: scene?.index ?? null,
        sceneNumber: scene?.number ?? null,
        sceneHeading: scene?.heading ?? null,
        actLabel: act?.label ?? null,
        actNumber: act?.actNumber ?? null,
        speaker: elementSpeaker,
        characters: namedCharacters(element.text, speakers, elementSpeaker),
        evidence: excerpt(element.text),
        matches: categoryMatches,
      });
    }
  });

  beats.forEach((beat, index) => {
    if (index === 0) return;
    const previous = beats[index - 1];
    beat.gapFromPrevious = {
      elements: beat.elementIndex - previous.elementIndex,
      pages: round(
        (pagePositions[beat.elementIndex] ?? 0) -
          (pagePositions[previous.elementIndex] ?? 0),
        4,
      ),
      scenes: (beat.sceneIndex ?? 0) - (previous.sceneIndex ?? 0),
    };
  });

  return {
    resolved,
    beats,
    scenes,
    spans,
    estimatedPages,
    pagePositions,
    speakers,
  };
}

/**
 * The beat inventory in script order: declared beats and detected
 * markers interleaved as they occur. Within one element, inline
 * declared beats precede detected markers, and detected categories
 * follow their first marker's position.
 */
export function extractScreenplayBeats(
  script: ScreenplayScript,
  options: ScreenplayBeatOptions = {},
): ScreenplayBeat[] {
  return analyze(script, options).beats;
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

export type ScreenplayBeatCategoryCounts =
  Record<ScreenplayBeatCategory, number>;

function emptyCategoryCounts(): ScreenplayBeatCategoryCounts {
  return Object.fromEntries(
    SCREENPLAY_BEAT_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayBeatCategoryCounts;
}

export interface ScreenplayBeatSummary {
  elements: number;
  scenes: number;
  estimatedPages: number;
  beats: number;
  declaredBeats: number;
  detectedBeats: number;
  /** Mean beats per scene; null when there are no scenes. */
  beatsPerScene: number | null;
  /** Beats per 10 estimated pages; null at 0 estimated pages. */
  beatsPer10Pages: number | null;
  scenesWithBeats: number;
  sceneBeatShare: number;
  quietScenes: number;
  preludeBeats: number;
  categoriesPresent: number;
  /** Distinct landmarks named by declared beats. */
  landmarksDeclared: number;
  setupBeats: number;
  payoffBeats: number;
  pairedSetups: number;
  unpairedSetups: number;
  unpairedPayoffs: number;
  longestGapPages: number | null;
  longestGapElements: number | null;
  clusters: number;
  charactersInvolved: number;
}

export interface ScreenplayBeatCategoryRow {
  category: ScreenplayBeatCategory;
  label: string;
  count: number;
  declared: number;
  detected: number;
  shareOfBeats: number;
  /** Distinct scenes (prelude counts as one place) with the beat. */
  places: number;
  firstBeatId: string | null;
  lastBeatId: string | null;
}

export interface ScreenplayBeatLandmarkRow {
  landmark: ScreenplayBeatLandmark;
  label: string;
  windowStart: number;
  windowEnd: number;
  windowCenter: number;
  /** Declared beats naming this landmark, in script order. */
  declaredBeatIds: string[];
  /** Page share of the first declared beat, or null. */
  firstDeclaredPageShare: number | null;
  /** Whether that first declared beat sits inside the window. */
  firstDeclaredInWindow: boolean | null;
  /** Beats of any kind whose page share falls in the window. */
  beatsInWindow: number;
  /** Beat nearest the window center by page share, or null. */
  nearestBeatId: string | null;
  nearestBeatPageShare: number | null;
  /** |nearest page share − window center|; null with no beats. */
  nearestDistanceShare: number | null;
}

export interface ScreenplayBeatSceneRow {
  /** 1-based scene index; null for the prelude row. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  actLabel: string | null;
  actNumber: number | null;
  pageStart: number;
  lengthPages: number;
  elements: number;
  beats: number;
  declared: number;
  detected: number;
  categoryCounts: ScreenplayBeatCategoryCounts;
  firstBeatId: string | null;
  lastBeatId: string | null;
  firstBeatCategory: ScreenplayBeatCategory | null;
  lastBeatCategory: ScreenplayBeatCategory | null;
  /** First/last beat position within the scene's elements, 0..1. */
  firstBeatSceneShare: number | null;
  lastBeatSceneShare: number | null;
  beatsPerPage: number | null;
  characters: string[];
  landmarks: ScreenplayBeatLandmark[];
}

export interface ScreenplayBeatActRow {
  kind: "preamble" | "act" | "whole";
  index: number;
  label: string;
  actNumber: number | null;
  scenes: number;
  estimatedPages: number;
  shareOfPages: number;
  beats: number;
  declared: number;
  detected: number;
  shareOfBeats: number;
  beatsPer10Pages: number | null;
  categoryCounts: ScreenplayBeatCategoryCounts;
  landmarks: ScreenplayBeatLandmark[];
}

export interface ScreenplayBeatCharacterRow {
  name: string;
  beats: number;
  declared: number;
  detected: number;
  categoryCounts: ScreenplayBeatCategoryCounts;
  /** Distinct scenes (prelude counts as one place). */
  places: number;
  firstBeatId: string;
  lastBeatId: string;
  firstPageShare: number;
  lastPageShare: number;
}

export interface ScreenplayBeatLongestGap {
  fromBeatId: string;
  toBeatId: string;
  pages: number;
  elements: number;
  fromSceneIndex: number | null;
  toSceneIndex: number | null;
}

export interface ScreenplayBeatCluster {
  beatIds: string[];
  count: number;
  sceneIndexes: Array<number | null>;
  startElementIndex: number;
  endElementIndex: number;
  pageStart: number;
  pageEnd: number;
  categories: ScreenplayBeatCategory[];
}

export interface ScreenplayBeatQuietRun {
  sceneIndexes: number[];
  sceneCount: number;
  lengthPages: number;
}

export interface ScreenplayBeatSpacing {
  gapPages: ScreenplayBeatDistribution;
  gapElements: ScreenplayBeatDistribution;
  longestGap: ScreenplayBeatLongestGap | null;
  /** Pages/elements before the first beat; null with no beats. */
  leadingGap: { pages: number; elements: number } | null;
  /** Pages/elements after the last beat; null with no beats. */
  trailingGap: { pages: number; elements: number } | null;
  clusters: ScreenplayBeatCluster[];
  quietRuns: ScreenplayBeatQuietRun[];
}

export interface ScreenplayBeatTransition {
  from: ScreenplayBeatCategory;
  to: ScreenplayBeatCategory;
  count: number;
}

export interface ScreenplayBeatCategoryRun {
  category: ScreenplayBeatCategory;
  beatIds: string[];
  count: number;
}

export interface ScreenplaySetupPayoffPair {
  setupBeatId: string;
  payoffBeatId: string;
  /** Content words shared by the two declared labels. */
  sharedTerms: string[];
  gapPages: number;
  gapScenes: number;
}

export interface ScreenplaySetupPayoff {
  pairs: ScreenplaySetupPayoffPair[];
  unpairedSetupBeatIds: string[];
  unpairedPayoffBeatIds: string[];
}

export type ScreenplayBeatObservationCode =
  | "no-beats"
  | "no-declared-beats"
  | "no-detected-beats"
  | "long-gap"
  | "beat-cluster"
  | "quiet-scene-run"
  | "opening-scene-quiet"
  | "closing-scene-quiet"
  | "landmarks-out-of-order"
  | "duplicate-landmark"
  | "unpaired-setup"
  | "unpaired-payoff"
  | "prelude-beats"
  | "single-category";

export interface ScreenplayBeatObservation {
  code: ScreenplayBeatObservationCode;
  message: string;
  beatIds: string[];
  sceneIndexes: Array<number | null>;
}

export interface ScreenplayBeatReport {
  descriptiveOnly: true;
  summary: ScreenplayBeatSummary;
  beats: ScreenplayBeat[];
  byCategory: ScreenplayBeatCategoryRow[];
  landmarks: ScreenplayBeatLandmarkRow[];
  scenes: ScreenplayBeatSceneRow[];
  acts: ScreenplayBeatActRow[];
  characters: ScreenplayBeatCharacterRow[];
  spacing: ScreenplayBeatSpacing;
  transitions: ScreenplayBeatTransition[];
  categoryRuns: ScreenplayBeatCategoryRun[];
  setupPayoff: ScreenplaySetupPayoff;
  observations: ScreenplayBeatObservation[];
  method: string[];
}

const SETUP_PAYOFF_STOPWORDS = new Set([
  "with", "from", "that", "this", "when", "then", "into", "over",
  "under", "after", "before", "setup", "set-up", "payoff", "pay-off",
  "beat", "turn", "scene", "again", "landmark", "about", "there",
  "their", "them", "they", "will", "would", "could", "should",
]);

function contentTerms(label: string | null): Set<string> {
  if (label === null) return new Set();
  const terms = maskText(label)
    .toLowerCase()
    .match(/[a-z][a-z'-]{3,}/g) ?? [];
  return new Set(
    terms
      .map((term) => term.replace(/'s$/, ""))
      .filter((term) => !SETUP_PAYOFF_STOPWORDS.has(term)),
  );
}

function pairSetupPayoff(
  beats: readonly ScreenplayBeat[],
): ScreenplaySetupPayoff {
  const setups = beats.filter(
    (beat) => beat.source === "declared" && beat.categories.includes("setup"),
  );
  const payoffs = beats.filter(
    (beat) => beat.source === "declared" && beat.categories.includes("payoff"),
  );
  const pairs: ScreenplaySetupPayoffPair[] = [];
  const usedSetups = new Set<string>();
  const unpairedPayoffBeatIds: string[] = [];
  for (const payoff of payoffs) {
    const payoffTerms = contentTerms(payoff.label);
    // Earliest unpaired earlier setup sharing a content word with
    // the payoff label. No shared word, no pair: pairing on order
    // alone would invent a link the labels do not state.
    const setup = setups.find((candidate) => {
      if (usedSetups.has(candidate.id)) return false;
      if (candidate.index >= payoff.index) return false;
      const terms = contentTerms(candidate.label);
      return [...payoffTerms].some((term) => terms.has(term));
    });
    if (!setup) {
      unpairedPayoffBeatIds.push(payoff.id);
      continue;
    }
    usedSetups.add(setup.id);
    const setupTerms = contentTerms(setup.label);
    pairs.push({
      setupBeatId: setup.id,
      payoffBeatId: payoff.id,
      sharedTerms: [...payoffTerms]
        .filter((term) => setupTerms.has(term))
        .sort(),
      gapPages: round(payoff.pageEstimate - setup.pageEstimate, 4),
      gapScenes: (payoff.sceneIndex ?? 0) - (setup.sceneIndex ?? 0),
    });
  }
  return {
    pairs,
    unpairedSetupBeatIds: setups
      .filter((setup) => !usedSetups.has(setup.id))
      .map((setup) => setup.id),
    unpairedPayoffBeatIds,
  };
}

export function buildScreenplayBeatReport(
  script: ScreenplayScript,
  options: ScreenplayBeatOptions = {},
): ScreenplayBeatReport {
  const analysis = analyze(script, options);
  const { resolved, beats, scenes, spans, estimatedPages } = analysis;
  const elements = script.elements;
  const declared = beats.filter((beat) => beat.source === "declared");
  const detected = beats.filter((beat) => beat.source === "detected");

  // --- categories ---------------------------------------------------------
  const byCategory: ScreenplayBeatCategoryRow[] =
    SCREENPLAY_BEAT_CATEGORY_DEFS.map((def) => {
      const rows = beats.filter((beat) => beat.category === def.category);
      return {
        category: def.category,
        label: def.label,
        count: rows.length,
        declared: rows.filter((beat) => beat.source === "declared").length,
        detected: rows.filter((beat) => beat.source === "detected").length,
        shareOfBeats: share(rows.length, beats.length),
        places: new Set(rows.map((beat) => beat.sceneIndex ?? 0)).size,
        firstBeatId: rows[0]?.id ?? null,
        lastBeatId: rows[rows.length - 1]?.id ?? null,
      };
    });

  // --- landmarks ----------------------------------------------------------
  const landmarks: ScreenplayBeatLandmarkRow[] =
    SCREENPLAY_BEAT_LANDMARK_DEFS.map((def) => {
      const declaredRows = declared.filter(
        (beat) => beat.landmark === def.landmark,
      );
      const first = declaredRows[0] ?? null;
      let nearest: ScreenplayBeat | null = null;
      for (const beat of beats) {
        if (
          nearest === null ||
          Math.abs(beat.pageShare - def.windowCenter) <
            Math.abs(nearest.pageShare - def.windowCenter)
        ) {
          nearest = beat;
        }
      }
      return {
        landmark: def.landmark,
        label: def.label,
        windowStart: def.windowStart,
        windowEnd: def.windowEnd,
        windowCenter: def.windowCenter,
        declaredBeatIds: declaredRows.map((beat) => beat.id),
        firstDeclaredPageShare: first?.pageShare ?? null,
        firstDeclaredInWindow: first === null
          ? null
          : first.pageShare >= def.windowStart &&
            first.pageShare <= def.windowEnd,
        beatsInWindow: beats.filter(
          (beat) =>
            beat.pageShare >= def.windowStart &&
            beat.pageShare <= def.windowEnd,
        ).length,
        nearestBeatId: nearest?.id ?? null,
        nearestBeatPageShare: nearest?.pageShare ?? null,
        nearestDistanceShare: nearest === null
          ? null
          : round(Math.abs(nearest.pageShare - def.windowCenter), 4),
      };
    });

  // --- scenes -------------------------------------------------------------
  const sceneBeats = (sceneIndex: number | null) =>
    beats.filter((beat) => beat.sceneIndex === sceneIndex);
  const actForElement = (elementIndex: number) =>
    spans.find(
      (span) =>
        span.kind === "act" &&
        elementIndex >= span.start &&
        elementIndex < span.endExclusive,
    ) ?? null;

  const sceneRows: ScreenplayBeatSceneRow[] = [];
  const firstHeading = scenes[0]?.elementIndex ?? elements.length;
  // A prelude row only when printed material (or a beat) precedes
  // the first heading; act/section/synopsis outline material alone
  // is not a prelude scene.
  const hasPrelude =
    sceneBeats(null).length > 0 ||
    elements
      .slice(0, firstHeading)
      .some((element) =>
        ["action", "character", "dialogue", "parenthetical",
          "transition", "centered", "lyrics"].includes(element.type),
      );
  if (hasPrelude) {
    const rows = sceneBeats(null);
    const counts = emptyCategoryCounts();
    for (const beat of rows) counts[beat.category] += 1;
    const preludePages = scenes[0]
      ? round(Math.max(0, scenes[0].pageEstimate - 1), 4)
      : estimatedPages;
    sceneRows.push({
      sceneIndex: null,
      sceneNumber: null,
      heading: null,
      actLabel: null,
      actNumber: null,
      pageStart: 1,
      lengthPages: preludePages,
      elements: firstHeading,
      beats: rows.length,
      declared: rows.filter((beat) => beat.source === "declared").length,
      detected: rows.filter((beat) => beat.source === "detected").length,
      categoryCounts: counts,
      firstBeatId: rows[0]?.id ?? null,
      lastBeatId: rows[rows.length - 1]?.id ?? null,
      firstBeatCategory: rows[0]?.category ?? null,
      lastBeatCategory: rows[rows.length - 1]?.category ?? null,
      firstBeatSceneShare: rows[0]
        ? share(rows[0].elementIndex, Math.max(1, firstHeading - 1))
        : null,
      lastBeatSceneShare: rows[rows.length - 1]
        ? share(
            rows[rows.length - 1].elementIndex,
            Math.max(1, firstHeading - 1),
          )
        : null,
      beatsPerPage: preludePages > 0
        ? round(rows.length / preludePages, 4)
        : null,
      characters: [...new Set(rows.flatMap((beat) => beat.characters))],
      landmarks: [
        ...new Set(
          rows
            .map((beat) => beat.landmark)
            .filter((landmark): landmark is ScreenplayBeatLandmark =>
              landmark !== null
            ),
        ),
      ],
    });
  }
  scenes.forEach((scene, position) => {
    const end = scenes[position + 1]?.elementIndex ?? elements.length;
    const rows = sceneBeats(scene.index);
    const counts = emptyCategoryCounts();
    for (const beat of rows) counts[beat.category] += 1;
    const act = actForElement(scene.elementIndex);
    const spanElements = Math.max(1, end - scene.elementIndex - 1);
    sceneRows.push({
      sceneIndex: scene.index,
      sceneNumber: scene.number,
      heading: scene.heading,
      actLabel: act?.label ?? null,
      actNumber: act?.actNumber ?? null,
      pageStart: scene.pageEstimate,
      lengthPages: scene.lengthPages,
      elements: end - scene.elementIndex,
      beats: rows.length,
      declared: rows.filter((beat) => beat.source === "declared").length,
      detected: rows.filter((beat) => beat.source === "detected").length,
      categoryCounts: counts,
      firstBeatId: rows[0]?.id ?? null,
      lastBeatId: rows[rows.length - 1]?.id ?? null,
      firstBeatCategory: rows[0]?.category ?? null,
      lastBeatCategory: rows[rows.length - 1]?.category ?? null,
      firstBeatSceneShare: rows[0]
        ? share(
            Math.max(0, rows[0].elementIndex - scene.elementIndex),
            spanElements,
          )
        : null,
      lastBeatSceneShare: rows[rows.length - 1]
        ? share(
            Math.max(
              0,
              rows[rows.length - 1].elementIndex - scene.elementIndex,
            ),
            spanElements,
          )
        : null,
      beatsPerPage: scene.lengthPages > 0
        ? round(rows.length / scene.lengthPages, 4)
        : null,
      characters: scene.characters,
      landmarks: [
        ...new Set(
          rows
            .map((beat) => beat.landmark)
            .filter((landmark): landmark is ScreenplayBeatLandmark =>
              landmark !== null
            ),
        ),
      ],
    });
  });

  // --- acts ---------------------------------------------------------------
  const actRows: ScreenplayBeatActRow[] = spans.map((span) => {
    const rows = beats.filter(
      (beat) =>
        beat.elementIndex >= span.start &&
        beat.elementIndex < span.endExclusive,
    );
    const counts = emptyCategoryCounts();
    for (const beat of rows) counts[beat.category] += 1;
    const startPosition = analysis.pagePositions[span.start] ?? 0;
    const endPosition = span.endExclusive < elements.length
      ? analysis.pagePositions[span.endExclusive] ?? estimatedPages
      : estimatedPages;
    const pages = round(Math.max(0, endPosition - startPosition), 4);
    return {
      kind: span.kind,
      index: span.index,
      label: span.label,
      actNumber: span.actNumber,
      scenes: scenes.filter(
        (scene) =>
          scene.elementIndex >= span.start &&
          scene.elementIndex < span.endExclusive,
      ).length,
      estimatedPages: pages,
      shareOfPages: share(pages, estimatedPages),
      beats: rows.length,
      declared: rows.filter((beat) => beat.source === "declared").length,
      detected: rows.filter((beat) => beat.source === "detected").length,
      shareOfBeats: share(rows.length, beats.length),
      beatsPer10Pages: pages > 0 ? round((rows.length / pages) * 10, 4) : null,
      categoryCounts: counts,
      landmarks: [
        ...new Set(
          rows
            .map((beat) => beat.landmark)
            .filter((landmark): landmark is ScreenplayBeatLandmark =>
              landmark !== null
            ),
        ),
      ],
    };
  });

  // --- characters ---------------------------------------------------------
  const characterMap = new Map<string, ScreenplayBeat[]>();
  for (const beat of beats) {
    for (const name of beat.characters) {
      const rows = characterMap.get(name) ?? [];
      rows.push(beat);
      characterMap.set(name, rows);
    }
  }
  const characters: ScreenplayBeatCharacterRow[] = [...characterMap.entries()]
    .map(([name, rows]) => {
      const counts = emptyCategoryCounts();
      for (const beat of rows) counts[beat.category] += 1;
      return {
        name,
        beats: rows.length,
        declared: rows.filter((beat) => beat.source === "declared").length,
        detected: rows.filter((beat) => beat.source === "detected").length,
        categoryCounts: counts,
        places: new Set(rows.map((beat) => beat.sceneIndex ?? 0)).size,
        firstBeatId: rows[0].id,
        lastBeatId: rows[rows.length - 1].id,
        firstPageShare: rows[0].pageShare,
        lastPageShare: rows[rows.length - 1].pageShare,
      };
    })
    .sort((a, b) => b.beats - a.beats || a.name.localeCompare(b.name));

  // --- spacing ------------------------------------------------------------
  const gaps = beats
    .map((beat) => beat.gapFromPrevious)
    .filter((gap): gap is ScreenplayBeatGap => gap !== null);
  let longestGap: ScreenplayBeatLongestGap | null = null;
  beats.forEach((beat, index) => {
    if (index === 0 || beat.gapFromPrevious === null) return;
    if (
      longestGap === null ||
      beat.gapFromPrevious.pages > longestGap.pages ||
      (beat.gapFromPrevious.pages === longestGap.pages &&
        beat.gapFromPrevious.elements > longestGap.elements)
    ) {
      longestGap = {
        fromBeatId: beats[index - 1].id,
        toBeatId: beat.id,
        pages: beat.gapFromPrevious.pages,
        elements: beat.gapFromPrevious.elements,
        fromSceneIndex: beats[index - 1].sceneIndex,
        toSceneIndex: beat.sceneIndex,
      };
    }
  });
  // Assigned inside the forEach above; re-widen for the readers below.
  const longest = longestGap as ScreenplayBeatLongestGap | null;

  const clusters: ScreenplayBeatCluster[] = [];
  let chain: ScreenplayBeat[] = beats.length > 0 ? [beats[0]] : [];
  const flushChain = () => {
    if (chain.length >= resolved.clusterMinBeats) {
      clusters.push({
        beatIds: chain.map((beat) => beat.id),
        count: chain.length,
        sceneIndexes: [...new Set(chain.map((beat) => beat.sceneIndex))],
        startElementIndex: chain[0].elementIndex,
        endElementIndex: chain[chain.length - 1].elementIndex,
        pageStart: chain[0].pageEstimate,
        pageEnd: chain[chain.length - 1].pageEstimate,
        categories: [...new Set(chain.map((beat) => beat.category))],
      });
    }
  };
  for (let i = 1; i < beats.length; i += 1) {
    if (
      beats[i].elementIndex - beats[i - 1].elementIndex <=
        resolved.clusterWindowElements
    ) {
      chain.push(beats[i]);
    } else {
      flushChain();
      chain = [beats[i]];
    }
  }
  flushChain();

  const quietRuns: ScreenplayBeatQuietRun[] = [];
  let quiet: SceneInfo[] = [];
  const flushQuiet = () => {
    if (quiet.length > 0) {
      quietRuns.push({
        sceneIndexes: quiet.map((scene) => scene.index),
        sceneCount: quiet.length,
        lengthPages: round(
          quiet.reduce((sum, scene) => sum + scene.lengthPages, 0),
          4,
        ),
      });
      quiet = [];
    }
  };
  for (const scene of scenes) {
    if (sceneBeats(scene.index).length === 0) quiet.push(scene);
    else flushQuiet();
  }
  flushQuiet();

  const spacing: ScreenplayBeatSpacing = {
    gapPages: distribution(gaps.map((gap) => gap.pages)),
    gapElements: distribution(gaps.map((gap) => gap.elements), 4),
    longestGap: longest,
    leadingGap: beats.length > 0
      ? {
          pages: round(beats[0].pageEstimate - 1, 4),
          elements: beats[0].elementIndex,
        }
      : null,
    trailingGap: beats.length > 0
      ? {
          pages: round(
            Math.max(0, estimatedPages - (beats[beats.length - 1].pageEstimate - 1)),
            4,
          ),
          elements: elements.length - 1 - beats[beats.length - 1].elementIndex,
        }
      : null,
    clusters,
    quietRuns,
  };

  // --- transitions and runs ----------------------------------------------
  const transitionMap = new Map<string, ScreenplayBeatTransition>();
  for (let i = 1; i < beats.length; i += 1) {
    const from = beats[i - 1].category;
    const to = beats[i].category;
    const key = `${from}->${to}`;
    const row = transitionMap.get(key) ?? { from, to, count: 0 };
    row.count += 1;
    transitionMap.set(key, row);
  }
  const transitions = [...transitionMap.values()].sort(
    (a, b) =>
      b.count - a.count ||
      (CATEGORY_ORDER.get(a.from) ?? 0) - (CATEGORY_ORDER.get(b.from) ?? 0) ||
      (CATEGORY_ORDER.get(a.to) ?? 0) - (CATEGORY_ORDER.get(b.to) ?? 0),
  );

  const categoryRuns: ScreenplayBeatCategoryRun[] = [];
  let run: ScreenplayBeat[] = beats.length > 0 ? [beats[0]] : [];
  const flushRun = () => {
    if (run.length >= 2) {
      categoryRuns.push({
        category: run[0].category,
        beatIds: run.map((beat) => beat.id),
        count: run.length,
      });
    }
  };
  for (let i = 1; i < beats.length; i += 1) {
    if (beats[i].category === run[0].category) run.push(beats[i]);
    else {
      flushRun();
      run = [beats[i]];
    }
  }
  flushRun();

  const setupPayoff = pairSetupPayoff(beats);

  // --- summary ------------------------------------------------------------
  const scenesWithBeats = scenes.filter(
    (scene) => sceneBeats(scene.index).length > 0,
  ).length;
  const summary: ScreenplayBeatSummary = {
    elements: elements.length,
    scenes: scenes.length,
    estimatedPages,
    beats: beats.length,
    declaredBeats: declared.length,
    detectedBeats: detected.length,
    beatsPerScene: scenes.length > 0
      ? round(beats.length / scenes.length, 4)
      : null,
    beatsPer10Pages: estimatedPages > 0
      ? round((beats.length / estimatedPages) * 10, 4)
      : null,
    scenesWithBeats,
    sceneBeatShare: share(scenesWithBeats, scenes.length),
    quietScenes: scenes.length - scenesWithBeats,
    preludeBeats: beats.filter((beat) => beat.sceneIndex === null).length,
    categoriesPresent: byCategory.filter((row) => row.count > 0).length,
    landmarksDeclared: landmarks.filter(
      (row) => row.declaredBeatIds.length > 0,
    ).length,
    setupBeats: declared.filter((beat) =>
      beat.categories.includes("setup")
    ).length,
    payoffBeats: declared.filter((beat) =>
      beat.categories.includes("payoff")
    ).length,
    pairedSetups: setupPayoff.pairs.length,
    unpairedSetups: setupPayoff.unpairedSetupBeatIds.length,
    unpairedPayoffs: setupPayoff.unpairedPayoffBeatIds.length,
    longestGapPages: longest?.pages ?? null,
    longestGapElements: longest?.elements ?? null,
    clusters: clusters.length,
    charactersInvolved: characters.length,
  };

  // --- observations -------------------------------------------------------
  const observations: ScreenplayBeatObservation[] = [];
  const observe = (
    code: ScreenplayBeatObservationCode,
    message: string,
    beatIds: string[] = [],
    sceneIndexes: Array<number | null> = [],
  ) => observations.push({ code, message, beatIds, sceneIndexes });

  if (beats.length === 0) {
    observe(
      "no-beats",
      "No declared beats and no detected beat markers in the script.",
    );
  } else {
    if (declared.length === 0 && resolved.includeDeclared) {
      observe(
        "no-declared-beats",
        `No declared beats: all ${beats.length} beat(s) are detected ` +
          "surface markers, with no sections, synopses, or beat notes " +
          "declaring the outline.",
      );
    }
    if (detected.length === 0 && resolved.includeDetected) {
      observe(
        "no-detected-beats",
        `No detected beat markers: all ${beats.length} beat(s) are ` +
          "declared outline material.",
      );
    }
    if (summary.preludeBeats > 0) {
      const rows = beats.filter((beat) => beat.sceneIndex === null);
      observe(
        "prelude-beats",
        `${rows.length} beat(s) sit before the first scene heading.`,
        rows.map((beat) => beat.id),
        [null],
      );
    }
    beats.forEach((beat, index) => {
      if (index === 0 || beat.gapFromPrevious === null) return;
      if (beat.gapFromPrevious.pages >= resolved.longGapPages) {
        observe(
          "long-gap",
          `${formatEighths(beat.gapFromPrevious.pages)} estimated ` +
            `page(s) between ${beats[index - 1].id} and ${beat.id} ` +
            `with no beat in between.`,
          [beats[index - 1].id, beat.id],
          [beats[index - 1].sceneIndex, beat.sceneIndex],
        );
      }
    });
    for (const cluster of clusters) {
      observe(
        "beat-cluster",
        `${cluster.count} beats chain within ` +
          `${resolved.clusterWindowElements} element(s) of each other ` +
          `(${cluster.beatIds[0]}–${cluster.beatIds[cluster.beatIds.length - 1]}).`,
        cluster.beatIds,
        cluster.sceneIndexes,
      );
    }
    const present = byCategory.filter((row) => row.count > 0);
    if (beats.length >= 3 && present.length === 1) {
      observe(
        "single-category",
        `All ${beats.length} beats are one category: ` +
          `${present[0].label.toLowerCase()}.`,
        beats.map((beat) => beat.id),
      );
    }
  }
  for (const runRow of quietRuns) {
    if (runRow.sceneCount >= resolved.quietRunMinScenes) {
      observe(
        "quiet-scene-run",
        `Scenes ${runRow.sceneIndexes[0]}–` +
          `${runRow.sceneIndexes[runRow.sceneIndexes.length - 1]} ` +
          `(${runRow.sceneCount} scenes, ` +
          `${formatEighths(runRow.lengthPages)} estimated pages) ` +
          "carry no beats.",
        [],
        runRow.sceneIndexes,
      );
    }
  }
  if (scenes.length >= 2) {
    if (sceneBeats(scenes[0].index).length === 0) {
      observe(
        "opening-scene-quiet",
        `The opening scene (${scenes[0].heading}) carries no beats.`,
        [],
        [scenes[0].index],
      );
    }
    const lastScene = scenes[scenes.length - 1];
    if (sceneBeats(lastScene.index).length === 0) {
      observe(
        "closing-scene-quiet",
        `The closing scene (${lastScene.heading}) carries no beats.`,
        [],
        [lastScene.index],
      );
    }
  }
  // Landmark order: first declarations in script order against
  // canonical order.
  const firstLandmarks: Array<{
    landmark: ScreenplayBeatLandmark;
    beatId: string;
  }> = [];
  for (const beat of declared) {
    if (
      beat.landmark !== null &&
      !firstLandmarks.some((entry) => entry.landmark === beat.landmark)
    ) {
      firstLandmarks.push({ landmark: beat.landmark, beatId: beat.id });
    }
  }
  const inversions: string[] = [];
  for (let i = 1; i < firstLandmarks.length; i += 1) {
    const before = firstLandmarks[i - 1];
    const after = firstLandmarks[i];
    if (
      (LANDMARK_ORDER.get(after.landmark) ?? 0) <
        (LANDMARK_ORDER.get(before.landmark) ?? 0)
    ) {
      inversions.push(
        `${after.landmark} (${after.beatId}) is declared after ` +
          `${before.landmark} (${before.beatId})`,
      );
    }
  }
  if (inversions.length > 0) {
    observe(
      "landmarks-out-of-order",
      `Declared landmarks out of canonical order: ${inversions.join("; ")}.`,
      firstLandmarks.map((entry) => entry.beatId),
    );
  }
  for (const row of landmarks) {
    if (row.declaredBeatIds.length > 1) {
      observe(
        "duplicate-landmark",
        `${row.label} is declared ${row.declaredBeatIds.length} times ` +
          `(${row.declaredBeatIds.join(", ")}).`,
        row.declaredBeatIds,
      );
    }
  }
  if (setupPayoff.unpairedSetupBeatIds.length > 0) {
    observe(
      "unpaired-setup",
      `${setupPayoff.unpairedSetupBeatIds.length} declared setup(s) ` +
        "share no content word with a later declared payoff: " +
        `${setupPayoff.unpairedSetupBeatIds.join(", ")}.`,
      setupPayoff.unpairedSetupBeatIds,
    );
  }
  if (setupPayoff.unpairedPayoffBeatIds.length > 0) {
    observe(
      "unpaired-payoff",
      `${setupPayoff.unpairedPayoffBeatIds.length} declared payoff(s) ` +
        "share no content word with an earlier unpaired declared " +
        `setup: ${setupPayoff.unpairedPayoffBeatIds.join(", ")}.`,
      setupPayoff.unpairedPayoffBeatIds,
    );
  }

  return {
    descriptiveOnly: true,
    summary,
    beats,
    byCategory,
    landmarks,
    scenes: sceneRows,
    acts: actRows,
    characters,
    spacing,
    transitions,
    categoryRuns,
    setupPayoff,
    observations,
    method: [
      "Declared beats are the writer's outline material: non-act " +
        "sections, synopses, beat-tagged notes (standalone or " +
        "inline), and centered landmark lines. Act sections are " +
        "acts, not beats.",
      `Sections ${resolved.sectionsAsBeats ? "count" : "do not count"} ` +
        `as declared beats; synopses ` +
        `${resolved.synopsesAsBeats ? "count" : "do not count"}.`,
      "Detected beats are surface plot-event markers from a fixed " +
        "phrase lexicon in action, dialogue, centered text" +
        `${resolved.includeLyrics ? ", and lyrics" : ""}. One ` +
        "detected beat per category per element; overlapping " +
        "markers resolve to the longest span.",
      "Inline [[notes]] and emphasis markers are masked before " +
        "marker matching, so spans index into the original text.",
      "Page positions and shares come from the pagination " +
        "estimate (paginateScript); landmark windows are " +
        "reference positions to read against, not targets.",
      "Setup/payoff pairing joins a declared payoff to the " +
        "earliest unpaired earlier declared setup sharing a " +
        "content word in their labels; no shared word, no pair.",
      "Characters on a beat are known speakers named in its text, " +
        "plus the speaker for dialogue/lyrics beats.",
      "Descriptive only: no score, grade, ranking, or advice. A " +
        "gap, a cluster, and an undeclared landmark are shapes, " +
        "reported as shapes.",
    ],
  };
}

// ---------------------------------------------------------------------------
// Markdown rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayBeatOptions {
  /** Beat rows to print (default all); the remainder is counted. */
  maxBeats?: number;
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Character rows to print (default all); the remainder counted. */
  maxCharacters?: number;
  includeBeats?: boolean;
  includeScenes?: boolean;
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

function topCategories(
  counts: ScreenplayBeatCategoryCounts,
  limit: number,
): string {
  const entries = SCREENPLAY_BEAT_CATEGORIES
    .filter((category) => counts[category] > 0)
    .sort(
      (a, b) =>
        counts[b] - counts[a] ||
        (CATEGORY_ORDER.get(a) ?? 0) - (CATEGORY_ORDER.get(b) ?? 0),
    )
    .slice(0, limit);
  if (entries.length === 0) return "—";
  return entries
    .map((category) => `${category} ×${counts[category]}`)
    .join(", ");
}

/** Render the report as a plain Markdown beat sheet. */
export function renderScreenplayBeatReport(
  report: ScreenplayBeatReport,
  options: RenderScreenplayBeatOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Beat depth — declared beats and detected markers");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Beats: ${summary.beats} (${summary.declaredBeats} declared, ` +
      `${summary.detectedBeats} detected) · Scenes: ${summary.scenes} · ` +
      `Estimated pages: ${formatEighths(summary.estimatedPages)}`,
  );
  lines.push(
    `- Beats per scene: ${summary.beatsPerScene ?? "—"} · ` +
      `Per 10 pages: ${summary.beatsPer10Pages ?? "—"} · ` +
      `Scenes with beats: ${summary.scenesWithBeats} ` +
      `(${percent(summary.sceneBeatShare)}) · ` +
      `Quiet scenes: ${summary.quietScenes}`,
  );
  lines.push(
    `- Categories present: ${summary.categoriesPresent} · ` +
      `Landmarks declared: ${summary.landmarksDeclared} of ` +
      `${SCREENPLAY_BEAT_LANDMARKS.length} · ` +
      `Clusters: ${summary.clusters} · ` +
      `Longest gap: ${summary.longestGapPages === null
        ? "—"
        : `${formatEighths(summary.longestGapPages)} pages`}`,
  );
  lines.push(
    `- Setups: ${summary.setupBeats} · Payoffs: ${summary.payoffBeats} · ` +
      `Paired: ${summary.pairedSetups} · ` +
      `Unpaired setups: ${summary.unpairedSetups} · ` +
      `Unpaired payoffs: ${summary.unpairedPayoffs}`,
  );

  lines.push("");
  lines.push("## Beats by category");
  lines.push("| Category | Beats | Declared | Detected | Share | Places |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const row of report.byCategory) {
    lines.push(
      `| ${row.label} | ${row.count} | ${row.declared} | ` +
        `${row.detected} | ${percent(row.shareOfBeats)} | ${row.places} |`,
    );
  }

  lines.push("");
  lines.push("## Landmarks");
  lines.push(
    "| Landmark | Reference window | Declared | First declared at | " +
      "In window | Beats in window | Nearest beat |",
  );
  lines.push("| --- | --- | --- | ---: | --- | ---: | --- |");
  for (const row of report.landmarks) {
    lines.push(
      `| ${row.label} | ${percent(row.windowStart)}–` +
        `${percent(row.windowEnd)} | ` +
        `${row.declaredBeatIds.join(", ") || "—"} | ` +
        `${row.firstDeclaredPageShare === null
          ? "—"
          : percent(row.firstDeclaredPageShare)} | ` +
        `${row.firstDeclaredInWindow === null
          ? "—"
          : row.firstDeclaredInWindow ? "yes" : "no"} | ` +
        `${row.beatsInWindow} | ` +
        `${row.nearestBeatId === null
          ? "—"
          : `${row.nearestBeatId} (${percent(row.nearestBeatPageShare ?? 0)})`} |`,
    );
  }

  if (options.includeBeats !== false) {
    lines.push("");
    lines.push("## Beat sheet");
    if (report.beats.length === 0) {
      lines.push("No beats in the script.");
    } else {
      lines.push(
        "| Beat | Source | Category | Landmark | Scene | Page | " +
          "Position | Evidence |",
      );
      lines.push("| --- | --- | --- | --- | --- | ---: | ---: | --- |");
      const shown = capped(report.beats, options.maxBeats);
      for (const beat of shown) {
        lines.push(
          `| ${beat.id} | ${beat.source} | ${beat.category} | ` +
            `${beat.landmark ?? "—"} | ` +
            `${beat.sceneIndex === null ? "prelude" : beat.sceneIndex} | ` +
            `${formatEighths(beat.pageEstimate)} | ` +
            `${percent(beat.pageShare)} | ${cell(beat.evidence)} |`,
        );
      }
      if (shown.length < report.beats.length) {
        lines.push(`…and ${report.beats.length - shown.length} more beat(s).`);
      }
    }
  }

  if (options.includeScenes !== false) {
    lines.push("");
    lines.push("## Scenes");
    if (report.scenes.length === 0) {
      lines.push("No scenes or prelude material in the script.");
    } else {
      lines.push(
        "| Scene | Pages | Beats | Declared | Detected | First → last | " +
          "Top categories |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | --- | --- |");
      const shown = capped(report.scenes, options.maxScenes);
      for (const row of shown) {
        const label = row.sceneIndex === null
          ? "Prelude"
          : `${row.sceneNumber} — ${row.heading ?? ""}`;
        const shape = row.firstBeatCategory === null
          ? "—"
          : `${row.firstBeatCategory} → ${row.lastBeatCategory}`;
        lines.push(
          `| ${cell(label)} | ${formatEighths(row.lengthPages)} | ` +
            `${row.beats} | ${row.declared} | ${row.detected} | ` +
            `${shape} | ${cell(topCategories(row.categoryCounts, 3))} |`,
        );
      }
      if (shown.length < report.scenes.length) {
        lines.push(`…and ${report.scenes.length - shown.length} more scene(s).`);
      }
    }
  }

  lines.push("");
  lines.push("## Acts");
  if (report.acts.length === 0) {
    lines.push("No material in the script.");
  } else {
    lines.push(
      "| Segment | Scenes | Pages | Beats | Share of beats | " +
        "Per 10 pages | Landmarks |",
    );
    lines.push("| --- | ---: | ---: | ---: | ---: | ---: | --- |");
    for (const row of report.acts) {
      lines.push(
        `| ${cell(row.label)} | ${row.scenes} | ` +
          `${formatEighths(row.estimatedPages)} | ${row.beats} | ` +
          `${percent(row.shareOfBeats)} | ${row.beatsPer10Pages ?? "—"} | ` +
          `${row.landmarks.join(", ") || "—"} |`,
      );
    }
  }

  lines.push("");
  lines.push("## Characters in beats");
  if (report.characters.length === 0) {
    lines.push("No known speaker is named in any beat.");
  } else {
    lines.push(
      "| Character | Beats | Declared | Detected | Places | " +
        "First → last position | Top categories |",
    );
    lines.push("| --- | ---: | ---: | ---: | ---: | --- | --- |");
    const shown = capped(report.characters, options.maxCharacters);
    for (const row of shown) {
      lines.push(
        `| ${cell(row.name)} | ${row.beats} | ${row.declared} | ` +
          `${row.detected} | ${row.places} | ` +
          `${percent(row.firstPageShare)} → ${percent(row.lastPageShare)} | ` +
          `${cell(topCategories(row.categoryCounts, 3))} |`,
      );
    }
    if (shown.length < report.characters.length) {
      lines.push(
        `…and ${report.characters.length - shown.length} more character(s).`,
      );
    }
  }

  lines.push("");
  lines.push("## Spacing");
  const spacing = report.spacing;
  lines.push(
    `- Gap between beats (pages): mean ${spacing.gapPages.mean ?? "—"}, ` +
      `median ${spacing.gapPages.median ?? "—"}, ` +
      `min ${spacing.gapPages.min ?? "—"}, ` +
      `max ${spacing.gapPages.max ?? "—"}`,
  );
  if (spacing.longestGap !== null) {
    lines.push(
      `- Longest gap: ${formatEighths(spacing.longestGap.pages)} pages ` +
        `(${spacing.longestGap.elements} elements) from ` +
        `${spacing.longestGap.fromBeatId} to ${spacing.longestGap.toBeatId}`,
    );
  }
  for (const cluster of spacing.clusters) {
    lines.push(
      `- Cluster: ${cluster.count} beats ` +
        `(${cluster.beatIds[0]}–${cluster.beatIds[cluster.beatIds.length - 1]}), ` +
        `pages ${formatEighths(cluster.pageStart)}–` +
        `${formatEighths(cluster.pageEnd)}: ${cluster.categories.join(", ")}`,
    );
  }
  for (const runRow of spacing.quietRuns) {
    lines.push(
      `- Quiet run: scenes ${runRow.sceneIndexes[0]}–` +
        `${runRow.sceneIndexes[runRow.sceneIndexes.length - 1]} ` +
        `(${formatEighths(runRow.lengthPages)} pages, no beats)`,
    );
  }
  if (report.transitions.length > 0) {
    const top = report.transitions
      .slice(0, 8)
      .map((row) => `${row.from} → ${row.to} ×${row.count}`)
      .join(", ");
    lines.push(`- Most common beat transitions: ${top}`);
  }
  for (const pair of report.setupPayoff.pairs) {
    lines.push(
      `- Setup → payoff: ${pair.setupBeatId} → ${pair.payoffBeatId} ` +
        `(shared: ${pair.sharedTerms.join(", ")}; ` +
        `${formatEighths(pair.gapPages)} pages, ${pair.gapScenes} scene(s))`,
    );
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
