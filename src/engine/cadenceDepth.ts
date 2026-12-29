// Cadence depth analyzer (wave 19, lane 2; the rise, fall, and
// landing of phrases over a whole piece — descriptive readings in
// the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one is
// careful not to re-read it:
//   - engine/prosodyDepth.ts reads stress patterns, punctuated
//     caesura inside a line, and enjambment at line endings.
//   - engine/flow.ts reads syllable density against a beat grid,
//     subdivisions, and pocket placement when a tempo is chosen.
//   - engine/rhetoric.ts reads named repetition and arrangement
//     schemes (anaphora, parallelism, tricolon, and kin).
//   - engine/voiceDepth.ts reads who carries the piece, diction,
//     sentence shape, stance, address, and line-length rhythm.
//   - story/pacingDepth.ts reads scene-level pace in prose.
// This module asks the phrase-architecture questions those leave
// open, over lines that may carry a voice label, a section, and a
// stanza position, whatever the form — lyric, poem, monologue,
// narration, letter, journal, or a mix:
//   - breath groups: the phrase units punctuation and line breaks
//     actually mark out, how long each runs in words and estimated
//     syllables, and how those lengths are distributed;
//   - length contour: how group and line lengths step up, down, or
//     level from one unit to the next — lengthening and shortening
//     runs, alternation, peaks and valleys, and the shape across
//     the beginning, middle, and end thirds;
//   - pause architecture: every marked pause in sequence, its kind
//     and relative weight, how densely pauses fall, and the longest
//     stretches that run without a strong or any punctuated pause;
//   - openings and closes: how the piece, each stanza, each
//     section, and each labelled voice opens and lands — the final
//     group's length against what came before it, its terminal
//     mark, and which closing words return;
//   - length periodicity: whether group lengths settle into an
//     exact repeating cycle, which short length patterns recur,
//     which length is most common, and how spread lengths are;
//   - group comparison and delivery tempo: the same readings set
//     side by side per voice, section, and stanza in first-
//     appearance order, and — only when the writer supplies a
//     delivery rate — how long the piece runs at that rate.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece of
// two-word fragments, a piece of one unbroken forty-word sweep, a
// chant of equal members, and a contour that never settles are
// each described as what they are; all of those shapes have long
// traditions behind them. No voice, section, or stanza is ranked
// against another — tables follow first appearance, not size.
//
// Honesty rules, same as the rest of the engine: a breath group is
// a punctuation-and-line-break unit, not a measured breath — a
// performer may breathe inside a group or carry across a comma,
// and the notes say so. Syllable counts are spelling estimates
// (prosody.ts estimateSyllables) and are labelled estimated
// wherever they appear; a number token counts as one word with an
// estimated single syllable, since its spoken length is the
// writer's choice. Pause weights are a stated relative convention
// for comparing marked pauses with each other, not measured
// seconds, until the writer supplies a seconds-per-weight figure
// of their own. Tempo exists only when a rate is supplied: with
// no rate, every time field is null rather than guessed. Length
// words such as "lengthening" describe unit lengths only, never
// loudness, speed, or feeling, which the page does not record.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { estimateSyllables } from "./prosody";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const CADENCE_DEPTH_VERSION = "cadence-depth-1";

/** Breath groups read in one piece; more are counted and named. */
export const MAX_CADENCE_GROUPS = 20_000;
/** Recurring length patterns listed; the pattern count stays exact. */
export const MAX_LENGTH_PATTERNS_LISTED = 24;
/** Default length-band ceilings, in words per breath group. */
export const FRAGMENT_MAX_WORDS = 2;
export const SHORT_GROUP_MAX_WORDS = 5;
export const MEDIUM_GROUP_MAX_WORDS = 10;
export const LONG_GROUP_MAX_WORDS = 16;
/** A closing group at most this share of the prior median is short. */
export const SHORT_CLOSE_MAX_RATIO = 0.5;
/** A closing group at least this share of the prior median is long. */
export const LONG_CLOSE_MIN_RATIO = 1.5;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type CadenceDepthFeatureId =
  | "breath-groups"
  | "length-contour"
  | "pause-architecture"
  | "openings-and-closes"
  | "length-periodicity"
  | "delivery-tempo";

export interface CadenceDepthFeature {
  id: CadenceDepthFeatureId;
  name: string;
  /** The practice this reading comes from. Always present. */
  tradition: string;
  definition: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

const FEATURE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: CADENCE_DEPTH_VERSION,
  note: "Original authored descriptions of standard cadence shapes; no verse, prose, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<CadenceDepthFeature, "provenance">,
): CadenceDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const CADENCE_DEPTH_FEATURES: readonly CadenceDepthFeature[] = [
  feature({
    id: "breath-groups",
    name: "Breath groups (phrase units)",
    tradition: "breath-unit and phrase-length practice in verse, oratory, and performed prose",
    definition:
      "The stretches of writing between marked pauses — commas, stronger punctuation, line breaks, and stanza breaks. Their lengths, in words and estimated syllables, are the units a reader's breath and eye actually travel in.",
    detection:
      "Each line is split at its punctuation marks and at its end; every stretch holding at least one word is one group, banded by word count as fragment, short, medium, long, or extended at stated ceilings. Abbreviation periods, initials, decimals, and thousands commas do not split a group.",
    limits:
      "A group is a marked unit, not a measured breath: performers breathe inside long groups and carry across light commas, and an unpunctuated pause leaves no mark here. Syllables are spelling estimates, so a group's syllable length is approximate wherever names, dialect forms, or numbers appear.",
    example: "we packed the letters, and the long winter coat, and left",
  }),
  feature({
    id: "length-contour",
    name: "Length contour",
    tradition: "prose-rhythm and verse-cadence description: period shape, climax and release by member length",
    definition:
      "The shape made by unit lengths in sequence: steps up, down, and level between neighbouring breath groups and lines, runs that keep lengthening or shortening, alternation between long and short, peaks and valleys, and whether the middle third runs longer or shorter than the thirds around it.",
    detection:
      "Neighbouring word counts are compared step by step. Two or more rising steps in a row form a lengthening run, two or more falling steps a shortening run, three or more equal lengths a level run, and three or more direction flips an alternation run. Peaks and valleys are strict local extremes. Thirds compare mean group length across the first, middle, and final thirds of the groups.",
    limits:
      "Length is the only signal: a lengthening run is not louder, faster, or more intense, and a shortening run is not quieter — the page records neither. Equal word counts can still carry very different syllable weights, which is why the syllable sequence stands beside the word sequence.",
    example: "a knock. then the long hallway, the stairs, the door left open to the rain.",
  }),
  feature({
    id: "pause-architecture",
    name: "Pause architecture",
    tradition: "punctuation-as-score practice in oratory, drama, and performed verse",
    definition:
      "Every marked pause in sequence — its kind, its relative weight, how densely pauses fall across the words, and the longest stretches that run without a strong pause or without any punctuated pause at all.",
    detection:
      "The mark ending each breath group is classified (comma, semicolon, colon, period, question, exclamation, ellipsis, dash, slash, line break, stanza break, or an unmarked piece end) and weighted by a stated relative convention: comma and slash lightest, stanza break heaviest. A terminal mark plus a line or stanza break keeps both facts and takes the heavier weight.",
    limits:
      "Weights compare marks with each other; they are not seconds and not instructions, and traditions weight the same mark differently — a dash can interrupt or merely lean. Pauses carried by syntax, layout, or performance alone are invisible here.",
    example: "wait — listen: the house is settling; the rain has stopped.",
  }),
  feature({
    id: "openings-and-closes",
    name: "Openings and closes (cadential landings)",
    tradition: "period and stanza practice: how a unit is entered and how it lands",
    definition:
      "How the piece, each stanza, each section, and each labelled voice opens and closes: the first and final groups' lengths against the median of the groups around them, the terminal mark each close lands on, and which closing words return from close to close.",
    detection:
      "A close reads as short when its final group runs at most half the median length of the groups before it in that scope, long when it runs at least one and a half times that median, and level between those. An opening is read the same way against the groups after it. A scope with a single group has no surrounding median and is described without a ratio.",
    limits:
      "Short and long closes are shapes, not verdicts: a two-word landing after long members and a final member that gathers everything into one sweep are both established cadences. Section and voice closes read the last group carrying that label, even when the label returns later in the piece.",
    example: "and after all the roads, all the weather, all the waiting — home.",
  }),
  feature({
    id: "length-periodicity",
    name: "Length periodicity",
    tradition: "isocolon and periodic-member practice; chant, refrain, and syllabic-form length cycles",
    definition:
      "Whether breath-group lengths settle into a repeating cycle — equal members, a short pattern such as 5-7-5 returning, or a most-common length the piece keeps coming back to — and how spread the lengths are around their mean.",
    detection:
      "An exact period is the smallest cycle length whose lengths repeat for every later group. Short length patterns of two to four groups are counted at non-overlapping occurrences and listed by count, then first appearance. Spread is the standard deviation and its ratio to the mean, beside the most common length and its share of groups.",
    limits:
      "Exact repetition is a strict test: a near-cycle with one member varied reads as no exact period, and the recurring-pattern list is where that shape shows instead. In a short piece a repeated pattern can be chance; the counts beside it let the writer judge.",
    example: "five words to open it, seven words to carry it further, five to close",
  }),
  feature({
    id: "delivery-tempo",
    name: "Delivery tempo (supplied rate only)",
    tradition: "timed-reading and rehearsal practice: duration from a chosen speaking rate",
    definition:
      "How long the piece runs when read at a rate the writer supplies, in syllables or words per minute, with marked pauses timed only when the writer also supplies a seconds-per-pause-weight figure.",
    detection:
      "Speaking seconds are the estimated syllable count (or the word count, for a word rate) divided by the supplied rate. Pause seconds are the total pause weight times the supplied seconds per weight. A supplied target duration is read back as the rate it implies.",
    limits:
      "No rate is ever assumed: without one, every time field is null. Syllables are spelling estimates and real delivery breathes, leans, and hurries, so the figures time a steady reading at the stated rate, not a performance.",
    example: "at 240 syllables a minute, this page runs about forty seconds before pauses",
  }),
];

export const CADENCE_DEPTH_FEATURE_IDS: readonly CadenceDepthFeatureId[] =
  CADENCE_DEPTH_FEATURES.map((f) => f.id);

export function getCadenceDepthFeature(
  id: string,
): CadenceDepthFeature | null {
  return CADENCE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface CadenceDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

export interface CadenceDepthInput {
  lines: readonly (string | CadenceDepthLineInput)[];
  /** Word-count ceiling for the fragment band. Default 2. */
  fragmentMaxWords?: number;
  /** Word-count ceiling for the short band. Default 5. */
  shortGroupMaxWords?: number;
  /** Word-count ceiling for the medium band. Default 10. */
  mediumGroupMaxWords?: number;
  /** Word-count ceiling for the long band. Default 16. */
  longGroupMaxWords?: number;
  /**
   * Delivery rate in estimated syllables per minute. Absent: no
   * tempo reading and every time field null. Wins over a word rate
   * when both are supplied, and the notes say so.
   */
  syllablesPerMinute?: number;
  /** Delivery rate in words per minute, when no syllable rate. */
  wordsPerMinute?: number;
  /**
   * Seconds allowed per unit of pause weight, for timing marked
   * pauses. Absent: pause seconds stay null and any total is
   * labelled as speaking time only.
   */
  pauseSecondsPerWeight?: number;
  /**
   * A target duration in seconds; read back as the delivery rate
   * it implies for this piece, pauses included when timed.
   */
  targetSeconds?: number;
}

/** Lines as an input object, a bare line list, or one text block. */
export type CadenceDepthTextInput =
  | string
  | readonly string[]
  | CadenceDepthInput;

/* ------------------------------------------------------------------ */
/* Pause kinds and weights                                             */
/* ------------------------------------------------------------------ */

export type CadencePauseKind =
  | "comma"
  | "semicolon"
  | "colon"
  | "period"
  | "question"
  | "exclamation"
  | "ellipsis"
  | "dash"
  | "slash"
  | "line-break"
  | "stanza-break"
  | "piece-end";

export const CADENCE_PAUSE_KINDS: readonly CadencePauseKind[] = [
  "comma",
  "semicolon",
  "colon",
  "period",
  "question",
  "exclamation",
  "ellipsis",
  "dash",
  "slash",
  "line-break",
  "stanza-break",
  "piece-end",
];

/**
 * Relative pause weights: a stated convention for comparing marked
 * pauses with each other, not measured seconds. Traditions weight
 * the same mark differently; the counts by kind stand beside every
 * weighted figure so the writer can re-read them.
 */
export const CADENCE_PAUSE_WEIGHTS: Readonly<Record<CadencePauseKind, number>> = {
  comma: 1,
  slash: 1,
  dash: 2,
  semicolon: 2,
  colon: 2,
  "line-break": 2,
  period: 3,
  question: 3,
  exclamation: 3,
  ellipsis: 3,
  "stanza-break": 4,
  "piece-end": 0,
};

export type CadenceLengthBand =
  | "fragment"
  | "short"
  | "medium"
  | "long"
  | "extended";

export const CADENCE_LENGTH_BANDS: readonly CadenceLengthBand[] = [
  "fragment",
  "short",
  "medium",
  "long",
  "extended",
];

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

const WORD_PATTERN =
  /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*)*|\d+(?:[.,]\d+)*/g;

/** Words whose trailing period is an abbreviation, not a full stop. */
const ABBREVIATIONS: ReadonlySet<string> = new Set([
  "mr", "mrs", "ms", "dr", "st", "vs", "etc", "jr", "sr", "prof",
  "hon", "rev", "gov", "sen", "rep", "gen", "col", "sgt", "capt",
  "lt", "fig", "no", "vol", "pp", "approx", "appt", "dept", "est",
  "e", "i",
]);

interface ParsedLine {
  index: number;
  text: string;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  written: boolean;
  wordCount: number;
  syllableEstimate: number;
}

export interface CadenceBreathGroup {
  /** Position among all breath groups, from 0. */
  index: number;
  /** The group's words as written, without its closing mark. */
  text: string;
  lineIndex: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  wordCount: number;
  /** Spelling estimate; a number token counts one estimated syllable. */
  syllableEstimate: number;
  /** Characters of written words and the spaces between them. */
  charCount: number;
  openingWord: string;
  closingWord: string;
  lengthBand: CadenceLengthBand;
  /** The mark that ends the group, classified. */
  boundaryKind: CadencePauseKind;
  /** The closing mark as written; empty for an unmarked ending. */
  boundaryMark: string;
  /** Relative weight of the pause after the group; see the table. */
  pauseWeightAfter: number;
  lineBreakAfter: boolean;
  stanzaBreakAfter: boolean;
}

interface BandCeilings {
  fragment: number;
  short: number;
  medium: number;
  long: number;
}

interface ParsedInput {
  lines: readonly ParsedLine[];
  writtenLines: readonly ParsedLine[];
  groups: readonly CadenceBreathGroup[];
  omittedGroupCount: number;
  ceilings: BandCeilings;
  options: CadenceDepthInput;
  notes: readonly string[];
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

function normalizeInput(input: CadenceDepthTextInput): CadenceDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as CadenceDepthInput;
}

function resolveCeilings(
  options: CadenceDepthInput,
  notes: string[],
): BandCeilings {
  const supplied = [
    options.fragmentMaxWords,
    options.shortGroupMaxWords,
    options.mediumGroupMaxWords,
    options.longGroupMaxWords,
  ];
  const defaults = [
    FRAGMENT_MAX_WORDS,
    SHORT_GROUP_MAX_WORDS,
    MEDIUM_GROUP_MAX_WORDS,
    LONG_GROUP_MAX_WORDS,
  ];
  const values = supplied.map((value, i) =>
    value === undefined ? defaults[i] : value,
  );
  const usable =
    values.every(
      (value) => Number.isInteger(value) && value >= 1 && value <= 200,
    ) &&
    values[0] < values[1] &&
    values[1] < values[2] &&
    values[2] < values[3];
  if (!usable) {
    notes.push(
      `The supplied length-band ceilings (${values.join(", ")}) were set aside: ceilings must be whole numbers rising from fragment to long. The stated defaults (${defaults.join(", ")}) were read instead.`,
    );
    return {
      fragment: defaults[0],
      short: defaults[1],
      medium: defaults[2],
      long: defaults[3],
    };
  }
  return {
    fragment: values[0],
    short: values[1],
    medium: values[2],
    long: values[3],
  };
}

function bandOf(wordCount: number, ceilings: BandCeilings): CadenceLengthBand {
  if (wordCount <= ceilings.fragment) return "fragment";
  if (wordCount <= ceilings.short) return "short";
  if (wordCount <= ceilings.medium) return "medium";
  if (wordCount <= ceilings.long) return "long";
  return "extended";
}

interface WordToken {
  text: string;
  start: number;
  end: number;
  isNumber: boolean;
}

function wordTokens(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  for (const match of text.matchAll(WORD_PATTERN)) {
    const start = match.index ?? 0;
    tokens.push({
      text: match[0],
      start,
      end: start + match[0].length,
      isNumber: /^\d/.test(match[0]),
    });
  }
  return tokens;
}

function syllablesOf(tokens: readonly WordToken[]): number {
  return tokens.reduce(
    (sum, token) =>
      sum +
      (token.isNumber
        ? 1
        : token.text
            .split("-")
            .reduce((part, piece) => part + estimateSyllables(piece), 0)),
    0,
  );
}

interface Boundary {
  /** Character offset just past the closing mark. */
  end: number;
  kind: CadencePauseKind;
  mark: string;
}

/**
 * Punctuated boundaries inside one line. A boundary needs a word
 * before it on the line; leading punctuation belongs to no group.
 * Combined marks ("?!", ", —") read as one boundary whose kind is
 * the strongest mark present, with the whole run kept as written.
 */
function lineBoundaries(text: string, tokens: readonly WordToken[]): Boundary[] {
  const boundaries: Boundary[] = [];
  const strength: Record<string, number> = {
    comma: 1,
    slash: 1,
    dash: 2,
    semicolon: 2,
    colon: 2,
    period: 3,
    question: 3,
    exclamation: 3,
    ellipsis: 3,
  };
  let i = 0;
  let tokenCursor = 0;
  while (i < text.length) {
    const ch = text[i];
    let kind: CadencePauseKind | null = null;
    let end = i + 1;
    if (ch === ",") {
      // A thousands comma sits between digits and splits nothing.
      if (!(/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? ""))) {
        kind = "comma";
      }
    } else if (ch === ";") kind = "semicolon";
    else if (ch === ":") {
      // A clock or ratio colon sits between digits.
      if (!(/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? ""))) {
        kind = "colon";
      }
    } else if (ch === "?") kind = "question";
    else if (ch === "!") kind = "exclamation";
    else if (ch === "…") kind = "ellipsis";
    else if (ch === ".") {
      if (text.startsWith("...", i)) {
        kind = "ellipsis";
        end = i + 3;
      } else if (/\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? "")) {
        kind = null; // decimal point
      } else {
        while (
          tokenCursor < tokens.length &&
          tokens[tokenCursor].end <= i
        ) {
          tokenCursor++;
        }
        const before = tokenCursor > 0 ? tokens[tokenCursor - 1] : undefined;
        const word = before?.text.toLowerCase().replace(/['’]/g, "") ?? "";
        const isInitial =
          word.length === 1 && /^[A-ZÀ-ÖØ-Þ]$/.test(before?.text ?? "");
        if (!ABBREVIATIONS.has(word) && !isInitial) kind = "period";
      }
    } else if (ch === "—" || ch === "–") {
      kind = "dash";
    } else if (ch === "-" && text[i - 1] === " " && text[i + 1] === " ") {
      kind = "dash";
    } else if (ch === "/") {
      kind = "slash";
    }
    if (kind === null) {
      i++;
      continue;
    }
    // Absorb a run of neighbouring pause marks and closing quotes
    // or brackets into the same boundary: "?!", '."', ", —".
    let strongest = kind;
    let cursor = end;
    for (;;) {
      const next = text[cursor];
      if (next === "?" || next === "!" || next === ";" || next === ":") {
        const nextKind: CadencePauseKind =
          next === "?"
            ? "question"
            : next === "!"
              ? "exclamation"
              : next === ";"
                ? "semicolon"
                : "colon";
        if (strength[nextKind] > strength[strongest]) strongest = nextKind;
        cursor++;
      } else if (next === "." && text.startsWith("...", cursor)) {
        if (strength.ellipsis > strength[strongest]) strongest = "ellipsis";
        cursor += 3;
      } else if (next === "…") {
        if (strength.ellipsis > strength[strongest]) strongest = "ellipsis";
        cursor++;
      } else if (next === "—" || next === "–") {
        if (strength.dash > strength[strongest]) strongest = "dash";
        cursor++;
      } else if (
        next === '"' ||
        next === "”" ||
        next === "’" ||
        next === ")" ||
        next === "]"
      ) {
        cursor++;
      } else if (
        next === " " &&
        (text[cursor + 1] === "—" || text[cursor + 1] === "–")
      ) {
        if (strength.dash > strength[strongest]) strongest = "dash";
        cursor += 2;
      } else {
        break;
      }
    }
    const hasWordBefore = tokens.some((token) => token.end <= i);
    if (hasWordBefore) {
      boundaries.push({
        end: cursor,
        kind: strongest,
        mark: text.slice(i, cursor).trim(),
      });
    }
    i = cursor;
  }
  return boundaries;
}

function parseInput(input: CadenceDepthTextInput): ParsedInput {
  const options = normalizeInput(input);
  const notes: string[] = [];
  const ceilings = resolveCeilings(options, notes);

  const rawLines = options.lines.map((line) =>
    typeof line === "string" ? { text: line } : line,
  );
  const lines: ParsedLine[] = [];
  const groups: CadenceBreathGroup[] = [];
  let omittedGroupCount = 0;
  let inferredStanza = 0;
  let afterBlank = false;

  rawLines.forEach((raw, index) => {
    const tokens = wordTokens(raw.text);
    const written = tokens.length > 0;
    if (!written) {
      afterBlank = true;
      lines.push({
        index,
        text: raw.text,
        voice: raw.voice?.trim() ? raw.voice.trim() : null,
        section: raw.section?.trim() ? raw.section.trim() : null,
        stanzaIndex: raw.stanzaIndex ?? inferredStanza,
        written: false,
        wordCount: 0,
        syllableEstimate: 0,
      });
      return;
    }
    if (afterBlank && lines.some((line) => line.written)) inferredStanza++;
    afterBlank = false;
    const stanzaIndex = raw.stanzaIndex ?? inferredStanza;
    const voice = raw.voice?.trim() ? raw.voice.trim() : null;
    const section = raw.section?.trim() ? raw.section.trim() : null;
    lines.push({
      index,
      text: raw.text,
      voice,
      section,
      stanzaIndex,
      written: true,
      wordCount: tokens.length,
      syllableEstimate: syllablesOf(tokens),
    });

    // Split the line's tokens at its punctuated boundaries.
    const boundaries = lineBoundaries(raw.text, tokens);
    const segments: { tokens: WordToken[]; boundary: Boundary | null }[] = [];
    let current: WordToken[] = [];
    let boundaryIndex = 0;
    for (const token of tokens) {
      while (
        boundaryIndex < boundaries.length &&
        boundaries[boundaryIndex].end <= token.start
      ) {
        if (current.length > 0) {
          segments.push({ tokens: current, boundary: boundaries[boundaryIndex] });
          current = [];
        }
        boundaryIndex++;
      }
      current.push(token);
    }
    // A boundary after the final word closes the final segment.
    const trailing =
      boundaryIndex < boundaries.length ? boundaries[boundaryIndex] : null;
    if (current.length > 0) segments.push({ tokens: current, boundary: trailing });

    segments.forEach((segment, segmentIndex) => {
      const isLineFinal = segmentIndex === segments.length - 1;
      if (groups.length >= MAX_CADENCE_GROUPS) {
        omittedGroupCount++;
        return;
      }
      const first = segment.tokens[0];
      const last = segment.tokens[segment.tokens.length - 1];
      groups.push({
        index: groups.length,
        text: raw.text.slice(first.start, last.end),
        lineIndex: index,
        stanzaIndex,
        voice,
        section,
        wordCount: segment.tokens.length,
        syllableEstimate: syllablesOf(segment.tokens),
        charCount: last.end - first.start,
        openingWord: first.text.toLowerCase(),
        closingWord: last.text.toLowerCase(),
        lengthBand: bandOf(segment.tokens.length, ceilings),
        boundaryKind: segment.boundary
          ? segment.boundary.kind
          : isLineFinal
            ? "line-break"
            : "piece-end",
        boundaryMark: segment.boundary ? segment.boundary.mark : "",
        pauseWeightAfter: 0, // resolved below, once neighbours are known
        lineBreakAfter: isLineFinal,
        stanzaBreakAfter: false,
      });
    });
  });

  // Resolve line/stanza break facts and pause weights now that the
  // following group (and any blank lines between) are known.
  const writtenLines = lines.filter((line) => line.written);
  groups.forEach((group, i) => {
    const next = groups[i + 1];
    const stanzaBreakAfter =
      next !== undefined && next.stanzaIndex !== group.stanzaIndex;
    group.stanzaBreakAfter = stanzaBreakAfter;
    if (next === undefined) {
      // The final group: keep its terminal mark when it has one;
      // an unmarked ending is the piece end itself.
      if (group.boundaryKind === "line-break") group.boundaryKind = "piece-end";
      group.pauseWeightAfter = CADENCE_PAUSE_WEIGHTS[group.boundaryKind];
      return;
    }
    if (group.boundaryKind === "line-break" && stanzaBreakAfter) {
      group.boundaryKind = "stanza-break";
    }
    group.pauseWeightAfter = Math.max(
      CADENCE_PAUSE_WEIGHTS[group.boundaryKind],
      stanzaBreakAfter ? CADENCE_PAUSE_WEIGHTS["stanza-break"] : 0,
      group.lineBreakAfter ? CADENCE_PAUSE_WEIGHTS["line-break"] : 0,
    );
  });

  if (omittedGroupCount > 0) {
    notes.push(
      `${omittedGroupCount} breath ${plural(omittedGroupCount, "group")} past the first ${MAX_CADENCE_GROUPS} were counted here and left out of the readings, so every figure describes the groups read.`,
    );
  }

  return { lines, writtenLines, groups, omittedGroupCount, ceilings, options, notes };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface CadenceLengthStats {
  count: number;
  total: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  standardDeviation: number | null;
  /** Standard deviation over the mean; spread relative to size. */
  coefficientOfVariation: number | null;
}

function lengthStats(values: readonly number[]): CadenceLengthStats {
  if (values.length === 0) {
    return {
      count: 0,
      total: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
      standardDeviation: null,
      coefficientOfVariation: null,
    };
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  const mean = total / values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length;
  const standardDeviation = Math.sqrt(variance);
  return {
    count: values.length,
    total,
    mean: round4(mean),
    median: round4(median),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    standardDeviation: round4(standardDeviation),
    coefficientOfVariation: mean > 0 ? round4(standardDeviation / mean) : null,
  };
}

function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/* ------------------------------------------------------------------ */
/* 1. Breath groups                                                    */
/* ------------------------------------------------------------------ */

export interface CadenceBandCount {
  band: CadenceLengthBand;
  groupCount: number;
  /** Share of all breath groups, 0–1. */
  share: number;
  wordCount: number;
}

export interface BreathGroupResult {
  writtenLineCount: number;
  stanzaCount: number;
  groupCount: number;
  omittedGroupCount: number;
  wordCount: number;
  /** Spelling estimate across all groups read. */
  syllableEstimate: number;
  groups: readonly CadenceBreathGroup[];
  /** Group lengths in words, in order. */
  wordLengths: readonly number[];
  /** Group lengths in estimated syllables, in order. */
  syllableLengths: readonly number[];
  wordLengthStats: CadenceLengthStats;
  syllableLengthStats: CadenceLengthStats;
  bands: readonly CadenceBandCount[];
  /** Ceilings the bands were read at, as resolved. */
  bandCeilings: BandCeilings;
  groupsPerWrittenLine: number | null;
  singleWordGroupCount: number;
  /** Indexes of groups at the longest word length. */
  longestGroupIndexes: readonly number[];
  /** Indexes of groups at the shortest word length. */
  shortestGroupIndexes: readonly number[];
  notes: readonly string[];
}

function breathGroupResult(parsed: ParsedInput): BreathGroupResult {
  const { groups, writtenLines } = parsed;
  const wordLengths = groups.map((group) => group.wordCount);
  const syllableLengths = groups.map((group) => group.syllableEstimate);
  const bands = CADENCE_LENGTH_BANDS.map((band) => {
    const inBand = groups.filter((group) => group.lengthBand === band);
    return {
      band,
      groupCount: inBand.length,
      share: groups.length > 0 ? round4(inBand.length / groups.length) : 0,
      wordCount: inBand.reduce((sum, group) => sum + group.wordCount, 0),
    };
  });
  const maxWords = wordLengths.length > 0 ? Math.max(...wordLengths) : null;
  const minWords = wordLengths.length > 0 ? Math.min(...wordLengths) : null;
  const notes: string[] = [...parsed.notes];
  if (groups.length === 0) {
    notes.push(
      "No written lines yet, so there are no breath groups to read. Groups appear as soon as a line holds a word.",
    );
  } else {
    notes.push(
      "A breath group is a punctuation-and-line-break unit, not a measured breath: a performer may breathe inside a long group or carry across a comma. Syllable lengths are spelling estimates.",
    );
  }
  return {
    writtenLineCount: writtenLines.length,
    stanzaCount: new Set(writtenLines.map((line) => line.stanzaIndex)).size,
    groupCount: groups.length,
    omittedGroupCount: parsed.omittedGroupCount,
    wordCount: wordLengths.reduce((sum, value) => sum + value, 0),
    syllableEstimate: syllableLengths.reduce((sum, value) => sum + value, 0),
    groups,
    wordLengths,
    syllableLengths,
    wordLengthStats: lengthStats(wordLengths),
    syllableLengthStats: lengthStats(syllableLengths),
    bands,
    bandCeilings: parsed.ceilings,
    groupsPerWrittenLine:
      writtenLines.length > 0
        ? round4(groups.length / writtenLines.length)
        : null,
    singleWordGroupCount: groups.filter((group) => group.wordCount === 1)
      .length,
    longestGroupIndexes:
      maxWords === null
        ? []
        : groups.filter((g) => g.wordCount === maxWords).map((g) => g.index),
    shortestGroupIndexes:
      minWords === null
        ? []
        : groups.filter((g) => g.wordCount === minWords).map((g) => g.index),
    notes,
  };
}

export function analyzeBreathGroups(
  input: CadenceDepthTextInput,
): BreathGroupResult {
  return breathGroupResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 2. Length contour                                                   */
/* ------------------------------------------------------------------ */

export type CadenceStepDirection = "rising" | "falling" | "level";
export type CadenceStepMagnitude = "level" | "small" | "marked" | "wide";

export interface CadenceContourStep {
  /** Index of the unit the step leaves. */
  fromIndex: number;
  toIndex: number;
  fromWords: number;
  toWords: number;
  /** toWords − fromWords. */
  delta: number;
  /** toWords / fromWords. */
  ratio: number;
  direction: CadenceStepDirection;
  /** By absolute delta: 0 level, 1–2 small, 3–5 marked, 6+ wide. */
  magnitude: CadenceStepMagnitude;
}

export type CadenceRunKind =
  | "lengthening"
  | "shortening"
  | "level"
  | "alternating";

export interface CadenceContourRun {
  kind: CadenceRunKind;
  /** First unit index of the run. */
  startIndex: number;
  /** Last unit index of the run, inclusive. */
  endIndex: number;
  unitCount: number;
  /** Word lengths across the run, in order. */
  lengths: readonly number[];
}

export type CadenceThirdsShape =
  | "rising"
  | "falling"
  | "arched"
  | "valleyed"
  | "level"
  | "mixed"
  | "too-few-units";

export interface CadenceThirdsReading {
  /** Mean word length of each third; null when a third is empty. */
  means: readonly (number | null)[];
  unitCounts: readonly number[];
  shape: CadenceThirdsShape;
}

export interface CadenceContourReading {
  unitKind: "breath-group" | "written-line";
  lengths: readonly number[];
  steps: readonly CadenceContourStep[];
  risingStepCount: number;
  fallingStepCount: number;
  levelStepCount: number;
  /** Step directions as symbols, e.g. "↑ ↓ → ↑". Empty under 2 units. */
  signature: string;
  /** Step directions as letters: U rising, D falling, L level. */
  letterSignature: string;
  runs: readonly CadenceContourRun[];
  /** Strict local maxima: longer than both neighbours. */
  peakIndexes: readonly number[];
  /** Strict local minima: shorter than both neighbours. */
  valleyIndexes: readonly number[];
  thirds: CadenceThirdsReading;
  firstLength: number | null;
  lastLength: number | null;
  /** lastLength − firstLength; null under 2 units. */
  netChange: number | null;
  largestRise: CadenceContourStep | null;
  largestFall: CadenceContourStep | null;
}

export interface LengthContourResult {
  groups: CadenceContourReading;
  lines: CadenceContourReading;
  notes: readonly string[];
}

function magnitudeOf(delta: number): CadenceStepMagnitude {
  const size = Math.abs(delta);
  if (size === 0) return "level";
  if (size <= 2) return "small";
  if (size <= 5) return "marked";
  return "wide";
}

function contourRuns(
  lengths: readonly number[],
  steps: readonly CadenceContourStep[],
): CadenceContourRun[] {
  const runs: CadenceContourRun[] = [];
  const push = (kind: CadenceRunKind, start: number, end: number) => {
    runs.push({
      kind,
      startIndex: start,
      endIndex: end,
      unitCount: end - start + 1,
      lengths: lengths.slice(start, end + 1),
    });
  };
  // Lengthening / shortening / level: maximal runs of one direction.
  // Rising and falling runs need two steps (three units); a level
  // run needs three equal units. A single step is a step, not a run.
  let runStart = 0;
  for (let i = 1; i <= steps.length; i++) {
    const continues =
      i < steps.length && steps[i].direction === steps[runStart].direction;
    if (!continues) {
      const direction = steps[runStart]?.direction;
      const stepCount = i - runStart;
      if (direction === "rising" && stepCount >= 2) {
        push("lengthening", runStart, i);
      } else if (direction === "falling" && stepCount >= 2) {
        push("shortening", runStart, i);
      } else if (direction === "level" && stepCount >= 2) {
        push("level", runStart, i);
      }
      runStart = i;
    }
  }
  // Alternating: maximal stretches where every step flips direction
  // and no step is level; three steps (four units) or more.
  let altStart = 0;
  for (let i = 1; i <= steps.length; i++) {
    const flips =
      i < steps.length &&
      steps[i].direction !== "level" &&
      steps[i - 1].direction !== "level" &&
      steps[i].direction !== steps[i - 1].direction;
    if (!flips) {
      if (i - altStart >= 3) push("alternating", altStart, i);
      altStart = i;
    }
  }
  return runs.sort(
    (a, b) => a.startIndex - b.startIndex || a.endIndex - b.endIndex,
  );
}

function thirdsReading(lengths: readonly number[]): CadenceThirdsReading {
  if (lengths.length < 3) {
    return {
      means: [null, null, null],
      unitCounts: [0, 0, 0],
      shape: "too-few-units",
    };
  }
  const bounds = [
    Math.floor(lengths.length / 3),
    Math.floor((2 * lengths.length) / 3),
  ];
  const slices = [
    lengths.slice(0, bounds[0]),
    lengths.slice(bounds[0], bounds[1]),
    lengths.slice(bounds[1]),
  ];
  const means = slices.map((slice) =>
    slice.length > 0
      ? round4(slice.reduce((sum, v) => sum + v, 0) / slice.length)
      : null,
  );
  const [a, b, c] = means as [number, number, number];
  const spread = Math.max(a, b, c) - Math.min(a, b, c);
  let shape: CadenceThirdsShape;
  if (spread <= 0.5) shape = "level";
  else if (a < b && b < c) shape = "rising";
  else if (a > b && b > c) shape = "falling";
  else if (b > a && b > c) shape = "arched";
  else if (b < a && b < c) shape = "valleyed";
  else shape = "mixed";
  return { means, unitCounts: slices.map((slice) => slice.length), shape };
}

function contourReading(
  unitKind: CadenceContourReading["unitKind"],
  lengths: readonly number[],
): CadenceContourReading {
  const steps: CadenceContourStep[] = [];
  for (let i = 0; i + 1 < lengths.length; i++) {
    const delta = lengths[i + 1] - lengths[i];
    steps.push({
      fromIndex: i,
      toIndex: i + 1,
      fromWords: lengths[i],
      toWords: lengths[i + 1],
      delta,
      ratio: round4(lengths[i + 1] / lengths[i]),
      direction: delta > 0 ? "rising" : delta < 0 ? "falling" : "level",
      magnitude: magnitudeOf(delta),
    });
  }
  const symbol = (step: CadenceContourStep) =>
    step.direction === "rising" ? "↑" : step.direction === "falling" ? "↓" : "→";
  const letter = (step: CadenceContourStep) =>
    step.direction === "rising" ? "U" : step.direction === "falling" ? "D" : "L";
  const peakIndexes: number[] = [];
  const valleyIndexes: number[] = [];
  for (let i = 1; i + 1 < lengths.length; i++) {
    if (lengths[i] > lengths[i - 1] && lengths[i] > lengths[i + 1]) {
      peakIndexes.push(i);
    }
    if (lengths[i] < lengths[i - 1] && lengths[i] < lengths[i + 1]) {
      valleyIndexes.push(i);
    }
  }
  const rises = steps.filter((step) => step.delta > 0);
  const falls = steps.filter((step) => step.delta < 0);
  return {
    unitKind,
    lengths,
    steps,
    risingStepCount: rises.length,
    fallingStepCount: falls.length,
    levelStepCount: steps.filter((step) => step.delta === 0).length,
    signature: steps.map(symbol).join(" "),
    letterSignature: steps.map(letter).join(""),
    runs: contourRuns(lengths, steps),
    peakIndexes,
    valleyIndexes,
    thirds: thirdsReading(lengths),
    firstLength: lengths.length > 0 ? lengths[0] : null,
    lastLength: lengths.length > 0 ? lengths[lengths.length - 1] : null,
    netChange:
      lengths.length >= 2 ? lengths[lengths.length - 1] - lengths[0] : null,
    largestRise:
      rises.length > 0
        ? rises.reduce((best, step) => (step.delta > best.delta ? step : best))
        : null,
    largestFall:
      falls.length > 0
        ? falls.reduce((best, step) => (step.delta < best.delta ? step : best))
        : null,
  };
}

function lengthContourResult(parsed: ParsedInput): LengthContourResult {
  const notes: string[] = [...parsed.notes];
  if (parsed.groups.length < 2) {
    notes.push(
      "A contour needs at least two breath groups; with fewer, the step and run readings stay empty rather than describing a shape that is not there.",
    );
  }
  notes.push(
    "Lengthening and shortening describe unit lengths only, never loudness, speed, or feeling, which the page does not record.",
  );
  return {
    groups: contourReading(
      "breath-group",
      parsed.groups.map((group) => group.wordCount),
    ),
    lines: contourReading(
      "written-line",
      parsed.writtenLines.map((line) => line.wordCount),
    ),
    notes,
  };
}

export function analyzeLengthContour(
  input: CadenceDepthTextInput,
): LengthContourResult {
  return lengthContourResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 3. Pause architecture                                               */
/* ------------------------------------------------------------------ */

export interface CadencePauseCount {
  kind: CadencePauseKind;
  count: number;
  /** Share of all group endings, 0–1. */
  share: number;
  weight: number;
}

export interface CadencePauseStretch {
  /** First group index of the stretch. */
  startGroupIndex: number;
  /** Last group index of the stretch, inclusive. */
  endGroupIndex: number;
  groupCount: number;
  wordCount: number;
  syllableEstimate: number;
}

export interface PauseArchitectureResult {
  groupCount: number;
  wordCount: number;
  /** Every group ending, by kind, in catalog order. */
  counts: readonly CadencePauseCount[];
  /** Pause kinds present, in catalog order. */
  kindsPresent: readonly CadencePauseKind[];
  /** Sum of relative pause weights after all groups. */
  totalPauseWeight: number;
  meanPauseWeight: number | null;
  /** Marked pauses (weight above 0) per 100 words. */
  pausesPer100Words: number | null;
  /** Pause weight per 100 words. */
  pauseWeightPer100Words: number | null;
  lightPauseCount: number;
  mediumPauseCount: number;
  strongPauseCount: number;
  stanzaBreakCount: number;
  /** Group endings carrying punctuation, wherever they fall. */
  punctuatedEndingCount: number;
  /** Punctuated endings inside a line, before its final group. */
  internalPunctuatedCount: number;
  /** Weights after each group, in order. */
  weightSequence: readonly number[];
  /** Boundary kinds after each group, in order. */
  kindSequence: readonly CadencePauseKind[];
  /**
   * Longest run of groups with no strong pause (weight 3+) between
   * them; the closing strong pause ends the stretch, it is not
   * inside it. Null when there are no groups.
   */
  longestStretchWithoutStrongPause: CadencePauseStretch | null;
  /**
   * Longest run of groups with no punctuated pause between them;
   * line breaks do not break this stretch, punctuation does.
   */
  longestStretchWithoutPunctuatedPause: CadencePauseStretch | null;
  notes: readonly string[];
}

const PUNCTUATED_KINDS: ReadonlySet<CadencePauseKind> = new Set([
  "comma",
  "semicolon",
  "colon",
  "period",
  "question",
  "exclamation",
  "ellipsis",
  "dash",
  "slash",
]);

function longestStretch(
  groups: readonly CadenceBreathGroup[],
  breaksAfter: (group: CadenceBreathGroup) => boolean,
): CadencePauseStretch | null {
  if (groups.length === 0) return null;
  let best: CadencePauseStretch | null = null;
  let start = 0;
  const close = (end: number) => {
    const slice = groups.slice(start, end + 1);
    const stretch: CadencePauseStretch = {
      startGroupIndex: groups[start].index,
      endGroupIndex: groups[end].index,
      groupCount: slice.length,
      wordCount: slice.reduce((sum, g) => sum + g.wordCount, 0),
      syllableEstimate: slice.reduce((sum, g) => sum + g.syllableEstimate, 0),
    };
    if (best === null || stretch.wordCount > best.wordCount) best = stretch;
  };
  groups.forEach((group, i) => {
    if (breaksAfter(group) || i === groups.length - 1) {
      close(i);
      start = i + 1;
    }
  });
  return best;
}

function pauseArchitectureResult(
  parsed: ParsedInput,
): PauseArchitectureResult {
  const { groups } = parsed;
  const wordCount = groups.reduce((sum, g) => sum + g.wordCount, 0);
  const counts = CADENCE_PAUSE_KINDS.map((kind) => {
    const count = groups.filter((g) => g.boundaryKind === kind).length;
    return {
      kind,
      count,
      share: groups.length > 0 ? round4(count / groups.length) : 0,
      weight: CADENCE_PAUSE_WEIGHTS[kind],
    };
  });
  const totalPauseWeight = groups.reduce(
    (sum, g) => sum + g.pauseWeightAfter,
    0,
  );
  const marked = groups.filter((g) => g.pauseWeightAfter > 0);
  const notes: string[] = [...parsed.notes];
  notes.push(
    "Pause weights are a stated relative convention for comparing marked pauses with each other, not measured seconds; the counts by kind stand beside every weighted figure.",
  );
  if (groups.length > 0 && marked.length === 0) {
    notes.push(
      "No marked pauses: the piece runs as one unmarked sweep on the page, which is a shape some traditions build on. Pauses carried by performance alone leave no mark here.",
    );
  }
  return {
    groupCount: groups.length,
    wordCount,
    counts,
    kindsPresent: counts.filter((c) => c.count > 0).map((c) => c.kind),
    totalPauseWeight,
    meanPauseWeight:
      groups.length > 0 ? round4(totalPauseWeight / groups.length) : null,
    pausesPer100Words:
      wordCount > 0 ? round4((marked.length / wordCount) * 100) : null,
    pauseWeightPer100Words:
      wordCount > 0 ? round4((totalPauseWeight / wordCount) * 100) : null,
    lightPauseCount: groups.filter((g) => g.pauseWeightAfter === 1).length,
    mediumPauseCount: groups.filter((g) => g.pauseWeightAfter === 2).length,
    strongPauseCount: groups.filter((g) => g.pauseWeightAfter >= 3).length,
    stanzaBreakCount: groups.filter((g) => g.stanzaBreakAfter).length,
    punctuatedEndingCount: groups.filter((g) =>
      PUNCTUATED_KINDS.has(g.boundaryKind),
    ).length,
    internalPunctuatedCount: groups.filter(
      (g) => PUNCTUATED_KINDS.has(g.boundaryKind) && !g.lineBreakAfter,
    ).length,
    weightSequence: groups.map((g) => g.pauseWeightAfter),
    kindSequence: groups.map((g) => g.boundaryKind),
    longestStretchWithoutStrongPause: longestStretch(
      groups,
      (g) => g.pauseWeightAfter >= 3,
    ),
    longestStretchWithoutPunctuatedPause: longestStretch(groups, (g) =>
      PUNCTUATED_KINDS.has(g.boundaryKind),
    ),
    notes,
  };
}

export function analyzePauseArchitecture(
  input: CadenceDepthTextInput,
): PauseArchitectureResult {
  return pauseArchitectureResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 4. Openings and closes                                              */
/* ------------------------------------------------------------------ */

export type CadenceCloseShape =
  | "short-close"
  | "level-close"
  | "long-close"
  | "single-group"
  | "no-groups";

export type CadenceOpeningShape =
  | "short-opening"
  | "level-opening"
  | "long-opening"
  | "single-group"
  | "no-groups";

export type CadenceScopeKind = "piece" | "stanza" | "section" | "voice";

export interface CadenceScopeReading {
  scopeKind: CadenceScopeKind;
  /** Stanza index, section or voice label; null for the piece and
   * for the unlabelled section/voice bucket. */
  label: string | number | null;
  groupCount: number;
  wordCount: number;
  openingGroupIndex: number | null;
  openingWords: number | null;
  openingWord: string | null;
  /** Opening length over the median of the groups after it. */
  openingRatio: number | null;
  openingShape: CadenceOpeningShape;
  closingGroupIndex: number | null;
  closingWords: number | null;
  closingWord: string | null;
  /** Estimated syllables of the closing word. */
  closingWordSyllableEstimate: number | null;
  /** Closing length over the median of the groups before it. */
  closingRatio: number | null;
  closeShape: CadenceCloseShape;
  /** Mark the close lands on; "piece-end" when unmarked. */
  terminalKind: CadencePauseKind | null;
  terminalMark: string;
}

export interface CadenceClosingWordReturn {
  word: string;
  /** Scope labels whose close lands on this word, in reading order. */
  scopes: readonly string[];
  count: number;
}

export interface OpeningsAndClosesResult {
  piece: CadenceScopeReading;
  stanzas: readonly CadenceScopeReading[];
  sections: readonly CadenceScopeReading[];
  voices: readonly CadenceScopeReading[];
  /** Closing words shared by two or more stanza/section/voice closes. */
  closingWordReturns: readonly CadenceClosingWordReturn[];
  shortCloseCount: number;
  levelCloseCount: number;
  longCloseCount: number;
  notes: readonly string[];
}

function scopeReading(
  scopeKind: CadenceScopeKind,
  label: string | number | null,
  groups: readonly CadenceBreathGroup[],
): CadenceScopeReading {
  const base: CadenceScopeReading = {
    scopeKind,
    label,
    groupCount: groups.length,
    wordCount: groups.reduce((sum, g) => sum + g.wordCount, 0),
    openingGroupIndex: null,
    openingWords: null,
    openingWord: null,
    openingRatio: null,
    openingShape: groups.length === 0 ? "no-groups" : "single-group",
    closingGroupIndex: null,
    closingWords: null,
    closingWord: null,
    closingWordSyllableEstimate: null,
    closingRatio: null,
    closeShape: groups.length === 0 ? "no-groups" : "single-group",
    terminalKind: null,
    terminalMark: "",
  };
  if (groups.length === 0) return base;
  const opening = groups[0];
  const closing = groups[groups.length - 1];
  base.openingGroupIndex = opening.index;
  base.openingWords = opening.wordCount;
  base.openingWord = opening.openingWord;
  base.closingGroupIndex = closing.index;
  base.closingWords = closing.wordCount;
  base.closingWord = closing.closingWord;
  base.closingWordSyllableEstimate = /^\d/.test(closing.closingWord)
    ? 1
    : closing.closingWord
        .split("-")
        .reduce((sum, piece) => sum + estimateSyllables(piece), 0);
  base.terminalKind = closing.boundaryKind;
  base.terminalMark = closing.boundaryMark;
  if (groups.length >= 2) {
    const afterMedian = medianOf(groups.slice(1).map((g) => g.wordCount));
    if (afterMedian !== null && afterMedian > 0) {
      base.openingRatio = round4(opening.wordCount / afterMedian);
      base.openingShape =
        base.openingRatio <= SHORT_CLOSE_MAX_RATIO
          ? "short-opening"
          : base.openingRatio >= LONG_CLOSE_MIN_RATIO
            ? "long-opening"
            : "level-opening";
    }
    const beforeMedian = medianOf(
      groups.slice(0, -1).map((g) => g.wordCount),
    );
    if (beforeMedian !== null && beforeMedian > 0) {
      base.closingRatio = round4(closing.wordCount / beforeMedian);
      base.closeShape =
        base.closingRatio <= SHORT_CLOSE_MAX_RATIO
          ? "short-close"
          : base.closingRatio >= LONG_CLOSE_MIN_RATIO
            ? "long-close"
            : "level-close";
    }
  }
  return base;
}

function groupByLabel<T extends string | number>(
  groups: readonly CadenceBreathGroup[],
  labelOf: (group: CadenceBreathGroup) => T | null,
): { label: T | null; groups: CadenceBreathGroup[] }[] {
  const buckets: { label: T | null; groups: CadenceBreathGroup[] }[] = [];
  for (const group of groups) {
    const label = labelOf(group);
    const bucket = buckets.find((entry) => entry.label === label);
    if (bucket) bucket.groups.push(group);
    else buckets.push({ label, groups: [group] });
  }
  return buckets;
}

function openingsAndClosesResult(
  parsed: ParsedInput,
): OpeningsAndClosesResult {
  const { groups } = parsed;
  const piece = scopeReading("piece", null, groups);
  const stanzas = groupByLabel(groups, (g) => g.stanzaIndex).map((bucket) =>
    scopeReading("stanza", bucket.label, bucket.groups),
  );
  const sections = groupByLabel(groups, (g) => g.section).map((bucket) =>
    scopeReading("section", bucket.label, bucket.groups),
  );
  const voices = groupByLabel(groups, (g) => g.voice).map((bucket) =>
    scopeReading("voice", bucket.label, bucket.groups),
  );

  const scopeName = (reading: CadenceScopeReading): string =>
    reading.scopeKind === "stanza"
      ? `stanza ${Number(reading.label) + 1}`
      : reading.label === null
        ? `unlabelled ${reading.scopeKind}`
        : `${reading.scopeKind} "${reading.label}"`;
  const byClosingWord = new Map<string, string[]>();
  for (const reading of [...stanzas, ...sections, ...voices]) {
    // A single unlabelled bucket covering the whole piece restates
    // the piece close; it is not a return across scopes.
    if (
      (reading.scopeKind === "section" || reading.scopeKind === "voice") &&
      reading.label === null &&
      reading.groupCount === groups.length
    ) {
      continue;
    }
    if (reading.closingWord === null) continue;
    const scopes = byClosingWord.get(reading.closingWord) ?? [];
    scopes.push(scopeName(reading));
    byClosingWord.set(reading.closingWord, scopes);
  }
  const closingWordReturns = [...byClosingWord.entries()]
    .filter(([, scopes]) => scopes.length >= 2)
    .map(([word, scopes]) => ({ word, scopes, count: scopes.length }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

  const allScopes = [piece, ...stanzas, ...sections, ...voices];
  const notes: string[] = [...parsed.notes];
  notes.push(
    `A close reads as short at or under ${SHORT_CLOSE_MAX_RATIO} of the median length of the groups before it in that scope, long at or over ${LONG_CLOSE_MIN_RATIO} of that median, and level between; openings are read the same way against the groups after them. Short and long landings are shapes with traditions behind both, not verdicts.`,
  );
  if (sections.length > 1 || voices.length > 1) {
    notes.push(
      "A section or voice close reads the last group carrying that label, even when the label returns later; unlabelled groups form their own bucket and are never assigned a guessed label.",
    );
  }
  return {
    piece,
    stanzas,
    sections,
    voices,
    closingWordReturns,
    shortCloseCount: allScopes.filter((s) => s.closeShape === "short-close")
      .length,
    levelCloseCount: allScopes.filter((s) => s.closeShape === "level-close")
      .length,
    longCloseCount: allScopes.filter((s) => s.closeShape === "long-close")
      .length,
    notes,
  };
}

export function analyzeOpeningsAndCloses(
  input: CadenceDepthTextInput,
): OpeningsAndClosesResult {
  return openingsAndClosesResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 5. Length periodicity                                               */
/* ------------------------------------------------------------------ */

export interface CadenceLengthPattern {
  /** Group word lengths in sequence, e.g. [5, 7, 5]. */
  lengths: readonly number[];
  /** Non-overlapping occurrences, counted left to right. */
  occurrenceCount: number;
  /** Group index of each non-overlapping occurrence. */
  startIndexes: readonly number[];
}

export interface CadencePeriodReading {
  /** Smallest exact cycle length in groups; null when none repeats. */
  period: number | null;
  /** The cycle's lengths when a period exists. */
  cycle: readonly number[];
  /** Whole and partial cycles the sequence runs, e.g. 2.5. */
  cyclesRun: number | null;
}

export interface LengthPeriodicityResult {
  groupCount: number;
  wordLengths: readonly number[];
  syllableLengths: readonly number[];
  wordPeriod: CadencePeriodReading;
  syllablePeriod: CadencePeriodReading;
  /** Recurring patterns of 2–4 group lengths, most occurrences first. */
  recurringPatterns: readonly CadenceLengthPattern[];
  /** Distinct recurring patterns before the listing cap. */
  recurringPatternCount: number;
  /** Most common group word length; ties read as the shortest. */
  modalLength: number | null;
  modalLengthCount: number;
  /** Share of groups at the modal length, 0–1. */
  modalShare: number | null;
  /** Every length tied at the highest count, ascending. */
  modalLengths: readonly number[];
  wordLengthStats: CadenceLengthStats;
  /** Runs of three or more equal-length groups (equal members). */
  equalMemberRuns: readonly CadenceContourRun[];
  notes: readonly string[];
}

function periodOf(lengths: readonly number[]): CadencePeriodReading {
  // Smallest exact cycle via the prefix function: the minimal
  // period is n minus the longest border, read only when at least
  // two cycles run, so a single pass is never called a cycle.
  const n = lengths.length;
  if (n < 2) return { period: null, cycle: [], cyclesRun: null };
  const border = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    let j = border[i - 1];
    while (j > 0 && lengths[i] !== lengths[j]) j = border[j - 1];
    if (lengths[i] === lengths[j]) j++;
    border[i] = j;
  }
  const period = n - border[n - 1];
  if (period * 2 > n) return { period: null, cycle: [], cyclesRun: null };
  return {
    period,
    cycle: lengths.slice(0, period),
    cyclesRun: round4(n / period),
  };
}

function recurringPatterns(
  lengths: readonly number[],
): CadenceLengthPattern[] {
  const patterns: CadenceLengthPattern[] = [];
  for (let size = 2; size <= 4; size++) {
    const startsByKey = new Map<string, number[]>();
    for (let i = 0; i + size <= lengths.length; i++) {
      const key = lengths.slice(i, i + size).join(",");
      const starts = startsByKey.get(key) ?? [];
      starts.push(i);
      startsByKey.set(key, starts);
    }
    for (const [key, starts] of startsByKey) {
      // Count non-overlapping occurrences left to right, so a run
      // of equal lengths does not inflate its own pattern count.
      const taken: number[] = [];
      let nextFree = 0;
      for (const start of starts) {
        if (start >= nextFree) {
          taken.push(start);
          nextFree = start + size;
        }
      }
      if (taken.length >= 2) {
        patterns.push({
          lengths: key.split(",").map(Number),
          occurrenceCount: taken.length,
          startIndexes: taken,
        });
      }
    }
  }
  return patterns.sort(
    (a, b) =>
      b.occurrenceCount - a.occurrenceCount ||
      a.startIndexes[0] - b.startIndexes[0] ||
      a.lengths.length - b.lengths.length,
  );
}

function lengthPeriodicityResult(
  parsed: ParsedInput,
): LengthPeriodicityResult {
  const wordLengths = parsed.groups.map((g) => g.wordCount);
  const syllableLengths = parsed.groups.map((g) => g.syllableEstimate);
  const patterns = recurringPatterns(wordLengths);
  const countByLength = new Map<number, number>();
  for (const length of wordLengths) {
    countByLength.set(length, (countByLength.get(length) ?? 0) + 1);
  }
  const modalCount =
    countByLength.size > 0 ? Math.max(...countByLength.values()) : 0;
  const modalLengths = [...countByLength.entries()]
    .filter(([, count]) => count === modalCount)
    .map(([length]) => length)
    .sort((a, b) => a - b);
  const notes: string[] = [...parsed.notes];
  notes.push(
    "An exact period is a strict test: a near-cycle with one member varied reads as no exact period, and the recurring-pattern list is where that shape shows instead. Pattern occurrences are counted non-overlapping, left to right.",
  );
  if (patterns.length > MAX_LENGTH_PATTERNS_LISTED) {
    notes.push(
      `${patterns.length} recurring length patterns were found; the first ${MAX_LENGTH_PATTERNS_LISTED} by occurrence count, then first appearance, are listed and the count stays exact.`,
    );
  }
  return {
    groupCount: parsed.groups.length,
    wordLengths,
    syllableLengths,
    wordPeriod: periodOf(wordLengths),
    syllablePeriod: periodOf(syllableLengths),
    recurringPatterns: patterns.slice(0, MAX_LENGTH_PATTERNS_LISTED),
    recurringPatternCount: patterns.length,
    modalLength: modalLengths.length > 0 ? modalLengths[0] : null,
    modalLengthCount: modalCount,
    modalShare:
      wordLengths.length > 0
        ? round4(modalCount / wordLengths.length)
        : null,
    modalLengths,
    wordLengthStats: lengthStats(wordLengths),
    equalMemberRuns: contourRuns(
      wordLengths,
      contourReading("breath-group", wordLengths).steps,
    ).filter((run) => run.kind === "level"),
    notes,
  };
}

export function analyzeLengthPeriodicity(
  input: CadenceDepthTextInput,
): LengthPeriodicityResult {
  return lengthPeriodicityResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 6. Group comparison (voice / section / stanza)                      */
/* ------------------------------------------------------------------ */

export interface CadenceGroupProfile {
  scopeKind: Exclude<CadenceScopeKind, "piece">;
  /** Label as written; null for the unlabelled bucket. */
  label: string | number | null;
  lineCount: number;
  groupCount: number;
  wordCount: number;
  syllableEstimate: number;
  meanGroupWords: number | null;
  medianGroupWords: number | null;
  meanGroupSyllables: number | null;
  meanPauseWeight: number | null;
  /** Share of group endings with a strong pause (weight 3+), 0–1. */
  strongPauseShare: number | null;
  pausesPer100Words: number | null;
  bandCounts: readonly CadenceBandCount[];
  closeShape: CadenceCloseShape;
  terminalKind: CadencePauseKind | null;
}

export interface CadenceGroupComparisonResult {
  voices: readonly CadenceGroupProfile[];
  sections: readonly CadenceGroupProfile[];
  stanzas: readonly CadenceGroupProfile[];
  notes: readonly string[];
}

function groupProfile(
  scopeKind: CadenceGroupProfile["scopeKind"],
  label: string | number | null,
  groups: readonly CadenceBreathGroup[],
): CadenceGroupProfile {
  const wordCount = groups.reduce((sum, g) => sum + g.wordCount, 0);
  const syllableEstimate = groups.reduce(
    (sum, g) => sum + g.syllableEstimate,
    0,
  );
  const lineIndexes = new Set(groups.map((g) => g.lineIndex));
  const close = scopeReading(scopeKind, label, groups);
  return {
    scopeKind,
    label,
    lineCount: lineIndexes.size,
    groupCount: groups.length,
    wordCount,
    syllableEstimate,
    meanGroupWords:
      groups.length > 0 ? round4(wordCount / groups.length) : null,
    medianGroupWords: medianOf(groups.map((g) => g.wordCount)),
    meanGroupSyllables:
      groups.length > 0 ? round4(syllableEstimate / groups.length) : null,
    meanPauseWeight:
      groups.length > 0
        ? round4(
            groups.reduce((sum, g) => sum + g.pauseWeightAfter, 0) /
              groups.length,
          )
        : null,
    strongPauseShare:
      groups.length > 0
        ? round4(
            groups.filter((g) => g.pauseWeightAfter >= 3).length /
              groups.length,
          )
        : null,
    pausesPer100Words:
      wordCount > 0
        ? round4(
            (groups.filter((g) => g.pauseWeightAfter > 0).length / wordCount) *
              100,
          )
        : null,
    bandCounts: CADENCE_LENGTH_BANDS.map((band) => {
      const inBand = groups.filter((g) => g.lengthBand === band);
      return {
        band,
        groupCount: inBand.length,
        share: groups.length > 0 ? round4(inBand.length / groups.length) : 0,
        wordCount: inBand.reduce((sum, g) => sum + g.wordCount, 0),
      };
    }),
    closeShape: close.closeShape,
    terminalKind: close.terminalKind,
  };
}

function groupComparisonResult(
  parsed: ParsedInput,
): CadenceGroupComparisonResult {
  const notes: string[] = [...parsed.notes];
  notes.push(
    "Voice, section, and stanza tables follow first appearance, not size, and no bucket is ranked against another. Unlabelled lines form their own bucket; no label is guessed for them.",
  );
  return {
    voices: groupByLabel(parsed.groups, (g) => g.voice).map((bucket) =>
      groupProfile("voice", bucket.label, bucket.groups),
    ),
    sections: groupByLabel(parsed.groups, (g) => g.section).map((bucket) =>
      groupProfile("section", bucket.label, bucket.groups),
    ),
    stanzas: groupByLabel(parsed.groups, (g) => g.stanzaIndex).map(
      (bucket) => groupProfile("stanza", bucket.label, bucket.groups),
    ),
    notes,
  };
}

export function analyzeCadenceGroups(
  input: CadenceDepthTextInput,
): CadenceGroupComparisonResult {
  return groupComparisonResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 7. Delivery tempo (supplied rate only)                              */
/* ------------------------------------------------------------------ */

export type CadenceRateKind = "syllables-per-minute" | "words-per-minute";

export interface DeliveryTempoResult {
  /** The rate read, when a usable one was supplied. */
  rateKind: CadenceRateKind | null;
  ratePerMinute: number | null;
  wordCount: number;
  syllableEstimate: number;
  totalPauseWeight: number;
  /** Speaking seconds at the supplied rate; null with no rate. */
  speakingSeconds: number | null;
  /** Pause seconds; null unless seconds-per-weight was supplied. */
  pauseSeconds: number | null;
  /**
   * Speaking plus timed pauses when pauses are timed; speaking
   * alone, labelled by totalIncludesPauses, when they are not.
   */
  totalSeconds: number | null;
  totalIncludesPauses: boolean;
  /** Speaking seconds per breath group, in order; empty with no rate. */
  groupSpeakingSeconds: readonly number[];
  /** The supplied target, when usable. */
  targetSeconds: number | null;
  /**
   * Rate the target implies for this piece, in the supplied rate's
   * units when a rate was supplied, otherwise syllables per minute.
   * Pauses are inside the target only when they are timed.
   */
  impliedRatePerMinute: number | null;
  impliedRateKind: CadenceRateKind | null;
  notes: readonly string[];
}

function usableRate(
  value: number | undefined,
  name: string,
  max: number,
  notes: string[],
): number | null {
  if (value === undefined) return null;
  if (!Number.isFinite(value) || value <= 0 || value > max) {
    notes.push(
      `The supplied ${name} (${value}) was set aside: a delivery rate must be above 0 and at most ${max} per minute for this reading. No rate was guessed in its place.`,
    );
    return null;
  }
  return value;
}

function deliveryTempoResult(parsed: ParsedInput): DeliveryTempoResult {
  const { groups, options } = parsed;
  const notes: string[] = [...parsed.notes];
  const wordCount = groups.reduce((sum, g) => sum + g.wordCount, 0);
  const syllableEstimate = groups.reduce(
    (sum, g) => sum + g.syllableEstimate,
    0,
  );
  const totalPauseWeight = groups.reduce(
    (sum, g) => sum + g.pauseWeightAfter,
    0,
  );

  const syllableRate = usableRate(
    options.syllablesPerMinute,
    "syllables-per-minute rate",
    900,
    notes,
  );
  const wordRate = usableRate(
    options.wordsPerMinute,
    "words-per-minute rate",
    600,
    notes,
  );
  let rateKind: CadenceRateKind | null = null;
  let ratePerMinute: number | null = null;
  if (syllableRate !== null) {
    rateKind = "syllables-per-minute";
    ratePerMinute = syllableRate;
    if (wordRate !== null) {
      notes.push(
        "Both a syllable rate and a word rate were supplied; the syllable rate was read and the word rate set aside for this reading.",
      );
    }
  } else if (wordRate !== null) {
    rateKind = "words-per-minute";
    ratePerMinute = wordRate;
  }

  let pauseSecondsPerWeight: number | null = null;
  if (options.pauseSecondsPerWeight !== undefined) {
    const value = options.pauseSecondsPerWeight;
    if (Number.isFinite(value) && value >= 0 && value <= 10) {
      pauseSecondsPerWeight = value;
    } else {
      notes.push(
        `The supplied pause seconds per weight (${value}) were set aside: the figure must run from 0 to 10 seconds. Pause seconds stay untimed.`,
      );
    }
  }

  let targetSeconds: number | null = null;
  if (options.targetSeconds !== undefined) {
    const value = options.targetSeconds;
    if (Number.isFinite(value) && value > 0 && value <= 86_400) {
      targetSeconds = value;
    } else {
      notes.push(
        `The supplied target duration (${value}) was set aside: a target must run above 0 and at most 86400 seconds.`,
      );
    }
  }

  const units =
    rateKind === "words-per-minute" ? wordCount : syllableEstimate;
  const speakingSeconds =
    ratePerMinute !== null
      ? round4((units / ratePerMinute) * 60)
      : null;
  const pauseSeconds =
    pauseSecondsPerWeight !== null
      ? round4(totalPauseWeight * pauseSecondsPerWeight)
      : null;
  const totalSeconds =
    speakingSeconds !== null
      ? round4(speakingSeconds + (pauseSeconds ?? 0))
      : null;

  let impliedRatePerMinute: number | null = null;
  let impliedRateKind: CadenceRateKind | null = null;
  if (targetSeconds !== null) {
    const speakingBudget = targetSeconds - (pauseSeconds ?? 0);
    impliedRateKind = rateKind ?? "syllables-per-minute";
    const impliedUnits =
      impliedRateKind === "words-per-minute" ? wordCount : syllableEstimate;
    if (speakingBudget > 0 && impliedUnits > 0) {
      impliedRatePerMinute = round4((impliedUnits / speakingBudget) * 60);
    } else {
      notes.push(
        "The target duration leaves no speaking time once timed pauses are inside it, so no implied rate is read from it.",
      );
    }
  }

  if (ratePerMinute === null && targetSeconds === null) {
    notes.push(
      "No delivery rate was supplied, so no duration is read: cadence on the page needs no tempo, and a rate is never assumed. Supply syllables or words per minute to time a steady reading.",
    );
  } else if (speakingSeconds !== null && pauseSeconds === null) {
    notes.push(
      "Pause seconds are untimed because no seconds-per-pause-weight figure was supplied; the total is speaking time at the stated rate, with marked pauses still to add in performance.",
    );
  }
  notes.push(
    "Syllable counts are spelling estimates and real delivery breathes, leans, and hurries; these figures time a steady reading at the stated rate, not a performance.",
  );

  return {
    rateKind,
    ratePerMinute,
    wordCount,
    syllableEstimate,
    totalPauseWeight,
    speakingSeconds,
    pauseSeconds,
    totalSeconds,
    totalIncludesPauses: pauseSeconds !== null && speakingSeconds !== null,
    groupSpeakingSeconds:
      ratePerMinute === null
        ? []
        : groups.map((group) =>
            round4(
              ((rateKind === "words-per-minute"
                ? group.wordCount
                : group.syllableEstimate) /
                ratePerMinute) *
                60,
            ),
          ),
    targetSeconds,
    impliedRatePerMinute,
    impliedRateKind: targetSeconds !== null ? impliedRateKind : null,
    notes,
  };
}

export function analyzeDeliveryTempo(
  input: CadenceDepthTextInput,
): DeliveryTempoResult {
  return deliveryTempoResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface CadenceDepthAnalysis {
  version: string;
  breathGroups: BreathGroupResult;
  contour: LengthContourResult;
  pauses: PauseArchitectureResult;
  openingsAndCloses: OpeningsAndClosesResult;
  periodicity: LengthPeriodicityResult;
  groups: CadenceGroupComparisonResult;
  tempo: DeliveryTempoResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "A breath group is a punctuation-and-line-break unit, not a measured breath. Abbreviation periods, initials, decimals, and thousands commas do not split a group; combined marks read as one boundary whose kind is the strongest mark present.",
  "Syllable counts are spelling estimates wherever they appear, and a number token counts as one word with one estimated syllable, since its spoken length is the writer's choice.",
  "Pause weights are a stated relative convention (comma and slash 1, dash, semicolon, colon, and line break 2, period, question, exclamation, and ellipsis 3, stanza break 4) for comparing marked pauses with each other, not measured seconds. A terminal mark plus a line or stanza break keeps both facts and takes the heavier weight.",
  "Lengthening, shortening, short-close, and long-close describe unit lengths only, never loudness, speed, or feeling. Voice, section, and stanza tables follow first appearance, and unlabelled lines are never assigned a guessed label.",
  "Tempo exists only when the writer supplies a delivery rate, and pause seconds only when the writer supplies seconds per pause weight. With neither, every time field is null rather than guessed.",
];

/** All seven readings over one shared parse of the input. */
export function analyzeCadenceDepth(
  input: CadenceDepthTextInput,
): CadenceDepthAnalysis {
  const parsed = parseInput(input);
  const breathGroups = breathGroupResult(parsed);
  const contour = lengthContourResult(parsed);
  const pauses = pauseArchitectureResult(parsed);
  const openingsAndCloses = openingsAndClosesResult(parsed);
  const periodicity = lengthPeriodicityResult(parsed);
  const groups = groupComparisonResult(parsed);
  const tempo = deliveryTempoResult(parsed);

  const summary: string[] = [];
  if (breathGroups.groupCount === 0) {
    summary.push(
      "No written lines yet. Breath groups, length contour, pause architecture, openings and closes, length periodicity, group comparison, and delivery tempo will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${breathGroups.writtenLineCount} written ${plural(breathGroups.writtenLineCount, "line")} in ${breathGroups.stanzaCount} ${plural(breathGroups.stanzaCount, "stanza")}, ${breathGroups.wordCount} ${plural(breathGroups.wordCount, "word")} in ${breathGroups.groupCount} breath ${plural(breathGroups.groupCount, "group")} (mean ${breathGroups.wordLengthStats.mean} words, median ${breathGroups.wordLengthStats.median}).`,
    );
    if (contour.groups.letterSignature) {
      summary.push(
        `Group-length contour ${contour.groups.signature}: ${contour.groups.risingStepCount} rising, ${contour.groups.fallingStepCount} falling, ${contour.groups.levelStepCount} level ${plural(contour.groups.steps.length, "step")}; thirds read ${contour.groups.thirds.shape}.`,
      );
    }
    summary.push(
      `Pauses: ${pauses.lightPauseCount} light, ${pauses.mediumPauseCount} medium, ${pauses.strongPauseCount} strong marked ${plural(pauses.lightPauseCount + pauses.mediumPauseCount + pauses.strongPauseCount, "pause")}, total relative weight ${pauses.totalPauseWeight}.`,
    );
    const piece = openingsAndCloses.piece;
    if (piece.closingWord !== null) {
      summary.push(
        `The piece opens on "${piece.openingWord}" (${piece.openingShape}) and lands on "${piece.closingWord}" (${piece.closeShape}, ${piece.terminalKind}).`,
      );
    }
    if (periodicity.wordPeriod.period !== null) {
      summary.push(
        `Group lengths repeat an exact ${periodicity.wordPeriod.period}-group cycle (${periodicity.wordPeriod.cycle.join("-")}) across ${periodicity.wordPeriod.cyclesRun} cycles.`,
      );
    } else if (periodicity.modalLength !== null) {
      summary.push(
        `No exact length cycle; the most common group length is ${periodicity.modalLength} ${plural(periodicity.modalLength, "word")} (${periodicity.modalLengthCount} of ${periodicity.groupCount} groups).`,
      );
    }
    if (tempo.totalSeconds !== null) {
      summary.push(
        `At ${tempo.ratePerMinute} ${tempo.rateKind === "words-per-minute" ? "words" : "estimated syllables"} a minute, a steady reading runs ${tempo.totalSeconds} seconds${tempo.totalIncludesPauses ? " with timed pauses inside it" : " of speaking time, pauses untimed"}.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...breathGroups.notes,
      ...contour.notes,
      ...pauses.notes,
      ...openingsAndCloses.notes,
      ...periodicity.notes,
      ...groups.notes,
      ...tempo.notes,
    ]),
  ];

  return {
    version: CADENCE_DEPTH_VERSION,
    breathGroups,
    contour,
    pauses,
    openingsAndCloses,
    periodicity,
    groups,
    tempo,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
