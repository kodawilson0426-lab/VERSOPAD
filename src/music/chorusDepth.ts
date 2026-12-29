// VersoPad chorus reading (wave 26, lane 6).
//
// Descriptive reading of the chorus sections a writer has labeled,
// read inside the whole stated section sequence around them: where
// each chorus stands and how the returns are spaced, how much of
// the stated song the choruses carry as written and as played, how
// each return stands against the first chorus and against the
// chorus before it — wording, stated length, key, chords, voice,
// role, instruments, and cues, each only where stated — what kind
// of section stands before and after each chorus, and which named
// shapes the sequence traces exactly, all of them, with none
// declared the song's identity.
//
// This is the chorus companion to music/introDepth.ts (the labeled
// intro and the entry it makes), music/outroDepth.ts (the labeled
// outro and the exit it makes), music/bridgeDepth.ts (the labeled
// bridge in context), music/hookDepth.ts (hook/chorus/refrain
// occurrences and their returns as stated occurrences),
// music/structureDepth.ts (section order as a whole, where a chorus
// is one kind among many), and music/energyDepth.ts /
// music/tempoDepth.ts (stated intensity, layers, and tempo arcs).
// Here the subject is the labeled chorus and how it returns.
//
// Nothing here ranks a chorus. A song with no chorus, a chorus
// opening the song, two choruses back to back, a chorus that
// changes its wording at every return, a chorus shorter than its
// verses, a chorus carrying no title words, and a chorus with no
// stated wording are all ordinary shapes with traditions behind
// them; this module names the shape and the counts and leaves the
// writing to the writer. There is no target length, no required
// return count, and no verdict on where the first chorus falls or
// how the returns are spaced.
//
// Honesty rules (same contract as music/introDepth.ts,
// music/outroDepth.ts, music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled chorus (or stated kind
//     "chorus" for) is read as a chorus. Nothing is promoted to a
//     chorus by repetition alone: a verse, a custom label, or an
//     unlabeled passage whose wording returns word for word stays
//     its own kind, however chorus-like the return looks. Hook,
//     refrain, pre-chorus, and post-chorus are their own kinds
//     here, as structureDepth reads them; they are counted beside
//     the chorus as chorus-like context and never folded into the
//     chorus count, and a stated kind wins over the label in both
//     directions (a "Hook" stated kind "chorus" is a chorus; a
//     "Chorus" stated kind "verse" is not).
//   - Labels are kept verbatim. "Chorus", "Final Chorus", "Cho",
//     and "Chorus 2" share the chorus kind and differ as labels;
//     both facts are reported. A stated kind wins over the label's
//     classification, and the label is still kept as written.
//   - Lengths, starts, tempo, intensity, key, chords, voice, role,
//     instruments, layers, and cues are read only where stated. A
//     total that would need an unstated length is null, with the
//     known part reported separately and labeled as the known part;
//     no default chorus length, tempo, meter, or song length is
//     assumed. Seconds derived from stated bars or beats at a
//     stated tempo are labeled derived and kept beside, never
//     instead of, a stated duration.
//   - A chorus with no stated wording is described that way, never
//     as instrumental: wording may simply not have been written
//     down. Likewise an unstated instrument list says nothing about
//     what plays; instruments and cues are the writer's own stated
//     names, kept verbatim and matched case-insensitively.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. Position shares over the section sequence
//     count written sections; played shares, gaps, and totals
//     expand stated repeats and say so. The two are never mixed in
//     one number.
//   - Repeat counts state total plays ("Chorus x2" is the chorus
//     played twice). The written sequence is the reading's subject;
//     the expanded sequence is available from expandChorusRepeats
//     and played totals are labeled as played. A repeat count is a
//     stated play count, not evidence that a section is a chorus.
//   - Variation between returns is read as written, at two depths
//     for wording and both are reported: exact text (case and
//     punctuation as written) and normalized words (case,
//     punctuation, and spacing set aside). The first stated chorus
//     is the comparison reference for returns; that is an ordering
//     fact, not a claim that it is the original or canonical form.
//     Where a channel is unstated on either side of a comparison,
//     the comparison is unstated, not a claim of sameness or of
//     change. Chorus words are counted as echoing only against
//     stated non-chorus wording; where the rest of the song states
//     no wording, that comparison is unstated, not a claim that no
//     word echoes elsewhere.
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
export const MAX_CHORUS_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_CHORUS_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_CHORUS_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_CHORUS_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_CHORUS_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_CHORUS_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_CHORUS_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_CHORUS_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_CHORUS_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_CHORUS_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by chorus material; count exact. */
export const MAX_CHORUS_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside chorus wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_CHORUS_PHRASE_WORDS_READ = 120_000;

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
export const normalizeChorusWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function chorusLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** True when a label as written classifies as the chorus kind. */
export function isChorusLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "chorus";
}

/**
 * True when a label as written is a hook label. A hook is chorus-like
 * context here, never a chorus by its label alone.
 */
export function isHookLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "hook";
}

/**
 * True when a label as written is a refrain label. A refrain is
 * chorus-like context here, never a chorus by its label alone.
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

/** A stated key as read for a chorus section; see parseChorusKey. */
export type ParsedChorusKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section. The same table
 * bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseChorusKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface ChorusSectionObject {
  /** Label as written, e.g. "Chorus", "Verse 2", "Rain Room". */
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
   * names only; no cue promotes a section to a chorus.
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
 * One section of the stated sequence: a label string ("Chorus",
 * "Verse:16", "Chorus x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never a chorus, however often its wording
 * returns.
 */
export type ChorusInput = string | number | ChorusSectionObject;

export interface ChorusOptions {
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
  /** Stated song title, read against the chorus wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside chorus
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Verse:16, Chorus:8", bracketed labels,
 * arrows). Wording is not carried by this form; use
 * parseChorusDocument for a lyric document.
 */
export function parseChorusText(text: string): ChorusSectionObject[] {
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
 * Read sections out of a lyric document: header lines — "[Chorus]",
 * "# Verse 1", "**Final Chorus (8 bars)**", a known label with a
 * colon ("Chorus:"), or a bare known label in capitals ("CHORUS") —
 * start sections, and the non-blank lines under each are kept as
 * that section's wording. A header may carry a bar count and a
 * repeat the way structure text does. Non-blank text before the
 * first header is one unlabeled opening section; a document with
 * no headers is one unlabeled section. Only sections the writer
 * labeled chorus are choruses in the reading; a hook, refrain,
 * pre-chorus, or unlabeled passage keeps its own kind however
 * often its wording returns.
 */
export function parseChorusDocument(text: string): ChorusSectionObject[] {
  const sections: ChorusSectionObject[] = [];
  let current: { object: ChorusSectionObject; lines: string[] } | null = null;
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

export interface ChorusSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Chorus 2" → 2), else null. */
  variant: number | null;
  /** True only for the chorus kind, however it was stated. */
  isChorus: boolean;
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
  parsedKey: ParsedChorusKey | null;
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

export interface UnreadChorusInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: ChorusSection[];
  unread: UnreadChorusInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

/**
 * Chorus-like kinds beside the chorus itself, as outroDepth counts
 * them: chorus, hook, and refrain. Membership is context only; a
 * hook or refrain is never a chorus in this reading.
 */
const CHORUS_LIKE: ReadonlySet<SectionKindName> = new Set([
  "chorus",
  "hook",
  "refrain",
]);

function renderGiven(input: ChorusInput): string {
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

function normalize(input: readonly ChorusInput[] | string): Normalized {
  const given: readonly ChorusInput[] =
    typeof input === "string" ? parseChorusText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_CHORUS_SECTIONS;
  const read = truncated ? given.slice(0, MAX_CHORUS_SECTIONS) : given;
  const sections: ChorusSection[] = [];
  const unread: UnreadChorusInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_CHORUS_SECTIONS} sections was counted, not read; ` +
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
    let object: ChorusSectionObject | null;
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
    let kindSource: ChorusSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_CHORUS_SECTIONS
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
    const lines = chorusLinesOf(text);
    const allWords = normalizeChorusWords(text);
    const words = allWords.slice(0, MAX_CHORUS_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseChorusKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_CHORUS_CHORDS_PER_SECTION);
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
      MAX_CHORUS_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_CHORUS_CUES_PER_SECTION);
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
      isChorus: kind === "chorus",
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

function resolveOptions(options: ChorusOptions): ResolvedOptions {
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

export interface ChorusKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface ChorusContext {
  kindUses: ChorusKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonChorusCount: number;
  /** Chorus, hook, and refrain sections, counted together. */
  chorusLikeCount: number;
  /** Hook sections beside the chorus; context, never choruses. */
  hookCount: number;
  /** Refrain sections beside the chorus; context, never choruses. */
  refrainCount: number;
  preChorusCount: number;
  postChorusCount: number;
  verseCount: number;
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
  /** Chorus labels as written, in first-appearance order. */
  chorusLabels: string[];
}

function buildContext(sections: readonly ChorusSection[]): ChorusContext {
  const byKind = new Map<SectionKindName, ChorusKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as ChorusKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonChorusCount: sections.filter((s) => !s.isChorus).length,
    chorusLikeCount: sections.filter((s) => CHORUS_LIKE.has(s.kind)).length,
    hookCount: countOf("hook"),
    refrainCount: countOf("refrain"),
    preChorusCount: countOf("pre-chorus"),
    postChorusCount: countOf("post-chorus"),
    verseCount: countOf("verse"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    outroCount: countOf("outro"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
    chorusLabels: byKind.get("chorus")?.labels ?? [],
  };
}

/* ------------------------------------------------------------------ */
/* Placement and spacing                                               */
/* ------------------------------------------------------------------ */

export type ChorusZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function chorusZoneOf(positionShare: number): ChorusZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface ChorusNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface ChorusNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the chorus. */
  sectionsBetween: number;
}

export interface ChorusPlacement {
  /** 0-based order among the choruses; 0 is the first stated chorus. */
  chorusOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this chorus. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: ChorusZone | null;
  /** True when this chorus is the first written section. */
  opensSong: boolean;
  /** True when this chorus is the last written section. */
  closesSong: boolean;
  /** Consecutive choruses this one stands in, and its place in them. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: ChorusNeighborRef | null;
  next: ChorusNeighborRef | null;
  nearestVerseBefore: ChorusNearestKindRef | null;
  nearestVerseAfter: ChorusNearestKindRef | null;
  nearestPreChorusBefore: ChorusNearestKindRef | null;
  nearestPostChorusAfter: ChorusNearestKindRef | null;
  nearestBridgeBefore: ChorusNearestKindRef | null;
  nearestBridgeAfter: ChorusNearestKindRef | null;
  versesBefore: number;
  versesAfter: number;
  /** Hook/refrain sections before / after, counted as context. */
  hookRefrainBefore: number;
  hookRefrainAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this chorus, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole. Zero for a chorus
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

export interface ChorusGap {
  fromChorusOrdinal: number;
  toChorusOrdinal: number;
  /** Written sections standing between the two choruses. */
  sectionsBetween: number;
  /** The same gap as played, stated repeats expanded. */
  playedSectionsBetween: number;
  /** Kinds standing between, in sequence order, repeats unexpanded. */
  kindsBetween: SectionKindName[];
  /** Verses standing between the two choruses. */
  versesBetween: number;
  /**
   * Played length between the choruses, repeats expanded. Each is
   * null unless every section between states that length.
   */
  playedBarsBetween: number | null;
  playedBeatsBetween: number | null;
  playedSecondsBetween: number | null;
}

export interface PlacementReading {
  choruses: ChorusPlacement[];
  firstChorusSectionIndex: number | null;
  lastChorusSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<ChorusZone, number>;
  /** Spacing between successive choruses, in sequence order. */
  gaps: ChorusGap[];
  /** Adjacent chorus pairs with no section between them. */
  consecutivePairs: number;
  /** Longest run of consecutive choruses anywhere in the sequence. */
  longestRunLength: number;
  /** Choruses standing in the opening / closing run, where any. */
  openingRunLength: number;
  closingRunLength: number;
  /**
   * Sections before the first chorus / after the last, written and
   * played. Null where the sequence states no chorus.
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
  /** Written choruses over written sections. */
  chorusShareOfSections: number | null;
  /** Played chorus sections over played sections. */
  playedChorusShare: number | null;
}

function neighborRef(
  section: ChorusSection | undefined,
): ChorusNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly ChorusSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: ChorusSection) => boolean,
): ChorusNearestKindRef | null {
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
  sections: readonly ChorusSection[],
  pick: (section: ChorusSection) => number | null,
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
  sections: readonly ChorusSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly ChorusSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const choruses: ChorusPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isChorus) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isChorus) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isChorus) runEnd += 1;
    choruses.push({
      chorusOrdinal: choruses.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : chorusZoneOf(positionShare),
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
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      nearestPreChorusBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "pre-chorus",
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
  const chorusAts = sections
    .map((section, at) => (section.isChorus ? at : -1))
    .filter((at) => at >= 0);
  const gaps: ChorusGap[] = [];
  for (let i = 1; i < chorusAts.length; i++) {
    const between = sections.slice(chorusAts[i - 1] + 1, chorusAts[i]);
    gaps.push({
      fromChorusOrdinal: i - 1,
      toChorusOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      kindsBetween: between.map((s) => s.kind),
      versesBetween: between.filter((s) => s.kind === "verse").length,
      playedBarsBetween: playedLengthOf(between, (s) => s.bars),
      playedBeatsBetween: playedLengthOf(between, (s) => s.beats),
      playedSecondsBetween: playedLengthOf(
        between, (s) => s.durationSeconds,
      ),
    });
  }
  const zoneCounts: Record<ChorusZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const chorus of choruses) {
    if (chorus.zone !== null) zoneCounts[chorus.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isChorus) {
    openingRunLength += 1;
  }
  let closingRunLength = 0;
  while (
    closingRunLength < n &&
    sections[n - 1 - closingRunLength].isChorus
  ) {
    closingRunLength += 1;
  }
  const gapCounts = gaps.map((gap) => gap.sectionsBetween);
  const playedChoruses = sections
    .filter((s) => s.isChorus)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  const firstAt = chorusAts[0];
  const lastAt = chorusAts[chorusAts.length - 1];
  return {
    choruses,
    firstChorusSectionIndex: choruses[0]?.sectionIndex ?? null,
    lastChorusSectionIndex:
      choruses[choruses.length - 1]?.sectionIndex ?? null,
    firstPositionShare: choruses[0]?.positionShare ?? null,
    lastPositionShare: choruses[choruses.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    longestRunLength:
      choruses.length === 0
        ? 0
        : Math.max(...choruses.map((c) => c.runLength)),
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
    chorusShareOfSections: ratio(choruses.length, n),
    playedChorusShare: ratio(playedChoruses, playedTotal),
  };
}

/* ------------------------------------------------------------------ */
/* Length: written and played totals, kept apart                       */
/* ------------------------------------------------------------------ */

export type ChorusMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

const MEASURE_PICK: Readonly<
  Record<ChorusMeasureUnit, (section: ChorusSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly ChorusMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

export interface ChorusMeasure {
  unit: ChorusMeasureUnit;
  /** Sections / choruses stating this measure. */
  statedSections: number;
  statedChoruses: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Every chorus states it, so the chorus total is whole. */
  chorusComplete: boolean;
  /** Written sum over sections stating it — the known part. */
  knownTotal: number;
  knownChorusTotal: number;
  /** Known sums with stated repeats expanded — the played known part. */
  playedKnownTotal: number;
  playedKnownChorusTotal: number;
  /** Whole-song written total; null unless every section states it. */
  total: number | null;
  /** Whole-song played total; null unless every section states it. */
  playedTotal: number | null;
  /** Chorus written total; null unless every chorus states it. */
  chorusTotal: number | null;
  /** Chorus played total; null unless every chorus states it. */
  playedChorusTotal: number | null;
  /** Known chorus sum over the known total, written and played. */
  chorusShareOfKnown: number | null;
  playedChorusShareOfKnown: number | null;
  /** Chorus total over song total, where both are whole. */
  chorusShareOfTotal: number | null;
  playedChorusShareOfTotal: number | null;
  meanSection: number | null;
  meanChorus: number | null;
  meanNonChorus: number | null;
  medianSection: number | null;
  medianChorus: number | null;
  minChorus: number | null;
  maxChorus: number | null;
  /** Mean chorus over mean section / verse / hook-refrain / bridge. */
  chorusVsMeanSection: number | null;
  chorusVsMeanVerse: number | null;
  chorusVsMeanHookRefrain: number | null;
  chorusVsMeanBridge: number | null;
  /** First / last chorus's stated value, else null. */
  firstChorusValue: number | null;
  lastChorusValue: number | null;
  /** Stated chorus values in sequence order. */
  chorusValues: number[];
}

export interface ChorusSeconds {
  chorusOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface ChorusBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<ChorusMeasureUnit, ChorusMeasure>;
  /**
   * Chorus seconds where they can be read: a stated duration as
   * stated, else stated beats (or bars at a stated beats-per-bar)
   * at the section's stated tempo or the stated option tempo.
   * Choruses with no route to seconds are absent, not estimated.
   */
  chorusSeconds: ChorusSeconds[];
  /** Stated chorus bar lengths and how many choruses state each. */
  barLengthUses: ChorusBarLengthUse[];
  /** Choruses stating 1, 2, 4, or 8 bars, counted as stated. */
  oneBarCount: number;
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  /**
   * Played bars before the first chorus; null unless every earlier
   * section states bars, and null where no chorus is stated.
   */
  playedBarsBeforeFirstChorus: number | null;
  /** Known played bars before the first chorus — the known part. */
  knownPlayedBarsBeforeFirstChorus: number | null;
}

function buildMeasure(
  sections: readonly ChorusSection[],
  unit: ChorusMeasureUnit,
): ChorusMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const choruses = sections.filter((s) => s.isChorus);
  const statedChoruses = choruses.filter((s) => pick(s) !== null);
  const statedNonChoruses = stated.filter((s) => !s.isChorus);
  const sum = (list: readonly ChorusSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const knownTotal = sum(stated, false);
  const knownChorusTotal = sum(statedChoruses, false);
  const playedKnownTotal = sum(stated, true);
  const playedKnownChorusTotal = sum(statedChoruses, true);
  const complete = sections.length > 0 && stated.length === sections.length;
  const chorusComplete =
    choruses.length > 0 && statedChoruses.length === choruses.length;
  const values = (list: readonly ChorusSection[]) =>
    list.map((s) => pick(s) as number);
  const meanOf = (list: readonly ChorusSection[]) =>
    list.length === 0 ? null : meanRaw(values(list));
  const meanChorusRaw = meanOf(statedChoruses);
  const vsMean = (list: readonly ChorusSection[]) => {
    const other = meanOf(list);
    return meanChorusRaw === null || other === null || other === 0
      ? null
      : round4(meanChorusRaw / other);
  };
  const chorusValues = values(statedChoruses);
  return {
    unit,
    statedSections: stated.length,
    statedChoruses: statedChoruses.length,
    complete,
    chorusComplete,
    knownTotal,
    knownChorusTotal,
    playedKnownTotal,
    playedKnownChorusTotal,
    total: complete ? knownTotal : null,
    playedTotal: complete ? playedKnownTotal : null,
    chorusTotal: chorusComplete ? knownChorusTotal : null,
    playedChorusTotal: chorusComplete ? playedKnownChorusTotal : null,
    chorusShareOfKnown: ratio(knownChorusTotal, knownTotal),
    playedChorusShareOfKnown: ratio(
      playedKnownChorusTotal, playedKnownTotal,
    ),
    chorusShareOfTotal:
      complete && chorusComplete ? ratio(knownChorusTotal, knownTotal) : null,
    playedChorusShareOfTotal:
      complete && chorusComplete
        ? ratio(playedKnownChorusTotal, playedKnownTotal)
        : null,
    meanSection: mean(values(stated)),
    meanChorus: mean(chorusValues),
    meanNonChorus: mean(values(statedNonChoruses)),
    medianSection: median(values(stated)),
    medianChorus: median(chorusValues),
    minChorus: chorusValues.length === 0 ? null : Math.min(...chorusValues),
    maxChorus: chorusValues.length === 0 ? null : Math.max(...chorusValues),
    chorusVsMeanSection: vsMean(stated),
    chorusVsMeanVerse: vsMean(stated.filter((s) => s.kind === "verse")),
    chorusVsMeanHookRefrain: vsMean(
      stated.filter((s) => s.kind === "hook" || s.kind === "refrain"),
    ),
    chorusVsMeanBridge: vsMean(stated.filter((s) => s.kind === "bridge")),
    firstChorusValue:
      choruses.length === 0 ? null : pick(choruses[0]),
    lastChorusValue:
      choruses.length === 0 ? null : pick(choruses[choruses.length - 1]),
    chorusValues,
  };
}

/**
 * Seconds for one played section where a route exists, with how
 * they were read; null where no route was stated.
 */
function sectionSeconds(
  section: ChorusSection,
  resolved: ResolvedOptions,
): { seconds: number; source: ChorusSeconds["source"] } | null {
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
  sections: readonly ChorusSection[],
  resolved: ResolvedOptions,
): LengthReading {
  const measures = {} as Record<ChorusMeasureUnit, ChorusMeasure>;
  for (const unit of MEASURE_UNITS) {
    measures[unit] = buildMeasure(sections, unit);
  }
  const chorusSeconds: ChorusSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isChorus) continue;
    const at = ordinal;
    ordinal += 1;
    const read = sectionSeconds(section, resolved);
    if (read !== null) {
      chorusSeconds.push({
        chorusOrdinal: at,
        sectionIndex: section.index,
        seconds: round4(read.seconds),
        source: read.source,
      });
    }
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isChorus && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const firstChorusAt = sections.findIndex((s) => s.isChorus);
  const beforeFirst =
    firstChorusAt < 0 ? null : sections.slice(0, firstChorusAt);
  return {
    measures,
    chorusSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    oneBarCount: barUses.get(1) ?? 0,
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    playedBarsBeforeFirstChorus:
      beforeFirst === null
        ? null
        : playedLengthOf(beforeFirst, (s) => s.bars),
    knownPlayedBarsBeforeFirstChorus:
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

export interface ChorusWordUse {
  word: string;
  /** Times the word stands in chorus wording, written sections only. */
  count: number;
}

export interface ChorusPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface ChorusWordingDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Normalized words read (capped) and lines as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  longestLineWords: number | null;
  shortestLineWords: number | null;
  distinctWords: number;
  /** Distinct words of this chorus also stated in non-chorus wording. */
  echoedDistinctWords: number | null;
  /** Distinct words of this chorus stated nowhere else. */
  chorusOnlyDistinctWords: number | null;
  openingLine: string | null;
  closingLine: string | null;
  /** Words shared with the next section's opening / previous closing. */
  commonOpeningWithNext: number | null;
  commonClosingWithPrevious: number | null;
  /** Earlier sections carrying this exact / normalized text. */
  exactEchoCount: number;
  normalizedEchoCount: number;
  /** Of those, earlier non-chorus sections. */
  exactNonChorusEchoCount: number;
  normalizedNonChorusEchoCount: number;
}

export interface ChorusTitleReading {
  /** Title as stated, or null when no title option was given. */
  title: string | null;
  titleWords: string[];
  distinctTitleWords: number;
  /** Distinct title words standing in chorus wording. */
  titleWordsInChoruses: number | null;
  titleWordShareInChoruses: number | null;
  /** Distinct title words in the first / last chorus's wording. */
  titleWordsInFirstChorus: number | null;
  titleWordsInLastChorus: number | null;
  /** True when the whole normalized title stands in one chorus. */
  titlePhraseInChorus: boolean | null;
  titlePhraseInFirstChorus: boolean | null;
  titlePhraseInLastChorus: boolean | null;
  /** Choruses whose wording carries the whole title phrase. */
  chorusesWithTitlePhrase: number | null;
}

export interface WordingReading {
  /** Choruses stating any wording / stating none. */
  chorusesWithWording: number;
  chorusesWithoutStatedWording: number;
  /** True when the first / last wording section is a chorus. */
  firstWordingIsChorus: boolean | null;
  lastWordingIsChorus: boolean | null;
  /** Words read in chorus wording, written sections only. */
  totalChorusWords: number;
  distinctChorusWords: number;
  /**
   * Distinct chorus words also stated in non-chorus wording
   * (echoed) and stated nowhere else (chorus-only). Null where
   * the rest of the song states no wording: unstated, not zero.
   */
  echoedWordCount: number | null;
  chorusOnlyWordCount: number | null;
  echoedWords: ChorusWordUse[];
  chorusOnlyWords: ChorusWordUse[];
  echoedWordShare: number | null;
  /** Echoed share of chorus word tokens, not just distinct words. */
  echoedTokenShare: number | null;
  /** Distinct words standing more than once in chorus wording. */
  repeatedWordCount: number;
  repeatedWords: ChorusWordUse[];
  /** Most-stated chorus word and its written count, where any. */
  mostRepeatedWord: ChorusWordUse | null;
  /** Repeated phrases inside chorus wording, by stated lengths. */
  repeatedPhrases: ChorusPhraseUse[];
  repeatedPhraseCount: number;
  searchedPhraseLengths: number[];
  phraseCountingTruncated: boolean;
  perChorus: ChorusWordingDetail[];
  title: ChorusTitleReading;
}

function wordUses(
  counts: Map<string, number>,
  keep: (word: string) => boolean,
): ChorusWordUse[] {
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
  sections: readonly ChorusSection[],
  requestedPhraseLengths: readonly number[],
  resolved: ResolvedOptions,
): WordingReading {
  const choruses = sections.filter((s) => s.isChorus);
  const nonChorusWords = new Set<string>();
  for (const section of sections) {
    if (!section.isChorus) {
      for (const word of section.words) nonChorusWords.add(word);
    }
  }
  const restStatesWording = nonChorusWords.size > 0;
  const counts = new Map<string, number>();
  for (const chorus of choruses) {
    for (const word of chorus.words) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const totalChorusWords = choruses.reduce(
    (sum, s) => sum + s.words.length, 0,
  );
  const echoed = wordUses(counts, (w) => nonChorusWords.has(w));
  const chorusOnly = wordUses(counts, (w) => !nonChorusWords.has(w));
  const echoedTokens = echoed.reduce((sum, use) => sum + use.count, 0);
  const repeated = wordUses(counts, (w) => (counts.get(w) ?? 0) > 1);

  const searchedPhraseLengths = [
    ...new Set(
      requestedPhraseLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const phraseCounts = new Map<string, ChorusPhraseUse>();
  let phrasePositions = 0;
  let phraseCountingTruncated = false;
  for (const chorus of choruses) {
    for (const length of searchedPhraseLengths) {
      for (let i = 0; i + length <= chorus.words.length; i++) {
        phrasePositions += 1;
        if (phrasePositions > MAX_CHORUS_PHRASE_WORDS_READ) {
          phraseCountingTruncated = true;
          break;
        }
        const phrase = chorus.words.slice(i, i + length).join(" ");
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
  const perChorus: ChorusWordingDetail[] = choruses.map(
    (chorus, ordinal) => {
      const at = atOf.get(chorus) as number;
      const lineWordCounts = chorus.lines.map(
        (line) => normalizeChorusWords(line).length,
      );
      const distinct = new Set(chorus.words);
      const echoedDistinct = [...distinct].filter((w) =>
        nonChorusWords.has(w),
      ).length;
      const earlier = sections.slice(0, at);
      const exactOf = (s: ChorusSection) =>
        chorus.words.length > 0 &&
        s.lines.join("\n") === chorus.lines.join("\n");
      const normalizedOf = (s: ChorusSection) =>
        chorus.words.length > 0 &&
        s.words.join(" ") === chorus.words.join(" ");
      const next = sections[at + 1];
      const previous = sections[at - 1];
      return {
        chorusOrdinal: ordinal,
        sectionIndex: chorus.index,
        label: chorus.label,
        words: chorus.words.length,
        lines: chorus.lines.length,
        wordsPerLine:
          chorus.lines.length === 0
            ? null
            : round4(chorus.words.length / chorus.lines.length),
        longestLineWords:
          lineWordCounts.length === 0 ? null : Math.max(...lineWordCounts),
        shortestLineWords:
          lineWordCounts.length === 0 ? null : Math.min(...lineWordCounts),
        distinctWords: distinct.size,
        echoedDistinctWords: restStatesWording ? echoedDistinct : null,
        chorusOnlyDistinctWords: restStatesWording
          ? distinct.size - echoedDistinct
          : null,
        openingLine: chorus.lines[0] ?? null,
        closingLine: chorus.lines[chorus.lines.length - 1] ?? null,
        commonOpeningWithNext:
          next === undefined || next.words.length === 0 ||
          chorus.words.length === 0
            ? null
            : commonOpeningWords(chorus.words, next.words),
        commonClosingWithPrevious:
          previous === undefined || previous.words.length === 0 ||
          chorus.words.length === 0
            ? null
            : commonClosingWords(previous.words, chorus.words),
        exactEchoCount: earlier.filter(exactOf).length,
        normalizedEchoCount: earlier.filter(normalizedOf).length,
        exactNonChorusEchoCount: earlier.filter(
          (s) => !s.isChorus && exactOf(s),
        ).length,
        normalizedNonChorusEchoCount: earlier.filter(
          (s) => !s.isChorus && normalizedOf(s),
        ).length,
      };
    },
  );

  const wordingSections = sections.filter((s) => s.words.length > 0);
  const titleWords =
    resolved.title === null ? [] : normalizeChorusWords(resolved.title);
  const distinctTitle = new Set(titleWords);
  const chorusWordSet = new Set(counts.keys());
  const titleIn = (chorus: ChorusSection | undefined) =>
    resolved.title === null || chorus === undefined
      ? null
      : [...distinctTitle].filter((w) => chorus.words.includes(w)).length;
  const titlePhraseIn = (chorus: ChorusSection | undefined) =>
    resolved.title === null || chorus === undefined || titleWords.length === 0
      ? null
      : containsPhrase(chorus.words, titleWords);
  const title: ChorusTitleReading = {
    title: resolved.title,
    titleWords,
    distinctTitleWords: distinctTitle.size,
    titleWordsInChoruses:
      resolved.title === null
        ? null
        : [...distinctTitle].filter((w) => chorusWordSet.has(w)).length,
    titleWordShareInChoruses:
      resolved.title === null
        ? null
        : ratio(
            [...distinctTitle].filter((w) => chorusWordSet.has(w)).length,
            distinctTitle.size,
          ),
    titleWordsInFirstChorus: titleIn(choruses[0]),
    titleWordsInLastChorus: titleIn(choruses[choruses.length - 1]),
    titlePhraseInChorus:
      resolved.title === null || titleWords.length === 0
        ? null
        : choruses.some((c) => containsPhrase(c.words, titleWords)),
    titlePhraseInFirstChorus: titlePhraseIn(choruses[0]),
    titlePhraseInLastChorus: titlePhraseIn(choruses[choruses.length - 1]),
    chorusesWithTitlePhrase:
      resolved.title === null || titleWords.length === 0
        ? null
        : choruses.filter((c) => containsPhrase(c.words, titleWords))
            .length,
  };

  return {
    chorusesWithWording: choruses.filter((s) => s.words.length > 0).length,
    chorusesWithoutStatedWording: choruses.filter(
      (s) => s.words.length === 0,
    ).length,
    firstWordingIsChorus:
      wordingSections.length === 0
        ? null
        : wordingSections[0].isChorus,
    lastWordingIsChorus:
      wordingSections.length === 0
        ? null
        : wordingSections[wordingSections.length - 1].isChorus,
    totalChorusWords,
    distinctChorusWords: counts.size,
    echoedWordCount: restStatesWording ? echoed.length : null,
    chorusOnlyWordCount: restStatesWording ? chorusOnly.length : null,
    echoedWords: restStatesWording
      ? echoed.slice(0, MAX_CHORUS_WORDS_LISTED)
      : [],
    chorusOnlyWords: restStatesWording
      ? chorusOnly.slice(0, MAX_CHORUS_WORDS_LISTED)
      : [],
    echoedWordShare: restStatesWording
      ? ratio(echoed.length, counts.size)
      : null,
    echoedTokenShare: restStatesWording
      ? ratio(echoedTokens, totalChorusWords)
      : null,
    repeatedWordCount: repeated.length,
    repeatedWords: repeated.slice(0, MAX_CHORUS_WORDS_LISTED),
    mostRepeatedWord: repeated[0] ?? null,
    repeatedPhrases: repeatedPhrasesAll.slice(0, MAX_CHORUS_PHRASES_LISTED),
    repeatedPhraseCount: repeatedPhrasesAll.length,
    searchedPhraseLengths,
    phraseCountingTruncated,
    perChorus,
    title,
  };
}

/* ------------------------------------------------------------------ */
/* Harmony: stated key and chords                                      */
/* ------------------------------------------------------------------ */

export interface ChorusKeyDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  /** Key text as written, else null. */
  stated: string | null;
  parsed: ParsedChorusKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Relation to the first chorus's stated key. */
  relationToFirstChorus: KeyRelation;
  /** Semitones up from the previous tonic / to the next, 0–11. */
  tonicShiftFromPrevious: number | null;
  tonicShiftToNext: number | null;
  tonicShiftFromFirstChorus: number | null;
}

export interface ChorusKeyUse {
  key: string;
  statedForms: string[];
  count: number;
  chorusCount: number;
}

export interface ChorusChordUse {
  /** Chord identity; enharmonic spellings share one. */
  identity: string;
  /** Symbols as written for this identity, first-appearance order. */
  symbols: string[];
  /** Stated occurrences in chorus sections. */
  chorusCount: number;
  /** Stated occurrences in non-chorus sections. */
  restCount: number;
}

export type ChordSequenceRelation =
  | "same-as-written"
  | "same-identities"
  | "shared-chords"
  | "no-shared-chords"
  | "unstated";

export interface ChorusChordDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  chords: string[];
  distinctChords: number;
  /** Symbols whose identity is also stated in non-chorus sections. */
  sharedSymbols: string[];
  /** Symbols whose identity is stated in chorus sections only. */
  chorusOnlySymbols: string[];
  openingChord: string | null;
  closingChord: string | null;
  /** Closing chord identity against the next section's opening. */
  closingMatchesNextOpening: boolean | null;
  openingMatchesPreviousClosing: boolean | null;
  /** Chord sequence against the first chorus, as written. */
  sequenceRelationToFirstChorus: ChordSequenceRelation;
  /**
   * Earlier sections whose stated chord sequence equals this
   * chorus's exactly, and of those the non-chorus ones. Null
   * where this chorus states no chords.
   */
  sequenceEqualsEarlierCount: number | null;
  sequenceEqualsEarlierNonChorusCount: number | null;
}

export interface HarmonyReading {
  perChorusKey: ChorusKeyDetail[];
  distinctKeys: ChorusKeyUse[];
  chorusesStatingKey: number;
  /** Choruses whose parsed key matches the previous section's. */
  chorusesSameKeyAsPrevious: number;
  chorusesDifferentTonicFromPrevious: number;
  /** Returns stating a key different in tonic from the first chorus. */
  returnsDifferentTonicFromFirst: number;
  perChorusChords: ChorusChordDetail[];
  chordUses: ChorusChordUse[];
  distinctChorusChords: number;
  chorusesStatingChords: number;
}

function chordSequenceRelation(
  first: ChorusSection,
  second: ChorusSection,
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

function buildHarmony(sections: readonly ChorusSection[]): HarmonyReading {
  const choruses = sections.filter((s) => s.isChorus);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const firstChorus = choruses[0];
  const tonicShift = (
    from: ParsedChorusKey | null,
    to: ParsedChorusKey | null,
  ): number | null =>
    from === null || to === null
      ? null
      : intervalSemitones(from.tonicPitchClass, to.tonicPitchClass);
  const perChorusKey: ChorusKeyDetail[] = choruses.map((chorus, ordinal) => {
    const at = atOf.get(chorus) as number;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    return {
      chorusOrdinal: ordinal,
      sectionIndex: chorus.index,
      stated: chorus.key,
      parsed: chorus.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null, chorus.parsedKey,
      ),
      relationToNext: keyRelationOf(
        chorus.parsedKey, next?.parsedKey ?? null,
      ),
      relationToFirstChorus:
        ordinal === 0
          ? chorus.parsedKey === null
            ? "unstated"
            : "same-as-written"
          : keyRelationOf(firstChorus?.parsedKey ?? null, chorus.parsedKey),
      tonicShiftFromPrevious: tonicShift(
        previous?.parsedKey ?? null, chorus.parsedKey,
      ),
      tonicShiftToNext: tonicShift(
        chorus.parsedKey, next?.parsedKey ?? null,
      ),
      tonicShiftFromFirstChorus:
        ordinal === 0
          ? chorus.parsedKey === null
            ? null
            : 0
          : tonicShift(firstChorus?.parsedKey ?? null, chorus.parsedKey),
    };
  });
  const keyUses = new Map<string, ChorusKeyUse>();
  for (const section of sections) {
    if (section.parsedKey === null || section.key === null) continue;
    let use = keyUses.get(section.parsedKey.key);
    if (use === undefined) {
      use = {
        key: section.parsedKey.key,
        statedForms: [],
        count: 0,
        chorusCount: 0,
      };
      keyUses.set(section.parsedKey.key, use);
    }
    if (!use.statedForms.includes(section.key)) {
      use.statedForms.push(section.key);
    }
    use.count += 1;
    if (section.isChorus) use.chorusCount += 1;
  }
  const restChordIds = new Set<string>();
  for (const section of sections) {
    if (!section.isChorus) {
      for (const id of section.chordIdentities) restChordIds.add(id);
    }
  }
  const chordUseMap = new Map<string, ChorusChordUse>();
  for (const section of sections) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      let use = chordUseMap.get(identity);
      if (use === undefined) {
        use = { identity, symbols: [], chorusCount: 0, restCount: 0 };
        chordUseMap.set(identity, use);
      }
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      if (section.isChorus) use.chorusCount += 1;
      else use.restCount += 1;
    });
  }
  const perChorusChords: ChorusChordDetail[] = choruses.map(
    (chorus, ordinal) => {
      const at = atOf.get(chorus) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      const sharedSymbols: string[] = [];
      const chorusOnlySymbols: string[] = [];
      chorus.chords.forEach((symbol, i) => {
        if (restChordIds.has(chorus.chordIdentities[i])) {
          if (!sharedSymbols.includes(symbol)) sharedSymbols.push(symbol);
        } else if (!chorusOnlySymbols.includes(symbol)) {
          chorusOnlySymbols.push(symbol);
        }
      });
      const earlier = sections.slice(0, at);
      const sequenceEquals = (s: ChorusSection) =>
        chorus.chords.length > 0 &&
        s.chordIdentities.join(" ") === chorus.chordIdentities.join(" ");
      return {
        chorusOrdinal: ordinal,
        sectionIndex: chorus.index,
        chords: [...chorus.chords],
        distinctChords: new Set(chorus.chordIdentities).size,
        sharedSymbols,
        chorusOnlySymbols,
        openingChord: chorus.chords[0] ?? null,
        closingChord: chorus.chords[chorus.chords.length - 1] ?? null,
        closingMatchesNextOpening:
          chorus.chords.length === 0 || next === undefined ||
          next.chords.length === 0
            ? null
            : chorus.chordIdentities[chorus.chordIdentities.length - 1] ===
              next.chordIdentities[0],
        openingMatchesPreviousClosing:
          chorus.chords.length === 0 || previous === undefined ||
          previous.chords.length === 0
            ? null
            : chorus.chordIdentities[0] ===
              previous.chordIdentities[
                previous.chordIdentities.length - 1
              ],
        sequenceRelationToFirstChorus:
          ordinal === 0 || firstChorus === undefined
            ? chorus.chords.length === 0
              ? "unstated"
              : "same-as-written"
            : chordSequenceRelation(firstChorus, chorus),
        sequenceEqualsEarlierCount:
          chorus.chords.length === 0
            ? null
            : earlier.filter(sequenceEquals).length,
        sequenceEqualsEarlierNonChorusCount:
          chorus.chords.length === 0
            ? null
            : earlier.filter((s) => !s.isChorus && sequenceEquals(s))
                .length,
      };
    },
  );
  const chordUses = [...chordUseMap.values()]
    .filter((use) => use.chorusCount > 0)
    .sort(
      (a, b) =>
        b.chorusCount - a.chorusCount ||
        a.identity.localeCompare(b.identity),
    );
  return {
    perChorusKey,
    distinctKeys: [...keyUses.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    ),
    chorusesStatingKey: choruses.filter((s) => s.key !== null).length,
    chorusesSameKeyAsPrevious: perChorusKey.filter(
      (d) => d.relationToPrevious === "same-as-written",
    ).length,
    chorusesDifferentTonicFromPrevious: perChorusKey.filter(
      (d) => d.relationToPrevious === "different-tonic",
    ).length,
    returnsDifferentTonicFromFirst: perChorusKey.filter(
      (d) =>
        d.chorusOrdinal > 0 && d.relationToFirstChorus === "different-tonic",
    ).length,
    perChorusChords,
    chordUses: chordUses.slice(0, MAX_CHORUS_CHORDS_LISTED),
    distinctChorusChords: chordUses.length,
    chorusesStatingChords: choruses.filter((s) => s.chords.length > 0)
      .length,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: stated delivery and arrangement beside the chorus         */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface NumericContrastDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** Next section's value minus this chorus's, where both stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This chorus's value minus the previous section's. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
  /** This chorus's value minus the first chorus's, where both stated. */
  deltaFromFirstChorus: number | null;
}

export interface NumericContrast {
  statedChoruses: number;
  statedNonChoruses: number;
  chorusMean: number | null;
  nonChorusMean: number | null;
  /** Chorus mean minus non-chorus mean, where both exist. */
  difference: number | null;
  /** Chorus mean over non-chorus mean, where both exist. */
  ratio: number | null;
  chorusMin: number | null;
  chorusMax: number | null;
  perChorus: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly ChorusSection[],
  pick: (section: ChorusSection) => number | null,
): NumericContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const choruses = sections.filter((s) => s.isChorus);
  const chorusValues = choruses
    .map(pick)
    .filter((v): v is number => v !== null);
  const nonChorusValues = sections
    .filter((s) => !s.isChorus)
    .map(pick)
    .filter((v): v is number => v !== null);
  const chorusMeanRaw = meanRaw(chorusValues);
  const nonChorusMeanRaw = meanRaw(nonChorusValues);
  const firstValue = choruses.length === 0 ? null : pick(choruses[0]);
  return {
    statedChoruses: chorusValues.length,
    statedNonChoruses: nonChorusValues.length,
    chorusMean: mean(chorusValues),
    nonChorusMean: mean(nonChorusValues),
    difference:
      chorusMeanRaw === null || nonChorusMeanRaw === null
        ? null
        : round4(chorusMeanRaw - nonChorusMeanRaw),
    ratio:
      chorusMeanRaw === null || nonChorusMeanRaw === null ||
      nonChorusMeanRaw === 0
        ? null
        : round4(chorusMeanRaw / nonChorusMeanRaw),
    chorusMin:
      chorusValues.length === 0 ? null : Math.min(...chorusValues),
    chorusMax:
      chorusValues.length === 0 ? null : Math.max(...chorusValues),
    perChorus: choruses.map((section, ordinal) => {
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
        chorusOrdinal: ordinal,
        sectionIndex: section.index,
        value,
        deltaToNext,
        directionToNext: directionOf(deltaToNext),
        deltaFromPrevious,
        directionFromPrevious: directionOf(deltaFromPrevious),
        deltaFromFirstChorus:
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
  chorusOrdinal: number;
  sectionIndex: number;
  /** Value verbatim as written, else null. */
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToNext: AttributionRelation;
  relationToFirstChorus: AttributionRelation;
  /** True when no non-chorus section states this value. */
  chorusOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedChoruses: number;
  distinctChorusValues: string[];
  chorusesWithChorusOnlyValue: number;
  perChorus: AttributionDetail[];
}

function buildAttribution(
  sections: readonly ChorusSection[],
  pick: (section: ChorusSection) => string | null,
  pickKey: (section: ChorusSection) => string | null,
): AttributionContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const choruses = sections.filter((s) => s.isChorus);
  const restKeys = new Set(
    sections
      .filter((s) => !s.isChorus)
      .map(pickKey)
      .filter((k): k is string => k !== null),
  );
  const restStatesAny = sections.some(
    (s) => !s.isChorus && pickKey(s) !== null,
  );
  const distinctValues: string[] = [];
  for (const chorus of choruses) {
    const value = pick(chorus);
    if (value !== null && !distinctValues.includes(value)) {
      distinctValues.push(value);
    }
  }
  const firstKey = choruses.length === 0 ? null : pickKey(choruses[0]);
  const perChorus: AttributionDetail[] = choruses.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const key = pickKey(section);
    return {
      chorusOrdinal: ordinal,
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
      relationToFirstChorus:
        ordinal === 0
          ? key === null
            ? "unstated"
            : "same"
          : attributionRelation(firstKey, key),
      chorusOnlyValue:
        key === null || !restStatesAny ? null : !restKeys.has(key),
    };
  });
  return {
    statedChoruses: choruses.filter((s) => pick(s) !== null).length,
    distinctChorusValues: distinctValues,
    chorusesWithChorusOnlyValue: perChorus.filter(
      (d) => d.chorusOnlyValue === true,
    ).length,
    perChorus,
  };
}

export interface ChorusNameUse {
  name: string;
  /** Choruses stating this name / non-chorus sections stating it. */
  chorusCount: number;
  restCount: number;
}

export interface ChorusNameDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names also stated in non-chorus sections / chorus-only names. */
  sharedNames: string[];
  chorusOnlyNames: string[];
  /** Names entering / leaving against the previous section. */
  enteringFromPrevious: string[] | null;
  leavingFromPrevious: string[] | null;
}

export interface NameContrast {
  chorusesStating: number;
  distinctChorusNames: number;
  uses: ChorusNameUse[];
  perChorus: ChorusNameDetail[];
}

function buildNameContrast(
  sections: readonly ChorusSection[],
  pickNames: (section: ChorusSection) => string[],
  pickKeys: (section: ChorusSection) => string[],
): NameContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const choruses = sections.filter((s) => s.isChorus);
  const restKeys = new Set<string>();
  for (const section of sections) {
    if (!section.isChorus) {
      for (const key of pickKeys(section)) restKeys.add(key);
    }
  }
  const useMap = new Map<string, ChorusNameUse & { key: string }>();
  for (const section of sections) {
    pickNames(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      let use = useMap.get(key);
      if (use === undefined) {
        use = { key, name, chorusCount: 0, restCount: 0 };
        useMap.set(key, use);
      }
      if (section.isChorus) use.chorusCount += 1;
      else use.restCount += 1;
    });
  }
  const uses = [...useMap.values()]
    .filter((use) => use.chorusCount > 0)
    .sort(
      (a, b) => b.chorusCount - a.chorusCount || a.name.localeCompare(b.name),
    )
    .map(({ name, chorusCount, restCount }) => ({
      name,
      chorusCount,
      restCount,
    }));
  const perChorus: ChorusNameDetail[] = choruses.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const previous = sections[at - 1];
    const names = pickNames(section);
    const keys = pickKeys(section);
    const sharedNames: string[] = [];
    const chorusOnlyNames: string[] = [];
    names.forEach((name, i) => {
      if (restKeys.has(keys[i])) sharedNames.push(name);
      else chorusOnlyNames.push(name);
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
      chorusOrdinal: ordinal,
      sectionIndex: section.index,
      names: [...names],
      sharedNames,
      chorusOnlyNames,
      enteringFromPrevious,
      leavingFromPrevious,
    };
  });
  return {
    chorusesStating: choruses.filter((s) => pickNames(s).length > 0).length,
    distinctChorusNames: uses.length,
    uses: uses.slice(0, MAX_CHORUS_NAMES_LISTED),
    perChorus,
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

function buildContrast(sections: readonly ChorusSection[]): ContrastReading {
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
/* Returns: variation between choruses, as written                     */
/* ------------------------------------------------------------------ */

export type ChorusWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

function wordingRelationOf(
  first: ChorusSection,
  second: ChorusSection,
): ChorusWordingRelation {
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

export interface ChorusReturnComparison {
  /** Wording at both depths; unstated where either side states none. */
  wordingRelation: ChorusWordingRelation;
  sharedDistinctWords: number | null;
  /** Distinct words in this chorus but not the reference, and reverse. */
  addedDistinctWords: string[] | null;
  droppedDistinctWords: string[] | null;
  wordEditDistance: number | null;
  commonOpeningWords: number | null;
  commonClosingWords: number | null;
  /** Stated length differences (this chorus minus the reference). */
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

function compareReturn(
  reference: ChorusSection,
  chorus: ChorusSection,
): ChorusReturnComparison {
  const bothWording =
    reference.words.length > 0 && chorus.words.length > 0;
  const referenceWords = new Set(reference.words);
  const chorusWords = new Set(chorus.words);
  const difference = (
    a: number | null,
    b: number | null,
  ): number | null =>
    a === null || b === null ? null : round4(b - a);
  const sharedCount = (
    referenceKeys: readonly string[],
    chorusKeys: readonly string[],
  ): { shared: number | null; added: number | null } => {
    if (referenceKeys.length === 0 || chorusKeys.length === 0) {
      return { shared: null, added: null };
    }
    const referenceSet = new Set(referenceKeys);
    const chorusSet = new Set(chorusKeys);
    return {
      shared: [...chorusSet].filter((k) => referenceSet.has(k)).length,
      added: [...chorusSet].filter((k) => !referenceSet.has(k)).length,
    };
  };
  const chords = sharedCount(
    reference.chordIdentities, chorus.chordIdentities,
  );
  const instruments = sharedCount(
    reference.instrumentKeys, chorus.instrumentKeys,
  );
  return {
    wordingRelation: wordingRelationOf(reference, chorus),
    sharedDistinctWords: bothWording
      ? [...chorusWords].filter((w) => referenceWords.has(w)).length
      : null,
    addedDistinctWords: bothWording
      ? [...chorusWords].filter((w) => !referenceWords.has(w)).sort()
      : null,
    droppedDistinctWords: bothWording
      ? [...referenceWords].filter((w) => !chorusWords.has(w)).sort()
      : null,
    wordEditDistance: bothWording
      ? wordEditDistance(reference.words, chorus.words)
      : null,
    commonOpeningWords: bothWording
      ? commonOpeningWords(reference.words, chorus.words)
      : null,
    commonClosingWords: bothWording
      ? commonClosingWords(reference.words, chorus.words)
      : null,
    barsDifference: difference(reference.bars, chorus.bars),
    beatsDifference: difference(reference.beats, chorus.beats),
    secondsDifference: difference(
      reference.durationSeconds, chorus.durationSeconds,
    ),
    linesDifference: difference(reference.lineCount, chorus.lineCount),
    wordsDifference: difference(reference.wordCount, chorus.wordCount),
    repeatCountDifference: chorus.repeatCount - reference.repeatCount,
    keyRelation: keyRelationOf(reference.parsedKey, chorus.parsedKey),
    tonicShiftFromReference:
      reference.parsedKey === null || chorus.parsedKey === null
        ? null
        : intervalSemitones(
            reference.parsedKey.tonicPitchClass,
            chorus.parsedKey.tonicPitchClass,
          ),
    chordSequenceRelation: chordSequenceRelation(reference, chorus),
    sharedChordCount: chords.shared,
    newChordCount: chords.added,
    sharedInstrumentCount: instruments.shared,
    newInstrumentCount: instruments.added,
    voiceRelation: attributionRelation(reference.voiceKey, chorus.voiceKey),
    roleRelation: attributionRelation(reference.roleKey, chorus.roleKey),
    intensityDifference: difference(reference.intensity, chorus.intensity),
    bpmDifference: difference(reference.bpm, chorus.bpm),
    layerDifference: difference(reference.layerCount, chorus.layerCount),
  };
}

export interface ChorusReturn {
  chorusOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Against the first stated chorus; null for the first itself. */
  vsFirst: ChorusReturnComparison | null;
  /** Against the chorus before this one; null for the first. */
  vsPrevious: ChorusReturnComparison | null;
}

export interface ReturnsReading {
  returns: ChorusReturn[];
  /** Returns (after the first) by wording relation to the first. */
  exactReturns: number;
  normalizedEqualReturns: number;
  variedReturns: number;
  unstatedWordingReturns: number;
  /** True when every return states the first chorus's exact text. */
  allReturnsExact: boolean | null;
  /** True when every return matches the first in normalized words. */
  allReturnsNormalizedEqual: boolean | null;
  /** Distinct exact texts / normalized wordings among choruses. */
  distinctExactTexts: number;
  distinctNormalizedTexts: number;
  /** Choruses stating wording, the base for the two counts above. */
  chorusesWithWording: number;
  /** Returns stating more / fewer / the same bars as the first. */
  longerThanFirstCount: number;
  shorterThanFirstCount: number;
  sameBarsAsFirstCount: number;
  /** Last chorus against the first, where a return exists. */
  lastVsFirst: ChorusReturnComparison | null;
}

function buildReturns(sections: readonly ChorusSection[]): ReturnsReading {
  const choruses = sections.filter((s) => s.isChorus);
  const first = choruses[0];
  const returns: ChorusReturn[] = choruses.map((chorus, ordinal) => ({
    chorusOrdinal: ordinal,
    sectionIndex: chorus.index,
    label: chorus.label,
    vsFirst:
      ordinal === 0 || first === undefined
        ? null
        : compareReturn(first, chorus),
    vsPrevious:
      ordinal === 0 ? null : compareReturn(choruses[ordinal - 1], chorus),
  }));
  const later = returns.slice(1);
  const relationCount = (relation: ChorusWordingRelation) =>
    later.filter((r) => r.vsFirst?.wordingRelation === relation).length;
  const withWording = choruses.filter((s) => s.words.length > 0);
  const barsVsFirst = later
    .map((r) => r.vsFirst?.barsDifference ?? null)
    .filter((v): v is number => v !== null);
  return {
    returns,
    exactReturns: relationCount("exact"),
    normalizedEqualReturns: relationCount("normalized-equal"),
    variedReturns:
      relationCount("shared-words") + relationCount("no-shared-words"),
    unstatedWordingReturns: relationCount("unstated"),
    allReturnsExact:
      later.length === 0
        ? null
        : later.every((r) => r.vsFirst?.wordingRelation === "exact"),
    allReturnsNormalizedEqual:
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
    chorusesWithWording: withWording.length,
    longerThanFirstCount: barsVsFirst.filter((v) => v > 0).length,
    shorterThanFirstCount: barsVsFirst.filter((v) => v < 0).length,
    sameBarsAsFirstCount: barsVsFirst.filter((v) => v === 0).length,
    lastVsFirst: later[later.length - 1]?.vsFirst ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Neighbors: what stands before and after each chorus                 */
/* ------------------------------------------------------------------ */

export interface ChorusNeighborDetail {
  chorusOrdinal: number;
  sectionIndex: number;
  previous: ChorusNeighborRef | null;
  next: ChorusNeighborRef | null;
  /** True when the previous section is a pre-chorus / verse / bridge. */
  afterPreChorus: boolean;
  afterVerse: boolean;
  afterBridge: boolean;
  afterChorus: boolean;
  /** True when the next section is a post-chorus / verse / bridge. */
  beforePostChorus: boolean;
  beforeVerse: boolean;
  beforeBridge: boolean;
  beforeChorus: boolean;
  beforeOutro: boolean;
}

export interface NeighborReading {
  perChorus: ChorusNeighborDetail[];
  /** Kinds immediately before / after choruses, with counts. */
  previousKindUses: ChorusKindUse[];
  nextKindUses: ChorusKindUse[];
  chorusesAfterVerse: number;
  chorusesAfterPreChorus: number;
  chorusesAfterBridge: number;
  chorusesBeforeVerse: number;
  chorusesBeforePostChorus: number;
  chorusesBeforeBridge: number;
  chorusesBeforeOutro: number;
  /** Verse→chorus and verse→pre-chorus→chorus arrivals, as written. */
  verseToChorusArrivals: number;
  versePreChorusToChorusArrivals: number;
  /** Chorus→verse departures, as written. */
  chorusToVerseDepartures: number;
}

function neighborKindUses(
  sections: readonly ChorusSection[],
  offset: -1 | 1,
): ChorusKindUse[] {
  const byKind = new Map<SectionKindName, ChorusKindUse>();
  const order: SectionKindName[] = [];
  sections.forEach((section, at) => {
    if (!section.isChorus) return;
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
  return order.map((kind) => byKind.get(kind) as ChorusKindUse);
}

function buildNeighbors(sections: readonly ChorusSection[]): NeighborReading {
  const choruses = sections.filter((s) => s.isChorus);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const perChorus: ChorusNeighborDetail[] = choruses.map(
    (chorus, ordinal) => {
      const at = atOf.get(chorus) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      return {
        chorusOrdinal: ordinal,
        sectionIndex: chorus.index,
        previous: neighborRef(previous),
        next: neighborRef(next),
        afterPreChorus: previous?.kind === "pre-chorus",
        afterVerse: previous?.kind === "verse",
        afterBridge: previous?.kind === "bridge",
        afterChorus: previous?.isChorus === true,
        beforePostChorus: next?.kind === "post-chorus",
        beforeVerse: next?.kind === "verse",
        beforeBridge: next?.kind === "bridge",
        beforeChorus: next?.isChorus === true,
        beforeOutro: next?.kind === "outro",
      };
    },
  );
  const count = (pick: (d: ChorusNeighborDetail) => boolean) =>
    perChorus.filter(pick).length;
  let versePreChorusToChorusArrivals = 0;
  sections.forEach((section, at) => {
    if (
      section.isChorus &&
      sections[at - 1]?.kind === "pre-chorus" &&
      sections[at - 2]?.kind === "verse"
    ) {
      versePreChorusToChorusArrivals += 1;
    }
  });
  return {
    perChorus,
    previousKindUses: neighborKindUses(sections, -1),
    nextKindUses: neighborKindUses(sections, 1),
    chorusesAfterVerse: count((d) => d.afterVerse),
    chorusesAfterPreChorus: count((d) => d.afterPreChorus),
    chorusesAfterBridge: count((d) => d.afterBridge),
    chorusesBeforeVerse: count((d) => d.beforeVerse),
    chorusesBeforePostChorus: count((d) => d.beforePostChorus),
    chorusesBeforeBridge: count((d) => d.beforeBridge),
    chorusesBeforeOutro: count((d) => d.beforeOutro),
    verseToChorusArrivals: count((d) => d.afterVerse),
    versePreChorusToChorusArrivals,
    chorusToVerseDepartures: count((d) => d.beforeVerse),
  };
}

/* ------------------------------------------------------------------ */
/* Material echoes: chorus material stated earlier, outside choruses   */
/* ------------------------------------------------------------------ */

export interface ChorusMaterialEcho {
  chorusOrdinal: number;
  sectionIndex: number;
  /** Earlier non-chorus sections carrying the exact wording. */
  exactWordingEchoCount: number;
  exactWordingEchoes: ChorusNeighborRef[];
  /** Earlier non-chorus sections carrying the normalized wording. */
  normalizedWordingEchoCount: number;
  /** Earlier non-chorus sections with the same chord sequence. */
  chordSequenceEchoCount: number;
  chordSequenceEchoes: ChorusNeighborRef[];
}

function buildMaterialEchoes(
  sections: readonly ChorusSection[],
): ChorusMaterialEcho[] {
  const choruses = sections.filter((s) => s.isChorus);
  const atOf = new Map(sections.map((s, i) => [s, i]));
  return choruses.map((chorus, ordinal) => {
    const at = atOf.get(chorus) as number;
    const earlierNonChorus = sections
      .slice(0, at)
      .filter((s) => !s.isChorus);
    const exact = earlierNonChorus.filter(
      (s) =>
        chorus.words.length > 0 &&
        s.lines.join("\n") === chorus.lines.join("\n"),
    );
    const normalized = earlierNonChorus.filter(
      (s) =>
        chorus.words.length > 0 &&
        s.words.join(" ") === chorus.words.join(" "),
    );
    const chordEchoes = earlierNonChorus.filter(
      (s) =>
        chorus.chords.length > 0 &&
        s.chordIdentities.join(" ") === chorus.chordIdentities.join(" "),
    );
    const refs = (list: readonly ChorusSection[]) =>
      list
        .slice(0, MAX_CHORUS_ECHOES_LISTED)
        .map((s) => neighborRef(s) as ChorusNeighborRef);
    return {
      chorusOrdinal: ordinal,
      sectionIndex: chorus.index,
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

export interface NamedChorusShape {
  id: string;
  name: string;
  /** Operational definition, stated exactly as matched. */
  definition: string;
}

export const NAMED_CHORUS_SHAPES: readonly NamedChorusShape[] = [
  {
    id: "no-chorus",
    name: "No labeled chorus",
    definition:
      "No section is labeled chorus or stated kind chorus; hook, " +
      "refrain, pre-chorus, and repeated wording do not count.",
  },
  {
    id: "single-chorus",
    name: "Single chorus",
    definition: "Exactly one written section is a chorus.",
  },
  {
    id: "multiple-choruses",
    name: "Multiple choruses",
    definition: "Two or more written sections are choruses.",
  },
  {
    id: "chorus-opens-song",
    name: "Chorus opens the song",
    definition: "The first written section is a chorus.",
  },
  {
    id: "chorus-closes-song",
    name: "Chorus closes the song",
    definition: "The last written section is a chorus.",
  },
  {
    id: "chorus-only-section",
    name: "Chorus is the only section",
    definition: "The sequence states one section and it is a chorus.",
  },
  {
    id: "opening-chorus-run",
    name: "Opening chorus run",
    definition: "Two or more choruses stand consecutively at the opening.",
  },
  {
    id: "closing-chorus-run",
    name: "Closing chorus run",
    definition: "Two or more choruses stand consecutively at the close.",
  },
  {
    id: "consecutive-choruses",
    name: "Consecutive choruses",
    definition: "Two choruses stand with no section between them.",
  },
  {
    id: "chorus-after-verse",
    name: "Chorus after a verse",
    definition: "A chorus stands immediately after a verse.",
  },
  {
    id: "chorus-after-pre-chorus",
    name: "Chorus after a pre-chorus",
    definition: "A chorus stands immediately after a pre-chorus.",
  },
  {
    id: "verse-prechorus-chorus-arrival",
    name: "Verse, pre-chorus, chorus arrival",
    definition:
      "A verse stands immediately before a pre-chorus that stands " +
      "immediately before a chorus.",
  },
  {
    id: "chorus-before-verse",
    name: "Chorus before a verse",
    definition: "A chorus stands immediately before a verse.",
  },
  {
    id: "chorus-before-post-chorus",
    name: "Chorus before a post-chorus",
    definition: "A chorus stands immediately before a post-chorus.",
  },
  {
    id: "chorus-after-bridge",
    name: "Chorus after a bridge",
    definition: "A chorus stands immediately after a bridge.",
  },
  {
    id: "chorus-before-bridge",
    name: "Chorus before a bridge",
    definition: "A chorus stands immediately before a bridge.",
  },
  {
    id: "chorus-before-outro",
    name: "Chorus before an outro",
    definition: "A chorus stands immediately before an outro.",
  },
  {
    id: "evenly-spaced-returns",
    name: "Evenly spaced returns",
    definition:
      "At least two gaps stand between successive choruses and " +
      "every gap states the same number of written sections between.",
  },
  {
    id: "exact-returns",
    name: "Exact returns",
    definition:
      "At least one return exists and every return states the " +
      "first chorus's wording exactly as written.",
  },
  {
    id: "normalized-equal-returns",
    name: "Normalized-equal returns",
    definition:
      "At least one return exists and every return matches the " +
      "first chorus in normalized words.",
  },
  {
    id: "varied-return",
    name: "Varied return",
    definition:
      "A return's stated wording differs from the first chorus's " +
      "in normalized words.",
  },
  {
    id: "final-chorus-longer",
    name: "Final chorus longer than the first",
    definition:
      "The last chorus states more bars than the first chorus states.",
  },
  {
    id: "final-chorus-shorter",
    name: "Final chorus shorter than the first",
    definition:
      "The last chorus states fewer bars than the first chorus states.",
  },
  {
    id: "chorus-with-wording",
    name: "Chorus with stated wording",
    definition: "At least one chorus states wording.",
  },
  {
    id: "chorus-without-stated-wording",
    name: "Chorus without stated wording",
    definition: "Every chorus states no wording.",
  },
  {
    id: "title-words-in-chorus",
    name: "Title words in the chorus",
    definition:
      "A stated title has at least one word standing in chorus wording.",
  },
  {
    id: "title-phrase-in-chorus",
    name: "Title phrase in the chorus",
    definition:
      "The whole normalized stated title stands in one chorus's wording.",
  },
  {
    id: "four-bar-chorus",
    name: "Four-bar chorus",
    definition: "A chorus states four bars.",
  },
  {
    id: "eight-bar-chorus",
    name: "Eight-bar chorus",
    definition: "A chorus states eight bars.",
  },
  {
    id: "chorus-stated-repeat",
    name: "Chorus stated with a repeat",
    definition: "A chorus states a repeat count of two or more plays.",
  },
  {
    id: "hook-or-refrain-beside-chorus",
    name: "Hook or refrain beside the chorus",
    definition:
      "The sequence states at least one chorus and at least one " +
      "hook or refrain section, counted as its own kind.",
  },
  {
    id: "key-change-return",
    name: "Key-change return",
    definition:
      "A return states a key whose tonic differs from the first " +
      "chorus's stated tonic.",
  },
  {
    id: "voice-change-return",
    name: "Voice-change return",
    definition:
      "A return states a voice different from the first chorus's " +
      "stated voice.",
  },
];

function buildShapes(
  sections: readonly ChorusSection[],
  context: ChorusContext,
  placement: PlacementReading,
  length: LengthReading,
  wording: WordingReading,
  harmony: HarmonyReading,
  neighbors: NeighborReading,
  returns: ReturnsReading,
): NamedChorusShape[] {
  const choruses = sections.filter((s) => s.isChorus);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-chorus", sections.length > 0 && choruses.length === 0);
  add("single-chorus", choruses.length === 1);
  add("multiple-choruses", choruses.length >= 2);
  add("chorus-opens-song", sections[0]?.isChorus === true);
  add(
    "chorus-closes-song",
    sections[sections.length - 1]?.isChorus === true,
  );
  add(
    "chorus-only-section",
    sections.length === 1 && sections[0].isChorus,
  );
  add("opening-chorus-run", placement.openingRunLength >= 2);
  add("closing-chorus-run", placement.closingRunLength >= 2);
  add("consecutive-choruses", placement.consecutivePairs > 0);
  add("chorus-after-verse", neighbors.chorusesAfterVerse > 0);
  add("chorus-after-pre-chorus", neighbors.chorusesAfterPreChorus > 0);
  add(
    "verse-prechorus-chorus-arrival",
    neighbors.versePreChorusToChorusArrivals > 0,
  );
  add("chorus-before-verse", neighbors.chorusesBeforeVerse > 0);
  add("chorus-before-post-chorus", neighbors.chorusesBeforePostChorus > 0);
  add("chorus-after-bridge", neighbors.chorusesAfterBridge > 0);
  add("chorus-before-bridge", neighbors.chorusesBeforeBridge > 0);
  add("chorus-before-outro", neighbors.chorusesBeforeOutro > 0);
  add(
    "evenly-spaced-returns",
    placement.gaps.length >= 2 && placement.gapsEvenlySpaced === true,
  );
  add("exact-returns", returns.allReturnsExact === true);
  add(
    "normalized-equal-returns",
    returns.allReturnsNormalizedEqual === true,
  );
  add("varied-return", returns.variedReturns > 0);
  const lastBarsDifference = returns.lastVsFirst?.barsDifference ?? null;
  add(
    "final-chorus-longer",
    lastBarsDifference !== null && lastBarsDifference > 0,
  );
  add(
    "final-chorus-shorter",
    lastBarsDifference !== null && lastBarsDifference < 0,
  );
  add("chorus-with-wording", wording.chorusesWithWording > 0);
  add(
    "chorus-without-stated-wording",
    choruses.length > 0 && wording.chorusesWithWording === 0,
  );
  add(
    "title-words-in-chorus",
    (wording.title.titleWordsInChoruses ?? 0) > 0,
  );
  add("title-phrase-in-chorus", wording.title.titlePhraseInChorus === true);
  add("four-bar-chorus", length.fourBarCount > 0);
  add("eight-bar-chorus", length.eightBarCount > 0);
  add(
    "chorus-stated-repeat",
    choruses.some((s) => s.repeatCount >= 2),
  );
  add(
    "hook-or-refrain-beside-chorus",
    choruses.length > 0 && context.hookCount + context.refrainCount > 0,
  );
  add("key-change-return", harmony.returnsDifferentTonicFromFirst > 0);
  add(
    "voice-change-return",
    returns.returns.some(
      (r) => r.vsFirst?.voiceRelation === "different",
    ),
  );
  return NAMED_CHORUS_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface ChorusReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: ChorusSection[];
  /** The chorus sections, in sequence order. */
  choruses: ChorusSection[];
  unread: UnreadChorusInput[];
  sectionCount: number;
  chorusCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  expandedChorusCount: number;
  context: ChorusContext;
  placement: PlacementReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  neighbors: NeighborReading;
  /** Each chorus against the first chorus and the one before it. */
  returns: ReturnsReading;
  /** Earlier non-chorus sections carrying chorus wording/chords. */
  materialEchoes: ChorusMaterialEcho[];
  /** Named shapes matched exactly, all of them. */
  shapes: NamedChorusShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeChorus(
  input: readonly ChorusInput[] | string,
  options: ChorusOptions = {},
): ChorusReading {
  const normalized = normalize(input);
  const { sections, unread, truncated, requestedSections } = normalized;
  const resolved = resolveOptions(options);
  const assumptions = [...resolved.assumptions, ...normalized.assumptions];
  const choruses = sections.filter((s) => s.isChorus);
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
        `${MAX_CHORUS_PHRASE_WORDS_READ} phrase positions read; later ` +
        "chorus wording was counted in the word totals only.",
    );
  }
  const truncatedWords = sections.filter((s) => s.wordsTruncated).length;
  if (truncatedWords > 0) {
    assumptions.push(
      `${truncatedWords} section${truncatedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_CHORUS_WORDS_PER_SECTION} words; wording ` +
        "comparisons read the words kept, and stated word counts " +
        "carry the whole.",
    );
  }
  const truncatedChords = sections.filter((s) => s.chordsTruncated).length;
  if (truncatedChords > 0) {
    assumptions.push(
      `${truncatedChords} section${truncatedChords === 1 ? "" : "s"} stated ` +
        `more than ${MAX_CHORUS_CHORDS_PER_SECTION} chords; chord ` +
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
    choruses.some((s) => s.words.length > 0) &&
    !sections.some((s) => !s.isChorus && s.words.length > 0)
  ) {
    assumptions.push(
      "No non-chorus wording was stated, so which chorus words " +
        "echo wording elsewhere was not read.",
    );
  }
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const neighbors = buildNeighbors(sections);
  const returns = buildReturns(sections);
  const materialEchoes = buildMaterialEchoes(sections);
  const shapes = buildShapes(
    sections, context, placement, length, wording, harmony,
    neighbors, returns,
  );
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedChorusCount = choruses.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );

  let label: string;
  if (sections.length === 0) {
    label = "No sections to read; unread input is counted as given.";
  } else if (choruses.length === 0) {
    label =
      `${sections.length} stated ` +
      `${sections.length === 1 ? "section" : "sections"} and no section ` +
      "labeled chorus; nothing was promoted to a chorus by " +
      "repetition or by its wording.";
  } else {
    const first = placement.choruses[0];
    const firstSection = choruses[0];
    label =
      `${sections.length} stated sections with ${choruses.length} ` +
      `${choruses.length === 1 ? "chorus" : "choruses"}; the first, ` +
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
      "; placement and returns are described, not graded.";
  }

  return {
    requestedSections,
    truncated,
    sections,
    choruses,
    unread,
    sectionCount: sections.length,
    chorusCount: choruses.length,
    expandedSectionCount,
    expandedChorusCount,
    context,
    placement,
    length,
    wording,
    harmony,
    contrast,
    neighbors,
    returns,
    materialEchoes,
    shapes,
    assumptions,
    label,
  };
}

/** Shorter names for describeChorus. */
export const describeChorusDepth = describeChorus;
export const describeSongChorus = describeChorus;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedChorus {
  sections: ChorusSectionObject[];
  unread: UnreadChorusInput[];
  /** True when an expansion listed fewer sections than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: ChorusSection): ChorusSectionObject {
  const object: ChorusSectionObject = { label: section.label };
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
 * count. Expansion never reclassifies a section: a repeated verse
 * stays a verse in every play.
 */
export function expandChorusRepeats(
  input: readonly ChorusInput[] | string,
): TransformedChorus {
  const reading = describeChorus(input);
  const sections: ChorusSectionObject[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_CHORUS_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_CHORUS_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections, ` +
      `${reading.expandedChorusCount} of them chorus plays` +
      (truncated ? `; the first ${sections.length} are listed` : "") +
      ".",
  };
}

export interface ChorusComparison {
  sectionCounts: [number, number];
  chorusCounts: [number, number];
  sameChorusCount: boolean;
  /** First chorus position shares; difference is second − first. */
  firstChorusPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known chorus bar totals, written and played, labeled known. */
  knownChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  knownPlayedChorusBars: {
    first: number;
    second: number;
    difference: number;
  };
  /** Mean gap between choruses in written sections, each side. */
  meanGapSections: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Exact / varied returns against the first chorus, each side. */
  exactReturns: [number, number];
  variedReturns: [number, number];
  /** Kind before the first chorus on each side. */
  previousKindBeforeFirstChorus: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Chorus-only words both readings list, in word order. */
  sharedChorusOnlyWords: string[];
  /** Named shape ids matched on one side only. */
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  label: string;
}

export function compareChoruses(
  first: readonly ChorusInput[] | string,
  second: readonly ChorusInput[] | string,
  options: ChorusOptions = {},
): ChorusComparison {
  const a = describeChorus(first, options);
  const b = describeChorus(second, options);
  const shareA = a.placement.firstPositionShare;
  const shareB = b.placement.firstPositionShare;
  const gapA = a.placement.meanGapSections;
  const gapB = b.placement.meanGapSections;
  const bOnlyWords = new Set(
    b.wording.chorusOnlyWords.map((use) => use.word),
  );
  const sharedChorusOnlyWords = a.wording.chorusOnlyWords
    .map((use) => use.word)
    .filter((word) => bOnlyWords.has(word))
    .sort();
  const aShapes = new Set(a.shapes.map((shape) => shape.id));
  const bShapes = new Set(b.shapes.map((shape) => shape.id));
  const label =
    a.chorusCount === 0 || b.chorusCount === 0
      ? "One side states no chorus; the other is counted as given, " +
        "and nothing was promoted on either side."
      : a.chorusCount === b.chorusCount
        ? `Both sides state ${a.chorusCount} ` +
          `${a.chorusCount === 1 ? "chorus" : "choruses"}; placement, ` +
          "spacing, and returns are compared, not graded."
        : `The first side states ${a.chorusCount} ` +
          `${a.chorusCount === 1 ? "chorus" : "choruses"} and the second ` +
          `${b.chorusCount}; the sequences are compared, not graded.`;
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    chorusCounts: [a.chorusCount, b.chorusCount],
    sameChorusCount: a.chorusCount === b.chorusCount,
    firstChorusPositionShares: {
      first: shareA,
      second: shareB,
      difference:
        shareA === null || shareB === null ? null : round4(shareB - shareA),
    },
    knownChorusBars: {
      first: a.length.measures.bars.knownChorusTotal,
      second: b.length.measures.bars.knownChorusTotal,
      difference: round4(
        b.length.measures.bars.knownChorusTotal -
          a.length.measures.bars.knownChorusTotal,
      ),
    },
    knownPlayedChorusBars: {
      first: a.length.measures.bars.playedKnownChorusTotal,
      second: b.length.measures.bars.playedKnownChorusTotal,
      difference: round4(
        b.length.measures.bars.playedKnownChorusTotal -
          a.length.measures.bars.playedKnownChorusTotal,
      ),
    },
    meanGapSections: {
      first: gapA,
      second: gapB,
      difference:
        gapA === null || gapB === null ? null : round4(gapB - gapA),
    },
    exactReturns: [a.returns.exactReturns, b.returns.exactReturns],
    variedReturns: [a.returns.variedReturns, b.returns.variedReturns],
    previousKindBeforeFirstChorus: [
      a.neighbors.perChorus[0]?.previous?.kind ?? null,
      b.neighbors.perChorus[0]?.previous?.kind ?? null,
    ],
    sharedChorusOnlyWords,
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    label,
  };
}
