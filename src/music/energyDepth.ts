// VersoPad energy arc (wave 18, lane 6).
//
// Descriptive reading of a song's energy as the writer stated it,
// point by point (a point is usually a section, but may be any
// stated moment): a numeric energy value on the writer's own scale,
// a dynamics marking, a tempo, a count of active layers, an onset
// density, a register, a delivery word kept verbatim, and the
// length of the point where that was written down. Each channel is
// read as its own arc — shape, steps, turning points, peaks and
// where they fall, plateaus, halves — and the channels are then
// read against each other: whether they move the same way at the
// same step, and how their stated values co-vary. Which named
// shapes the arc traces exactly is reported, all of them, with
// none declared the song's identity.
//
// This is the multi-channel companion to the single stated
// intensity arc inside music/structureDepth.ts and
// music/hookDepth.ts. Section order belongs to structureDepth, a
// hook's returns to hookDepth, hits inside a bar to
// music/rhythmDepth.ts; here the subject is the stated energy
// itself and how its channels move together or apart.
//
// Nothing here ranks an arc. A song that opens at its highest
// stated energy and settles, one that never leaves a single
// marking, one whose tempo rises while its dynamics fall, and one
// with a single stated point are all ordinary shapes with
// traditions behind them; this module names the shape and the
// counts and leaves the writing to the writer. There is no target
// peak, no required build, and no verdict on where the highest
// point falls.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts,
// music/rhythmDepth.ts, music/structureDepth.ts, and
// music/hookDepth.ts):
//   - Energy is read only where stated. A section kind or label
//     states no energy: a chorus with no stated value is unstated
//     here, never filled in from what choruses usually do, and
//     lyric wording is never converted into a value.
//   - A numeric value stays on the writer's own scale. Where the
//     scale's ends are stated they are reported and values outside
//     them are counted, not clipped; where they are not stated, no
//     scale is assumed and shares are shares of the observed
//     range, labeled as such.
//   - Dynamics markings keep their conventional written order
//     (pppp … ffff) as marking steps. A step is one marking to the
//     next in that table; it is not a loudness in decibels and is
//     never converted into the numeric channel. Hairpins
//     (crescendo, diminuendo) and accent markings (sfz, fp, …) are
//     read as written and kept apart from the sustained marking.
//   - Tempo, layers, density, and register are separate channels,
//     not ingredients of a combined value. Co-movement between
//     channels is counted where both are stated; it describes the
//     stated numbers moving together and claims no cause.
//   - Lengths are read only where stated. A length-weighted mean
//     or an area needs every point's value and length in that
//     unit, and is null otherwise, with the known part reported
//     separately; no default section length is assumed. Repeat
//     counts state total plays; the written points are the
//     reading's subject and the expansion is available from
//     expandEnergyRepeats, never silently substituted.
//   - Delivery words and instrument names are kept verbatim and
//     counted as written; neither is converted into a value.
//   - Named shapes are exact matches under the stated operational
//     definitions, over the subject channel named in the reading
//     (the numeric channel where stated, else dynamics). A match
//     says the stated values have that shape; it does not say the
//     song belongs to a genre or a tradition, and every match is
//     listed. Performed energy, mix loudness, and how a room
//     receives the song are performance facts this reading does
//     not model.

import { classifySectionLabel, type SectionKindName } from "./structureDepth";

export type { SectionKindName };

/** Points read in one reading; more are counted, not read. */
export const MAX_ENERGY_POINTS = 2048;
/** Points an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_ENERGY_POINTS = 8192;
/** Steps listed per channel; the step count stays exact. */
export const MAX_ENERGY_STEPS_LISTED = 256;
/** Label/kind groups listed; the group count stays exact. */
export const MAX_ENERGY_GROUPS_LISTED = 128;
/** Delivery/instrument uses listed; the count stays exact. */
export const MAX_ENERGY_USES_LISTED = 128;
/** Instruments read from one point; more are counted, not read. */
export const MAX_INSTRUMENTS_PER_POINT = 64;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/* ------------------------------------------------------------------ */
/* Dynamics markings                                                   */
/* ------------------------------------------------------------------ */

/**
 * Sustained dynamics markings in their conventional written order.
 * The step is a position in this table (pppp 0 … ffff 9): one step
 * is one marking to the next, stated here so every delta in the
 * reading can be checked against it. It carries no decibel claim.
 */
export const DYNAMICS_TABLE: readonly { marking: string; step: number }[] = [
  { marking: "pppp", step: 0 },
  { marking: "ppp", step: 1 },
  { marking: "pp", step: 2 },
  { marking: "p", step: 3 },
  { marking: "mp", step: 4 },
  { marking: "mf", step: 5 },
  { marking: "f", step: 6 },
  { marking: "ff", step: 7 },
  { marking: "fff", step: 8 },
  { marking: "ffff", step: 9 },
];

const DYNAMICS_STEP: Readonly<Record<string, number>> = Object.fromEntries(
  DYNAMICS_TABLE.map((entry) => [entry.marking, entry.step]),
);

/** Written-out dynamics words read as the marking they name. */
const DYNAMICS_WORDS: Readonly<Record<string, string>> = {
  pianississimo: "ppp",
  pianissimo: "pp",
  piano: "p",
  "mezzo-piano": "mp",
  mezzopiano: "mp",
  "mezzo-forte": "mf",
  mezzoforte: "mf",
  forte: "f",
  fortissimo: "ff",
  fortississimo: "fff",
};

/** Accent markings: momentary, kept apart from the sustained one. */
const ACCENT_MARKINGS: ReadonlySet<string> = new Set([
  "sfz", "sf", "sfp", "fp", "fz", "rfz", "rf", "sffz", "ffz",
]);

export type Hairpin = "crescendo" | "diminuendo";

const HAIRPIN_WORDS: Readonly<Record<string, Hairpin>> = {
  crescendo: "crescendo",
  cresc: "crescendo",
  "cresc.": "crescendo",
  "<": "crescendo",
  diminuendo: "diminuendo",
  decrescendo: "diminuendo",
  dim: "diminuendo",
  "dim.": "diminuendo",
  decresc: "diminuendo",
  "decresc.": "diminuendo",
  ">": "diminuendo",
};

/**
 * Read one dynamics marking as written: "ff", "Mezzo-Forte", and
 * "piano" resolve to a marking and its table step; anything else
 * (including accent markings such as "sfz", which state a moment
 * rather than a sustained marking) returns null.
 */
export function parseDynamics(
  text: string,
): { marking: string; step: number } | null {
  const key = text.trim().toLowerCase();
  const marking = DYNAMICS_STEP[key] !== undefined ? key : DYNAMICS_WORDS[key];
  if (marking === undefined) return null;
  return { marking, step: DYNAMICS_STEP[marking] };
}

/** The marking at a table step, or null outside the table. */
export function dynamicsAtStep(step: number): string | null {
  return DYNAMICS_TABLE.find((entry) => entry.step === step)?.marking ?? null;
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface EnergyPointObject {
  /** Label as written, e.g. "Verse 2", "Final Chorus", "Rain Room". */
  label?: string;
  /** Stated kind; wins over the label's classification when given. */
  kind?: string;
  /** Stated numeric energy, on the writer's own scale. */
  energy?: number;
  /** Stated dynamics marking, e.g. "mf" or "fortissimo". */
  dynamics?: string;
  /** A hairpin written at this point: "crescendo" or "diminuendo". */
  hairpin?: string;
  /** Accent markings written at this point, e.g. ["sfz"]. */
  accents?: readonly string[];
  /** Stated tempo in beats per minute. */
  bpm?: number;
  /** Stated count of active layers. */
  layers?: number;
  /** Stated active instruments/layers by name; its count is layers. */
  instruments?: readonly string[];
  /** Stated onset density, in onsets per beat. */
  density?: number;
  /** Stated mean pitch as a MIDI number. */
  registerMidi?: number;
  /** Stated lowest pitch as a MIDI number. */
  lowMidi?: number;
  /** Stated highest pitch as a MIDI number. */
  highMidi?: number;
  /** Delivery word as written, kept verbatim, never converted. */
  delivery?: string;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
}

/**
 * One energy point: an object, a text chunk ("Chorus energy=8 ff
 * 16 bars"), or a bare number, which states a numeric energy value
 * with no label.
 */
export type EnergyInput = string | number | EnergyPointObject;

export interface EnergyOptions {
  /** Low end of the writer's numeric scale; needs scaleMax. */
  scaleMin?: number;
  /** High end of the writer's numeric scale; needs scaleMin. */
  scaleMax?: number;
  /**
   * Share of the observed range a single step must cover to match
   * the sudden-step shape. Default 0.5; values outside (0, 1] are
   * set aside and named in the assumptions.
   */
  suddenStepShare?: number;
}

const FIELD_KEYS: Readonly<Record<string, string>> = {
  energy: "energy", e: "energy", intensity: "energy",
  dyn: "dynamics", dynamics: "dynamics",
  bpm: "bpm", tempo: "bpm",
  layers: "layers",
  density: "density", onsets: "density",
  bars: "bars", beats: "beats",
  seconds: "durationSeconds", secs: "durationSeconds",
  durationseconds: "durationSeconds",
  repeat: "repeatCount", x: "repeatCount",
  hairpin: "hairpin",
  delivery: "delivery",
  register: "registerMidi", midi: "registerMidi",
  low: "lowMidi", high: "highMidi",
  instruments: "instruments",
};

/**
 * Parse one energy chunk: label words plus stated fields, in any
 * order after the label. Fields read as key=value or key:value
 * ("energy=8", "bpm:120", "delivery=shouted",
 * "instruments=kick+bass+synth"); a bare dynamics marking ("ff"),
 * hairpin ("cresc.", "<"), or accent ("sfz") states itself; a bare
 * number states the numeric energy, except directly after a known
 * section label, where it reads as that label's variant number
 * ("Verse 1 energy=3" is verse 1 at energy 3, and "Chorus 8"
 * states no numeric value); "16 bars", "8 beats", "30 seconds",
 * and "x2" state length and repeats. Returns null for empty text.
 */
export function parseEnergyChunk(chunk: string): EnergyPointObject | null {
  const text = chunk.trim().replace(/^\[(.*)\]$/, "$1").trim();
  if (text === "") return null;
  const object: EnergyPointObject = {};
  const accents: string[] = [];
  const labelWords: string[] = [];
  const tokens = text
    .split(/\s+/)
    .map((t) => t.replace(/,$/, ""))
    .filter((t) => t !== "");
  const hasEnergyField = tokens.some((t) =>
    /^(energy|e|intensity)\s*[=:]/i.test(t),
  );
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lower = token.toLowerCase();
    const field = token.match(/^([A-Za-z]+)\s*[=:]\s*(.+)$/);
    if (field && FIELD_KEYS[field[1].toLowerCase()] !== undefined) {
      const key = FIELD_KEYS[field[1].toLowerCase()];
      const raw = field[2];
      if (key === "dynamics") object.dynamics = raw;
      else if (key === "hairpin") object.hairpin = raw;
      else if (key === "delivery") object.delivery = raw;
      else if (key === "instruments") {
        object.instruments = raw.split("+").map((s) => s.trim()).filter(Boolean);
      } else {
        const value = Number(raw);
        if (Number.isFinite(value)) {
          (object as Record<string, unknown>)[key] = value;
        }
      }
      continue;
    }
    const repeat = lower.match(/^[x×](\d+)$/);
    if (repeat) {
      object.repeatCount = Number(repeat[1]);
      continue;
    }
    const length = lower.match(/^(\d+(?:\.\d+)?)(bars?|beats?|seconds?|secs|s)$/);
    if (length) {
      const value = Number(length[1]);
      if (length[2].startsWith("bar")) object.bars = value;
      else if (length[2].startsWith("beat")) object.beats = value;
      else object.durationSeconds = value;
      continue;
    }
    if (/^-?\d+(?:\.\d+)?$/.test(token)) {
      const next = tokens[i + 1]?.toLowerCase();
      if (next === "bars" || next === "bar") {
        object.bars = Number(token);
        i += 1;
      } else if (next === "beats" || next === "beat") {
        object.beats = Number(token);
        i += 1;
      } else if (next === "seconds" || next === "second" || next === "secs") {
        object.durationSeconds = Number(token);
        i += 1;
      } else if (
        object.energy === undefined &&
        !hasEnergyField &&
        !(
          labelWords.length > 0 &&
          classifySectionLabel(labelWords.join(" ")).kind !== "custom"
        )
      ) {
        object.energy = Number(token);
      } else {
        labelWords.push(token);
      }
      continue;
    }
    if (HAIRPIN_WORDS[lower] !== undefined && object.hairpin === undefined) {
      object.hairpin = HAIRPIN_WORDS[lower];
      continue;
    }
    if (ACCENT_MARKINGS.has(lower)) {
      accents.push(lower);
      continue;
    }
    if (parseDynamics(token) !== null && object.dynamics === undefined) {
      object.dynamics = token;
      continue;
    }
    labelWords.push(token);
  }
  if (accents.length > 0) object.accents = accents;
  if (labelWords.length > 0) object.label = labelWords.join(" ");
  return object;
}

/**
 * Parse energy text into point inputs. Newlines and semicolons
 * separate points ("Intro energy=2 dyn=p; Chorus energy=8 ff").
 * A single line of bare numbers or bare markings states one point
 * per token ("2 4 8 4", "p mf ff mf").
 */
export function parseEnergyText(text: string): EnergyPointObject[] {
  const chunks = text
    .split(/[\n;]+/)
    .map((c) => c.trim())
    .filter((c) => c !== "");
  if (chunks.length === 1) {
    const tokens = chunks[0].split(/\s+/).filter((t) => t !== "");
    const bare = tokens.every(
      (t) => /^-?\d+(?:\.\d+)?$/.test(t) || parseDynamics(t) !== null,
    );
    if (bare && tokens.length > 1) {
      return tokens.map((t) =>
        /^-?\d/.test(t) ? { energy: Number(t) } : { dynamics: t },
      );
    }
  }
  const inputs: EnergyPointObject[] = [];
  for (const chunk of chunks) {
    const parsed = parseEnergyChunk(chunk);
    if (parsed) inputs.push(parsed);
  }
  return inputs;
}

/**
 * Read energy points out of a lyric document: header lines —
 * "[Verse 1]", "# Chorus", "**Bridge**", a known label with a
 * colon ("Verse 2:"), or a bare known label in capitals
 * ("CHORUS") — start points, and lines under each are scanned for
 * stated marks only: a field line ("energy=6 dyn=mf bpm=120"), a
 * bare marking line ("ff", "cresc."), or a bracketed mark inside a
 * line ("[energy=6]"). Lyric wording itself states nothing and is
 * not kept. Marks before the first header form one unlabeled
 * opening point; a document with no headers and no marks states
 * no points.
 */
export function parseEnergyDocument(text: string): EnergyPointObject[] {
  const points: EnergyPointObject[] = [];
  let current: EnergyPointObject | null = null;
  const ensure = (): EnergyPointObject => {
    if (current === null) {
      current = { label: "(unlabeled opening)", kind: "unlabeled" };
      points.push(current);
    }
    return current;
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === "") continue;
    const header = documentHeader(line);
    if (header !== null) {
      current = { label: header };
      points.push(current);
      continue;
    }
    const marks = marksInLine(line);
    if (marks === null) continue;
    const point = ensure();
    for (const [key, value] of Object.entries(marks)) {
      if (key === "accents") {
        point.accents = [...(point.accents ?? []), ...(value as string[])];
      } else if ((point as Record<string, unknown>)[key] === undefined) {
        (point as Record<string, unknown>)[key] = value;
      }
    }
  }
  return points;
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^\]=:]+)\]$/);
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

/** Stated marks on one document line, or null when it states none. */
function marksInLine(line: string): EnergyPointObject | null {
  const bracketed = [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const candidates = bracketed.length > 0 ? bracketed : [line];
  let found: EnergyPointObject | null = null;
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    const isFieldLine = /^([A-Za-z]+)\s*[=:]\s*\S+(\s+[A-Za-z]+\s*[=:]\s*\S+)*$/.test(
      trimmed,
    );
    const isBareMark =
      parseDynamics(trimmed) !== null ||
      HAIRPIN_WORDS[trimmed.toLowerCase()] !== undefined ||
      ACCENT_MARKINGS.has(trimmed.toLowerCase());
    if (!isFieldLine && !isBareMark) continue;
    const parsed = parseEnergyChunk(trimmed);
    if (parsed === null) continue;
    delete parsed.label;
    if (Object.keys(parsed).length === 0) continue;
    found = { ...(found ?? {}), ...parsed };
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Normalized points                                                   */
/* ------------------------------------------------------------------ */

export interface EnergyPoint {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written; "(unlabeled)" where none was stated. */
  label: string;
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label" | "none";
  variant: number | null;
  energy: number | null;
  /** Sustained dynamics marking as normalized, e.g. "mf". */
  dynamics: string | null;
  /** Table step of the marking (pppp 0 … ffff 9). */
  dynamicsStep: number | null;
  hairpin: Hairpin | null;
  accents: string[];
  bpm: number | null;
  layers: number | null;
  instruments: string[];
  /** Onsets per beat, as stated. */
  density: number | null;
  /**
   * Register as a MIDI number: the stated mean pitch, or the
   * midpoint of stated low/high pitches where no mean was stated.
   */
  registerMidi: number | null;
  registerSource: "stated-mean" | "low-high-midpoint" | null;
  lowMidi: number | null;
  highMidi: number | null;
  /** High minus low pitch in semitones, where both were stated. */
  registerSpan: number | null;
  delivery: string | null;
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
}

export interface UnreadEnergyInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  points: EnergyPoint[];
  unread: UnreadEnergyInput[];
  assumptions: string[];
  truncated: boolean;
  requestedPoints: number;
}

function labelKeyOf(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ").replace(/[:.]+$/, "");
}

function renderGiven(input: EnergyInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.kind ?? "(empty object)";
}

function normalize(
  input: readonly EnergyInput[] | string,
): Normalized {
  const given: readonly EnergyInput[] =
    typeof input === "string" ? parseEnergyText(input) : input;
  const requestedPoints = given.length;
  const truncated = requestedPoints > MAX_ENERGY_POINTS;
  const read = truncated ? given.slice(0, MAX_ENERGY_POINTS) : given;
  const points: EnergyPoint[] = [];
  const unread: UnreadEnergyInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_ENERGY_POINTS} points was counted, not read; ` +
        "the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  const positive = (value: number | undefined, field: string): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    noteUnusable(field);
    return null;
  };
  const nonNegative = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0) return value;
    noteUnusable(field);
    return null;
  };
  const midiValue = (value: number | undefined, field: string): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0 && value <= 127) return value;
    noteUnusable(field);
    return null;
  };

  read.forEach((entry, index) => {
    let object: EnergyPointObject | null;
    if (typeof entry === "string") {
      object = parseEnergyChunk(entry);
      if (object === null) {
        unread.push({
          index, given: entry,
          reason: "an empty chunk states no point",
        });
        return;
      }
    } else if (typeof entry === "number") {
      if (!Number.isFinite(entry)) {
        unread.push({
          index, given: String(entry),
          reason: "a bare energy value must be a finite number",
        });
        return;
      }
      object = { energy: entry };
    } else {
      object = entry;
    }

    const statedLabel = (object.label ?? "").trim();
    const hasMark =
      object.energy !== undefined ||
      object.dynamics !== undefined ||
      object.hairpin !== undefined ||
      (object.accents !== undefined && object.accents.length > 0) ||
      object.bpm !== undefined ||
      object.layers !== undefined ||
      (object.instruments !== undefined && object.instruments.length > 0) ||
      object.density !== undefined ||
      object.registerMidi !== undefined ||
      object.lowMidi !== undefined ||
      object.highMidi !== undefined ||
      object.delivery !== undefined;
    if (statedLabel === "" && object.kind === undefined && !hasMark) {
      unread.push({
        index, given: renderGiven(entry),
        reason: "no label and no stated mark for this point",
      });
      return;
    }
    const label = statedLabel === "" ? "(unlabeled)" : statedLabel;
    const classified = classifySectionLabel(label);
    let kind: SectionKindName = classified.kind;
    let kindSource: EnergyPoint["kindSource"] =
      statedLabel === "" ? "none" : "label";
    if (statedLabel === "") kind = "unlabeled";
    if (object.kind !== undefined) {
      const statedKind = classifySectionLabel(object.kind);
      kind =
        object.kind.trim().toLowerCase() === "unlabeled"
          ? "unlabeled"
          : statedKind.kind;
      kindSource = "stated";
    }

    let energy: number | null = null;
    if (object.energy !== undefined) {
      if (Number.isFinite(object.energy)) energy = object.energy;
      else noteUnusable("energy");
    }
    let dynamics: string | null = null;
    let dynamicsStep: number | null = null;
    if (object.dynamics !== undefined) {
      const parsed = parseDynamics(object.dynamics);
      if (parsed) {
        dynamics = parsed.marking;
        dynamicsStep = parsed.step;
      } else {
        noteUnusable(
          `dynamics ("${object.dynamics}" is not a sustained marking in the table)`,
        );
      }
    }
    let hairpin: Hairpin | null = null;
    if (object.hairpin !== undefined) {
      hairpin = HAIRPIN_WORDS[object.hairpin.trim().toLowerCase()] ?? null;
      if (hairpin === null) noteUnusable("hairpin");
    }
    const accents: string[] = [];
    for (const accent of object.accents ?? []) {
      const key = accent.trim().toLowerCase();
      if (ACCENT_MARKINGS.has(key)) {
        if (!accents.includes(key)) accents.push(key);
      } else {
        noteUnusable(`accent ("${accent}" is not an accent marking read here)`);
      }
    }

    const instruments: string[] = [];
    const instrumentKeys = new Set<string>();
    let instrumentsCapped = 0;
    for (const name of object.instruments ?? []) {
      const trimmed = name.trim();
      if (trimmed === "") continue;
      const key = trimmed.toLowerCase();
      if (instrumentKeys.has(key)) {
        noteUnusable("duplicate instruments (counted once)");
        continue;
      }
      if (instruments.length >= MAX_INSTRUMENTS_PER_POINT) {
        instrumentsCapped += 1;
        continue;
      }
      instrumentKeys.add(key);
      instruments.push(trimmed);
    }
    if (instrumentsCapped > 0) {
      noteUnusable(
        `instruments past ${MAX_INSTRUMENTS_PER_POINT} on one point (counted, not read)`,
      );
    }
    let layers: number | null = null;
    if (instruments.length > 0) {
      layers = instruments.length;
      if (object.layers !== undefined && object.layers !== layers) {
        assumptions.push(
          `Point ${index + 1} states both a layer count and an instrument ` +
            "list that differ; the list's count was read as layers.",
        );
      }
    } else if (object.layers !== undefined) {
      if (Number.isInteger(object.layers) && object.layers >= 0) {
        layers = object.layers;
      } else {
        noteUnusable("layers (a whole count of active layers)");
      }
    }

    const statedMean = midiValue(object.registerMidi, "registerMidi");
    const low = midiValue(object.lowMidi, "lowMidi");
    const high = midiValue(object.highMidi, "highMidi");
    let registerMidi: number | null = statedMean;
    let registerSource: EnergyPoint["registerSource"] =
      statedMean === null ? null : "stated-mean";
    if (registerMidi === null && low !== null && high !== null) {
      registerMidi = round4((low + high) / 2);
      registerSource = "low-high-midpoint";
    }
    const registerSpan =
      low !== null && high !== null ? round4(Math.abs(high - low)) : null;
    if (low !== null && high !== null && high < low) {
      assumptions.push(
        `Point ${index + 1} states a high pitch below its low pitch; ` +
          "the span reads the distance between them as written.",
      );
    }

    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_ENERGY_POINTS
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }
    const delivery =
      object.delivery !== undefined && object.delivery.trim() !== ""
        ? object.delivery.trim()
        : null;
    if (object.delivery !== undefined && delivery === null) {
      noteUnusable("delivery");
    }

    points.push({
      index,
      label,
      labelKey: labelKeyOf(label),
      kind,
      kindSource,
      variant: classified.variant,
      energy,
      dynamics,
      dynamicsStep,
      hairpin,
      accents,
      bpm: positive(object.bpm, "bpm"),
      layers,
      instruments,
      density: nonNegative(object.density, "density"),
      registerMidi,
      registerSource,
      lowMidi: low,
      highMidi: high,
      registerSpan,
      delivery,
      bars: positive(object.bars, "bars"),
      beats: positive(object.beats, "beats"),
      durationSeconds: positive(object.durationSeconds, "durationSeconds"),
      repeatCount,
    });
  });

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
  return { points, unread, assumptions, truncated, requestedPoints };
}

/* ------------------------------------------------------------------ */
/* Channel arcs                                                        */
/* ------------------------------------------------------------------ */

export type EnergyChannel =
  | "energy" | "dynamics" | "tempo" | "layers" | "density" | "register";

export const ENERGY_CHANNELS: readonly EnergyChannel[] = [
  "energy", "dynamics", "tempo", "layers", "density", "register",
];

const CHANNEL_UNIT: Readonly<Record<EnergyChannel, string>> = {
  energy: "writer's scale units",
  dynamics: "marking steps",
  tempo: "beats per minute",
  layers: "active layers",
  density: "onsets per beat",
  register: "MIDI pitch",
};

function channelValue(point: EnergyPoint, channel: EnergyChannel): number | null {
  switch (channel) {
    case "energy": return point.energy;
    case "dynamics": return point.dynamicsStep;
    case "tempo": return point.bpm;
    case "layers": return point.layers;
    case "density": return point.density;
    case "register": return point.registerMidi;
  }
}

export type EnergyShape =
  | "none" | "single" | "static" | "rising" | "falling"
  | "arch" | "valley" | "undulating";

/**
 * Shape of a stated-value sequence, repeats set aside: all rising
 * is "rising", rising then falling is "arch", falling then rising
 * is "valley", more than one change of direction is "undulating".
 */
export function shapeOfValues(values: readonly number[]): EnergyShape {
  if (values.length === 0) return "none";
  if (values.length === 1) return "single";
  const moves: ("rising" | "falling")[] = [];
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] > values[i - 1]) moves.push("rising");
    else if (values[i] < values[i - 1]) moves.push("falling");
  }
  if (moves.length === 0) return "static";
  const turns = moves.filter((m, i) => i > 0 && m !== moves[i - 1]).length;
  if (turns === 0) return moves[0];
  if (turns === 1) return moves[0] === "rising" ? "arch" : "valley";
  return "undulating";
}

export type StepDirection = "rising" | "falling" | "same";

export interface ChannelStep {
  /** Point positions in the reading's point sequence. */
  fromPoint: number;
  toPoint: number;
  fromLabel: string;
  toLabel: string;
  delta: number;
  direction: StepDirection;
  /** Unstated points between the two stated values. */
  unstatedBetween: number;
  /** True when the two points sit next to each other. */
  adjacent: boolean;
  /** |delta| as a share of the channel's observed range. */
  shareOfObservedRange: number | null;
}

export interface ChannelTurningPoint {
  point: number;
  label: string;
  value: number;
  kind: "peak" | "valley";
  /** Consecutive stated points held at this value, plateau included. */
  plateauPoints: number;
  /** Value change from the previous turning point or first stated. */
  changeFromPrevious: number;
}

export interface ChannelPlateau {
  fromPoint: number;
  toPoint: number;
  value: number;
  /** Consecutive points at this value, each stating it. */
  length: number;
}

export interface LengthWeighted {
  unit: "bars" | "beats" | "seconds";
  /** Points stating both this channel and a length in this unit. */
  pointsStatingBoth: number;
  /** Known length in this unit across those points. */
  knownLength: number;
  /** Total length, only where every point states one. */
  totalLength: number | null;
  /**
   * Length-weighted mean, only where every point states both the
   * channel and a length in this unit; otherwise null.
   */
  mean: number | null;
  /** Sum of value × length under the same completeness rule. */
  area: number | null;
}

export interface ChannelArc {
  channel: EnergyChannel;
  unit: string;
  stated: number;
  unstated: number;
  complete: boolean;
  /** Stated values in point order; null where unstated. */
  values: (number | null)[];
  min: number | null;
  max: number | null;
  range: number | null;
  mean: number | null;
  median: number | null;
  /** Population standard deviation of the stated values. */
  spread: number | null;
  first: { point: number; label: string; value: number } | null;
  last: { point: number; label: string; value: number } | null;
  /** Last stated minus first stated; null with fewer than two. */
  net: number | null;
  /** Sum of absolute step sizes between consecutive stated values. */
  travel: number;
  shape: EnergyShape;
  directionChanges: number;
  directions: Record<StepDirection, number>;
  /** Direction counts over adjacent point pairs only. */
  adjacentDirections: Record<StepDirection, number>;
  stepCount: number;
  steps: ChannelStep[];
  stepsTruncated: boolean;
  /** Largest single rise / fall between consecutive stated values. */
  largestRise: number | null;
  largestFall: number | null;
  /** Every step tied for the largest absolute size, listed capped. */
  largestSteps: ChannelStep[];
  turningPoints: ChannelTurningPoint[];
  /** Point positions stating the highest / lowest value; all ties. */
  peakPoints: number[];
  valleyPoints: number[];
  /**
   * Where the first peak falls across the stated sequence, 0 at
   * the first stated value and 1 at the last; null under two.
   */
  peakPosition: number | null;
  peakZone: "early" | "middle" | "late" | "only-stated" | "none";
  /**
   * Where the first peak's point begins across the stated length,
   * per unit; null unless every point states that length.
   */
  peakLengthPosition: Record<"bars" | "beats" | "seconds", number | null>;
  /** Every step reverses the previous step's direction. */
  alternatingSteps: boolean;
  plateaus: ChannelPlateau[];
  longestPlateau: number;
  halves: {
    /** Mean of stated values in the first / second half of points. */
    firstMean: number | null;
    secondMean: number | null;
    /** Second-half mean minus first-half mean. */
    difference: number | null;
    firstStated: number;
    secondStated: number;
  };
  lengthWeighted: LengthWeighted[];
}

interface StatedValue {
  point: number;
  label: string;
  value: number;
}

function statedValues(
  points: readonly EnergyPoint[],
  channel: EnergyChannel,
): StatedValue[] {
  const stated: StatedValue[] = [];
  points.forEach((point, i) => {
    const value = channelValue(point, channel);
    if (value !== null) stated.push({ point: i, label: point.label, value });
  });
  return stated;
}

function meanOf(values: readonly number[]): number | null {
  return values.length === 0
    ? null
    : round4(values.reduce((s, v) => s + v, 0) / values.length);
}

function buildArc(
  points: readonly EnergyPoint[],
  channel: EnergyChannel,
): ChannelArc {
  const stated = statedValues(points, channel);
  const values = stated.map((s) => s.value);
  const min = values.length ? Math.min(...values) : null;
  const max = values.length ? Math.max(...values) : null;
  const range = min === null || max === null ? null : round4(max - min);
  const mean = meanOf(values);
  const sorted = [...values].sort((a, b) => a - b);
  const median =
    sorted.length === 0
      ? null
      : round4(
          sorted.length % 2 === 1
            ? sorted[(sorted.length - 1) / 2]
            : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2,
        );
  const rawMean = values.length
    ? values.reduce((s, v) => s + v, 0) / values.length
    : null;
  const spread =
    rawMean === null
      ? null
      : round4(
          Math.sqrt(
            values.reduce((s, v) => s + (v - rawMean) ** 2, 0) / values.length,
          ),
        );

  const steps: ChannelStep[] = [];
  const directions: Record<StepDirection, number> = {
    rising: 0, falling: 0, same: 0,
  };
  const adjacentDirections: Record<StepDirection, number> = {
    rising: 0, falling: 0, same: 0,
  };
  for (let i = 1; i < stated.length; i += 1) {
    const from = stated[i - 1];
    const to = stated[i];
    const delta = round4(to.value - from.value);
    const direction: StepDirection =
      delta > 0 ? "rising" : delta < 0 ? "falling" : "same";
    directions[direction] += 1;
    const adjacent = to.point === from.point + 1;
    if (adjacent) adjacentDirections[direction] += 1;
    steps.push({
      fromPoint: from.point,
      toPoint: to.point,
      fromLabel: from.label,
      toLabel: to.label,
      delta,
      direction,
      unstatedBetween: to.point - from.point - 1,
      adjacent,
      shareOfObservedRange:
        range === null || range === 0
          ? null
          : round4(Math.abs(delta) / range),
    });
  }
  const moves = steps
    .map((s) => s.direction)
    .filter((d): d is "rising" | "falling" => d !== "same");
  const directionChanges = moves.filter(
    (m, i) => i > 0 && m !== moves[i - 1],
  ).length;
  const largestAbs = steps.length
    ? Math.max(...steps.map((s) => Math.abs(s.delta)))
    : null;

  // Turning points on the plateau-compressed stated sequence.
  const compressed: (StatedValue & { run: number })[] = [];
  for (const entry of stated) {
    const last = compressed[compressed.length - 1];
    if (last && last.value === entry.value) last.run += 1;
    else compressed.push({ ...entry, run: 1 });
  }
  const turningPoints: ChannelTurningPoint[] = [];
  let previousValue = compressed[0]?.value ?? 0;
  for (let i = 1; i < compressed.length - 1; i += 1) {
    const before = compressed[i].value - compressed[i - 1].value;
    const after = compressed[i + 1].value - compressed[i].value;
    if ((before > 0 && after < 0) || (before < 0 && after > 0)) {
      turningPoints.push({
        point: compressed[i].point,
        label: compressed[i].label,
        value: compressed[i].value,
        kind: before > 0 ? "peak" : "valley",
        plateauPoints: compressed[i].run,
        changeFromPrevious: round4(compressed[i].value - previousValue),
      });
      previousValue = compressed[i].value;
    }
  }

  const peakPoints = stated.filter((s) => s.value === max).map((s) => s.point);
  const valleyPoints = stated.filter((s) => s.value === min).map((s) => s.point);
  const firstPeakStatedIndex =
    max === null ? -1 : stated.findIndex((s) => s.value === max);
  const rawPeakPosition =
    stated.length < 2 || firstPeakStatedIndex < 0
      ? null
      : firstPeakStatedIndex / (stated.length - 1);
  const peakPosition =
    rawPeakPosition === null ? null : round4(rawPeakPosition);

  const lengthOf = (point: EnergyPoint, unit: LengthWeighted["unit"]) =>
    unit === "bars"
      ? point.bars
      : unit === "beats"
        ? point.beats
        : point.durationSeconds;
  const peakLengthPosition = {
    bars: null, beats: null, seconds: null,
  } as Record<"bars" | "beats" | "seconds", number | null>;
  const lengthWeighted: LengthWeighted[] = (
    ["bars", "beats", "seconds"] as const
  ).map((unit) => {
    const both = points.filter(
      (p) => channelValue(p, channel) !== null && lengthOf(p, unit) !== null,
    );
    const knownLength = round4(
      both.reduce((s, p) => s + (lengthOf(p, unit) ?? 0), 0),
    );
    const everyLength =
      points.length > 0 && points.every((p) => lengthOf(p, unit) !== null);
    const totalLength = everyLength
      ? round4(points.reduce((s, p) => s + (lengthOf(p, unit) ?? 0), 0))
      : null;
    const completeBoth =
      points.length > 0 && both.length === points.length;
    const area = completeBoth
      ? round4(
          points.reduce(
            (s, p) =>
              s + (channelValue(p, channel) ?? 0) * (lengthOf(p, unit) ?? 0),
            0,
          ),
        )
      : null;
    if (everyLength && totalLength !== null && totalLength > 0 &&
        peakPoints.length > 0) {
      const before = points
        .slice(0, peakPoints[0])
        .reduce((s, p) => s + (lengthOf(p, unit) ?? 0), 0);
      peakLengthPosition[unit] = round4(before / totalLength);
    }
    return {
      unit,
      pointsStatingBoth: both.length,
      knownLength,
      totalLength,
      mean:
        area === null || knownLength === 0
          ? null
          : round4(area / knownLength),
      area,
    };
  });

  const plateaus: ChannelPlateau[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const value = channelValue(points[i], channel);
    if (value === null) continue;
    const last = plateaus[plateaus.length - 1];
    if (last && last.value === value && last.toPoint === i - 1) {
      last.toPoint = i;
      last.length += 1;
    } else {
      plateaus.push({ fromPoint: i, toPoint: i, value, length: 1 });
    }
  }
  const heldPlateaus = plateaus.filter((p) => p.length >= 2);

  const halfAt = Math.floor(points.length / 2);
  const firstHalf = stated.filter((s) => s.point < halfAt).map((s) => s.value);
  const secondHalf = stated.filter((s) => s.point >= halfAt).map((s) => s.value);
  const firstMean = meanOf(firstHalf);
  const secondMean = meanOf(secondHalf);

  return {
    channel,
    unit: CHANNEL_UNIT[channel],
    stated: stated.length,
    unstated: points.length - stated.length,
    complete: points.length > 0 && stated.length === points.length,
    values: points.map((p) => channelValue(p, channel)),
    min,
    max,
    range,
    mean,
    median,
    spread,
    first: stated[0] ?? null,
    last: stated[stated.length - 1] ?? null,
    net:
      stated.length < 2
        ? null
        : round4(stated[stated.length - 1].value - stated[0].value),
    travel: round4(steps.reduce((s, step) => s + Math.abs(step.delta), 0)),
    shape: shapeOfValues(values),
    directionChanges,
    directions,
    adjacentDirections,
    stepCount: steps.length,
    steps: steps.slice(0, MAX_ENERGY_STEPS_LISTED),
    stepsTruncated: steps.length > MAX_ENERGY_STEPS_LISTED,
    largestRise:
      steps.length && Math.max(...steps.map((s) => s.delta)) > 0
        ? Math.max(...steps.map((s) => s.delta))
        : null,
    largestFall:
      steps.length && Math.min(...steps.map((s) => s.delta)) < 0
        ? Math.min(...steps.map((s) => s.delta))
        : null,
    largestSteps:
      largestAbs === null
        ? []
        : steps
            .filter((s) => Math.abs(s.delta) === largestAbs)
            .slice(0, MAX_ENERGY_STEPS_LISTED),
    turningPoints,
    peakPoints,
    valleyPoints,
    peakPosition,
    peakZone:
      stated.length === 0
        ? "none"
        : rawPeakPosition === null
          ? "only-stated"
          : rawPeakPosition < 1 / 3
            ? "early"
            : rawPeakPosition > 2 / 3
              ? "late"
              : "middle",
    peakLengthPosition,
    alternatingSteps:
      steps.length > 0 &&
      steps.every((s) => s.direction !== "same") &&
      steps.every(
        (s, i) => i === 0 || s.direction !== steps[i - 1].direction,
      ),
    plateaus: heldPlateaus,
    longestPlateau: heldPlateaus.length
      ? Math.max(...heldPlateaus.map((p) => p.length))
      : stated.length > 0
        ? 1
        : 0,
    halves: {
      firstMean,
      secondMean,
      difference:
        firstMean === null || secondMean === null
          ? null
          : round4(secondMean - firstMean),
      firstStated: firstHalf.length,
      secondStated: secondHalf.length,
    },
    lengthWeighted,
  };
}

/* ------------------------------------------------------------------ */
/* Dynamics detail                                                     */
/* ------------------------------------------------------------------ */

export interface MarkingUse {
  marking: string;
  step: number;
  count: number;
  /** Share of points stating a sustained marking. */
  share: number;
}

export interface HairpinReading {
  crescendoPoints: number[];
  diminuendoPoints: number[];
  /**
   * What the next stated sustained marking does after a hairpin,
   * counted as observation: a crescendo followed by a higher
   * marking, the same marking, a lower one, or no later marking.
   */
  afterCrescendo: { higher: number; same: number; lower: number; noneStated: number };
  afterDiminuendo: { higher: number; same: number; lower: number; noneStated: number };
}

export interface DynamicsReading {
  markingUse: MarkingUse[];
  /** Marking-to-marking moves between consecutive stated markings. */
  transitions: { from: string; to: string; count: number }[];
  transitionCount: number;
  hairpins: HairpinReading;
  accentUse: { marking: string; count: number; points: number[] }[];
  /** Points stating a hairpin or accent but no sustained marking. */
  gestureOnlyPoints: number[];
}

function buildDynamics(points: readonly EnergyPoint[]): DynamicsReading {
  const stated = points.filter((p) => p.dynamics !== null);
  const byMarking = new Map<string, MarkingUse>();
  for (const point of stated) {
    const marking = point.dynamics ?? "";
    const use = byMarking.get(marking);
    if (use) use.count += 1;
    else {
      byMarking.set(marking, {
        marking, step: point.dynamicsStep ?? 0, count: 1, share: 0,
      });
    }
  }
  const markingUse = [...byMarking.values()].sort((a, b) => a.step - b.step);
  for (const use of markingUse) {
    use.share = stated.length === 0 ? 0 : round4(use.count / stated.length);
  }
  const transitionCounts = new Map<string, number>();
  for (let i = 1; i < stated.length; i += 1) {
    const key = `${stated[i - 1].dynamics}→${stated[i].dynamics}`;
    transitionCounts.set(key, (transitionCounts.get(key) ?? 0) + 1);
  }
  const transitions = [...transitionCounts.entries()]
    .map(([key, count]) => {
      const [from, to] = key.split("→");
      return { from, to, count };
    })
    .sort(
      (a, b) =>
        (DYNAMICS_STEP[a.from] ?? 0) - (DYNAMICS_STEP[b.from] ?? 0) ||
        (DYNAMICS_STEP[a.to] ?? 0) - (DYNAMICS_STEP[b.to] ?? 0),
    );

  const after = (hairpin: Hairpin) => {
    const counts = { higher: 0, same: 0, lower: 0, noneStated: 0 };
    points.forEach((point, i) => {
      if (point.hairpin !== hairpin) return;
      const next = points
        .slice(i + 1)
        .find((p) => p.dynamicsStep !== null);
      if (point.dynamicsStep === null || !next || next.dynamicsStep === null) {
        counts.noneStated += 1;
      } else if (next.dynamicsStep > point.dynamicsStep) counts.higher += 1;
      else if (next.dynamicsStep < point.dynamicsStep) counts.lower += 1;
      else counts.same += 1;
    });
    return counts;
  };

  const accentMap = new Map<string, { marking: string; count: number; points: number[] }>();
  points.forEach((point, i) => {
    for (const accent of point.accents) {
      const use = accentMap.get(accent);
      if (use) {
        use.count += 1;
        use.points.push(i);
      } else {
        accentMap.set(accent, { marking: accent, count: 1, points: [i] });
      }
    }
  });

  return {
    markingUse,
    transitions: transitions.slice(0, MAX_ENERGY_STEPS_LISTED),
    transitionCount: transitions.length,
    hairpins: {
      crescendoPoints: points.flatMap((p, i) =>
        p.hairpin === "crescendo" ? [i] : [],
      ),
      diminuendoPoints: points.flatMap((p, i) =>
        p.hairpin === "diminuendo" ? [i] : [],
      ),
      afterCrescendo: after("crescendo"),
      afterDiminuendo: after("diminuendo"),
    },
    accentUse: [...accentMap.values()].sort((a, b) =>
      a.marking.localeCompare(b.marking),
    ),
    gestureOnlyPoints: points.flatMap((p, i) =>
      p.dynamics === null && (p.hairpin !== null || p.accents.length > 0)
        ? [i]
        : [],
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Channels against each other                                         */
/* ------------------------------------------------------------------ */

export interface ChannelPair {
  a: EnergyChannel;
  b: EnergyChannel;
  /** Points stating both channels. */
  pairedPoints: number;
  /**
   * Adjacent point pairs where both channels are stated at both
   * ends, so both moves are read over the same step.
   */
  pairedSteps: number;
  sameDirection: number;
  oppositeDirection: number;
  oneFlat: number;
  bothFlat: number;
  /**
   * Pearson correlation of the paired stated values, where at
   * least three points state both and both channels vary. It
   * describes co-variation of the stated numbers; it claims no
   * cause and no combined energy value is derived from it.
   */
  correlation: number | null;
}

function buildPairs(points: readonly EnergyPoint[]): ChannelPair[] {
  const pairs: ChannelPair[] = [];
  for (let x = 0; x < ENERGY_CHANNELS.length; x += 1) {
    for (let y = x + 1; y < ENERGY_CHANNELS.length; y += 1) {
      const a = ENERGY_CHANNELS[x];
      const b = ENERGY_CHANNELS[y];
      const paired: { a: number; b: number }[] = [];
      let pairedSteps = 0;
      let sameDirection = 0;
      let oppositeDirection = 0;
      let oneFlat = 0;
      let bothFlat = 0;
      points.forEach((point, i) => {
        const av = channelValue(point, a);
        const bv = channelValue(point, b);
        if (av !== null && bv !== null) paired.push({ a: av, b: bv });
        const next = points[i + 1];
        if (!next || av === null || bv === null) return;
        const aNext = channelValue(next, a);
        const bNext = channelValue(next, b);
        if (aNext === null || bNext === null) return;
        pairedSteps += 1;
        const aDelta = aNext - av;
        const bDelta = bNext - bv;
        if (aDelta === 0 && bDelta === 0) bothFlat += 1;
        else if (aDelta === 0 || bDelta === 0) oneFlat += 1;
        else if (Math.sign(aDelta) === Math.sign(bDelta)) sameDirection += 1;
        else oppositeDirection += 1;
      });
      let correlation: number | null = null;
      if (paired.length >= 3) {
        const aMean = paired.reduce((s, p) => s + p.a, 0) / paired.length;
        const bMean = paired.reduce((s, p) => s + p.b, 0) / paired.length;
        const numerator = paired.reduce(
          (s, p) => s + (p.a - aMean) * (p.b - bMean),
          0,
        );
        const denominator = Math.sqrt(
          paired.reduce((s, p) => s + (p.a - aMean) ** 2, 0) *
            paired.reduce((s, p) => s + (p.b - bMean) ** 2, 0),
        );
        if (denominator > 0) correlation = round4(numerator / denominator);
      }
      pairs.push({
        a, b,
        pairedPoints: paired.length,
        pairedSteps,
        sameDirection,
        oppositeDirection,
        oneFlat,
        bothFlat,
        correlation,
      });
    }
  }
  return pairs;
}

/* ------------------------------------------------------------------ */
/* Groups by label and kind; delivery and instrument uses              */
/* ------------------------------------------------------------------ */

export interface GroupChannelSummary {
  stated: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  first: number | null;
  last: number | null;
  /** Last stated minus first stated within the group. */
  net: number | null;
}

export interface EnergyGroup {
  /** Label key or kind name the points were grouped by. */
  key: string;
  /** First written label in the group, for display. */
  label: string;
  kind: SectionKindName;
  count: number;
  points: number[];
  energy: GroupChannelSummary;
  dynamics: GroupChannelSummary;
}

function groupSummary(
  points: readonly EnergyPoint[],
  channel: EnergyChannel,
): GroupChannelSummary {
  const values = points
    .map((p) => channelValue(p, channel))
    .filter((v): v is number => v !== null);
  return {
    stated: values.length,
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null,
    mean: meanOf(values),
    first: values[0] ?? null,
    last: values[values.length - 1] ?? null,
    net:
      values.length < 2
        ? null
        : round4(values[values.length - 1] - values[0]),
  };
}

function buildGroups(
  points: readonly EnergyPoint[],
  by: "label" | "kind",
): { groups: EnergyGroup[]; groupCount: number; truncated: boolean } {
  const map = new Map<string, { points: EnergyPoint[]; positions: number[] }>();
  points.forEach((point, i) => {
    const key =
      by === "label"
        ? point.labelKey
        : point.kind === "custom" || point.kind === "unlabeled"
          ? `${point.kind}:${point.labelKey}`
          : point.kind;
    const group = map.get(key);
    if (group) {
      group.points.push(point);
      group.positions.push(i);
    } else {
      map.set(key, { points: [point], positions: [i] });
    }
  });
  // First-appearance order: a reading order, stated here, not a
  // ranking of labels or kinds.
  const groups = [...map.entries()].map(([key, group]) => ({
    key,
    label: group.points[0].label,
    kind: group.points[0].kind,
    count: group.points.length,
    points: group.positions,
    energy: groupSummary(group.points, "energy"),
    dynamics: groupSummary(group.points, "dynamics"),
  }));
  return {
    groups: groups.slice(0, MAX_ENERGY_GROUPS_LISTED),
    groupCount: groups.length,
    truncated: groups.length > MAX_ENERGY_GROUPS_LISTED,
  };
}

export interface WordUse {
  /** First written form, kept verbatim. */
  word: string;
  count: number;
  /** Share of points stating any word of this kind. */
  share: number;
  points: number[];
}

function buildWordUses(
  points: readonly EnergyPoint[],
  pick: (point: EnergyPoint) => string[],
): { uses: WordUse[]; useCount: number; truncated: boolean; statingPoints: number } {
  const map = new Map<string, WordUse>();
  let statingPoints = 0;
  points.forEach((point, i) => {
    const words = pick(point);
    if (words.length > 0) statingPoints += 1;
    for (const word of words) {
      const key = word.toLowerCase();
      const use = map.get(key);
      if (use) {
        use.count += 1;
        use.points.push(i);
      } else {
        map.set(key, { word, count: 1, share: 0, points: [i] });
      }
    }
  });
  const uses = [...map.values()].sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word),
  );
  for (const use of uses) {
    use.share = statingPoints === 0 ? 0 : round4(use.count / statingPoints);
  }
  return {
    uses: uses.slice(0, MAX_ENERGY_USES_LISTED),
    useCount: uses.length,
    truncated: uses.length > MAX_ENERGY_USES_LISTED,
    statingPoints,
  };
}

/* ------------------------------------------------------------------ */
/* The stated numeric scale                                            */
/* ------------------------------------------------------------------ */

export interface ScaleReading {
  /** Stated scale ends; null where the scale was not stated. */
  scaleMin: number | null;
  scaleMax: number | null;
  /** Stated values below / above the stated scale, kept as written. */
  belowScale: number;
  aboveScale: number;
  /** Where the first / last stated value sits across the scale. */
  firstShareOfScale: number | null;
  lastShareOfScale: number | null;
  /** Observed range as a share of the stated scale's span. */
  observedRangeShareOfScale: number | null;
}

function buildScale(
  arc: ChannelArc,
  scaleMin: number | null,
  scaleMax: number | null,
): ScaleReading {
  const stated = arc.values.filter((v): v is number => v !== null);
  const span =
    scaleMin === null || scaleMax === null ? null : scaleMax - scaleMin;
  const share = (value: number | undefined): number | null =>
    value === undefined || span === null || span === 0 || scaleMin === null
      ? null
      : round4((value - scaleMin) / span);
  return {
    scaleMin,
    scaleMax,
    belowScale:
      scaleMin === null ? 0 : stated.filter((v) => v < scaleMin).length,
    aboveScale:
      scaleMax === null ? 0 : stated.filter((v) => v > scaleMax).length,
    firstShareOfScale: share(stated[0]),
    lastShareOfScale: share(stated[stated.length - 1]),
    observedRangeShareOfScale:
      arc.range === null || span === null || span === 0
        ? null
        : round4(arc.range / span),
  };
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export interface NamedEnergyShape {
  id: string;
  name: string;
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named shapes this module can recognize, each by an exact
 * definition over the subject channel's stated values (the numeric
 * channel where stated, else dynamics) unless the definition names
 * another channel. A match names a shape the stated values have;
 * traditions draw these boundaries differently, and every match is
 * listed.
 */
export const NAMED_ENERGY_SHAPES: readonly NamedEnergyShape[] = [
  { id: "single-stated-point", name: "single stated point",
    description: "the subject channel is stated once, with no step to read" },
  { id: "static-throughout", name: "static throughout",
    description: "at least two stated values, all the same" },
  { id: "rising-throughout", name: "rising throughout",
    description: "every step between stated values rises" },
  { id: "falling-throughout", name: "falling throughout",
    description: "every step between stated values falls" },
  { id: "arch", name: "arch",
    description: "stated values rise, then fall, with one change of direction" },
  { id: "valley", name: "valley",
    description: "stated values fall, then rise, with one change of direction" },
  { id: "undulating", name: "undulating",
    description: "stated values change direction more than once" },
  { id: "peak-at-opening", name: "peak at the opening",
    description: "the first stated value is the highest stated value" },
  { id: "peak-at-close", name: "peak at the close",
    description: "the last stated value is the highest stated value" },
  { id: "peak-in-middle-third", name: "peak in the middle third",
    description: "the first highest stated value falls in the middle third of the stated sequence" },
  { id: "plateau-at-peak", name: "plateau at the peak",
    description: "the highest value is held across at least two consecutive points" },
  { id: "sudden-step", name: "sudden step",
    description: "one step covers at least the stated sudden-step share of the observed range" },
  { id: "gradual-staircase", name: "gradual staircase",
    description: "at least four stated values moving one way throughout, no step covering more than half the observed range" },
  { id: "alternating", name: "alternating",
    description: "at least four stated values, every step reversing the previous step's direction" },
  { id: "return-to-opening-value", name: "return to the opening value",
    description: "first and last stated values match while the range between them is not zero" },
  { id: "ends-higher", name: "ends higher",
    description: "the last stated value sits above the first" },
  { id: "ends-lower", name: "ends lower",
    description: "the last stated value sits below the first" },
  { id: "dynamics-only-arc", name: "dynamics-only arc",
    description: "no numeric energy is stated and at least two dynamics markings are" },
  { id: "channels-move-together", name: "channels move together",
    description: "some pair of channels moves the same direction at every one of at least two shared steps" },
  { id: "channels-move-opposite", name: "channels move opposite",
    description: "some pair of channels moves opposite directions at every one of at least two shared steps" },
  { id: "crescendo-followed-by-higher", name: "crescendo followed by a higher marking",
    description: "a crescendo point's next stated marking sits above its own" },
  { id: "diminuendo-followed-by-lower", name: "diminuendo followed by a lower marking",
    description: "a diminuendo point's next stated marking sits below its own" },
];

function buildShapes(
  subject: ChannelArc | null,
  arcs: Record<EnergyChannel, ChannelArc>,
  pairs: readonly ChannelPair[],
  dynamics: DynamicsReading,
  suddenStepShare: number,
): NamedEnergyShape[] {
  const matches = new Set<string>();
  if (subject !== null && subject.stated > 0) {
    const values = subject.values.filter((v): v is number => v !== null);
    if (subject.stated === 1) matches.add("single-stated-point");
    if (subject.shape === "static") matches.add("static-throughout");
    if (subject.shape === "rising") matches.add("rising-throughout");
    if (subject.shape === "falling") matches.add("falling-throughout");
    if (subject.shape === "arch") matches.add("arch");
    if (subject.shape === "valley") matches.add("valley");
    if (subject.shape === "undulating") matches.add("undulating");
    if (subject.stated >= 2 && subject.max !== null) {
      if (values[0] === subject.max) matches.add("peak-at-opening");
      if (values[values.length - 1] === subject.max) {
        matches.add("peak-at-close");
      }
      if (subject.peakZone === "middle") matches.add("peak-in-middle-third");
      if (
        subject.plateaus.some(
          (p) => p.value === subject.max && p.length >= 2,
        )
      ) {
        matches.add("plateau-at-peak");
      }
      if (
        subject.range !== null &&
        subject.range > 0 &&
        subject.largestSteps.some(
          (s) =>
            s.shareOfObservedRange !== null &&
            s.shareOfObservedRange >= suddenStepShare,
        )
      ) {
        matches.add("sudden-step");
      }
      if (
        subject.stated >= 4 &&
        (subject.shape === "rising" || subject.shape === "falling") &&
        subject.largestSteps.every(
          (s) =>
            s.shareOfObservedRange !== null && s.shareOfObservedRange <= 0.5,
        )
      ) {
        matches.add("gradual-staircase");
      }
      if (subject.stated >= 4 && subject.alternatingSteps) {
        matches.add("alternating");
      }
      if (
        values[0] === values[values.length - 1] &&
        subject.range !== null &&
        subject.range > 0
      ) {
        matches.add("return-to-opening-value");
      }
      if (subject.net !== null && subject.net > 0) matches.add("ends-higher");
      if (subject.net !== null && subject.net < 0) matches.add("ends-lower");
    }
  }
  if (arcs.energy.stated === 0 && arcs.dynamics.stated >= 2) {
    matches.add("dynamics-only-arc");
  }
  if (
    pairs.some(
      (p) => p.pairedSteps >= 2 && p.sameDirection === p.pairedSteps,
    )
  ) {
    matches.add("channels-move-together");
  }
  if (
    pairs.some(
      (p) => p.pairedSteps >= 2 && p.oppositeDirection === p.pairedSteps,
    )
  ) {
    matches.add("channels-move-opposite");
  }
  if (dynamics.hairpins.afterCrescendo.higher > 0) {
    matches.add("crescendo-followed-by-higher");
  }
  if (dynamics.hairpins.afterDiminuendo.lower > 0) {
    matches.add("diminuendo-followed-by-lower");
  }
  return NAMED_ENERGY_SHAPES.filter((shape) => matches.has(shape.id));
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface EnergyReading {
  /** Points the caller supplied, before any cap. */
  requestedPoints: number;
  truncated: boolean;
  points: EnergyPoint[];
  unread: UnreadEnergyInput[];
  pointCount: number;
  /** Points as played when stated repeats are expanded. */
  expandedPointCount: number;
  distinctLabels: number;
  distinctKinds: number;
  /** One arc per channel, each read only where stated. */
  channels: Record<EnergyChannel, ChannelArc>;
  /**
   * Channel the named shapes and the label describe: the numeric
   * channel where any value is stated, else dynamics where any
   * marking is stated, else null.
   */
  subjectChannel: "energy" | "dynamics" | null;
  scale: ScaleReading;
  dynamics: DynamicsReading;
  /** Every channel pair, in channel order. */
  pairs: ChannelPair[];
  byLabel: { groups: EnergyGroup[]; groupCount: number; truncated: boolean };
  byKind: { groups: EnergyGroup[]; groupCount: number; truncated: boolean };
  deliveryUses: {
    uses: WordUse[]; useCount: number; truncated: boolean;
    statingPoints: number;
  };
  instrumentUses: {
    uses: WordUse[]; useCount: number; truncated: boolean;
    statingPoints: number;
  };
  /** Named shapes matched exactly, all of them. */
  namedShapes: NamedEnergyShape[];
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeEnergy(
  input: readonly EnergyInput[] | string,
  options: EnergyOptions = {},
): EnergyReading {
  const { points, unread, assumptions, truncated, requestedPoints } =
    normalize(input);
  const allAssumptions = [...assumptions];

  let scaleMin: number | null = null;
  let scaleMax: number | null = null;
  if (options.scaleMin !== undefined || options.scaleMax !== undefined) {
    if (
      options.scaleMin !== undefined &&
      options.scaleMax !== undefined &&
      Number.isFinite(options.scaleMin) &&
      Number.isFinite(options.scaleMax) &&
      options.scaleMax > options.scaleMin
    ) {
      scaleMin = options.scaleMin;
      scaleMax = options.scaleMax;
    } else {
      allAssumptions.push(
        "The numeric scale needs both ends stated with the high end " +
          "above the low end; the half-stated scale was set aside and " +
          "values stay on the writer's own scale as written.",
      );
    }
  }
  let suddenStepShare = 0.5;
  if (options.suddenStepShare !== undefined) {
    if (
      Number.isFinite(options.suddenStepShare) &&
      options.suddenStepShare > 0 &&
      options.suddenStepShare <= 1
    ) {
      suddenStepShare = options.suddenStepShare;
    } else {
      allAssumptions.push(
        "The sudden-step share sits outside (0, 1] and was set aside; " +
          "the stated default of half the observed range was read.",
      );
    }
  }

  const channels = Object.fromEntries(
    ENERGY_CHANNELS.map((channel) => [channel, buildArc(points, channel)]),
  ) as Record<EnergyChannel, ChannelArc>;
  const subjectChannel: EnergyReading["subjectChannel"] =
    channels.energy.stated > 0
      ? "energy"
      : channels.dynamics.stated > 0
        ? "dynamics"
        : null;
  const subject = subjectChannel === null ? null : channels[subjectChannel];

  for (const channel of ENERGY_CHANNELS) {
    const arc = channels[channel];
    if (arc.stated > 0 && !arc.complete) {
      allAssumptions.push(
        `The ${channel} channel is stated for ${arc.stated} of ` +
          `${points.length} points; its arc reads the stated values in ` +
          "order and fills in none of the rest.",
      );
    }
  }
  if (scaleMin === null && channels.energy.stated > 0) {
    allAssumptions.push(
      "No numeric scale ends were stated, so energy values stay in " +
        "the writer's own units and step shares are shares of the " +
        "observed range.",
    );
  }
  const scale = buildScale(channels.energy, scaleMin, scaleMax);
  if (scale.belowScale > 0 || scale.aboveScale > 0) {
    allAssumptions.push(
      `${scale.belowScale + scale.aboveScale} stated energy ` +
        `${scale.belowScale + scale.aboveScale === 1 ? "value sits" : "values sit"} ` +
        "outside the stated scale and are kept as written, not clipped.",
    );
  }
  if (points.some((p) => p.registerSource === "low-high-midpoint")) {
    allAssumptions.push(
      "Register reads the midpoint of stated low/high pitches where " +
        "no mean pitch was stated; the span beside it is the stated " +
        "distance between those pitches.",
    );
  }
  if (points.some((p) => p.kind === "custom")) {
    allAssumptions.push(
      "Custom labels keep their own identity in the kind grouping; " +
        "no kind was guessed for them, and no label states an energy " +
        "value on its own.",
    );
  }

  const dynamics = buildDynamics(points);
  const pairs = buildPairs(points);
  const namedShapes = buildShapes(
    subject, channels, pairs, dynamics, suddenStepShare,
  );
  const expandedPointCount = points.reduce(
    (sum, p) => sum + p.repeatCount,
    0,
  );

  const subjectText =
    subject === null
      ? "no numeric energy or dynamics marking stated"
      : subjectChannel === "energy"
        ? `numeric energy stated at ${subject.stated} of ${points.length} ` +
          `points, ${subject.min} to ${subject.max} on the writer's scale, ` +
          `${subject.shape} in shape`
        : `dynamics stated at ${subject.stated} of ${points.length} points, ` +
          `${dynamicsAtStep(subject.min ?? 0) ?? subject.min} to ` +
          `${dynamicsAtStep(subject.max ?? 0) ?? subject.max}, ` +
          `${subject.shape} in shape`;
  const label =
    points.length === 0
      ? "No energy points to read; unread input is counted as given."
      : `${points.length} ${points.length === 1 ? "point" : "points"} with ` +
        subjectText +
        (namedShapes.length > 0
          ? `; the arc matches ${namedShapes.map((s) => s.name).join(", ")}`
          : "") +
        "; the energy is described, not graded.";

  return {
    requestedPoints,
    truncated,
    points,
    unread,
    pointCount: points.length,
    expandedPointCount,
    distinctLabels: new Set(points.map((p) => p.labelKey)).size,
    distinctKinds: new Set(
      points.map((p) =>
        p.kind === "custom" || p.kind === "unlabeled"
          ? `${p.kind}:${p.labelKey}`
          : p.kind,
      ),
    ).size,
    channels,
    subjectChannel,
    scale,
    dynamics,
    pairs,
    byLabel: buildGroups(points, "label"),
    byKind: buildGroups(points, "kind"),
    deliveryUses: buildWordUses(points, (p) =>
      p.delivery === null ? [] : [p.delivery],
    ),
    instrumentUses: buildWordUses(points, (p) => p.instruments),
    namedShapes,
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeEnergy. */
export const describeEnergyArc = describeEnergy;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedEnergy {
  points: EnergyPointObject[];
  unread: UnreadEnergyInput[];
  /** True when an expansion listed fewer points than it counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(point: EnergyPoint): EnergyPointObject {
  const object: EnergyPointObject = {};
  if (point.label !== "(unlabeled)") object.label = point.label;
  if (point.kindSource === "stated") object.kind = point.kind;
  if (point.energy !== null) object.energy = point.energy;
  if (point.dynamics !== null) object.dynamics = point.dynamics;
  if (point.hairpin !== null) object.hairpin = point.hairpin;
  if (point.accents.length > 0) object.accents = [...point.accents];
  if (point.bpm !== null) object.bpm = point.bpm;
  if (point.instruments.length > 0) object.instruments = [...point.instruments];
  else if (point.layers !== null) object.layers = point.layers;
  if (point.density !== null) object.density = point.density;
  if (point.registerSource === "stated-mean" && point.registerMidi !== null) {
    object.registerMidi = point.registerMidi;
  }
  if (point.lowMidi !== null) object.lowMidi = point.lowMidi;
  if (point.highMidi !== null) object.highMidi = point.highMidi;
  if (point.delivery !== null) object.delivery = point.delivery;
  if (point.bars !== null) object.bars = point.bars;
  if (point.beats !== null) object.beats = point.beats;
  if (point.durationSeconds !== null) {
    object.durationSeconds = point.durationSeconds;
  }
  if (point.repeatCount !== 1) object.repeatCount = point.repeatCount;
  return object;
}

/**
 * Expand stated repeats into the played sequence: "Chorus x2"
 * becomes two chorus points, each without a repeat of its own.
 * Listing is capped; the description carries the exact count.
 */
export function expandEnergyRepeats(
  input: readonly EnergyInput[] | string,
): TransformedEnergy {
  const { points, unread } = normalize(input);
  const expandedCount = points.reduce((sum, p) => sum + p.repeatCount, 0);
  const expanded: EnergyPointObject[] = [];
  for (const point of points) {
    for (
      let play = 0;
      play < point.repeatCount &&
      expanded.length < MAX_EXPANDED_ENERGY_POINTS;
      play += 1
    ) {
      const object = toObject(point);
      delete object.repeatCount;
      expanded.push(object);
    }
  }
  return {
    points: expanded,
    unread,
    truncated: expandedCount > expanded.length,
    description:
      `Expanded stated repeats into ${expandedCount} played ` +
      `${expandedCount === 1 ? "point" : "points"}` +
      (expandedCount > expanded.length
        ? `, listing the first ${expanded.length}`
        : "") +
      "; each play carries the written point's stated marks.",
  };
}

/** Read the points back to front, marks carried with their points. */
export function reverseEnergy(
  input: readonly EnergyInput[] | string,
): TransformedEnergy {
  const { points, unread } = normalize(input);
  return {
    points: [...points].reverse().map(toObject),
    unread,
    truncated: false,
    description:
      `Reversed ${points.length} ${points.length === 1 ? "point" : "points"}; ` +
      "each point keeps its stated marks, so the arc reads close to opening.",
  };
}

/**
 * Move the numeric channel from one stated scale to another by a
 * straight-line map: a value at fromMin lands at toMin, a value at
 * fromMax lands at toMax, and values outside the from-scale land
 * outside the to-scale by the same proportion, kept rather than
 * clipped. Dynamics and every other channel are carried as
 * written; they are not converted into numbers here.
 */
export function rescaleEnergy(
  input: readonly EnergyInput[] | string,
  fromMin: number,
  fromMax: number,
  toMin: number,
  toMax: number,
): TransformedEnergy {
  const { points, unread } = normalize(input);
  const usable =
    [fromMin, fromMax, toMin, toMax].every(Number.isFinite) &&
    fromMax !== fromMin &&
    toMax !== toMin;
  if (!usable) {
    return {
      points: points.map(toObject),
      unread,
      truncated: false,
      description:
        "The rescale needs two stated scales with distinct ends; the " +
        "points are carried as written and no value was moved.",
    };
  }
  const moved = points.map((point) => {
    const object = toObject(point);
    if (point.energy !== null) {
      object.energy = round4(
        toMin +
          ((point.energy - fromMin) / (fromMax - fromMin)) * (toMax - toMin),
      );
    }
    return object;
  });
  const stated = points.filter((p) => p.energy !== null).length;
  return {
    points: moved,
    unread,
    truncated: false,
    description:
      `Rescaled ${stated} stated numeric ${stated === 1 ? "value" : "values"} ` +
      `from the ${fromMin}–${fromMax} scale to the ${toMin}–${toMax} scale ` +
      "by a straight-line map; dynamics and other channels are carried " +
      "as written.",
  };
}

export interface EnergyComparison {
  pointCounts: { a: number; b: number };
  samePointCount: boolean;
  /** Positions where both readings state a numeric value. */
  pairedEnergyPoints: number;
  /** b minus a at each paired position, in order. */
  energyDifferences: number[] | null;
  meanAbsEnergyDifference: number | null;
  /** True only where both numeric channels are complete and equal. */
  identicalEnergyValues: boolean;
  pairedDynamicsPoints: number;
  /** Marking-step differences, b minus a, at paired positions. */
  dynamicsStepDifferences: number[] | null;
  identicalDynamicsMarkings: boolean;
  shapes: { a: EnergyShape; b: EnergyShape; sameShape: boolean };
  subjectChannels: {
    a: EnergyReading["subjectChannel"];
    b: EnergyReading["subjectChannel"];
  };
  peakPositions: { a: number | null; b: number | null };
  /** One descriptive sentence; names counts, no verdict. */
  label: string;
}

export function compareEnergy(
  a: readonly EnergyInput[] | string,
  b: readonly EnergyInput[] | string,
): EnergyComparison {
  const readingA = describeEnergy(a);
  const readingB = describeEnergy(b);
  const pairedDifferences = (
    channel: EnergyChannel,
  ): { paired: number; differences: number[] | null } => {
    if (readingA.pointCount !== readingB.pointCount) {
      let paired = 0;
      const shorter = Math.min(readingA.pointCount, readingB.pointCount);
      for (let i = 0; i < shorter; i += 1) {
        if (
          readingA.channels[channel].values[i] !== null &&
          readingB.channels[channel].values[i] !== null
        ) {
          paired += 1;
        }
      }
      return { paired, differences: null };
    }
    const differences: number[] = [];
    readingA.channels[channel].values.forEach((value, i) => {
      const other = readingB.channels[channel].values[i];
      if (value !== null && other !== null) {
        differences.push(round4(other - value));
      }
    });
    return { paired: differences.length, differences };
  };
  const energy = pairedDifferences("energy");
  const dynamics = pairedDifferences("dynamics");
  const identical = (channel: EnergyChannel): boolean =>
    readingA.pointCount > 0 &&
    readingA.pointCount === readingB.pointCount &&
    readingA.channels[channel].complete &&
    readingB.channels[channel].complete &&
    readingA.channels[channel].values.every(
      (value, i) => value === readingB.channels[channel].values[i],
    );
  const shapeOf = (reading: EnergyReading): EnergyShape =>
    reading.subjectChannel === null
      ? "none"
      : reading.channels[reading.subjectChannel].shape;
  const shapes = {
    a: shapeOf(readingA),
    b: shapeOf(readingB),
    sameShape: shapeOf(readingA) === shapeOf(readingB),
  };
  const label =
    readingA.pointCount !== readingB.pointCount
      ? `${readingA.pointCount} points against ${readingB.pointCount}; ` +
        "positions past the shorter reading are not paired, and the " +
        "arcs are described, not graded."
      : `${readingA.pointCount} points each, numeric values paired at ` +
        `${energy.paired} positions and dynamics at ${dynamics.paired}; ` +
        `shapes read ${shapes.a} and ${shapes.b}, described, not graded.`;
  return {
    pointCounts: { a: readingA.pointCount, b: readingB.pointCount },
    samePointCount: readingA.pointCount === readingB.pointCount,
    pairedEnergyPoints: energy.paired,
    energyDifferences: energy.differences,
    meanAbsEnergyDifference:
      energy.differences === null || energy.differences.length === 0
        ? null
        : round4(
            energy.differences.reduce((s, d) => s + Math.abs(d), 0) /
              energy.differences.length,
          ),
    identicalEnergyValues: identical("energy"),
    pairedDynamicsPoints: dynamics.paired,
    dynamicsStepDifferences: dynamics.differences,
    identicalDynamicsMarkings: identical("dynamics"),
    shapes,
    subjectChannels: {
      a: readingA.subjectChannel,
      b: readingB.subjectChannel,
    },
    peakPositions: {
      a:
        readingA.subjectChannel === null
          ? null
          : readingA.channels[readingA.subjectChannel].peakPosition,
      b:
        readingB.subjectChannel === null
          ? null
          : readingB.channels[readingB.subjectChannel].peakPosition,
    },
    label,
  };
}
