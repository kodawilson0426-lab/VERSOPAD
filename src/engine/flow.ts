// Flow / cadence analyzer (wave 4, lane 7; plan B6 density/flow views,
// M-L8 rap-flow descriptive profiles).
//
// What this module measures, per line-as-bar and per section:
//   - syllables per bar, and at a supplied BPM also syllables per
//     second and milliseconds per syllable (the rate a listener hears);
//   - subdivision density: how the syllable count sits against the
//     quarter / eighth / triplet / sixteenth / sextuplet /
//     thirty-second grids, and where the nearest grid shifts line to
//     line;
//   - pocket offset, when performed onsets are supplied: signed
//     distance from the grid, described as on / ahead of / behind it.
//     Text alone carries no placement timing, so without onsets the
//     pocket reading is null with an honest note — never invented;
//   - rhyme-as-rhythm positions: where rhyming words land inside the
//     bar (syllable offset, estimated beat), internal vs line-final,
//     and the syllable gaps between successive rhyme hits;
//   - era profiles as descriptive data: ranges commonly heard in a
//     named practice, compared side by side with no ranking, no
//     winner, and no single grade (§4.0 / B6 unbiased rule). A count
//     below one profile's range and inside another's is a placement
//     description, not a verdict on the writing.
//
// Honesty rules, same as the rest of the engine: syllable counts from
// spelling are labeled estimated (dictionary counts supplied by the
// caller supersede them); beat positions derived from text assume an
// even syllable spread and say so; missing BPM/meter/onsets yield
// notes, never guesses; free-verse and spoken-word sections get the
// same counts with the beat-grid assumptions labeled, because those
// traditions answer to their own cadence descriptions.

import { barDurationMs, parseMeter, type MeterInfo } from "./music";
import {
  analyzeLineProsody,
  estimateSyllables,
  schemeFromKeys,
  spellingRhymeKey,
  wordsOf,
} from "./prosody";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface FlowInput {
  /** One entry per line; each line is read as `barsPerLine` bars. */
  lines: readonly string[];
  /**
   * Tempo in beats per minute (quarter-note beats). Absent or invalid
   * means rates in time (syllables/second, ms/syllable, pocket ms)
   * are null with a note; counts per bar still stand on their own.
   */
  bpm?: number;
  /** Time signature, e.g. "4/4", "6/8". Defaults to "4/4", labeled. */
  meter?: string;
  /** Bars each line spans (a line over two bars is common). Default 1. */
  barsPerLine?: number;
  /**
   * Dictionary syllable counts per line, aligned with `lines`.
   * Supersede the spelling estimate and clear the estimated label.
   * A length mismatch discards the whole array with a note rather
   * than silently misaligning counts to lines.
   */
  syllableCounts?: readonly number[];
  /**
   * Per-line stress digits ("0101", 0 weak / 1 strong / 2 secondary),
   * from dictionary or writer override. Used only to place stressed
   * syllables against the grid under the even-spread assumption;
   * stress is never invented from spelling.
   */
  stressPatterns?: readonly string[];
  /**
   * Per-line end-rhyme keys from the rhyme analyzer (same key =
   * rhyming). Absent = spelling heuristic on the end word, labeled
   * estimated. Internal rhyme positions always use the spelling
   * heuristic in v1 and are labeled estimated.
   */
  rhymeKeys?: readonly string[];
  /**
   * Performed onset positions per line, in quarter-note beats from
   * the start of the line's span (0 = downbeat of the line). This is
   * the only input that can support a pocket reading.
   */
  lineOnsets?: readonly (readonly number[])[];
  /**
   * Subdivision the pocket offset is measured against, in slots per
   * beat: 2 eighths, 3 triplets, 4 sixteenths. Default 4.
   */
  pocketSubdivision?: 2 | 3 | 4;
  /**
   * Half-width of the "on the grid" band, in beats. Default 0.03
   * (about 20 ms at 90 BPM). Placement inside the band reads "on",
   * before it "ahead", after it "behind" — three descriptions of
   * where a voice sits, none of them a correction.
   */
  pocketToleranceBeats?: number;
}

/* ------------------------------------------------------------------ */
/* Subdivision grids                                                   */
/* ------------------------------------------------------------------ */

export type SubdivisionId =
  | "quarter"
  | "eighth"
  | "triplet"
  | "sixteenth"
  | "sextuplet"
  | "thirty-second";

export interface SubdivisionGrid {
  id: SubdivisionId;
  label: string;
  /** Slots per quarter-note beat. */
  slotsPerBeat: number;
  description: string;
  provenance: Provenance;
}

function grid(
  id: SubdivisionId,
  label: string,
  slotsPerBeat: number,
  description: string,
): SubdivisionGrid {
  return { id, label, slotsPerBeat, description, provenance: ORIGINAL_PROVENANCE };
}

export const SUBDIVISION_GRIDS: readonly SubdivisionGrid[] = [
  grid("quarter", "quarter notes", 1, "One slot per beat; the pulse itself, where chant and call-and-response often sit."),
  grid("eighth", "eighth notes", 2, "Two slots per beat; a foundational density across many flow practices."),
  grid("triplet", "triplets", 3, "Three slots per beat; the subdivision behind triplet and melodic flows, and swing feels."),
  grid("sixteenth", "sixteenth notes", 4, "Four slots per beat; the grid of dense, fast-placed delivery in several eras."),
  grid("sextuplet", "sextuplets", 6, "Six slots per beat (triplet sixteenths); bursts and rolls commonly land here."),
  grid("thirty-second", "thirty-second notes", 8, "Eight slots per beat; short bursts at this density appear as flourishes inside slower bars."),
];

export function getSubdivisionGrid(id: string): SubdivisionGrid | null {
  return SUBDIVISION_GRIDS.find((g) => g.id === id) ?? null;
}

export interface GridDensity {
  gridId: SubdivisionId;
  label: string;
  slotsPerBeat: number;
  /** Slots available across the line's whole span. */
  slotsInSpan: number;
  /**
   * Syllables divided by slots. 1 = every slot filled at this grid;
   * below 1 leaves slots open (rests, held syllables, space); above
   * 1 means the count runs denser than this grid. All three are
   * ordinary placement choices.
   */
  occupancy: number;
}

export interface SubdivisionDensity {
  syllablesPerBeat: number;
  grids: readonly GridDensity[];
  /**
   * Grid whose slots-per-beat is closest to the syllable rate
   * (log-ratio distance, ties to the sparser grid). A description of
   * density, not a claim about which grid the performer used.
   */
  nearestGridId: SubdivisionId;
  /** Plain-language density reading, e.g. "about 4 syllables per beat". */
  label: string;
}

/** Where the nearest-density grid changes between neighboring lines. */
export interface SubdivisionShift {
  fromLine: number;
  toLine: number;
  fromGridId: SubdivisionId;
  toGridId: SubdivisionId;
}

/* ------------------------------------------------------------------ */
/* Pocket                                                              */
/* ------------------------------------------------------------------ */

export type PocketPlacement = "on" | "ahead" | "behind" | "mixed";

export interface PocketReading {
  /** Subdivision slots per beat the offsets were measured against. */
  subdivision: 2 | 3 | 4;
  onsetCount: number;
  /** Signed offset per onset in beats: negative ahead, positive behind. */
  offsetsBeats: readonly number[];
  meanOffsetBeats: number;
  medianOffsetBeats: number;
  /** Standard deviation of offsets; spread is itself a feel. */
  spreadBeats: number;
  /** Median offset in milliseconds; null when no BPM was supplied. */
  medianOffsetMs: number | null;
  /** Share of onsets in each placement band; the three sum to 1. */
  shares: { on: number; ahead: number; behind: number };
  placement: PocketPlacement;
  /** Descriptive reading; names placement, never prescribes it. */
  label: string;
}

/* ------------------------------------------------------------------ */
/* Rhyme as rhythm                                                     */
/* ------------------------------------------------------------------ */

export interface RhymePosition {
  lineIndex: number;
  wordIndex: number;
  word: string;
  /** Rhyme family key (spelling heuristic; see `estimated`). */
  familyKey: string;
  /** How many words in the section share this family. */
  familySize: number;
  /** Estimated syllables before this word within its line. */
  syllableOffset: number;
  /** Estimated syllables in this word. */
  syllableSpan: number;
  /**
   * Estimated beat of the word's start within the line's span,
   * assuming syllables spread evenly. A page-side estimate; a
   * performed placement can sit anywhere around it.
   */
  beatEstimate: number;
  /** True when the word closes its line; false = internal rhyme. */
  lineFinal: boolean;
  estimated: true;
}

export interface RhymeRhythm {
  /** Every word in a rhyme family of 2+, in reading order. */
  positions: readonly RhymePosition[];
  internalCount: number;
  lineFinalCount: number;
  /**
   * Syllable gaps between successive rhyme hits across the section
   * (reading order). Even gaps read as a steady rhyme pulse; uneven
   * gaps bunch and stretch it. Both are described, neither graded.
   */
  gapsSyllables: readonly number[];
  medianGapSyllables: number | null;
  /** End-rhyme scheme letters, e.g. "AABB"; "–" for a blank line. */
  scheme: string;
  schemeEstimated: boolean;
  estimated: true;
}

/* ------------------------------------------------------------------ */
/* Stressed-syllable placement (flow map row)                          */
/* ------------------------------------------------------------------ */

export interface StressPlacement {
  lineIndex: number;
  /** 0-based syllable index within the line. */
  syllableIndex: number;
  /** Estimated beat under the even-spread assumption. */
  beatEstimate: number;
  /** Nearest sixteenth-note slot, in beats from the line start. */
  nearestSlotBeat: number;
  /** Signed distance from that slot, in beats. */
  offsetBeats: number;
  estimated: true;
}

/* ------------------------------------------------------------------ */
/* Per-bar and section readings                                        */
/* ------------------------------------------------------------------ */

export interface FlowBar {
  lineIndex: number;
  line: string;
  words: readonly string[];
  /** A blank line: a rest bar. Counted as space, kept out of medians. */
  isRest: boolean;
  syllables: number;
  /** True when the count came from spelling, not a dictionary. */
  estimated: boolean;
  syllablesPerBar: number;
  syllablesPerBeat: number;
  /** Null without a usable BPM. */
  syllablesPerSecond: number | null;
  /** Null without a usable BPM or with zero syllables. */
  msPerSyllable: number | null;
  barDurationMs: number | null;
  /**
   * Syllables minus the section median, or null when the section is
   * too short for drift claims (fewer than 3 non-rest lines): counts
   * only, per B6.
   */
  driftFromMedian: number | null;
  subdivision: SubdivisionDensity | null;
  pocket: PocketReading | null;
  endWord: string | null;
  endRhymeKey: string;
  schemeLetter: string;
}

export interface FlowSummary {
  lineCount: number;
  restLineCount: number;
  totalSyllables: number;
  /** Over non-rest lines; null when there are none. */
  medianSyllablesPerBar: number | null;
  meanSyllablesPerBar: number | null;
  minSyllablesPerBar: number | null;
  maxSyllablesPerBar: number | null;
  /** Standard deviation of syllables per bar over non-rest lines. */
  spreadSyllablesPerBar: number | null;
  meanSyllablesPerSecond: number | null;
  subdivisionShifts: readonly SubdivisionShift[];
}

export interface FlowAnalysis {
  bars: readonly FlowBar[];
  summary: FlowSummary;
  rhyme: RhymeRhythm;
  stressPlacements: readonly StressPlacement[];
  /** The grid the readings assumed, with defaults named. */
  assumptions: readonly string[];
  /** Honest gaps: inputs needed but absent or unusable. */
  notes: readonly string[];
  /** Tempo actually used, or null. */
  bpm: number | null;
  meter: MeterInfo | null;
  barsPerLine: number;
}

/* ------------------------------------------------------------------ */
/* Era profiles (descriptive, comparable, never ranked)                */
/* ------------------------------------------------------------------ */

export interface FlowEraProfile {
  id: string;
  name: string;
  tradition: string;
  era: string;
  description: string;
  /**
   * Tempo range commonly heard, quarter-note BPM as usually counted
   * for the practice (half-time practices say so in `description`).
   * Null when the practice is not organized around a fixed tempo.
   */
  typicalBpmRange: readonly [number, number] | null;
  /** Syllables per 4/4 bar commonly heard; null when not bar-based. */
  typicalSyllablesPerBar: readonly [number, number] | null;
  /** Subdivisions commonly heard in the practice. */
  subdivisions: readonly SubdivisionId[];
  /** Pocket placement as commonly described in the practice. */
  pocketDescription: string;
  /** Where rhyme commonly lands in the practice. */
  rhymeDescription: string;
  assumptions: readonly string[];
  limits: readonly string[];
  provenance: Provenance;
}

function eraProfile(
  partial: Omit<FlowEraProfile, "provenance">,
): FlowEraProfile {
  return {
    ...partial,
    provenance: {
      ...ORIGINAL_PROVENANCE,
      note: "Authored approximation of a living practice; ranges describe what is commonly heard, not boundaries of the form.",
    },
  };
}

/**
 * Era/style profiles of equal standing. Order is roughly chronological
 * for readability and carries no ranking: later profiles are not
 * advances on earlier ones, and several practices run side by side
 * today. Ranges are broad on purpose — every practice contains
 * records outside them.
 */
export const FLOW_ERA_PROFILES: readonly FlowEraProfile[] = [
  eraProfile({
    id: "old-school",
    name: "Old-school flow",
    tradition: "early hip-hop flow practice",
    era: "late 1970s–1980s",
    description: "Party and battle delivery over breakbeats: clear enunciation, end-rhyme couplets, and room for call-and-response. Tempo is counted in full-time quarter notes.",
    typicalBpmRange: [90, 120],
    typicalSyllablesPerBar: [8, 16],
    subdivisions: ["quarter", "eighth"],
    pocketDescription: "Placement commonly sits squarely on the beat so a crowd can follow and answer.",
    rhymeDescription: "Rhyme commonly lands at line ends in couplets, with internal rhyme appearing as an accent.",
    assumptions: ["lines map to bars", "a breakbeat grid is present"],
    limits: ["dense internal-rhyme writing of later eras", "free-time delivery"],
  }),
  eraProfile({
    id: "boom-bap",
    name: "Boom-bap era flow",
    tradition: "1990s boom-bap practice",
    era: "1990s",
    description: "Sample-based drums at mid tempo; bar regularity with growing internal and multi-syllable rhyme density. A profile to compare against, not a stage other eras advance from.",
    typicalBpmRange: [80, 100],
    typicalSyllablesPerBar: [12, 20],
    subdivisions: ["eighth", "sixteenth"],
    pocketDescription: "Placement commonly rides slightly behind the snare for a laid-back feel, varying by performer.",
    rhymeDescription: "End-rhyme couplets carry the skeleton while internal rhymes add hits inside the bar.",
    assumptions: ["lines map to bars", "end-rhyme is structurally prominent"],
    limits: ["triplet/melodic flows of other eras", "free-time spoken word"],
  }),
  eraProfile({
    id: "double-time",
    name: "Double-time flow",
    tradition: "double-time rap practice (Midwest and Southern lineages among others)",
    era: "1990s to present",
    description: "Syllables placed at twice the beat's subdivision for stretches of a verse. The beat is often counted half-time, so syllables per second is the comparable number across practices.",
    typicalBpmRange: [65, 95],
    typicalSyllablesPerBar: [20, 32],
    subdivisions: ["sixteenth", "sextuplet", "thirty-second"],
    pocketDescription: "Placement commonly locks tightly to the grid; at this density small offsets are heard as articulation.",
    rhymeDescription: "Rhyme hits come frequently, internal as often as line-final, keeping pace with the syllable rate.",
    assumptions: ["lines map to bars", "tempo may be counted half-time"],
    limits: ["sparse, rest-led delivery", "sung melisma-led lines"],
  }),
  eraProfile({
    id: "triplet-melodic",
    name: "Triplet / melodic flow",
    tradition: "2010s triplet and melodic rap practice",
    era: "2010s to present",
    description: "Triplet subdivision and melodic, slant-heavy rhyme placement over half-time-counted trap tempos, with rests and held notes as structure. Equal standing with earlier era profiles; neither is the other's improvement.",
    typicalBpmRange: [60, 90],
    typicalSyllablesPerBar: [8, 24],
    subdivisions: ["triplet", "sextuplet", "eighth"],
    pocketDescription: "Placement commonly floats around the grid, ahead in bursts and behind in held phrases.",
    rhymeDescription: "Slant and vowel-led rhyme lands inside the bar as often as at its end, freeing cross-bar lines.",
    assumptions: ["lines map to bars", "subdivision can shift inside a bar", "tempo often counted half-time"],
    limits: ["strict couplet regularity as a requirement", "unmetered delivery"],
  }),
  eraProfile({
    id: "drill",
    name: "Drill flow",
    tradition: "drill practice (Chicago and UK lineages among others)",
    era: "2010s to present",
    description: "Half-time-counted tempos around 140 BPM as written (70 as felt), sliding 808s, and phrasing that starts and stops against the grid, leaving deliberate gaps.",
    typicalBpmRange: [65, 75],
    typicalSyllablesPerBar: [10, 20],
    subdivisions: ["eighth", "triplet", "sixteenth"],
    pocketDescription: "Placement commonly sits behind the beat and slides between grid points rather than landing squarely.",
    rhymeDescription: "End-rhyme anchors bars while short internal hits punctuate the gaps.",
    assumptions: ["lines map to bars", "tempo counted half-time here"],
    limits: ["continuous dense delivery with no gaps", "full-time-counted tempos"],
  }),
  eraProfile({
    id: "spoken-word",
    name: "Spoken word / slam cadence",
    tradition: "spoken-word and slam practice",
    era: "20th century to present",
    description: "Performance-first cadence without a fixed beat grid: anaphora, breath-length lines, and density shifts for emphasis. Beat-grid numbers describe this writing only when a tempo is chosen for it.",
    typicalBpmRange: null,
    typicalSyllablesPerBar: null,
    subdivisions: ["quarter", "eighth", "triplet"],
    pocketDescription: "Placement is against breath and audience response rather than a drum grid.",
    rhymeDescription: "Rhyme lands where emphasis wants it — internal, line-final, or across breaths.",
    assumptions: ["lines are breath units, not necessarily bars"],
    limits: ["fixed-tempo beat-grid readings", "bar-count regularity as an expectation"],
  }),
];

export function getFlowEraProfile(id: string): FlowEraProfile | null {
  return FLOW_ERA_PROFILES.find((p) => p.id === id) ?? null;
}

export type RangeRelation = "within" | "below" | "above" | "not-applicable";

export interface EraProfileComparison {
  profileId: string;
  profileName: string;
  tradition: string;
  era: string;
  /** Median syllables per bar against the profile's common range. */
  syllablesPerBarRelation: RangeRelation;
  syllablesPerBarNote: string;
  /** Supplied BPM against the profile's common range. */
  bpmRelation: RangeRelation;
  bpmNote: string;
  /** Nearest-density grids heard in the section that this practice also uses. */
  sharedSubdivisions: readonly SubdivisionId[];
  subdivisionNote: string;
  provenance: Provenance;
}

function rangeRelation(
  value: number | null,
  range: readonly [number, number] | null,
): RangeRelation {
  if (value === null || range === null) return "not-applicable";
  if (value < range[0]) return "below";
  if (value > range[1]) return "above";
  return "within";
}

function relationNote(
  what: string,
  value: number | null,
  range: readonly [number, number] | null,
  relation: RangeRelation,
  tradition: string,
  unit: string,
): string {
  if (range === null) {
    return `${what} is not organized around a fixed range in ${tradition}; no comparison is drawn.`;
  }
  if (value === null || relation === "not-applicable") {
    return `No ${what} figure was supplied, so none is compared with the ${range[0]}–${range[1]} ${unit} commonly heard in ${tradition}.`;
  }
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
  if (relation === "within") {
    return `${shown} ${unit} sits inside the ${range[0]}–${range[1]} ${unit} commonly heard in ${tradition}.`;
  }
  return `${shown} ${unit} sits ${relation} the ${range[0]}–${range[1]} ${unit} commonly heard in ${tradition}; other practices place it there on purpose.`;
}

/**
 * Describe one analysis against every era profile, in profile-table
 * order. Deliberately no ordering by closeness and no winner: the
 * comparisons are labeled descriptions a writer reads side by side.
 */
export function compareToEraProfiles(
  analysis: FlowAnalysis,
  profiles: readonly FlowEraProfile[] = FLOW_ERA_PROFILES,
): EraProfileComparison[] {
  const median = analysis.summary.medianSyllablesPerBar;
  const heardGrids: SubdivisionId[] = [];
  for (const bar of analysis.bars) {
    const id = bar.subdivision?.nearestGridId;
    if (id && !bar.isRest && !heardGrids.includes(id)) heardGrids.push(id);
  }
  return profiles.map((profile) => {
    const spbRelation = rangeRelation(median, profile.typicalSyllablesPerBar);
    const bpmRelation = rangeRelation(analysis.bpm, profile.typicalBpmRange);
    const shared = profile.subdivisions.filter((id) => heardGrids.includes(id));
    return {
      profileId: profile.id,
      profileName: profile.name,
      tradition: profile.tradition,
      era: profile.era,
      syllablesPerBarRelation: spbRelation,
      syllablesPerBarNote: relationNote(
        "Syllables per bar",
        median,
        profile.typicalSyllablesPerBar,
        spbRelation,
        profile.tradition,
        "syllables per bar",
      ),
      bpmRelation,
      bpmNote: relationNote(
        "Tempo",
        analysis.bpm,
        profile.typicalBpmRange,
        bpmRelation,
        profile.tradition,
        "BPM",
      ),
      sharedSubdivisions: shared,
      subdivisionNote:
        heardGrids.length === 0
          ? `No subdivision density was measured, so none is compared with ${profile.tradition}.`
          : shared.length > 0
            ? `Density here sits nearest ${heardGrids.join(", ")}; ${shared.join(", ")} is also commonly heard in ${profile.tradition}.`
            : `Density here sits nearest ${heardGrids.join(", ")}; ${profile.tradition} more commonly places syllables on ${profile.subdivisions.join(", ")}.`,
      provenance: profile.provenance,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Analyzer                                                            */
/* ------------------------------------------------------------------ */

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function meanOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function spreadOf(values: readonly number[]): number | null {
  const mean = meanOf(values);
  if (mean === null) return null;
  return Math.sqrt(
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length,
  );
}

/**
 * Spelling rhyme-family key. Strips a silent final -e first, so
 * "tide"/"ride" key as "id" instead of both collapsing to "e" (which
 * would also falsely family every -e word together). Still a spelling
 * heuristic, still labeled estimated; phonetic keys supersede it.
 */
function rhymeFamilyKey(word: string): string {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  const stripped =
    cleaned.length > 3 &&
    cleaned.endsWith("e") &&
    /[aeiouy]/.test(cleaned.slice(0, -2))
      ? cleaned.slice(0, -1)
      : cleaned;
  return spellingRhymeKey(stripped);
}

/** Words too common to carry a rhyme family on spelling alone. */
const RHYME_STOPWORDS: ReadonlySet<string> = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at",
  "is", "it", "i", "you", "we", "they", "my", "your", "me", "so",
]);

function subdivisionDensity(
  syllables: number,
  beatsInSpan: number,
): SubdivisionDensity | null {
  if (syllables <= 0 || beatsInSpan <= 0) return null;
  const syllablesPerBeat = syllables / beatsInSpan;
  const grids: GridDensity[] = SUBDIVISION_GRIDS.map((g) => {
    const slotsInSpan = g.slotsPerBeat * beatsInSpan;
    return {
      gridId: g.id,
      label: g.label,
      slotsPerBeat: g.slotsPerBeat,
      slotsInSpan: round4(slotsInSpan),
      occupancy: round4(syllables / slotsInSpan),
    };
  });
  let nearest = SUBDIVISION_GRIDS[0];
  let nearestDistance = Infinity;
  for (const g of SUBDIVISION_GRIDS) {
    const distance = Math.abs(Math.log(syllablesPerBeat / g.slotsPerBeat));
    // Strict < keeps the sparser grid on an exact tie.
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = g;
    }
  }
  const rate = Number.isInteger(syllablesPerBeat)
    ? String(syllablesPerBeat)
    : syllablesPerBeat.toFixed(1);
  return {
    syllablesPerBeat: round4(syllablesPerBeat),
    grids,
    nearestGridId: nearest.id,
    label: `About ${rate} syllables per beat — nearest the ${nearest.label} grid. Density is placement; rests and held syllables are part of it.`,
  };
}

function pocketReading(
  onsets: readonly number[],
  subdivision: 2 | 3 | 4,
  toleranceBeats: number,
  bpm: number | null,
): PocketReading | null {
  const usable = onsets.filter((o) => Number.isFinite(o) && o >= 0);
  if (usable.length === 0) return null;
  const offsets = usable.map((onset) => {
    const slot = Math.round(onset * subdivision) / subdivision;
    return round4(onset - slot);
  });
  const median = medianOf(offsets) ?? 0;
  const mean = meanOf(offsets) ?? 0;
  const spread = spreadOf(offsets) ?? 0;
  const counts = { on: 0, ahead: 0, behind: 0 };
  for (const offset of offsets) {
    if (Math.abs(offset) <= toleranceBeats) counts.on++;
    else if (offset < 0) counts.ahead++;
    else counts.behind++;
  }
  const shares = {
    on: round4(counts.on / offsets.length),
    ahead: round4(counts.ahead / offsets.length),
    behind: round4(counts.behind / offsets.length),
  };
  // Mixed placement is checked first: a median near zero can hide
  // onsets living on both sides of the grid, which is its own feel.
  const placement: PocketPlacement =
    shares.ahead >= 0.25 && shares.behind >= 0.25
      ? "mixed"
      : Math.abs(median) <= toleranceBeats
        ? "on"
        : median < 0
          ? "ahead"
          : "behind";
  const medianMs = bpm === null ? null : round4((median * 60_000) / bpm);
  const msText =
    medianMs === null
      ? ""
      : ` (median ${Math.abs(Math.round(medianMs))} ms ${medianMs < 0 ? "before" : medianMs > 0 ? "after" : "on"} the grid point)`;
  const label =
    placement === "on"
      ? `Onsets sit on the grid${msText}. Square placement is one pocket choice among several.`
      : placement === "mixed"
        ? `Onsets sit both ahead of and behind the grid${msText}; the movement between placements is the feel here.`
        : `Onsets sit ${placement} of the grid${msText}. ${placement === "ahead" ? "Ahead" : "Behind"} placement is a pocket choice heard across many practices.`;
  return {
    subdivision,
    onsetCount: offsets.length,
    offsetsBeats: offsets,
    meanOffsetBeats: round4(mean),
    medianOffsetBeats: round4(median),
    spreadBeats: round4(spread),
    medianOffsetMs: medianMs,
    shares,
    placement,
    label,
  };
}

/**
 * Analyze lines as bars. Pure and deterministic: same input, same
 * reading. Every number that rests on an assumption names it in
 * `assumptions`; every missing input is named in `notes`.
 */
export function analyzeFlow(input: FlowInput): FlowAnalysis {
  const notes: string[] = [];
  const assumptions: string[] = [
    "Each line is read as the stated number of bars; a line performed over a different span reads differently.",
    "Beat positions derived from text assume syllables spread evenly across the line; performed placement can sit anywhere around them.",
  ];

  const lines = input.lines ?? [];

  let bpm: number | null = null;
  if (input.bpm === undefined) {
    notes.push(
      "No BPM supplied: syllables per bar and subdivision density stand, but syllables per second, ms per syllable, and pocket milliseconds need a tempo. Free-time and spoken-word cadence needs none.",
    );
  } else if (!Number.isFinite(input.bpm) || input.bpm <= 0) {
    notes.push(
      `BPM "${input.bpm}" is not a usable tempo; time-based rates are left null rather than guessed.`,
    );
  } else {
    bpm = input.bpm;
  }

  let meter: MeterInfo | null = null;
  if (input.meter === undefined) {
    meter = parseMeter("4/4");
    assumptions.push("No meter supplied; readings assume 4/4, the common bar in the practices profiled here.");
  } else {
    meter = parseMeter(input.meter);
    if (!meter) {
      notes.push(
        `Meter "${input.meter}" could not be read; beat-grid readings are left null and counts per line stand alone.`,
      );
    }
  }

  let barsPerLine = 1;
  if (input.barsPerLine !== undefined) {
    if (
      Number.isFinite(input.barsPerLine) &&
      input.barsPerLine > 0 &&
      Number.isInteger(input.barsPerLine)
    ) {
      barsPerLine = input.barsPerLine;
    } else {
      notes.push(
        `Bars per line "${input.barsPerLine}" is not a positive whole number; readings use 1.`,
      );
    }
  }
  if (barsPerLine !== 1) {
    assumptions.push(`Each line spans ${barsPerLine} bars.`);
  }

  const beatsInSpan = meter ? meter.quarterBeatsPerBar * barsPerLine : null;
  const oneBarMs =
    bpm !== null && meter ? barDurationMs(bpm, meter.text) : null;

  // Aligned optional inputs: a length mismatch discards the array
  // with a note, so counts never slide onto the wrong lines.
  function aligned<T>(
    values: readonly T[] | undefined,
    what: string,
  ): readonly T[] | null {
    if (values === undefined) return null;
    if (values.length !== lines.length) {
      notes.push(
        `${what} has ${values.length} entries for ${lines.length} lines; it is set aside rather than misaligned.`,
      );
      return null;
    }
    return values;
  }
  const suppliedCounts = aligned(input.syllableCounts, "Syllable counts");
  const stressPatterns = aligned(input.stressPatterns, "Stress patterns");
  const suppliedRhymeKeys = aligned(input.rhymeKeys, "Rhyme keys");
  const lineOnsets = aligned(input.lineOnsets, "Line onsets");

  if (lineOnsets === null && input.lineOnsets === undefined) {
    notes.push(
      "No performed onsets supplied: pocket placement (on / ahead / behind the grid) is a performance timing, so it is left undescribed rather than inferred from text.",
    );
  }

  const pocketSubdivision = input.pocketSubdivision ?? 4;
  const pocketTolerance =
    input.pocketToleranceBeats !== undefined &&
    Number.isFinite(input.pocketToleranceBeats) &&
    input.pocketToleranceBeats >= 0
      ? input.pocketToleranceBeats
      : 0.03;

  // Per-line syllable counts (dictionary when supplied and usable).
  const lineWords: string[][] = lines.map((line) => wordsOf(line));
  const counts: { syllables: number; estimated: boolean }[] = lines.map(
    (line, i) => {
      const supplied = suppliedCounts?.[i];
      if (
        supplied !== undefined &&
        Number.isFinite(supplied) &&
        supplied >= 0 &&
        Number.isInteger(supplied)
      ) {
        return { syllables: supplied, estimated: false };
      }
      if (supplied !== undefined) {
        notes.push(
          `Syllable count for line ${i + 1} ("${supplied}") is not a usable count; the spelling estimate stands in, labeled estimated.`,
        );
      }
      return { syllables: analyzeLineProsody(line).syllables, estimated: true };
    },
  );
  if (counts.some((c) => c.estimated) && lines.length > 0) {
    assumptions.push(
      "Syllable counts marked estimated come from spelling; dictionary counts supersede them and can shift every rate here.",
    );
  }

  const endRhymeKeys: string[] = lines.map((_line, i) => {
    const supplied = suppliedRhymeKeys?.[i];
    if (supplied !== undefined) return supplied.trim().toLowerCase();
    const words = lineWords[i];
    return words.length > 0 ? rhymeFamilyKey(words[words.length - 1]) : "";
  });
  const scheme = schemeFromKeys(endRhymeKeys);

  const nonRestPerBar = counts
    .map((c, i) => ({ perBar: c.syllables / barsPerLine, rest: lineWords[i].length === 0 }))
    .filter((entry) => !entry.rest)
    .map((entry) => entry.perBar);
  const medianPerBar = medianOf(nonRestPerBar);
  const driftAvailable = nonRestPerBar.length >= 3;
  if (lines.length > 0 && !driftAvailable && nonRestPerBar.length > 0) {
    notes.push(
      "Fewer than three non-rest lines: counts are shown without drift claims, since a median needs a section to describe.",
    );
  }

  const bars: FlowBar[] = lines.map((line, i) => {
    const { syllables, estimated } = counts[i];
    const isRest = lineWords[i].length === 0;
    const syllablesPerBar = syllables / barsPerLine;
    const syllablesPerBeat =
      beatsInSpan !== null && beatsInSpan > 0 ? syllables / beatsInSpan : 0;
    const spanMs = oneBarMs !== null ? oneBarMs * barsPerLine : null;
    const syllablesPerSecond =
      spanMs !== null && spanMs > 0 ? syllables / (spanMs / 1000) : null;
    const onsets = lineOnsets?.[i];
    return {
      lineIndex: i,
      line,
      words: lineWords[i],
      isRest,
      syllables,
      estimated,
      syllablesPerBar: round4(syllablesPerBar),
      syllablesPerBeat: round4(syllablesPerBeat),
      syllablesPerSecond:
        syllablesPerSecond === null ? null : round4(syllablesPerSecond),
      msPerSyllable:
        spanMs !== null && syllables > 0 ? round4(spanMs / syllables) : null,
      barDurationMs: oneBarMs === null ? null : round4(oneBarMs),
      driftFromMedian:
        driftAvailable && !isRest && medianPerBar !== null
          ? round4(syllablesPerBar - medianPerBar)
          : null,
      subdivision:
        beatsInSpan !== null
          ? subdivisionDensity(syllables, beatsInSpan)
          : null,
      pocket:
        onsets !== undefined
          ? pocketReading(onsets, pocketSubdivision, pocketTolerance, bpm)
          : null,
      endWord:
        lineWords[i].length > 0
          ? lineWords[i][lineWords[i].length - 1].toLowerCase()
          : null,
      endRhymeKey: endRhymeKeys[i],
      schemeLetter: scheme[i] ?? "–",
    };
  });

  const shifts: SubdivisionShift[] = [];
  for (let i = 1; i < bars.length; i++) {
    const from = bars[i - 1].subdivision?.nearestGridId;
    const to = bars[i].subdivision?.nearestGridId;
    if (from && to && from !== to && !bars[i - 1].isRest && !bars[i].isRest) {
      shifts.push({ fromLine: i - 1, toLine: i, fromGridId: from, toGridId: to });
    }
  }

  const rates = bars
    .filter((b) => !b.isRest && b.syllablesPerSecond !== null)
    .map((b) => b.syllablesPerSecond as number);

  const summary: FlowSummary = {
    lineCount: lines.length,
    restLineCount: bars.filter((b) => b.isRest).length,
    totalSyllables: counts.reduce((sum, c) => sum + c.syllables, 0),
    medianSyllablesPerBar:
      medianPerBar === null ? null : round4(medianPerBar),
    meanSyllablesPerBar: (() => {
      const mean = meanOf(nonRestPerBar);
      return mean === null ? null : round4(mean);
    })(),
    minSyllablesPerBar:
      nonRestPerBar.length > 0 ? round4(Math.min(...nonRestPerBar)) : null,
    maxSyllablesPerBar:
      nonRestPerBar.length > 0 ? round4(Math.max(...nonRestPerBar)) : null,
    spreadSyllablesPerBar: (() => {
      const spread = spreadOf(nonRestPerBar);
      return spread === null ? null : round4(spread);
    })(),
    meanSyllablesPerSecond: (() => {
      const mean = meanOf(rates);
      return mean === null ? null : round4(mean);
    })(),
    subdivisionShifts: shifts,
  };

  /* Rhyme as rhythm: families by spelling key across the section. */
  interface WordSlot {
    lineIndex: number;
    wordIndex: number;
    word: string;
    familyKey: string;
    syllableOffset: number;
    syllableSpan: number;
    lineFinal: boolean;
    /** Syllable position from the section start, for gap reading. */
    sectionSyllableOffset: number;
  }
  const slots: WordSlot[] = [];
  let sectionOffset = 0;
  lines.forEach((_, i) => {
    let offset = 0;
    lineWords[i].forEach((word, wordIndex) => {
      const span = estimateSyllables(word);
      const lowered = word.toLowerCase();
      slots.push({
        lineIndex: i,
        wordIndex,
        word: lowered,
        familyKey: rhymeFamilyKey(word),
        syllableOffset: offset,
        syllableSpan: span,
        lineFinal: wordIndex === lineWords[i].length - 1,
        sectionSyllableOffset: sectionOffset + offset,
      });
      offset += span;
    });
    sectionOffset += counts[i].syllables;
  });
  const familySizes = new Map<string, number>();
  for (const slot of slots) {
    if (slot.familyKey.length < 2 || RHYME_STOPWORDS.has(slot.word)) continue;
    familySizes.set(slot.familyKey, (familySizes.get(slot.familyKey) ?? 0) + 1);
  }
  const rhymeSlots = slots.filter(
    (slot) =>
      slot.familyKey.length >= 2 &&
      !RHYME_STOPWORDS.has(slot.word) &&
      (familySizes.get(slot.familyKey) ?? 0) >= 2,
  );
  const positions: RhymePosition[] = rhymeSlots.map((slot) => {
    const lineSyllables = counts[slot.lineIndex].syllables;
    const fraction =
      lineSyllables > 0 ? slot.syllableOffset / lineSyllables : 0;
    return {
      lineIndex: slot.lineIndex,
      wordIndex: slot.wordIndex,
      word: slot.word,
      familyKey: slot.familyKey,
      familySize: familySizes.get(slot.familyKey) ?? 0,
      syllableOffset: slot.syllableOffset,
      syllableSpan: slot.syllableSpan,
      beatEstimate:
        beatsInSpan !== null ? round4(fraction * beatsInSpan) : 0,
      lineFinal: slot.lineFinal,
      estimated: true,
    };
  });
  const gaps: number[] = [];
  for (let i = 1; i < rhymeSlots.length; i++) {
    gaps.push(
      rhymeSlots[i].sectionSyllableOffset -
        rhymeSlots[i - 1].sectionSyllableOffset,
    );
  }
  const rhyme: RhymeRhythm = {
    positions,
    internalCount: positions.filter((p) => !p.lineFinal).length,
    lineFinalCount: positions.filter((p) => p.lineFinal).length,
    gapsSyllables: gaps,
    medianGapSyllables: medianOf(gaps),
    scheme,
    schemeEstimated: suppliedRhymeKeys === null,
    estimated: true,
  };

  /* Stressed syllables against the sixteenth grid (even spread). */
  const stressPlacements: StressPlacement[] = [];
  if (stressPatterns !== null) {
    let mismatchNoted = false;
    stressPatterns.forEach((pattern, i) => {
      const digits = [...pattern].filter(
        (c) => c === "0" || c === "1" || c === "2",
      );
      if (digits.length === 0) return;
      if (digits.length !== counts[i].syllables) {
        if (!mismatchNoted) {
          notes.push(
            `Stress pattern for line ${i + 1} has ${digits.length} syllables against a count of ${counts[i].syllables}; stressed placement for mismatched lines is set aside rather than stretched.`,
          );
          mismatchNoted = true;
        }
        return;
      }
      if (beatsInSpan === null) return;
      digits.forEach((digit, syllableIndex) => {
        if (digit === "0") return;
        const beatEstimate = (syllableIndex / digits.length) * beatsInSpan;
        const nearestSlotBeat = Math.round(beatEstimate * 4) / 4;
        stressPlacements.push({
          lineIndex: i,
          syllableIndex,
          beatEstimate: round4(beatEstimate),
          nearestSlotBeat: round4(nearestSlotBeat),
          offsetBeats: round4(beatEstimate - nearestSlotBeat),
          estimated: true,
        });
      });
    });
  }

  if (lines.length === 0) {
    notes.push("No lines supplied; there is nothing to measure yet.");
  }

  return {
    bars,
    summary,
    rhyme,
    stressPlacements,
    assumptions,
    notes,
    bpm,
    meter,
    barsPerLine,
  };
}
