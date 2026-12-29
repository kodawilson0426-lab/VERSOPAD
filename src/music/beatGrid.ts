// VersoPad beat-grid alignment (wave 9, lane 5).
//
// Descriptive syllable-to-beat placement: each syllable is given the
// next subdivision slot on a bar grid, so a writer can see where
// syllables sit against beats, downbeats, barlines, and a swung
// offbeat — and how much open space or carry-over a line leaves.
// Nothing here grades placement: a stressed syllable off the beat,
// a line that carries past the barline, and a bar left mostly open
// are all ordinary placement choices, described in plain counts.
//
// Model and honesty rules (same contract as engine/flow.ts):
//   - Sequential slots: one syllable per subdivision slot, in reading
//     order. This is a page-side map of one performable placement,
//     not a claim about how anyone delivered the line; performed
//     onsets are handled separately by alignOnsetsToBeatGrid, which
//     measures them against the same swung grid.
//   - Swing reuses the metronome's exact subdivision offsets
//     (audio/music.ts), so a placement shown here lands on the same
//     instant the click sounds. Swing moves offbeat slots later
//     inside their beat; it never moves a beat, a barline, or a
//     syllable to a different slot.
//   - Tempo follows the audio convention: BPM counts denominator
//     beats (in 6/8, eighth-note beats). Without a usable BPM the
//     beat/bar placement still stands and every time field is null.
//   - Syllable counts from spelling are labeled estimated; a count
//     supplied by the caller (dictionary, writer override) supersedes
//     the estimate. Stress is never invented from spelling: without
//     a supplied stress pattern every syllable reads "unknown" and
//     stress shares are null, not zero.
//   - Layouts: "line-per-bar" (default) starts each line on a fresh
//     barline, reading a blank line as a rest bar; "continuous"
//     carries the slot cursor across lines, reading a blank line as
//     a separator that does not advance the grid.

import {
  MAX_BPM,
  MIN_BPM,
  clampBpm,
  clampSwing,
  defaultAccentPattern,
  formatTimeSignature,
  normalizeTimeSignature,
  parseTimeSignature,
  subdivisionOffsets,
  subdivisionsPerBeat,
  type Subdivision,
  type TimeSignature,
} from "../audio/music";
import { estimateSyllables, wordsOf } from "../engine/prosody";

export type { Subdivision, TimeSignature };

/** Placement cap so a corrupt/huge input cannot allocate unboundedly. */
export const MAX_GRID_SYLLABLES = 100_000;

export type BeatGridLayout = "line-per-bar" | "continuous";

export interface BeatGridOptions {
  /**
   * Tempo in denominator beats per minute (the metronome's
   * convention). Absent/null: placement in beats and bars only,
   * times null. Invalid values are named in notes, never guessed.
   */
  bpm?: number | null;
  /** "4/4" text or a TimeSignature object. Default 4/4, labeled. */
  timeSignature?: string | TimeSignature | null;
  /**
   * Slots inside each beat syllables are placed on. Default
   * "eighths" (two slots per beat, the common rap/poetry grid).
   */
  subdivision?: Subdivision;
  /** Swing 0..1: 0 straight, 1 full triplet swing. Default 0. */
  swing?: number;
  /** How lines meet barlines. Default "line-per-bar". */
  layout?: BeatGridLayout;
  /** Bars each line spans in line-per-bar layout. Default 1 (1..8). */
  barsPerLine?: number;
  /**
   * Slots before the first downbeat the opening line starts on
   * (anacrusis / pickup). Clamped to less than one bar.
   */
  pickupSlots?: number;
  /** Bar number of the first downbeat bar, 0-based. Default 0. */
  startBar?: number;
}

export interface BeatGridLineInput {
  text?: string;
  /**
   * Dictionary/writer syllable count; supersedes the spelling
   * estimate and clears the estimated label for this line.
   */
  syllables?: number;
  /**
   * Stress digits aligned with syllables ("0" weak, "1" primary,
   * "2" secondary), from dictionary or writer override only.
   */
  stressPattern?: string;
}

export interface ResolvedBeatGrid {
  bpm: number | null;
  timeSignature: TimeSignature;
  timeSignatureText: string;
  subdivision: Subdivision;
  subdivisionsPerBeat: number;
  slotsPerBar: number;
  swing: number;
  /** Swung slot offsets inside one beat, as beat fractions. */
  swingOffsets: readonly number[];
  layout: BeatGridLayout;
  barsPerLine: number;
  pickupSlots: number;
  startBar: number;
  secondsPerBeat: number | null;
  secondsPerBar: number | null;
  /** Default accent per beat in the bar (downbeat, compound groups). */
  accentPattern: readonly boolean[];
  /** The grid assumptions, named out loud. */
  assumptions: readonly string[];
  /** Honest gaps: inputs absent, invalid, or adjusted. */
  notes: readonly string[];
}

const VALID_SUBDIVISIONS: readonly Subdivision[] = [
  "off",
  "eighths",
  "sixteenths",
  "triplets",
];

function resolveGrid(options: BeatGridOptions = {}): ResolvedBeatGrid {
  const assumptions: string[] = [];
  const notes: string[] = [];

  let bpm: number | null = null;
  if (options.bpm === undefined || options.bpm === null) {
    notes.push(
      "No BPM supplied: placement is described in beats and bars; times are left null.",
    );
  } else if (
    typeof options.bpm !== "number" ||
    !Number.isFinite(options.bpm) ||
    options.bpm <= 0
  ) {
    notes.push(
      `BPM ${String(options.bpm)} is not a usable tempo: placement is described in beats and bars; times are left null.`,
    );
  } else {
    bpm = clampBpm(options.bpm);
    if (bpm !== options.bpm) {
      notes.push(
        `BPM ${options.bpm} sits outside the metronome range ${MIN_BPM}–${MAX_BPM} (or is fractional); read as ${bpm}.`,
      );
    }
  }

  let timeSignature: TimeSignature;
  if (options.timeSignature === undefined || options.timeSignature === null) {
    timeSignature = { numerator: 4, denominator: 4 };
    assumptions.push("No time signature supplied; readings assume 4/4.");
  } else if (typeof options.timeSignature === "string") {
    const parsed = parseTimeSignature(options.timeSignature);
    if (parsed) {
      timeSignature = parsed;
    } else {
      timeSignature = { numerator: 4, denominator: 4 };
      notes.push(
        `Time signature "${options.timeSignature}" could not be read; readings assume 4/4.`,
      );
    }
  } else {
    timeSignature = normalizeTimeSignature(options.timeSignature);
    if (
      timeSignature.numerator !== options.timeSignature.numerator ||
      timeSignature.denominator !== options.timeSignature.denominator
    ) {
      notes.push(
        `Time signature ${options.timeSignature.numerator}/${options.timeSignature.denominator} was adjusted to ${formatTimeSignature(timeSignature)} to keep the grid usable.`,
      );
    }
  }

  let subdivision: Subdivision = "eighths";
  if (options.subdivision !== undefined) {
    if (VALID_SUBDIVISIONS.includes(options.subdivision)) {
      subdivision = options.subdivision;
    } else {
      notes.push(
        `Subdivision "${String(options.subdivision)}" is not one of off/eighths/sixteenths/triplets; readings use eighths.`,
      );
    }
  }
  const perBeat = subdivisionsPerBeat(subdivision);
  const slotsPerBar = timeSignature.numerator * perBeat;

  const swing = clampSwing(options.swing);
  if (
    options.swing !== undefined &&
    (typeof options.swing !== "number" ||
      !Number.isFinite(options.swing) ||
      options.swing < 0 ||
      options.swing > 1)
  ) {
    notes.push(`Swing ${String(options.swing)} was read as ${swing} (range 0–1).`);
  }
  if (swing > 0 && subdivision === "triplets") {
    notes.push(
      "Triplet slots already sit on the swung grid, so the swing amount does not move them.",
    );
  } else if (swing > 0 && subdivision === "off") {
    notes.push(
      "With subdivision off there is no offbeat slot for swing to move; beats stay where they are.",
    );
  }

  const layout: BeatGridLayout =
    options.layout === "continuous" ? "continuous" : "line-per-bar";
  if (
    options.layout !== undefined &&
    options.layout !== "continuous" &&
    options.layout !== "line-per-bar"
  ) {
    notes.push(
      `Layout "${String(options.layout)}" is not line-per-bar or continuous; readings use line-per-bar.`,
    );
  }

  let barsPerLine = 1;
  if (options.barsPerLine !== undefined) {
    if (
      typeof options.barsPerLine === "number" &&
      Number.isFinite(options.barsPerLine) &&
      options.barsPerLine >= 1
    ) {
      barsPerLine = Math.min(8, Math.floor(options.barsPerLine));
      if (barsPerLine !== options.barsPerLine) {
        notes.push(`Bars per line ${options.barsPerLine} was read as ${barsPerLine}.`);
      }
    } else {
      notes.push(
        `Bars per line ${String(options.barsPerLine)} is not usable; readings use 1.`,
      );
    }
  }

  let pickupSlots = 0;
  if (options.pickupSlots !== undefined) {
    if (
      typeof options.pickupSlots === "number" &&
      Number.isFinite(options.pickupSlots) &&
      options.pickupSlots > 0
    ) {
      pickupSlots = Math.min(slotsPerBar - 1, Math.floor(options.pickupSlots));
      if (pickupSlots !== options.pickupSlots) {
        notes.push(
          `Pickup of ${options.pickupSlots} slots was read as ${pickupSlots} (a pickup sits inside the bar before the first downbeat).`,
        );
      }
    } else if (options.pickupSlots !== 0) {
      notes.push(
        `Pickup slots ${String(options.pickupSlots)} is not usable; readings start on the downbeat.`,
      );
    }
  }

  let startBar = 0;
  if (options.startBar !== undefined) {
    if (typeof options.startBar === "number" && Number.isFinite(options.startBar)) {
      startBar = Math.max(0, Math.floor(options.startBar));
    } else {
      notes.push(`Start bar ${String(options.startBar)} is not usable; bars count from 0.`);
    }
  }

  assumptions.push(
    "One syllable per subdivision slot, in reading order: a page-side placement map, not a claim about any delivery.",
  );
  assumptions.push(
    layout === "line-per-bar"
      ? `Each line starts on a fresh barline and spans ${barsPerLine} bar${barsPerLine === 1 ? "" : "s"}; a blank line reads as a rest.`
      : "The slot cursor carries across lines; a blank line is a separator and does not advance the grid.",
  );
  if (bpm !== null) {
    assumptions.push(
      `BPM counts ${timeSignature.denominator === 4 ? "quarter-note" : `1/${timeSignature.denominator}-note`} beats, matching the metronome.`,
    );
  }
  if (pickupSlots > 0) {
    assumptions.push(
      `The opening line starts ${pickupSlots} slot${pickupSlots === 1 ? "" : "s"} before the first downbeat (pickup).`,
    );
  }

  return {
    bpm,
    timeSignature,
    timeSignatureText: formatTimeSignature(timeSignature),
    subdivision,
    subdivisionsPerBeat: perBeat,
    slotsPerBar,
    swing,
    swingOffsets: subdivisionOffsets(subdivision, swing),
    layout,
    barsPerLine,
    pickupSlots,
    startBar,
    secondsPerBeat: bpm === null ? null : 60 / bpm,
    secondsPerBar: bpm === null ? null : (60 / bpm) * timeSignature.numerator,
    accentPattern: defaultAccentPattern(timeSignature),
    assumptions,
    notes,
  };
}

/** Resolve options to the grid every reading below shares. */
export function resolveBeatGrid(options: BeatGridOptions = {}): ResolvedBeatGrid {
  return resolveGrid(options);
}

/* ------------------------------------------------------------------ */
/* Slot positions                                                      */
/* ------------------------------------------------------------------ */

export interface GridSlotPosition {
  /** Global slot index; negative inside a pickup. */
  slotIndex: number;
  /** Bar number (0-based, offset by startBar); pickup bar is startBar-1. */
  bar: number;
  /** Beat within the bar, 0-based. */
  beatInBar: number;
  /** Slot within the beat, 0 = the beat itself. */
  subdivisionIndex: number;
  subdivisionsPerBeat: number;
  onBeat: boolean;
  onDownbeat: boolean;
  isPickup: boolean;
  /** True on a beat the meter's default accent pattern accents. */
  accentedBeat: boolean;
  /** Straight (unswung) position in beats from the first downbeat. */
  straightBeat: number;
  /** Position in beats with swing applied to the offbeat slot. */
  swungBeat: number;
  /** How far swing moved this slot, in beats (0 on beats). */
  swingDelayBeats: number;
  /** Swung time from the first downbeat; null without a BPM. */
  timeSeconds: number | null;
  straightTimeSeconds: number | null;
  swingDelayMs: number | null;
  /** e.g. "bar 2, beat 3" / "bar 1, beat 2, eighth 2 of 2". */
  label: string;
}

function slotLabel(
  grid: ResolvedBeatGrid,
  bar: number,
  beatInBar: number,
  subdivisionIndex: number,
): string {
  const barPart = bar < grid.startBar ? "pickup bar" : `bar ${bar + 1}`;
  const beatPart = `beat ${beatInBar + 1}${beatInBar === 0 && subdivisionIndex === 0 ? " (downbeat)" : ""}`;
  if (subdivisionIndex === 0) return `${barPart}, ${beatPart}`;
  const unit =
    grid.subdivision === "eighths"
      ? "eighth"
      : grid.subdivision === "sixteenths"
        ? "sixteenth"
        : grid.subdivision === "triplets"
          ? "triplet"
          : "slot";
  return `${barPart}, ${beatPart}, ${unit} ${subdivisionIndex + 1} of ${grid.subdivisionsPerBeat}`;
}

function positionOfSlot(grid: ResolvedBeatGrid, slotIndex: number): GridSlotPosition {
  const perBeat = grid.subdivisionsPerBeat;
  const beatIndex = Math.floor(slotIndex / perBeat);
  const subdivisionIndex = slotIndex - beatIndex * perBeat;
  const beatsPerBar = grid.timeSignature.numerator;
  const barOffset = Math.floor(beatIndex / beatsPerBar);
  const beatInBar = beatIndex - barOffset * beatsPerBar;
  const bar = grid.startBar + barOffset;
  const straightBeat = beatIndex + subdivisionIndex / perBeat;
  const swungBeat = beatIndex + grid.swingOffsets[subdivisionIndex];
  const swingDelayBeats = swungBeat - straightBeat;
  const spb = grid.secondsPerBeat;
  return {
    slotIndex,
    bar,
    beatInBar,
    subdivisionIndex,
    subdivisionsPerBeat: perBeat,
    onBeat: subdivisionIndex === 0,
    onDownbeat: beatInBar === 0 && subdivisionIndex === 0,
    isPickup: slotIndex < 0,
    accentedBeat: subdivisionIndex === 0 && grid.accentPattern[beatInBar],
    straightBeat,
    swungBeat,
    swingDelayBeats,
    timeSeconds: spb === null ? null : swungBeat * spb,
    straightTimeSeconds: spb === null ? null : straightBeat * spb,
    swingDelayMs: spb === null ? null : swingDelayBeats * spb * 1000,
    label: slotLabel(grid, bar, beatInBar, subdivisionIndex),
  };
}

/** Where one grid slot sits: bar, beat, swing, and time. */
export function slotPosition(
  slotIndex: number,
  options: BeatGridOptions = {},
): GridSlotPosition {
  const grid = resolveGrid(options);
  const slot = Number.isFinite(slotIndex) ? Math.floor(slotIndex) : 0;
  return positionOfSlot(grid, slot);
}

/* ------------------------------------------------------------------ */
/* Swing description                                                   */
/* ------------------------------------------------------------------ */

export interface SwingDescription {
  swing: number;
  subdivision: Subdivision;
  /** Swung offsets inside one beat, as beat fractions. */
  offsets: readonly number[];
  /**
   * Where the first offbeat slot sits inside its beat (0.5 straight,
   * 2/3 at full triplet swing for eighths); null when the grid has
   * no offbeat slot.
   */
  offbeatOffset: number | null;
  /**
   * Long:short ratio of the first slot pair (1 straight, 2 at full
   * triplet swing); null when there is no offbeat slot.
   */
  longShortRatio: number | null;
  /** Descriptive feel name; a description, never a prescription. */
  label: string;
  note: string;
}

export function describeSwing(
  swing: number | null | undefined = 0,
  subdivision: Subdivision = "eighths",
): SwingDescription {
  const s = clampSwing(swing);
  const sub = VALID_SUBDIVISIONS.includes(subdivision) ? subdivision : "eighths";
  const offsets = subdivisionOffsets(sub, s);
  if (sub === "off") {
    return {
      swing: s,
      subdivision: sub,
      offsets,
      offbeatOffset: null,
      longShortRatio: null,
      label: "no offbeat slots",
      note: "With subdivision off the grid is beats only, so there is no offbeat slot for swing to move.",
    };
  }
  const offbeatOffset = offsets[1];
  // First pair: slot 0 -> slot 1 (long) against slot 1 -> next pair
  // boundary (short): 1 beat for eighths/triplets, half a beat for
  // sixteenths, whose middle slot stays on the half.
  const pairEnd = sub === "sixteenths" ? 0.5 : 1;
  const longShortRatio = offbeatOffset / (pairEnd - offbeatOffset);
  let label: string;
  let note: string;
  if (sub === "triplets") {
    label = "triplet grid";
    note = "Triplet slots already divide the beat in three; the swing amount does not move them.";
  } else if (s === 0) {
    label = "straight";
    note = "Offbeat slots sit exactly halfway through the beat.";
  } else if (s <= 0.25) {
    label = "light swing";
    note = "Offbeat slots sit a little late inside the beat.";
  } else if (s < 0.85) {
    label = "medium swing";
    note = "Offbeat slots lean noticeably toward the next beat.";
  } else if (s < 1) {
    label = "strong swing";
    note = "Offbeat slots sit close to the triplet position.";
  } else {
    label = "triplet swing";
    note = "Offbeat slots sit on the triplet grid, two-thirds through the beat.";
  }
  if (sub === "sixteenths" && s > 0) {
    note += " The odd sixteenths move; the middle sixteenth stays on the half-beat.";
  }
  return { swing: s, subdivision: sub, offsets, offbeatOffset, longShortRatio, label, note };
}

/* ------------------------------------------------------------------ */
/* Performed onsets against the swung grid                             */
/* ------------------------------------------------------------------ */

export type OnsetPlacement = "on" | "ahead" | "behind";

export interface NearestGridSlot {
  slot: GridSlotPosition;
  /** Signed distance from the slot, in beats: negative = ahead. */
  offsetBeats: number;
  offsetMs: number | null;
  placement: OnsetPlacement;
}

export interface NearestSlotOptions extends BeatGridOptions {
  /**
   * Half-width of the "on the slot" band, in beats. Default 0.03
   * (about 20 ms at 90 BPM), matching engine/flow's pocket band.
   */
  toleranceBeats?: number;
}

function toleranceOf(options: NearestSlotOptions): number {
  const t = options.toleranceBeats;
  return typeof t === "number" && Number.isFinite(t)
    ? Math.min(0.25, Math.max(0, t))
    : 0.03;
}

function nearestSlot(
  grid: ResolvedBeatGrid,
  beatPosition: number,
  toleranceBeats: number,
): NearestGridSlot {
  const approx = Math.round(beatPosition * grid.subdivisionsPerBeat);
  const span = grid.subdivisionsPerBeat + 1;
  let best: GridSlotPosition | null = null;
  let bestOffset = Number.POSITIVE_INFINITY;
  for (let slot = approx - span; slot <= approx + span; slot++) {
    const position = positionOfSlot(grid, slot);
    const offset = beatPosition - position.swungBeat;
    // Strict < keeps the earlier slot on an exact tie.
    if (Math.abs(offset) < Math.abs(bestOffset)) {
      best = position;
      bestOffset = offset;
    }
  }
  const slot = best as GridSlotPosition;
  return {
    slot,
    offsetBeats: bestOffset,
    offsetMs:
      grid.secondsPerBeat === null
        ? null
        : bestOffset * grid.secondsPerBeat * 1000,
    placement:
      Math.abs(bestOffset) <= toleranceBeats
        ? "on"
        : bestOffset < 0
          ? "ahead"
          : "behind",
  };
}

/**
 * Nearest swung grid slot to a performed onset, in beats from the
 * first downbeat. Null when the onset is not a finite number.
 */
export function nearestGridSlot(
  beatPosition: number,
  options: NearestSlotOptions = {},
): NearestGridSlot | null {
  if (typeof beatPosition !== "number" || !Number.isFinite(beatPosition)) {
    return null;
  }
  return nearestSlot(resolveGrid(options), beatPosition, toleranceOf(options));
}

export interface OnsetAlignment {
  grid: ResolvedBeatGrid;
  toleranceBeats: number;
  /** One entry per usable onset, in input order. */
  onsets: readonly {
    onsetBeat: number;
    nearest: NearestGridSlot;
  }[];
  /** Onsets dropped as non-finite. */
  droppedOnsets: number;
  /** Signed offsets in beats; nulls when there are no usable onsets. */
  meanOffsetBeats: number | null;
  medianOffsetBeats: number | null;
  /** Standard deviation of offsets; spread is itself a feel. */
  spreadBeats: number | null;
  medianOffsetMs: number | null;
  /** Share of onsets in each placement band; the three sum to 1. */
  shares: { on: number; ahead: number; behind: number } | null;
  /** Descriptive reading; names placement, never prescribes it. */
  label: string;
  notes: readonly string[];
}

/**
 * Measure performed onsets (beats from the first downbeat) against
 * the swung grid: how far each sits from its nearest slot, described
 * as on / ahead of / behind it. Unlike engine/flow's pocket reading
 * (straight subdivision), the reference slots here carry the swing,
 * so a swung delivery reads "on" against a swung grid.
 */
export function alignOnsetsToBeatGrid(
  onsetsBeats: readonly number[],
  options: NearestSlotOptions = {},
): OnsetAlignment {
  const grid = resolveGrid(options);
  const toleranceBeats = toleranceOf(options);
  const notes: string[] = [...grid.notes];
  const usable = onsetsBeats.filter(
    (o) => typeof o === "number" && Number.isFinite(o),
  );
  const droppedOnsets = onsetsBeats.length - usable.length;
  if (droppedOnsets > 0) {
    notes.push(`${droppedOnsets} onset(s) were not finite numbers and were left out.`);
  }
  const capped = usable.slice(0, MAX_GRID_SYLLABLES);
  if (capped.length < usable.length) {
    notes.push(`Onsets were capped at ${MAX_GRID_SYLLABLES} for this reading.`);
  }
  const onsets = capped.map((onsetBeat) => ({
    onsetBeat,
    nearest: nearestSlot(grid, onsetBeat, toleranceBeats),
  }));
  if (onsets.length === 0) {
    return {
      grid,
      toleranceBeats,
      onsets,
      droppedOnsets,
      meanOffsetBeats: null,
      medianOffsetBeats: null,
      spreadBeats: null,
      medianOffsetMs: null,
      shares: null,
      label: "No usable onsets: placement against the grid is not described.",
      notes,
    };
  }
  const offsets = onsets.map((o) => o.nearest.offsetBeats);
  const mean = offsets.reduce((sum, o) => sum + o, 0) / offsets.length;
  const sorted = [...offsets].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const spread = Math.sqrt(
    offsets.reduce((sum, o) => sum + (o - mean) ** 2, 0) / offsets.length,
  );
  const counts = { on: 0, ahead: 0, behind: 0 };
  for (const o of onsets) counts[o.nearest.placement] += 1;
  const shares = {
    on: counts.on / onsets.length,
    ahead: counts.ahead / onsets.length,
    behind: counts.behind / onsets.length,
  };
  const swingPart =
    grid.swing > 0 && grid.subdivision !== "triplets" && grid.subdivision !== "off"
      ? ` against the swung (${describeSwing(grid.swing, grid.subdivision).label}) grid`
      : " against the grid";
  const where =
    Math.abs(median) <= toleranceBeats
      ? "sit on the nearest slots"
      : median < 0
        ? "sit ahead of the nearest slots"
        : "sit behind the nearest slots";
  const msPart =
    grid.secondsPerBeat === null
      ? ""
      : ` (median ${Math.abs(median * grid.secondsPerBeat * 1000).toFixed(0)} ms ${median < 0 ? "early" : "late"})`;
  return {
    grid,
    toleranceBeats,
    onsets,
    droppedOnsets,
    meanOffsetBeats: mean,
    medianOffsetBeats: median,
    spreadBeats: spread,
    medianOffsetMs:
      grid.secondsPerBeat === null
        ? null
        : median * grid.secondsPerBeat * 1000,
    shares,
    label: `Onsets ${where}${swingPart}${msPart}; ahead/on/behind shares describe the pocket, they do not grade it.`,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Syllable placement                                                  */
/* ------------------------------------------------------------------ */

export type SyllableStress = "primary" | "secondary" | "unstressed" | "unknown";

export interface SyllablePlacement extends GridSlotPosition {
  lineIndex: number;
  /** 0-based syllable index within its line. */
  syllableIndex: number;
  /** 0-based index across the whole reading, in placement order. */
  globalSyllableIndex: number;
  /** Word this syllable belongs to, when text and count agree. */
  wordIndex: number | null;
  word: string | null;
  /** 0-based syllable index inside that word. */
  syllableInWord: number | null;
  stress: SyllableStress;
  /** True when the line's syllable count came from spelling. */
  estimated: boolean;
}

export interface BeatGridLine {
  index: number;
  text: string;
  /** Syllables the line carries (supplied or estimated). */
  syllables: number;
  /** Syllables actually placed (less only when the cap truncated). */
  placedSyllables: number;
  estimated: boolean;
  isRest: boolean;
  /** First slot of the line; null for a rest in continuous layout. */
  startSlot: number | null;
  /** Slot just past the line's last syllable; null like startSlot. */
  endSlotExclusive: number | null;
  startBar: number | null;
  endBar: number | null;
  barsSpanned: number;
  startsOnDownbeat: boolean;
  endsOnBarline: boolean;
  /**
   * Slots the line's span offers (line-per-bar layout); null in
   * continuous layout, where the line simply takes the slots it takes.
   */
  capacitySlots: number | null;
  /** Capacity left open after the line: rests, held syllables, space. */
  openSlots: number | null;
  /** Syllables carried past the line's span into the next bar(s). */
  overflowSlots: number;
  stressedCount: number;
  stressedOnBeat: number;
  stressedOffBeat: number;
  /** Descriptive one-liner for the line's placement. */
  label: string;
}

export interface BeatGridBar {
  bar: number;
  isPickup: boolean;
  /** No syllables land in this bar: a rest bar, kept as space. */
  isRest: boolean;
  syllableCount: number;
  /** Lines with at least one syllable in this bar. */
  lineIndexes: readonly number[];
  slotsPerBar: number;
  distinctSlotsOccupied: number;
  /**
   * Slots carrying syllables from two lines at once (a line-per-bar
   * carry-over meeting the next line's fresh start). Described, not
   * resolved: the writer chooses which line gives way.
   */
  sharedSlots: number;
  openSlots: number;
  /** Distinct slots occupied / slots in the bar, 0..1. */
  occupancy: number;
  stressedCount: number;
  stressedOnBeat: number;
  stressedOffBeat: number;
  stressedOnDownbeat: number;
  /** A syllable sits on this bar's downbeat. */
  downbeatSyllable: boolean;
  label: string;
}

export interface BeatGridSummary {
  lineCount: number;
  restLineCount: number;
  /** Syllables placed on the grid. */
  totalSyllables: number;
  /** Syllables requested before any cap truncation. */
  requestedSyllables: number;
  truncated: boolean;
  /** Bars in the reading, pickup bar included when present. */
  barCount: number;
  restBarCount: number;
  /** Mean syllables per non-pickup bar; null when there are none. */
  meanSyllablesPerBar: number | null;
  /** Distinct occupied slots over all bar slots, 0..1; null if no bars. */
  overallOccupancy: number | null;
  pickupSyllables: number;
  linesCarryingOver: number;
  linesEndingOnBarline: number;
  /** Syllables with a known stress reading (pattern supplied). */
  knownStressCount: number;
  stressedCount: number;
  /** Shares of stressed syllables; null when no stress is known. */
  stressedOnBeatShare: number | null;
  stressedOffBeatShare: number | null;
  stressedOnDownbeatShare: number | null;
  /** Share of all syllables sitting on a downbeat; null when empty. */
  downbeatShare: number | null;
  label: string;
}

export interface BeatGridAlignment {
  grid: ResolvedBeatGrid;
  swing: SwingDescription;
  placements: readonly SyllablePlacement[];
  lines: readonly BeatGridLine[];
  bars: readonly BeatGridBar[];
  summary: BeatGridSummary;
  assumptions: readonly string[];
  notes: readonly string[];
}

interface PreparedLine {
  text: string;
  syllables: number;
  estimated: boolean;
  stressDigits: string;
  /** Per-syllable word mapping, or null when text/count disagree. */
  wordMap: { wordIndex: number; word: string; syllableInWord: number }[] | null;
}

function prepareLine(
  input: string | BeatGridLineInput,
  index: number,
  notes: string[],
): PreparedLine {
  const obj: BeatGridLineInput = typeof input === "string" ? { text: input } : input;
  const text = typeof obj.text === "string" ? obj.text : "";
  const words = wordsOf(text);
  const estimatedCount = words.reduce((sum, w) => sum + estimateSyllables(w), 0);

  let syllables: number;
  let estimated: boolean;
  if (obj.syllables === undefined) {
    syllables = estimatedCount;
    estimated = true;
  } else if (
    typeof obj.syllables === "number" &&
    Number.isFinite(obj.syllables) &&
    obj.syllables >= 0
  ) {
    syllables = Math.floor(obj.syllables);
    estimated = false;
  } else {
    syllables = estimatedCount;
    estimated = true;
    notes.push(
      `Line ${index + 1}: syllable count ${String(obj.syllables)} is not usable; the spelling estimate (${estimatedCount}) stands, labeled estimated.`,
    );
  }

  let stressDigits = "";
  if (obj.stressPattern !== undefined) {
    stressDigits = [...obj.stressPattern].filter(
      (c) => c === "0" || c === "1" || c === "2",
    ).join("");
    if (stressDigits.length !== syllables) {
      notes.push(
        `Line ${index + 1}: stress pattern covers ${stressDigits.length} of ${syllables} syllables; the rest read as unknown stress.`,
      );
    }
  }

  let wordMap: PreparedLine["wordMap"] = null;
  if (words.length > 0 && estimatedCount === syllables) {
    wordMap = [];
    words.forEach((word, wordIndex) => {
      const count = estimateSyllables(word);
      for (let s = 0; s < count; s++) {
        wordMap?.push({ wordIndex, word, syllableInWord: s });
      }
    });
  } else if (words.length > 0 && syllables > 0) {
    notes.push(
      `Line ${index + 1}: supplied count (${syllables}) and spelling estimate (${estimatedCount}) differ, so syllables are not mapped to words.`,
    );
  }

  return { text, syllables, estimated, stressDigits, wordMap };
}

function stressOf(digit: string | undefined): SyllableStress {
  if (digit === "1") return "primary";
  if (digit === "2") return "secondary";
  if (digit === "0") return "unstressed";
  return "unknown";
}

const isStressed = (s: SyllableStress): boolean =>
  s === "primary" || s === "secondary";

/**
 * Place every syllable on the beat grid and describe the result bar
 * by bar. Lines are strings (spelling-estimated counts) or inputs
 * carrying dictionary counts and stress patterns.
 */
export function alignSyllablesToBeatGrid(
  lines: readonly (string | BeatGridLineInput)[],
  options: BeatGridOptions = {},
): BeatGridAlignment {
  const grid = resolveGrid(options);
  const notes: string[] = [...grid.notes];
  const prepared = lines.map((line, i) => prepareLine(line, i, notes));
  const requestedSyllables = prepared.reduce((sum, l) => sum + l.syllables, 0);

  const placements: SyllablePlacement[] = [];
  const lineReadings: BeatGridLine[] = [];
  let truncated = false;
  // Continuous cursor; line-per-bar derives each start from its index.
  let cursor = -grid.pickupSlots;
  let allocatedBars = 0; // line-per-bar span, for the bar range

  prepared.forEach((line, index) => {
    const isRest = line.syllables === 0;
    let startSlot: number | null;
    let capacitySlots: number | null;
    if (grid.layout === "line-per-bar") {
      capacitySlots = grid.barsPerLine * grid.slotsPerBar;
      startSlot =
        index * capacitySlots - (index === 0 ? grid.pickupSlots : 0);
      allocatedBars = Math.max(
        allocatedBars,
        (index + 1) * grid.barsPerLine,
      );
    } else {
      capacitySlots = null;
      startSlot = isRest ? null : cursor;
    }

    const room = MAX_GRID_SYLLABLES - placements.length;
    const placed = Math.min(line.syllables, Math.max(0, room));
    if (placed < line.syllables) truncated = true;

    let stressedCount = 0;
    let stressedOnBeat = 0;
    let stressedOffBeat = 0;
    if (startSlot !== null) {
      for (let s = 0; s < placed; s++) {
        const position = positionOfSlot(grid, startSlot + s);
        const stress = stressOf(line.stressDigits[s]);
        if (isStressed(stress)) {
          stressedCount += 1;
          if (position.onBeat) stressedOnBeat += 1;
          else stressedOffBeat += 1;
        }
        const mapped = line.wordMap?.[s];
        placements.push({
          ...position,
          lineIndex: index,
          syllableIndex: s,
          globalSyllableIndex: placements.length,
          wordIndex: mapped?.wordIndex ?? null,
          word: mapped?.word ?? null,
          syllableInWord: mapped?.syllableInWord ?? null,
          stress,
          estimated: line.estimated,
        });
      }
    }
    if (grid.layout === "continuous" && !isRest) cursor += placed;

    const endSlotExclusive =
      startSlot === null ? null : startSlot + line.syllables;
    const overflowSlots =
      capacitySlots === null
        ? 0
        : Math.max(0, line.syllables - capacitySlots);
    const openSlots =
      capacitySlots === null
        ? null
        : Math.max(0, capacitySlots - line.syllables);
    const startPosition =
      startSlot === null ? null : positionOfSlot(grid, startSlot);
    const lastPosition =
      startSlot === null || line.syllables === 0
        ? null
        : positionOfSlot(grid, startSlot + line.syllables - 1);
    const barsSpanned =
      startPosition === null
        ? grid.layout === "line-per-bar"
          ? grid.barsPerLine
          : 0
        : lastPosition === null
          ? grid.barsPerLine
          : lastPosition.bar - startPosition.bar + 1;

    let label: string;
    if (isRest) {
      label =
        grid.layout === "line-per-bar"
          ? `Line ${index + 1} is a rest: ${grid.barsPerLine} bar${grid.barsPerLine === 1 ? "" : "s"} of open space.`
          : `Line ${index + 1} is blank: a separator that does not advance the grid.`;
    } else if (startPosition && lastPosition) {
      const carry =
        overflowSlots > 0
          ? `, carrying ${overflowSlots} syllable${overflowSlots === 1 ? "" : "s"} past its span into the next bar`
          : openSlots !== null && openSlots > 0
            ? `, leaving ${openSlots} slot${openSlots === 1 ? "" : "s"} open in its span`
            : "";
      label = `Line ${index + 1}: ${line.syllables} syllable${line.syllables === 1 ? "" : "s"}${line.estimated ? " (estimated)" : ""} from ${startPosition.label} to ${lastPosition.label}${carry}.`;
    } else {
      label = `Line ${index + 1}: ${line.syllables} syllables.`;
    }

    lineReadings.push({
      index,
      text: line.text,
      syllables: line.syllables,
      placedSyllables: placed,
      estimated: line.estimated,
      isRest,
      startSlot,
      endSlotExclusive,
      startBar: startPosition?.bar ?? null,
      endBar: lastPosition?.bar ?? startPosition?.bar ?? null,
      barsSpanned,
      startsOnDownbeat: startPosition?.onDownbeat ?? false,
      endsOnBarline:
        endSlotExclusive !== null &&
        line.syllables > 0 &&
        ((endSlotExclusive % grid.slotsPerBar) + grid.slotsPerBar) %
          grid.slotsPerBar ===
          0,
      capacitySlots,
      openSlots,
      overflowSlots,
      stressedCount,
      stressedOnBeat,
      stressedOffBeat,
      label,
    });
  });

  if (truncated) {
    notes.push(
      `Placement was capped at ${MAX_GRID_SYLLABLES} syllables; later syllables are counted in the request total but not placed.`,
    );
  }
  if (prepared.some((l) => l.estimated && l.syllables > 0)) {
    notes.push(
      "Some syllable counts come from spelling and are labeled estimated; dictionary counts supersede them.",
    );
  }
  if (
    prepared.some((l) => l.syllables > 0) &&
    prepared.every((l) => l.stressDigits.length === 0)
  ) {
    notes.push(
      "No stress patterns supplied: stress reads unknown and stress shares are left null rather than invented from spelling.",
    );
  }

  /* Bars: every bar the reading touches or allocates, pickup first. */
  const bars: BeatGridBar[] = [];
  if (prepared.length > 0) {
    const firstBar =
      grid.pickupSlots > 0 && placements.some((p) => p.isPickup)
        ? grid.startBar - 1
        : grid.startBar;
    let lastBarExclusive: number;
    if (grid.layout === "line-per-bar") {
      lastBarExclusive = grid.startBar + allocatedBars;
      for (const p of placements) {
        lastBarExclusive = Math.max(lastBarExclusive, p.bar + 1);
      }
    } else {
      lastBarExclusive = grid.startBar;
      for (const p of placements) {
        lastBarExclusive = Math.max(lastBarExclusive, p.bar + 1);
      }
    }
    // Group once: filtering placements per bar is quadratic at scale.
    const byBar = new Map<number, SyllablePlacement[]>();
    for (const p of placements) {
      const group = byBar.get(p.bar);
      if (group) group.push(p);
      else byBar.set(p.bar, [p]);
    }
    for (let bar = firstBar; bar < lastBarExclusive; bar++) {
      const inBar = byBar.get(bar) ?? [];
      const slotCounts = new Map<number, number>();
      for (const p of inBar) {
        slotCounts.set(p.slotIndex, (slotCounts.get(p.slotIndex) ?? 0) + 1);
      }
      const distinct = slotCounts.size;
      const shared = [...slotCounts.values()].filter((c) => c > 1).length;
      const stressed = inBar.filter((p) => isStressed(p.stress));
      const isPickup = bar < grid.startBar;
      const barName = isPickup ? "Pickup bar" : `Bar ${bar + 1}`;
      bars.push({
        bar,
        isPickup,
        isRest: inBar.length === 0,
        syllableCount: inBar.length,
        lineIndexes: [...new Set(inBar.map((p) => p.lineIndex))],
        slotsPerBar: grid.slotsPerBar,
        distinctSlotsOccupied: distinct,
        sharedSlots: shared,
        openSlots: grid.slotsPerBar - distinct,
        occupancy: distinct / grid.slotsPerBar,
        stressedCount: stressed.length,
        stressedOnBeat: stressed.filter((p) => p.onBeat).length,
        stressedOffBeat: stressed.filter((p) => !p.onBeat).length,
        stressedOnDownbeat: stressed.filter((p) => p.onDownbeat).length,
        downbeatSyllable: inBar.some((p) => p.onDownbeat),
        label:
          inBar.length === 0
            ? `${barName}: rest, ${grid.slotsPerBar} slots open.`
            : `${barName}: ${inBar.length} syllable${inBar.length === 1 ? "" : "s"} on ${distinct} of ${grid.slotsPerBar} slots${shared > 0 ? `, ${shared} slot${shared === 1 ? "" : "s"} shared by two lines` : ""}${stressed.length > 0 ? `; ${stressed.filter((p) => p.onBeat).length} stressed on a beat, ${stressed.filter((p) => !p.onBeat).length} stressed off the beat` : ""}.`,
      });
    }
  }

  const stressed = placements.filter((p) => isStressed(p.stress));
  const knownStressCount = placements.filter((p) => p.stress !== "unknown").length;
  const nonPickupBars = bars.filter((b) => !b.isPickup);
  const summary: BeatGridSummary = {
    lineCount: prepared.length,
    restLineCount: lineReadings.filter((l) => l.isRest).length,
    totalSyllables: placements.length,
    requestedSyllables,
    truncated,
    barCount: bars.length,
    restBarCount: bars.filter((b) => b.isRest).length,
    meanSyllablesPerBar:
      nonPickupBars.length === 0
        ? null
        : nonPickupBars.reduce((sum, b) => sum + b.syllableCount, 0) /
          nonPickupBars.length,
    overallOccupancy:
      bars.length === 0
        ? null
        : bars.reduce((sum, b) => sum + b.distinctSlotsOccupied, 0) /
          (bars.length * grid.slotsPerBar),
    pickupSyllables: placements.filter((p) => p.isPickup).length,
    linesCarryingOver: lineReadings.filter((l) => l.overflowSlots > 0).length,
    linesEndingOnBarline: lineReadings.filter((l) => l.endsOnBarline).length,
    knownStressCount,
    stressedCount: stressed.length,
    stressedOnBeatShare:
      stressed.length === 0
        ? null
        : stressed.filter((p) => p.onBeat).length / stressed.length,
    stressedOffBeatShare:
      stressed.length === 0
        ? null
        : stressed.filter((p) => !p.onBeat).length / stressed.length,
    stressedOnDownbeatShare:
      stressed.length === 0
        ? null
        : stressed.filter((p) => p.onDownbeat).length / stressed.length,
    downbeatShare:
      placements.length === 0
        ? null
        : placements.filter((p) => p.onDownbeat).length / placements.length,
    label:
      placements.length === 0
        ? "No syllables to place: the grid stands empty."
        : `${placements.length} syllable${placements.length === 1 ? "" : "s"} across ${bars.length} bar${bars.length === 1 ? "" : "s"} on a ${grid.timeSignatureText} ${grid.subdivision} grid${grid.swing > 0 ? ` with ${describeSwing(grid.swing, grid.subdivision).label}` : ""}; placement counts describe where syllables sit, they do not grade the writing.`,
  };

  return {
    grid,
    swing: describeSwing(grid.swing, grid.subdivision),
    placements,
    lines: lineReadings,
    bars,
    summary,
    assumptions: grid.assumptions,
    notes,
  };
}

/** Align raw text (one line per bar by default) to the beat grid. */
export function alignTextToBeatGrid(
  text: string,
  options: BeatGridOptions = {},
): BeatGridAlignment {
  const lines = typeof text === "string" ? text.split(/\r?\n/) : [];
  // A trailing newline is a file ending, not an extra rest bar.
  if (lines.length > 1 && lines[lines.length - 1].trim() === "") lines.pop();
  return alignSyllablesToBeatGrid(lines, options);
}
