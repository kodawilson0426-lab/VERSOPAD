// VersoPad pre-chorus reading (wave 28, lane 6).
//
// Descriptive reading of the pre-chorus sections a writer has
// labeled, read inside the whole stated section sequence around
// them: where each pre-chorus stands, what stands before and after
// it, whether the written sequence places it between a verse and a
// chorus, how much of the stated song the pre-choruses carry as
// written and as played, how each return stands against the first
// pre-chorus and against the pre-chorus before it — wording, stated
// length, key, chords, voice, role, instruments, and cues, each
// only where stated — and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the pre-chorus companion to music/chorusDepth.ts (the
// labeled chorus and how it returns), music/verseDepth.ts (the
// labeled verse in context), music/bridgeDepth.ts (the labeled
// bridge in context), music/structureDepth.ts (section order as a
// whole, where a pre-chorus is one kind among many), and
// music/energyDepth.ts / music/tempoDepth.ts (stated intensity,
// layers, and tempo arcs). Here the subject is the labeled
// pre-chorus and the arrival it sits inside, as written.
//
// Nothing here ranks a pre-chorus. A song with no pre-chorus, a
// pre-chorus opening the song, a pre-chorus that leads somewhere
// other than a chorus, two pre-choruses back to back, a pre-chorus
// longer than its chorus, a pre-chorus that changes its wording at
// every return, and a pre-chorus with no stated wording are all
// ordinary shapes with traditions behind them; this module names
// the shape and the counts and leaves the writing to the writer.
// There is no target length, no required return count, and no
// verdict on where a pre-chorus falls or what follows it.
//
// Honesty rules (same contract as music/chorusDepth.ts,
// music/verseDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled pre-chorus — the
//     structureDepth pre-chorus spellings ("Pre-Chorus", "Prechorus",
//     "Pre", "Lift") or an explicit build-up-to-chorus label
//     ("Build-up to Chorus", "Buildup into the Chorus", "Chorus
//     Build-up") — or stated kind "pre-chorus" (or the same
//     build-up-to-chorus phrasing) for, is read as a pre-chorus.
//     Nothing is promoted by position, repetition, rising stated
//     intensity, or wording alone: a verse standing before a chorus,
//     a generic "Build" / "Buildup" / "Riser" (its own build kind),
//     a hook, a refrain, a post-chorus, a custom label, and an
//     unlabeled passage all keep their own kinds and are never
//     folded into the pre-chorus count, just as a pre-chorus is
//     never folded into the verse or chorus count. A stated kind
//     wins over the label in both directions (a "Verse" stated kind
//     "pre-chorus" is a pre-chorus; a "Pre-Chorus" stated kind
//     "chorus" is not).
//   - Labels are kept verbatim. "Pre-Chorus", "Final Pre-Chorus",
//     "Pre-Chorus 2", and "Build-up to Chorus" share the pre-chorus
//     kind and differ as labels; both facts are reported, and the
//     build-up-to-chorus label form is counted beside the kind.
//   - Lengths, starts, tempo, intensity, key, chords, voice, role,
//     instruments, layers, and cues are read only where stated. A
//     total that would need an unstated length is null, with the
//     known part reported separately and labeled as the known part;
//     no default pre-chorus length, tempo, meter, or song length is
//     assumed. Seconds derived from stated bars or beats at a
//     stated tempo are labeled derived and kept beside, never
//     instead of, a stated duration.
//   - A pre-chorus with no stated wording is described that way,
//     never as instrumental: wording may simply not have been
//     written down. Likewise an unstated instrument list says
//     nothing about what plays; instruments and cues are the
//     writer's own stated names, kept verbatim and matched
//     case-insensitively.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. Position shares over the section sequence
//     count written sections; played shares, gaps, and totals
//     expand stated repeats and say so. The two are never mixed in
//     one number.
//   - Repeat counts state total plays ("Pre-Chorus x2" is the
//     pre-chorus played twice). The written sequence is the
//     reading's subject; the expanded sequence is available from
//     expandPreChorusRepeats and played totals are labeled as
//     played. A repeat count is a stated play count, not evidence
//     that a section is a pre-chorus.
//   - Variation between returns is read as written, at two depths
//     for wording and both are reported: exact text (case and
//     punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated
//     pre-chorus is the comparison reference for returns; that is an
//     ordering fact, not a claim that it is the original or
//     canonical form. Where a channel is unstated on either side of
//     a comparison, the comparison is unstated, not a claim of
//     sameness or of change. Pre-chorus words are counted as
//     echoing only against stated non-pre-chorus wording; where the
//     rest of the song states no wording, that comparison is
//     unstated, not a claim that no word echoes elsewhere. Wording
//     shared with a neighboring verse or chorus is likewise read
//     only where both sides state wording.
//   - Keys and chords are read as spelled, with the same table
//     bridgeDepth reads: a bare tonic ("A") states no mode and none
//     is assumed; "Eb major" and "D# major" are different spellings
//     of one tonic pitch class and are named that way. A chord
//     symbol the chord table cannot read is kept verbatim and
//     counted under its written symbol.
//   - Named shapes are exact matches under the stated operational
//     definitions. A match says the sequence has that shape; it
//     does not say the song belongs to a genre or a tradition, and
//     every match is listed.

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
export const MAX_PRECHORUS_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_PRECHORUS_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_PRECHORUS_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_PRECHORUS_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_PRECHORUS_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_PRECHORUS_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_PRECHORUS_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_PRECHORUS_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_PRECHORUS_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_PRECHORUS_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by pre-chorus material. */
export const MAX_PRECHORUS_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside pre-chorus
 * wording. Past it, phrases are counted over the words read so far
 * and the reading says so.
 */
export const MAX_PRECHORUS_PHRASE_WORDS_READ = 120_000;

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
 * the same normalization hookDepth reads hook wording with, so the
 * two readings count the same words.
 */
export const normalizePreChorusWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function preChorusLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

const LABEL_MODIFIERS: ReadonlySet<string> = new Set([
  "final", "last", "double", "half", "big", "quiet", "soft", "loud",
  "stripped", "acoustic", "full", "short", "long",
]);

/**
 * True when a label as written explicitly names a build-up to the
 * chorus: "Build-up to Chorus", "Buildup into the Chorus", "Build
 * towards Chorus", "Chorus Build-up", with an optional leading
 * qualifier ("Final …") and trailing variant number ("… 2"). A
 * generic "Build", "Buildup", or "Riser" states no destination and
 * is not this label; it keeps the build kind.
 */
export function isBuildUpToChorusLabel(label: string): boolean {
  let text = label
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/[:.]+$/, "")
    .trim();
  text = text.replace(/[\s#]*\d+$/, "").trim();
  const words = text.split(" ").filter((w) => w !== "");
  while (words.length > 1 && LABEL_MODIFIERS.has(words[0])) words.shift();
  text = words.join(" ");
  return (
    /^build ?up (?:to|into|toward|towards|before) (?:the )?chorus$/.test(text) ||
    /^build (?:to|into|toward|towards|before) (?:the )?chorus$/.test(text) ||
    /^chorus build ?up$/.test(text)
  );
}

/**
 * True when a label as written is a pre-chorus label: a
 * structureDepth pre-chorus spelling ("Pre-Chorus", "Prechorus",
 * "Pre", "Lift", with qualifiers and variant numbers) or an
 * explicit build-up-to-chorus label. A verse before a chorus and a
 * generic build are not pre-chorus labels.
 */
export function isPreChorusLabel(label: string): boolean {
  return (
    classifySectionLabel(label).kind === "pre-chorus" ||
    isBuildUpToChorusLabel(label)
  );
}

/** True when a label as written classifies as the chorus kind. */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/** True when a label as written classifies as the verse kind. */
export function isVerseLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "verse";
}

/**
 * True when a label as written is a generic build label ("Build",
 * "Buildup", "Riser"). A build is context here, never a pre-chorus
 * by its label alone; only the explicit build-up-to-chorus phrasing
 * counts as a pre-chorus label.
 */
export function isBuildLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "build";
}

/** True when a label as written is a hook label. */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/** True when a label as written is a refrain label. */
export function isRefrainLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "refrain";
}

/** True when a label as written is a post-chorus label. */
export function isPostChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "post-chorus";
}

/** A stated key as read for a pre-chorus section. */
export type ParsedPreChorusKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section. The same table
 * bridgeDepth reads, so the two readings spell keys alike.
 */
export const parsePreChorusKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface PreChorusSectionObject {
  /** Label as written, e.g. "Pre-Chorus", "Verse 2", "Rain Room". */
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
  /** Stated role, e.g. "lead", "group", "spoken", "call". */
  role?: string;
  /** Chord symbols as written, in order. */
  chords?: readonly string[];
  /** Stated active instruments/layers by name, kept verbatim. */
  instruments?: readonly string[];
  /**
   * Stated layer count where instruments are not named. Where both
   * are stated, the named instruments are the count read and the
   * stated count is noted beside the reading when they differ.
   */
  layers?: number;
  /**
   * Stated production cues in the writer's own words, e.g.
   * "rising strings", "snare build", "spoken". Read as stated
   * names only; no cue promotes a section to a pre-chorus.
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
 * One section of the stated sequence: a label string ("Pre-Chorus",
 * "Verse:16", "Build-up to Chorus x2"), or an object carrying any
 * of the channels. A bare number states no section and is listed
 * unread. An object with wording but no label or kind is an
 * unlabeled section — context, never a pre-chorus, wherever it
 * stands.
 */
export type PreChorusInput = string | number | PreChorusSectionObject;

export interface PreChorusOptions {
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
  /** Stated song title, read against the pre-chorus wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside
   * pre-chorus wording. Default [2, 3, 4]; values outside 2–8 are
   * set aside and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Pre-Chorus:4, Chorus:8",
 * bracketed labels, arrows). Wording is not carried by this form;
 * use parsePreChorusDocument for a lyric document. Note the
 * whitespace-separated form keeps known two-word labels together;
 * a build-up-to-chorus label travels best bracketed or
 * comma-separated, where its whole phrasing is one chunk.
 */
export function parsePreChorusText(text: string): PreChorusSectionObject[] {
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
  if (
    colon &&
    (classifySectionLabel(colon[1]).kind !== "custom" ||
      isBuildUpToChorusLabel(colon[1]))
  ) {
    return colon[1].trim();
  }
  if (
    line.length <= 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    (classifySectionLabel(line).kind !== "custom" ||
      isBuildUpToChorusLabel(line))
  ) {
    return line;
  }
  return null;
}

/**
 * Read sections out of a lyric document: header lines —
 * "[Pre-Chorus]", "# Verse 1", "**Build-up to Chorus (4 bars)**", a
 * known label with a colon ("Pre-Chorus:"), or a bare known label
 * in capitals ("PRE-CHORUS") — start sections, and the non-blank
 * lines under each are kept as that section's wording. A header may
 * carry a bar count and a repeat the way structure text does.
 * Non-blank text before the first header is one unlabeled opening
 * section; a document with no headers is one unlabeled section.
 * Only sections the writer labeled pre-chorus (or build-up to
 * chorus) are pre-choruses in the reading; a verse before a chorus,
 * a generic build, or an unlabeled passage keeps its own kind.
 */
export function parsePreChorusDocument(
  text: string,
): PreChorusSectionObject[] {
  const sections: PreChorusSectionObject[] = [];
  let current: { object: PreChorusSectionObject; lines: string[] } | null =
    null;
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

export interface PreChorusSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  /**
   * Effective kind. An explicit build-up-to-chorus label or stated
   * kind reads as "pre-chorus" here, with the label kept verbatim;
   * a generic build stays "build".
   */
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Pre-Chorus 2" → 2). */
  variant: number | null;
  /** True only for the pre-chorus kind, however it was stated. */
  isPreChorus: boolean;
  /** True when the label as written is a pre-chorus label. */
  preChorusLabel: boolean;
  /** True when the label as written names a build-up to chorus. */
  buildUpToChorusLabel: boolean;
  /** True when the label as written is a generic build label. */
  buildLabel: boolean;
  /** True when the label as written is a chorus label. */
  chorusLabel: boolean;
  /** True when the label as written is a verse label. */
  verseLabel: boolean;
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
  parsedKey: ParsedPreChorusKey | null;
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
   * Layer count read: the distinct named instruments where stated,
   * else the stated layers count, else null.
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

export interface UnreadPreChorusInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: PreChorusSection[];
  unread: UnreadPreChorusInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function renderGiven(input: PreChorusInput): string {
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

function effectiveKindOf(text: string): SectionKindName {
  return isBuildUpToChorusLabel(text)
    ? "pre-chorus"
    : classifySectionLabel(text).kind;
}

function normalize(input: readonly PreChorusInput[] | string): Normalized {
  const given: readonly PreChorusInput[] =
    typeof input === "string" ? parsePreChorusText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_PRECHORUS_SECTIONS;
  const read = truncated ? given.slice(0, MAX_PRECHORUS_SECTIONS) : given;
  const sections: PreChorusSection[] = [];
  const unread: UnreadPreChorusInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_PRECHORUS_SECTIONS} sections was counted, not read; ` +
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
    let object: PreChorusSectionObject | null;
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
    let kind: SectionKindName;
    let kindSource: PreChorusSection["kindSource"];
    if (object.kind !== undefined) {
      kind = effectiveKindOf(object.kind);
      kindSource = "stated";
    } else if ((object.label ?? "").trim() === "") {
      kind = "unlabeled";
      kindSource = "label";
    } else {
      kind = effectiveKindOf(label);
      kindSource = "label";
    }
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_PRECHORUS_SECTIONS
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
    const lines = preChorusLinesOf(text);
    const allWords = normalizePreChorusWords(text);
    const words = allWords.slice(0, MAX_PRECHORUS_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parsePreChorusKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_PRECHORUS_CHORDS_PER_SECTION);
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
      MAX_PRECHORUS_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_PRECHORUS_CUES_PER_SECTION);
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
      isPreChorus: kind === "pre-chorus",
      preChorusLabel: isPreChorusLabel(label),
      buildUpToChorusLabel: isBuildUpToChorusLabel(label),
      buildLabel: isBuildLabel(label),
      chorusLabel: isChorusLabel(label),
      verseLabel: isVerseLabel(label),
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

function resolveOptions(options: PreChorusOptions): ResolvedOptions {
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

export interface PreChorusKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface PreChorusContext {
  kindUses: PreChorusKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonPreChorusCount: number;
  verseCount: number;
  chorusCount: number;
  hookCount: number;
  refrainCount: number;
  postChorusCount: number;
  /** Generic build sections; context, never pre-choruses. */
  buildCount: number;
  bridgeCount: number;
  introCount: number;
  outroCount: number;
  /**
   * Pre-choruses whose label as written names a build-up to chorus,
   * counted beside the pre-chorus kind they share.
   */
  buildUpToChorusLabelCount: number;
  /** Sections carrying that label whose stated kind is another kind. */
  buildUpToChorusLabelOtherKindCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
  /** Pre-chorus labels as written, in first-appearance order. */
  preChorusLabels: string[];
}

function buildContext(
  sections: readonly PreChorusSection[],
): PreChorusContext {
  const byKind = new Map<SectionKindName, PreChorusKindUse>();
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
    kindUses: kindOrder.map(
      (kind) => byKind.get(kind) as PreChorusKindUse,
    ),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonPreChorusCount: sections.filter((s) => !s.isPreChorus).length,
    verseCount: countOf("verse"),
    chorusCount: countOf("chorus"),
    hookCount: countOf("hook"),
    refrainCount: countOf("refrain"),
    postChorusCount: countOf("post-chorus"),
    buildCount: countOf("build"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    outroCount: countOf("outro"),
    buildUpToChorusLabelCount: sections.filter(
      (s) => s.isPreChorus && s.buildUpToChorusLabel,
    ).length,
    buildUpToChorusLabelOtherKindCount: sections.filter(
      (s) => !s.isPreChorus && s.buildUpToChorusLabel,
    ).length,
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
    preChorusLabels: byKind.get("pre-chorus")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement, spacing, and the arrival as written                      */
/* ------------------------------------------------------------------ */

export type PreChorusZone =
  | "opening-third"
  | "middle-third"
  | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function preChorusZoneOf(positionShare: number): PreChorusZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface PreChorusNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface PreChorusNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the pre-chorus. */
  sectionsBetween: number;
}

export interface PreChorusPlacement {
  /** 0-based order among the pre-choruses; 0 is the first stated. */
  preChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  buildUpToChorusLabel: boolean;
  /** Written sections before / after this pre-chorus. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: PreChorusZone | null;
  /** True when this pre-chorus is the first written section. */
  opensSong: boolean;
  /** True when this pre-chorus is the last written section. */
  closesSong: boolean;
  /** Consecutive pre-choruses this one stands in, and its place. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: PreChorusNeighborRef | null;
  next: PreChorusNeighborRef | null;
  /** The written neighbors, named as kinds. */
  previousIsVerse: boolean;
  nextIsChorus: boolean;
  /** Verse immediately before and chorus immediately after. */
  versePreChorusChorus: boolean;
  nearestVerseBefore: PreChorusNearestKindRef | null;
  nearestChorusAfter: PreChorusNearestKindRef | null;
  nearestChorusBefore: PreChorusNearestKindRef | null;
  nearestBuildBefore: PreChorusNearestKindRef | null;
  /**
   * Written sections between this pre-chorus and the next chorus;
   * null where no chorus follows in the written sequence.
   */
  sectionsToNextChorus: number | null;
  versesBefore: number;
  versesAfter: number;
  chorusesBefore: number;
  chorusesAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this pre-chorus, repeats expanded. Each
   * is null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a
   * pre-chorus opening the sequence.
   */
  playedBarsBefore: number | null;
  playedBeatsBefore: number | null;
  playedSecondsBefore: number | null;
  /**
   * Stated start as a share of the stated song length, where both
   * were stated. startBar counts from bar 1, so its elapsed share
   * is (startBar − 1) over songBars.
   */
  startShareOfSongBars: number | null;
  startShareOfSongBeats: number | null;
  startShareOfSongSeconds: number | null;
}

export interface PreChorusGap {
  fromPreChorusOrdinal: number;
  toPreChorusOrdinal: number;
  /** Written sections standing between the two pre-choruses. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  versesBetween: number;
  chorusesBetween: number;
  /**
   * Played length between the pre-choruses, repeats expanded. Each
   * is null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  preChoruses: PreChorusPlacement[];
  firstPreChorusSectionIndex: number | null;
  lastPreChorusSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<PreChorusZone, number>;
  /** Spacing between successive pre-choruses, in sequence order. */
  gaps: PreChorusGap[];
  /** Adjacent pre-chorus pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive pre-choruses in the sequence. */
  longestRunLength: number;
  /** Pre-choruses standing in the opening / closing run, where any. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first pre-chorus / after the last, written
   * and played. Null where the sequence states no pre-chorus.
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
  /** Written pre-choruses over written sections. */
  preChorusShareOfSections: number | null;
  /** Played pre-chorus sections over played sections. */
  playedPreChorusShare: number | null;
}

function neighborRef(
  section: PreChorusSection | undefined,
): PreChorusNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly PreChorusSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: PreChorusSection) => boolean,
): PreChorusNearestKindRef | null {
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
  sections: readonly PreChorusSection[],
  pick: (section: PreChorusSection) => number | null,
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
  sections: readonly PreChorusSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly PreChorusSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const preChoruses: PreChorusPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isPreChorus) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isPreChorus) runEnd += 1;
    const nearestChorusAfter = nearestKind(
      sections, at, 1, (s) => s.kind === "chorus",
    );
    preChoruses.push({
      preChorusOrdinal: preChoruses.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      buildUpToChorusLabel: section.buildUpToChorusLabel,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : preChorusZoneOf(positionShare),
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
      previousIsVerse: sections[at - 1]?.kind === "verse",
      nextIsChorus: sections[at + 1]?.kind === "chorus",
      versePreChorusChorus:
        sections[at - 1]?.kind === "verse" &&
        sections[at + 1]?.kind === "chorus",
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestChorusAfter,
      nearestChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "chorus",
      ),
      nearestBuildBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "build",
      ),
      sectionsToNextChorus: nearestChorusAfter?.sectionsBetween ?? null,
      versesBefore: before.filter((s) => s.kind === "verse").length,
      versesAfter: after.filter((s) => s.kind === "verse").length,
      chorusesBefore: before.filter((s) => s.kind === "chorus").length,
      chorusesAfter: after.filter((s) => s.kind === "chorus").length,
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
  const preAts = sections
    .map((section, at) => (section.isPreChorus ? at : -1))
    .filter((at) => at >= 0);
  const gaps: PreChorusGap[] = [];
  for (let i = 1; i < preAts.length; i++) {
    const between = sections.slice(preAts[i - 1] + 1, preAts[i]);
    gaps.push({
      fromPreChorusOrdinal: i - 1,
      toPreChorusOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      versesBetween: between.filter((s) => s.kind === "verse").length,
      chorusesBetween: between.filter((s) => s.kind === "chorus").length,
      playedBarsBetween: playedLengthOf(between, (s) => s.bars),
      playedBeatsBetween: playedLengthOf(between, (s) => s.beats),
      playedSecondsBetween: playedLengthOf(
        between, (s) => s.durationSeconds,
      ),
    });
  }
  const zoneCounts: Record<PreChorusZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const pre of preChoruses) {
    if (pre.zone !== null) zoneCounts[pre.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isPreChorus) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (
    closingRunLength < n &&
    sections[n - 1 - closingRunLength].isPreChorus
  ) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedPre = sections
    .filter((s) => s.isPreChorus)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = preAts[0];
  const lastAt = preAts[preAts.length - 1];
  return {
    preChoruses,
    firstPreChorusSectionIndex: preChoruses[0]?.sectionIndex ?? null,
    lastPreChorusSectionIndex:
      preChoruses[preChoruses.length - 1]?.sectionIndex ?? null,
    firstPositionShare: preChoruses[0]?.positionShare ?? null,
    lastPositionShare:
      preChoruses[preChoruses.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      preChoruses.length === 0
        ? 0
        : Math.max(...preChoruses.map((p) => p.runLength)),
    openingRunLength,
    closingRunLength,
    sectionsBeforeFirst: firstAt === undefined ? null : firstAt,
    sectionsAfterLast: lastAt === undefined ? null : n - 1 - lastAt,
    playedSectionsBeforeFirst:
      firstAt === undefined
        ? null
        : sections
            .slice(0, firstAt)
            .reduce((sum, s) => sum + s.repeatCount, 0),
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
    preChorusShareOfSections: ratio(preChoruses.length, n),
    playedPreChorusShare: ratio(playedPre, playedTotal),
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type PreChorusMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

const MEASURE_PICK: Readonly<
  Record<PreChorusMeasureUnit, (section: PreChorusSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly PreChorusMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface PreChorusMeasure {
  unit: PreChorusMeasureUnit;
  /** Sections / pre-choruses stating this measure. */
  statedSections: number;
  statedPreChoruses: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Every pre-chorus states it, so the pre-chorus total is whole. */
  preChorusComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownPreChorusTotal: number;
  /** Known sums with stated repeats expanded — the played known part. */
  playedKnownTotal: number;
  playedKnownPreChorusTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Pre-chorus written total; null unless every pre-chorus states it. */
  preChorusTotal: number | null;
  /** Pre-chorus played total; null unless every pre-chorus states it. */
  playedPreChorusTotal: number | null;
  /** Known pre-chorus sum over the known total, written and played. */
  preChorusShareOfKnown: number | null;
  playedPreChorusShareOfKnown: number | null;
  /** Pre-chorus total over song total, where both are whole. */
  preChorusShareOfTotal: number | null;
  playedPreChorusShareOfTotal: number | null;
  meanSection: number | null;
  meanPreChorus: number | null;
  meanNonPreChorus: number | null;
  medianSection: number | null;
  medianPreChorus: number | null;
  minPreChorus: number | null;
  maxPreChorus: number | null;
  /** Mean pre-chorus over mean section / verse / chorus / build. */
  preChorusVsMeanSection: number | null;
  preChorusVsMeanVerse: number | null;
  preChorusVsMeanChorus: number | null;
  preChorusVsMeanBuild: number | null;
  /** First / last pre-chorus's stated value, else null. */
  firstPreChorusValue: number | null;
  lastPreChorusValue: number | null;
  /** Stated pre-chorus values in sequence order. */
  preChorusValues: number[];
}

export interface PreChorusSeconds {
  preChorusOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface PreChorusBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<PreChorusMeasureUnit, PreChorusMeasure>;
  /** Per pre-chorus seconds, stated or derived and labeled as such. */
  preChorusSeconds: PreChorusSeconds[];
  /** Stated pre-chorus bar lengths and how often each is written. */
  barLengthUses: PreChorusBarLengthUse[];
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  /**
   * Played bars before the first pre-chorus, repeats expanded;
   * null unless every earlier section states bars, and where the
   * sequence states no pre-chorus.
   */
  playedBarsBeforeFirstPreChorus: number | null;
  /**
   * Played bars from the first pre-chorus through the chorus that
   * next follows it, where that chorus exists and every section in
   * the span states bars; else null.
   */
  playedBarsFirstPreChorusToNextChorus: number | null;
}

function buildMeasure(
  sections: readonly PreChorusSection[],
  unit: PreChorusMeasureUnit,
): PreChorusMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const pre = sections.filter((s) => s.isPreChorus);
  const statedPre = pre.filter((s) => pick(s) !== null);
  const sum = (list: readonly PreChorusSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) => total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const values = (list: readonly PreChorusSection[]) =>
    list
      .map(pick)
      .filter((v): v is number => v !== null);
  const complete = sections.length > 0 && stated.length === sections.length;
  const preComplete = pre.length > 0 && statedPre.length === pre.length;
  const knownTotal = sum(stated, false);
  const knownPre = sum(statedPre, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownPre = sum(statedPre, true);
  const meanPre = meanRaw(values(pre));
  const vsMean = (kind: SectionKindName | null) => {
    const others =
      kind === null ? sections : sections.filter((s) => s.kind === kind);
    const otherMean = meanRaw(values(others));
    return meanPre === null || otherMean === null || otherMean === 0
      ? null
      : round4(meanPre / otherMean);
  };
  const preValues = values(pre);
  return {
    unit,
    statedSections: stated.length,
    statedPreChoruses: statedPre.length,
    complete,
    preChorusComplete: preComplete,
    knownTotal,
    knownPreChorusTotal: knownPre,
    playedKnownTotal,
    playedKnownPreChorusTotal: playedKnownPre,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    preChorusTotal: preComplete ? knownPre : null,
    playedPreChorusTotal: preComplete ? playedKnownPre : null,
    preChorusShareOfKnown:
      knownTotal === 0 ? null : round4(knownPre / knownTotal),
    playedPreChorusShareOfKnown:
      playedKnownTotal === 0
        ? null
        : round4(playedKnownPre / playedKnownTotal),
    preChorusShareOfTotal:
      complete && preComplete && knownTotal !== 0
        ? round4(knownPre / knownTotal)
        : null,
    playedPreChorusShareOfTotal:
      complete && preComplete && playedKnownTotal !== 0
        ? round4(playedKnownPre / playedKnownTotal)
        : null,
    meanSection: mean(values(sections)),
    meanPreChorus: mean(preValues),
    meanNonPreChorus: mean(values(sections.filter((s) => !s.isPreChorus))),
    medianSection: median(values(sections)),
    medianPreChorus: median(preValues),
    minPreChorus: preValues.length === 0 ? null : Math.min(...preValues),
    maxPreChorus: preValues.length === 0 ? null : Math.max(...preValues),
    preChorusVsMeanSection: vsMean(null),
    preChorusVsMeanVerse: vsMean("verse"),
    preChorusVsMeanChorus: vsMean("chorus"),
    preChorusVsMeanBuild: vsMean("build"),
    firstPreChorusValue: pre[0] ? pick(pre[0]) : null,
    lastPreChorusValue: pre[pre.length - 1]
      ? pick(pre[pre.length - 1])
      : null,
    preChorusValues: preValues,
  };
}

function buildLength(
  sections: readonly PreChorusSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = Object.fromEntries(
    MEASURE_UNITS.map((unit) => [unit, buildMeasure(sections, unit)]),
  ) as Record<PreChorusMeasureUnit, PreChorusMeasure>;
  const preChorusSeconds: PreChorusSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isPreChorus) continue;
    const bpm = section.bpm ?? resolved.bpm;
    if (section.durationSeconds !== null) {
      preChorusSeconds.push({
        preChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: section.durationSeconds,
        source: "stated",
      });
    } else if (section.beats !== null && bpm !== null) {
      preChorusSeconds.push({
        preChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: round4((section.beats / bpm) * 60),
        source: "beats-at-stated-tempo",
      });
    } else if (
      section.bars !== null &&
      bpm !== null &&
      resolved.beatsPerBar !== null
    ) {
      preChorusSeconds.push({
        preChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: round4(
          (section.bars * resolved.beatsPerBar / bpm) * 60,
        ),
        source: "bars-at-stated-tempo",
      });
    }
    ordinal += 1;
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isPreChorus && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const firstPreAt = sections.findIndex((s) => s.isPreChorus);
  let toNextChorus: number | null = null;
  if (firstPreAt >= 0) {
    const chorusAt = sections.findIndex(
      (s, at) => at > firstPreAt && s.kind === "chorus",
    );
    if (chorusAt >= 0) {
      toNextChorus = playedLengthOf(
        sections.slice(firstPreAt, chorusAt + 1),
        (s) => s.bars,
      );
    }
  }
  return {
    measures,
    preChorusSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    playedBarsBeforeFirstPreChorus:
      firstPreAt < 0
        ? null
        : playedLengthOf(sections.slice(0, firstPreAt), (s) => s.bars),
    playedBarsFirstPreChorusToNextChorus: toNextChorus,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface PreChorusWordUse {
  word: string;
  count: number;
}

export interface PreChorusPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface PreChorusWordingDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Words / lines in the stated wording; 0 where none was stated. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  distinctWords: number;
  openingLine: string | null;
  closingLine: string | null;
  /**
   * Distinct words also stated outside the pre-choruses; null where
   * the rest of the song states no wording to compare against.
   */
  echoedDistinctWords: number | null;
  preChorusOnlyDistinctWords: number | null;
  /** Earlier sections with this exact / normalized wording. */
  exactEchoCount: number;
  normalizedEchoCount: number;
  exactNonPreChorusEchoCount: number;
  /**
   * Distinct words shared with the neighboring section's stated
   * wording; null where that neighbor is absent, is not the named
   * kind, or either side states no wording.
   */
  sharedDistinctWithPrevious: number | null;
  sharedDistinctWithPreviousVerse: number | null;
  sharedDistinctWithNext: number | null;
  sharedDistinctWithNextChorus: number | null;
  /** Shared distinct words over this pre-chorus's distinct words. */
  sharedShareWithNextChorus: number | null;
  /** Words stated here that the next chorus also states, in order. */
  sharedWordsWithNextChorus: string[] | null;
}

export interface PreChorusTitleReading {
  title: string | null;
  titleWords: string[];
  /** Distinct title words stated in pre-chorus wording. */
  titleWordsInPreChoruses: number | null;
  titleWordShareInPreChoruses: number | null;
  /** The whole title phrase, as normalized words, in a pre-chorus. */
  titlePhraseInPreChorus: boolean | null;
  preChorusesWithTitlePhrase: number | null;
}

export interface WordingReading {
  preChorusesWithWording: number;
  preChorusesWithoutStatedWording: number;
  totalPreChorusWords: number;
  distinctPreChorusWords: number;
  /** Distinct words also stated outside the pre-choruses. */
  echoedWordCount: number | null;
  preChorusOnlyWordCount: number | null;
  echoedWords: string[];
  preChorusOnlyWords: string[];
  echoedWordShare: number | null;
  echoedTokenShare: number | null;
  /** Distinct pre-chorus words stated more than once in them. */
  repeatedWordCount: number;
  mostRepeatedWord: PreChorusWordUse | null;
  wordUses: PreChorusWordUse[];
  repeatedPhrases: PreChorusPhraseUse[];
  repeatedPhraseCount: number;
  searchedPhraseLengths: number[];
  /** True when the phrase word budget capped the phrase search. */
  phraseSearchCapped: boolean;
  perPreChorus: PreChorusWordingDetail[];
  title: PreChorusTitleReading;
}

function exactTextKey(section: PreChorusSection): string {
  return section.lines.join("\n");
}

function sharedDistinct(
  first: PreChorusSection,
  second: PreChorusSection | undefined,
): number | null {
  if (second === undefined) return null;
  if (first.words.length === 0 || second.words.length === 0) return null;
  const secondWords = new Set(second.words);
  return new Set(first.words.filter((w) => secondWords.has(w))).size;
}

function buildWording(
  sections: readonly PreChorusSection[],
  resolved: ResolvedOptions,
  assumptions: string[],
): WordingReading {
  const pre = sections.filter((s) => s.isPreChorus);
  const nonPre = sections.filter((s) => !s.isPreChorus);
  const preWordCounts = new Map<string, number>();
  for (const section of pre) {
    for (const word of section.words) {
      preWordCounts.set(word, (preWordCounts.get(word) ?? 0) + 1);
    }
  }
  const nonPreWords = new Set<string>();
  for (const section of nonPre) {
    for (const word of section.words) nonPreWords.add(word);
  }
  const hasNonPreWording = nonPre.some((s) => s.words.length > 0);
  if (pre.length > 0 && !hasNonPreWording && preWordCounts.size > 0) {
    assumptions.push(
      "No non-pre-chorus wording was stated, so which pre-chorus " +
        "words echo elsewhere is unstated, not zero.",
    );
  }
  const echoed = [...preWordCounts.keys()]
    .filter((w) => nonPreWords.has(w))
    .sort();
  const preOnly = [...preWordCounts.keys()]
    .filter((w) => !nonPreWords.has(w))
    .sort();
  const totalWords = pre.reduce((sum, s) => sum + s.words.length, 0);
  const echoedTokens = pre.reduce(
    (sum, s) => sum + s.words.filter((w) => nonPreWords.has(w)).length,
    0,
  );
  const wordUses = [...preWordCounts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  // Repeated phrases inside pre-chorus wording, budget-capped.
  const phraseCounts = new Map<string, PreChorusPhraseUse>();
  let phraseWordsRead = 0;
  let phraseSearchCapped = false;
  for (const section of pre) {
    for (const length of resolved.phraseWordLengths) {
      for (let i = 0; i + length <= section.words.length; i++) {
        if (phraseWordsRead >= MAX_PRECHORUS_PHRASE_WORDS_READ) {
          phraseSearchCapped = true;
          break;
        }
        phraseWordsRead += length;
        const phrase = section.words.slice(i, i + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use) use.count += 1;
        else phraseCounts.set(phrase, { phrase, words: length, count: 1 });
      }
      if (phraseSearchCapped) break;
    }
    if (phraseSearchCapped) break;
  }
  if (phraseSearchCapped) {
    assumptions.push(
      "Repeated-phrase counting reached its word budget; phrases " +
        "were counted over the pre-chorus words read so far.",
    );
  }
  const repeated = [...phraseCounts.values()]
    .filter((use) => use.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.words - a.words ||
        a.phrase.localeCompare(b.phrase),
    );
  const perPreChorus: PreChorusWordingDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const earlier = sections.slice(0, at);
    const distinct = new Set(section.words);
    const previous = sections[at - 1];
    const next = sections[at + 1];
    const sharedNextChorus =
      next?.kind === "chorus" ? sharedDistinct(section, next) : null;
    const nextChorusWords =
      next?.kind === "chorus" && section.words.length > 0 &&
      next.words.length > 0
        ? new Set(next.words)
        : null;
    perPreChorus.push({
      preChorusOrdinal: perPreChorus.length,
      sectionIndex: section.index,
      label: section.label,
      words: section.words.length,
      lines: section.lines.length,
      wordsPerLine:
        section.lines.length === 0
          ? null
          : round4(section.words.length / section.lines.length),
      distinctWords: distinct.size,
      openingLine: section.lines[0] ?? null,
      closingLine: section.lines[section.lines.length - 1] ?? null,
      echoedDistinctWords: hasNonPreWording
        ? [...distinct].filter((w) => nonPreWords.has(w)).length
        : null,
      preChorusOnlyDistinctWords: hasNonPreWording
        ? [...distinct].filter((w) => !nonPreWords.has(w)).length
        : null,
      exactEchoCount:
        section.text === ""
          ? 0
          : earlier.filter(
              (s) => s.text !== "" && exactTextKey(s) === exactTextKey(section),
            ).length,
      normalizedEchoCount:
        section.words.length === 0
          ? 0
          : earlier.filter(
              (s) => s.words.join(" ") === section.words.join(" "),
            ).length,
      exactNonPreChorusEchoCount:
        section.text === ""
          ? 0
          : earlier.filter(
              (s) =>
                !s.isPreChorus &&
                s.text !== "" &&
                exactTextKey(s) === exactTextKey(section),
            ).length,
      sharedDistinctWithPrevious: sharedDistinct(section, previous),
      sharedDistinctWithPreviousVerse:
        previous?.kind === "verse"
          ? sharedDistinct(section, previous)
          : null,
      sharedDistinctWithNext: sharedDistinct(section, next),
      sharedDistinctWithNextChorus: sharedNextChorus,
      sharedShareWithNextChorus:
        sharedNextChorus === null || distinct.size === 0
          ? null
          : round4(sharedNextChorus / distinct.size),
      sharedWordsWithNextChorus:
        nextChorusWords === null
          ? null
          : [...distinct].filter((w) => nextChorusWords.has(w)),
    });
  });
  const titleWords =
    resolved.title === null ? [] : normalizePreChorusWords(resolved.title);
  const titleDistinct = [...new Set(titleWords)];
  const titleInPre = titleDistinct.filter((w) => preWordCounts.has(w));
  const titlePhrase = titleWords.join(" ");
  const withTitlePhrase =
    titlePhrase === ""
      ? null
      : pre.filter((s) => ` ${s.words.join(" ")} `.includes(` ${titlePhrase} `))
          .length;
  return {
    preChorusesWithWording: pre.filter((s) => s.words.length > 0).length,
    preChorusesWithoutStatedWording: pre.filter((s) => s.words.length === 0)
      .length,
    totalPreChorusWords: totalWords,
    distinctPreChorusWords: preWordCounts.size,
    echoedWordCount: hasNonPreWording ? echoed.length : null,
    preChorusOnlyWordCount: hasNonPreWording ? preOnly.length : null,
    echoedWords: hasNonPreWording
      ? echoed.slice(0, MAX_PRECHORUS_WORDS_LISTED)
      : [],
    preChorusOnlyWords: hasNonPreWording
      ? preOnly.slice(0, MAX_PRECHORUS_WORDS_LISTED)
      : [],
    echoedWordShare:
      hasNonPreWording && preWordCounts.size > 0
        ? round4(echoed.length / preWordCounts.size)
        : null,
    echoedTokenShare:
      hasNonPreWording && totalWords > 0
        ? round4(echoedTokens / totalWords)
        : null,
    repeatedWordCount: wordUses.filter((use) => use.count > 1).length,
    mostRepeatedWord: wordUses[0] ?? null,
    wordUses: wordUses.slice(0, MAX_PRECHORUS_WORDS_LISTED),
    repeatedPhrases: repeated.slice(0, MAX_PRECHORUS_PHRASES_LISTED),
    repeatedPhraseCount: repeated.length,
    searchedPhraseLengths: resolved.phraseWordLengths,
    phraseSearchCapped,
    perPreChorus,
    title: {
      title: resolved.title,
      titleWords,
      titleWordsInPreChoruses:
        resolved.title === null ? null : titleInPre.length,
      titleWordShareInPreChoruses:
        resolved.title === null || titleDistinct.length === 0
          ? null
          : round4(titleInPre.length / titleDistinct.length),
      titlePhraseInPreChorus:
        withTitlePhrase === null ? null : withTitlePhrase > 0,
      preChorusesWithTitlePhrase: withTitlePhrase,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface PreChorusKeyDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  /** Key text verbatim as written, else null. */
  stated: string | null;
  parsed: ParsedPreChorusKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Relation to the chorus immediately after; null where none is. */
  relationToFollowingChorus: KeyRelation | null;
  relationToFirstPreChorus: KeyRelation;
  /** Semitones from the first pre-chorus's tonic, 0–11, else null. */
  tonicShiftFromFirstPreChorus: number | null;
}

export interface PreChorusKeyUse {
  /** Parsed key identity, or the stated text where unreadable. */
  key: string;
  stated: string;
  count: number;
}

export interface PreChorusChordUse {
  /** Chord identity; enharmonic spellings share one. */
  identity: string;
  /** Symbols as written for this identity, in first-seen order. */
  symbols: string[];
  count: number;
}

export type ChordSequenceRelation =
  | "same-as-written"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

export interface PreChorusChordDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  chords: string[];
  identities: string[];
  /** Symbols also stated outside the pre-choruses / only inside. */
  sharedSymbols: string[];
  preChorusOnlySymbols: string[];
  sequenceRelationToFirstPreChorus: ChordSequenceRelation;
  /**
   * Distinct chord identities shared with the neighboring section;
   * null where that neighbor is absent, is not the named kind, or
   * either side states no chords.
   */
  sharedIdentitiesWithPrevious: number | null;
  sharedIdentitiesWithNextChorus: number | null;
}

export interface HarmonyReading {
  preChorusesStatingKey: number;
  distinctPreChorusKeys: number;
  keyUses: PreChorusKeyUse[];
  perPreChorusKey: PreChorusKeyDetail[];
  /** Returns whose tonic differs from the first pre-chorus's. */
  returnsDifferentTonicFromFirst: number;
  preChorusesStatingChords: number;
  totalPreChorusChords: number;
  distinctPreChorusChords: number;
  chordUses: PreChorusChordUse[];
  perPreChorusChords: PreChorusChordDetail[];
}

export function chordSequenceRelationOf(
  first: PreChorusSection,
  second: PreChorusSection,
): ChordSequenceRelation {
  if (first.chords.length === 0 || second.chords.length === 0) {
    return "unstated";
  }
  if (first.chords.join(" ") === second.chords.join(" ")) {
    return "same-as-written";
  }
  if (first.chordIdentities.join(" ") === second.chordIdentities.join(" ")) {
    return "same-identities";
  }
  const secondIds = new Set(second.chordIdentities);
  return first.chordIdentities.some((id) => secondIds.has(id))
    ? "shared-chords"
    : "no-shared-chords";
}

function buildHarmony(
  sections: readonly PreChorusSection[],
): HarmonyReading {
  const pre = sections.filter((s) => s.isPreChorus);
  const first = pre[0];
  const keyUsesMap = new Map<string, PreChorusKeyUse>();
  for (const section of pre) {
    if (section.key === null) continue;
    const identity = section.parsedKey?.key ?? `stated:${identityKey(section.key)}`;
    const use = keyUsesMap.get(identity);
    if (use) use.count += 1;
    else keyUsesMap.set(identity, { key: identity, stated: section.key, count: 1 });
  }
  const perPreChorusKey: PreChorusKeyDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const next = sections[at + 1];
    perPreChorusKey.push({
      preChorusOrdinal: perPreChorusKey.length,
      sectionIndex: section.index,
      stated: section.key,
      parsed: section.parsedKey,
      relationToPrevious: keyRelationOf(
        sections[at - 1]?.parsedKey ?? null,
        section.parsedKey,
      ),
      relationToNext: keyRelationOf(
        section.parsedKey,
        next?.parsedKey ?? null,
      ),
      relationToFollowingChorus:
        next?.kind === "chorus"
          ? keyRelationOf(section.parsedKey, next.parsedKey)
          : null,
      relationToFirstPreChorus: keyRelationOf(
        first?.parsedKey ?? null,
        section.parsedKey,
      ),
      tonicShiftFromFirstPreChorus:
        first?.parsedKey && section.parsedKey
          ? intervalSemitones(
              first.parsedKey.tonicPitchClass,
              section.parsedKey.tonicPitchClass,
            )
          : null,
    });
  });
  const nonPreIdentities = new Set<string>();
  for (const section of sections) {
    if (!section.isPreChorus) {
      for (const id of section.chordIdentities) nonPreIdentities.add(id);
    }
  }
  const chordUsesMap = new Map<string, PreChorusChordUse>();
  for (const section of pre) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      const use = chordUsesMap.get(identity);
      if (use) {
        use.count += 1;
        if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      } else {
        chordUsesMap.set(identity, { identity, symbols: [symbol], count: 1 });
      }
    });
  }
  const sharedIdentities = (
    section: PreChorusSection,
    other: PreChorusSection | undefined,
  ): number | null => {
    if (other === undefined) return null;
    if (section.chords.length === 0 || other.chords.length === 0) return null;
    const otherIds = new Set(other.chordIdentities);
    return new Set(section.chordIdentities.filter((id) => otherIds.has(id)))
      .size;
  };
  const perPreChorusChords: PreChorusChordDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const next = sections[at + 1];
    perPreChorusChords.push({
      preChorusOrdinal: perPreChorusChords.length,
      sectionIndex: section.index,
      chords: [...section.chords],
      identities: [...section.chordIdentities],
      sharedSymbols: section.chords.filter((_, i) =>
        nonPreIdentities.has(section.chordIdentities[i]),
      ),
      preChorusOnlySymbols: section.chords.filter(
        (_, i) => !nonPreIdentities.has(section.chordIdentities[i]),
      ),
      sequenceRelationToFirstPreChorus:
        first === undefined
          ? "unstated"
          : chordSequenceRelationOf(first, section),
      sharedIdentitiesWithPrevious: sharedIdentities(
        section,
        sections[at - 1],
      ),
      sharedIdentitiesWithNextChorus:
        next?.kind === "chorus" ? sharedIdentities(section, next) : null,
    });
  });
  return {
    preChorusesStatingKey: pre.filter((s) => s.key !== null).length,
    distinctPreChorusKeys: keyUsesMap.size,
    keyUses: [...keyUsesMap.values()].sort(
      (a, b) => b.count - a.count || a.stated.localeCompare(b.stated),
    ),
    perPreChorusKey,
    returnsDifferentTonicFromFirst: perPreChorusKey
      .slice(1)
      .filter((d) => d.relationToFirstPreChorus === "different-tonic")
      .length,
    preChorusesStatingChords: pre.filter((s) => s.chords.length > 0).length,
    totalPreChorusChords: pre.reduce((sum, s) => sum + s.chords.length, 0),
    distinctPreChorusChords: chordUsesMap.size,
    chordUses: [...chordUsesMap.values()]
      .sort((a, b) => b.count - a.count || a.identity.localeCompare(b.identity))
      .slice(0, MAX_PRECHORUS_CHORDS_LISTED),
    perPreChorusChords,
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
  preChorusOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** This pre-chorus minus the previous written section, as stated. */
  deltaFromPrevious: number | null;
  /** The next written section minus this pre-chorus, as stated. */
  deltaToNext: number | null;
  /** The following chorus minus this pre-chorus; null where none is. */
  deltaToFollowingChorus: number | null;
  deltaFromFirstPreChorus: number | null;
  directionFromPrevious: ContrastDirection;
  directionToNext: ContrastDirection;
  directionToFollowingChorus: ContrastDirection | null;
}

export interface NumericContrast {
  channel: "intensity" | "bpm" | "layers";
  statedPreChoruses: number;
  statedSections: number;
  preChorusMean: number | null;
  nonPreChorusMean: number | null;
  verseMean: number | null;
  chorusMean: number | null;
  buildMean: number | null;
  /** Mean of the stated step into / out of the pre-choruses. */
  meanDeltaFromPrevious: number | null;
  meanDeltaToNext: number | null;
  meanDeltaToFollowingChorus: number | null;
  /** Stated steps into the following chorus, by direction. */
  intoChorusRising: number;
  intoChorusFalling: number;
  intoChorusSame: number;
  intoChorusUnstated: number;
  perPreChorus: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly PreChorusSection[],
  channel: NumericContrast["channel"],
  pick: (section: PreChorusSection) => number | null,
): NumericContrast {
  const valuesOf = (list: readonly PreChorusSection[]) =>
    list.map(pick).filter((v): v is number => v !== null);
  const pre = sections.filter((s) => s.isPreChorus);
  const firstValue = pre[0] ? pick(pre[0]) : null;
  const perPreChorus: NumericContrastDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const value = pick(section);
    const previous = sections[at - 1] ? pick(sections[at - 1]) : null;
    const nextSection = sections[at + 1];
    const next = nextSection ? pick(nextSection) : null;
    const delta = (a: number | null, b: number | null) =>
      a === null || b === null ? null : round4(a - b);
    const deltaToFollowingChorus =
      nextSection?.kind === "chorus" ? delta(next, value) : null;
    perPreChorus.push({
      preChorusOrdinal: perPreChorus.length,
      sectionIndex: section.index,
      value,
      deltaFromPrevious: delta(value, previous),
      deltaToNext: delta(next, value),
      deltaToFollowingChorus,
      deltaFromFirstPreChorus: delta(value, firstValue),
      directionFromPrevious: directionOf(delta(value, previous)),
      directionToNext: directionOf(delta(next, value)),
      directionToFollowingChorus:
        nextSection?.kind === "chorus"
          ? directionOf(deltaToFollowingChorus)
          : null,
    });
  });
  const deltas = (pickDelta: (d: NumericContrastDetail) => number | null) =>
    perPreChorus
      .map(pickDelta)
      .filter((v): v is number => v !== null);
  const intoChorus = perPreChorus.filter(
    (d) => d.directionToFollowingChorus !== null,
  );
  return {
    channel,
    statedPreChoruses: valuesOf(pre).length,
    statedSections: valuesOf(sections).length,
    preChorusMean: mean(valuesOf(pre)),
    nonPreChorusMean: mean(
      valuesOf(sections.filter((s) => !s.isPreChorus)),
    ),
    verseMean: mean(valuesOf(sections.filter((s) => s.kind === "verse"))),
    chorusMean: mean(valuesOf(sections.filter((s) => s.kind === "chorus"))),
    buildMean: mean(valuesOf(sections.filter((s) => s.kind === "build"))),
    meanDeltaFromPrevious: mean(deltas((d) => d.deltaFromPrevious)),
    meanDeltaToNext: mean(deltas((d) => d.deltaToNext)),
    meanDeltaToFollowingChorus: mean(
      deltas((d) => d.deltaToFollowingChorus),
    ),
    intoChorusRising: intoChorus.filter(
      (d) => d.directionToFollowingChorus === "rising",
    ).length,
    intoChorusFalling: intoChorus.filter(
      (d) => d.directionToFollowingChorus === "falling",
    ).length,
    intoChorusSame: intoChorus.filter(
      (d) => d.directionToFollowingChorus === "same",
    ).length,
    intoChorusUnstated: intoChorus.filter(
      (d) => d.directionToFollowingChorus === "unstated",
    ).length,
    perPreChorus,
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

function attributionRelation(
  firstKey: string | null,
  secondKey: string | null,
): AttributionRelation {
  if (firstKey === null || secondKey === null) return "unstated";
  return firstKey === secondKey ? "same" : "different";
}

export interface AttributionDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToNext: AttributionRelation;
  relationToFollowingChorus: AttributionRelation | null;
  relationToFirstPreChorus: AttributionRelation;
}

export interface AttributionContrast {
  channel: "voice" | "role";
  statedPreChoruses: number;
  /** Values as written in pre-choruses, first-appearance order. */
  distinctPreChorusValues: string[];
  distinctValues: string[];
  /** Pre-choruses whose stated value appears in no other section. */
  preChorusesWithPreChorusOnlyValue: number;
  perPreChorus: AttributionDetail[];
}

function buildAttribution(
  sections: readonly PreChorusSection[],
  channel: AttributionContrast["channel"],
  pick: (s: PreChorusSection) => string | null,
  pickKey: (s: PreChorusSection) => string | null,
): AttributionContrast {
  const pre = sections.filter((s) => s.isPreChorus);
  const distinctOf = (list: readonly PreChorusSection[]) => {
    const seen = new Map<string, string>();
    for (const section of list) {
      const value = pick(section);
      const key = pickKey(section);
      if (value !== null && key !== null && !seen.has(key)) {
        seen.set(key, value);
      }
    }
    return [...seen.values()];
  };
  const nonPreKeys = new Set(
    sections
      .filter((s) => !s.isPreChorus)
      .map(pickKey)
      .filter((k): k is string => k !== null),
  );
  const firstKey = pre[0] ? pickKey(pre[0]) : null;
  const perPreChorus: AttributionDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const key = pickKey(section);
    const next = sections[at + 1];
    perPreChorus.push({
      preChorusOrdinal: perPreChorus.length,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: attributionRelation(
        sections[at - 1] ? pickKey(sections[at - 1]) : null,
        key,
      ),
      relationToNext: attributionRelation(
        key,
        next ? pickKey(next) : null,
      ),
      relationToFollowingChorus:
        next?.kind === "chorus"
          ? attributionRelation(key, pickKey(next))
          : null,
      relationToFirstPreChorus: attributionRelation(firstKey, key),
    });
  });
  return {
    channel,
    statedPreChoruses: pre.filter((s) => pick(s) !== null).length,
    distinctPreChorusValues: distinctOf(pre),
    distinctValues: distinctOf(sections),
    preChorusesWithPreChorusOnlyValue: pre.filter((s) => {
      const key = pickKey(s);
      return key !== null && !nonPreKeys.has(key);
    }).length,
    perPreChorus,
  };
}

export interface PreChorusNameUse {
  name: string;
  count: number;
}

export interface PreChorusNameDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  names: string[];
  /**
   * Names entering / leaving against the previous section, and
   * entering / leaving into the next section. Each pair is null
   * where either side states no names: an unstated list says
   * nothing about what plays.
   */
  enteringFromPrevious: string[] | null;
  leavingFromPrevious: string[] | null;
  enteringIntoNext: string[] | null;
  leavingIntoNext: string[] | null;
  enteringIntoFollowingChorus: string[] | null;
  leavingIntoFollowingChorus: string[] | null;
}

export interface NameContrast {
  channel: "instruments" | "cues";
  statedPreChoruses: number;
  distinctPreChorusNames: number;
  nameUses: PreChorusNameUse[];
  perPreChorus: PreChorusNameDetail[];
}

function buildNameContrast(
  sections: readonly PreChorusSection[],
  channel: NameContrast["channel"],
  pick: (s: PreChorusSection) => string[],
  pickKeys: (s: PreChorusSection) => string[],
): NameContrast {
  const pre = sections.filter((s) => s.isPreChorus);
  const uses = new Map<string, PreChorusNameUse>();
  for (const section of pre) {
    pick(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      const use = uses.get(key);
      if (use) use.count += 1;
      else uses.set(key, { name, count: 1 });
    });
  }
  const entering = (
    from: PreChorusSection | undefined,
    to: PreChorusSection | undefined,
  ): string[] | null => {
    if (from === undefined || to === undefined) return null;
    if (pick(from).length === 0 || pick(to).length === 0) return null;
    const fromKeys = new Set(pickKeys(from));
    return pick(to).filter((_, i) => !fromKeys.has(pickKeys(to)[i]));
  };
  const leaving = (
    from: PreChorusSection | undefined,
    to: PreChorusSection | undefined,
  ): string[] | null => entering(to, from);
  const perPreChorus: PreChorusNameDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    perPreChorus.push({
      preChorusOrdinal: perPreChorus.length,
      sectionIndex: section.index,
      names: [...pick(section)],
      enteringFromPrevious: entering(previous, section),
      leavingFromPrevious: leaving(previous, section),
      enteringIntoNext: entering(section, next),
      leavingIntoNext: leaving(section, next),
      enteringIntoFollowingChorus:
        next?.kind === "chorus" ? entering(section, next) : null,
      leavingIntoFollowingChorus:
        next?.kind === "chorus" ? leaving(section, next) : null,
    });
  });
  return {
    channel,
    statedPreChoruses: pre.filter((s) => pick(s).length > 0).length,
    distinctPreChorusNames: uses.size,
    nameUses: [...uses.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, MAX_PRECHORUS_NAMES_LISTED),
    perPreChorus,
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

function buildContrast(
  sections: readonly PreChorusSection[],
): ContrastReading {
  return {
    intensity: buildNumericContrast(sections, "intensity", (s) => s.intensity),
    bpm: buildNumericContrast(sections, "bpm", (s) => s.bpm),
    layers: buildNumericContrast(sections, "layers", (s) => s.layerCount),
    voice: buildAttribution(sections, "voice", (s) => s.voice, (s) => s.voiceKey),
    role: buildAttribution(sections, "role", (s) => s.role, (s) => s.roleKey),
    instruments: buildNameContrast(
      sections, "instruments", (s) => s.instruments, (s) => s.instrumentKeys,
    ),
    cues: buildNameContrast(
      sections, "cues", (s) => s.cues, (s) => s.cueKeys,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Returns: each pre-chorus against the first and the one before       */
/* ------------------------------------------------------------------ */

export type PreChorusWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface PreChorusReturnComparison {
  wordingRelation: PreChorusWordingRelation;
  sharedDistinctWords: number | null;
  addedDistinctWords: string[];
  droppedDistinctWords: string[];
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  barsDifference: number | null;
  beatsDifference: number | null;
  secondsDifference: number | null;
  linesDifference: number | null;
  wordsDifference: number | null;
  repeatCountDifference: number;
  keyRelation: KeyRelation;
  tonicShiftFromReference: number | null;
  chordSequenceRelation: ChordSequenceRelation;
  sharedChordCount: number | null;
  newChordCount: number | null;
  droppedChordCount: number | null;
  voiceRelation: AttributionRelation;
  roleRelation: AttributionRelation;
  intensityDifference: number | null;
  bpmDifference: number | null;
  layerDifference: number | null;
  labelRelation: "same-label" | "different-label";
}

export interface PreChorusReturn {
  preChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Against the first stated pre-chorus; null for the first itself. */
  vsFirst: PreChorusReturnComparison | null;
  /** Against the pre-chorus before it; null for the first itself. */
  vsPrevious: PreChorusReturnComparison | null;
}

export interface ReturnsReading {
  returns: PreChorusReturn[];
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  unstatedWordingReturns: number;
  /** Null where fewer than two pre-choruses state wording. */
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

function compareReturn(
  reference: PreChorusSection,
  section: PreChorusSection,
): PreChorusReturnComparison {
  const bothWording =
    reference.words.length > 0 && section.words.length > 0;
  const referenceWords = new Set(reference.words);
  const sectionWords = new Set(section.words);
  const shared = [...sectionWords].filter((w) => referenceWords.has(w));
  let wordingRelation: PreChorusWordingRelation;
  if (!bothWording) wordingRelation = "unstated";
  else if (exactTextKey(reference) === exactTextKey(section)) {
    wordingRelation = "exact";
  } else if (reference.words.join(" ") === section.words.join(" ")) {
    wordingRelation = "normalized-equal";
  } else if (shared.length > 0) wordingRelation = "shared-words";
  else wordingRelation = "no-shared-words";
  const difference = (a: number | null, b: number | null) =>
    a === null || b === null ? null : round4(a - b);
  const bothChords = reference.chords.length > 0 && section.chords.length > 0;
  const referenceChords = new Set(reference.chordIdentities);
  const sectionChords = new Set(section.chordIdentities);
  return {
    wordingRelation,
    sharedDistinctWords: bothWording ? shared.length : null,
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
    barsDifference: difference(section.bars, reference.bars),
    beatsDifference: difference(section.beats, reference.beats),
    secondsDifference: difference(
      section.durationSeconds,
      reference.durationSeconds,
    ),
    linesDifference: difference(section.lineCount, reference.lineCount),
    wordsDifference: difference(section.wordCount, reference.wordCount),
    repeatCountDifference: section.repeatCount - reference.repeatCount,
    keyRelation: keyRelationOf(reference.parsedKey, section.parsedKey),
    tonicShiftFromReference:
      reference.parsedKey && section.parsedKey
        ? intervalSemitones(
            reference.parsedKey.tonicPitchClass,
            section.parsedKey.tonicPitchClass,
          )
        : null,
    chordSequenceRelation: chordSequenceRelationOf(reference, section),
    sharedChordCount: bothChords
      ? [...sectionChords].filter((id) => referenceChords.has(id)).length
      : null,
    newChordCount: bothChords
      ? [...sectionChords].filter((id) => !referenceChords.has(id)).length
      : null,
    droppedChordCount: bothChords
      ? [...referenceChords].filter((id) => !sectionChords.has(id)).length
      : null,
    voiceRelation: attributionRelation(reference.voiceKey, section.voiceKey),
    roleRelation: attributionRelation(reference.roleKey, section.roleKey),
    intensityDifference: difference(section.intensity, reference.intensity),
    bpmDifference: difference(section.bpm, reference.bpm),
    layerDifference: difference(section.layerCount, reference.layerCount),
    labelRelation:
      reference.labelKey === section.labelKey
        ? "same-label"
        : "different-label",
  };
}

function buildReturns(
  sections: readonly PreChorusSection[],
): ReturnsReading {
  const pre = sections.filter((s) => s.isPreChorus);
  const returns: PreChorusReturn[] = pre.map((section, ordinal) => ({
    preChorusOrdinal: ordinal,
    sectionIndex: section.index,
    label: section.label,
    vsFirst: ordinal === 0 ? null : compareReturn(pre[0], section),
    vsPrevious:
      ordinal === 0 ? null : compareReturn(pre[ordinal - 1], section),
  }));
  const vsFirst = returns
    .map((r) => r.vsFirst)
    .filter((c): c is PreChorusReturnComparison => c !== null);
  const statedWording = vsFirst.filter(
    (c) => c.wordingRelation !== "unstated",
  );
  const withWording = pre.filter((s) => s.words.length > 0);
  return {
    returns,
    exactReturns: vsFirst.filter((c) => c.wordingRelation === "exact")
      .length,
    normalizedEqualReturns: vsFirst.filter(
      (c) => c.wordingRelation === "normalized-equal",
    ).length,
    variedReturns: vsFirst.filter(
      (c) =>
        c.wordingRelation === "shared-words" ||
        c.wordingRelation === "no-shared-words",
    ).length,
    unstatedWordingReturns: vsFirst.filter(
      (c) => c.wordingRelation === "unstated",
    ).length,
    allReturnsExact:
      statedWording.length === 0
        ? null
        : statedWording.every((c) => c.wordingRelation === "exact"),
    allReturnsNormalizedEqual:
      statedWording.length === 0
        ? null
        : statedWording.every(
            (c) =>
              c.wordingRelation === "exact" ||
              c.wordingRelation === "normalized-equal",
          ),
    distinctExactTexts: new Set(withWording.map(exactTextKey)).size,
    distinctNormalizedTexts: new Set(
      withWording.map((s) => s.words.join(" ")),
    ).size,
    sameBarsAsFirstCount: vsFirst.filter((c) => c.barsDifference === 0)
      .length,
    longerThanFirstCount: vsFirst.filter(
      (c) => c.barsDifference !== null && c.barsDifference > 0,
    ).length,
    shorterThanFirstCount: vsFirst.filter(
      (c) => c.barsDifference !== null && c.barsDifference < 0,
    ).length,
    keyChangeReturns: vsFirst.filter(
      (c) => c.keyRelation === "different-tonic",
    ).length,
    voiceChangeReturns: vsFirst.filter((c) => c.voiceRelation === "different")
      .length,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors and arrivals                                              */
/* ------------------------------------------------------------------ */

export interface PreChorusNeighborDetail {
  preChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  previousKind: SectionKindName | null;
  nextKind: SectionKindName | null;
  previousLabel: string | null;
  nextLabel: string | null;
  versePreChorusChorus: boolean;
}

export interface NeighborReading {
  details: PreChorusNeighborDetail[];
  preChorusesAfterVerse: number;
  preChorusesAfterChorus: number;
  preChorusesAfterBuild: number;
  preChorusesBeforeChorus: number;
  preChorusesBeforeVerse: number;
  preChorusesBeforeBridge: number;
  preChorusesOpening: number;
  preChorusesClosing: number;
  /** Verse immediately before, chorus immediately after. */
  versePreChorusChorusArrivals: number;
  previousKindUses: PreChorusKindUse[];
  nextKindUses: PreChorusKindUse[];
  /** Choruses whose immediately preceding section is a pre-chorus. */
  chorusesPrecededByPreChorus: number;
  chorusCount: number;
  shareOfChorusesPrecededByPreChorus: number | null;
  /** Verses whose immediately following section is a pre-chorus. */
  versesFollowedByPreChorus: number;
  verseCount: number;
  shareOfVersesFollowedByPreChorus: number | null;
  shareOfPreChorusesBeforeChorus: number | null;
  shareOfPreChorusesAfterVerse: number | null;
}

function neighborKindUses(
  kinds: readonly (SectionKindName | null)[],
  labels: readonly (string | null)[],
): PreChorusKindUse[] {
  const byKind = new Map<SectionKindName, PreChorusKindUse>();
  kinds.forEach((kind, i) => {
    if (kind === null) return;
    let use = byKind.get(kind);
    if (use === undefined) {
      use = { kind, count: 0, playedCount: 0, labels: [] };
      byKind.set(kind, use);
    }
    use.count += 1;
    use.playedCount += 1;
    const label = labels[i];
    if (label !== null && !use.labels.includes(label)) use.labels.push(label);
  });
  return [...byKind.values()];
}

function buildNeighbors(
  sections: readonly PreChorusSection[],
): NeighborReading {
  const details: PreChorusNeighborDetail[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    details.push({
      preChorusOrdinal: details.length,
      sectionIndex: section.index,
      label: section.label,
      previousKind: sections[at - 1]?.kind ?? null,
      nextKind: sections[at + 1]?.kind ?? null,
      previousLabel: sections[at - 1]?.label ?? null,
      nextLabel: sections[at + 1]?.label ?? null,
      versePreChorusChorus:
        sections[at - 1]?.kind === "verse" &&
        sections[at + 1]?.kind === "chorus",
    });
  });
  const choruses = sections.filter((s) => s.kind === "chorus");
  const verses = sections.filter((s) => s.kind === "verse");
  const preceded = sections.filter(
    (s, at) => s.kind === "chorus" && sections[at - 1]?.isPreChorus,
  ).length;
  const followed = sections.filter(
    (s, at) => s.kind === "verse" && sections[at + 1]?.isPreChorus,
  ).length;
  const countPrevious = (kind: SectionKindName) =>
    details.filter((d) => d.previousKind === kind).length;
  const countNext = (kind: SectionKindName) =>
    details.filter((d) => d.nextKind === kind).length;
  return {
    details,
    preChorusesAfterVerse: countPrevious("verse"),
    preChorusesAfterChorus: countPrevious("chorus"),
    preChorusesAfterBuild: countPrevious("build"),
    preChorusesBeforeChorus: countNext("chorus"),
    preChorusesBeforeVerse: countNext("verse"),
    preChorusesBeforeBridge: countNext("bridge"),
    preChorusesOpening: details.filter((d) => d.previousKind === null)
      .length,
    preChorusesClosing: details.filter((d) => d.nextKind === null).length,
    versePreChorusChorusArrivals: details.filter(
      (d) => d.versePreChorusChorus,
    ).length,
    previousKindUses: neighborKindUses(
      details.map((d) => d.previousKind),
      details.map((d) => d.previousLabel),
    ),
    nextKindUses: neighborKindUses(
      details.map((d) => d.nextKind),
      details.map((d) => d.nextLabel),
    ),
    chorusesPrecededByPreChorus: preceded,
    chorusCount: choruses.length,
    shareOfChorusesPrecededByPreChorus: ratio(preceded, choruses.length),
    versesFollowedByPreChorus: followed,
    verseCount: verses.length,
    shareOfVersesFollowedByPreChorus: ratio(followed, verses.length),
    shareOfPreChorusesBeforeChorus: ratio(
      countNext("chorus"),
      details.length,
    ),
    shareOfPreChorusesAfterVerse: ratio(
      countPrevious("verse"),
      details.length,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Material stated earlier, outside a pre-chorus                       */
/* ------------------------------------------------------------------ */

export interface PreChorusMaterialEcho {
  preChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Earlier non-pre-chorus sections with this exact wording. */
  exactWordingEchoCount: number;
  exactWordingEchoes: PreChorusNeighborRef[];
  /** Earlier non-pre-chorus sections with this chord sequence. */
  chordSequenceEchoCount: number;
  chordSequenceEchoes: PreChorusNeighborRef[];
}

function buildMaterialEchoes(
  sections: readonly PreChorusSection[],
): PreChorusMaterialEcho[] {
  const echoes: PreChorusMaterialEcho[] = [];
  sections.forEach((section, at) => {
    if (!section.isPreChorus) return;
    const earlier = sections.slice(0, at).filter((s) => !s.isPreChorus);
    const wording = earlier.filter(
      (s) =>
        section.text !== "" &&
        s.text !== "" &&
        exactTextKey(s) === exactTextKey(section),
    );
    const chords = earlier.filter(
      (s) =>
        section.chords.length > 0 &&
        s.chordIdentities.join(" ") === section.chordIdentities.join(" "),
    );
    echoes.push({
      preChorusOrdinal: echoes.length,
      sectionIndex: section.index,
      label: section.label,
      exactWordingEchoCount: wording.length,
      exactWordingEchoes: wording
        .slice(0, MAX_PRECHORUS_ECHOES_LISTED)
        .map((s) => neighborRef(s) as PreChorusNeighborRef),
      chordSequenceEchoCount: chords.length,
      chordSequenceEchoes: chords
        .slice(0, MAX_PRECHORUS_ECHOES_LISTED)
        .map((s) => neighborRef(s) as PreChorusNeighborRef),
    });
  });
  return echoes;
}

/* ------------------------------------------------------------------ */
/* Named shapes: exact matches, every match listed                     */
/* ------------------------------------------------------------------ */

export interface NamedPreChorusShape {
  id: string;
  name: string;
  definition: string;
}

export const NAMED_PRECHORUS_SHAPES: readonly NamedPreChorusShape[] = [
  { id: "no-pre-chorus", name: "no pre-chorus",
    definition: "the written sequence states sections and none is labeled pre-chorus or build-up to chorus, or stated kind pre-chorus" },
  { id: "single-pre-chorus", name: "single pre-chorus",
    definition: "exactly one written pre-chorus" },
  { id: "multiple-pre-choruses", name: "multiple pre-choruses",
    definition: "two or more written pre-choruses" },
  { id: "pre-chorus-only-section", name: "pre-chorus as the only section",
    definition: "the written sequence is one pre-chorus and nothing else" },
  { id: "verse-prechorus-chorus-arrival", name: "verse–pre-chorus–chorus arrival",
    definition: "at least one pre-chorus stands with a verse immediately before it and a chorus immediately after it" },
  { id: "every-chorus-preceded-by-pre-chorus", name: "every chorus preceded by a pre-chorus",
    definition: "at least one chorus is written and every chorus has a pre-chorus immediately before it" },
  { id: "every-pre-chorus-before-chorus", name: "every pre-chorus before a chorus",
    definition: "at least one pre-chorus is written and every pre-chorus has a chorus immediately after it" },
  { id: "every-pre-chorus-after-verse", name: "every pre-chorus after a verse",
    definition: "at least one pre-chorus is written and every pre-chorus has a verse immediately before it" },
  { id: "build-up-to-chorus-label", name: "build-up-to-chorus label",
    definition: "at least one pre-chorus carries an explicit build-up-to-chorus label as written" },
  { id: "generic-build-beside-pre-chorus", name: "generic build beside a pre-chorus",
    definition: "at least one generic build section and at least one pre-chorus are written, counted as their own kinds" },
  { id: "pre-chorus-opens-song", name: "pre-chorus opens the sequence",
    definition: "the first written section is a pre-chorus" },
  { id: "pre-chorus-closes-song", name: "pre-chorus closes the sequence",
    definition: "the last written section is a pre-chorus" },
  { id: "consecutive-pre-choruses", name: "consecutive pre-choruses",
    definition: "two written pre-choruses stand with no section between them" },
  { id: "evenly-spaced-returns", name: "evenly spaced returns",
    definition: "at least two gaps between successive pre-choruses, every gap the same written section count" },
  { id: "exact-returns", name: "exact returns",
    definition: "at least one return states wording and every stated return matches the first pre-chorus exactly as written" },
  { id: "varied-return", name: "varied return",
    definition: "at least one return states wording that differs from the first pre-chorus beyond case, punctuation, and spacing" },
  { id: "final-pre-chorus-longer", name: "final pre-chorus longer in stated bars",
    definition: "at least two pre-choruses state bars and the last stated bar count is larger than the first" },
  { id: "final-pre-chorus-shorter", name: "final pre-chorus shorter in stated bars",
    definition: "at least two pre-choruses state bars and the last stated bar count is smaller than the first" },
  { id: "pre-chorus-stated-repeat", name: "pre-chorus with a stated repeat",
    definition: "at least one pre-chorus states a repeat count above one play" },
  { id: "two-bar-pre-chorus", name: "two-bar pre-chorus",
    definition: "at least one pre-chorus states a length of two bars" },
  { id: "four-bar-pre-chorus", name: "four-bar pre-chorus",
    definition: "at least one pre-chorus states a length of four bars" },
  { id: "eight-bar-pre-chorus", name: "eight-bar pre-chorus",
    definition: "at least one pre-chorus states a length of eight bars" },
  { id: "pre-chorus-without-stated-wording", name: "pre-chorus without stated wording",
    definition: "at least one pre-chorus states no wording; the wording may simply not be written down" },
  { id: "title-phrase-in-pre-chorus", name: "title phrase in a pre-chorus",
    definition: "a stated title's whole normalized phrase appears in at least one pre-chorus's stated wording" },
  { id: "intensity-rises-into-chorus", name: "stated intensity rises into the chorus",
    definition: "at least one pre-chorus before a chorus states intensity on both sides and every such stated step rises" },
  { id: "key-change-return", name: "key-change return",
    definition: "at least one return states a key whose tonic differs from the first pre-chorus's stated tonic" },
  { id: "voice-change-return", name: "voice-change return",
    definition: "at least one return states a voice different from the first pre-chorus's stated voice" },
];

interface ShapeInputs {
  sections: readonly PreChorusSection[];
  context: PreChorusContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
}

function matchShapes(inputs: ShapeInputs): NamedPreChorusShape[] {
  const { sections, context, placement, length, wording, contrast } = inputs;
  const { returns, neighbors } = inputs;
  const pre = sections.filter((s) => s.isPreChorus);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-pre-chorus", sections.length > 0 && pre.length === 0);
  add("single-pre-chorus", pre.length === 1);
  add("multiple-pre-choruses", pre.length >= 2);
  add(
    "pre-chorus-only-section",
    sections.length === 1 && pre.length === 1,
  );
  add(
    "verse-prechorus-chorus-arrival",
    neighbors.versePreChorusChorusArrivals > 0,
  );
  add(
    "every-chorus-preceded-by-pre-chorus",
    neighbors.chorusCount > 0 &&
      neighbors.chorusesPrecededByPreChorus === neighbors.chorusCount,
  );
  add(
    "every-pre-chorus-before-chorus",
    pre.length > 0 && neighbors.preChorusesBeforeChorus === pre.length,
  );
  add(
    "every-pre-chorus-after-verse",
    pre.length > 0 && neighbors.preChorusesAfterVerse === pre.length,
  );
  add("build-up-to-chorus-label", context.buildUpToChorusLabelCount > 0);
  add(
    "generic-build-beside-pre-chorus",
    context.buildCount > 0 && pre.length > 0,
  );
  add("pre-chorus-opens-song", placement.openingRunLength > 0);
  add("pre-chorus-closes-song", placement.closingRunLength > 0);
  add("consecutive-pre-choruses", placement.consecutivePairs > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add(
    "exact-returns",
    returns.exactReturns > 0 && returns.allReturnsExact === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const barValues = length.measures.bars.preChorusValues;
  add(
    "final-pre-chorus-longer",
    barValues.length >= 2 &&
      barValues[barValues.length - 1] > barValues[0],
  );
  add(
    "final-pre-chorus-shorter",
    barValues.length >= 2 &&
      barValues[barValues.length - 1] < barValues[0],
  );
  add(
    "pre-chorus-stated-repeat",
    pre.some((s) => s.repeatCount > 1),
  );
  add("two-bar-pre-chorus", length.twoBarCount > 0);
  add("four-bar-pre-chorus", length.fourBarCount > 0);
  add("eight-bar-pre-chorus", length.eightBarCount > 0);
  add(
    "pre-chorus-without-stated-wording",
    wording.preChorusesWithoutStatedWording > 0,
  );
  add(
    "title-phrase-in-pre-chorus",
    wording.title.titlePhraseInPreChorus === true,
  );
  const intensity = contrast.intensity;
  const statedIntoChorus =
    intensity.intoChorusRising +
    intensity.intoChorusFalling +
    intensity.intoChorusSame;
  add(
    "intensity-rises-into-chorus",
    statedIntoChorus > 0 &&
      intensity.intoChorusRising === statedIntoChorus,
  );
  add("key-change-return", returns.keyChangeReturns > 0);
  add("voice-change-return", returns.voiceChangeReturns > 0);
  return NAMED_PRECHORUS_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface PreChorusReading {
  /** Written sections read. */
  sectionCount: number;
  /** Sections given, counting any past the cap. */
  requestedSections: number;
  truncated: boolean;
  /** Written pre-choruses. */
  preChorusCount: number;
  /** Sections / pre-choruses as played, stated repeats expanded. */
  expandedSectionCount: number;
  expandedPreChorusCount: number;
  sections: PreChorusSection[];
  preChoruses: PreChorusSection[];
  unread: UnreadPreChorusInput[];
  context: PreChorusContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
  materialEchoes: PreChorusMaterialEcho[];
  shapes: NamedPreChorusShape[];
  assumptions: string[];
  /** One descriptive sentence; names shapes and counts, not graded. */
  label: string;
}

function readingLabel(
  sections: readonly PreChorusSection[],
  placement: PlacementReading,
  length: LengthReading,
  neighbors: NeighborReading,
): string {
  if (sections.length === 0) {
    return (
      "No sections to read for a pre-chorus reading; nothing was " +
      "promoted and nothing is graded."
    );
  }
  const pre = sections.filter((s) => s.isPreChorus);
  if (pre.length === 0) {
    const kinds = [...new Set(sections.map((s) => s.kind))].join(", ");
    return (
      `No labeled pre-chorus or build-up-to-chorus section in ` +
      `${sections.length} written section${sections.length === 1 ? "" : "s"} ` +
      `(kinds: ${kinds}); verse, chorus, build, and other sections ` +
      "keep their own kinds and nothing was promoted. " +
      "Descriptive only, not graded."
    );
  }
  const first = placement.preChoruses[0];
  const at = sections.findIndex((s) => s.isPreChorus);
  const previous = sections[at - 1];
  const next = sections[at + 1];
  const between =
    previous && next
      ? `between ${previous.label} and ${next.label}`
      : previous
        ? `after ${previous.label}, closing the sequence`
        : next
          ? `opening the sequence, before ${next.label}`
          : "as the only section";
  const bars = length.measures.bars;
  const arrivals =
    neighbors.versePreChorusChorusArrivals > 0
      ? ` ${neighbors.versePreChorusChorusArrivals} verse–pre-chorus–chorus ` +
        `arrival${neighbors.versePreChorusChorusArrivals === 1 ? "" : "s"} as written.`
      : "";
  return (
    `${pre.length} pre-chorus${pre.length === 1 ? "" : "es"} ` +
    `(${[...new Set(pre.map((s) => `"${s.label}"`))].join(", ")}); ` +
    `the first at position ${at + 1} of ${sections.length}, ${between}; ` +
    `written bars stated for ${bars.statedPreChoruses} of ${pre.length} ` +
    `pre-choruses (known written total ${bars.knownPreChorusTotal} bars; ` +
    `played known total ${bars.playedKnownPreChorusTotal} bars).` +
    `${arrivals} Descriptive only, not graded.` +
    (first.buildUpToChorusLabel
      ? " The first carries a build-up-to-chorus label as written."
      : "")
  );
}

/**
 * Read the labeled pre-choruses in a stated section sequence. Pure:
 * the input is not mutated and equal inputs read equally. Only
 * labeled pre-chorus / build-up-to-chorus sections, or sections
 * stated kind "pre-chorus", count; lengths are stated lengths only;
 * written and played totals are kept apart throughout.
 */
export function describePreChorus(
  input: readonly PreChorusInput[] | string,
  options: PreChorusOptions = {},
): PreChorusReading {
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
  const neighbors = buildNeighbors(sections);
  const pre = sections.filter((s) => s.isPreChorus);
  return {
    sectionCount: sections.length,
    requestedSections: normalized.requestedSections,
    truncated: normalized.truncated,
    preChorusCount: pre.length,
    expandedSectionCount: sections.reduce(
      (sum, s) => sum + s.repeatCount, 0,
    ),
    expandedPreChorusCount: pre.reduce(
      (sum, s) => sum + s.repeatCount, 0,
    ),
    sections,
    preChoruses: pre,
    unread: normalized.unread,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    returns,
    neighbors,
    materialEchoes: buildMaterialEchoes(sections),
    shapes: matchShapes({
      sections, context, placement, length, wording, contrast,
      returns, neighbors,
    }),
    assumptions,
    label: readingLabel(sections, placement, length, neighbors),
  };
}

export const describePreChorusDepth = describePreChorus;
export const describeSongPreChorus = describePreChorus;

/* ------------------------------------------------------------------ */
/* Expansion and comparison                                            */
/* ------------------------------------------------------------------ */

export interface TransformedPreChorus {
  /** Played sections, repeats expanded, kinds unchanged. */
  sections: PreChorusSectionObject[];
  /** Played sections before the listing cap. */
  expandedCount: number;
  expandedPreChorusCount: number;
  truncated: boolean;
  description: string;
}

/**
 * Expand stated repeats into the played sequence. Each play keeps
 * its label and stated channels; the repeat count itself is spent.
 * Expansion changes no kind: a repeated verse or build stays its
 * own kind, and a pre-chorus play stays a pre-chorus.
 */
export function expandPreChorusRepeats(
  input: readonly PreChorusInput[] | string,
): TransformedPreChorus {
  const { sections } = normalize(input);
  const expandedCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedPreChorusCount = sections
    .filter((s) => s.isPreChorus)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const listed: PreChorusSectionObject[] = [];
  for (const section of sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (listed.length >= MAX_EXPANDED_PRECHORUS_SECTIONS) break;
      const object: PreChorusSectionObject = {
        label: section.label,
        kind: section.kind,
      };
      if (section.text !== "") object.text = section.text;
      if (section.bars !== null) object.bars = section.bars;
      if (section.beats !== null) object.beats = section.beats;
      if (section.durationSeconds !== null) {
        object.durationSeconds = section.durationSeconds;
      }
      if (section.lineCount !== null && section.lines.length === 0) {
        object.lines = section.lineCount;
      }
      if (section.wordCount !== null && section.words.length === 0) {
        object.words = section.wordCount;
      }
      if (section.intensity !== null) object.intensity = section.intensity;
      if (section.bpm !== null) object.bpm = section.bpm;
      if (section.key !== null) object.key = section.key;
      if (section.voice !== null) object.voice = section.voice;
      if (section.role !== null) object.role = section.role;
      if (section.chords.length > 0) object.chords = [...section.chords];
      if (section.instruments.length > 0) {
        object.instruments = [...section.instruments];
      } else if (section.layerCount !== null) {
        object.layers = section.layerCount;
      }
      if (section.cues.length > 0) object.cues = [...section.cues];
      listed.push(object);
    }
    if (listed.length >= MAX_EXPANDED_PRECHORUS_SECTIONS) break;
  }
  const truncated = expandedCount > listed.length;
  return {
    sections: listed,
    expandedCount,
    expandedPreChorusCount,
    truncated,
    description:
      `${expandedCount} played section${expandedCount === 1 ? "" : "s"}, ` +
      `${expandedPreChorusCount} of them pre-chorus ` +
      `play${expandedPreChorusCount === 1 ? "" : "s"}` +
      (truncated
        ? `; the listing is capped at ${MAX_EXPANDED_PRECHORUS_SECTIONS}`
        : "") +
      ". Descriptive only, not graded.",
  };
}

export interface PreChorusComparison {
  sectionCounts: [number, number];
  preChorusCounts: [number, number];
  samePreChorusCount: boolean;
  expandedPreChorusCounts: [number, number];
  firstPreChorusPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  knownPreChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  knownPlayedPreChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  versePreChorusChorusArrivals: [number, number];
  exactReturns: [number, number];
  variedReturns: [number, number];
  previousKindBeforeFirstPreChorus: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  nextKindAfterFirstPreChorus: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Pre-chorus-only words stated in both songs, sorted. */
  sharedPreChorusOnlyWords: string[];
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  shapesInBoth: string[];
  label: string;
}

/**
 * Compare two stated sequences by their pre-chorus readings. Pure
 * and descriptive: differences are stated as second minus first,
 * with no verdict on either sequence.
 */
export function comparePreChoruses(
  first: readonly PreChorusInput[] | string,
  second: readonly PreChorusInput[] | string,
  options: PreChorusOptions = {},
): PreChorusComparison {
  const a = describePreChorus(first, options);
  const b = describePreChorus(second, options);
  const difference = (x: number | null, y: number | null) =>
    x === null || y === null ? null : round4(y - x);
  const aShapes = a.shapes.map((s) => s.id);
  const bShapes = b.shapes.map((s) => s.id);
  const aOnlyWords = new Set(a.wording.preChorusOnlyWords);
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    preChorusCounts: [a.preChorusCount, b.preChorusCount],
    samePreChorusCount: a.preChorusCount === b.preChorusCount,
    expandedPreChorusCounts: [
      a.expandedPreChorusCount,
      b.expandedPreChorusCount,
    ],
    firstPreChorusPositionShares: {
      first: a.placement.firstPositionShare,
      second: b.placement.firstPositionShare,
      difference: difference(
        a.placement.firstPositionShare,
        b.placement.firstPositionShare,
      ),
    },
    knownPreChorusBars: {
      first: a.length.measures.bars.knownPreChorusTotal,
      second: b.length.measures.bars.knownPreChorusTotal,
      difference: round4(
        b.length.measures.bars.knownPreChorusTotal -
          a.length.measures.bars.knownPreChorusTotal,
      ),
    },
    knownPlayedPreChorusBars: {
      first: a.length.measures.bars.playedKnownPreChorusTotal,
      second: b.length.measures.bars.playedKnownPreChorusTotal,
      difference: round4(
        b.length.measures.bars.playedKnownPreChorusTotal -
          a.length.measures.bars.playedKnownPreChorusTotal,
      ),
    },
    versePreChorusChorusArrivals: [
      a.neighbors.versePreChorusChorusArrivals,
      b.neighbors.versePreChorusChorusArrivals,
    ],
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstPreChorus: [
      a.neighbors.details[0]?.previousKind ?? null,
      b.neighbors.details[0]?.previousKind ?? null,
    ],
    nextKindAfterFirstPreChorus: [
      a.neighbors.details[0]?.nextKind ?? null,
      b.neighbors.details[0]?.nextKind ?? null,
    ],
    sharedPreChorusOnlyWords: b.wording.preChorusOnlyWords
      .filter((w) => aOnlyWords.has(w))
      .sort(),
    shapesOnlyFirst: aShapes.filter((id) => !bShapes.includes(id)),
    shapesOnlySecond: bShapes.filter((id) => !aShapes.includes(id)),
    shapesInBoth: aShapes.filter((id) => bShapes.includes(id)),
    label:
      `First sequence: ${a.preChorusCount} pre-chorus` +
      `${a.preChorusCount === 1 ? "" : "es"} in ${a.sectionCount} written ` +
      `sections. Second sequence: ${b.preChorusCount} pre-chorus` +
      `${b.preChorusCount === 1 ? "" : "es"} in ${b.sectionCount} written ` +
      "sections. Descriptive only, not graded.",
  };
}
