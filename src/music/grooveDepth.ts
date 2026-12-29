// VersoPad groove layers (wave 21, lane 6).
//
// Descriptive reading of a groove as written: several named layers
// (kick, snare, hat, bass, a vocal chop, anything the writer names)
// stating hits inside one repeating cycle, and how those layers sit
// against each other — onsets shared or interleaved, stacks on the
// downbeat and the backbeat, gaps in the composite, each layer's
// density and wrap-around spacing, stated accents and ghost hits,
// stated velocities, stated microtiming offsets (ahead of, on, or
// behind the written position), stated swing and the delay it puts
// on offbeat slots, and layers whose own cycle length differs from
// the groove cycle, so their phase walks against the bar until the
// two cycles realign.
//
// This is the multi-layer companion to the single-line reading in
// music/rhythmDepth.ts. One line's durations, barlines, and named
// onset patterns belong there; section order belongs to
// music/structureDepth.ts, stated energy to music/energyDepth.ts,
// and a vocal's syllable placement to music/beatGrid.ts and
// music/flowDepth.ts. Here the subject is the layers together:
// coincidence, interlock, pocket, and cycle phase.
//
// Nothing here ranks a groove. Layers that never share an onset,
// a cycle with no hit on the downbeat, a layer stated behind the
// beat, ghost hits beside accents, and a three-beat layer turning
// against a four-beat bar are all ordinary choices with traditions
// behind them; this module names the placement and the counts and
// leaves the writing to the writer. There is no target density, no
// preferred pocket, and no verdict on swing.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/rhythmDepth.ts, music/energyDepth.ts, and
// music/deliveryDepth.ts):
//   - Hits are read only where stated. A layer name states no
//     pattern: a "snare" with no stated hits is an empty layer
//     here, never filled in from what snares usually do, and no
//     role is guessed from a name. Roles are kept verbatim where
//     the writer stated one.
//   - The cycle is stated or defaulted out loud: without a cycle
//     length or bars-per-cycle, the cycle reads one bar long in
//     the stated meter (four beats where no meter was stated),
//     and the assumption says so. A pattern shorter or longer
//     than the cycle keeps its own written span; its hits repeat
//     across the groove cycle for the composite reading, hits
//     written past the cycle are counted, and the phase reading
//     states where the two cycles realign.
//   - Step tokens ("x", "X", "g", ".", "-") last the stated step
//     length (a quarter beat by default, four steps per beat).
//     Accent ("X") and ghost ("g") are read only where stated;
//     position in the bar is reported separately and never turned
//     into an invented accent, and velocity is never converted
//     into either flag, or the flags into a velocity.
//   - Velocity stays on the stated 0–127 scale. Values outside it
//     are counted in the assumptions and read as unstated, never
//     clipped into range.
//   - Microtiming is read only where stated, in the unit stated.
//     Milliseconds and beats are converted only where a tempo was
//     stated; without one, a hit carrying both units keeps both
//     and its ahead/behind reading stays unknown rather than
//     guessed. An offset of exactly zero reads as on the written
//     position; no tolerance window is invented around it.
//   - Swing is read only where stated (per layer, else a stated
//     groove-wide amount), on the same 0–1 scale as
//     music/beatGrid.ts: 0 straight, 1 full triplet swing. The
//     delay it puts on a slot follows that module's convention
//     for eighth and sixteenth grids; at other step lengths the
//     amount is reported and no delay is derived. Swing moves
//     the reading of a slot, never the written onset position.
//   - "Backbeat" is an operational count, defined where it is
//     reported: in a four-beat bar, the positions one and three
//     beats into the bar. Traditions name and use those positions
//     differently; the count is the observation.
//   - Unread input is counted and named with reasons, never
//     silently dropped. Performed timing, mix balance, and how a
//     room receives the groove are performance facts this reading
//     does not model; stated offsets describe the writing.

import {
  formatTimeSignature,
  parseTimeSignature,
  type TimeSignature,
} from "../audio/music";
import { placementOf, type OnsetPlacement } from "./rhythmDepth";

export type { OnsetPlacement, TimeSignature };

/** Layers read in one groove; more are counted, not read. */
export const MAX_GROOVE_LAYERS = 64;
/** Written hits read across all layers; more are counted. */
export const MAX_GROOVE_HITS = 10_000;
/** Expanded in-cycle hits listed per layer; counts stay exact. */
export const MAX_EXPANDED_HITS_LISTED = 4096;
/** Layer pairs listed in one reading; the pair count stays exact. */
export const MAX_GROOVE_PAIRS_LISTED = 256;
/** Composite onset positions listed; the count stays exact. */
export const MAX_COMPOSITE_POSITIONS_LISTED = 1024;
/** Grid cells drawn in one occupancy string; beyond it, none is. */
export const MAX_GROOVE_GRID_CELLS = 8192;

const EPS = 1e-9;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

/** Beat positions keep six places so triplet thirds stay thirds. */
function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) < 1e-6;
}

function positionKey(beats: number): string {
  return beats.toFixed(6);
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface GrooveHitObject {
  /** Written position in beats from the layer cycle's start. */
  beat?: number;
  /** Written position as a step count from the cycle's start. */
  step?: number;
  /** Stated duration in beats; absent means unstated. */
  durationBeats?: number;
  /** Stated accent; absent means unknown, false means stated plain. */
  accent?: boolean;
  /** Stated ghost hit; read only where stated. */
  ghost?: boolean;
  /** Stated velocity on the 0–127 scale. */
  velocity?: number;
  /** Stated microtiming offset in milliseconds; + is behind. */
  offsetMs?: number;
  /** Stated microtiming offset in beats; + is behind. */
  offsetBeats?: number;
  /** Label carried by this hit, kept verbatim. */
  label?: string;
}

/**
 * One written hit: a beat position (1.5), a token ("1.5", "1.5X"
 * accented, "1.5g" ghost, "1.5@90" velocity, combined "1.5X@90"),
 * or an object.
 */
export type GrooveHitInput = string | number | GrooveHitObject;

export interface GrooveLayerObject {
  /** Layer name as written, e.g. "kick", "hat", "vocal chop". */
  name?: string;
  /** Alias for name; name wins where both are stated. */
  label?: string;
  /** Role as written ("anchor", "answer", …), kept verbatim. */
  role?: string;
  /** Section the layer was written under, kept verbatim. */
  section?: string;
  /**
   * Step pattern over the layer's own span: "x" hit, "X" accented
   * hit, "g" ghost hit, "." rest step, "-" sustain of the
   * preceding hit. Spaces and "|" group steps and state nothing.
   */
  pattern?: string;
  /** Written hits by position; read beside any pattern hits. */
  hits?: readonly GrooveHitInput[];
  /** Stated swing for this layer, 0 straight to 1 triplet. */
  swing?: number;
  /** Stated layer microtiming offset in milliseconds; + behind. */
  offsetMs?: number;
  /** Stated layer microtiming offset in beats; + is behind. */
  offsetBeats?: number;
  /** Stated velocity for hits stating none of their own, 0–127. */
  velocity?: number;
  /** Total plays of the cycle as written ("x2" → 2). Default 1. */
  repeatCount?: number;
}

/**
 * One groove layer: an object, or a text chunk ("kick: x.....x.",
 * "hat: x.g.x.g. swing=0.6 offsetMs=10").
 */
export type GrooveInput = string | GrooveLayerObject;

export interface GrooveOptions {
  /** Beats per bar, 1–16. Default 4, labeled in assumptions. */
  beatsPerBar?: number;
  /** "6/8" text or a TimeSignature; its numerator sets the bar. */
  timeSignature?: string | TimeSignature;
  /**
   * Tempo in denominator beats per minute. Absent: offsets stay
   * in their stated units and time fields are null. Unusable
   * values are named in the assumptions.
   */
  bpm?: number | null;
  /** Groove cycle length in beats; wins over barsPerCycle. */
  cycleBeats?: number;
  /** Bars in one groove cycle, 1–64. Default 1. */
  barsPerCycle?: number;
  /** Steps inside each beat for step patterns. Default 4. */
  stepsPerBeat?: number;
  /** Stated groove-wide swing, 0–1; a layer's own swing wins. */
  swing?: number;
}

const FIELD_KEYS: Readonly<Record<string, string>> = {
  swing: "swing",
  offsetms: "offsetMs",
  offsetbeats: "offsetBeats",
  velocity: "velocity",
  vel: "velocity",
  role: "role",
  section: "section",
  repeat: "repeatCount",
  hits: "hits",
};

/**
 * Parse one layer chunk: a name, a step pattern and/or stated
 * fields, in any order after the name. Fields read as key=value
 * ("swing=0.6", "offsetMs=+12", "velocity=96", "role=anchor",
 * "hits=0+1.5+2X@90", "repeat=2"); "x2" states repeats; a bare
 * step pattern ("x..X..g.") states the pattern. The name is the
 * words before a colon, or the leading words before the pattern
 * or first field. Returns null for empty text.
 */
export function parseGrooveChunk(chunk: string): GrooveLayerObject | null {
  const text = chunk.trim();
  if (text === "") return null;
  const object: GrooveLayerObject = {};
  let rest = text;
  const colon = text.indexOf(":");
  if (colon > 0) {
    const before = text.slice(0, colon).trim();
    // A colon inside a field value is not a name separator; the
    // name side carries no "=" and no step-pattern run.
    if (before !== "" && !before.includes("=") && !/^[xXg.\-| ]+$/.test(before)) {
      object.name = before;
      rest = text.slice(colon + 1).trim();
    }
  }
  const nameWords: string[] = [];
  for (const token of rest.split(/\s+/).filter((t) => t !== "")) {
    const field = token.match(/^([A-Za-z]+)=(.+)$/);
    if (field && FIELD_KEYS[field[1].toLowerCase()] !== undefined) {
      const key = FIELD_KEYS[field[1].toLowerCase()];
      const raw = field[2];
      if (key === "role") object.role = raw;
      else if (key === "section") object.section = raw;
      else if (key === "hits") {
        object.hits = raw.split("+").map((s) => s.trim()).filter(Boolean);
      } else {
        const value = Number(raw);
        if (Number.isFinite(value)) {
          (object as Record<string, unknown>)[key] = value;
        }
      }
      continue;
    }
    const repeat = token.toLowerCase().match(/^[x×](\d+)$/);
    if (repeat && object.pattern !== undefined) {
      object.repeatCount = Number(repeat[1]);
      continue;
    }
    if (/^[xXg.\-|]+$/.test(token) && /[xXg.]/.test(token)) {
      object.pattern =
        object.pattern === undefined ? token : object.pattern + token;
      continue;
    }
    if (object.name === undefined && object.pattern === undefined) {
      nameWords.push(token);
    }
  }
  if (object.name === undefined && nameWords.length > 0) {
    object.name = nameWords.join(" ");
  }
  return object;
}

/**
 * Parse groove text into layer inputs. Newlines and semicolons
 * separate layers ("kick: x...x...; snare: ....X...").
 */
export function parseGrooveText(text: string): GrooveLayerObject[] {
  const layers: GrooveLayerObject[] = [];
  for (const chunk of text.split(/[\n;]+/)) {
    const parsed = parseGrooveChunk(chunk);
    if (parsed) layers.push(parsed);
  }
  return layers;
}

/**
 * Read groove layers out of a document: header lines — "[Chorus]",
 * "# Verse", "**Bridge**" — name the section the layers under
 * them were written for, and layer lines ("kick: x...x...") state
 * layers. Other lines state nothing and are not kept. Layers
 * before the first header carry no section.
 */
export function parseGrooveDocument(text: string): GrooveLayerObject[] {
  const layers: GrooveLayerObject[] = [];
  let section: string | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const header =
      line.match(/^\[([^\]=:]+)\]$/) ??
      line.match(/^#{1,6}\s+(.+)$/) ??
      line.match(/^\*\*(.+?)\*\*:?$/);
    if (header) {
      section = header[1].trim();
      continue;
    }
    // A layer line states a name and a pattern or a field; lyric
    // wording with neither states no layer.
    if (!/^[A-Za-z][^:=]*:\s*\S/.test(line) && !/^[A-Za-z][\w -]*\s+[xXg.\-|]{2,}/.test(line)) {
      continue;
    }
    const parsed = parseGrooveChunk(line);
    if (parsed && (parsed.pattern !== undefined || parsed.hits !== undefined)) {
      if (section !== null && parsed.section === undefined) {
        parsed.section = section;
      }
      layers.push(parsed);
    }
  }
  return layers;
}

/**
 * Delay in beats stated swing puts on a slot at this fraction of
 * the beat, following music/beatGrid.ts: on an eighth grid the
 * half-beat slot slides toward the triplet position (delay
 * swing/6); on a sixteenth grid the quarter and three-quarter
 * slots slide (delay swing/12) and the half-beat slot stays. At
 * other step lengths, and on the beat itself, the delay is 0 for
 * on-beat slots and null where no convention here derives one.
 */
export function swingDelayBeats(
  fractionInBeat: number,
  stepsPerBeat: number,
  swing: number,
): number | null {
  if (!Number.isFinite(swing) || swing < 0 || swing > 1) return null;
  const fraction = fractionInBeat - Math.floor(fractionInBeat + EPS);
  if (near(fraction, 0) || near(fraction, 1)) return 0;
  if (stepsPerBeat === 2) {
    return near(fraction, 0.5) ? round6(swing / 6) : null;
  }
  if (stepsPerBeat === 4) {
    if (near(fraction, 0.25) || near(fraction, 0.75)) {
      return round6(swing / 12);
    }
    if (near(fraction, 0.5)) return 0;
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Options, resolved out loud                                          */
/* ------------------------------------------------------------------ */

export type GrooveMeterSource =
  | "stated-time-signature" | "stated-beats-per-bar" | "default";

interface ResolvedOptions {
  beatsPerBar: number;
  timeSignatureText: string | null;
  meterSource: GrooveMeterSource;
  bpm: number | null;
  cycleBeats: number;
  cycleSource: "stated-cycle-beats" | "stated-bars-per-cycle" | "default";
  stepsPerBeat: number;
  stepBeats: number;
  swing: number | null;
  assumptions: string[];
}

function resolveOptions(options: GrooveOptions): ResolvedOptions {
  const assumptions: string[] = [];
  let beatsPerBar = 4;
  let timeSignatureText: string | null = null;
  let meterSource: GrooveMeterSource = "default";

  let signature: TimeSignature | null = null;
  if (typeof options.timeSignature === "string") {
    signature = parseTimeSignature(options.timeSignature);
    if (signature === null) {
      assumptions.push(
        `Time signature "${options.timeSignature}" did not read as a meter ` +
          "this reading can use, so it was set aside.",
      );
    }
  } else if (options.timeSignature !== undefined) {
    const given = options.timeSignature;
    if (
      Number.isInteger(given.numerator) && given.numerator >= 1 &&
      given.numerator <= 16 && [2, 4, 8, 16].includes(given.denominator)
    ) {
      signature = given;
    } else {
      assumptions.push(
        "The stated time signature did not read as a meter this reading " +
          "can use, so it was set aside.",
      );
    }
  }

  if (signature !== null) {
    beatsPerBar = signature.numerator;
    timeSignatureText = formatTimeSignature(signature);
    meterSource = "stated-time-signature";
    if (
      options.beatsPerBar !== undefined &&
      options.beatsPerBar !== beatsPerBar
    ) {
      assumptions.push(
        `Both a time signature (${timeSignatureText}) and ${options.beatsPerBar} ` +
          "beats per bar were stated; bars are read by the time signature.",
      );
    }
  } else if (
    options.beatsPerBar !== undefined &&
    Number.isInteger(options.beatsPerBar) &&
    options.beatsPerBar >= 1 && options.beatsPerBar <= 16
  ) {
    beatsPerBar = options.beatsPerBar;
    meterSource = "stated-beats-per-bar";
  } else {
    if (options.beatsPerBar !== undefined) {
      assumptions.push(
        `Beats per bar ${options.beatsPerBar} sits outside 1–16 whole beats ` +
          "and was set aside.",
      );
    }
    assumptions.push(
      "No meter was stated; bars are read four beats long. " +
        "State a time signature or beats per bar to read them otherwise.",
    );
  }

  let cycleBeats = beatsPerBar;
  let cycleSource: ResolvedOptions["cycleSource"] = "default";
  if (options.cycleBeats !== undefined) {
    if (
      Number.isFinite(options.cycleBeats) && options.cycleBeats > 0 &&
      options.cycleBeats <= 1024
    ) {
      cycleBeats = options.cycleBeats;
      cycleSource = "stated-cycle-beats";
      if (options.barsPerCycle !== undefined) {
        assumptions.push(
          "Both a cycle length in beats and bars per cycle were stated; " +
            "the cycle reads by the stated beats.",
        );
      }
    } else {
      assumptions.push(
        `Cycle length ${options.cycleBeats} beats was set aside; ` +
          "the cycle reads one bar long.",
      );
    }
  } else if (options.barsPerCycle !== undefined) {
    if (
      Number.isInteger(options.barsPerCycle) &&
      options.barsPerCycle >= 1 && options.barsPerCycle <= 64
    ) {
      cycleBeats = beatsPerBar * options.barsPerCycle;
      cycleSource = "stated-bars-per-cycle";
    } else {
      assumptions.push(
        `Bars per cycle ${options.barsPerCycle} sits outside 1–64 whole ` +
          "bars and was set aside; the cycle reads one bar long.",
      );
    }
  }
  if (cycleSource === "default") {
    assumptions.push(
      `No cycle length was stated; the groove cycle reads one bar ` +
        `(${beatsPerBar} beats) long.`,
    );
  }

  let stepsPerBeat = 4;
  if (options.stepsPerBeat !== undefined) {
    if (
      Number.isInteger(options.stepsPerBeat) &&
      options.stepsPerBeat >= 1 && options.stepsPerBeat <= 16
    ) {
      stepsPerBeat = options.stepsPerBeat;
    } else {
      assumptions.push(
        `Steps per beat ${options.stepsPerBeat} sits outside 1–16 whole ` +
          "steps and was set aside; step patterns read four steps per beat.",
      );
    }
  }

  let bpm: number | null = null;
  if (options.bpm !== undefined && options.bpm !== null) {
    if (Number.isFinite(options.bpm) && options.bpm > 0) {
      bpm = options.bpm;
    } else {
      assumptions.push(
        `Tempo ${options.bpm} did not read as a positive number of beats ` +
          "per minute, so offsets stay in their stated units.",
      );
    }
  }

  let swing: number | null = null;
  if (options.swing !== undefined) {
    if (
      Number.isFinite(options.swing) &&
      options.swing >= 0 && options.swing <= 1
    ) {
      swing = options.swing;
    } else {
      assumptions.push(
        `Groove-wide swing ${options.swing} sits outside 0–1 and was set ` +
          "aside; swing reads only where a layer states it.",
      );
    }
  }

  return {
    beatsPerBar, timeSignatureText, meterSource, bpm,
    cycleBeats, cycleSource, stepsPerBeat,
    stepBeats: 1 / stepsPerBeat, swing, assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* Normalized layers and hits                                          */
/* ------------------------------------------------------------------ */

export type PocketPlacement = "ahead" | "on" | "behind" | "unknown";

export interface GrooveHit {
  /** Position among this layer's written hits, in written order. */
  hit: number;
  /** Written position in beats from the layer cycle's start. */
  beat: number;
  /** Step position where the hit sits on the step grid, else null. */
  step: number | null;
  /** Position inside the bar, by the groove meter. */
  positionInBar: number;
  placement: OnsetPlacement;
  durationBeats: number | null;
  /** Stated accent; null where none was stated either way. */
  accent: boolean | null;
  ghost: boolean;
  velocity: number | null;
  /** Stated offsets, layer and hit combined per unit. */
  offsetMs: number | null;
  offsetBeats: number | null;
  /**
   * Offset in beats where it can be read in one unit: stated
   * beats plus stated milliseconds converted at the stated
   * tempo. Null where neither unit was stated, or both were
   * stated with no tempo to join them.
   */
  effectiveOffsetBeats: number | null;
  /** Ahead / on / behind the written position, where readable. */
  pocket: PocketPlacement;
  /** Delay stated swing puts on this slot; null where underived. */
  swingDelayBeats: number | null;
  label: string | null;
  /** True where the hit was written past the groove cycle. */
  beyondCycle: boolean;
}

export interface GrooveLayer {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Name verbatim as written; "(unnamed)" where none was stated. */
  name: string;
  nameKey: string;
  role: string | null;
  section: string | null;
  /** Step pattern as written, grouping removed; null if none. */
  pattern: string | null;
  /** The layer's own written span in beats. */
  layerCycleBeats: number;
  /** Written hits in written order. */
  hits: GrooveHit[];
  /** Effective stated swing (layer's own, else groove-wide). */
  swing: number | null;
  swingSource: "layer" | "groove" | null;
  repeatCount: number;
}

export interface UnreadGrooveInput {
  index: number;
  /** The input as given, rendered for display. */
  given: string;
  reason: string;
}

interface Normalized {
  layers: GrooveLayer[];
  unread: UnreadGrooveInput[];
  assumptions: string[];
  truncated: boolean;
  requestedLayers: number;
  requestedHits: number;
}

function nameKeyOf(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function renderGiven(input: GrooveInput): string {
  if (typeof input === "string") return input;
  return input.name ?? input.label ?? "(empty object)";
}

interface RawHit {
  beat: number;
  durationBeats: number | null;
  accent: boolean | null;
  ghost: boolean;
  velocity: number | null;
  offsetMs: number | null;
  offsetBeats: number | null;
  label: string | null;
}

function parseHitToken(token: string): RawHit | null {
  const match = /^(\d+(?:\.\d+)?|\d+\/\d+)(X|g)?(?:@(\d+(?:\.\d+)?))?$/.exec(
    token.trim(),
  );
  if (!match) return null;
  const [, amount, mark, velocity] = match;
  let beat: number;
  if (amount.includes("/")) {
    const [numerator, denominator] = amount.split("/").map(Number);
    if (denominator === 0) return null;
    beat = numerator / denominator;
  } else {
    beat = Number(amount);
  }
  return {
    beat,
    durationBeats: null,
    accent: mark === "X" ? true : null,
    ghost: mark === "g",
    velocity: velocity === undefined ? null : Number(velocity),
    offsetMs: null,
    offsetBeats: null,
    label: null,
  };
}

function normalize(
  input: readonly GrooveInput[] | string,
  resolved: ResolvedOptions,
): Normalized {
  const given: readonly GrooveInput[] =
    typeof input === "string" ? parseGrooveText(input) : input;
  const requestedLayers = given.length;
  const truncated = requestedLayers > MAX_GROOVE_LAYERS;
  const read = truncated ? given.slice(0, MAX_GROOVE_LAYERS) : given;
  const layers: GrooveLayer[] = [];
  const unread: UnreadGrooveInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_GROOVE_LAYERS} layers was counted, not read; ` +
        "the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  let requestedHits = 0;
  let hitsRead = 0;
  let hitsCapped = 0;

  const velocityOf = (value: number | undefined): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0 && value <= 127) return value;
    noteUnusable("velocity (outside the stated 0–127 scale)");
    return null;
  };
  const offsetOf = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value)) return value;
    noteUnusable(field);
    return null;
  };

  read.forEach((entry, index) => {
    let object: GrooveLayerObject | null;
    if (typeof entry === "string") {
      object = parseGrooveChunk(entry);
      if (object === null) {
        unread.push({
          index, given: entry,
          reason: "an empty chunk states no layer",
        });
        return;
      }
    } else {
      object = entry;
    }
    const statedName = (object.name ?? object.label ?? "").trim();
    const hasPattern =
      object.pattern !== undefined && object.pattern.trim() !== "";
    const hasHits = object.hits !== undefined && object.hits.length > 0;
    if (statedName === "" && !hasPattern && !hasHits) {
      unread.push({
        index, given: renderGiven(entry),
        reason: "no name and no stated hits for this layer",
      });
      return;
    }
    const name = statedName === "" ? "(unnamed)" : statedName;

    let swing: number | null = null;
    let swingSource: GrooveLayer["swingSource"] = null;
    if (object.swing !== undefined) {
      if (
        Number.isFinite(object.swing) &&
        object.swing >= 0 && object.swing <= 1
      ) {
        swing = object.swing;
        swingSource = "layer";
      } else {
        noteUnusable("swing (outside 0–1)");
      }
    }
    if (swing === null && resolved.swing !== null) {
      swing = resolved.swing;
      swingSource = "groove";
    }
    const layerOffsetMs = offsetOf(object.offsetMs, "offsetMs");
    const layerOffsetBeats = offsetOf(object.offsetBeats, "offsetBeats");
    const layerVelocity = velocityOf(object.velocity);
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 && object.repeatCount <= 100_000
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }

    const rawHits: RawHit[] = [];
    let pattern: string | null = null;
    let patternSteps = 0;
    if (hasPattern) {
      pattern = (object.pattern ?? "").replace(/[\s|]+/g, "");
      let step = 0;
      for (const char of pattern) {
        if (char === ".") {
          step += 1;
          patternSteps = step;
        } else if (char === "-") {
          const last = rawHits[rawHits.length - 1];
          if (last && near(last.beat + (last.durationBeats ?? 0), step * resolved.stepBeats)) {
            last.durationBeats = (last.durationBeats ?? 0) + resolved.stepBeats;
          } else {
            noteUnusable("sustain step with no preceding hit to lengthen");
          }
          step += 1;
          patternSteps = step;
        } else if (char === "x" || char === "X" || char === "g") {
          rawHits.push({
            beat: step * resolved.stepBeats,
            durationBeats: resolved.stepBeats,
            accent: char === "X" ? true : null,
            ghost: char === "g",
            velocity: null,
            offsetMs: null,
            offsetBeats: null,
            label: null,
          });
          step += 1;
          patternSteps = step;
        } else {
          noteUnusable(`pattern character "${char}"`);
        }
      }
      if (patternSteps === 0) pattern = null;
    }

    for (const hitInput of object.hits ?? []) {
      let raw: RawHit | null = null;
      if (typeof hitInput === "number") {
        if (Number.isFinite(hitInput) && hitInput >= 0) {
          raw = {
            beat: hitInput, durationBeats: null, accent: null,
            ghost: false, velocity: null, offsetMs: null,
            offsetBeats: null, label: null,
          };
        }
      } else if (typeof hitInput === "string") {
        raw = parseHitToken(hitInput);
      } else {
        const beat =
          hitInput.beat !== undefined
            ? hitInput.beat
            : hitInput.step !== undefined
              ? hitInput.step * resolved.stepBeats
              : undefined;
        if (beat !== undefined && Number.isFinite(beat) && beat >= 0) {
          raw = {
            beat,
            durationBeats:
              hitInput.durationBeats !== undefined &&
              Number.isFinite(hitInput.durationBeats) &&
              hitInput.durationBeats > 0
                ? hitInput.durationBeats
                : null,
            accent: hitInput.accent ?? null,
            ghost: hitInput.ghost === true,
            velocity: velocityOf(hitInput.velocity),
            offsetMs: offsetOf(hitInput.offsetMs, "hit offsetMs"),
            offsetBeats: offsetOf(hitInput.offsetBeats, "hit offsetBeats"),
            label:
              hitInput.label !== undefined && hitInput.label.trim() !== ""
                ? hitInput.label.trim()
                : null,
          };
          if (
            hitInput.durationBeats !== undefined &&
            raw.durationBeats === null
          ) {
            noteUnusable("hit durationBeats");
          }
        }
      }
      if (raw === null) {
        noteUnusable("hit with no readable position");
        continue;
      }
      rawHits.push(raw);
    }

    requestedHits += rawHits.length;
    const layerCycleBeats =
      patternSteps > 0
        ? patternSteps * resolved.stepBeats
        : rawHits.length > 0
          ? Math.max(resolved.cycleBeats, ...rawHits.map((h) => h.beat + EPS))
          : resolved.cycleBeats;

    const hits: GrooveHit[] = [];
    for (const raw of rawHits) {
      if (hitsRead >= MAX_GROOVE_HITS) {
        hitsCapped += 1;
        continue;
      }
      hitsRead += 1;
      const beat = round6(raw.beat);
      const stepFloat = beat / resolved.stepBeats;
      const step = near(stepFloat, Math.round(stepFloat))
        ? Math.round(stepFloat)
        : null;
      let positionInBar =
        ((beat % resolved.beatsPerBar) + resolved.beatsPerBar) %
        resolved.beatsPerBar;
      if (near(positionInBar, resolved.beatsPerBar)) positionInBar = 0;
      const offsetMs =
        layerOffsetMs === null && raw.offsetMs === null
          ? null
          : round4((layerOffsetMs ?? 0) + (raw.offsetMs ?? 0));
      const offsetBeats =
        layerOffsetBeats === null && raw.offsetBeats === null
          ? null
          : round6((layerOffsetBeats ?? 0) + (raw.offsetBeats ?? 0));
      let effectiveOffsetBeats: number | null = null;
      if (offsetBeats !== null && offsetMs === null) {
        effectiveOffsetBeats = offsetBeats;
      } else if (offsetMs !== null && offsetBeats === null) {
        effectiveOffsetBeats =
          resolved.bpm === null
            ? null
            : round6((offsetMs / 1000) * (resolved.bpm / 60));
      } else if (offsetMs !== null && offsetBeats !== null) {
        effectiveOffsetBeats =
          resolved.bpm === null
            ? null
            : round6(
                offsetBeats + (offsetMs / 1000) * (resolved.bpm / 60),
              );
      }
      const pocket: PocketPlacement =
        effectiveOffsetBeats !== null
          ? effectiveOffsetBeats > EPS
            ? "behind"
            : effectiveOffsetBeats < -EPS
              ? "ahead"
              : "on"
          : offsetMs !== null && offsetBeats === null
            ? offsetMs > 0
              ? "behind"
              : offsetMs < 0
                ? "ahead"
                : "on"
            : offsetMs === null && offsetBeats === null
              ? "unknown"
              : "unknown";
      hits.push({
        hit: hits.length,
        beat,
        step,
        positionInBar: round6(positionInBar),
        placement: placementOf(positionInBar),
        durationBeats:
          raw.durationBeats === null ? null : round6(raw.durationBeats),
        accent: raw.accent,
        ghost: raw.ghost,
        velocity: raw.velocity ?? layerVelocity,
        offsetMs,
        offsetBeats,
        effectiveOffsetBeats,
        pocket,
        swingDelayBeats:
          swing === null
            ? null
            : swingDelayBeats(
                positionInBar - Math.floor(positionInBar + EPS),
                resolved.stepsPerBeat,
                swing,
              ),
        label: raw.label,
        beyondCycle: beat >= resolved.cycleBeats - EPS,
      });
    }

    layers.push({
      index,
      name,
      nameKey: nameKeyOf(name),
      role:
        object.role !== undefined && object.role.trim() !== ""
          ? object.role.trim()
          : null,
      section:
        object.section !== undefined && object.section.trim() !== ""
          ? object.section.trim()
          : null,
      pattern,
      layerCycleBeats: round6(layerCycleBeats),
      hits,
      swing,
      swingSource,
      repeatCount,
    });
  });

  if (hitsCapped > 0) {
    assumptions.push(
      `Written hits past the ${MAX_GROOVE_HITS}-hit cap were counted ` +
        `(${hitsCapped}) but not read.`,
    );
  }
  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as written and read as unstated.",
    );
  }
  if (unread.length > 0) {
    assumptions.push(
      `${unread.length} input${unread.length === 1 ? " is" : "s are"} ` +
        "listed unread with reasons, never dropped quietly.",
    );
  }
  return {
    layers, unread, assumptions, truncated, requestedLayers, requestedHits,
  };
}

/**
 * A layer's hit positions inside one groove cycle: written hits
 * repeated at the layer's own cycle length until the groove cycle
 * ends. Hits written past the groove cycle take no part here and
 * are counted in the layer reading instead.
 */
function expandedPositions(
  layer: GrooveLayer,
  cycleBeats: number,
): number[] {
  const positions: number[] = [];
  if (layer.layerCycleBeats <= EPS) return positions;
  for (const hit of layer.hits) {
    if (hit.beat >= cycleBeats - EPS) continue;
    for (
      let beat = hit.beat;
      beat < cycleBeats - EPS && positions.length < MAX_EXPANDED_HITS_LISTED * 4;
      beat += layer.layerCycleBeats
    ) {
      positions.push(round6(beat));
      if (layer.layerCycleBeats >= cycleBeats - EPS) break;
    }
  }
  return positions.sort((a, b) => a - b);
}

/* ------------------------------------------------------------------ */
/* Small statistics over stated values                                 */
/* ------------------------------------------------------------------ */

export interface ValueStats {
  stated: number;
  min: number | null;
  max: number | null;
  range: number | null;
  mean: number | null;
  median: number | null;
  /** Population standard deviation of the stated values. */
  spread: number | null;
}

function valueStats(values: readonly number[]): ValueStats {
  if (values.length === 0) {
    return {
      stated: 0, min: null, max: null, range: null,
      mean: null, median: null, spread: null,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const middle = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  return {
    stated: values.length,
    min: round4(sorted[0]),
    max: round4(sorted[sorted.length - 1]),
    range: round4(sorted[sorted.length - 1] - sorted[0]),
    mean: round4(mean),
    median: round4(median),
    spread: round4(
      Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length),
    ),
  };
}

export interface GapReading {
  /** Gaps between consecutive onsets, wrap gap last; beats. */
  gaps: number[];
  count: number;
  meanBeats: number | null;
  shortestBeats: number | null;
  longestBeats: number | null;
  distinctGaps: number;
  /**
   * True when every gap around the cycle is the same length;
   * null with fewer than two onsets, where evenness has nothing
   * to compare.
   */
  even: boolean | null;
  /** Population standard deviation of gap length, in beats. */
  spreadBeats: number | null;
  /** Spread divided by the mean: 0 is perfectly even spacing. */
  variationRatio: number | null;
}

/**
 * Spacing of onsets around a cycle of the given length, including
 * the wrap gap from the last onset back to the first. Duplicate
 * onsets read as zero gaps, as written.
 */
export function cycleGaps(
  positions: readonly number[],
  cycleBeats: number,
): GapReading {
  const sorted = [...positions].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    gaps.push(round6(sorted[i] - sorted[i - 1]));
  }
  if (sorted.length > 0 && cycleBeats > EPS) {
    gaps.push(round6(cycleBeats - sorted[sorted.length - 1] + sorted[0]));
  }
  const stats = valueStats(gaps);
  return {
    gaps,
    count: gaps.length,
    meanBeats: stats.mean,
    shortestBeats: stats.min,
    longestBeats: stats.max,
    distinctGaps: new Set(gaps.map(positionKey)).size,
    even:
      sorted.length < 2
        ? null
        : gaps.every((gap) => near(gap, gaps[0])),
    spreadBeats: stats.spread,
    variationRatio:
      stats.spread === null || stats.mean === null || stats.mean === 0
        ? null
        : round4(stats.spread / stats.mean),
  };
}

/* ------------------------------------------------------------------ */
/* Per-layer reading                                                   */
/* ------------------------------------------------------------------ */

export interface PlacementCounts {
  downbeat: number;
  onBeat: number;
  halfBeat: number;
  otherFraction: number;
  total: number;
  shares: {
    downbeat: number | null;
    onBeat: number | null;
    halfBeat: number | null;
    otherFraction: number | null;
  };
}

function placementCounts(
  placements: readonly OnsetPlacement[],
): PlacementCounts {
  const counts = { downbeat: 0, onBeat: 0, halfBeat: 0, otherFraction: 0 };
  for (const placement of placements) {
    if (placement === "downbeat") counts.downbeat += 1;
    else if (placement === "on-beat") counts.onBeat += 1;
    else if (placement === "half-beat") counts.halfBeat += 1;
    else counts.otherFraction += 1;
  }
  const total = placements.length;
  const share = (n: number): number | null =>
    total === 0 ? null : round2(n / total);
  return {
    ...counts,
    total,
    shares: {
      downbeat: share(counts.downbeat),
      onBeat: share(counts.onBeat),
      halfBeat: share(counts.halfBeat),
      otherFraction: share(counts.otherFraction),
    },
  };
}

export interface PocketReading {
  /** Hits stating an offset in either unit. */
  stated: number;
  ahead: number;
  on: number;
  behind: number;
  /** No offset stated, or both units stated with no tempo. */
  unknown: number;
  offsetMs: ValueStats;
  offsetBeats: ValueStats;
  effectiveOffsetBeats: ValueStats;
  /**
   * Mean effective offset in milliseconds at the stated tempo;
   * null without a tempo or without a readable effective offset.
   */
  meanEffectiveOffsetMs: number | null;
}

function buildPocket(
  hits: readonly GrooveHit[],
  bpm: number | null,
): PocketReading {
  const effective = hits
    .map((h) => h.effectiveOffsetBeats)
    .filter((v): v is number => v !== null);
  const effectiveStats = valueStats(effective);
  return {
    stated: hits.filter(
      (h) => h.offsetMs !== null || h.offsetBeats !== null,
    ).length,
    ahead: hits.filter((h) => h.pocket === "ahead").length,
    on: hits.filter((h) => h.pocket === "on").length,
    behind: hits.filter((h) => h.pocket === "behind").length,
    unknown: hits.filter((h) => h.pocket === "unknown").length,
    offsetMs: valueStats(
      hits.map((h) => h.offsetMs).filter((v): v is number => v !== null),
    ),
    offsetBeats: valueStats(
      hits.map((h) => h.offsetBeats).filter((v): v is number => v !== null),
    ),
    effectiveOffsetBeats: effectiveStats,
    meanEffectiveOffsetMs:
      bpm === null || effectiveStats.mean === null
        ? null
        : round4(effectiveStats.mean * (60 / bpm) * 1000),
  };
}

export interface VelocityReading {
  all: ValueStats;
  /** Stated velocities of accented / ghost / other hits, apart. */
  accented: ValueStats;
  ghost: ValueStats;
  other: ValueStats;
}

function buildVelocity(hits: readonly GrooveHit[]): VelocityReading {
  const pick = (keep: (hit: GrooveHit) => boolean): ValueStats =>
    valueStats(
      hits
        .filter(keep)
        .map((h) => h.velocity)
        .filter((v): v is number => v !== null),
    );
  return {
    all: pick(() => true),
    accented: pick((h) => h.accent === true),
    ghost: pick((h) => h.ghost),
    other: pick((h) => h.accent !== true && !h.ghost),
  };
}

export interface CyclePhase {
  layerCycleBeats: number;
  grooveCycleBeats: number;
  /** Layer cycle divided by groove cycle. */
  ratio: number;
  sameLength: boolean;
  /** Whole layer cycles inside one groove cycle, where exact. */
  layerCyclesPerGrooveCycle: number | null;
  /**
   * Beats after which the layer cycle and groove cycle start
   * together again (their least common multiple), where both
   * lengths share a common grid; null where they do not within
   * the stated precision.
   */
  realignBeats: number | null;
  layerRepeatsToRealign: number | null;
  grooveRepeatsToRealign: number | null;
  /** Where the layer cycle stands when the groove cycle restarts. */
  phaseAtGrooveRestartBeats: number;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const rest = x % y;
    x = y;
    y = rest;
  }
  return x;
}

function buildPhase(
  layerCycleBeats: number,
  grooveCycleBeats: number,
): CyclePhase {
  const ratio = grooveCycleBeats === 0
    ? 0
    : round4(layerCycleBeats / grooveCycleBeats);
  const perGroove = layerCycleBeats <= EPS
    ? null
    : grooveCycleBeats / layerCycleBeats;
  // Least common multiple on a millionth-of-a-beat grid, capped so
  // incommensurate lengths report null rather than a huge span.
  const layerUnits = Math.round(layerCycleBeats * 1_000_000);
  const grooveUnits = Math.round(grooveCycleBeats * 1_000_000);
  let realignBeats: number | null = null;
  let layerRepeats: number | null = null;
  let grooveRepeats: number | null = null;
  if (layerUnits > 0 && grooveUnits > 0) {
    const divisor = gcd(layerUnits, grooveUnits);
    const lcmUnits = (layerUnits / divisor) * grooveUnits;
    if (lcmUnits <= 1024 * 1_000_000) {
      realignBeats = round6(lcmUnits / 1_000_000);
      layerRepeats = lcmUnits / layerUnits;
      grooveRepeats = lcmUnits / grooveUnits;
    }
  }
  return {
    layerCycleBeats: round6(layerCycleBeats),
    grooveCycleBeats: round6(grooveCycleBeats),
    ratio,
    sameLength: near(layerCycleBeats, grooveCycleBeats),
    layerCyclesPerGrooveCycle:
      perGroove !== null && near(perGroove, Math.round(perGroove))
        ? Math.round(perGroove)
        : null,
    realignBeats,
    layerRepeatsToRealign: layerRepeats,
    grooveRepeatsToRealign: grooveRepeats,
    phaseAtGrooveRestartBeats: round6(
      layerCycleBeats <= EPS
        ? 0
        : grooveCycleBeats % layerCycleBeats,
    ),
  };
}

export interface LayerReading {
  /** Position among read layers. */
  layer: number;
  name: string;
  role: string | null;
  section: string | null;
  pattern: string | null;
  layerCycleBeats: number;
  hitCount: number;
  /** Distinct written onset positions. */
  distinctOnsets: number;
  /** Hits written at a position another hit of this layer holds. */
  duplicateOnsets: number;
  /** Written onset positions in order, duplicates kept. */
  onsets: number[];
  /** Hits per beat / per bar across the layer's own span. */
  hitsPerBeat: number | null;
  hitsPerBar: number | null;
  placements: PlacementCounts;
  /** Hits starting on the downbeat of the bar. */
  downbeatHits: number;
  /**
   * Hits at the backbeat positions (one and three beats into a
   * four-beat bar); null where the bar is not four beats.
   */
  backbeatHits: number | null;
  /** Every beat of the bar carries a hit of this layer. */
  hitsEveryBeat: boolean;
  /** Every hit starts off the beat; null with no hits. */
  allOffbeat: boolean | null;
  gaps: GapReading;
  accents: {
    statedAccents: number;
    statedPlain: number;
    unknown: number;
    ghostHits: number;
    accentedOnDownbeat: number;
    accentedOffbeat: number;
  };
  velocity: VelocityReading;
  pocket: PocketReading;
  swing: number | null;
  swingSource: "layer" | "groove" | null;
  /** Hits whose slot stated swing delays, and the mean delay. */
  swingDelayedHits: number;
  meanSwingDelayBeats: number | null;
  /** Sounding beats where durations are stated; complete or not. */
  durationStatedHits: number;
  soundingBeats: number | null;
  /** Offbeat hits still sounding when the next beat arrives. */
  offbeatSustainedAcrossBeat: number;
  /** Hits written past the groove cycle, counted apart. */
  beyondCycleHits: number;
  /** Hits this layer places inside one groove cycle, repeated. */
  expandedHitCount: number;
  expandedOnsets: number[];
  expandedTruncated: boolean;
  phase: CyclePhase;
  repeatCount: number;
  /** Occupancy over the groove cycle grid; null off-grid. */
  occupancy: string | null;
}

function expandedCount(layer: GrooveLayer, cycleBeats: number): number {
  if (layer.layerCycleBeats <= EPS) return 0;
  let count = 0;
  for (const hit of layer.hits) {
    if (hit.beat >= cycleBeats - EPS) continue;
    count +=
      Math.floor((cycleBeats - EPS - hit.beat) / layer.layerCycleBeats) + 1;
  }
  return count;
}

function layerOccupancy(
  layer: GrooveLayer,
  resolved: ResolvedOptions,
): string | null {
  const cellsFloat = resolved.cycleBeats / resolved.stepBeats;
  if (!near(cellsFloat, Math.round(cellsFloat))) return null;
  const cells = Math.round(cellsFloat);
  if (cells <= 0 || cells > MAX_GROOVE_GRID_CELLS) return null;
  const chars = new Array<string>(cells).fill(".");
  // Marks come from written hits repeated at the layer cycle, so
  // accent and ghost marks travel with their hits.
  for (const hit of layer.hits) {
    if (hit.beat >= resolved.cycleBeats - EPS) continue;
    for (
      let beat = hit.beat;
      beat < resolved.cycleBeats - EPS;
      beat += layer.layerCycleBeats
    ) {
      const cellFloat = beat / resolved.stepBeats;
      if (!near(cellFloat, Math.round(cellFloat))) return null;
      const cell = Math.round(cellFloat);
      const mark = hit.accent === true ? "X" : hit.ghost ? "g" : "x";
      const current = chars[cell];
      // Strongest stated mark wins the cell, in a stated order:
      // accent over ghost over plain. This is a drawing order.
      if (
        current === "." ||
        (current === "x" && mark !== "x") ||
        (current === "g" && mark === "X")
      ) {
        chars[cell] = mark;
      }
      if (layer.layerCycleBeats >= resolved.cycleBeats - EPS) break;
    }
  }
  return chars.join("");
}

function buildLayerReading(
  layer: GrooveLayer,
  layerIndex: number,
  resolved: ResolvedOptions,
): LayerReading {
  const hits = layer.hits;
  const onsets = hits.map((h) => h.beat).sort((a, b) => a - b);
  const distinct = new Set(onsets.map(positionKey));
  const expanded = expandedPositions(layer, resolved.cycleBeats);
  const expandedTotal = expandedCount(layer, resolved.cycleBeats);
  const beatPositions = new Set(
    hits
      .filter((h) => near(h.positionInBar, Math.round(h.positionInBar)))
      .map((h) => Math.round(h.positionInBar) % resolved.beatsPerBar),
  );
  const swingDelays = hits
    .map((h) => h.swingDelayBeats)
    .filter((v): v is number => v !== null && v > EPS);
  const durationStated = hits.filter((h) => h.durationBeats !== null);
  return {
    layer: layerIndex,
    name: layer.name,
    role: layer.role,
    section: layer.section,
    pattern: layer.pattern,
    layerCycleBeats: layer.layerCycleBeats,
    hitCount: hits.length,
    distinctOnsets: distinct.size,
    duplicateOnsets: hits.length - distinct.size,
    onsets,
    hitsPerBeat:
      layer.layerCycleBeats <= EPS
        ? null
        : round4(hits.length / layer.layerCycleBeats),
    hitsPerBar:
      layer.layerCycleBeats <= EPS
        ? null
        : round4(hits.length / (layer.layerCycleBeats / resolved.beatsPerBar)),
    placements: placementCounts(hits.map((h) => h.placement)),
    downbeatHits: hits.filter((h) => h.placement === "downbeat").length,
    backbeatHits:
      resolved.beatsPerBar === 4
        ? hits.filter(
            (h) => near(h.positionInBar, 1) || near(h.positionInBar, 3),
          ).length
        : null,
    hitsEveryBeat:
      hits.length > 0 && beatPositions.size >= resolved.beatsPerBar,
    allOffbeat:
      hits.length === 0
        ? null
        : hits.every(
            (h) =>
              h.placement === "half-beat" ||
              h.placement === "other-fraction",
          ),
    gaps: cycleGaps(onsets, layer.layerCycleBeats),
    accents: {
      statedAccents: hits.filter((h) => h.accent === true).length,
      statedPlain: hits.filter((h) => h.accent === false).length,
      unknown: hits.filter((h) => h.accent === null).length,
      ghostHits: hits.filter((h) => h.ghost).length,
      accentedOnDownbeat: hits.filter(
        (h) => h.accent === true && h.placement === "downbeat",
      ).length,
      accentedOffbeat: hits.filter(
        (h) =>
          h.accent === true &&
          (h.placement === "half-beat" || h.placement === "other-fraction"),
      ).length,
    },
    velocity: buildVelocity(hits),
    pocket: buildPocket(hits, resolved.bpm),
    swing: layer.swing,
    swingSource: layer.swingSource,
    swingDelayedHits: swingDelays.length,
    meanSwingDelayBeats:
      swingDelays.length === 0
        ? null
        : round6(swingDelays.reduce((s, v) => s + v, 0) / swingDelays.length),
    durationStatedHits: durationStated.length,
    soundingBeats:
      hits.length > 0 && durationStated.length === hits.length
        ? round4(
            durationStated.reduce((s, h) => s + (h.durationBeats ?? 0), 0),
          )
        : null,
    offbeatSustainedAcrossBeat: hits.filter((h) => {
      if (h.placement !== "half-beat" && h.placement !== "other-fraction") {
        return false;
      }
      if (h.durationBeats === null) return false;
      const nextBeat = Math.floor(h.beat + EPS) + 1;
      return nextBeat < h.beat + h.durationBeats - EPS;
    }).length,
    beyondCycleHits: hits.filter((h) => h.beyondCycle).length,
    expandedHitCount: expandedTotal,
    expandedOnsets: expanded.slice(0, MAX_EXPANDED_HITS_LISTED),
    expandedTruncated: expandedTotal > MAX_EXPANDED_HITS_LISTED,
    phase: buildPhase(layer.layerCycleBeats, resolved.cycleBeats),
    repeatCount: layer.repeatCount,
    occupancy: layerOccupancy(layer, resolved),
  };
}

/* ------------------------------------------------------------------ */
/* Composite: all layers in one cycle                                  */
/* ------------------------------------------------------------------ */

export interface CompositePosition {
  beat: number;
  positionInBar: number;
  placement: OnsetPlacement;
  /** Layers placing a hit here, by read-layer position. */
  layers: number[];
  layerNames: string[];
  /** Hits placed here across layers, duplicates included. */
  hitCount: number;
}

export interface CompositeReading {
  /** Hits placed inside one groove cycle, all layers repeated. */
  expandedHitCount: number;
  distinctOnsets: number;
  positions: CompositePosition[];
  positionsTruncated: boolean;
  /** Onset positions by how many layers share them. */
  stackDistribution: { layers: number; positions: number }[];
  /** Largest number of layers sharing one onset position. */
  deepestStack: number;
  deepestPositions: number[];
  /** Positions where exactly one layer plays. */
  soloPositions: number;
  /** Positions where at least two layers play together. */
  sharedPositions: number;
  placements: PlacementCounts;
  /** Layers placing a hit on the cycle's first downbeat. */
  downbeatLayers: string[];
  downbeatHitCount: number;
  /**
   * Hits at the backbeat positions (one and three beats into a
   * four-beat bar), across layers; null in other meters.
   */
  backbeatHitCount: number | null;
  backbeatLayers: string[];
  gaps: GapReading;
  /** Step-grid cells in the cycle and how many carry a hit. */
  gridCells: number | null;
  occupiedCells: number | null;
  emptyCells: number | null;
  /**
   * One character per step cell: "." empty, a digit for that
   * many layers together, "+" past nine. Null where the cycle
   * or an onset falls off the step grid.
   */
  occupancy: string | null;
  occupancyNote: string | null;
}

function buildComposite(
  layers: readonly GrooveLayer[],
  layerReadings: readonly LayerReading[],
  resolved: ResolvedOptions,
): CompositeReading {
  const byPosition = new Map<
    string,
    { beat: number; layers: Set<number>; hitCount: number }
  >();
  let expandedHitCount = 0;
  layers.forEach((layer, layerIndex) => {
    expandedHitCount += layerReadings[layerIndex].expandedHitCount;
    for (const beat of expandedPositions(layer, resolved.cycleBeats)) {
      const key = positionKey(beat);
      const entry = byPosition.get(key);
      if (entry) {
        entry.layers.add(layerIndex);
        entry.hitCount += 1;
      } else {
        byPosition.set(key, {
          beat, layers: new Set([layerIndex]), hitCount: 1,
        });
      }
    }
  });
  const sorted = [...byPosition.values()].sort((a, b) => a.beat - b.beat);
  const positions: CompositePosition[] = sorted.map((entry) => {
    let positionInBar =
      ((entry.beat % resolved.beatsPerBar) + resolved.beatsPerBar) %
      resolved.beatsPerBar;
    if (near(positionInBar, resolved.beatsPerBar)) positionInBar = 0;
    const layerList = [...entry.layers].sort((a, b) => a - b);
    return {
      beat: entry.beat,
      positionInBar: round6(positionInBar),
      placement: placementOf(positionInBar),
      layers: layerList,
      layerNames: layerList.map((i) => layers[i].name),
      hitCount: entry.hitCount,
    };
  });

  const stackCounts = new Map<number, number>();
  for (const position of positions) {
    const depth = position.layers.length;
    stackCounts.set(depth, (stackCounts.get(depth) ?? 0) + 1);
  }
  const deepestStack =
    positions.length === 0
      ? 0
      : Math.max(...positions.map((p) => p.layers.length));

  const cellsFloat = resolved.cycleBeats / resolved.stepBeats;
  let gridCells: number | null = null;
  let occupiedCells: number | null = null;
  let emptyCells: number | null = null;
  let occupancy: string | null = null;
  let occupancyNote: string | null = null;
  if (!near(cellsFloat, Math.round(cellsFloat))) {
    occupancyNote =
      `The ${round4(resolved.cycleBeats)}-beat cycle does not divide into ` +
      `${resolved.stepBeats}-beat steps, so no occupancy string is drawn.`;
  } else if (Math.round(cellsFloat) > MAX_GROOVE_GRID_CELLS) {
    occupancyNote =
      `The cycle would need ${Math.round(cellsFloat)} step cells, past the ` +
      `${MAX_GROOVE_GRID_CELLS}-cell drawing cap, so no occupancy string ` +
      "is drawn.";
  } else {
    gridCells = Math.round(cellsFloat);
    const offGrid = positions.filter((position) => {
      const cell = position.beat / resolved.stepBeats;
      return !near(cell, Math.round(cell));
    }).length;
    if (offGrid > 0) {
      occupancyNote =
        `${offGrid} onset ${offGrid === 1 ? "position falls" : "positions fall"} ` +
        `off the ${resolved.stepBeats}-beat step grid, so no occupancy ` +
        "string is drawn; onsets are reported where they were written.";
    } else {
      const chars = new Array<string>(gridCells).fill(".");
      for (const position of positions) {
        const cell = Math.round(position.beat / resolved.stepBeats);
        const depth = position.layers.length;
        chars[cell] = depth > 9 ? "+" : String(depth);
      }
      occupancy = chars.join("");
      occupiedCells = positions.length;
      emptyCells = gridCells - occupiedCells;
    }
  }

  const downbeat = positions.filter((p) => near(p.beat, 0));
  const backbeat =
    resolved.beatsPerBar === 4
      ? positions.filter(
          (p) => near(p.positionInBar, 1) || near(p.positionInBar, 3),
        )
      : null;
  return {
    expandedHitCount,
    distinctOnsets: positions.length,
    positions: positions.slice(0, MAX_COMPOSITE_POSITIONS_LISTED),
    positionsTruncated: positions.length > MAX_COMPOSITE_POSITIONS_LISTED,
    stackDistribution: [...stackCounts.entries()]
      .map(([layersAtPosition, count]) => ({
        layers: layersAtPosition, positions: count,
      }))
      .sort((a, b) => a.layers - b.layers),
    deepestStack,
    deepestPositions: positions
      .filter((p) => p.layers.length === deepestStack && deepestStack > 0)
      .map((p) => p.beat),
    soloPositions: positions.filter((p) => p.layers.length === 1).length,
    sharedPositions: positions.filter((p) => p.layers.length >= 2).length,
    placements: placementCounts(positions.map((p) => p.placement)),
    downbeatLayers: downbeat.flatMap((p) => p.layerNames),
    downbeatHitCount: downbeat.reduce((s, p) => s + p.hitCount, 0),
    backbeatHitCount:
      backbeat === null
        ? null
        : backbeat.reduce((s, p) => s + p.hitCount, 0),
    backbeatLayers:
      backbeat === null
        ? []
        : [...new Set(backbeat.flatMap((p) => p.layerNames))],
    gaps: cycleGaps(
      positions.map((p) => p.beat),
      resolved.cycleBeats,
    ),
    gridCells,
    occupiedCells,
    emptyCells,
    occupancy,
    occupancyNote,
  };
}

/* ------------------------------------------------------------------ */
/* Layer pairs: coincidence, interlock, rotation, answering            */
/* ------------------------------------------------------------------ */

export interface LayerPair {
  a: number;
  b: number;
  aName: string;
  bName: string;
  /** Distinct in-cycle onset positions each layer holds. */
  aOnsets: number;
  bOnsets: number;
  /** Positions both layers hold. */
  sharedOnsets: number;
  sharedPositions: number[];
  onlyA: number;
  onlyB: number;
  unionOnsets: number;
  /** Shared divided by union; null where neither layer plays. */
  sharedShareOfUnion: number | null;
  /** True where both play and share no onset position. */
  fullyInterleaved: boolean;
  /** True where every onset of one layer is held by the other. */
  aInsideB: boolean;
  bInsideA: boolean;
  identicalOnsets: boolean;
  /**
   * Steps the second layer's step pattern is rotated from the
   * first, where both patterns share a length and the onset sets
   * match under rotation; smallest such rotation, else null.
   */
  rotationSteps: number | null;
  /**
   * Mean / largest circular distance in beats from each onset of
   * one layer to the nearest onset of the other; null where
   * either layer places no onset in the cycle.
   */
  meanNearestBeats: { aToB: number | null; bToA: number | null };
  farthestNearestBeats: { aToB: number | null; bToA: number | null };
  /**
   * Answering, operationally: in the merged in-cycle onset
   * order, transitions between onsets held by only one of the
   * pair, and how many of those switch layers. Shared onsets
   * break the alternation and are counted apart.
   */
  answering: {
    transitions: number;
    switches: number;
    switchShare: number | null;
    longestAlternatingRun: number;
    sharedBreaks: number;
  };
}

function nearestDistances(
  from: readonly number[],
  to: readonly number[],
  cycleBeats: number,
): { mean: number | null; farthest: number | null } {
  if (from.length === 0 || to.length === 0) {
    return { mean: null, farthest: null };
  }
  const sorted = [...to].sort((a, b) => a - b);
  let total = 0;
  let farthest = 0;
  for (const beat of from) {
    // Binary search for the first target at or after beat.
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (sorted[middle] < beat - EPS) low = middle + 1;
      else high = middle;
    }
    const after = sorted[low % sorted.length];
    const before = sorted[(low - 1 + sorted.length) % sorted.length];
    const forward =
      ((after - beat) % cycleBeats + cycleBeats) % cycleBeats;
    const backward =
      ((beat - before) % cycleBeats + cycleBeats) % cycleBeats;
    const nearest = Math.min(forward, backward);
    total += nearest;
    if (nearest > farthest) farthest = nearest;
  }
  return {
    mean: round4(total / from.length),
    farthest: round4(farthest),
  };
}

function rotationStepsOf(
  a: GrooveLayer,
  b: GrooveLayer,
): number | null {
  if (a.pattern === null || b.pattern === null) return null;
  if (a.pattern.length !== b.pattern.length) return null;
  const steps = a.pattern.length;
  const aSteps = new Set(
    a.hits.map((h) => h.step).filter((s): s is number => s !== null),
  );
  const bSteps = new Set(
    b.hits.map((h) => h.step).filter((s): s is number => s !== null),
  );
  if (aSteps.size !== bSteps.size) return null;
  for (let rotation = 0; rotation < steps; rotation += 1) {
    let matches = true;
    for (const step of aSteps) {
      if (!bSteps.has((step + rotation) % steps)) {
        matches = false;
        break;
      }
    }
    if (matches) return rotation;
  }
  return null;
}

function buildPairs(
  layers: readonly GrooveLayer[],
  resolved: ResolvedOptions,
): { pairs: LayerPair[]; pairCount: number; truncated: boolean } {
  const expandedSets = layers.map((layer) => {
    const positions = expandedPositions(layer, resolved.cycleBeats);
    return {
      positions: [...new Set(positions.map(positionKey))].map(Number),
      keys: new Set(positions.map(positionKey)),
    };
  });
  const pairs: LayerPair[] = [];
  let pairCount = 0;
  for (let i = 0; i < layers.length; i += 1) {
    for (let j = i + 1; j < layers.length; j += 1) {
      pairCount += 1;
      if (pairs.length >= MAX_GROOVE_PAIRS_LISTED) continue;
      const a = expandedSets[i];
      const b = expandedSets[j];
      const shared = a.positions
        .filter((beat) => b.keys.has(positionKey(beat)))
        .sort((x, y) => x - y);
      const onlyA = a.positions.length - shared.length;
      const onlyB = b.positions.length - shared.length;
      const union = a.positions.length + onlyB;

      // Answering over merged distinct positions.
      const merged = [...new Set([...a.positions, ...b.positions])]
        .sort((x, y) => x - y)
        .map((beat) => {
          const inA = a.keys.has(positionKey(beat));
          const inB = b.keys.has(positionKey(beat));
          return inA && inB ? "both" : inA ? "a" : "b";
        });
      let transitions = 0;
      let switches = 0;
      let sharedBreaks = 0;
      let run = 0;
      let longestRun = 0;
      let previous: string | null = null;
      for (const holder of merged) {
        if (holder === "both") {
          sharedBreaks += 1;
          previous = null;
          run = 0;
          continue;
        }
        if (previous !== null) {
          transitions += 1;
          if (holder !== previous) {
            switches += 1;
            run += 1;
          } else {
            run = 1;
          }
        } else {
          run = 1;
        }
        if (run > longestRun) longestRun = run;
        previous = holder;
      }

      const aToB = nearestDistances(
        a.positions, b.positions, resolved.cycleBeats,
      );
      const bToA = nearestDistances(
        b.positions, a.positions, resolved.cycleBeats,
      );
      pairs.push({
        a: i,
        b: j,
        aName: layers[i].name,
        bName: layers[j].name,
        aOnsets: a.positions.length,
        bOnsets: b.positions.length,
        sharedOnsets: shared.length,
        sharedPositions: shared,
        onlyA,
        onlyB,
        unionOnsets: union,
        sharedShareOfUnion:
          union === 0 ? null : round4(shared.length / union),
        fullyInterleaved:
          a.positions.length > 0 && b.positions.length > 0 &&
          shared.length === 0,
        aInsideB: a.positions.length > 0 && onlyA === 0,
        bInsideA: b.positions.length > 0 && onlyB === 0,
        identicalOnsets:
          a.positions.length > 0 && onlyA === 0 && onlyB === 0,
        rotationSteps: rotationStepsOf(layers[i], layers[j]),
        meanNearestBeats: { aToB: aToB.mean, bToA: bToA.mean },
        farthestNearestBeats: {
          aToB: aToB.farthest, bToA: bToA.farthest,
        },
        answering: {
          transitions,
          switches,
          switchShare:
            transitions === 0 ? null : round4(switches / transitions),
          longestAlternatingRun: longestRun,
          sharedBreaks,
        },
      });
    }
  }
  return {
    pairs,
    pairCount,
    truncated: pairCount > MAX_GROOVE_PAIRS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Groups by name, section, and role                                   */
/* ------------------------------------------------------------------ */

export interface GrooveGroup {
  /** Group key: name key, section, or role as written. */
  key: string;
  /** First written form in the group, for display. */
  label: string;
  count: number;
  /** Read-layer positions in the group. */
  layers: number[];
  hitCount: number;
  expandedHitCount: number;
}

function buildGroups(
  layers: readonly GrooveLayer[],
  layerReadings: readonly LayerReading[],
  pick: (layer: GrooveLayer) => string | null,
): { groups: GrooveGroup[]; groupCount: number; truncated: boolean } {
  const map = new Map<string, GrooveGroup>();
  layers.forEach((layer, i) => {
    const label = pick(layer);
    if (label === null) return;
    const key = nameKeyOf(label);
    const group = map.get(key);
    if (group) {
      group.count += 1;
      group.layers.push(i);
      group.hitCount += layerReadings[i].hitCount;
      group.expandedHitCount += layerReadings[i].expandedHitCount;
    } else {
      map.set(key, {
        key,
        label,
        count: 1,
        layers: [i],
        hitCount: layerReadings[i].hitCount,
        expandedHitCount: layerReadings[i].expandedHitCount,
      });
    }
  });
  // First-appearance order: a reading order, stated here, not a
  // ranking of names, sections, or roles.
  const groups = [...map.values()];
  return {
    groups: groups.slice(0, MAX_GROOVE_PAIRS_LISTED),
    groupCount: groups.length,
    truncated: groups.length > MAX_GROOVE_PAIRS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedGrooveShape {
  id: string;
  name: string;
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named shapes this module can recognize, each by an exact
 * definition over the stated layers. A match names a shape the
 * stated groove has; traditions draw these boundaries
 * differently, and every match is listed.
 */
export const NAMED_GROOVE_SHAPES: readonly NamedGrooveShape[] = [
  { id: "single-layer", name: "single layer",
    description: "one layer is stated" },
  { id: "layered", name: "layered",
    description: "at least two layers are stated" },
  { id: "empty-layer", name: "empty layer",
    description: "a stated layer places no hits" },
  { id: "silent-cycle", name: "silent cycle",
    description: "layers are stated and none places a hit in the cycle" },
  { id: "unison-downbeat", name: "unison downbeat",
    description: "at least two layers place a hit on the cycle's first downbeat" },
  { id: "no-downbeat-hit", name: "no downbeat hit",
    description: "hits are placed in the cycle and none on its first downbeat" },
  { id: "backbeat-stated", name: "backbeat stated",
    description: "in a four-beat bar, some layer places hits at both backbeat positions" },
  { id: "four-on-the-floor-layer", name: "four-on-the-floor layer",
    description: "in a four-beat bar, some layer places a hit on every beat of the bar" },
  { id: "offbeat-layer", name: "offbeat layer",
    description: "some layer's hits all start off the beat" },
  { id: "fully-interleaved-pair", name: "fully interleaved pair",
    description: "two layers both play in the cycle and share no onset position" },
  { id: "identical-onset-pair", name: "identical onset pair",
    description: "two layers hold exactly the same in-cycle onset positions" },
  { id: "nested-layer-pair", name: "nested layer pair",
    description: "every onset of one layer is held by another that also plays elsewhere" },
  { id: "rotation-pair", name: "rotation pair",
    description: "one layer's step pattern is another's rotated by a nonzero step count" },
  { id: "answering-pair", name: "answering pair",
    description: "a pair's unshared onsets switch layers at every one of at least three transitions" },
  { id: "ghosted-layer", name: "ghosted layer",
    description: "some layer states ghost hits" },
  { id: "accented-layer", name: "accented layer",
    description: "some layer states accented hits" },
  { id: "swung-layer", name: "swung layer",
    description: "some layer states swing above zero" },
  { id: "laid-back-layer", name: "laid-back layer",
    description: "some layer's stated offsets read behind the written position on mean" },
  { id: "ahead-layer", name: "ahead layer",
    description: "some layer's stated offsets read ahead of the written position on mean" },
  { id: "split-pocket", name: "split pocket",
    description: "one layer reads ahead on mean while another reads behind" },
  { id: "turning-cycle-layer", name: "turning cycle layer",
    description: "some layer's own cycle length differs from the groove cycle" },
  { id: "even-spacing-layer", name: "even spacing layer",
    description: "some layer's gaps around its own cycle are all the same length" },
  { id: "full-grid", name: "full grid",
    description: "every step cell of the cycle carries a hit" },
  { id: "half-empty-grid", name: "half-empty grid",
    description: "at least half the step cells of the cycle carry no hit" },
];

function buildShapes(
  layerReadings: readonly LayerReading[],
  composite: CompositeReading,
  pairs: readonly LayerPair[],
  beatsPerBar: number,
): NamedGrooveShape[] {
  const matches = new Set<string>();
  if (layerReadings.length === 1) matches.add("single-layer");
  if (layerReadings.length >= 2) matches.add("layered");
  if (layerReadings.some((l) => l.hitCount === 0)) {
    matches.add("empty-layer");
  }
  if (
    layerReadings.length > 0 && composite.expandedHitCount === 0
  ) {
    matches.add("silent-cycle");
  }
  if (composite.downbeatLayers.length >= 2) matches.add("unison-downbeat");
  if (
    composite.expandedHitCount > 0 && composite.downbeatHitCount === 0
  ) {
    matches.add("no-downbeat-hit");
  }
  if (
    beatsPerBar === 4 &&
    layerReadings.some((l) => (l.backbeatHits ?? 0) >= 2)
  ) {
    matches.add("backbeat-stated");
  }
  if (
    beatsPerBar === 4 &&
    layerReadings.some((l) => l.hitsEveryBeat)
  ) {
    matches.add("four-on-the-floor-layer");
  }
  if (layerReadings.some((l) => l.allOffbeat === true)) {
    matches.add("offbeat-layer");
  }
  if (pairs.some((p) => p.fullyInterleaved)) {
    matches.add("fully-interleaved-pair");
  }
  if (pairs.some((p) => p.identicalOnsets)) {
    matches.add("identical-onset-pair");
  }
  if (
    pairs.some(
      (p) =>
        (p.aInsideB && p.onlyB > 0) || (p.bInsideA && p.onlyA > 0),
    )
  ) {
    matches.add("nested-layer-pair");
  }
  if (
    pairs.some(
      (p) => p.rotationSteps !== null && p.rotationSteps > 0,
    )
  ) {
    matches.add("rotation-pair");
  }
  if (
    pairs.some(
      (p) =>
        p.answering.transitions >= 3 &&
        p.answering.switches === p.answering.transitions,
    )
  ) {
    matches.add("answering-pair");
  }
  if (layerReadings.some((l) => l.accents.ghostHits > 0)) {
    matches.add("ghosted-layer");
  }
  if (layerReadings.some((l) => l.accents.statedAccents > 0)) {
    matches.add("accented-layer");
  }
  if (layerReadings.some((l) => (l.swing ?? 0) > 0)) {
    matches.add("swung-layer");
  }
  const meanOffset = (l: LayerReading): number | null =>
    l.pocket.effectiveOffsetBeats.mean ??
    (l.pocket.offsetMs.mean !== null && l.pocket.offsetBeats.stated === 0
      ? l.pocket.offsetMs.mean
      : null);
  const ahead = layerReadings.some((l) => {
    const mean = meanOffset(l);
    return mean !== null && mean < -EPS;
  });
  const behind = layerReadings.some((l) => {
    const mean = meanOffset(l);
    return mean !== null && mean > EPS;
  });
  if (behind) matches.add("laid-back-layer");
  if (ahead) matches.add("ahead-layer");
  if (ahead && behind) matches.add("split-pocket");
  if (layerReadings.some((l) => !l.phase.sameLength)) {
    matches.add("turning-cycle-layer");
  }
  if (layerReadings.some((l) => l.gaps.even === true)) {
    matches.add("even-spacing-layer");
  }
  if (
    composite.gridCells !== null && composite.gridCells > 0 &&
    composite.emptyCells === 0
  ) {
    matches.add("full-grid");
  }
  if (
    composite.gridCells !== null && composite.gridCells > 0 &&
    composite.emptyCells !== null &&
    composite.emptyCells * 2 >= composite.gridCells &&
    composite.expandedHitCount > 0
  ) {
    matches.add("half-empty-grid");
  }
  return NAMED_GROOVE_SHAPES.filter((shape) => matches.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface GrooveReading {
  /** Layers the caller supplied, before any cap. */
  requestedLayers: number;
  /** Written hits across read layers, before the hit cap. */
  requestedHits: number;
  truncated: boolean;
  layers: GrooveLayer[];
  unread: UnreadGrooveInput[];
  layerCount: number;
  /** Written hits across read layers. */
  hitCount: number;
  /** Hits as played when stated cycle repeats are expanded. */
  expandedPlayHitCount: number;
  distinctNames: number;
  beatsPerBar: number;
  timeSignatureText: string | null;
  meterSource: GrooveMeterSource;
  bpm: number | null;
  cycleBeats: number;
  cycleSource: "stated-cycle-beats" | "stated-bars-per-cycle" | "default";
  stepsPerBeat: number;
  stepBeats: number;
  /** Seconds in one cycle at the stated tempo; null without one. */
  cycleSeconds: number | null;
  layerReadings: LayerReading[];
  composite: CompositeReading;
  pairs: LayerPair[];
  pairCount: number;
  pairsTruncated: boolean;
  byName: { groups: GrooveGroup[]; groupCount: number; truncated: boolean };
  bySection: { groups: GrooveGroup[]; groupCount: number; truncated: boolean };
  byRole: { groups: GrooveGroup[]; groupCount: number; truncated: boolean };
  /** Pocket across every written hit, layers together. */
  pocket: PocketReading;
  velocity: VelocityReading;
  /** Named shapes matched exactly, all of them. */
  namedShapes: NamedGrooveShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeGroove(
  input: readonly GrooveInput[] | string,
  options: GrooveOptions = {},
): GrooveReading {
  const resolved = resolveOptions(options);
  const { layers, unread, assumptions, truncated, requestedLayers, requestedHits } =
    normalize(input, resolved);
  const allAssumptions = [...resolved.assumptions, ...assumptions];

  const layerReadings = layers.map((layer, i) =>
    buildLayerReading(layer, i, resolved),
  );
  const composite = buildComposite(layers, layerReadings, resolved);
  const { pairs, pairCount, truncated: pairsTruncated } = buildPairs(
    layers, resolved,
  );

  for (const reading of layerReadings) {
    if (!reading.phase.sameLength) {
      allAssumptions.push(
        `Layer "${reading.name}" writes a ${reading.layerCycleBeats}-beat ` +
          `span against the ${resolved.cycleBeats}-beat groove cycle; its ` +
          "hits repeat across the cycle for the composite reading" +
          (reading.phase.realignBeats !== null
            ? ` and the two cycles start together again every ` +
              `${reading.phase.realignBeats} beats.`
            : "."),
      );
    }
    if (reading.beyondCycleHits > 0) {
      allAssumptions.push(
        `Layer "${reading.name}" writes ${reading.beyondCycleHits} ` +
          `${reading.beyondCycleHits === 1 ? "hit" : "hits"} past the ` +
          "groove cycle; those are counted in its layer reading and take " +
          "no part in the composite.",
      );
    }
    if (reading.expandedTruncated) {
      allAssumptions.push(
        `Layer "${reading.name}" places ${reading.expandedHitCount} hits ` +
          `in the cycle; the first ${MAX_EXPANDED_HITS_LISTED} positions ` +
          "are listed and the count stays exact.",
      );
    }
  }
  if (pairsTruncated) {
    allAssumptions.push(
      `${pairCount} layer pairs were counted; the first ` +
        `${MAX_GROOVE_PAIRS_LISTED} are listed.`,
    );
  }
  if (resolved.bpm === null && layers.some((l) =>
    l.hits.some((h) => h.offsetMs !== null),
  )) {
    allAssumptions.push(
      "No tempo was stated, so millisecond offsets stay in milliseconds " +
        "and are not converted into beats.",
    );
  }
  if (
    layers.some(
      (l) => l.swing !== null && resolved.stepsPerBeat !== 2 &&
        resolved.stepsPerBeat !== 4,
    )
  ) {
    allAssumptions.push(
      `Swing is stated at ${resolved.stepsPerBeat} steps per beat; the ` +
        "amount is reported and no slot delay is derived at that step length.",
    );
  }

  const allHits = layers.flatMap((l) => l.hits);
  const namedShapes = buildShapes(
    layerReadings, composite, pairs, resolved.beatsPerBar,
  );
  const label =
    layers.length === 0
      ? "No groove layers to read; unread input is counted as given."
      : `${layers.length} ${layers.length === 1 ? "layer" : "layers"} ` +
        `placing ${composite.expandedHitCount} ` +
        `${composite.expandedHitCount === 1 ? "hit" : "hits"} at ` +
        `${composite.distinctOnsets} onset ` +
        `${composite.distinctOnsets === 1 ? "position" : "positions"} in a ` +
        `${resolved.cycleBeats}-beat cycle` +
        (namedShapes.length > 0
          ? `; the groove matches ${namedShapes.map((s) => s.name).join(", ")}`
          : "") +
        "; the groove is described, not graded.";

  return {
    requestedLayers,
    requestedHits,
    truncated,
    layers,
    unread,
    layerCount: layers.length,
    hitCount: allHits.length,
    expandedPlayHitCount: layerReadings.reduce(
      (sum, reading) => sum + reading.expandedHitCount * reading.repeatCount,
      0,
    ),
    distinctNames: new Set(layers.map((l) => l.nameKey)).size,
    beatsPerBar: resolved.beatsPerBar,
    timeSignatureText: resolved.timeSignatureText,
    meterSource: resolved.meterSource,
    bpm: resolved.bpm,
    cycleBeats: resolved.cycleBeats,
    cycleSource: resolved.cycleSource,
    stepsPerBeat: resolved.stepsPerBeat,
    stepBeats: resolved.stepBeats,
    cycleSeconds:
      resolved.bpm === null
        ? null
        : round4(resolved.cycleBeats * (60 / resolved.bpm)),
    layerReadings,
    composite,
    pairs,
    pairCount,
    pairsTruncated,
    byName: buildGroups(layers, layerReadings, (l) => l.name),
    bySection: buildGroups(layers, layerReadings, (l) => l.section),
    byRole: buildGroups(layers, layerReadings, (l) => l.role),
    pocket: buildPocket(allHits, resolved.bpm),
    velocity: buildVelocity(allHits),
    namedShapes,
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeGroove. */
export const describeGrooveDepth = describeGroove;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedGroove {
  layers: GrooveLayerObject[];
  unread: UnreadGrooveInput[];
  /** What was done, in plain words. */
  description: string;
}

function toObject(layer: GrooveLayer): GrooveLayerObject {
  const object: GrooveLayerObject = {};
  if (layer.name !== "(unnamed)") object.name = layer.name;
  if (layer.role !== null) object.role = layer.role;
  if (layer.section !== null) object.section = layer.section;
  if (layer.pattern !== null) object.pattern = layer.pattern;
  else if (layer.hits.length > 0) {
    object.hits = layer.hits.map((hit) => {
      const hitObject: GrooveHitObject = { beat: hit.beat };
      if (hit.durationBeats !== null) {
        hitObject.durationBeats = hit.durationBeats;
      }
      if (hit.accent !== null) hitObject.accent = hit.accent;
      if (hit.ghost) hitObject.ghost = true;
      if (hit.velocity !== null) hitObject.velocity = hit.velocity;
      if (hit.offsetMs !== null) hitObject.offsetMs = hit.offsetMs;
      if (hit.offsetBeats !== null) hitObject.offsetBeats = hit.offsetBeats;
      if (hit.label !== null) hitObject.label = hit.label;
      return hitObject;
    });
  }
  if (layer.swing !== null && layer.swingSource === "layer") {
    object.swing = layer.swing;
  }
  if (layer.repeatCount !== 1) object.repeatCount = layer.repeatCount;
  return object;
}

/**
 * Rotate every layer's pattern by a step count inside its own
 * span: hits move later by that many steps, wrapping at the
 * layer cycle. Layers written by position rotate by the same
 * beats inside the groove cycle. Marks travel with their hits
 * where the layer was written by position; pattern layers keep
 * their marks in the rotated pattern.
 */
export function rotateGroove(
  input: readonly GrooveInput[] | string,
  steps: number,
  options: GrooveOptions = {},
): TransformedGroove {
  const resolved = resolveOptions(options);
  const { layers, unread } = normalize(input, resolved);
  if (!Number.isInteger(steps)) {
    return {
      layers: layers.map(toObject),
      unread,
      description:
        "Rotation needs a whole step count; the layers are carried " +
        "as written and nothing was moved.",
    };
  }
  const rotated = layers.map((layer) => {
    if (layer.pattern !== null && layer.pattern.length > 0) {
      const length = layer.pattern.length;
      const shift = ((steps % length) + length) % length;
      const object = toObject(layer);
      object.pattern =
        layer.pattern.slice(length - shift) + layer.pattern.slice(0, length - shift);
      // Pattern hits carried layer velocity/offsets in the reading;
      // the pattern itself is the written form being rotated.
      return object;
    }
    const object = toObject(layer);
    if (object.hits !== undefined) {
      object.hits = (object.hits as GrooveHitObject[]).map((hit) => ({
        ...hit,
        beat: round6(
          (((hit.beat ?? 0) + steps * resolved.stepBeats) %
            resolved.cycleBeats + resolved.cycleBeats) %
            resolved.cycleBeats,
        ),
      }));
    }
    return object;
  });
  return {
    layers: rotated,
    unread,
    description:
      `Rotated ${layers.length} ${layers.length === 1 ? "layer" : "layers"} ` +
      `by ${steps} ${Math.abs(steps) === 1 ? "step" : "steps"} inside ` +
      "each layer's own span; marks travel with their hits.",
  };
}

/**
 * Keep only the layers carrying the stated name (case-insensitive,
 * as written), for hearing one part of the groove on its own.
 */
export function extractGrooveLayer(
  input: readonly GrooveInput[] | string,
  name: string,
  options: GrooveOptions = {},
): TransformedGroove {
  const resolved = resolveOptions(options);
  const { layers, unread } = normalize(input, resolved);
  const key = nameKeyOf(name);
  const kept = layers.filter((layer) => layer.nameKey === key);
  return {
    layers: kept.map(toObject),
    unread,
    description:
      kept.length === 0
        ? `No layer carries the name "${name}" as written; nothing was kept.`
        : `Kept ${kept.length} ${kept.length === 1 ? "layer" : "layers"} ` +
          `named "${name}" of ${layers.length} stated.`,
  };
}

export interface GrooveComparison {
  layerCounts: { a: number; b: number };
  cycleBeats: { a: number; b: number };
  sameCycleBeats: boolean;
  /** Layer names stated in both, in first-reading order. */
  sharedNames: string[];
  onlyInA: string[];
  onlyInB: string[];
  /**
   * Per shared name, onset positions held in both readings
   * against each side's own in-cycle positions.
   */
  perName: {
    name: string;
    aOnsets: number;
    bOnsets: number;
    sharedOnsets: number;
    identicalOnsets: boolean;
  }[];
  compositeOnsets: { a: number; b: number; shared: number };
  identicalCompositeOnsets: boolean;
  shapes: { a: string[]; b: string[]; shared: string[] };
  /** One descriptive sentence; names counts, no verdict. */
  label: string;
}

export function compareGrooves(
  a: readonly GrooveInput[] | string,
  b: readonly GrooveInput[] | string,
  options: GrooveOptions = {},
): GrooveComparison {
  const readingA = describeGroove(a, options);
  const readingB = describeGroove(b, options);
  const namesOf = (reading: GrooveReading): Map<string, string> => {
    const map = new Map<string, string>();
    for (const layer of reading.layers) {
      if (!map.has(layer.nameKey)) map.set(layer.nameKey, layer.name);
    }
    return map;
  };
  const namesA = namesOf(readingA);
  const namesB = namesOf(readingB);
  const sharedKeys = [...namesA.keys()].filter((key) => namesB.has(key));
  const onsetsForName = (
    reading: GrooveReading,
    key: string,
  ): Set<string> => {
    const set = new Set<string>();
    reading.layers.forEach((layer, i) => {
      if (layer.nameKey !== key) return;
      for (const beat of reading.layerReadings[i].expandedOnsets) {
        set.add(positionKey(beat));
      }
    });
    return set;
  };
  const perName = sharedKeys.map((key) => {
    const aSet = onsetsForName(readingA, key);
    const bSet = onsetsForName(readingB, key);
    const shared = [...aSet].filter((beat) => bSet.has(beat)).length;
    return {
      name: namesA.get(key) ?? key,
      aOnsets: aSet.size,
      bOnsets: bSet.size,
      sharedOnsets: shared,
      identicalOnsets:
        aSet.size > 0 && aSet.size === bSet.size && shared === aSet.size,
    };
  });
  const compositeKeys = (reading: GrooveReading): Set<string> =>
    new Set(reading.composite.positions.map((p) => positionKey(p.beat)));
  const compositeA = compositeKeys(readingA);
  const compositeB = compositeKeys(readingB);
  const compositeShared = [...compositeA].filter((beat) =>
    compositeB.has(beat),
  ).length;
  const shapesA = readingA.namedShapes.map((s) => s.id);
  const shapesB = readingB.namedShapes.map((s) => s.id);
  const label =
    `${readingA.layerCount} layers against ${readingB.layerCount}, ` +
    `${sharedKeys.length} shared ${sharedKeys.length === 1 ? "name" : "names"}, ` +
    `composite onsets shared at ${compositeShared} positions; ` +
    "the grooves are described, not graded.";
  return {
    layerCounts: { a: readingA.layerCount, b: readingB.layerCount },
    cycleBeats: { a: readingA.cycleBeats, b: readingB.cycleBeats },
    sameCycleBeats: near(readingA.cycleBeats, readingB.cycleBeats),
    sharedNames: sharedKeys.map((key) => namesA.get(key) ?? key),
    onlyInA: [...namesA.entries()]
      .filter(([key]) => !namesB.has(key))
      .map(([, name]) => name),
    onlyInB: [...namesB.entries()]
      .filter(([key]) => !namesA.has(key))
      .map(([, name]) => name),
    perName,
    compositeOnsets: {
      a: readingA.composite.distinctOnsets,
      b: readingB.composite.distinctOnsets,
      shared: compositeShared,
    },
    identicalCompositeOnsets:
      compositeA.size > 0 &&
      compositeA.size === compositeB.size &&
      compositeShared === compositeA.size,
    shapes: {
      a: shapesA,
      b: shapesB,
      shared: shapesA.filter((id) => shapesB.includes(id)),
    },
    label,
  };
}
