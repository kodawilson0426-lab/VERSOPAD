// VersoPad intro reading (wave 24, lane 6).
//
// Descriptive reading of the intro sections a writer has labeled,
// read inside the whole stated section sequence around them: whether
// an intro opens the song or arrives after other sections, how much
// stated music stands before the first non-intro, verse, chorus-like
// section, and stated wording, how long each intro runs beside the
// sections around it, whether its wording, title words, chords, key,
// voice, instruments, and stated cues return later or stay with the
// intro, what kind of section follows it, how a later intro compares
// with the first, and which named shapes the sequence traces
// exactly, all of them, with none declared the song's identity.
//
// This is the intro companion to music/structureDepth.ts (section
// order as a whole, where an intro is one kind among many),
// music/bridgeDepth.ts (the labeled bridge in context),
// music/hookDepth.ts (hook/chorus/refrain occurrences and their
// returns), and music/energyDepth.ts / music/tempoDepth.ts (stated
// intensity, layers, and tempo arcs). Here the subject is the
// labeled intro and the entry it makes into the rest of the song.
//
// Nothing here ranks an intro. A song with no intro, an intro after
// a verse, two intros back to back, an intro reprise near the close,
// an intro longer than its choruses, an intro carrying the title,
// and an intro with no stated wording are all ordinary shapes with
// traditions behind them; this module names the shape and the counts
// and leaves the writing to the writer. There is no target length,
// no required first section, and no verdict on how soon a verse or
// chorus-like section arrives.
//
// Honesty rules (same contract as music/structureDepth.ts,
// music/bridgeDepth.ts, music/hookDepth.ts, and
// music/energyDepth.ts):
//   - Only a section the writer labeled intro, introduction, or
//     opening (or stated kind "intro" for) is read as an intro.
//     Nothing is promoted to an intro by standing first, by being
//     short, by stating no wording, or by carrying a fade or count
//     cue; prelude, prologue, head, vamp, build, instrumental,
//     solo, breakdown, interlude, and custom labels stay their own
//     kinds and are context here, however intro-like they look.
//   - Labels are kept verbatim. "Intro", "Introduction", "Opening",
//     and "Intro 2" share the intro kind and differ as labels; both
//     facts are reported. A stated kind wins over the label's
//     classification, and the label is still kept as written.
//   - Lengths, starts, tempo, intensity, key, chords, voice, role,
//     instruments, layers, and cues are read only where stated. A
//     total that would need an unstated length is null, with the
//     known part reported separately and labeled as the known part;
//     no default intro length, tempo, meter, or song length is
//     assumed. Seconds derived from stated bars or beats at a
//     stated tempo are labeled derived and kept beside, never
//     instead of, a stated duration.
//   - An intro with no stated wording is described that way, never
//     as instrumental: wording may simply not have been written
//     down. Likewise an unstated instrument list says nothing about
//     what plays; instruments and cues are the writer's own stated
//     names, kept verbatim and matched case-insensitively.
//   - startBar is a 1-based bar number as written in a score (bar 1
//     opens the song); startBeat and startSeconds are elapsed from
//     the song's start. Position shares over the section sequence
//     count written sections; played shares and lead-in lengths
//     expand stated repeats and say so. The two are never mixed in
//     one number.
//   - Repeat counts state total plays ("Intro x2" is the intro
//     played twice). The written sequence is the reading's subject;
//     the expanded sequence is available from expandIntroRepeats
//     and played totals are labeled as played.
//   - Wording identity is read at two depths and both are reported:
//     exact text (case and punctuation as written) and normalized
//     words (case, punctuation, and spacing set aside). Intro words
//     are counted as returning only against stated non-intro
//     wording; where the rest of the song states no wording, that
//     comparison is unstated, not a claim that no word returns.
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
export const MAX_INTRO_SECTIONS = 2048;
/** Words read from one section's wording; more are counted, not read. */
export const MAX_INTRO_WORDS_PER_SECTION = 512;
/** Chords read from one section; more are counted, not read. */
export const MAX_INTRO_CHORDS_PER_SECTION = 256;
/** Instruments read from one section; more are counted, not read. */
export const MAX_INTRO_INSTRUMENTS_PER_SECTION = 64;
/** Stated cues read from one section; more are counted, not read. */
export const MAX_INTRO_CUES_PER_SECTION = 64;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_INTRO_SECTIONS = 8192;
/** Words listed in one reading; the count stays exact. */
export const MAX_INTRO_WORDS_LISTED = 128;
/** Repeated phrases listed in one reading; the count stays exact. */
export const MAX_INTRO_PHRASES_LISTED = 64;
/** Chords listed in one reading; the count stays exact. */
export const MAX_INTRO_CHORDS_LISTED = 128;
/** Instrument/cue names listed in one reading; counts stay exact. */
export const MAX_INTRO_NAMES_LISTED = 128;
/** Later sections listed as carrying intro material; count exact. */
export const MAX_INTRO_RETURNS_LISTED = 64;
/**
 * Word budget for repeated-phrase counting inside intro wording.
 * Past it, phrases are counted over the words read so far and the
 * reading says so.
 */
export const MAX_INTRO_PHRASE_WORDS_READ = 120_000;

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
export const normalizeIntroWords = normalizeHookWords;

/** Non-blank lines of a text, trimmed, in order. */
export function introLinesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

/** True when a label as written classifies as the intro kind. */
export function isIntroLabel(label: string): boolean {
  return classifySectionLabel(label).kind === "intro";
}

/**
 * True when a label as written is an "opening" spelling of the intro
 * kind ("Opening", "Opening 2"), as distinct from "Intro" itself.
 */
export function isOpeningLabel(label: string): boolean {
  const classified = classifySectionLabel(label);
  return classified.kind === "intro" && squash(classified.baseLabel) === "opening";
}

/**
 * True when a label as written is an "introduction" spelling of the
 * intro kind, as distinct from the shorter "Intro".
 */
export function isIntroductionLabel(label: string): boolean {
  const classified = classifySectionLabel(label);
  return (
    classified.kind === "intro" &&
    squash(classified.baseLabel) === "introduction"
  );
}

/** A stated key as read for an intro section; see parseIntroKey. */
export type ParsedIntroKey = ParsedBridgeKey;

/**
 * Read a stated key: "Eb major", "A minor", "Am", "F# dorian", or a
 * bare tonic "A" (mode unstated, never assumed major). Returns null
 * when the text states no tonic this table can read; the stated
 * text is still kept verbatim on its section. The same table
 * bridgeDepth reads, so the two readings spell keys alike.
 */
export const parseIntroKey = parseBridgeKey;

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface IntroSectionObject {
  /** Label as written, e.g. "Intro", "Verse 2", "Rain Room". */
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
   * "fade-in", "count-in", "sample", "spoken". Read as stated
   * names only; no cue promotes a section to an intro.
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
 * One section of the stated sequence: a label string ("Intro",
 * "Verse:16", "Intro x2"), or an object carrying any of the
 * channels. A bare number states no section and is listed unread.
 * An object with wording but no label or kind is an unlabeled
 * section — context, never an intro, even standing first.
 */
export type IntroInput = string | number | IntroSectionObject;

export interface IntroOptions {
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
  /** Stated song title, read against the intro wording. */
  title?: string;
  /**
   * Phrase lengths in words to look for repeats of inside intro
   * wording. Default [2, 3, 4]; values outside 2–8 are set aside
   * and named.
   */
  phraseWordLengths?: readonly number[];
}

/**
 * Parse structure text into section inputs — the same text
 * structureDepth reads ("Intro:4, Verse:16, Chorus:8", bracketed
 * labels, arrows). Wording is not carried by this form; use
 * parseIntroDocument for a lyric document.
 */
export function parseIntroText(text: string): IntroSectionObject[] {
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
 * Read sections out of a lyric document: header lines — "[Intro]",
 * "# Verse 1", "**Intro (4 bars)**", a known label with a colon
 * ("Intro:"), or a bare known label in capitals ("INTRO") — start
 * sections, and the non-blank lines under each are kept as that
 * section's wording. A header may carry a bar count and a repeat
 * the way structure text does. Non-blank text before the first
 * header is one unlabeled opening section; a document with no
 * headers is one unlabeled section. Only sections the writer
 * labeled intro, introduction, or opening are intros in the
 * reading; an unlabeled passage is never promoted by standing
 * first.
 */
export function parseIntroDocument(text: string): IntroSectionObject[] {
  const sections: IntroSectionObject[] = [];
  let current: { object: IntroSectionObject; lines: string[] } | null = null;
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

export interface IntroSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for label-level counting. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  /** Trailing variant number as written ("Intro 2" → 2), else null. */
  variant: number | null;
  /** True only for the intro kind, however it was stated. */
  isIntro: boolean;
  /** True when the label as written is an "opening" spelling. */
  openingLabel: boolean;
  /** True when the label as written is an "introduction" spelling. */
  introductionLabel: boolean;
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
  parsedKey: ParsedIntroKey | null;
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

export interface UnreadIntroInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: IntroSection[];
  unread: UnreadIntroInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

/** Identity key for kind-level sequence work; customs stay distinct. */
function kindKeyOf(section: IntroSection): string {
  return section.kind === "custom" || section.kind === "unlabeled"
    ? `${section.kind}:${section.labelKey}`
    : section.kind;
}

const CHORUS_LIKE: ReadonlySet<SectionKindName> = new Set([
  "chorus",
  "hook",
  "refrain",
]);

function renderGiven(input: IntroInput): string {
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

function normalize(input: readonly IntroInput[] | string): Normalized {
  const given: readonly IntroInput[] =
    typeof input === "string" ? parseIntroText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_INTRO_SECTIONS;
  const read = truncated ? given.slice(0, MAX_INTRO_SECTIONS) : given;
  const sections: IntroSection[] = [];
  const unread: UnreadIntroInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_INTRO_SECTIONS} sections was counted, not read; ` +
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
    let object: IntroSectionObject | null;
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
    let kindSource: IntroSection["kindSource"] = "label";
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
        object.repeatCount <= MAX_EXPANDED_INTRO_SECTIONS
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
    const lines = introLinesOf(text);
    const allWords = normalizeIntroWords(text);
    const words = allWords.slice(0, MAX_INTRO_WORDS_PER_SECTION);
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
    const parsedKey = keyText === "" ? null : parseIntroKey(keyText);
    if (keyText !== "" && parsedKey === null) unreadableKeys += 1;
    const statedChords = (object.chords ?? [])
      .map((chord) => chord.trim())
      .filter((chord) => chord !== "");
    const chords = statedChords.slice(0, MAX_INTRO_CHORDS_PER_SECTION);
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
      MAX_INTRO_INSTRUMENTS_PER_SECTION,
    );
    const cues = dedupeNames(object.cues, MAX_INTRO_CUES_PER_SECTION);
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
      isIntro: kind === "intro",
      openingLabel: isOpeningLabel(label),
      introductionLabel: isIntroductionLabel(label),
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

function resolveOptions(options: IntroOptions): ResolvedOptions {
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

export interface IntroKindUse {
  kind: SectionKindName;
  /** Written sections of this kind. */
  count: number;
  /** Sections as played when stated repeats are expanded. */
  playedCount: number;
  /** Labels as written for this kind, in first-appearance order. */
  labels: string[];
}

export interface IntroContext {
  kindUses: IntroKindUse[];
  distinctKinds: number;
  distinctLabels: number;
  nonIntroCount: number;
  /** Chorus, hook, and refrain sections, counted together. */
  chorusLikeCount: number;
  chorusCount: number;
  verseCount: number;
  bridgeCount: number;
  outroCount: number;
  /** Kind of the first / last written section, else null. */
  firstKind: SectionKindName | null;
  lastKind: SectionKindName | null;
  /** Kinds in first-appearance order across the sequence. */
  kindOrder: SectionKindName[];
  /** Written kind sequence, one entry per section. */
  kindSequence: SectionKindName[];
}

function buildContext(sections: readonly IntroSection[]): IntroContext {
  const byKind = new Map<SectionKindName, IntroKindUse>();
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
    kindUses: kindOrder.map((kind) => byKind.get(kind) as IntroKindUse),
    distinctKinds: byKind.size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    nonIntroCount: sections.filter((s) => !s.isIntro).length,
    chorusLikeCount: sections.filter((s) => CHORUS_LIKE.has(s.kind)).length,
    chorusCount: countOf("chorus"),
    verseCount: countOf("verse"),
    bridgeCount: countOf("bridge"),
    outroCount: countOf("outro"),
    firstKind: sections[0]?.kind ?? null,
    lastKind: sections[sections.length - 1]?.kind ?? null,
    kindOrder,
    kindSequence: sections.map((s) => s.kind),
  };
}

/* ------------------------------------------------------------------ */
/* Placement                                                           */
/* ------------------------------------------------------------------ */

export type IntroZone = "opening-third" | "middle-third" | "closing-third";

/**
 * Which third of the written sequence a position share falls in:
 * under a third, a third to two thirds, or past two thirds. A
 * share is a position in the sequence, not a share of the song's
 * length, and the zone names say "third" of the sequence only.
 */
export function introZoneOf(positionShare: number): IntroZone {
  if (positionShare < 1 / 3) return "opening-third";
  if (positionShare <= 2 / 3) return "middle-third";
  return "closing-third";
}

export interface IntroNeighborRef {
  sectionIndex: number;
  label: string;
  kind: SectionKindName;
}

export interface IntroNearestKindRef {
  sectionIndex: number;
  label: string;
  /** Written sections between this section and the intro. */
  sectionsBetween: number;
}

export interface IntroPlacement {
  /** 0-based order among the intros. */
  introOrdinal: number;
  sectionIndex: number;
  label: string;
  variant: number | null;
  /** Written sections before / after this intro. */
  sectionsBefore: number;
  sectionsAfter: number;
  /**
   * Position in the written sequence: sectionsBefore over
   * (sectionCount − 1), so the first section is 0 and the last is
   * 1. Null when the sequence states one section only.
   */
  positionShare: number | null;
  zone: IntroZone | null;
  /** True when this intro is the first written section. */
  opensSong: boolean;
  /** True when this intro is the last written section. */
  closesSong: boolean;
  /** Consecutive intros this one stands in, and its place in them. */
  runLength: number;
  positionInRun: number;
  /** Sections before / after as played, repeats expanded. */
  playedSectionsBefore: number;
  playedSectionsAfter: number;
  /** Played sections before over all played sections. */
  playedShareBefore: number | null;
  previous: IntroNeighborRef | null;
  next: IntroNeighborRef | null;
  nearestChorusLikeBefore: IntroNearestKindRef | null;
  nearestChorusLikeAfter: IntroNearestKindRef | null;
  nearestVerseBefore: IntroNearestKindRef | null;
  nearestVerseAfter: IntroNearestKindRef | null;
  chorusLikeBefore: number;
  chorusLikeAfter: number;
  versesBefore: number;
  versesAfter: number;
  /** Distinct kinds before / after, in first-appearance order. */
  kindsBefore: SectionKindName[];
  kindsAfter: SectionKindName[];
  /**
   * Played length before this intro, repeats expanded. Each is
   * null unless every earlier section states that length; the
   * known part is never presented as the whole.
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

export interface IntroGap {
  fromIntroOrdinal: number;
  toIntroOrdinal: number;
  /** Written sections standing between the two intros. */
  sectionsBetween: number;
  playedSectionsBetween: number;
  /** Played bars between; null unless every section between states bars. */
  playedBarsBetween: number | null;
}

export interface PlacementReading {
  intros: IntroPlacement[];
  firstIntroSectionIndex: number | null;
  lastIntroSectionIndex: number | null;
  firstPositionShare: number | null;
  lastPositionShare: number | null;
  zoneCounts: Record<IntroZone, number>;
  gaps: IntroGap[];
  /** Adjacent intro pairs with no section between them. */
  consecutivePairs: number;
  /** Intros standing in the opening run of consecutive intros. */
  openingRunLength: number;
  /** Intros arriving after at least one non-intro section. */
  laterIntroCount: number;
  /** Written intros over written sections. */
  introShareOfSections: number | null;
  /** Played intro sections over played sections. */
  playedIntroShare: number | null;
}

function neighborRef(
  section: IntroSection | undefined,
): IntroNeighborRef | null {
  return section === undefined
    ? null
    : { sectionIndex: section.index, label: section.label, kind: section.kind };
}

function nearestKind(
  sections: readonly IntroSection[],
  at: number,
  direction: -1 | 1,
  matches: (section: IntroSection) => boolean,
): IntroNearestKindRef | null {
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

function playedLengthBefore(
  sections: readonly IntroSection[],
  at: number,
  pick: (section: IntroSection) => number | null,
): number | null {
  let total = 0;
  for (let i = 0; i < at; i++) {
    const value = pick(sections[i]);
    if (value === null) return null;
    total += value * sections[i].repeatCount;
  }
  return round4(total);
}

function distinctKinds(
  sections: readonly IntroSection[],
): SectionKindName[] {
  const kinds: SectionKindName[] = [];
  for (const section of sections) {
    if (!kinds.includes(section.kind)) kinds.push(section.kind);
  }
  return kinds;
}

function buildPlacement(
  sections: readonly IntroSection[],
  resolved: ResolvedOptions,
): PlacementReading {
  const n = sections.length;
  const playedTotal = sections.reduce((sum, s) => sum + s.repeatCount, 0);
  const intros: IntroPlacement[] = [];
  sections.forEach((section, at) => {
    if (!section.isIntro) return;
    const before = sections.slice(0, at);
    const after = sections.slice(at + 1);
    const playedBefore = before.reduce((sum, s) => sum + s.repeatCount, 0);
    const positionShare = n < 2 ? null : round4(at / (n - 1));
    let runStart = at;
    while (runStart > 0 && sections[runStart - 1].isIntro) runStart -= 1;
    let runEnd = at;
    while (runEnd + 1 < n && sections[runEnd + 1].isIntro) runEnd += 1;
    intros.push({
      introOrdinal: intros.length,
      sectionIndex: section.index,
      label: section.label,
      variant: section.variant,
      sectionsBefore: at,
      sectionsAfter: n - 1 - at,
      positionShare,
      zone: positionShare === null ? null : introZoneOf(positionShare),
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
      playedBarsBefore: playedLengthBefore(sections, at, (s) => s.bars),
      playedBeatsBefore: playedLengthBefore(sections, at, (s) => s.beats),
      playedSecondsBefore: playedLengthBefore(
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
  const introAts = sections
    .map((section, at) => (section.isIntro ? at : -1))
    .filter((at) => at >= 0);
  const gaps: IntroGap[] = [];
  for (let i = 1; i < introAts.length; i++) {
    const between = sections.slice(introAts[i - 1] + 1, introAts[i]);
    gaps.push({
      fromIntroOrdinal: i - 1,
      toIntroOrdinal: i,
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
  const zoneCounts: Record<IntroZone, number> = {
    "opening-third": 0,
    "middle-third": 0,
    "closing-third": 0,
  };
  for (const intro of intros) {
    if (intro.zone !== null) zoneCounts[intro.zone] += 1;
  }
  let openingRunLength = 0;
  while (openingRunLength < n && sections[openingRunLength].isIntro) {
    openingRunLength += 1;
  }
  const playedIntros = sections
    .filter((s) => s.isIntro)
    .reduce((sum, s) => sum + s.repeatCount, 0);
  return {
    intros,
    firstIntroSectionIndex: intros[0]?.sectionIndex ?? null,
    lastIntroSectionIndex: intros[intros.length - 1]?.sectionIndex ?? null,
    firstPositionShare: intros[0]?.positionShare ?? null,
    lastPositionShare: intros[intros.length - 1]?.positionShare ?? null,
    zoneCounts,
    gaps,
    consecutivePairs: gaps.filter((gap) => gap.sectionsBetween === 0).length,
    openingRunLength,
    laterIntroCount: (() => {
      let seenNonIntro = false;
      let count = 0;
      for (const section of sections) {
        if (section.isIntro) {
          if (seenNonIntro) count += 1;
        } else {
          seenNonIntro = true;
        }
      }
      return count;
    })(),
    introShareOfSections: ratio(intros.length, n),
    playedIntroShare: ratio(playedIntros, playedTotal),
  };
}

/* ------------------------------------------------------------------ */
/* Entry: what stands before the song's landmarks                      */
/* ------------------------------------------------------------------ */

export type IntroMeasureUnit =
  | "bars"
  | "beats"
  | "seconds"
  | "lines"
  | "words";

export interface LeadInMeasure {
  unit: IntroMeasureUnit;
  /** Written sections before the landmark. */
  sectionsBefore: number;
  /** Of those, sections stating this measure. */
  statedSections: number;
  /** Every section before states it, so the value is whole. */
  complete: boolean;
  /** Played sum over sections stating it — the known part. */
  knownValue: number;
  /** Whole played lead-in; null unless complete. */
  value: number | null;
}

export interface EntryLandmark {
  /** The landmark section, or null when the sequence states none. */
  section: IntroNeighborRef | null;
  /** Written / played sections before it; null with no landmark. */
  sectionsBefore: number | null;
  playedSectionsBefore: number | null;
  /** Of the sections before, how many are intros. */
  introsBefore: number | null;
  leadIn: Record<IntroMeasureUnit, LeadInMeasure> | null;
  /**
   * Seconds before the landmark where every earlier section has a
   * route to seconds: a stated duration as stated, else stated
   * beats (or bars at a stated beats-per-bar) at the section's
   * stated tempo or the stated option tempo, repeats expanded.
   * Null where any earlier section has no route; never estimated.
   */
  secondsBefore: number | null;
  secondsSource:
    | "stated"
    | "derived"
    | "stated-and-derived"
    | "none-before"
    | null;
}

export interface EntryReading {
  /** First section that is not an intro. */
  firstNonIntro: EntryLandmark;
  /** First verse section. */
  firstVerse: EntryLandmark;
  /** First chorus, hook, or refrain section. */
  firstChorusLike: EntryLandmark;
  /** First section stating wording, intro or not. */
  firstWording: EntryLandmark;
  /** First non-intro section stating wording. */
  firstNonIntroWording: EntryLandmark;
  /** First bridge section. */
  firstBridge: EntryLandmark;
}

const MEASURE_PICK: Readonly<
  Record<IntroMeasureUnit, (section: IntroSection) => number | null>
> = {
  bars: (s) => s.bars,
  beats: (s) => s.beats,
  seconds: (s) => s.durationSeconds,
  lines: (s) => s.lineCount,
  words: (s) => s.wordCount,
};

const MEASURE_UNITS: readonly IntroMeasureUnit[] = [
  "bars", "beats", "seconds", "lines", "words",
];

/**
 * Seconds for one played section where a route exists, with how
 * they were read; null where no route was stated.
 */
function sectionSeconds(
  section: IntroSection,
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
  sections: readonly IntroSection[],
  at: number,
  resolved: ResolvedOptions,
): EntryLandmark {
  if (at < 0) {
    return {
      section: null,
      sectionsBefore: null,
      playedSectionsBefore: null,
      introsBefore: null,
      leadIn: null,
      secondsBefore: null,
      secondsSource: null,
    };
  }
  const before = sections.slice(0, at);
  const leadIn = {} as Record<IntroMeasureUnit, LeadInMeasure>;
  for (const unit of MEASURE_UNITS) {
    const pick = MEASURE_PICK[unit];
    const stated = before.filter((s) => pick(s) !== null);
    const knownValue = round4(
      stated.reduce((sum, s) => sum + (pick(s) as number) * s.repeatCount, 0),
    );
    const complete = stated.length === before.length;
    leadIn[unit] = {
      unit,
      sectionsBefore: before.length,
      statedSections: stated.length,
      complete,
      knownValue,
      value: complete ? knownValue : null,
    };
  }
  let secondsBefore: number | null = 0;
  let sawStated = false;
  let sawDerived = false;
  for (const section of before) {
    const read = sectionSeconds(section, resolved);
    if (read === null) {
      secondsBefore = null;
      break;
    }
    if (read.source === "stated") sawStated = true;
    else sawDerived = true;
    secondsBefore = (secondsBefore as number) +
      read.seconds * section.repeatCount;
  }
  return {
    section: neighborRef(sections[at]),
    sectionsBefore: before.length,
    playedSectionsBefore: before.reduce((sum, s) => sum + s.repeatCount, 0),
    introsBefore: before.filter((s) => s.isIntro).length,
    leadIn,
    secondsBefore:
      secondsBefore === null ? null : round4(secondsBefore),
    secondsSource:
      secondsBefore === null
        ? null
        : before.length === 0
          ? "none-before"
          : sawStated && sawDerived
            ? "stated-and-derived"
            : sawStated
              ? "stated"
              : "derived",
  };
}

function buildEntry(
  sections: readonly IntroSection[],
  resolved: ResolvedOptions,
): EntryReading {
  const firstAt = (matches: (s: IntroSection) => boolean) =>
    sections.findIndex(matches);
  return {
    firstNonIntro: buildLandmark(
      sections, firstAt((s) => !s.isIntro), resolved,
    ),
    firstVerse: buildLandmark(
      sections, firstAt((s) => s.kind === "verse"), resolved,
    ),
    firstChorusLike: buildLandmark(
      sections, firstAt((s) => CHORUS_LIKE.has(s.kind)), resolved,
    ),
    firstWording: buildLandmark(
      sections, firstAt((s) => s.words.length > 0), resolved,
    ),
    firstNonIntroWording: buildLandmark(
      sections,
      firstAt((s) => !s.isIntro && s.words.length > 0),
      resolved,
    ),
    firstBridge: buildLandmark(
      sections, firstAt((s) => s.kind === "bridge"), resolved,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Length                                                              */
/* ------------------------------------------------------------------ */

export interface IntroMeasure {
  unit: IntroMeasureUnit;
  /** Sections / intros stating this measure. */
  statedSections: number;
  statedIntros: number;
  /** Every section states it, so the total is the song's stated total. */
  complete: boolean;
  /** Sum over sections stating it — the known part, labeled as such. */
  knownTotal: number;
  knownIntroTotal: number;
  /** Known sums with stated repeats expanded. */
  playedKnownTotal: number;
  playedKnownIntroTotal: number;
  /** Whole-song total; null unless every section states the measure. */
  total: number | null;
  /** Intro total; null unless every intro states the measure. */
  introTotal: number | null;
  playedIntroTotal: number | null;
  /** Known intro sum over the known total, where both exist. */
  introShareOfKnown: number | null;
  /** Intro total over song total, where both are whole. */
  introShareOfTotal: number | null;
  meanSection: number | null;
  meanIntro: number | null;
  meanNonIntro: number | null;
  medianSection: number | null;
  medianIntro: number | null;
  minIntro: number | null;
  maxIntro: number | null;
  /** Mean intro over mean section / verse / chorus-like / outro. */
  introVsMeanSection: number | null;
  introVsMeanVerse: number | null;
  introVsMeanChorusLike: number | null;
  introVsMeanOutro: number | null;
  /** First intro's stated value, else null. */
  firstIntroValue: number | null;
  /** Stated intro values in sequence order. */
  introValues: number[];
}

export interface IntroSeconds {
  introOrdinal: number;
  sectionIndex: number;
  seconds: number;
  source: "stated" | "beats-at-stated-tempo" | "bars-at-stated-tempo";
}

export interface IntroBarLengthUse {
  bars: number;
  count: number;
}

export interface LengthReading {
  measures: Record<IntroMeasureUnit, IntroMeasure>;
  /**
   * Intro seconds where they can be read: a stated duration as
   * stated, else stated beats (or bars at a stated beats-per-bar)
   * at the section's stated tempo or the stated option tempo.
   * Intros with no route to seconds are absent, not estimated.
   */
  introSeconds: IntroSeconds[];
  /** Stated intro bar lengths and how many intros state each. */
  barLengthUses: IntroBarLengthUse[];
  /** Intros stating 1, 2, 4, or 8 bars, counted as stated. */
  oneBarCount: number;
  twoBarCount: number;
  fourBarCount: number;
  eightBarCount: number;
  /** Opening run's played bars; null unless every run intro states bars. */
  openingRunPlayedBars: number | null;
  /** Known opening-run played bars, labeled as the known part. */
  openingRunKnownPlayedBars: number;
}

function buildMeasure(
  sections: readonly IntroSection[],
  unit: IntroMeasureUnit,
): IntroMeasure {
  const pick = MEASURE_PICK[unit];
  const stated = sections.filter((s) => pick(s) !== null);
  const intros = sections.filter((s) => s.isIntro);
  const statedIntros = intros.filter((s) => pick(s) !== null);
  const statedNonIntros = stated.filter((s) => !s.isIntro);
  const sum = (list: readonly IntroSection[], played: boolean) =>
    round4(
      list.reduce(
        (total, s) =>
          total + (pick(s) as number) * (played ? s.repeatCount : 1),
        0,
      ),
    );
  const knownTotal = sum(stated, false);
  const knownIntroTotal = sum(statedIntros, false);
  const complete = sections.length > 0 && stated.length === sections.length;
  const introComplete =
    intros.length > 0 && statedIntros.length === intros.length;
  const values = (list: readonly IntroSection[]) =>
    list.map((s) => pick(s) as number);
  const meanOf = (list: readonly IntroSection[]) =>
    list.length === 0 ? null : meanRaw(values(list));
  const meanIntroRaw = meanOf(statedIntros);
  const vsMean = (list: readonly IntroSection[]) => {
    const other = meanOf(list);
    return meanIntroRaw === null || other === null || other === 0
      ? null
      : round4(meanIntroRaw / other);
  };
  const introValues = values(statedIntros);
  return {
    unit,
    statedSections: stated.length,
    statedIntros: statedIntros.length,
    complete,
    knownTotal,
    knownIntroTotal,
    playedKnownTotal: sum(stated, true),
    playedKnownIntroTotal: sum(statedIntros, true),
    total: complete ? knownTotal : null,
    introTotal: introComplete ? knownIntroTotal : null,
    playedIntroTotal: introComplete ? sum(statedIntros, true) : null,
    introShareOfKnown: ratio(knownIntroTotal, knownTotal),
    introShareOfTotal:
      complete && introComplete ? ratio(knownIntroTotal, knownTotal) : null,
    meanSection: mean(values(stated)),
    meanIntro: mean(introValues),
    meanNonIntro: mean(values(statedNonIntros)),
    medianSection: median(values(stated)),
    medianIntro: median(introValues),
    minIntro: introValues.length === 0 ? null : Math.min(...introValues),
    maxIntro: introValues.length === 0 ? null : Math.max(...introValues),
    introVsMeanSection: vsMean(stated),
    introVsMeanVerse: vsMean(stated.filter((s) => s.kind === "verse")),
    introVsMeanChorusLike: vsMean(
      stated.filter((s) => CHORUS_LIKE.has(s.kind)),
    ),
    introVsMeanOutro: vsMean(stated.filter((s) => s.kind === "outro")),
    firstIntroValue: intros[0] === undefined ? null : pick(intros[0]),
    introValues,
  };
}

function buildLength(
  sections: readonly IntroSection[],
  placement: PlacementReading,
  resolved: ResolvedOptions,
): LengthReading {
  const measures = {} as Record<IntroMeasureUnit, IntroMeasure>;
  for (const unit of MEASURE_UNITS) {
    measures[unit] = buildMeasure(sections, unit);
  }
  const introSeconds: IntroSeconds[] = [];
  let ordinal = 0;
  for (const section of sections) {
    if (!section.isIntro) continue;
    const at = ordinal;
    ordinal += 1;
    if (section.durationSeconds !== null) {
      introSeconds.push({
        introOrdinal: at,
        sectionIndex: section.index,
        seconds: round4(section.durationSeconds),
        source: "stated",
      });
      continue;
    }
    const bpm = section.bpm ?? resolved.bpm;
    if (bpm === null) continue;
    if (section.beats !== null) {
      introSeconds.push({
        introOrdinal: at,
        sectionIndex: section.index,
        seconds: round4((section.beats * 60) / bpm),
        source: "beats-at-stated-tempo",
      });
    } else if (section.bars !== null && resolved.beatsPerBar !== null) {
      introSeconds.push({
        introOrdinal: at,
        sectionIndex: section.index,
        seconds: round4((section.bars * resolved.beatsPerBar * 60) / bpm),
        source: "bars-at-stated-tempo",
      });
    }
  }
  const barUses = new Map<number, number>();
  for (const section of sections) {
    if (section.isIntro && section.bars !== null) {
      barUses.set(section.bars, (barUses.get(section.bars) ?? 0) + 1);
    }
  }
  const run = sections.slice(0, placement.openingRunLength);
  const runKnown = round4(
    run
      .filter((s) => s.bars !== null)
      .reduce((sum, s) => sum + (s.bars as number) * s.repeatCount, 0),
  );
  return {
    measures,
    introSeconds,
    barLengthUses: [...barUses.entries()]
      .map(([bars, count]) => ({ bars, count }))
      .sort((a, b) => a.bars - b.bars),
    oneBarCount: barUses.get(1) ?? 0,
    twoBarCount: barUses.get(2) ?? 0,
    fourBarCount: barUses.get(4) ?? 0,
    eightBarCount: barUses.get(8) ?? 0,
    openingRunPlayedBars:
      run.length > 0 && run.every((s) => s.bars !== null) ? runKnown : null,
    openingRunKnownPlayedBars: runKnown,
  };
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

export interface IntroWordUse {
  word: string;
  /** Times the word stands in intro wording. */
  count: number;
}

export interface IntroPhraseUse {
  phrase: string;
  words: number;
  count: number;
}

export interface IntroWordingDetail {
  introOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Normalized words read (capped) and lines as written. */
  words: number;
  lines: number;
  wordsPerLine: number | null;
  longestLineWords: number | null;
  shortestLineWords: number | null;
  distinctWords: number;
  /** Distinct words of this intro also stated in non-intro wording. */
  returningDistinctWords: number | null;
  /** Distinct words of this intro stated nowhere else. */
  introOnlyDistinctWords: number | null;
  openingLine: string | null;
  closingLine: string | null;
  /** Words shared with the next section's opening / closing. */
  commonOpeningWithNext: number | null;
  commonClosingWithPrevious: number | null;
  /** Later non-intro sections carrying this exact / normalized text. */
  exactReturnCount: number;
  normalizedReturnCount: number;
}

export interface IntroTitleReading {
  /** Title as stated, or null when no title option was given. */
  title: string | null;
  titleWords: string[];
  distinctTitleWords: number;
  /** Distinct title words standing in intro wording. */
  titleWordsInIntros: number | null;
  titleWordShareInIntros: number | null;
  /** Title words in the first intro's wording. */
  titleWordsInFirstIntro: number | null;
  /** True when the whole normalized title stands in one intro. */
  titlePhraseInIntro: boolean | null;
  titlePhraseInFirstIntro: boolean | null;
}

export interface WordingReading {
  /** Intros stating any wording / stating none. */
  introsWithWording: number;
  introsWithoutStatedWording: number;
  /** True when the first wording section is an intro. */
  firstWordingIsIntro: boolean | null;
  totalIntroWords: number;
  distinctIntroWords: number;
  /**
   * Distinct intro words also stated in non-intro wording
   * (returning) and stated nowhere else (intro-only). Null where
   * the rest of the song states no wording: unstated, not zero.
   */
  returningWordCount: number | null;
  introOnlyWordCount: number | null;
  /** Returning distinct words over distinct intro words. */
  returningWordShare: number | null;
  /** Intro word tokens whose word returns, over intro tokens. */
  returningTokenShare: number | null;
  /** Intro-only words, most frequent first, capped; count exact. */
  introOnlyWords: IntroWordUse[];
  /** Returning words, most frequent first, capped; count exact. */
  returningWords: IntroWordUse[];
  /** Words repeated inside intro wording. */
  repeatedWordCount: number;
  repeatedWords: IntroWordUse[];
  searchedPhraseLengths: number[];
  repeatedPhraseCount: number;
  repeatedPhrases: IntroPhraseUse[];
  phraseCountingTruncated: boolean;
  perIntro: IntroWordingDetail[];
  title: IntroTitleReading;
}

function wordCounts(words: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

function sortedWordUses(
  counts: ReadonlyMap<string, number>,
  keep: (word: string, count: number) => boolean,
): IntroWordUse[] {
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
  sections: readonly IntroSection[],
  requestedLengths: readonly number[],
  resolved: ResolvedOptions,
): WordingReading {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  const nonIntros = sections.filter((s) => !s.isIntro);
  const introWords = intros.flatMap((s) => s.words);
  const introCounts = wordCounts(introWords);
  const restWords = new Set(nonIntros.flatMap((s) => s.words));
  const comparisonStated = restWords.size > 0;
  const returning = comparisonStated
    ? [...introCounts.keys()].filter((word) => restWords.has(word))
    : null;
  const introOnly = comparisonStated
    ? [...introCounts.keys()].filter((word) => !restWords.has(word))
    : null;
  const returningTokens =
    returning === null
      ? null
      : introWords.filter((word) => restWords.has(word)).length;

  const searchedPhraseLengths = [
    ...new Set(
      requestedLengths.filter(
        (n) => Number.isInteger(n) && n >= 2 && n <= 8,
      ),
    ),
  ].sort((a, b) => a - b);
  const phraseCounts = new Map<string, IntroPhraseUse>();
  let phrasePositions = 0;
  let phraseCountingTruncated = false;
  for (const section of intros) {
    for (const length of searchedPhraseLengths) {
      for (let i = 0; i + length <= section.words.length; i++) {
        if (phrasePositions >= MAX_INTRO_PHRASE_WORDS_READ) {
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

  const exactKey = (s: IntroSection) => s.lines.join("\n");
  const normalizedKey = (s: IntroSection) => s.words.join(" ");
  const perIntro: IntroWordingDetail[] = intros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const next = sections[at + 1];
    const previous = sections[at - 1];
    const lineWordCounts = section.lines.map(
      (line) => normalizeIntroWords(line).length,
    );
    const distinct = new Set(section.words);
    const laterNonIntros = sections
      .slice(at + 1)
      .filter((s) => !s.isIntro && s.words.length > 0);
    return {
      introOrdinal: ordinal,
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
      returningDistinctWords: comparisonStated
        ? [...distinct].filter((word) => restWords.has(word)).length
        : null,
      introOnlyDistinctWords: comparisonStated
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
      exactReturnCount:
        section.words.length === 0
          ? 0
          : laterNonIntros.filter((s) => exactKey(s) === exactKey(section))
              .length,
      normalizedReturnCount:
        section.words.length === 0
          ? 0
          : laterNonIntros.filter(
              (s) => normalizedKey(s) === normalizedKey(section),
            ).length,
    };
  });

  const titleWords =
    resolved.title === null ? [] : normalizeIntroWords(resolved.title);
  const distinctTitle = [...new Set(titleWords)];
  const introWordSet = new Set(introWords);
  const firstIntroWords = new Set(intros[0]?.words ?? []);
  const title: IntroTitleReading = {
    title: resolved.title,
    titleWords,
    distinctTitleWords: distinctTitle.length,
    titleWordsInIntros:
      resolved.title === null
        ? null
        : distinctTitle.filter((word) => introWordSet.has(word)).length,
    titleWordShareInIntros:
      resolved.title === null
        ? null
        : ratio(
            distinctTitle.filter((word) => introWordSet.has(word)).length,
            distinctTitle.length,
          ),
    titleWordsInFirstIntro:
      resolved.title === null
        ? null
        : distinctTitle.filter((word) => firstIntroWords.has(word)).length,
    titlePhraseInIntro:
      resolved.title === null
        ? null
        : intros.some((s) => containsPhrase(s.words, titleWords)),
    titlePhraseInFirstIntro:
      resolved.title === null
        ? null
        : intros[0] === undefined
          ? false
          : containsPhrase(intros[0].words, titleWords),
  };

  const firstWordingAt = sections.findIndex((s) => s.words.length > 0);
  const repeatedWords = sortedWordUses(introCounts, (_w, c) => c > 1);
  return {
    introsWithWording: intros.filter((s) => s.words.length > 0).length,
    introsWithoutStatedWording: intros.filter((s) => s.words.length === 0)
      .length,
    firstWordingIsIntro:
      firstWordingAt < 0 ? null : sections[firstWordingAt].isIntro,
    totalIntroWords: introWords.length,
    distinctIntroWords: introCounts.size,
    returningWordCount: returning === null ? null : returning.length,
    introOnlyWordCount: introOnly === null ? null : introOnly.length,
    returningWordShare:
      returning === null ? null : ratio(returning.length, introCounts.size),
    returningTokenShare:
      returningTokens === null
        ? null
        : ratio(returningTokens, introWords.length),
    introOnlyWords:
      introOnly === null
        ? []
        : sortedWordUses(introCounts, (word) => !restWords.has(word)).slice(
            0, MAX_INTRO_WORDS_LISTED,
          ),
    returningWords:
      returning === null
        ? []
        : sortedWordUses(introCounts, (word) => restWords.has(word)).slice(
            0, MAX_INTRO_WORDS_LISTED,
          ),
    repeatedWordCount: repeatedWords.length,
    repeatedWords: repeatedWords.slice(0, MAX_INTRO_WORDS_LISTED),
    searchedPhraseLengths,
    repeatedPhraseCount: repeatedPhrases.length,
    repeatedPhrases: repeatedPhrases.slice(0, MAX_INTRO_PHRASES_LISTED),
    phraseCountingTruncated,
    perIntro,
    title,
  };
}

/* ------------------------------------------------------------------ */
/* Harmony                                                             */
/* ------------------------------------------------------------------ */

export interface IntroKeyDetail {
  introOrdinal: number;
  sectionIndex: number;
  /** Key text as written, else null. */
  stated: string | null;
  parsed: ParsedIntroKey | null;
  relationToPrevious: KeyRelation;
  relationToNext: KeyRelation;
  /** Semitones up from the previous tonic / to the next, 0–11. */
  tonicShiftFromPrevious: number | null;
  tonicShiftToNext: number | null;
}

export interface IntroKeyUse {
  key: string;
  statedForms: string[];
  count: number;
  introCount: number;
}

export interface IntroChordUse {
  /** Chord identity; enharmonic spellings share one. */
  identity: string;
  /** Symbols as written for this identity, first-appearance order. */
  symbols: string[];
  /** Stated occurrences in intro sections. */
  introCount: number;
  /** Stated occurrences in non-intro sections. */
  restCount: number;
}

export interface IntroChordDetail {
  introOrdinal: number;
  sectionIndex: number;
  chords: string[];
  distinctChords: number;
  /** Symbols whose identity is also stated in non-intro sections. */
  sharedSymbols: string[];
  /** Symbols whose identity is stated in intro sections only. */
  introOnlySymbols: string[];
  openingChord: string | null;
  closingChord: string | null;
  /** Closing chord identity against the next section's opening. */
  closingMatchesNextOpening: boolean | null;
  openingMatchesPreviousClosing: boolean | null;
  /**
   * Later non-intro sections whose stated chord sequence opens
   * with this intro's whole sequence, and whose sequence equals
   * it exactly. Null where this intro states no chords.
   */
  sequencePrefixOfLaterCount: number | null;
  sequenceEqualsLaterCount: number | null;
}

export interface HarmonyReading {
  perIntroKey: IntroKeyDetail[];
  distinctKeys: IntroKeyUse[];
  introsStatingKey: number;
  /** Intros whose parsed key matches the next section's as written. */
  introsSameKeyAsNext: number;
  introsDifferentTonicFromNext: number;
  perIntroChords: IntroChordDetail[];
  chordUses: IntroChordUse[];
  distinctIntroChords: number;
  /** Distinct intro chord identities also stated elsewhere, as stated. */
  sharedChordCount: number;
  introOnlyChordCount: number;
  introsStatingChords: number;
}

function tonicShift(
  from: ParsedIntroKey | null,
  to: ParsedIntroKey | null,
): number | null {
  if (from === null || to === null) return null;
  return intervalSemitones(from.tonicPitchClass, to.tonicPitchClass);
}

function buildHarmony(sections: readonly IntroSection[]): HarmonyReading {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  const perIntroKey: IntroKeyDetail[] = intros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const previous = sections[at - 1];
    const next = sections[at + 1];
    return {
      introOrdinal: ordinal,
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
  const keyUses = new Map<string, IntroKeyUse>();
  for (const section of sections) {
    if (section.parsedKey === null) continue;
    let use = keyUses.get(section.parsedKey.key);
    if (use === undefined) {
      use = {
        key: section.parsedKey.key,
        statedForms: [],
        count: 0,
        introCount: 0,
      };
      keyUses.set(section.parsedKey.key, use);
    }
    use.count += 1;
    if (section.isIntro) use.introCount += 1;
    if (section.key !== null && !use.statedForms.includes(section.key)) {
      use.statedForms.push(section.key);
    }
  }

  const chordUses = new Map<string, IntroChordUse>();
  for (const section of sections) {
    section.chords.forEach((symbol, i) => {
      const identity = section.chordIdentities[i];
      let use = chordUses.get(identity);
      if (use === undefined) {
        use = { identity, symbols: [], introCount: 0, restCount: 0 };
        chordUses.set(identity, use);
      }
      if (!use.symbols.includes(symbol)) use.symbols.push(symbol);
      if (section.isIntro) use.introCount += 1;
      else use.restCount += 1;
    });
  }
  const introChordUses = [...chordUses.values()].filter(
    (use) => use.introCount > 0,
  );
  const perIntroChords: IntroChordDetail[] = intros.map(
    (section, ordinal) => {
      const at = atOf.get(section) as number;
      const previous = sections[at - 1];
      const next = sections[at + 1];
      const sharedSymbols: string[] = [];
      const introOnlySymbols: string[] = [];
      const seen = new Set<string>();
      section.chords.forEach((symbol, i) => {
        const identity = section.chordIdentities[i];
        if (seen.has(identity)) return;
        seen.add(identity);
        const use = chordUses.get(identity) as IntroChordUse;
        if (use.restCount > 0) sharedSymbols.push(symbol);
        else introOnlySymbols.push(symbol);
      });
      const later = sections
        .slice(at + 1)
        .filter((s) => !s.isIntro && s.chords.length > 0);
      const sequence = section.chordIdentities;
      return {
        introOrdinal: ordinal,
        sectionIndex: section.index,
        chords: [...section.chords],
        distinctChords: seen.size,
        sharedSymbols,
        introOnlySymbols,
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
        sequencePrefixOfLaterCount:
          sequence.length === 0
            ? null
            : later.filter(
                (s) =>
                  s.chordIdentities.length >= sequence.length &&
                  sequence.every(
                    (identity, i) => s.chordIdentities[i] === identity,
                  ),
              ).length,
        sequenceEqualsLaterCount:
          sequence.length === 0
            ? null
            : later.filter(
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
    perIntroKey,
    distinctKeys: [...keyUses.values()].sort(
      (a, b) => b.count - a.count || a.key.localeCompare(b.key),
    ),
    introsStatingKey: intros.filter((s) => s.key !== null).length,
    introsSameKeyAsNext: perIntroKey.filter(
      (detail) => detail.relationToNext === "same-as-written",
    ).length,
    introsDifferentTonicFromNext: perIntroKey.filter(
      (detail) => detail.relationToNext === "different-tonic",
    ).length,
    perIntroChords,
    chordUses: [...chordUses.values()]
      .sort(
        (a, b) =>
          b.introCount + b.restCount - (a.introCount + a.restCount) ||
          a.identity.localeCompare(b.identity),
      )
      .slice(0, MAX_INTRO_CHORDS_LISTED),
    distinctIntroChords: introChordUses.length,
    sharedChordCount: introChordUses.filter((use) => use.restCount > 0)
      .length,
    introOnlyChordCount: introChordUses.filter((use) => use.restCount === 0)
      .length,
    introsStatingChords: intros.filter((s) => s.chords.length > 0).length,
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
  introOrdinal: number;
  sectionIndex: number;
  value: number | null;
  /** Next section's value minus this intro's, where both stated. */
  deltaToNext: number | null;
  directionToNext: ContrastDirection;
  /** This intro's value minus the previous section's. */
  deltaFromPrevious: number | null;
  directionFromPrevious: ContrastDirection;
}

export interface NumericContrast {
  statedIntros: number;
  statedNonIntros: number;
  introMean: number | null;
  nonIntroMean: number | null;
  /** Intro mean minus non-intro mean, where both exist. */
  difference: number | null;
  /** Intro mean over non-intro mean, where both exist. */
  ratio: number | null;
  introMin: number | null;
  introMax: number | null;
  perIntro: NumericContrastDetail[];
}

function buildNumericContrast(
  sections: readonly IntroSection[],
  pick: (section: IntroSection) => number | null,
): NumericContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  const introValues = intros
    .map(pick)
    .filter((v): v is number => v !== null);
  const nonIntroValues = sections
    .filter((s) => !s.isIntro)
    .map(pick)
    .filter((v): v is number => v !== null);
  const introMeanRaw = meanRaw(introValues);
  const nonIntroMeanRaw = meanRaw(nonIntroValues);
  return {
    statedIntros: introValues.length,
    statedNonIntros: nonIntroValues.length,
    introMean: mean(introValues),
    nonIntroMean: mean(nonIntroValues),
    difference:
      introMeanRaw === null || nonIntroMeanRaw === null
        ? null
        : round4(introMeanRaw - nonIntroMeanRaw),
    ratio:
      introMeanRaw === null || nonIntroMeanRaw === null ||
      nonIntroMeanRaw === 0
        ? null
        : round4(introMeanRaw / nonIntroMeanRaw),
    introMin: introValues.length === 0 ? null : Math.min(...introValues),
    introMax: introValues.length === 0 ? null : Math.max(...introValues),
    perIntro: intros.map((section, ordinal) => {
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
        introOrdinal: ordinal,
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
  introOrdinal: number;
  sectionIndex: number;
  value: string | null;
  relationToPrevious: AttributionRelation;
  relationToNext: AttributionRelation;
  /** True when no non-intro section states this value. */
  introOnlyValue: boolean | null;
}

export interface AttributionContrast {
  statedIntros: number;
  distinctIntroValues: string[];
  introsWithIntroOnlyValue: number;
  perIntro: AttributionDetail[];
}

function buildAttribution(
  sections: readonly IntroSection[],
  pick: (section: IntroSection) => string | null,
  pickKey: (section: IntroSection) => string | null,
): AttributionContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  const restKeys = new Set(
    sections
      .filter((s) => !s.isIntro)
      .map(pickKey)
      .filter((key): key is string => key !== null),
  );
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  const perIntro = intros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const key = pickKey(section);
    return {
      introOrdinal: ordinal,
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
      introOnlyValue: key === null ? null : !restKeys.has(key),
    };
  });
  const distinctIntroValues: string[] = [];
  for (const section of intros) {
    const value = pick(section);
    if (value !== null && !distinctIntroValues.includes(value)) {
      distinctIntroValues.push(value);
    }
  }
  return {
    statedIntros: intros.filter((s) => pick(s) !== null).length,
    distinctIntroValues,
    introsWithIntroOnlyValue: perIntro.filter(
      (detail) => detail.introOnlyValue === true,
    ).length,
    perIntro,
  };
}

export interface IntroNameUse {
  name: string;
  /** Sections stating this name, split by intro / rest. */
  introCount: number;
  restCount: number;
}

export interface IntroNameDetail {
  introOrdinal: number;
  sectionIndex: number;
  names: string[];
  /** Names also stated in non-intro sections / stated nowhere else. */
  sharedNames: string[];
  introOnlyNames: string[];
  /** Names the next section states that this intro does not. */
  enteringAtNext: string[] | null;
  /** Names this intro states that the next section does not. */
  leavingAtNext: string[] | null;
}

export interface NameContrast {
  statedIntros: number;
  distinctIntroNames: number;
  /** Distinct intro names also stated elsewhere / nowhere else, as stated. */
  sharedNameCount: number;
  introOnlyNameCount: number;
  uses: IntroNameUse[];
  perIntro: IntroNameDetail[];
}

function buildNameContrast(
  sections: readonly IntroSection[],
  pickNames: (section: IntroSection) => string[],
  pickKeys: (section: IntroSection) => string[],
): NameContrast {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  const uses = new Map<string, IntroNameUse>();
  for (const section of sections) {
    pickNames(section).forEach((name, i) => {
      const key = pickKeys(section)[i];
      let use = uses.get(key);
      if (use === undefined) {
        use = { name, introCount: 0, restCount: 0 };
        uses.set(key, use);
      }
      if (section.isIntro) use.introCount += 1;
      else use.restCount += 1;
    });
  }
  const introUses = [...uses.values()].filter((use) => use.introCount > 0);
  const perIntro = intros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const next = sections[at + 1];
    const names = pickNames(section);
    const keys = pickKeys(section);
    const sharedNames: string[] = [];
    const introOnlyNames: string[] = [];
    names.forEach((name, i) => {
      const use = uses.get(keys[i]) as IntroNameUse;
      if (use.restCount > 0) sharedNames.push(name);
      else introOnlyNames.push(name);
    });
    const nextNames = next === undefined ? null : pickNames(next);
    const nextKeys = next === undefined ? null : pickKeys(next);
    return {
      introOrdinal: ordinal,
      sectionIndex: section.index,
      names: [...names],
      sharedNames,
      introOnlyNames,
      enteringAtNext:
        nextNames === null || nextKeys === null || nextNames.length === 0
          ? null
          : nextNames.filter((_name, i) => !keys.includes(nextKeys[i])),
      leavingAtNext:
        nextNames === null || nextKeys === null || nextNames.length === 0
          ? null
          : names.filter((_name, i) => !nextKeys.includes(keys[i])),
    };
  });
  return {
    statedIntros: intros.filter((s) => pickNames(s).length > 0).length,
    distinctIntroNames: introUses.length,
    sharedNameCount: introUses.filter((use) => use.restCount > 0).length,
    introOnlyNameCount: introUses.filter((use) => use.restCount === 0)
      .length,
    uses: [...uses.values()]
      .sort(
        (a, b) =>
          b.introCount + b.restCount - (a.introCount + a.restCount) ||
          a.name.localeCompare(b.name),
      )
      .slice(0, MAX_INTRO_NAMES_LISTED),
    perIntro,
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

function buildContrast(sections: readonly IntroSection[]): ContrastReading {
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
/* What follows each intro                                             */
/* ------------------------------------------------------------------ */

export interface IntroFollowDetail {
  introOrdinal: number;
  sectionIndex: number;
  next: IntroNeighborRef | null;
  /** True when the next section's kind stood earlier in the song. */
  nextIsReturn: boolean | null;
  /** True when the next section's kind arrives there first. */
  nextIsFirstAppearance: boolean | null;
  /** Kinds whose first appearance stands after this intro. */
  kindsFirstAppearingAfter: SectionKindName[];
  /** True when this intro closes the written sequence. */
  closesSong: boolean;
}

export interface FollowReading {
  perIntro: IntroFollowDetail[];
  introsFollowedByVerse: number;
  introsFollowedByChorusLike: number;
  introsFollowedByIntro: number;
  introsFollowedByBridge: number;
  introsFollowedByOutro: number;
  introsClosingSong: number;
  /** Next-section kinds, counted, in first-appearance order. */
  nextKindCounts: { kind: SectionKindName; count: number }[];
}

function buildFollow(sections: readonly IntroSection[]): FollowReading {
  const firstAppearance = new Map<string, number>();
  sections.forEach((section, at) => {
    const key = kindKeyOf(section);
    if (!firstAppearance.has(key)) firstAppearance.set(key, at);
  });
  // Kinds first appearing strictly after each position, built once
  // from the back so many intros stay linear.
  const kindsAfterAt: SectionKindName[][] = new Array(sections.length);
  {
    const suffix: SectionKindName[] = [];
    for (let at = sections.length - 1; at >= 0; at--) {
      kindsAfterAt[at] = [...suffix];
      if (
        firstAppearance.get(kindKeyOf(sections[at])) === at &&
        !suffix.includes(sections[at].kind)
      ) {
        suffix.unshift(sections[at].kind);
      }
    }
  }
  const perIntro: IntroFollowDetail[] = [];
  const nextKindCounts = new Map<SectionKindName, number>();
  sections.forEach((section, at) => {
    if (!section.isIntro) return;
    const next = sections[at + 1];
    if (next !== undefined) {
      nextKindCounts.set(next.kind, (nextKindCounts.get(next.kind) ?? 0) + 1);
    }
    const kindsAfter = kindsAfterAt[at];
    perIntro.push({
      introOrdinal: perIntro.length,
      sectionIndex: section.index,
      next: neighborRef(next),
      nextIsReturn:
        next === undefined
          ? null
          : (firstAppearance.get(kindKeyOf(next)) as number) < at + 1,
      nextIsFirstAppearance:
        next === undefined
          ? null
          : firstAppearance.get(kindKeyOf(next)) === at + 1,
      kindsFirstAppearingAfter: kindsAfter,
      closesSong: next === undefined,
    });
  });
  const followedBy = (matches: (kind: SectionKindName) => boolean) =>
    perIntro.filter(
      (detail) => detail.next !== null && matches(detail.next.kind),
    ).length;
  return {
    perIntro,
    introsFollowedByVerse: followedBy((kind) => kind === "verse"),
    introsFollowedByChorusLike: followedBy((kind) => CHORUS_LIKE.has(kind)),
    introsFollowedByIntro: followedBy((kind) => kind === "intro"),
    introsFollowedByBridge: followedBy((kind) => kind === "bridge"),
    introsFollowedByOutro: followedBy((kind) => kind === "outro"),
    introsClosingSong: perIntro.filter((detail) => detail.closesSong).length,
    nextKindCounts: [...nextKindCounts.entries()].map(([kind, count]) => ({
      kind,
      count,
    })),
  };
}

/* ------------------------------------------------------------------ */
/* Returns: later intros, and intro material later in the song         */
/* ------------------------------------------------------------------ */

export type IntroWordingRelation =
  | "exact"
  | "normalized-equal"
  | "shared-words"
  | "no-shared-words"
  | "unstated";

export interface IntroReturn {
  introOrdinal: number;
  sectionIndex: number;
  label: string;
  /** Wording against the first intro, at both depths. */
  wordingRelation: IntroWordingRelation;
  sharedDistinctWords: number | null;
  wordEditDistance: number | null;
  /** Bars against the first intro, where both stated. */
  barsDifference: number | null;
  keyRelationToFirst: KeyRelation;
  /** Chord identities shared with / new against the first intro. */
  sharedChordCount: number | null;
  newChordCount: number | null;
  sharedInstrumentCount: number | null;
  newInstrumentCount: number | null;
  voiceRelationToFirst: AttributionRelation;
  intensityDifference: number | null;
}

export interface IntroMaterialReturn {
  introOrdinal: number;
  sectionIndex: number;
  /** Later non-intro sections carrying the exact wording. */
  exactWordingReturnCount: number;
  exactWordingReturns: IntroNeighborRef[];
  /** Later non-intro sections carrying the normalized wording. */
  normalizedWordingReturnCount: number;
  /** Later non-intro sections opening with the intro chord sequence. */
  chordSequenceReturnCount: number;
  chordSequenceReturns: IntroNeighborRef[];
}

function buildIntroReturns(sections: readonly IntroSection[]): IntroReturn[] {
  const intros = sections.filter((s) => s.isIntro);
  const first = intros[0];
  if (first === undefined) return [];
  const relation = (
    a: string | null,
    b: string | null,
  ): AttributionRelation =>
    a === null || b === null ? "unstated" : a === b ? "same" : "different";
  return intros.map((section, ordinal) => {
    const firstWords = new Set(first.words);
    const words = new Set(section.words);
    const shared = [...words].filter((word) => firstWords.has(word)).length;
    const wordingRelation: IntroWordingRelation =
      first.words.length === 0 || section.words.length === 0
        ? "unstated"
        : first.lines.join("\n") === section.lines.join("\n")
          ? "exact"
          : first.words.join(" ") === section.words.join(" ")
            ? "normalized-equal"
            : shared > 0
              ? "shared-words"
              : "no-shared-words";
    const firstChords = new Set(first.chordIdentities);
    const chords = new Set(section.chordIdentities);
    const firstInstruments = new Set(first.instrumentKeys);
    const instruments = new Set(section.instrumentKeys);
    return {
      introOrdinal: ordinal,
      sectionIndex: section.index,
      label: section.label,
      wordingRelation,
      sharedDistinctWords:
        first.words.length === 0 || section.words.length === 0
          ? null
          : shared,
      wordEditDistance:
        first.words.length === 0 || section.words.length === 0
          ? null
          : wordEditDistance(first.words, section.words),
      barsDifference:
        first.bars === null || section.bars === null
          ? null
          : round4(section.bars - first.bars),
      keyRelationToFirst: keyRelationOf(first.parsedKey, section.parsedKey),
      sharedChordCount:
        first.chords.length === 0 || section.chords.length === 0
          ? null
          : [...chords].filter((id) => firstChords.has(id)).length,
      newChordCount:
        first.chords.length === 0 || section.chords.length === 0
          ? null
          : [...chords].filter((id) => !firstChords.has(id)).length,
      sharedInstrumentCount:
        first.instruments.length === 0 || section.instruments.length === 0
          ? null
          : [...instruments].filter((key) => firstInstruments.has(key))
              .length,
      newInstrumentCount:
        first.instruments.length === 0 || section.instruments.length === 0
          ? null
          : [...instruments].filter((key) => !firstInstruments.has(key))
              .length,
      voiceRelationToFirst: relation(first.voiceKey, section.voiceKey),
      intensityDifference:
        first.intensity === null || section.intensity === null
          ? null
          : round4(section.intensity - first.intensity),
    };
  });
}

function buildMaterialReturns(
  sections: readonly IntroSection[],
): IntroMaterialReturn[] {
  const atOf = new Map(sections.map((s, i) => [s, i]));
  const intros = sections.filter((s) => s.isIntro);
  return intros.map((section, ordinal) => {
    const at = atOf.get(section) as number;
    const later = sections
      .slice(at + 1)
      .filter((s) => !s.isIntro);
    const exact =
      section.words.length === 0
        ? []
        : later.filter(
            (s) =>
              s.words.length > 0 &&
              s.lines.join("\n") === section.lines.join("\n"),
          );
    const normalized =
      section.words.length === 0
        ? []
        : later.filter(
            (s) =>
              s.words.length > 0 &&
              s.words.join(" ") === section.words.join(" "),
          );
    const chordReturns =
      section.chordIdentities.length === 0
        ? []
        : later.filter(
            (s) =>
              s.chordIdentities.length >= section.chordIdentities.length &&
              section.chordIdentities.every(
                (identity, i) => s.chordIdentities[i] === identity,
              ),
          );
    const refs = (list: readonly IntroSection[]) =>
      list
        .slice(0, MAX_INTRO_RETURNS_LISTED)
        .map((s) => neighborRef(s) as IntroNeighborRef);
    return {
      introOrdinal: ordinal,
      sectionIndex: section.index,
      exactWordingReturnCount: exact.length,
      exactWordingReturns: refs(exact),
      normalizedWordingReturnCount: normalized.length,
      chordSequenceReturnCount: chordReturns.length,
      chordSequenceReturns: refs(chordReturns),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedIntroShape {
  id: string;
  name: string;
  /** Operational definition, stated exactly as matched. */
  definition: string;
}

export const NAMED_INTRO_SHAPES: readonly NamedIntroShape[] = [
  {
    id: "no-intro",
    name: "No labeled intro",
    definition: "No section is labeled intro, introduction, or opening.",
  },
  {
    id: "single-intro",
    name: "Single intro",
    definition: "Exactly one section is labeled intro.",
  },
  {
    id: "multiple-intros",
    name: "Multiple intros",
    definition: "Two or more sections are labeled intro.",
  },
  {
    id: "intro-opens-song",
    name: "Intro opens the song",
    definition: "The first written section is an intro.",
  },
  {
    id: "intro-only-section",
    name: "Intro is the only section",
    definition: "The sequence states one section and it is an intro.",
  },
  {
    id: "opening-intro-run",
    name: "Opening intro run",
    definition: "Two or more intros stand consecutively at the opening.",
  },
  {
    id: "consecutive-intros",
    name: "Consecutive intros",
    definition: "Two intros stand with no section between them.",
  },
  {
    id: "intro-after-other-sections",
    name: "Intro after other sections",
    definition: "The first intro arrives after at least one other section.",
  },
  {
    id: "intro-reprise",
    name: "Intro reprise",
    definition:
      "An intro arrives after a non-intro section, with an earlier intro before it.",
  },
  {
    id: "intro-closes-song",
    name: "Intro closes the song",
    definition: "The last written section is an intro.",
  },
  {
    id: "intro-before-verse",
    name: "Intro before a verse",
    definition: "An intro stands immediately before a verse.",
  },
  {
    id: "intro-before-chorus-like",
    name: "Intro before a chorus-like section",
    definition:
      "An intro stands immediately before a chorus, hook, or refrain.",
  },
  {
    id: "intro-and-outro-bookends",
    name: "Intro and outro bookends",
    definition:
      "The first section is an intro and the last section is an outro.",
  },
  {
    id: "intro-with-wording",
    name: "Intro with stated wording",
    definition: "At least one intro states wording.",
  },
  {
    id: "intro-without-stated-wording",
    name: "Intro without stated wording",
    definition: "Every intro states no wording.",
  },
  {
    id: "first-wording-in-intro",
    name: "First wording in the intro",
    definition: "The first section stating wording is an intro.",
  },
  {
    id: "title-words-in-intro",
    name: "Title words in the intro",
    definition:
      "A stated title has at least one word standing in intro wording.",
  },
  {
    id: "title-phrase-in-intro",
    name: "Title phrase in the intro",
    definition:
      "The whole normalized stated title stands in one intro's wording.",
  },
  {
    id: "one-bar-intro",
    name: "One-bar intro",
    definition: "An intro states one bar.",
  },
  {
    id: "two-bar-intro",
    name: "Two-bar intro",
    definition: "An intro states two bars.",
  },
  {
    id: "four-bar-intro",
    name: "Four-bar intro",
    definition: "An intro states four bars.",
  },
  {
    id: "eight-bar-intro",
    name: "Eight-bar intro",
    definition: "An intro states eight bars.",
  },
  {
    id: "intro-longer-than-next",
    name: "Intro longer than the next section",
    definition:
      "An intro states more bars than the section after it states.",
  },
  {
    id: "intro-shorter-than-next",
    name: "Intro shorter than the next section",
    definition:
      "An intro states fewer bars than the section after it states.",
  },
  {
    id: "same-key-into-next",
    name: "Same key into the next section",
    definition:
      "An intro's stated key matches the next section's as written.",
  },
  {
    id: "key-change-out-of-intro",
    name: "Key change out of the intro",
    definition:
      "An intro's stated tonic differs from the next section's tonic.",
  },
  {
    id: "intensity-rises-out-of-intro",
    name: "Intensity rises out of the intro",
    definition:
      "The section after an intro states a higher intensity than the intro.",
  },
  {
    id: "intensity-falls-out-of-intro",
    name: "Intensity falls out of the intro",
    definition:
      "The section after an intro states a lower intensity than the intro.",
  },
  {
    id: "layers-enter-after-intro",
    name: "Layers enter after the intro",
    definition:
      "The section after an intro states more layers than the intro.",
  },
  {
    id: "intro-wording-returns-later",
    name: "Intro wording returns later",
    definition:
      "A later non-intro section carries an intro's normalized wording.",
  },
  {
    id: "intro-chords-return-later",
    name: "Intro chords return later",
    definition:
      "A later non-intro section opens with an intro's chord sequence.",
  },
  {
    id: "repeated-intro",
    name: "Repeated intro",
    definition: "An intro states a repeat count above one play.",
  },
];

function buildShapes(
  sections: readonly IntroSection[],
  placement: PlacementReading,
  length: LengthReading,
  wording: WordingReading,
  harmony: HarmonyReading,
  contrast: ContrastReading,
  follow: FollowReading,
  materialReturns: readonly IntroMaterialReturn[],
): NamedIntroShape[] {
  const intros = sections.filter((s) => s.isIntro);
  const matched = new Set<string>();
  const add = (id: string, condition: boolean) => {
    if (condition) matched.add(id);
  };
  add("no-intro", sections.length > 0 && intros.length === 0);
  add("single-intro", intros.length === 1);
  add("multiple-intros", intros.length >= 2);
  add("intro-opens-song", sections[0]?.isIntro === true);
  add(
    "intro-only-section",
    sections.length === 1 && sections[0].isIntro,
  );
  add("opening-intro-run", placement.openingRunLength >= 2);
  add("consecutive-intros", placement.consecutivePairs > 0);
  add(
    "intro-after-other-sections",
    intros.length > 0 && !sections[0].isIntro,
  );
  add(
    "intro-reprise",
    (() => {
      let seenIntro = false;
      let seenNonIntroAfterIntro = false;
      for (const section of sections) {
        if (section.isIntro) {
          if (seenNonIntroAfterIntro) return true;
          seenIntro = true;
        } else if (seenIntro) {
          seenNonIntroAfterIntro = true;
        }
      }
      return false;
    })(),
  );
  add(
    "intro-closes-song",
    sections.length > 0 && sections[sections.length - 1].isIntro,
  );
  add("intro-before-verse", follow.introsFollowedByVerse > 0);
  add("intro-before-chorus-like", follow.introsFollowedByChorusLike > 0);
  add(
    "intro-and-outro-bookends",
    sections.length >= 2 &&
      sections[0].isIntro &&
      sections[sections.length - 1].kind === "outro",
  );
  add("intro-with-wording", wording.introsWithWording > 0);
  add(
    "intro-without-stated-wording",
    intros.length > 0 && wording.introsWithWording === 0,
  );
  add("first-wording-in-intro", wording.firstWordingIsIntro === true);
  add(
    "title-words-in-intro",
    (wording.title.titleWordsInIntros ?? 0) > 0,
  );
  add("title-phrase-in-intro", wording.title.titlePhraseInIntro === true);
  add("one-bar-intro", length.oneBarCount > 0);
  add("two-bar-intro", length.twoBarCount > 0);
  add("four-bar-intro", length.fourBarCount > 0);
  add("eight-bar-intro", length.eightBarCount > 0);
  let longer = false;
  let shorter = false;
  sections.forEach((section, at) => {
    const next = sections[at + 1];
    if (!section.isIntro || next === undefined) return;
    if (section.bars === null || next.bars === null) return;
    if (section.bars > next.bars) longer = true;
    if (section.bars < next.bars) shorter = true;
  });
  add("intro-longer-than-next", longer);
  add("intro-shorter-than-next", shorter);
  add("same-key-into-next", harmony.introsSameKeyAsNext > 0);
  add("key-change-out-of-intro", harmony.introsDifferentTonicFromNext > 0);
  add(
    "intensity-rises-out-of-intro",
    contrast.intensity.perIntro.some(
      (detail) => detail.directionToNext === "rising",
    ),
  );
  add(
    "intensity-falls-out-of-intro",
    contrast.intensity.perIntro.some(
      (detail) => detail.directionToNext === "falling",
    ),
  );
  add(
    "layers-enter-after-intro",
    contrast.layers.perIntro.some(
      (detail) => detail.directionToNext === "rising",
    ),
  );
  add(
    "intro-wording-returns-later",
    materialReturns.some((entry) => entry.normalizedWordingReturnCount > 0),
  );
  add(
    "intro-chords-return-later",
    materialReturns.some((entry) => entry.chordSequenceReturnCount > 0),
  );
  add("repeated-intro", intros.some((s) => s.repeatCount > 1));
  return NAMED_INTRO_SHAPES.filter((shape) => matched.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface IntroReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: IntroSection[];
  /** The intro sections, in sequence order. */
  intros: IntroSection[];
  unread: UnreadIntroInput[];
  sectionCount: number;
  introCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  expandedIntroCount: number;
  context: IntroContext;
  placement: PlacementReading;
  entry: EntryReading;
  length: LengthReading;
  wording: WordingReading;
  harmony: HarmonyReading;
  contrast: ContrastReading;
  follow: FollowReading;
  /** Each intro against the first stated intro. */
  returns: IntroReturn[];
  /** Intro wording/chords carried by later non-intro sections. */
  materialReturns: IntroMaterialReturn[];
  /** Named shapes matched exactly, all of them. */
  shapes: NamedIntroShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeIntro(
  input: readonly IntroInput[] | string,
  options: IntroOptions = {},
): IntroReading {
  const normalized = normalize(input);
  const { sections, unread, truncated, requestedSections } = normalized;
  const resolved = resolveOptions(options);
  const assumptions = [...resolved.assumptions, ...normalized.assumptions];
  const intros = sections.filter((s) => s.isIntro);
  const requestedLengths = options.phraseWordLengths ?? [2, 3, 4];
  const context = buildContext(sections);
  const placement = buildPlacement(sections, resolved);
  const entry = buildEntry(sections, resolved);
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
        `${MAX_INTRO_PHRASE_WORDS_READ} phrase positions read; later ` +
        "intro wording was counted in the word totals only.",
    );
  }
  const truncatedWords = sections.filter((s) => s.wordsTruncated).length;
  if (truncatedWords > 0) {
    assumptions.push(
      `${truncatedWords} section${truncatedWords === 1 ? "" : "s"} carried ` +
        `more than ${MAX_INTRO_WORDS_PER_SECTION} words; wording ` +
        "comparisons read the words kept, and stated word counts " +
        "carry the whole.",
    );
  }
  const truncatedChords = sections.filter((s) => s.chordsTruncated).length;
  if (truncatedChords > 0) {
    assumptions.push(
      `${truncatedChords} section${truncatedChords === 1 ? "" : "s"} stated ` +
        `more than ${MAX_INTRO_CHORDS_PER_SECTION} chords; chord ` +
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
    intros.some((s) => s.words.length > 0) &&
    !sections.some((s) => !s.isIntro && s.words.length > 0)
  ) {
    assumptions.push(
      "No non-intro wording was stated, so which intro words " +
        "return later was not read.",
    );
  }
  const harmony = buildHarmony(sections);
  const contrast = buildContrast(sections);
  const follow = buildFollow(sections);
  const returns = buildIntroReturns(sections);
  const materialReturns = buildMaterialReturns(sections);
  const shapes = buildShapes(
    sections, placement, length, wording, harmony, contrast, follow,
    materialReturns,
  );
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );
  const expandedIntroCount = intros.reduce(
    (sum, s) => sum + s.repeatCount, 0,
  );

  let label: string;
  if (sections.length === 0) {
    label = "No sections to read; unread input is counted as given.";
  } else if (intros.length === 0) {
    label =
      `${sections.length} stated ` +
      `${sections.length === 1 ? "section" : "sections"} and no section ` +
      "labeled intro; nothing was promoted to an intro by standing " +
      "first or by its wording.";
  } else {
    const first = placement.intros[0];
    const firstSection = intros[0];
    label =
      `${sections.length} stated sections with ${intros.length} ` +
      `${intros.length === 1 ? "intro" : "intros"}; the first, ` +
      `"${firstSection.label}", stands at position ` +
      `${first.sectionsBefore + 1} of ${sections.length}` +
      (firstSection.bars !== null
        ? ` stating ${firstSection.bars} ` +
          `${firstSection.bars === 1 ? "bar" : "bars"}`
        : "") +
      (first.previous !== null && first.next !== null
        ? `, between ${first.previous.label} and ${first.next.label}`
        : first.previous !== null
          ? `, after ${first.previous.label} at the close`
          : first.next !== null
            ? `, opening before ${first.next.label}`
            : "") +
      (shapes.length > 0
        ? `; the sequence matches ${shapes.map((s) => s.name).join(", ")}`
        : "") +
      "; placement and entry are described, not graded.";
  }

  return {
    requestedSections,
    truncated,
    sections,
    intros,
    unread,
    sectionCount: sections.length,
    introCount: intros.length,
    expandedSectionCount,
    expandedIntroCount,
    context,
    placement,
    entry,
    length,
    wording,
    harmony,
    contrast,
    follow,
    returns,
    materialReturns,
    shapes,
    assumptions,
    label,
  };
}

/** Shorter names for describeIntro. */
export const describeIntroDepth = describeIntro;
export const describeSongIntro = describeIntro;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedIntro {
  sections: IntroSectionObject[];
  unread: UnreadIntroInput[];
  /** True when an expansion listed fewer sections than counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: IntroSection): IntroSectionObject {
  const object: IntroSectionObject = { label: section.label };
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
export function expandIntroRepeats(
  input: readonly IntroInput[] | string,
): TransformedIntro {
  const reading = describeIntro(input);
  const sections: IntroSectionObject[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_INTRO_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_INTRO_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections, ` +
      `${reading.expandedIntroCount} of them intro plays` +
      (truncated ? `; the first ${sections.length} are listed` : "") +
      ".",
  };
}

export interface IntroComparison {
  sectionCounts: [number, number];
  introCounts: [number, number];
  sameIntroCount: boolean;
  /** First intro position shares; difference is second − first. */
  firstIntroPositionShares: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Known intro bar totals, labeled known where incomplete. */
  knownIntroBars: {
    first: number;
    second: number;
    difference: number;
  };
  /**
   * Known played bars before the first non-intro section on each
   * side; null where a side states no non-intro section.
   */
  knownLeadInBars: {
    first: number | null;
    second: number | null;
    difference: number | null;
  };
  /** Kind after the first intro on each side. */
  nextKindAfterFirstIntro: [
    SectionKindName | null,
    SectionKindName | null,
  ];
  /** Intro-only words both readings list, in word order. */
  sharedIntroOnlyWords: string[];
  /** Named shape ids matched on one side only. */
  shapesOnlyFirst: string[];
  shapesOnlySecond: string[];
  label: string;
}

export function compareIntros(
  first: readonly IntroInput[] | string,
  second: readonly IntroInput[] | string,
  options: IntroOptions = {},
): IntroComparison {
  const a = describeIntro(first, options);
  const b = describeIntro(second, options);
  const shareA = a.placement.firstPositionShare;
  const shareB = b.placement.firstPositionShare;
  const leadA = a.entry.firstNonIntro.leadIn?.bars.knownValue ?? null;
  const leadB = b.entry.firstNonIntro.leadIn?.bars.knownValue ?? null;
  const bOnlyWords = new Set(b.wording.introOnlyWords.map((use) => use.word));
  const sharedIntroOnlyWords = a.wording.introOnlyWords
    .map((use) => use.word)
    .filter((word) => bOnlyWords.has(word))
    .sort();
  const aShapes = new Set(a.shapes.map((shape) => shape.id));
  const bShapes = new Set(b.shapes.map((shape) => shape.id));
  const label =
    a.introCount === 0 || b.introCount === 0
      ? "One side states no intro; the other is counted as given, " +
        "and nothing was promoted on either side."
      : a.introCount === b.introCount
        ? `Both sides state ${a.introCount} ` +
          `${a.introCount === 1 ? "intro" : "intros"}; placement, ` +
          "entry, and wording are compared, not graded."
        : `The first side states ${a.introCount} ` +
          `${a.introCount === 1 ? "intro" : "intros"} and the second ` +
          `${b.introCount}; the sequences are compared, not graded.`;
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    introCounts: [a.introCount, b.introCount],
    sameIntroCount: a.introCount === b.introCount,
    firstIntroPositionShares: {
      first: shareA,
      second: shareB,
      difference:
        shareA === null || shareB === null ? null : round4(shareB - shareA),
    },
    knownIntroBars: {
      first: a.length.measures.bars.knownIntroTotal,
      second: b.length.measures.bars.knownIntroTotal,
      difference: round4(
        b.length.measures.bars.knownIntroTotal -
          a.length.measures.bars.knownIntroTotal,
      ),
    },
    knownLeadInBars: {
      first: leadA,
      second: leadB,
      difference:
        leadA === null || leadB === null ? null : round4(leadB - leadA),
    },
    nextKindAfterFirstIntro: [
      a.follow.perIntro[0]?.next?.kind ?? null,
      b.follow.perIntro[0]?.next?.kind ?? null,
    ],
    sharedIntroOnlyWords,
    shapesOnlyFirst: [...aShapes].filter((id) => !bShapes.has(id)),
    shapesOnlySecond: [...bShapes].filter((id) => !aShapes.has(id)),
    label,
  };
}
