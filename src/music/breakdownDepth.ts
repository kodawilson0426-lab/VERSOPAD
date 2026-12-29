// VersoPad breakdown reading.
//
// Descriptive reading of the breakdown sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each breakdown stands, what stands before and after it, whether the
// written sequence places it after a drop, a build, a chorus,
// or something else, how much of the stated song the breakdowns carry
// as written and as played, how each return stands against the
// first breakdown and against the breakdown before it — wording, stated
// length, key, chords, voice, role, instruments, and cues, each
// only where stated — and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the breakdown companion to music/dropDepth.ts (the labeled
// drop a breakdown may stand after), music/buildDepth.ts (the labeled
// build it may stand before), music/chorusDepth.ts (the labeled
// chorus and how it returns), music/prechorusDepth.ts and
// music/postchorusDepth.ts (the labeled sections around a chorus),
// music/verseDepth.ts, music/bridgeDepth.ts,
// music/structureDepth.ts (section order as a whole, where a breakdown
// is one kind among many and drop and build are their own
// kinds beside it), and music/energyDepth.ts /
// music/tempoDepth.ts (stated intensity, layers, and tempo arcs).
// Here the subject is the labeled breakdown and the clearing it
// sits in — what it stands after and what stands after it — as
// written.
//
// Nothing here ranks a breakdown. A song with no breakdown, a breakdown opening
// the song, a breakdown that follows no drop, two breakdowns back to back,
// a breakdown longer than its drop, a breakdown that changes its wording
// at every return, a breakdown louder than the section before it, and
// a breakdown with no stated wording are all ordinary shapes with
// traditions behind them; this module names the shape and the
// counts and leaves the writing to the writer. There is no target
// length, no required return count, and no verdict on where a
// breakdown falls or what precedes or follows it.
//
// Honesty rules (same contract as music/dropDepth.ts,
// music/buildDepth.ts, music/chorusDepth.ts,
// music/postchorusDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled breakdown (the structureDepth
//     breakdown spellings: "Breakdown" and "Break", with qualifiers
//     and variant numbers)
//     or stated kind "breakdown" for, is read as a breakdown. Nothing is
//     promoted by position, repetition, falling stated intensity,
//     fewer stated layers, a stated cue, or wording alone: a drop,
//     build, chorus, post-chorus, hook, refrain, verse,
//     instrumental, solo, custom label, or unlabeled passage
//     standing after a drop — however quiet, sparse, or repeated
//     it is stated to be — keeps its own kind and is never folded
//     into the breakdown count, just as a breakdown is never folded into
//     the chorus, hook, or build count. A stated kind wins
//     over the label in both directions (a "Build" stated
//     kind "breakdown" is a breakdown; a "Breakdown" stated kind "chorus" is
//     not). A label outside the alias table ("Main Breakdown",
//     "Second Breakdown") is custom, kept verbatim, and is not read
//     as a breakdown until the writer states kind "breakdown" for it.
//   - Labels are kept verbatim. "Breakdown", "Final Breakdown", "Double
//     Breakdown", and "Breakdown 2" share the breakdown kind and differ as
//     labels; both facts are reported. A "Double Breakdown" label is
//     one written section; only a stated repeat count makes it
//     two plays.
//   - Lengths, starts, tempo, intensity, key, chords, voice,
//     role, instruments, layers, and cues are read only where
//     stated. A total that would need an unstated length is null,
//     with the known part reported separately and labeled as the
//     known part; no default breakdown length, tempo, meter, or song
//     length is assumed. Seconds derived from stated bars or
//     beats at a stated tempo are labeled derived and kept
//     beside, never instead of, a stated duration.
//   - A breakdown with no stated wording is described that way, never
//     as instrumental: wording may simply not have been written
//     down. Likewise an unstated instrument list says nothing
//     about what plays; instruments and cues are the writer's own
//     stated names, kept verbatim and matched case-insensitively.
//     A cue such as "half-time" or "stripped" is a stated name only
//     and never promotes its section to a breakdown.
//   - startBar is a 1-based bar number as written in a score
//     (bar 1 opens the song); startBeat and startSeconds are
//     elapsed from the song's start. Position shares over the
//     section sequence count written sections; played shares,
//     gaps, and totals expand stated repeats and say so. The two
//     are never mixed in one number.
//   - Repeat counts state total plays ("Breakdown x2" is the breakdown
//     played twice). The written sequence is the reading's
//     subject; the expanded sequence is available from
//     expandBreakdownRepeats and played totals are labeled as played.
//     A repeat count is a stated play count, not evidence that a
//     section is a breakdown.
//   - Variation between returns is read as written, at two
//     depths for wording and both are reported: exact text (case
//     and punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated breakdown
//     is the comparison reference for returns; that is an
//     ordering fact, not a claim that it is the original or
//     canonical form. Where a channel is unstated on either side
//     of a comparison, the comparison is unstated, not a claim of
//     sameness or of change. Breakdown words are counted as echoing
//     only against stated non-breakdown wording; where the rest of the
//     song states no wording, that comparison is unstated, not a
//     claim that no word echoes elsewhere. Wording shared with a
//     neighboring drop or chorus is likewise read only where
//     both sides state wording.
//   - Keys and chords are read as spelled, with the same table
//     bridgeDepth reads: a bare tonic ("A") states no mode and
//     none is assumed; "Eb major" and "D# major" are different
//     spellings of one tonic pitch class and are named that way.
//     A chord symbol the chord table cannot read is kept verbatim
//     and counted under its written symbol.
//   - Named shapes are exact matches under the stated
//     operational definitions. A match says the sequence has that
//     shape; it does not say the song belongs to a genre or a
//     tradition, and every match is listed.
//   - This module is pure: no I/O, no clock, no randomness, and
//     inputs are never mutated.

import { parseTimeSignature } from "../audio/music";
import { intervalSemitones } from "../engine/music";
import {
  chordIdentityOf,
  keyRelationOf,
  parseBridgeKey,
  type KeyRelation,
  type ParsedBridgeKey,
} from "./bridgeDepth";
import {
  commonClosingWords,
  commonOpeningWords,
  normalizeHookWords,
  wordEditDistance,
} from "./hookDepth";
import {
  classifySectionLabel,
  parseSectionChunk,
  parseStructureText,
  type SectionKindName,
} from "./structureDepth";

export type { KeyRelation, SectionKindName };
export { chordIdentityOf, keyRelationOf };

/** Sections read in one reading; more are counted, not read. */
export const MAX_BREAKDOWN_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_BREAKDOWN_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_BREAKDOWN_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_BREAKDOWN_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_BREAKDOWN_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_BREAKDOWN_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_BREAKDOWN_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_BREAKDOWN_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_BREAKDOWN_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_BREAKDOWN_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by breakdown material. */
export const MAX_BREAKDOWN_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside breakdown wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_BREAKDOWN_PHRASE_WORDS_READ = 120_000;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function meanRaw(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function mean(values: readonly number[]): number | null {
  const raw = meanRaw(values);
  return raw === null ? null : round4(raw);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return round4(
    sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2,
  );
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : round4(numerator / denominator);
}

function identityKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/* ------------------------------------------------------------------ */
/* Words, labels, keys                                                 */
/* ------------------------------------------------------------------ */

/**
 * Normalized words of a text: letter/number runs with internal
 * apostrophes kept, lowercased, curly apostrophes straightened —
 * the same normalization hookDepth reads hook wording with, so
 * the two readings count the same words.
 */
export const normalizeBreakdownWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function breakdownLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * True when a label as written is a breakdown label: the structureDepth
 * breakdown spelling ("Breakdown", with qualifiers and variant numbers). A
 * section merely standing after a drop is not a breakdown label, and
 * neither are a drop, build, chorus, hook, or a custom label
 * such as "Main Breakdown".
 */
export function isBreakdownLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "breakdown";
}

/** True when a label as written classifies as the drop kind. */
export function isDropLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "drop";
}

/** True when a label as written classifies as the build kind. */
export function isBuildLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "build";
}

/** True when a label as written classifies as the chorus kind. */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/** True when a label as written classifies as the verse kind. */
export function isVerseLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "verse";
}

/** True when a label as written is a hook label. */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/** A stated key as read for a breakdown section. */
export type ParsedBreakdownKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or
 * a bare tonic "A" (mode unstated, never assumed major). Returns
 * null when the text states no tonic this table can read; the
 * stated text is still kept verbatim on its section. The same
 * table bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseBreakdownKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface BreakdownSectionObject {
  /** Label as written, e.g. "Breakdown", "Verse 2", "Rain Room". */
  label?: string;
  /** Stated kind; wins over the label's classification when given. */
  kind?: string;
  /** Section wording as written; may span lines. */
  text?: string;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Stated lyric lines (0 is a stated count). */
  lines?: number;
  /** Stated lyric words (0 is a stated count). */
  words?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
  /** Stated intensity, on the writer's own scale. */
  intensity?: number;
  /** Stated tempo for this section, in beats per minute. */
  bpm?: number;
  /** Stated key as written, e.g. "Eb major", "Am", "F# dorian". */
  key?: string;
  /** Voice or singer label as assigned, kept verbatim. */
  voice?: string;
  /** Stated role, e.g. "lead", "group", "spoken", "chant". */
  role?: string;
  /** Chord symbols as written, in order. */
  chords?: readonly string[];
  /** Stated active instruments/layers by name, kept verbatim. */
  instruments?: readonly string[];
  /**
   * Stated layer count where instruments are not named. Where
   * both are stated, the named instruments are the count read
   * and the stated count is noted beside the reading when they
   * differ.
   */
  layers?: number;
  /**
   * Stated production cues in the writer's own words, e.g.
   * "half-time", "stripped", "piano only", "ad-libs". Read as stated
   * names only; no cue promotes a section to a breakdown.
   */
  cues?: readonly string[];
  /** 1-based bar number where the section starts, as written. */
  startBar?: number;
  /** Beats elapsed from the song's start to this section. */
  startBeat?: number;
  /** Seconds elapsed from the song's start to this section. */
  startSeconds?: number;
}

/**
 * One section of the stated sequence: a label string ("Breakdown",
 * "Verse:16", "Breakdown x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never a breakdown, wherever it stands.
 */
export type BreakdownInput = string | number | BreakdownSectionObject;

export interface BreakdownOptions {
  /** Tempo in beats per minute, for deriving seconds from lengths. */
  bpm?: number;
  /** Beats in one bar, for deriving seconds from bars. */
  beatsPerBar?: number;
  /** Time signature text, e.g. "4/4"; its numerator is beatsPerBar. */
  timeSignature?: string;
  /** Stated song length in bars, for placement shares. */
  songBars?: number;
  /** Stated song length in beats, for placement shares. */
  songBeats?: number;
  /** Stated song length in seconds, for placement shares. */
  songDurationSeconds?: number;
  /** Stated song title, read against the breakdown wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside breakdown
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Drop:4, Breakdown:8", bracketed
 * labels, arrows). Wording is not carried by this form; use
 * parseBreakdownDocument for a lyric document.
 */
export function parseBreakdownText(text: string): BreakdownSectionObject[] {
  return parseStructureText(text).map((section) => ({ ...section }));
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^\]]+)\]$/);
  if (bracket) return bracket[1].trim();
  const hash = line.match(/^#{1,6}\s+(.+)$/);
  if (hash) return hash[1].trim();
  const bold = line.match(/^\*\*(.+?)\*\*:?$/);
  if (bold) return bold[1].trim();
  const colon = line.match(/^([A-Za-z][A-Za-z' -]*\d*):$/);
  if (colon && classifySectionLabel(colon[1]).kind !== "custom") {
    return colon[1].trim();
  }
  if (
    line.length <= 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    classifySectionLabel(line).kind !== "custom"
  ) {
    return line;
  }
  return null;
}

/**
 * Read sections out of a lyric document: header lines — "[Breakdown]",
 * "# Verse 1", "**Final Breakdown (8 bars)**", a known label with a
 * colon ("Breakdown:"), or a bare known label in capitals ("BREAKDOWN") —
 * start sections, and the non-blank lines under each are kept as
 * that section's wording. A header may carry a bar count and a
 * repeat the way structure text does. Non-blank text before the
 * first header is one unlabeled opening section; a document with
 * no headers is one unlabeled section. Only sections the writer
 * labeled breakdown are breakdowns in the reading; a drop, build,
 * chorus, or unlabeled passage after a drop keeps its own kind.
 */
export function parseBreakdownDocument(text: string): BreakdownSectionObject[] {
  const sections: BreakdownSectionObject[] = [];
  let current: { object: BreakdownSectionObject; lines: string[] } | null = null;
  const flush = () => {
    if (current !== null) {
      if (current.lines.length > 0) {
        current.object.text = current.lines.join("\n");
      }
      sections.push(current.object);
      current = null;
    }
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const header = documentHeader(line);
    if (header !== null) {
      flush();
      const parsed = parseSectionChunk(header);
      current = {
        object: parsed === null ? { label: header } : { ...parsed },
        lines: [],
      };
      continue;
    }
    if (line === "") continue;
    if (current === null) {
      current = {
        object: { label: "(unlabeled opening)", kind: "unlabeled" },
        lines: [],
      };
    }
    current.lines.push(line);
  }
  flush();
  return sections;
}

/* ------------------------------------------------------------------ */
/* Normalized sections                                                 */
/* ------------------------------------------------------------------ */

export interface BreakdownSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Breakdown 2" → 2). */
  variant: number | null;
  /** True only for the breakdown kind, however it was stated. */
  isBreakdown: boolean;
  /** True when the label as written is a breakdown label. */
  breakdownLabel: boolean;
  /** True when the label as written is a drop label. */
  dropLabel: boolean;
  /** True when the label as written is a build label. */
  buildLabel: boolean;
  /** True when the label as written is a chorus label. */
  chorusLabel: boolean;
  /** True when the label as written is a hook label. */
  hookLabel: boolean;
  /** Wording verbatim as written; empty when none was stated. */
  text: string;
  lines: string[];
  /** Normalized words read, capped per section. */
  words: string[];
  /** Words the wording carries before the cap. */
  statedWordCount: number;
  wordsTruncated: boolean;
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  /** Line count: from the wording where stated, else as counted. */
  lineCount: number | null;
  /** Word count: from the wording where stated, else as counted. */
  wordCount: number | null;
  lineCountSource: "wording" | "stated" | null;
  wordCountSource: "wording" | "stated" | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
  intensity: number | null;
  bpm: number | null;
  /** Key text verbatim as written, else null. */
  key: string | null;
  /** Parsed key; null when unstated or not readable as a key. */
  parsedKey: ParsedBreakdownKey | null;
  voice: string | null;
  voiceKey: string | null;
  role: string | null;
  roleKey: string | null;
  /** Chord symbols verbatim as written, capped per section. */
  chords: string[];
  /** Chord identities, aligned with chords. */
  chordIdentities: string[];
  /** Chords stated before the cap. */
  statedChordCount: number;
  chordsTruncated: boolean;
  /** Instrument names verbatim, de-duplicated case-insensitively. */
  instruments: string[];
  /** Normalized instrument identities, aligned with instruments. */
  instrumentKeys: string[];
  /** Distinct instruments stated before the cap. */
  statedInstrumentCount: number;
  instrumentsTruncated: boolean;
  /**
   * Layer count read: the distinct named instruments where
   * stated, else the stated layers count, else null.
   */
  layerCount: number | null;
  layerCountSource: "instruments" | "stated" | null;
  /** Stated cues verbatim, de-duplicated case-insensitively. */
  cues: string[];
  cueKeys: string[];
  statedCueCount: number;
  cuesTruncated: boolean;
  startBar: number | null;
  startBeat: number | null;
  startSeconds: number | null;
  /** Channels this section states anything in. */
  channels: {
    wording: boolean;
    length: boolean;
    harmony: boolean;
    delivery: boolean;
    arrangement: boolean;
  };
}

export interface UnreadBreakdownInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: BreakdownSection[];
  unread: UnreadBreakdownInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function renderGiven(input: BreakdownInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.kind ?? "(empty object)";
}

function dedupeNames(
  names: readonly string[] | undefined,
  cap: number,
): { kept: string[]; keys: string[]; stated: number; truncated: boolean } {
  const seen = new Set<string>();
  const all: { name: string; key: string }[] = [];
  for (const raw of names ?? []) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name === "") continue;
    const key = identityKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    all.push({ name, key });
  }
  const kept = all.slice(0, cap);
  return {
    kept: kept.map((entry) => entry.name),
    keys: kept.map((entry) => entry.key),
    stated: all.length,
    truncated: all.length > kept.length,
  };
}

function normalize(input: readonly BreakdownInput[] | string): Normalized {
  const given: readonly BreakdownInput[] =
    typeof input === "string" ? parseBreakdownText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_BREAKDOWN_SECTIONS;
  const read = truncated ? given.slice(0, MAX_BREAKDOWN_SECTIONS) : given;
  const sections: BreakdownSection[] = [];
  const unread: UnreadBreakdownInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_BREAKDOWN_SECTIONS} sections was counted, not read; ` +
        "the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  const positive = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    noteUnusable(field);
    return null;
  };
  const counted = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0) return value;
    noteUnusable(field);
    return null;
  };
  let countMismatches = 0;
  let unreadableKeys = 0;
  let layerMismatches = 0;

  read.forEach((entry, index) => {
    let object: BreakdownSectionObject | null;
    if (typeof entry === "string") {
      object = parseSectionChunk(entry);
      if (object === null) {
        unread.push({
          index,
          given: entry,
          reason: "an empty label states no section",
        });
        return;
      }
    } else if (typeof entry === "number") {
      unread.push({
        index,
        given: String(entry),
        reason: "a bare number states no section label",
      });
      return;
    } else {
      object = entry;
    }
    const text = (object.text ?? "").trim();
    let label = (object.label ?? object.kind ?? "").trim();
    if (label === "" && text === "") {
      unread.push({
        index,
        given: renderGiven(entry),
        reason: "no label, kind, or wording was stated for this section",
      });
      return;
    }
    if (label === "") label = "(unlabeled)";
    const classified = classifySectionLabel(label);
    let kind = classified.kind;
    let kindSource: BreakdownSection["kindSource"] = "label";
    if (object.kind !== undefined) {
      kind = classifySectionLabel(object.kind).kind;
      kindSource = "stated";
    } else if ((object.label ?? "").trim() === "") {
      kind = "unlabeled";
    }
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_BREAKDOWN_SECTIONS
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }
    let intensity: number | null = null;
    if (object.intensity !== undefined) {
      if (Number.isFinite(object.intensity)) intensity = object.intensity;
      else noteUnusable("intensity");
    }
    const lines = breakdownLinesOf(text);
    const allWords = normalizeBreakdownWords(text);
    const words = allWords.slice(0, MAX_BREAKDOWN_WORDS_PER_SECTION);
    const statedLines = counted(object.lines, "lines");
    const statedWords = counted(object.words, "words");
    if (
      (statedLines !== null && lines.length > 0 &&
        statedLines !== lines.length) ||
      (statedWords !== null && allWords.length > 0 &&
        statedWords !== allWords.length)
    ) {
      countMismatches += 1;
    }
    const keyText = (object.key ?? "").trim();
    const parsedKey = keyText === "" ? null : parseBreakdownKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_BREAKDOWN_CHORDS_PER_SECTION);
    const voice = (object.voice ?? "").trim();
    const role = (object.role ?? "").trim();
    const bars = positive(object.bars, "bars");
    const beats = positive(object.beats, "beats");
    const durationSeconds = positive(
      object.durationSeconds,
      "durationSeconds",
    );
    const instruments = dedupeNames(
      object.instruments,
      MAX_BREAKDOWN_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_BREAKDOWN_CUES_PER_SECTION);
    const statedLayers = counted(object.layers, "layers");
    if (
      statedLayers !== null &&
      instruments.stated > 0 &&
      statedLayers !== instruments.stated
    ) {
      layerMismatches += 1;
    }
    const layerCount =
      instruments.stated > 0 ? instruments.stated : statedLayers;
    sections.push({
      index,
      label,
      labelKey: identityKey(label).replace(/[:.]+$/, ""),
      kind,
      kindSource,
      variant: classified.variant,
      isBreakdown: kind === "breakdown",
      breakdownLabel: isBreakdownLabel(label),
      dropLabel: isDropLabel(label),
      buildLabel: isBuildLabel(label),
      chorusLabel: isChorusLabel(label),
      hookLabel: isHookLabel(label),
      text,
      lines,
      words,
      statedWordCount: allWords.length,
      wordsTruncated: allWords.length > words.length,
      bars,
      beats,
      durationSeconds,
      lineCount: lines.length > 0 ? lines.length : statedLines,
      wordCount: allWords.length > 0 ? allWords.length : statedWords,
      lineCountSource:
        lines.length > 0 ? "wording" : statedLines !== null ? "stated" : null,
      wordCountSource:
        allWords.length > 0
          ? "wording"
          : statedWords !== null
            ? "stated"
            : null,
      repeatCount,
      intensity,
      bpm: positive(object.bpm, "bpm"),
      key: keyText === "" ? null : keyText,
      parsedKey,
      voice: voice === "" ? null : voice,
      voiceKey: voice === "" ? null : identityKey(voice),
      role: role === "" ? null : role,
      roleKey: role === "" ? null : identityKey(role),
      chords,
      chordIdentities: chords.map(chordIdentityOf),
      statedChordCount: statedChords.length,
      chordsTruncated: statedChords.length > chords.length,
      instruments: instruments.kept,
      instrumentKeys: instruments.keys,
      statedInstrumentCount: instruments.stated,
      instrumentsTruncated: instruments.truncated,
      layerCount,
      layerCountSource:
        instruments.stated > 0
          ? "instruments"
          : statedLayers !== null
            ? "stated"
            : null,
      cues: cues.kept,
      cueKeys: cues.keys,
      statedCueCount: cues.stated,
      cuesTruncated: cues.truncated,
      startBar: positive(object.startBar, "startBar"),
      startBeat: counted(object.startBeat, "startBeat"),
      startSeconds: counted(object.startSeconds, "startSeconds"),
      channels: {
        wording: allWords.length > 0,
        length: bars !== null || beats !== null || durationSeconds !== null,
        harmony: keyText !== "" || statedChords.length > 0,
        delivery: intensity !== null || voice !== "" || role !== "",
        arrangement:
          instruments.stated > 0 || cues.stated > 0 || statedLayers !== null,
      },
    });
  });

  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as a length or count and read as unstated.",
    );
  }
  if (countMismatches > 0) {
    assumptions.push(
      `${countMismatches} section${countMismatches === 1 ? "" : "s"} stated ` +
        "line or word counts beside wording that counts differently; " +
        "the wording's own count is the one read, and the stated " +
        "count is not carried.",
    );
  }
  if (unreadableKeys > 0) {
    assumptions.push(
      `${unreadableKeys} stated key${unreadableKeys === 1 ? "" : "s"} ` +
        "could not be read as a tonic and mode and are kept verbatim " +
        "only; key relations beside them are unstated.",
    );
  }
  if (layerMismatches > 0) {
    assumptions.push(
      `${layerMismatches} section${layerMismatches === 1 ? "" : "s"} stated ` +
        "a layer count beside named instruments that count " +
        "differently; the named instruments are the count read.",
    );
  }
  return { sections, unread, assumptions, truncated, requestedSections };
}

interface ResolvedOptions {
  bpm: number | null;
  beatsPerBar: number | null;
  songBars: number | null;
  songBeats: number | null;
  songDurationSeconds: number | null;
  title: string | null;
  phraseWordLengths: number[];
  assumptions: string[];
}

function resolveOptions(options: BreakdownOptions): ResolvedOptions {
  const assumptions: string[] = [];
  const positiveOption = (
    value: number | undefined,
    name: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    assumptions.push(
      `The stated ${name} option was not usable as a positive number ` +
        "and was set aside.",
    );
    return null;
  };
  let beatsPerBar = positiveOption(options.beatsPerBar, "beatsPerBar");
  if (options.timeSignature !== undefined) {
    const parsed = parseTimeSignature(options.timeSignature);
    if (parsed === null) {
      assumptions.push(
        `The stated time signature "${options.timeSignature}" could not ` +
          "be read and was set aside.",
      );
    } else if (beatsPerBar === null) {
      beatsPerBar = parsed.numerator;
    }
  }
  const title = (options.title ?? "").trim();
  const requestedPhrases = options.phraseWordLengths ?? [2, 3, 4];
  const phraseWordLengths = [
    ...new Set(
      requestedPhrases.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  if (phraseWordLengths.length !== new Set(requestedPhrases).size) {
    assumptions.push(
      "Phrase lengths outside 2–8 words were set aside; repeats were " +
        `searched at ${phraseWordLengths.join(", ") || "no"} word lengths.`,
    );
  }
  return {
    bpm: positiveOption(options.bpm, "bpm"),
    beatsPerBar,
    songBars: positiveOption(options.songBars, "songBars"),
    songBeats: positiveOption(options.songBeats, "songBeats"),
    songDurationSeconds: positiveOption(
      options.songDurationSeconds,
      "songDurationSeconds",
    ),
    title: title === "" ? null : title,
    phraseWordLengths,
    assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface BreakdownKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface BreakdownContext {
  kindUses: BreakdownKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonBreakdownCount: number;
  dropCount: number;
  buildCount: number;
  chorusCount: number;
  postChorusCount: number;
  preChorusCount: number;
  verseCount: number;
  hookCount: number;
  refrainCount: number;
  bridgeCount: number;
  introCount: number;
  outroCount: number;
  instrumentalCount: number;
  soloCount: number;
  customCount: number;
  unlabeledCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
  /** Breakdown labels as written, in first-appearance order. */
  breakdownLabels: string[];
  /** Drop labels as written, in first-appearance order. */
  dropLabels: string[];
  /** Build labels as written, in first-appearance order. */
  buildLabels: string[];
}

function buildContext(sections: readonly BreakdownSection[]): BreakdownContext {
  const byKind = new Map<SectionKindName, BreakdownKindUse>();
  const kindOrder: SectionKindName[] = [];
  for (const section of sections) {
    let use = byKind.get(section.kind);
    if (use === undefined) {
      use = { kind: section.kind, count: 0, playedCount: 0, labels: [] };
      byKind.set(section.kind, use);
      kindOrder.push(section.kind);
    }
    use.count += 1;
    use.playedCount += section.repeatCount;
    if (!use.labels.includes(section.label)) use.labels.push(section.label);
  }
  const countOf = (kind: SectionKindName) => byKind.get(kind)?.count ?? 0;
  return {
    kindUses: kindOrder.map((kind) => byKind.get(kind) as BreakdownKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonBreakdownCount: sections.filter((s) => !s.isBreakdown).length,
    dropCount: countOf("drop"),
    buildCount: countOf("build"),
    chorusCount: countOf("chorus"),
    postChorusCount: countOf("post-chorus"),
    preChorusCount: countOf("pre-chorus"),
    verseCount: countOf("verse"),
    hookCount: countOf("hook"),
    refrainCount: countOf("refrain"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    outroCount: countOf("outro"),
    instrumentalCount: countOf("instrumental"),
    soloCount: countOf("solo"),
    customCount: countOf("custom"),
    unlabeledCount: countOf("unlabeled"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
    breakdownLabels: byKind.get("breakdown")?.labels ?? [],
    dropLabels: byKind.get("drop")?.labels ?? [],
    buildLabels: byKind.get("build")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement, spacing, and the clearing as written                      */
/* ------------------------------------------------------------------ */

export type BreakdownZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function breakdownZoneOf(positionShare: number): BreakdownZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface BreakdownNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface BreakdownNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the breakdown. */
  sectionsBetween: number;
}

export interface BreakdownPlacement {
  /** 0-based order among the breakdowns; 0 is the first stated. */
  breakdownOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this breakdown. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last
   * is 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: BreakdownZone | null;
  /** True when this breakdown is the first written section. */
  opensSong: boolean;
  /** True when this breakdown is the last written section. */
  closesSong: boolean;
  /** Consecutive breakdowns this one stands in, and its place. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: BreakdownNeighborRef | null;
  next: BreakdownNeighborRef | null;
  /** The written neighbors, named as kinds. */
  previousIsDrop: boolean;
  previousIsBuild: boolean;
  previousIsChorus: boolean;
  nextIsVerse: boolean;
  nextIsBuild: boolean;
  nextIsChorus: boolean;
  nextIsOutro: boolean;
  nextIsDrop: boolean;
  /** Drop immediately before and verse immediately after. */
  dropBreakdownVerse: boolean;
  /** Drop immediately before and build immediately after. */
  dropBreakdownBuild: boolean;
  /** Drop immediately before and outro immediately after. */
  dropBreakdownOutro: boolean;
  /** Chorus immediately before and build immediately after. */
  chorusBreakdownBuild: boolean;
  /** Chorus immediately before and verse immediately after. */
  chorusBreakdownVerse: boolean;
  nearestDropBefore: BreakdownNearestKindRef | null;
  nearestDropAfter: BreakdownNearestKindRef | null;
  nearestBuildBefore: BreakdownNearestKindRef | null;
  nearestBuildAfter: BreakdownNearestKindRef | null;
  nearestChorusBefore: BreakdownNearestKindRef | null;
  nearestChorusAfter: BreakdownNearestKindRef | null;
  nearestVerseAfter: BreakdownNearestKindRef | null;
  nearestVerseBefore: BreakdownNearestKindRef | null;
  /**
   * Written sections between the nearest earlier drop and this
   * breakdown; null where no drop stands before it in the written
   * sequence. Zero is the drop immediately before.
   */
  sectionsSincePreviousDrop: number | null;
  /**
   * Written sections between this breakdown and the nearest later
   * build; null where no build stands after it. Zero is the build
   * immediately after.
   */
  sectionsUntilNextBuild: number | null;
  dropsBefore: number;
  dropsAfter: number;
  buildsBefore: number;
  buildsAfter: number;
  chorusesBefore: number;
  chorusesAfter: number;
  versesBefore: number;
  versesAfter: number;
  /** Hook/refrain sections before / after, counted as context. */
  hookRefrainBefore: number;
  hookRefrainAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this breakdown, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a breakdown
   * opening the sequence.
   */
  playedBarsBefore: number | null;
  playedBeatsBefore: number | null;
  playedSecondsBefore: number | null;
  /**
   * Stated start as a share of the stated song length, where
   * both were stated. startBar counts from bar 1, so its elapsed
   * share is (startBar − 1) over songBars.
   */
  startShareOfSongBars: number | null;
  startShareOfSongBeats: number | null;
  startShareOfSongSeconds: number | null;
}

export interface BreakdownGap {
  fromBreakdownOrdinal: number;
  toBreakdownOrdinal: number;
  /** Written sections standing between the two breakdowns. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  dropsBetween: number;
  buildsBetween: number;
  versesBetween: number;
  chorusesBetween: number;
  /**
   * Played length between the breakdowns, repeats expanded. Each is
   * null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  breakdowns: BreakdownPlacement[];
  firstBreakdownSectionIndex: number | null;
  lastBreakdownSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<BreakdownZone, number>;
  /** Spacing between successive breakdowns, in sequence order. */
  gaps: BreakdownGap[];
  /** Adjacent breakdown pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive breakdowns in the sequence. */
  longestRunLength: number;
  /** Breakdowns standing in the opening / closing run. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first breakdown / after the last, written and
   * played. Null where no breakdown is stated.
   */
  sectionsBeforeFirst: number | null;
  sectionsAfterLast: number | null;
  playedSectionsBeforeFirst: number | null;
  playedSectionsAfterLast: number | null;
  /** Mean / median / smallest / largest gap, in written sections. */
  meanGapSections: number | null;
  medianGapSections: number | null;
  minGapSections: number | null;
  maxGapSections: number | null;
  /** True when every gap states the same written section count. */
  gapsEvenlySpaced: boolean | null;
  /** Written breakdowns over written sections. */
  breakdownShareOfSections: number | null;
  /** Played breakdown sections over played sections. */
  playedBreakdownShare: number | null;
  /** Breakdowns with a drop immediately before, as written. */
  afterDropCount: number;
  /** Breakdowns with no drop anywhere before, as written. */
  withoutEarlierDropCount: number;
  /** Breakdowns with a build immediately after, as written. */
  beforeBuildCount: number;
  /** Breakdowns with no build anywhere after, as written. */
  withoutLaterBuildCount: number;
}

function neighborRef(
  section: BreakdownSection | undefined,
): BreakdownNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly BreakdownSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: BreakdownSection) => boolean,
): BreakdownNearestKindRef | null {
  for (let i = at + direction; i >= 0 && i < sections.length; i += direction) {
    if (matches(sections[i])) {
      return {
        sectionIndex: sections[i].index,
        label: sections[i].label,
        sectionsBetween: Math.abs(i - at) - 1,
      };
    }
  }
  return null;
}

function playedLengthOf(
  sections: readonly BreakdownSection[],
  pick: (section: BreakdownSection) => number | null,
): number | null {
  let total = 0;
  for (const section of sections) {
    const value = pick(section);
    if (value === null) return null;
    total += value * section.repeatCount;
  }
  return round4(total);
}

function distinctKinds(
  sections: readonly BreakdownSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly BreakdownSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const breakdowns: BreakdownPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isBreakdown) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isBreakdown) runEnd += 1;
    const nearestDropBefore = nearestKind(
      sections, at, -1, (s) => s.kind === "drop",
    );
    const nearestBuildAfter = nearestKind(
      sections, at, 1, (s) => s.kind === "build",
    );
    breakdowns.push({
      breakdownOrdinal: breakdowns.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : breakdownZoneOf(positionShare),
      opensSong: at === 0,
      closesSong: at === n - 1,
      runLength: runEnd - runStart + 1,
      positionInRun: at - runStart,
      playedSectionsBefore: playedBefore,
      playedSectionsAfter: playedTotal - playedBefore - section.repeatCount,
      playedShareBefore:
        playedTotal === 0 ? null : round4(playedBefore / playedTotal),
      previous: neighborRef(sections[at - 1]),
      next: neighborRef(sections[at + 1]),
      previousIsDrop: sections[at - 1]?.kind === "drop",
      previousIsBuild: sections[at - 1]?.kind === "build",
      previousIsChorus: sections[at - 1]?.kind === "chorus",
      nextIsVerse: sections[at + 1]?.kind === "verse",
      nextIsBuild: sections[at + 1]?.kind === "build",
      nextIsChorus: sections[at + 1]?.kind === "chorus",
      nextIsOutro: sections[at + 1]?.kind === "outro",
      nextIsDrop: sections[at + 1]?.kind === "drop",
      dropBreakdownVerse:
        sections[at - 1]?.kind === "drop" &&
        sections[at + 1]?.kind === "verse",
      dropBreakdownBuild:
        sections[at - 1]?.kind === "drop" &&
        sections[at + 1]?.kind === "build",
      dropBreakdownOutro:
        sections[at - 1]?.kind === "drop" &&
        sections[at + 1]?.kind === "outro",
      chorusBreakdownBuild:
        sections[at - 1]?.kind === "chorus" &&
        sections[at + 1]?.kind === "build",
      chorusBreakdownVerse:
        sections[at - 1]?.kind === "chorus" &&
        sections[at + 1]?.kind === "verse",
      nearestDropBefore,
      nearestDropAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "drop",
      ),
      nearestBuildBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "build",
      ),
      nearestBuildAfter,
      nearestChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "chorus",
      ),
      nearestChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "chorus",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      sectionsSincePreviousDrop:
        nearestDropBefore?.sectionsBetween ?? null,
      sectionsUntilNextBuild:
        nearestBuildAfter?.sectionsBetween ?? null,
      dropsBefore: before.filter((s) => s.kind === "drop").length,
      dropsAfter: after.filter((s) => s.kind === "drop").length,
      buildsBefore: before.filter((s) => s.kind === "build").length,
      buildsAfter: after.filter((s) => s.kind === "build").length,
      chorusesBefore: before.filter((s) => s.kind === "chorus").length,
      chorusesAfter: after.filter((s) => s.kind === "chorus").length,
      versesBefore: before.filter((s) => s.kind === "verse").length,
      versesAfter: after.filter((s) => s.kind === "verse").length,
      hookRefrainBefore: before.filter(
        (s) => s.kind === "hook" || s.kind === "refrain",
      ).length,
      hookRefrainAfter: after.filter(
        (s) => s.kind === "hook" || s.kind === "refrain",
      ).length,
      kindsBefore: distinctKinds(before),
      kindsAfter: distinctKinds(after),
      playedBarsBefore: playedLengthOf(before, (s) => s.bars),
      playedBeatsBefore: playedLengthOf(before, (s) => s.beats),
      playedSecondsBefore: playedLengthOf(before, (s) => s.durationSeconds),
      startShareOfSongBars:
        section.startBar !== null && resolved.songBars !== null
          ? round4((section.startBar - 1) / resolved.songBars)
          : null,
      startShareOfSongBeats:
        section.startBeat !== null && resolved.songBeats !== null
          ? round4(section.startBeat / resolved.songBeats)
          : null,
      startShareOfSongSeconds:
        section.startSeconds !== null &&
        resolved.songDurationSeconds !== null
          ? round4(section.startSeconds / resolved.songDurationSeconds)
          : null,
    });
  });
  const breakdownAts = sections
    .map((section, at) => (section.isBreakdown ? at : -1))
    .filter((at) => at >= 0);
  const gaps: BreakdownGap[] = [];
  for (let i = 1; i < breakdownAts.length; i++) {
    const between = sections.slice(breakdownAts[i - 1] + 1, breakdownAts[i]);
    gaps.push({
      fromBreakdownOrdinal: i - 1,
      toBreakdownOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      dropsBetween: between.filter((s) => s.kind === "drop").length,
      buildsBetween: between.filter(
        (s) => s.kind === "build",
      ).length,
      versesBetween: between.filter((s) => s.kind === "verse").length,
      chorusesBetween: between.filter((s) => s.kind === "chorus").length,
      playedBarsBetween: playedLengthOf(between, (s) => s.bars),
      playedBeatsBetween: playedLengthOf(between, (s) => s.beats),
      playedSecondsBetween: playedLengthOf(
        between, (s) => s.durationSeconds,
      ),
    });
  }
  const zoneCounts: Record<BreakdownZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const breakdown of breakdowns) {
    if (breakdown.zone !== null) zoneCounts[breakdown.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isBreakdown) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (closingRunLength < n && sections[n - 1 - closingRunLength].isBreakdown) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedBreakdowns = sections
    .filter((s) => s.isBreakdown)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = breakdownAts[0];
  const lastAt = breakdownAts[breakdownAts.length - 1];
  return {
    breakdowns,
    firstBreakdownSectionIndex: breakdowns[0]?.sectionIndex ?? null,
    lastBreakdownSectionIndex: breakdowns[breakdowns.length - 1]?.sectionIndex ?? null,
    firstPositionShare: breakdowns[0]?.positionShare ?? null,
    lastPositionShare: breakdowns[breakdowns.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      breakdowns.length === 0 ? 0 : Math.max(...breakdowns.map((d) => d.runLength)),
    openingRunLength,
    closingRunLength,
    sectionsBeforeFirst: firstAt === undefined ? null : firstAt,
    sectionsAfterLast: lastAt === undefined ? null : n - 1 - lastAt,
    playedSectionsBeforeFirst:
      firstAt === undefined
        ? null
        : sections.slice(0, firstAt).reduce((sum, s) => sum + s.repeatCount, 0),
    playedSectionsAfterLast:
      lastAt === undefined
        ? null
        : sections
            .slice(lastAt + 1)
            .reduce((sum, s) => sum + s.repeatCount, 0),
    meanGapSections: mean(gapCounts),
    medianGapSections: median(gapCounts),
    minGapSections: gapCounts.length === 0 ? null : Math.min(...gapCounts),
    maxGapSections: gapCounts.length === 0 ? null : Math.max(...gapCounts),
    gapsEvenlySpaced:
      gapCounts.length === 0
        ? null
        : gapCounts.every((count) => count === gapCounts[0]),
    breakdownShareOfSections: ratio(breakdowns.length, n),
    playedBreakdownShare: ratio(playedBreakdowns, playedTotal),
    afterDropCount: breakdowns.filter((d) => d.previousIsDrop).length,
    withoutEarlierDropCount: breakdowns.filter(
      (d) => d.nearestDropBefore === null,
    ).length,
    beforeBuildCount: breakdowns.filter((d) => d.nextIsBuild).length,
    withoutLaterBuildCount: breakdowns.filter(
      (d) => d.nearestBuildAfter === null,
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type BreakdownMeasureUnit = "bars" | "beats" | "seconds" | "lines" | "words";

const MEASURE_PICK: Readonly<
  Record<BreakdownMeasureUnit, (section: BreakdownSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly BreakdownMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface BreakdownMeasure {
  unit: BreakdownMeasureUnit;
  /** Sections / breakdowns stating this measure. */
  statedSections: number;
  statedBreakdowns: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Every breakdown states it, so the breakdown total is whole. */
  breakdownComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownBreakdownTotal: number;
  /** Known sums with stated repeats expanded — the played known part. */
  playedKnownTotal: number;
  playedKnownBreakdownTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Breakdown written total; null unless every breakdown states it. */
  breakdownTotal: number | null;
  /** Breakdown played total; null unless every breakdown states it. */
  playedBreakdownTotal: number | null;
  /** Known breakdown sum over the known total, written and played. */
  breakdownShareOfKnown: number | null;
  playedBreakdownShareOfKnown: number | null;
  /** Breakdown total over song total, where both are whole. */
  breakdownShareOfTotal: number | null;
  playedBreakdownShareOfTotal: number | null;
  meanSection: number | null;
  meanBreakdown: number | null;
  meanNonBreakdown: number | null;
  medianSection: number | null;
  medianBreakdown: number | null;
  minBreakdown: number | null;
  maxBreakdown: number | null;
  /** Mean breakdown over mean section / drop / build / chorus / verse. */
  breakdownVsMeanSection: number | null;
  breakdownVsMeanDrop: number | null;
  breakdownVsMeanBuild: number | null;
  breakdownVsMeanChorus: number | null;
  breakdownVsMeanVerse: number | null;
  /** First / last breakdown's stated value, else null. */
  firstBreakdownValue: number | null;
  lastBreakdownValue: number | null;
  /** Stated breakdown values in sequence order. */
  breakdownValues: number[];
}

export interface BreakdownSeconds {
  breakdownOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface BreakdownBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<BreakdownMeasureUnit, BreakdownMeasure>;
  /**
   * Seconds per breakdown where a route states them: the stated
   * duration, else stated beats at a stated tempo, else stated
   * bars at a stated tempo and beats-per-bar. Derived routes are
   * labeled and never replace a stated duration.
   */
  breakdownSeconds: BreakdownSeconds[];
  /** Stated breakdown bar lengths, most common first, then ascending. */
  barLengthUses: BreakdownBarLengthUse[];
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  sixteenBarCount: number;
  /** Played bars before the first breakdown; null where unstated. */
  playedBarsBeforeFirstBreakdown: number | null;
  /**
   * Played bars of the drop immediately before the first breakdown
   * plus the first breakdown itself, repeats expanded; null where
   * there is no such drop or either length is unstated.
   */
  playedBarsPreviousDropThroughFirstBreakdown: number | null;
}

function buildMeasure(
  unit: BreakdownMeasureUnit,
  sections: readonly BreakdownSection[],
): BreakdownMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const statedBreakdowns = breakdowns.filter((s) => pick(s) !== null);
  const sum = (list: readonly BreakdownSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) => total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const complete = sections.length > 0 && stated.length === sections.length;
  const breakdownComplete = breakdowns.length > 0 && statedBreakdowns.length === breakdowns.length;
  const knownTotal = sum(stated, false);
  const knownBreakdownTotal = sum(statedBreakdowns, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownBreakdownTotal = sum(statedBreakdowns, true);
  const values = (list: readonly BreakdownSection[]) =>
    list
      .map(pick)
      .filter((v): v is number => v !== null);
  const meanOf = (list: readonly BreakdownSection[]) => mean(values(list));
  const meanBreakdownRaw = meanRaw(values(statedBreakdowns));
  const vsMean = (kind: SectionKindName | null) => {
    const others =
      kind === null ? stated : stated.filter((s) => s.kind === kind);
    const otherMean = meanRaw(values(others));
    return meanBreakdownRaw === null || otherMean === null || otherMean === 0
      ? null
      : round4(meanBreakdownRaw / otherMean);
  };
  const breakdownValues = values(statedBreakdowns);
  return {
    unit,
    statedSections: stated.length,
    statedBreakdowns: statedBreakdowns.length,
    complete,
    breakdownComplete,
    knownTotal,
    knownBreakdownTotal,
    playedKnownTotal,
    playedKnownBreakdownTotal,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    breakdownTotal: breakdownComplete ? knownBreakdownTotal : null,
    playedBreakdownTotal: breakdownComplete ? playedKnownBreakdownTotal : null,
    breakdownShareOfKnown: ratio(knownBreakdownTotal, knownTotal),
    playedBreakdownShareOfKnown: ratio(playedKnownBreakdownTotal, playedKnownTotal),
    breakdownShareOfTotal:
      complete && breakdownComplete ? ratio(knownBreakdownTotal, knownTotal) : null,
    playedBreakdownShareOfTotal:
      complete && breakdownComplete
        ? ratio(playedKnownBreakdownTotal, playedKnownTotal)
        : null,
    meanSection: meanOf(stated),
    meanBreakdown: meanBreakdownRaw === null ? null : round4(meanBreakdownRaw),
    meanNonBreakdown: meanOf(stated.filter((s) => !s.isBreakdown)),
    medianSection: median(values(stated)),
    medianBreakdown: median(breakdownValues),
    minBreakdown: breakdownValues.length === 0 ? null : Math.min(...breakdownValues),
    maxBreakdown: breakdownValues.length === 0 ? null : Math.max(...breakdownValues),
    breakdownVsMeanSection: vsMean(null),
    breakdownVsMeanDrop: vsMean("drop"),
    breakdownVsMeanBuild: vsMean("build"),
    breakdownVsMeanChorus: vsMean("chorus"),
    breakdownVsMeanVerse: vsMean("verse"),
    firstBreakdownValue: breakdowns.length === 0 ? null : pick(breakdowns[0]),
    lastBreakdownValue: breakdowns.length === 0 ? null : pick(breakdowns[breakdowns.length - 1]),
    breakdownValues,
  };
}

function buildLength(
  sections: readonly BreakdownSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = Object.fromEntries(
    MEASURE_UNITS.map((unit) => [unit, buildMeasure(unit, sections)]),
  ) as Record<BreakdownMeasureUnit, BreakdownMeasure>;
  const breakdownSeconds: BreakdownSeconds[] = [];
  let breakdownOrdinal = -1;
  for (const section of sections) {
    if (!section.isBreakdown) continue;
    breakdownOrdinal += 1;
    const bpm = section.bpm ?? resolved.bpm;
    if (section.durationSeconds !== null) {
      breakdownSeconds.push({
        breakdownOrdinal,
        sectionIndex: section.index,
        seconds: section.durationSeconds,
        source: "stated",
      });
    } else if (section.beats !== null && bpm !== null) {
      breakdownSeconds.push({
        breakdownOrdinal,
        sectionIndex: section.index,
        seconds: round4((section.beats * 60) / bpm),
        source: "beats-at-stated-tempo",
      });
    } else if (
      section.bars !== null && bpm !== null && resolved.beatsPerBar !== null
    ) {
      breakdownSeconds.push({
        breakdownOrdinal,
        sectionIndex: section.index,
        seconds: round4((section.bars * resolved.beatsPerBar * 60) / bpm),
        source: "bars-at-stated-tempo",
      });
    }
  }
  const barCounts = new Map<number, number>();
  for (const section of sections) {
    if (section.isBreakdown && section.bars !== null) {
      barCounts.set(section.bars, (barCounts.get(section.bars) ?? 0) + 1);
    }
  }
  const barLengthUses = [...barCounts.entries()]
    .map(([bars, count]) => ({ bars, count }))
    .sort((a, b) => b.count - a.count || a.bars - b.bars);
  const firstBreakdownAt = sections.findIndex((s) => s.isBreakdown);
  const previousDrop =
    firstBreakdownAt > 0 && sections[firstBreakdownAt - 1].kind === "drop"
      ? sections[firstBreakdownAt - 1]
      : null;
  const firstBreakdown = firstBreakdownAt >= 0 ? sections[firstBreakdownAt] : null;
  return {
    measures,
    breakdownSeconds,
    barLengthUses,
    twoBarCount: barCounts.get(2) ?? 0,
    fourBarCount: barCounts.get(4) ?? 0,
    eightBarCount: barCounts.get(8) ?? 0,
    sixteenBarCount: barCounts.get(16) ?? 0,
    playedBarsBeforeFirstBreakdown:
      firstBreakdownAt < 0
        ? null
        : playedLengthOf(sections.slice(0, firstBreakdownAt), (s) => s.bars),
    playedBarsPreviousDropThroughFirstBreakdown:
      previousDrop !== null &&
      firstBreakdown !== null &&
      previousDrop.bars !== null &&
      firstBreakdown.bars !== null
        ? round4(
            previousDrop.bars * previousDrop.repeatCount +
              firstBreakdown.bars * firstBreakdown.repeatCount,
          )
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface BreakdownWordUse {
  word: string;
  count: number;
}

export interface BreakdownPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface BreakdownWordingDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Words / lines in the stated wording; 0 where none was stated. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  distinctWords: number;
  openingLine: string | null;
  closingLine: string | null;
  openingWords: string[];
  closingWords: string[];
  /**
   * Distinct words of this breakdown also stated in non-breakdown wording;
   * null where the rest of the song states no wording.
   */
  echoedDistinctWords: number | null;
  /** Distinct words shared with drop wording; null where unstated. */
  dropSharedDistinctWords: number | null;
  /** Distinct words shared with chorus wording; null where unstated. */
  chorusSharedDistinctWords: number | null;
  /** Distinct words shared with build wording; null where unstated. */
  buildSharedDistinctWords: number | null;
  /** Earlier breakdowns carrying this exact text, as written. */
  exactEchoCount: number;
  /** Earlier breakdowns carrying these normalized words. */
  normalizedEchoCount: number;
}

export interface BreakdownTitleReading {
  title: string | null;
  titleWords: string[];
  /** Title words stated in breakdown wording; null with no title. */
  titleWordsInBreakdowns: number | null;
  titleWordShareInBreakdowns: number | null;
  /** The whole title phrase inside one breakdown's wording. */
  titlePhraseInBreakdown: boolean | null;
  breakdownsWithTitlePhrase: number | null;
}

export interface WordingReading {
  breakdownsWithWording: number;
  breakdownsWithoutStatedWording: number;
  totalBreakdownWords: number;
  distinctBreakdownWords: number;
  /** Breakdown word uses, most common first, capped; count stays exact. */
  wordUses: BreakdownWordUse[];
  wordUsesTruncated: boolean;
  /**
   * Distinct breakdown words also stated outside breakdowns, and breakdown-only
   * words. Null where no non-breakdown wording was stated: unstated,
   * not zero.
   */
  echoedWordCount: number | null;
  breakdownOnlyWordCount: number | null;
  echoedWords: string[];
  breakdownOnlyWords: string[];
  echoedWordShare: number | null;
  /** Share of breakdown word tokens whose word echoes outside breakdowns. */
  echoedTokenShare: number | null;
  /** Distinct breakdown words shared with drop / chorus / build wording. */
  dropSharedWordCount: number | null;
  chorusSharedWordCount: number | null;
  buildSharedWordCount: number | null;
  /** Words stated more than once inside breakdown wording. */
  repeatedWordCount: number;
  mostRepeatedWord: BreakdownWordUse | null;
  repeatedPhrases: BreakdownPhraseUse[];
  repeatedPhraseCount: number;
  repeatedPhrasesTruncated: boolean;
  searchedPhraseLengths: number[];
  phraseWordsRead: number;
  phraseReadingTruncated: boolean;
  perBreakdown: BreakdownWordingDetail[];
  title: BreakdownTitleReading;
}

function countWords(
  sections: readonly BreakdownSection[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const section of sections) {
    for (const word of section.words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return counts;
}

function containsPhrase(words: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0 || phrase.length > words.length) return false;
  outer: for (let i = 0; i + phrase.length <= words.length; i++) {
    for (let j = 0; j < phrase.length; j++) {
      if (words[i + j] !== phrase[j]) continue outer;
    }
    return true;
  }
  return false;
}

function buildWording(
  sections: readonly BreakdownSection[],
  resolved: ResolvedOptions,
  assumptions: string[],
): WordingReading {
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const nonBreakdowns = sections.filter((s) => !s.isBreakdown);
  const drops = sections.filter((s) => s.kind === "drop");
  const choruses = sections.filter((s) => s.kind === "chorus");
  const builds = sections.filter((s) => s.kind === "build");
  const breakdownCounts = countWords(breakdowns);
  const nonBreakdownWords = new Set(countWords(nonBreakdowns).keys());
  const dropWords = new Set(countWords(drops).keys());
  const chorusWords = new Set(countWords(choruses).keys());
  const buildWords = new Set(countWords(builds).keys());
  const hasNonBreakdownWording = nonBreakdowns.some((s) => s.words.length > 0);
  const hasDropWording = drops.some((s) => s.words.length > 0);
  const hasChorusWording = choruses.some((s) => s.words.length > 0);
  const hasBuildWording = builds.some((s) => s.words.length > 0);
  if (breakdowns.some((s) => s.words.length > 0) && !hasNonBreakdownWording) {
    assumptions.push(
      "No non-breakdown wording was stated, so which breakdown words echo " +
        "elsewhere in the song is unstated, not zero.",
    );
  }
  const echoed = hasNonBreakdownWording
    ? [...breakdownCounts.keys()].filter((w) => nonBreakdownWords.has(w)).sort()
    : null;
  const breakdownOnly = hasNonBreakdownWording
    ? [...breakdownCounts.keys()].filter((w) => !nonBreakdownWords.has(w)).sort()
    : null;
  const totalBreakdownWords = breakdowns.reduce((sum, s) => sum + s.words.length, 0);
  const echoedTokens =
    echoed === null
      ? null
      : echoed.reduce((sum, w) => sum + (breakdownCounts.get(w) ?? 0), 0);
  const sharedCount = (other: ReadonlySet<string>, stated: boolean) =>
    stated
      ? [...breakdownCounts.keys()].filter((w) => other.has(w)).length
      : null;

  const wordUsesAll = [...breakdownCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const repeated = wordUsesAll.filter((use) => use.count > 1);

  // Repeated phrases inside breakdown wording, within the word budget.
  const phraseCounts = new Map<string, BreakdownPhraseUse>();
  let phraseWordsRead = 0;
  let phraseReadingTruncated = false;
  for (const breakdown of breakdowns) {
    if (phraseWordsRead >= MAX_BREAKDOWN_PHRASE_WORDS_READ) {
      phraseReadingTruncated = true;
      break;
    }
    const words = breakdown.words.slice(
      0,
      MAX_BREAKDOWN_PHRASE_WORDS_READ - phraseWordsRead,
    );
    if (words.length < breakdown.words.length) phraseReadingTruncated = true;
    phraseWordsRead += words.length;
    for (const length of resolved.phraseWordLengths) {
      for (let i = 0; i + length <= words.length; i++) {
        const phrase = words.slice(i, i + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use) use.count += 1;
        else phraseCounts.set(phrase, { phrase, words: length, count: 1 });
      }
    }
  }
  if (phraseReadingTruncated) {
    assumptions.push(
      `Repeated phrases were counted over the first ` +
        `${MAX_BREAKDOWN_PHRASE_WORDS_READ} breakdown words read; later breakdown ` +
        "wording was counted in the word totals only.",
    );
  }
  const repeatedPhrasesAll = [...phraseCounts.values()]
    .filter((use) => use.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count || b.words - a.words || a.phrase.localeCompare(b.phrase),
    );

  const perBreakdown: BreakdownWordingDetail[] = breakdowns.map((breakdown, breakdownOrdinal) => {
    const distinct = new Set(breakdown.words);
    const shared = (other: ReadonlySet<string>, stated: boolean) =>
      stated ? [...distinct].filter((w) => other.has(w)).length : null;
    const earlier = breakdowns.slice(0, breakdownOrdinal);
    return {
      breakdownOrdinal,
      sectionIndex: breakdown.index,
      label: breakdown.label,
      words: breakdown.words.length,
      lines: breakdown.lines.length,
      wordsPerLine:
        breakdown.lines.length === 0
          ? null
          : round4(breakdown.words.length / breakdown.lines.length),
      distinctWords: distinct.size,
      openingLine: breakdown.lines[0] ?? null,
      closingLine: breakdown.lines[breakdown.lines.length - 1] ?? null,
      openingWords: breakdown.words.slice(0, 4),
      closingWords: breakdown.words.slice(-4),
      echoedDistinctWords: shared(nonBreakdownWords, hasNonBreakdownWording),
      dropSharedDistinctWords: shared(dropWords, hasDropWording),
      chorusSharedDistinctWords: shared(chorusWords, hasChorusWording),
      buildSharedDistinctWords: shared(buildWords, hasBuildWording),
      exactEchoCount:
        breakdown.text === ""
          ? 0
          : earlier.filter((s) => s.text === breakdown.text).length,
      normalizedEchoCount:
        breakdown.words.length === 0
          ? 0
          : earlier.filter(
              (s) => s.words.join(" ") === breakdown.words.join(" "),
            ).length,
    };
  });

  const titleWords =
    resolved.title === null ? [] : normalizeBreakdownWords(resolved.title);
  const titleInBreakdowns =
    resolved.title === null
      ? null
      : titleWords.filter((w) => breakdownCounts.has(w)).length;
  const breakdownsWithTitlePhrase =
    resolved.title === null
      ? null
      : breakdowns.filter((d) => containsPhrase(d.words, titleWords)).length;

  return {
    breakdownsWithWording: breakdowns.filter((s) => s.words.length > 0).length,
    breakdownsWithoutStatedWording: breakdowns.filter((s) => s.words.length === 0)
      .length,
    totalBreakdownWords,
    distinctBreakdownWords: breakdownCounts.size,
    wordUses: wordUsesAll.slice(0, MAX_BREAKDOWN_WORDS_LISTED),
    wordUsesTruncated: wordUsesAll.length > MAX_BREAKDOWN_WORDS_LISTED,
    echoedWordCount: echoed?.length ?? null,
    breakdownOnlyWordCount: breakdownOnly?.length ?? null,
    echoedWords: (echoed ?? []).slice(0, MAX_BREAKDOWN_WORDS_LISTED),
    breakdownOnlyWords: (breakdownOnly ?? []).slice(0, MAX_BREAKDOWN_WORDS_LISTED),
    echoedWordShare:
      echoed === null ? null : ratio(echoed.length, breakdownCounts.size),
    echoedTokenShare:
      echoedTokens === null ? null : ratio(echoedTokens, totalBreakdownWords),
    dropSharedWordCount: sharedCount(dropWords, hasDropWording),
    chorusSharedWordCount: sharedCount(chorusWords, hasChorusWording),
    buildSharedWordCount: sharedCount(buildWords, hasBuildWording),
    repeatedWordCount: repeated.length,
    mostRepeatedWord: repeated[0] ?? null,
    repeatedPhrases: repeatedPhrasesAll.slice(0, MAX_BREAKDOWN_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrasesAll.length,
    repeatedPhrasesTruncated:
      repeatedPhrasesAll.length > MAX_BREAKDOWN_PHRASES_LISTED,
    searchedPhraseLengths: resolved.phraseWordLengths,
    phraseWordsRead,
    phraseReadingTruncated,
    perBreakdown,
    title: {
      title: resolved.title,
      titleWords,
      titleWordsInBreakdowns: titleInBreakdowns,
      titleWordShareInBreakdowns:
        titleInBreakdowns === null ? null : ratio(titleInBreakdowns, titleWords.length),
      titlePhraseInBreakdown:
        breakdownsWithTitlePhrase === null ? null : breakdownsWithTitlePhrase > 0,
      breakdownsWithTitlePhrase,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface BreakdownKeyDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  /** Key text verbatim, else null. */
  stated: string | null;
  parsed: ParsedBreakdownKey | null;
  /** Relation to the section immediately before, as written. */
  relationToPrevious: KeyRelation;
  /** Relation to the nearest earlier drop, where one stands. */
  relationToPreviousDrop: KeyRelation;
  relationToFirstBreakdown: KeyRelation;
  /** Semitones from the first breakdown's tonic to this one, 0–11. */
  tonicShiftFromFirstBreakdown: number | null;
}

export interface BreakdownChordUse {
  /** Chord symbol as first written in a breakdown. */
  symbol: string;
  identity: string;
  /** Breakdowns stating this chord identity. */
  breakdownCount: number;
  /** Total statements across breakdowns. */
  statements: number;
}

export type ChordSequenceRelation =
  | "same-as-written"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

/**
 * How two stated chord sequences stand: identical symbols in
 * order, the same chord identities in order under other
 * spellings, some identity shared, none shared, or unstated
 * where either side states no chords.
 */
export function chordSequenceRelationOf(
  first: readonly string[],
  second: readonly string[],
): ChordSequenceRelation {
  if (first.length === 0 || second.length === 0) return "unstated";
  if (
    first.length === second.length &&
    first.every((chord, i) => chord === second[i])
  ) {
    return "same-as-written";
  }
  const firstIds = first.map(chordIdentityOf);
  const secondIds = second.map(chordIdentityOf);
  if (
    firstIds.length === secondIds.length &&
    firstIds.every((id, i) => id === secondIds[i])
  ) {
    return "same-identities";
  }
  const secondSet = new Set(secondIds);
  return firstIds.some((id) => secondSet.has(id))
    ? "shared-chords"
    : "no-shared-chords";
}

export interface BreakdownChordDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  chords: string[];
  chordIdentities: string[];
  distinctChords: number;
  /**
   * Symbols whose identity is also stated outside breakdowns, and
   * breakdown-only symbols. Both empty where no non-breakdown chords were
   * stated; the counts beside them carry the unstated fact.
   */
  sharedSymbols: string[];
  breakdownOnlySymbols: string[];
  sharedChordCount: number | null;
  breakdownOnlyChordCount: number | null;
  sequenceRelationToPrevious: ChordSequenceRelation;
  sequenceRelationToPreviousDrop: ChordSequenceRelation;
  sequenceRelationToFirstBreakdown: ChordSequenceRelation;
}

export interface HarmonyReading {
  breakdownsStatingKey: number;
  breakdownsStatingChords: number;
  /** Distinct stated breakdown keys as written, first-appearance order. */
  distinctBreakdownKeys: string[];
  perBreakdownKey: BreakdownKeyDetail[];
  /** Returns whose tonic pitch class differs from the first breakdown. */
  returnsDifferentTonicFromFirst: number;
  /** Distinct chord identities stated in breakdowns. */
  distinctBreakdownChords: number;
  chordUses: BreakdownChordUse[];
  chordUsesTruncated: boolean;
  perBreakdownChords: BreakdownChordDetail[];
}

function previousOfKind(
  sections: readonly BreakdownSection[],
  at: number,
  kind: SectionKindName,
): BreakdownSection | null {
  for (let i = at - 1; i >= 0; i--) {
    if (sections[i].kind === kind) return sections[i];
  }
  return null;
}

function buildHarmony(sections: readonly BreakdownSection[]): HarmonyReading {
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const firstBreakdown = breakdowns[0] ?? null;
  const nonBreakdownChordIds = new Set(
    sections
      .filter((s) => !s.isBreakdown)
      .flatMap((s) => s.chordIdentities),
  );
  const hasNonBreakdownChords = nonBreakdownChordIds.size > 0;

  const perBreakdownKey: BreakdownKeyDetail[] = [];
  const perBreakdownChords: BreakdownChordDetail[] = [];
  let breakdownOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    breakdownOrdinal += 1;
    const previous = sections[at - 1] ?? null;
    const previousDrop = previousOfKind(sections, at, "drop");
    perBreakdownKey.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      stated: section.key,
      parsed: section.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null,
        section.parsedKey,
      ),
      relationToPreviousDrop: keyRelationOf(
        previousDrop?.parsedKey ?? null,
        section.parsedKey,
      ),
      relationToFirstBreakdown:
        breakdownOrdinal === 0
          ? "unstated"
          : keyRelationOf(firstBreakdown?.parsedKey ?? null, section.parsedKey),
      tonicShiftFromFirstBreakdown:
        breakdownOrdinal === 0 ||
        firstBreakdown?.parsedKey == null ||
        section.parsedKey === null
          ? null
          : intervalSemitones(
              firstBreakdown.parsedKey.tonicPitchClass,
              section.parsedKey.tonicPitchClass,
            ),
    });
    const distinctIds = [...new Set(section.chordIdentities)];
    const symbolFor = (id: string) =>
      section.chords[section.chordIdentities.indexOf(id)];
    const sharedIds = distinctIds.filter((id) => nonBreakdownChordIds.has(id));
    const breakdownOnlyIds = distinctIds.filter(
      (id) => !nonBreakdownChordIds.has(id),
    );
    perBreakdownChords.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      chords: section.chords,
      chordIdentities: section.chordIdentities,
      distinctChords: distinctIds.length,
      sharedSymbols: hasNonBreakdownChords ? sharedIds.map(symbolFor) : [],
      breakdownOnlySymbols: hasNonBreakdownChords ? breakdownOnlyIds.map(symbolFor) : [],
      sharedChordCount: hasNonBreakdownChords ? sharedIds.length : null,
      breakdownOnlyChordCount: hasNonBreakdownChords ? breakdownOnlyIds.length : null,
      sequenceRelationToPrevious: chordSequenceRelationOf(
        previous?.chords ?? [],
        section.chords,
      ),
      sequenceRelationToPreviousDrop: chordSequenceRelationOf(
        previousDrop?.chords ?? [],
        section.chords,
      ),
      sequenceRelationToFirstBreakdown:
        breakdownOrdinal === 0
          ? "unstated"
          : chordSequenceRelationOf(firstBreakdown?.chords ?? [], section.chords),
    });
  });

  const uses = new Map<string, BreakdownChordUse>();
  for (const breakdown of breakdowns) {
    const seenHere = new Set<string>();
    breakdown.chords.forEach((symbol, i) => {
      const identity = breakdown.chordIdentities[i];
      let use = uses.get(identity);
      if (use === undefined) {
        use = { symbol, identity, breakdownCount: 0, statements: 0 };
        uses.set(identity, use);
      }
      use.statements += 1;
      if (!seenHere.has(identity)) {
        seenHere.add(identity);
        use.breakdownCount += 1;
      }
    });
  }
  const chordUsesAll = [...uses.values()].sort(
    (a, b) =>
      b.breakdownCount - a.breakdownCount ||
      b.statements - a.statements ||
      a.symbol.localeCompare(b.symbol),
  );
  const distinctBreakdownKeys: string[] = [];
  for (const breakdown of breakdowns) {
    if (breakdown.key !== null && !distinctBreakdownKeys.includes(breakdown.key)) {
      distinctBreakdownKeys.push(breakdown.key);
    }
  }
  return {
    breakdownsStatingKey: breakdowns.filter((s) => s.key !== null).length,
    breakdownsStatingChords: breakdowns.filter((s) => s.chords.length > 0).length,
    distinctBreakdownKeys,
    perBreakdownKey,
    returnsDifferentTonicFromFirst: perBreakdownKey.filter(
      (detail) => detail.relationToFirstBreakdown === "different-tonic",
    ).length,
    distinctBreakdownChords: uses.size,
    chordUses: chordUsesAll.slice(0, MAX_BREAKDOWN_CHORDS_LISTED),
    chordUsesTruncated: chordUsesAll.length > MAX_BREAKDOWN_CHORDS_LISTED,
    perBreakdownChords,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: stated intensity, tempo, layers, voice, names             */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface NumericContrastDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** This breakdown minus the section immediately before, where stated. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
  /** The section immediately after minus this breakdown, where stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This breakdown minus the nearest earlier drop, where stated. */
  deltaFromPreviousDrop: number | null;
  directionFromPreviousDrop: ContrastDirection;
  deltaFromFirstBreakdown: number | null;
}

export interface NumericContrast {
  statedBreakdowns: number;
  statedSections: number;
  breakdownMean: number | null;
  breakdownMedian: number | null;
  dropMean: number | null;
  buildMean: number | null;
  chorusMean: number | null;
  verseMean: number | null;
  nonBreakdownMean: number | null;
  minBreakdown: number | null;
  maxBreakdown: number | null;
  perBreakdown: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly BreakdownSection[],
  pick: (section: BreakdownSection) => number | null,
): NumericContrast {
  const values = (list: readonly BreakdownSection[]) =>
    list.map(pick).filter((v): v is number => v !== null);
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const firstValue = breakdowns.length === 0 ? null : pick(breakdowns[0]);
  const perBreakdown: NumericContrastDetail[] = [];
  let breakdownOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    breakdownOrdinal += 1;
    const value = pick(section);
    const previous = at > 0 ? pick(sections[at - 1]) : null;
    const next = at + 1 < sections.length ? pick(sections[at + 1]) : null;
    const previousDropSection = previousOfKind(sections, at, "drop");
    const previousDrop =
      previousDropSection === null ? null : pick(previousDropSection);
    const delta = (other: number | null, flip = false) =>
      value === null || other === null
        ? null
        : round4(flip ? other - value : value - other);
    const deltaFromPrevious = delta(previous);
    const deltaToNext = delta(next, true);
    const deltaFromPreviousDrop = delta(previousDrop);
    perBreakdown.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      value,
      deltaFromPrevious,
      directionFromPrevious: directionOf(deltaFromPrevious),
      deltaToNext,
      directionToNext: directionOf(deltaToNext),
      deltaFromPreviousDrop,
      directionFromPreviousDrop: directionOf(deltaFromPreviousDrop),
      deltaFromFirstBreakdown:
        breakdownOrdinal === 0 ? null : delta(firstValue),
    });
  });
  const breakdownValues = values(breakdowns);
  return {
    statedBreakdowns: breakdownValues.length,
    statedSections: values(sections).length,
    breakdownMean: mean(breakdownValues),
    breakdownMedian: median(breakdownValues),
    dropMean: mean(values(sections.filter((s) => s.kind === "drop"))),
    buildMean: mean(
      values(sections.filter((s) => s.kind === "build")),
    ),
    chorusMean: mean(values(sections.filter((s) => s.kind === "chorus"))),
    verseMean: mean(values(sections.filter((s) => s.kind === "verse"))),
    nonBreakdownMean: mean(values(sections.filter((s) => !s.isBreakdown))),
    minBreakdown: breakdownValues.length === 0 ? null : Math.min(...breakdownValues),
    maxBreakdown: breakdownValues.length === 0 ? null : Math.max(...breakdownValues),
    perBreakdown,
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

export interface AttributionDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToPreviousDrop: AttributionRelation;
  relationToFirstBreakdown: AttributionRelation;
  /** True where this value is stated in no non-breakdown section. */
  breakdownOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedBreakdowns: number;
  distinctBreakdownValues: string[];
  breakdownsWithBreakdownOnlyValue: number;
  perBreakdown: AttributionDetail[];
}

function buildAttributionContrast(
  sections: readonly BreakdownSection[],
  pick: (section: BreakdownSection) => string | null,
  pickKey: (section: BreakdownSection) => string | null,
): AttributionContrast {
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const nonBreakdownKeys = new Set(
    sections
      .filter((s) => !s.isBreakdown)
      .map(pickKey)
      .filter((k): k is string => k !== null),
  );
  const hasNonBreakdown = nonBreakdownKeys.size > 0;
  const relation = (
    other: BreakdownSection | null,
    section: BreakdownSection,
  ): AttributionRelation => {
    const a = other === null ? null : pickKey(other);
    const b = pickKey(section);
    if (a === null || b === null) return "unstated";
    return a === b ? "same" : "different";
  };
  const distinctBreakdownValues: string[] = [];
  for (const breakdown of breakdowns) {
    const value = pick(breakdown);
    if (
      value !== null &&
      !distinctBreakdownValues.some(
        (v) => identityKey(v) === identityKey(value),
      )
    ) {
      distinctBreakdownValues.push(value);
    }
  }
  const perBreakdown: AttributionDetail[] = [];
  let breakdownOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    breakdownOrdinal += 1;
    const key = pickKey(section);
    perBreakdown.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: relation(sections[at - 1] ?? null, section),
      relationToPreviousDrop: relation(
        previousOfKind(sections, at, "drop"),
        section,
      ),
      relationToFirstBreakdown:
        breakdownOrdinal === 0 ? "unstated" : relation(breakdowns[0], section),
      breakdownOnlyValue:
        key === null || !hasNonBreakdown ? null : !nonBreakdownKeys.has(key),
    });
  });
  return {
    statedBreakdowns: breakdowns.filter((s) => pick(s) !== null).length,
    distinctBreakdownValues,
    breakdownsWithBreakdownOnlyValue: perBreakdown.filter((d) => d.breakdownOnlyValue === true)
      .length,
    perBreakdown,
  };
}

export interface BreakdownNameUse {
  name: string;
  /** Breakdowns stating this name. */
  count: number;
}

export interface BreakdownNameDetail {
  breakdownOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names stated here and not in the section immediately before. */
  enteringFromPrevious: string[];
  /** Names in the section immediately before, not stated here. */
  leavingFromPrevious: string[];
  /** Names shared with the nearest earlier drop, where stated. */
  sharedWithPreviousDrop: string[];
  /** Names stated in no non-breakdown section. */
  breakdownOnlyNames: string[];
}

export interface NameContrast {
  statedBreakdowns: number;
  distinctBreakdownNames: number;
  nameUses: BreakdownNameUse[];
  nameUsesTruncated: boolean;
  perBreakdown: BreakdownNameDetail[];
}

function buildNameContrast(
  sections: readonly BreakdownSection[],
  pickNames: (section: BreakdownSection) => string[],
  pickKeys: (section: BreakdownSection) => string[],
): NameContrast {
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const nonBreakdownKeys = new Set(
    sections.filter((s) => !s.isBreakdown).flatMap(pickKeys),
  );
  const uses = new Map<string, BreakdownNameUse>();
  for (const breakdown of breakdowns) {
    pickNames(breakdown).forEach((name, i) => {
      const key = pickKeys(breakdown)[i];
      const use = uses.get(key);
      if (use) use.count += 1;
      else uses.set(key, { name, count: 1 });
    });
  }
  const nameUsesAll = [...uses.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  const perBreakdown: BreakdownNameDetail[] = [];
  let breakdownOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    breakdownOrdinal += 1;
    const names = pickNames(section);
    const keys = pickKeys(section);
    const previous = sections[at - 1] ?? null;
    const previousKeys = new Set(previous === null ? [] : pickKeys(previous));
    const previousNames = previous === null ? [] : pickNames(previous);
    const previousDrop = previousOfKind(sections, at, "drop");
    const dropKeys = new Set(
      previousDrop === null ? [] : pickKeys(previousDrop),
    );
    perBreakdown.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      names,
      enteringFromPrevious:
        previous === null
          ? []
          : names.filter((_, i) => !previousKeys.has(keys[i])),
      leavingFromPrevious: previousNames.filter(
        (_, i) => !keys.includes(pickKeys(previous as BreakdownSection)[i]),
      ),
      sharedWithPreviousDrop: names.filter((_, i) => dropKeys.has(keys[i])),
      breakdownOnlyNames:
        nonBreakdownKeys.size === 0
          ? []
          : names.filter((_, i) => !nonBreakdownKeys.has(keys[i])),
    });
  });
  return {
    statedBreakdowns: breakdowns.filter((s) => pickNames(s).length > 0).length,
    distinctBreakdownNames: uses.size,
    nameUses: nameUsesAll.slice(0, MAX_BREAKDOWN_NAMES_LISTED),
    nameUsesTruncated: nameUsesAll.length > MAX_BREAKDOWN_NAMES_LISTED,
    perBreakdown,
  };
}

export interface ContrastReading {
  intensity: NumericContrast;
  bpm: NumericContrast;
  layers: NumericContrast;
  voice: AttributionContrast;
  role: AttributionContrast;
  instruments: NameContrast;
  cues: NameContrast;
}

function buildContrast(sections: readonly BreakdownSection[]): ContrastReading {
  return {
    intensity: buildNumericContrast(sections, (s) => s.intensity),
    bpm: buildNumericContrast(sections, (s) => s.bpm),
    layers: buildNumericContrast(sections, (s) => s.layerCount),
    voice: buildAttributionContrast(
      sections,
      (s) => s.voice,
      (s) => s.voiceKey,
    ),
    role: buildAttributionContrast(
      sections,
      (s) => s.role,
      (s) => s.roleKey,
    ),
    instruments: buildNameContrast(
      sections,
      (s) => s.instruments,
      (s) => s.instrumentKeys,
    ),
    cues: buildNameContrast(
      sections,
      (s) => s.cues,
      (s) => s.cueKeys,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Returns: each breakdown against the first and the one before             */
/* ------------------------------------------------------------------ */

export type BreakdownWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface BreakdownReturnComparison {
  /** Reference breakdown ordinal: 0 for vsFirst, the prior for vsPrevious. */
  referenceOrdinal: number;
  wordingRelation: BreakdownWordingRelation;
  sharedDistinctWords: number | null;
  addedDistinctWords: string[];
  droppedDistinctWords: string[];
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  /** This breakdown minus the reference, where both state the channel. */
  barsDifference: number | null;
  beatsDifference: number | null;
  secondsDifference: number | null;
  repeatCountDifference: number;
  intensityDifference: number | null;
  bpmDifference: number | null;
  layerDifference: number | null;
  keyRelation: KeyRelation;
  tonicShiftFromReference: number | null;
  chordSequenceRelation: ChordSequenceRelation;
  sharedChordCount: number | null;
  newChordCount: number | null;
  voiceRelation: AttributionRelation;
  roleRelation: AttributionRelation;
  /** Instrument names entering / leaving against the reference. */
  instrumentsEntering: string[];
  instrumentsLeaving: string[];
  cuesEntering: string[];
  cuesLeaving: string[];
}

export interface BreakdownReturn {
  breakdownOrdinal: number;
  sectionIndex: number;
  label: string;
  vsFirst: BreakdownReturnComparison | null;
  vsPrevious: BreakdownReturnComparison | null;
}

export interface ReturnsReading {
  returns: BreakdownReturn[];
  /** Returns after the first, counted by wording relation to it. */
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  unstatedWordingReturns: number;
  /** Null where fewer than two breakdowns state wording to compare. */
  allReturnsExact: boolean | null;
  allReturnsNormalizedEqual: boolean | null;
  distinctExactTexts: number;
  distinctNormalizedTexts: number;
  sameBarsAsFirstCount: number;
  longerThanFirstCount: number;
  shorterThanFirstCount: number;
  keyChangeReturns: number;
  voiceChangeReturns: number;
}

function compareBreakdownPair(
  reference: BreakdownSection,
  referenceOrdinal: number,
  section: BreakdownSection,
): BreakdownReturnComparison {
  const bothWording = reference.words.length > 0 && section.words.length > 0;
  const referenceWords = new Set(reference.words);
  const sectionWords = new Set(section.words);
  let wordingRelation: BreakdownWordingRelation;
  if (!bothWording) wordingRelation = "unstated";
  else if (reference.text === section.text) wordingRelation = "exact";
  else if (reference.words.join(" ") === section.words.join(" ")) {
    wordingRelation = "normalized-equal";
  } else if ([...sectionWords].some((w) => referenceWords.has(w))) {
    wordingRelation = "shared-words";
  } else wordingRelation = "no-shared-words";
  const difference = (
    pick: (s: BreakdownSection) => number | null,
  ): number | null => {
    const a = pick(reference);
    const b = pick(section);
    return a === null || b === null ? null : round4(b - a);
  };
  const attribution = (
    pick: (s: BreakdownSection) => string | null,
  ): AttributionRelation => {
    const a = pick(reference);
    const b = pick(section);
    if (a === null || b === null) return "unstated";
    return a === b ? "same" : "different";
  };
  const nameDelta = (
    pickNames: (s: BreakdownSection) => string[],
    pickKeys: (s: BreakdownSection) => string[],
  ) => {
    const referenceKeys = new Set(pickKeys(reference));
    const sectionKeys = new Set(pickKeys(section));
    return {
      entering: pickNames(section).filter(
        (_, i) => !referenceKeys.has(pickKeys(section)[i]),
      ),
      leaving: pickNames(reference).filter(
        (_, i) => !sectionKeys.has(pickKeys(reference)[i]),
      ),
    };
  };
  const instruments = nameDelta(
    (s) => s.instruments,
    (s) => s.instrumentKeys,
  );
  const cues = nameDelta(
    (s) => s.cues,
    (s) => s.cueKeys,
  );
  const referenceChords = new Set(reference.chordIdentities);
  const sectionChords = new Set(section.chordIdentities);
  const bothChords =
    reference.chords.length > 0 && section.chords.length > 0;
  return {
    referenceOrdinal,
    wordingRelation,
    sharedDistinctWords: bothWording
      ? [...sectionWords].filter((w) => referenceWords.has(w)).length
      : null,
    addedDistinctWords: bothWording
      ? [...sectionWords].filter((w) => !referenceWords.has(w)).sort()
      : [],
    droppedDistinctWords: bothWording
      ? [...referenceWords].filter((w) => !sectionWords.has(w)).sort()
      : [],
    wordEditDistance: bothWording
      ? wordEditDistance(reference.words, section.words)
      : null,
    commonOpeningWords: bothWording
      ? commonOpeningWords(reference.words, section.words)
      : null,
    commonClosingWords: bothWording
      ? commonClosingWords(reference.words, section.words)
      : null,
    barsDifference: difference((s) => s.bars),
    beatsDifference: difference((s) => s.beats),
    secondsDifference: difference((s) => s.durationSeconds),
    repeatCountDifference: section.repeatCount - reference.repeatCount,
    intensityDifference: difference((s) => s.intensity),
    bpmDifference: difference((s) => s.bpm),
    layerDifference: difference((s) => s.layerCount),
    keyRelation: keyRelationOf(reference.parsedKey, section.parsedKey),
    tonicShiftFromReference:
      reference.parsedKey === null || section.parsedKey === null
        ? null
        : intervalSemitones(
            reference.parsedKey.tonicPitchClass,
            section.parsedKey.tonicPitchClass,
          ),
    chordSequenceRelation: chordSequenceRelationOf(
      reference.chords,
      section.chords,
    ),
    sharedChordCount: bothChords
      ? [...sectionChords].filter((id) => referenceChords.has(id)).length
      : null,
    newChordCount: bothChords
      ? [...sectionChords].filter((id) => !referenceChords.has(id)).length
      : null,
    voiceRelation: attribution((s) => s.voiceKey),
    roleRelation: attribution((s) => s.roleKey),
    instrumentsEntering: instruments.entering,
    instrumentsLeaving: instruments.leaving,
    cuesEntering: cues.entering,
    cuesLeaving: cues.leaving,
  };
}

function buildReturns(sections: readonly BreakdownSection[]): ReturnsReading {
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const returns: BreakdownReturn[] = breakdowns.map((breakdown, breakdownOrdinal) => ({
    breakdownOrdinal,
    sectionIndex: breakdown.index,
    label: breakdown.label,
    vsFirst:
      breakdownOrdinal === 0
        ? null
        : compareBreakdownPair(breakdowns[0], 0, breakdown),
    vsPrevious:
      breakdownOrdinal === 0
        ? null
        : compareBreakdownPair(breakdowns[breakdownOrdinal - 1], breakdownOrdinal - 1, breakdown),
  }));
  const comparisons = returns
    .map((entry) => entry.vsFirst)
    .filter((c): c is BreakdownReturnComparison => c !== null);
  const statedComparisons = comparisons.filter(
    (c) => c.wordingRelation !== "unstated",
  );
  const withWording = breakdowns.filter((s) => s.words.length > 0);
  return {
    returns,
    exactReturns: comparisons.filter((c) => c.wordingRelation === "exact")
      .length,
    normalizedEqualReturns: comparisons.filter(
      (c) => c.wordingRelation === "normalized-equal",
    ).length,
    variedReturns: comparisons.filter(
      (c) =>
        c.wordingRelation === "shared-words" ||
        c.wordingRelation === "no-shared-words",
    ).length,
    unstatedWordingReturns: comparisons.filter(
      (c) => c.wordingRelation === "unstated",
    ).length,
    allReturnsExact:
      statedComparisons.length === 0
        ? null
        : statedComparisons.every((c) => c.wordingRelation === "exact"),
    allReturnsNormalizedEqual:
      statedComparisons.length === 0
        ? null
        : statedComparisons.every(
            (c) =>
              c.wordingRelation === "exact" ||
              c.wordingRelation === "normalized-equal",
          ),
    distinctExactTexts: new Set(withWording.map((s) => s.text)).size,
    distinctNormalizedTexts: new Set(
      withWording.map((s) => s.words.join(" ")),
    ).size,
    sameBarsAsFirstCount: comparisons.filter(
      (c) => c.barsDifference === 0,
    ).length,
    longerThanFirstCount: comparisons.filter(
      (c) => c.barsDifference !== null && c.barsDifference > 0,
    ).length,
    shorterThanFirstCount: comparisons.filter(
      (c) => c.barsDifference !== null && c.barsDifference < 0,
    ).length,
    keyChangeReturns: comparisons.filter(
      (c) => c.keyRelation === "different-tonic",
    ).length,
    voiceChangeReturns: comparisons.filter(
      (c) => c.voiceRelation === "different",
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors and material echoes                                       */
/* ------------------------------------------------------------------ */

export interface BreakdownNeighborKindUse {
  kind: SectionKindName;
  count: number;
}

export interface NeighborReading {
  breakdownsAfterDrop: number;
  breakdownsAfterBuild: number;
  breakdownsAfterChorus: number;
  breakdownsBeforeVerse: number;
  breakdownsBeforeBuild: number;
  breakdownsBeforeChorus: number;
  breakdownsBeforeOutro: number;
  breakdownsBeforeDrop: number;
  dropBreakdownVerseArrivals: number;
  dropBreakdownBuildArrivals: number;
  dropBreakdownOutroArrivals: number;
  chorusBreakdownBuildArrivals: number;
  chorusBreakdownVerseArrivals: number;
  /** Drops immediately followed by a breakdown, of the drops written. */
  dropsFollowedByBreakdown: number;
  buildsFollowedByBreakdown: number;
  chorusesFollowedByBreakdown: number;
  /** Builds immediately preceded by a breakdown, of the builds written. */
  buildsPrecededByBreakdown: number;
  previousKindUses: BreakdownNeighborKindUse[];
  nextKindUses: BreakdownNeighborKindUse[];
}

function kindUsesOf(
  kinds: readonly (SectionKindName | null)[],
): BreakdownNeighborKindUse[] {
  const uses: BreakdownNeighborKindUse[] = [];
  for (const kind of kinds) {
    if (kind === null) continue;
    const use = uses.find((entry) => entry.kind === kind);
    if (use) use.count += 1;
    else uses.push({ kind, count: 1 });
  }
  return uses;
}

function buildNeighbors(
  sections: readonly BreakdownSection[],
  placement: PlacementReading,
): NeighborReading {
  const breakdowns = placement.breakdowns;
  const followedByBreakdown = (kind: SectionKindName) =>
    sections.filter(
      (s, at) => s.kind === kind && sections[at + 1]?.isBreakdown === true,
    ).length;
  return {
    breakdownsAfterDrop: breakdowns.filter((d) => d.previousIsDrop).length,
    breakdownsAfterBuild: breakdowns.filter((d) => d.previousIsBuild).length,
    breakdownsAfterChorus: breakdowns.filter((d) => d.previousIsChorus).length,
    breakdownsBeforeVerse: breakdowns.filter((d) => d.nextIsVerse).length,
    breakdownsBeforeBuild: breakdowns.filter((d) => d.nextIsBuild).length,
    breakdownsBeforeChorus: breakdowns.filter((d) => d.nextIsChorus).length,
    breakdownsBeforeOutro: breakdowns.filter((d) => d.nextIsOutro).length,
    breakdownsBeforeDrop: breakdowns.filter((d) => d.nextIsDrop).length,
    dropBreakdownVerseArrivals: breakdowns.filter((d) => d.dropBreakdownVerse).length,
    dropBreakdownBuildArrivals: breakdowns.filter((d) => d.dropBreakdownBuild)
      .length,
    dropBreakdownOutroArrivals: breakdowns.filter((d) => d.dropBreakdownOutro).length,
    chorusBreakdownBuildArrivals: breakdowns.filter(
      (d) => d.chorusBreakdownBuild,
    ).length,
    chorusBreakdownVerseArrivals: breakdowns.filter(
      (d) => d.chorusBreakdownVerse,
    ).length,
    dropsFollowedByBreakdown: followedByBreakdown("drop"),
    buildsFollowedByBreakdown: followedByBreakdown("build"),
    chorusesFollowedByBreakdown: followedByBreakdown("chorus"),
    buildsPrecededByBreakdown: sections.filter(
      (s, at) => s.kind === "build" && sections[at - 1]?.isBreakdown === true,
    ).length,
    previousKindUses: kindUsesOf(breakdowns.map((d) => d.previous?.kind ?? null)),
    nextKindUses: kindUsesOf(breakdowns.map((d) => d.next?.kind ?? null)),
  };
}

export interface BreakdownMaterialEcho {
  breakdownOrdinal: number;
  sectionIndex: number;
  /**
   * Earlier non-breakdown sections carrying this breakdown's exact wording
   * or its exact chord sequence. Those sections keep their own
   * kinds; the echo is a stated-material fact, not a promotion.
   */
  exactWordingEchoes: BreakdownNeighborRef[];
  exactWordingEchoCount: number;
  chordSequenceEchoes: BreakdownNeighborRef[];
  chordSequenceEchoCount: number;
}

function buildMaterialEchoes(
  sections: readonly BreakdownSection[],
): BreakdownMaterialEcho[] {
  const echoes: BreakdownMaterialEcho[] = [];
  let breakdownOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isBreakdown) return;
    breakdownOrdinal += 1;
    const earlier = sections.slice(0, at).filter((s) => !s.isBreakdown);
    const wordingEchoes =
      section.text === ""
        ? []
        : earlier.filter((s) => s.text === section.text);
    const chordEchoes =
      section.chords.length === 0
        ? []
        : earlier.filter(
            (s) =>
              s.chords.length === section.chords.length &&
              s.chordIdentities.every(
                (id, i) => id === section.chordIdentities[i],
              ),
          );
    const ref = (s: BreakdownSection): BreakdownNeighborRef => ({
      sectionIndex: s.index,
      label: s.label,
      kind: s.kind,
    });
    echoes.push({
      breakdownOrdinal,
      sectionIndex: section.index,
      exactWordingEchoes: wordingEchoes
        .slice(0, MAX_BREAKDOWN_ECHOES_LISTED)
        .map(ref),
      exactWordingEchoCount: wordingEchoes.length,
      chordSequenceEchoes: chordEchoes
        .slice(0, MAX_BREAKDOWN_ECHOES_LISTED)
        .map(ref),
      chordSequenceEchoCount: chordEchoes.length,
    });
  });
  return echoes;
}

/* ------------------------------------------------------------------ */
/* Named shapes: exact matches, all of them listed                     */
/* ------------------------------------------------------------------ */

export interface NamedBreakdownShape {
  id: string;
  name: string;
  definition: string;
}

export const NAMED_BREAKDOWN_SHAPES: readonly NamedBreakdownShape[] = [
  { id: "no-breakdown", name: "no breakdown",
    definition: "the written sequence states sections and none is labeled breakdown or stated kind breakdown" },
  { id: "single-breakdown", name: "single breakdown",
    definition: "exactly one written breakdown" },
  { id: "multiple-breakdowns", name: "multiple breakdowns",
    definition: "two or more written breakdowns" },
  { id: "breakdown-only-section", name: "breakdown as the only section",
    definition: "the written sequence is one breakdown and nothing else" },
  { id: "drop-breakdown-verse", name: "drop–breakdown–verse",
    definition: "at least one breakdown stands with a drop immediately before it and a verse immediately after it" },
  { id: "drop-breakdown-build", name: "drop–breakdown–build",
    definition: "at least one breakdown stands with a drop immediately before it and a build immediately after it" },
  { id: "drop-breakdown-outro", name: "drop–breakdown–outro",
    definition: "at least one breakdown stands with a drop immediately before it and an outro immediately after it" },
  { id: "chorus-breakdown-build", name: "chorus–breakdown–build",
    definition: "at least one breakdown stands with a chorus immediately before it and a build immediately after it" },
  { id: "chorus-breakdown-verse", name: "chorus–breakdown–verse",
    definition: "at least one breakdown stands with a chorus immediately before it and a verse immediately after it" },
  { id: "every-breakdown-after-drop", name: "every breakdown after a drop",
    definition: "at least one breakdown is written and every breakdown has a drop immediately before it" },
  { id: "every-drop-followed-by-breakdown", name: "every drop followed by a breakdown",
    definition: "at least one drop is written and every drop has a breakdown immediately after it" },
  { id: "every-breakdown-before-build", name: "every breakdown before a build",
    definition: "at least one breakdown is written and every breakdown has a build immediately after it" },
  { id: "every-build-after-breakdown", name: "every build after a breakdown",
    definition: "at least one build is written and every build has a breakdown immediately before it" },
  { id: "breakdown-without-earlier-drop", name: "breakdown without an earlier drop",
    definition: "at least one breakdown stands with no drop anywhere before it in the written sequence" },
  { id: "breakdown-without-later-build", name: "breakdown without a later build",
    definition: "at least one breakdown stands with no build anywhere after it in the written sequence" },
  { id: "build-beside-breakdown", name: "build beside a breakdown",
    definition: "at least one build and at least one breakdown are written, counted as their own kinds" },
  { id: "chorus-beside-breakdown", name: "chorus beside a breakdown",
    definition: "at least one chorus and at least one breakdown are written, counted as their own kinds" },
  { id: "drop-beside-breakdown", name: "drop beside a breakdown",
    definition: "at least one drop and at least one breakdown are written, counted as their own kinds" },
  { id: "breakdown-opens-song", name: "breakdown opens the sequence",
    definition: "the first written section is a breakdown" },
  { id: "breakdown-closes-song", name: "breakdown closes the sequence",
    definition: "the last written section is a breakdown" },
  { id: "opening-breakdown-run", name: "opening breakdown run",
    definition: "the sequence opens with two or more consecutive breakdowns" },
  { id: "closing-breakdown-run", name: "closing breakdown run",
    definition: "the sequence closes with two or more consecutive breakdowns" },
  { id: "consecutive-breakdowns", name: "consecutive breakdowns",
    definition: "two written breakdowns stand with no section between them" },
  { id: "evenly-spaced-returns", name: "evenly spaced returns",
    definition: "at least two gaps between successive breakdowns, every gap the same written section count" },
  { id: "exact-returns", name: "exact returns",
    definition: "at least one return states wording and every stated return matches the first breakdown exactly as written" },
  { id: "varied-return", name: "varied return",
    definition: "at least one return states wording that differs from the first breakdown beyond case, punctuation, and spacing" },
  { id: "final-breakdown-longer", name: "final breakdown longer in stated bars",
    definition: "at least two breakdowns state bars and the last stated bar count is larger than the first" },
  { id: "final-breakdown-shorter", name: "final breakdown shorter in stated bars",
    definition: "at least two breakdowns state bars and the last stated bar count is smaller than the first" },
  { id: "breakdown-stated-repeat", name: "breakdown with a stated repeat",
    definition: "at least one breakdown states a repeat count above one play" },
  { id: "two-bar-breakdown", name: "two-bar breakdown",
    definition: "at least one breakdown states a length of two bars" },
  { id: "four-bar-breakdown", name: "four-bar breakdown",
    definition: "at least one breakdown states a length of four bars" },
  { id: "eight-bar-breakdown", name: "eight-bar breakdown",
    definition: "at least one breakdown states a length of eight bars" },
  { id: "sixteen-bar-breakdown", name: "sixteen-bar breakdown",
    definition: "at least one breakdown states a length of sixteen bars" },
  { id: "breakdown-without-stated-wording", name: "breakdown without stated wording",
    definition: "at least one breakdown states no wording; the wording may simply not be written down" },
  { id: "title-phrase-in-breakdown", name: "title phrase in a breakdown",
    definition: "a stated title's whole normalized phrase appears in at least one breakdown's stated wording" },
  { id: "intensity-rises-from-drop", name: "stated intensity rises from the drop",
    definition: "at least one breakdown with an earlier drop states intensity on both sides and every such stated step rises" },
  { id: "layers-rise-from-drop", name: "stated layers rise from the drop",
    definition: "at least one breakdown with an earlier drop states a layer count on both sides and every such stated step rises" },
  { id: "intensity-falls-from-drop", name: "stated intensity falls from the drop",
    definition: "at least one breakdown with an earlier drop states intensity on both sides and every such stated step falls" },
  { id: "layers-fall-from-drop", name: "stated layers fall from the drop",
    definition: "at least one breakdown with an earlier drop states a layer count on both sides and every such stated step falls" },
  { id: "intensity-rises-to-next", name: "stated intensity rises to the next section",
    definition: "at least one breakdown and its next section state intensity and every such stated step rises" },
  { id: "layers-rise-to-next", name: "stated layers rise to the next section",
    definition: "at least one breakdown and its next section state a layer count and every such stated step rises" },
  { id: "key-change-return", name: "key-change return",
    definition: "at least one return states a key whose tonic differs from the first breakdown's stated tonic" },
  { id: "voice-change-return", name: "voice-change return",
    definition: "at least one return states a voice different from the first breakdown's stated voice" },
];

interface ShapeInputs {
  sections: readonly BreakdownSection[];
  context: BreakdownContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
}

function matchShapes(inputs: ShapeInputs): NamedBreakdownShape[] {
  const { sections, context, placement, length, wording, contrast } = inputs;
  const { returns, neighbors } = inputs;
  const breakdowns = sections.filter((s) => s.isBreakdown);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-breakdown", sections.length > 0 && breakdowns.length === 0);
  add("single-breakdown", breakdowns.length === 1);
  add("multiple-breakdowns", breakdowns.length >= 2);
  add("breakdown-only-section", sections.length === 1 && breakdowns.length === 1);
  add("drop-breakdown-verse", neighbors.dropBreakdownVerseArrivals > 0);
  add("drop-breakdown-build", neighbors.dropBreakdownBuildArrivals > 0);
  add("drop-breakdown-outro", neighbors.dropBreakdownOutroArrivals > 0);
  add("chorus-breakdown-build", neighbors.chorusBreakdownBuildArrivals > 0);
  add("chorus-breakdown-verse", neighbors.chorusBreakdownVerseArrivals > 0);
  add(
    "every-breakdown-after-drop",
    breakdowns.length > 0 && neighbors.breakdownsAfterDrop === breakdowns.length,
  );
  const dropAts = sections
    .map((s, at) => (s.kind === "drop" ? at : -1))
    .filter((at) => at >= 0);
  add(
    "every-drop-followed-by-breakdown",
    dropAts.length > 0 &&
      dropAts.every((at) => sections[at + 1]?.isBreakdown === true),
  );
  add(
    "every-breakdown-before-build",
    breakdowns.length > 0 &&
      neighbors.breakdownsBeforeBuild === breakdowns.length,
  );
  add(
    "every-build-after-breakdown",
    context.buildCount > 0 &&
      neighbors.buildsPrecededByBreakdown === context.buildCount,
  );
  add("breakdown-without-earlier-drop", placement.withoutEarlierDropCount > 0);
  add("breakdown-without-later-build", placement.withoutLaterBuildCount > 0);
  add(
    "build-beside-breakdown",
    breakdowns.length > 0 && context.buildCount > 0,
  );
  add("chorus-beside-breakdown", breakdowns.length > 0 && context.chorusCount > 0);
  add("drop-beside-breakdown", breakdowns.length > 0 && context.dropCount > 0);
  add("breakdown-opens-song", placement.openingRunLength > 0);
  add("breakdown-closes-song", placement.closingRunLength > 0);
  add("opening-breakdown-run", placement.openingRunLength >= 2);
  add("closing-breakdown-run", placement.closingRunLength >= 2);
  add("consecutive-breakdowns", placement.consecutivePairs > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add(
    "exact-returns",
    returns.exactReturns > 0 && returns.allReturnsExact === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const barValues = length.measures.bars.breakdownValues;
  add(
    "final-breakdown-longer",
    barValues.length >= 2 && barValues[barValues.length - 1] > barValues[0],
  );
  add(
    "final-breakdown-shorter",
    barValues.length >= 2 && barValues[barValues.length - 1] < barValues[0],
  );
  add("breakdown-stated-repeat", breakdowns.some((s) => s.repeatCount > 1));
  add("two-bar-breakdown", length.twoBarCount > 0);
  add("four-bar-breakdown", length.fourBarCount > 0);
  add("eight-bar-breakdown", length.eightBarCount > 0);
  add("sixteen-bar-breakdown", length.sixteenBarCount > 0);
  add("breakdown-without-stated-wording", wording.breakdownsWithoutStatedWording > 0);
  add("title-phrase-in-breakdown", wording.title.titlePhraseInBreakdown === true);
  const rises = contrast.intensity.perBreakdown
    .map((detail) => detail.deltaFromPreviousDrop)
    .filter((delta): delta is number => delta !== null);
  add(
    "intensity-rises-from-drop",
    rises.length > 0 && rises.every((delta) => delta > 0),
  );
  const layerRises = contrast.layers.perBreakdown
    .map((detail) => detail.deltaFromPreviousDrop)
    .filter((delta): delta is number => delta !== null);
  add(
    "layers-rise-from-drop",
    layerRises.length > 0 && layerRises.every((delta) => delta > 0),
  );
  add(
    "intensity-falls-from-drop",
    rises.length > 0 && rises.every((delta) => delta < 0),
  );
  add(
    "layers-fall-from-drop",
    layerRises.length > 0 && layerRises.every((delta) => delta < 0),
  );
  const nextRises = contrast.intensity.perBreakdown
    .map((detail) => detail.deltaToNext)
    .filter((delta): delta is number => delta !== null);
  add(
    "intensity-rises-to-next",
    nextRises.length > 0 && nextRises.every((delta) => delta > 0),
  );
  const nextLayerRises = contrast.layers.perBreakdown
    .map((detail) => detail.deltaToNext)
    .filter((delta): delta is number => delta !== null);
  add(
    "layers-rise-to-next",
    nextLayerRises.length > 0 &&
      nextLayerRises.every((delta) => delta > 0),
  );
  add("key-change-return", returns.keyChangeReturns > 0);
  add("voice-change-return", returns.voiceChangeReturns > 0);
  return NAMED_BREAKDOWN_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface BreakdownReading {
  /** Written sections read. */
  sectionCount: number;
  /** Sections given, counting any past the cap. */
  requestedSections: number;
  truncated: boolean;
  /** Written breakdowns, labeled or stated kind breakdown. */
  breakdownCount: number;
  /** Sections as played, stated repeats expanded. */
  expandedSectionCount: number;
  /** Breakdown plays as played, stated repeats expanded. */
  expandedBreakdownCount: number;
  sections: BreakdownSection[];
  breakdowns: BreakdownSection[];
  unread: UnreadBreakdownInput[];
  context: BreakdownContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
  materialEchoes: BreakdownMaterialEcho[];
  shapes: NamedBreakdownShape[];
  /** Stated limits of the reading, in plain words. */
  assumptions: string[];
  /** One descriptive sentence; named shapes, never a verdict. */
  label: string;
}

function readingLabel(
  sections: readonly BreakdownSection[],
  placement: PlacementReading,
  shapes: readonly NamedBreakdownShape[],
): string {
  if (sections.length === 0) {
    return "No sections to read; nothing was promoted to a breakdown.";
  }
  const breakdowns = sections.filter((s) => s.isBreakdown);
  if (breakdowns.length === 0) {
    return (
      `${sections.length} written section${sections.length === 1 ? "" : "s"}, ` +
      "none labeled breakdown; drop, build, chorus, and every other " +
      "section kept its own kind and nothing was promoted — described, " +
      "not graded."
    );
  }
  const first = placement.breakdowns[0];
  const between =
    first.previous !== null && first.next !== null
      ? ` between ${first.previous.label} and ${first.next.label}`
      : first.previous !== null
        ? ` after ${first.previous.label}`
        : first.next !== null
          ? ` before ${first.next.label}`
          : "";
  const shapeNames = shapes.map((shape) => shape.name).join(", ");
  return (
    `${breakdowns.length} labeled breakdown${breakdowns.length === 1 ? "" : "s"} in ` +
    `${sections.length} written sections; the first stands at position ` +
    `${first.sectionIndex + 1} of ${sections.length}${between}. ` +
    `Shapes as written: ${shapeNames} — described, not graded.`
  );
}

/**
 * Read the labeled breakdowns inside a stated section sequence.
 * Pure and deterministic: the input is not mutated, and the same
 * input always gives the same reading.
 */
export function describeBreakdown(
  input: readonly BreakdownInput[] | string,
  options: BreakdownOptions = {},
): BreakdownReading {
  const normalized = normalize(input);
  const resolved = resolveOptions(options);
  const { sections } = normalized;
  const assumptions = [...normalized.assumptions, ...resolved.assumptions];
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const length = buildLength(sections, resolved);
  const wording = buildWording(sections, resolved, assumptions);
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const returns = buildReturns(sections);
  const neighbors = buildNeighbors(sections, placement);
  const materialEchoes = buildMaterialEchoes(sections);
  const shapes = matchShapes({
    sections,
    context,
    placement,
    length,
    wording,
    contrast,
    returns,
    neighbors,
  });
  const breakdowns = sections.filter((s) => s.isBreakdown);
  return {
    sectionCount: sections.length,
    requestedSections: normalized.requestedSections,
    truncated: normalized.truncated,
    breakdownCount: breakdowns.length,
    expandedSectionCount: sections.reduce(
      (sum, s) => sum + s.repeatCount,
      0,
    ),
    expandedBreakdownCount: breakdowns.reduce((sum, s) => sum + s.repeatCount, 0),
    sections,
    breakdowns,
    unread: normalized.unread,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    returns,
    neighbors,
    materialEchoes,
    shapes,
    assumptions,
    label: readingLabel(sections, placement, shapes),
  };
}

export const describeBreakdownDepth = describeBreakdown;
export const describeSongBreakdown = describeBreakdown;

/* ------------------------------------------------------------------ */
/* Expansion and comparison                                            */
/* ------------------------------------------------------------------ */

export interface TransformedBreakdown {
  /** Played sections, one entry per play, repeats removed. */
  sections: BreakdownSectionObject[];
  /** Played sections in total, counting any past the listing cap. */
  expandedSectionCount: number;
  expandedBreakdownCount: number;
  truncated: boolean;
  description: string;
}

/**
 * Expand stated repeats into the played sequence: each section
 * appears once per stated play, with its label, stated kind, and
 * stated channels carried and the repeat count removed. Kinds are
 * unchanged by expansion — a repeated drop is still a drop,
 * never a breakdown. The listing is capped; the counts stay exact.
 */
export function expandBreakdownRepeats(
  input: readonly BreakdownInput[] | string,
): TransformedBreakdown {
  const { sections } = normalize(input);
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount,
    0,
  );
  const expandedBreakdownCount = sections
    .filter((s) => s.isBreakdown)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const listed: BreakdownSectionObject[] = [];
  for (const section of sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (listed.length >= MAX_EXPANDED_BREAKDOWN_SECTIONS) break;
      const object: BreakdownSectionObject = { label: section.label };
      if (section.kindSource === "stated") object.kind = section.kind;
      if (section.text !== "") object.text = section.text;
      if (section.bars !== null) object.bars = section.bars;
      if (section.beats !== null) object.beats = section.beats;
      if (section.durationSeconds !== null) {
        object.durationSeconds = section.durationSeconds;
      }
      if (section.intensity !== null) object.intensity = section.intensity;
      if (section.bpm !== null) object.bpm = section.bpm;
      if (section.key !== null) object.key = section.key;
      if (section.voice !== null) object.voice = section.voice;
      if (section.role !== null) object.role = section.role;
      if (section.chords.length > 0) object.chords = [...section.chords];
      if (section.instruments.length > 0) {
        object.instruments = [...section.instruments];
      }
      if (section.cues.length > 0) object.cues = [...section.cues];
      listed.push(object);
    }
    if (listed.length >= MAX_EXPANDED_BREAKDOWN_SECTIONS) break;
  }
  const truncated = expandedSectionCount > listed.length;
  return {
    sections: listed,
    expandedSectionCount,
    expandedBreakdownCount,
    truncated,
    description:
      `${expandedSectionCount} played sections, ` +
      `${expandedBreakdownCount} of them breakdown plays` +
      (truncated
        ? `; the first ${listed.length} are listed`
        : "") +
      " — kinds as written, described, not graded.",
  };
}

export interface BreakdownComparison {
  sectionCounts: [number, number];
  breakdownCounts: [number, number];
  sameBreakdownCount: boolean;
  expandedBreakdownCounts: [number, number];
  firstBreakdownPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known written breakdown bars, each reading's stated part. */
  knownBreakdownBars: { first: number; second: number; difference: number };
  /** Known played breakdown bars, stated repeats expanded. */
  knownPlayedBreakdownBars: { first: number; second: number; difference: number };
  dropBreakdownVerseArrivals: [number, number];
  breakdownsAfterDrop: [number, number];
  breakdownsBeforeBuild: [number, number];
  exactReturns: [number, number];
  variedReturns: [number, number];
  previousKindBeforeFirstBreakdown: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  nextKindAfterFirstBreakdown: [SectionKindName | null, SectionKindName | null];
  /** Breakdown-only words stated in both songs' breakdowns, sorted. */
  sharedBreakdownOnlyWords: string[];
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  shapesInBoth: string[];
  label: string;
}

/**
 * Compare two stated sequences by their labeled breakdowns, side by
 * side. Differences are second minus first; neither song is
 * ranked against the other.
 */
export function compareBreakdowns(
  first: readonly BreakdownInput[] | string,
  second: readonly BreakdownInput[] | string,
  options: BreakdownOptions = {},
): BreakdownComparison {
  const a = describeBreakdown(first, options);
  const b = describeBreakdown(second, options);
  const firstShare = a.placement.firstPositionShare;
  const secondShare = b.placement.firstPositionShare;
  const knownBars = (reading: BreakdownReading) =>
    reading.length.measures.bars.knownBreakdownTotal;
  const knownPlayedBars = (reading: BreakdownReading) =>
    reading.length.measures.bars.playedKnownBreakdownTotal;
  const aShapes = a.shapes.map((s) => s.id);
  const bShapes = b.shapes.map((s) => s.id);
  const aBreakdownOnly = new Set(a.wording.breakdownOnlyWords);
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    breakdownCounts: [a.breakdownCount, b.breakdownCount],
    sameBreakdownCount: a.breakdownCount === b.breakdownCount,
    expandedBreakdownCounts: [a.expandedBreakdownCount, b.expandedBreakdownCount],
    firstBreakdownPositionShares: {
      first: firstShare,
      second: secondShare,
      difference:
        firstShare === null || secondShare === null
          ? null
          : round4(secondShare - firstShare),
    },
    knownBreakdownBars: {
      first: knownBars(a),
      second: knownBars(b),
      difference: round4(knownBars(b) - knownBars(a)),
    },
    knownPlayedBreakdownBars: {
      first: knownPlayedBars(a),
      second: knownPlayedBars(b),
      difference: round4(knownPlayedBars(b) - knownPlayedBars(a)),
    },
    dropBreakdownVerseArrivals: [
      a.neighbors.dropBreakdownVerseArrivals,
      b.neighbors.dropBreakdownVerseArrivals,
    ],
    breakdownsAfterDrop: [a.neighbors.breakdownsAfterDrop, b.neighbors.breakdownsAfterDrop],
    breakdownsBeforeBuild: [
      a.neighbors.breakdownsBeforeBuild,
      b.neighbors.breakdownsBeforeBuild,
    ],
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstBreakdown: [
      a.placement.breakdowns[0]?.previous?.kind ?? null,
      b.placement.breakdowns[0]?.previous?.kind ?? null,
    ],
    nextKindAfterFirstBreakdown: [
      a.placement.breakdowns[0]?.next?.kind ?? null,
      b.placement.breakdowns[0]?.next?.kind ?? null,
    ],
    sharedBreakdownOnlyWords: b.wording.breakdownOnlyWords
      .filter((word) => aBreakdownOnly.has(word))
      .sort(),
    shapesOnlyFirst: aShapes.filter((id) => !bShapes.includes(id)),
    shapesOnlySecond: bShapes.filter((id) => !aShapes.includes(id)),
    shapesInBoth: aShapes.filter((id) => bShapes.includes(id)),
    label:
      `${a.breakdownCount} labeled breakdown${a.breakdownCount === 1 ? "" : "s"} in ` +
      `${a.sectionCount} written sections beside ${b.breakdownCount} in ` +
      `${b.sectionCount} — described side by side, not graded.`,
  };
}
