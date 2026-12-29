// VersoPad drop reading (wave 30, lane 6).
//
// Descriptive reading of the drop sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each drop stands, what stands before and after it, whether the
// written sequence places it after a build, a breakdown, a chorus,
// or something else, how much of the stated song the drops carry
// as written and as played, how each return stands against the
// first drop and against the drop before it — wording, stated
// length, key, chords, voice, role, instruments, and cues, each
// only where stated — and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the drop companion to music/chorusDepth.ts (the labeled
// chorus and how it returns), music/prechorusDepth.ts and
// music/postchorusDepth.ts (the labeled sections around a chorus),
// music/verseDepth.ts, music/bridgeDepth.ts,
// music/structureDepth.ts (section order as a whole, where a drop
// is one kind among many and build and breakdown are their own
// kinds beside it), and music/energyDepth.ts /
// music/tempoDepth.ts (stated intensity, layers, and tempo arcs).
// Here the subject is the labeled drop and the arrival it sits
// inside, as written.
//
// Nothing here ranks a drop. A song with no drop, a drop opening
// the song, a drop that follows no build, two drops back to back,
// a drop longer than its build, a drop that changes its wording
// at every return, a drop quieter than the section before it, and
// a drop with no stated wording are all ordinary shapes with
// traditions behind them; this module names the shape and the
// counts and leaves the writing to the writer. There is no target
// length, no required return count, and no verdict on where a
// drop falls or what precedes or follows it.
//
// Honesty rules (same contract as music/chorusDepth.ts,
// music/postchorusDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled drop (the structureDepth
//     drop spelling: "Drop", with qualifiers and variant numbers)
//     or stated kind "drop" for, is read as a drop. Nothing is
//     promoted by position, repetition, rising stated intensity,
//     added layers, a stated cue, or wording alone: a build,
//     breakdown, chorus, post-chorus, hook, refrain, verse,
//     instrumental, solo, custom label, or unlabeled passage
//     standing after a build — however loud, layered, or repeated
//     it is stated to be — keeps its own kind and is never folded
//     into the drop count, just as a drop is never folded into
//     the chorus, hook, or breakdown count. A stated kind wins
//     over the label in both directions (a "Breakdown" stated
//     kind "drop" is a drop; a "Drop" stated kind "chorus" is
//     not). A label outside the alias table ("Main Drop",
//     "Second Drop") is custom, kept verbatim, and is not read
//     as a drop until the writer states kind "drop" for it.
//   - Labels are kept verbatim. "Drop", "Final Drop", "Double
//     Drop", and "Drop 2" share the drop kind and differ as
//     labels; both facts are reported. A "Double Drop" label is
//     one written section; only a stated repeat count makes it
//     two plays.
//   - Lengths, starts, tempo, intensity, key, chords, voice,
//     role, instruments, layers, and cues are read only where
//     stated. A total that would need an unstated length is null,
//     with the known part reported separately and labeled as the
//     known part; no default drop length, tempo, meter, or song
//     length is assumed. Seconds derived from stated bars or
//     beats at a stated tempo are labeled derived and kept
//     beside, never instead of, a stated duration.
//   - A drop with no stated wording is described that way, never
//     as instrumental: wording may simply not have been written
//     down. Likewise an unstated instrument list says nothing
//     about what plays; instruments and cues are the writer's own
//     stated names, kept verbatim and matched case-insensitively.
//     A cue such as "bass" or "sidechain" is a stated name only
//     and never promotes its section to a drop.
//   - startBar is a 1-based bar number as written in a score
//     (bar 1 opens the song); startBeat and startSeconds are
//     elapsed from the song's start. Position shares over the
//     section sequence count written sections; played shares,
//     gaps, and totals expand stated repeats and say so. The two
//     are never mixed in one number.
//   - Repeat counts state total plays ("Drop x2" is the drop
//     played twice). The written sequence is the reading's
//     subject; the expanded sequence is available from
//     expandDropRepeats and played totals are labeled as played.
//     A repeat count is a stated play count, not evidence that a
//     section is a drop.
//   - Variation between returns is read as written, at two
//     depths for wording and both are reported: exact text (case
//     and punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated drop
//     is the comparison reference for returns; that is an
//     ordering fact, not a claim that it is the original or
//     canonical form. Where a channel is unstated on either side
//     of a comparison, the comparison is unstated, not a claim of
//     sameness or of change. Drop words are counted as echoing
//     only against stated non-drop wording; where the rest of the
//     song states no wording, that comparison is unstated, not a
//     claim that no word echoes elsewhere. Wording shared with a
//     neighboring build or chorus is likewise read only where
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
export const MAX_DROP_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_DROP_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_DROP_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_DROP_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_DROP_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_DROP_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_DROP_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_DROP_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_DROP_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_DROP_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by drop material. */
export const MAX_DROP_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside drop wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_DROP_PHRASE_WORDS_READ = 120_000;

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
export const normalizeDropWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function dropLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * True when a label as written is a drop label: the structureDepth
 * drop spelling ("Drop", with qualifiers and variant numbers). A
 * section merely standing after a build is not a drop label, and
 * neither are a build, breakdown, chorus, hook, or a custom label
 * such as "Main Drop".
 */
export function isDropLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "drop";
}

/** True when a label as written classifies as the build kind. */
export function isBuildLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "build";
}

/** True when a label as written classifies as the breakdown kind. */
export function isBreakdownLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "breakdown";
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

/** A stated key as read for a drop section. */
export type ParsedDropKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or
 * a bare tonic "A" (mode unstated, never assumed major). Returns
 * null when the text states no tonic this table can read; the
 * stated text is still kept verbatim on its section. The same
 * table bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseDropKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface DropSectionObject {
  /** Label as written, e.g. "Drop", "Verse 2", "Rain Room". */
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
   * "bass", "sidechain", "sample", "ad-libs". Read as stated
   * names only; no cue promotes a section to a drop.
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
 * One section of the stated sequence: a label string ("Drop",
 * "Verse:16", "Drop x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never a drop, wherever it stands.
 */
export type DropInput = string | number | DropSectionObject;

export interface DropOptions {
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
  /** Stated song title, read against the drop wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside drop
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Build:4, Drop:8", bracketed
 * labels, arrows). Wording is not carried by this form; use
 * parseDropDocument for a lyric document.
 */
export function parseDropText(text: string): DropSectionObject[] {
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
 * Read sections out of a lyric document: header lines — "[Drop]",
 * "# Verse 1", "**Final Drop (8 bars)**", a known label with a
 * colon ("Drop:"), or a bare known label in capitals ("DROP") —
 * start sections, and the non-blank lines under each are kept as
 * that section's wording. A header may carry a bar count and a
 * repeat the way structure text does. Non-blank text before the
 * first header is one unlabeled opening section; a document with
 * no headers is one unlabeled section. Only sections the writer
 * labeled drop are drops in the reading; a build, breakdown,
 * chorus, or unlabeled passage after a build keeps its own kind.
 */
export function parseDropDocument(text: string): DropSectionObject[] {
  const sections: DropSectionObject[] = [];
  let current: { object: DropSectionObject; lines: string[] } | null = null;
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

export interface DropSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Drop 2" → 2). */
  variant: number | null;
  /** True only for the drop kind, however it was stated. */
  isDrop: boolean;
  /** True when the label as written is a drop label. */
  dropLabel: boolean;
  /** True when the label as written is a build label. */
  buildLabel: boolean;
  /** True when the label as written is a breakdown label. */
  breakdownLabel: boolean;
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
  parsedKey: ParsedDropKey | null;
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

export interface UnreadDropInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: DropSection[];
  unread: UnreadDropInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function renderGiven(input: DropInput): string {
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

function normalize(input: readonly DropInput[] | string): Normalized {
  const given: readonly DropInput[] =
    typeof input === "string" ? parseDropText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_DROP_SECTIONS;
  const read = truncated ? given.slice(0, MAX_DROP_SECTIONS) : given;
  const sections: DropSection[] = [];
  const unread: UnreadDropInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_DROP_SECTIONS} sections was counted, not read; ` +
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
    let object: DropSectionObject | null;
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
    let kindSource: DropSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_DROP_SECTIONS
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
    const lines = dropLinesOf(text);
    const allWords = normalizeDropWords(text);
    const words = allWords.slice(0, MAX_DROP_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseDropKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_DROP_CHORDS_PER_SECTION);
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
      MAX_DROP_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_DROP_CUES_PER_SECTION);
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
      isDrop: kind === "drop",
      dropLabel: isDropLabel(label),
      buildLabel: isBuildLabel(label),
      breakdownLabel: isBreakdownLabel(label),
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

function resolveOptions(options: DropOptions): ResolvedOptions {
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

export interface DropKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface DropContext {
  kindUses: DropKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonDropCount: number;
  buildCount: number;
  breakdownCount: number;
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
  /** Drop labels as written, in first-appearance order. */
  dropLabels: string[];
  /** Build labels as written, in first-appearance order. */
  buildLabels: string[];
  /** Breakdown labels as written, in first-appearance order. */
  breakdownLabels: string[];
}

function buildContext(sections: readonly DropSection[]): DropContext {
  const byKind = new Map<SectionKindName, DropKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as DropKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonDropCount: sections.filter((s) => !s.isDrop).length,
    buildCount: countOf("build"),
    breakdownCount: countOf("breakdown"),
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
    dropLabels: byKind.get("drop")?.labels ?? [],
    buildLabels: byKind.get("build")?.labels ?? [],
    breakdownLabels: byKind.get("breakdown")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement, spacing, and the arrival as written                      */
/* ------------------------------------------------------------------ */

export type DropZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function dropZoneOf(positionShare: number): DropZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface DropNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface DropNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the drop. */
  sectionsBetween: number;
}

export interface DropPlacement {
  /** 0-based order among the drops; 0 is the first stated. */
  dropOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this drop. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last
   * is 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: DropZone | null;
  /** True when this drop is the first written section. */
  opensSong: boolean;
  /** True when this drop is the last written section. */
  closesSong: boolean;
  /** Consecutive drops this one stands in, and its place. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: DropNeighborRef | null;
  next: DropNeighborRef | null;
  /** The written neighbors, named as kinds. */
  previousIsBuild: boolean;
  previousIsBreakdown: boolean;
  previousIsChorus: boolean;
  nextIsVerse: boolean;
  nextIsBreakdown: boolean;
  nextIsChorus: boolean;
  nextIsOutro: boolean;
  nextIsBuild: boolean;
  /** Build immediately before and verse immediately after. */
  buildDropVerse: boolean;
  /** Build immediately before and breakdown immediately after. */
  buildDropBreakdown: boolean;
  /** Build immediately before and outro immediately after. */
  buildDropOutro: boolean;
  nearestBuildBefore: DropNearestKindRef | null;
  nearestBuildAfter: DropNearestKindRef | null;
  nearestBreakdownBefore: DropNearestKindRef | null;
  nearestBreakdownAfter: DropNearestKindRef | null;
  nearestChorusBefore: DropNearestKindRef | null;
  nearestChorusAfter: DropNearestKindRef | null;
  nearestVerseAfter: DropNearestKindRef | null;
  nearestVerseBefore: DropNearestKindRef | null;
  /**
   * Written sections between the nearest earlier build and this
   * drop; null where no build stands before it in the written
   * sequence. Zero is the build immediately before.
   */
  sectionsSincePreviousBuild: number | null;
  buildsBefore: number;
  buildsAfter: number;
  breakdownsBefore: number;
  breakdownsAfter: number;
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
   * Played length before this drop, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a drop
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

export interface DropGap {
  fromDropOrdinal: number;
  toDropOrdinal: number;
  /** Written sections standing between the two drops. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  buildsBetween: number;
  breakdownsBetween: number;
  versesBetween: number;
  chorusesBetween: number;
  /**
   * Played length between the drops, repeats expanded. Each is
   * null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  drops: DropPlacement[];
  firstDropSectionIndex: number | null;
  lastDropSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<DropZone, number>;
  /** Spacing between successive drops, in sequence order. */
  gaps: DropGap[];
  /** Adjacent drop pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive drops in the sequence. */
  longestRunLength: number;
  /** Drops standing in the opening / closing run. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first drop / after the last, written and
   * played. Null where no drop is stated.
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
  /** Written drops over written sections. */
  dropShareOfSections: number | null;
  /** Played drop sections over played sections. */
  playedDropShare: number | null;
  /** Drops with a build immediately before, as written. */
  afterBuildCount: number;
  /** Drops with no build anywhere before, as written. */
  withoutEarlierBuildCount: number;
}

function neighborRef(
  section: DropSection | undefined,
): DropNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly DropSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: DropSection) => boolean,
): DropNearestKindRef | null {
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
  sections: readonly DropSection[],
  pick: (section: DropSection) => number | null,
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
  sections: readonly DropSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly DropSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const drops: DropPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isDrop) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isDrop) runEnd += 1;
    const nearestBuildBefore = nearestKind(
      sections, at, -1, (s) => s.kind === "build",
    );
    drops.push({
      dropOrdinal: drops.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : dropZoneOf(positionShare),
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
      previousIsBuild: sections[at - 1]?.kind === "build",
      previousIsBreakdown: sections[at - 1]?.kind === "breakdown",
      previousIsChorus: sections[at - 1]?.kind === "chorus",
      nextIsVerse: sections[at + 1]?.kind === "verse",
      nextIsBreakdown: sections[at + 1]?.kind === "breakdown",
      nextIsChorus: sections[at + 1]?.kind === "chorus",
      nextIsOutro: sections[at + 1]?.kind === "outro",
      nextIsBuild: sections[at + 1]?.kind === "build",
      buildDropVerse:
        sections[at - 1]?.kind === "build" &&
        sections[at + 1]?.kind === "verse",
      buildDropBreakdown:
        sections[at - 1]?.kind === "build" &&
        sections[at + 1]?.kind === "breakdown",
      buildDropOutro:
        sections[at - 1]?.kind === "build" &&
        sections[at + 1]?.kind === "outro",
      nearestBuildBefore,
      nearestBuildAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "build",
      ),
      nearestBreakdownBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "breakdown",
      ),
      nearestBreakdownAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "breakdown",
      ),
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
      sectionsSincePreviousBuild:
        nearestBuildBefore?.sectionsBetween ?? null,
      buildsBefore: before.filter((s) => s.kind === "build").length,
      buildsAfter: after.filter((s) => s.kind === "build").length,
      breakdownsBefore: before.filter((s) => s.kind === "breakdown").length,
      breakdownsAfter: after.filter((s) => s.kind === "breakdown").length,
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
  const dropAts = sections
    .map((section, at) => (section.isDrop ? at : -1))
    .filter((at) => at >= 0);
  const gaps: DropGap[] = [];
  for (let i = 1; i < dropAts.length; i++) {
    const between = sections.slice(dropAts[i - 1] + 1, dropAts[i]);
    gaps.push({
      fromDropOrdinal: i - 1,
      toDropOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      buildsBetween: between.filter((s) => s.kind === "build").length,
      breakdownsBetween: between.filter(
        (s) => s.kind === "breakdown",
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
  const zoneCounts: Record<DropZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const drop of drops) {
    if (drop.zone !== null) zoneCounts[drop.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isDrop) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (closingRunLength < n && sections[n - 1 - closingRunLength].isDrop) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedDrops = sections
    .filter((s) => s.isDrop)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = dropAts[0];
  const lastAt = dropAts[dropAts.length - 1];
  return {
    drops,
    firstDropSectionIndex: drops[0]?.sectionIndex ?? null,
    lastDropSectionIndex: drops[drops.length - 1]?.sectionIndex ?? null,
    firstPositionShare: drops[0]?.positionShare ?? null,
    lastPositionShare: drops[drops.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      drops.length === 0 ? 0 : Math.max(...drops.map((d) => d.runLength)),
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
    dropShareOfSections: ratio(drops.length, n),
    playedDropShare: ratio(playedDrops, playedTotal),
    afterBuildCount: drops.filter((d) => d.previousIsBuild).length,
    withoutEarlierBuildCount: drops.filter(
      (d) => d.nearestBuildBefore === null,
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type DropMeasureUnit = "bars" | "beats" | "seconds" | "lines" | "words";

const MEASURE_PICK: Readonly<
  Record<DropMeasureUnit, (section: DropSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly DropMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface DropMeasure {
  unit: DropMeasureUnit;
  /** Sections / drops stating this measure. */
  statedSections: number;
  statedDrops: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Every drop states it, so the drop total is whole. */
  dropComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownDropTotal: number;
  /** Known sums with stated repeats expanded — the played known part. */
  playedKnownTotal: number;
  playedKnownDropTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Drop written total; null unless every drop states it. */
  dropTotal: number | null;
  /** Drop played total; null unless every drop states it. */
  playedDropTotal: number | null;
  /** Known drop sum over the known total, written and played. */
  dropShareOfKnown: number | null;
  playedDropShareOfKnown: number | null;
  /** Drop total over song total, where both are whole. */
  dropShareOfTotal: number | null;
  playedDropShareOfTotal: number | null;
  meanSection: number | null;
  meanDrop: number | null;
  meanNonDrop: number | null;
  medianSection: number | null;
  medianDrop: number | null;
  minDrop: number | null;
  maxDrop: number | null;
  /** Mean drop over mean section / build / breakdown / chorus / verse. */
  dropVsMeanSection: number | null;
  dropVsMeanBuild: number | null;
  dropVsMeanBreakdown: number | null;
  dropVsMeanChorus: number | null;
  dropVsMeanVerse: number | null;
  /** First / last drop's stated value, else null. */
  firstDropValue: number | null;
  lastDropValue: number | null;
  /** Stated drop values in sequence order. */
  dropValues: number[];
}

export interface DropSeconds {
  dropOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface DropBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<DropMeasureUnit, DropMeasure>;
  /**
   * Seconds per drop where a route states them: the stated
   * duration, else stated beats at a stated tempo, else stated
   * bars at a stated tempo and beats-per-bar. Derived routes are
   * labeled and never replace a stated duration.
   */
  dropSeconds: DropSeconds[];
  /** Stated drop bar lengths, most common first, then ascending. */
  barLengthUses: DropBarLengthUse[];
  fourBarCount: number;
  eightBarCount: number;
  sixteenBarCount: number;
  /** Played bars before the first drop; null where unstated. */
  playedBarsBeforeFirstDrop: number | null;
  /**
   * Played bars of the build immediately before the first drop
   * plus the first drop itself, repeats expanded; null where
   * there is no such build or either length is unstated.
   */
  playedBarsPreviousBuildThroughFirstDrop: number | null;
}

function buildMeasure(
  unit: DropMeasureUnit,
  sections: readonly DropSection[],
): DropMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const drops = sections.filter((s) => s.isDrop);
  const statedDrops = drops.filter((s) => pick(s) !== null);
  const sum = (list: readonly DropSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) => total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const complete = sections.length > 0 && stated.length === sections.length;
  const dropComplete = drops.length > 0 && statedDrops.length === drops.length;
  const knownTotal = sum(stated, false);
  const knownDropTotal = sum(statedDrops, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownDropTotal = sum(statedDrops, true);
  const values = (list: readonly DropSection[]) =>
    list
      .map(pick)
      .filter((v): v is number => v !== null);
  const meanOf = (list: readonly DropSection[]) => mean(values(list));
  const meanDropRaw = meanRaw(values(statedDrops));
  const vsMean = (kind: SectionKindName | null) => {
    const others =
      kind === null ? stated : stated.filter((s) => s.kind === kind);
    const otherMean = meanRaw(values(others));
    return meanDropRaw === null || otherMean === null || otherMean === 0
      ? null
      : round4(meanDropRaw / otherMean);
  };
  const dropValues = values(statedDrops);
  return {
    unit,
    statedSections: stated.length,
    statedDrops: statedDrops.length,
    complete,
    dropComplete,
    knownTotal,
    knownDropTotal,
    playedKnownTotal,
    playedKnownDropTotal,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    dropTotal: dropComplete ? knownDropTotal : null,
    playedDropTotal: dropComplete ? playedKnownDropTotal : null,
    dropShareOfKnown: ratio(knownDropTotal, knownTotal),
    playedDropShareOfKnown: ratio(playedKnownDropTotal, playedKnownTotal),
    dropShareOfTotal:
      complete && dropComplete ? ratio(knownDropTotal, knownTotal) : null,
    playedDropShareOfTotal:
      complete && dropComplete
        ? ratio(playedKnownDropTotal, playedKnownTotal)
        : null,
    meanSection: meanOf(stated),
    meanDrop: meanDropRaw === null ? null : round4(meanDropRaw),
    meanNonDrop: meanOf(stated.filter((s) => !s.isDrop)),
    medianSection: median(values(stated)),
    medianDrop: median(dropValues),
    minDrop: dropValues.length === 0 ? null : Math.min(...dropValues),
    maxDrop: dropValues.length === 0 ? null : Math.max(...dropValues),
    dropVsMeanSection: vsMean(null),
    dropVsMeanBuild: vsMean("build"),
    dropVsMeanBreakdown: vsMean("breakdown"),
    dropVsMeanChorus: vsMean("chorus"),
    dropVsMeanVerse: vsMean("verse"),
    firstDropValue: drops.length === 0 ? null : pick(drops[0]),
    lastDropValue: drops.length === 0 ? null : pick(drops[drops.length - 1]),
    dropValues,
  };
}

function buildLength(
  sections: readonly DropSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = Object.fromEntries(
    MEASURE_UNITS.map((unit) => [unit, buildMeasure(unit, sections)]),
  ) as Record<DropMeasureUnit, DropMeasure>;
  const dropSeconds: DropSeconds[] = [];
  let dropOrdinal = -1;
  for (const section of sections) {
    if (!section.isDrop) continue;
    dropOrdinal += 1;
    const bpm = section.bpm ?? resolved.bpm;
    if (section.durationSeconds !== null) {
      dropSeconds.push({
        dropOrdinal,
        sectionIndex: section.index,
        seconds: section.durationSeconds,
        source: "stated",
      });
    } else if (section.beats !== null && bpm !== null) {
      dropSeconds.push({
        dropOrdinal,
        sectionIndex: section.index,
        seconds: round4((section.beats * 60) / bpm),
        source: "beats-at-stated-tempo",
      });
    } else if (
      section.bars !== null && bpm !== null && resolved.beatsPerBar !== null
    ) {
      dropSeconds.push({
        dropOrdinal,
        sectionIndex: section.index,
        seconds: round4((section.bars * resolved.beatsPerBar * 60) / bpm),
        source: "bars-at-stated-tempo",
      });
    }
  }
  const barCounts = new Map<number, number>();
  for (const section of sections) {
    if (section.isDrop && section.bars !== null) {
      barCounts.set(section.bars, (barCounts.get(section.bars) ?? 0) + 1);
    }
  }
  const barLengthUses = [...barCounts.entries()]
    .map(([bars, count]) => ({ bars, count }))
    .sort((a, b) => b.count - a.count || a.bars - b.bars);
  const firstDropAt = sections.findIndex((s) => s.isDrop);
  const previousBuild =
    firstDropAt > 0 && sections[firstDropAt - 1].kind === "build"
      ? sections[firstDropAt - 1]
      : null;
  const firstDrop = firstDropAt >= 0 ? sections[firstDropAt] : null;
  return {
    measures,
    dropSeconds,
    barLengthUses,
    fourBarCount: barCounts.get(4) ?? 0,
    eightBarCount: barCounts.get(8) ?? 0,
    sixteenBarCount: barCounts.get(16) ?? 0,
    playedBarsBeforeFirstDrop:
      firstDropAt < 0
        ? null
        : playedLengthOf(sections.slice(0, firstDropAt), (s) => s.bars),
    playedBarsPreviousBuildThroughFirstDrop:
      previousBuild !== null &&
      firstDrop !== null &&
      previousBuild.bars !== null &&
      firstDrop.bars !== null
        ? round4(
            previousBuild.bars * previousBuild.repeatCount +
              firstDrop.bars * firstDrop.repeatCount,
          )
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface DropWordUse {
  word: string;
  count: number;
}

export interface DropPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface DropWordingDetail {
  dropOrdinal: number;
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
   * Distinct words of this drop also stated in non-drop wording;
   * null where the rest of the song states no wording.
   */
  echoedDistinctWords: number | null;
  /** Distinct words shared with build wording; null where unstated. */
  buildSharedDistinctWords: number | null;
  /** Distinct words shared with chorus wording; null where unstated. */
  chorusSharedDistinctWords: number | null;
  /** Earlier drops carrying this exact text, as written. */
  exactEchoCount: number;
  /** Earlier drops carrying these normalized words. */
  normalizedEchoCount: number;
}

export interface DropTitleReading {
  title: string | null;
  titleWords: string[];
  /** Title words stated in drop wording; null with no title. */
  titleWordsInDrops: number | null;
  titleWordShareInDrops: number | null;
  /** The whole title phrase inside one drop's wording. */
  titlePhraseInDrop: boolean | null;
  dropsWithTitlePhrase: number | null;
}

export interface WordingReading {
  dropsWithWording: number;
  dropsWithoutStatedWording: number;
  totalDropWords: number;
  distinctDropWords: number;
  /** Drop word uses, most common first, capped; count stays exact. */
  wordUses: DropWordUse[];
  wordUsesTruncated: boolean;
  /**
   * Distinct drop words also stated outside drops, and drop-only
   * words. Null where no non-drop wording was stated: unstated,
   * not zero.
   */
  echoedWordCount: number | null;
  dropOnlyWordCount: number | null;
  echoedWords: string[];
  dropOnlyWords: string[];
  echoedWordShare: number | null;
  /** Share of drop word tokens whose word echoes outside drops. */
  echoedTokenShare: number | null;
  /** Distinct drop words shared with build / chorus wording. */
  buildSharedWordCount: number | null;
  chorusSharedWordCount: number | null;
  /** Words stated more than once inside drop wording. */
  repeatedWordCount: number;
  mostRepeatedWord: DropWordUse | null;
  repeatedPhrases: DropPhraseUse[];
  repeatedPhraseCount: number;
  repeatedPhrasesTruncated: boolean;
  searchedPhraseLengths: number[];
  phraseWordsRead: number;
  phraseReadingTruncated: boolean;
  perDrop: DropWordingDetail[];
  title: DropTitleReading;
}

function countWords(
  sections: readonly DropSection[],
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
  sections: readonly DropSection[],
  resolved: ResolvedOptions,
  assumptions: string[],
): WordingReading {
  const drops = sections.filter((s) => s.isDrop);
  const nonDrops = sections.filter((s) => !s.isDrop);
  const builds = sections.filter((s) => s.kind === "build");
  const choruses = sections.filter((s) => s.kind === "chorus");
  const dropCounts = countWords(drops);
  const nonDropWords = new Set(countWords(nonDrops).keys());
  const buildWords = new Set(countWords(builds).keys());
  const chorusWords = new Set(countWords(choruses).keys());
  const hasNonDropWording = nonDrops.some((s) => s.words.length > 0);
  const hasBuildWording = builds.some((s) => s.words.length > 0);
  const hasChorusWording = choruses.some((s) => s.words.length > 0);
  if (drops.some((s) => s.words.length > 0) && !hasNonDropWording) {
    assumptions.push(
      "No non-drop wording was stated, so which drop words echo " +
        "elsewhere in the song is unstated, not zero.",
    );
  }
  const echoed = hasNonDropWording
    ? [...dropCounts.keys()].filter((w) => nonDropWords.has(w)).sort()
    : null;
  const dropOnly = hasNonDropWording
    ? [...dropCounts.keys()].filter((w) => !nonDropWords.has(w)).sort()
    : null;
  const totalDropWords = drops.reduce((sum, s) => sum + s.words.length, 0);
  const echoedTokens =
    echoed === null
      ? null
      : echoed.reduce((sum, w) => sum + (dropCounts.get(w) ?? 0), 0);
  const sharedCount = (other: ReadonlySet<string>, stated: boolean) =>
    stated
      ? [...dropCounts.keys()].filter((w) => other.has(w)).length
      : null;

  const wordUsesAll = [...dropCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  const repeated = wordUsesAll.filter((use) => use.count > 1);

  // Repeated phrases inside drop wording, within the word budget.
  const phraseCounts = new Map<string, DropPhraseUse>();
  let phraseWordsRead = 0;
  let phraseReadingTruncated = false;
  for (const drop of drops) {
    if (phraseWordsRead >= MAX_DROP_PHRASE_WORDS_READ) {
      phraseReadingTruncated = true;
      break;
    }
    const words = drop.words.slice(
      0,
      MAX_DROP_PHRASE_WORDS_READ - phraseWordsRead,
    );
    if (words.length < drop.words.length) phraseReadingTruncated = true;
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
        `${MAX_DROP_PHRASE_WORDS_READ} drop words read; later drop ` +
        "wording was counted in the word totals only.",
    );
  }
  const repeatedPhrasesAll = [...phraseCounts.values()]
    .filter((use) => use.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count || b.words - a.words || a.phrase.localeCompare(b.phrase),
    );

  const perDrop: DropWordingDetail[] = drops.map((drop, dropOrdinal) => {
    const distinct = new Set(drop.words);
    const shared = (other: ReadonlySet<string>, stated: boolean) =>
      stated ? [...distinct].filter((w) => other.has(w)).length : null;
    const earlier = drops.slice(0, dropOrdinal);
    return {
      dropOrdinal,
      sectionIndex: drop.index,
      label: drop.label,
      words: drop.words.length,
      lines: drop.lines.length,
      wordsPerLine:
        drop.lines.length === 0
          ? null
          : round4(drop.words.length / drop.lines.length),
      distinctWords: distinct.size,
      openingLine: drop.lines[0] ?? null,
      closingLine: drop.lines[drop.lines.length - 1] ?? null,
      openingWords: drop.words.slice(0, 4),
      closingWords: drop.words.slice(-4),
      echoedDistinctWords: shared(nonDropWords, hasNonDropWording),
      buildSharedDistinctWords: shared(buildWords, hasBuildWording),
      chorusSharedDistinctWords: shared(chorusWords, hasChorusWording),
      exactEchoCount:
        drop.text === ""
          ? 0
          : earlier.filter((s) => s.text === drop.text).length,
      normalizedEchoCount:
        drop.words.length === 0
          ? 0
          : earlier.filter(
              (s) => s.words.join(" ") === drop.words.join(" "),
            ).length,
    };
  });

  const titleWords =
    resolved.title === null ? [] : normalizeDropWords(resolved.title);
  const titleInDrops =
    resolved.title === null
      ? null
      : titleWords.filter((w) => dropCounts.has(w)).length;
  const dropsWithTitlePhrase =
    resolved.title === null
      ? null
      : drops.filter((d) => containsPhrase(d.words, titleWords)).length;

  return {
    dropsWithWording: drops.filter((s) => s.words.length > 0).length,
    dropsWithoutStatedWording: drops.filter((s) => s.words.length === 0)
      .length,
    totalDropWords,
    distinctDropWords: dropCounts.size,
    wordUses: wordUsesAll.slice(0, MAX_DROP_WORDS_LISTED),
    wordUsesTruncated: wordUsesAll.length > MAX_DROP_WORDS_LISTED,
    echoedWordCount: echoed?.length ?? null,
    dropOnlyWordCount: dropOnly?.length ?? null,
    echoedWords: (echoed ?? []).slice(0, MAX_DROP_WORDS_LISTED),
    dropOnlyWords: (dropOnly ?? []).slice(0, MAX_DROP_WORDS_LISTED),
    echoedWordShare:
      echoed === null ? null : ratio(echoed.length, dropCounts.size),
    echoedTokenShare:
      echoedTokens === null ? null : ratio(echoedTokens, totalDropWords),
    buildSharedWordCount: sharedCount(buildWords, hasBuildWording),
    chorusSharedWordCount: sharedCount(chorusWords, hasChorusWording),
    repeatedWordCount: repeated.length,
    mostRepeatedWord: repeated[0] ?? null,
    repeatedPhrases: repeatedPhrasesAll.slice(0, MAX_DROP_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrasesAll.length,
    repeatedPhrasesTruncated:
      repeatedPhrasesAll.length > MAX_DROP_PHRASES_LISTED,
    searchedPhraseLengths: resolved.phraseWordLengths,
    phraseWordsRead,
    phraseReadingTruncated,
    perDrop,
    title: {
      title: resolved.title,
      titleWords,
      titleWordsInDrops: titleInDrops,
      titleWordShareInDrops:
        titleInDrops === null ? null : ratio(titleInDrops, titleWords.length),
      titlePhraseInDrop:
        dropsWithTitlePhrase === null ? null : dropsWithTitlePhrase > 0,
      dropsWithTitlePhrase,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface DropKeyDetail {
  dropOrdinal: number;
  sectionIndex: number;
  /** Key text verbatim, else null. */
  stated: string | null;
  parsed: ParsedDropKey | null;
  /** Relation to the section immediately before, as written. */
  relationToPrevious: KeyRelation;
  /** Relation to the nearest earlier build, where one stands. */
  relationToPreviousBuild: KeyRelation;
  relationToFirstDrop: KeyRelation;
  /** Semitones from the first drop's tonic to this one, 0–11. */
  tonicShiftFromFirstDrop: number | null;
}

export interface DropChordUse {
  /** Chord symbol as first written in a drop. */
  symbol: string;
  identity: string;
  /** Drops stating this chord identity. */
  dropCount: number;
  /** Total statements across drops. */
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

export interface DropChordDetail {
  dropOrdinal: number;
  sectionIndex: number;
  chords: string[];
  chordIdentities: string[];
  distinctChords: number;
  /**
   * Symbols whose identity is also stated outside drops, and
   * drop-only symbols. Both empty where no non-drop chords were
   * stated; the counts beside them carry the unstated fact.
   */
  sharedSymbols: string[];
  dropOnlySymbols: string[];
  sharedChordCount: number | null;
  dropOnlyChordCount: number | null;
  sequenceRelationToPrevious: ChordSequenceRelation;
  sequenceRelationToPreviousBuild: ChordSequenceRelation;
  sequenceRelationToFirstDrop: ChordSequenceRelation;
}

export interface HarmonyReading {
  dropsStatingKey: number;
  dropsStatingChords: number;
  /** Distinct stated drop keys as written, first-appearance order. */
  distinctDropKeys: string[];
  perDropKey: DropKeyDetail[];
  /** Returns whose tonic pitch class differs from the first drop. */
  returnsDifferentTonicFromFirst: number;
  /** Distinct chord identities stated in drops. */
  distinctDropChords: number;
  chordUses: DropChordUse[];
  chordUsesTruncated: boolean;
  perDropChords: DropChordDetail[];
}

function previousOfKind(
  sections: readonly DropSection[],
  at: number,
  kind: SectionKindName,
): DropSection | null {
  for (let i = at - 1; i >= 0; i--) {
    if (sections[i].kind === kind) return sections[i];
  }
  return null;
}

function buildHarmony(sections: readonly DropSection[]): HarmonyReading {
  const drops = sections.filter((s) => s.isDrop);
  const firstDrop = drops[0] ?? null;
  const nonDropChordIds = new Set(
    sections
      .filter((s) => !s.isDrop)
      .flatMap((s) => s.chordIdentities),
  );
  const hasNonDropChords = nonDropChordIds.size > 0;

  const perDropKey: DropKeyDetail[] = [];
  const perDropChords: DropChordDetail[] = [];
  let dropOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    dropOrdinal += 1;
    const previous = sections[at - 1] ?? null;
    const previousBuild = previousOfKind(sections, at, "build");
    perDropKey.push({
      dropOrdinal,
      sectionIndex: section.index,
      stated: section.key,
      parsed: section.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null,
        section.parsedKey,
      ),
      relationToPreviousBuild: keyRelationOf(
        previousBuild?.parsedKey ?? null,
        section.parsedKey,
      ),
      relationToFirstDrop:
        dropOrdinal === 0
          ? "unstated"
          : keyRelationOf(firstDrop?.parsedKey ?? null, section.parsedKey),
      tonicShiftFromFirstDrop:
        dropOrdinal === 0 ||
        firstDrop?.parsedKey == null ||
        section.parsedKey === null
          ? null
          : intervalSemitones(
              firstDrop.parsedKey.tonicPitchClass,
              section.parsedKey.tonicPitchClass,
            ),
    });
    const distinctIds = [...new Set(section.chordIdentities)];
    const symbolFor = (id: string) =>
      section.chords[section.chordIdentities.indexOf(id)];
    const sharedIds = distinctIds.filter((id) => nonDropChordIds.has(id));
    const dropOnlyIds = distinctIds.filter(
      (id) => !nonDropChordIds.has(id),
    );
    perDropChords.push({
      dropOrdinal,
      sectionIndex: section.index,
      chords: section.chords,
      chordIdentities: section.chordIdentities,
      distinctChords: distinctIds.length,
      sharedSymbols: hasNonDropChords ? sharedIds.map(symbolFor) : [],
      dropOnlySymbols: hasNonDropChords ? dropOnlyIds.map(symbolFor) : [],
      sharedChordCount: hasNonDropChords ? sharedIds.length : null,
      dropOnlyChordCount: hasNonDropChords ? dropOnlyIds.length : null,
      sequenceRelationToPrevious: chordSequenceRelationOf(
        previous?.chords ?? [],
        section.chords,
      ),
      sequenceRelationToPreviousBuild: chordSequenceRelationOf(
        previousBuild?.chords ?? [],
        section.chords,
      ),
      sequenceRelationToFirstDrop:
        dropOrdinal === 0
          ? "unstated"
          : chordSequenceRelationOf(firstDrop?.chords ?? [], section.chords),
    });
  });

  const uses = new Map<string, DropChordUse>();
  for (const drop of drops) {
    const seenHere = new Set<string>();
    drop.chords.forEach((symbol, i) => {
      const identity = drop.chordIdentities[i];
      let use = uses.get(identity);
      if (use === undefined) {
        use = { symbol, identity, dropCount: 0, statements: 0 };
        uses.set(identity, use);
      }
      use.statements += 1;
      if (!seenHere.has(identity)) {
        seenHere.add(identity);
        use.dropCount += 1;
      }
    });
  }
  const chordUsesAll = [...uses.values()].sort(
    (a, b) =>
      b.dropCount - a.dropCount ||
      b.statements - a.statements ||
      a.symbol.localeCompare(b.symbol),
  );
  const distinctDropKeys: string[] = [];
  for (const drop of drops) {
    if (drop.key !== null && !distinctDropKeys.includes(drop.key)) {
      distinctDropKeys.push(drop.key);
    }
  }
  return {
    dropsStatingKey: drops.filter((s) => s.key !== null).length,
    dropsStatingChords: drops.filter((s) => s.chords.length > 0).length,
    distinctDropKeys,
    perDropKey,
    returnsDifferentTonicFromFirst: perDropKey.filter(
      (detail) => detail.relationToFirstDrop === "different-tonic",
    ).length,
    distinctDropChords: uses.size,
    chordUses: chordUsesAll.slice(0, MAX_DROP_CHORDS_LISTED),
    chordUsesTruncated: chordUsesAll.length > MAX_DROP_CHORDS_LISTED,
    perDropChords,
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
  dropOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** This drop minus the section immediately before, where stated. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
  /** The section immediately after minus this drop, where stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This drop minus the nearest earlier build, where stated. */
  deltaFromPreviousBuild: number | null;
  directionFromPreviousBuild: ContrastDirection;
  deltaFromFirstDrop: number | null;
}

export interface NumericContrast {
  statedDrops: number;
  statedSections: number;
  dropMean: number | null;
  dropMedian: number | null;
  buildMean: number | null;
  breakdownMean: number | null;
  chorusMean: number | null;
  verseMean: number | null;
  nonDropMean: number | null;
  minDrop: number | null;
  maxDrop: number | null;
  perDrop: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly DropSection[],
  pick: (section: DropSection) => number | null,
): NumericContrast {
  const values = (list: readonly DropSection[]) =>
    list.map(pick).filter((v): v is number => v !== null);
  const drops = sections.filter((s) => s.isDrop);
  const firstValue = drops.length === 0 ? null : pick(drops[0]);
  const perDrop: NumericContrastDetail[] = [];
  let dropOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    dropOrdinal += 1;
    const value = pick(section);
    const previous = at > 0 ? pick(sections[at - 1]) : null;
    const next = at + 1 < sections.length ? pick(sections[at + 1]) : null;
    const previousBuildSection = previousOfKind(sections, at, "build");
    const previousBuild =
      previousBuildSection === null ? null : pick(previousBuildSection);
    const delta = (other: number | null, flip = false) =>
      value === null || other === null
        ? null
        : round4(flip ? other - value : value - other);
    const deltaFromPrevious = delta(previous);
    const deltaToNext = delta(next, true);
    const deltaFromPreviousBuild = delta(previousBuild);
    perDrop.push({
      dropOrdinal,
      sectionIndex: section.index,
      value,
      deltaFromPrevious,
      directionFromPrevious: directionOf(deltaFromPrevious),
      deltaToNext,
      directionToNext: directionOf(deltaToNext),
      deltaFromPreviousBuild,
      directionFromPreviousBuild: directionOf(deltaFromPreviousBuild),
      deltaFromFirstDrop:
        dropOrdinal === 0 ? null : delta(firstValue),
    });
  });
  const dropValues = values(drops);
  return {
    statedDrops: dropValues.length,
    statedSections: values(sections).length,
    dropMean: mean(dropValues),
    dropMedian: median(dropValues),
    buildMean: mean(values(sections.filter((s) => s.kind === "build"))),
    breakdownMean: mean(
      values(sections.filter((s) => s.kind === "breakdown")),
    ),
    chorusMean: mean(values(sections.filter((s) => s.kind === "chorus"))),
    verseMean: mean(values(sections.filter((s) => s.kind === "verse"))),
    nonDropMean: mean(values(sections.filter((s) => !s.isDrop))),
    minDrop: dropValues.length === 0 ? null : Math.min(...dropValues),
    maxDrop: dropValues.length === 0 ? null : Math.max(...dropValues),
    perDrop,
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

export interface AttributionDetail {
  dropOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToPreviousBuild: AttributionRelation;
  relationToFirstDrop: AttributionRelation;
  /** True where this value is stated in no non-drop section. */
  dropOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedDrops: number;
  distinctDropValues: string[];
  dropsWithDropOnlyValue: number;
  perDrop: AttributionDetail[];
}

function buildAttributionContrast(
  sections: readonly DropSection[],
  pick: (section: DropSection) => string | null,
  pickKey: (section: DropSection) => string | null,
): AttributionContrast {
  const drops = sections.filter((s) => s.isDrop);
  const nonDropKeys = new Set(
    sections
      .filter((s) => !s.isDrop)
      .map(pickKey)
      .filter((k): k is string => k !== null),
  );
  const hasNonDrop = nonDropKeys.size > 0;
  const relation = (
    other: DropSection | null,
    section: DropSection,
  ): AttributionRelation => {
    const a = other === null ? null : pickKey(other);
    const b = pickKey(section);
    if (a === null || b === null) return "unstated";
    return a === b ? "same" : "different";
  };
  const distinctDropValues: string[] = [];
  for (const drop of drops) {
    const value = pick(drop);
    if (
      value !== null &&
      !distinctDropValues.some(
        (v) => identityKey(v) === identityKey(value),
      )
    ) {
      distinctDropValues.push(value);
    }
  }
  const perDrop: AttributionDetail[] = [];
  let dropOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    dropOrdinal += 1;
    const key = pickKey(section);
    perDrop.push({
      dropOrdinal,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: relation(sections[at - 1] ?? null, section),
      relationToPreviousBuild: relation(
        previousOfKind(sections, at, "build"),
        section,
      ),
      relationToFirstDrop:
        dropOrdinal === 0 ? "unstated" : relation(drops[0], section),
      dropOnlyValue:
        key === null || !hasNonDrop ? null : !nonDropKeys.has(key),
    });
  });
  return {
    statedDrops: drops.filter((s) => pick(s) !== null).length,
    distinctDropValues,
    dropsWithDropOnlyValue: perDrop.filter((d) => d.dropOnlyValue === true)
      .length,
    perDrop,
  };
}

export interface DropNameUse {
  name: string;
  /** Drops stating this name. */
  count: number;
}

export interface DropNameDetail {
  dropOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names stated here and not in the section immediately before. */
  enteringFromPrevious: string[];
  /** Names in the section immediately before, not stated here. */
  leavingFromPrevious: string[];
  /** Names shared with the nearest earlier build, where stated. */
  sharedWithPreviousBuild: string[];
  /** Names stated in no non-drop section. */
  dropOnlyNames: string[];
}

export interface NameContrast {
  statedDrops: number;
  distinctDropNames: number;
  nameUses: DropNameUse[];
  nameUsesTruncated: boolean;
  perDrop: DropNameDetail[];
}

function buildNameContrast(
  sections: readonly DropSection[],
  pickNames: (section: DropSection) => string[],
  pickKeys: (section: DropSection) => string[],
): NameContrast {
  const drops = sections.filter((s) => s.isDrop);
  const nonDropKeys = new Set(
    sections.filter((s) => !s.isDrop).flatMap(pickKeys),
  );
  const uses = new Map<string, DropNameUse>();
  for (const drop of drops) {
    pickNames(drop).forEach((name, i) => {
      const key = pickKeys(drop)[i];
      const use = uses.get(key);
      if (use) use.count += 1;
      else uses.set(key, { name, count: 1 });
    });
  }
  const nameUsesAll = [...uses.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
  const perDrop: DropNameDetail[] = [];
  let dropOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    dropOrdinal += 1;
    const names = pickNames(section);
    const keys = pickKeys(section);
    const previous = sections[at - 1] ?? null;
    const previousKeys = new Set(previous === null ? [] : pickKeys(previous));
    const previousNames = previous === null ? [] : pickNames(previous);
    const previousBuild = previousOfKind(sections, at, "build");
    const buildKeys = new Set(
      previousBuild === null ? [] : pickKeys(previousBuild),
    );
    perDrop.push({
      dropOrdinal,
      sectionIndex: section.index,
      names,
      enteringFromPrevious:
        previous === null
          ? []
          : names.filter((_, i) => !previousKeys.has(keys[i])),
      leavingFromPrevious: previousNames.filter(
        (_, i) => !keys.includes(pickKeys(previous as DropSection)[i]),
      ),
      sharedWithPreviousBuild: names.filter((_, i) => buildKeys.has(keys[i])),
      dropOnlyNames:
        nonDropKeys.size === 0
          ? []
          : names.filter((_, i) => !nonDropKeys.has(keys[i])),
    });
  });
  return {
    statedDrops: drops.filter((s) => pickNames(s).length > 0).length,
    distinctDropNames: uses.size,
    nameUses: nameUsesAll.slice(0, MAX_DROP_NAMES_LISTED),
    nameUsesTruncated: nameUsesAll.length > MAX_DROP_NAMES_LISTED,
    perDrop,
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

function buildContrast(sections: readonly DropSection[]): ContrastReading {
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
/* Returns: each drop against the first and the one before             */
/* ------------------------------------------------------------------ */

export type DropWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface DropReturnComparison {
  /** Reference drop ordinal: 0 for vsFirst, the prior for vsPrevious. */
  referenceOrdinal: number;
  wordingRelation: DropWordingRelation;
  sharedDistinctWords: number | null;
  addedDistinctWords: string[];
  droppedDistinctWords: string[];
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  /** This drop minus the reference, where both state the channel. */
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

export interface DropReturn {
  dropOrdinal: number;
  sectionIndex: number;
  label: string;
  vsFirst: DropReturnComparison | null;
  vsPrevious: DropReturnComparison | null;
}

export interface ReturnsReading {
  returns: DropReturn[];
  /** Returns after the first, counted by wording relation to it. */
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  unstatedWordingReturns: number;
  /** Null where fewer than two drops state wording to compare. */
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

function compareDropPair(
  reference: DropSection,
  referenceOrdinal: number,
  section: DropSection,
): DropReturnComparison {
  const bothWording = reference.words.length > 0 && section.words.length > 0;
  const referenceWords = new Set(reference.words);
  const sectionWords = new Set(section.words);
  let wordingRelation: DropWordingRelation;
  if (!bothWording) wordingRelation = "unstated";
  else if (reference.text === section.text) wordingRelation = "exact";
  else if (reference.words.join(" ") === section.words.join(" ")) {
    wordingRelation = "normalized-equal";
  } else if ([...sectionWords].some((w) => referenceWords.has(w))) {
    wordingRelation = "shared-words";
  } else wordingRelation = "no-shared-words";
  const difference = (
    pick: (s: DropSection) => number | null,
  ): number | null => {
    const a = pick(reference);
    const b = pick(section);
    return a === null || b === null ? null : round4(b - a);
  };
  const attribution = (
    pick: (s: DropSection) => string | null,
  ): AttributionRelation => {
    const a = pick(reference);
    const b = pick(section);
    if (a === null || b === null) return "unstated";
    return a === b ? "same" : "different";
  };
  const nameDelta = (
    pickNames: (s: DropSection) => string[],
    pickKeys: (s: DropSection) => string[],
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

function buildReturns(sections: readonly DropSection[]): ReturnsReading {
  const drops = sections.filter((s) => s.isDrop);
  const returns: DropReturn[] = drops.map((drop, dropOrdinal) => ({
    dropOrdinal,
    sectionIndex: drop.index,
    label: drop.label,
    vsFirst:
      dropOrdinal === 0
        ? null
        : compareDropPair(drops[0], 0, drop),
    vsPrevious:
      dropOrdinal === 0
        ? null
        : compareDropPair(drops[dropOrdinal - 1], dropOrdinal - 1, drop),
  }));
  const comparisons = returns
    .map((entry) => entry.vsFirst)
    .filter((c): c is DropReturnComparison => c !== null);
  const statedComparisons = comparisons.filter(
    (c) => c.wordingRelation !== "unstated",
  );
  const withWording = drops.filter((s) => s.words.length > 0);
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

export interface DropNeighborKindUse {
  kind: SectionKindName;
  count: number;
}

export interface NeighborReading {
  dropsAfterBuild: number;
  dropsAfterBreakdown: number;
  dropsAfterChorus: number;
  dropsBeforeVerse: number;
  dropsBeforeBreakdown: number;
  dropsBeforeChorus: number;
  dropsBeforeOutro: number;
  dropsBeforeBuild: number;
  buildDropVerseArrivals: number;
  buildDropBreakdownArrivals: number;
  buildDropOutroArrivals: number;
  /** Builds immediately followed by a drop, of the builds written. */
  buildsFollowedByDrop: number;
  breakdownsFollowedByDrop: number;
  chorusesFollowedByDrop: number;
  previousKindUses: DropNeighborKindUse[];
  nextKindUses: DropNeighborKindUse[];
}

function kindUsesOf(
  kinds: readonly (SectionKindName | null)[],
): DropNeighborKindUse[] {
  const uses: DropNeighborKindUse[] = [];
  for (const kind of kinds) {
    if (kind === null) continue;
    const use = uses.find((entry) => entry.kind === kind);
    if (use) use.count += 1;
    else uses.push({ kind, count: 1 });
  }
  return uses;
}

function buildNeighbors(
  sections: readonly DropSection[],
  placement: PlacementReading,
): NeighborReading {
  const drops = placement.drops;
  const followedByDrop = (kind: SectionKindName) =>
    sections.filter(
      (s, at) => s.kind === kind && sections[at + 1]?.isDrop === true,
    ).length;
  return {
    dropsAfterBuild: drops.filter((d) => d.previousIsBuild).length,
    dropsAfterBreakdown: drops.filter((d) => d.previousIsBreakdown).length,
    dropsAfterChorus: drops.filter((d) => d.previousIsChorus).length,
    dropsBeforeVerse: drops.filter((d) => d.nextIsVerse).length,
    dropsBeforeBreakdown: drops.filter((d) => d.nextIsBreakdown).length,
    dropsBeforeChorus: drops.filter((d) => d.nextIsChorus).length,
    dropsBeforeOutro: drops.filter((d) => d.nextIsOutro).length,
    dropsBeforeBuild: drops.filter((d) => d.nextIsBuild).length,
    buildDropVerseArrivals: drops.filter((d) => d.buildDropVerse).length,
    buildDropBreakdownArrivals: drops.filter((d) => d.buildDropBreakdown)
      .length,
    buildDropOutroArrivals: drops.filter((d) => d.buildDropOutro).length,
    buildsFollowedByDrop: followedByDrop("build"),
    breakdownsFollowedByDrop: followedByDrop("breakdown"),
    chorusesFollowedByDrop: followedByDrop("chorus"),
    previousKindUses: kindUsesOf(drops.map((d) => d.previous?.kind ?? null)),
    nextKindUses: kindUsesOf(drops.map((d) => d.next?.kind ?? null)),
  };
}

export interface DropMaterialEcho {
  dropOrdinal: number;
  sectionIndex: number;
  /**
   * Earlier non-drop sections carrying this drop's exact wording
   * or its exact chord sequence. Those sections keep their own
   * kinds; the echo is a stated-material fact, not a promotion.
   */
  exactWordingEchoes: DropNeighborRef[];
  exactWordingEchoCount: number;
  chordSequenceEchoes: DropNeighborRef[];
  chordSequenceEchoCount: number;
}

function buildMaterialEchoes(
  sections: readonly DropSection[],
): DropMaterialEcho[] {
  const echoes: DropMaterialEcho[] = [];
  let dropOrdinal = -1;
  sections.forEach((section, at) => {
    if (!section.isDrop) return;
    dropOrdinal += 1;
    const earlier = sections.slice(0, at).filter((s) => !s.isDrop);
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
    const ref = (s: DropSection): DropNeighborRef => ({
      sectionIndex: s.index,
      label: s.label,
      kind: s.kind,
    });
    echoes.push({
      dropOrdinal,
      sectionIndex: section.index,
      exactWordingEchoes: wordingEchoes
        .slice(0, MAX_DROP_ECHOES_LISTED)
        .map(ref),
      exactWordingEchoCount: wordingEchoes.length,
      chordSequenceEchoes: chordEchoes
        .slice(0, MAX_DROP_ECHOES_LISTED)
        .map(ref),
      chordSequenceEchoCount: chordEchoes.length,
    });
  });
  return echoes;
}

/* ------------------------------------------------------------------ */
/* Named shapes: exact matches, all of them listed                     */
/* ------------------------------------------------------------------ */

export interface NamedDropShape {
  id: string;
  name: string;
  definition: string;
}

export const NAMED_DROP_SHAPES: readonly NamedDropShape[] = [
  { id: "no-drop", name: "no drop",
    definition: "the written sequence states sections and none is labeled drop or stated kind drop" },
  { id: "single-drop", name: "single drop",
    definition: "exactly one written drop" },
  { id: "multiple-drops", name: "multiple drops",
    definition: "two or more written drops" },
  { id: "drop-only-section", name: "drop as the only section",
    definition: "the written sequence is one drop and nothing else" },
  { id: "build-drop-verse", name: "build–drop–verse",
    definition: "at least one drop stands with a build immediately before it and a verse immediately after it" },
  { id: "build-drop-breakdown", name: "build–drop–breakdown",
    definition: "at least one drop stands with a build immediately before it and a breakdown immediately after it" },
  { id: "build-drop-outro", name: "build–drop–outro",
    definition: "at least one drop stands with a build immediately before it and an outro immediately after it" },
  { id: "every-drop-after-build", name: "every drop after a build",
    definition: "at least one drop is written and every drop has a build immediately before it" },
  { id: "every-build-followed-by-drop", name: "every build followed by a drop",
    definition: "at least one build is written and every build has a drop immediately after it" },
  { id: "drop-without-earlier-build", name: "drop without an earlier build",
    definition: "at least one drop stands with no build anywhere before it in the written sequence" },
  { id: "breakdown-beside-drop", name: "breakdown beside a drop",
    definition: "at least one breakdown and at least one drop are written, counted as their own kinds" },
  { id: "chorus-beside-drop", name: "chorus beside a drop",
    definition: "at least one chorus and at least one drop are written, counted as their own kinds" },
  { id: "drop-opens-song", name: "drop opens the sequence",
    definition: "the first written section is a drop" },
  { id: "drop-closes-song", name: "drop closes the sequence",
    definition: "the last written section is a drop" },
  { id: "opening-drop-run", name: "opening drop run",
    definition: "the sequence opens with two or more consecutive drops" },
  { id: "closing-drop-run", name: "closing drop run",
    definition: "the sequence closes with two or more consecutive drops" },
  { id: "consecutive-drops", name: "consecutive drops",
    definition: "two written drops stand with no section between them" },
  { id: "evenly-spaced-returns", name: "evenly spaced returns",
    definition: "at least two gaps between successive drops, every gap the same written section count" },
  { id: "exact-returns", name: "exact returns",
    definition: "at least one return states wording and every stated return matches the first drop exactly as written" },
  { id: "varied-return", name: "varied return",
    definition: "at least one return states wording that differs from the first drop beyond case, punctuation, and spacing" },
  { id: "final-drop-longer", name: "final drop longer in stated bars",
    definition: "at least two drops state bars and the last stated bar count is larger than the first" },
  { id: "final-drop-shorter", name: "final drop shorter in stated bars",
    definition: "at least two drops state bars and the last stated bar count is smaller than the first" },
  { id: "drop-stated-repeat", name: "drop with a stated repeat",
    definition: "at least one drop states a repeat count above one play" },
  { id: "four-bar-drop", name: "four-bar drop",
    definition: "at least one drop states a length of four bars" },
  { id: "eight-bar-drop", name: "eight-bar drop",
    definition: "at least one drop states a length of eight bars" },
  { id: "sixteen-bar-drop", name: "sixteen-bar drop",
    definition: "at least one drop states a length of sixteen bars" },
  { id: "drop-without-stated-wording", name: "drop without stated wording",
    definition: "at least one drop states no wording; the wording may simply not be written down" },
  { id: "title-phrase-in-drop", name: "title phrase in a drop",
    definition: "a stated title's whole normalized phrase appears in at least one drop's stated wording" },
  { id: "intensity-rises-from-build", name: "stated intensity rises from the build",
    definition: "at least one drop with an earlier build states intensity on both sides and every such stated step rises" },
  { id: "layers-rise-from-build", name: "stated layers rise from the build",
    definition: "at least one drop with an earlier build states a layer count on both sides and every such stated step rises" },
  { id: "key-change-return", name: "key-change return",
    definition: "at least one return states a key whose tonic differs from the first drop's stated tonic" },
  { id: "voice-change-return", name: "voice-change return",
    definition: "at least one return states a voice different from the first drop's stated voice" },
];

interface ShapeInputs {
  sections: readonly DropSection[];
  context: DropContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
}

function matchShapes(inputs: ShapeInputs): NamedDropShape[] {
  const { sections, context, placement, length, wording, contrast } = inputs;
  const { returns, neighbors } = inputs;
  const drops = sections.filter((s) => s.isDrop);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-drop", sections.length > 0 && drops.length === 0);
  add("single-drop", drops.length === 1);
  add("multiple-drops", drops.length >= 2);
  add("drop-only-section", sections.length === 1 && drops.length === 1);
  add("build-drop-verse", neighbors.buildDropVerseArrivals > 0);
  add("build-drop-breakdown", neighbors.buildDropBreakdownArrivals > 0);
  add("build-drop-outro", neighbors.buildDropOutroArrivals > 0);
  add(
    "every-drop-after-build",
    drops.length > 0 && neighbors.dropsAfterBuild === drops.length,
  );
  const buildAts = sections
    .map((s, at) => (s.kind === "build" ? at : -1))
    .filter((at) => at >= 0);
  add(
    "every-build-followed-by-drop",
    buildAts.length > 0 &&
      buildAts.every((at) => sections[at + 1]?.isDrop === true),
  );
  add("drop-without-earlier-build", placement.withoutEarlierBuildCount > 0);
  add(
    "breakdown-beside-drop",
    drops.length > 0 && context.breakdownCount > 0,
  );
  add("chorus-beside-drop", drops.length > 0 && context.chorusCount > 0);
  add("drop-opens-song", placement.openingRunLength > 0);
  add("drop-closes-song", placement.closingRunLength > 0);
  add("opening-drop-run", placement.openingRunLength >= 2);
  add("closing-drop-run", placement.closingRunLength >= 2);
  add("consecutive-drops", placement.consecutivePairs > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add(
    "exact-returns",
    returns.exactReturns > 0 && returns.allReturnsExact === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const barValues = length.measures.bars.dropValues;
  add(
    "final-drop-longer",
    barValues.length >= 2 && barValues[barValues.length - 1] > barValues[0],
  );
  add(
    "final-drop-shorter",
    barValues.length >= 2 && barValues[barValues.length - 1] < barValues[0],
  );
  add("drop-stated-repeat", drops.some((s) => s.repeatCount > 1));
  add("four-bar-drop", length.fourBarCount > 0);
  add("eight-bar-drop", length.eightBarCount > 0);
  add("sixteen-bar-drop", length.sixteenBarCount > 0);
  add("drop-without-stated-wording", wording.dropsWithoutStatedWording > 0);
  add("title-phrase-in-drop", wording.title.titlePhraseInDrop === true);
  const rises = contrast.intensity.perDrop
    .map((detail) => detail.deltaFromPreviousBuild)
    .filter((delta): delta is number => delta !== null);
  add(
    "intensity-rises-from-build",
    rises.length > 0 && rises.every((delta) => delta > 0),
  );
  const layerRises = contrast.layers.perDrop
    .map((detail) => detail.deltaFromPreviousBuild)
    .filter((delta): delta is number => delta !== null);
  add(
    "layers-rise-from-build",
    layerRises.length > 0 && layerRises.every((delta) => delta > 0),
  );
  add("key-change-return", returns.keyChangeReturns > 0);
  add("voice-change-return", returns.voiceChangeReturns > 0);
  return NAMED_DROP_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface DropReading {
  /** Written sections read. */
  sectionCount: number;
  /** Sections given, counting any past the cap. */
  requestedSections: number;
  truncated: boolean;
  /** Written drops, labeled or stated kind drop. */
  dropCount: number;
  /** Sections as played, stated repeats expanded. */
  expandedSectionCount: number;
  /** Drop plays as played, stated repeats expanded. */
  expandedDropCount: number;
  sections: DropSection[];
  drops: DropSection[];
  unread: UnreadDropInput[];
  context: DropContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
  materialEchoes: DropMaterialEcho[];
  shapes: NamedDropShape[];
  /** Stated limits of the reading, in plain words. */
  assumptions: string[];
  /** One descriptive sentence; named shapes, never a verdict. */
  label: string;
}

function readingLabel(
  sections: readonly DropSection[],
  placement: PlacementReading,
  shapes: readonly NamedDropShape[],
): string {
  if (sections.length === 0) {
    return "No sections to read; nothing was promoted to a drop.";
  }
  const drops = sections.filter((s) => s.isDrop);
  if (drops.length === 0) {
    return (
      `${sections.length} written section${sections.length === 1 ? "" : "s"}, ` +
      "none labeled drop; build, breakdown, chorus, and every other " +
      "section kept its own kind and nothing was promoted — described, " +
      "not graded."
    );
  }
  const first = placement.drops[0];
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
    `${drops.length} labeled drop${drops.length === 1 ? "" : "s"} in ` +
    `${sections.length} written sections; the first stands at position ` +
    `${first.sectionIndex + 1} of ${sections.length}${between}. ` +
    `Shapes as written: ${shapeNames} — described, not graded.`
  );
}

/**
 * Read the labeled drops inside a stated section sequence.
 * Pure and deterministic: the input is not mutated, and the same
 * input always gives the same reading.
 */
export function describeDrop(
  input: readonly DropInput[] | string,
  options: DropOptions = {},
): DropReading {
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
  const drops = sections.filter((s) => s.isDrop);
  return {
    sectionCount: sections.length,
    requestedSections: normalized.requestedSections,
    truncated: normalized.truncated,
    dropCount: drops.length,
    expandedSectionCount: sections.reduce(
      (sum, s) => sum + s.repeatCount,
      0,
    ),
    expandedDropCount: drops.reduce((sum, s) => sum + s.repeatCount, 0),
    sections,
    drops,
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

export const describeDropDepth = describeDrop;
export const describeSongDrop = describeDrop;

/* ------------------------------------------------------------------ */
/* Expansion and comparison                                            */
/* ------------------------------------------------------------------ */

export interface TransformedDrop {
  /** Played sections, one entry per play, repeats removed. */
  sections: DropSectionObject[];
  /** Played sections in total, counting any past the listing cap. */
  expandedSectionCount: number;
  expandedDropCount: number;
  truncated: boolean;
  description: string;
}

/**
 * Expand stated repeats into the played sequence: each section
 * appears once per stated play, with its label, stated kind, and
 * stated channels carried and the repeat count removed. Kinds are
 * unchanged by expansion — a repeated build is still a build,
 * never a drop. The listing is capped; the counts stay exact.
 */
export function expandDropRepeats(
  input: readonly DropInput[] | string,
): TransformedDrop {
  const { sections } = normalize(input);
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount,
    0,
  );
  const expandedDropCount = sections
    .filter((s) => s.isDrop)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const listed: DropSectionObject[] = [];
  for (const section of sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (listed.length >= MAX_EXPANDED_DROP_SECTIONS) break;
      const object: DropSectionObject = { label: section.label };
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
    if (listed.length >= MAX_EXPANDED_DROP_SECTIONS) break;
  }
  const truncated = expandedSectionCount > listed.length;
  return {
    sections: listed,
    expandedSectionCount,
    expandedDropCount,
    truncated,
    description:
      `${expandedSectionCount} played sections, ` +
      `${expandedDropCount} of them drop plays` +
      (truncated
        ? `; the first ${listed.length} are listed`
        : "") +
      " — kinds as written, described, not graded.",
  };
}

export interface DropComparison {
  sectionCounts: [number, number];
  dropCounts: [number, number];
  sameDropCount: boolean;
  expandedDropCounts: [number, number];
  firstDropPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known written drop bars, each reading's stated part. */
  knownDropBars: { first: number; second: number; difference: number };
  /** Known played drop bars, stated repeats expanded. */
  knownPlayedDropBars: { first: number; second: number; difference: number };
  buildDropVerseArrivals: [number, number];
  dropsAfterBuild: [number, number];
  exactReturns: [number, number];
  variedReturns: [number, number];
  previousKindBeforeFirstDrop: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  nextKindAfterFirstDrop: [SectionKindName | null, SectionKindName | null];
  /** Drop-only words stated in both songs' drops, sorted. */
  sharedDropOnlyWords: string[];
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  shapesInBoth: string[];
  label: string;
}

/**
 * Compare two stated sequences by their labeled drops, side by
 * side. Differences are second minus first; neither song is
 * ranked against the other.
 */
export function compareDrops(
  first: readonly DropInput[] | string,
  second: readonly DropInput[] | string,
  options: DropOptions = {},
): DropComparison {
  const a = describeDrop(first, options);
  const b = describeDrop(second, options);
  const firstShare = a.placement.firstPositionShare;
  const secondShare = b.placement.firstPositionShare;
  const knownBars = (reading: DropReading) =>
    reading.length.measures.bars.knownDropTotal;
  const knownPlayedBars = (reading: DropReading) =>
    reading.length.measures.bars.playedKnownDropTotal;
  const aShapes = a.shapes.map((s) => s.id);
  const bShapes = b.shapes.map((s) => s.id);
  const aDropOnly = new Set(a.wording.dropOnlyWords);
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    dropCounts: [a.dropCount, b.dropCount],
    sameDropCount: a.dropCount === b.dropCount,
    expandedDropCounts: [a.expandedDropCount, b.expandedDropCount],
    firstDropPositionShares: {
      first: firstShare,
      second: secondShare,
      difference:
        firstShare === null || secondShare === null
          ? null
          : round4(secondShare - firstShare),
    },
    knownDropBars: {
      first: knownBars(a),
      second: knownBars(b),
      difference: round4(knownBars(b) - knownBars(a)),
    },
    knownPlayedDropBars: {
      first: knownPlayedBars(a),
      second: knownPlayedBars(b),
      difference: round4(knownPlayedBars(b) - knownPlayedBars(a)),
    },
    buildDropVerseArrivals: [
      a.neighbors.buildDropVerseArrivals,
      b.neighbors.buildDropVerseArrivals,
    ],
    dropsAfterBuild: [a.neighbors.dropsAfterBuild, b.neighbors.dropsAfterBuild],
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstDrop: [
      a.placement.drops[0]?.previous?.kind ?? null,
      b.placement.drops[0]?.previous?.kind ?? null,
    ],
    nextKindAfterFirstDrop: [
      a.placement.drops[0]?.next?.kind ?? null,
      b.placement.drops[0]?.next?.kind ?? null,
    ],
    sharedDropOnlyWords: b.wording.dropOnlyWords
      .filter((word) => aDropOnly.has(word))
      .sort(),
    shapesOnlyFirst: aShapes.filter((id) => !bShapes.includes(id)),
    shapesOnlySecond: bShapes.filter((id) => !aShapes.includes(id)),
    shapesInBoth: aShapes.filter((id) => bShapes.includes(id)),
    label:
      `${a.dropCount} labeled drop${a.dropCount === 1 ? "" : "s"} in ` +
      `${a.sectionCount} written sections beside ${b.dropCount} in ` +
      `${b.sectionCount} — described side by side, not graded.`,
  };
}
