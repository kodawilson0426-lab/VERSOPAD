// VersoPad flow depth (wave 19, lane 6).
//
// Descriptive reading of flow as phrasing over time: how syllables
// are grouped into written phrases between breath marks, written
// pauses, and barlines; how dense each bar sits (syllables per bar
// and per beat) and where that density switches; where phrases sit
// against the bar, including pickups and phrases that cross a
// barline under an even-spread reading; how long the written runs
// between breath marks run; which syllable-count and phrase-length
// patterns repeat; and how sections and voices carry those shapes.
//
// This is the phrasing companion to the neighbouring modules, not a
// restatement of them: engine/flow.ts reads density against
// subdivision grids, pocket offsets from performed onsets, rhyme
// positions, and era profiles; music/beatGrid.ts aligns syllables
// to grid slots; music/rhythmDepth.ts reads hits and rests as
// events; wordlab/flow.ts draws stress cells and rhyme colours.
// Here the subject is the written phrase — breath, pause, run, and
// switch — read from stated counts or from lyric markup.
//
// Nothing here ranks a flow. A bar with no breath mark, a phrase
// that crosses the barline, a density that doubles in one step, a
// rest bar, and a single stated bar are all ordinary choices with
// traditions behind them; this module names the placement and the
// counts and leaves the writing to the writer. There is no target
// density, no required breath spacing, and no preferred switch
// rate. Density bands below are arithmetic ranges of syllables per
// beat, stated where they are defined; a band is a count, not a
// character judgement about the writing in it.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts,
// music/rhythmDepth.ts, music/structureDepth.ts,
// music/hookDepth.ts, and music/energyDepth.ts):
//   - Syllables are read where stated. Lyric text without a stated
//     count is estimated from spelling with the engine's estimator
//     and every bar, phrase, and total it touches is labeled
//     estimated; a stated count supersedes the estimate for the
//     bar total while phrase lengths from markup stay labeled.
//   - Breath and pause are read only where written: "/" is a
//     breath mark, "//" a breath with a written pause, "..." or
//     "…" a written pause, "|" a written barline, "(...)" an
//     aside counted apart from the main line, "*word*" or an
//     all-caps word a stated emphasis, and "word~" a held word.
//     A bar with no marks states no breaths; that is a fact about
//     the writing, never a claim about how a performer breathes.
//     Bars given as bare counts state no breaths at all, and run
//     readings that need breath positions say they are incomplete
//     rather than treating silence as a long run.
//   - Phrase placement against the bar assumes syllables spread
//     evenly across the bar's stated span, starting at the stated
//     start beat where one is given and at the downbeat otherwise;
//     the assumption is named wherever crossing counts appear.
//     Performed timing, swing, and pocket are performance facts
//     this reading does not model.
//   - The meter is stated or defaulted out loud: without
//     beats-per-bar, bars are read four beats long and the
//     assumption says so. Without a usable BPM every time field
//     is null rather than guessed.
//   - A density switch is an operational count, defined where it
//     is reported: a step whose relative change meets the stated
//     share (a quarter by default), or a step into or out of a
//     rest bar. Traditions switch flow for many reasons; the
//     count is the observation, not a verdict on the switch.
//   - Named shapes are exact matches under the stated operational
//     definitions, all of them listed; a match says the written
//     flow has that shape and claims nothing about genre, origin,
//     or intent. Unread input is counted and named with reasons,
//     never silently dropped.

import { estimateSyllables } from "../engine/prosody";
import { classifySectionLabel, type SectionKindName } from "./structureDepth";

export type { SectionKindName };

/** Bars read in one reading; more are counted, not read. */
export const MAX_FLOW_BARS = 2048;
/** Phrases listed across one reading; the count stays exact. */
export const MAX_FLOW_PHRASES_LISTED = 8192;
/** Density steps listed in one reading; the count stays exact. */
export const MAX_FLOW_STEPS_LISTED = 256;
/** Segments, groups, and pattern rows listed; counts stay exact. */
export const MAX_FLOW_GROUPS_LISTED = 128;
/** Repeated patterns listed in one reading; the count stays exact. */
export const MAX_FLOW_PATTERNS_LISTED = 64;
/** Emphasis/held word uses listed; the count stays exact. */
export const MAX_FLOW_USES_LISTED = 128;
/** Bars an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_FLOW_BARS = 8192;
/** Words read from one bar's text; more are counted, not read. */
export const MAX_FLOW_WORDS_PER_BAR = 512;

const EPS = 1e-9;

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface FlowBarObject {
  /** Stated syllable count; supersedes a spelling estimate. */
  syllables?: number;
  /** Stated word count, where the text itself is not given. */
  words?: number;
  /**
   * Lyric text for the bar, with optional markup: "/" breath,
   * "//" breath with pause, "..." written pause, "|" written
   * barline, "(...)" aside, "*word*" emphasis, "word~" held.
   */
  text?: string;
  /** Label kept verbatim, e.g. "Verse 1". States no syllables. */
  label?: string;
  /** Section the bar belongs to, e.g. "Chorus". */
  section?: string;
  /** Voice carrying the bar, kept verbatim. */
  voice?: string;
  /** Bars this entry spans. Default 1. */
  bars?: number;
  /** Stated breath-mark count, where positions are not given. */
  breaths?: number;
  /** Stated written-pause count, where positions are not given. */
  pauses?: number;
  /** Stated total pause length in beats for this bar. */
  pauseBeats?: number;
  /**
   * Beat the bar's first syllable lands on, counted from its first
   * downbeat: negative is a pickup, 0 the downbeat, fractional an
   * offbeat entry. Absent means unstated, never assumed in counts
   * of stated placement.
   */
  startBeat?: number;
  /** Stated held-word count, where the text is not given. */
  held?: number;
  /** Stated emphasis count, where the text is not given. */
  emphasis?: number;
  /** Stated aside count, where the text is not given. */
  asides?: number;
  /** Stated aside syllables, counted apart from the main line. */
  asideSyllables?: number;
  /**
   * Stated phrase lengths in syllables, in order. Boundaries
   * between them are unstated unless breaths/pauses say more.
   */
  phrases?: readonly number[];
  /** Total plays of this bar. Default 1. */
  repeat?: number;
}

/**
 * One flow bar: a syllable count, a chunk string ("12",
 * "Verse syl=12 breaths=2", or lyric text with markup), or an
 * object.
 */
export type FlowInput = string | number | FlowBarObject;

export interface FlowOptions {
  /** Beats per bar, 1–16. Default 4, labeled in assumptions. */
  beatsPerBar?: number;
  /**
   * Tempo in beats per minute. Absent: beat and bar readings only,
   * time fields null. Unusable values are named and set aside.
   */
  bpm?: number | null;
  /**
   * Relative density change that counts as a switch, in (0, 2].
   * Default 0.25, stated in the reading.
   */
  switchShare?: number;
  /**
   * Pattern lengths to look for repeats of. Default [2, 3, 4];
   * values outside 2–12 are set aside and named.
   */
  patternLengths?: readonly number[];
}

/* ------------------------------------------------------------------ */
/* Lyric markup                                                        */
/* ------------------------------------------------------------------ */

export type PhraseBoundary =
  | "breath"
  | "pause"
  | "barline"
  | "bar-end"
  | "unstated";

export interface MarkupPhrase {
  syllables: number;
  words: number;
  boundaryAfter: PhraseBoundary;
}

export interface FlowMarkup {
  /** Main-line words, asides apart. */
  words: number;
  /** Main-line syllables, estimated from spelling. */
  syllables: number;
  breaths: number;
  pauses: number;
  writtenBarlines: number;
  held: number;
  emphasis: number;
  asides: number;
  asideWords: number;
  asideSyllables: number;
  /** Boundaries with no words between them, counted as written. */
  emptyPhrases: number;
  phrases: MarkupPhrase[];
  emphasisWords: string[];
  heldWords: string[];
  /** True when the text carries any markup at all. */
  marked: boolean;
}

const WORD_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ']+/g;
const BOUNDARY_PATTERN = /(\/\/|\/|\.\.\.|…|\|)/;

function wordsIn(text: string): string[] {
  return text.match(WORD_PATTERN) ?? [];
}

/**
 * Read lyric markup: "/" breath, "//" breath with a written pause,
 * "..." or "…" written pause, "|" written barline, "(...)" aside
 * counted apart, "*word*" or all-caps emphasis, "word~" held.
 * Syllables are estimated from spelling; the caller labels them.
 * Boundaries with no words between them are counted as empty
 * phrases rather than listed as phrases of length zero.
 */
export function parseFlowMarkup(text: string): FlowMarkup {
  let asides = 0;
  let asideWords = 0;
  let asideSyllables = 0;
  const withoutAsides = text.replace(/\(([^)]*)\)/g, (_whole, inner) => {
    asides += 1;
    const innerWords = wordsIn(String(inner));
    asideWords += innerWords.length;
    asideSyllables += innerWords.reduce(
      (sum, word) => sum + estimateSyllables(word),
      0,
    );
    return " ";
  });

  const emphasisWords: string[] = [];
  const withoutStars = withoutAsides.replace(
    /\*\*?([^*]+)\*\*?/g,
    (_whole, inner) => {
      for (const word of wordsIn(String(inner))) emphasisWords.push(word);
      return ` ${String(inner)} `;
    },
  );

  const heldWords: string[] = [];
  let breaths = 0;
  let pauses = 0;
  let writtenBarlines = 0;
  let emptyPhrases = 0;
  const phrases: MarkupPhrase[] = [];
  const parts = withoutStars.split(BOUNDARY_PATTERN);
  // split keeps delimiters at odd indices; even indices are runs.
  for (let i = 0; i < parts.length; i += 2) {
    const run = parts[i] ?? "";
    const boundaryToken = parts[i + 1];
    let boundaryAfter: PhraseBoundary = "bar-end";
    if (boundaryToken === "/") {
      breaths += 1;
      boundaryAfter = "breath";
    } else if (boundaryToken === "//") {
      breaths += 1;
      pauses += 1;
      boundaryAfter = "breath";
    } else if (boundaryToken === "..." || boundaryToken === "…") {
      pauses += 1;
      boundaryAfter = "pause";
    } else if (boundaryToken === "|") {
      writtenBarlines += 1;
      boundaryAfter = "barline";
    }
    const runWords: string[] = [];
    for (const token of run.split(/\s+/)) {
      if (token === "") continue;
      const heldMatch = /^(.+?)~+$/.exec(token);
      const core = heldMatch ? heldMatch[1] : token;
      const coreWords = wordsIn(core);
      if (heldMatch && coreWords.length > 0) {
        heldWords.push(coreWords[coreWords.length - 1]);
      }
      for (const word of coreWords) {
        runWords.push(word);
        const letters = word.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
        if (
          letters.length >= 2 &&
          letters === letters.toUpperCase() &&
          letters !== letters.toLowerCase()
        ) {
          emphasisWords.push(word);
        }
      }
    }
    if (runWords.length === 0) {
      // A boundary with nothing before it (or a trailing boundary
      // with nothing after) is an empty written phrase, counted
      // only when a boundary actually stands there.
      if (boundaryToken !== undefined || phrases.length > 0) {
        if (run.trim() !== "" || boundaryToken !== undefined) {
          emptyPhrases += 1;
        }
      }
      continue;
    }
    phrases.push({
      syllables: runWords.reduce(
        (sum, word) => sum + estimateSyllables(word),
        0,
      ),
      words: runWords.length,
      boundaryAfter,
    });
  }
  // A trailing boundary leaves a final empty run; it was counted
  // above only when a boundary token stood in it, which it does
  // not, so trailing marks add no empty phrase. A leading boundary
  // does count: the empty run before it carries the token.

  const words = phrases.reduce((sum, phrase) => sum + phrase.words, 0);
  return {
    words,
    syllables: phrases.reduce((sum, phrase) => sum + phrase.syllables, 0),
    breaths,
    pauses,
    writtenBarlines,
    held: heldWords.length,
    emphasis: emphasisWords.length,
    asides,
    asideWords,
    asideSyllables,
    emptyPhrases,
    phrases,
    emphasisWords,
    heldWords,
    marked:
      breaths > 0 ||
      pauses > 0 ||
      writtenBarlines > 0 ||
      heldWords.length > 0 ||
      emphasisWords.length > 0 ||
      asides > 0,
  };
}

/* ------------------------------------------------------------------ */
/* Chunk / text / document parsing                                     */
/* ------------------------------------------------------------------ */

const FIELD_KEYS: Readonly<Record<string, keyof FlowBarObject>> = {
  syl: "syllables",
  syllables: "syllables",
  words: "words",
  bars: "bars",
  span: "bars",
  breaths: "breaths",
  pauses: "pauses",
  pausebeats: "pauseBeats",
  "pause-beats": "pauseBeats",
  start: "startBeat",
  startbeat: "startBeat",
  "start-beat": "startBeat",
  held: "held",
  emphasis: "emphasis",
  asides: "asides",
  asidesyllables: "asideSyllables",
  "aside-syllables": "asideSyllables",
  repeat: "repeat",
  voice: "voice",
  label: "label",
  section: "section",
  text: "text",
};

const NUMERIC_FIELDS: ReadonlySet<keyof FlowBarObject> = new Set([
  "syllables", "words", "bars", "breaths", "pauses", "pauseBeats",
  "startBeat", "held", "emphasis", "asides", "asideSyllables", "repeat",
]);

/**
 * Parse one chunk: a bare syllable count ("12"), fields with an
 * optional leading label ("Verse syl=12 breaths=2 start=-0.5
 * voice=A"), a section label alone ("Chorus"), a label prefix on
 * lyric text ("Verse: running home / again"), or lyric text with
 * markup. A trailing "[x2]" or "(x2)" states total plays.
 * Returns null where the chunk states nothing readable.
 */
export function parseFlowChunk(chunk: string): FlowBarObject | null {
  let text = chunk.trim();
  if (text === "") return null;
  let repeat: number | undefined;
  const repeatMatch = /\s*(?:\[x(\d+)\]|\(x(\d+)\))\s*$/i.exec(text);
  if (repeatMatch) {
    repeat = Number(repeatMatch[1] ?? repeatMatch[2]);
    text = text.slice(0, repeatMatch.index).trim();
    if (text === "") return null;
  }
  const withRepeat = (object: FlowBarObject): FlowBarObject =>
    repeat === undefined ? object : { ...object, repeat };

  if (/^\d+$/.test(text)) {
    return withRepeat({ syllables: Number(text) });
  }

  if (text.includes("=")) {
    const tokens = text.match(/\S+?="[^"]*"|\S+/g) ?? [];
    const object: Record<string, unknown> = {};
    const labelWords: string[] = [];
    let sawField = false;
    for (const token of tokens) {
      const fieldMatch = /^([A-Za-z][A-Za-z-]*)=(?:"([^"]*)"|(\S+))$/.exec(
        token,
      );
      if (!fieldMatch) {
        if (sawField) return null;
        labelWords.push(token);
        continue;
      }
      const key = FIELD_KEYS[fieldMatch[1].toLowerCase()];
      if (key === undefined) return null;
      sawField = true;
      const raw = fieldMatch[2] ?? fieldMatch[3] ?? "";
      if (NUMERIC_FIELDS.has(key)) {
        const value = Number(raw);
        if (!Number.isFinite(value)) return null;
        object[key] = value;
      } else {
        object[key] = raw;
      }
    }
    if (!sawField) return null;
    if (labelWords.length > 0 && object.label === undefined) {
      object.label = labelWords.join(" ");
    }
    return withRepeat(object as FlowBarObject);
  }

  const prefixMatch = /^\[([^\]]+)\]\s*(.+)$/.exec(text);
  if (prefixMatch) {
    const section = prefixMatch[1].trim();
    const rest = parseFlowChunk(prefixMatch[2]);
    if (rest === null) return null;
    return withRepeat({ ...rest, section: rest.section ?? section });
  }
  const colonMatch = /^([A-Za-z][A-Za-z0-9 ]{0,30}):\s+(.+)$/.exec(text);
  if (
    colonMatch &&
    classifySectionLabel(colonMatch[1].trim()).kind !== "custom" &&
    classifySectionLabel(colonMatch[1].trim()).kind !== "unlabeled"
  ) {
    const section = colonMatch[1].trim();
    const rest = parseFlowChunk(colonMatch[2]);
    if (rest === null) return null;
    return withRepeat({ ...rest, section: rest.section ?? section });
  }

  if (
    !/[/|~*…]|\.\.\.|\(/.test(text) &&
    classifySectionLabel(text).kind !== "custom" &&
    classifySectionLabel(text).kind !== "unlabeled"
  ) {
    return withRepeat({ label: text, section: text });
  }
  return withRepeat({ text });
}

interface ParsedText {
  objects: FlowBarObject[];
  unreadRaw: string[];
  requested: number;
}

function parseTextInternal(text: string): ParsedText {
  const objects: FlowBarObject[] = [];
  const unreadRaw: string[] = [];
  let requested = 0;
  let section: string | null = null;
  const trimmed = text.trim();
  if (trimmed === "") return { objects, unreadRaw, requested };
  // A bare run of counts ("8 8 12 8" or "8, 8, 12") is one bar
  // per count; anything else is read line by line / chunk by chunk.
  if (/^[\d\s,;]+$/.test(trimmed) && /\d/.test(trimmed)) {
    for (const token of trimmed.split(/[\s,;]+/)) {
      if (token === "") continue;
      requested += 1;
      objects.push({ syllables: Number(token) });
    }
    return { objects, unreadRaw, requested };
  }
  for (const rawLine of text.split(/\r?\n/)) {
    for (const rawChunk of rawLine.split(";")) {
      const chunk = rawChunk.trim();
      if (chunk === "") continue;
      const headerMatch = /^\[([^\]]+)\]$/.exec(chunk);
      if (headerMatch) {
        section = headerMatch[1].trim();
        continue;
      }
      requested += 1;
      const parsed = parseFlowChunk(chunk);
      if (parsed === null) {
        unreadRaw.push(chunk);
        continue;
      }
      objects.push(
        section !== null && parsed.section === undefined
          ? { ...parsed, section }
          : parsed,
      );
    }
  }
  return { objects, unreadRaw, requested };
}

/**
 * Parse flow text: a bare count sequence ("8 8 12 8"), chunks
 * separated by ";" or newlines, "[Section]" headers carrying to
 * the bars after them, field chunks, and lyric lines with markup.
 * Unreadable chunks are set aside here; describeFlow lists them.
 */
export function parseFlowText(text: string): FlowBarObject[] {
  return parseTextInternal(text).objects;
}

/**
 * Parse a lyric document: "[Section]" headers, one bar per line,
 * markup read as written. Blank lines separate nothing the reading
 * assumes; the current section carries until the next header.
 */
export function parseFlowDocument(text: string): FlowBarObject[] {
  return parseTextInternal(text).objects;
}

/* ------------------------------------------------------------------ */
/* Density bands and arc shape                                         */
/* ------------------------------------------------------------------ */

/**
 * Arithmetic density bands, in syllables per beat: a rest bar, then
 * under one, one to under two, two to under three, three or more.
 * A band names a count range only.
 */
export type DensityBand =
  | "no-syllables"
  | "under-one-per-beat"
  | "one-to-under-two-per-beat"
  | "two-to-under-three-per-beat"
  | "three-or-more-per-beat";

export const DENSITY_BANDS: readonly DensityBand[] = [
  "no-syllables",
  "under-one-per-beat",
  "one-to-under-two-per-beat",
  "two-to-under-three-per-beat",
  "three-or-more-per-beat",
];

export function densityBandOf(syllablesPerBeat: number): DensityBand {
  if (syllablesPerBeat <= 0) return "no-syllables";
  if (syllablesPerBeat < 1) return "under-one-per-beat";
  if (syllablesPerBeat < 2) return "one-to-under-two-per-beat";
  if (syllablesPerBeat < 3) return "two-to-under-three-per-beat";
  return "three-or-more-per-beat";
}

export type DensityShape =
  | "unstated"
  | "single"
  | "level"
  | "rising"
  | "falling"
  | "arch"
  | "valley"
  | "alternating"
  | "mixed";

/**
 * Shape of a stated density sequence. Plateaus do not break a
 * rise or fall; "alternating" needs at least three direction
 * changes in a row with no two steps sharing a direction; "arch"
 * and "valley" are one interior turn. Exact under these rules.
 */
export function shapeOfDensity(values: readonly number[]): DensityShape {
  if (values.length === 0) return "unstated";
  if (values.length === 1) return "single";
  const signs: number[] = [];
  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    if (Math.abs(delta) > EPS) signs.push(Math.sign(delta));
  }
  if (signs.length === 0) return "level";
  if (signs.every((sign) => sign > 0)) return "rising";
  if (signs.every((sign) => sign < 0)) return "falling";
  let changes = 0;
  for (let i = 1; i < signs.length; i += 1) {
    if (signs[i] !== signs[i - 1]) changes += 1;
  }
  if (changes === signs.length - 1 && signs.length >= 4) {
    return "alternating";
  }
  if (changes === 1 && signs[0] > 0) return "arch";
  if (changes === 1 && signs[0] < 0) return "valley";
  return "mixed";
}

/* ------------------------------------------------------------------ */
/* Normalized bars                                                     */
/* ------------------------------------------------------------------ */

export interface FlowPhrase {
  /** Position in the reading's phrase sequence. */
  index: number;
  barIndex: number;
  syllables: number;
  words: number | null;
  boundaryAfter: PhraseBoundary;
  /** Share of the bar's phrase syllables before this phrase, 0–1. */
  startShare: number;
  endShare: number;
  /**
   * Under the even-spread reading named in the assumptions: the
   * phrase is still sounding when a barline arrives. Null where
   * the bar states no phrase syllables to spread.
   */
  crossesBarline: boolean | null;
}

export interface FlowBar {
  index: number;
  label: string | null;
  section: string | null;
  kind: SectionKindName;
  voice: string | null;
  text: string | null;
  /** Null where no count and no text state the syllables. */
  syllables: number | null;
  syllablesEstimated: boolean;
  words: number | null;
  barsSpan: number;
  densityPerBar: number | null;
  densityPerBeat: number | null;
  band: DensityBand | null;
  /** Null where breath marks are neither written nor counted. */
  breaths: number | null;
  pauses: number | null;
  pauseBeats: number | null;
  held: number | null;
  emphasis: number | null;
  asides: number | null;
  asideSyllables: number | null;
  startBeat: number | null;
  /** Stated start before the downbeat. */
  pickup: boolean;
  repeat: number;
  phrases: FlowPhrase[];
  phrasesKnown: boolean;
  phrasesEstimated: boolean;
  writtenBarlines: number;
  emptyPhrases: number;
}

export interface UnreadFlowInput {
  /** Position in the supplied input, before any cap. */
  index: number;
  /** The input as given, shortened where very long. */
  given: string;
  reason: string;
}

interface Normalized {
  bars: FlowBar[];
  unread: UnreadFlowInput[];
  assumptions: string[];
  truncated: boolean;
  requestedBars: number;
  emphasisWords: string[];
  heldWords: string[];
}

function givenOf(input: FlowInput): string {
  const text =
    typeof input === "string"
      ? input
      : typeof input === "number"
        ? String(input)
        : JSON.stringify(input) ?? "object";
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function cleanLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed === "" ? null : trimmed;
}

function normalize(
  input: readonly FlowInput[] | string,
  beatsPerBar: number,
): Normalized {
  const assumptions: string[] = [];
  const unread: UnreadFlowInput[] = [];
  let objects: { object: FlowBarObject; given: string; index: number }[] =
    [];
  let requestedBars = 0;
  if (typeof input === "string") {
    const parsed = parseTextInternal(input);
    requestedBars = parsed.requested;
    objects = parsed.objects.map((object, index) => ({
      object,
      given: givenOf(object.text ?? object.label ?? "chunk"),
      index,
    }));
    for (const raw of parsed.unreadRaw) {
      unread.push({
        index: objects.length + unread.length,
        given: givenOf(raw),
        reason: "the chunk states nothing this reading can take in",
      });
    }
  } else {
    requestedBars = input.length;
    input.forEach((entry, index) => {
      if (typeof entry === "number") {
        objects.push({
          object: { syllables: entry },
          given: givenOf(entry),
          index,
        });
      } else if (typeof entry === "string") {
        const parsed = parseFlowChunk(entry);
        if (parsed === null) {
          unread.push({
            index,
            given: givenOf(entry),
            reason: "the chunk states nothing this reading can take in",
          });
        } else {
          objects.push({ object: parsed, given: givenOf(entry), index });
        }
      } else if (entry !== null && typeof entry === "object") {
        objects.push({ object: entry, given: givenOf(entry), index });
      } else {
        unread.push({
          index,
          given: givenOf(entry as FlowInput),
          reason: "the entry is not a count, a chunk, or a bar object",
        });
      }
    });
  }

  const truncated = objects.length > MAX_FLOW_BARS;
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_FLOW_BARS} bars is counted, not read; the ` +
        "reading is capped at the first bars supplied.",
    );
    objects = objects.slice(0, MAX_FLOW_BARS);
  }

  const bars: FlowBar[] = [];
  const emphasisWords: string[] = [];
  const heldWords: string[] = [];
  let phraseCursor = 0;
  let wordsCapped = 0;

  for (const { object, given, index } of objects) {
    const reject = (reason: string) => {
      unread.push({ index, given, reason });
    };
    const barsSpan = object.bars ?? 1;
    if (!Number.isFinite(barsSpan) || barsSpan <= 0 || barsSpan > 64) {
      reject("the bar span is not a length this reading can take in");
      continue;
    }
    const repeat = object.repeat ?? 1;
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > 999) {
      reject("the repeat count is not a whole number of plays");
      continue;
    }
    let invalid: string | null = null;
    const countFields: [keyof FlowBarObject, string][] = [
      ["syllables", "syllable count"],
      ["words", "word count"],
      ["breaths", "breath count"],
      ["pauses", "pause count"],
      ["held", "held count"],
      ["emphasis", "emphasis count"],
      ["asides", "aside count"],
      ["asideSyllables", "aside syllable count"],
    ];
    for (const [field, name] of countFields) {
      const value = object[field];
      if (value !== undefined && !isCount(value as number)) {
        invalid = `the ${name} is not a whole count of zero or more`;
        break;
      }
    }
    if (
      invalid === null &&
      object.pauseBeats !== undefined &&
      (!Number.isFinite(object.pauseBeats) || object.pauseBeats < 0)
    ) {
      invalid = "the pause length is not a beat count of zero or more";
    }
    if (
      invalid === null &&
      object.startBeat !== undefined &&
      (!Number.isFinite(object.startBeat) ||
        object.startBeat <= -beatsPerBar ||
        object.startBeat >= barsSpan * beatsPerBar)
    ) {
      invalid =
        "the start beat sits outside the bar's span and its pickup";
    }
    if (
      invalid === null &&
      object.phrases !== undefined &&
      (object.phrases.length === 0 ||
        object.phrases.some((phrase) => !isCount(phrase) || phrase === 0))
    ) {
      invalid = "the phrase lengths are not whole syllable counts";
    }
    if (invalid !== null) {
      reject(invalid);
      continue;
    }

    const text = cleanLabel(object.text);
    const markup = text === null ? null : parseFlowMarkup(text);
    if (markup !== null && markup.words > MAX_FLOW_WORDS_PER_BAR) {
      wordsCapped += 1;
    }
    if (
      markup !== null &&
      markup.words === 0 &&
      !markup.marked &&
      object.syllables === undefined
    ) {
      reject("the text states no words and no markup to read");
      continue;
    }
    if (
      markup === null &&
      object.syllables === undefined &&
      object.phrases === undefined &&
      cleanLabel(object.label) === null &&
      cleanLabel(object.section) === null
    ) {
      reject("the bar states no syllables, text, phrases, or label");
      continue;
    }

    if (markup !== null) {
      emphasisWords.push(...markup.emphasisWords);
      heldWords.push(...markup.heldWords);
    }

    let syllables: number | null = null;
    let syllablesEstimated = false;
    if (object.syllables !== undefined) {
      syllables = object.syllables;
      if (markup !== null && markup.syllables !== object.syllables) {
        assumptions.push(
          `Bar ${bars.length + 1} states ${object.syllables} syllables ` +
            `beside a spelling estimate of ${markup.syllables}; the ` +
            "stated count carries the bar and the phrase lengths " +
            "stay labeled estimated.",
        );
      }
    } else if (object.phrases !== undefined) {
      syllables = object.phrases.reduce((sum, phrase) => sum + phrase, 0);
    } else if (markup !== null) {
      syllables = markup.syllables;
      syllablesEstimated = true;
    }

    const phraseDrafts: {
      syllables: number;
      words: number | null;
      boundaryAfter: PhraseBoundary;
    }[] =
      markup !== null
        ? markup.phrases.map((phrase) => ({
            syllables: phrase.syllables,
            words: phrase.words,
            boundaryAfter: phrase.boundaryAfter,
          }))
        : object.phrases !== undefined
          ? object.phrases.map((phrase, phraseIndex, all) => ({
              syllables: phrase,
              words: null,
              boundaryAfter:
                phraseIndex === all.length - 1
                  ? ("bar-end" as PhraseBoundary)
                  : ("unstated" as PhraseBoundary),
            }))
          : syllables === 0
            ? []
            : [];
    const phrasesKnown =
      markup !== null || object.phrases !== undefined || syllables === 0;
    if (
      object.phrases !== undefined &&
      object.syllables !== undefined &&
      object.phrases.reduce((sum, phrase) => sum + phrase, 0) !==
        object.syllables
    ) {
      assumptions.push(
        `Bar ${bars.length + 1} states phrase lengths summing to ` +
          `${object.phrases.reduce((sum, phrase) => sum + phrase, 0)} ` +
          `beside ${object.syllables} syllables; both are kept as ` +
          "written, density from the stated count and phrase " +
          "readings from the stated lengths.",
      );
    }

    const phraseTotal = phraseDrafts.reduce(
      (sum, phrase) => sum + phrase.syllables,
      0,
    );
    const startBeat = object.startBeat ?? null;
    const spanBeats = barsSpan * beatsPerBar;
    let shareCursor = 0;
    const phrases: FlowPhrase[] = phraseDrafts.map((draft) => {
      const startShare = phraseTotal === 0 ? 0 : shareCursor / phraseTotal;
      shareCursor += draft.syllables;
      const endShare = phraseTotal === 0 ? 0 : shareCursor / phraseTotal;
      let crossesBarline: boolean | null = null;
      if (phraseTotal > 0) {
        const offset = startBeat ?? 0;
        const startPos = offset + startShare * spanBeats;
        const endPos = offset + endShare * spanBeats;
        crossesBarline =
          Math.floor(startPos / beatsPerBar) !==
          Math.floor((endPos - EPS) / beatsPerBar);
      }
      const phrase: FlowPhrase = {
        index: phraseCursor,
        barIndex: bars.length,
        syllables: draft.syllables,
        words: draft.words,
        boundaryAfter: draft.boundaryAfter,
        startShare: round4(startShare),
        endShare: round4(endShare),
        crossesBarline,
      };
      phraseCursor += 1;
      return phrase;
    });

    const breaths =
      markup !== null ? markup.breaths : (object.breaths ?? null);
    const pauses = markup !== null ? markup.pauses : (object.pauses ?? null);
    if (
      markup !== null &&
      object.breaths !== undefined &&
      object.breaths !== markup.breaths
    ) {
      assumptions.push(
        `Bar ${bars.length + 1} states ${object.breaths} breaths beside ` +
          `${markup.breaths} written breath marks; the marks carry ` +
          "the phrase reading.",
      );
    }

    const label = cleanLabel(object.label);
    const section = cleanLabel(object.section);
    const densityPerBar =
      syllables === null ? null : round4(syllables / barsSpan);
    const densityPerBeat =
      syllables === null
        ? null
        : round4(syllables / (barsSpan * beatsPerBar));
    bars.push({
      index: bars.length,
      label,
      section,
      kind: classifySectionLabel(section ?? label ?? "").kind,
      voice: cleanLabel(object.voice),
      text,
      syllables,
      syllablesEstimated,
      words: markup !== null ? markup.words : (object.words ?? null),
      barsSpan,
      densityPerBar,
      densityPerBeat,
      band: densityPerBeat === null ? null : densityBandOf(densityPerBeat),
      breaths,
      pauses,
      pauseBeats: object.pauseBeats ?? null,
      held: markup !== null ? markup.held : (object.held ?? null),
      emphasis:
        markup !== null ? markup.emphasis : (object.emphasis ?? null),
      asides: markup !== null ? markup.asides : (object.asides ?? null),
      asideSyllables:
        markup !== null
          ? markup.asideSyllables
          : (object.asideSyllables ?? null),
      startBeat,
      pickup: startBeat !== null && startBeat < 0,
      repeat,
      phrases,
      phrasesKnown,
      phrasesEstimated: markup !== null,
      writtenBarlines: markup?.writtenBarlines ?? 0,
      emptyPhrases: markup?.emptyPhrases ?? 0,
    });
  }

  if (wordsCapped > 0) {
    assumptions.push(
      `${wordsCapped} ${wordsCapped === 1 ? "bar carries" : "bars carry"} ` +
        `more than ${MAX_FLOW_WORDS_PER_BAR} written words; the words ` +
        "are read as written and the count is named here.",
    );
  }
  unread.sort((a, b) => a.index - b.index);
  return {
    bars,
    unread,
    assumptions,
    truncated,
    requestedBars,
    emphasisWords,
    heldWords,
  };
}

/* ------------------------------------------------------------------ */
/* Small statistics                                                    */
/* ------------------------------------------------------------------ */

interface Stats {
  count: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
  spread: number | null;
}

function statsOf(values: readonly number[]): Stats {
  if (values.length === 0) {
    return {
      count: 0, min: null, max: null, mean: null, median: null,
      spread: null,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    values.length;
  return {
    count: values.length,
    min: round4(sorted[0]),
    max: round4(sorted[sorted.length - 1]),
    mean: round4(mean),
    median: round4(median),
    spread: round4(Math.sqrt(variance)),
  };
}

function share(part: number, whole: number): number | null {
  return whole === 0 ? null : round4(part / whole);
}

/* ------------------------------------------------------------------ */
/* Reading parts                                                       */
/* ------------------------------------------------------------------ */

export interface DensityStep {
  fromBar: number;
  toBar: number;
  fromDensity: number;
  toDensity: number;
  delta: number;
  /** to/from; null where the step leaves a rest bar. */
  ratio: number | null;
  relativeChange: number | null;
  direction: "rising" | "falling" | "same";
  isSwitch: boolean;
}

export interface DensitySegment {
  startBar: number;
  endBar: number;
  bars: number;
  syllables: number;
  meanDensityPerBar: number;
  band: DensityBand;
}

export interface DensityReading {
  statedBars: number;
  complete: boolean;
  valuesPerBar: number[];
  valuesPerBeat: number[];
  shape: DensityShape;
  stats: Stats;
  net: number | null;
  travel: number | null;
  directions: { rising: number; falling: number; same: number };
  directionChanges: number;
  steps: DensityStep[];
  stepCount: number;
  stepsTruncated: boolean;
  peakBars: number[];
  valleyBars: number[];
  /** Position of the first peak in the stated sequence, 0–1. */
  peakPosition: number | null;
  halves: {
    firstMean: number | null;
    secondMean: number | null;
    difference: number | null;
  };
  bandUse: { band: DensityBand; bars: number; share: number | null }[];
  bandChanges: number;
  /** The switch share this reading applied, stated out loud. */
  switchShare: number;
  switches: DensityStep[];
  switchCount: number;
  switchesPerEightBars: number | null;
  /** Largest step ratio over every step, listed or not. */
  largestRatio: number | null;
  smallestRatio: number | null;
  segments: DensitySegment[];
  segmentCount: number;
  segmentsTruncated: boolean;
  longestSegmentBars: number | null;
}

export interface PhraseReading {
  phraseCount: number;
  phrasesListed: number;
  phrasesTruncated: boolean;
  /** Every bar's phrases are known, rest bars included. */
  complete: boolean;
  barsWithPhrases: number;
  lengthStats: Stats;
  lengthUse: { syllables: number; phrases: number; share: number | null }[];
  longestPhrase: { barIndex: number; syllables: number } | null;
  shortestPhrase: { barIndex: number; syllables: number } | null;
  boundaryUse: { boundary: PhraseBoundary; count: number }[];
  /** Internal boundaries by where they fall in their bar. */
  caesura: {
    internalBoundaries: number;
    early: number;
    middle: number;
    late: number;
    meanShare: number | null;
  };
  crossingPhrases: number;
  crossingShare: number | null;
  phrasesPerBar: number | null;
  emptyPhrases: number;
  writtenBarlines: number;
}

export interface RunReading {
  /** Breath positions are known for every bar with syllables. */
  complete: boolean;
  runCount: number;
  runs: number[];
  runsTruncated: boolean;
  lengthStats: Stats;
  longestRun: number | null;
  /** Runs of 24 or more syllables, the stated long-run mark. */
  longRuns: number;
}

export interface BreathReading {
  breaths: number;
  barsStatingBreaths: number;
  barsWithBreaths: number;
  breathsPerBar: number | null;
  breathsPerHundredSyllables: number | null;
  internalBreathBars: number;
  pauses: number;
  barsStatingPauses: number;
  barsWithPauses: number;
  statedPauseBeats: number;
  barsStatingPauseBeats: number;
  /**
   * Share of the written beats stated as pause, only where every
   * pause-bearing bar states its pause length; null otherwise.
   */
  pauseShareOfBeats: number | null;
  runsBetweenBreaths: RunReading;
}

export interface PlacementReading {
  barsStatingStart: number;
  downbeatEntries: number;
  pickupEntries: number;
  lateEntries: number;
  offbeatEntries: number;
  meanStartBeat: number | null;
  startUse: { startBeat: number; bars: number }[];
}

export interface TempoReading {
  bpm: number | null;
  secondsPerBeat: number | null;
  totalBeats: number;
  durationSeconds: number | null;
  syllablesPerSecond: number | null;
  breathsPerMinute: number | null;
  meanPhraseSeconds: number | null;
}

export interface FlowPattern {
  length: number;
  values: number[];
  occurrences: number;
  firstBar: number;
  /** Bars covered by an occurrence, overlaps counted once. */
  coveredBars: number;
}

export interface PatternReading {
  lengthsRead: number[];
  syllablePatterns: FlowPattern[];
  syllablePatternCount: number;
  phrasePatterns: FlowPattern[];
  phrasePatternCount: number;
  truncated: boolean;
  repeatedSyllableValues: {
    syllables: number;
    bars: number;
    share: number | null;
  }[];
}

export interface FlowGroup {
  key: string;
  label: string | null;
  kind: SectionKindName | null;
  bars: number;
  firstBar: number;
  lastBar: number;
  /** Separate runs of this group in the sequence. */
  runs: number;
  syllables: number;
  meanDensityPerBar: number | null;
  breaths: number;
  phrases: number;
}

export interface GroupReading {
  groups: FlowGroup[];
  groupCount: number;
  truncated: boolean;
}

export interface VoiceReading extends GroupReading {
  unattributedBars: number;
  /** Consecutive stated-voice bars where the voice changes. */
  alternations: number;
  longestVoiceRun: number | null;
}

export interface MarkReading {
  held: number;
  emphasis: number;
  asides: number;
  asideSyllables: number;
  barsStatingMarks: number;
  heldPerHundredSyllables: number | null;
  emphasisPerHundredSyllables: number | null;
  emphasisWordUse: { word: string; count: number }[];
  heldWordUse: { word: string; count: number }[];
  usesTruncated: boolean;
}

function buildDensity(
  bars: readonly FlowBar[],
  switchShare: number,
  beatsPerBar: number,
): DensityReading {
  const stated = bars.filter((bar) => bar.densityPerBar !== null);
  const values = stated.map((bar) => bar.densityPerBar as number);
  const steps: DensityStep[] = [];
  for (let i = 1; i < stated.length; i += 1) {
    const from = values[i - 1];
    const to = values[i];
    const delta = round4(to - from);
    const ratio = from === 0 ? null : round4(to / from);
    const relativeChange = from === 0 ? null : round4(delta / from);
    const isSwitch =
      (from === 0) !== (to === 0) ||
      (relativeChange !== null &&
        Math.abs(relativeChange) >= switchShare - EPS);
    steps.push({
      fromBar: stated[i - 1].index,
      toBar: stated[i].index,
      fromDensity: from,
      toDensity: to,
      delta,
      ratio,
      relativeChange,
      direction: delta > EPS ? "rising" : delta < -EPS ? "falling" : "same",
      isSwitch,
    });
  }
  const switches = steps.filter((step) => step.isSwitch);
  const segments: DensitySegment[] = [];
  let segmentStart = 0;
  const closeSegment = (endExclusive: number) => {
    if (endExclusive <= segmentStart) return;
    const slice = stated.slice(segmentStart, endExclusive);
    const meanDensity =
      slice.reduce((sum, bar) => sum + (bar.densityPerBar as number), 0) /
      slice.length;
    segments.push({
      startBar: slice[0].index,
      endBar: slice[slice.length - 1].index,
      bars: slice.length,
      syllables: slice.reduce(
        (sum, bar) => sum + (bar.syllables as number),
        0,
      ),
      meanDensityPerBar: round4(meanDensity),
      band: densityBandOf(meanDensity / beatsPerBar),
    });
  };
  steps.forEach((step, stepIndex) => {
    if (step.isSwitch) {
      closeSegment(stepIndex + 1);
      segmentStart = stepIndex + 1;
    }
  });
  closeSegment(stated.length);

  const stats = statsOf(values);
  const peakBars =
    stats.max === null
      ? []
      : stated
          .filter((bar) => bar.densityPerBar === stats.max)
          .map((bar) => bar.index);
  const valleyBars =
    stats.min === null
      ? []
      : stated
          .filter((bar) => bar.densityPerBar === stats.min)
          .map((bar) => bar.index);
  const firstPeakAt =
    stats.max === null ? -1 : values.indexOf(stats.max);
  const halfAt = Math.floor(values.length / 2);
  const firstHalf = values.slice(0, halfAt);
  const secondHalf = values.slice(halfAt);
  const meanOf = (slice: readonly number[]) =>
    slice.length === 0
      ? null
      : round4(slice.reduce((sum, value) => sum + value, 0) / slice.length);
  const firstMean = meanOf(firstHalf);
  const secondMean = meanOf(secondHalf);
  const signs = steps
    .map((step) => step.direction)
    .filter((direction) => direction !== "same");
  let directionChanges = 0;
  for (let i = 1; i < signs.length; i += 1) {
    if (signs[i] !== signs[i - 1]) directionChanges += 1;
  }
  let bandChanges = 0;
  for (let i = 1; i < stated.length; i += 1) {
    if (stated[i].band !== stated[i - 1].band) bandChanges += 1;
  }
  return {
    statedBars: stated.length,
    complete: stated.length === bars.length && bars.length > 0,
    valuesPerBar: values,
    valuesPerBeat: stated.map((bar) => bar.densityPerBeat as number),
    shape: shapeOfDensity(values),
    stats,
    net:
      values.length < 2
        ? null
        : round4(values[values.length - 1] - values[0]),
    travel:
      steps.length === 0
        ? null
        : round4(
            steps.reduce((sum, step) => sum + Math.abs(step.delta), 0),
          ),
    directions: {
      rising: steps.filter((step) => step.direction === "rising").length,
      falling: steps.filter((step) => step.direction === "falling").length,
      same: steps.filter((step) => step.direction === "same").length,
    },
    directionChanges,
    steps: steps.slice(0, MAX_FLOW_STEPS_LISTED),
    stepCount: steps.length,
    stepsTruncated: steps.length > MAX_FLOW_STEPS_LISTED,
    peakBars,
    valleyBars,
    peakPosition:
      firstPeakAt < 0 || values.length < 2
        ? null
        : round4(firstPeakAt / (values.length - 1)),
    halves: {
      firstMean,
      secondMean,
      difference:
        firstMean === null || secondMean === null
          ? null
          : round4(secondMean - firstMean),
    },
    bandUse: DENSITY_BANDS.map((band) => {
      const count = stated.filter((bar) => bar.band === band).length;
      return { band, bars: count, share: share(count, stated.length) };
    }).filter((use) => use.bars > 0),
    bandChanges,
    switchShare,
    switches: switches.slice(0, MAX_FLOW_STEPS_LISTED),
    switchCount: switches.length,
    switchesPerEightBars:
      stated.length === 0
        ? null
        : round4((switches.length / stated.length) * 8),
    largestRatio: (() => {
      const ratios = steps
        .map((step) => step.ratio)
        .filter((ratio): ratio is number => ratio !== null);
      return ratios.length === 0 ? null : Math.max(...ratios);
    })(),
    smallestRatio: (() => {
      const ratios = steps
        .map((step) => step.ratio)
        .filter((ratio): ratio is number => ratio !== null);
      return ratios.length === 0 ? null : Math.min(...ratios);
    })(),
    segments: segments.slice(0, MAX_FLOW_GROUPS_LISTED),
    segmentCount: segments.length,
    segmentsTruncated: segments.length > MAX_FLOW_GROUPS_LISTED,
    longestSegmentBars:
      segments.length === 0
        ? null
        : Math.max(...segments.map((segment) => segment.bars)),
  };
}

function buildPhrases(bars: readonly FlowBar[]): PhraseReading {
  const phrases = bars.flatMap((bar) => bar.phrases);
  const lengths = phrases.map((phrase) => phrase.syllables);
  const lengthCounts = new Map<number, number>();
  for (const length of lengths) {
    lengthCounts.set(length, (lengthCounts.get(length) ?? 0) + 1);
  }
  const boundaryCounts = new Map<PhraseBoundary, number>();
  for (const phrase of phrases) {
    boundaryCounts.set(
      phrase.boundaryAfter,
      (boundaryCounts.get(phrase.boundaryAfter) ?? 0) + 1,
    );
  }
  let early = 0;
  let middle = 0;
  let late = 0;
  let shareSum = 0;
  let internalBoundaries = 0;
  for (const bar of bars) {
    const phraseTotal = bar.phrases.reduce(
      (sum, phrase) => sum + phrase.syllables,
      0,
    );
    let cumulative = 0;
    bar.phrases.forEach((phrase, phraseIndex) => {
      cumulative += phrase.syllables;
      if (phraseIndex === bar.phrases.length - 1 || phraseTotal === 0) {
        return;
      }
      const endShare = cumulative / phraseTotal;
      internalBoundaries += 1;
      shareSum += endShare;
      if (endShare < 1 / 3) early += 1;
      else if (endShare <= 2 / 3) middle += 1;
      else late += 1;
    });
  }
  const crossing = phrases.filter(
    (phrase) => phrase.crossesBarline === true,
  ).length;
  const crossingKnown = phrases.filter(
    (phrase) => phrase.crossesBarline !== null,
  ).length;
  const longest =
    phrases.length === 0
      ? null
      : phrases.reduce((best, phrase) =>
          phrase.syllables > best.syllables ? phrase : best,
        );
  const shortest =
    phrases.length === 0
      ? null
      : phrases.reduce((best, phrase) =>
          phrase.syllables < best.syllables ? phrase : best,
        );
  return {
    phraseCount: phrases.length,
    phrasesListed: Math.min(phrases.length, MAX_FLOW_PHRASES_LISTED),
    phrasesTruncated: phrases.length > MAX_FLOW_PHRASES_LISTED,
    complete:
      bars.length > 0 && bars.every((bar) => bar.phrasesKnown),
    barsWithPhrases: bars.filter((bar) => bar.phrases.length > 0).length,
    lengthStats: statsOf(lengths),
    lengthUse: [...lengthCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, MAX_FLOW_GROUPS_LISTED)
      .map(([syllables, count]) => ({
        syllables,
        phrases: count,
        share: share(count, phrases.length),
      })),
    longestPhrase:
      longest === null
        ? null
        : { barIndex: longest.barIndex, syllables: longest.syllables },
    shortestPhrase:
      shortest === null
        ? null
        : { barIndex: shortest.barIndex, syllables: shortest.syllables },
    boundaryUse: [...boundaryCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([boundary, count]) => ({ boundary, count })),
    caesura: {
      internalBoundaries,
      early,
      middle,
      late,
      meanShare:
        internalBoundaries === 0
          ? null
          : round4(shareSum / internalBoundaries),
    },
    crossingPhrases: crossing,
    crossingShare: share(crossing, crossingKnown),
    phrasesPerBar: share(phrases.length, bars.length),
    emptyPhrases: bars.reduce((sum, bar) => sum + bar.emptyPhrases, 0),
    writtenBarlines: bars.reduce(
      (sum, bar) => sum + bar.writtenBarlines,
      0,
    ),
  };
}

function buildRuns(bars: readonly FlowBar[]): RunReading {
  // A run is syllables between written breath marks, carried
  // across bar ends and written pauses. It is complete only where
  // every bar with syllables shows its breath positions: markup
  // phrases, or a stated breath count of zero. A stated count
  // above zero without positions, or no statement at all, leaves
  // the run lengths unknown rather than long.
  let complete = bars.length > 0;
  const runs: number[] = [];
  let current = 0;
  let started = false;
  for (const bar of bars) {
    if (bar.syllables === null) {
      complete = false;
      continue;
    }
    if (bar.syllables === 0) continue;
    const breathBoundaries = bar.phrases.filter(
      (phrase) => phrase.boundaryAfter === "breath",
    ).length;
    const breathPositionsKnown =
      bar.phrasesEstimated ||
      bar.breaths === 0 ||
      (bar.breaths !== null && breathBoundaries === bar.breaths);
    if (bar.phrasesKnown && bar.phrases.length > 0 && breathPositionsKnown) {
      for (const phrase of bar.phrases) {
        current += phrase.syllables;
        started = true;
        if (phrase.boundaryAfter === "breath") {
          runs.push(current);
          current = 0;
          started = false;
        }
      }
    } else if (bar.breaths === 0) {
      current += bar.syllables;
      started = true;
    } else {
      complete = false;
    }
  }
  if (started && current > 0) runs.push(current);
  const shown = complete ? runs : [];
  return {
    complete,
    runCount: shown.length,
    runs: shown.slice(0, MAX_FLOW_STEPS_LISTED),
    runsTruncated: shown.length > MAX_FLOW_STEPS_LISTED,
    lengthStats: statsOf(shown),
    longestRun: shown.length === 0 ? null : Math.max(...shown),
    longRuns: shown.filter((run) => run >= 24).length,
  };
}

function buildBreath(
  bars: readonly FlowBar[],
  totalSyllables: number,
  totalBeats: number,
): BreathReading {
  const statingBreaths = bars.filter((bar) => bar.breaths !== null);
  const statingPauses = bars.filter((bar) => bar.pauses !== null);
  const breaths = statingBreaths.reduce(
    (sum, bar) => sum + (bar.breaths as number),
    0,
  );
  const pauses = statingPauses.reduce(
    (sum, bar) => sum + (bar.pauses as number),
    0,
  );
  const statingPauseBeats = bars.filter((bar) => bar.pauseBeats !== null);
  const statedPauseBeats = statingPauseBeats.reduce(
    (sum, bar) => sum + (bar.pauseBeats as number),
    0,
  );
  const pauseBarsCovered =
    bars.length > 0 &&
    bars.every(
      (bar) =>
        bar.pauses !== null &&
        (bar.pauses === 0 || bar.pauseBeats !== null),
    );
  return {
    breaths,
    barsStatingBreaths: statingBreaths.length,
    barsWithBreaths: statingBreaths.filter(
      (bar) => (bar.breaths as number) > 0,
    ).length,
    breathsPerBar: share(breaths, statingBreaths.length),
    breathsPerHundredSyllables:
      totalSyllables === 0
        ? null
        : round4((breaths / totalSyllables) * 100),
    internalBreathBars: bars.filter((bar) =>
      bar.phrases.some(
        (phrase, phraseIndex) =>
          phrase.boundaryAfter === "breath" &&
          phraseIndex < bar.phrases.length - 1,
      ),
    ).length,
    pauses,
    barsStatingPauses: statingPauses.length,
    barsWithPauses: statingPauses.filter(
      (bar) => (bar.pauses as number) > 0,
    ).length,
    statedPauseBeats: round4(statedPauseBeats),
    barsStatingPauseBeats: statingPauseBeats.length,
    pauseShareOfBeats:
      pauseBarsCovered && statingPauseBeats.length > 0 && totalBeats > 0
        ? round4(statedPauseBeats / totalBeats)
        : null,
    runsBetweenBreaths: buildRuns(bars),
  };
}

function buildPlacement(bars: readonly FlowBar[]): PlacementReading {
  const stating = bars.filter((bar) => bar.startBeat !== null);
  const useCounts = new Map<number, number>();
  for (const bar of stating) {
    const start = bar.startBeat as number;
    useCounts.set(start, (useCounts.get(start) ?? 0) + 1);
  }
  return {
    barsStatingStart: stating.length,
    downbeatEntries: stating.filter((bar) => bar.startBeat === 0).length,
    pickupEntries: stating.filter((bar) => bar.pickup).length,
    lateEntries: stating.filter(
      (bar) => (bar.startBeat as number) > 0,
    ).length,
    offbeatEntries: stating.filter(
      (bar) => Math.abs((bar.startBeat as number) % 1) > EPS,
    ).length,
    meanStartBeat:
      stating.length === 0
        ? null
        : round4(
            stating.reduce(
              (sum, bar) => sum + (bar.startBeat as number),
              0,
            ) / stating.length,
          ),
    startUse: [...useCounts.entries()]
      .sort((a, b) => a[0] - b[0])
      .slice(0, MAX_FLOW_GROUPS_LISTED)
      .map(([startBeat, count]) => ({ startBeat, bars: count })),
  };
}

function findPatterns(
  sequence: readonly { value: number; barIndex: number }[],
  lengths: readonly number[],
  requireConsecutiveBars: boolean,
): FlowPattern[] {
  const found = new Map<
    string,
    { values: number[]; starts: number[]; covered: Set<number> }
  >();
  for (const length of lengths) {
    for (let i = 0; i + length <= sequence.length; i += 1) {
      const slice = sequence.slice(i, i + length);
      if (
        requireConsecutiveBars &&
        slice.some(
          (entry, offset) =>
            offset > 0 && entry.barIndex !== slice[0].barIndex + offset,
        )
      ) {
        continue;
      }
      const values = slice.map((entry) => entry.value);
      const key = `${length}:${values.join(",")}`;
      const existing = found.get(key) ?? {
        values,
        starts: [],
        covered: new Set<number>(),
      };
      existing.starts.push(slice[0].barIndex);
      for (const entry of slice) existing.covered.add(entry.barIndex);
      found.set(key, existing);
    }
  }
  return [...found.values()]
    .filter((pattern) => pattern.starts.length >= 2)
    .map((pattern) => ({
      length: pattern.values.length,
      values: pattern.values,
      occurrences: pattern.starts.length,
      firstBar: pattern.starts[0],
      coveredBars: pattern.covered.size,
    }))
    .sort(
      (a, b) =>
        b.occurrences - a.occurrences ||
        b.length - a.length ||
        a.firstBar - b.firstBar,
    );
}

function buildPatterns(
  bars: readonly FlowBar[],
  lengths: readonly number[],
): PatternReading {
  const syllableSequence = bars
    .filter((bar) => bar.syllables !== null)
    .map((bar) => ({
      value: bar.syllables as number,
      barIndex: bar.index,
    }));
  const phraseSequence = bars.flatMap((bar) =>
    bar.phrases.map((phrase) => ({
      value: phrase.syllables,
      barIndex: bar.index,
    })),
  );
  const syllablePatterns = findPatterns(syllableSequence, lengths, true);
  const phrasePatterns = findPatterns(phraseSequence, lengths, false);
  const valueCounts = new Map<number, number>();
  for (const entry of syllableSequence) {
    valueCounts.set(entry.value, (valueCounts.get(entry.value) ?? 0) + 1);
  }
  return {
    lengthsRead: [...lengths],
    syllablePatterns: syllablePatterns.slice(0, MAX_FLOW_PATTERNS_LISTED),
    syllablePatternCount: syllablePatterns.length,
    phrasePatterns: phrasePatterns.slice(0, MAX_FLOW_PATTERNS_LISTED),
    phrasePatternCount: phrasePatterns.length,
    truncated:
      syllablePatterns.length > MAX_FLOW_PATTERNS_LISTED ||
      phrasePatterns.length > MAX_FLOW_PATTERNS_LISTED,
    repeatedSyllableValues: [...valueCounts.entries()]
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, MAX_FLOW_GROUPS_LISTED)
      .map(([syllables, count]) => ({
        syllables,
        bars: count,
        share: share(count, syllableSequence.length),
      })),
  };
}

function buildGroups(
  bars: readonly FlowBar[],
  keyOf: (bar: FlowBar) => string | null,
  labelOf: (bar: FlowBar) => string | null,
  kindOf: ((bar: FlowBar) => SectionKindName | null) | null,
): GroupReading {
  const groups = new Map<string, FlowGroup & { densitySum: number; densityBars: number }>();
  let previousKey: string | null = null;
  for (const bar of bars) {
    const key = keyOf(bar);
    if (key === null) {
      previousKey = null;
      continue;
    }
    let group = groups.get(key);
    if (group === undefined) {
      group = {
        key,
        label: labelOf(bar),
        kind: kindOf === null ? null : kindOf(bar),
        bars: 0,
        firstBar: bar.index,
        lastBar: bar.index,
        runs: 0,
        syllables: 0,
        meanDensityPerBar: null,
        breaths: 0,
        phrases: 0,
        densitySum: 0,
        densityBars: 0,
      };
      groups.set(key, group);
    }
    if (previousKey !== key) group.runs += 1;
    previousKey = key;
    group.bars += 1;
    group.lastBar = bar.index;
    group.syllables += bar.syllables ?? 0;
    group.breaths += bar.breaths ?? 0;
    group.phrases += bar.phrases.length;
    if (bar.densityPerBar !== null) {
      group.densitySum += bar.densityPerBar;
      group.densityBars += 1;
    }
  }
  const listed = [...groups.values()]
    .sort((a, b) => a.firstBar - b.firstBar)
    .map(({ densitySum, densityBars, ...group }) => ({
      ...group,
      meanDensityPerBar:
        densityBars === 0 ? null : round4(densitySum / densityBars),
    }));
  return {
    groups: listed.slice(0, MAX_FLOW_GROUPS_LISTED),
    groupCount: listed.length,
    truncated: listed.length > MAX_FLOW_GROUPS_LISTED,
  };
}

function wordUse(words: readonly string[]): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const word of words) {
    const key = word.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, MAX_FLOW_USES_LISTED)
    .map(([word, count]) => ({ word, count }));
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedFlowShape {
  id: string;
  name: string;
  /** The operational definition a match was checked against. */
  definition: string;
}

export const NAMED_FLOW_SHAPES: readonly NamedFlowShape[] = [
  { id: "steady-density", name: "steady density", definition: "At least three stated bars and no step meets the stated switch share." },
  { id: "rising-density", name: "rising density", definition: "Density never falls and rises at least once across the stated bars." },
  { id: "falling-density", name: "falling density", definition: "Density never rises and falls at least once across the stated bars." },
  { id: "arch-density", name: "arch density", definition: "Density rises, turns once, and falls across the stated bars." },
  { id: "valley-density", name: "valley density", definition: "Density falls, turns once, and rises across the stated bars." },
  { id: "alternating-density", name: "alternating density", definition: "Every density step changes direction, at least four steps in a row." },
  { id: "density-switch", name: "density switch present", definition: "At least one step meets the stated switch share, or steps into or out of a rest bar." },
  { id: "doubling-step", name: "doubling step", definition: "A step at least doubles the density per bar." },
  { id: "halving-step", name: "halving step", definition: "A step at most halves the density per bar, rest bars apart." },
  { id: "rest-bar", name: "rest bar present", definition: "At least one stated bar carries no syllables." },
  { id: "pickup-entry", name: "pickup entry", definition: "At least one bar states a start beat before its downbeat." },
  { id: "offbeat-entry", name: "offbeat entry", definition: "At least one bar states a fractional start beat." },
  { id: "internal-breath-most-bars", name: "internal breath in most bars", definition: "More than half the bars carry a breath mark before their final phrase." },
  { id: "long-written-run", name: "long written run", definition: "A run of 24 or more syllables stands between written breath marks, in a complete run reading." },
  { id: "phrases-cross-barlines", name: "phrases cross barlines", definition: "At least one phrase is still sounding at a barline under the even-spread reading." },
  { id: "pause-marked", name: "pause marked", definition: "At least one written pause is stated." },
  { id: "aside-marked", name: "aside marked", definition: "At least one aside is stated apart from the main line." },
  { id: "emphasis-marked", name: "emphasis marked", definition: "At least one emphasis is stated in the writing." },
  { id: "held-marked", name: "held marked", definition: "At least one held word is stated in the writing." },
  { id: "voice-alternation", name: "voice alternation", definition: "Consecutive bars state different voices at least once." },
  { id: "repeated-syllable-pattern", name: "repeated syllable pattern", definition: "A syllable-count sequence of a read length occurs at least twice in consecutive bars." },
  { id: "repeated-phrase-pattern", name: "repeated phrase pattern", definition: "A phrase-length sequence of a read length occurs at least twice." },
  { id: "section-return", name: "section return", definition: "A section label returns after other bars have stood between its runs." },
  { id: "single-bar", name: "single bar", definition: "Exactly one bar is read." },
  { id: "no-stated-syllables", name: "no stated syllables", definition: "Bars are read and none states a syllable count or text." },
];

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface FlowReading {
  /** Bars the caller supplied, before any cap. */
  requestedBars: number;
  truncated: boolean;
  bars: FlowBar[];
  unread: UnreadFlowInput[];
  barCount: number;
  /** Bars as played when stated repeats are expanded. */
  expandedBarCount: number;
  beatsPerBar: number;
  totalSyllables: number;
  estimatedBars: number;
  totalWords: number | null;
  totalSpanBars: number;
  distinctSections: number;
  distinctVoices: number;
  density: DensityReading;
  phrases: PhraseReading;
  breath: BreathReading;
  placement: PlacementReading;
  tempo: TempoReading;
  patterns: PatternReading;
  bySection: GroupReading;
  byKind: GroupReading;
  byVoice: VoiceReading;
  marks: MarkReading;
  /** Named shapes matched exactly, all of them. */
  namedShapes: NamedFlowShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeFlow(
  input: readonly FlowInput[] | string,
  options: FlowOptions = {},
): FlowReading {
  const assumptions: string[] = [];
  let beatsPerBar = 4;
  if (options.beatsPerBar !== undefined) {
    if (
      Number.isInteger(options.beatsPerBar) &&
      options.beatsPerBar >= 1 &&
      options.beatsPerBar <= 16
    ) {
      beatsPerBar = options.beatsPerBar;
    } else {
      assumptions.push(
        "The beats-per-bar value sits outside 1 to 16 and was set " +
          "aside; bars are read four beats long.",
      );
    }
  } else {
    assumptions.push(
      "No beats-per-bar was stated, so bars are read four beats " +
        "long; densities per beat and phrase placement stand on " +
        "that stated reading.",
    );
  }
  let switchShare = 0.25;
  if (options.switchShare !== undefined) {
    if (
      Number.isFinite(options.switchShare) &&
      options.switchShare > 0 &&
      options.switchShare <= 2
    ) {
      switchShare = options.switchShare;
    } else {
      assumptions.push(
        "The switch share sits outside (0, 2] and was set aside; " +
          "the stated default of a quarter is read.",
      );
    }
  }
  let patternLengths = [2, 3, 4];
  if (options.patternLengths !== undefined) {
    const usable = [
      ...new Set(
        options.patternLengths.filter(
          (length) =>
            Number.isInteger(length) && length >= 2 && length <= 12,
        ),
      ),
    ].sort((a, b) => a - b);
    if (usable.length !== options.patternLengths.length) {
      assumptions.push(
        "Pattern lengths outside 2 to 12, or repeated, were set " +
          "aside; the lengths read are named in the pattern reading.",
      );
    }
    patternLengths = usable;
  }
  let bpm: number | null = null;
  if (options.bpm !== undefined && options.bpm !== null) {
    if (
      Number.isFinite(options.bpm) &&
      options.bpm > 0 &&
      options.bpm <= 400
    ) {
      bpm = options.bpm;
    } else {
      assumptions.push(
        "The tempo sits outside the range this reading takes in " +
          "and was set aside; time fields stay unstated.",
      );
    }
  }

  const normalized = normalize(input, beatsPerBar);
  const bars = normalized.bars;
  assumptions.push(...normalized.assumptions);

  const totalSyllables = bars.reduce(
    (sum, bar) => sum + (bar.syllables ?? 0),
    0,
  );
  const estimatedBars = bars.filter(
    (bar) => bar.syllablesEstimated,
  ).length;
  if (estimatedBars > 0) {
    assumptions.push(
      `Syllables in ${estimatedBars} of ${bars.length} bars are ` +
        "estimated from spelling; stated counts supersede the " +
        "estimate where they stand.",
    );
  }
  const unstatedBars = bars.filter((bar) => bar.syllables === null).length;
  if (unstatedBars > 0) {
    assumptions.push(
      `${unstatedBars} ${unstatedBars === 1 ? "bar states" : "bars state"} ` +
        "no syllables; the density arc reads the stated bars in " +
        "order and fills in none of the rest.",
    );
  }
  const breathUnstated = bars.filter(
    (bar) => bar.breaths === null && (bar.syllables ?? 0) > 0,
  ).length;
  if (breathUnstated > 0) {
    assumptions.push(
      `Breath marks are unstated for ${breathUnstated} ` +
        `${breathUnstated === 1 ? "bar" : "bars"} with syllables, so ` +
        "the run reading between breath marks is incomplete rather " +
        "than treating the silence as a long run.",
    );
  }
  if (bars.some((bar) => bar.phrases.length > 0)) {
    assumptions.push(
      "Phrase placement spreads each bar's phrase syllables evenly " +
        "across its stated span from its stated start beat, or the " +
        "downbeat where none is stated; crossing counts stand on " +
        "that reading, and performed timing is not modeled.",
    );
  }
  if (bpm === null && bars.length > 0) {
    assumptions.push(
      "No usable tempo was stated, so time fields are unstated; " +
        "beat and bar readings stand on their own.",
    );
  }

  const density = buildDensity(bars, switchShare, beatsPerBar);
  const phrases = buildPhrases(bars);
  const totalSpanBars = round4(
    bars.reduce((sum, bar) => sum + bar.barsSpan, 0),
  );
  const totalBeats = round4(totalSpanBars * beatsPerBar);
  const breath = buildBreath(bars, totalSyllables, totalBeats);
  const placement = buildPlacement(bars);
  const patterns = buildPatterns(bars, patternLengths);
  const bySection = buildGroups(
    bars,
    (bar) => (bar.section ?? bar.label)?.toLowerCase() ?? null,
    (bar) => bar.section ?? bar.label,
    (bar) => bar.kind,
  );
  const byKind = buildGroups(
    bars,
    (bar) =>
      bar.kind === "custom" || bar.kind === "unlabeled"
        ? `${bar.kind}:${(bar.section ?? bar.label ?? "").toLowerCase()}`
        : bar.kind,
    (bar) => bar.section ?? bar.label,
    (bar) => bar.kind,
  );
  const voiceGroups = buildGroups(
    bars,
    (bar) => bar.voice?.toLowerCase() ?? null,
    (bar) => bar.voice,
    null,
  );
  let alternations = 0;
  let longestVoiceRun: number | null = null;
  let voiceRun = 0;
  let previousVoice: string | null = null;
  for (const bar of bars) {
    const voice = bar.voice?.toLowerCase() ?? null;
    if (voice === null) {
      voiceRun = 0;
      previousVoice = null;
      continue;
    }
    if (previousVoice !== null && voice !== previousVoice) {
      alternations += 1;
      voiceRun = 1;
    } else {
      voiceRun += 1;
    }
    previousVoice = voice;
    longestVoiceRun =
      longestVoiceRun === null
        ? voiceRun
        : Math.max(longestVoiceRun, voiceRun);
  }
  const byVoice: VoiceReading = {
    ...voiceGroups,
    unattributedBars: bars.filter((bar) => bar.voice === null).length,
    alternations,
    longestVoiceRun,
  };

  const statingMarks = bars.filter(
    (bar) => bar.held !== null || bar.emphasis !== null,
  );
  const held = bars.reduce((sum, bar) => sum + (bar.held ?? 0), 0);
  const emphasis = bars.reduce(
    (sum, bar) => sum + (bar.emphasis ?? 0),
    0,
  );
  const marks: MarkReading = {
    held,
    emphasis,
    asides: bars.reduce((sum, bar) => sum + (bar.asides ?? 0), 0),
    asideSyllables: bars.reduce(
      (sum, bar) => sum + (bar.asideSyllables ?? 0),
      0,
    ),
    barsStatingMarks: statingMarks.length,
    heldPerHundredSyllables:
      totalSyllables === 0
        ? null
        : round4((held / totalSyllables) * 100),
    emphasisPerHundredSyllables:
      totalSyllables === 0
        ? null
        : round4((emphasis / totalSyllables) * 100),
    emphasisWordUse: wordUse(normalized.emphasisWords),
    heldWordUse: wordUse(normalized.heldWords),
    usesTruncated:
      wordUse(normalized.emphasisWords).length >= MAX_FLOW_USES_LISTED ||
      wordUse(normalized.heldWords).length >= MAX_FLOW_USES_LISTED,
  };

  const secondsPerBeat = bpm === null ? null : round4(60 / bpm);
  const durationSeconds =
    secondsPerBeat === null ? null : round4(totalBeats * secondsPerBeat);
  const tempo: TempoReading = {
    bpm,
    secondsPerBeat,
    totalBeats,
    durationSeconds,
    syllablesPerSecond:
      durationSeconds === null || durationSeconds === 0
        ? null
        : round4(totalSyllables / durationSeconds),
    breathsPerMinute:
      bpm === null || totalBeats === 0 || breathUnstated > 0
        ? null
        : round4((breath.breaths / totalBeats) * bpm),
    meanPhraseSeconds:
      secondsPerBeat === null || phrases.phraseCount === 0
        ? null
        : round4(
            (totalBeats / phrases.phraseCount) * secondsPerBeat,
          ),
  };

  const matches = new Set<string>();
  if (density.statedBars >= 3 && density.switchCount === 0) {
    matches.add("steady-density");
  }
  if (density.shape === "rising") matches.add("rising-density");
  if (density.shape === "falling") matches.add("falling-density");
  if (density.shape === "arch") matches.add("arch-density");
  if (density.shape === "valley") matches.add("valley-density");
  if (density.shape === "alternating") matches.add("alternating-density");
  if (density.switchCount > 0) matches.add("density-switch");
  if (density.largestRatio !== null && density.largestRatio >= 2 - EPS) {
    matches.add("doubling-step");
  }
  if (
    density.smallestRatio !== null &&
    density.smallestRatio <= 0.5 + EPS &&
    density.smallestRatio > 0
  ) {
    matches.add("halving-step");
  }
  if (bars.some((bar) => bar.syllables === 0)) matches.add("rest-bar");
  if (placement.pickupEntries > 0) matches.add("pickup-entry");
  if (placement.offbeatEntries > 0) matches.add("offbeat-entry");
  if (bars.length > 0 && breath.internalBreathBars > bars.length / 2) {
    matches.add("internal-breath-most-bars");
  }
  if (breath.runsBetweenBreaths.longRuns > 0) {
    matches.add("long-written-run");
  }
  if (phrases.crossingPhrases > 0) matches.add("phrases-cross-barlines");
  if (breath.pauses > 0) matches.add("pause-marked");
  if (marks.asides > 0) matches.add("aside-marked");
  if (marks.emphasis > 0) matches.add("emphasis-marked");
  if (marks.held > 0) matches.add("held-marked");
  if (alternations > 0) matches.add("voice-alternation");
  if (patterns.syllablePatternCount > 0) {
    matches.add("repeated-syllable-pattern");
  }
  if (patterns.phrasePatternCount > 0) {
    matches.add("repeated-phrase-pattern");
  }
  if (bySection.groups.some((group) => group.runs >= 2)) {
    matches.add("section-return");
  }
  if (bars.length === 1) matches.add("single-bar");
  if (bars.length > 0 && density.statedBars === 0) {
    matches.add("no-stated-syllables");
  }
  const namedShapes = NAMED_FLOW_SHAPES.filter((shape) =>
    matches.has(shape.id),
  );

  const densityText =
    density.statedBars === 0
      ? "no stated syllables"
      : `density ${density.stats.min} to ${density.stats.max} ` +
        `syllables per bar, ${density.shape} in shape, ` +
        `${density.switchCount} ` +
        `${density.switchCount === 1 ? "switch" : "switches"} at the ` +
        `stated ${switchShare} share`;
  const label =
    bars.length === 0
      ? "No flow bars to read; unread input is counted as given."
      : `${bars.length} ${bars.length === 1 ? "bar" : "bars"} with ` +
        densityText +
        (phrases.phraseCount > 0
          ? `, ${phrases.phraseCount} written ` +
            `${phrases.phraseCount === 1 ? "phrase" : "phrases"}`
          : "") +
        (namedShapes.length > 0
          ? `; the flow matches ${namedShapes
              .map((shape) => shape.name)
              .join(", ")}`
          : "") +
        "; the flow is described, not graded.";

  const wordsKnown = bars.every((bar) => bar.words !== null);
  return {
    requestedBars: normalized.requestedBars,
    truncated: normalized.truncated,
    bars,
    unread: normalized.unread,
    barCount: bars.length,
    expandedBarCount: bars.reduce((sum, bar) => sum + bar.repeat, 0),
    beatsPerBar,
    totalSyllables,
    estimatedBars,
    totalWords:
      bars.length === 0 || !wordsKnown
        ? null
        : bars.reduce((sum, bar) => sum + (bar.words as number), 0),
    totalSpanBars,
    distinctSections: bySection.groupCount,
    distinctVoices: voiceGroups.groupCount,
    density,
    phrases,
    breath,
    placement,
    tempo,
    patterns,
    bySection,
    byKind,
    byVoice,
    marks,
    namedShapes,
    assumptions,
    label,
  };
}

/** Shorter name for describeFlow. */
export const describeFlowDepth = describeFlow;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedFlow {
  bars: FlowBarObject[];
  unread: UnreadFlowInput[];
  /** True when an expansion listed fewer bars than it counted. */
  truncated: boolean;
  description: string;
}

function barToObject(bar: FlowBar): FlowBarObject {
  const object: FlowBarObject = {};
  if (bar.text !== null) object.text = bar.text;
  else if (bar.syllables !== null) object.syllables = bar.syllables;
  if (bar.words !== null && bar.text === null) object.words = bar.words;
  if (bar.label !== null) object.label = bar.label;
  if (bar.section !== null) object.section = bar.section;
  if (bar.voice !== null) object.voice = bar.voice;
  if (bar.barsSpan !== 1) object.bars = bar.barsSpan;
  if (bar.text === null && bar.breaths !== null) {
    object.breaths = bar.breaths;
  }
  if (bar.text === null && bar.pauses !== null) object.pauses = bar.pauses;
  if (bar.pauseBeats !== null) object.pauseBeats = bar.pauseBeats;
  if (bar.startBeat !== null) object.startBeat = bar.startBeat;
  if (bar.text === null && bar.held !== null) object.held = bar.held;
  if (bar.text === null && bar.emphasis !== null) {
    object.emphasis = bar.emphasis;
  }
  if (bar.text === null && bar.asides !== null) object.asides = bar.asides;
  if (bar.text === null && bar.asideSyllables !== null) {
    object.asideSyllables = bar.asideSyllables;
  }
  if (bar.text === null && bar.phrasesKnown && bar.phrases.length > 0) {
    object.phrases = bar.phrases.map((phrase) => phrase.syllables);
  }
  if (bar.repeat !== 1) object.repeat = bar.repeat;
  return object;
}

/** Expand stated repeats into the bars as played, in order. */
export function expandFlowRepeats(
  input: readonly FlowInput[] | string,
  options: FlowOptions = {},
): TransformedFlow {
  const reading = describeFlow(input, options);
  const bars: FlowBarObject[] = [];
  for (const bar of reading.bars) {
    for (let play = 0; play < bar.repeat; play += 1) {
      if (bars.length >= MAX_EXPANDED_FLOW_BARS) break;
      const object = barToObject(bar);
      delete object.repeat;
      bars.push(object);
    }
    if (bars.length >= MAX_EXPANDED_FLOW_BARS) break;
  }
  return {
    bars,
    unread: reading.unread,
    truncated: reading.expandedBarCount > bars.length,
    description:
      `${reading.barCount} written bars expand to ` +
      `${reading.expandedBarCount} as played; each copy keeps its ` +
      "stated counts and marks.",
  };
}

/** The same bars in reverse order, repeats carried with them. */
export function reverseFlow(
  input: readonly FlowInput[] | string,
  options: FlowOptions = {},
): TransformedFlow {
  const reading = describeFlow(input, options);
  return {
    bars: [...reading.bars].reverse().map(barToObject),
    unread: reading.unread,
    truncated: false,
    description:
      `${reading.barCount} bars in reverse order; densities, ` +
      "phrases, and marks travel with their bars.",
  };
}

/**
 * Merge consecutive bars into groups of the stated size (the last
 * group may be shorter). Syllables, spans, breaths, and pauses add
 * where every bar in the group states them; lyric text joins with
 * a written barline so phrase boundaries survive without inventing
 * a breath. Label, section, and voice come from the group's first
 * bar and are named in the description.
 */
export function mergeFlowBars(
  input: readonly FlowInput[] | string,
  groupSize: number,
  options: FlowOptions = {},
): TransformedFlow {
  const reading = describeFlow(input, options);
  const size =
    Number.isInteger(groupSize) && groupSize >= 2 && groupSize <= 64
      ? groupSize
      : 2;
  const bars: FlowBarObject[] = [];
  for (let i = 0; i < reading.bars.length; i += size) {
    const group = reading.bars.slice(i, i + size);
    const object: FlowBarObject = {};
    const texts = group.map((bar) => bar.text);
    if (texts.every((text) => text !== null)) {
      object.text = texts.join(" | ");
    }
    if (group.every((bar) => bar.syllables !== null)) {
      object.syllables = group.reduce(
        (sum, bar) => sum + (bar.syllables as number),
        0,
      );
      if (object.text !== undefined) delete object.syllables;
    }
    if (group.every((bar) => bar.words !== null) && object.text === undefined) {
      object.words = group.reduce(
        (sum, bar) => sum + (bar.words as number),
        0,
      );
    }
    const span = group.reduce((sum, bar) => sum + bar.barsSpan, 0);
    if (span !== 1) object.bars = span;
    if (object.text === undefined) {
      if (group.every((bar) => bar.breaths !== null)) {
        object.breaths = group.reduce(
          (sum, bar) => sum + (bar.breaths as number),
          0,
        );
      }
      if (group.every((bar) => bar.pauses !== null)) {
        object.pauses = group.reduce(
          (sum, bar) => sum + (bar.pauses as number),
          0,
        );
      }
      if (group.every((bar) => bar.phrasesKnown)) {
        const phraseLengths = group.flatMap((bar) =>
          bar.phrases.map((phrase) => phrase.syllables),
        );
        if (phraseLengths.length > 0) object.phrases = phraseLengths;
      }
    }
    const first = group[0];
    if (first.label !== null) object.label = first.label;
    if (first.section !== null) object.section = first.section;
    if (first.voice !== null) object.voice = first.voice;
    if (first.startBeat !== null) object.startBeat = first.startBeat;
    bars.push(object);
  }
  return {
    bars,
    unread: reading.unread,
    truncated: false,
    description:
      `${reading.barCount} bars merged in groups of ${size} into ` +
      `${bars.length}; label, section, voice, and start beat come ` +
      "from each group's first bar.",
  };
}

export interface FlowComparison {
  pairedBars: number;
  unpairedA: number;
  unpairedB: number;
  sameSyllables: number;
  sameBand: number;
  meanAbsDensityDelta: number | null;
  maxAbsDensityDelta: number | null;
  /** Paired steps where both flows move the same direction. */
  sameDirectionSteps: number;
  pairedSteps: number;
  totalSyllablesA: number;
  totalSyllablesB: number;
  switchCountA: number;
  switchCountB: number;
  phraseCountA: number;
  phraseCountB: number;
  shapeA: DensityShape;
  shapeB: DensityShape;
  label: string;
}

/**
 * Compare two flows bar by bar in order. Positions pair up; extra
 * bars are counted unpaired. Deltas describe the pairing and rank
 * neither flow.
 */
export function compareFlows(
  a: readonly FlowInput[] | string,
  b: readonly FlowInput[] | string,
  options: FlowOptions = {},
): FlowComparison {
  const readingA = describeFlow(a, options);
  const readingB = describeFlow(b, options);
  const paired = Math.min(readingA.barCount, readingB.barCount);
  let sameSyllables = 0;
  let sameBand = 0;
  const deltas: number[] = [];
  for (let i = 0; i < paired; i += 1) {
    const barA = readingA.bars[i];
    const barB = readingB.bars[i];
    if (
      barA.syllables !== null &&
      barA.syllables === barB.syllables
    ) {
      sameSyllables += 1;
    }
    if (barA.band !== null && barA.band === barB.band) sameBand += 1;
    if (barA.densityPerBar !== null && barB.densityPerBar !== null) {
      deltas.push(Math.abs(barB.densityPerBar - barA.densityPerBar));
    }
  }
  let sameDirectionSteps = 0;
  let pairedSteps = 0;
  const stepsA = readingA.density.steps;
  const stepsB = readingB.density.steps;
  const stepPairs = Math.min(
    readingA.density.stepCount,
    readingB.density.stepCount,
    stepsA.length,
    stepsB.length,
  );
  for (let i = 0; i < stepPairs; i += 1) {
    pairedSteps += 1;
    if (stepsA[i].direction === stepsB[i].direction) {
      sameDirectionSteps += 1;
    }
  }
  return {
    pairedBars: paired,
    unpairedA: readingA.barCount - paired,
    unpairedB: readingB.barCount - paired,
    sameSyllables,
    sameBand,
    meanAbsDensityDelta:
      deltas.length === 0
        ? null
        : round4(deltas.reduce((sum, delta) => sum + delta, 0) / deltas.length),
    maxAbsDensityDelta:
      deltas.length === 0 ? null : round4(Math.max(...deltas)),
    sameDirectionSteps,
    pairedSteps,
    totalSyllablesA: readingA.totalSyllables,
    totalSyllablesB: readingB.totalSyllables,
    switchCountA: readingA.density.switchCount,
    switchCountB: readingB.density.switchCount,
    phraseCountA: readingA.phrases.phraseCount,
    phraseCountB: readingB.phrases.phraseCount,
    shapeA: readingA.density.shape,
    shapeB: readingB.density.shape,
    label:
      `${paired} paired bars, ${sameSyllables} with the same stated ` +
      `syllables and ${sameBand} in the same density band; the ` +
      "pairing is described, neither flow is graded.",
  };
}
