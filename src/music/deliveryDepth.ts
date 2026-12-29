// VersoPad delivery depth (wave 20, lane 7).
//
// Descriptive reading of vocal delivery as the writer stated it, cue
// by cue (a cue is usually a line or a section, but may be any stated
// moment): the mode (sung, rapped, spoken, whispered, shouted, a
// sung-rap hybrid, or the writer's own word kept verbatim), a volume
// word and a pace word on stated ordinal tables, a register word, an
// articulation word, a layering word (solo, doubled, harmony,
// call-and-response, …), tone words and stated effects kept verbatim,
// a persona or voice where named, written emphasis and ad-lib marks,
// and the length of the cue where that was written down. Each facet
// is read as its own sequence — uses, runs, switches, transitions,
// returns — the facets are then read together as a per-cue signature
// and as adjacent-cue contrast steps (how many facets change at a
// step, and by how many table steps the ordinal facets move), and
// cues are grouped by label, section kind, section, voice, and
// persona. Which named shapes the stated delivery traces exactly is
// reported, all of them, with none declared the song's identity.
//
// This is the stated-direction companion to the neighbouring
// modules, not a restatement of them: music/energyDepth.ts reads
// numeric energy, dynamics markings, tempo, and layers as arcs;
// music/flowDepth.ts reads phrasing, breath marks, and density;
// music/melodyDepth.ts reads pitch; music/rehearsalScore.ts reads
// performed onsets against the grid. Here the subject is the
// delivery direction itself — how the voice is asked to carry each
// cue, and how that ask changes, holds, and returns across the song.
//
// Nothing here ranks a delivery. A song whispered from first cue to
// last, one that switches mode at every line, one whose volume falls
// while its pace rises, and one with a single stated cue are all
// ordinary choices with traditions behind them; this module names
// the facets and the counts and leaves the writing to the writer.
// There is no target mode, no required contrast, and no verdict on
// where a switch falls.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts,
// music/rhythmDepth.ts, music/structureDepth.ts,
// music/hookDepth.ts, music/energyDepth.ts, and
// music/flowDepth.ts):
//   - Delivery is read only where stated. A section kind or label
//     states no delivery: a chorus with no stated direction is
//     unstated here, never filled in from what choruses usually do,
//     and lyric wording is never converted into a mode. A cue with
//     no stated facet is counted as unstated, not dropped.
//   - Known delivery words are read through the alias tables below,
//     stated in full so every canonical value can be checked
//     against them. A word outside the tables is kept verbatim as a
//     custom value, never forced into the nearest known word.
//   - Volume and pace words keep the ordinal order of their tables
//     (very-soft … full-voice; half-time … triple-time). A step is
//     one word to the next in that table; it is not a loudness in
//     decibels, not a tempo, and the gaps between words claim no
//     equal size. Dynamics markings (p, mf, ff) and BPM belong to
//     energyDepth and are not read as volume or pace here.
//   - Tone words, effect names, personas, voices, and freeform
//     directions are kept verbatim and counted as written; none is
//     converted into a value, and a stated effect claims nothing
//     about how a mix would sound.
//   - Written marks are read as marks: ALL-CAPS words and *marked*
//     words in lyric text are counted as written emphasis, and
//     (parenthetical) text as a written ad-lib. They describe the
//     page, not a performed loudness or a second voice in a room.
//   - Lengths are read only where stated. A length-weighted share
//     needs every cue's length in that unit and is null otherwise,
//     with the known part reported separately; no default line or
//     section length is assumed. Repeat counts state total plays;
//     the written cues are the reading's subject and the expansion
//     is available from expandDeliveryRepeats, never silently
//     substituted.
//   - Named shapes are exact matches under the stated operational
//     definitions, all of them listed; a match says the stated
//     delivery has that shape and claims nothing about genre,
//     origin, or intent. Unread input is counted and named with
//     reasons, never silently dropped. Performed delivery — how a
//     take actually sounded — is a performance fact this reading
//     does not model.

import { classifySectionLabel, type SectionKindName } from "./structureDepth";

export type { SectionKindName };

/** Cues read in one reading; more are counted, not read. */
export const MAX_DELIVERY_CUES = 2048;
/** Cues an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_DELIVERY_CUES = 8192;
/** Contrast steps listed in one reading; the count stays exact. */
export const MAX_DELIVERY_STEPS_LISTED = 256;
/** Groups and facet uses listed; the counts stay exact. */
export const MAX_DELIVERY_GROUPS_LISTED = 128;
/** Tone/effect/direction uses listed; the count stays exact. */
export const MAX_DELIVERY_USES_LISTED = 128;
/** Tone words read from one cue; more are counted, not read. */
export const MAX_TONES_PER_CUE = 32;
/** Effect names read from one cue; more are counted, not read. */
export const MAX_EFFECTS_PER_CUE = 32;
/** Largest repeat count read as stated; beyond it is set aside. */
export const MAX_DELIVERY_REPEAT = 100_000;

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : round4(part / whole);
}

/* ------------------------------------------------------------------ */
/* Delivery word tables                                                */
/* ------------------------------------------------------------------ */

/**
 * One canonical delivery word and the written forms read as it.
 * Matching ignores case, spaces, hyphens, and underscores, so
 * "call and response", "call-and-response", and "call_and_response"
 * are the same stated word. A word in no table is kept verbatim.
 */
export interface DeliveryWord {
  word: string;
  aliases: readonly string[];
}

/** Modes: how the voice carries the cue, as stated. */
export const DELIVERY_MODES: readonly DeliveryWord[] = [
  { word: "sung", aliases: ["singing", "sings", "sing", "vocalised", "vocalized"] },
  { word: "rapped", aliases: ["rapping", "raps", "rap", "rhymed"] },
  {
    word: "sung-rap",
    aliases: ["sung rap", "melodic rap", "half-sung", "half sung", "sing-rap", "rap-sung"],
  },
  { word: "spoken", aliases: ["speaking", "speaks", "talked", "talking", "speech", "narrated", "recited"] },
  { word: "chanted", aliases: ["chanting", "chant", "chanted refrain"] },
  { word: "whispered", aliases: ["whispering", "whispers", "whisper", "hushed voice"] },
  { word: "shouted", aliases: ["shouting", "shouts", "shout", "yelled", "yelling", "yell", "hollered"] },
  { word: "screamed", aliases: ["screaming", "screams", "scream", "shrieked"] },
  { word: "growled", aliases: ["growling", "growls", "growl", "snarled"] },
  { word: "hummed", aliases: ["humming", "hums", "hum"] },
  { word: "scatted", aliases: ["scatting", "scat"] },
  { word: "beatboxed", aliases: ["beatboxing", "beatbox"] },
  { word: "cried", aliases: ["crying", "weeping", "sobbed", "sobbing"] },
  { word: "laughed", aliases: ["laughing", "laughter"] },
  { word: "sighed", aliases: ["sighing", "sigh"] },
];

/**
 * Volume words in their stated ordinal order. The step is a
 * position in this table (barely-audible 0 … full-voice 8): one
 * step is one word to the next, stated here so every delta in the
 * reading can be checked against it. It carries no decibel claim.
 */
export const VOLUME_TABLE: readonly {
  word: string;
  step: number;
  aliases: readonly string[];
}[] = [
  { word: "barely-audible", step: 0, aliases: ["barely audible", "near-silent", "almost silent"] },
  { word: "very-soft", step: 1, aliases: ["very soft", "very quiet", "softest"] },
  { word: "soft", step: 2, aliases: ["quiet", "quietly", "softly", "gentle volume"] },
  { word: "medium-soft", step: 3, aliases: ["medium soft", "moderately soft"] },
  { word: "medium", step: 4, aliases: ["moderate", "medium volume", "conversational volume"] },
  { word: "medium-loud", step: 5, aliases: ["medium loud", "moderately loud"] },
  { word: "loud", step: 6, aliases: ["loudly", "strong volume"] },
  { word: "very-loud", step: 7, aliases: ["very loud", "loudest"] },
  { word: "full-voice", step: 8, aliases: ["full voice", "full-throated", "at full voice", "belting volume"] },
];

/**
 * Pace words in their stated ordinal order (half-time 0 …
 * triple-time 7). Half/double/triple-time are relative to the
 * song's own pulse as the writer stated them; the table orders the
 * words and claims no tempo and no equal gap between steps.
 */
export const PACE_TABLE: readonly {
  word: string;
  step: number;
  aliases: readonly string[];
}[] = [
  { word: "half-time", step: 0, aliases: ["half time", "halftime"] },
  { word: "very-slow", step: 1, aliases: ["very slow", "slowest"] },
  { word: "slow", step: 2, aliases: ["slowly", "unhurried", "dragging pace"] },
  { word: "steady", step: 3, aliases: ["even pace", "measured pace", "regular pace"] },
  { word: "brisk", step: 4, aliases: ["lively pace", "quickening"] },
  { word: "fast", step: 5, aliases: ["quick", "quickly", "rapid", "fast-paced"] },
  { word: "double-time", step: 6, aliases: ["double time", "doubletime", "very fast"] },
  { word: "triple-time", step: 7, aliases: ["triple time", "tripletime", "fastest"] },
];

/** Register words: where in the voice the cue sits, as stated. */
export const REGISTER_WORDS: readonly DeliveryWord[] = [
  { word: "low", aliases: ["deep", "low register", "lower register", "bass register"] },
  { word: "mid", aliases: ["middle", "mid register", "middle register"] },
  { word: "high", aliases: ["upper", "high register", "upper register", "treble register"] },
  { word: "chest", aliases: ["chest voice", "chest-voice"] },
  { word: "mixed", aliases: ["mixed voice", "mix voice", "mixed register"] },
  { word: "head", aliases: ["head voice", "head-voice"] },
  { word: "falsetto", aliases: ["falsetto voice"] },
  { word: "whistle", aliases: ["whistle register", "whistle voice"] },
  { word: "subharmonic", aliases: ["subharmonics", "subharmonic register"] },
];

/** Articulation words: how syllables are shaped, as stated. */
export const ARTICULATION_WORDS: readonly DeliveryWord[] = [
  { word: "legato", aliases: ["smoothly joined", "joined-up"] },
  { word: "staccato", aliases: ["detached", "separated syllables"] },
  { word: "clipped", aliases: ["short syllables", "cut short"] },
  { word: "crisp", aliases: ["crisply", "sharp articulation", "clear articulation"] },
  { word: "enunciated", aliases: ["enunciating", "carefully enunciated", "diction-forward"] },
  { word: "slurred", aliases: ["slurring", "slurred together"] },
  { word: "drawled", aliases: ["drawling", "drawl"] },
  { word: "mumbled", aliases: ["mumbling", "mumble"] },
  { word: "percussive", aliases: ["percussively", "drummed syllables"] },
  { word: "flowing", aliases: ["flowingly", "flowing articulation"] },
];

/** Layering words: how many voices carry the cue, as stated. */
export const LAYERING_WORDS: readonly DeliveryWord[] = [
  { word: "solo", aliases: ["single voice", "one voice", "alone"] },
  { word: "doubled", aliases: ["double-tracked", "doubled vocal", "double"] },
  { word: "octave-double", aliases: ["octave doubled", "octave double"] },
  { word: "harmony", aliases: ["harmonies", "harmonised", "harmonized", "harmony vocal"] },
  { word: "unison", aliases: ["in unison", "unison vocal"] },
  { word: "group", aliases: ["group vocal", "gang vocals", "gang vocal", "choir", "crowd vocal", "all voices"] },
  { word: "call-and-response", aliases: ["call and response", "call-response", "traded lines"] },
  { word: "backing", aliases: ["backing vocal", "backing vocals", "background vocal", "bvs"] },
  { word: "ad-libs", aliases: ["ad libs", "adlibs", "ad-libbed", "ad lib"] },
  { word: "stacked", aliases: ["stacked vocals", "vocal stack"] },
];

/**
 * Tone words recognised as tone when written bare in a chunk. The
 * list only routes a bare word to the tone facet; tone words given
 * through tone= or an object are kept verbatim whether or not they
 * appear here, and no tone word is converted into a value.
 */
export const TONE_WORDS: readonly string[] = [
  "airy", "breathy", "bright", "dark", "dry", "full-toned", "gritty",
  "harsh", "husky", "mellow", "nasal", "piercing", "polished", "raspy",
  "raw", "relaxed", "round", "smooth", "strained", "sweet", "tense",
  "thin", "warm", "worn",
];

function squashWord(text: string): string {
  return text.toLowerCase().replace(/[\s\-_]+/g, "");
}

function buildWordMap(
  table: readonly DeliveryWord[],
): Readonly<Record<string, string>> {
  const map: Record<string, string> = {};
  for (const entry of table) {
    map[squashWord(entry.word)] = entry.word;
    for (const alias of entry.aliases) map[squashWord(alias)] = entry.word;
  }
  return map;
}

const MODE_MAP = buildWordMap(DELIVERY_MODES);
const REGISTER_MAP = buildWordMap(REGISTER_WORDS);
const ARTICULATION_MAP = buildWordMap(ARTICULATION_WORDS);
const LAYERING_MAP = buildWordMap(LAYERING_WORDS);
const VOLUME_MAP = buildWordMap(
  VOLUME_TABLE.map((entry) => ({ word: entry.word, aliases: entry.aliases })),
);
const PACE_MAP = buildWordMap(
  PACE_TABLE.map((entry) => ({ word: entry.word, aliases: entry.aliases })),
);
const VOLUME_STEP: Readonly<Record<string, number>> = Object.fromEntries(
  VOLUME_TABLE.map((entry) => [entry.word, entry.step]),
);
const PACE_STEP: Readonly<Record<string, number>> = Object.fromEntries(
  PACE_TABLE.map((entry) => [entry.word, entry.step]),
);
const TONE_SET: ReadonlySet<string> = new Set(TONE_WORDS.map(squashWord));

function lookup(
  map: Readonly<Record<string, string>>,
  word: string,
): string | null {
  const trimmed = word.trim().replace(/[.!]+$/, "");
  if (trimmed === "") return null;
  return map[squashWord(trimmed)] ?? null;
}

/** Canonical mode for a stated word, or null when it is custom. */
export function canonicalDeliveryMode(word: string): string | null {
  return lookup(MODE_MAP, word);
}

/** Canonical volume word, or null when the stated word is custom. */
export function canonicalVolumeWord(word: string): string | null {
  return lookup(VOLUME_MAP, word);
}

/** Table step of a volume word (aliases included), else null. */
export function volumeStepOf(word: string): number | null {
  const canonical = canonicalVolumeWord(word);
  return canonical === null ? null : (VOLUME_STEP[canonical] ?? null);
}

/** Volume word at a table step, else null. */
export function volumeWordAtStep(step: number): string | null {
  return VOLUME_TABLE.find((entry) => entry.step === step)?.word ?? null;
}

/** Canonical pace word, or null when the stated word is custom. */
export function canonicalPaceWord(word: string): string | null {
  return lookup(PACE_MAP, word);
}

/** Table step of a pace word (aliases included), else null. */
export function paceStepOf(word: string): number | null {
  const canonical = canonicalPaceWord(word);
  return canonical === null ? null : (PACE_STEP[canonical] ?? null);
}

/** Pace word at a table step, else null. */
export function paceWordAtStep(step: number): string | null {
  return PACE_TABLE.find((entry) => entry.step === step)?.word ?? null;
}

/** Canonical register word, or null when the stated word is custom. */
export function canonicalRegisterWord(word: string): string | null {
  return lookup(REGISTER_MAP, word);
}

/** Canonical articulation word, or null when custom. */
export function canonicalArticulationWord(word: string): string | null {
  return lookup(ARTICULATION_MAP, word);
}

/** Canonical layering word, or null when the stated word is custom. */
export function canonicalLayeringWord(word: string): string | null {
  return lookup(LAYERING_MAP, word);
}

/** True when a bare word is a recognised tone word (see TONE_WORDS). */
export function isToneWord(word: string): boolean {
  return TONE_SET.has(squashWord(word.trim()));
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export type DeliveryFacet =
  | "mode"
  | "volume"
  | "pace"
  | "register"
  | "articulation"
  | "layering";

/** Facets in reading order; volume and pace are the ordinal pair. */
export const DELIVERY_FACETS: readonly DeliveryFacet[] = [
  "mode",
  "volume",
  "pace",
  "register",
  "articulation",
  "layering",
];

export interface DeliveryCueObject {
  /** Label as written, e.g. "Verse 2", "Final Chorus", "Rain Room". */
  label?: string;
  /** Stated section kind; wins over the label's classification. */
  kind?: string;
  /** Section the cue belongs to, e.g. "Chorus". States no delivery. */
  section?: string;
  /** Voice carrying the cue, kept verbatim, e.g. "lead", "guest". */
  voice?: string;
  /** Persona or character voiced, kept verbatim. */
  persona?: string;
  /** Stated mode word; known words canonicalise, others stay verbatim. */
  mode?: string;
  /** Further stated modes at the same cue (e.g. sung under rapped). */
  alsoModes?: readonly string[];
  /** Stated volume word, read on VOLUME_TABLE where recognised. */
  volume?: string;
  /** Stated pace word, read on PACE_TABLE where recognised. */
  pace?: string;
  /** Stated register word. */
  register?: string;
  /** Stated articulation word. */
  articulation?: string;
  /** Stated layering word. */
  layering?: string;
  /** Tone words as written, kept verbatim, never converted. */
  tones?: readonly string[];
  /** Stated effect names, kept verbatim (e.g. "delay", "plate"). */
  effects?: readonly string[];
  /** Freeform direction as written, e.g. "like a confession". */
  direction?: string;
  /** Lyric text for the cue, where given; wording states no mode. */
  text?: string;
  /** Stated count of written emphasis marks at this cue. */
  emphasis?: number;
  /** Words written with emphasis marks, kept verbatim. */
  emphasizedWords?: readonly string[];
  /** ALL-CAPS words in the text, as written. */
  capsWords?: readonly string[];
  /** Written ad-lib text at this cue, kept verbatim. */
  adlibs?: readonly string[];
  /** Stated ad-lib count, where the text itself is not given. */
  adlibCount?: number;
  /** Written breath cues as stated, e.g. ["audible breath", "gasp"]. */
  breathCues?: readonly string[];
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Stated length in lyric lines. */
  lines?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
  /** Field names a parser could not read; surfaced, never dropped. */
  unreadFields?: readonly string[];
}

/**
 * One delivery cue: an object, or a text chunk ("Verse 1: whispered,
 * slow, breathy", "Chorus mode=sung volume=loud layering=doubled").
 */
export type DeliveryInput = string | DeliveryCueObject;

export interface DeliveryOptions {
  /**
   * How a string input is read. "auto" (default) reads a multi-line
   * string as a lyric document and anything else as chunk text;
   * "text" forces chunk text, "document" forces the document form.
   */
  inputForm?: "auto" | "text" | "document";
  /**
   * Facets that must change at one adjacent step for the
   * multi-facet-contrast shape. Default 3; values outside 2..6 are
   * set aside and named in the assumptions.
   */
  multiFacetChangeAtLeast?: number;
}

const FIELD_KEYS: Readonly<Record<string, string>> = {
  label: "label",
  kind: "kind",
  section: "section",
  voice: "voice",
  persona: "persona",
  character: "persona",
  mode: "mode",
  also: "alsoModes",
  alsomodes: "alsoModes",
  volume: "volume",
  vol: "volume",
  pace: "pace",
  register: "register",
  reg: "register",
  articulation: "articulation",
  artic: "articulation",
  layering: "layering",
  layer: "layering",
  tone: "tones",
  tones: "tones",
  effect: "effects",
  effects: "effects",
  fx: "effects",
  direction: "direction",
  note: "direction",
  text: "text",
  lyric: "text",
  emphasis: "emphasis",
  adlibs: "adlibCount",
  adlibcount: "adlibCount",
  breath: "breathCues",
  breathcues: "breathCues",
  bars: "bars",
  beats: "beats",
  seconds: "durationSeconds",
  secs: "durationSeconds",
  durationseconds: "durationSeconds",
  lines: "lines",
  repeat: "repeatCount",
  x: "repeatCount",
};

const FACET_MAPS: Readonly<Record<DeliveryFacet, Readonly<Record<string, string>>>> = {
  mode: MODE_MAP,
  volume: VOLUME_MAP,
  pace: PACE_MAP,
  register: REGISTER_MAP,
  articulation: ARTICULATION_MAP,
  layering: LAYERING_MAP,
};

function facetOfPhrase(phrase: string): DeliveryFacet | "tone" | null {
  for (const facet of DELIVERY_FACETS) {
    if (lookup(FACET_MAPS[facet], phrase) !== null) return facet;
  }
  if (isToneWord(phrase)) return "tone";
  return null;
}

function splitList(raw: string): string[] {
  return raw
    .split("+")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}

/**
 * Parse one delivery chunk: an optional label ("Verse 1:" or leading
 * words before the first recognised delivery word), then comma
 * phrases or space-separated words. Fields read as key=value or
 * key:value ("mode=rapped", "pace:double-time",
 * "tone=raspy+breathy", "fx=delay+plate"); a bare known delivery
 * word states its facet ("whispered", "very loud", "call and
 * response"); a bare tone word states a tone; "8 bars", "16 lines",
 * "30 seconds", and "x2" state length and repeats; anything else is
 * kept verbatim as direction. A second word for a facet already
 * stated is kept in the direction rather than overwriting the
 * first. Unknown key=value fields are named in unreadFields.
 * Returns null for empty text.
 */
export function parseDeliveryChunk(chunk: string): DeliveryCueObject | null {
  let text = chunk.trim().replace(/^\[(.*)\]$/, "$1").trim();
  if (text === "") return null;
  const object: DeliveryCueObject = {};
  const unreadFields: string[] = [];
  const tones: string[] = [];
  const directionParts: string[] = [];

  const colon = text.match(/^([^=:]{1,60}?):\s+(.+)$/);
  if (colon) {
    const left = colon[1].trim();
    const leftKey = left.toLowerCase().replace(/[\s\-_]+/g, "");
    if (
      FIELD_KEYS[leftKey] === undefined &&
      facetOfPhrase(left) === null &&
      left.split(/\s+/).length <= 6
    ) {
      object.label = left;
      text = colon[2].trim();
    }
  }

  // Quoted field values keep their spaces: direction="like a confession".
  text = text.replace(
    /([A-Za-z]+)\s*[=:]\s*"([^"]*)"/g,
    (_whole, key: string, value: string) => {
      const field = FIELD_KEYS[key.toLowerCase().replace(/[\s\-_]+/g, "")];
      if (field === undefined) {
        unreadFields.push(key);
      } else if (field === "tones" || field === "effects" || field === "alsoModes" || field === "breathCues") {
        (object as Record<string, unknown>)[field] = splitList(value);
      } else {
        (object as Record<string, unknown>)[field] = value;
      }
      return " ";
    },
  );

  // True once bare words have been scanned; only a leftover run at
  // the very start of the chunk can be held back as a label, even
  // where a quoted field was read before it.
  let chunkStarted = false;

  const applyField = (rawKey: string, rawValue: string): void => {
    const key = FIELD_KEYS[rawKey.toLowerCase().replace(/[\s\-_]+/g, "")];
    const raw = rawValue.trim();
    if (key === undefined || raw === "") {
      unreadFields.push(rawKey.trim());
    } else if (
      key === "tones" || key === "effects" ||
      key === "alsoModes" || key === "breathCues"
    ) {
      const existing =
        ((object as Record<string, unknown>)[key] as string[] | undefined) ??
        [];
      (object as Record<string, unknown>)[key] = [
        ...existing,
        ...splitList(raw),
      ];
    } else if (
      key === "bars" || key === "beats" || key === "durationSeconds" ||
      key === "lines" || key === "repeatCount" || key === "emphasis" ||
      key === "adlibCount"
    ) {
      const value = Number(raw);
      if (Number.isFinite(value)) {
        (object as Record<string, unknown>)[key] = value;
      } else {
        unreadFields.push(rawKey.trim());
      }
    } else if ((object as Record<string, unknown>)[key] === undefined) {
      (object as Record<string, unknown>)[key] = raw;
    } else {
      directionParts.push(`${rawKey}=${raw}`);
    }
  };

  // Greedy longest-phrase scan over bare words: known delivery and
  // tone words state their facet; "8 bars", "30 seconds", and "x2"
  // state length and repeats wherever they sit; the rest is label
  // or direction, decided after the chunk is read.
  const scanWords = (phrase: string): void => {
    const words = phrase.split(/\s+/).filter((w) => w !== "");
    let leftover: string[] = [];
    let leftoverAtStart = true;
    const flushLeftover = (): void => {
      if (leftover.length === 0) return;
      const run = leftover.join(" ");
      if (leftoverAtStart && !chunkStarted && object.label === undefined) {
        // Held back: it becomes the label only if a delivery word
        // follows somewhere in the chunk; decided after the scan.
        directionParts.push(`\u0000label:${run}`);
      } else {
        directionParts.push(run);
      }
      leftover = [];
    };
    let i = 0;
    while (i < words.length) {
      const word = words[i];
      const repeat = word.toLowerCase().match(/^[x\u00d7](\d+)$/);
      const attachedLength = word
        .toLowerCase()
        .match(/^(\d+(?:\.\d+)?)(bars?|beats?|seconds?|secs?|lines?)$/);
      const spacedLength =
        /^\d+(?:\.\d+)?$/.test(word) &&
        i + 1 < words.length &&
        /^(bars?|beats?|seconds?|secs?|lines?)$/.test(
          words[i + 1].toLowerCase(),
        )
          ? { value: Number(word), unit: words[i + 1].toLowerCase() }
          : null;
      if (repeat || attachedLength || spacedLength) {
        flushLeftover();
        leftoverAtStart = false;
        if (repeat) {
          object.repeatCount = Number(repeat[1]);
          i += 1;
        } else {
          const value = spacedLength
            ? spacedLength.value
            : Number((attachedLength as RegExpMatchArray)[1]);
          const unit = spacedLength
            ? spacedLength.unit
            : (attachedLength as RegExpMatchArray)[2];
          if (unit.startsWith("bar")) object.bars = value;
          else if (unit.startsWith("beat")) object.beats = value;
          else if (unit.startsWith("line")) object.lines = value;
          else object.durationSeconds = value;
          i += spacedLength ? 2 : 1;
        }
            continue;
      }
      let matched = false;
      for (let span = Math.min(3, words.length - i); span >= 1; span -= 1) {
        const candidate = words.slice(i, i + span).join(" ");
        const facet = facetOfPhrase(candidate);
        if (facet === null) continue;
        flushLeftover();
        leftoverAtStart = false;
        if (facet === "tone") {
          tones.push(candidate.toLowerCase());
        } else if ((object as Record<string, unknown>)[facet] === undefined) {
          (object as Record<string, unknown>)[facet] = candidate;
        } else {
          directionParts.push(candidate);
        }
            i += span;
        matched = true;
        break;
      }
      if (!matched) {
        leftover.push(word);
        i += 1;
      }
    }
    flushLeftover();
    chunkStarted = true;
  };

  for (const rawPhrase of text.split(",")) {
    const phrase = rawPhrase.trim();
    if (phrase === "") continue;
    // Assignments may follow label words and each other without
    // commas ("Chorus mode=sung volume=loud"); a value runs to the
    // next assignment or the end of the phrase, so multi-word
    // values ("mode=melodic rap") stay whole.
    const assignments = [
      ...phrase.matchAll(/(^|\s)([A-Za-z][A-Za-z-]*)\s*[=:]\s*/g),
    ];
    if (assignments.length === 0) {
      scanWords(phrase);
      continue;
    }
    const prefixEnd = assignments[0].index + assignments[0][1].length;
    const prefix = phrase.slice(0, prefixEnd).trim();
    if (prefix !== "") scanWords(prefix);
    assignments.forEach((assignment, position) => {
      const valueStart = assignment.index + assignment[0].length;
      const next = assignments[position + 1];
      const valueEnd =
        next === undefined ? phrase.length : next.index + next[1].length;
      applyField(assignment[2], phrase.slice(valueStart, valueEnd));
    });
  }

  const heldLabel = directionParts.findIndex((part) =>
    part.startsWith("\u0000label:"),
  );
  const hasDelivery =
    DELIVERY_FACETS.some(
      (facet) => (object as Record<string, unknown>)[facet] !== undefined,
    ) || tones.length > 0;
  if (heldLabel >= 0) {
    const run = directionParts[heldLabel].slice("\u0000label:".length);
    if (hasDelivery && object.label === undefined) {
      object.label = run;
      directionParts.splice(heldLabel, 1);
    } else {
      directionParts[heldLabel] = run;
    }
  }

  if (tones.length > 0) {
    object.tones = [...(object.tones ?? []), ...tones];
  }
  if (directionParts.length > 0) {
    const joined = directionParts.join(", ");
    object.direction =
      object.direction === undefined ? joined : `${object.direction}, ${joined}`;
  }
  if (unreadFields.length > 0) object.unreadFields = unreadFields;
  return Object.keys(object).length === 0 ? null : object;
}

/**
 * Parse delivery chunk text into cue inputs. Newlines and
 * semicolons separate cues ("Verse 1: whispered, slow; Chorus:
 * sung, loud, doubled").
 */
export function parseDeliveryText(text: string): DeliveryCueObject[] {
  const inputs: DeliveryCueObject[] = [];
  for (const chunk of text.split(/[\n;]+/)) {
    const parsed = parseDeliveryChunk(chunk);
    if (parsed) inputs.push(parsed);
  }
  return inputs;
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^\]=:]+)\]$/);
  if (bracket) {
    const inner = bracket[1].trim();
    // "[whispered]" is a cue, not a header; "[Rain Room]" states no
    // delivery word and reads as a section header.
    return facetOfPhrase(inner) === null &&
      parseDeliveryChunk(inner)?.direction === inner
      ? inner
      : classifySectionLabel(inner).kind !== "custom"
        ? inner
        : null;
  }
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
 * Read delivery cues out of a lyric document. Header lines —
 * "[Verse 1]", "# Chorus", "**Bridge**", a known label with a
 * colon ("Verse 2:"), a bare known label in capitals ("CHORUS"), or
 * a bracketed line stating no delivery word ("[Rain Room]") — set
 * the section for the lines under them. Every other non-empty line
 * is one cue: bracketed directions anywhere in the line
 * ("[whispered, slow] …", "… [shouted]") state its delivery,
 * (parenthetical) text is a written ad-lib, *marked* words and
 * ALL-CAPS words are written emphasis, and the remaining words are
 * the lyric text, which states no delivery on its own. A line of
 * fields or bare delivery words ("mode=rapped pace=fast",
 * "whispered slow") is a cue with no lyric text. A header whose
 * section gets no lines is kept as one label-only cue, so a stated
 * section with unstated delivery stays visible.
 */
export function parseDeliveryDocument(text: string): DeliveryCueObject[] {
  const cues: DeliveryCueObject[] = [];
  let section: string | null = null;
  let pendingHeader: string | null = null;

  const flushPending = (): void => {
    if (pendingHeader !== null) {
      cues.push({ label: pendingHeader, section: pendingHeader });
      pendingHeader = null;
    }
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const header = documentHeader(line);
    if (header !== null) {
      flushPending();
      section = header;
      pendingHeader = header;
      continue;
    }
    pendingHeader = null;

    const cue: DeliveryCueObject = {};
    if (section !== null) cue.section = section;

    const bracketed = [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
    let rest = line.replace(/\[[^\]]+\]/g, " ").replace(/\s+/g, " ").trim();
    for (const inner of bracketed) {
      const parsed = parseDeliveryChunk(inner);
      if (parsed === null) continue;
      for (const [key, value] of Object.entries(parsed)) {
        if (key === "label") {
          // A bracketed label names the section, not a direction.
          if (cue.section === undefined) cue.section = value as string;
        } else if (key === "tones" || key === "effects" || key === "alsoModes" || key === "breathCues") {
          const existing = ((cue as Record<string, unknown>)[key] as string[] | undefined) ?? [];
          (cue as Record<string, unknown>)[key] = [
            ...existing,
            ...(value as string[]),
          ];
        } else if (key === "direction") {
          cue.direction =
            cue.direction === undefined
              ? (value as string)
              : `${cue.direction}, ${value as string}`;
        } else if ((cue as Record<string, unknown>)[key] === undefined) {
          (cue as Record<string, unknown>)[key] = value;
        }
      }
    }

    const adlibs = [...rest.matchAll(/\(([^)]+)\)/g)]
      .map((m) => m[1].trim())
      .filter((part) => part !== "");
    if (adlibs.length > 0) {
      cue.adlibs = adlibs;
      rest = rest.replace(/\([^)]+\)/g, " ").replace(/\s+/g, " ").trim();
    }

    const emphasized = [...rest.matchAll(/\*{1,2}([^*]+)\*{1,2}/g)]
      .map((m) => m[1].trim())
      .filter((part) => part !== "");
    if (emphasized.length > 0) {
      cue.emphasizedWords = emphasized;
      rest = rest.replace(/\*{1,2}([^*]+)\*{1,2}/g, "$1");
    }

    const caps = rest
      .split(/\s+/)
      .map((token) => token.replace(/^[^A-Za-z]+|[^A-Za-z']+$/g, ""))
      .filter((token) => /^[A-Z][A-Z']{1,}$/.test(token));
    if (caps.length > 0) cue.capsWords = caps;

    if (rest !== "") {
      const asChunk = parseDeliveryChunk(rest);
      const isFieldLine =
        /^([A-Za-z]+)\s*[=:]\s*\S+(\s+[A-Za-z]+\s*[=:]\s*\S+)*$/.test(rest);
      const isBareDelivery =
        asChunk !== null &&
        asChunk.direction === undefined &&
        asChunk.label === undefined &&
        bracketed.length === 0 &&
        DELIVERY_FACETS.some(
          (facet) => (asChunk as Record<string, unknown>)[facet] !== undefined,
        );
      if (isFieldLine || isBareDelivery) {
        if (asChunk !== null) {
          for (const [key, value] of Object.entries(asChunk)) {
            if ((cue as Record<string, unknown>)[key] === undefined) {
              (cue as Record<string, unknown>)[key] = value;
            }
          }
        }
      } else {
        cue.text = rest;
      }
    }
    cues.push(cue);
  }
  flushPending();
  return cues;
}

/* ------------------------------------------------------------------ */
/* Normalised cues                                                     */
/* ------------------------------------------------------------------ */

export interface DeliveryCue {
  index: number;
  /** Label as written, or "(unlabeled)". States no delivery. */
  label: string;
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label" | "section" | "none";
  section: string | null;
  voice: string | null;
  persona: string | null;
  /** Canonical mode, or the writer's own word verbatim. */
  mode: string | null;
  /** True when the mode word is in DELIVERY_MODES. */
  modeRecognized: boolean;
  alsoModes: string[];
  volume: string | null;
  /** VOLUME_TABLE step where recognised; custom words have none. */
  volumeStep: number | null;
  pace: string | null;
  /** PACE_TABLE step where recognised; custom words have none. */
  paceStep: number | null;
  register: string | null;
  articulation: string | null;
  layering: string | null;
  tones: string[];
  effects: string[];
  direction: string | null;
  text: string | null;
  /** Written emphasis marks: stated count plus marked/caps words. */
  emphasisCount: number;
  emphasizedWords: string[];
  capsWords: string[];
  adlibs: string[];
  adlibCount: number;
  breathCues: string[];
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  lines: number | null;
  repeatCount: number;
  /** Facets stated at this cue, in DELIVERY_FACETS order. */
  statedFacets: DeliveryFacet[];
  /**
   * The cue's stated delivery as one string
   * ("mode=rapped|volume=loud|tone=raspy"), or null where no facet
   * or tone is stated. Two cues share a signature exactly when
   * every stated facet and tone matches.
   */
  signature: string | null;
  /** True where any facet, tone, effect, or direction is stated. */
  deliveryStated: boolean;
  /** Field names present but not usable as stated, kept visible. */
  unusableFields: string[];
}

export interface UnreadDeliveryInput {
  /** Position in the expanded input list. */
  index: number;
  reason: string;
  /** The input as given, shortened where very long. */
  given: string;
}

const SECTION_KINDS: ReadonlySet<string> = new Set([
  "intro", "verse", "pre-chorus", "chorus", "post-chorus", "hook",
  "refrain", "bridge", "breakdown", "build", "drop", "interlude",
  "instrumental", "solo", "vamp", "chant", "ad-libs", "head",
  "turnaround", "tag", "coda", "outro", "custom", "unlabeled",
]);

function cleanString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim().replace(/\s+/g, " ")
    : null;
}

function cleanWordList(
  value: unknown,
  cap: number,
): { words: string[]; dropped: number; unusable: boolean } {
  if (value === undefined) return { words: [], dropped: 0, unusable: false };
  if (!Array.isArray(value)) return { words: [], dropped: 0, unusable: true };
  const seen = new Set<string>();
  const words: string[] = [];
  let dropped = 0;
  let unusable = false;
  for (const entry of value) {
    const word = cleanString(entry);
    if (word === null) {
      unusable = true;
      continue;
    }
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (words.length >= cap) {
      dropped += 1;
      continue;
    }
    words.push(word);
  }
  return { words, dropped, unusable };
}

function cleanLength(value: unknown): { value: number | null; unusable: boolean } {
  if (value === undefined) return { value: null, unusable: false };
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return { value, unusable: false };
  }
  return { value: null, unusable: true };
}

function cleanCount(value: unknown): { value: number; unusable: boolean } {
  if (value === undefined) return { value: 0, unusable: false };
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return { value, unusable: false };
  }
  return { value: 0, unusable: true };
}

function canonicalFacetValue(
  facet: DeliveryFacet,
  raw: string | null,
): { value: string | null; recognized: boolean } {
  if (raw === null) return { value: null, recognized: false };
  const canonical = lookup(FACET_MAPS[facet], raw);
  if (canonical !== null) return { value: canonical, recognized: true };
  return { value: raw.toLowerCase(), recognized: false };
}

interface Normalized {
  cues: DeliveryCue[];
  unread: UnreadDeliveryInput[];
  requestedCues: number;
  truncated: number;
  assumptions: string[];
  form: "text" | "document" | "list";
}

function expandInput(
  input: readonly DeliveryInput[] | string,
  options: DeliveryOptions,
): { objects: (DeliveryCueObject | null)[]; given: string[]; form: Normalized["form"] } {
  if (typeof input === "string") {
    const form =
      options.inputForm === "document" ||
      (options.inputForm !== "text" && /\r?\n/.test(input.trim()))
        ? "document"
        : "text";
    const objects =
      form === "document"
        ? parseDeliveryDocument(input)
        : parseDeliveryText(input);
    return {
      objects,
      given: objects.map((object) => JSON.stringify(object)),
      form,
    };
  }
  const objects: (DeliveryCueObject | null)[] = [];
  const given: string[] = [];
  for (const item of input) {
    if (typeof item === "string") {
      if (item.trim() === "") {
        objects.push(null);
        given.push(item);
        continue;
      }
      const parsed = /[;\n]/.test(item)
        ? parseDeliveryText(item)
        : [parseDeliveryChunk(item)].filter(
            (entry): entry is DeliveryCueObject => entry !== null,
          );
      if (parsed.length === 0) {
        objects.push(null);
        given.push(item);
      }
      for (const entry of parsed) {
        objects.push(entry);
        given.push(item);
      }
    } else if (item !== null && typeof item === "object" && !Array.isArray(item)) {
      objects.push(item);
      given.push(JSON.stringify(item));
    } else {
      objects.push(null);
      given.push(String(item));
    }
  }
  return { objects, given, form: "list" };
}

function normalize(
  input: readonly DeliveryInput[] | string,
  options: DeliveryOptions,
): Normalized {
  const { objects, given, form } = expandInput(input, options);
  const requestedCues = objects.length;
  const truncated = Math.max(0, requestedCues - MAX_DELIVERY_CUES);
  const cues: DeliveryCue[] = [];
  const unread: UnreadDeliveryInput[] = [];
  const assumptions: string[] = [];

  for (let position = 0; position < Math.min(requestedCues, MAX_DELIVERY_CUES); position += 1) {
    const object = objects[position];
    const givenText = (given[position] ?? "").slice(0, 120);
    if (object === null) {
      unread.push({
        index: position,
        reason: "states no delivery cue as written",
        given: givenText,
      });
      continue;
    }
    const unusableFields: string[] = [];
    const noteUnusable = (field: string): void => {
      if (!unusableFields.includes(field)) unusableFields.push(field);
    };
    for (const field of object.unreadFields ?? []) {
      noteUnusable(String(field));
    }

    const label = cleanString(object.label);
    if (object.label !== undefined && label === null) noteUnusable("label");
    const section = cleanString(object.section);
    if (object.section !== undefined && section === null) noteUnusable("section");
    const voice = cleanString(object.voice);
    if (object.voice !== undefined && voice === null) noteUnusable("voice");
    const persona = cleanString(object.persona);
    if (object.persona !== undefined && persona === null) noteUnusable("persona");

    let kind: SectionKindName = "unlabeled";
    let kindSource: DeliveryCue["kindSource"] = "none";
    const statedKind = cleanString(object.kind)?.toLowerCase() ?? null;
    if (object.kind !== undefined && (statedKind === null || !SECTION_KINDS.has(statedKind))) {
      noteUnusable("kind");
    }
    if (statedKind !== null && SECTION_KINDS.has(statedKind)) {
      kind = statedKind as SectionKindName;
      kindSource = "stated";
    } else if (label !== null) {
      kind = classifySectionLabel(label).kind;
      kindSource = "label";
    } else if (section !== null) {
      kind = classifySectionLabel(section).kind;
      kindSource = "section";
    }

    const facetValues = {} as Record<DeliveryFacet, string | null>;
    let modeRecognized = false;
    for (const facet of DELIVERY_FACETS) {
      const raw = cleanString(object[facet]);
      if (object[facet] !== undefined && raw === null) noteUnusable(facet);
      const { value, recognized } = canonicalFacetValue(facet, raw);
      facetValues[facet] = value;
      if (facet === "mode") modeRecognized = recognized;
    }

    const also = cleanWordList(object.alsoModes, MAX_TONES_PER_CUE);
    if (also.unusable) noteUnusable("alsoModes");
    const alsoModes = also.words.map(
      (word) => canonicalDeliveryMode(word) ?? word.toLowerCase(),
    );

    const toneList = cleanWordList(object.tones, MAX_TONES_PER_CUE);
    if (toneList.unusable) noteUnusable("tones");
    if (toneList.dropped > 0) {
      assumptions.push(
        `Cue ${position + 1} states more than ${MAX_TONES_PER_CUE} tone ` +
          `words; ${toneList.dropped} beyond the cap are counted here, ` +
          "not read.",
      );
    }
    const tones = toneList.words.map((word) => word.toLowerCase());

    const effectList = cleanWordList(object.effects, MAX_EFFECTS_PER_CUE);
    if (effectList.unusable) noteUnusable("effects");
    if (effectList.dropped > 0) {
      assumptions.push(
        `Cue ${position + 1} states more than ${MAX_EFFECTS_PER_CUE} ` +
          `effect names; ${effectList.dropped} beyond the cap are ` +
          "counted here, not read.",
      );
    }
    const effects = effectList.words.map((word) => word.toLowerCase());

    const direction = cleanString(object.direction);
    if (object.direction !== undefined && direction === null) {
      noteUnusable("direction");
    }
    const text = cleanString(object.text);
    if (object.text !== undefined && text === null) noteUnusable("text");

    const emphasized = cleanWordList(object.emphasizedWords, MAX_TONES_PER_CUE);
    if (emphasized.unusable) noteUnusable("emphasizedWords");
    const caps = cleanWordList(object.capsWords, MAX_TONES_PER_CUE);
    if (caps.unusable) noteUnusable("capsWords");
    const emphasisStated = cleanCount(object.emphasis);
    if (emphasisStated.unusable) noteUnusable("emphasis");
    const emphasisCount =
      emphasisStated.value + emphasized.words.length + caps.words.length;

    const adlibList = cleanWordList(object.adlibs, MAX_TONES_PER_CUE);
    if (adlibList.unusable) noteUnusable("adlibs");
    const adlibStated = cleanCount(object.adlibCount);
    if (adlibStated.unusable) noteUnusable("adlibCount");
    const adlibCount = adlibStated.value + adlibList.words.length;

    const breath = cleanWordList(object.breathCues, MAX_TONES_PER_CUE);
    if (breath.unusable) noteUnusable("breathCues");

    const bars = cleanLength(object.bars);
    if (bars.unusable) noteUnusable("bars");
    const beats = cleanLength(object.beats);
    if (beats.unusable) noteUnusable("beats");
    const seconds = cleanLength(object.durationSeconds);
    if (seconds.unusable) noteUnusable("durationSeconds");
    const lines = cleanLength(object.lines);
    if (lines.unusable) noteUnusable("lines");

    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        typeof object.repeatCount === "number" &&
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_DELIVERY_REPEAT
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount");
      }
    }

    const statedFacets = DELIVERY_FACETS.filter(
      (facet) => facetValues[facet] !== null,
    );
    const signatureParts = statedFacets.map(
      (facet) => `${facet}=${facetValues[facet]}`,
    );
    for (const tone of [...tones].sort()) signatureParts.push(`tone=${tone}`);
    const signature =
      signatureParts.length > 0 ? signatureParts.join("|") : null;
    const deliveryStated =
      signature !== null || effects.length > 0 || direction !== null;

    const statesAnything =
      label !== null || section !== null || voice !== null ||
      persona !== null || deliveryStated || text !== null ||
      emphasisCount > 0 || adlibCount > 0 || breath.words.length > 0 ||
      bars.value !== null || beats.value !== null ||
      seconds.value !== null || lines.value !== null ||
      object.repeatCount !== undefined;
    if (!statesAnything) {
      unread.push({
        index: position,
        reason:
          unusableFields.length > 0
            ? `states nothing usable; unread fields: ${unusableFields.join(", ")}`
            : "states nothing",
        given: givenText,
      });
      continue;
    }

    cues.push({
      index: cues.length,
      label: label ?? "(unlabeled)",
      labelKey: (label ?? "(unlabeled)").toLowerCase(),
      kind,
      kindSource,
      section,
      voice,
      persona,
      mode: facetValues.mode,
      modeRecognized,
      alsoModes,
      volume: facetValues.volume,
      volumeStep:
        facetValues.volume === null
          ? null
          : (VOLUME_STEP[facetValues.volume] ?? null),
      pace: facetValues.pace,
      paceStep:
        facetValues.pace === null
          ? null
          : (PACE_STEP[facetValues.pace] ?? null),
      register: facetValues.register,
      articulation: facetValues.articulation,
      layering: facetValues.layering,
      tones,
      effects,
      direction,
      text,
      emphasisCount,
      emphasizedWords: emphasized.words,
      capsWords: caps.words,
      adlibs: adlibList.words,
      adlibCount,
      breathCues: breath.words,
      bars: bars.value,
      beats: beats.value,
      durationSeconds: seconds.value,
      lines: lines.value,
      repeatCount,
      statedFacets,
      signature,
      deliveryStated,
      unusableFields,
    });
  }

  return { cues, unread, requestedCues, truncated, assumptions, form };
}

/* ------------------------------------------------------------------ */
/* Facet readings                                                      */
/* ------------------------------------------------------------------ */

export interface FacetUse {
  value: string;
  count: number;
  /** Share of the cues stating this facet. */
  share: number;
  firstCue: number;
  lastCue: number;
}

export interface FacetTransition {
  from: string;
  to: string;
  count: number;
}

export interface FacetRun {
  value: string;
  fromCue: number;
  toCue: number;
  length: number;
}

export interface FacetReading {
  facet: DeliveryFacet;
  stated: number;
  unstated: number;
  /** Share of all cues stating this facet. */
  coverage: number;
  complete: boolean;
  distinct: number;
  uses: FacetUse[];
  usesTruncated: number;
  /** Most-stated values; every tie is listed, none is preferred. */
  dominant: string[];
  first: string | null;
  last: string | null;
  /** True where the first and last stated values match. */
  openingClosingSame: boolean;
  /** Adjacent cue pairs where both cues state this facet. */
  comparableSteps: number;
  stays: number;
  switches: number;
  /** Switches as a share of comparable steps; null where none. */
  switchShare: number | null;
  transitions: FacetTransition[];
  runs: FacetRun[];
  longestRun: number;
  /**
   * Values that return after a different stated value intervened,
   * in order of first return.
   */
  returns: string[];
}

function buildFacetReading(
  cues: readonly DeliveryCue[],
  facet: DeliveryFacet,
): FacetReading {
  const values = cues.map((cue) => cue[facet]);
  const statedIndexes = values
    .map((value, index) => (value === null ? -1 : index))
    .filter((index) => index >= 0);
  const stated = statedIndexes.length;

  const useMap = new Map<string, FacetUse>();
  for (const index of statedIndexes) {
    const value = values[index] as string;
    const existing = useMap.get(value);
    if (existing) {
      existing.count += 1;
      existing.lastCue = index;
    } else {
      useMap.set(value, {
        value,
        count: 1,
        share: 0,
        firstCue: index,
        lastCue: index,
      });
    }
  }
  const allUses = [...useMap.values()].sort(
    (a, b) => b.count - a.count || a.firstCue - b.firstCue,
  );
  for (const use of allUses) use.share = share(use.count, stated);
  const topCount = allUses.length > 0 ? allUses[0].count : 0;

  let comparableSteps = 0;
  let stays = 0;
  let switches = 0;
  const transitionMap = new Map<string, FacetTransition>();
  const runs: FacetRun[] = [];
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i];
    if (value !== null) {
      const open = runs[runs.length - 1];
      if (open && open.value === value && open.toCue === i - 1) {
        open.toCue = i;
        open.length += 1;
      } else {
        runs.push({ value, fromCue: i, toCue: i, length: 1 });
      }
    }
    if (i + 1 < values.length) {
      const next = values[i + 1];
      if (value !== null && next !== null) {
        comparableSteps += 1;
        if (value === next) {
          stays += 1;
        } else {
          switches += 1;
          const key = `${value}\u0000${next}`;
          const existing = transitionMap.get(key);
          if (existing) existing.count += 1;
          else transitionMap.set(key, { from: value, to: next, count: 1 });
        }
      }
    }
  }

  const returns: string[] = [];
  const seenBefore = new Set<string>();
  let previousStated: string | null = null;
  for (const index of statedIndexes) {
    const value = values[index] as string;
    if (
      previousStated !== null &&
      value !== previousStated &&
      seenBefore.has(value) &&
      !returns.includes(value)
    ) {
      returns.push(value);
    }
    seenBefore.add(value);
    previousStated = value;
  }

  const first =
    statedIndexes.length > 0 ? (values[statedIndexes[0]] as string) : null;
  const last =
    statedIndexes.length > 0
      ? (values[statedIndexes[statedIndexes.length - 1]] as string)
      : null;

  return {
    facet,
    stated,
    unstated: cues.length - stated,
    coverage: share(stated, cues.length),
    complete: cues.length > 0 && stated === cues.length,
    distinct: allUses.length,
    uses: allUses.slice(0, MAX_DELIVERY_GROUPS_LISTED),
    usesTruncated: Math.max(0, allUses.length - MAX_DELIVERY_GROUPS_LISTED),
    dominant: allUses
      .filter((use) => use.count === topCount)
      .map((use) => use.value),
    first,
    last,
    openingClosingSame: first !== null && first === last,
    comparableSteps,
    stays,
    switches,
    switchShare:
      comparableSteps === 0 ? null : round4(switches / comparableSteps),
    transitions: [...transitionMap.values()].sort(
      (a, b) =>
        b.count - a.count ||
        a.from.localeCompare(b.from) ||
        a.to.localeCompare(b.to),
    ),
    runs,
    longestRun: runs.reduce((max, run) => Math.max(max, run.length), 0),
    returns,
  };
}

export type OrdinalShape =
  | "empty"
  | "single"
  | "static"
  | "rising"
  | "falling"
  | "arch"
  | "valley"
  | "undulating"
  | "mixed";

/**
 * Shape of a stated ordinal sequence, read over the stated values
 * in order: rising never falls and ends higher, falling never
 * rises and ends lower, arch rises then falls with one direction
 * change, valley falls then rises, undulating changes direction
 * more than once with alternating step signs, mixed is the rest.
 */
export function shapeOfOrdinalSteps(
  values: readonly number[],
): OrdinalShape {
  if (values.length === 0) return "empty";
  if (values.length === 1) return "single";
  const signs: number[] = [];
  for (let i = 1; i < values.length; i += 1) {
    const delta = values[i] - values[i - 1];
    if (delta !== 0) signs.push(Math.sign(delta));
  }
  if (signs.length === 0) return "static";
  const changes: number[] = [];
  for (let i = 1; i < signs.length; i += 1) {
    if (signs[i] !== signs[i - 1]) changes.push(i);
  }
  if (changes.length === 0) return signs[0] > 0 ? "rising" : "falling";
  if (changes.length === 1) return signs[0] > 0 ? "arch" : "valley";
  const alternating = signs.every(
    (sign, i) => i === 0 || sign === -signs[i - 1],
  );
  return alternating ? "undulating" : "mixed";
}

export interface OrdinalStep {
  fromCue: number;
  toCue: number;
  fromWord: string;
  toWord: string;
  /** Table steps moved; positive rises in the table's order. */
  delta: number;
}

export interface OrdinalReading {
  facet: "volume" | "pace";
  /** Table step per cue; null where unstated or a custom word. */
  steps: (number | null)[];
  /** Cues stating a recognised table word. */
  stated: number;
  /** Cues stating a custom word with no table step. */
  customStated: number;
  minStep: number | null;
  maxStep: number | null;
  minWord: string | null;
  maxWord: string | null;
  range: number | null;
  meanStep: number | null;
  medianStep: number | null;
  /** Last stated step minus first stated step. */
  net: number | null;
  /** Sum of absolute adjacent stated-to-stated step moves. */
  travel: number;
  shape: OrdinalShape;
  directions: { rising: number; falling: number; same: number };
  stepList: OrdinalStep[];
  stepListTruncated: number;
  largestRise: OrdinalStep | null;
  largestFall: OrdinalStep | null;
}

function buildOrdinalReading(
  cues: readonly DeliveryCue[],
  facet: "volume" | "pace",
): OrdinalReading {
  const wordAt = facet === "volume" ? volumeWordAtStep : paceWordAtStep;
  const steps = cues.map((cue) =>
    facet === "volume" ? cue.volumeStep : cue.paceStep,
  );
  const statedSteps = steps.filter(
    (step): step is number => step !== null,
  );
  const customStated = cues.filter(
    (cue) => cue[facet] !== null && (facet === "volume" ? cue.volumeStep : cue.paceStep) === null,
  ).length;

  const stepList: OrdinalStep[] = [];
  const directions = { rising: 0, falling: 0, same: 0 };
  let travel = 0;
  let largestRise: OrdinalStep | null = null;
  let largestFall: OrdinalStep | null = null;
  for (let i = 0; i + 1 < cues.length; i += 1) {
    const from = steps[i];
    const to = steps[i + 1];
    if (from === null || to === null) continue;
    const delta = to - from;
    travel += Math.abs(delta);
    if (delta > 0) directions.rising += 1;
    else if (delta < 0) directions.falling += 1;
    else directions.same += 1;
    const step: OrdinalStep = {
      fromCue: i,
      toCue: i + 1,
      fromWord: cues[i][facet] as string,
      toWord: cues[i + 1][facet] as string,
      delta,
    };
    stepList.push(step);
    if (delta > 0 && (largestRise === null || delta > largestRise.delta)) {
      largestRise = step;
    }
    if (delta < 0 && (largestFall === null || delta < largestFall.delta)) {
      largestFall = step;
    }
  }

  const sorted = [...statedSteps].sort((a, b) => a - b);
  const median =
    sorted.length === 0
      ? null
      : sorted.length % 2 === 1
        ? sorted[(sorted.length - 1) / 2]
        : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const minStep = sorted.length > 0 ? sorted[0] : null;
  const maxStep = sorted.length > 0 ? sorted[sorted.length - 1] : null;

  return {
    facet,
    steps,
    stated: statedSteps.length,
    customStated,
    minStep,
    maxStep,
    minWord: minStep === null ? null : wordAt(minStep),
    maxWord: maxStep === null ? null : wordAt(maxStep),
    range:
      minStep === null || maxStep === null ? null : maxStep - minStep,
    meanStep:
      statedSteps.length === 0
        ? null
        : round4(
            statedSteps.reduce((sum, step) => sum + step, 0) /
              statedSteps.length,
          ),
    medianStep: median === null ? null : round4(median),
    net:
      statedSteps.length < 2
        ? null
        : statedSteps[statedSteps.length - 1] - statedSteps[0],
    travel,
    shape: shapeOfOrdinalSteps(statedSteps),
    directions,
    stepList: stepList.slice(0, MAX_DELIVERY_STEPS_LISTED),
    stepListTruncated: Math.max(
      0,
      stepList.length - MAX_DELIVERY_STEPS_LISTED,
    ),
    largestRise,
    largestFall,
  };
}

/* ------------------------------------------------------------------ */
/* Signatures, contrast steps, facet pairs                             */
/* ------------------------------------------------------------------ */

export interface SignatureUse {
  signature: string;
  count: number;
  share: number;
  firstCue: number;
  lastCue: number;
}

export interface SignatureReading {
  /** Cues stating at least one facet or tone. */
  stated: number;
  distinct: number;
  uses: SignatureUse[];
  usesTruncated: number;
  /** Signatures stated at more than one cue. */
  repeated: number;
  dominant: string[];
  runs: FacetRun[];
  longestRun: number;
  /** Adjacent pairs where both cues carry a signature. */
  comparableSteps: number;
  stays: number;
  switches: number;
  switchShare: number | null;
  /** Signatures that return after a different one intervened. */
  returns: string[];
}

function buildSignatureReading(
  cues: readonly DeliveryCue[],
): SignatureReading {
  const signatures = cues.map((cue) => cue.signature);
  const stated = signatures.filter((sig) => sig !== null).length;
  const useMap = new Map<string, SignatureUse>();
  signatures.forEach((sig, index) => {
    if (sig === null) return;
    const existing = useMap.get(sig);
    if (existing) {
      existing.count += 1;
      existing.lastCue = index;
    } else {
      useMap.set(sig, {
        signature: sig,
        count: 1,
        share: 0,
        firstCue: index,
        lastCue: index,
      });
    }
  });
  const allUses = [...useMap.values()].sort(
    (a, b) => b.count - a.count || a.firstCue - b.firstCue,
  );
  for (const use of allUses) use.share = share(use.count, stated);
  const topCount = allUses.length > 0 ? allUses[0].count : 0;

  const runs: FacetRun[] = [];
  let comparableSteps = 0;
  let stays = 0;
  let switches = 0;
  for (let i = 0; i < signatures.length; i += 1) {
    const sig = signatures[i];
    if (sig !== null) {
      const open = runs[runs.length - 1];
      if (open && open.value === sig && open.toCue === i - 1) {
        open.toCue = i;
        open.length += 1;
      } else {
        runs.push({ value: sig, fromCue: i, toCue: i, length: 1 });
      }
    }
    if (i + 1 < signatures.length) {
      const next = signatures[i + 1];
      if (sig !== null && next !== null) {
        comparableSteps += 1;
        if (sig === next) stays += 1;
        else switches += 1;
      }
    }
  }

  const returns: string[] = [];
  const seenBefore = new Set<string>();
  let previous: string | null = null;
  for (const sig of signatures) {
    if (sig === null) continue;
    if (
      previous !== null &&
      sig !== previous &&
      seenBefore.has(sig) &&
      !returns.includes(sig)
    ) {
      returns.push(sig);
    }
    seenBefore.add(sig);
    previous = sig;
  }

  return {
    stated,
    distinct: allUses.length,
    uses: allUses.slice(0, MAX_DELIVERY_GROUPS_LISTED),
    usesTruncated: Math.max(0, allUses.length - MAX_DELIVERY_GROUPS_LISTED),
    repeated: allUses.filter((use) => use.count > 1).length,
    dominant: allUses
      .filter((use) => use.count === topCount)
      .map((use) => use.signature),
    runs,
    longestRun: runs.reduce((max, run) => Math.max(max, run.length), 0),
    comparableSteps,
    stays,
    switches,
    switchShare:
      comparableSteps === 0 ? null : round4(switches / comparableSteps),
    returns,
  };
}

export interface ContrastStep {
  fromCue: number;
  toCue: number;
  /** Facets stated at both cues, so a change can be read. */
  comparedFacets: DeliveryFacet[];
  changedFacets: DeliveryFacet[];
  /** Volume table steps moved; null where either side has no step. */
  volumeDelta: number | null;
  /** Pace table steps moved; null where either side has no step. */
  paceDelta: number | null;
}

export interface ContrastReading {
  /** Adjacent pairs sharing at least one stated facet. */
  comparableSteps: number;
  /** Comparable steps where no compared facet changes. */
  unchangedSteps: number;
  singleFacetSteps: number;
  multiFacetSteps: number;
  /** Mean changed facets per comparable step; null where none. */
  meanChangedFacets: number | null;
  /** Most facets changed at one comparable step. */
  largestChange: number;
  largestChangeSteps: ContrastStep[];
  steps: ContrastStep[];
  stepsTruncated: number;
}

function buildContrast(cues: readonly DeliveryCue[]): ContrastReading {
  const steps: ContrastStep[] = [];
  for (let i = 0; i + 1 < cues.length; i += 1) {
    const from = cues[i];
    const to = cues[i + 1];
    const comparedFacets = DELIVERY_FACETS.filter(
      (facet) => from[facet] !== null && to[facet] !== null,
    );
    if (comparedFacets.length === 0) continue;
    steps.push({
      fromCue: i,
      toCue: i + 1,
      comparedFacets,
      changedFacets: comparedFacets.filter(
        (facet) => from[facet] !== to[facet],
      ),
      volumeDelta:
        from.volumeStep === null || to.volumeStep === null
          ? null
          : to.volumeStep - from.volumeStep,
      paceDelta:
        from.paceStep === null || to.paceStep === null
          ? null
          : to.paceStep - from.paceStep,
    });
  }
  const largestChange = steps.reduce(
    (max, step) => Math.max(max, step.changedFacets.length),
    0,
  );
  return {
    comparableSteps: steps.length,
    unchangedSteps: steps.filter((s) => s.changedFacets.length === 0).length,
    singleFacetSteps: steps.filter((s) => s.changedFacets.length === 1).length,
    multiFacetSteps: steps.filter((s) => s.changedFacets.length >= 2).length,
    meanChangedFacets:
      steps.length === 0
        ? null
        : round4(
            steps.reduce((sum, s) => sum + s.changedFacets.length, 0) /
              steps.length,
          ),
    largestChange,
    largestChangeSteps:
      largestChange === 0
        ? []
        : steps
            .filter((s) => s.changedFacets.length === largestChange)
            .slice(0, MAX_DELIVERY_STEPS_LISTED),
    steps: steps.slice(0, MAX_DELIVERY_STEPS_LISTED),
    stepsTruncated: Math.max(0, steps.length - MAX_DELIVERY_STEPS_LISTED),
  };
}

export interface FacetPairUse {
  aValue: string;
  bValue: string;
  count: number;
  share: number;
}

export interface FacetPair {
  a: DeliveryFacet;
  b: DeliveryFacet;
  /** Cues stating both facets. */
  coStated: number;
  distinctPairs: number;
  uses: FacetPairUse[];
  usesTruncated: number;
}

function buildPairs(cues: readonly DeliveryCue[]): FacetPair[] {
  const pairs: FacetPair[] = [];
  for (let i = 0; i < DELIVERY_FACETS.length; i += 1) {
    for (let j = i + 1; j < DELIVERY_FACETS.length; j += 1) {
      const a = DELIVERY_FACETS[i];
      const b = DELIVERY_FACETS[j];
      const useMap = new Map<string, FacetPairUse>();
      let coStated = 0;
      for (const cue of cues) {
        const aValue = cue[a];
        const bValue = cue[b];
        if (aValue === null || bValue === null) continue;
        coStated += 1;
        const key = `${aValue}\u0000${bValue}`;
        const existing = useMap.get(key);
        if (existing) existing.count += 1;
        else useMap.set(key, { aValue, bValue, count: 1, share: 0 });
      }
      const allUses = [...useMap.values()].sort(
        (x, y) =>
          y.count - x.count ||
          x.aValue.localeCompare(y.aValue) ||
          x.bValue.localeCompare(y.bValue),
      );
      for (const use of allUses) use.share = share(use.count, coStated);
      pairs.push({
        a,
        b,
        coStated,
        distinctPairs: allUses.length,
        uses: allUses.slice(0, MAX_DELIVERY_GROUPS_LISTED),
        usesTruncated: Math.max(
          0,
          allUses.length - MAX_DELIVERY_GROUPS_LISTED,
        ),
      });
    }
  }
  return pairs;
}

/* ------------------------------------------------------------------ */
/* Groups, word uses, written marks, lengths                           */
/* ------------------------------------------------------------------ */

export interface DeliveryGroup {
  name: string;
  cueCount: number;
  statedCues: number;
  firstCue: number;
  lastCue: number;
  modeUses: FacetUse[];
  dominantModes: string[];
  distinctSignatures: number;
  /**
   * Mode switches between consecutive members of this group in cue
   * order, where both state a mode. Members need not be adjacent
   * cues; the count reads the group's own sequence.
   */
  modeSwitchesWithin: number;
  comparableModeStepsWithin: number;
}

export interface GroupReading {
  groups: DeliveryGroup[];
  groupCount: number;
  groupsTruncated: number;
}

function buildGroups(
  cues: readonly DeliveryCue[],
  keyOf: (cue: DeliveryCue) => string | null,
): GroupReading {
  const members = new Map<string, DeliveryCue[]>();
  for (const cue of cues) {
    const key = keyOf(cue);
    if (key === null) continue;
    const list = members.get(key);
    if (list) list.push(cue);
    else members.set(key, [cue]);
  }
  const groups: DeliveryGroup[] = [];
  for (const [name, list] of members) {
    const modeReading = buildFacetReading(list, "mode");
    // Facet indexes above are positions within the group; remap the
    // use positions back to cue indexes for the group reading.
    const modeUses = modeReading.uses.map((use) => ({
      ...use,
      firstCue: list[use.firstCue].index,
      lastCue: list[use.lastCue].index,
    }));
    let modeSwitchesWithin = 0;
    let comparableModeStepsWithin = 0;
    const modes = list
      .map((cue) => cue.mode)
      .filter((mode): mode is string => mode !== null);
    for (let i = 1; i < modes.length; i += 1) {
      comparableModeStepsWithin += 1;
      if (modes[i] !== modes[i - 1]) modeSwitchesWithin += 1;
    }
    groups.push({
      name,
      cueCount: list.length,
      statedCues: list.filter((cue) => cue.deliveryStated).length,
      firstCue: list[0].index,
      lastCue: list[list.length - 1].index,
      modeUses,
      dominantModes: modeReading.dominant,
      distinctSignatures: new Set(
        list
          .map((cue) => cue.signature)
          .filter((sig): sig is string => sig !== null),
      ).size,
      modeSwitchesWithin,
      comparableModeStepsWithin,
    });
  }
  groups.sort((a, b) => a.firstCue - b.firstCue);
  return {
    groups: groups.slice(0, MAX_DELIVERY_GROUPS_LISTED),
    groupCount: groups.length,
    groupsTruncated: Math.max(0, groups.length - MAX_DELIVERY_GROUPS_LISTED),
  };
}

export interface WordUse {
  word: string;
  count: number;
  /** Share of all uses in this list. */
  share: number;
  firstCue: number;
  lastCue: number;
}

export interface WordUseReading {
  uses: WordUse[];
  distinct: number;
  total: number;
  usesTruncated: number;
}

function buildWordUses(
  cues: readonly DeliveryCue[],
  wordsOf: (cue: DeliveryCue) => readonly string[],
): WordUseReading {
  const useMap = new Map<string, WordUse>();
  let total = 0;
  for (const cue of cues) {
    for (const word of wordsOf(cue)) {
      total += 1;
      const existing = useMap.get(word);
      if (existing) {
        existing.count += 1;
        existing.lastCue = cue.index;
      } else {
        useMap.set(word, {
          word,
          count: 1,
          share: 0,
          firstCue: cue.index,
          lastCue: cue.index,
        });
      }
    }
  }
  const allUses = [...useMap.values()].sort(
    (a, b) => b.count - a.count || a.firstCue - b.firstCue,
  );
  for (const use of allUses) use.share = share(use.count, total);
  return {
    uses: allUses.slice(0, MAX_DELIVERY_USES_LISTED),
    distinct: allUses.length,
    total,
    usesTruncated: Math.max(0, allUses.length - MAX_DELIVERY_USES_LISTED),
  };
}

export interface MarksReading {
  /** Written emphasis marks across all cues. */
  emphasisTotal: number;
  cuesWithEmphasis: number;
  emphasizedWordUses: WordUseReading;
  capsWordUses: WordUseReading;
  adlibTotal: number;
  cuesWithAdlibs: number;
  adlibUses: WordUseReading;
  breathCueTotal: number;
  cuesWithBreathCues: number;
  breathCueUses: WordUseReading;
}

function buildMarks(cues: readonly DeliveryCue[]): MarksReading {
  return {
    emphasisTotal: cues.reduce((sum, cue) => sum + cue.emphasisCount, 0),
    cuesWithEmphasis: cues.filter((cue) => cue.emphasisCount > 0).length,
    emphasizedWordUses: buildWordUses(cues, (cue) => cue.emphasizedWords),
    capsWordUses: buildWordUses(cues, (cue) => cue.capsWords),
    adlibTotal: cues.reduce((sum, cue) => sum + cue.adlibCount, 0),
    cuesWithAdlibs: cues.filter((cue) => cue.adlibCount > 0).length,
    adlibUses: buildWordUses(cues, (cue) => cue.adlibs),
    breathCueTotal: cues.reduce((sum, cue) => sum + cue.breathCues.length, 0),
    cuesWithBreathCues: cues.filter((cue) => cue.breathCues.length > 0).length,
    breathCueUses: buildWordUses(cues, (cue) => cue.breathCues),
  };
}

export type DeliveryLengthUnit = "bars" | "beats" | "seconds" | "lines";

export interface LengthModeShare {
  mode: string;
  length: number;
  share: number;
}

export interface LengthReading {
  unit: DeliveryLengthUnit;
  cuesStating: number;
  /** Sum of the stated lengths; the known part, always reported. */
  knownLength: number;
  /** True where every cue states a length in this unit. */
  complete: boolean;
  /** Total length where complete, else null. */
  totalLength: number | null;
  /**
   * Share of the total length whose cue states a delivery, where
   * complete; null otherwise, never estimated from the known part.
   */
  statedDeliveryShare: number | null;
  /** Mode shares of total length where complete; empty otherwise. */
  modeShares: LengthModeShare[];
  /** Length whose cue states no mode, where complete. */
  unstatedModeLength: number | null;
}

function buildLengths(cues: readonly DeliveryCue[]): LengthReading[] {
  const units: { unit: DeliveryLengthUnit; of: (cue: DeliveryCue) => number | null }[] = [
    { unit: "bars", of: (cue) => cue.bars },
    { unit: "beats", of: (cue) => cue.beats },
    { unit: "seconds", of: (cue) => cue.durationSeconds },
    { unit: "lines", of: (cue) => cue.lines },
  ];
  return units.map(({ unit, of }) => {
    const stated = cues.filter((cue) => of(cue) !== null);
    const knownLength = stated.reduce(
      (sum, cue) => sum + (of(cue) as number),
      0,
    );
    const complete = cues.length > 0 && stated.length === cues.length;
    let statedDeliveryShare: number | null = null;
    let unstatedModeLength: number | null = null;
    const modeShares: LengthModeShare[] = [];
    if (complete) {
      const statedLength = cues
        .filter((cue) => cue.deliveryStated)
        .reduce((sum, cue) => sum + (of(cue) as number), 0);
      statedDeliveryShare = share(statedLength, knownLength);
      unstatedModeLength = cues
        .filter((cue) => cue.mode === null)
        .reduce((sum, cue) => sum + (of(cue) as number), 0);
      const byMode = new Map<string, number>();
      for (const cue of cues) {
        if (cue.mode === null) continue;
        byMode.set(cue.mode, (byMode.get(cue.mode) ?? 0) + (of(cue) as number));
      }
      for (const [mode, length] of byMode) {
        modeShares.push({ mode, length, share: share(length, knownLength) });
      }
      modeShares.sort((a, b) => b.length - a.length || a.mode.localeCompare(b.mode));
    }
    return {
      unit,
      cuesStating: stated.length,
      knownLength: round4(knownLength),
      complete,
      totalLength: complete ? round4(knownLength) : null,
      statedDeliveryShare,
      modeShares,
      unstatedModeLength:
        unstatedModeLength === null ? null : round4(unstatedModeLength),
    };
  });
}

export interface RepeatModeUse {
  mode: string;
  /** Plays of cues stating this mode, repeats included. */
  plays: number;
  /** Share of plays whose cue states a mode. */
  share: number;
}

function buildRepeatModeUses(cues: readonly DeliveryCue[]): RepeatModeUse[] {
  const byMode = new Map<string, number>();
  let statedPlays = 0;
  for (const cue of cues) {
    if (cue.mode === null) continue;
    statedPlays += cue.repeatCount;
    byMode.set(cue.mode, (byMode.get(cue.mode) ?? 0) + cue.repeatCount);
  }
  return [...byMode.entries()]
    .map(([mode, plays]) => ({ mode, plays, share: share(plays, statedPlays) }))
    .sort((a, b) => b.plays - a.plays || a.mode.localeCompare(b.mode));
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedDeliveryShape {
  id: string;
  name: string;
  /** The exact operational definition a match satisfies. */
  definition: string;
}

export const NAMED_DELIVERY_SHAPES: readonly NamedDeliveryShape[] = [
  {
    id: "one-mode-throughout",
    name: "one mode throughout",
    definition:
      "At least two cues, every cue states a mode, and every stated mode is the same.",
  },
  {
    id: "one-mode-where-stated",
    name: "one mode where stated",
    definition:
      "At least two cues state a mode, every stated mode is the same, and at least one cue states no mode.",
  },
  {
    id: "alternating-modes",
    name: "alternating modes",
    definition:
      "Every cue states a mode, at least four cues, exactly two modes, and every adjacent pair switches.",
  },
  {
    id: "mode-switches-every-cue",
    name: "mode switches every cue",
    definition:
      "Every cue states a mode, at least three cues, and every adjacent pair switches mode.",
  },
  {
    id: "return-to-opening-mode",
    name: "return to the opening mode",
    definition:
      "Every cue states a mode, at least three cues, the last mode matches the first, and some middle cue states a different mode.",
  },
  {
    id: "opening-mode-returns",
    name: "opening mode returns",
    definition:
      "The first stated mode is stated again after a different stated mode intervened; unstated cues may sit between.",
  },
  {
    id: "volume-arch",
    name: "volume arch",
    definition:
      "At least three stated volume steps, rising then falling with one direction change.",
  },
  {
    id: "volume-valley",
    name: "volume valley",
    definition:
      "At least three stated volume steps, falling then rising with one direction change.",
  },
  {
    id: "volume-rises-throughout",
    name: "volume rises throughout",
    definition:
      "At least three stated volume steps, never falling and ending higher than they start.",
  },
  {
    id: "volume-falls-throughout",
    name: "volume falls throughout",
    definition:
      "At least three stated volume steps, never rising and ending lower than they start.",
  },
  {
    id: "soft-opening-full-close",
    name: "soft opening, full close",
    definition:
      "Stated volume steps never fall, the first sits at soft or below (step 2), and the last at very-loud or above (step 7).",
  },
  {
    id: "full-opening-soft-close",
    name: "full opening, soft close",
    definition:
      "Stated volume steps never rise, the first sits at very-loud or above (step 7), and the last at soft or below (step 2).",
  },
  {
    id: "pace-rises-throughout",
    name: "pace rises throughout",
    definition:
      "At least three stated pace steps, never falling and ending higher than they start.",
  },
  {
    id: "pace-falls-throughout",
    name: "pace falls throughout",
    definition:
      "At least three stated pace steps, never rising and ending lower than they start.",
  },
  {
    id: "volume-pace-countermove",
    name: "volume and pace countermove",
    definition:
      "At least two adjacent steps state both a volume and a pace move, and every such step moves them in opposite table directions.",
  },
  {
    id: "solo-to-layered",
    name: "solo to layered",
    definition:
      "The first cue states solo layering and the last cue states a different layering.",
  },
  {
    id: "layered-to-solo",
    name: "layered to solo",
    definition:
      "The first cue states a layering other than solo and the last cue states solo.",
  },
  {
    id: "call-and-response-present",
    name: "call-and-response present",
    definition: "At least one cue states call-and-response layering.",
  },
  {
    id: "persona-change",
    name: "persona change",
    definition: "At least two distinct personas are stated.",
  },
  {
    id: "one-signature-throughout",
    name: "one signature throughout",
    definition:
      "At least two cues, every cue carries a signature, and every signature is the same.",
  },
  {
    id: "signature-returns",
    name: "signature returns",
    definition:
      "A stated signature is stated again after a different stated signature intervened.",
  },
  {
    id: "multi-facet-contrast",
    name: "multi-facet contrast",
    definition:
      "At least one adjacent comparable step changes at least the stated threshold of facets (three by default).",
  },
];

export interface DeliveryShapeMatch extends NamedDeliveryShape {
  /** The counts that satisfy the definition, in plain words. */
  evidence: string;
}

function buildShapes(
  cues: readonly DeliveryCue[],
  facets: Record<DeliveryFacet, FacetReading>,
  volume: OrdinalReading,
  pace: OrdinalReading,
  signatures: SignatureReading,
  contrast: ContrastReading,
  multiFacetThreshold: number,
): DeliveryShapeMatch[] {
  const matches: DeliveryShapeMatch[] = [];
  const add = (id: string, evidence: string): void => {
    const shape = NAMED_DELIVERY_SHAPES.find((entry) => entry.id === id);
    if (shape) matches.push({ ...shape, evidence });
  };

  const mode = facets.mode;
  const modes = cues
    .map((cue) => cue.mode)
    .filter((value): value is string => value !== null);
  if (cues.length >= 2 && mode.complete && mode.distinct === 1) {
    add(
      "one-mode-throughout",
      `${modes[0]} at all ${cues.length} cues`,
    );
  }
  if (mode.stated >= 2 && mode.distinct === 1 && !mode.complete) {
    add(
      "one-mode-where-stated",
      `${modes[0]} at ${mode.stated} of ${cues.length} cues`,
    );
  }
  if (
    cues.length >= 4 &&
    mode.complete &&
    mode.distinct === 2 &&
    mode.switches === cues.length - 1
  ) {
    add(
      "alternating-modes",
      `${mode.uses.map((use) => use.value).join(" and ")} alternating across ${cues.length} cues`,
    );
  }
  if (
    cues.length >= 3 &&
    mode.complete &&
    mode.switches === cues.length - 1
  ) {
    add(
      "mode-switches-every-cue",
      `${mode.switches} switches across ${cues.length} cues`,
    );
  }
  if (
    cues.length >= 3 &&
    mode.complete &&
    modes[0] === modes[modes.length - 1] &&
    modes.some((value) => value !== modes[0])
  ) {
    add(
      "return-to-opening-mode",
      `${modes[0]} opens and closes, with ${mode.distinct - 1} other mode${mode.distinct === 2 ? "" : "s"} between`,
    );
  }
  if (modes.length >= 3 && mode.returns.includes(modes[0])) {
    add("opening-mode-returns", `${modes[0]} returns after another mode`);
  }

  const volumeSteps = volume.steps.filter(
    (step): step is number => step !== null,
  );
  if (volumeSteps.length >= 3 && volume.shape === "arch") {
    add(
      "volume-arch",
      `${volume.minWord} to ${volume.maxWord} and back across ${volumeSteps.length} stated cues`,
    );
  }
  if (volumeSteps.length >= 3 && volume.shape === "valley") {
    add(
      "volume-valley",
      `${volume.maxWord} down to ${volume.minWord} and back across ${volumeSteps.length} stated cues`,
    );
  }
  if (volumeSteps.length >= 3 && volume.shape === "rising") {
    add(
      "volume-rises-throughout",
      `${volumeWordAtStep(volumeSteps[0])} to ${volumeWordAtStep(volumeSteps[volumeSteps.length - 1])} across ${volumeSteps.length} stated cues`,
    );
  }
  if (volumeSteps.length >= 3 && volume.shape === "falling") {
    add(
      "volume-falls-throughout",
      `${volumeWordAtStep(volumeSteps[0])} to ${volumeWordAtStep(volumeSteps[volumeSteps.length - 1])} across ${volumeSteps.length} stated cues`,
    );
  }
  if (
    volumeSteps.length >= 2 &&
    volumeSteps[0] <= 2 &&
    volumeSteps[volumeSteps.length - 1] >= 7 &&
    volumeSteps.every((step, i) => i === 0 || step >= volumeSteps[i - 1])
  ) {
    add(
      "soft-opening-full-close",
      `${volumeWordAtStep(volumeSteps[0])} opening to ${volumeWordAtStep(volumeSteps[volumeSteps.length - 1])} close`,
    );
  }
  if (
    volumeSteps.length >= 2 &&
    volumeSteps[0] >= 7 &&
    volumeSteps[volumeSteps.length - 1] <= 2 &&
    volumeSteps.every((step, i) => i === 0 || step <= volumeSteps[i - 1])
  ) {
    add(
      "full-opening-soft-close",
      `${volumeWordAtStep(volumeSteps[0])} opening to ${volumeWordAtStep(volumeSteps[volumeSteps.length - 1])} close`,
    );
  }

  const paceSteps = pace.steps.filter(
    (step): step is number => step !== null,
  );
  if (paceSteps.length >= 3 && pace.shape === "rising") {
    add(
      "pace-rises-throughout",
      `${paceWordAtStep(paceSteps[0])} to ${paceWordAtStep(paceSteps[paceSteps.length - 1])} across ${paceSteps.length} stated cues`,
    );
  }
  if (paceSteps.length >= 3 && pace.shape === "falling") {
    add(
      "pace-falls-throughout",
      `${paceWordAtStep(paceSteps[0])} to ${paceWordAtStep(paceSteps[paceSteps.length - 1])} across ${paceSteps.length} stated cues`,
    );
  }

  // Read from the cues, not the capped contrast step list.
  let countermoveSteps = 0;
  let countermoveHolds = true;
  for (let i = 0; i + 1 < cues.length; i += 1) {
    const from = cues[i];
    const to = cues[i + 1];
    if (
      from.volumeStep === null || to.volumeStep === null ||
      from.paceStep === null || to.paceStep === null
    ) {
      continue;
    }
    const volumeDelta = to.volumeStep - from.volumeStep;
    const paceDelta = to.paceStep - from.paceStep;
    if (volumeDelta === 0 || paceDelta === 0) continue;
    countermoveSteps += 1;
    if (Math.sign(volumeDelta) !== -Math.sign(paceDelta)) {
      countermoveHolds = false;
    }
  }
  if (countermoveSteps >= 2 && countermoveHolds) {
    add(
      "volume-pace-countermove",
      `${countermoveSteps} steps move volume and pace in opposite directions`,
    );
  }

  const firstLayering = cues.length > 0 ? cues[0].layering : null;
  const lastLayering =
    cues.length > 0 ? cues[cues.length - 1].layering : null;
  if (
    cues.length >= 2 &&
    firstLayering === "solo" &&
    lastLayering !== null &&
    lastLayering !== "solo"
  ) {
    add("solo-to-layered", `solo opens, ${lastLayering} closes`);
  }
  if (
    cues.length >= 2 &&
    firstLayering !== null &&
    firstLayering !== "solo" &&
    lastLayering === "solo"
  ) {
    add("layered-to-solo", `${firstLayering} opens, solo closes`);
  }
  const callResponse = facets.layering.uses.find(
    (use) => use.value === "call-and-response",
  );
  if (callResponse) {
    add(
      "call-and-response-present",
      `call-and-response at ${callResponse.count} cue${callResponse.count === 1 ? "" : "s"}`,
    );
  }

  const personas = new Set(
    cues
      .map((cue) => cue.persona)
      .filter((value): value is string => value !== null),
  );
  if (personas.size >= 2) {
    add(
      "persona-change",
      `${personas.size} personas stated: ${[...personas].join(", ")}`,
    );
  }

  if (
    cues.length >= 2 &&
    signatures.stated === cues.length &&
    signatures.distinct === 1
  ) {
    add(
      "one-signature-throughout",
      `${signatures.uses[0].signature} at all ${cues.length} cues`,
    );
  }
  if (signatures.returns.length > 0) {
    add(
      "signature-returns",
      `${signatures.returns.length} signature${signatures.returns.length === 1 ? "" : "s"} return after another intervened`,
    );
  }
  if (contrast.largestChange >= multiFacetThreshold) {
    add(
      "multi-facet-contrast",
      `${contrast.largestChange} facets change at cue ${contrast.largestChangeSteps[0].fromCue + 1} to ${contrast.largestChangeSteps[0].toCue + 1}`,
    );
  }

  return matches;
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface DeliveryReading {
  /** Cues in the expanded input, before the reading cap. */
  requestedCues: number;
  /** Cues beyond MAX_DELIVERY_CUES, counted and not read. */
  truncated: number;
  cues: DeliveryCue[];
  unread: UnreadDeliveryInput[];
  cueCount: number;
  /** Cues stating any facet, tone, effect, or direction. */
  statedCueCount: number;
  unstatedCueCount: number;
  /** Share of cues stating a delivery. */
  coverage: number;
  /** Plays with repeat counts included. */
  expandedCueCount: number;
  distinctLabels: number;
  distinctKinds: number;
  facets: Record<DeliveryFacet, FacetReading>;
  volume: OrdinalReading;
  pace: OrdinalReading;
  signatures: SignatureReading;
  contrast: ContrastReading;
  pairs: FacetPair[];
  byLabel: GroupReading;
  byKind: GroupReading;
  bySection: GroupReading;
  byVoice: GroupReading;
  byPersona: GroupReading;
  toneUses: WordUseReading;
  effectUses: WordUseReading;
  directionUses: WordUseReading;
  alsoModeUses: WordUseReading;
  marks: MarksReading;
  lengths: LengthReading[];
  repeatModeUses: RepeatModeUse[];
  /** Unusable field names with counts, across all read cues. */
  unusableFieldCounts: { field: string; count: number }[];
  namedShapes: DeliveryShapeMatch[];
  assumptions: string[];
  label: string;
}

export function describeDelivery(
  input: readonly DeliveryInput[] | string,
  options: DeliveryOptions = {},
): DeliveryReading {
  const { cues, unread, requestedCues, truncated, assumptions, form } =
    normalize(input, options);
  const allAssumptions = [...assumptions];

  let multiFacetThreshold = 3;
  if (options.multiFacetChangeAtLeast !== undefined) {
    if (
      Number.isInteger(options.multiFacetChangeAtLeast) &&
      options.multiFacetChangeAtLeast >= 2 &&
      options.multiFacetChangeAtLeast <= DELIVERY_FACETS.length
    ) {
      multiFacetThreshold = options.multiFacetChangeAtLeast;
    } else {
      allAssumptions.push(
        "The multi-facet contrast threshold sits outside 2..6 and was " +
          "set aside; the stated default of three facets was read.",
      );
    }
  }

  const facets = Object.fromEntries(
    DELIVERY_FACETS.map((facet) => [facet, buildFacetReading(cues, facet)]),
  ) as Record<DeliveryFacet, FacetReading>;
  const volume = buildOrdinalReading(cues, "volume");
  const pace = buildOrdinalReading(cues, "pace");
  const signatures = buildSignatureReading(cues);
  const contrast = buildContrast(cues);
  const namedShapes = buildShapes(
    cues,
    facets,
    volume,
    pace,
    signatures,
    contrast,
    multiFacetThreshold,
  );
  const statedCueCount = cues.filter((cue) => cue.deliveryStated).length;
  const expandedCueCount = cues.reduce(
    (sum, cue) => sum + cue.repeatCount,
    0,
  );

  allAssumptions.push(
    "Delivery is read only where stated; a label, section, or lyric " +
      "wording states no mode, and unstated cues are counted, not filled in.",
    "Volume and pace steps are positions in their stated word tables, " +
      "not loudness or tempo measurements, and dynamics markings and " +
      "BPM are not read as volume or pace here.",
    "Tone words, effect names, personas, voices, and directions are " +
      "kept verbatim and counted as written; custom facet words keep " +
      "their own identity and are never forced into a known word.",
    "ALL-CAPS and marked words are counted as written emphasis and " +
      "parenthetical text as a written ad-lib; both describe the page.",
  );
  if (form === "document") {
    allAssumptions.push(
      "The input was read as a lyric document: header lines set the " +
        "section and every other non-empty line is one cue.",
    );
  }
  if (truncated > 0) {
    allAssumptions.push(
      `${truncated} cues beyond the ${MAX_DELIVERY_CUES}-cue reading ` +
        "cap are counted in requestedCues and were not read.",
    );
  }
  for (const facet of DELIVERY_FACETS) {
    const reading = facets[facet];
    if (reading.stated > 0 && !reading.complete) {
      allAssumptions.push(
        `The ${facet} facet is stated for ${reading.stated} of ` +
          `${cues.length} cues; its sequence reads the stated values ` +
          "in order and fills in none of the rest.",
      );
    }
  }
  if (cues.some((cue) => cue.repeatCount > 1)) {
    allAssumptions.push(
      "Repeat counts state total plays; the written cues are the " +
        "reading's subject, with repeat-weighted mode uses and the " +
        "expansion reported beside them.",
    );
  }

  const unusableMap = new Map<string, number>();
  for (const cue of cues) {
    for (const field of cue.unusableFields) {
      unusableMap.set(field, (unusableMap.get(field) ?? 0) + 1);
    }
  }

  const modeText =
    facets.mode.stated === 0
      ? "no mode stated"
      : `modes ${facets.mode.uses.map((use) => use.value).join(", ")}`;
  const label =
    cues.length === 0
      ? "No delivery cues to read; unread input is counted as given."
      : `${cues.length} ${cues.length === 1 ? "cue" : "cues"} with ` +
        `delivery stated at ${statedCueCount} of ${cues.length}, ` +
        modeText +
        (namedShapes.length > 0
          ? `; the stated delivery matches ${namedShapes.map((s) => s.name).join(", ")}`
          : "") +
        "; the delivery is described, not graded.";

  return {
    requestedCues,
    truncated,
    cues,
    unread,
    cueCount: cues.length,
    statedCueCount,
    unstatedCueCount: cues.length - statedCueCount,
    coverage: share(statedCueCount, cues.length),
    expandedCueCount,
    distinctLabels: new Set(cues.map((cue) => cue.labelKey)).size,
    distinctKinds: new Set(
      cues.map((cue) =>
        cue.kind === "custom" || cue.kind === "unlabeled"
          ? `${cue.kind}:${cue.labelKey}`
          : cue.kind,
      ),
    ).size,
    facets,
    volume,
    pace,
    signatures,
    contrast,
    pairs: buildPairs(cues),
    byLabel: buildGroups(cues, (cue) => cue.label),
    byKind: buildGroups(cues, (cue) =>
      cue.kind === "custom" || cue.kind === "unlabeled"
        ? `${cue.kind}: ${cue.label}`
        : cue.kind,
    ),
    bySection: buildGroups(cues, (cue) => cue.section),
    byVoice: buildGroups(cues, (cue) => cue.voice),
    byPersona: buildGroups(cues, (cue) => cue.persona),
    toneUses: buildWordUses(cues, (cue) => cue.tones),
    effectUses: buildWordUses(cues, (cue) => cue.effects),
    directionUses: buildWordUses(cues, (cue) =>
      cue.direction === null ? [] : [cue.direction],
    ),
    alsoModeUses: buildWordUses(cues, (cue) => cue.alsoModes),
    marks: buildMarks(cues),
    lengths: buildLengths(cues),
    repeatModeUses: buildRepeatModeUses(cues),
    unusableFieldCounts: [...unusableMap.entries()]
      .map(([field, count]) => ({ field, count }))
      .sort((a, b) => b.count - a.count || a.field.localeCompare(b.field)),
    namedShapes,
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeDelivery. */
export const describeDeliveryDepth = describeDelivery;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedDelivery {
  cues: DeliveryCueObject[];
  unread: UnreadDeliveryInput[];
  /** True when an expansion listed fewer cues than it counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(cue: DeliveryCue): DeliveryCueObject {
  const object: DeliveryCueObject = {};
  if (cue.label !== "(unlabeled)") object.label = cue.label;
  if (cue.kindSource === "stated") object.kind = cue.kind;
  if (cue.section !== null) object.section = cue.section;
  if (cue.voice !== null) object.voice = cue.voice;
  if (cue.persona !== null) object.persona = cue.persona;
  if (cue.mode !== null) object.mode = cue.mode;
  if (cue.alsoModes.length > 0) object.alsoModes = [...cue.alsoModes];
  if (cue.volume !== null) object.volume = cue.volume;
  if (cue.pace !== null) object.pace = cue.pace;
  if (cue.register !== null) object.register = cue.register;
  if (cue.articulation !== null) object.articulation = cue.articulation;
  if (cue.layering !== null) object.layering = cue.layering;
  if (cue.tones.length > 0) object.tones = [...cue.tones];
  if (cue.effects.length > 0) object.effects = [...cue.effects];
  if (cue.direction !== null) object.direction = cue.direction;
  if (cue.text !== null) object.text = cue.text;
  const statedEmphasis =
    cue.emphasisCount - cue.emphasizedWords.length - cue.capsWords.length;
  if (statedEmphasis > 0) object.emphasis = statedEmphasis;
  if (cue.emphasizedWords.length > 0) {
    object.emphasizedWords = [...cue.emphasizedWords];
  }
  if (cue.capsWords.length > 0) object.capsWords = [...cue.capsWords];
  if (cue.adlibs.length > 0) object.adlibs = [...cue.adlibs];
  const statedAdlibs = cue.adlibCount - cue.adlibs.length;
  if (statedAdlibs > 0) object.adlibCount = statedAdlibs;
  if (cue.breathCues.length > 0) object.breathCues = [...cue.breathCues];
  if (cue.bars !== null) object.bars = cue.bars;
  if (cue.beats !== null) object.beats = cue.beats;
  if (cue.durationSeconds !== null) {
    object.durationSeconds = cue.durationSeconds;
  }
  if (cue.lines !== null) object.lines = cue.lines;
  if (cue.repeatCount !== 1) object.repeatCount = cue.repeatCount;
  return object;
}

/**
 * List every play the repeat counts state, in order, each play
 * carrying its cue's stated delivery with the repeat count spent.
 * The list caps at MAX_EXPANDED_DELIVERY_CUES; the expanded count
 * in the reading stays exact.
 */
export function expandDeliveryRepeats(
  input: readonly DeliveryInput[] | string,
  options: DeliveryOptions = {},
): TransformedDelivery {
  const { cues, unread } = normalize(input, options);
  const expanded: DeliveryCueObject[] = [];
  let truncated = false;
  for (const cue of cues) {
    for (let play = 0; play < cue.repeatCount; play += 1) {
      if (expanded.length >= MAX_EXPANDED_DELIVERY_CUES) {
        truncated = true;
        break;
      }
      const object = toObject(cue);
      delete object.repeatCount;
      expanded.push(object);
    }
    if (truncated) break;
  }
  const totalPlays = cues.reduce((sum, cue) => sum + cue.repeatCount, 0);
  return {
    cues: expanded,
    unread,
    truncated: truncated || expanded.length < totalPlays,
    description:
      `${cues.length} written cues expand to ${totalPlays} plays` +
      (expanded.length < totalPlays
        ? `; ${expanded.length} are listed`
        : "") +
      ".",
  };
}

/** The same stated cues in reverse order, repeats kept as written. */
export function reverseDelivery(
  input: readonly DeliveryInput[] | string,
  options: DeliveryOptions = {},
): TransformedDelivery {
  const { cues, unread } = normalize(input, options);
  return {
    cues: [...cues].reverse().map(toObject),
    unread,
    truncated: false,
    description: `${cues.length} cues in reverse order.`,
  };
}

/**
 * Keep one facet (with label, section, voice, and persona) and set
 * the rest aside, so a single facet's sequence can be read alone.
 * Cues stating nothing of the facet stay as label-only cues where
 * they carry a label or section, and are counted unread otherwise.
 */
export function projectDeliveryFacet(
  input: readonly DeliveryInput[] | string,
  facet: DeliveryFacet,
  options: DeliveryOptions = {},
): TransformedDelivery {
  const { cues, unread } = normalize(input, options);
  const projected: DeliveryCueObject[] = [];
  const extraUnread: UnreadDeliveryInput[] = [];
  for (const cue of cues) {
    const object: DeliveryCueObject = {};
    if (cue.label !== "(unlabeled)") object.label = cue.label;
    if (cue.section !== null) object.section = cue.section;
    if (cue.voice !== null) object.voice = cue.voice;
    if (cue.persona !== null) object.persona = cue.persona;
    if (cue[facet] !== null) object[facet] = cue[facet] as string;
    if (Object.keys(object).length === 0) {
      extraUnread.push({
        index: cue.index,
        reason: `states no ${facet} and carries no label or section`,
        given: cue.signature ?? cue.direction ?? "",
      });
    } else {
      projected.push(object);
    }
  }
  return {
    cues: projected,
    unread: [...unread, ...extraUnread],
    truncated: false,
    description:
      `${projected.length} cues projected onto the ${facet} facet` +
      (extraUnread.length > 0
        ? `; ${extraUnread.length} set aside as unread`
        : "") +
      ".",
  };
}

export interface FacetUseDelta {
  value: string;
  /** Share of stated cues in the first reading. */
  firstShare: number;
  secondShare: number;
  /** Second share minus first share. */
  delta: number;
}

export interface DeliveryComparison {
  first: DeliveryReading;
  second: DeliveryReading;
  cueCountDelta: number;
  coverageDelta: number;
  /** Per-facet use-share deltas over every value either side states. */
  facetDeltas: Record<DeliveryFacet, FacetUseDelta[]>;
  facetSwitchDeltas: Record<DeliveryFacet, number>;
  sharedSignatures: string[];
  /** Shared signatures over distinct signatures on either side. */
  signatureOverlap: number;
  sharedTones: string[];
  toneOverlap: number;
  label: string;
}

function overlapOf(first: readonly string[], second: readonly string[]): {
  shared: string[];
  overlap: number;
} {
  const secondSet = new Set(second);
  const shared = [...new Set(first)].filter((value) => secondSet.has(value));
  const union = new Set([...first, ...second]).size;
  return {
    shared: shared.sort(),
    overlap: union === 0 ? 0 : round4(shared.length / union),
  };
}

/**
 * Read two stated deliveries side by side: cue counts, coverage,
 * per-facet use shares and switch counts, and which signatures and
 * tones both sides state. Differences are described; neither side
 * is preferred.
 */
export function compareDeliveries(
  firstInput: readonly DeliveryInput[] | string,
  secondInput: readonly DeliveryInput[] | string,
  options: DeliveryOptions = {},
): DeliveryComparison {
  const first = describeDelivery(firstInput, options);
  const second = describeDelivery(secondInput, options);

  const facetDeltas = {} as Record<DeliveryFacet, FacetUseDelta[]>;
  const facetSwitchDeltas = {} as Record<DeliveryFacet, number>;
  for (const facet of DELIVERY_FACETS) {
    const firstUses = new Map(
      first.facets[facet].uses.map((use) => [use.value, use.share]),
    );
    const secondUses = new Map(
      second.facets[facet].uses.map((use) => [use.value, use.share]),
    );
    // Shares above cover listed uses; recompute from cues so capped
    // use lists cannot hide a value from the comparison.
    const shareOf = (
      reading: DeliveryReading,
      value: string,
    ): number => {
      const stated = reading.facets[facet].stated;
      const count = reading.cues.filter(
        (cue) => cue[facet] === value,
      ).length;
      return share(count, stated);
    };
    const values = new Set([
      ...first.cues.map((cue) => cue[facet]).filter((v): v is string => v !== null),
      ...second.cues.map((cue) => cue[facet]).filter((v): v is string => v !== null),
    ]);
    facetDeltas[facet] = [...values]
      .map((value) => {
        const firstShare = firstUses.get(value) ?? shareOf(first, value);
        const secondShare = secondUses.get(value) ?? shareOf(second, value);
        return {
          value,
          firstShare,
          secondShare,
          delta: round4(secondShare - firstShare),
        };
      })
      .sort(
        (a, b) =>
          Math.abs(b.delta) - Math.abs(a.delta) ||
          a.value.localeCompare(b.value),
      );
    facetSwitchDeltas[facet] =
      second.facets[facet].switches - first.facets[facet].switches;
  }

  const signatures = overlapOf(
    first.cues
      .map((cue) => cue.signature)
      .filter((sig): sig is string => sig !== null),
    second.cues
      .map((cue) => cue.signature)
      .filter((sig): sig is string => sig !== null),
  );
  const tones = overlapOf(
    first.cues.flatMap((cue) => cue.tones),
    second.cues.flatMap((cue) => cue.tones),
  );

  return {
    first,
    second,
    cueCountDelta: second.cueCount - first.cueCount,
    coverageDelta: round4(second.coverage - first.coverage),
    facetDeltas,
    facetSwitchDeltas,
    sharedSignatures: signatures.shared,
    signatureOverlap: signatures.overlap,
    sharedTones: tones.shared,
    toneOverlap: tones.overlap,
    label:
      `${first.cueCount} cues beside ${second.cueCount} cues; ` +
      `delivery coverage ${first.coverage} beside ${second.coverage}; ` +
      `${signatures.shared.length} shared signatures; ` +
      "the two deliveries are described, not graded.",
  };
}
