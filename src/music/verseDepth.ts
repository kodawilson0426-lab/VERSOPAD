// VersoPad verse reading (wave 27, lane 6).
//
// Descriptive reading of the verse sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each verse stands and how the verses are spaced, how much of
// the stated song the verses carry as written and as played, how
// each later verse stands against the first verse and against the
// verse before it — wording, stated length, key, chords, voice,
// role, instruments, and cues, each only where stated — what kind
// of section stands before and after each verse, and which named
// shapes the sequence traces exactly, all of them, with none
// declared the song's identity.
//
// This is the verse companion to music/chorusDepth.ts (the labeled
// chorus and how it returns), music/introDepth.ts (the labeled
// intro and the entry it makes), music/outroDepth.ts (the labeled
// outro and the exit it makes), music/bridgeDepth.ts (the labeled
// bridge in context), music/hookDepth.ts (hook/chorus/refrain
// occurrences and their returns as stated occurrences),
// music/structureDepth.ts (section order as a whole, where a verse
// is one kind among many), and music/energyDepth.ts /
// music/tempoDepth.ts (stated intensity, layers, and tempo arcs).
// Here the subject is the labeled verse and how the verses vary
// across the song as written.
//
// Nothing here ranks a verse. A song with no verse, a verse
// opening the song, two verses back to back, verses that repeat
// their wording exactly, verses that share no wording at all, a
// verse longer than its choruses, a verse carrying the title
// words, and a verse with no stated wording are all ordinary
// shapes with traditions behind them; this module names the shape
// and the counts and leaves the writing to the writer. There is
// no target length, no required verse count, and no verdict on
// where the first verse falls, how the verses are spaced, or how
// much they change from one to the next.
//
// Honesty rules (same contract as music/chorusDepth.ts,
// music/introDepth.ts, music/outroDepth.ts,
// music/structureDepth.ts, music/bridgeDepth.ts,
// music/hookDepth.ts, and music/energyDepth.ts):
//   - Only a section the writer labeled verse (or stated kind
//     "verse" for) is read as a verse. Nothing is promoted to a
//     verse by position or by wording alone: a chorus, a
//     pre-chorus, a bridge, a custom label, or an unlabeled
//     passage standing where a verse might stand stays its own
//     kind, however verse-like its placement or wording looks.
//     Pre-chorus, chorus, post-chorus, hook, refrain, and bridge
//     are their own kinds here, as structureDepth reads them;
//     they are counted beside the verse as context and never
//     folded into the verse count, and a stated kind wins over
//     the label in both directions (a "Chorus" stated kind
//     "verse" is a verse; a "Verse 2" stated kind "chorus" is
//     not, and its label is still kept verbatim).
//   - Labels are kept verbatim. "Verse", "Verse 1", "Final
//     Verse", and "V" share the verse kind and differ as labels;
//     both facts are reported, variant numbers as written.
//   - Lengths, starts, tempo, intensity, key, chords, voice,
//     role, instruments, layers, and cues are read only where
//     stated. A total that would need an unstated length is
//     null, with the known part reported separately and labeled
//     as the known part; no default verse length, tempo, meter,
//     or song length is assumed. Seconds derived from stated
//     bars or beats at a stated tempo are labeled derived and
//     kept beside, never instead of, a stated duration.
//   - A verse with no stated wording is described that way,
//     never as instrumental: wording may simply not have been
//     written down. Likewise an unstated instrument list says
//     nothing about what plays; instruments and cues are the
//     writer's own stated names, kept verbatim and matched
//     case-insensitively.
//   - startBar is a 1-based bar number as written in a score
//     (bar 1 opens the song); startBeat and startSeconds are
//     elapsed from the song's start. Position shares over the
//     section sequence count written sections; played shares,
//     gaps, and totals expand stated repeats and say so. The two
//     are never mixed in one number.
//   - Repeat counts state total plays ("Verse 1 x2" is the verse
//     played twice). The written sequence is the reading's
//     subject; the expanded sequence is available from
//     expandVerseRepeats and played totals are labeled as
//     played. A repeat count is a stated play count, not
//     evidence that a section is a verse.
//   - Variation between verses is read as written, at two depths
//     for wording and both are reported: exact text (case and
//     punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated
//     verse is the comparison reference for later verses; that
//     is an ordering fact, not a claim that it is the original
//     or canonical form, and a later verse is never called a
//     return of it. Where a channel is unstated on either side
//     of a comparison, the comparison is unstated, not a claim
//     of sameness or of change. Verse words are counted as
//     echoing only against stated non-verse wording; where the
//     rest of the song states no wording, that comparison is
//     unstated, not a claim that no word echoes elsewhere.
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
export const MAX_VERSE_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_VERSE_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_VERSE_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_VERSE_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_VERSE_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_VERSE_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_VERSE_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_VERSE_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_VERSE_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_VERSE_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by verse material; count exact. */
export const MAX_VERSE_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside verse wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_VERSE_PHRASE_WORDS_READ = 120_000;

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
export const normalizeVerseWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function verseLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** True when a label as written classifies as the verse kind. */
export function isVerseLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "verse";
}

/**
 * True when a label as written is a chorus label. A chorus is
 * context here, never a verse by its label alone.
 */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/**
 * True when a label as written is a bridge label. A bridge is
 * context here, never a verse by its label alone.
 */
export function isBridgeLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "bridge";
}

/**
 * True when a label as written is a hook label. A hook is context
 * here, never a verse by its label alone.
 */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/**
 * True when a label as written is a refrain label. A refrain is
 * context here, never a verse by its label alone.
 */
export function isRefrainLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "refrain";
}

/** True when a label as written is a pre-chorus label. */
export function isPreChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "pre-chorus";
}

/** True when a label as written is a post-chorus label. */
export function isPostChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "post-chorus";
}

/** A stated key as read for a verse section; see parseVerseKey. */
export type ParsedVerseKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section. The same table
 * bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseVerseKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface VerseSectionObject {
  /** Label as written, e.g. "Verse 1", "Chorus", "Rain Room". */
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
   * "gang vocals", "sample", "spoken", "ad-libs". Read as stated
   * names only; no cue promotes a section to a verse.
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
 * One section of the stated sequence: a label string ("Verse",
 * "Verse:16", "Chorus x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never a verse, however often its wording
 * returns.
 */
export type VerseInput = string | number | VerseSectionObject;

export interface VerseOptions {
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
  /** Stated song title, read against the verse wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside verse
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Chorus:8", bracketed labels,
 * arrows). Wording is not carried by this form; use
 * parseVerseDocument for a lyric document.
 */
export function parseVerseText(text: string): VerseSectionObject[] {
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
 * Read sections out of a lyric document: header lines — "[Verse]",
 * "# Verse 1", "**Final Verse (16 bars)**", a known label with a
 * colon ("Verse:"), or a bare known label in capitals ("VERSE") —
 * start sections, and the non-blank lines under each are kept as
 * that section's wording. A header may carry a bar count and a
 * repeat the way structure text does. Non-blank text before the
 * first header is one unlabeled opening section; a document with
 * no headers is one unlabeled section. Only sections the writer
 * labeled verse are verses in the reading; a hook, refrain,
 * pre-chorus, or unlabeled passage keeps its own kind however
 * often its wording returns.
 */
export function parseVerseDocument(text: string): VerseSectionObject[] {
  const sections: VerseSectionObject[] = [];
  let current: { object: VerseSectionObject; lines: string[] } | null = null;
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

export interface VerseSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Verse 2" → 2), else null. */
  variant: number | null;
  /** True only for the verse kind, however it was stated. */
  isVerse: boolean;
  /** True when the label as written is a chorus label. */
  chorusLabel: boolean;
  /** True when the label as written is a bridge label. */
  bridgeLabel: boolean;
  /** True when the label as written is a hook label. */
  hookLabel: boolean;
  /** True when the label as written is a refrain label. */
  refrainLabel: boolean;
  /** True when the label as written is a pre-chorus label. */
  preChorusLabel: boolean;
  /** True when the label as written is a post-chorus label. */
  postChorusLabel: boolean;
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
  parsedKey: ParsedVerseKey | null;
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

export interface UnreadVerseInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: VerseSection[];
  unread: UnreadVerseInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

/**
 * Chorus-like kinds beside the verse, as chorusDepth counts them:
 * chorus, hook, and refrain. Membership is context only; none of
 * them is ever a verse in this reading, and none is folded into
 * the verse count.
 */
const CHORUS_LIKE: ReadonlySet<SectionKindName> = new Set([
  "chorus",
  "hook",
  "refrain",
]);

function renderGiven(input: VerseInput): string {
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

function normalize(input: readonly VerseInput[] | string): Normalized {
  const given: readonly VerseInput[] =
    typeof input === "string" ? parseVerseText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_VERSE_SECTIONS;
  const read = truncated ? given.slice(0, MAX_VERSE_SECTIONS) : given;
  const sections: VerseSection[] = [];
  const unread: UnreadVerseInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_VERSE_SECTIONS} sections was counted, not read; ` +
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
    let object: VerseSectionObject | null;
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
    let kindSource: VerseSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_VERSE_SECTIONS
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
    const lines = verseLinesOf(text);
    const allWords = normalizeVerseWords(text);
    const words = allWords.slice(0, MAX_VERSE_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseVerseKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_VERSE_CHORDS_PER_SECTION);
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
      MAX_VERSE_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_VERSE_CUES_PER_SECTION);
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
      isVerse: kind === "verse",
      chorusLabel: isChorusLabel(label),
      bridgeLabel: isBridgeLabel(label),
      hookLabel: isHookLabel(label),
      refrainLabel: isRefrainLabel(label),
      preChorusLabel: isPreChorusLabel(label),
      postChorusLabel: isPostChorusLabel(label),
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
  assumptions: string[];
}

function resolveOptions(options: VerseOptions): ResolvedOptions {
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
    assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

export interface VerseKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface VerseContext {
  kindUses: VerseKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonVerseCount: number;
  /** Chorus, hook, and refrain sections, counted together. */
  chorusLikeCount: number;
  /** Hook sections beside the verse; context, never verses. */
  hookCount: number;
  /** Refrain sections beside the verse; context, never verses. */
  refrainCount: number;
  preChorusCount: number;
  postChorusCount: number;
  chorusCount: number;
  bridgeCount: number;
  introCount: number;
  outroCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
  /** Verse labels as written, in first-appearance order. */
  verseLabels: string[];
}

function buildContext(sections: readonly VerseSection[]): VerseContext {
  const byKind = new Map<SectionKindName, VerseKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as VerseKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonVerseCount: sections.filter((s) => !s.isVerse).length,
    chorusLikeCount: sections.filter((s) => CHORUS_LIKE.has(s.kind)).length,
    hookCount: countOf("hook"),
    refrainCount: countOf("refrain"),
    preChorusCount: countOf("pre-chorus"),
    postChorusCount: countOf("post-chorus"),
    chorusCount: countOf("chorus"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    outroCount: countOf("outro"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
    verseLabels: byKind.get("verse")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement and spacing                                               */
/* ------------------------------------------------------------------ */

export type VerseZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function verseZoneOf(positionShare: number): VerseZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface VerseNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface VerseNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the verse. */
  sectionsBetween: number;
}

export interface VersePlacement {
  /** 0-based order among the verses; 0 is the first stated verse. */
  verseOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this verse. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: VerseZone | null;
  /** True when this verse is the first written section. */
  opensSong: boolean;
  /** True when this verse is the last written section. */
  closesSong: boolean;
  /** Consecutive verses this one stands in, and its place in them. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: VerseNeighborRef | null;
  next: VerseNeighborRef | null;
  nearestChorusBefore: VerseNearestKindRef | null;
  nearestChorusAfter: VerseNearestKindRef | null;
  nearestPreChorusBefore: VerseNearestKindRef | null;
  nearestPreChorusAfter: VerseNearestKindRef | null;
  nearestPostChorusAfter: VerseNearestKindRef | null;
  nearestBridgeBefore: VerseNearestKindRef | null;
  nearestBridgeAfter: VerseNearestKindRef | null;
  chorusesBefore: number;
  chorusesAfter: number;
  /** Hook/refrain sections before / after, counted as context. */
  hookRefrainBefore: number;
  hookRefrainAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this verse, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a verse
   * opening the sequence.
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

export interface VerseGap {
  fromVerseOrdinal: number;
  toVerseOrdinal: number;
  /** Written sections standing between the two verses. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  /** Choruses standing between the two verses. */
  chorusesBetween: number;
  /**
   * Played length between the verses, repeats expanded. Each is
   * null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  verses: VersePlacement[];
  firstVerseSectionIndex: number | null;
  lastVerseSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<VerseZone, number>;
  /** Spacing between successive verses, in sequence order. */
  gaps: VerseGap[];
  /** Adjacent verse pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive verses anywhere in the sequence. */
  longestRunLength: number;
  /** Verses standing in the opening / closing run, where any. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first verse / after the last, written and
   * played. Null where the sequence states no verse.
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
  /** Written verses over written sections. */
  verseShareOfSections: number | null;
  /** Played verse sections over played sections. */
  playedVerseShare: number | null;
}

function neighborRef(
  section: VerseSection | undefined,
): VerseNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly VerseSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: VerseSection) => boolean,
): VerseNearestKindRef | null {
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
  sections: readonly VerseSection[],
  pick: (section: VerseSection) => number | null,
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
  sections: readonly VerseSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly VerseSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const verses: VersePlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isVerse) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isVerse) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isVerse) runEnd += 1;
    verses.push({
      verseOrdinal: verses.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : verseZoneOf(positionShare),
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
      nearestChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "chorus",
      ),
      nearestChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "chorus",
      ),
      nearestPreChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "pre-chorus",
      ),
      nearestPreChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "pre-chorus",
      ),
      nearestPostChorusAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "post-chorus",
      ),
      nearestBridgeBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "bridge",
      ),
      nearestBridgeAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "bridge",
      ),
      chorusesBefore: before.filter((s) => s.kind === "chorus").length,
      chorusesAfter: after.filter((s) => s.kind === "chorus").length,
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
  const verseAts = sections
    .map((section, at) => (section.isVerse ? at : -1))
    .filter((at) => at >= 0);
  const gaps: VerseGap[] = [];
  for (let i = 1; i < verseAts.length; i++) {
    const between = sections.slice(verseAts[i - 1] + 1, verseAts[i]);
    gaps.push({
      fromVerseOrdinal: i - 1,
      toVerseOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      chorusesBetween: between.filter((s) => s.kind === "chorus").length,
      playedBarsBetween: playedLengthOf(between, (s) => s.bars),
      playedBeatsBetween: playedLengthOf(between, (s) => s.beats),
      playedSecondsBetween: playedLengthOf(
        between, (s) => s.durationSeconds,
      ),
    });
  }
  const zoneCounts: Record<VerseZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const verse of verses) {
    if (verse.zone !== null) zoneCounts[verse.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isVerse) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (
    closingRunLength < n &&
    sections[n - 1 - closingRunLength].isVerse
  ) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedVerses = sections
    .filter((s) => s.isVerse)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = verseAts[0];
  const lastAt = verseAts[verseAts.length - 1];
  return {
    verses,
    firstVerseSectionIndex: verses[0]?.sectionIndex ?? null,
    lastVerseSectionIndex:
      verses[verses.length - 1]?.sectionIndex ?? null,
    firstPositionShare: verses[0]?.positionShare ?? null,
    lastPositionShare: verses[verses.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      verses.length === 0
        ? 0
        : Math.max(...verses.map((c) => c.runLength)),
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
    verseShareOfSections: ratio(verses.length, n),
    playedVerseShare: ratio(playedVerses, playedTotal),
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type VerseMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

const MEASURE_PICK: Readonly<
  Record<VerseMeasureUnit, (section: VerseSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly VerseMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface VerseMeasure {
  unit: VerseMeasureUnit;
  /** Sections / verses stating this measure. */
  statedSections: number;
  statedVerses: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Every verse states it, so the verse total is whole. */
  verseComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownVerseTotal: number;
  /** Known sums with stated repeats expanded — the played known part. */
  playedKnownTotal: number;
  playedKnownVerseTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Verse written total; null unless every verse states it. */
  verseTotal: number | null;
  /** Verse played total; null unless every verse states it. */
  playedVerseTotal: number | null;
  /** Known verse sum over the known total, written and played. */
  verseShareOfKnown: number | null;
  playedVerseShareOfKnown: number | null;
  /** Verse total over song total, where both are whole. */
  verseShareOfTotal: number | null;
  playedVerseShareOfTotal: number | null;
  meanSection: number | null;
  meanVerse: number | null;
  meanNonVerse: number | null;
  medianSection: number | null;
  medianVerse: number | null;
  minVerse: number | null;
  maxVerse: number | null;
  /** Mean verse over mean section / chorus / hook-refrain / bridge. */
  verseVsMeanSection: number | null;
  verseVsMeanChorus: number | null;
  verseVsMeanHookRefrain: number | null;
  verseVsMeanBridge: number | null;
  /** First / last verse's stated value, else null. */
  firstVerseValue: number | null;
  lastVerseValue: number | null;
  /** Stated verse values in sequence order. */
  verseValues: number[];
}

export interface VerseSeconds {
  verseOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface VerseBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<VerseMeasureUnit, VerseMeasure>;
  /**
   * Verse seconds where they can be read: a stated duration as
   * stated, else stated beats (or bars at a stated beats-per-bar)
   * at the section's stated tempo or the stated option tempo.
   * Verses with no route to seconds are absent, not estimated.
   */
  verseSeconds: VerseSeconds[];
  /** Stated verse bar lengths and how many verses state each. */
  barLengthUses: VerseBarLengthUse[];
  /** Verses stating 1, 2, 4, 8, or 16 bars, counted as stated. */
  oneBarCount: number;
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  sixteenBarCount: number;
  /**
   * Played bars before the first verse; null unless every earlier
   * section states bars, and null where no verse is stated.
   */
  playedBarsBeforeFirstVerse: number | null;
  /** Known played bars before the first verse — the known part. */
  knownPlayedBarsBeforeFirstVerse: number | null;
}

function buildMeasure(
  sections: readonly VerseSection[],
  unit: VerseMeasureUnit,
): VerseMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const verses = sections.filter((s) => s.isVerse);
  const statedVerses = verses.filter((s) => pick(s) !== null);
  const statedNonVerses = stated.filter((s) => !s.isVerse);
  const sum = (list: readonly VerseSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const knownTotal = sum(stated, false);
  const knownVerseTotal = sum(statedVerses, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownVerseTotal = sum(statedVerses, true);
  const complete = sections.length > 0 && stated.length === sections.length;
  const verseComplete =
    verses.length > 0 && statedVerses.length === verses.length;
  const values = (list: readonly VerseSection[]) =>
    list.map((s) => pick(s) as number);
  const meanOf = (list: readonly VerseSection[]) =>
    list.length === 0 ? null : meanRaw(values(list));
  const meanVerseRaw = meanOf(statedVerses);
  const vsMean = (list: readonly VerseSection[]) => {
    const other = meanOf(list);
    return meanVerseRaw === null || other === null || other === 0
      ? null
      : round4(meanVerseRaw / other);
  };
  const verseValues = values(statedVerses);
  return {
    unit,
    statedSections: stated.length,
    statedVerses: statedVerses.length,
    complete,
    verseComplete,
    knownTotal,
    knownVerseTotal,
    playedKnownTotal,
    playedKnownVerseTotal,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    verseTotal: verseComplete ? knownVerseTotal : null,
    playedVerseTotal: verseComplete ? playedKnownVerseTotal : null,
    verseShareOfKnown: ratio(knownVerseTotal, knownTotal),
    playedVerseShareOfKnown: ratio(
      playedKnownVerseTotal, playedKnownTotal,
    ),
    verseShareOfTotal:
      complete && verseComplete ? ratio(knownVerseTotal, knownTotal) : null,
    playedVerseShareOfTotal:
      complete && verseComplete
        ? ratio(playedKnownVerseTotal, playedKnownTotal)
        : null,
    meanSection: mean(values(stated)),
    meanVerse: mean(verseValues),
    meanNonVerse: mean(values(statedNonVerses)),
    medianSection: median(values(stated)),
    medianVerse: median(verseValues),
    minVerse: verseValues.length === 0 ? null : Math.min(...verseValues),
    maxVerse: verseValues.length === 0 ? null : Math.max(...verseValues),
    verseVsMeanSection: vsMean(stated),
    verseVsMeanChorus: vsMean(stated.filter((s) => s.kind === "chorus")),
    verseVsMeanHookRefrain: vsMean(
      stated.filter((s) => s.kind === "hook" || s.kind === "refrain"),
    ),
    verseVsMeanBridge: vsMean(stated.filter((s) => s.kind === "bridge")),
    firstVerseValue:
      verses.length === 0 ? null : pick(verses[0]),
    lastVerseValue:
      verses.length === 0 ? null : pick(verses[verses.length - 1]),
    verseValues,
  };
}

/**
 * Seconds for one played section where a route exists, with how
 * they were read; null where no route was stated.
 */
function sectionSeconds(
  section: VerseSection,
  resolved: ResolvedOptions,
): { seconds: number; source: VerseSeconds["source"] } | null {
  if (section.durationSeconds !== null) {
    return { seconds: section.durationSeconds, source: "stated" };
  }
  const bpm = section.bpm ?? resolved.bpm;
  if (bpm === null) return null;
  if (section.beats !== null) {
    return {
      seconds: (section.beats * 60) / bpm,
      source: "beats-at-stated-tempo",
    };
  }
  if (section.bars !== null && resolved.beatsPerBar !== null) {
    return {
      seconds: (section.bars * resolved.beatsPerBar * 60) / bpm,
      source: "bars-at-stated-tempo",
    };
  }
  return null;
}

function buildLength(
  sections: readonly VerseSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = {} as Record<VerseMeasureUnit, VerseMeasure>;
  for (const unit of MEASURE_UNITS) {
    measures[unit] = buildMeasure(sections, unit);
  }
  const verseSeconds: VerseSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isVerse) continue;
    const at = ordinal;
    ordinal += 1;
    const read = sectionSeconds(section, resolved);
    if (read !== null) {
      verseSeconds.push({
        verseOrdinal: at,
        sectionIndex: section.index,
        seconds: round4(read.seconds),
        source: read.source,
      });
    }
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isVerse && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const firstVerseAt = sections.findIndex((s) => s.isVerse);
  const beforeFirst =
    firstVerseAt < 0 ? null : sections.slice(0, firstVerseAt);
  return {
    measures,
    verseSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    oneBarCount: barUses.get(1) ?? 0,
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    sixteenBarCount: barUses.get(16) ?? 0,
    playedBarsBeforeFirstVerse:
      beforeFirst === null
        ? null
        : playedLengthOf(beforeFirst, (s) => s.bars),
    knownPlayedBarsBeforeFirstVerse:
      beforeFirst === null
        ? null
        : round4(
            beforeFirst
              .filter((s) => s.bars !== null)
              .reduce(
                (sum, s) => sum + (s.bars as number) * s.repeatCount, 0,
              ),
          ),
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface VerseWordUse {
  word: string;
  /** Times the word stands in verse wording, written sections only. */
  count: number;
}

export interface VersePhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface VerseWordingDetail {
  verseOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Normalized words read (capped) and lines as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  longestLineWords: number | null;
  shortestLineWords: number | null;
  distinctWords: number;
  /** Distinct words of this verse also stated in non-verse wording. */
  echoedDistinctWords: number | null;
  /** Distinct words of this verse stated nowhere else. */
  verseOnlyDistinctWords: number | null;
  openingLine: string | null;
  closingLine: string | null;
  /** Words shared with the next section's opening / previous closing. */
  commonOpeningWithNext: number | null;
  commonClosingWithPrevious: number | null;
  /** Earlier sections carrying this exact / normalized text. */
  exactEchoCount: number;
  normalizedEchoCount: number;
  /** Of those, earlier non-verse sections. */
  exactNonVerseEchoCount: number;
  normalizedNonVerseEchoCount: number;
}

export interface VerseTitleReading {
  /** Title as stated, or null when no title option was given. */
  title: string | null;
  titleWords: string[];
  distinctTitleWords: number;
  /** Distinct title words standing in verse wording. */
  titleWordsInVerses: number | null;
  titleWordShareInVerses: number | null;
  /** Distinct title words in the first / last verse's wording. */
  titleWordsInFirstVerse: number | null;
  titleWordsInLastVerse: number | null;
  /** True when the whole normalized title stands in one verse. */
  titlePhraseInVerse: boolean | null;
  titlePhraseInFirstVerse: boolean | null;
  titlePhraseInLastVerse: boolean | null;
  /** Verses whose wording carries the whole title phrase. */
  versesWithTitlePhrase: number | null;
}

export interface WordingReading {
  /** Verses stating any wording / stating none. */
  versesWithWording: number;
  versesWithoutStatedWording: number;
  /** True when the first / last wording section is a verse. */
  firstWordingIsVerse: boolean | null;
  lastWordingIsVerse: boolean | null;
  /** Words read in verse wording, written sections only. */
  totalVerseWords: number;
  distinctVerseWords: number;
  /**
   * Distinct verse words also stated in non-verse wording
   * (echoed) and stated nowhere else (verse-only). Null where
   * the rest of the song states no wording: unstated, not zero.
   */
  echoedWordCount: number | null;
  verseOnlyWordCount: number | null;
  echoedWords: VerseWordUse[];
  verseOnlyWords: VerseWordUse[];
  echoedWordShare: number | null;
  /** Echoed share of verse word tokens, not just distinct words. */
  echoedTokenShare: number | null;
  /** Distinct words standing more than once in verse wording. */
  repeatedWordCount: number;
  repeatedWords: VerseWordUse[];
  /** Most-stated verse word and its written count, where any. */
  mostRepeatedWord: VerseWordUse | null;
  /** Repeated phrases inside verse wording, by stated lengths. */
  repeatedPhrases: VersePhraseUse[];
  repeatedPhraseCount: number;
  searchedPhraseLengths: number[];
  phraseCountingTruncated: boolean;
  perVerse: VerseWordingDetail[];
  title: VerseTitleReading;
}

function wordUses(
  counts: Map<string, number>,
  keep: (word: string) => boolean,
): VerseWordUse[] {
  return [...counts.entries()]
    .filter(([word]) => keep(word))
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

function containsPhrase(
  words: readonly string[],
  phrase: readonly string[],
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
  sections: readonly VerseSection[],
  requestedPhraseLengths: readonly number[],
  resolved: ResolvedOptions,
): WordingReading {
  const verses = sections.filter((s) => s.isVerse);
  const nonVerseWords = new Set<string>();
  for (const section of sections) {
    if (!section.isVerse) {
      for (const word of section.words) nonVerseWords.add(word);
    }
  }
  const restStatesWording = nonVerseWords.size > 0;
  const counts = new Map<string, number>();
  for (const verse of verses) {
    for (const word of verse.words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const totalVerseWords = verses.reduce(
    (sum, s) => sum + s.words.length, 0,
  );
  const echoed = wordUses(counts, (w) => nonVerseWords.has(w));
  const verseOnly = wordUses(counts, (w) => !nonVerseWords.has(w));
  const echoedTokens = echoed.reduce((sum, use) => sum + use.count, 0);
  const repeated = wordUses(counts, (w) => (counts.get(w) ?? 0) > 1);

  const searchedPhraseLengths = [
    ...new Set(
      requestedPhraseLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const phraseCounts = new Map<string, VersePhraseUse>();
  let phrasePositions = 0;
  let phraseCountingTruncated = false;
  for (const verse of verses) {
    for (const length of searchedPhraseLengths) {
      for (let i = 0; i + length <= verse.words.length; i++) {
        phrasePositions += 1;
        if (phrasePositions > MAX_VERSE_PHRASE_WORDS_READ) {
          phraseCountingTruncated = true;
          break;
        }
        const phrase = verse.words.slice(i, i + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use === undefined) {
          phraseCounts.set(phrase, { phrase, words: length, count: 1 });
        } else {
          use.count += 1;
        }
      }
      if (phraseCountingTruncated) break;
    }
    if (phraseCountingTruncated) break;
  }
  const repeatedPhrasesAll = [...phraseCounts.values()]
    .filter((use) => use.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.words - a.words ||
        a.phrase.localeCompare(b.phrase),
    );

  const atOf = new Map(sections.map((s, i) => [s, i]));
  const perVerse: VerseWordingDetail[] = verses.map(
    (verse, ordinal) => {
      const at = atOf.get(verse) as number;
      const lineWordCounts = verse.lines.map(
        (line) => normalizeVerseWords(line).length,
      );
      const distinct = new Set(verse.words);
      const echoedDistinct = [...distinct].filter((w) =>
        nonVerseWords.has(w),
      ).length;
      const earlier = sections.slice(0, at);
      const exactOf = (s: VerseSection) =>
        verse.words.length > 0 &&
        s.lines.join("\n") === verse.lines.join("\n");
      const normalizedOf = (s: VerseSection) =>
        verse.words.length > 0 &&
        s.words.join(" ") === verse.words.join(" ");
      const next = sections[at + 1];
      const previous = sections[at - 1];
      return {
        verseOrdinal: ordinal,
        sectionIndex: verse.index,
        label: verse.label,
        words: verse.words.length,
        lines: verse.lines.length,
        wordsPerLine:
          verse.lines.length === 0
            ? null
            : round4(verse.words.length / verse.lines.length),
        longestLineWords:
          lineWordCounts.length === 0 ? null : Math.max(...lineWordCounts),
        shortestLineWords:
          lineWordCounts.length === 0 ? null : Math.min(...lineWordCounts),
        distinctWords: distinct.size,
        echoedDistinctWords: restStatesWording ? echoedDistinct : null,
        verseOnlyDistinctWords: restStatesWording
          ? distinct.size - echoedDistinct
          : null,
        openingLine: verse.lines[0] ?? null,
        closingLine: verse.lines[verse.lines.length - 1] ?? null,
        commonOpeningWithNext:
          next === undefined || next.words.length === 0 ||
          verse.words.length === 0
            ? null
            : commonOpeningWords(verse.words, next.words),
        commonClosingWithPrevious:
          previous === undefined || previous.words.length === 0 ||
          verse.words.length === 0
            ? null
            : commonClosingWords(previous.words, verse.words),
        exactEchoCount: earlier.filter(exactOf).length,
        normalizedEchoCount: earlier.filter(normalizedOf).length,
        exactNonVerseEchoCount: earlier.filter(
          (s) => !s.isVerse && exactOf(s),
        ).length,
        normalizedNonVerseEchoCount: earlier.filter(
          (s) => !s.isVerse && normalizedOf(s),
        ).length,
      };
    },
  );

  const wordingSections = sections.filter((s) => s.words.length > 0);
  const titleWords =
    resolved.title === null ? [] : normalizeVerseWords(resolved.title);
  const distinctTitle = new Set(titleWords);
  const verseWordSet = new Set(counts.keys());
  const titleIn = (verse: VerseSection | undefined) =>
    resolved.title === null || verse === undefined
      ? null
      : [...distinctTitle].filter((w) => verse.words.includes(w)).length;
  const titlePhraseIn = (verse: VerseSection | undefined) =>
    resolved.title === null || verse === undefined || titleWords.length === 0
      ? null
      : containsPhrase(verse.words, titleWords);
  const title: VerseTitleReading = {
    title: resolved.title,
    titleWords,
    distinctTitleWords: distinctTitle.size,
    titleWordsInVerses:
      resolved.title === null
        ? null
        : [...distinctTitle].filter((w) => verseWordSet.has(w)).length,
    titleWordShareInVerses:
      resolved.title === null
        ? null
        : ratio(
            [...distinctTitle].filter((w) => verseWordSet.has(w)).length,
            distinctTitle.size,
          ),
    titleWordsInFirstVerse: titleIn(verses[0]),
    titleWordsInLastVerse: titleIn(verses[verses.length - 1]),
    titlePhraseInVerse:
      resolved.title === null || titleWords.length === 0
        ? null
        : verses.some((c) => containsPhrase(c.words, titleWords)),
    titlePhraseInFirstVerse: titlePhraseIn(verses[0]),
    titlePhraseInLastVerse: titlePhraseIn(verses[verses.length - 1]),
    versesWithTitlePhrase:
      resolved.title === null || titleWords.length === 0
        ? null
        : verses.filter((c) => containsPhrase(c.words, titleWords))
            .length,
  };

  return {
    versesWithWording: verses.filter((s) => s.words.length > 0).length,
    versesWithoutStatedWording: verses.filter(
      (s) => s.words.length === 0,
    ).length,
    firstWordingIsVerse:
      wordingSections.length === 0
        ? null
        : wordingSections[0].isVerse,
    lastWordingIsVerse:
      wordingSections.length === 0
        ? null
        : wordingSections[wordingSections.length - 1].isVerse,
    totalVerseWords,
    distinctVerseWords: counts.size,
    echoedWordCount: restStatesWording ? echoed.length : null,
    verseOnlyWordCount: restStatesWording ? verseOnly.length : null,
    echoedWords: restStatesWording
      ? echoed.slice(0, MAX_VERSE_WORDS_LISTED)
      : [],
    verseOnlyWords: restStatesWording
      ? verseOnly.slice(0, MAX_VERSE_WORDS_LISTED)
      : [],
    echoedWordShare: restStatesWording
      ? ratio(echoed.length, counts.size)
      : null,
    echoedTokenShare: restStatesWording
      ? ratio(echoedTokens, totalVerseWords)
      : null,
    repeatedWordCount: repeated.length,
    repeatedWords: repeated.slice(0, MAX_VERSE_WORDS_LISTED),
    mostRepeatedWord: repeated[0] ?? null,
    repeatedPhrases: repeatedPhrasesAll.slice(0, MAX_VERSE_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrasesAll.length,
    searchedPhraseLengths,
    phraseCountingTruncated,
    perVerse,
    title,
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface VerseKeyDetail {
  verseOrdinal: number;
  sectionIndex: number;
  /** Key text as written, else null. */
  stated: string | null;
  parsed: ParsedVerseKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Relation to the first verse's stated key. */
  relationToFirstVerse: KeyRelation;
  /** Semitones up from the previous tonic / to the next, 0–11. */
  tonicShiftFromPrevious: number | null;
  tonicShiftToNext: number | null;
  tonicShiftFromFirstVerse: number | null;
}

export interface VerseKeyUse {
  key: string;
  statedForms: string[];
  count: number;
  verseCount: number;
}

export interface VerseChordUse {
  /** Chord identity; enharmonic spellings share one. */
  identity: string;
  /** Symbols as written for this identity, first-appearance order. */
  symbols: string[];
  /** Stated occurrences in verse sections. */
  verseCount: number;
  /** Stated occurrences in non-verse sections. */
  restCount: number;
}

export type ChordSequenceRelation =
  | "same-as-written"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

export interface VerseChordDetail {
  verseOrdinal: number;
  sectionIndex: number;
  chords: string[];
  distinctChords: number;
  /** Symbols whose identity is also stated in non-verse sections. */
  sharedSymbols: string[];
  /** Symbols whose identity is stated in verse sections only. */
  verseOnlySymbols: string[];
  openingChord: string | null;
  closingChord: string | null;
  /** Closing chord identity against the next section's opening. */
  closingMatchesNextOpening: boolean | null;
  openingMatchesPreviousClosing: boolean | null;
  /** Chord sequence against the first verse, as written. */
  sequenceRelationToFirstVerse: ChordSequenceRelation;
  /**
   * Earlier sections whose stated chord sequence equals this
   * verse's exactly, and of those the non-verse ones. Null
   * where this verse states no chords.
   */
  sequenceEqualsEarlierCount: number | null;
  sequenceEqualsEarlierNonVerseCount: number | null;
}

export interface HarmonyReading {
  perVerseKey: VerseKeyDetail[];
  distinctKeys: VerseKeyUse[];
  versesStatingKey: number;
  /** Verses whose parsed key matches the previous section's. */
  versesSameKeyAsPrevious: number;
  versesDifferentTonicFromPrevious: number;
  /** Later verses stating a different tonic from the first. */
  laterVersesDifferentTonicFromFirst: number;
  perVerseChords: VerseChordDetail[];
  chordUses: VerseChordUse[];
  distinctVerseChords: number;
  versesStatingChords: number;
}

function chordSequenceRelation(
  first: VerseSection,
  second: VerseSection,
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
  const firstIds = new Set(first.chordIdentities);
  return second.chordIdentities.some((id) => firstIds.has(id))
    ? "shared-chords"
    : "no-shared-chords";
}

function buildHarmony(sections: readonly VerseSection[]): HarmonyReading {
  const verses = sections.filter((s) => s.isVerse);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const firstVerse = verses[0];
  const tonicShift = (
    from: ParsedVerseKey | null,
    to: ParsedVerseKey | null,
  ): number | null =>
    from === null || to === null
      ? null
      : intervalSemitones(from.tonicPitchClass, to.tonicPitchClass);
  const perVerseKey: VerseKeyDetail[] = verses.map((verse, ordinal) => {
    const at = atOf.get(verse) as number;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    return {
      verseOrdinal: ordinal,
      sectionIndex: verse.index,
      stated: verse.key,
      parsed: verse.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null, verse.parsedKey,
      ),
      relationToNext: keyRelationOf(
        verse.parsedKey, next?.parsedKey ?? null,
      ),
      relationToFirstVerse:
        ordinal === 0
          ? verse.parsedKey === null
            ? "unstated"
            : "same-as-written"
          : keyRelationOf(firstVerse?.parsedKey ?? null, verse.parsedKey),
      tonicShiftFromPrevious: tonicShift(
        previous?.parsedKey ?? null, verse.parsedKey,
      ),
      tonicShiftToNext: tonicShift(
        verse.parsedKey, next?.parsedKey ?? null,
      ),
      tonicShiftFromFirstVerse:
        ordinal === 0
          ? verse.parsedKey === null
            ? null
            : 0
          : tonicShift(firstVerse?.parsedKey ?? null, verse.parsedKey),
    };
  });
  const keyUses = new Map<string, VerseKeyUse>();
  for (const section of sections) {
    if (section.parsedKey === null || section.key === null) continue;
    let use = keyUses.get(section.parsedKey.key);
    if (use === undefined) {
      use = {
        key: section.parsedKey.key,
        statedForms: [],
        count: 0,
        verseCount: 0,
      };
      keyUses.set(section.parsedKey.key, use);
    }
    if (!use.statedForms.includes(section.key)) {
      use.statedForms.push(section.key);
    }
    use.count += 1;
    if (section.isVerse) use.verseCount += 1;
  }
  const restChordIds = new Set<string>();
  for (const section of sections) {
    if (!section.isVerse) {
      for (const id of section.chordIdentities) restChordIds.add(id);
    }
  }
  const chordUseMap = new Map<string, VerseChordUse>();
  for (const section of sections) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      let use = chordUseMap.get(identity);
      if (use === undefined) {
        use = { identity, symbols: [], verseCount: 0, restCount: 0 };
        chordUseMap.set(identity, use);
      }
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      if (section.isVerse) use.verseCount += 1;
      else use.restCount += 1;
    });
  }
  const perVerseChords: VerseChordDetail[] = verses.map(
    (verse, ordinal) => {
      const at = atOf.get(verse) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      const sharedSymbols: string[] = [];
      const verseOnlySymbols: string[] = [];
      verse.chords.forEach((symbol, i) => {
        if (restChordIds.has(verse.chordIdentities[i])) {
          if (!sharedSymbols.includes(symbol)) sharedSymbols.push(symbol);
        } else if (!verseOnlySymbols.includes(symbol)) {
          verseOnlySymbols.push(symbol);
        }
      });
      const earlier = sections.slice(0, at);
      const sequenceEquals = (s: VerseSection) =>
        verse.chords.length > 0 &&
        s.chordIdentities.join(" ") === verse.chordIdentities.join(" ");
      return {
        verseOrdinal: ordinal,
        sectionIndex: verse.index,
        chords: [...verse.chords],
        distinctChords: new Set(verse.chordIdentities).size,
        sharedSymbols,
        verseOnlySymbols,
        openingChord: verse.chords[0] ?? null,
        closingChord: verse.chords[verse.chords.length - 1] ?? null,
        closingMatchesNextOpening:
          verse.chords.length === 0 || next === undefined ||
          next.chords.length === 0
            ? null
            : verse.chordIdentities[verse.chordIdentities.length - 1] ===
              next.chordIdentities[0],
        openingMatchesPreviousClosing:
          verse.chords.length === 0 || previous === undefined ||
          previous.chords.length === 0
            ? null
            : verse.chordIdentities[0] ===
              previous.chordIdentities[
                previous.chordIdentities.length - 1
              ],
        sequenceRelationToFirstVerse:
          ordinal === 0 || firstVerse === undefined
            ? verse.chords.length === 0
              ? "unstated"
              : "same-as-written"
            : chordSequenceRelation(firstVerse, verse),
        sequenceEqualsEarlierCount:
          verse.chords.length === 0
            ? null
            : earlier.filter(sequenceEquals).length,
        sequenceEqualsEarlierNonVerseCount:
          verse.chords.length === 0
            ? null
            : earlier.filter((s) => !s.isVerse && sequenceEquals(s))
                .length,
      };
    },
  );
  const chordUses = [...chordUseMap.values()]
    .filter((use) => use.verseCount > 0)
    .sort(
      (a, b) =>
        b.verseCount - a.verseCount ||
        a.identity.localeCompare(b.identity),
    );
  return {
    perVerseKey,
    distinctKeys: [...keyUses.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    ),
    versesStatingKey: verses.filter((s) => s.key !== null).length,
    versesSameKeyAsPrevious: perVerseKey.filter(
      (d) => d.relationToPrevious === "same-as-written",
    ).length,
    versesDifferentTonicFromPrevious: perVerseKey.filter(
      (d) => d.relationToPrevious === "different-tonic",
    ).length,
    laterVersesDifferentTonicFromFirst: perVerseKey.filter(
      (d) =>
        d.verseOrdinal > 0 && d.relationToFirstVerse === "different-tonic",
    ).length,
    perVerseChords,
    chordUses: chordUses.slice(0, MAX_VERSE_CHORDS_LISTED),
    distinctVerseChords: chordUses.length,
    versesStatingChords: verses.filter((s) => s.chords.length > 0)
      .length,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: stated delivery and arrangement beside the verse         */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface NumericContrastDetail {
  verseOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** Next section's value minus this verse's, where both stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This verse's value minus the previous section's. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
  /** This verse's value minus the first verse's, where both stated. */
  deltaFromFirstVerse: number | null;
}

export interface NumericContrast {
  statedVerses: number;
  statedNonVerses: number;
  verseMean: number | null;
  nonVerseMean: number | null;
  /** Verse mean minus non-verse mean, where both exist. */
  difference: number | null;
  /** Verse mean over non-verse mean, where both exist. */
  ratio: number | null;
  verseMin: number | null;
  verseMax: number | null;
  perVerse: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly VerseSection[],
  pick: (section: VerseSection) => number | null,
): NumericContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const verses = sections.filter((s) => s.isVerse);
  const verseValues = verses
    .map(pick)
    .filter((v): v is number => v !== null);
  const nonVerseValues = sections
    .filter((s) => !s.isVerse)
    .map(pick)
    .filter((v): v is number => v !== null);
  const verseMeanRaw = meanRaw(verseValues);
  const nonVerseMeanRaw = meanRaw(nonVerseValues);
  const firstValue = verses.length === 0 ? null : pick(verses[0]);
  return {
    statedVerses: verseValues.length,
    statedNonVerses: nonVerseValues.length,
    verseMean: mean(verseValues),
    nonVerseMean: mean(nonVerseValues),
    difference:
      verseMeanRaw === null || nonVerseMeanRaw === null
        ? null
        : round4(verseMeanRaw - nonVerseMeanRaw),
    ratio:
      verseMeanRaw === null || nonVerseMeanRaw === null ||
      nonVerseMeanRaw === 0
        ? null
        : round4(verseMeanRaw / nonVerseMeanRaw),
    verseMin:
      verseValues.length === 0 ? null : Math.min(...verseValues),
    verseMax:
      verseValues.length === 0 ? null : Math.max(...verseValues),
    perVerse: verses.map((section, ordinal) => {
      const at = atOf.get(section) as number;
      const value = pick(section);
      const nextValue =
        sections[at + 1] === undefined ? null : pick(sections[at + 1]);
      const previousValue =
        sections[at - 1] === undefined ? null : pick(sections[at - 1]);
      const deltaToNext =
        value === null || nextValue === null
          ? null
          : round4(nextValue - value);
      const deltaFromPrevious =
        value === null || previousValue === null
          ? null
          : round4(value - previousValue);
      return {
        verseOrdinal: ordinal,
        sectionIndex: section.index,
        value,
        deltaToNext,
        directionToNext: directionOf(deltaToNext),
        deltaFromPrevious,
        directionFromPrevious: directionOf(deltaFromPrevious),
        deltaFromFirstVerse:
          value === null || firstValue === null
            ? null
            : round4(value - firstValue),
      };
    }),
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

function attributionRelation(
  a: string | null,
  b: string | null,
): AttributionRelation {
  return a === null || b === null ? "unstated" : a === b ? "same" : "different";
}

export interface AttributionDetail {
  verseOrdinal: number;
  sectionIndex: number;
  /** Value verbatim as written, else null. */
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToNext: AttributionRelation;
  relationToFirstVerse: AttributionRelation;
  /** True when no non-verse section states this value. */
  verseOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedVerses: number;
  distinctVerseValues: string[];
  versesWithVerseOnlyValue: number;
  perVerse: AttributionDetail[];
}

function buildAttribution(
  sections: readonly VerseSection[],
  pick: (section: VerseSection) => string | null,
  pickKey: (section: VerseSection) => string | null,
): AttributionContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const verses = sections.filter((s) => s.isVerse);
  const restKeys = new Set(
    sections
      .filter((s) => !s.isVerse)
      .map(pickKey)
      .filter((k): k is string => k !== null),
  );
  const restStatesAny = sections.some(
    (s) => !s.isVerse && pickKey(s) !== null,
  );
  const distinctValues: string[] = [];
  for (const verse of verses) {
    const value = pick(verse);
    if (value !== null && !distinctValues.includes(value)) {
      distinctValues.push(value);
    }
  }
  const firstKey = verses.length === 0 ? null : pickKey(verses[0]);
  const perVerse: AttributionDetail[] = verses.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const key = pickKey(section);
    return {
      verseOrdinal: ordinal,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: attributionRelation(
        sections[at - 1] === undefined ? null : pickKey(sections[at - 1]),
        key,
      ),
      relationToNext: attributionRelation(
        key,
        sections[at + 1] === undefined ? null : pickKey(sections[at + 1]),
      ),
      relationToFirstVerse:
        ordinal === 0
          ? key === null
            ? "unstated"
            : "same"
          : attributionRelation(firstKey, key),
      verseOnlyValue:
        key === null || !restStatesAny ? null : !restKeys.has(key),
    };
  });
  return {
    statedVerses: verses.filter((s) => pick(s) !== null).length,
    distinctVerseValues: distinctValues,
    versesWithVerseOnlyValue: perVerse.filter(
      (d) => d.verseOnlyValue === true,
    ).length,
    perVerse,
  };
}

export interface VerseNameUse {
  name: string;
  /** Verses stating this name / non-verse sections stating it. */
  verseCount: number;
  restCount: number;
}

export interface VerseNameDetail {
  verseOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names also stated in non-verse sections / verse-only names. */
  sharedNames: string[];
  verseOnlyNames: string[];
  /** Names entering / leaving against the previous section. */
  enteringFromPrevious: string[] | null;
  leavingFromPrevious: string[] | null;
}

export interface NameContrast {
  versesStating: number;
  distinctVerseNames: number;
  uses: VerseNameUse[];
  perVerse: VerseNameDetail[];
}

function buildNameContrast(
  sections: readonly VerseSection[],
  pickNames: (section: VerseSection) => string[],
  pickKeys: (section: VerseSection) => string[],
): NameContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const verses = sections.filter((s) => s.isVerse);
  const restKeys = new Set<string>();
  for (const section of sections) {
    if (!section.isVerse) {
      for (const key of pickKeys(section)) restKeys.add(key);
    }
  }
  const useMap = new Map<string, VerseNameUse & { key: string }>();
  for (const section of sections) {
    pickNames(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      let use = useMap.get(key);
      if (use === undefined) {
        use = { key, name, verseCount: 0, restCount: 0 };
        useMap.set(key, use);
      }
      if (section.isVerse) use.verseCount += 1;
      else use.restCount += 1;
    });
  }
  const uses = [...useMap.values()]
    .filter((use) => use.verseCount > 0)
    .sort(
      (a, b) => b.verseCount - a.verseCount || a.name.localeCompare(b.name),
    )
    .map(({ name, verseCount, restCount }) => ({
      name,
      verseCount,
      restCount,
    }));
  const perVerse: VerseNameDetail[] = verses.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const previous = sections[at - 1];
    const names = pickNames(section);
    const keys = pickKeys(section);
    const sharedNames: string[] = [];
    const verseOnlyNames: string[] = [];
    names.forEach((name, i) => {
      if (restKeys.has(keys[i])) sharedNames.push(name);
      else verseOnlyNames.push(name);
    });
    let enteringFromPrevious: string[] | null = null;
    let leavingFromPrevious: string[] | null = null;
    if (previous !== undefined && pickNames(previous).length > 0 &&
        names.length > 0) {
      const previousKeys = new Set(pickKeys(previous));
      const keySet = new Set(keys);
      enteringFromPrevious = names.filter(
        (_, i) => !previousKeys.has(keys[i]),
      );
      leavingFromPrevious = pickNames(previous).filter(
        (_, i) => !keySet.has(pickKeys(previous)[i]),
      );
    }
    return {
      verseOrdinal: ordinal,
      sectionIndex: section.index,
      names: [...names],
      sharedNames,
      verseOnlyNames,
      enteringFromPrevious,
      leavingFromPrevious,
    };
  });
  return {
    versesStating: verses.filter((s) => pickNames(s).length > 0).length,
    distinctVerseNames: uses.length,
    uses: uses.slice(0, MAX_VERSE_NAMES_LISTED),
    perVerse,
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

function buildContrast(sections: readonly VerseSection[]): ContrastReading {
  return {
    intensity: buildNumericContrast(sections, (s) => s.intensity),
    bpm: buildNumericContrast(sections, (s) => s.bpm),
    layers: buildNumericContrast(sections, (s) => s.layerCount),
    voice: buildAttribution(sections, (s) => s.voice, (s) => s.voiceKey),
    role: buildAttribution(sections, (s) => s.role, (s) => s.roleKey),
    instruments: buildNameContrast(
      sections, (s) => s.instruments, (s) => s.instrumentKeys,
    ),
    cues: buildNameContrast(sections, (s) => s.cues, (s) => s.cueKeys),
  };
}

/* ------------------------------------------------------------------ */
/* Variation between verses, as written                     */
/* ------------------------------------------------------------------ */

export type VerseWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

function wordingRelationOf(
  first: VerseSection,
  second: VerseSection,
): VerseWordingRelation {
  if (first.words.length === 0 || second.words.length === 0) {
    return "unstated";
  }
  if (first.lines.join("\n") === second.lines.join("\n")) return "exact";
  if (first.words.join(" ") === second.words.join(" ")) {
    return "normalized-equal";
  }
  const firstWords = new Set(first.words);
  return second.words.some((w) => firstWords.has(w))
    ? "shared-words"
    : "no-shared-words";
}

export interface VerseVariationComparison {
  /** Wording at both depths; unstated where either side states none. */
  wordingRelation: VerseWordingRelation;
  sharedDistinctWords: number | null;
  /** Distinct words in this verse but not the reference, and the reverse. */
  addedDistinctWords: string[] | null;
  droppedDistinctWords: string[] | null;
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  /** Stated length differences (this verse minus the reference). */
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
  sharedInstrumentCount: number | null;
  newInstrumentCount: number | null;
  voiceRelation: AttributionRelation;
  roleRelation: AttributionRelation;
  intensityDifference: number | null;
  bpmDifference: number | null;
  layerDifference: number | null;
}

function compareVerseVariation(
  reference: VerseSection,
  verse: VerseSection,
): VerseVariationComparison {
  const bothWording =
    reference.words.length > 0 && verse.words.length > 0;
  const referenceWords = new Set(reference.words);
  const verseWords = new Set(verse.words);
  const difference = (
    a: number | null,
    b: number | null,
  ): number | null =>
    a === null || b === null ? null : round4(b - a);
  const sharedCount = (
    referenceKeys: readonly string[],
    verseKeys: readonly string[],
  ): { shared: number | null; added: number | null } => {
    if (referenceKeys.length === 0 || verseKeys.length === 0) {
      return { shared: null, added: null };
    }
    const referenceSet = new Set(referenceKeys);
    const verseSet = new Set(verseKeys);
    return {
      shared: [...verseSet].filter((k) => referenceSet.has(k)).length,
      added: [...verseSet].filter((k) => !referenceSet.has(k)).length,
    };
  };
  const chords = sharedCount(
    reference.chordIdentities, verse.chordIdentities,
  );
  const instruments = sharedCount(
    reference.instrumentKeys, verse.instrumentKeys,
  );
  return {
    wordingRelation: wordingRelationOf(reference, verse),
    sharedDistinctWords: bothWording
      ? [...verseWords].filter((w) => referenceWords.has(w)).length
      : null,
    addedDistinctWords: bothWording
      ? [...verseWords].filter((w) => !referenceWords.has(w)).sort()
      : null,
    droppedDistinctWords: bothWording
      ? [...referenceWords].filter((w) => !verseWords.has(w)).sort()
      : null,
    wordEditDistance: bothWording
      ? wordEditDistance(reference.words, verse.words)
      : null,
    commonOpeningWords: bothWording
      ? commonOpeningWords(reference.words, verse.words)
      : null,
    commonClosingWords: bothWording
      ? commonClosingWords(reference.words, verse.words)
      : null,
    barsDifference: difference(reference.bars, verse.bars),
    beatsDifference: difference(reference.beats, verse.beats),
    secondsDifference: difference(
      reference.durationSeconds, verse.durationSeconds,
    ),
    linesDifference: difference(reference.lineCount, verse.lineCount),
    wordsDifference: difference(reference.wordCount, verse.wordCount),
    repeatCountDifference: verse.repeatCount - reference.repeatCount,
    keyRelation: keyRelationOf(reference.parsedKey, verse.parsedKey),
    tonicShiftFromReference:
      reference.parsedKey === null || verse.parsedKey === null
        ? null
        : intervalSemitones(
            reference.parsedKey.tonicPitchClass,
            verse.parsedKey.tonicPitchClass,
          ),
    chordSequenceRelation: chordSequenceRelation(reference, verse),
    sharedChordCount: chords.shared,
    newChordCount: chords.added,
    sharedInstrumentCount: instruments.shared,
    newInstrumentCount: instruments.added,
    voiceRelation: attributionRelation(reference.voiceKey, verse.voiceKey),
    roleRelation: attributionRelation(reference.roleKey, verse.roleKey),
    intensityDifference: difference(reference.intensity, verse.intensity),
    bpmDifference: difference(reference.bpm, verse.bpm),
    layerDifference: difference(reference.layerCount, verse.layerCount),
  };
}

export interface VerseVariation {
  verseOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Against the first stated verse; null for the first itself. */
  vsFirst: VerseVariationComparison | null;
  /** Against the verse before this one; null for the first. */
  vsPrevious: VerseVariationComparison | null;
}

export interface VariationReading {
  /** Every verse, each against the first and the one before it. */
  verses: VerseVariation[];
  /** Later verses (after the first) by wording relation to it. */
  exactLaterVerses: number;
  normalizedEqualLaterVerses: number;
  variedLaterVerses: number;
  unstatedWordingLaterVerses: number;
  /** True when every later verse states the first's exact text. */
  allLaterVersesExact: boolean | null;
  /** True when every later verse matches the first in words. */
  allLaterVersesNormalizedEqual: boolean | null;
  /** Distinct exact texts / normalized wordings among verses. */
  distinctExactTexts: number;
  distinctNormalizedTexts: number;
  /** Verses stating wording, the base for the two counts above. */
  versesWithWording: number;
  /** Later verses stating more / fewer / the same bars. */
  longerThanFirstCount: number;
  shorterThanFirstCount: number;
  sameBarsAsFirstCount: number;
  /** Last verse against the first, where a later verse exists. */
  lastVsFirst: VerseVariationComparison | null;
}

function buildVariation(sections: readonly VerseSection[]): VariationReading {
  const verses = sections.filter((s) => s.isVerse);
  const first = verses[0];
  const entries: VerseVariation[] = verses.map((verse, ordinal) => ({
    verseOrdinal: ordinal,
    sectionIndex: verse.index,
    label: verse.label,
    vsFirst:
      ordinal === 0 || first === undefined
        ? null
        : compareVerseVariation(first, verse),
    vsPrevious:
      ordinal === 0 ? null : compareVerseVariation(verses[ordinal - 1], verse),
  }));
  const later = entries.slice(1);
  const relationCount = (relation: VerseWordingRelation) =>
    later.filter((r) => r.vsFirst?.wordingRelation === relation).length;
  const withWording = verses.filter((s) => s.words.length > 0);
  const barsVsFirst = later
    .map((r) => r.vsFirst?.barsDifference ?? null)
    .filter((v): v is number => v !== null);
  return {
    verses: entries,
    exactLaterVerses: relationCount("exact"),
    normalizedEqualLaterVerses: relationCount("normalized-equal"),
    variedLaterVerses:
      relationCount("shared-words") + relationCount("no-shared-words"),
    unstatedWordingLaterVerses: relationCount("unstated"),
    allLaterVersesExact:
      later.length === 0
        ? null
        : later.every((r) => r.vsFirst?.wordingRelation === "exact"),
    allLaterVersesNormalizedEqual:
      later.length === 0
        ? null
        : later.every(
            (r) =>
              r.vsFirst?.wordingRelation === "exact" ||
              r.vsFirst?.wordingRelation === "normalized-equal",
          ),
    distinctExactTexts: new Set(withWording.map((s) => s.lines.join("\n")))
      .size,
    distinctNormalizedTexts: new Set(
      withWording.map((s) => s.words.join(" ")),
    ).size,
    versesWithWording: withWording.length,
    longerThanFirstCount: barsVsFirst.filter((v) => v > 0).length,
    shorterThanFirstCount: barsVsFirst.filter((v) => v < 0).length,
    sameBarsAsFirstCount: barsVsFirst.filter((v) => v === 0).length,
    lastVsFirst: later[later.length - 1]?.vsFirst ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors: what stands before and after each verse                 */
/* ------------------------------------------------------------------ */

export interface VerseNeighborDetail {
  verseOrdinal: number;
  sectionIndex: number;
  previous: VerseNeighborRef | null;
  next: VerseNeighborRef | null;
  /** True when the previous section is a pre-chorus / chorus / bridge. */
  afterIntro: boolean;
  afterPreChorus: boolean;
  afterChorus: boolean;
  afterBridge: boolean;
  afterVerse: boolean;
  /** True when the next section is a post-chorus / chorus / bridge. */
  beforePreChorus: boolean;
  beforePostChorus: boolean;
  beforeChorus: boolean;
  beforeBridge: boolean;
  beforeVerse: boolean;
  beforeOutro: boolean;
}

export interface NeighborReading {
  perVerse: VerseNeighborDetail[];
  /** Kinds immediately before / after verses, with counts. */
  previousKindUses: VerseKindUse[];
  nextKindUses: VerseKindUse[];
  versesAfterIntro: number;
  versesAfterChorus: number;
  versesAfterPreChorus: number;
  versesAfterBridge: number;
  versesBeforePreChorus: number;
  versesBeforeChorus: number;
  versesBeforePostChorus: number;
  versesBeforeBridge: number;
  versesBeforeOutro: number;
  /** Chorus→verse and chorus→pre-chorus→verse arrivals, as written. */
  chorusToVerseArrivals: number;
  chorusPreChorusVerseSequences: number;
  /** Verse→pre-chorus→chorus sequences, as written. */
  versePreChorusChorusSequences: number;
  /** Verse→chorus departures, as written. */
  verseToChorusDepartures: number;
}

function neighborKindUses(
  sections: readonly VerseSection[],
  offset: -1 | 1,
): VerseKindUse[] {
  const byKind = new Map<SectionKindName, VerseKindUse>();
  const order: SectionKindName[] = [];
  sections.forEach((section, at) => {
    if (!section.isVerse) return;
    const neighbor = sections[at + offset];
    if (neighbor === undefined) return;
    let use = byKind.get(neighbor.kind);
    if (use === undefined) {
      use = { kind: neighbor.kind, count: 0, playedCount: 0, labels: [] };
      byKind.set(neighbor.kind, use);
      order.push(neighbor.kind);
    }
    use.count += 1;
    use.playedCount += neighbor.repeatCount;
    if (!use.labels.includes(neighbor.label)) {
      use.labels.push(neighbor.label);
    }
  });
  return order.map((kind) => byKind.get(kind) as VerseKindUse);
}

function buildNeighbors(sections: readonly VerseSection[]): NeighborReading {
  const verses = sections.filter((s) => s.isVerse);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const perVerse: VerseNeighborDetail[] = verses.map(
    (verse, ordinal) => {
      const at = atOf.get(verse) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      return {
        verseOrdinal: ordinal,
        sectionIndex: verse.index,
        previous: neighborRef(previous),
        next: neighborRef(next),
        afterIntro: previous?.kind === "intro",
        afterPreChorus: previous?.kind === "pre-chorus",
        afterChorus: previous?.kind === "chorus",
        afterBridge: previous?.kind === "bridge",
        afterVerse: previous?.isVerse === true,
        beforePreChorus: next?.kind === "pre-chorus",
        beforePostChorus: next?.kind === "post-chorus",
        beforeChorus: next?.kind === "chorus",
        beforeBridge: next?.kind === "bridge",
        beforeVerse: next?.isVerse === true,
        beforeOutro: next?.kind === "outro",
      };
    },
  );
  const count = (pick: (d: VerseNeighborDetail) => boolean) =>
    perVerse.filter(pick).length;
  let chorusPreChorusVerseSequences = 0;
  let versePreChorusChorusSequences = 0;
  sections.forEach((section, at) => {
    if (
      section.isVerse &&
      sections[at - 1]?.kind === "pre-chorus" &&
      sections[at - 2]?.kind === "chorus"
    ) {
      chorusPreChorusVerseSequences += 1;
    }
    if (
      section.isVerse &&
      sections[at + 1]?.kind === "pre-chorus" &&
      sections[at + 2]?.kind === "chorus"
    ) {
      versePreChorusChorusSequences += 1;
    }
  });
  return {
    perVerse,
    previousKindUses: neighborKindUses(sections, -1),
    nextKindUses: neighborKindUses(sections, 1),
    versesAfterIntro: count((d) => d.afterIntro),
    versesAfterChorus: count((d) => d.afterChorus),
    versesAfterPreChorus: count((d) => d.afterPreChorus),
    versesAfterBridge: count((d) => d.afterBridge),
    versesBeforePreChorus: count((d) => d.beforePreChorus),
    versesBeforeChorus: count((d) => d.beforeChorus),
    versesBeforePostChorus: count((d) => d.beforePostChorus),
    versesBeforeBridge: count((d) => d.beforeBridge),
    versesBeforeOutro: count((d) => d.beforeOutro),
    chorusToVerseArrivals: count((d) => d.afterChorus),
    chorusPreChorusVerseSequences,
    versePreChorusChorusSequences,
    verseToChorusDepartures: count((d) => d.beforeChorus),
  };
}

/* ------------------------------------------------------------------ */
/* Material echoes: verse material stated earlier, outside verses   */
/* ------------------------------------------------------------------ */

export interface VerseMaterialEcho {
  verseOrdinal: number;
  sectionIndex: number;
  /** Earlier non-verse sections carrying the exact wording. */
  exactWordingEchoCount: number;
  exactWordingEchoes: VerseNeighborRef[];
  /** Earlier non-verse sections carrying the normalized wording. */
  normalizedWordingEchoCount: number;
  /** Earlier non-verse sections with the same chord sequence. */
  chordSequenceEchoCount: number;
  chordSequenceEchoes: VerseNeighborRef[];
}

function buildMaterialEchoes(
  sections: readonly VerseSection[],
): VerseMaterialEcho[] {
  const verses = sections.filter((s) => s.isVerse);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  return verses.map((verse, ordinal) => {
    const at = atOf.get(verse) as number;
    const earlierNonVerse = sections
      .slice(0, at)
      .filter((s) => !s.isVerse);
    const exact = earlierNonVerse.filter(
      (s) =>
        verse.words.length > 0 &&
        s.lines.join("\n") === verse.lines.join("\n"),
    );
    const normalized = earlierNonVerse.filter(
      (s) =>
        verse.words.length > 0 &&
        s.words.join(" ") === verse.words.join(" "),
    );
    const chordEchoes = earlierNonVerse.filter(
      (s) =>
        verse.chords.length > 0 &&
        s.chordIdentities.join(" ") === verse.chordIdentities.join(" "),
    );
    const refs = (list: readonly VerseSection[]) =>
      list
        .slice(0, MAX_VERSE_ECHOES_LISTED)
        .map((s) => neighborRef(s) as VerseNeighborRef);
    return {
      verseOrdinal: ordinal,
      sectionIndex: verse.index,
      exactWordingEchoCount: exact.length,
      exactWordingEchoes: refs(exact),
      normalizedWordingEchoCount: normalized.length,
      chordSequenceEchoCount: chordEchoes.length,
      chordSequenceEchoes: refs(chordEchoes),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedVerseShape {
  id: string;
  name: string;
  /** Operational definition, stated exactly as matched. */
  definition: string;
}

export const NAMED_VERSE_SHAPES: readonly NamedVerseShape[] = [
  {
    id: "no-verse",
    name: "No labeled verse",
    definition:
      "No section is labeled verse or stated kind verse; hook, " +
      "refrain, pre-chorus, and repeated wording do not count.",
  },
  {
    id: "single-verse",
    name: "Single verse",
    definition: "Exactly one written section is a verse.",
  },
  {
    id: "multiple-verses",
    name: "Multiple verses",
    definition: "Two or more written sections are verses.",
  },
  {
    id: "verse-opens-song",
    name: "Verse opens the song",
    definition: "The first written section is a verse.",
  },
  {
    id: "verse-closes-song",
    name: "Verse closes the song",
    definition: "The last written section is a verse.",
  },
  {
    id: "verse-only-section",
    name: "Verse is the only section",
    definition: "The sequence states one section and it is a verse.",
  },
  {
    id: "opening-verse-run",
    name: "Opening verse run",
    definition: "Two or more verses stand consecutively at the opening.",
  },
  {
    id: "closing-verse-run",
    name: "Closing verse run",
    definition: "Two or more verses stand consecutively at the close.",
  },
  {
    id: "consecutive-verses",
    name: "Consecutive verses",
    definition: "Two verses stand with no section between them.",
  },
  {
    id: "verse-after-intro",
    name: "Verse after an intro",
    definition: "A verse stands immediately after an intro.",
  },
  {
    id: "verse-after-chorus",
    name: "Verse after a chorus",
    definition: "A verse stands immediately after a chorus.",
  },
  {
    id: "verse-after-pre-chorus",
    name: "Verse after a pre-chorus",
    definition: "A verse stands immediately after a pre-chorus.",
  },
  {
    id: "chorus-pre-chorus-verse-sequence",
    name: "Chorus, pre-chorus, verse sequence",
    definition:
      "A chorus stands immediately before a pre-chorus that " +
      "stands immediately before a verse, as written.",
  },
  {
    id: "verse-before-chorus",
    name: "Verse before a chorus",
    definition: "A verse stands immediately before a chorus.",
  },
  {
    id: "verse-before-pre-chorus",
    name: "Verse before a pre-chorus",
    definition: "A verse stands immediately before a pre-chorus.",
  },
  {
    id: "verse-pre-chorus-chorus-sequence",
    name: "Verse, pre-chorus, chorus sequence",
    definition:
      "A verse stands immediately before a pre-chorus that " +
      "stands immediately before a chorus, as written.",
  },
  {
    id: "verse-before-post-chorus",
    name: "Verse before a post-chorus",
    definition: "A verse stands immediately before a post-chorus.",
  },
  {
    id: "verse-after-bridge",
    name: "Verse after a bridge",
    definition: "A verse stands immediately after a bridge.",
  },
  {
    id: "verse-before-bridge",
    name: "Verse before a bridge",
    definition: "A verse stands immediately before a bridge.",
  },
  {
    id: "verse-before-outro",
    name: "Verse before an outro",
    definition: "A verse stands immediately before an outro.",
  },
  {
    id: "evenly-spaced-verses",
    name: "Evenly spaced verses",
    definition:
      "At least two gaps stand between successive verses and " +
      "every gap states the same number of written sections between.",
  },
  {
    id: "exact-repeat-verses",
    name: "Exact repeat verses",
    definition:
      "At least one later verse exists and every later verse " +
      "states the first verse's wording exactly as written.",
  },
  {
    id: "normalized-equal-verses",
    name: "Normalized-equal verses",
    definition:
      "At least one later verse exists and every later verse " +
      "matches the first verse in normalized words.",
  },
  {
    id: "varied-later-verse",
    name: "Varied later verse",
    definition:
      "A later verse's stated wording differs from the first " +
      "verse's in normalized words.",
  },
  {
    id: "final-verse-longer",
    name: "Final verse longer than the first",
    definition:
      "The last verse states more bars than the first verse states.",
  },
  {
    id: "final-verse-shorter",
    name: "Final verse shorter than the first",
    definition:
      "The last verse states fewer bars than the first verse states.",
  },
  {
    id: "verse-with-wording",
    name: "Verse with stated wording",
    definition: "At least one verse states wording.",
  },
  {
    id: "verse-without-stated-wording",
    name: "Verse without stated wording",
    definition: "Every verse states no wording.",
  },
  {
    id: "title-words-in-verse",
    name: "Title words in the verse",
    definition:
      "A stated title has at least one word standing in verse wording.",
  },
  {
    id: "title-phrase-in-verse",
    name: "Title phrase in the verse",
    definition:
      "The whole normalized stated title stands in one verse's wording.",
  },
  {
    id: "four-bar-verse",
    name: "Four-bar verse",
    definition: "A verse states four bars.",
  },
  {
    id: "eight-bar-verse",
    name: "Eight-bar verse",
    definition: "A verse states eight bars.",
  },
  {
    id: "sixteen-bar-verse",
    name: "Sixteen-bar verse",
    definition: "A verse states sixteen bars.",
  },
  {
    id: "verse-stated-repeat",
    name: "Verse stated with a repeat",
    definition: "A verse states a repeat count of two or more plays.",
  },
  {
    id: "hook-or-refrain-beside-verse",
    name: "Hook or refrain beside the verse",
    definition:
      "The sequence states at least one verse and at least one " +
      "hook or refrain section, counted as its own kind.",
  },
  {
    id: "key-change-later-verse",
    name: "Key-change later verse",
    definition:
      "A later verse states a key whose tonic differs from " +
      "the first verse's stated tonic.",
  },
  {
    id: "voice-change-later-verse",
    name: "Voice-change later verse",
    definition:
      "A later verse states a voice different from the first " +
      "verse's stated voice.",
  },
];

function buildShapes(
  sections: readonly VerseSection[],
  context: VerseContext,
  placement: PlacementReading,
  length: LengthReading,
  wording: WordingReading,
  harmony: HarmonyReading,
  neighbors: NeighborReading,
  variation: VariationReading,
): NamedVerseShape[] {
  const verses = sections.filter((s) => s.isVerse);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-verse", sections.length > 0 && verses.length === 0);
  add("single-verse", verses.length === 1);
  add("multiple-verses", verses.length >= 2);
  add("verse-opens-song", sections[0]?.isVerse === true);
  add(
    "verse-closes-song",
    sections[sections.length - 1]?.isVerse === true,
  );
  add(
    "verse-only-section",
    sections.length === 1 && sections[0].isVerse,
  );
  add("opening-verse-run", placement.openingRunLength >= 2);
  add("closing-verse-run", placement.closingRunLength >= 2);
  add("consecutive-verses", placement.consecutivePairs > 0);
  add("verse-after-intro", neighbors.versesAfterIntro > 0);
  add("verse-after-chorus", neighbors.versesAfterChorus > 0);
  add("verse-after-pre-chorus", neighbors.versesAfterPreChorus > 0);
  add(
    "chorus-pre-chorus-verse-sequence",
    neighbors.chorusPreChorusVerseSequences > 0,
  );
  add("verse-before-chorus", neighbors.versesBeforeChorus > 0);
  add("verse-before-pre-chorus", neighbors.versesBeforePreChorus > 0);
  add(
    "verse-pre-chorus-chorus-sequence",
    neighbors.versePreChorusChorusSequences > 0,
  );
  add("verse-before-post-chorus", neighbors.versesBeforePostChorus > 0);
  add("verse-after-bridge", neighbors.versesAfterBridge > 0);
  add("verse-before-bridge", neighbors.versesBeforeBridge > 0);
  add("verse-before-outro", neighbors.versesBeforeOutro > 0);
  add(
    "evenly-spaced-verses",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add("exact-repeat-verses", variation.allLaterVersesExact === true);
  add(
    "normalized-equal-verses",
    variation.allLaterVersesNormalizedEqual === true,
  );
  add("varied-later-verse", variation.variedLaterVerses > 0);
  const lastBarsDifference = variation.lastVsFirst?.barsDifference ?? null;
  add(
    "final-verse-longer",
    lastBarsDifference !== null && lastBarsDifference > 0,
  );
  add(
    "final-verse-shorter",
    lastBarsDifference !== null && lastBarsDifference < 0,
  );
  add("verse-with-wording", wording.versesWithWording > 0);
  add(
    "verse-without-stated-wording",
    verses.length > 0 && wording.versesWithWording === 0,
  );
  add(
    "title-words-in-verse",
    (wording.title.titleWordsInVerses ?? 0) > 0,
  );
  add("title-phrase-in-verse", wording.title.titlePhraseInVerse === true);
  add("four-bar-verse", length.fourBarCount > 0);
  add("eight-bar-verse", length.eightBarCount > 0);
  add("sixteen-bar-verse", length.sixteenBarCount > 0);
  add(
    "verse-stated-repeat",
    verses.some((s) => s.repeatCount >= 2),
  );
  add(
    "hook-or-refrain-beside-verse",
    verses.length > 0 && context.hookCount + context.refrainCount > 0,
  );
  add("key-change-later-verse", harmony.laterVersesDifferentTonicFromFirst > 0);
  add(
    "voice-change-later-verse",
    variation.verses.some(
      (r) => r.vsFirst?.voiceRelation === "different",
    ),
  );
  return NAMED_VERSE_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface VerseReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: VerseSection[];
  /** The verse sections, in sequence order. */
  verses: VerseSection[];
  unread: UnreadVerseInput[];
  sectionCount: number;
  verseCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  expandedVerseCount: number;
  context: VerseContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  neighbors: NeighborReading;
  /** Each verse against the first verse and the one before it. */
  variation: VariationReading;
  /** Earlier non-verse sections carrying verse wording/chords. */
  materialEchoes: VerseMaterialEcho[];
  /** Named shapes matched exactly, all of them. */
  shapes: NamedVerseShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeVerse(
  input: readonly VerseInput[] | string,
  options: VerseOptions = {},
): VerseReading {
  const normalized = normalize(input);
  const { sections, unread, truncated, requestedSections } = normalized;
  const resolved = resolveOptions(options);
  const assumptions = [...resolved.assumptions, ...normalized.assumptions];
  const verses = sections.filter((s) => s.isVerse);
  const requestedLengths = options.phraseWordLengths ?? [2, 3, 4];
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const length = buildLength(sections, resolved);
  const wording = buildWording(sections, requestedLengths, resolved);
  const setAside = requestedLengths.filter(
    (n) => !wording.searchedPhraseLengths.includes(n),
  );
  if (setAside.length > 0) {
    assumptions.push(
      `Phrase lengths ${setAside.join(", ")} sit outside 2–8 words ` +
        "and were set aside.",
    );
  }
  if (wording.phraseCountingTruncated) {
    assumptions.push(
      `Repeated phrases were counted over the first ` +
        `${MAX_VERSE_PHRASE_WORDS_READ} phrase positions read; later ` +
        "verse wording was counted in the word totals only.",
    );
  }
  const truncatedWords = sections.filter((s) => s.wordsTruncated).length;
  if (truncatedWords > 0) {
    assumptions.push(
      `${truncatedWords} section${truncatedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_VERSE_WORDS_PER_SECTION} words; wording ` +
        "comparisons read the words kept, and stated word counts " +
        "carry the whole.",
    );
  }
  const truncatedChords = sections.filter((s) => s.chordsTruncated).length;
  if (truncatedChords > 0) {
    assumptions.push(
      `${truncatedChords} section${truncatedChords === 1 ? "" : "s"} stated ` +
        `more than ${MAX_VERSE_CHORDS_PER_SECTION} chords; chord ` +
        "comparisons read the chords kept.",
    );
  }
  const truncatedNames = sections.filter(
    (s) => s.instrumentsTruncated || s.cuesTruncated,
  ).length;
  if (truncatedNames > 0) {
    assumptions.push(
      `${truncatedNames} section${truncatedNames === 1 ? "" : "s"} stated ` +
        "more instrument or cue names than are read per section; " +
        "name comparisons read the names kept, and stated counts " +
        "carry the whole.",
    );
  }
  if (
    verses.some((s) => s.words.length > 0) &&
    !sections.some((s) => !s.isVerse && s.words.length > 0)
  ) {
    assumptions.push(
      "No non-verse wording was stated, so which verse words " +
        "echo wording elsewhere was not read.",
    );
  }
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const neighbors = buildNeighbors(sections);
  const variation = buildVariation(sections);
  const materialEchoes = buildMaterialEchoes(sections);
  const shapes = buildShapes(
    sections, context, placement, length, wording, harmony,
    neighbors, variation,
  );
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedVerseCount = verses.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );

  let label: string;
  if (sections.length === 0) {
    label = "No sections to read; unread input is counted as given.";
  } else if (verses.length === 0) {
    label =
      `${sections.length} stated ` +
      `${sections.length === 1 ? "section" : "sections"} and no section ` +
      "labeled verse; nothing was promoted to a verse by " +
      "repetition or by its wording.";
  } else {
    const first = placement.verses[0];
    const firstSection = verses[0];
    label =
      `${sections.length} stated sections with ${verses.length} ` +
      `${verses.length === 1 ? "verse" : "verses"}; the first, ` +
      `"${firstSection.label}", stands at position ` +
      `${first.sectionsBefore + 1} of ${sections.length}` +
      (firstSection.bars !== null
        ? ` stating ${firstSection.bars} ` +
          `${firstSection.bars === 1 ? "bar" : "bars"}`
        : "") +
      (first.previous !== null && first.next !== null
        ? `, between ${first.previous.label} and ${first.next.label}`
        : first.previous !== null
          ? `, closing after ${first.previous.label}`
          : first.next !== null
            ? `, opening before ${first.next.label}`
            : "") +
      (shapes.length > 0
        ? `; the sequence matches ${shapes.map((s) => s.name).join(", ")}`
        : "") +
      "; placement and variation are described, not graded.";
  }

  return {
    requestedSections,
    truncated,
    sections,
    verses,
    unread,
    sectionCount: sections.length,
    verseCount: verses.length,
    expandedSectionCount,
    expandedVerseCount,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    neighbors,
    variation,
    materialEchoes,
    shapes,
    assumptions,
    label,
  };
}

/** Shorter names for describeVerse. */
export const describeVerseDepth = describeVerse;
export const describeSongVerse = describeVerse;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedVerse {
  sections: VerseSectionObject[];
  unread: UnreadVerseInput[];
  /** True when an expansion listed fewer sections than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: VerseSection): VerseSectionObject {
  const object: VerseSectionObject = { label: section.label };
  if (section.kindSource === "stated") object.kind = section.kind;
  if (section.text !== "") object.text = section.text;
  if (section.bars !== null) object.bars = section.bars;
  if (section.beats !== null) object.beats = section.beats;
  if (section.durationSeconds !== null) {
    object.durationSeconds = section.durationSeconds;
  }
  if (section.lineCountSource === "stated" && section.lineCount !== null) {
    object.lines = section.lineCount;
  }
  if (section.wordCountSource === "stated" && section.wordCount !== null) {
    object.words = section.wordCount;
  }
  if (section.repeatCount !== 1) object.repeatCount = section.repeatCount;
  if (section.intensity !== null) object.intensity = section.intensity;
  if (section.bpm !== null) object.bpm = section.bpm;
  if (section.key !== null) object.key = section.key;
  if (section.voice !== null) object.voice = section.voice;
  if (section.role !== null) object.role = section.role;
  if (section.chords.length > 0) object.chords = [...section.chords];
  if (section.instruments.length > 0) {
    object.instruments = [...section.instruments];
  } else if (section.layerCountSource === "stated" &&
    section.layerCount !== null) {
    object.layers = section.layerCount;
  }
  if (section.cues.length > 0) object.cues = [...section.cues];
  if (section.startBar !== null) object.startBar = section.startBar;
  if (section.startBeat !== null) object.startBeat = section.startBeat;
  if (section.startSeconds !== null) {
    object.startSeconds = section.startSeconds;
  }
  return object;
}

/**
 * Expand stated repeats into played sections: a section stated
 * with repeatCount 2 becomes two sections, each without a repeat
 * of its own. Listing is capped; the description carries the exact
 * count. Expansion never reclassifies a section: a repeated chorus
 * stays a chorus in every play.
 */
export function expandVerseRepeats(
  input: readonly VerseInput[] | string,
): TransformedVerse {
  const reading = describeVerse(input);
  const sections: VerseSectionObject[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_VERSE_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_VERSE_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections, ` +
      `${reading.expandedVerseCount} of them verse plays` +
      (truncated ? `; the first ${sections.length} are listed` : "") +
      ".",
  };
}

export interface VerseComparison {
  sectionCounts: [number, number];
  verseCounts: [number, number];
  sameVerseCount: boolean;
  /** First verse position shares; difference is second − first. */
  firstVersePositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known verse bar totals, written and played, labeled known. */
  knownVerseBars: {
    first: number;
    second: number;
    difference: number;
  };
  knownPlayedVerseBars: {
    first: number;
    second: number;
    difference: number;
  };
  /** Mean gap between verses in written sections, each side. */
  meanGapSections: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Exact / varied later verses against the first, each side. */
  exactLaterVerses: [number, number];
  variedLaterVerses: [number, number];
  /** Kind before the first verse on each side. */
  previousKindBeforeFirstVerse: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Verse-only words both readings list, in word order. */
  sharedVerseOnlyWords: string[];
  /** Named shape ids matched on one side only. */
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  label: string;
}

export function compareVerses(
  first: readonly VerseInput[] | string,
  second: readonly VerseInput[] | string,
  options: VerseOptions = {},
): VerseComparison {
  const a = describeVerse(first, options);
  const b = describeVerse(second, options);
  const shareA = a.placement.firstPositionShare;
  const shareB = b.placement.firstPositionShare;
  const gapA = a.placement.meanGapSections;
  const gapB = b.placement.meanGapSections;
  const bOnlyWords = new Set(
    b.wording.verseOnlyWords.map((use) => use.word),
  );
  const sharedVerseOnlyWords = a.wording.verseOnlyWords
    .map((use) => use.word)
    .filter((word) => bOnlyWords.has(word))
    .sort();
  const aShapes = new Set(a.shapes.map((shape) => shape.id));
  const bShapes = new Set(b.shapes.map((shape) => shape.id));
  const label =
    a.verseCount === 0 || b.verseCount === 0
      ? "One side states no verse; the other is counted as given, " +
        "and nothing was promoted on either side."
      : a.verseCount === b.verseCount
        ? `Both sides state ${a.verseCount} ` +
          `${a.verseCount === 1 ? "verse" : "verses"}; placement, ` +
          "spacing, and variation are compared, not graded."
        : `The first side states ${a.verseCount} ` +
          `${a.verseCount === 1 ? "verse" : "verses"} and the second ` +
          `${b.verseCount}; the sequences are compared, not graded.`;
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    verseCounts: [a.verseCount, b.verseCount],
    sameVerseCount: a.verseCount === b.verseCount,
    firstVersePositionShares: {
      first: shareA,
      second: shareB,
      difference:
        shareA === null || shareB === null ? null : round4(shareB - shareA),
    },
    knownVerseBars: {
      first: a.length.measures.bars.knownVerseTotal,
      second: b.length.measures.bars.knownVerseTotal,
      difference: round4(
        b.length.measures.bars.knownVerseTotal -
          a.length.measures.bars.knownVerseTotal,
      ),
    },
    knownPlayedVerseBars: {
      first: a.length.measures.bars.playedKnownVerseTotal,
      second: b.length.measures.bars.playedKnownVerseTotal,
      difference: round4(
        b.length.measures.bars.playedKnownVerseTotal -
          a.length.measures.bars.playedKnownVerseTotal,
      ),
    },
    meanGapSections: {
      first: gapA,
      second: gapB,
      difference:
        gapA === null || gapB === null ? null : round4(gapB - gapA),
    },
    exactLaterVerses: [a.variation.exactLaterVerses, b.variation.exactLaterVerses],
    variedLaterVerses: [a.variation.variedLaterVerses, b.variation.variedLaterVerses],
    previousKindBeforeFirstVerse: [
      a.neighbors.perVerse[0]?.previous?.kind ?? null,
      b.neighbors.perVerse[0]?.previous?.kind ?? null,
    ],
    sharedVerseOnlyWords,
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    label,
  };
}
