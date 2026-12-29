// VersoPad build reading.
//
// Descriptive reading of the build sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each build stands, what stands before and after it, whether the
// written sequence places it before a drop, a chorus, a breakdown,
// or something else, how much of the stated song the builds carry
// as written and as played, how each return stands against the
// first build and against the build before it — wording, stated
// length, key, chords, voice, role, instruments, and cues, each
// only where stated — and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the build companion to music/dropDepth.ts (the labeled
// drop a build may stand before), music/chorusDepth.ts,
// music/prechorusDepth.ts and music/postchorusDepth.ts (the
// labeled sections around a chorus; a pre-chorus is its own kind
// beside a build, never folded into it), music/verseDepth.ts,
// music/bridgeDepth.ts, music/structureDepth.ts (section order as
// a whole, where a build is one kind among many), and
// music/energyDepth.ts / music/tempoDepth.ts (stated intensity,
// layers, and tempo arcs). Here the subject is the labeled build
// and the arrival it stands before, as written.
//
// Nothing here ranks a build. A song with no build, a build
// opening the song, a build closing it with nothing after, two
// builds back to back, a build longer than the drop after it, a
// build that changes its wording at every return, a build louder
// than the section after it, and a build with no stated wording
// are all ordinary shapes with traditions behind them; this
// module names the shape and the counts and leaves the writing
// to the writer. There is no target length, no required return
// count, and no verdict on where a build falls or what follows
// it.
//
// Honesty rules (same contract as music/dropDepth.ts,
// music/chorusDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled build (the
//     structureDepth build spellings: "Build", "Build-Up",
//     "Buildup", and "Riser", with qualifiers and variant
//     numbers) or stated kind "build" for, is read as a build.
//     Nothing is promoted by position, repetition, rising stated
//     intensity, added layers, a stated cue, or wording alone: a
//     pre-chorus, lift, drop, breakdown, chorus, post-chorus,
//     hook, refrain, verse, instrumental, solo, custom label, or
//     unlabeled passage standing before a drop — however rising,
//     layered, or repeated it is stated to be — keeps its own
//     kind and is never folded into the build count, just as a
//     build is never folded into the pre-chorus, chorus, or drop
//     count. (The label "Lift" classifies as pre-chorus in the
//     shared table and stays pre-chorus here.) A stated kind
//     wins over the label in both directions (a "Pre-Chorus"
//     stated kind "build" is a build; a "Build" stated kind
//     "pre-chorus" is not). A label outside the alias table
//     ("Main Build", "Second Build") is custom, kept verbatim,
//     and is not read as a build until the writer states kind
//     "build" for it.
//   - Labels are kept verbatim. "Build", "Build-Up", "Riser",
//     "Final Build", "Double Build", and "Build 2" share the
//     build kind and differ as labels; both facts are reported.
//     A "Double Build" label is one written section; only a
//     stated repeat count makes it two plays.
//   - Lengths, starts, tempo, intensity, key, chords, voice,
//     role, instruments, layers, and cues are read only where
//     stated. A total that would need an unstated length is
//     null, with the known part reported separately and labeled
//     as the known part; no default build length, tempo, meter,
//     or song length is assumed. Seconds derived from stated
//     bars or beats at a stated tempo are labeled derived and
//     kept beside, never instead of, a stated duration.
//   - A build with no stated wording is described that way,
//     never as instrumental: wording may simply not have been
//     written down. Likewise an unstated instrument list says
//     nothing about what plays; instruments and cues are the
//     writer's own stated names, kept verbatim and matched
//     case-insensitively. A cue such as "riser", "snare roll",
//     or "noise sweep" is a stated name only and never promotes
//     its section to a build.
//   - startBar is a 1-based bar number as written in a score
//     (bar 1 opens the song); startBeat and startSeconds are
//     elapsed from the song's start. Position shares over the
//     section sequence count written sections; played shares,
//     gaps, and totals expand stated repeats and say so. The
//     two are never mixed in one number.
//   - Repeat counts state total plays ("Build x2" is the build
//     played twice). The written sequence is the reading's
//     subject; the expanded sequence is available from
//     expandBuildRepeats and played totals are labeled as
//     played. A repeat count is a stated play count, not
//     evidence that a section is a build.
//   - Variation between returns is read as written, at two
//     depths for wording and both are reported: exact text
//     (case and punctuation as written) and normalized words
//     (case, punctuation, and spacing set aside). The first
//     stated build is the comparison reference for returns; that
//     is an ordering fact, not a claim that it is the original
//     or canonical form. Where a channel is unstated on either
//     side of a comparison, the comparison is unstated, not a
//     claim of sameness or of change. Build words are counted
//     as echoing only against stated non-build wording; where
//     the rest of the song states no wording, that comparison
//     is unstated, not a claim that no word echoes elsewhere.
//     Wording shared with a following drop or chorus is likewise
//     read only where both sides state wording.
//   - Keys and chords are read as spelled, with the same table
//     bridgeDepth reads: a bare tonic ("A") states no mode and
//     none is assumed; "Eb major" and "D# major" are different
//     spellings of one tonic pitch class and are named that
//     way. A chord symbol the chord table cannot read is kept
//     verbatim and counted under its written symbol.
//   - Named shapes are exact matches under the stated
//     operational definitions. A match says the sequence has
//     that shape; it does not say the song belongs to a genre
//     or a tradition, and every match is listed.
//   - This module is pure: no I/O, no clock, no randomness, and
//     inputs are never mutated.

import { parseTimeSignature } from "../audio/music";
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
export const MAX_BUILD_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_BUILD_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_BUILD_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_BUILD_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_BUILD_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_BUILD_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_BUILD_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_BUILD_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_BUILD_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_BUILD_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by build material. */
export const MAX_BUILD_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside build wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_BUILD_PHRASE_WORDS_READ = 120_000;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round4(values.reduce((sum, v) => sum + v, 0) / values.length);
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
export const normalizeBuildWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function buildLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * True when a label as written is a build label: the
 * structureDepth build spellings ("Build", "Build-Up",
 * "Buildup", "Riser", with qualifiers and variant numbers). A
 * section merely standing before a drop is not a build label,
 * and neither are a pre-chorus, lift, drop, chorus, or a custom
 * label such as "Main Build".
 */
export function isBuildLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "build";
}

/** True when a label as written classifies as the drop kind. */
export function isDropLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "drop";
}

/** True when a label as written classifies as the chorus kind. */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/** True when a label as written classifies as pre-chorus. */
export function isPreChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "pre-chorus";
}

/** True when a label as written classifies as the breakdown kind. */
export function isBreakdownLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "breakdown";
}

/** True when a label as written classifies as the verse kind. */
export function isVerseLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "verse";
}

/** True when a label as written is a hook label. */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/** A stated key as read for a build section. */
export type ParsedBuildKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian",
 * or a bare tonic "A" (mode unstated, never assumed major).
 * Returns null when the text states no tonic this table can
 * read; the stated text is still kept verbatim on its section.
 * The same table bridgeDepth reads, so the two readings spell
 * keys alike.
 */
export const parseBuildKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface BuildSectionObject {
  /** Label as written, e.g. "Build", "Verse 2", "Rain Room". */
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
   * "riser", "snare roll", "noise sweep", "ad-libs". Read as
   * stated names only; no cue promotes a section to a build.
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
 * One section of the stated sequence: a label string ("Build",
 * "Verse:16", "Build x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed
 * unread. An object with wording but no label or kind is an
 * unlabeled section — context, never a build, wherever it
 * stands.
 */
export type BuildInput = string | number | BuildSectionObject;

export interface BuildOptions {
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
  /** Stated song title, read against the build wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside build
   * wording. Default [2, 3, 4]; values outside 2–8 are set
   * aside and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Build:4, Drop:8", bracketed
 * labels, arrows). Wording is not carried by this form; use
 * parseBuildDocument for a lyric document.
 */
export function parseBuildText(text: string): BuildSectionObject[] {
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
 * Read sections out of a lyric document: header lines —
 * "[Build]", "# Verse 1", "**Final Build (8 bars)**", a known
 * label with a colon ("Build:"), or a bare known label in
 * capitals ("BUILD") — start sections, and the non-blank lines
 * under each are kept as that section's wording. A header may
 * carry a bar count and a repeat the way structure text does.
 * Non-blank text before the first header is one unlabeled
 * opening section; a document with no headers is one unlabeled
 * section. Only sections the writer labeled build are builds in
 * the reading; a pre-chorus, drop, chorus, or unlabeled passage
 * before a drop keeps its own kind.
 */
export function parseBuildDocument(text: string): BuildSectionObject[] {
  const sections: BuildSectionObject[] = [];
  let current: { object: BuildSectionObject; lines: string[] } | null = null;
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

export interface BuildSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Build 2" → 2). */
  variant: number | null;
  /** True only for the build kind, however it was stated. */
  isBuild: boolean;
  /** True when the label as written is a build label. */
  buildLabel: boolean;
  /** True when the label as written is a drop label. */
  dropLabel: boolean;
  /** True when the label as written is a chorus label. */
  chorusLabel: boolean;
  /** True when the label as written is a pre-chorus label. */
  preChorusLabel: boolean;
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
  parsedKey: ParsedBuildKey | null;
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

export interface UnreadBuildInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: BuildSection[];
  unread: UnreadBuildInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function renderGiven(input: BuildInput): string {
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

function normalize(input: readonly BuildInput[] | string): Normalized {
  const given: readonly BuildInput[] =
    typeof input === "string" ? parseBuildText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_BUILD_SECTIONS;
  const read = truncated ? given.slice(0, MAX_BUILD_SECTIONS) : given;
  const sections: BuildSection[] = [];
  const unread: UnreadBuildInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_BUILD_SECTIONS} sections was counted, not read; ` +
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
    let object: BuildSectionObject | null;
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
    let kindSource: BuildSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_BUILD_SECTIONS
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
    const lines = buildLinesOf(text);
    const allWords = normalizeBuildWords(text);
    const words = allWords.slice(0, MAX_BUILD_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseBuildKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_BUILD_CHORDS_PER_SECTION);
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
      MAX_BUILD_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_BUILD_CUES_PER_SECTION);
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
      isBuild: kind === "build",
      buildLabel: isBuildLabel(label),
      dropLabel: isDropLabel(label),
      chorusLabel: isChorusLabel(label),
      preChorusLabel: isPreChorusLabel(label),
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

function resolveOptions(options: BuildOptions): ResolvedOptions {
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

export interface BuildKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface BuildContext {
  kindUses: BuildKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonBuildCount: number;
  dropCount: number;
  chorusCount: number;
  preChorusCount: number;
  postChorusCount: number;
  breakdownCount: number;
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
  /** Build labels as written, in first-appearance order. */
  buildLabels: string[];
  /** Drop labels as written, in first-appearance order. */
  dropLabels: string[];
  /** Pre-chorus labels as written, in first-appearance order. */
  preChorusLabels: string[];
  /** Chorus labels as written, in first-appearance order. */
  chorusLabels: string[];
}

function buildContext(sections: readonly BuildSection[]): BuildContext {
  const byKind = new Map<SectionKindName, BuildKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as BuildKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonBuildCount: sections.filter((s) => !s.isBuild).length,
    dropCount: countOf("drop"),
    chorusCount: countOf("chorus"),
    preChorusCount: countOf("pre-chorus"),
    postChorusCount: countOf("post-chorus"),
    breakdownCount: countOf("breakdown"),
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
    buildLabels: byKind.get("build")?.labels ?? [],
    dropLabels: byKind.get("drop")?.labels ?? [],
    preChorusLabels: byKind.get("pre-chorus")?.labels ?? [],
    chorusLabels: byKind.get("chorus")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement, spacing, and the arrival as written                      */
/* ------------------------------------------------------------------ */

export type BuildZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function buildZoneOf(positionShare: number): BuildZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface BuildNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface BuildNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the build. */
  sectionsBetween: number;
}

export interface BuildPlacement {
  /** 0-based order among the builds; 0 is the first stated. */
  buildOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this build. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last
   * is 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: BuildZone | null;
  /** True when this build is the first written section. */
  opensSong: boolean;
  /** True when this build is the last written section. */
  closesSong: boolean;
  /** Consecutive builds this one stands in, and its place. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: BuildNeighborRef | null;
  next: BuildNeighborRef | null;
  /** The written neighbors, named as kinds. */
  previousIsVerse: boolean;
  previousIsChorus: boolean;
  previousIsBreakdown: boolean;
  previousIsDrop: boolean;
  previousIsPreChorus: boolean;
  nextIsDrop: boolean;
  nextIsChorus: boolean;
  nextIsBreakdown: boolean;
  nextIsVerse: boolean;
  nextIsOutro: boolean;
  nextIsPreChorus: boolean;
  /** Verse immediately before and drop immediately after. */
  verseBuildDrop: boolean;
  /** Verse immediately before and chorus immediately after. */
  verseBuildChorus: boolean;
  /** Bridge immediately before and drop immediately after. */
  bridgeBuildDrop: boolean;
  nearestDropBefore: BuildNearestKindRef | null;
  nearestDropAfter: BuildNearestKindRef | null;
  nearestChorusBefore: BuildNearestKindRef | null;
  nearestChorusAfter: BuildNearestKindRef | null;
  nearestPreChorusBefore: BuildNearestKindRef | null;
  nearestPreChorusAfter: BuildNearestKindRef | null;
  nearestVerseBefore: BuildNearestKindRef | null;
  nearestVerseAfter: BuildNearestKindRef | null;
  /**
   * Written sections between this build and the nearest later
   * drop; null where no drop stands after it in the written
   * sequence. Zero is the drop immediately after.
   */
  sectionsUntilNextDrop: number | null;
  /** Same, for the nearest later chorus. */
  sectionsUntilNextChorus: number | null;
  dropsBefore: number;
  dropsAfter: number;
  chorusesBefore: number;
  chorusesAfter: number;
  preChorusesBefore: number;
  preChorusesAfter: number;
  versesBefore: number;
  versesAfter: number;
  breakdownsBefore: number;
  breakdownsAfter: number;
  /** Hook/refrain sections before / after, counted as context. */
  hookRefrainBefore: number;
  hookRefrainAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this build, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a
   * build opening the sequence.
   */
  playedBarsBefore: number | null;
  playedBeatsBefore: number | null;
  playedSecondsBefore: number | null;
  /**
   * Played length of this build plus the section immediately
   * after it, repeats expanded; null where there is no next
   * section or either side states no such length.
   */
  playedBarsThroughNext: number | null;
  playedSecondsThroughNext: number | null;
  /**
   * Stated start as a share of the stated song length, where
   * both were stated. startBar counts from bar 1, so its
   * elapsed share is (startBar − 1) over songBars.
   */
  startShareOfSongBars: number | null;
  startShareOfSongBeats: number | null;
  startShareOfSongSeconds: number | null;
}

export interface BuildGap {
  fromBuildOrdinal: number;
  toBuildOrdinal: number;
  /** Written sections standing between the two builds. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  dropsBetween: number;
  chorusesBetween: number;
  versesBetween: number;
  breakdownsBetween: number;
  preChorusesBetween: number;
  /**
   * Played length between the builds, repeats expanded. Each is
   * null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface BuildPlacementReading {
  builds: BuildPlacement[];
  firstBuildSectionIndex: number | null;
  lastBuildSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<BuildZone, number>;
  /** Spacing between successive builds, in sequence order. */
  gaps: BuildGap[];
  /** Adjacent build pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive builds in the sequence. */
  longestRunLength: number;
  /** Builds standing in the opening / closing run. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first build / after the last, written
   * and played. Null where no build is stated.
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
  /** Written builds over written sections. */
  buildShareOfSections: number | null;
  /** Played build sections over played sections. */
  playedBuildShare: number | null;
  /** Builds with a drop immediately after, as written. */
  beforeDropCount: number;
  /** Builds with a chorus immediately after, as written. */
  beforeChorusCount: number;
  /** Builds with no drop anywhere after, as written. */
  withoutLaterDropCount: number;
  /** Builds with no chorus anywhere after, as written. */
  withoutLaterChorusCount: number;
}

function neighborRef(
  section: BuildSection | undefined,
): BuildNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly BuildSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: BuildSection) => boolean,
): BuildNearestKindRef | null {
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
  sections: readonly BuildSection[],
  pick: (section: BuildSection) => number | null,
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
  sections: readonly BuildSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function countKind(
  sections: readonly BuildSection[],
  kind: SectionKindName,
): number {
  return sections.filter((s) => s.kind === kind).length;
}

function buildPlacement(
  sections: readonly BuildSection[],
  resolved: ResolvedOptions,
): BuildPlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const builds: BuildPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isBuild) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isBuild) runEnd += 1;
    const nearestDropAfter = nearestKind(
      sections, at, 1, (s) => s.kind === "drop",
    );
    const nearestChorusAfter = nearestKind(
      sections, at, 1, (s) => s.kind === "chorus",
    );
    const nextSection = sections[at + 1];
    const throughNext = (
      pick: (s: BuildSection) => number | null,
    ): number | null => {
      if (nextSection === undefined) return null;
      const own = pick(section);
      const next = pick(nextSection);
      if (own === null || next === null) return null;
      return round4(
        own * section.repeatCount + next * nextSection.repeatCount,
      );
    };
    builds.push({
      buildOrdinal: builds.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : buildZoneOf(positionShare),
      opensSong: at === 0,
      closesSong: at === n - 1,
      runLength: runEnd - runStart + 1,
      positionInRun: at - runStart,
      playedSectionsBefore: playedBefore,
      playedSectionsAfter: playedTotal - playedBefore - section.repeatCount,
      playedShareBefore:
        playedTotal === 0 ? null : round4(playedBefore / playedTotal),
      previous: neighborRef(sections[at - 1]),
      next: neighborRef(nextSection),
      previousIsVerse: sections[at - 1]?.kind === "verse",
      previousIsChorus: sections[at - 1]?.kind === "chorus",
      previousIsBreakdown: sections[at - 1]?.kind === "breakdown",
      previousIsDrop: sections[at - 1]?.kind === "drop",
      previousIsPreChorus: sections[at - 1]?.kind === "pre-chorus",
      nextIsDrop: nextSection?.kind === "drop",
      nextIsChorus: nextSection?.kind === "chorus",
      nextIsBreakdown: nextSection?.kind === "breakdown",
      nextIsVerse: nextSection?.kind === "verse",
      nextIsOutro: nextSection?.kind === "outro",
      nextIsPreChorus: nextSection?.kind === "pre-chorus",
      verseBuildDrop:
        sections[at - 1]?.kind === "verse" && nextSection?.kind === "drop",
      verseBuildChorus:
        sections[at - 1]?.kind === "verse" && nextSection?.kind === "chorus",
      bridgeBuildDrop:
        sections[at - 1]?.kind === "bridge" && nextSection?.kind === "drop",
      nearestDropBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "drop",
      ),
      nearestDropAfter,
      nearestChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "chorus",
      ),
      nearestChorusAfter,
      nearestPreChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "pre-chorus",
      ),
      nearestPreChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "pre-chorus",
      ),
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      sectionsUntilNextDrop: nearestDropAfter?.sectionsBetween ?? null,
      sectionsUntilNextChorus: nearestChorusAfter?.sectionsBetween ?? null,
      dropsBefore: countKind(before, "drop"),
      dropsAfter: countKind(after, "drop"),
      chorusesBefore: countKind(before, "chorus"),
      chorusesAfter: countKind(after, "chorus"),
      preChorusesBefore: countKind(before, "pre-chorus"),
      preChorusesAfter: countKind(after, "pre-chorus"),
      versesBefore: countKind(before, "verse"),
      versesAfter: countKind(after, "verse"),
      breakdownsBefore: countKind(before, "breakdown"),
      breakdownsAfter: countKind(after, "breakdown"),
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
      playedBarsThroughNext: throughNext((s) => s.bars),
      playedSecondsThroughNext: throughNext((s) => s.durationSeconds),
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
  const buildAts = sections
    .map((section, at) => (section.isBuild ? at : -1))
    .filter((at) => at >= 0);
  const gaps: BuildGap[] = [];
  for (let i = 1; i < buildAts.length; i++) {
    const between = sections.slice(buildAts[i - 1] + 1, buildAts[i]);
    gaps.push({
      fromBuildOrdinal: i - 1,
      toBuildOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      dropsBetween: countKind(between, "drop"),
      chorusesBetween: countKind(between, "chorus"),
      versesBetween: countKind(between, "verse"),
      breakdownsBetween: countKind(between, "breakdown"),
      preChorusesBetween: countKind(between, "pre-chorus"),
      playedBarsBetween: playedLengthOf(between, (s) => s.bars),
      playedBeatsBetween: playedLengthOf(between, (s) => s.beats),
      playedSecondsBetween: playedLengthOf(
        between, (s) => s.durationSeconds,
      ),
    });
  }
  const zoneCounts: Record<BuildZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const build of builds) {
    if (build.zone !== null) zoneCounts[build.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isBuild) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (closingRunLength < n && sections[n - 1 - closingRunLength].isBuild) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedBuilds = sections
    .filter((s) => s.isBuild)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = buildAts[0];
  const lastAt = buildAts[buildAts.length - 1];
  return {
    builds,
    firstBuildSectionIndex:
      firstAt === undefined ? null : sections[firstAt].index,
    lastBuildSectionIndex:
      lastAt === undefined ? null : sections[lastAt].index,
    firstPositionShare: builds[0]?.positionShare ?? null,
    lastPositionShare: builds[builds.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gapCounts.filter((count) => count === 0).length,
    longestRunLength: builds.reduce(
      (longest, build) => Math.max(longest, build.runLength), 0,
    ),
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
        : sections.slice(lastAt + 1).reduce((sum, s) => sum + s.repeatCount, 0),
    meanGapSections: mean(gapCounts),
    medianGapSections: median(gapCounts),
    minGapSections: gapCounts.length === 0 ? null : Math.min(...gapCounts),
    maxGapSections: gapCounts.length === 0 ? null : Math.max(...gapCounts),
    gapsEvenlySpaced:
      gapCounts.length === 0
        ? null
        : gapCounts.every((count) => count === gapCounts[0]),
    buildShareOfSections: ratio(builds.length, n),
    playedBuildShare: ratio(playedBuilds, playedTotal),
    beforeDropCount: builds.filter((b) => b.nextIsDrop).length,
    beforeChorusCount: builds.filter((b) => b.nextIsChorus).length,
    withoutLaterDropCount: builds.filter(
      (b) => b.nearestDropAfter === null,
    ).length,
    withoutLaterChorusCount: builds.filter(
      (b) => b.nearestChorusAfter === null,
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Stated lengths: written and played                                  */
/* ------------------------------------------------------------------ */

export type BuildMeasureUnit = "bars" | "beats" | "seconds" | "lines" | "words";

export interface BuildMeasure {
  unit: BuildMeasureUnit;
  /** Sections stating this measure / builds stating it. */
  statedSections: number;
  statedBuilds: number;
  /** True when every written section states this measure. */
  complete: boolean;
  /** True when every written build states this measure. */
  buildComplete: boolean;
  /** Written total; null unless complete. */
  total: number | null;
  /** Written build total; null unless buildComplete. */
  buildTotal: number | null;
  /** Played total, repeats expanded; null unless complete. */
  playedTotal: number | null;
  /** Played build total; null unless buildComplete. */
  playedBuildTotal: number | null;
  /** Sum over sections stating the measure, labeled as known. */
  knownTotal: number;
  knownBuildTotal: number;
  knownPlayedTotal: number;
  knownPlayedBuildTotal: number;
  /** Build share of the written / played / known totals. */
  buildShareOfTotal: number | null;
  playedBuildShareOfTotal: number | null;
  buildShareOfKnown: number | null;
  /** Stated build values in sequence order, written once each. */
  buildValues: number[];
  meanBuild: number | null;
  medianBuild: number | null;
  minBuild: number | null;
  maxBuild: number | null;
  meanNonBuild: number | null;
  /** Mean build over the mean of the named kind, where stated. */
  buildVsMeanDrop: number | null;
  buildVsMeanChorus: number | null;
  buildVsMeanPreChorus: number | null;
  buildVsMeanVerse: number | null;
  buildVsMeanBreakdown: number | null;
}

export interface BuildSeconds {
  buildOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface BuildBarLengthUse {
  bars: number;
  count: number;
}

export interface BuildLengthReading {
  measures: Record<BuildMeasureUnit, BuildMeasure>;
  /** Builds stating exactly 2 / 4 / 8 / 16 bars, as written. */
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  sixteenBarCount: number;
  /** Stated build bar lengths and how often each is written. */
  barLengthUses: BuildBarLengthUse[];
  /**
   * Seconds per build where a route is stated: a stated
   * duration first, then stated beats at a stated tempo, then
   * stated bars at a stated tempo with a stated beats-per-bar.
   * Derived values are labeled by source; builds with no route
   * are absent, never given a default.
   */
  buildSeconds: BuildSeconds[];
  /** Played bars before the first build; null if unstated anywhere. */
  playedBarsBeforeFirstBuild: number | null;
  /**
   * Played bars of the first build through the section after
   * it; null where either side is unstated or nothing follows.
   */
  playedBarsFirstBuildThroughNext: number | null;
}

const MEASURE_PICKS: Record<
  BuildMeasureUnit,
  (section: BuildSection) => number | null
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

function measureOf(
  sections: readonly BuildSection[],
  unit: BuildMeasureUnit,
): BuildMeasure {
  const pick = MEASURE_PICKS[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const builds = sections.filter((s) => s.isBuild);
  const statedBuilds = builds.filter((s) => pick(s) !== null);
  const complete = sections.length > 0 && stated.length === sections.length;
  const buildComplete =
    builds.length > 0 && statedBuilds.length === builds.length;
  const sum = (
    list: readonly BuildSection[],
    played: boolean,
  ): number =>
    round4(
      list.reduce(
        (total, s) => total + (pick(s) ?? 0) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const knownTotal = sum(stated, false);
  const knownBuildTotal = sum(statedBuilds, false);
  const knownPlayedTotal = sum(stated, true);
  const knownPlayedBuildTotal = sum(statedBuilds, true);
  const buildValues = statedBuilds.map((s) => pick(s) as number);
  const meanBuild = mean(buildValues);
  const meanOfKind = (kind: SectionKindName): number | null =>
    mean(
      sections
        .filter((s) => s.kind === kind && pick(s) !== null)
        .map((s) => pick(s) as number),
    );
  const vsKind = (kind: SectionKindName): number | null => {
    const other = meanOfKind(kind);
    return meanBuild === null || other === null || other === 0
      ? null
      : round4(meanBuild / other);
  };
  return {
    unit,
    statedSections: stated.length,
    statedBuilds: statedBuilds.length,
    complete,
    buildComplete,
    total: complete ? knownTotal : null,
    buildTotal: buildComplete ? knownBuildTotal : null,
    playedTotal: complete ? knownPlayedTotal : null,
    playedBuildTotal: buildComplete ? knownPlayedBuildTotal : null,
    knownTotal,
    knownBuildTotal,
    knownPlayedTotal,
    knownPlayedBuildTotal,
    buildShareOfTotal:
      complete && buildComplete ? ratio(knownBuildTotal, knownTotal) : null,
    playedBuildShareOfTotal:
      complete && buildComplete
        ? ratio(knownPlayedBuildTotal, knownPlayedTotal)
        : null,
    buildShareOfKnown: ratio(knownBuildTotal, knownTotal),
    buildValues,
    meanBuild,
    medianBuild: median(buildValues),
    minBuild: buildValues.length === 0 ? null : Math.min(...buildValues),
    maxBuild: buildValues.length === 0 ? null : Math.max(...buildValues),
    meanNonBuild: mean(
      sections
        .filter((s) => !s.isBuild && pick(s) !== null)
        .map((s) => pick(s) as number),
    ),
    buildVsMeanDrop: vsKind("drop"),
    buildVsMeanChorus: vsKind("chorus"),
    buildVsMeanPreChorus: vsKind("pre-chorus"),
    buildVsMeanVerse: vsKind("verse"),
    buildVsMeanBreakdown: vsKind("breakdown"),
  };
}

function buildLength(
  sections: readonly BuildSection[],
  placement: BuildPlacementReading,
  resolved: ResolvedOptions,
): BuildLengthReading {
  const measures = {
    bars: measureOf(sections, "bars"),
    beats: measureOf(sections, "beats"),
    seconds: measureOf(sections, "seconds"),
    lines: measureOf(sections, "lines"),
    words: measureOf(sections, "words"),
  };
  const barValues = measures.bars.buildValues;
  const uses = new Map<number, number>();
  for (const value of barValues) uses.set(value, (uses.get(value) ?? 0) + 1);
  const buildSeconds: BuildSeconds[] = [];
  sections
    .filter((s) => s.isBuild)
    .forEach((section, buildOrdinal) => {
      const bpm = section.bpm ?? resolved.bpm;
      if (section.durationSeconds !== null) {
        buildSeconds.push({
          buildOrdinal,
          sectionIndex: section.index,
          seconds: section.durationSeconds,
          source: "stated",
        });
      } else if (section.beats !== null && bpm !== null) {
        buildSeconds.push({
          buildOrdinal,
          sectionIndex: section.index,
          seconds: round4((section.beats / bpm) * 60),
          source: "beats-at-stated-tempo",
        });
      } else if (
        section.bars !== null && bpm !== null && resolved.beatsPerBar !== null
      ) {
        buildSeconds.push({
          buildOrdinal,
          sectionIndex: section.index,
          seconds: round4(
            ((section.bars * resolved.beatsPerBar) / bpm) * 60,
          ),
          source: "bars-at-stated-tempo",
        });
      }
    });
  return {
    measures,
    twoBarCount: barValues.filter((v) => v === 2).length,
    fourBarCount: barValues.filter((v) => v === 4).length,
    eightBarCount: barValues.filter((v) => v === 8).length,
    sixteenBarCount: barValues.filter((v) => v === 16).length,
    barLengthUses: [...uses.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([bars, count]) => ({ bars, count })),
    buildSeconds,
    playedBarsBeforeFirstBuild:
      placement.builds[0]?.playedBarsBefore ?? null,
    playedBarsFirstBuildThroughNext:
      placement.builds[0]?.playedBarsThroughNext ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface BuildWordUse {
  word: string;
  count: number;
}

export interface BuildPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface BuildWordingDetail {
  buildOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Words read (capped) and non-blank lines, as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  openingLine: string | null;
  closingLine: string | null;
  distinctWords: number;
  /**
   * Distinct words of this build also stated outside builds;
   * null where no non-build wording is stated at all.
   */
  echoedDistinctWords: number | null;
  /** Distinct words shared with drop / chorus wording; null
   *  where that kind states no wording. */
  dropSharedDistinctWords: number | null;
  chorusSharedDistinctWords: number | null;
  /** Distinct words shared with the next section's wording;
   *  null where either side states none. */
  nextSharedDistinctWords: number | null;
  /** Earlier builds stating this exact wording, as written. */
  exactEchoCount: number;
}

export interface BuildTitleReading {
  title: string | null;
  titleWords: string[];
  /** Distinct title words appearing in build wording; null
   *  where no title was stated. */
  titleWordsInBuilds: number | null;
  titleWordShareInBuilds: number | null;
  /** Whole normalized title phrase inside a build; null where
   *  no title was stated. */
  titlePhraseInBuild: boolean | null;
  buildsWithTitlePhrase: number | null;
}

export interface BuildWordingReading {
  buildsWithWording: number;
  buildsWithoutStatedWording: number;
  totalBuildWords: number;
  distinctBuildWords: number;
  /**
   * Distinct build words also stated in non-build wording, and
   * those stated only in builds. Both null where no non-build
   * wording is stated: echo is then unstated, not zero.
   */
  echoedWordCount: number | null;
  buildOnlyWordCount: number | null;
  echoedWords: string[];
  buildOnlyWords: string[];
  echoedWordShare: number | null;
  /** Share of build word tokens whose word echoes elsewhere. */
  echoedTokenShare: number | null;
  /** Distinct build words shared with drop / chorus / pre-chorus
   *  wording; null where that kind states no wording. */
  dropSharedWordCount: number | null;
  chorusSharedWordCount: number | null;
  preChorusSharedWordCount: number | null;
  repeatedWordCount: number;
  mostRepeatedWord: BuildWordUse | null;
  wordUses: BuildWordUse[];
  repeatedPhrases: BuildPhraseUse[];
  repeatedPhraseCount: number;
  searchedPhraseLengths: number[];
  phrasesTruncated: boolean;
  perBuild: BuildWordingDetail[];
  title: BuildTitleReading;
}

function wordSetOf(sections: readonly BuildSection[]): Set<string> {
  const words = new Set<string>();
  for (const section of sections) {
    for (const word of section.words) words.add(word);
  }
  return words;
}

function sharedCount(
  own: ReadonlySet<string>,
  other: ReadonlySet<string>,
): number {
  let count = 0;
  for (const word of own) if (other.has(word)) count += 1;
  return count;
}

function phraseInWords(
  phrase: readonly string[],
  words: readonly string[],
): boolean {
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
  sections: readonly BuildSection[],
  resolved: ResolvedOptions,
  assumptions: string[],
): BuildWordingReading {
  const builds = sections.filter((s) => s.isBuild);
  const nonBuilds = sections.filter((s) => !s.isBuild);
  const buildWords = wordSetOf(builds);
  const nonBuildWords = wordSetOf(nonBuilds);
  const hasNonBuildWording = nonBuilds.some((s) => s.words.length > 0);
  if (builds.some((s) => s.words.length > 0) && !hasNonBuildWording) {
    assumptions.push(
      "No non-build section states wording, so whether build words " +
        "echo elsewhere is unstated rather than zero.",
    );
  }
  const echoed = hasNonBuildWording
    ? [...buildWords].filter((word) => nonBuildWords.has(word)).sort()
    : null;
  const buildOnly = hasNonBuildWording
    ? [...buildWords].filter((word) => !nonBuildWords.has(word)).sort()
    : null;
  const totalBuildWords = builds.reduce((sum, s) => sum + s.words.length, 0);
  const echoedTokens = echoed === null
    ? null
    : builds.reduce(
        (sum, s) =>
          sum + s.words.filter((word) => nonBuildWords.has(word)).length,
        0,
      );
  const sharedWithKind = (kind: SectionKindName): number | null => {
    const ofKind = sections.filter((s) => s.kind === kind);
    if (!ofKind.some((s) => s.words.length > 0)) return null;
    return sharedCount(buildWords, wordSetOf(ofKind));
  };
  const counts = new Map<string, number>();
  for (const section of builds) {
    for (const word of section.words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const wordUses = [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  // Repeated phrases inside build wording, under a word budget.
  const phraseCounts = new Map<string, BuildPhraseUse>();
  let phraseWordsRead = 0;
  let phrasesTruncated = false;
  for (const section of builds) {
    for (const length of resolved.phraseWordLengths) {
      for (let i = 0; i + length <= section.words.length; i++) {
        if (phraseWordsRead >= MAX_BUILD_PHRASE_WORDS_READ) {
          phrasesTruncated = true;
          break;
        }
        phraseWordsRead += length;
        const phrase = section.words.slice(i, i + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use === undefined) {
          phraseCounts.set(phrase, { phrase, words: length, count: 1 });
        } else {
          use.count += 1;
        }
      }
      if (phrasesTruncated) break;
    }
    if (phrasesTruncated) break;
  }
  if (phrasesTruncated) {
    assumptions.push(
      "Repeated phrases were counted over the build words read " +
        "within the phrase word budget; later build wording was " +
        "counted in word totals but not phrase-searched.",
    );
  }
  const repeated = [...phraseCounts.values()]
    .filter((use) => use.count >= 2)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.words - a.words ||
        a.phrase.localeCompare(b.phrase),
    );
  const dropWords = wordSetOf(sections.filter((s) => s.kind === "drop"));
  const chorusWords = wordSetOf(sections.filter((s) => s.kind === "chorus"));
  const hasDropWording = sections.some(
    (s) => s.kind === "drop" && s.words.length > 0,
  );
  const hasChorusWording = sections.some(
    (s) => s.kind === "chorus" && s.words.length > 0,
  );
  const perBuild: BuildWordingDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const own = new Set(section.words);
    const next = sections[at + 1];
    perBuild.push({
      buildOrdinal: perBuild.length,
      sectionIndex: section.index,
      label: section.label,
      words: section.words.length,
      lines: section.lines.length,
      wordsPerLine:
        section.lines.length === 0
          ? null
          : round4(section.words.length / section.lines.length),
      openingLine: section.lines[0] ?? null,
      closingLine: section.lines[section.lines.length - 1] ?? null,
      distinctWords: own.size,
      echoedDistinctWords: hasNonBuildWording
        ? sharedCount(own, nonBuildWords)
        : null,
      dropSharedDistinctWords: hasDropWording
        ? sharedCount(own, dropWords)
        : null,
      chorusSharedDistinctWords: hasChorusWording
        ? sharedCount(own, chorusWords)
        : null,
      nextSharedDistinctWords:
        next === undefined || next.words.length === 0 ||
        section.words.length === 0
          ? null
          : sharedCount(own, new Set(next.words)),
      exactEchoCount:
        section.text === ""
          ? 0
          : builds
              .slice(0, perBuild.length)
              .filter((earlier) => earlier.text === section.text).length,
    });
  });
  const titleWords =
    resolved.title === null ? [] : normalizeBuildWords(resolved.title);
  const titleDistinct = new Set(titleWords);
  const buildsWithPhrase =
    resolved.title === null
      ? null
      : builds.filter((s) => phraseInWords(titleWords, s.words)).length;
  return {
    buildsWithWording: builds.filter((s) => s.words.length > 0).length,
    buildsWithoutStatedWording: builds.filter((s) => s.words.length === 0)
      .length,
    totalBuildWords,
    distinctBuildWords: buildWords.size,
    echoedWordCount: echoed === null ? null : echoed.length,
    buildOnlyWordCount: buildOnly === null ? null : buildOnly.length,
    echoedWords: (echoed ?? []).slice(0, MAX_BUILD_WORDS_LISTED),
    buildOnlyWords: (buildOnly ?? []).slice(0, MAX_BUILD_WORDS_LISTED),
    echoedWordShare:
      echoed === null ? null : ratio(echoed.length, buildWords.size),
    echoedTokenShare:
      echoedTokens === null ? null : ratio(echoedTokens, totalBuildWords),
    dropSharedWordCount: sharedWithKind("drop"),
    chorusSharedWordCount: sharedWithKind("chorus"),
    preChorusSharedWordCount: sharedWithKind("pre-chorus"),
    repeatedWordCount: wordUses.filter((use) => use.count >= 2).length,
    mostRepeatedWord: wordUses[0] ?? null,
    wordUses: wordUses.slice(0, MAX_BUILD_WORDS_LISTED),
    repeatedPhrases: repeated.slice(0, MAX_BUILD_PHRASES_LISTED),
    repeatedPhraseCount: repeated.length,
    searchedPhraseLengths: resolved.phraseWordLengths,
    phrasesTruncated,
    perBuild,
    title: {
      title: resolved.title,
      titleWords,
      titleWordsInBuilds:
        resolved.title === null
          ? null
          : sharedCount(titleDistinct, buildWords),
      titleWordShareInBuilds:
        resolved.title === null
          ? null
          : ratio(sharedCount(titleDistinct, buildWords), titleDistinct.size),
      titlePhraseInBuild:
        buildsWithPhrase === null ? null : buildsWithPhrase > 0,
      buildsWithTitlePhrase: buildsWithPhrase,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Harmony                                                             */
/* ------------------------------------------------------------------ */

export interface BuildKeyDetail {
  buildOrdinal: number;
  sectionIndex: number;
  /** Key text verbatim as written, else null. */
  stated: string | null;
  parsed: ParsedBuildKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  relationToFirstBuild: KeyRelation;
  /** Semitones from the first build's tonic, 0–11, where stated. */
  tonicShiftFromFirstBuild: number | null;
}

export interface BuildChordUse {
  symbol: string;
  count: number;
}

export type BuildChordSequenceRelation =
  | "exact"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

export function buildChordSequenceRelationOf(
  first: BuildSection,
  second: BuildSection,
): BuildChordSequenceRelation {
  if (first.chords.length === 0 || second.chords.length === 0) {
    return "unstated";
  }
  if (
    first.chords.length === second.chords.length &&
    first.chords.every((chord, i) => chord === second.chords[i])
  ) {
    return "exact";
  }
  if (
    first.chordIdentities.length === second.chordIdentities.length &&
    first.chordIdentities.every(
      (identity, i) => identity === second.chordIdentities[i],
    )
  ) {
    return "same-identities";
  }
  const secondIdentities = new Set(second.chordIdentities);
  return first.chordIdentities.some((identity) =>
    secondIdentities.has(identity),
  )
    ? "shared-chords"
    : "no-shared-chords";
}

export interface BuildChordDetail {
  buildOrdinal: number;
  sectionIndex: number;
  chords: string[];
  /** Distinct symbols also stated outside builds, as written. */
  sharedSymbols: string[];
  /** Distinct symbols stated only in builds, as written. */
  buildOnlySymbols: string[];
  sequenceRelationToPrevious: BuildChordSequenceRelation;
  sequenceRelationToNext: BuildChordSequenceRelation;
  sequenceRelationToFirstBuild: BuildChordSequenceRelation;
}

export interface BuildHarmonyReading {
  buildsStatingKey: number;
  buildsStatingChords: number;
  perBuildKey: BuildKeyDetail[];
  /** Returns whose stated tonic differs from the first build's. */
  returnsDifferentTonicFromFirst: number;
  distinctBuildChords: number;
  chordUses: BuildChordUse[];
  perBuildChords: BuildChordDetail[];
}

function tonicShift(
  from: ParsedBuildKey | null,
  to: ParsedBuildKey | null,
): number | null {
  if (from === null || to === null) return null;
  return (to.tonicPitchClass - from.tonicPitchClass + 12) % 12;
}

function buildHarmony(
  sections: readonly BuildSection[],
): BuildHarmonyReading {
  const builds = sections.filter((s) => s.isBuild);
  const first = builds[0];
  const perBuildKey: BuildKeyDetail[] = [];
  const perBuildChords: BuildChordDetail[] = [];
  const nonBuildIdentities = new Set(
    sections.filter((s) => !s.isBuild).flatMap((s) => s.chordIdentities),
  );
  const buildIdentities = new Set(builds.flatMap((s) => s.chordIdentities));
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    perBuildKey.push({
      buildOrdinal: perBuildKey.length,
      sectionIndex: section.index,
      stated: section.key,
      parsed: section.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null, section.parsedKey,
      ),
      relationToNext: keyRelationOf(
        section.parsedKey, next?.parsedKey ?? null,
      ),
      relationToFirstBuild:
        first === undefined
          ? "unstated"
          : keyRelationOf(first.parsedKey, section.parsedKey),
      tonicShiftFromFirstBuild: tonicShift(
        first?.parsedKey ?? null, section.parsedKey,
      ),
    });
    const distinctSymbols = [...new Set(section.chords)];
    perBuildChords.push({
      buildOrdinal: perBuildChords.length,
      sectionIndex: section.index,
      chords: section.chords,
      sharedSymbols: distinctSymbols.filter((symbol) =>
        nonBuildIdentities.has(chordIdentityOf(symbol)),
      ),
      buildOnlySymbols: distinctSymbols.filter(
        (symbol) => !nonBuildIdentities.has(chordIdentityOf(symbol)),
      ),
      sequenceRelationToPrevious:
        previous === undefined
          ? "unstated"
          : buildChordSequenceRelationOf(previous, section),
      sequenceRelationToNext:
        next === undefined
          ? "unstated"
          : buildChordSequenceRelationOf(section, next),
      sequenceRelationToFirstBuild:
        first === undefined
          ? "unstated"
          : buildChordSequenceRelationOf(first, section),
    });
  });
  const chordCounts = new Map<string, number>();
  for (const section of builds) {
    for (const chord of section.chords) {
      chordCounts.set(chord, (chordCounts.get(chord) ?? 0) + 1);
    }
  }
  return {
    buildsStatingKey: builds.filter((s) => s.key !== null).length,
    buildsStatingChords: builds.filter((s) => s.chords.length > 0).length,
    perBuildKey,
    returnsDifferentTonicFromFirst: perBuildKey
      .slice(1)
      .filter((detail) => detail.relationToFirstBuild === "different-tonic")
      .length,
    distinctBuildChords: buildIdentities.size,
    chordUses: [...chordCounts.entries()]
      .map(([symbol, count]) => ({ symbol, count }))
      .sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol))
      .slice(0, MAX_BUILD_CHORDS_LISTED),
    perBuildChords,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: intensity, layers, voice, role, instruments, cues         */
/* ------------------------------------------------------------------ */

export type BuildContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): BuildContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface BuildNumericDetail {
  buildOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** This build minus the previous section, where both stated. */
  deltaFromPrevious: number | null;
  directionFromPrevious: BuildContrastDirection;
  /** Next section minus this build, where both stated. */
  deltaToNext: number | null;
  directionToNext: BuildContrastDirection;
}

export interface BuildNumericContrast {
  statedBuilds: number;
  buildMean: number | null;
  nonBuildMean: number | null;
  dropMean: number | null;
  chorusMean: number | null;
  preChorusMean: number | null;
  perBuild: BuildNumericDetail[];
}

function numericContrast(
  sections: readonly BuildSection[],
  pick: (section: BuildSection) => number | null,
): BuildNumericContrast {
  const meanWhere = (
    matches: (section: BuildSection) => boolean,
  ): number | null =>
    mean(
      sections
        .filter((s) => matches(s) && pick(s) !== null)
        .map((s) => pick(s) as number),
    );
  const perBuild: BuildNumericDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const value = pick(section);
    const previous = sections[at - 1];
    const next = sections[at + 1];
    const previousValue = previous === undefined ? null : pick(previous);
    const nextValue = next === undefined ? null : pick(next);
    const deltaFromPrevious =
      value === null || previousValue === null
        ? null
        : round4(value - previousValue);
    const deltaToNext =
      value === null || nextValue === null
        ? null
        : round4(nextValue - value);
    perBuild.push({
      buildOrdinal: perBuild.length,
      sectionIndex: section.index,
      value,
      deltaFromPrevious,
      directionFromPrevious: directionOf(deltaFromPrevious),
      deltaToNext,
      directionToNext: directionOf(deltaToNext),
    });
  });
  return {
    statedBuilds: sections.filter((s) => s.isBuild && pick(s) !== null)
      .length,
    buildMean: meanWhere((s) => s.isBuild),
    nonBuildMean: meanWhere((s) => !s.isBuild),
    dropMean: meanWhere((s) => s.kind === "drop"),
    chorusMean: meanWhere((s) => s.kind === "chorus"),
    preChorusMean: meanWhere((s) => s.kind === "pre-chorus"),
    perBuild,
  };
}

export type BuildAttributionRelation = "same" | "different" | "unstated";

export interface BuildAttributionDetail {
  buildOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: BuildAttributionRelation;
  relationToNext: BuildAttributionRelation;
  relationToFirstBuild: BuildAttributionRelation;
}

export interface BuildAttributionContrast {
  statedBuilds: number;
  distinctBuildValues: string[];
  /** Builds whose stated value appears in no non-build section. */
  buildsWithBuildOnlyValue: number;
  perBuild: BuildAttributionDetail[];
}

function attributionContrast(
  sections: readonly BuildSection[],
  pick: (section: BuildSection) => string | null,
  pickKey: (section: BuildSection) => string | null,
): BuildAttributionContrast {
  const builds = sections.filter((s) => s.isBuild);
  const firstKey = builds[0] === undefined ? null : pickKey(builds[0]);
  const nonBuildKeys = new Set(
    sections
      .filter((s) => !s.isBuild)
      .map(pickKey)
      .filter((key): key is string => key !== null),
  );
  const relation = (
    ownKey: string | null,
    otherKey: string | null,
  ): BuildAttributionRelation =>
    ownKey === null || otherKey === null
      ? "unstated"
      : ownKey === otherKey
        ? "same"
        : "different";
  const perBuild: BuildAttributionDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    perBuild.push({
      buildOrdinal: perBuild.length,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: relation(
        pickKey(section),
        previous === undefined ? null : pickKey(previous),
      ),
      relationToNext: relation(
        pickKey(section),
        next === undefined ? null : pickKey(next),
      ),
      relationToFirstBuild: relation(pickKey(section), firstKey),
    });
  });
  return {
    statedBuilds: builds.filter((s) => pick(s) !== null).length,
    distinctBuildValues: [
      ...new Set(
        builds.map(pick).filter((v): v is string => v !== null),
      ),
    ],
    buildsWithBuildOnlyValue: builds.filter((s) => {
      const key = pickKey(s);
      return key !== null && !nonBuildKeys.has(key);
    }).length,
    perBuild,
  };
}

export interface BuildNameUse {
  name: string;
  count: number;
}

export interface BuildNameDetail {
  buildOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names stated here but not in the previous section; empty
   *  where the previous section states none to compare. */
  enteringFromPrevious: string[];
  /** Names in the previous section not stated here. */
  leavingFromPrevious: string[];
  /** Names the next section states that this build does not. */
  enteringAtNext: string[];
  /** Names stated here that the next section does not state. */
  leavingAtNext: string[];
}

export interface BuildNameContrast {
  distinctBuildNames: number;
  nameUses: BuildNameUse[];
  perBuild: BuildNameDetail[];
}

function nameContrast(
  sections: readonly BuildSection[],
  pickNames: (section: BuildSection) => string[],
  pickKeys: (section: BuildSection) => string[],
): BuildNameContrast {
  const builds = sections.filter((s) => s.isBuild);
  const counts = new Map<string, BuildNameUse>();
  for (const section of builds) {
    pickNames(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      const use = counts.get(key);
      if (use === undefined) counts.set(key, { name, count: 1 });
      else use.count += 1;
    });
  }
  const perBuild: BuildNameDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const ownKeys = new Set(pickKeys(section));
    const previous = sections[at - 1];
    const next = sections[at + 1];
    const previousKeys = new Set(
      previous === undefined ? [] : pickKeys(previous),
    );
    const nextKeys = new Set(next === undefined ? [] : pickKeys(next));
    perBuild.push({
      buildOrdinal: perBuild.length,
      sectionIndex: section.index,
      names: pickNames(section),
      enteringFromPrevious:
        previous === undefined || previousKeys.size === 0
          ? []
          : pickNames(section).filter(
              (name) => !previousKeys.has(identityKey(name)),
            ),
      leavingFromPrevious:
        previous === undefined
          ? []
          : pickNames(previous).filter(
              (name) => !ownKeys.has(identityKey(name)),
            ),
      enteringAtNext:
        next === undefined || ownKeys.size === 0
          ? []
          : pickNames(next).filter(
              (name) => !ownKeys.has(identityKey(name)),
            ),
      leavingAtNext:
        next === undefined
          ? []
          : pickNames(section).filter(
              (name) => !nextKeys.has(identityKey(name)),
            ),
    });
  });
  return {
    distinctBuildNames: counts.size,
    nameUses: [...counts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, MAX_BUILD_NAMES_LISTED),
    perBuild,
  };
}

export interface BuildContrastReading {
  intensity: BuildNumericContrast;
  layers: BuildNumericContrast;
  voice: BuildAttributionContrast;
  role: BuildAttributionContrast;
  instruments: BuildNameContrast;
  cues: BuildNameContrast;
}

function buildContrast(
  sections: readonly BuildSection[],
): BuildContrastReading {
  return {
    intensity: numericContrast(sections, (s) => s.intensity),
    layers: numericContrast(sections, (s) => s.layerCount),
    voice: attributionContrast(
      sections, (s) => s.voice, (s) => s.voiceKey,
    ),
    role: attributionContrast(sections, (s) => s.role, (s) => s.roleKey),
    instruments: nameContrast(
      sections, (s) => s.instruments, (s) => s.instrumentKeys,
    ),
    cues: nameContrast(sections, (s) => s.cues, (s) => s.cueKeys),
  };
}

/* ------------------------------------------------------------------ */
/* Returns                                                             */
/* ------------------------------------------------------------------ */

export type BuildWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface BuildReturnComparison {
  wordingRelation: BuildWordingRelation;
  sharedDistinctWords: number | null;
  addedDistinctWords: string[];
  droppedDistinctWords: string[];
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  barsDifference: number | null;
  beatsDifference: number | null;
  secondsDifference: number | null;
  repeatCountDifference: number;
  keyRelation: KeyRelation;
  tonicShiftFromReference: number | null;
  chordSequenceRelation: BuildChordSequenceRelation;
  sharedChordCount: number | null;
  newChordCount: number | null;
  voiceRelation: BuildAttributionRelation;
  roleRelation: BuildAttributionRelation;
  intensityDifference: number | null;
  layersDifference: number | null;
}

export interface BuildReturn {
  buildOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Against the first stated build; null for the first itself. */
  vsFirst: BuildReturnComparison | null;
  /** Against the build before it; null for the first itself. */
  vsPrevious: BuildReturnComparison | null;
}

export interface BuildReturnsReading {
  returns: BuildReturn[];
  /** Returns stating wording, by relation to the first build. */
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  /** Null where no return states wording to compare. */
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

function difference(
  reference: number | null,
  own: number | null,
): number | null {
  return reference === null || own === null ? null : round4(own - reference);
}

function compareReturn(
  reference: BuildSection,
  own: BuildSection,
): BuildReturnComparison {
  const bothWording = reference.words.length > 0 && own.words.length > 0;
  const referenceWords = new Set(reference.words);
  const ownWords = new Set(own.words);
  const shared = bothWording
    ? sharedCount(ownWords, referenceWords)
    : null;
  const wordingRelation: BuildWordingRelation = !bothWording
    ? "unstated"
    : reference.text === own.text
      ? "exact"
      : reference.words.join(" ") === own.words.join(" ")
        ? "normalized-equal"
        : (shared ?? 0) > 0
          ? "shared-words"
          : "no-shared-words";
  const referenceChords = new Set(reference.chordIdentities);
  const ownChords = new Set(own.chordIdentities);
  const bothChords = reference.chords.length > 0 && own.chords.length > 0;
  const attribution = (
    referenceKey: string | null,
    ownKey: string | null,
  ): BuildAttributionRelation =>
    referenceKey === null || ownKey === null
      ? "unstated"
      : referenceKey === ownKey
        ? "same"
        : "different";
  return {
    wordingRelation,
    sharedDistinctWords: shared,
    addedDistinctWords: bothWording
      ? [...ownWords].filter((w) => !referenceWords.has(w)).sort()
      : [],
    droppedDistinctWords: bothWording
      ? [...referenceWords].filter((w) => !ownWords.has(w)).sort()
      : [],
    wordEditDistance: bothWording
      ? wordEditDistance(reference.words, own.words)
      : null,
    commonOpeningWords: bothWording
      ? commonOpeningWords(reference.words, own.words)
      : null,
    commonClosingWords: bothWording
      ? commonClosingWords(reference.words, own.words)
      : null,
    barsDifference: difference(reference.bars, own.bars),
    beatsDifference: difference(reference.beats, own.beats),
    secondsDifference: difference(
      reference.durationSeconds, own.durationSeconds,
    ),
    repeatCountDifference: own.repeatCount - reference.repeatCount,
    keyRelation: keyRelationOf(reference.parsedKey, own.parsedKey),
    tonicShiftFromReference: tonicShift(reference.parsedKey, own.parsedKey),
    chordSequenceRelation: buildChordSequenceRelationOf(reference, own),
    sharedChordCount: bothChords
      ? sharedCount(ownChords, referenceChords)
      : null,
    newChordCount: bothChords
      ? [...ownChords].filter((c) => !referenceChords.has(c)).length
      : null,
    voiceRelation: attribution(reference.voiceKey, own.voiceKey),
    roleRelation: attribution(reference.roleKey, own.roleKey),
    intensityDifference: difference(reference.intensity, own.intensity),
    layersDifference: difference(reference.layerCount, own.layerCount),
  };
}

function buildReturns(
  sections: readonly BuildSection[],
): BuildReturnsReading {
  const builds = sections.filter((s) => s.isBuild);
  const first = builds[0];
  const returns: BuildReturn[] = builds.map((section, buildOrdinal) => ({
    buildOrdinal,
    sectionIndex: section.index,
    label: section.label,
    vsFirst:
      buildOrdinal === 0 || first === undefined
        ? null
        : compareReturn(first, section),
    vsPrevious:
      buildOrdinal === 0
        ? null
        : compareReturn(builds[buildOrdinal - 1], section),
  }));
  const compared = returns
    .map((entry) => entry.vsFirst)
    .filter((entry): entry is BuildReturnComparison => entry !== null);
  const stated = compared.filter(
    (entry) => entry.wordingRelation !== "unstated",
  );
  const withWording = builds.filter((s) => s.words.length > 0);
  return {
    returns,
    exactReturns: stated.filter((e) => e.wordingRelation === "exact")
      .length,
    normalizedEqualReturns: stated.filter(
      (e) => e.wordingRelation === "normalized-equal",
    ).length,
    variedReturns: stated.filter(
      (e) =>
        e.wordingRelation === "shared-words" ||
        e.wordingRelation === "no-shared-words",
    ).length,
    allReturnsExact:
      stated.length === 0
        ? null
        : stated.every((e) => e.wordingRelation === "exact"),
    allReturnsNormalizedEqual:
      stated.length === 0
        ? null
        : stated.every(
            (e) =>
              e.wordingRelation === "exact" ||
              e.wordingRelation === "normalized-equal",
          ),
    distinctExactTexts: new Set(withWording.map((s) => s.text)).size,
    distinctNormalizedTexts: new Set(
      withWording.map((s) => s.words.join(" ")),
    ).size,
    sameBarsAsFirstCount: compared.filter((e) => e.barsDifference === 0)
      .length,
    longerThanFirstCount: compared.filter(
      (e) => e.barsDifference !== null && e.barsDifference > 0,
    ).length,
    shorterThanFirstCount: compared.filter(
      (e) => e.barsDifference !== null && e.barsDifference < 0,
    ).length,
    keyChangeReturns: compared.filter(
      (e) => e.keyRelation === "different-tonic",
    ).length,
    voiceChangeReturns: compared.filter(
      (e) => e.voiceRelation === "different",
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors and earlier material                                      */
/* ------------------------------------------------------------------ */

export interface BuildNeighborKindUse {
  kind: SectionKindName;
  count: number;
}

export interface BuildNeighborReading {
  buildsBeforeDrop: number;
  buildsBeforeChorus: number;
  buildsBeforeBreakdown: number;
  buildsBeforeVerse: number;
  buildsBeforeOutro: number;
  buildsBeforePreChorus: number;
  buildsAfterVerse: number;
  buildsAfterChorus: number;
  buildsAfterDrop: number;
  buildsAfterBreakdown: number;
  buildsAfterPreChorus: number;
  verseBuildDropArrivals: number;
  verseBuildChorusArrivals: number;
  bridgeBuildDropArrivals: number;
  /** Drops / choruses with a build immediately before them. */
  dropsPrecededByBuild: number;
  chorusesPrecededByBuild: number;
  preChorusesPrecededByBuild: number;
  previousKindUses: BuildNeighborKindUse[];
  nextKindUses: BuildNeighborKindUse[];
}

function neighborKindUses(
  sections: readonly BuildSection[],
  offset: -1 | 1,
): BuildNeighborKindUse[] {
  const uses: BuildNeighborKindUse[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const neighbor = sections[at + offset];
    if (neighbor === undefined) return;
    const use = uses.find((entry) => entry.kind === neighbor.kind);
    if (use === undefined) uses.push({ kind: neighbor.kind, count: 1 });
    else use.count += 1;
  });
  return uses;
}

function buildNeighbors(
  sections: readonly BuildSection[],
  placement: BuildPlacementReading,
): BuildNeighborReading {
  const precededByBuild = (kind: SectionKindName): number =>
    sections.filter(
      (section, at) =>
        section.kind === kind && sections[at - 1]?.isBuild === true,
    ).length;
  const builds = placement.builds;
  return {
    buildsBeforeDrop: builds.filter((b) => b.nextIsDrop).length,
    buildsBeforeChorus: builds.filter((b) => b.nextIsChorus).length,
    buildsBeforeBreakdown: builds.filter((b) => b.nextIsBreakdown).length,
    buildsBeforeVerse: builds.filter((b) => b.nextIsVerse).length,
    buildsBeforeOutro: builds.filter((b) => b.nextIsOutro).length,
    buildsBeforePreChorus: builds.filter((b) => b.nextIsPreChorus).length,
    buildsAfterVerse: builds.filter((b) => b.previousIsVerse).length,
    buildsAfterChorus: builds.filter((b) => b.previousIsChorus).length,
    buildsAfterDrop: builds.filter((b) => b.previousIsDrop).length,
    buildsAfterBreakdown: builds.filter((b) => b.previousIsBreakdown)
      .length,
    buildsAfterPreChorus: builds.filter((b) => b.previousIsPreChorus)
      .length,
    verseBuildDropArrivals: builds.filter((b) => b.verseBuildDrop).length,
    verseBuildChorusArrivals: builds.filter((b) => b.verseBuildChorus)
      .length,
    bridgeBuildDropArrivals: builds.filter((b) => b.bridgeBuildDrop).length,
    dropsPrecededByBuild: precededByBuild("drop"),
    chorusesPrecededByBuild: precededByBuild("chorus"),
    preChorusesPrecededByBuild: precededByBuild("pre-chorus"),
    previousKindUses: neighborKindUses(sections, -1),
    nextKindUses: neighborKindUses(sections, 1),
  };
}

export interface BuildMaterialEcho {
  buildOrdinal: number;
  sectionIndex: number;
  label: string;
  /**
   * Earlier non-build sections stating this build's exact
   * wording / exact chord sequence. The earlier section keeps
   * its own kind; an echo never promotes it to a build.
   */
  exactWordingEchoCount: number;
  exactWordingEchoes: BuildNeighborRef[];
  chordSequenceEchoCount: number;
  chordSequenceEchoes: BuildNeighborRef[];
}

function buildMaterialEchoes(
  sections: readonly BuildSection[],
): BuildMaterialEcho[] {
  const echoes: BuildMaterialEcho[] = [];
  sections.forEach((section, at) => {
    if (!section.isBuild) return;
    const earlier = sections.slice(0, at).filter((s) => !s.isBuild);
    const wordingEchoes =
      section.text === ""
        ? []
        : earlier.filter((s) => s.text === section.text);
    const chordEchoes =
      section.chords.length === 0
        ? []
        : earlier.filter(
            (s) =>
              buildChordSequenceRelationOf(s, section) === "exact",
          );
    echoes.push({
      buildOrdinal: echoes.length,
      sectionIndex: section.index,
      label: section.label,
      exactWordingEchoCount: wordingEchoes.length,
      exactWordingEchoes: wordingEchoes
        .slice(0, MAX_BUILD_ECHOES_LISTED)
        .map((s) => ({
          sectionIndex: s.index, label: s.label, kind: s.kind,
        })),
      chordSequenceEchoCount: chordEchoes.length,
      chordSequenceEchoes: chordEchoes
        .slice(0, MAX_BUILD_ECHOES_LISTED)
        .map((s) => ({
          sectionIndex: s.index, label: s.label, kind: s.kind,
        })),
    });
  });
  return echoes;
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedBuildShape {
  id: string;
  name: string;
  definition: string;
}

export const NAMED_BUILD_SHAPES: readonly NamedBuildShape[] = [
  { id: "no-build", name: "no build",
    definition: "the written sequence states sections and none is labeled build or stated kind build" },
  { id: "single-build", name: "single build",
    definition: "exactly one written build" },
  { id: "multiple-builds", name: "multiple builds",
    definition: "two or more written builds" },
  { id: "build-only-section", name: "build as the only section",
    definition: "the written sequence is one build and nothing else" },
  { id: "verse-build-drop", name: "verse–build–drop",
    definition: "at least one build stands with a verse immediately before it and a drop immediately after it" },
  { id: "verse-build-chorus", name: "verse–build–chorus",
    definition: "at least one build stands with a verse immediately before it and a chorus immediately after it" },
  { id: "bridge-build-drop", name: "bridge–build–drop",
    definition: "at least one build stands with a bridge immediately before it and a drop immediately after it" },
  { id: "every-build-before-drop", name: "every build before a drop",
    definition: "at least one build is written and every build has a drop immediately after it" },
  { id: "every-drop-after-build", name: "every drop after a build",
    definition: "at least one drop is written and every drop has a build immediately before it" },
  { id: "every-build-before-chorus", name: "every build before a chorus",
    definition: "at least one build is written and every build has a chorus immediately after it" },
  { id: "build-without-later-drop", name: "build without a later drop",
    definition: "at least one build stands with no drop anywhere after it in the written sequence" },
  { id: "build-without-later-chorus", name: "build without a later chorus",
    definition: "at least one build stands with no chorus anywhere after it in the written sequence" },
  { id: "pre-chorus-beside-build", name: "pre-chorus beside a build",
    definition: "at least one pre-chorus and at least one build are written, counted as their own kinds" },
  { id: "drop-beside-build", name: "drop beside a build",
    definition: "at least one drop and at least one build are written, counted as their own kinds" },
  { id: "chorus-beside-build", name: "chorus beside a build",
    definition: "at least one chorus and at least one build are written, counted as their own kinds" },
  { id: "build-opens-song", name: "build opens the sequence",
    definition: "the first written section is a build" },
  { id: "build-closes-song", name: "build closes the sequence",
    definition: "the last written section is a build" },
  { id: "opening-build-run", name: "opening build run",
    definition: "the sequence opens with two or more consecutive builds" },
  { id: "closing-build-run", name: "closing build run",
    definition: "the sequence closes with two or more consecutive builds" },
  { id: "consecutive-builds", name: "consecutive builds",
    definition: "two written builds stand with no section between them" },
  { id: "evenly-spaced-returns", name: "evenly spaced returns",
    definition: "at least two gaps between successive builds, every gap the same written section count" },
  { id: "exact-returns", name: "exact returns",
    definition: "at least one return states wording and every stated return matches the first build exactly as written" },
  { id: "varied-return", name: "varied return",
    definition: "at least one return states wording that differs from the first build beyond case, punctuation, and spacing" },
  { id: "final-build-longer", name: "final build longer in stated bars",
    definition: "at least two builds state bars and the last stated bar count is larger than the first" },
  { id: "final-build-shorter", name: "final build shorter in stated bars",
    definition: "at least two builds state bars and the last stated bar count is smaller than the first" },
  { id: "build-stated-repeat", name: "build with a stated repeat",
    definition: "at least one build states a repeat count above one play" },
  { id: "two-bar-build", name: "two-bar build",
    definition: "at least one build states a length of two bars" },
  { id: "four-bar-build", name: "four-bar build",
    definition: "at least one build states a length of four bars" },
  { id: "eight-bar-build", name: "eight-bar build",
    definition: "at least one build states a length of eight bars" },
  { id: "sixteen-bar-build", name: "sixteen-bar build",
    definition: "at least one build states a length of sixteen bars" },
  { id: "build-without-stated-wording", name: "build without stated wording",
    definition: "at least one build states no wording; the wording may simply not be written down" },
  { id: "title-phrase-in-build", name: "title phrase in a build",
    definition: "a stated title's whole normalized phrase appears in at least one build's stated wording" },
  { id: "intensity-rises-to-next", name: "stated intensity rises to the next section",
    definition: "at least one build and its next section state intensity and every such stated step rises" },
  { id: "layers-rise-to-next", name: "stated layers rise to the next section",
    definition: "at least one build and its next section state a layer count and every such stated step rises" },
  { id: "key-change-return", name: "key-change return",
    definition: "at least one return states a key whose tonic differs from the first build's stated tonic" },
  { id: "voice-change-return", name: "voice-change return",
    definition: "at least one return states a voice different from the first build's stated voice" },
];

interface ShapeInputs {
  sections: readonly BuildSection[];
  context: BuildContext;
  placement: BuildPlacementReading;
  length: BuildLengthReading;
  wording: BuildWordingReading;
  contrast: BuildContrastReading;
  returns: BuildReturnsReading;
  neighbors: BuildNeighborReading;
}

function matchShapes(inputs: ShapeInputs): NamedBuildShape[] {
  const { sections, context, placement, length, wording, contrast } = inputs;
  const { returns, neighbors } = inputs;
  const builds = sections.filter((s) => s.isBuild);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-build", sections.length > 0 && builds.length === 0);
  add("single-build", builds.length === 1);
  add("multiple-builds", builds.length >= 2);
  add("build-only-section", sections.length === 1 && builds.length === 1);
  add("verse-build-drop", neighbors.verseBuildDropArrivals > 0);
  add("verse-build-chorus", neighbors.verseBuildChorusArrivals > 0);
  add("bridge-build-drop", neighbors.bridgeBuildDropArrivals > 0);
  add(
    "every-build-before-drop",
    builds.length > 0 && neighbors.buildsBeforeDrop === builds.length,
  );
  add(
    "every-drop-after-build",
    context.dropCount > 0 &&
      neighbors.dropsPrecededByBuild === context.dropCount,
  );
  add(
    "every-build-before-chorus",
    builds.length > 0 && neighbors.buildsBeforeChorus === builds.length,
  );
  add("build-without-later-drop", placement.withoutLaterDropCount > 0);
  add("build-without-later-chorus", placement.withoutLaterChorusCount > 0);
  add(
    "pre-chorus-beside-build",
    builds.length > 0 && context.preChorusCount > 0,
  );
  add("drop-beside-build", builds.length > 0 && context.dropCount > 0);
  add("chorus-beside-build", builds.length > 0 && context.chorusCount > 0);
  add("build-opens-song", placement.openingRunLength > 0);
  add("build-closes-song", placement.closingRunLength > 0);
  add("opening-build-run", placement.openingRunLength >= 2);
  add("closing-build-run", placement.closingRunLength >= 2);
  add("consecutive-builds", placement.consecutivePairs > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add(
    "exact-returns",
    returns.exactReturns > 0 && returns.allReturnsExact === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const barValues = length.measures.bars.buildValues;
  add(
    "final-build-longer",
    barValues.length >= 2 && barValues[barValues.length - 1] > barValues[0],
  );
  add(
    "final-build-shorter",
    barValues.length >= 2 && barValues[barValues.length - 1] < barValues[0],
  );
  add("build-stated-repeat", builds.some((s) => s.repeatCount > 1));
  add("two-bar-build", length.twoBarCount > 0);
  add("four-bar-build", length.fourBarCount > 0);
  add("eight-bar-build", length.eightBarCount > 0);
  add("sixteen-bar-build", length.sixteenBarCount > 0);
  add("build-without-stated-wording", wording.buildsWithoutStatedWording > 0);
  add("title-phrase-in-build", wording.title.titlePhraseInBuild === true);
  const rises = contrast.intensity.perBuild
    .map((detail) => detail.deltaToNext)
    .filter((delta): delta is number => delta !== null);
  add(
    "intensity-rises-to-next",
    rises.length > 0 && rises.every((delta) => delta > 0),
  );
  const layerRises = contrast.layers.perBuild
    .map((detail) => detail.deltaToNext)
    .filter((delta): delta is number => delta !== null);
  add(
    "layers-rise-to-next",
    layerRises.length > 0 && layerRises.every((delta) => delta > 0),
  );
  add("key-change-return", returns.keyChangeReturns > 0);
  add("voice-change-return", returns.voiceChangeReturns > 0);
  return NAMED_BUILD_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface BuildReading {
  /** Written sections read. */
  sectionCount: number;
  /** Written builds read. */
  buildCount: number;
  /** Sections as played, stated repeats expanded. */
  expandedSectionCount: number;
  /** Build plays, stated repeats expanded. */
  expandedBuildCount: number;
  requestedSections: number;
  truncated: boolean;
  sections: BuildSection[];
  builds: BuildSection[];
  context: BuildContext;
  placement: BuildPlacementReading;
  length: BuildLengthReading;
  wording: BuildWordingReading;
  harmony: BuildHarmonyReading;
  contrast: BuildContrastReading;
  returns: BuildReturnsReading;
  neighbors: BuildNeighborReading;
  materialEchoes: BuildMaterialEcho[];
  shapes: NamedBuildShape[];
  unread: UnreadBuildInput[];
  assumptions: string[];
  /** Plain-language descriptive summary; never a verdict. */
  label: string;
}

function readingLabel(
  sections: readonly BuildSection[],
  placement: BuildPlacementReading,
): string {
  if (sections.length === 0) {
    return "No sections to read; nothing is described and nothing is graded.";
  }
  const builds = sections.filter((s) => s.isBuild);
  if (builds.length === 0) {
    return (
      `${sections.length} written section${sections.length === 1 ? "" : "s"}, ` +
      "none labeled build or stated kind build; nothing was promoted " +
      "by position, repetition, intensity, layers, cues, or wording, " +
      "and the sequence is described, not graded."
    );
  }
  const first = placement.builds[0];
  const firstSection = sections.find((s) => s.index === first.sectionIndex);
  const between =
    first.previous !== null && first.next !== null
      ? ` between ${first.previous.label} and ${first.next.label}`
      : first.next !== null
        ? ` before ${first.next.label}`
        : first.previous !== null
          ? ` after ${first.previous.label}`
          : "";
  const bars =
    firstSection?.bars === null || firstSection === undefined
      ? ""
      : `, ${firstSection.bars} stated bar${firstSection.bars === 1 ? "" : "s"}`;
  return (
    `${builds.length} written build${builds.length === 1 ? "" : "s"} in ` +
    `${sections.length} written sections; the first stands at position ` +
    `${first.sectionsBefore + 1} of ${sections.length}${between}${bars}, ` +
    "as written and not graded."
  );
}

/**
 * Describe the labeled builds in a stated section sequence.
 * Accepts structure text, label strings, or section objects;
 * see the honesty rules at the top of this module. Pure: the
 * input is read, never mutated, and equal inputs read equally.
 */
export function describeBuild(
  input: readonly BuildInput[] | string,
  options: BuildOptions = {},
): BuildReading {
  const normalized = normalize(input);
  const resolved = resolveOptions(options);
  const assumptions = [...normalized.assumptions, ...resolved.assumptions];
  const { sections } = normalized;
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const length = buildLength(sections, placement, resolved);
  const wording = buildWording(sections, resolved, assumptions);
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const returns = buildReturns(sections);
  const neighbors = buildNeighbors(sections, placement);
  const shapes = matchShapes({
    sections, context, placement, length, wording, contrast,
    returns, neighbors,
  });
  const builds = sections.filter((s) => s.isBuild);
  return {
    sectionCount: sections.length,
    buildCount: builds.length,
    expandedSectionCount: sections.reduce(
      (sum, s) => sum + s.repeatCount, 0,
    ),
    expandedBuildCount: builds.reduce((sum, s) => sum + s.repeatCount, 0),
    requestedSections: normalized.requestedSections,
    truncated: normalized.truncated,
    sections,
    builds,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    returns,
    neighbors,
    materialEchoes: buildMaterialEchoes(sections),
    shapes,
    unread: normalized.unread,
    assumptions,
    label: readingLabel(sections, placement),
  };
}

export const describeBuildDepth = describeBuild;
export const describeSongBuild = describeBuild;

/* ------------------------------------------------------------------ */
/* Expansion and comparison                                            */
/* ------------------------------------------------------------------ */

export interface TransformedBuild {
  /** Played sections, one entry per play, repeats removed. */
  sections: BuildSectionObject[];
  /** True when the listing was capped; counts stay exact. */
  truncated: boolean;
  expandedSectionCount: number;
  expandedBuildCount: number;
  description: string;
}

/**
 * Expand stated repeats into the played sequence. Kinds and
 * labels are carried as written, so a repeated pre-chorus is
 * still not a build after expansion and a repeated build is
 * still a build at every play.
 */
export function expandBuildRepeats(
  input: readonly BuildInput[] | string,
): TransformedBuild {
  const { sections } = normalize(input);
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedBuildCount = sections
    .filter((s) => s.isBuild)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const listed: BuildSectionObject[] = [];
  for (const section of sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (listed.length >= MAX_EXPANDED_BUILD_SECTIONS) break;
      const object: BuildSectionObject = { label: section.label };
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
    if (listed.length >= MAX_EXPANDED_BUILD_SECTIONS) break;
  }
  const truncated = expandedSectionCount > listed.length;
  return {
    sections: listed,
    truncated,
    expandedSectionCount,
    expandedBuildCount,
    description:
      `${expandedSectionCount} played sections, ` +
      `${expandedBuildCount} of them build plays, as written with ` +
      "stated repeats expanded and kinds unchanged" +
      (truncated ? `; listing capped at ${listed.length}` : "") +
      ".",
  };
}

export interface BuildComparison {
  sectionCounts: [number, number];
  buildCounts: [number, number];
  sameBuildCount: boolean;
  expandedBuildCounts: [number, number];
  firstBuildPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known written build bars on each side; difference second − first. */
  knownBuildBars: { first: number; second: number; difference: number };
  /** Known played build bars on each side; difference second − first. */
  knownPlayedBuildBars: { first: number; second: number; difference: number };
  buildsBeforeDrop: [number, number];
  buildsBeforeChorus: [number, number];
  exactReturns: [number, number];
  variedReturns: [number, number];
  previousKindBeforeFirstBuild: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  nextKindAfterFirstBuild: [SectionKindName | null, SectionKindName | null];
  /** Distinct words stated only in builds on both sides. */
  sharedBuildOnlyWords: string[];
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  sharedShapes: string[];
  label: string;
}

/**
 * Compare two stated sequences by their labeled builds, as
 * written and as played. Descriptive on both sides; neither
 * sequence is ranked against the other.
 */
export function compareBuilds(
  first: readonly BuildInput[] | string,
  second: readonly BuildInput[] | string,
  options: BuildOptions = {},
): BuildComparison {
  const a = describeBuild(first, options);
  const b = describeBuild(second, options);
  const firstShare = a.placement.firstPositionShare;
  const secondShare = b.placement.firstPositionShare;
  const aShapes = new Set(a.shapes.map((s) => s.id));
  const bShapes = new Set(b.shapes.map((s) => s.id));
  const aOnly = new Set(a.wording.buildOnlyWords);
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    buildCounts: [a.buildCount, b.buildCount],
    sameBuildCount: a.buildCount === b.buildCount,
    expandedBuildCounts: [a.expandedBuildCount, b.expandedBuildCount],
    firstBuildPositionShares: {
      first: firstShare,
      second: secondShare,
      difference:
        firstShare === null || secondShare === null
          ? null
          : round4(secondShare - firstShare),
    },
    knownBuildBars: {
      first: a.length.measures.bars.knownBuildTotal,
      second: b.length.measures.bars.knownBuildTotal,
      difference: round4(
        b.length.measures.bars.knownBuildTotal -
          a.length.measures.bars.knownBuildTotal,
      ),
    },
    knownPlayedBuildBars: {
      first: a.length.measures.bars.knownPlayedBuildTotal,
      second: b.length.measures.bars.knownPlayedBuildTotal,
      difference: round4(
        b.length.measures.bars.knownPlayedBuildTotal -
          a.length.measures.bars.knownPlayedBuildTotal,
      ),
    },
    buildsBeforeDrop: [a.neighbors.buildsBeforeDrop, b.neighbors.buildsBeforeDrop],
    buildsBeforeChorus: [
      a.neighbors.buildsBeforeChorus, b.neighbors.buildsBeforeChorus,
    ],
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstBuild: [
      a.placement.builds[0]?.previous?.kind ?? null,
      b.placement.builds[0]?.previous?.kind ?? null,
    ],
    nextKindAfterFirstBuild: [
      a.placement.builds[0]?.next?.kind ?? null,
      b.placement.builds[0]?.next?.kind ?? null,
    ],
    sharedBuildOnlyWords: b.wording.buildOnlyWords
      .filter((word) => aOnly.has(word))
      .sort()
      .slice(0, MAX_BUILD_WORDS_LISTED),
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    sharedShapes: [...aShapes].filter((id) => bShapes.has(id)),
    label:
      `First sequence: ${a.buildCount} written builds in ` +
      `${a.sectionCount} sections. Second: ${b.buildCount} written ` +
      `builds in ${b.sectionCount} sections. Both described as ` +
      "written, neither graded.",
  };
}
