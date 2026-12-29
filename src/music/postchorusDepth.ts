// VersoPad post-chorus reading (wave 29, lane 6).
//
// Descriptive reading of the post-chorus sections a writer has
// labeled, read inside the whole stated section sequence around
// them: where each post-chorus stands, what stands before and
// after it, whether the written sequence places it after a chorus
// and before a verse, an outro, or something else, how much of
// the stated song the post-choruses carry as written and as
// played, how each return stands against the first post-chorus
// and against the post-chorus before it — wording, stated length,
// key, chords, voice, role, instruments, and cues, each only
// where stated — and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the post-chorus companion to music/chorusDepth.ts (the
// labeled chorus and how it returns), music/prechorusDepth.ts
// (the labeled pre-chorus and the arrival it sits inside),
// music/verseDepth.ts, music/bridgeDepth.ts,
// music/structureDepth.ts (section order as a whole, where a
// post-chorus is one kind among many), and music/energyDepth.ts /
// music/tempoDepth.ts (stated intensity, layers, and tempo arcs).
// Here the subject is the labeled post-chorus and the exit from
// the chorus it sits inside, as written.
//
// Nothing here ranks a post-chorus. A song with no post-chorus, a
// post-chorus opening the song, a post-chorus that follows
// something other than a chorus, two post-choruses back to back,
// a post-chorus longer than its chorus, a post-chorus that
// changes its wording at every return, and a post-chorus with no
// stated wording are all ordinary shapes with traditions behind
// them; this module names the shape and the counts and leaves the
// writing to the writer. There is no target length, no required
// return count, and no verdict on where a post-chorus falls or
// what precedes or follows it.
//
// Honesty rules (same contract as music/chorusDepth.ts,
// music/prechorusDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled post-chorus (the
//     structureDepth post-chorus spellings: "Post-Chorus",
//     "Postchorus", "Post", with qualifiers and variant numbers)
//     or stated kind "post-chorus" for, is read as a post-chorus.
//     Nothing is promoted by position, repetition, falling stated
//     intensity, or wording alone: a verse, hook, refrain,
//     pre-chorus, chorus, drop, tag, coda, custom label, or
//     unlabeled passage standing after a chorus keeps its own
//     kind and is never folded into the post-chorus count, just
//     as a post-chorus is never folded into the chorus, hook, or
//     refrain count. A stated kind wins over the label in both
//     directions (a "Hook" stated kind "post-chorus" is a
//     post-chorus; a "Post-Chorus" stated kind "chorus" is not).
//   - Labels are kept verbatim. "Post-Chorus", "Final
//     Post-Chorus", "Post-Chorus 2", and "Post" share the
//     post-chorus kind and differ as labels; both facts are
//     reported.
//   - Lengths, starts, tempo, intensity, key, chords, voice,
//     role, instruments, layers, and cues are read only where
//     stated. A total that would need an unstated length is null,
//     with the known part reported separately and labeled as the
//     known part; no default post-chorus length, tempo, meter, or
//     song length is assumed. Seconds derived from stated bars or
//     beats at a stated tempo are labeled derived and kept
//     beside, never instead of, a stated duration.
//   - A post-chorus with no stated wording is described that
//     way, never as instrumental: wording may simply not have
//     been written down. Likewise an unstated instrument list
//     says nothing about what plays; instruments and cues are the
//     writer's own stated names, kept verbatim and matched
//     case-insensitively.
//   - startBar is a 1-based bar number as written in a score
//     (bar 1 opens the song); startBeat and startSeconds are
//     elapsed from the song's start. Position shares over the
//     section sequence count written sections; played shares,
//     gaps, and totals expand stated repeats and say so. The two
//     are never mixed in one number.
//   - Repeat counts state total plays ("Post-Chorus x2" is the
//     post-chorus played twice). The written sequence is the
//     reading's subject; the expanded sequence is available from
//     expandPostChorusRepeats and played totals are labeled as
//     played. A repeat count is a stated play count, not evidence
//     that a section is a post-chorus.
//   - Variation between returns is read as written, at two
//     depths for wording and both are reported: exact text (case
//     and punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated
//     post-chorus is the comparison reference for returns; that
//     is an ordering fact, not a claim that it is the original or
//     canonical form. Where a channel is unstated on either side
//     of a comparison, the comparison is unstated, not a claim of
//     sameness or of change. Post-chorus words are counted as
//     echoing only against stated non-post-chorus wording; where
//     the rest of the song states no wording, that comparison is
//     unstated, not a claim that no word echoes elsewhere.
//     Wording shared with a neighboring chorus is likewise read
//     only where both sides state wording.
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
export const MAX_POSTCHORUS_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_POSTCHORUS_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_POSTCHORUS_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_POSTCHORUS_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_POSTCHORUS_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_POSTCHORUS_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_POSTCHORUS_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_POSTCHORUS_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_POSTCHORUS_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_POSTCHORUS_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by post-chorus material. */
export const MAX_POSTCHORUS_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside post-chorus
 * wording. Past it, phrases are counted over the words read so
 * far and the reading says so.
 */
export const MAX_POSTCHORUS_PHRASE_WORDS_READ = 120_000;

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
export const normalizePostChorusWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function postChorusLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/**
 * True when a label as written is a post-chorus label: a
 * structureDepth post-chorus spelling ("Post-Chorus",
 * "Postchorus", "Post", with qualifiers and variant numbers). A
 * section merely standing after a chorus is not a post-chorus
 * label, and neither are a hook, refrain, drop, tag, or coda.
 */
export function isPostChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "post-chorus";
}

/** True when a label as written classifies as the chorus kind. */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/** True when a label as written classifies as the pre-chorus kind. */
export function isPreChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "pre-chorus";
}

/** True when a label as written classifies as the verse kind. */
export function isVerseLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "verse";
}

/** True when a label as written is a hook label. */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/** True when a label as written is a refrain label. */
export function isRefrainLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "refrain";
}

/** A stated key as read for a post-chorus section. */
export type ParsedPostChorusKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or
 * a bare tonic "A" (mode unstated, never assumed major). Returns
 * null when the text states no tonic this table can read; the
 * stated text is still kept verbatim on its section. The same
 * table bridgeDepth reads, so the two readings spell keys alike.
 */
export const parsePostChorusKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface PostChorusSectionObject {
  /** Label as written, e.g. "Post-Chorus", "Verse 2", "Rain Room". */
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
   * "chant", "sample", "spoken", "ad-libs". Read as stated names
   * only; no cue promotes a section to a post-chorus.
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
 * One section of the stated sequence: a label string
 * ("Post-Chorus", "Verse:16", "Post-Chorus x2"), or an object
 * carrying any of the channels. A bare number states no section
 * and is listed unread. An object with wording but no label or
 * kind is an unlabeled section — context, never a post-chorus,
 * wherever it stands.
 */
export type PostChorusInput = string | number | PostChorusSectionObject;

export interface PostChorusOptions {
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
  /** Stated song title, read against the post-chorus wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside
   * post-chorus wording. Default [2, 3, 4]; values outside 2–8
   * are set aside and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Chorus:8, Post-Chorus:4",
 * bracketed labels, arrows). Wording is not carried by this
 * form; use parsePostChorusDocument for a lyric document.
 */
export function parsePostChorusText(text: string): PostChorusSectionObject[] {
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
 * "[Post-Chorus]", "# Verse 1", "**Final Post-Chorus (4 bars)**",
 * a known label with a colon ("Post-Chorus:"), or a bare known
 * label in capitals ("POST-CHORUS") — start sections, and the
 * non-blank lines under each are kept as that section's wording.
 * A header may carry a bar count and a repeat the way structure
 * text does. Non-blank text before the first header is one
 * unlabeled opening section; a document with no headers is one
 * unlabeled section. Only sections the writer labeled
 * post-chorus are post-choruses in the reading; a hook, refrain,
 * drop, or unlabeled passage after a chorus keeps its own kind.
 */
export function parsePostChorusDocument(
  text: string,
): PostChorusSectionObject[] {
  const sections: PostChorusSectionObject[] = [];
  let current: { object: PostChorusSectionObject; lines: string[] } | null =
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

export interface PostChorusSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Post-Chorus 2" → 2). */
  variant: number | null;
  /** True only for the post-chorus kind, however it was stated. */
  isPostChorus: boolean;
  /** True when the label as written is a post-chorus label. */
  postChorusLabel: boolean;
  /** True when the label as written is a chorus label. */
  chorusLabel: boolean;
  /** True when the label as written is a pre-chorus label. */
  preChorusLabel: boolean;
  /** True when the label as written is a hook label. */
  hookLabel: boolean;
  /** True when the label as written is a refrain label. */
  refrainLabel: boolean;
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
  parsedKey: ParsedPostChorusKey | null;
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

export interface UnreadPostChorusInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: PostChorusSection[];
  unread: UnreadPostChorusInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function renderGiven(input: PostChorusInput): string {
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

function normalize(
  input: readonly PostChorusInput[] | string,
): Normalized {
  const given: readonly PostChorusInput[] =
    typeof input === "string" ? parsePostChorusText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_POSTCHORUS_SECTIONS;
  const read = truncated ? given.slice(0, MAX_POSTCHORUS_SECTIONS) : given;
  const sections: PostChorusSection[] = [];
  const unread: UnreadPostChorusInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_POSTCHORUS_SECTIONS} sections was counted, not read; ` +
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
    let object: PostChorusSectionObject | null;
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
    let kindSource: PostChorusSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_POSTCHORUS_SECTIONS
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
    const lines = postChorusLinesOf(text);
    const allWords = normalizePostChorusWords(text);
    const words = allWords.slice(0, MAX_POSTCHORUS_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parsePostChorusKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_POSTCHORUS_CHORDS_PER_SECTION);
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
      MAX_POSTCHORUS_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_POSTCHORUS_CUES_PER_SECTION);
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
      isPostChorus: kind === "post-chorus",
      postChorusLabel: isPostChorusLabel(label),
      chorusLabel: isChorusLabel(label),
      preChorusLabel: isPreChorusLabel(label),
      hookLabel: isHookLabel(label),
      refrainLabel: isRefrainLabel(label),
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

function resolveOptions(options: PostChorusOptions): ResolvedOptions {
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

export interface PostChorusKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface PostChorusContext {
  kindUses: PostChorusKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonPostChorusCount: number;
  chorusCount: number;
  preChorusCount: number;
  verseCount: number;
  hookCount: number;
  refrainCount: number;
  bridgeCount: number;
  introCount: number;
  outroCount: number;
  dropCount: number;
  tagCount: number;
  codaCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
  /** Post-chorus labels as written, in first-appearance order. */
  postChorusLabels: string[];
  /** Chorus labels as written, in first-appearance order. */
  chorusLabels: string[];
}

function buildContext(
  sections: readonly PostChorusSection[],
): PostChorusContext {
  const byKind = new Map<SectionKindName, PostChorusKindUse>();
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
      (kind) => byKind.get(kind) as PostChorusKindUse,
    ),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonPostChorusCount: sections.filter((s) => !s.isPostChorus).length,
    chorusCount: countOf("chorus"),
    preChorusCount: countOf("pre-chorus"),
    verseCount: countOf("verse"),
    hookCount: countOf("hook"),
    refrainCount: countOf("refrain"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    outroCount: countOf("outro"),
    dropCount: countOf("drop"),
    tagCount: countOf("tag"),
    codaCount: countOf("coda"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
    postChorusLabels: byKind.get("post-chorus")?.labels ?? [],
    chorusLabels: byKind.get("chorus")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement, spacing, and the chorus exit as written                  */
/* ------------------------------------------------------------------ */

export type PostChorusZone =
  | "opening-third"
  | "middle-third"
  | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function postChorusZoneOf(positionShare: number): PostChorusZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface PostChorusNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface PostChorusNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the post-chorus. */
  sectionsBetween: number;
}

export interface PostChorusPlacement {
  /** 0-based order among the post-choruses; 0 is the first stated. */
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this post-chorus. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last
   * is 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: PostChorusZone | null;
  /** True when this post-chorus is the first written section. */
  opensSong: boolean;
  /** True when this post-chorus is the last written section. */
  closesSong: boolean;
  /** Consecutive post-choruses this one stands in, and its place. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: PostChorusNeighborRef | null;
  next: PostChorusNeighborRef | null;
  /** The written neighbors, named as kinds. */
  previousIsChorus: boolean;
  nextIsVerse: boolean;
  nextIsOutro: boolean;
  nextIsChorus: boolean;
  /** Chorus immediately before and verse immediately after. */
  chorusPostChorusVerse: boolean;
  /** Chorus immediately before and outro immediately after. */
  chorusPostChorusOutro: boolean;
  nearestChorusBefore: PostChorusNearestKindRef | null;
  nearestChorusAfter: PostChorusNearestKindRef | null;
  nearestVerseAfter: PostChorusNearestKindRef | null;
  nearestVerseBefore: PostChorusNearestKindRef | null;
  nearestBridgeAfter: PostChorusNearestKindRef | null;
  /**
   * Written sections between the nearest earlier chorus and this
   * post-chorus; null where no chorus stands before it in the
   * written sequence. Zero is the chorus immediately before.
   */
  sectionsSincePreviousChorus: number | null;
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
   * Played length before this post-chorus, repeats expanded.
   * Each is null unless every earlier section states that
   * length; the known part is never presented as the whole.
   * Zero for a post-chorus opening the sequence.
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

export interface PostChorusGap {
  fromPostChorusOrdinal: number;
  toPostChorusOrdinal: number;
  /** Written sections standing between the two post-choruses. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  versesBetween: number;
  chorusesBetween: number;
  /**
   * Played length between the post-choruses, repeats expanded.
   * Each is null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  postChoruses: PostChorusPlacement[];
  firstPostChorusSectionIndex: number | null;
  lastPostChorusSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<PostChorusZone, number>;
  /** Spacing between successive post-choruses, in sequence order. */
  gaps: PostChorusGap[];
  /** Adjacent post-chorus pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive post-choruses in the sequence. */
  longestRunLength: number;
  /** Post-choruses standing in the opening / closing run. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first post-chorus / after the last,
   * written and played. Null where no post-chorus is stated.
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
  /** Written post-choruses over written sections. */
  postChorusShareOfSections: number | null;
  /** Played post-chorus sections over played sections. */
  playedPostChorusShare: number | null;
  /** Post-choruses with a chorus immediately before, as written. */
  afterChorusCount: number;
  /** Post-choruses with no chorus anywhere before, as written. */
  withoutEarlierChorusCount: number;
}

function neighborRef(
  section: PostChorusSection | undefined,
): PostChorusNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly PostChorusSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: PostChorusSection) => boolean,
): PostChorusNearestKindRef | null {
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
  sections: readonly PostChorusSection[],
  pick: (section: PostChorusSection) => number | null,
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
  sections: readonly PostChorusSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly PostChorusSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const postChoruses: PostChorusPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isPostChorus) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isPostChorus) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isPostChorus) runEnd += 1;
    const nearestChorusBefore = nearestKind(
      sections, at, -1, (s) => s.kind === "chorus",
    );
    postChoruses.push({
      postChorusOrdinal: postChoruses.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : postChorusZoneOf(positionShare),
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
      previousIsChorus: sections[at - 1]?.kind === "chorus",
      nextIsVerse: sections[at + 1]?.kind === "verse",
      nextIsOutro: sections[at + 1]?.kind === "outro",
      nextIsChorus: sections[at + 1]?.kind === "chorus",
      chorusPostChorusVerse:
        sections[at - 1]?.kind === "chorus" &&
        sections[at + 1]?.kind === "verse",
      chorusPostChorusOutro:
        sections[at - 1]?.kind === "chorus" &&
        sections[at + 1]?.kind === "outro",
      nearestChorusBefore,
      nearestChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "chorus",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestBridgeAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "bridge",
      ),
      sectionsSincePreviousChorus:
        nearestChorusBefore?.sectionsBetween ?? null,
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
  const postAts = sections
    .map((section, at) => (section.isPostChorus ? at : -1))
    .filter((at) => at >= 0);
  const gaps: PostChorusGap[] = [];
  for (let i = 1; i < postAts.length; i++) {
    const between = sections.slice(postAts[i - 1] + 1, postAts[i]);
    gaps.push({
      fromPostChorusOrdinal: i - 1,
      toPostChorusOrdinal: i,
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
  const zoneCounts: Record<PostChorusZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const post of postChoruses) {
    if (post.zone !== null) zoneCounts[post.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isPostChorus) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (
    closingRunLength < n &&
    sections[n - 1 - closingRunLength].isPostChorus
  ) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedPost = sections
    .filter((s) => s.isPostChorus)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = postAts[0];
  const lastAt = postAts[postAts.length - 1];
  return {
    postChoruses,
    firstPostChorusSectionIndex: postChoruses[0]?.sectionIndex ?? null,
    lastPostChorusSectionIndex:
      postChoruses[postChoruses.length - 1]?.sectionIndex ?? null,
    firstPositionShare: postChoruses[0]?.positionShare ?? null,
    lastPositionShare:
      postChoruses[postChoruses.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      postChoruses.length === 0
        ? 0
        : Math.max(...postChoruses.map((p) => p.runLength)),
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
    postChorusShareOfSections: ratio(postChoruses.length, n),
    playedPostChorusShare: ratio(playedPost, playedTotal),
    afterChorusCount: postChoruses.filter((p) => p.previousIsChorus).length,
    withoutEarlierChorusCount: postChoruses.filter(
      (p) => p.nearestChorusBefore === null,
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type PostChorusMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

const MEASURE_PICK: Readonly<
  Record<PostChorusMeasureUnit, (section: PostChorusSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly PostChorusMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface PostChorusMeasure {
  unit: PostChorusMeasureUnit;
  /** Sections / post-choruses stating this measure. */
  statedSections: number;
  statedPostChoruses: number;
  /** Every section states it, so the total is the stated total. */
  complete: boolean;
  /** Every post-chorus states it, so its total is whole. */
  postChorusComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownPostChorusTotal: number;
  /** Known sums with stated repeats expanded — played known part. */
  playedKnownTotal: number;
  playedKnownPostChorusTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Post-chorus written total; null unless every one states it. */
  postChorusTotal: number | null;
  /** Post-chorus played total; null unless every one states it. */
  playedPostChorusTotal: number | null;
  /** Known post-chorus sum over the known total, written/played. */
  postChorusShareOfKnown: number | null;
  playedPostChorusShareOfKnown: number | null;
  /** Post-chorus total over song total, where both are whole. */
  postChorusShareOfTotal: number | null;
  playedPostChorusShareOfTotal: number | null;
  meanSection: number | null;
  meanPostChorus: number | null;
  meanNonPostChorus: number | null;
  medianSection: number | null;
  medianPostChorus: number | null;
  minPostChorus: number | null;
  maxPostChorus: number | null;
  /** Mean post-chorus over mean section / chorus / verse / pre-chorus. */
  postChorusVsMeanSection: number | null;
  postChorusVsMeanChorus: number | null;
  postChorusVsMeanVerse: number | null;
  postChorusVsMeanPreChorus: number | null;
  /** First / last post-chorus's stated value, else null. */
  firstPostChorusValue: number | null;
  lastPostChorusValue: number | null;
  /** Stated post-chorus values in sequence order. */
  postChorusValues: number[];
}

export interface PostChorusSeconds {
  postChorusOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface PostChorusBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<PostChorusMeasureUnit, PostChorusMeasure>;
  /** Per post-chorus seconds, stated or derived and labeled. */
  postChorusSeconds: PostChorusSeconds[];
  /** Stated post-chorus bar lengths and how often each is written. */
  barLengthUses: PostChorusBarLengthUse[];
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  /**
   * Played bars before the first post-chorus, repeats expanded;
   * null unless every earlier section states bars, and where no
   * post-chorus is stated.
   */
  playedBarsBeforeFirstPostChorus: number | null;
  /**
   * Played bars from the nearest chorus before the first
   * post-chorus through that post-chorus, where that chorus
   * exists and every section in the span states bars; else null.
   */
  playedBarsPreviousChorusThroughFirstPostChorus: number | null;
}

function buildMeasure(
  sections: readonly PostChorusSection[],
  unit: PostChorusMeasureUnit,
): PostChorusMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const post = sections.filter((s) => s.isPostChorus);
  const statedPost = post.filter((s) => pick(s) !== null);
  const sum = (list: readonly PostChorusSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const values = (list: readonly PostChorusSection[]) =>
    list.map(pick).filter((v): v is number => v !== null);
  const complete = sections.length > 0 && stated.length === sections.length;
  const postComplete = post.length > 0 && statedPost.length === post.length;
  const knownTotal = sum(stated, false);
  const knownPost = sum(statedPost, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownPost = sum(statedPost, true);
  const meanPost = meanRaw(values(post));
  const vsMean = (kind: SectionKindName | null) => {
    const others =
      kind === null ? sections : sections.filter((s) => s.kind === kind);
    const otherMean = meanRaw(values(others));
    return meanPost === null || otherMean === null || otherMean === 0
      ? null
      : round4(meanPost / otherMean);
  };
  const postValues = values(post);
  return {
    unit,
    statedSections: stated.length,
    statedPostChoruses: statedPost.length,
    complete,
    postChorusComplete: postComplete,
    knownTotal,
    knownPostChorusTotal: knownPost,
    playedKnownTotal,
    playedKnownPostChorusTotal: playedKnownPost,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    postChorusTotal: postComplete ? knownPost : null,
    playedPostChorusTotal: postComplete ? playedKnownPost : null,
    postChorusShareOfKnown:
      knownTotal === 0 ? null : round4(knownPost / knownTotal),
    playedPostChorusShareOfKnown:
      playedKnownTotal === 0
        ? null
        : round4(playedKnownPost / playedKnownTotal),
    postChorusShareOfTotal:
      complete && postComplete && knownTotal !== 0
        ? round4(knownPost / knownTotal)
        : null,
    playedPostChorusShareOfTotal:
      complete && postComplete && playedKnownTotal !== 0
        ? round4(playedKnownPost / playedKnownTotal)
        : null,
    meanSection: mean(values(sections)),
    meanPostChorus: mean(postValues),
    meanNonPostChorus: mean(
      values(sections.filter((s) => !s.isPostChorus)),
    ),
    medianSection: median(values(sections)),
    medianPostChorus: median(postValues),
    minPostChorus: postValues.length === 0 ? null : Math.min(...postValues),
    maxPostChorus: postValues.length === 0 ? null : Math.max(...postValues),
    postChorusVsMeanSection: vsMean(null),
    postChorusVsMeanChorus: vsMean("chorus"),
    postChorusVsMeanVerse: vsMean("verse"),
    postChorusVsMeanPreChorus: vsMean("pre-chorus"),
    firstPostChorusValue: post[0] ? pick(post[0]) : null,
    lastPostChorusValue: post[post.length - 1]
      ? pick(post[post.length - 1])
      : null,
    postChorusValues: postValues,
  };
}

function buildLength(
  sections: readonly PostChorusSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = Object.fromEntries(
    MEASURE_UNITS.map((unit) => [unit, buildMeasure(sections, unit)]),
  ) as Record<PostChorusMeasureUnit, PostChorusMeasure>;
  const postChorusSeconds: PostChorusSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isPostChorus) continue;
    const bpm = section.bpm ?? resolved.bpm;
    if (section.durationSeconds !== null) {
      postChorusSeconds.push({
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: section.durationSeconds,
        source: "stated",
      });
    } else if (section.beats !== null && bpm !== null) {
      postChorusSeconds.push({
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: round4((section.beats / bpm) * 60),
        source: "beats-at-stated-tempo",
      });
    } else if (
      section.bars !== null &&
      bpm !== null &&
      resolved.beatsPerBar !== null
    ) {
      postChorusSeconds.push({
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        seconds: round4((section.bars * resolved.beatsPerBar / bpm) * 60),
        source: "bars-at-stated-tempo",
      });
    }
    ordinal += 1;
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isPostChorus && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const firstPostAt = sections.findIndex((s) => s.isPostChorus);
  let chorusThrough: number | null = null;
  if (firstPostAt >= 0) {
    let chorusAt = -1;
    for (let at = firstPostAt - 1; at >= 0; at -= 1) {
      if (sections[at].kind === "chorus") {
        chorusAt = at;
        break;
      }
    }
    if (chorusAt >= 0) {
      chorusThrough = playedLengthOf(
        sections.slice(chorusAt, firstPostAt + 1),
        (s) => s.bars,
      );
    }
  }
  return {
    measures,
    postChorusSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    playedBarsBeforeFirstPostChorus:
      firstPostAt < 0
        ? null
        : playedLengthOf(sections.slice(0, firstPostAt), (s) => s.bars),
    playedBarsPreviousChorusThroughFirstPostChorus: chorusThrough,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface PostChorusWordUse {
  word: string;
  count: number;
}

export interface PostChorusPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface PostChorusWordingDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Words read (capped); lines as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  distinctWords: number;
  openingLine: string | null;
  closingLine: string | null;
  /**
   * Distinct words also stated outside post-choruses / only in
   * post-choruses. Null where no non-post-chorus wording is
   * stated: the comparison is then unstated, not zero.
   */
  echoedDistinctWords: number | null;
  postChorusOnlyDistinctWords: number | null;
  /**
   * Distinct words also stated in a chorus section. Null where
   * no chorus wording is stated.
   */
  chorusSharedDistinctWords: number | null;
  /** Earlier sections carrying this exact text, by kind. */
  exactEchoCount: number;
  exactNonPostChorusEchoCount: number;
}

export interface PostChorusTitleReading {
  title: string | null;
  titleWords: string[];
  /** Distinct title words stated in post-chorus wording. */
  titleWordsInPostChoruses: number | null;
  titleWordShareInPostChoruses: number | null;
  /** The title's word sequence appears inside a post-chorus. */
  titlePhraseInPostChorus: boolean | null;
  postChorusesWithTitlePhrase: number | null;
}

export interface WordingReading {
  postChorusesWithWording: number;
  postChorusesWithoutStatedWording: number;
  /** Words read across post-choruses (per-section caps applied). */
  totalPostChorusWords: number;
  distinctPostChorusWords: number;
  /** Distinct-word echo against stated non-post-chorus wording. */
  echoedWordCount: number | null;
  postChorusOnlyWordCount: number | null;
  echoedWordShare: number | null;
  /** Token echo: post-chorus word tokens also stated elsewhere. */
  echoedTokenShare: number | null;
  echoedWords: string[];
  postChorusOnlyWords: string[];
  /** Distinct words shared with stated chorus wording. */
  chorusSharedWordCount: number | null;
  chorusSharedWords: string[];
  repeatedWordCount: number;
  mostRepeatedWord: PostChorusWordUse | null;
  wordUses: PostChorusWordUse[];
  searchedPhraseLengths: number[];
  repeatedPhraseCount: number;
  repeatedPhrases: PostChorusPhraseUse[];
  /** True when the phrase word budget cut the search short. */
  phrasesTruncated: boolean;
  perPostChorus: PostChorusWordingDetail[];
  title: PostChorusTitleReading;
}

function wordCounts(words: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

function buildWording(
  sections: readonly PostChorusSection[],
  resolved: ResolvedOptions,
  assumptions: string[],
): WordingReading {
  const post = sections.filter((s) => s.isPostChorus);
  const nonPostWords = new Set<string>();
  let nonPostStated = false;
  const chorusWords = new Set<string>();
  let chorusStated = false;
  for (const section of sections) {
    if (!section.isPostChorus && section.words.length > 0) {
      nonPostStated = true;
      for (const word of section.words) nonPostWords.add(word);
    }
    if (section.kind === "chorus" && section.words.length > 0) {
      chorusStated = true;
      for (const word of section.words) chorusWords.add(word);
    }
  }
  const allPostWords = post.flatMap((s) => s.words);
  const counts = wordCounts(allPostWords);
  const distinct = [...counts.keys()];
  const echoed = nonPostStated
    ? distinct.filter((word) => nonPostWords.has(word))
    : null;
  const only = nonPostStated
    ? distinct.filter((word) => !nonPostWords.has(word))
    : null;
  const chorusShared = chorusStated
    ? distinct.filter((word) => chorusWords.has(word))
    : null;
  if (post.some((s) => s.words.length > 0) && !nonPostStated) {
    assumptions.push(
      "No non-post-chorus wording was stated, so which post-chorus " +
        "words echo elsewhere is unstated rather than none.",
    );
  }
  const wordUses = [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
  // Repeated phrases inside post-chorus wording, budget-capped.
  const phraseCounts = new Map<string, PostChorusPhraseUse>();
  let wordsRead = 0;
  let phrasesTruncated = false;
  for (const section of post) {
    if (wordsRead >= MAX_POSTCHORUS_PHRASE_WORDS_READ) {
      phrasesTruncated = true;
      break;
    }
    const words = section.words.slice(
      0,
      MAX_POSTCHORUS_PHRASE_WORDS_READ - wordsRead,
    );
    if (words.length < section.words.length) phrasesTruncated = true;
    wordsRead += words.length;
    for (const length of resolved.phraseWordLengths) {
      for (let at = 0; at + length <= words.length; at += 1) {
        const phrase = words.slice(at, at + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use) use.count += 1;
        else phraseCounts.set(phrase, { phrase, words: length, count: 1 });
      }
    }
  }
  if (phrasesTruncated) {
    assumptions.push(
      `Repeated phrases were counted over the first ` +
        `${MAX_POSTCHORUS_PHRASE_WORDS_READ} post-chorus words read; ` +
        "later wording was not searched for phrases.",
    );
  }
  const repeatedPhrases = [...phraseCounts.values()]
    .filter((use) => use.count >= 2)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.words - a.words ||
        a.phrase.localeCompare(b.phrase),
    );
  const perPostChorus: PostChorusWordingDetail[] = post.map(
    (section, ordinal) => {
      const own = new Set(section.words);
      const earlier = sections.filter(
        (s) => s.index < section.index && s.text !== "" &&
          s.text === section.text,
      );
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        words: section.words.length,
        lines: section.lines.length,
        wordsPerLine:
          section.lines.length === 0
            ? null
            : round4(section.words.length / section.lines.length),
        distinctWords: own.size,
        openingLine: section.lines[0] ?? null,
        closingLine: section.lines[section.lines.length - 1] ?? null,
        echoedDistinctWords: nonPostStated
          ? [...own].filter((word) => nonPostWords.has(word)).length
          : null,
        postChorusOnlyDistinctWords: nonPostStated
          ? [...own].filter((word) => !nonPostWords.has(word)).length
          : null,
        chorusSharedDistinctWords: chorusStated
          ? [...own].filter((word) => chorusWords.has(word)).length
          : null,
        exactEchoCount: section.text === "" ? 0 : earlier.length,
        exactNonPostChorusEchoCount:
          section.text === ""
            ? 0
            : earlier.filter((s) => !s.isPostChorus).length,
      };
    },
  );
  const titleWords =
    resolved.title === null
      ? []
      : [...new Set(normalizePostChorusWords(resolved.title))];
  const titleSequence =
    resolved.title === null
      ? []
      : normalizePostChorusWords(resolved.title);
  const hasTitle = resolved.title !== null && titleSequence.length > 0;
  const withPhrase = hasTitle
    ? post.filter((section) => {
        for (
          let at = 0;
          at + titleSequence.length <= section.words.length;
          at += 1
        ) {
          if (
            titleSequence.every(
              (word, offset) => section.words[at + offset] === word,
            )
          ) {
            return true;
          }
        }
        return false;
      }).length
    : null;
  const titleIn = hasTitle
    ? titleWords.filter((word) => counts.has(word)).length
    : null;
  return {
    postChorusesWithWording: post.filter((s) => s.words.length > 0).length,
    postChorusesWithoutStatedWording: post.filter(
      (s) => s.words.length === 0,
    ).length,
    totalPostChorusWords: allPostWords.length,
    distinctPostChorusWords: distinct.length,
    echoedWordCount: echoed?.length ?? null,
    postChorusOnlyWordCount: only?.length ?? null,
    echoedWordShare:
      echoed === null ? null : ratio(echoed.length, distinct.length),
    echoedTokenShare: !nonPostStated
      ? null
      : ratio(
          allPostWords.filter((word) => nonPostWords.has(word)).length,
          allPostWords.length,
        ),
    echoedWords: (echoed ?? []).slice(0, MAX_POSTCHORUS_WORDS_LISTED),
    postChorusOnlyWords: (only ?? []).slice(0, MAX_POSTCHORUS_WORDS_LISTED),
    chorusSharedWordCount: chorusShared?.length ?? null,
    chorusSharedWords: (chorusShared ?? []).slice(
      0, MAX_POSTCHORUS_WORDS_LISTED,
    ),
    repeatedWordCount: wordUses.filter((use) => use.count >= 2).length,
    mostRepeatedWord: wordUses[0] ?? null,
    wordUses: wordUses.slice(0, MAX_POSTCHORUS_WORDS_LISTED),
    searchedPhraseLengths: resolved.phraseWordLengths,
    repeatedPhraseCount: repeatedPhrases.length,
    repeatedPhrases: repeatedPhrases.slice(
      0, MAX_POSTCHORUS_PHRASES_LISTED,
    ),
    phrasesTruncated,
    perPostChorus,
    title: {
      title: resolved.title,
      titleWords,
      titleWordsInPostChoruses: titleIn,
      titleWordShareInPostChoruses:
        titleIn === null ? null : ratio(titleIn, titleWords.length),
      titlePhraseInPostChorus:
        withPhrase === null ? null : withPhrase > 0,
      postChorusesWithTitlePhrase: withPhrase,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: key and chords as spelled                                  */
/* ------------------------------------------------------------------ */

export interface PostChorusKeyDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Key text verbatim, else null. */
  stated: string | null;
  parsed: ParsedPostChorusKey | null;
  /** Relation to the section immediately before, as written. */
  relationToPrevious: KeyRelation;
  /** Relation to the nearest earlier chorus, where one stands. */
  relationToPreviousChorus: KeyRelation;
  /** Relation to the first post-chorus. */
  relationToFirstPostChorus: KeyRelation;
  /** Signed tonic shift from the first post-chorus, in semitones. */
  tonicShiftFromFirstPostChorus: number | null;
}

export interface PostChorusChordUse {
  identity: string;
  /** Written symbols carrying this identity, first-appearance order. */
  symbols: string[];
  count: number;
}

export type ChordSequenceRelation =
  | "same-as-written"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

export function chordSequenceRelationOf(
  first: PostChorusSection,
  second: PostChorusSection,
): ChordSequenceRelation {
  if (first.chords.length === 0 || second.chords.length === 0) {
    return "unstated";
  }
  if (
    first.chords.length === second.chords.length &&
    first.chords.every((chord, at) => chord === second.chords[at])
  ) {
    return "same-as-written";
  }
  if (
    first.chordIdentities.length === second.chordIdentities.length &&
    first.chordIdentities.every(
      (identity, at) => identity === second.chordIdentities[at],
    )
  ) {
    return "same-identities";
  }
  const firstSet = new Set(first.chordIdentities);
  return second.chordIdentities.some((identity) => firstSet.has(identity))
    ? "shared-chords"
    : "no-shared-chords";
}

export interface PostChorusChordDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  chords: string[];
  distinctChords: number;
  /** Symbols also stated outside post-choruses / only in them. */
  sharedSymbols: string[];
  postChorusOnlySymbols: string[];
  sequenceRelationToPrevious: ChordSequenceRelation;
  sequenceRelationToPreviousChorus: ChordSequenceRelation;
  sequenceRelationToFirstPostChorus: ChordSequenceRelation;
}

export interface HarmonyReading {
  postChorusesStatingKey: number;
  distinctPostChorusKeys: number;
  /** Returns whose tonic differs from the first post-chorus's. */
  returnsDifferentTonicFromFirst: number;
  perPostChorusKey: PostChorusKeyDetail[];
  postChorusesStatingChords: number;
  distinctPostChorusChords: number;
  chordUses: PostChorusChordUse[];
  perPostChorusChords: PostChorusChordDetail[];
}

function buildHarmony(
  sections: readonly PostChorusSection[],
): HarmonyReading {
  const post = sections.filter((s) => s.isPostChorus);
  const first = post[0];
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const previousChorusOf = (
    section: PostChorusSection,
  ): PostChorusSection | null => {
    const at = atOf.get(section.index) ?? 0;
    for (let i = at - 1; i >= 0; i -= 1) {
      if (sections[i].kind === "chorus") return sections[i];
    }
    return null;
  };
  const perPostChorusKey: PostChorusKeyDetail[] = post.map(
    (section, ordinal) => {
      const at = atOf.get(section.index) ?? 0;
      const previous = sections[at - 1];
      const previousChorus = previousChorusOf(section);
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        stated: section.key,
        parsed: section.parsedKey,
        relationToPrevious: keyRelationOf(
          previous?.parsedKey ?? null, section.parsedKey,
        ),
        relationToPreviousChorus: keyRelationOf(
          previousChorus?.parsedKey ?? null, section.parsedKey,
        ),
        relationToFirstPostChorus:
          ordinal === 0
            ? "unstated"
            : keyRelationOf(first?.parsedKey ?? null, section.parsedKey),
        tonicShiftFromFirstPostChorus:
          ordinal === 0 ||
          first?.parsedKey == null ||
          section.parsedKey === null
            ? null
            : intervalSemitones(
                first.parsedKey.tonicPitchClass,
                section.parsedKey.tonicPitchClass,
              ),
      };
    },
  );
  const nonPostIdentities = new Set<string>();
  for (const section of sections) {
    if (!section.isPostChorus) {
      for (const identity of section.chordIdentities) {
        nonPostIdentities.add(identity);
      }
    }
  }
  const uses = new Map<string, PostChorusChordUse>();
  for (const section of post) {
    section.chords.forEach((symbol, at) => {
      const identity = section.chordIdentities[at];
      let use = uses.get(identity);
      if (use === undefined) {
        use = { identity, symbols: [], count: 0 };
        uses.set(identity, use);
      }
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      use.count += 1;
    });
  }
  const perPostChorusChords: PostChorusChordDetail[] = post.map(
    (section, ordinal) => {
      const at = atOf.get(section.index) ?? 0;
      const previous = sections[at - 1];
      const previousChorus = previousChorusOf(section);
      const shared: string[] = [];
      const only: string[] = [];
      section.chords.forEach((symbol, chordAt) => {
        const target = nonPostIdentities.has(
          section.chordIdentities[chordAt],
        )
          ? shared
          : only;
        if (!target.includes(symbol)) target.push(symbol);
      });
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        chords: section.chords,
        distinctChords: new Set(section.chordIdentities).size,
        sharedSymbols: shared,
        postChorusOnlySymbols: only,
        sequenceRelationToPrevious:
          previous === undefined
            ? "unstated"
            : chordSequenceRelationOf(previous, section),
        sequenceRelationToPreviousChorus:
          previousChorus === null
            ? "unstated"
            : chordSequenceRelationOf(previousChorus, section),
        sequenceRelationToFirstPostChorus:
          ordinal === 0 || first === undefined
            ? "unstated"
            : chordSequenceRelationOf(first, section),
      };
    },
  );
  return {
    postChorusesStatingKey: post.filter((s) => s.key !== null).length,
    distinctPostChorusKeys: new Set(
      post.map((s) => s.parsedKey?.key).filter((k) => k !== undefined),
    ).size,
    returnsDifferentTonicFromFirst: perPostChorusKey.filter(
      (detail) => detail.relationToFirstPostChorus === "different-tonic",
    ).length,
    perPostChorusKey,
    postChorusesStatingChords: post.filter((s) => s.chords.length > 0)
      .length,
    distinctPostChorusChords: uses.size,
    chordUses: [...uses.values()]
      .sort((a, b) => b.count - a.count || a.identity.localeCompare(b.identity))
      .slice(0, MAX_POSTCHORUS_CHORDS_LISTED),
    perPostChorusChords,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: intensity, layers, voice, role, instruments, cues         */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface NumericContrastDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  value: number | null;
  /** This value minus the previous section's, where both stated. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
  /** Next section's value minus this, where both stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This value minus the nearest earlier chorus's, where stated. */
  deltaFromPreviousChorus: number | null;
  deltaFromFirstPostChorus: number | null;
}

export interface NumericContrast {
  statedPostChoruses: number;
  postChorusMean: number | null;
  nonPostChorusMean: number | null;
  chorusMean: number | null;
  verseMean: number | null;
  postChorusMin: number | null;
  postChorusMax: number | null;
  firstPostChorusValue: number | null;
  lastPostChorusValue: number | null;
  perPostChorus: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly PostChorusSection[],
  pick: (section: PostChorusSection) => number | null,
): NumericContrast {
  const post = sections.filter((s) => s.isPostChorus);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const values = (list: readonly PostChorusSection[]) =>
    list.map(pick).filter((v): v is number => v !== null);
  const postValues = values(post);
  const firstValue = post[0] ? pick(post[0]) : null;
  const delta = (a: number | null, b: number | null) =>
    a === null || b === null ? null : round4(a - b);
  return {
    statedPostChoruses: postValues.length,
    postChorusMean: mean(postValues),
    nonPostChorusMean: mean(
      values(sections.filter((s) => !s.isPostChorus)),
    ),
    chorusMean: mean(values(sections.filter((s) => s.kind === "chorus"))),
    verseMean: mean(values(sections.filter((s) => s.kind === "verse"))),
    postChorusMin: postValues.length === 0 ? null : Math.min(...postValues),
    postChorusMax: postValues.length === 0 ? null : Math.max(...postValues),
    firstPostChorusValue: firstValue,
    lastPostChorusValue: post[post.length - 1]
      ? pick(post[post.length - 1])
      : null,
    perPostChorus: post.map((section, ordinal) => {
      const at = atOf.get(section.index) ?? 0;
      const value = pick(section);
      const previous = sections[at - 1];
      const next = sections[at + 1];
      let previousChorus: PostChorusSection | undefined;
      for (let i = at - 1; i >= 0; i -= 1) {
        if (sections[i].kind === "chorus") {
          previousChorus = sections[i];
          break;
        }
      }
      const fromPrevious = delta(
        value, previous === undefined ? null : pick(previous),
      );
      const toNext = delta(
        next === undefined ? null : pick(next), value,
      );
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        value,
        deltaFromPrevious: fromPrevious,
        directionFromPrevious: directionOf(fromPrevious),
        deltaToNext: toNext,
        directionToNext: directionOf(toNext),
        deltaFromPreviousChorus: delta(
          value,
          previousChorus === undefined ? null : pick(previousChorus),
        ),
        deltaFromFirstPostChorus:
          ordinal === 0 ? null : delta(value, firstValue),
      };
    }),
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

export interface AttributionDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToPreviousChorus: AttributionRelation;
  relationToFirstPostChorus: AttributionRelation;
}

export interface AttributionContrast {
  statedPostChoruses: number;
  /** Distinct values as written, in first-appearance order. */
  distinctPostChorusValues: string[];
  distinctNonPostChorusValues: string[];
  /** Post-choruses carrying a value stated nowhere else. */
  postChorusesWithPostChorusOnlyValue: number;
  perPostChorus: AttributionDetail[];
}

function buildAttributionContrast(
  sections: readonly PostChorusSection[],
  pick: (section: PostChorusSection) => string | null,
  pickKey: (section: PostChorusSection) => string | null,
): AttributionContrast {
  const post = sections.filter((s) => s.isPostChorus);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const distinct = (list: readonly PostChorusSection[]) => {
    const seen = new Map<string, string>();
    for (const section of list) {
      const value = pick(section);
      const key = pickKey(section);
      if (value !== null && key !== null && !seen.has(key)) {
        seen.set(key, value);
      }
    }
    return seen;
  };
  const postValues = distinct(post);
  const nonPostValues = distinct(sections.filter((s) => !s.isPostChorus));
  const relation = (
    a: PostChorusSection | undefined,
    b: PostChorusSection,
  ): AttributionRelation => {
    const aKey = a === undefined ? null : pickKey(a);
    const bKey = pickKey(b);
    if (aKey === null || bKey === null) return "unstated";
    return aKey === bKey ? "same" : "different";
  };
  return {
    statedPostChoruses: post.filter((s) => pick(s) !== null).length,
    distinctPostChorusValues: [...postValues.values()],
    distinctNonPostChorusValues: [...nonPostValues.values()],
    postChorusesWithPostChorusOnlyValue: post.filter((s) => {
      const key = pickKey(s);
      return key !== null && !nonPostValues.has(key);
    }).length,
    perPostChorus: post.map((section, ordinal) => {
      const at = atOf.get(section.index) ?? 0;
      let previousChorus: PostChorusSection | undefined;
      for (let i = at - 1; i >= 0; i -= 1) {
        if (sections[i].kind === "chorus") {
          previousChorus = sections[i];
          break;
        }
      }
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        value: pick(section),
        relationToPrevious: relation(sections[at - 1], section),
        relationToPreviousChorus: relation(previousChorus, section),
        relationToFirstPostChorus:
          ordinal === 0 ? "unstated" : relation(post[0], section),
      };
    }),
  };
}

export interface PostChorusNameUse {
  name: string;
  count: number;
}

export interface PostChorusNameDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  names: string[];
  /** Names entering / leaving against the previous section. */
  enteringFromPrevious: string[];
  leavingFromPrevious: string[];
  /** Names entering / leaving against the nearest earlier chorus. */
  enteringFromPreviousChorus: string[];
  leavingFromPreviousChorus: string[];
  /** Names stated nowhere outside post-choruses. */
  postChorusOnlyNames: string[];
}

export interface NameContrast {
  statedPostChoruses: number;
  distinctPostChorusNames: number;
  nameUses: PostChorusNameUse[];
  perPostChorus: PostChorusNameDetail[];
}

function buildNameContrast(
  sections: readonly PostChorusSection[],
  pickNames: (section: PostChorusSection) => string[],
  pickKeys: (section: PostChorusSection) => string[],
): NameContrast {
  const post = sections.filter((s) => s.isPostChorus);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const nonPostKeys = new Set<string>();
  for (const section of sections) {
    if (!section.isPostChorus) {
      for (const key of pickKeys(section)) nonPostKeys.add(key);
    }
  }
  const uses = new Map<string, PostChorusNameUse>();
  for (const section of post) {
    pickNames(section).forEach((name, at) => {
      const key = pickKeys(section)[at];
      const use = uses.get(key);
      if (use) use.count += 1;
      else uses.set(key, { name, count: 1 });
    });
  }
  const entering = (
    from: PostChorusSection | undefined,
    to: PostChorusSection,
  ) => {
    if (from === undefined || pickNames(from).length === 0) return [];
    const fromKeys = new Set(pickKeys(from));
    return pickNames(to).filter(
      (_, at) => !fromKeys.has(pickKeys(to)[at]),
    );
  };
  const leaving = (
    from: PostChorusSection | undefined,
    to: PostChorusSection,
  ) => {
    if (from === undefined || pickNames(to).length === 0) return [];
    const toKeys = new Set(pickKeys(to));
    return pickNames(from).filter(
      (_, at) => !toKeys.has(pickKeys(from)[at]),
    );
  };
  return {
    statedPostChoruses: post.filter((s) => pickNames(s).length > 0).length,
    distinctPostChorusNames: uses.size,
    nameUses: [...uses.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, MAX_POSTCHORUS_NAMES_LISTED),
    perPostChorus: post.map((section, ordinal) => {
      const at = atOf.get(section.index) ?? 0;
      let previousChorus: PostChorusSection | undefined;
      for (let i = at - 1; i >= 0; i -= 1) {
        if (sections[i].kind === "chorus") {
          previousChorus = sections[i];
          break;
        }
      }
      return {
        postChorusOrdinal: ordinal,
        sectionIndex: section.index,
        label: section.label,
        names: pickNames(section),
        enteringFromPrevious: entering(sections[at - 1], section),
        leavingFromPrevious: leaving(sections[at - 1], section),
        enteringFromPreviousChorus: entering(previousChorus, section),
        leavingFromPreviousChorus: leaving(previousChorus, section),
        postChorusOnlyNames: pickNames(section).filter(
          (_, nameAt) => !nonPostKeys.has(pickKeys(section)[nameAt]),
        ),
      };
    }),
  };
}

export interface ContrastReading {
  intensity: NumericContrast;
  layers: NumericContrast;
  voice: AttributionContrast;
  role: AttributionContrast;
  instruments: NameContrast;
  cues: NameContrast;
}

function buildContrast(
  sections: readonly PostChorusSection[],
): ContrastReading {
  return {
    intensity: buildNumericContrast(sections, (s) => s.intensity),
    layers: buildNumericContrast(sections, (s) => s.layerCount),
    voice: buildAttributionContrast(
      sections, (s) => s.voice, (s) => s.voiceKey,
    ),
    role: buildAttributionContrast(
      sections, (s) => s.role, (s) => s.roleKey,
    ),
    instruments: buildNameContrast(
      sections, (s) => s.instruments, (s) => s.instrumentKeys,
    ),
    cues: buildNameContrast(sections, (s) => s.cues, (s) => s.cueKeys),
  };
}

/* ------------------------------------------------------------------ */
/* Returns: each post-chorus against the first and the one before      */
/* ------------------------------------------------------------------ */

export type PostChorusWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface PostChorusReturnComparison {
  wordingRelation: PostChorusWordingRelation;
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
  /** Signed tonic shift from the reference, in semitones 0–11. */
  tonicShiftFromReference: number | null;
  chordSequenceRelation: ChordSequenceRelation;
  sharedChordCount: number | null;
  newChordCount: number | null;
  voiceRelation: AttributionRelation;
  roleRelation: AttributionRelation;
  intensityDifference: number | null;
  layersDifference: number | null;
}

export interface PostChorusReturn {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Null for the first post-chorus itself. */
  vsFirst: PostChorusReturnComparison | null;
  /** Null for the first post-chorus itself. */
  vsPreviousPostChorus: PostChorusReturnComparison | null;
}

export interface ReturnsReading {
  returns: PostChorusReturn[];
  /** Returns (past the first) by wording relation to the first. */
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  unstatedWordingReturns: number;
  /** Null where fewer than two post-choruses state wording. */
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
  reference: PostChorusSection,
  section: PostChorusSection,
): PostChorusReturnComparison {
  const bothWording =
    reference.words.length > 0 && section.words.length > 0;
  const referenceWords = new Set(reference.words);
  const ownWords = new Set(section.words);
  const shared = bothWording
    ? [...ownWords].filter((word) => referenceWords.has(word))
    : null;
  let wordingRelation: PostChorusWordingRelation = "unstated";
  if (bothWording) {
    if (reference.text === section.text) wordingRelation = "exact";
    else if (
      reference.words.length === section.words.length &&
      reference.words.every((word, at) => word === section.words[at])
    ) {
      wordingRelation = "normalized-equal";
    } else if ((shared?.length ?? 0) > 0) wordingRelation = "shared-words";
    else wordingRelation = "no-shared-words";
  }
  const diff = (a: number | null, b: number | null) =>
    a === null || b === null ? null : round4(a - b);
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  const bothChords =
    reference.chords.length > 0 && section.chords.length > 0;
  const referenceChords = new Set(reference.chordIdentities);
  const ownChords = new Set(section.chordIdentities);
  return {
    wordingRelation,
    sharedDistinctWords: shared?.length ?? null,
    addedDistinctWords: bothWording
      ? [...ownWords].filter((word) => !referenceWords.has(word))
      : [],
    droppedDistinctWords: bothWording
      ? [...referenceWords].filter((word) => !ownWords.has(word))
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
    barsDifference: diff(section.bars, reference.bars),
    beatsDifference: diff(section.beats, reference.beats),
    secondsDifference: diff(
      section.durationSeconds, reference.durationSeconds,
    ),
    repeatCountDifference: section.repeatCount - reference.repeatCount,
    keyRelation: keyRelationOf(reference.parsedKey, section.parsedKey),
    tonicShiftFromReference:
      reference.parsedKey === null || section.parsedKey === null
        ? null
        : intervalSemitones(
            reference.parsedKey.tonicPitchClass,
            section.parsedKey.tonicPitchClass,
          ),
    chordSequenceRelation: chordSequenceRelationOf(reference, section),
    sharedChordCount: bothChords
      ? [...ownChords].filter((id) => referenceChords.has(id)).length
      : null,
    newChordCount: bothChords
      ? [...ownChords].filter((id) => !referenceChords.has(id)).length
      : null,
    voiceRelation: relation(reference.voiceKey, section.voiceKey),
    roleRelation: relation(reference.roleKey, section.roleKey),
    intensityDifference: diff(section.intensity, reference.intensity),
    layersDifference: diff(section.layerCount, reference.layerCount),
  };
}

function buildReturns(
  sections: readonly PostChorusSection[],
): ReturnsReading {
  const post = sections.filter((s) => s.isPostChorus);
  const returns: PostChorusReturn[] = post.map((section, ordinal) => ({
    postChorusOrdinal: ordinal,
    sectionIndex: section.index,
    label: section.label,
    vsFirst:
      ordinal === 0 ? null : compareReturn(post[0], section),
    vsPreviousPostChorus:
      ordinal === 0 ? null : compareReturn(post[ordinal - 1], section),
  }));
  const vsFirst = returns
    .map((entry) => entry.vsFirst)
    .filter((c): c is PostChorusReturnComparison => c !== null);
  const stated = vsFirst.filter((c) => c.wordingRelation !== "unstated");
  const withWording = post.filter((s) => s.words.length > 0);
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
      withWording.length < 2 || stated.length === 0
        ? null
        : stated.every((c) => c.wordingRelation === "exact"),
    allReturnsNormalizedEqual:
      withWording.length < 2 || stated.length === 0
        ? null
        : stated.every(
            (c) =>
              c.wordingRelation === "exact" ||
              c.wordingRelation === "normalized-equal",
          ),
    distinctExactTexts: new Set(
      withWording.map((s) => s.text),
    ).size,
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
    voiceChangeReturns: vsFirst.filter(
      (c) => c.voiceRelation === "different",
    ).length,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors and material echoes                                       */
/* ------------------------------------------------------------------ */

export interface PostChorusNeighborDetail {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  previous: PostChorusNeighborRef | null;
  next: PostChorusNeighborRef | null;
}

export interface NeighborReading {
  perPostChorus: PostChorusNeighborDetail[];
  previousKindUses: PostChorusKindUse[];
  nextKindUses: PostChorusKindUse[];
  postChorusesAfterChorus: number;
  postChorusesAfterVerse: number;
  postChorusesAfterPreChorus: number;
  postChorusesAfterHookOrRefrain: number;
  postChorusesAfterPostChorus: number;
  postChorusesBeforeVerse: number;
  postChorusesBeforeChorus: number;
  postChorusesBeforeBridge: number;
  postChorusesBeforeOutro: number;
  postChorusesBeforePostChorus: number;
  /** Chorus → post-chorus → verse, as written. */
  chorusPostChorusVerseArrivals: number;
  /** Chorus → post-chorus → outro, as written. */
  chorusPostChorusOutroArrivals: number;
  /** Post-choruses opening / closing the written sequence. */
  openingPostChoruses: number;
  closingPostChoruses: number;
}

function kindUsesOf(
  refs: readonly (PostChorusNeighborRef | null)[],
): PostChorusKindUse[] {
  const byKind = new Map<SectionKindName, PostChorusKindUse>();
  const order: SectionKindName[] = [];
  for (const ref of refs) {
    if (ref === null) continue;
    let use = byKind.get(ref.kind);
    if (use === undefined) {
      use = { kind: ref.kind, count: 0, playedCount: 0, labels: [] };
      byKind.set(ref.kind, use);
      order.push(ref.kind);
    }
    use.count += 1;
    use.playedCount += 1;
    if (!use.labels.includes(ref.label)) use.labels.push(ref.label);
  }
  return order.map((kind) => byKind.get(kind) as PostChorusKindUse);
}

function buildNeighbors(
  sections: readonly PostChorusSection[],
): NeighborReading {
  const post = sections.filter((s) => s.isPostChorus);
  const atOf = new Map(sections.map((s, at) => [s.index, at]));
  const perPostChorus = post.map((section, ordinal) => {
    const at = atOf.get(section.index) ?? 0;
    return {
      postChorusOrdinal: ordinal,
      sectionIndex: section.index,
      label: section.label,
      previous: neighborRef(sections[at - 1]),
      next: neighborRef(sections[at + 1]),
    };
  });
  const after = (kind: SectionKindName) =>
    perPostChorus.filter((d) => d.previous?.kind === kind).length;
  const before = (kind: SectionKindName) =>
    perPostChorus.filter((d) => d.next?.kind === kind).length;
  return {
    perPostChorus,
    previousKindUses: kindUsesOf(perPostChorus.map((d) => d.previous)),
    nextKindUses: kindUsesOf(perPostChorus.map((d) => d.next)),
    postChorusesAfterChorus: after("chorus"),
    postChorusesAfterVerse: after("verse"),
    postChorusesAfterPreChorus: after("pre-chorus"),
    postChorusesAfterHookOrRefrain: after("hook") + after("refrain"),
    postChorusesAfterPostChorus: after("post-chorus"),
    postChorusesBeforeVerse: before("verse"),
    postChorusesBeforeChorus: before("chorus"),
    postChorusesBeforeBridge: before("bridge"),
    postChorusesBeforeOutro: before("outro"),
    postChorusesBeforePostChorus: before("post-chorus"),
    chorusPostChorusVerseArrivals: perPostChorus.filter(
      (d) => d.previous?.kind === "chorus" && d.next?.kind === "verse",
    ).length,
    chorusPostChorusOutroArrivals: perPostChorus.filter(
      (d) => d.previous?.kind === "chorus" && d.next?.kind === "outro",
    ).length,
    openingPostChoruses: perPostChorus.filter((d) => d.previous === null)
      .length,
    closingPostChoruses: perPostChorus.filter((d) => d.next === null)
      .length,
  };
}

export interface PostChorusMaterialEcho {
  postChorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Earlier sections with this exact wording (listed, capped). */
  exactWordingEchoes: PostChorusNeighborRef[];
  exactWordingEchoCount: number;
  /** Earlier sections with this exact chord sequence as written. */
  chordSequenceEchoes: PostChorusNeighborRef[];
  chordSequenceEchoCount: number;
}

function buildMaterialEchoes(
  sections: readonly PostChorusSection[],
): PostChorusMaterialEcho[] {
  const post = sections.filter((s) => s.isPostChorus);
  return post.map((section, ordinal) => {
    const earlier = sections.filter((s) => s.index < section.index);
    const wording =
      section.text === ""
        ? []
        : earlier.filter((s) => s.text === section.text);
    const chords =
      section.chords.length === 0
        ? []
        : earlier.filter(
            (s) =>
              s.chords.length === section.chords.length &&
              s.chords.every((chord, at) => chord === section.chords[at]),
          );
    const refs = (list: readonly PostChorusSection[]) =>
      list
        .slice(0, MAX_POSTCHORUS_ECHOES_LISTED)
        .map((s) => ({ sectionIndex: s.index, label: s.label, kind: s.kind }));
    return {
      postChorusOrdinal: ordinal,
      sectionIndex: section.index,
      label: section.label,
      exactWordingEchoes: refs(wording),
      exactWordingEchoCount: wording.length,
      chordSequenceEchoes: refs(chords),
      chordSequenceEchoCount: chords.length,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Named shapes: exact matches, every match listed                     */
/* ------------------------------------------------------------------ */

export interface NamedPostChorusShape {
  id: string;
  name: string;
  definition: string;
}

export const NAMED_POSTCHORUS_SHAPES: readonly NamedPostChorusShape[] = [
  { id: "no-post-chorus", name: "no post-chorus",
    definition: "the written sequence states sections and none is labeled post-chorus or stated kind post-chorus" },
  { id: "single-post-chorus", name: "single post-chorus",
    definition: "exactly one written post-chorus" },
  { id: "multiple-post-choruses", name: "multiple post-choruses",
    definition: "two or more written post-choruses" },
  { id: "post-chorus-only-section", name: "post-chorus as the only section",
    definition: "the written sequence is one post-chorus and nothing else" },
  { id: "chorus-post-chorus-verse", name: "chorus–post-chorus–verse",
    definition: "at least one post-chorus stands with a chorus immediately before it and a verse immediately after it" },
  { id: "chorus-post-chorus-outro", name: "chorus–post-chorus–outro",
    definition: "at least one post-chorus stands with a chorus immediately before it and an outro immediately after it" },
  { id: "every-post-chorus-after-chorus", name: "every post-chorus after a chorus",
    definition: "at least one post-chorus is written and every post-chorus has a chorus immediately before it" },
  { id: "every-chorus-followed-by-post-chorus", name: "every chorus followed by a post-chorus",
    definition: "at least one chorus is written and every chorus has a post-chorus immediately after it" },
  { id: "post-chorus-without-earlier-chorus", name: "post-chorus without an earlier chorus",
    definition: "at least one post-chorus stands with no chorus anywhere before it in the written sequence" },
  { id: "hook-or-refrain-beside-post-chorus", name: "hook or refrain beside a post-chorus",
    definition: "at least one hook or refrain section and at least one post-chorus are written, counted as their own kinds" },
  { id: "pre-chorus-and-post-chorus", name: "pre-chorus and post-chorus",
    definition: "at least one pre-chorus and at least one post-chorus are written, counted as their own kinds" },
  { id: "post-chorus-opens-song", name: "post-chorus opens the sequence",
    definition: "the first written section is a post-chorus" },
  { id: "post-chorus-closes-song", name: "post-chorus closes the sequence",
    definition: "the last written section is a post-chorus" },
  { id: "opening-post-chorus-run", name: "opening post-chorus run",
    definition: "the sequence opens with two or more consecutive post-choruses" },
  { id: "closing-post-chorus-run", name: "closing post-chorus run",
    definition: "the sequence closes with two or more consecutive post-choruses" },
  { id: "consecutive-post-choruses", name: "consecutive post-choruses",
    definition: "two written post-choruses stand with no section between them" },
  { id: "evenly-spaced-returns", name: "evenly spaced returns",
    definition: "at least two gaps between successive post-choruses, every gap the same written section count" },
  { id: "exact-returns", name: "exact returns",
    definition: "at least one return states wording and every stated return matches the first post-chorus exactly as written" },
  { id: "varied-return", name: "varied return",
    definition: "at least one return states wording that differs from the first post-chorus beyond case, punctuation, and spacing" },
  { id: "final-post-chorus-longer", name: "final post-chorus longer in stated bars",
    definition: "at least two post-choruses state bars and the last stated bar count is larger than the first" },
  { id: "final-post-chorus-shorter", name: "final post-chorus shorter in stated bars",
    definition: "at least two post-choruses state bars and the last stated bar count is smaller than the first" },
  { id: "post-chorus-stated-repeat", name: "post-chorus with a stated repeat",
    definition: "at least one post-chorus states a repeat count above one play" },
  { id: "two-bar-post-chorus", name: "two-bar post-chorus",
    definition: "at least one post-chorus states a length of two bars" },
  { id: "four-bar-post-chorus", name: "four-bar post-chorus",
    definition: "at least one post-chorus states a length of four bars" },
  { id: "eight-bar-post-chorus", name: "eight-bar post-chorus",
    definition: "at least one post-chorus states a length of eight bars" },
  { id: "post-chorus-without-stated-wording", name: "post-chorus without stated wording",
    definition: "at least one post-chorus states no wording; the wording may simply not be written down" },
  { id: "title-phrase-in-post-chorus", name: "title phrase in a post-chorus",
    definition: "a stated title's whole normalized phrase appears in at least one post-chorus's stated wording" },
  { id: "intensity-falls-from-chorus", name: "stated intensity falls from the chorus",
    definition: "at least one post-chorus after a chorus states intensity on both sides and every such stated step falls" },
  { id: "key-change-return", name: "key-change return",
    definition: "at least one return states a key whose tonic differs from the first post-chorus's stated tonic" },
  { id: "voice-change-return", name: "voice-change return",
    definition: "at least one return states a voice different from the first post-chorus's stated voice" },
];

interface ShapeInputs {
  sections: readonly PostChorusSection[];
  context: PostChorusContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
}

function matchShapes(inputs: ShapeInputs): NamedPostChorusShape[] {
  const { sections, context, placement, length, wording, contrast } = inputs;
  const { returns, neighbors } = inputs;
  const post = sections.filter((s) => s.isPostChorus);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-post-chorus", sections.length > 0 && post.length === 0);
  add("single-post-chorus", post.length === 1);
  add("multiple-post-choruses", post.length >= 2);
  add(
    "post-chorus-only-section",
    sections.length === 1 && post.length === 1,
  );
  add(
    "chorus-post-chorus-verse",
    neighbors.chorusPostChorusVerseArrivals > 0,
  );
  add(
    "chorus-post-chorus-outro",
    neighbors.chorusPostChorusOutroArrivals > 0,
  );
  add(
    "every-post-chorus-after-chorus",
    post.length > 0 && neighbors.postChorusesAfterChorus === post.length,
  );
  const chorusAts = sections
    .map((s, at) => (s.kind === "chorus" ? at : -1))
    .filter((at) => at >= 0);
  add(
    "every-chorus-followed-by-post-chorus",
    chorusAts.length > 0 &&
      chorusAts.every((at) => sections[at + 1]?.isPostChorus === true),
  );
  add(
    "post-chorus-without-earlier-chorus",
    placement.withoutEarlierChorusCount > 0,
  );
  add(
    "hook-or-refrain-beside-post-chorus",
    post.length > 0 && context.hookCount + context.refrainCount > 0,
  );
  add(
    "pre-chorus-and-post-chorus",
    post.length > 0 && context.preChorusCount > 0,
  );
  add("post-chorus-opens-song", placement.openingRunLength > 0);
  add("post-chorus-closes-song", placement.closingRunLength > 0);
  add("opening-post-chorus-run", placement.openingRunLength >= 2);
  add("closing-post-chorus-run", placement.closingRunLength >= 2);
  add("consecutive-post-choruses", placement.consecutivePairs > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add(
    "exact-returns",
    returns.exactReturns > 0 && returns.allReturnsExact === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const barValues = length.measures.bars.postChorusValues;
  add(
    "final-post-chorus-longer",
    barValues.length >= 2 && barValues[barValues.length - 1] > barValues[0],
  );
  add(
    "final-post-chorus-shorter",
    barValues.length >= 2 && barValues[barValues.length - 1] < barValues[0],
  );
  add("post-chorus-stated-repeat", post.some((s) => s.repeatCount > 1));
  add("two-bar-post-chorus", length.twoBarCount > 0);
  add("four-bar-post-chorus", length.fourBarCount > 0);
  add("eight-bar-post-chorus", length.eightBarCount > 0);
  add(
    "post-chorus-without-stated-wording",
    wording.postChorusesWithoutStatedWording > 0,
  );
  add(
    "title-phrase-in-post-chorus",
    wording.title.titlePhraseInPostChorus === true,
  );
  const falls = contrast.intensity.perPostChorus
    .map((detail) => detail.deltaFromPreviousChorus)
    .filter((delta): delta is number => delta !== null);
  add(
    "intensity-falls-from-chorus",
    falls.length > 0 && falls.every((delta) => delta < 0),
  );
  add("key-change-return", returns.keyChangeReturns > 0);
  add("voice-change-return", returns.voiceChangeReturns > 0);
  return NAMED_POSTCHORUS_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface PostChorusReading {
  /** Written sections read. */
  sectionCount: number;
  /** Sections given, counting any past the cap. */
  requestedSections: number;
  truncated: boolean;
  /** Written post-choruses. */
  postChorusCount: number;
  /** Sections / post-choruses as played, stated repeats expanded. */
  expandedSectionCount: number;
  expandedPostChorusCount: number;
  sections: PostChorusSection[];
  postChoruses: PostChorusSection[];
  unread: UnreadPostChorusInput[];
  context: PostChorusContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  returns: ReturnsReading;
  neighbors: NeighborReading;
  materialEchoes: PostChorusMaterialEcho[];
  shapes: NamedPostChorusShape[];
  assumptions: string[];
  /** One descriptive sentence; names shapes and counts, not graded. */
  label: string;
}

function readingLabel(
  sections: readonly PostChorusSection[],
  length: LengthReading,
  neighbors: NeighborReading,
): string {
  if (sections.length === 0) {
    return (
      "No sections to read for a post-chorus reading; nothing was " +
      "promoted and nothing is graded."
    );
  }
  const post = sections.filter((s) => s.isPostChorus);
  if (post.length === 0) {
    const kinds = [...new Set(sections.map((s) => s.kind))].join(", ");
    return (
      `No labeled post-chorus section in ${sections.length} written ` +
      `section${sections.length === 1 ? "" : "s"} (kinds: ${kinds}); ` +
      "chorus, hook, refrain, and other sections keep their own " +
      "kinds and nothing was promoted. Descriptive only, not graded."
    );
  }
  const at = sections.findIndex((s) => s.isPostChorus);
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
    neighbors.chorusPostChorusVerseArrivals > 0
      ? ` ${neighbors.chorusPostChorusVerseArrivals} chorus–post-chorus–verse ` +
        `arrival${neighbors.chorusPostChorusVerseArrivals === 1 ? "" : "s"} as written.`
      : "";
  return (
    `${post.length} post-chorus${post.length === 1 ? "" : "es"} ` +
    `(${[...new Set(post.map((s) => `"${s.label}"`))].join(", ")}); ` +
    `the first at position ${at + 1} of ${sections.length}, ${between}; ` +
    `written bars stated for ${bars.statedPostChoruses} of ${post.length} ` +
    `post-choruses (known written total ${bars.knownPostChorusTotal} bars; ` +
    `played known total ${bars.playedKnownPostChorusTotal} bars).` +
    `${arrivals} Descriptive only, not graded.`
  );
}

/**
 * Read the labeled post-choruses in a stated section sequence.
 * Pure: the input is not mutated and equal inputs read equally.
 * Only labeled post-chorus sections, or sections stated kind
 * "post-chorus", count; lengths are stated lengths only; written
 * and played totals are kept apart throughout.
 */
export function describePostChorus(
  input: readonly PostChorusInput[] | string,
  options: PostChorusOptions = {},
): PostChorusReading {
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
  const post = sections.filter((s) => s.isPostChorus);
  return {
    sectionCount: sections.length,
    requestedSections: normalized.requestedSections,
    truncated: normalized.truncated,
    postChorusCount: post.length,
    expandedSectionCount: sections.reduce(
      (sum, s) => sum + s.repeatCount, 0,
    ),
    expandedPostChorusCount: post.reduce(
      (sum, s) => sum + s.repeatCount, 0,
    ),
    sections,
    postChoruses: post,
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
    label: readingLabel(sections, length, neighbors),
  };
}

export const describePostChorusDepth = describePostChorus;
export const describeSongPostChorus = describePostChorus;

/* ------------------------------------------------------------------ */
/* Expansion and comparison                                            */
/* ------------------------------------------------------------------ */

export interface TransformedPostChorus {
  /** Played sections, repeats expanded, kinds unchanged. */
  sections: PostChorusSectionObject[];
  /** Played sections before the listing cap. */
  expandedCount: number;
  expandedPostChorusCount: number;
  truncated: boolean;
  description: string;
}

/**
 * Expand stated repeats into the played sequence. Each play
 * keeps its label and stated channels; the repeat count itself
 * is spent. Expansion changes no kind: a repeated chorus or
 * hook stays its own kind, and a post-chorus play stays a
 * post-chorus.
 */
export function expandPostChorusRepeats(
  input: readonly PostChorusInput[] | string,
): TransformedPostChorus {
  const { sections } = normalize(input);
  const expandedCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedPostChorusCount = sections
    .filter((s) => s.isPostChorus)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const listed: PostChorusSectionObject[] = [];
  for (const section of sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (listed.length >= MAX_EXPANDED_POSTCHORUS_SECTIONS) break;
      const object: PostChorusSectionObject = {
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
    if (listed.length >= MAX_EXPANDED_POSTCHORUS_SECTIONS) break;
  }
  const truncated = expandedCount > listed.length;
  return {
    sections: listed,
    expandedCount,
    expandedPostChorusCount,
    truncated,
    description:
      `${expandedCount} played section${expandedCount === 1 ? "" : "s"}, ` +
      `${expandedPostChorusCount} of them post-chorus ` +
      `play${expandedPostChorusCount === 1 ? "" : "s"}` +
      (truncated
        ? `; the listing is capped at ${MAX_EXPANDED_POSTCHORUS_SECTIONS}`
        : "") +
      ". Descriptive only, not graded.",
  };
}

export interface PostChorusComparison {
  sectionCounts: [number, number];
  postChorusCounts: [number, number];
  samePostChorusCount: boolean;
  expandedPostChorusCounts: [number, number];
  firstPostChorusPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  knownPostChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  knownPlayedPostChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  chorusPostChorusVerseArrivals: [number, number];
  exactReturns: [number, number];
  variedReturns: [number, number];
  previousKindBeforeFirstPostChorus: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  nextKindAfterFirstPostChorus: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Post-chorus-only words stated in both songs, sorted. */
  sharedPostChorusOnlyWords: string[];
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  shapesInBoth: string[];
  label: string;
}

function postChorusOnlyWordSet(reading: PostChorusReading): Set<string> {
  const nonPost = new Set<string>();
  let stated = false;
  for (const section of reading.sections) {
    if (!section.isPostChorus && section.words.length > 0) {
      stated = true;
      for (const word of section.words) nonPost.add(word);
    }
  }
  if (!stated) return new Set();
  const only = new Set<string>();
  for (const section of reading.postChoruses) {
    for (const word of section.words) {
      if (!nonPost.has(word)) only.add(word);
    }
  }
  return only;
}

/**
 * Compare two stated sequences by their post-chorus readings.
 * Pure and descriptive: differences are stated as second minus
 * first, with no verdict on either sequence.
 */
export function comparePostChoruses(
  first: readonly PostChorusInput[] | string,
  second: readonly PostChorusInput[] | string,
  options: PostChorusOptions = {},
): PostChorusComparison {
  const a = describePostChorus(first, options);
  const b = describePostChorus(second, options);
  const difference = (x: number | null, y: number | null) =>
    x === null || y === null ? null : round4(y - x);
  const aShapes = a.shapes.map((s) => s.id);
  const bShapes = b.shapes.map((s) => s.id);
  const aOnlyWords = postChorusOnlyWordSet(a);
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    postChorusCounts: [a.postChorusCount, b.postChorusCount],
    samePostChorusCount: a.postChorusCount === b.postChorusCount,
    expandedPostChorusCounts: [
      a.expandedPostChorusCount,
      b.expandedPostChorusCount,
    ],
    firstPostChorusPositionShares: {
      first: a.placement.firstPositionShare,
      second: b.placement.firstPositionShare,
      difference: difference(
        a.placement.firstPositionShare,
        b.placement.firstPositionShare,
      ),
    },
    knownPostChorusBars: {
      first: a.length.measures.bars.knownPostChorusTotal,
      second: b.length.measures.bars.knownPostChorusTotal,
      difference: round4(
        b.length.measures.bars.knownPostChorusTotal -
          a.length.measures.bars.knownPostChorusTotal,
      ),
    },
    knownPlayedPostChorusBars: {
      first: a.length.measures.bars.playedKnownPostChorusTotal,
      second: b.length.measures.bars.playedKnownPostChorusTotal,
      difference: round4(
        b.length.measures.bars.playedKnownPostChorusTotal -
          a.length.measures.bars.playedKnownPostChorusTotal,
      ),
    },
    chorusPostChorusVerseArrivals: [
      a.neighbors.chorusPostChorusVerseArrivals,
      b.neighbors.chorusPostChorusVerseArrivals,
    ],
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstPostChorus: [
      a.neighbors.perPostChorus[0]?.previous?.kind ?? null,
      b.neighbors.perPostChorus[0]?.previous?.kind ?? null,
    ],
    nextKindAfterFirstPostChorus: [
      a.neighbors.perPostChorus[0]?.next?.kind ?? null,
      b.neighbors.perPostChorus[0]?.next?.kind ?? null,
    ],
    sharedPostChorusOnlyWords: [...postChorusOnlyWordSet(b)]
      .filter((word) => aOnlyWords.has(word))
      .sort(),
    shapesOnlyFirst: aShapes.filter((id) => !bShapes.includes(id)),
    shapesOnlySecond: bShapes.filter((id) => !aShapes.includes(id)),
    shapesInBoth: aShapes.filter((id) => bShapes.includes(id)),
    label:
      `First sequence: ${a.postChorusCount} post-chorus` +
      `${a.postChorusCount === 1 ? "" : "es"} in ${a.sectionCount} written ` +
      `sections. Second sequence: ${b.postChorusCount} post-chorus` +
      `${b.postChorusCount === 1 ? "" : "es"} in ${b.sectionCount} written ` +
      "sections. Descriptive only, not graded.",
  };
}
