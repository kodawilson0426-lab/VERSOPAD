// VersoPad outro reading (wave 25, lane 6).
//
// Descriptive reading of the outro sections a writer has labeled,
// read inside the whole stated section sequence around them: whether
// an outro closes the song or stands before other sections, how much
// stated music stands after the last non-outro, verse, chorus-like
// section, and stated wording (the tail), how long each outro runs
// beside the sections around it, whether its wording, title words,
// chords, key, voice, instruments, and stated cues echo earlier
// material or stay with the outro, what kind of section precedes it,
// how an earlier outro compares with the last, and which named
// shapes the sequence traces exactly, all of them, with none
// declared the song's identity.
//
// This is the outro companion to music/introDepth.ts (the labeled
// intro and the entry it makes), music/structureDepth.ts (section
// order as a whole, where an outro is one kind among many),
// music/bridgeDepth.ts (the labeled bridge in context),
// music/hookDepth.ts (hook/chorus/refrain occurrences and their
// returns), and music/energyDepth.ts / music/tempoDepth.ts (stated
// intensity, layers, and tempo arcs). Here the subject is the
// labeled outro and the exit it makes from the rest of the song.
//
// Nothing here ranks an outro. A song with no outro, an outro before
// a final chorus, two outros back to back, an outro early in the
// sequence, an outro longer than its choruses, an outro carrying
// the title, and an outro with no stated wording are all ordinary
// shapes with traditions behind them; this module names the shape
// and the counts and leaves the writing to the writer. There is no
// target length, no required last section, and no verdict on how
// long the tail after the last chorus-like section runs.
//
// Honesty rules (same contract as music/introDepth.ts,
// music/structureDepth.ts, music/bridgeDepth.ts, music/hookDepth.ts,
// and music/energyDepth.ts):
//   - Only a section the writer labeled outro, ending, or finale
//     (or stated kind "outro" for) is read as an outro. Nothing is
//     promoted to an outro by standing last, by being short, by
//     stating no wording, or by carrying a fade cue; coda, tag,
//     turnaround, vamp, breakdown, interlude, instrumental, solo,
//     and custom labels stay their own kinds and are context here,
//     however outro-like they look.
//   - Labels are kept verbatim. "Outro", "Ending", "Finale", and
//     "Outro 2" share the outro kind and differ as labels; both
//     facts are reported. A stated kind wins over the label's
//     classification, and the label is still kept as written.
//   - Lengths, starts, tempo, intensity, key, chords, voice, role,
//     instruments, layers, and cues are read only where stated. A
//     total that would need an unstated length is null, with the
//     known part reported separately and labeled as the known part;
//     no default outro length, tempo, meter, or song length is
//     assumed. Seconds derived from stated bars or beats at a
//     stated tempo are labeled derived and kept beside, never
//     instead of, a stated duration.
//   - An outro with no stated wording is described that way, never
//     as instrumental: wording may simply not have been written
//     down. Likewise an unstated instrument list says nothing about
//     what plays; instruments and cues are the writer's own stated
//     names, kept verbatim and matched case-insensitively. A stated
//     "fade-out" cue is read as that stated name only; its absence
//     says nothing about how the song ends.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. Position shares over the section sequence
//     count written sections; played shares and tail lengths expand
//     stated repeats and say so. The two are never mixed in one
//     number.
//   - Repeat counts state total plays ("Outro x2" is the outro
//     played twice). The written sequence is the reading's subject;
//     the expanded sequence is available from expandOutroRepeats
//     and played totals are labeled as played.
//   - Wording identity is read at two depths and both are reported:
//     exact text (case and punctuation as written) and normalized
//     words (case, punctuation, and spacing set aside). Outro words
//     are counted as echoing only against stated non-outro wording;
//     where the rest of the song states no wording, that comparison
//     is unstated, not a claim that no word echoes earlier wording.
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
export const MAX_OUTRO_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_OUTRO_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_OUTRO_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_OUTRO_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_OUTRO_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_OUTRO_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_OUTRO_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_OUTRO_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_OUTRO_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_OUTRO_NAMES_LISTED = 128;
/** Earlier sections listed as echoed by outro material; count exact. */
export const MAX_OUTRO_ECHOES_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside outro wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_OUTRO_PHRASE_WORDS_READ = 120_000;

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

function squash(text: string): string {
  return text.toLowerCase().replace(/[\s\-'’_]+/g, "");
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
export const normalizeOutroWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function outroLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** True when a label as written classifies as the outro kind. */
export function isOutroLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "outro";
}

/**
 * True when a label as written is an "ending" spelling of the outro
 * kind ("Ending", "Ending 2"), as distinct from "Outro" itself.
 */
export function isEndingLabel(label: string): boolean {
  const classified = classifySectionLabel(label);
  return classified.kind === "outro" && squash(classified.baseLabel) === "ending";
}

/**
 * True when a label as written is a "finale" spelling of the outro
 * kind, as distinct from "Outro" itself.
 */
export function isFinaleLabel(label: string): boolean {
  const classified = classifySectionLabel(label);
  return (
    classified.kind === "outro" &&
    squash(classified.baseLabel) === "finale"
  );
}

/** A stated key as read for an outro section; see parseOutroKey. */
export type ParsedOutroKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section. The same table
 * bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseOutroKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface OutroSectionObject {
  /** Label as written, e.g. "Outro", "Verse 2", "Rain Room". */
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
   * "fade-out", "sample", "spoken", "ad-libs". Read as stated
   * names only; no cue promotes a section to an outro.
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
 * One section of the stated sequence: a label string ("Outro",
 * "Verse:16", "Outro x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never an outro, even standing last.
 */
export type OutroInput = string | number | OutroSectionObject;

export interface OutroOptions {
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
  /** Stated song title, read against the outro wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside outro
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Outro:4, Verse:16, Chorus:8", bracketed
 * labels, arrows). Wording is not carried by this form; use
 * parseOutroDocument for a lyric document.
 */
export function parseOutroText(text: string): OutroSectionObject[] {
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
 * Read sections out of a lyric document: header lines — "[Outro]",
 * "# Verse 1", "**Outro (4 bars)**", a known label with a colon
 * ("Outro:"), or a bare known label in capitals ("OUTRO") — start
 * sections, and the non-blank lines under each are kept as that
 * section's wording. A header may carry a bar count and a repeat
 * the way structure text does. Non-blank text before the first
 * header is one unlabeled opening section; a document with no
 * headers is one unlabeled section. Only sections the writer
 * labeled outro, ending, or finale are outros in the reading; an
 * unlabeled passage is never promoted by standing last.
 */
export function parseOutroDocument(text: string): OutroSectionObject[] {
  const sections: OutroSectionObject[] = [];
  let current: { object: OutroSectionObject; lines: string[] } | null = null;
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

export interface OutroSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Outro 2" → 2), else null. */
  variant: number | null;
  /** True only for the outro kind, however it was stated. */
  isOutro: boolean;
  /** True when the label as written is an "ending" spelling. */
  endingLabel: boolean;
  /** True when the label as written is a "finale" spelling. */
  finaleLabel: boolean;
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
  parsedKey: ParsedOutroKey | null;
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

export interface UnreadOutroInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: OutroSection[];
  unread: UnreadOutroInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

/** Identity key for kind-level sequence work; customs stay distinct. */
function kindKeyOf(section: OutroSection): string {
  return section.kind === "custom" || section.kind === "unlabeled"
    ? `${section.kind}:${section.labelKey}`
    : section.kind;
}

const CHORUS_LIKE: ReadonlySet<SectionKindName> = new Set([
  "chorus",
  "hook",
  "refrain",
]);

function renderGiven(input: OutroInput): string {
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

function normalize(input: readonly OutroInput[] | string): Normalized {
  const given: readonly OutroInput[] =
    typeof input === "string" ? parseOutroText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_OUTRO_SECTIONS;
  const read = truncated ? given.slice(0, MAX_OUTRO_SECTIONS) : given;
  const sections: OutroSection[] = [];
  const unread: UnreadOutroInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_OUTRO_SECTIONS} sections was counted, not read; ` +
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
    let object: OutroSectionObject | null;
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
    let kindSource: OutroSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_OUTRO_SECTIONS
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
    const lines = outroLinesOf(text);
    const allWords = normalizeOutroWords(text);
    const words = allWords.slice(0, MAX_OUTRO_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseOutroKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_OUTRO_CHORDS_PER_SECTION);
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
      MAX_OUTRO_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_OUTRO_CUES_PER_SECTION);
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
      isOutro: kind === "outro",
      endingLabel: isEndingLabel(label),
      finaleLabel: isFinaleLabel(label),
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

function resolveOptions(options: OutroOptions): ResolvedOptions {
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

export interface OutroKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface OutroContext {
  kindUses: OutroKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonOutroCount: number;
  /** Chorus, hook, and refrain sections, counted together. */
  chorusLikeCount: number;
  chorusCount: number;
  verseCount: number;
  bridgeCount: number;
  introCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
}

function buildContext(sections: readonly OutroSection[]): OutroContext {
  const byKind = new Map<SectionKindName, OutroKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as OutroKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonOutroCount: sections.filter((s) => !s.isOutro).length,
    chorusLikeCount: sections.filter((s) => CHORUS_LIKE.has(s.kind)).length,
    chorusCount: countOf("chorus"),
    verseCount: countOf("verse"),
    bridgeCount: countOf("bridge"),
    introCount: countOf("intro"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
  };
}

/* ------------------------------------------------------------------ */
/* Placement                                                           */
/* ------------------------------------------------------------------ */

export type OutroZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function outroZoneOf(positionShare: number): OutroZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface OutroNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface OutroNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the outro. */
  sectionsBetween: number;
}

export interface OutroPlacement {
  /** 0-based order among the outros. */
  outroOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this outro. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: OutroZone | null;
  /** True when this outro is the first written section. */
  opensSong: boolean;
  /** True when this outro is the last written section. */
  closesSong: boolean;
  /** Consecutive outros this one stands in, and its place in them. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections after over all played sections. */
  playedShareAfter: number | null;
  previous: OutroNeighborRef | null;
  next: OutroNeighborRef | null;
  nearestChorusLikeBefore: OutroNearestKindRef | null;
  nearestChorusLikeAfter: OutroNearestKindRef | null;
  nearestVerseBefore: OutroNearestKindRef | null;
  nearestVerseAfter: OutroNearestKindRef | null;
  chorusLikeBefore: number;
  chorusLikeAfter: number;
  versesBefore: number;
  versesAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length after this outro, repeats expanded. Each is
   * null unless every later section states that length; the
   * known part is never presented as the whole.
   */
  playedBarsAfter: number | null;
  playedBeatsAfter: number | null;
  playedSecondsAfter: number | null;
  /**
   * Stated start as a share of the stated song length, where both
   * were stated. startBar counts from bar 1, so its elapsed share
   * is (startBar − 1) over songBars.
   */
  startShareOfSongBars: number | null;
  startShareOfSongBeats: number | null;
  startShareOfSongSeconds: number | null;
}

export interface OutroGap {
  fromOutroOrdinal: number;
  toOutroOrdinal: number;
  /** Written sections standing between the two outros. */
  sectionsBetween: number;
  playedSectionsBetween: number;
  /** Played bars between; null unless every section between states bars. */
  playedBarsBetween: number | null;
}

export interface PlacementReading {
  outros: OutroPlacement[];
  firstOutroSectionIndex: number | null;
  lastOutroSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<OutroZone, number>;
  gaps: OutroGap[];
  /** Adjacent outro pairs with no section between them. */
  consecutivePairs: number;
  /** Outros standing in the closing run of consecutive outros. */
  closingRunLength: number;
  /** Outros standing before at least one later non-outro section. */
  earlierOutroCount: number;
  /** Written outros over written sections. */
  outroShareOfSections: number | null;
  /** Played outro sections over played sections. */
  playedOutroShare: number | null;
}

function neighborRef(
  section: OutroSection | undefined,
): OutroNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly OutroSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: OutroSection) => boolean,
): OutroNearestKindRef | null {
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

function playedLengthAfter(
  sections: readonly OutroSection[],
  at: number,
  pick: (section: OutroSection) => number | null,
): number | null {
  let total = 0;
  for (let i = at + 1; i < sections.length; i++) {
    const value = pick(sections[i]);
    if (value === null) return null;
    total += value * sections[i].repeatCount;
  }
  return round4(total);
}

function distinctKinds(
  sections: readonly OutroSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly OutroSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const outros: OutroPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isOutro) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isOutro) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isOutro) runEnd += 1;
    outros.push({
      outroOrdinal: outros.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : outroZoneOf(positionShare),
      opensSong: at === 0,
      closesSong: at === n - 1,
      runLength: runEnd - runStart + 1,
      positionInRun: at - runStart,
      playedSectionsBefore: playedBefore,
      playedSectionsAfter: playedTotal - playedBefore - section.repeatCount,
      playedShareAfter:
        playedTotal === 0
          ? null
          : round4(
              (playedTotal - playedBefore - section.repeatCount) /
                playedTotal,
            ),
      previous: neighborRef(sections[at - 1]),
      next: neighborRef(sections[at + 1]),
      nearestChorusLikeBefore: nearestKind(sections, at, -1, (s) =>
        CHORUS_LIKE.has(s.kind),
      ),
      nearestChorusLikeAfter: nearestKind(sections, at, 1, (s) =>
        CHORUS_LIKE.has(s.kind),
      ),
      nearestVerseBefore: nearestKind(
        sections, at, -1, (s) => s.kind === "verse",
      ),
      nearestVerseAfter: nearestKind(
        sections, at, 1, (s) => s.kind === "verse",
      ),
      chorusLikeBefore: before.filter((s) => CHORUS_LIKE.has(s.kind)).length,
      chorusLikeAfter: after.filter((s) => CHORUS_LIKE.has(s.kind)).length,
      versesBefore: before.filter((s) => s.kind === "verse").length,
      versesAfter: after.filter((s) => s.kind === "verse").length,
      kindsBefore: distinctKinds(before),
      kindsAfter: distinctKinds(after),
      playedBarsAfter: playedLengthAfter(sections, at, (s) => s.bars),
      playedBeatsAfter: playedLengthAfter(sections, at, (s) => s.beats),
      playedSecondsAfter: playedLengthAfter(
        sections, at, (s) => s.durationSeconds,
      ),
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
  const outroAts = sections
    .map((section, at) => (section.isOutro ? at : -1))
    .filter((at) => at >= 0);
  const gaps: OutroGap[] = [];
  for (let i = 1; i < outroAts.length; i++) {
    const between = sections.slice(outroAts[i - 1] + 1, outroAts[i]);
    gaps.push({
      fromOutroOrdinal: i - 1,
      toOutroOrdinal: i,
      sectionsBetween: between.length,
      playedSectionsBetween: between.reduce(
        (sum, s) => sum + s.repeatCount, 0,
      ),
      playedBarsBetween: between.every((s) => s.bars !== null)
        ? round4(
            between.reduce(
              (sum, s) => sum + (s.bars as number) * s.repeatCount, 0,
            ),
          )
        : null,
    });
  }
  const zoneCounts: Record<OutroZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const outro of outros) {
    if (outro.zone !== null) zoneCounts[outro.zone] += 1;
  }
  let closingRunLength = 0;
  while (
    closingRunLength < n &&
    sections[n - 1 - closingRunLength].isOutro
  ) {
    closingRunLength += 1;
  }
  const playedOutros = sections
    .filter((s) => s.isOutro)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  return {
    outros,
    firstOutroSectionIndex: outros[0]?.sectionIndex ?? null,
    lastOutroSectionIndex: outros[outros.length - 1]?.sectionIndex ?? null,
    firstPositionShare: outros[0]?.positionShare ?? null,
    lastPositionShare: outros[outros.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    closingRunLength,
    earlierOutroCount: (() => {
      let seenLaterNonOutro = false;
      let count = 0;
      for (let at = sections.length - 1; at >= 0; at--) {
        if (sections[at].isOutro) {
          if (seenLaterNonOutro) count += 1;
        } else {
          seenLaterNonOutro = true;
        }
      }
      return count;
    })(),
    outroShareOfSections: ratio(outros.length, n),
    playedOutroShare: ratio(playedOutros, playedTotal),
  };
}

/* ------------------------------------------------------------------ */
/* Exit: what stands after the song's landmarks (the tail)             */
/* ------------------------------------------------------------------ */

export type OutroMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

export interface TailMeasure {
  unit: OutroMeasureUnit;
  /** Written sections after the landmark. */
  sectionsAfter: number;
  /** Of those, sections stating this measure. */
  statedSections: number;
  /** Every section after states it, so the value is whole. */
  complete: boolean;
  /** Played sum over sections stating it — the known part. */
  knownValue: number;
  /** Whole played tail; null unless complete. */
  value: number | null;
}

export interface ExitLandmark {
  /** The landmark section, or null when the sequence states none. */
  section: OutroNeighborRef | null;
  /** Written / played sections after it; null with no landmark. */
  sectionsAfter: number | null;
  playedSectionsAfter: number | null;
  /** Of the sections after, how many are outros. */
  outrosAfter: number | null;
  tail: Record<OutroMeasureUnit, TailMeasure> | null;
  /**
   * Seconds after the landmark where every later section has a
   * route to seconds: a stated duration as stated, else stated
   * beats (or bars at a stated beats-per-bar) at the section's
   * stated tempo or the stated option tempo, repeats expanded.
   * Null where any later section has no route; never estimated.
   */
  secondsAfter: number | null;
  secondsSource:
    | "stated"
    | "derived"
    | "stated-and-derived"
    | "none-after"
    | null;
}

export interface ExitReading {
  /** Last section that is not an outro. */
  lastNonOutro: ExitLandmark;
  /** Last verse section. */
  lastVerse: ExitLandmark;
  /** Last chorus, hook, or refrain section. */
  lastChorusLike: ExitLandmark;
  /** Last section stating wording, outro or not. */
  lastWording: ExitLandmark;
  /** Last non-outro section stating wording. */
  lastNonOutroWording: ExitLandmark;
  /** Last bridge section. */
  lastBridge: ExitLandmark;
}

const MEASURE_PICK: Readonly<
  Record<OutroMeasureUnit, (section: OutroSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly OutroMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

/**
 * Seconds for one played section where a route exists, with how
 * they were read; null where no route was stated.
 */
function sectionSeconds(
  section: OutroSection,
  resolved: ResolvedOptions,
): { seconds: number; source: "stated" | "derived" } | null {
  if (section.durationSeconds !== null) {
    return { seconds: section.durationSeconds, source: "stated" };
  }
  const bpm = section.bpm ?? resolved.bpm;
  if (bpm === null) return null;
  if (section.beats !== null) {
    return { seconds: (section.beats * 60) / bpm, source: "derived" };
  }
  if (section.bars !== null && resolved.beatsPerBar !== null) {
    return {
      seconds: (section.bars * resolved.beatsPerBar * 60) / bpm,
      source: "derived",
    };
  }
  return null;
}

function buildLandmark(
  sections: readonly OutroSection[],
  at: number,
  resolved: ResolvedOptions,
): ExitLandmark {
  if (at < 0) {
    return {
      section: null,
      sectionsAfter: null,
      playedSectionsAfter: null,
      outrosAfter: null,
      tail: null,
      secondsAfter: null,
      secondsSource: null,
    };
  }
  const after = sections.slice(at + 1);
  const tail = {} as Record<OutroMeasureUnit, TailMeasure>;
  for (const unit of MEASURE_UNITS) {
    const pick = MEASURE_PICK[unit];
    const stated = after.filter((s) => pick(s) !== null);
    const knownValue = round4(
      stated.reduce((sum, s) => sum + (pick(s) as number) * s.repeatCount, 0),
    );
    const complete = stated.length === after.length;
    tail[unit] = {
      unit,
      sectionsAfter: after.length,
      statedSections: stated.length,
      complete,
      knownValue,
      value: complete ? knownValue : null,
    };
  }
  let secondsAfter: number | null = 0;
  let sawStated = false;
  let sawDerived = false;
  for (const section of after) {
    const read = sectionSeconds(section, resolved);
    if (read === null) {
      secondsAfter = null;
      break;
    }
    if (read.source === "stated") sawStated = true;
    else sawDerived = true;
    secondsAfter = (secondsAfter as number) +
      read.seconds * section.repeatCount;
  }
  return {
    section: neighborRef(sections[at]),
    sectionsAfter: after.length,
    playedSectionsAfter: after.reduce((sum, s) => sum + s.repeatCount, 0),
    outrosAfter: after.filter((s) => s.isOutro).length,
    tail,
    secondsAfter: secondsAfter === null ? null : round4(secondsAfter),
    secondsSource:
      secondsAfter === null
        ? null
        : after.length === 0
          ? "none-after"
          : sawStated && sawDerived
            ? "stated-and-derived"
            : sawStated
              ? "stated"
              : "derived",
  };
}

function buildExit(
  sections: readonly OutroSection[],
  resolved: ResolvedOptions,
): ExitReading {
  const lastAt = (matches: (s: OutroSection) => boolean) => {
    for (let at = sections.length - 1; at >= 0; at--) {
      if (matches(sections[at])) return at;
    }
    return -1;
  };
  return {
    lastNonOutro: buildLandmark(
      sections, lastAt((s) => !s.isOutro), resolved,
    ),
    lastVerse: buildLandmark(
      sections, lastAt((s) => s.kind === "verse"), resolved,
    ),
    lastChorusLike: buildLandmark(
      sections, lastAt((s) => CHORUS_LIKE.has(s.kind)), resolved,
    ),
    lastWording: buildLandmark(
      sections, lastAt((s) => s.words.length > 0), resolved,
    ),
    lastNonOutroWording: buildLandmark(
      sections,
      lastAt((s) => !s.isOutro && s.words.length > 0),
      resolved,
    ),
    lastBridge: buildLandmark(
      sections, lastAt((s) => s.kind === "bridge"), resolved,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Length                                                              */
/* ------------------------------------------------------------------ */

export interface OutroMeasure {
  unit: OutroMeasureUnit;
  /** Sections / outros stating this measure. */
  statedSections: number;
  statedOutros: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Sum over sections stating it — the known part, labeled as such. */
  knownTotal: number;
  knownOutroTotal: number;
  /** Known sums with stated repeats expanded. */
  playedKnownTotal: number;
  playedKnownOutroTotal: number;
  /** Whole-song total; null unless every section states the measure. */
  total: number | null;
  /** Outro total; null unless every outro states the measure. */
  outroTotal: number | null;
  playedOutroTotal: number | null;
  /** Known outro sum over the known total, where both exist. */
  outroShareOfKnown: number | null;
  /** Outro total over song total, where both are whole. */
  outroShareOfTotal: number | null;
  meanSection: number | null;
  meanOutro: number | null;
  meanNonOutro: number | null;
  medianSection: number | null;
  medianOutro: number | null;
  minOutro: number | null;
  maxOutro: number | null;
  /** Mean outro over mean section / verse / chorus-like / intro. */
  outroVsMeanSection: number | null;
  outroVsMeanVerse: number | null;
  outroVsMeanChorusLike: number | null;
  outroVsMeanIntro: number | null;
  /** Last outro's stated value, else null. */
  lastOutroValue: number | null;
  /** Stated outro values in sequence order. */
  outroValues: number[];
}

export interface OutroSeconds {
  outroOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface OutroBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<OutroMeasureUnit, OutroMeasure>;
  /**
   * Outro seconds where they can be read: a stated duration as
   * stated, else stated beats (or bars at a stated beats-per-bar)
   * at the section's stated tempo or the stated option tempo.
   * Outros with no route to seconds are absent, not estimated.
   */
  outroSeconds: OutroSeconds[];
  /** Stated outro bar lengths and how many outros state each. */
  barLengthUses: OutroBarLengthUse[];
  /** Outros stating 1, 2, 4, or 8 bars, counted as stated. */
  oneBarCount: number;
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  /** Closing run's played bars; null unless every run outro states bars. */
  closingRunPlayedBars: number | null;
  /** Known closing-run played bars, labeled as the known part. */
  closingRunKnownPlayedBars: number;
}

function buildMeasure(
  sections: readonly OutroSection[],
  unit: OutroMeasureUnit,
): OutroMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const outros = sections.filter((s) => s.isOutro);
  const statedOutros = outros.filter((s) => pick(s) !== null);
  const statedNonOutros = stated.filter((s) => !s.isOutro);
  const sum = (list: readonly OutroSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const knownTotal = sum(stated, false);
  const knownOutroTotal = sum(statedOutros, false);
  const complete = sections.length > 0 && stated.length === sections.length;
  const outroComplete =
    outros.length > 0 && statedOutros.length === outros.length;
  const values = (list: readonly OutroSection[]) =>
    list.map((s) => pick(s) as number);
  const meanOf = (list: readonly OutroSection[]) =>
    list.length === 0 ? null : meanRaw(values(list));
  const meanOutroRaw = meanOf(statedOutros);
  const vsMean = (list: readonly OutroSection[]) => {
    const other = meanOf(list);
    return meanOutroRaw === null || other === null || other === 0
      ? null
      : round4(meanOutroRaw / other);
  };
  const outroValues = values(statedOutros);
  return {
    unit,
    statedSections: stated.length,
    statedOutros: statedOutros.length,
    complete,
    knownTotal,
    knownOutroTotal,
    playedKnownTotal: sum(stated, true),
    playedKnownOutroTotal: sum(statedOutros, true),
    total: complete ? knownTotal : null,
    outroTotal: outroComplete ? knownOutroTotal : null,
    playedOutroTotal: outroComplete ? sum(statedOutros, true) : null,
    outroShareOfKnown: ratio(knownOutroTotal, knownTotal),
    outroShareOfTotal:
      complete && outroComplete ? ratio(knownOutroTotal, knownTotal) : null,
    meanSection: mean(values(stated)),
    meanOutro: mean(outroValues),
    meanNonOutro: mean(values(statedNonOutros)),
    medianSection: median(values(stated)),
    medianOutro: median(outroValues),
    minOutro: outroValues.length === 0 ? null : Math.min(...outroValues),
    maxOutro: outroValues.length === 0 ? null : Math.max(...outroValues),
    outroVsMeanSection: vsMean(stated),
    outroVsMeanVerse: vsMean(stated.filter((s) => s.kind === "verse")),
    outroVsMeanChorusLike: vsMean(
      stated.filter((s) => CHORUS_LIKE.has(s.kind)),
    ),
    outroVsMeanIntro: vsMean(stated.filter((s) => s.kind === "intro")),
    lastOutroValue:
      outros.length === 0 ? null : pick(outros[outros.length - 1]),
    outroValues,
  };
}

function buildLength(
  sections: readonly OutroSection[],
  placement: PlacementReading,
  resolved: ResolvedOptions,
): LengthReading {
  const measures = {} as Record<OutroMeasureUnit, OutroMeasure>;
  for (const unit of MEASURE_UNITS) {
    measures[unit] = buildMeasure(sections, unit);
  }
  const outroSeconds: OutroSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isOutro) continue;
    const at = ordinal;
    ordinal += 1;
    if (section.durationSeconds !== null) {
      outroSeconds.push({
        outroOrdinal: at,
        sectionIndex: section.index,
        seconds: round4(section.durationSeconds),
        source: "stated",
      });
      continue;
    }
    const bpm = section.bpm ?? resolved.bpm;
    if (bpm === null) continue;
    if (section.beats !== null) {
      outroSeconds.push({
        outroOrdinal: at,
        sectionIndex: section.index,
        seconds: round4((section.beats * 60) / bpm),
        source: "beats-at-stated-tempo",
      });
    } else if (section.bars !== null && resolved.beatsPerBar !== null) {
      outroSeconds.push({
        outroOrdinal: at,
        sectionIndex: section.index,
        seconds: round4((section.bars * resolved.beatsPerBar * 60) / bpm),
        source: "bars-at-stated-tempo",
      });
    }
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isOutro && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const run = sections.slice(sections.length - placement.closingRunLength);
  const runKnown = round4(
    run
      .filter((s) => s.bars !== null)
      .reduce((sum, s) => sum + (s.bars as number) * s.repeatCount, 0),
  );
  return {
    measures,
    outroSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    oneBarCount: barUses.get(1) ?? 0,
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    closingRunPlayedBars:
      run.length > 0 && run.every((s) => s.bars !== null) ? runKnown : null,
    closingRunKnownPlayedBars: runKnown,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface OutroWordUse {
  word: string;
  /** Times the word stands in outro wording. */
  count: number;
}

export interface OutroPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface OutroWordingDetail {
  outroOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Normalized words read (capped) and lines as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  longestLineWords: number | null;
  shortestLineWords: number | null;
  distinctWords: number;
  /** Distinct words of this outro also stated in non-outro wording. */
  echoedDistinctWords: number | null;
  /** Distinct words of this outro stated nowhere else. */
  outroOnlyDistinctWords: number | null;
  openingLine: string | null;
  closingLine: string | null;
  /** Words shared with the next section's opening / closing. */
  commonOpeningWithNext: number | null;
  commonClosingWithPrevious: number | null;
  /** Earlier non-outro sections carrying this exact / normalized text. */
  exactEchoCount: number;
  normalizedEchoCount: number;
}

export interface OutroTitleReading {
  /** Title as stated, or null when no title option was given. */
  title: string | null;
  titleWords: string[];
  distinctTitleWords: number;
  /** Distinct title words standing in outro wording. */
  titleWordsInOutros: number | null;
  titleWordShareInOutros: number | null;
  /** Title words in the last outro's wording. */
  titleWordsInLastOutro: number | null;
  /** True when the whole normalized title stands in one outro. */
  titlePhraseInOutro: boolean | null;
  titlePhraseInLastOutro: boolean | null;
}

export interface WordingReading {
  /** Outros stating any wording / stating none. */
  outrosWithWording: number;
  outrosWithoutStatedWording: number;
  /** True when the last wording section is an outro. */
  lastWordingIsOutro: boolean | null;
  totalOutroWords: number;
  distinctOutroWords: number;
  /**
   * Distinct outro words also stated in non-outro wording
   * (echoed) and stated nowhere else (outro-only). Null where
   * the rest of the song states no wording: unstated, not zero.
   */
  echoedWordCount: number | null;
  outroOnlyWordCount: number | null;
  /** Echoed distinct words over distinct outro words. */
  echoedWordShare: number | null;
  /** Outro word tokens whose word is echoed, over outro tokens. */
  echoedTokenShare: number | null;
  /** Outro-only words, most frequent first, capped; count exact. */
  outroOnlyWords: OutroWordUse[];
  /** Echoed words, most frequent first, capped; count exact. */
  echoedWords: OutroWordUse[];
  /** Words repeated inside outro wording. */
  repeatedWordCount: number;
  repeatedWords: OutroWordUse[];
  searchedPhraseLengths: number[];
  repeatedPhraseCount: number;
  repeatedPhrases: OutroPhraseUse[];
  phraseCountingTruncated: boolean;
  perOutro: OutroWordingDetail[];
  title: OutroTitleReading;
}

function wordCounts(words: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

function sortedWordUses(
  counts: ReadonlyMap<string, number>,
  keep: (word: string, count: number) => boolean,
): OutroWordUse[] {
  return [...counts.entries()]
    .filter(([word, count]) => keep(word, count))
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

function containsPhrase(
  words: readonly string[],
  phrase: readonly string[],
): boolean {
  if (phrase.length === 0 || phrase.length > words.length) return false;
  for (let i = 0; i + phrase.length <= words.length; i++) {
    if (phrase.every((word, j) => words[i + j] === word)) return true;
  }
  return false;
}

function buildWording(
  sections: readonly OutroSection[],
  requestedLengths: readonly number[],
  resolved: ResolvedOptions,
): WordingReading {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  const nonOutros = sections.filter((s) => !s.isOutro);
  const outroWords = outros.flatMap((s) => s.words);
  const outroCounts = wordCounts(outroWords);
  const restWords = new Set(nonOutros.flatMap((s) => s.words));
  const comparisonStated = restWords.size > 0;
  const echoed = comparisonStated
    ? [...outroCounts.keys()].filter((word) => restWords.has(word))
    : null;
  const outroOnly = comparisonStated
    ? [...outroCounts.keys()].filter((word) => !restWords.has(word))
    : null;
  const echoedTokens =
    echoed === null
      ? null
      : outroWords.filter((word) => restWords.has(word)).length;

  const searchedPhraseLengths = [
    ...new Set(
      requestedLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const phraseCounts = new Map<string, OutroPhraseUse>();
  let phrasePositions = 0;
  let phraseCountingTruncated = false;
  for (const section of outros) {
    for (const length of searchedPhraseLengths) {
      for (let i = 0; i + length <= section.words.length; i++) {
        if (phrasePositions >= MAX_OUTRO_PHRASE_WORDS_READ) {
          phraseCountingTruncated = true;
          break;
        }
        phrasePositions += 1;
        const phrase = section.words.slice(i, i + length).join(" ");
        const use = phraseCounts.get(phrase);
        if (use) use.count += 1;
        else phraseCounts.set(phrase, { phrase, words: length, count: 1 });
      }
      if (phraseCountingTruncated) break;
    }
    if (phraseCountingTruncated) break;
  }
  const repeatedPhrases = [...phraseCounts.values()]
    .filter((use) => use.count > 1)
    .sort(
      (a, b) =>
        b.count - a.count || b.words - a.words ||
        a.phrase.localeCompare(b.phrase),
    );

  const exactKey = (s: OutroSection) => s.lines.join("\n");
  const normalizedKey = (s: OutroSection) => s.words.join(" ");
  const perOutro: OutroWordingDetail[] = outros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const next = sections[at + 1];
    const previous = sections[at - 1];
    const lineWordCounts = section.lines.map(
      (line) => normalizeOutroWords(line).length,
    );
    const distinct = new Set(section.words);
    const earlierNonOutros = sections
      .slice(0, at)
      .filter((s) => !s.isOutro && s.words.length > 0);
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
      label: section.label,
      words: section.words.length,
      lines: section.lines.length,
      wordsPerLine: ratio(section.words.length, section.lines.length),
      longestLineWords:
        lineWordCounts.length === 0 ? null : Math.max(...lineWordCounts),
      shortestLineWords:
        lineWordCounts.length === 0 ? null : Math.min(...lineWordCounts),
      distinctWords: distinct.size,
      echoedDistinctWords: comparisonStated
        ? [...distinct].filter((word) => restWords.has(word)).length
        : null,
      outroOnlyDistinctWords: comparisonStated
        ? [...distinct].filter((word) => !restWords.has(word)).length
        : null,
      openingLine: section.lines[0] ?? null,
      closingLine: section.lines[section.lines.length - 1] ?? null,
      commonOpeningWithNext:
        next === undefined || section.words.length === 0 ||
        next.words.length === 0
          ? null
          : commonOpeningWords(section.words, next.words),
      commonClosingWithPrevious:
        previous === undefined || section.words.length === 0 ||
        previous.words.length === 0
          ? null
          : commonClosingWords(previous.words, section.words),
      exactEchoCount:
        section.words.length === 0
          ? 0
          : earlierNonOutros.filter((s) => exactKey(s) === exactKey(section))
              .length,
      normalizedEchoCount:
        section.words.length === 0
          ? 0
          : earlierNonOutros.filter(
              (s) => normalizedKey(s) === normalizedKey(section),
            ).length,
    };
  });

  const titleWords =
    resolved.title === null ? [] : normalizeOutroWords(resolved.title);
  const distinctTitle = [...new Set(titleWords)];
  const outroWordSet = new Set(outroWords);
  const lastOutroWords = new Set(outros[outros.length - 1]?.words ?? []);
  const title: OutroTitleReading = {
    title: resolved.title,
    titleWords,
    distinctTitleWords: distinctTitle.length,
    titleWordsInOutros:
      resolved.title === null
        ? null
        : distinctTitle.filter((word) => outroWordSet.has(word)).length,
    titleWordShareInOutros:
      resolved.title === null
        ? null
        : ratio(
            distinctTitle.filter((word) => outroWordSet.has(word)).length,
            distinctTitle.length,
          ),
    titleWordsInLastOutro:
      resolved.title === null
        ? null
        : distinctTitle.filter((word) => lastOutroWords.has(word)).length,
    titlePhraseInOutro:
      resolved.title === null
        ? null
        : outros.some((s) => containsPhrase(s.words, titleWords)),
    titlePhraseInLastOutro:
      resolved.title === null
        ? null
        : outros.length === 0
          ? false
          : containsPhrase(outros[outros.length - 1].words, titleWords),
  };

  let lastWordingAt = -1;
  sections.forEach((s, at) => {
    if (s.words.length > 0) lastWordingAt = at;
  });
  const repeatedWords = sortedWordUses(outroCounts, (_w, c) => c > 1);
  return {
    outrosWithWording: outros.filter((s) => s.words.length > 0).length,
    outrosWithoutStatedWording: outros.filter((s) => s.words.length === 0)
      .length,
    lastWordingIsOutro:
      lastWordingAt < 0 ? null : sections[lastWordingAt].isOutro,
    totalOutroWords: outroWords.length,
    distinctOutroWords: outroCounts.size,
    echoedWordCount: echoed === null ? null : echoed.length,
    outroOnlyWordCount: outroOnly === null ? null : outroOnly.length,
    echoedWordShare:
      echoed === null ? null : ratio(echoed.length, outroCounts.size),
    echoedTokenShare:
      echoedTokens === null
        ? null
        : ratio(echoedTokens, outroWords.length),
    outroOnlyWords:
      outroOnly === null
        ? []
        : sortedWordUses(outroCounts, (word) => !restWords.has(word)).slice(
            0, MAX_OUTRO_WORDS_LISTED,
          ),
    echoedWords:
      echoed === null
        ? []
        : sortedWordUses(outroCounts, (word) => restWords.has(word)).slice(
            0, MAX_OUTRO_WORDS_LISTED,
          ),
    repeatedWordCount: repeatedWords.length,
    repeatedWords: repeatedWords.slice(0, MAX_OUTRO_WORDS_LISTED),
    searchedPhraseLengths,
    repeatedPhraseCount: repeatedPhrases.length,
    repeatedPhrases: repeatedPhrases.slice(0, MAX_OUTRO_PHRASES_LISTED),
    phraseCountingTruncated,
    perOutro,
    title,
  };
}

/* ------------------------------------------------------------------ */
/* Harmony                                                             */
/* ------------------------------------------------------------------ */

export interface OutroKeyDetail {
  outroOrdinal: number;
  sectionIndex: number;
  /** Key text as written, else null. */
  stated: string | null;
  parsed: ParsedOutroKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Semitones up from the previous tonic / to the next, 0–11. */
  tonicShiftFromPrevious: number | null;
  tonicShiftToNext: number | null;
}

export interface OutroKeyUse {
  key: string;
  statedForms: string[];
  count: number;
  outroCount: number;
}

export interface OutroChordUse {
  /** Chord identity; enharmonic spellings share one. */
  identity: string;
  /** Symbols as written for this identity, first-appearance order. */
  symbols: string[];
  /** Stated occurrences in outro sections. */
  outroCount: number;
  /** Stated occurrences in non-outro sections. */
  restCount: number;
}

export interface OutroChordDetail {
  outroOrdinal: number;
  sectionIndex: number;
  chords: string[];
  distinctChords: number;
  /** Symbols whose identity is also stated in non-outro sections. */
  sharedSymbols: string[];
  /** Symbols whose identity is stated in outro sections only. */
  outroOnlySymbols: string[];
  openingChord: string | null;
  closingChord: string | null;
  /** Closing chord identity against the next section's opening. */
  closingMatchesNextOpening: boolean | null;
  openingMatchesPreviousClosing: boolean | null;
  /**
   * Earlier non-outro sections whose stated chord sequence closes
   * with this outro's whole sequence, and whose sequence equals
   * it exactly. Null where this outro states no chords.
   */
  sequenceSuffixOfEarlierCount: number | null;
  sequenceEqualsEarlierCount: number | null;
}

export interface HarmonyReading {
  perOutroKey: OutroKeyDetail[];
  distinctKeys: OutroKeyUse[];
  outrosStatingKey: number;
  /** Outros whose parsed key matches the previous section's as written. */
  outrosSameKeyAsPrevious: number;
  outrosDifferentTonicFromPrevious: number;
  perOutroChords: OutroChordDetail[];
  chordUses: OutroChordUse[];
  distinctOutroChords: number;
  /** Distinct outro chord identities also stated elsewhere, as stated. */
  sharedChordCount: number;
  outroOnlyChordCount: number;
  outrosStatingChords: number;
}

function tonicShift(
  from: ParsedOutroKey | null,
  to: ParsedOutroKey | null,
): number | null {
  if (from === null || to === null) return null;
  return intervalSemitones(from.tonicPitchClass, to.tonicPitchClass);
}

function buildHarmony(sections: readonly OutroSection[]): HarmonyReading {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  const perOutroKey: OutroKeyDetail[] = outros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
      stated: section.key,
      parsed: section.parsedKey,
      relationToPrevious: keyRelationOf(
        previous?.parsedKey ?? null, section.parsedKey,
      ),
      relationToNext: keyRelationOf(
        section.parsedKey, next?.parsedKey ?? null,
      ),
      tonicShiftFromPrevious: tonicShift(
        previous?.parsedKey ?? null, section.parsedKey,
      ),
      tonicShiftToNext: tonicShift(
        section.parsedKey, next?.parsedKey ?? null,
      ),
    };
  });
  const keyUses = new Map<string, OutroKeyUse>();
  for (const section of sections) {
    if (section.parsedKey === null) continue;
    let use = keyUses.get(section.parsedKey.key);
    if (use === undefined) {
      use = {
        key: section.parsedKey.key,
        statedForms: [],
        count: 0,
        outroCount: 0,
      };
      keyUses.set(section.parsedKey.key, use);
    }
    use.count += 1;
    if (section.isOutro) use.outroCount += 1;
    if (section.key !== null && !use.statedForms.includes(section.key)) {
      use.statedForms.push(section.key);
    }
  }

  const chordUses = new Map<string, OutroChordUse>();
  for (const section of sections) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      let use = chordUses.get(identity);
      if (use === undefined) {
        use = { identity, symbols: [], outroCount: 0, restCount: 0 };
        chordUses.set(identity, use);
      }
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      if (section.isOutro) use.outroCount += 1;
      else use.restCount += 1;
    });
  }
  const outroChordUses = [...chordUses.values()].filter(
    (use) => use.outroCount > 0,
  );
  const perOutroChords: OutroChordDetail[] = outros.map(
    (section, ordinal) => {
      const at = atOf.get(section) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      const sharedSymbols: string[] = [];
      const outroOnlySymbols: string[] = [];
      const seen = new Set<string>();
      section.chords.forEach((symbol, i) => {
        const identity = section.chordIdentities[i];
        if (seen.has(identity)) return;
        seen.add(identity);
        const use = chordUses.get(identity) as OutroChordUse;
        if (use.restCount > 0) sharedSymbols.push(symbol);
        else outroOnlySymbols.push(symbol);
      });
      const earlier = sections
        .slice(0, at)
        .filter((s) => !s.isOutro && s.chords.length > 0);
      const sequence = section.chordIdentities;
      return {
        outroOrdinal: ordinal,
        sectionIndex: section.index,
        chords: [...section.chords],
        distinctChords: seen.size,
        sharedSymbols,
        outroOnlySymbols,
        openingChord: section.chords[0] ?? null,
        closingChord: section.chords[section.chords.length - 1] ?? null,
        closingMatchesNextOpening:
          section.chords.length === 0 || next === undefined ||
          next.chords.length === 0
            ? null
            : sequence[sequence.length - 1] === next.chordIdentities[0],
        openingMatchesPreviousClosing:
          section.chords.length === 0 || previous === undefined ||
          previous.chords.length === 0
            ? null
            : sequence[0] ===
              previous.chordIdentities[previous.chords.length - 1],
        sequenceSuffixOfEarlierCount:
          sequence.length === 0
            ? null
            : earlier.filter(
                (s) =>
                  s.chordIdentities.length >= sequence.length &&
                  sequence.every(
                    (identity, i) =>
                      s.chordIdentities[
                        s.chordIdentities.length - sequence.length + i
                      ] === identity,
                  ),
              ).length,
        sequenceEqualsEarlierCount:
          sequence.length === 0
            ? null
            : earlier.filter(
                (s) =>
                  s.chordIdentities.length === sequence.length &&
                  sequence.every(
                    (identity, i) => s.chordIdentities[i] === identity,
                  ),
              ).length,
      };
    },
  );
  return {
    perOutroKey,
    distinctKeys: [...keyUses.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    ),
    outrosStatingKey: outros.filter((s) => s.key !== null).length,
    outrosSameKeyAsPrevious: perOutroKey.filter(
      (detail) => detail.relationToPrevious === "same-as-written",
    ).length,
    outrosDifferentTonicFromPrevious: perOutroKey.filter(
      (detail) => detail.relationToPrevious === "different-tonic",
    ).length,
    perOutroChords,
    chordUses: [...chordUses.values()]
      .sort(
        (a, b) =>
          b.outroCount + b.restCount - (a.outroCount + a.restCount) ||
          a.identity.localeCompare(b.identity),
      )
      .slice(0, MAX_OUTRO_CHORDS_LISTED),
    distinctOutroChords: outroChordUses.length,
    sharedChordCount: outroChordUses.filter((use) => use.restCount > 0)
      .length,
    outroOnlyChordCount: outroChordUses.filter((use) => use.restCount === 0)
      .length,
    outrosStatingChords: outros.filter((s) => s.chords.length > 0).length,
  };
}

/* ------------------------------------------------------------------ */
/* Contrast: intensity, tempo, layers, voice, role, instruments, cues  */
/* ------------------------------------------------------------------ */

export type ContrastDirection = "rising" | "falling" | "same" | "unstated";

function directionOf(delta: number | null): ContrastDirection {
  if (delta === null) return "unstated";
  if (delta > 0) return "rising";
  if (delta < 0) return "falling";
  return "same";
}

export interface NumericContrastDetail {
  outroOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** Next section's value minus this outro's, where both stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This outro's value minus the previous section's. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
}

export interface NumericContrast {
  statedOutros: number;
  statedNonOutros: number;
  outroMean: number | null;
  nonOutroMean: number | null;
  /** Outro mean minus non-outro mean, where both exist. */
  difference: number | null;
  /** Outro mean over non-outro mean, where both exist. */
  ratio: number | null;
  outroMin: number | null;
  outroMax: number | null;
  perOutro: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly OutroSection[],
  pick: (section: OutroSection) => number | null,
): NumericContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  const outroValues = outros
    .map(pick)
    .filter((v): v is number => v !== null);
  const nonOutroValues = sections
    .filter((s) => !s.isOutro)
    .map(pick)
    .filter((v): v is number => v !== null);
  const outroMeanRaw = meanRaw(outroValues);
  const nonOutroMeanRaw = meanRaw(nonOutroValues);
  return {
    statedOutros: outroValues.length,
    statedNonOutros: nonOutroValues.length,
    outroMean: mean(outroValues),
    nonOutroMean: mean(nonOutroValues),
    difference:
      outroMeanRaw === null || nonOutroMeanRaw === null
        ? null
        : round4(outroMeanRaw - nonOutroMeanRaw),
    ratio:
      outroMeanRaw === null || nonOutroMeanRaw === null ||
      nonOutroMeanRaw === 0
        ? null
        : round4(outroMeanRaw / nonOutroMeanRaw),
    outroMin: outroValues.length === 0 ? null : Math.min(...outroValues),
    outroMax: outroValues.length === 0 ? null : Math.max(...outroValues),
    perOutro: outros.map((section, ordinal) => {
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
        outroOrdinal: ordinal,
        sectionIndex: section.index,
        value,
        deltaToNext,
        directionToNext: directionOf(deltaToNext),
        deltaFromPrevious,
        directionFromPrevious: directionOf(deltaFromPrevious),
      };
    }),
  };
}

export type AttributionRelation = "same" | "different" | "unstated";

export interface AttributionDetail {
  outroOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToNext: AttributionRelation;
  /** True when no non-outro section states this value. */
  outroOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedOutros: number;
  distinctOutroValues: string[];
  outrosWithOutroOnlyValue: number;
  perOutro: AttributionDetail[];
}

function buildAttribution(
  sections: readonly OutroSection[],
  pick: (section: OutroSection) => string | null,
  pickKey: (section: OutroSection) => string | null,
): AttributionContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  const restKeys = new Set(
    sections
      .filter((s) => !s.isOutro)
      .map(pickKey)
      .filter((key): key is string => key !== null),
  );
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  const perOutro = outros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const key = pickKey(section);
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
      value: pick(section),
      relationToPrevious: relation(
        sections[at - 1] === undefined ? null : pickKey(sections[at - 1]),
        key,
      ),
      relationToNext: relation(
        key,
        sections[at + 1] === undefined ? null : pickKey(sections[at + 1]),
      ),
      outroOnlyValue: key === null ? null : !restKeys.has(key),
    };
  });
  const distinctOutroValues: string[] = [];
  for (const section of outros) {
    const value = pick(section);
    if (value !== null && !distinctOutroValues.includes(value)) {
      distinctOutroValues.push(value);
    }
  }
  return {
    statedOutros: outros.filter((s) => pick(s) !== null).length,
    distinctOutroValues,
    outrosWithOutroOnlyValue: perOutro.filter(
      (detail) => detail.outroOnlyValue === true,
    ).length,
    perOutro,
  };
}

export interface OutroNameUse {
  name: string;
  /** Sections stating this name, split by outro / rest. */
  outroCount: number;
  restCount: number;
}

export interface OutroNameDetail {
  outroOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names also stated in non-outro sections / stated nowhere else. */
  sharedNames: string[];
  outroOnlyNames: string[];
  /** Names this outro states that the previous section does not. */
  enteringAtOutro: string[] | null;
  /** Names the previous section states that this outro does not. */
  leavingBeforeOutro: string[] | null;
}

export interface NameContrast {
  statedOutros: number;
  distinctOutroNames: number;
  /** Distinct outro names also stated elsewhere / nowhere else, as stated. */
  sharedNameCount: number;
  outroOnlyNameCount: number;
  uses: OutroNameUse[];
  perOutro: OutroNameDetail[];
}

function buildNameContrast(
  sections: readonly OutroSection[],
  pickNames: (section: OutroSection) => string[],
  pickKeys: (section: OutroSection) => string[],
): NameContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  const uses = new Map<string, OutroNameUse>();
  for (const section of sections) {
    pickNames(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      let use = uses.get(key);
      if (use === undefined) {
        use = { name, outroCount: 0, restCount: 0 };
        uses.set(key, use);
      }
      if (section.isOutro) use.outroCount += 1;
      else use.restCount += 1;
    });
  }
  const outroUses = [...uses.values()].filter((use) => use.outroCount > 0);
  const perOutro = outros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const previous = sections[at - 1];
    const names = pickNames(section);
    const keys = pickKeys(section);
    const sharedNames: string[] = [];
    const outroOnlyNames: string[] = [];
    names.forEach((name, i) => {
      const use = uses.get(keys[i]) as OutroNameUse;
      if (use.restCount > 0) sharedNames.push(name);
      else outroOnlyNames.push(name);
    });
    const previousNames =
      previous === undefined ? null : pickNames(previous);
    const previousKeys = previous === undefined ? null : pickKeys(previous);
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
      names: [...names],
      sharedNames,
      outroOnlyNames,
      enteringAtOutro:
        previousNames === null || previousKeys === null ||
        previousNames.length === 0
          ? null
          : names.filter((_name, i) => !previousKeys.includes(keys[i])),
      leavingBeforeOutro:
        previousNames === null || previousKeys === null ||
        previousNames.length === 0
          ? null
          : previousNames.filter(
              (_name, i) => !keys.includes(previousKeys[i]),
            ),
    };
  });
  return {
    statedOutros: outros.filter((s) => pickNames(s).length > 0).length,
    distinctOutroNames: outroUses.length,
    sharedNameCount: outroUses.filter((use) => use.restCount > 0).length,
    outroOnlyNameCount: outroUses.filter((use) => use.restCount === 0)
      .length,
    uses: [...uses.values()]
      .sort(
        (a, b) =>
          b.outroCount + b.restCount - (a.outroCount + a.restCount) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, MAX_OUTRO_NAMES_LISTED),
    perOutro,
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

function buildContrast(sections: readonly OutroSection[]): ContrastReading {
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
/* What precedes each outro                                            */
/* ------------------------------------------------------------------ */

export interface OutroPrecedeDetail {
  outroOrdinal: number;
  sectionIndex: number;
  previous: OutroNeighborRef | null;
  /** True when the previous section's kind stands again later. */
  previousKindReturnsLater: boolean | null;
  /** True when the previous section is its kind's last appearance. */
  previousIsLastAppearance: boolean | null;
  /** Kinds whose last appearance stands before this outro. */
  kindsLastAppearingBefore: SectionKindName[];
  /** True when this outro opens the written sequence. */
  opensSong: boolean;
}

export interface PrecedeReading {
  perOutro: OutroPrecedeDetail[];
  outrosPrecededByVerse: number;
  outrosPrecededByChorusLike: number;
  outrosPrecededByOutro: number;
  outrosPrecededByBridge: number;
  outrosPrecededByIntro: number;
  outrosOpeningSong: number;
  /** Previous-section kinds, counted, in first-appearance order. */
  previousKindCounts: { kind: SectionKindName; count: number }[];
}

function buildPrecede(sections: readonly OutroSection[]): PrecedeReading {
  const lastAppearance = new Map<string, number>();
  sections.forEach((section, at) => {
    lastAppearance.set(kindKeyOf(section), at);
  });
  // Kinds last appearing strictly before each position, built once
  // from the front so many outros stay linear.
  const kindsBeforeAt: SectionKindName[][] = new Array(sections.length);
  {
    const prefix: SectionKindName[] = [];
    for (let at = 0; at < sections.length; at++) {
      kindsBeforeAt[at] = [...prefix];
      if (
        lastAppearance.get(kindKeyOf(sections[at])) === at &&
        !prefix.includes(sections[at].kind)
      ) {
        prefix.push(sections[at].kind);
      }
    }
  }
  const perOutro: OutroPrecedeDetail[] = [];
  const previousKindCounts = new Map<SectionKindName, number>();
  sections.forEach((section, at) => {
    if (!section.isOutro) return;
    const previous = sections[at - 1];
    if (previous !== undefined) {
      previousKindCounts.set(
        previous.kind, (previousKindCounts.get(previous.kind) ?? 0) + 1,
      );
    }
    perOutro.push({
      outroOrdinal: perOutro.length,
      sectionIndex: section.index,
      previous: neighborRef(previous),
      previousKindReturnsLater:
        previous === undefined
          ? null
          : (lastAppearance.get(kindKeyOf(previous)) as number) > at - 1,
      previousIsLastAppearance:
        previous === undefined
          ? null
          : lastAppearance.get(kindKeyOf(previous)) === at - 1,
      kindsLastAppearingBefore: kindsBeforeAt[at],
      opensSong: previous === undefined,
    });
  });
  const precededBy = (matches: (kind: SectionKindName) => boolean) =>
    perOutro.filter(
      (detail) => detail.previous !== null && matches(detail.previous.kind),
    ).length;
  return {
    perOutro,
    outrosPrecededByVerse: precededBy((kind) => kind === "verse"),
    outrosPrecededByChorusLike: precededBy((kind) => CHORUS_LIKE.has(kind)),
    outrosPrecededByOutro: precededBy((kind) => kind === "outro"),
    outrosPrecededByBridge: precededBy((kind) => kind === "bridge"),
    outrosPrecededByIntro: precededBy((kind) => kind === "intro"),
    outrosOpeningSong: perOutro.filter((detail) => detail.opensSong).length,
    previousKindCounts: [...previousKindCounts.entries()].map(
      ([kind, count]) => ({ kind, count }),
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Echoes: earlier outros, and outro material from earlier sections  */
/* ------------------------------------------------------------------ */

export type OutroWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface OutroEcho {
  outroOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Wording against the last outro, at both depths. */
  wordingRelation: OutroWordingRelation;
  sharedDistinctWords: number | null;
  wordEditDistance: number | null;
  /** Bars against the last outro, where both stated. */
  barsDifference: number | null;
  keyRelationToLast: KeyRelation;
  /** Chord identities shared with / new against the last outro. */
  sharedChordCount: number | null;
  newChordCount: number | null;
  sharedInstrumentCount: number | null;
  newInstrumentCount: number | null;
  voiceRelationToLast: AttributionRelation;
  intensityDifference: number | null;
}

export interface OutroMaterialEcho {
  outroOrdinal: number;
  sectionIndex: number;
  /** Earlier non-outro sections carrying the exact wording. */
  exactWordingEchoCount: number;
  exactWordingEchoes: OutroNeighborRef[];
  /** Earlier non-outro sections carrying the normalized wording. */
  normalizedWordingEchoCount: number;
  /** Earlier non-outro sections closing with the outro chord sequence. */
  chordSequenceEchoCount: number;
  chordSequenceEchoes: OutroNeighborRef[];
}

function buildOutroEchoes(sections: readonly OutroSection[]): OutroEcho[] {
  const outros = sections.filter((s) => s.isOutro);
  const last = outros[outros.length - 1];
  if (last === undefined) return [];
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  return outros.map((section, ordinal) => {
    const lastWords = new Set(last.words);
    const words = new Set(section.words);
    const shared = [...words].filter((word) => lastWords.has(word)).length;
    const wordingRelation: OutroWordingRelation =
      last.words.length === 0 || section.words.length === 0
        ? "unstated"
        : last.lines.join("\n") === section.lines.join("\n")
          ? "exact"
          : last.words.join(" ") === section.words.join(" ")
            ? "normalized-equal"
            : shared > 0
              ? "shared-words"
              : "no-shared-words";
    const lastChords = new Set(last.chordIdentities);
    const chords = new Set(section.chordIdentities);
    const lastInstruments = new Set(last.instrumentKeys);
    const instruments = new Set(section.instrumentKeys);
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
      label: section.label,
      wordingRelation,
      sharedDistinctWords:
        last.words.length === 0 || section.words.length === 0
          ? null
          : shared,
      wordEditDistance:
        last.words.length === 0 || section.words.length === 0
          ? null
          : wordEditDistance(last.words, section.words),
      barsDifference:
        last.bars === null || section.bars === null
          ? null
          : round4(section.bars - last.bars),
      keyRelationToLast: keyRelationOf(last.parsedKey, section.parsedKey),
      sharedChordCount:
        last.chords.length === 0 || section.chords.length === 0
          ? null
          : [...chords].filter((id) => lastChords.has(id)).length,
      newChordCount:
        last.chords.length === 0 || section.chords.length === 0
          ? null
          : [...chords].filter((id) => !lastChords.has(id)).length,
      sharedInstrumentCount:
        last.instruments.length === 0 || section.instruments.length === 0
          ? null
          : [...instruments].filter((key) => lastInstruments.has(key))
              .length,
      newInstrumentCount:
        last.instruments.length === 0 || section.instruments.length === 0
          ? null
          : [...instruments].filter((key) => !lastInstruments.has(key))
              .length,
      voiceRelationToLast: relation(last.voiceKey, section.voiceKey),
      intensityDifference:
        last.intensity === null || section.intensity === null
          ? null
          : round4(section.intensity - last.intensity),
    };
  });
}

function buildMaterialEchoes(
  sections: readonly OutroSection[],
): OutroMaterialEcho[] {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const outros = sections.filter((s) => s.isOutro);
  return outros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const earlier = sections
      .slice(0, at)
      .filter((s) => !s.isOutro);
    const exact =
      section.words.length === 0
        ? []
        : earlier.filter(
            (s) =>
              s.words.length > 0 &&
              s.lines.join("\n") === section.lines.join("\n"),
          );
    const normalized =
      section.words.length === 0
        ? []
        : earlier.filter(
            (s) =>
              s.words.length > 0 &&
              s.words.join(" ") === section.words.join(" "),
          );
    const chordEchoes =
      section.chordIdentities.length === 0
        ? []
        : earlier.filter(
            (s) =>
              s.chordIdentities.length >= section.chordIdentities.length &&
              section.chordIdentities.every(
                (identity, i) =>
                  s.chordIdentities[
                    s.chordIdentities.length -
                      section.chordIdentities.length +
                      i
                  ] === identity,
              ),
          );
    const refs = (list: readonly OutroSection[]) =>
      list
        .slice(0, MAX_OUTRO_ECHOES_LISTED)
        .map((s) => neighborRef(s) as OutroNeighborRef);
    return {
      outroOrdinal: ordinal,
      sectionIndex: section.index,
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

export interface NamedOutroShape {
  id: string;
  name: string;
  /** Operational definition, stated exactly as matched. */
  definition: string;
}

export const NAMED_OUTRO_SHAPES: readonly NamedOutroShape[] = [
  {
    id: "no-outro",
    name: "No labeled outro",
    definition: "No section is labeled outro, ending, or finale.",
  },
  {
    id: "single-outro",
    name: "Single outro",
    definition: "Exactly one section is labeled outro.",
  },
  {
    id: "multiple-outros",
    name: "Multiple outros",
    definition: "Two or more sections are labeled outro.",
  },
  {
    id: "outro-closes-song",
    name: "Outro closes the song",
    definition: "The last written section is an outro.",
  },
  {
    id: "outro-only-section",
    name: "Outro is the only section",
    definition: "The sequence states one section and it is an outro.",
  },
  {
    id: "closing-outro-run",
    name: "Closing outro run",
    definition: "Two or more outros stand consecutively at the close.",
  },
  {
    id: "consecutive-outros",
    name: "Consecutive outros",
    definition: "Two outros stand with no section between them.",
  },
  {
    id: "outro-before-other-sections",
    name: "Outro before other sections",
    definition: "An outro stands before at least one non-outro section.",
  },
  {
    id: "outro-reprise",
    name: "Outro reprise",
    definition:
      "An outro arrives after a non-outro section, with an earlier outro before it.",
  },
  {
    id: "outro-opens-song",
    name: "Outro opens the song",
    definition: "The first written section is an outro.",
  },
  {
    id: "outro-after-verse",
    name: "Outro after a verse",
    definition: "An outro stands immediately after a verse.",
  },
  {
    id: "outro-after-chorus-like",
    name: "Outro after a chorus-like section",
    definition:
      "An outro stands immediately after a chorus, hook, or refrain.",
  },
  {
    id: "intro-and-outro-bookends",
    name: "Intro and outro bookends",
    definition:
      "The first section is an intro and the last section is an outro.",
  },
  {
    id: "outro-with-wording",
    name: "Outro with stated wording",
    definition: "At least one outro states wording.",
  },
  {
    id: "outro-without-stated-wording",
    name: "Outro without stated wording",
    definition: "Every outro states no wording.",
  },
  {
    id: "last-wording-in-outro",
    name: "Last wording in the outro",
    definition: "The last section stating wording is an outro.",
  },
  {
    id: "title-words-in-outro",
    name: "Title words in the outro",
    definition:
      "A stated title has at least one word standing in outro wording.",
  },
  {
    id: "title-phrase-in-outro",
    name: "Title phrase in the outro",
    definition:
      "The whole normalized stated title stands in one outro's wording.",
  },
  {
    id: "one-bar-outro",
    name: "One-bar outro",
    definition: "An outro states one bar.",
  },
  {
    id: "two-bar-outro",
    name: "Two-bar outro",
    definition: "An outro states two bars.",
  },
  {
    id: "four-bar-outro",
    name: "Four-bar outro",
    definition: "An outro states four bars.",
  },
  {
    id: "eight-bar-outro",
    name: "Eight-bar outro",
    definition: "An outro states eight bars.",
  },
  {
    id: "outro-longer-than-previous",
    name: "Outro longer than the previous section",
    definition:
      "An outro states more bars than the section before it states.",
  },
  {
    id: "outro-shorter-than-previous",
    name: "Outro shorter than the previous section",
    definition:
      "An outro states fewer bars than the section before it states.",
  },
  {
    id: "same-key-from-previous",
    name: "Same key from the previous section",
    definition:
      "An outro's stated key matches the previous section's as written.",
  },
  {
    id: "key-change-into-outro",
    name: "Key change into the outro",
    definition:
      "An outro's stated tonic differs from the previous section's tonic.",
  },
  {
    id: "intensity-falls-into-outro",
    name: "Intensity falls into the outro",
    definition:
      "An outro states a lower intensity than the section before it.",
  },
  {
    id: "intensity-rises-into-outro",
    name: "Intensity rises into the outro",
    definition:
      "An outro states a higher intensity than the section before it.",
  },
  {
    id: "layers-leave-before-outro",
    name: "Layers leave before the outro",
    definition:
      "An outro states fewer layers than the section before it.",
  },
  {
    id: "outro-wording-echoes-earlier",
    name: "Outro wording echoes earlier wording",
    definition:
      "An earlier non-outro section carries an outro's normalized wording.",
  },
  {
    id: "outro-chords-echo-earlier",
    name: "Outro chords echo earlier chords",
    definition:
      "An earlier non-outro section closes with an outro's chord sequence.",
  },
  {
    id: "fade-out-cue-stated",
    name: "Fade-out cue stated",
    definition: "An outro states a cue named fade-out, as written.",
  },
  {
    id: "repeated-outro",
    name: "Repeated outro",
    definition: "An outro states a repeat count above one play.",
  },
];

function buildShapes(
  sections: readonly OutroSection[],
  placement: PlacementReading,
  length: LengthReading,
  wording: WordingReading,
  harmony: HarmonyReading,
  contrast: ContrastReading,
  precede: PrecedeReading,
  materialEchoes: readonly OutroMaterialEcho[],
): NamedOutroShape[] {
  const outros = sections.filter((s) => s.isOutro);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-outro", sections.length > 0 && outros.length === 0);
  add("single-outro", outros.length === 1);
  add("multiple-outros", outros.length >= 2);
  add(
    "outro-closes-song",
    sections.length > 0 && sections[sections.length - 1].isOutro,
  );
  add(
    "outro-only-section",
    sections.length === 1 && sections[0].isOutro,
  );
  add("closing-outro-run", placement.closingRunLength >= 2);
  add("consecutive-outros", placement.consecutivePairs > 0);
  add("outro-before-other-sections", placement.earlierOutroCount > 0);
  add(
    "outro-reprise",
    (() => {
      let seenOutro = false;
      let seenNonOutroAfterOutro = false;
      for (const section of sections) {
        if (section.isOutro) {
          if (seenNonOutroAfterOutro) return true;
          seenOutro = true;
        } else if (seenOutro) {
          seenNonOutroAfterOutro = true;
        }
      }
      return false;
    })(),
  );
  add("outro-opens-song", sections[0]?.isOutro === true);
  add("outro-after-verse", precede.outrosPrecededByVerse > 0);
  add("outro-after-chorus-like", precede.outrosPrecededByChorusLike > 0);
  add(
    "intro-and-outro-bookends",
    sections.length >= 2 &&
      sections[0].kind === "intro" &&
      sections[sections.length - 1].isOutro,
  );
  add("outro-with-wording", wording.outrosWithWording > 0);
  add(
    "outro-without-stated-wording",
    outros.length > 0 && wording.outrosWithWording === 0,
  );
  add("last-wording-in-outro", wording.lastWordingIsOutro === true);
  add(
    "title-words-in-outro",
    (wording.title.titleWordsInOutros ?? 0) > 0,
  );
  add("title-phrase-in-outro", wording.title.titlePhraseInOutro === true);
  add("one-bar-outro", length.oneBarCount > 0);
  add("two-bar-outro", length.twoBarCount > 0);
  add("four-bar-outro", length.fourBarCount > 0);
  add("eight-bar-outro", length.eightBarCount > 0);
  let longer = false;
  let shorter = false;
  sections.forEach((section, at) => {
    const previous = sections[at - 1];
    if (!section.isOutro || previous === undefined) return;
    if (section.bars === null || previous.bars === null) return;
    if (section.bars > previous.bars) longer = true;
    if (section.bars < previous.bars) shorter = true;
  });
  add("outro-longer-than-previous", longer);
  add("outro-shorter-than-previous", shorter);
  add("same-key-from-previous", harmony.outrosSameKeyAsPrevious > 0);
  add(
    "key-change-into-outro",
    harmony.outrosDifferentTonicFromPrevious > 0,
  );
  add(
    "intensity-falls-into-outro",
    contrast.intensity.perOutro.some(
      (detail) => detail.directionFromPrevious === "falling",
    ),
  );
  add(
    "intensity-rises-into-outro",
    contrast.intensity.perOutro.some(
      (detail) => detail.directionFromPrevious === "rising",
    ),
  );
  add(
    "layers-leave-before-outro",
    contrast.layers.perOutro.some(
      (detail) => detail.directionFromPrevious === "falling",
    ),
  );
  add(
    "outro-wording-echoes-earlier",
    materialEchoes.some((entry) => entry.normalizedWordingEchoCount > 0),
  );
  add(
    "outro-chords-echo-earlier",
    materialEchoes.some((entry) => entry.chordSequenceEchoCount > 0),
  );
  add(
    "fade-out-cue-stated",
    outros.some((s) =>
      s.cueKeys.some((key) => key.replace(/[\s_]+/g, "-") === "fade-out"),
    ),
  );
  add("repeated-outro", outros.some((s) => s.repeatCount > 1));
  return NAMED_OUTRO_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface OutroReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: OutroSection[];
  /** The outro sections, in sequence order. */
  outros: OutroSection[];
  unread: UnreadOutroInput[];
  sectionCount: number;
  outroCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  expandedOutroCount: number;
  context: OutroContext;
  placement: PlacementReading;
  exit: ExitReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  precede: PrecedeReading;
  /** Each outro against the last stated outro. */
  echoes: OutroEcho[];
  /** Earlier non-outro sections carrying outro wording/chords. */
  materialEchoes: OutroMaterialEcho[];
  /** Named shapes matched exactly, all of them. */
  shapes: NamedOutroShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeOutro(
  input: readonly OutroInput[] | string,
  options: OutroOptions = {},
): OutroReading {
  const normalized = normalize(input);
  const { sections, unread, truncated, requestedSections } = normalized;
  const resolved = resolveOptions(options);
  const assumptions = [...resolved.assumptions, ...normalized.assumptions];
  const outros = sections.filter((s) => s.isOutro);
  const requestedLengths = options.phraseWordLengths ?? [2, 3, 4];
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const exit = buildExit(sections, resolved);
  const length = buildLength(sections, placement, resolved);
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
        `${MAX_OUTRO_PHRASE_WORDS_READ} phrase positions read; later ` +
        "outro wording was counted in the word totals only.",
    );
  }
  const truncatedWords = sections.filter((s) => s.wordsTruncated).length;
  if (truncatedWords > 0) {
    assumptions.push(
      `${truncatedWords} section${truncatedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_OUTRO_WORDS_PER_SECTION} words; wording ` +
        "comparisons read the words kept, and stated word counts " +
        "carry the whole.",
    );
  }
  const truncatedChords = sections.filter((s) => s.chordsTruncated).length;
  if (truncatedChords > 0) {
    assumptions.push(
      `${truncatedChords} section${truncatedChords === 1 ? "" : "s"} stated ` +
        `more than ${MAX_OUTRO_CHORDS_PER_SECTION} chords; chord ` +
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
    outros.some((s) => s.words.length > 0) &&
    !sections.some((s) => !s.isOutro && s.words.length > 0)
  ) {
    assumptions.push(
      "No non-outro wording was stated, so which outro words " +
        "echo earlier wording was not read.",
    );
  }
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const precede = buildPrecede(sections);
  const echoes = buildOutroEchoes(sections);
  const materialEchoes = buildMaterialEchoes(sections);
  const shapes = buildShapes(
    sections, placement, length, wording, harmony, contrast, precede,
    materialEchoes,
  );
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedOutroCount = outros.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );

  let label: string;
  if (sections.length === 0) {
    label = "No sections to read; unread input is counted as given.";
  } else if (outros.length === 0) {
    label =
      `${sections.length} stated ` +
      `${sections.length === 1 ? "section" : "sections"} and no section ` +
      "labeled outro; nothing was promoted to an outro by standing " +
      "last or by its wording.";
  } else {
    const last = placement.outros[placement.outros.length - 1];
    const lastSection = outros[outros.length - 1];
    label =
      `${sections.length} stated sections with ${outros.length} ` +
      `${outros.length === 1 ? "outro" : "outros"}; the last, ` +
      `"${lastSection.label}", stands at position ` +
      `${last.sectionsBefore + 1} of ${sections.length}` +
      (lastSection.bars !== null
        ? ` stating ${lastSection.bars} ` +
          `${lastSection.bars === 1 ? "bar" : "bars"}`
        : "") +
      (last.previous !== null && last.next !== null
        ? `, between ${last.previous.label} and ${last.next.label}`
        : last.previous !== null
          ? `, closing after ${last.previous.label}`
          : last.next !== null
            ? `, opening before ${last.next.label}`
            : "") +
      (shapes.length > 0
        ? `; the sequence matches ${shapes.map((s) => s.name).join(", ")}`
        : "") +
      "; placement and exit are described, not graded.";
  }

  return {
    requestedSections,
    truncated,
    sections,
    outros,
    unread,
    sectionCount: sections.length,
    outroCount: outros.length,
    expandedSectionCount,
    expandedOutroCount,
    context,
    placement,
    exit,
    length,
    wording,
    harmony,
    contrast,
    precede,
    echoes,
    materialEchoes,
    shapes,
    assumptions,
    label,
  };
}

/** Shorter names for describeOutro. */
export const describeOutroDepth = describeOutro;
export const describeSongOutro = describeOutro;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedOutro {
  sections: OutroSectionObject[];
  unread: UnreadOutroInput[];
  /** True when an expansion listed fewer sections than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: OutroSection): OutroSectionObject {
  const object: OutroSectionObject = { label: section.label };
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
 * count.
 */
export function expandOutroRepeats(
  input: readonly OutroInput[] | string,
): TransformedOutro {
  const reading = describeOutro(input);
  const sections: OutroSectionObject[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_OUTRO_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_OUTRO_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections, ` +
      `${reading.expandedOutroCount} of them outro plays` +
      (truncated ? `; the first ${sections.length} are listed` : "") +
      ".",
  };
}

export interface OutroComparison {
  sectionCounts: [number, number];
  outroCounts: [number, number];
  sameOutroCount: boolean;
  /** Last outro position shares; difference is second − first. */
  lastOutroPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known outro bar totals, labeled known where incomplete. */
  knownOutroBars: {
    first: number;
    second: number;
    difference: number;
  };
  /**
   * Known played tail bars after the last non-outro section on
   * each side; null where a side states no non-outro section.
   */
  knownTailBars: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Kind before the last outro on each side. */
  previousKindBeforeLastOutro: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Outro-only words both readings list, in word order. */
  sharedOutroOnlyWords: string[];
  /** Named shape ids matched on one side only. */
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  label: string;
}

export function compareOutros(
  first: readonly OutroInput[] | string,
  second: readonly OutroInput[] | string,
  options: OutroOptions = {},
): OutroComparison {
  const a = describeOutro(first, options);
  const b = describeOutro(second, options);
  const shareA = a.placement.lastPositionShare;
  const shareB = b.placement.lastPositionShare;
  const tailA = a.exit.lastNonOutro.tail?.bars.knownValue ?? null;
  const tailB = b.exit.lastNonOutro.tail?.bars.knownValue ?? null;
  const bOnlyWords = new Set(b.wording.outroOnlyWords.map((use) => use.word));
  const sharedOutroOnlyWords = a.wording.outroOnlyWords
    .map((use) => use.word)
    .filter((word) => bOnlyWords.has(word))
    .sort();
  const aShapes = new Set(a.shapes.map((shape) => shape.id));
  const bShapes = new Set(b.shapes.map((shape) => shape.id));
  const label =
    a.outroCount === 0 || b.outroCount === 0
      ? "One side states no outro; the other is counted as given, " +
        "and nothing was promoted on either side."
      : a.outroCount === b.outroCount
        ? `Both sides state ${a.outroCount} ` +
          `${a.outroCount === 1 ? "outro" : "outros"}; placement, ` +
          "exit, and wording are compared, not graded."
        : `The first side states ${a.outroCount} ` +
          `${a.outroCount === 1 ? "outro" : "outros"} and the second ` +
          `${b.outroCount}; the sequences are compared, not graded.`;
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    outroCounts: [a.outroCount, b.outroCount],
    sameOutroCount: a.outroCount === b.outroCount,
    lastOutroPositionShares: {
      first: shareA,
      second: shareB,
      difference:
        shareA === null || shareB === null ? null : round4(shareB - shareA),
    },
    knownOutroBars: {
      first: a.length.measures.bars.knownOutroTotal,
      second: b.length.measures.bars.knownOutroTotal,
      difference: round4(
        b.length.measures.bars.knownOutroTotal -
          a.length.measures.bars.knownOutroTotal,
      ),
    },
    knownTailBars: {
      first: tailA,
      second: tailB,
      difference:
        tailA === null || tailB === null ? null : round4(tailB - tailA),
    },
    previousKindBeforeLastOutro: [
      a.precede.perOutro[a.precede.perOutro.length - 1]?.previous?.kind ??
        null,
      b.precede.perOutro[b.precede.perOutro.length - 1]?.previous?.kind ??
        null,
    ],
    sharedOutroOnlyWords,
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    label,
  };
}
