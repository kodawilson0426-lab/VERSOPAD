/*
 * VersoPad weather depth (wave 26, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the weather the writer declared on journal
 * entries: the conditions and sky they marked, the temperature they
 * stated (a number in its stated unit, a stated range, or their own
 * word for it), small markers noted beside it, conditions declared
 * together, the order of condition marks through entries, runs and
 * quiet gaps between days that carry a weather mark, breadth across
 * months and years, recent windows beside the windows before them,
 * and returns to declaring a condition after a quiet stretch.
 *
 * Writer-declared only, by design:
 * - Weather exists here only when the writer marked it: a `weather` /
 *   `declaredWeather` / `weatherCondition(s)` / `sky` /
 *   `declaredSky` / `weatherSky` / `temp` / `temperature` /
 *   `declaredTemp` / `feelsLike` / `weatherMarker(s)` field, or a
 *   `weather:` / `condition:` / `sky:` / `temp:` / `temperature:` /
 *   `feels-like:` / `weather-marker:` tag. Titles and body text are
 *   NEVER scanned: an entry describing a downpour, with no mark, is
 *   an unmarked entry here, whatever it describes. A bare tag like
 *   `rain` is an ordinary tag, not a weather mark — only the
 *   namespaced spellings above count.
 * - No location, ever. This module reads no coordinates, no
 *   addresses, no device location, and no forecast or weather
 *   service; a time zone only decides which local day and hour an
 *   entry falls on. Extra fields a caller passes (latitude, city,
 *   …) are ignored, not copied into any result. Nothing here says
 *   what the weather actually was — only what the writer declared.
 * - Conditions, sky, and temperature are separate declarations and
 *   none is derived from another: `weather:sunny` sets no sky,
 *   `sky:clear` sets no condition, and a stated temperature implies
 *   no condition. A small alias table folds obvious spellings
 *   ("raining" reads as rain, "chilly" as the cool band); a word
 *   outside the table is kept as a custom value, counted as
 *   written, never guessed at and never dropped.
 * - Temperature is kept exactly as declared. A number stays in its
 *   stated unit and is never converted; summaries are per unit, so
 *   Fahrenheit and Celsius figures are never averaged together. A
 *   number with no stated unit keeps its value and gets no band —
 *   the unit is not guessed. Bands are plain arithmetic groupings
 *   of a declared number in its declared unit (thresholds stated in
 *   WEATHER_TEMP_BANDS), or the writer's own band word kept as
 *   declared. A stated range keeps both ends; it is banded only
 *   when both ends fall in one band.
 * - Cross-reads need both sides declared. The season cross-read
 *   uses only a season the writer stated on the same entry (the
 *   seasonDepth marks) — never the calendar season of the date, so
 *   a January entry with no season mark contributes to no season
 *   row. Mood and energy beside weather are likewise writer marks
 *   on the same entry: co-occurrence counts with sample sizes,
 *   never a cause, and never a health claim in either direction.
 * - Nothing here judges the weather or the writing. There is no
 *   score, no ranking of conditions, no notion of good or bad
 *   weather for writing, and no claim about what any weather does
 *   to the writer. The order of condition marks describes the
 *   order of marks, not how the sky actually changed between
 *   entries.
 * - No schedule and nothing to keep up: declared days add up and
 *   stay counted, a quiet stretch with no weather mark subtracts
 *   nothing, and declaring again after a long gap is counted as a
 *   return. A run is consecutive calendar days each carrying a
 *   weather mark — a description of the marks, not a target.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its
 *   weather marks, tags, and text are never read, and every
 *   exclusion is counted and stated in the returned label, never
 *   silent.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of entries is described as a handful of entries,
 *   not dressed up as a pattern.
 */

import {
  addDays,
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
} from "./journal";
import {
  extractWriterMoodEnergy,
  normalizeMoodLabel,
} from "./journalDepth2";
import {
  extractSeasonMarks,
  SEASON_KIND_LABELS,
  SEASON_KINDS,
  type SeasonEntry,
  type SeasonKind,
} from "./seasonDepth";

export const WEATHER_DEPTH_DISCLAIMER =
  "These patterns only arrange the weather marks you declared yourself — " +
  "conditions, sky, and temperatures on your entries. They do not read " +
  "your entries for weather, use your location, or say what any weather does.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const WEATHER_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown condition traces; most-declared kept. */
export const WEATHER_DEPTH_DEFAULT_MAX_CONDITIONS = 48;
/** Default safety cap on shown labels (markers, moods, …). */
export const WEATHER_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before declaring again counts as a return. */
export const WEATHER_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const WEATHER_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Conditions declared on a single entry at most; extras are counted. */
const MAX_CONDITIONS_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (markers can be short phrases). */
const MAX_WEATHER_LABEL_LENGTH = 60;
/** Safety caps on shown month / route / return / matrix rows. */
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_MATRIX_ROWS = 96;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's weather label: lowercase, spaces and
 * underscores become hyphens, a leading `#` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "sea-mist" and "mist" stay two labels until
 * the writer uses one spelling.
 */
export function normalizeWeatherLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_WEATHER_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("partly-cloudy" reads as
 * "Partly cloudy"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayWeatherLabel(label: string): string {
  const normalized = normalizeWeatherLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabularies: condition, sky, temperature band
// ---------------------------------------------------------------------------

/** A weather condition the writer declared, in canonical words. */
export type WeatherCondition =
  | "clear"
  | "sunny"
  | "partly-cloudy"
  | "cloudy"
  | "overcast"
  | "rain"
  | "drizzle"
  | "storm"
  | "thunderstorm"
  | "snow"
  | "sleet"
  | "hail"
  | "fog"
  | "wind"
  | "frost"
  | "ice"
  | "humid"
  | "dry";

export const WEATHER_CONDITIONS: readonly WeatherCondition[] = Object.freeze([
  "clear",
  "sunny",
  "partly-cloudy",
  "cloudy",
  "overcast",
  "rain",
  "drizzle",
  "storm",
  "thunderstorm",
  "snow",
  "sleet",
  "hail",
  "fog",
  "wind",
  "frost",
  "ice",
  "humid",
  "dry",
]);

export const WEATHER_CONDITION_LABELS: Readonly<
  Record<WeatherCondition, string>
> = Object.freeze({
  clear: "Clear",
  sunny: "Sunny",
  "partly-cloudy": "Partly cloudy",
  cloudy: "Cloudy",
  overcast: "Overcast",
  rain: "Rain",
  drizzle: "Drizzle",
  storm: "Storm",
  thunderstorm: "Thunderstorm",
  snow: "Snow",
  sleet: "Sleet",
  hail: "Hail",
  fog: "Fog",
  wind: "Wind",
  frost: "Frost",
  ice: "Ice",
  humid: "Humid",
  dry: "Dry",
});

const WEATHER_CONDITION_ALIASES: Readonly<Record<string, WeatherCondition>> =
  Object.freeze({
    clear: "clear",
    fair: "clear",
    sunny: "sunny",
    sunshine: "sunny",
    sun: "sunny",
    "partly-cloudy": "partly-cloudy",
    "partially-cloudy": "partly-cloudy",
    cloudy: "cloudy",
    clouds: "cloudy",
    "mostly-cloudy": "cloudy",
    overcast: "overcast",
    grey: "overcast",
    gray: "overcast",
    gloomy: "overcast",
    rain: "rain",
    raining: "rain",
    rainy: "rain",
    showers: "rain",
    shower: "rain",
    downpour: "rain",
    drizzle: "drizzle",
    drizzling: "drizzle",
    storm: "storm",
    stormy: "storm",
    thunderstorm: "thunderstorm",
    thunder: "thunderstorm",
    lightning: "thunderstorm",
    snow: "snow",
    snowing: "snow",
    snowy: "snow",
    flurries: "snow",
    sleet: "sleet",
    hail: "hail",
    hailing: "hail",
    fog: "fog",
    foggy: "fog",
    mist: "fog",
    misty: "fog",
    wind: "wind",
    windy: "wind",
    gusty: "wind",
    gusts: "wind",
    blustery: "wind",
    frost: "frost",
    frosty: "frost",
    ice: "ice",
    icy: "ice",
    "freezing-rain": "ice",
    humid: "humid",
    humidity: "humid",
    muggy: "humid",
    dry: "dry",
  });

/** Fold a writer condition word to its canonical condition, or null. */
export function normalizeWeatherCondition(
  raw: unknown,
): WeatherCondition | null {
  const label = normalizeWeatherLabel(raw);
  return label ? (WEATHER_CONDITION_ALIASES[label] ?? null) : null;
}

/** The sky as the writer declared it, in canonical words. */
export type WeatherSky =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "overcast"
  | "bright"
  | "dim"
  | "dark"
  | "starry"
  | "moonlit";

export const WEATHER_SKIES: readonly WeatherSky[] = Object.freeze([
  "clear",
  "partly-cloudy",
  "cloudy",
  "overcast",
  "bright",
  "dim",
  "dark",
  "starry",
  "moonlit",
]);

export const WEATHER_SKY_LABELS: Readonly<Record<WeatherSky, string>> =
  Object.freeze({
    clear: "Clear sky",
    "partly-cloudy": "Partly cloudy sky",
    cloudy: "Cloudy sky",
    overcast: "Overcast sky",
    bright: "Bright sky",
    dim: "Dim sky",
    dark: "Dark sky",
    starry: "Starry sky",
    moonlit: "Moonlit sky",
  });

const WEATHER_SKY_ALIASES: Readonly<Record<string, WeatherSky>> = Object.freeze(
  {
    clear: "clear",
    blue: "clear",
    "partly-cloudy": "partly-cloudy",
    "partially-cloudy": "partly-cloudy",
    cloudy: "cloudy",
    clouds: "cloudy",
    "mostly-cloudy": "cloudy",
    overcast: "overcast",
    grey: "overcast",
    gray: "overcast",
    bright: "bright",
    dim: "dim",
    dark: "dark",
    starry: "starry",
    stars: "starry",
    moonlit: "moonlit",
    moon: "moonlit",
  },
);

/** Fold a writer sky word to its canonical sky, or null. */
export function normalizeWeatherSky(raw: unknown): WeatherSky | null {
  const label = normalizeWeatherLabel(raw);
  return label ? (WEATHER_SKY_ALIASES[label] ?? null) : null;
}

/**
 * Temperature bands. A band is either the writer's own word, kept
 * as declared, or an arithmetic grouping of a declared number in
 * its declared unit. The thresholds below are the whole definition;
 * a number is never converted between units to band it, and a
 * number with no stated unit is not banded at all.
 */
export type WeatherTempBand =
  | "freezing"
  | "cold"
  | "cool"
  | "mild"
  | "warm"
  | "hot";

export const WEATHER_TEMP_BAND_ORDER: readonly WeatherTempBand[] =
  Object.freeze(["freezing", "cold", "cool", "mild", "warm", "hot"]);

export const WEATHER_TEMP_BAND_LABELS: Readonly<
  Record<WeatherTempBand, string>
> = Object.freeze({
  freezing: "Freezing",
  cold: "Cold",
  cool: "Cool",
  mild: "Mild",
  warm: "Warm",
  hot: "Hot",
});

/** The unit a temperature was declared in. Never converted. */
export type WeatherTempUnit = "f" | "c" | "k";

export const WEATHER_TEMP_UNIT_LABELS: Readonly<
  Record<WeatherTempUnit, string>
> = Object.freeze({ f: "°F", c: "°C", k: "K" });

export interface WeatherTempBandRange {
  band: WeatherTempBand;
  label: string;
  /** Inclusive upper bound per declared unit; null = no upper bound. */
  maxByUnit: Readonly<Record<WeatherTempUnit, number | null>>;
}

/** Band thresholds, stated per declared unit. */
export const WEATHER_TEMP_BANDS: readonly WeatherTempBandRange[] =
  Object.freeze([
    {
      band: "freezing",
      label: "Freezing (≤32°F / ≤0°C / ≤273.15K)",
      maxByUnit: Object.freeze({ f: 32, c: 0, k: 273.15 }),
    },
    {
      band: "cold",
      label: "Cold (33–50°F / 1–10°C)",
      maxByUnit: Object.freeze({ f: 50, c: 10, k: 283.15 }),
    },
    {
      band: "cool",
      label: "Cool (51–64°F / 11–17°C)",
      maxByUnit: Object.freeze({ f: 64, c: 17, k: 290.15 }),
    },
    {
      band: "mild",
      label: "Mild (65–75°F / 18–24°C)",
      maxByUnit: Object.freeze({ f: 75, c: 24, k: 297.15 }),
    },
    {
      band: "warm",
      label: "Warm (76–89°F / 25–31°C)",
      maxByUnit: Object.freeze({ f: 89, c: 31, k: 304.15 }),
    },
    {
      band: "hot",
      label: "Hot (90°F+ / 32°C+)",
      maxByUnit: Object.freeze({ f: null, c: null, k: null }),
    },
  ]);

const WEATHER_TEMP_WORD_ALIASES: Readonly<Record<string, WeatherTempBand>> =
  Object.freeze({
    freezing: "freezing",
    frigid: "freezing",
    bitter: "freezing",
    cold: "cold",
    chilly: "cool",
    cool: "cool",
    crisp: "cool",
    mild: "mild",
    temperate: "mild",
    warm: "warm",
    balmy: "warm",
    hot: "hot",
    sweltering: "hot",
    scorching: "hot",
  });

/** Fold a writer temperature word to its band, or null. */
export function normalizeWeatherTempWord(
  raw: unknown,
): WeatherTempBand | null {
  const label = normalizeWeatherLabel(raw);
  return label ? (WEATHER_TEMP_WORD_ALIASES[label] ?? null) : null;
}

/** Fold a declared unit word ("fahrenheit", "°C", "kelvin") or null. */
export function normalizeWeatherTempUnit(
  raw: unknown,
): WeatherTempUnit | null {
  if (typeof raw !== "string") return null;
  const word = raw.trim().toLowerCase().replace(/^°/, "");
  if (word === "f" || word === "fahrenheit") return "f";
  if (word === "c" || word === "celsius" || word === "centigrade") return "c";
  if (word === "k" || word === "kelvin") return "k";
  return null;
}

/**
 * The band of a declared number in its declared unit, by the
 * thresholds in WEATHER_TEMP_BANDS. Null when the value is not a
 * finite number — the band is arithmetic on what was declared,
 * never a reading of the day.
 */
export function weatherTempBandFor(
  value: number,
  unit: WeatherTempUnit,
): WeatherTempBand | null {
  if (!Number.isFinite(value)) return null;
  for (const range of WEATHER_TEMP_BANDS) {
    const max = range.maxByUnit[unit];
    if (max === null || value <= max) return range.band;
  }
  return "hot";
}

/**
 * A temperature exactly as the writer declared it. A single number
 * sets `value` (and `low`/`high` to the same figure); a stated
 * range sets `low`/`high` with `value` null — no midpoint is
 * invented — and is banded only when both ends share one band. A
 * word ("cold") sets `declaredWord` and its band, with no number
 * invented for it. `unit` is the stated unit or null; a number
 * with no stated unit keeps its value and a null band.
 */
export interface DeclaredTemperature {
  value: number | null;
  low: number | null;
  high: number | null;
  unit: WeatherTempUnit | null;
  band: WeatherTempBand | null;
  /** The writer's band word as normalized, when declared as a word. */
  declaredWord: string | null;
  /** Bands a stated range spans, when it spans more than one. */
  spannedBands: WeatherTempBand[];
}

/** Plausible declared figures per unit; outside reads as unusable. */
const TEMP_VALUE_RANGES: Readonly<
  Record<WeatherTempUnit | "undeclared", readonly [number, number]>
> = Object.freeze({
  f: Object.freeze([-100, 140] as const),
  c: Object.freeze([-80, 60] as const),
  k: Object.freeze([180, 330] as const),
  undeclared: Object.freeze([-100, 140] as const),
});

function usableTempValue(
  value: number,
  unit: WeatherTempUnit | null,
): boolean {
  if (!Number.isFinite(value)) return false;
  const [min, max] = TEMP_VALUE_RANGES[unit ?? "undeclared"];
  return value >= min && value <= max;
}

const TEMP_NUMBER_RE =
  /^([+-]?\d+(?:\.\d+)?)\s*(?:°\s*)?(fahrenheit|celsius|centigrade|kelvin|f|c|k)?$/i;
const TEMP_RANGE_RE =
  /^([+-]?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*([+-]?\d+(?:\.\d+)?)\s*(?:°\s*)?(fahrenheit|celsius|centigrade|kelvin|f|c|k)?$/i;
const TEMP_DEGREES_RE =
  /^([+-]?\d+(?:\.\d+)?)\s*(?:degrees?|°)\s*(fahrenheit|celsius|centigrade|kelvin|f|c|k)?$/i;

/**
 * Parse a writer-declared temperature: a number (optionally with a
 * unit hint from a `tempUnit` field), a string figure ("72",
 * "72f", "72 °F", "-3 degrees celsius"), a stated range
 * ("68-74f"), or a band word ("cold", "balmy"). Returns null for
 * anything else — an unusable mark is stated by the caller, never
 * repaired by guessing. A unit written with the figure wins over
 * the hint; the figure itself is never converted.
 */
export function parseDeclaredTemperature(
  raw: unknown,
  unitHint?: unknown,
): DeclaredTemperature | null {
  const hint = normalizeWeatherTempUnit(unitHint);
  if (typeof raw === "number") {
    if (!usableTempValue(raw, hint)) return null;
    return {
      value: raw,
      low: raw,
      high: raw,
      unit: hint,
      band: hint ? weatherTempBandFor(raw, hint) : null,
      declaredWord: null,
      spannedBands: [],
    };
  }
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text) return null;

  const wordBand = normalizeWeatherTempWord(text);
  if (wordBand) {
    return {
      value: null,
      low: null,
      high: null,
      unit: null,
      band: wordBand,
      declaredWord: normalizeWeatherLabel(text),
      spannedBands: [],
    };
  }

  const range = TEMP_RANGE_RE.exec(text);
  if (range) {
    const unit = normalizeWeatherTempUnit(range[3]) ?? hint;
    const first = Number(range[1]);
    const second = Number(range[2]);
    const low = Math.min(first, second);
    const high = Math.max(first, second);
    if (!usableTempValue(low, unit) || !usableTempValue(high, unit)) {
      return null;
    }
    let band: WeatherTempBand | null = null;
    let spannedBands: WeatherTempBand[] = [];
    if (unit) {
      const lowBand = weatherTempBandFor(low, unit) as WeatherTempBand;
      const highBand = weatherTempBandFor(high, unit) as WeatherTempBand;
      if (lowBand === highBand) band = lowBand;
      else {
        spannedBands = WEATHER_TEMP_BAND_ORDER.slice(
          WEATHER_TEMP_BAND_ORDER.indexOf(lowBand),
          WEATHER_TEMP_BAND_ORDER.indexOf(highBand) + 1,
        );
      }
    }
    return {
      value: null,
      low,
      high,
      unit,
      band,
      declaredWord: null,
      spannedBands,
    };
  }

  const single = TEMP_NUMBER_RE.exec(text) ?? TEMP_DEGREES_RE.exec(text);
  if (single) {
    const unit = normalizeWeatherTempUnit(single[2]) ?? hint;
    const value = Number(single[1]);
    if (!usableTempValue(value, unit)) return null;
    return {
      value,
      low: value,
      high: value,
      unit,
      band: unit ? weatherTempBandFor(value, unit) : null,
      declaredWord: null,
      spannedBands: [],
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type WeatherHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const WEATHER_HOUR_BANDS: ReadonlyArray<{
  id: WeatherHourBand;
  label: string;
  fromHour: number;
  toHour: number;
}> = Object.freeze([
  { id: "overnight", label: "Overnight (12–4am)", fromHour: 0, toHour: 4 },
  { id: "early-morning", label: "Early morning (5–7am)", fromHour: 5, toHour: 7 },
  { id: "morning", label: "Morning (8–11am)", fromHour: 8, toHour: 11 },
  { id: "midday", label: "Midday (12–1pm)", fromHour: 12, toHour: 13 },
  { id: "afternoon", label: "Afternoon (2–5pm)", fromHour: 14, toHour: 17 },
  { id: "evening", label: "Evening (6–9pm)", fromHour: 18, toHour: 21 },
  { id: "late-evening", label: "Late evening (10–11pm)", fromHour: 22, toHour: 23 },
]);

/** Hour band for a local hour 0–23 (out-of-range hours wrap). */
export function weatherHourBandForHour(hour: number): WeatherHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of WEATHER_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function weatherLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type WeatherWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEATHER_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function weatherWeekdayOf(key: string): WeatherWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as WeatherWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared weather marks
// ---------------------------------------------------------------------------

/**
 * An entry as weather depth reads it. Every weather field is
 * optional and writer-applied; the same marks can arrive as
 * namespaced tags instead (see extractWeatherMarks). Titles and
 * body text are never scanned for marks. There are deliberately no
 * coordinate, address, or forecast fields in this contract: the
 * weather here is what the writer declared, and nothing here
 * locates the writer or checks the sky. The inherited season
 * fields are read only for the stated-season cross-read.
 */
export interface WeatherEntry extends SeasonEntry {
  /** True marks a weather entry with no detail; a string (or list)
   *  declares condition(s); false turns weather marks off entirely. */
  weather?: boolean | string | readonly string[];
  /** Declared condition(s) ("rain", "sea mist", …). */
  declaredWeather?: string | readonly string[];
  weatherCondition?: string;
  weatherConditions?: readonly string[];
  /** The sky as declared ("clear", "overcast", …) or own word. */
  sky?: string;
  declaredSky?: string;
  weatherSky?: string;
  /** Declared temperature: a figure, a range, or a band word. */
  temp?: string | number;
  temperature?: string | number;
  declaredTemp?: string | number;
  /** Unit for a numeric temp that carries none ("f", "celsius", …). */
  tempUnit?: string;
  temperatureUnit?: string;
  /** Declared feels-like temperature, same spellings as `temp`. */
  feelsLike?: string | number;
  weatherFeelsLike?: string | number;
  /** A small detail the writer noted ("first-frost", "puddles"). */
  weatherMarker?: string;
  weatherMarkers?: readonly string[];
}

export type WeatherMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared weather marks read from one entry. */
export interface WeatherMarks {
  /** True when a usable mark (or a bare weather mark) was declared. */
  isMarked: boolean;
  source: WeatherMarkSource;
  /** Declared conditions, canonical or custom, deduplicated, in
   *  the order marked. First is primary. */
  conditions: string[];
  /** The canonical conditions among `conditions`, same order. */
  canonicalConditions: WeatherCondition[];
  /** Declared condition words outside the table, kept as written. */
  customConditions: string[];
  /** The first declared condition, or null when none was declared. */
  primaryCondition: string | null;
  /** Canonical declared sky, or null when none/custom. First wins. */
  sky: WeatherSky | null;
  /** Declared sky word outside the table, kept as written. */
  customSky: string | null;
  extraSkies: string[];
  /** Declared temperature exactly as stated, or null. First wins. */
  temperature: DeclaredTemperature | null;
  /** Extra temperature declarations beyond the first, as stated. */
  extraTemperatures: DeclaredTemperature[];
  /** Declared feels-like temperature, or null. First wins. */
  feelsLike: DeclaredTemperature | null;
  extraFeelsLike: DeclaredTemperature[];
  /** Small details noted beside the weather, in order marked. */
  markers: string[];
  /** Marks that could not be used (empty, over-long, unparsable). */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: WeatherMarkSource,
  withheldPrivate: boolean,
): WeatherMarks => ({
  isMarked: false,
  source,
  conditions: [],
  canonicalConditions: [],
  customConditions: [],
  primaryCondition: null,
  sky: null,
  customSky: null,
  extraSkies: [],
  temperature: null,
  extraTemperatures: [],
  feelsLike: null,
  extraFeelsLike: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** A tag a UI can store for a declared condition (or a bare mark). */
export function weatherTagFor(condition?: string): string | null {
  if (condition === undefined) return "weather";
  const canonical = normalizeWeatherCondition(condition);
  if (canonical) return `weather:${canonical}`;
  const custom = normalizeWeatherLabel(condition);
  return custom ? `weather:${custom}` : null;
}

export function weatherSkyTagFor(sky: string): string | null {
  const canonical = normalizeWeatherSky(sky);
  if (canonical) return `sky:${canonical}`;
  const custom = normalizeWeatherLabel(sky);
  return custom ? `sky:${custom}` : null;
}

/**
 * A tag a UI can store for a declared temperature. A figure keeps
 * its stated unit ("72f"); a figure with no unit is stored bare
 * ("72") rather than given one; a band word stores its band.
 */
export function weatherTempTagFor(
  value: string | number,
  unit?: string,
): string | null {
  const parsed = parseDeclaredTemperature(value, unit);
  if (!parsed) return null;
  if (parsed.declaredWord !== null) return `temp:${parsed.band}`;
  const unitSuffix = parsed.unit ?? "";
  if (parsed.value !== null) return `temp:${parsed.value}${unitSuffix}`;
  return `temp:${parsed.low}-${parsed.high}${unitSuffix}`;
}

export function weatherFeelsLikeTagFor(
  value: string | number,
  unit?: string,
): string | null {
  const tag = weatherTempTagFor(value, unit);
  return tag ? `feels-like:${tag.slice("temp:".length)}` : null;
}

export function weatherMarkerTagFor(marker: string): string | null {
  const label = normalizeWeatherLabel(marker);
  return label ? `weather-marker:${label}` : null;
}

/**
 * Read the writer-declared weather marks from one entry.
 *
 * Fields and tags are both honored and merged (conditions and
 * markers deduplicated in marked order). The first declared sky,
 * temperature, and feels-like win; extras are reported, not
 * silently dropped. Condition, sky, and temperature never imply
 * one another. A private/locked entry returns empty marks with
 * `withheldPrivate` set — its fields and tags are not read at all.
 * An explicit `weather: false` field turns weather marks off and
 * overrides every other mark. Coordinates, addresses, forecasts,
 * and any other extra fields are never consulted.
 */
export function extractWeatherMarks(entry: WeatherEntry): WeatherMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.weather === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;
  let bareMark = false;
  const unitHint = entry.tempUnit ?? entry.temperatureUnit;

  const pushCondition = (raw: unknown): void => {
    const canonical = normalizeWeatherCondition(raw);
    const label = canonical ?? normalizeWeatherLabel(raw);
    if (!label) {
      marks.invalidMarks.push("weather");
      return;
    }
    if (marks.conditions.includes(label)) return;
    if (marks.conditions.length >= MAX_CONDITIONS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.conditions.push(label);
    if (canonical) marks.canonicalConditions.push(canonical);
    else marks.customConditions.push(label);
  };

  const pushConditions = (raw: string | readonly string[]): void => {
    if (typeof raw === "string") pushCondition(raw);
    else for (const condition of raw) pushCondition(condition);
  };

  const pushSky = (raw: unknown): void => {
    const canonical = normalizeWeatherSky(raw);
    const custom = canonical ? null : normalizeWeatherLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push("sky");
      return;
    }
    if (marks.sky !== null || marks.customSky !== null) {
      marks.extraSkies.push(canonical ?? (custom as string));
      return;
    }
    marks.sky = canonical;
    marks.customSky = custom;
  };

  const pushTemperature = (
    raw: string | number,
    kind: "temp" | "feels-like",
  ): void => {
    const parsed = parseDeclaredTemperature(raw, unitHint);
    if (!parsed) {
      marks.invalidMarks.push(kind);
      return;
    }
    if (kind === "temp") {
      if (marks.temperature) marks.extraTemperatures.push(parsed);
      else marks.temperature = parsed;
    } else if (marks.feelsLike) marks.extraFeelsLike.push(parsed);
    else marks.feelsLike = parsed;
  };

  const pushMarker = (raw: unknown): void => {
    const label = normalizeWeatherLabel(raw);
    if (!label) {
      marks.invalidMarks.push("weather-marker");
      return;
    }
    if (marks.markers.includes(label)) return;
    if (marks.markers.length >= MAX_MARKERS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.markers.push(label);
  };

  // Fields first, so a field declaration wins over a tag.
  if (entry.weather === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.weather !== undefined) {
    sawField = true;
    pushConditions(entry.weather);
  }
  if (entry.declaredWeather !== undefined) {
    sawField = true;
    pushConditions(entry.declaredWeather);
  }
  if (entry.weatherCondition !== undefined) {
    sawField = true;
    pushCondition(entry.weatherCondition);
  }
  for (const condition of entry.weatherConditions ?? []) {
    sawField = true;
    pushCondition(condition);
  }
  if (entry.sky !== undefined) {
    sawField = true;
    pushSky(entry.sky);
  }
  if (entry.declaredSky !== undefined) {
    sawField = true;
    pushSky(entry.declaredSky);
  }
  if (entry.weatherSky !== undefined) {
    sawField = true;
    pushSky(entry.weatherSky);
  }
  if (entry.temp !== undefined) {
    sawField = true;
    pushTemperature(entry.temp, "temp");
  }
  if (entry.temperature !== undefined) {
    sawField = true;
    pushTemperature(entry.temperature, "temp");
  }
  if (entry.declaredTemp !== undefined) {
    sawField = true;
    pushTemperature(entry.declaredTemp, "temp");
  }
  if (entry.feelsLike !== undefined) {
    sawField = true;
    pushTemperature(entry.feelsLike, "feels-like");
  }
  if (entry.weatherFeelsLike !== undefined) {
    sawField = true;
    pushTemperature(entry.weatherFeelsLike, "feels-like");
  }
  if (entry.weatherMarker !== undefined) {
    sawField = true;
    pushMarker(entry.weatherMarker);
  }
  for (const marker of entry.weatherMarkers ?? []) {
    sawField = true;
    pushMarker(marker);
  }

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `rain` tag is left alone.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^(weather(?:-(sky|temp|marker))?|condition|sky|temp|temperature|feels(?:-like)?)\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const head = match[1].toLowerCase();
    const value = match[3];
    if (head === "weather" || head === "condition") {
      // Bare `weather`, or `weather:<condition>` / `condition:<…>`.
      if (value !== undefined && value.trim() !== "") pushCondition(value);
      else bareMark = true;
    } else if (head === "sky" || head === "weather-sky") {
      pushSky(value ?? "");
    } else if (
      head === "temp" ||
      head === "temperature" ||
      head === "weather-temp"
    ) {
      pushTemperature(value ?? "", "temp");
    } else if (head === "feels" || head === "feels-like") {
      pushTemperature(value ?? "", "feels-like");
    } else {
      pushMarker(value ?? "");
    }
  }

  marks.primaryCondition = marks.conditions[0] ?? null;
  marks.isMarked =
    bareMark ||
    marks.conditions.length > 0 ||
    marks.sky !== null ||
    marks.customSky !== null ||
    marks.temperature !== null ||
    marks.feelsLike !== null ||
    marks.markers.length > 0;
  marks.source =
    sawField && sawTag
      ? "field-and-tag"
      : sawField
        ? "field"
        : sawTag
          ? "tag"
          : "none";
  return marks;
}

/** True when the writer declared a usable weather mark on this entry. */
export function isWeatherMarkedEntry(entry: WeatherEntry): boolean {
  return extractWeatherMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type WeatherShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const WEATHER_SHAPE_LABELS: Readonly<Record<WeatherShape, string>> =
  Object.freeze({
    empty: "Empty",
    "single-line": "Single line",
    paragraphs: "Paragraphs",
    list: "List",
    mixed: "Mixed",
  });

/**
 * Structural shape of an entry's text. Counts only — no words are
 * kept, quoted, or interpreted, and this profile is only ever built
 * for entries the writer did not make private.
 */
export interface WeatherTextProfile {
  words: number;
  characters: number;
  lines: number;
  nonEmptyLines: number;
  paragraphs: number;
  listLines: number;
  checklistLines: number;
  checkedLines: number;
  headingLines: number;
  questionLines: number;
  shape: WeatherShape;
  lengthBand: string;
}

export interface WeatherLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const WEATHER_LENGTH_BANDS: readonly WeatherLengthBand[] =
  Object.freeze([
    { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
    { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
    { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
    {
      id: "medium",
      label: "Medium (200–499 words)",
      minWords: 200,
      maxWords: 499,
    },
    { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
  ]);

function lengthBandFor(words: number): string {
  for (const band of WEATHER_LENGTH_BANDS) {
    if (
      words >= band.minWords &&
      (band.maxWords === null || words <= band.maxWords)
    ) {
      return band.id;
    }
  }
  return "long";
}

const LIST_LINE_RE = /^\s*(?:[-*+•]|\d+[.)])\s+\S/;
const CHECKLIST_LINE_RE = /^\s*(?:[-*+•]\s*)?\[( |x|X)\]\s+\S/;
const CHECKED_LINE_RE = /^\s*(?:[-*+•]\s*)?\[(x|X)\]\s+\S/;
const HEADING_LINE_RE = /^\s*#{1,6}\s+\S/;

/** Structural profile of one entry's body text. Counts only. */
export function profileWeatherText(
  bodyText: string | undefined,
): WeatherTextProfile {
  const text = typeof bodyText === "string" ? bodyText : "";
  const lines = text === "" ? [] : text.split(/\r\n|\r|\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const words =
    text.trim() === "" ? 0 : text.trim().split(/\s+/).filter(Boolean).length;
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((p) => p.trim() !== "").length;
  const listLines = nonEmpty.filter((line) => LIST_LINE_RE.test(line)).length;
  const checklistLines = nonEmpty.filter((line) =>
    CHECKLIST_LINE_RE.test(line),
  ).length;
  const checkedLines = nonEmpty.filter((line) =>
    CHECKED_LINE_RE.test(line),
  ).length;
  const headingLines = nonEmpty.filter((line) =>
    HEADING_LINE_RE.test(line),
  ).length;
  const questionLines = nonEmpty.filter((line) =>
    line.trim().endsWith("?"),
  ).length;

  let shape: WeatherShape;
  if (nonEmpty.length === 0) shape = "empty";
  else if (nonEmpty.length === 1) shape = "single-line";
  else if (listLines + checklistLines >= nonEmpty.length / 2 && paragraphs <= 1) {
    shape = "list";
  } else if (listLines + checklistLines > 0) shape = "mixed";
  else shape = "paragraphs";

  return {
    words,
    characters: text.length,
    lines: lines.length,
    nonEmptyLines: nonEmpty.length,
    paragraphs,
    listLines,
    checklistLines,
    checkedLines,
    headingLines,
    questionLines,
    shape,
    lengthBand: lengthBandFor(words),
  };
}

/** One readable entry, profiled: its weather marks and clock facts. */
export interface WeatherEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: WeatherWeekday;
  /** Local hour the entry was written, 0–23. */
  hour: number;
  hourBand: WeatherHourBand;
  isMarked: boolean;
  source: WeatherMarkSource;
  conditions: string[];
  canonicalConditions: WeatherCondition[];
  customConditions: string[];
  primaryCondition: string | null;
  sky: WeatherSky | null;
  customSky: string | null;
  temperature: DeclaredTemperature | null;
  feelsLike: DeclaredTemperature | null;
  markers: string[];
  /**
   * Season the writer stated on this same entry, or null. This is
   * the seasonDepth declared mark only — never the calendar season
   * of the date, which this module does not compute.
   */
  declaredSeasonKind: SeasonKind | null;
  customDeclaredSeason: string | null;
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: WeatherTextProfile;
}

export interface WeatherProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: WeatherEntry): string | null {
  if (typeof entry.methodId === "string") {
    const fromField = normalizeMoodLabel(entry.methodId);
    if (fromField) return fromField;
  }
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const match = /^method\s*[:=]\s*(.*)$/i.exec(
      rawTag.trim().replace(/^#+/, ""),
    );
    if (match) {
      const label = normalizeMoodLabel(match[1]);
      if (label) return label;
    }
  }
  return null;
}

/**
 * Profile one entry, or null when it is not readable here (private/
 * locked, or a bad timestamp). Unmarked readable entries still
 * profile, with empty marks — the aggregate counts them plainly.
 */
export function profileWeatherEntry(
  entry: WeatherEntry,
  options: WeatherProfileOptions = {},
): WeatherEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = weatherLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractWeatherMarks(entry);
  const seasonMarks = extractSeasonMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: weatherWeekdayOf(key),
    hour,
    hourBand: weatherHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    conditions: marks.conditions,
    canonicalConditions: marks.canonicalConditions,
    customConditions: marks.customConditions,
    primaryCondition: marks.primaryCondition,
    sky: marks.sky,
    customSky: marks.customSky,
    temperature: marks.temperature,
    feelsLike: marks.feelsLike,
    markers: marks.markers,
    declaredSeasonKind: seasonMarks.declaredKind,
    customDeclaredSeason: seasonMarks.customDeclared,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profileWeatherText(entry.bodyText),
  };
}

/**
 * Readable entries declaring one condition (any position in their
 * condition list), in timestamp order. The word is folded the same
 * way marks are, so "Raining" finds "rain". Private entries never
 * appear, even when they carry the mark.
 */
export function filterWeatherEntries(
  entries: readonly WeatherEntry[],
  condition: string,
  options: WeatherProfileOptions = {},
): WeatherEntryProfile[] {
  const label =
    normalizeWeatherCondition(condition) ?? normalizeWeatherLabel(condition);
  if (!label) return [];
  const profiles: WeatherEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profileWeatherEntry(entry, options);
    if (profile && profile.conditions.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark the weather, never a demand)
// ---------------------------------------------------------------------------

export interface WeatherPrompt {
  id: string;
  text: string;
}

export const WEATHER_PROMPTS: readonly WeatherPrompt[] = Object.freeze([
  { id: "weather-name-it", text: "Name the weather you are writing in, in your own words for it." },
  { id: "weather-sky", text: "What does the sky look like from where you sit?" },
  { id: "weather-temp-word", text: "Cold, mild, warm — mark the temperature in a word or a figure." },
  { id: "weather-sound", text: "One weather sound near you right now: rain, wind, or quiet air." },
  { id: "weather-light", text: "How is the light falling where you write today?" },
  { id: "weather-change", text: "Has the weather shifted since you sat down? Note the change." },
  { id: "weather-marker", text: "Note one small weather detail: a puddle, frost, dust, a leaf moving." },
  { id: "weather-window", text: "Describe the view out the nearest window, weather and all." },
  { id: "weather-season-here", text: "What season does this weather feel like to you? Mark it beside the weather." },
  { id: "weather-same-again", text: "If this weather has come before, what is the same? What is different?" },
  { id: "weather-air", text: "How does the air feel on your skin while you write?" },
  { id: "weather-later", text: "What weather are you hoping the day turns into? Write toward it." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function weatherPromptForDate(key: string): WeatherPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return WEATHER_PROMPTS[hash % WEATHER_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface WeatherLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of weather-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface WeatherCountRow {
  label: string;
  entries: number;
}

/** One declared condition, described across every entry declaring it. */
export interface WeatherConditionTrace {
  /** Canonical condition, or the writer's custom word. */
  condition: string;
  label: string;
  isCustom: boolean;
  /** Readable entries declaring this condition in any position. */
  entries: number;
  /** Entries where this is the first (primary) declared condition. */
  primaryEntries: number;
  days: number;
  /** Words on entries declaring this condition. An entry declaring
   *  two conditions contributes its words to both traces; the
   *  module-level totals count each entry once. */
  words: number;
  /** Words on entries where this condition is primary. */
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of weather-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries declaring any condition, 0–1. */
  shareOfConditionEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  /** Calendar days from first to last declaring day. */
  spanDays: number;
  /** Days from the last declaring day to today (negative if future). */
  daysSinceLast: number | null;
  /** Distinct YYYY-MM months declaring this condition. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  hourBands: Array<{ band: WeatherHourBand; label: string; entries: number }>;
  /** Skies declared on the same entries (both declared, or absent). */
  skies: WeatherCountRow[];
  /** Temperature bands declared on the same entries. */
  tempBands: WeatherCountRow[];
  /** Seasons stated on the same entries (stated only, never calendar). */
  declaredSeasons: WeatherCountRow[];
  /** Mood words on the same entries (co-occurrence only). */
  moods: WeatherCountRow[];
  methods: WeatherCountRow[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  /** Declarations after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between declaring days, or null with one such day. */
  longestQuietDays: number | null;
}

/** One declared sky value (canonical or custom), described. */
export interface WeatherSkyTrace {
  sky: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  words: number;
  /** Distinct conditions declared on entries declaring this sky. */
  distinctConditions: number;
  /** Share of weather-marked entries, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * One temperature band row. Alongside the six bands, two plain
 * categories keep every declaration accounted for: figures stated
 * with no unit (`unit-undeclared`, never banded by guessing) and
 * stated ranges spanning more than one band (`spanning-bands`).
 */
export type WeatherTempBandRowId =
  | WeatherTempBand
  | "unit-undeclared"
  | "spanning-bands";

export interface WeatherTempBandTrace {
  band: WeatherTempBandRowId;
  label: string;
  entries: number;
  days: number;
  /** Share of entries declaring a temperature, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * Declared figures in one stated unit. Figures are summarized only
 * within their own unit — never converted, never mixed with
 * another unit's figures. Ranges and band words contribute no
 * figure here; they are counted beside the summary.
 */
export interface WeatherTempUnitSummary {
  unit: WeatherTempUnit | "undeclared";
  label: string;
  /** Single figures declared in this unit (or with no unit). */
  figures: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
}

export interface WeatherTemperatureSummary {
  /** Entries declaring a temperature of any spelling. */
  entries: number;
  /** Entries declaring it as a band word. */
  wordEntries: number;
  /** Entries declaring it as a stated range. */
  rangeEntries: number;
  bands: WeatherTempBandTrace[];
  byUnit: WeatherTempUnitSummary[];
}

/** A step between primary conditions on consecutive declaring entries. */
export interface WeatherRoute {
  from: string;
  to: string;
  /** Consecutive declaring-entry steps taking this route. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

/** Two conditions declared on the same entry. */
export interface WeatherPair {
  conditions: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface WeatherRun {
  condition: string;
  /** Consecutive declaring entries with this primary condition. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Order of the primary condition mark through declaring entries in
 * timestamp order. This describes the order of marks only; it is
 * not a weather record and says nothing about the sky between
 * entries.
 */
export interface WeatherSequence {
  /** Entries declaring a condition, in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive declaring entries. */
  steps: number;
  /** Steps where the primary condition stayed the same. */
  stays: number;
  /** Steps where the primary condition changed. */
  changes: number;
  /** Changes landing on the same calendar day as the step before. */
  sameDayChanges: number;
  /** Changes to a condition declared earlier in the sequence. */
  returnsAfterElsewhere: number;
  distinctPrimaryConditions: number;
  routes: WeatherRoute[];
  routesOmitted: number;
  /** Entries declaring two or more conditions at once. */
  coDeclaredEntries: number;
  pairs: WeatherPair[];
  pairsOmitted: number;
  longestRun: WeatherRun | null;
  /** The run the sequence currently ends in. */
  currentRun: WeatherRun | null;
}

/** Breadth of declaring: how spread the marks are across conditions. */
export interface WeatherBreadth {
  distinctConditions: number;
  /** Total condition declarations (an entry can declare several). */
  mentions: number;
  mentionsPerConditionEntry: number | null;
  /** Most-declared condition and its share of mentions, or null. */
  topCondition: {
    condition: string;
    entries: number;
    shareOfMentions: number;
  } | null;
  /**
   * Breadth-equivalent number of conditions: 1 / sum(share^2) over
   * mention shares. Equals the distinct count when declarations
   * are evenly spread, and sits near 1 when one condition holds
   * nearly all declarations. A description of spread, not a grade.
   */
  breadthEquivalentConditions: number | null;
  /** Conditions declared on exactly one entry. */
  singleEntryConditions: number;
  /** Conditions declared on two or more distinct days. */
  multiDayConditions: number;
}

/** A run of consecutive calendar days each carrying a weather mark. */
export interface WeatherDeclaredDayRun {
  firstDay: string;
  lastDay: string;
  /** Calendar days in the run. */
  days: number;
  /** Weather-marked entries inside the run. */
  entries: number;
}

/**
 * Runs and quiet gaps between days that carry a weather mark. A
 * quiet day here means only that no readable entry that day
 * declared weather — it says nothing about the day itself, and
 * nothing is subtracted for it.
 */
export interface WeatherDeclaredDays {
  /** Distinct days with at least one weather-marked entry. */
  days: number;
  /** Runs of consecutive declared days, in calendar order. */
  runs: WeatherDeclaredDayRun[];
  runsOmitted: number;
  longestRun: WeatherDeclaredDayRun | null;
  /** The run ending on the most recent declared day. */
  latestRun: WeatherDeclaredDayRun | null;
  /** Gaps between consecutive declared days. */
  gaps: number;
  /** Gaps of one day (declared again the next day). */
  nextDay: number;
  /** Gaps leaving 1–6 quiet days between declared days. */
  quiet1To6: number;
  /** Gaps leaving 7–29 quiet days. */
  quiet7To29: number;
  /** Gaps leaving 30 or more quiet days. */
  quiet30Plus: number;
  medianGapDays: number | null;
  meanGapDays: number | null;
  /** Longest quiet stretch between declared days, or null. */
  longestQuiet: { afterDay: string; beforeDay: string; quietDays: number } | null;
  /** Days from the most recent declared day to today, or null. */
  daysSinceLastDeclared: number | null;
}

export interface WeatherMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  conditionEntries: number;
  days: number;
  words: number;
  distinctConditions: number;
  /** Conditions first declared in this month (in these entries). */
  newConditions: string[];
}

export interface WeatherYearUse {
  year: number;
  markedEntries: number;
  conditionEntries: number;
  days: number;
  words: number;
  distinctConditions: number;
  newConditions: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface WeatherWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  conditionEntries: number;
  days: number;
  words: number;
  distinctConditions: number;
  /** Conditions first declared inside this window. */
  newConditions: string[];
  /** Most-declared conditions in the window, capped. */
  topConditions: WeatherCountRow[];
}

export interface WeatherReturn {
  condition: string;
  /** Day the condition was declared again. */
  returnedOn: string;
  /** Day it was declared before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

/** One stated season beside the weather declared with it. */
export interface WeatherSeasonRow {
  /** Canonical season kind, or the writer's custom season word. */
  season: string;
  label: string;
  isCustom: boolean;
  /** Entries declaring both weather and this stated season. */
  entries: number;
  days: number;
  distinctConditions: number;
  topConditions: WeatherCountRow[];
  tempBands: WeatherCountRow[];
}

/** One condition × stated-season cell, both declared on the entry. */
export interface WeatherSeasonCell {
  condition: string;
  season: string;
  entries: number;
  days: number;
}

/**
 * Weather beside season, stated only: an entry joins this
 * cross-read only when the writer declared weather AND stated a
 * season on the same entry. The calendar season of a date is never
 * used, so the counts beside the matrix state exactly how many
 * entries sit outside it and why.
 */
export interface WeatherSeasonCrossRead {
  /** Readable entries stating a season (weather or not). */
  statedSeasonEntries: number;
  /** Entries declaring both weather and a stated season. */
  bothDeclaredEntries: number;
  /** Weather-marked entries with no stated season. */
  weatherWithoutStatedSeason: number;
  /** Entries stating a season with no weather mark. */
  statedSeasonWithoutWeather: number;
  bySeason: WeatherSeasonRow[];
  matrix: WeatherSeasonCell[];
  matrixOmitted: number;
}

/**
 * Weather beside mood/energy, both declared: an entry joins only
 * when it carries a weather mark AND a writer mood or energy mark.
 * Co-occurrence counts with sample sizes — never a cause, and no
 * health claim in either direction.
 */
export interface WeatherMoodEnergyCrossRead {
  /** Weather-marked entries also carrying a mood word. */
  weatherAndMoodEntries: number;
  /** Weather-marked entries with no mood word. */
  weatherWithoutMoodEntries: number;
  /** Entries with a mood word and no weather mark. */
  moodWithoutWeatherEntries: number;
  /** Mood words among weather-and-mood entries; share is of those. */
  moods: WeatherLabelTrace[];
  moodsOmitted: number;
  /** Weather-marked entries also carrying an energy mark. */
  weatherAndEnergyEntries: number;
  weatherWithoutEnergyEntries: number;
  energyWithoutWeatherEntries: number;
  /** Energy words among weather-and-energy entries. */
  energyLabels: WeatherLabelTrace[];
  energyLabelsOmitted: number;
  /** Energy ratings among weather-and-energy entries. */
  energyRatings: { entries: number; mean: number | null; median: number | null };
}

export interface WeatherDepth {
  disclaimer: string;
  /** One-line summary, exclusions stated. */
  label: string;
  today: string;
  totalEntries: number;
  /** Entries with a usable timestamp. */
  validEntries: number;
  invalidEntries: number;
  /** Private/locked entries counted by existence only. */
  privateExcluded: number;
  /** Readable entries (non-private, usable timestamp). */
  readableEntries: number;
  /** Readable entries dated after today (counted, and stated). */
  futureEntries: number;
  /** Readable entries with a usable weather mark. */
  markedEntries: number;
  /** Readable entries with no usable weather mark. */
  unmarkedEntries: number;
  /** Entries the writer explicitly marked weather: false. */
  explicitOffEntries: number;
  /** Marked entries declaring at least one condition. */
  conditionEntries: number;
  /** Marked entries declaring no condition (sky/temp/marker only). */
  conditionlessMarkedEntries: number;
  skyEntries: number;
  temperatureEntries: number;
  feelsLikeEntries: number;
  /** Marked entries as a share of readable entries, 0–1. */
  markedShare: number;
  writingDays: number;
  markedDays: number;
  firstDay: string | null;
  lastDay: string | null;
  firstMarkedDay: string | null;
  lastMarkedDay: string | null;
  /** Calendar days from first to last marked day. */
  markedSpanDays: number;
  totalWords: number;
  markedWords: number;
  medianMarkedWords: number | null;
  conditions: WeatherConditionTrace[];
  conditionsOmitted: number;
  distinctConditions: number;
  breadth: WeatherBreadth;
  skies: WeatherSkyTrace[];
  temperature: WeatherTemperatureSummary;
  feelsLike: WeatherTemperatureSummary;
  markers: WeatherLabelTrace[];
  markersOmitted: number;
  sequence: WeatherSequence;
  declaredDays: WeatherDeclaredDays;
  months: WeatherMonthUse[];
  monthsOmitted: number;
  years: WeatherYearUse[];
  recentWindow: WeatherWindow;
  priorWindow: WeatherWindow;
  windowDays: number;
  /** Returns to a condition after a quiet stretch, most recent. */
  returns: WeatherReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  seasonCrossRead: WeatherSeasonCrossRead;
  moodEnergyCrossRead: WeatherMoodEnergyCrossRead;
  weekdays: Array<{
    weekday: WeatherWeekday;
    label: string;
    markedEntries: number;
    conditionEntries: number;
    words: number;
    share: number;
  }>;
  hourBands: Array<{
    band: WeatherHourBand;
    label: string;
    markedEntries: number;
    conditionEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{
    shape: WeatherShape;
    label: string;
    entries: number;
    share: number;
  }>;
  lengthBands: Array<{
    id: string;
    label: string;
    entries: number;
    share: number;
  }>;
  methods: WeatherLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraMarks: number;
  profiles: WeatherEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface WeatherDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxConditions?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  windowDays?: number;
}

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const round2 = (value: number): number => Math.round(value * 100) / 100;
const shareOf = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function clampCap(raw: number | undefined, fallback: number): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.trunc(raw));
}

function topCounts(
  counts: Map<string, number>,
  cap: number,
): WeatherCountRow[] {
  return [...counts.entries()]
    .map(([label, entries]) => ({ label, entries }))
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label))
    .slice(0, cap);
}

function countInto(counts: Map<string, number>, labels: Iterable<string>): void {
  for (const label of new Set(labels)) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
}

interface LabelAccum {
  entries: number;
  days: Set<string>;
  firstDay: string;
  lastDay: string;
}

function accumulateLabel(
  map: Map<string, LabelAccum>,
  label: string,
  day: string,
): void {
  const existing = map.get(label);
  if (existing) {
    existing.entries++;
    existing.days.add(day);
    if (day < existing.firstDay) existing.firstDay = day;
    if (day > existing.lastDay) existing.lastDay = day;
  } else {
    map.set(label, {
      entries: 1,
      days: new Set([day]),
      firstDay: day,
      lastDay: day,
    });
  }
}

function labelTraces(
  map: Map<string, LabelAccum>,
  shareDenominator: number,
): WeatherLabelTrace[] {
  return [...map.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
      share: shareOf(acc.entries, shareDenominator),
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
}

/** The stated season on a profile, or null when none was stated. */
function statedSeasonOf(
  profile: WeatherEntryProfile,
): { season: string; isCustom: boolean } | null {
  if (profile.declaredSeasonKind) {
    return { season: profile.declaredSeasonKind, isCustom: false };
  }
  if (profile.customDeclaredSeason) {
    return { season: profile.customDeclaredSeason, isCustom: true };
  }
  return null;
}

/** Band row a declared temperature falls in, for accounting. */
function tempBandRowOf(
  temperature: DeclaredTemperature,
): WeatherTempBandRowId {
  if (temperature.band) return temperature.band;
  if (temperature.spannedBands.length > 0) return "spanning-bands";
  return "unit-undeclared";
}

const TEMP_BAND_ROW_LABELS: Readonly<Record<WeatherTempBandRowId, string>> =
  Object.freeze({
    freezing: WEATHER_TEMP_BANDS[0].label,
    cold: WEATHER_TEMP_BANDS[1].label,
    cool: WEATHER_TEMP_BANDS[2].label,
    mild: WEATHER_TEMP_BANDS[3].label,
    warm: WEATHER_TEMP_BANDS[4].label,
    hot: WEATHER_TEMP_BANDS[5].label,
    "unit-undeclared": "Figure with no stated unit",
    "spanning-bands": "Stated range spanning bands",
  });

function summarizeTemperatures(
  profiles: readonly WeatherEntryProfile[],
  pick: (profile: WeatherEntryProfile) => DeclaredTemperature | null,
): WeatherTemperatureSummary {
  const declared = profiles.filter((p) => pick(p) !== null);
  const rowIds: WeatherTempBandRowId[] = [
    ...WEATHER_TEMP_BAND_ORDER,
    "unit-undeclared",
    "spanning-bands",
  ];
  const bands: WeatherTempBandTrace[] = rowIds.map((band) => {
    const own = declared.filter(
      (p) => tempBandRowOf(pick(p) as DeclaredTemperature) === band,
    );
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    return {
      band,
      label: TEMP_BAND_ROW_LABELS[band],
      entries: own.length,
      days: ownDays.length,
      share: shareOf(own.length, declared.length),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
    };
  });
  const unitIds: Array<WeatherTempUnit | "undeclared"> = [
    "f",
    "c",
    "k",
    "undeclared",
  ];
  const byUnit: WeatherTempUnitSummary[] = unitIds
    .map((unit) => {
      const figures = declared
        .map((p) => pick(p) as DeclaredTemperature)
        .filter((t) => t.value !== null && (t.unit ?? "undeclared") === unit)
        .map((t) => t.value as number);
      return {
        unit,
        label:
          unit === "undeclared"
            ? "No stated unit"
            : WEATHER_TEMP_UNIT_LABELS[unit],
        figures: figures.length,
        min: figures.length ? Math.min(...figures) : null,
        max: figures.length ? Math.max(...figures) : null,
        mean: mean(figures),
        median: median(figures),
      };
    })
    .filter((row) => row.figures > 0);
  return {
    entries: declared.length,
    wordEntries: declared.filter(
      (p) => (pick(p) as DeclaredTemperature).declaredWord !== null,
    ).length,
    rangeEntries: declared.filter(
      (p) => (pick(p) as DeclaredTemperature).value === null &&
        (pick(p) as DeclaredTemperature).declaredWord === null,
    ).length,
    bands,
    byUnit,
  };
}

/**
 * Describe the weather the writer declared across a range of entries.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no condition; entries with an unusable timestamp are counted
 * as invalid and excluded. An unusable `today` falls back to the
 * real today in `timeZone`; an unknown `timeZone` falls back to
 * UTC rather than throwing.
 */
export function weatherDepth(
  entries: readonly WeatherEntry[],
  options: WeatherDepthOptions = {},
): WeatherDepth {
  let timeZone = options.timeZone;
  let today: string;
  try {
    today =
      options.today !== undefined && isDateKey(options.today)
        ? options.today
        : todayKey(timeZone);
    // Probe the zone once so a bad zone fails here, not mid-loop.
    dateKey(0, timeZone);
  } catch {
    timeZone = "UTC";
    today =
      options.today !== undefined && isDateKey(options.today)
        ? options.today
        : todayKey(timeZone);
  }
  const maxProfiles = clampCap(
    options.maxProfiles,
    WEATHER_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxConditions = clampCap(
    options.maxConditions,
    WEATHER_DEPTH_DEFAULT_MAX_CONDITIONS,
  );
  const maxLabels = clampCap(options.maxLabels, WEATHER_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : WEATHER_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : WEATHER_DEPTH_DEFAULT_WINDOW_DAYS,
      ),
    ),
  );

  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );

  let invalidEntries = 0;
  let privateExcluded = 0;
  let futureEntries = 0;
  let explicitOffEntries = 0;
  let truncatedMarks = 0;
  let extraMarks = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: WeatherEntryProfile[] = [];

  for (const entry of sorted) {
    if (!Number.isFinite(entry.createdAt)) {
      invalidEntries++;
      continue;
    }
    try {
      dateKey(entry.createdAt, timeZone);
    } catch {
      invalidEntries++;
      continue;
    }
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    const marks = extractWeatherMarks(entry);
    if (marks.source === "explicit-off") explicitOffEntries++;
    truncatedMarks += marks.truncatedMarks;
    extraMarks +=
      marks.extraSkies.length +
      marks.extraTemperatures.length +
      marks.extraFeelsLike.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileWeatherEntry(entry, { timeZone });
    if (!profile) {
      invalidEntries++;
      continue;
    }
    if (profile.dateKey > today) futureEntries++;
    profilesAll.push(profile);
  }

  const readableEntries = profilesAll.length;
  const validEntries = readableEntries + privateExcluded;
  const marked = profilesAll.filter((p) => p.isMarked);
  const markedEntries = marked.length;
  const conditionProfiles = marked.filter((p) => p.conditions.length > 0);
  const conditionEntries = conditionProfiles.length;
  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // --- condition traces (canonical zero rows kept visible) ------------------
  const customConditionLabels = [
    ...new Set(marked.flatMap((p) => p.customConditions)),
  ].sort();
  const conditionIds: Array<{ condition: string; isCustom: boolean }> = [
    ...WEATHER_CONDITIONS.map((condition) => ({
      condition: condition as string,
      isCustom: false,
    })),
    ...customConditionLabels.map((condition) => ({
      condition,
      isCustom: true,
    })),
  ];

  const allReturns: WeatherReturn[] = [];
  const traceCondition = (
    condition: string,
    isCustom: boolean,
  ): WeatherConditionTrace => {
    const own = marked.filter((p) => p.conditions.includes(condition));
    const primary = own.filter((p) => p.primaryCondition === condition);
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    const skyCounts = new Map<string, number>();
    const bandCounts = new Map<string, number>();
    const seasonCounts = new Map<string, number>();
    const moodCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const energyValues: number[] = [];
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const hourBandCounts = new Map<WeatherHourBand, number>();
    for (const profile of own) {
      weekdayCounts[profile.weekday]++;
      hourBandCounts.set(
        profile.hourBand,
        (hourBandCounts.get(profile.hourBand) ?? 0) + 1,
      );
      const sky = profile.sky ?? profile.customSky;
      if (sky) countInto(skyCounts, [sky]);
      if (profile.temperature) {
        countInto(bandCounts, [tempBandRowOf(profile.temperature)]);
      }
      const season = statedSeasonOf(profile);
      if (season) countInto(seasonCounts, [season.season]);
      countInto(moodCounts, profile.moods);
      if (profile.methodId) countInto(methodCounts, [profile.methodId]);
      if (profile.energyRating !== null) {
        energyValues.push(profile.energyRating);
      }
    }
    let returns = 0;
    let longestQuietDays: number | null = null;
    for (let i = 1; i < ownDays.length; i++) {
      const quietDays = daysBetween(ownDays[i - 1], ownDays[i]) - 1;
      if (longestQuietDays === null || quietDays > longestQuietDays) {
        longestQuietDays = quietDays;
      }
      if (returnAfterQuietDays > 0 && quietDays >= returnAfterQuietDays) {
        returns++;
        allReturns.push({
          condition,
          returnedOn: ownDays[i],
          previousDay: ownDays[i - 1],
          quietDays,
        });
      }
    }
    return {
      condition,
      label: isCustom
        ? displayWeatherLabel(condition)
        : WEATHER_CONDITION_LABELS[condition as WeatherCondition],
      isCustom,
      entries: own.length,
      primaryEntries: primary.length,
      days: ownDays.length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      primaryWords: primary.reduce((sum, p) => sum + p.text.words, 0),
      medianWords: median(own.map((p) => p.text.words)),
      shareOfMarked: shareOf(own.length, markedEntries),
      shareOfConditionEntries: shareOf(own.length, conditionEntries),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
      spanDays:
        ownDays.length > 0
          ? daysBetween(ownDays[0], ownDays[ownDays.length - 1])
          : 0,
      daysSinceLast:
        ownDays.length > 0
          ? daysBetween(ownDays[ownDays.length - 1], today)
          : null,
      activeMonths: new Set(own.map((p) => p.monthKey)).size,
      years: [...new Set(own.map((p) => p.year))].sort((a, b) => a - b),
      weekdayCounts,
      hourBands: WEATHER_HOUR_BANDS.map((band) => ({
        band: band.id,
        label: band.label,
        entries: hourBandCounts.get(band.id) ?? 0,
      })),
      skies: topCounts(skyCounts, 5),
      tempBands: topCounts(bandCounts, 5),
      declaredSeasons: topCounts(seasonCounts, 5),
      moods: topCounts(moodCounts, 5),
      methods: topCounts(methodCounts, 5),
      energyRatings: {
        entries: energyValues.length,
        mean: mean(energyValues),
        median: median(energyValues),
      },
      returns,
      longestQuietDays,
    };
  };
  const allConditionTraces = conditionIds
    .map(({ condition, isCustom }) => traceCondition(condition, isCustom))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        Number(a.isCustom) - Number(b.isCustom) ||
        a.condition.localeCompare(b.condition),
    );
  const conditions = allConditionTraces.slice(0, maxConditions);
  const conditionsOmitted = allConditionTraces.length - conditions.length;
  const declaredConditionTraces = allConditionTraces.filter(
    (trace) => trace.entries > 0,
  );
  const distinctConditions = declaredConditionTraces.length;

  // --- breadth ----------------------------------------------------------------
  const mentions = marked.reduce((sum, p) => sum + p.conditions.length, 0);
  const topTrace = declaredConditionTraces[0] ?? null;
  const breadth: WeatherBreadth = {
    distinctConditions,
    mentions,
    mentionsPerConditionEntry:
      conditionEntries > 0 ? round2(mentions / conditionEntries) : null,
    topCondition: topTrace
      ? {
          condition: topTrace.condition,
          entries: topTrace.entries,
          shareOfMentions: shareOf(topTrace.entries, mentions),
        }
      : null,
    breadthEquivalentConditions:
      mentions > 0
        ? round2(
            1 /
              declaredConditionTraces.reduce(
                (sum, trace) => sum + (trace.entries / mentions) ** 2,
                0,
              ),
          )
        : null,
    singleEntryConditions: declaredConditionTraces.filter(
      (trace) => trace.entries === 1,
    ).length,
    multiDayConditions: declaredConditionTraces.filter(
      (trace) => trace.days >= 2,
    ).length,
  };

  // --- skies --------------------------------------------------------------------
  const customSkyLabels = [
    ...new Set(
      marked
        .map((p) => p.customSky)
        .filter((sky): sky is string => sky !== null),
    ),
  ].sort();
  const skies: WeatherSkyTrace[] = [
    ...WEATHER_SKIES.map((sky) => ({ sky: sky as string, isCustom: false })),
    ...customSkyLabels.map((sky) => ({ sky, isCustom: true })),
  ].map(({ sky, isCustom }) => {
    const own = marked.filter((p) => (p.sky ?? p.customSky) === sky);
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    return {
      sky,
      label: isCustom
        ? displayWeatherLabel(sky)
        : WEATHER_SKY_LABELS[sky as WeatherSky],
      isCustom,
      entries: own.length,
      days: ownDays.length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctConditions: new Set(own.flatMap((p) => p.conditions)).size,
      share: shareOf(own.length, markedEntries),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
    };
  });

  // --- markers + methods ---------------------------------------------------------
  const markerMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  for (const profile of marked) {
    for (const marker of new Set(profile.markers)) {
      accumulateLabel(markerMap, marker, profile.dateKey);
    }
    if (profile.methodId) {
      accumulateLabel(methodMap, profile.methodId, profile.dateKey);
    }
  }
  const allMarkers = labelTraces(markerMap, markedEntries);
  const markers = allMarkers.slice(0, maxLabels);
  const methods = labelTraces(methodMap, markedEntries).slice(0, maxLabels);

  // --- sequence of primary condition marks ---------------------------------------
  const sequenceProfiles = conditionProfiles;
  const routeMap = new Map<string, WeatherRoute>();
  const seenPrimary = new Set<string>();
  let stays = 0;
  let changes = 0;
  let sameDayChanges = 0;
  let returnsAfterElsewhere = 0;
  const runs: WeatherRun[] = [];
  for (let i = 0; i < sequenceProfiles.length; i++) {
    const profile = sequenceProfiles[i];
    const primary = profile.primaryCondition as string;
    const currentRun = runs[runs.length - 1];
    if (currentRun && currentRun.condition === primary) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      runs.push({
        condition: primary,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      });
    }
    if (i > 0) {
      const previous = sequenceProfiles[i - 1];
      const from = previous.primaryCondition as string;
      if (from === primary) {
        stays++;
      } else {
        changes++;
        if (previous.dateKey === profile.dateKey) sameDayChanges++;
        if (seenPrimary.has(primary)) returnsAfterElsewhere++;
        const key = `${from} ${primary}`;
        const route = routeMap.get(key);
        if (route) {
          route.steps++;
          if (previous.dateKey === profile.dateKey) route.sameDaySteps++;
          route.lastDay = profile.dateKey;
        } else {
          routeMap.set(key, {
            from,
            to: primary,
            steps: 1,
            sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
    seenPrimary.add(primary);
  }
  const allRoutes = [...routeMap.values()].sort(
    (a, b) =>
      b.steps - a.steps ||
      a.firstDay.localeCompare(b.firstDay) ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );
  const pairMap = new Map<
    string,
    { pair: WeatherPair; daySet: Set<string> }
  >();
  let coDeclaredEntries = 0;
  for (const profile of conditionProfiles) {
    const own = [...new Set(profile.conditions)].sort();
    if (own.length >= 2) coDeclaredEntries++;
    for (let i = 0; i < own.length; i++) {
      for (let j = i + 1; j < own.length; j++) {
        const key = `${own[i]} ${own[j]}`;
        const existing = pairMap.get(key);
        if (existing) {
          existing.pair.entries++;
          existing.daySet.add(profile.dateKey);
          existing.pair.days = existing.daySet.size;
          existing.pair.lastDay = profile.dateKey;
        } else {
          pairMap.set(key, {
            pair: {
              conditions: [own[i], own[j]],
              entries: 1,
              days: 1,
              firstDay: profile.dateKey,
              lastDay: profile.dateKey,
            },
            daySet: new Set([profile.dateKey]),
          });
        }
      }
    }
  }
  const allPairs = [...pairMap.values()]
    .map(({ pair }) => pair)
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.conditions[0].localeCompare(b.conditions[0]) ||
        a.conditions[1].localeCompare(b.conditions[1]),
    );
  const longestSequenceRun =
    runs.length > 0
      ? [...runs].sort(
          (a, b) =>
            b.entries - a.entries || a.firstDay.localeCompare(b.firstDay),
        )[0]
      : null;
  const sequence: WeatherSequence = {
    sequenceEntries: sequenceProfiles.length,
    steps: Math.max(0, sequenceProfiles.length - 1),
    stays,
    changes,
    sameDayChanges,
    returnsAfterElsewhere,
    distinctPrimaryConditions: seenPrimary.size,
    routes: allRoutes.slice(0, MAX_ROUTE_ROWS),
    routesOmitted: Math.max(0, allRoutes.length - MAX_ROUTE_ROWS),
    coDeclaredEntries,
    pairs: allPairs.slice(0, MAX_ROUTE_ROWS),
    pairsOmitted: Math.max(0, allPairs.length - MAX_ROUTE_ROWS),
    longestRun: longestSequenceRun,
    currentRun: runs[runs.length - 1] ?? null,
  };

  // --- declared days: runs and quiet gaps -----------------------------------------
  const markedEntriesByDay = new Map<string, number>();
  for (const profile of marked) {
    markedEntriesByDay.set(
      profile.dateKey,
      (markedEntriesByDay.get(profile.dateKey) ?? 0) + 1,
    );
  }
  const dayRuns: WeatherDeclaredDayRun[] = [];
  for (const day of markedDayKeys) {
    const current = dayRuns[dayRuns.length - 1];
    if (current && addDays(current.lastDay, 1) === day) {
      current.lastDay = day;
      current.days++;
      current.entries += markedEntriesByDay.get(day) ?? 0;
    } else {
      dayRuns.push({
        firstDay: day,
        lastDay: day,
        days: 1,
        entries: markedEntriesByDay.get(day) ?? 0,
      });
    }
  }
  const gapDays: number[] = [];
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  let longestQuiet: WeatherDeclaredDays["longestQuiet"] = null;
  for (let i = 1; i < markedDayKeys.length; i++) {
    const gap = daysBetween(markedDayKeys[i - 1], markedDayKeys[i]);
    const quietDays = gap - 1;
    gapDays.push(gap);
    if (gap === 1) nextDay++;
    else if (quietDays <= 6) quiet1To6++;
    else if (quietDays <= 29) quiet7To29++;
    else quiet30Plus++;
    if (!longestQuiet || quietDays > longestQuiet.quietDays) {
      longestQuiet = {
        afterDay: markedDayKeys[i - 1],
        beforeDay: markedDayKeys[i],
        quietDays,
      };
    }
  }
  const MAX_DAY_RUNS = 48;
  const declaredDays: WeatherDeclaredDays = {
    days: markedDayKeys.length,
    runs:
      dayRuns.length > MAX_DAY_RUNS
        ? dayRuns.slice(dayRuns.length - MAX_DAY_RUNS)
        : dayRuns,
    runsOmitted: Math.max(0, dayRuns.length - MAX_DAY_RUNS),
    longestRun:
      dayRuns.length > 0
        ? [...dayRuns].sort(
            (a, b) => b.days - a.days || a.firstDay.localeCompare(b.firstDay),
          )[0]
        : null,
    latestRun: dayRuns[dayRuns.length - 1] ?? null,
    gaps: gapDays.length,
    nextDay,
    quiet1To6,
    quiet7To29,
    quiet30Plus,
    medianGapDays: median(gapDays),
    meanGapDays: mean(gapDays),
    longestQuiet,
    daysSinceLastDeclared:
      lastMarkedDay !== null ? daysBetween(lastMarkedDay, today) : null,
  };

  // --- months, years, windows -------------------------------------------------------
  const firstDeclaredMonth = new Map<string, string>();
  const firstDeclaredYear = new Map<string, number>();
  for (const profile of conditionProfiles) {
    for (const condition of profile.conditions) {
      if (!firstDeclaredMonth.has(condition)) {
        firstDeclaredMonth.set(condition, profile.monthKey);
        firstDeclaredYear.set(condition, profile.year);
      }
    }
  }
  const monthKeys = [...new Set(marked.map((p) => p.monthKey))].sort();
  const allMonths: WeatherMonthUse[] = monthKeys.map((monthKey) => {
    const own = marked.filter((p) => p.monthKey === monthKey);
    return {
      monthKey,
      markedEntries: own.length,
      conditionEntries: own.filter((p) => p.conditions.length > 0).length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctConditions: new Set(own.flatMap((p) => p.conditions)).size,
      newConditions: [...firstDeclaredMonth.entries()]
        .filter(([, month]) => month === monthKey)
        .map(([condition]) => condition)
        .sort(),
    };
  });
  const months =
    allMonths.length > MAX_MONTH_ROWS
      ? allMonths.slice(allMonths.length - MAX_MONTH_ROWS)
      : allMonths;
  const yearValues = [...new Set(marked.map((p) => p.year))].sort(
    (a, b) => a - b,
  );
  const years: WeatherYearUse[] = yearValues.map((year) => {
    const own = marked.filter((p) => p.year === year);
    return {
      year,
      markedEntries: own.length,
      conditionEntries: own.filter((p) => p.conditions.length > 0).length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctConditions: new Set(own.flatMap((p) => p.conditions)).size,
      newConditions: [...firstDeclaredYear.entries()]
        .filter(([, declaredYear]) => declaredYear === year)
        .map(([condition]) => condition)
        .sort(),
    };
  });

  const windowFor = (endDay: string): WeatherWindow => {
    const startDay = addDays(endDay, -(windowDays - 1));
    const own = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const conditionCounts = new Map<string, number>();
    for (const profile of own) countInto(conditionCounts, profile.conditions);
    const firstInWindow = new Set<string>();
    for (const profile of conditionProfiles) {
      if (profile.dateKey < startDay) {
        for (const condition of profile.conditions) {
          firstInWindow.add(condition);
        }
      }
    }
    return {
      startDay,
      endDay,
      markedEntries: own.length,
      conditionEntries: own.filter((p) => p.conditions.length > 0).length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctConditions: new Set(own.flatMap((p) => p.conditions)).size,
      newConditions: [
        ...new Set(
          own
            .flatMap((p) => p.conditions)
            .filter((condition) => !firstInWindow.has(condition)),
        ),
      ].sort(),
      topConditions: topCounts(conditionCounts, 5),
    };
  };
  const recentWindow = windowFor(today);
  const priorWindow = windowFor(addDays(today, -windowDays));

  // --- returns, most recent first -----------------------------------------------------
  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) ||
      a.condition.localeCompare(b.condition),
  );
  const returns = allReturns.slice(0, MAX_RETURN_ROWS);

  // --- season cross-read, stated only ---------------------------------------------------
  const statedSeasonProfiles = profilesAll.filter(
    (p) => statedSeasonOf(p) !== null,
  );
  const bothSeason = marked.filter((p) => statedSeasonOf(p) !== null);
  const customSeasonLabels = [
    ...new Set(
      bothSeason
        .map((p) => p.customDeclaredSeason)
        .filter((season): season is string => season !== null),
    ),
  ].sort();
  const bySeason: WeatherSeasonRow[] = [
    ...SEASON_KINDS.map((season) => ({
      season: season as string,
      isCustom: false,
    })),
    ...customSeasonLabels.map((season) => ({ season, isCustom: true })),
  ].map(({ season, isCustom }) => {
    const own = bothSeason.filter(
      (p) => statedSeasonOf(p)?.season === season,
    );
    const conditionCounts = new Map<string, number>();
    const bandCounts = new Map<string, number>();
    for (const profile of own) {
      countInto(conditionCounts, profile.conditions);
      if (profile.temperature) {
        countInto(bandCounts, [tempBandRowOf(profile.temperature)]);
      }
    }
    return {
      season,
      label: isCustom
        ? displayWeatherLabel(season)
        : SEASON_KIND_LABELS[season as SeasonKind],
      isCustom,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      distinctConditions: new Set(own.flatMap((p) => p.conditions)).size,
      topConditions: topCounts(conditionCounts, 5),
      tempBands: topCounts(bandCounts, 5),
    };
  });
  const cellMap = new Map<
    string,
    { cell: WeatherSeasonCell; daySet: Set<string> }
  >();
  for (const profile of bothSeason) {
    const season = statedSeasonOf(profile) as { season: string };
    for (const condition of new Set(profile.conditions)) {
      const key = `${condition} ${season.season}`;
      const existing = cellMap.get(key);
      if (existing) {
        existing.cell.entries++;
        existing.daySet.add(profile.dateKey);
        existing.cell.days = existing.daySet.size;
      } else {
        cellMap.set(key, {
          cell: {
            condition,
            season: season.season,
            entries: 1,
            days: 1,
          },
          daySet: new Set([profile.dateKey]),
        });
      }
    }
  }
  const allCells = [...cellMap.values()]
    .map(({ cell }) => cell)
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.condition.localeCompare(b.condition) ||
        a.season.localeCompare(b.season),
    );
  const seasonCrossRead: WeatherSeasonCrossRead = {
    statedSeasonEntries: statedSeasonProfiles.length,
    bothDeclaredEntries: bothSeason.length,
    weatherWithoutStatedSeason: markedEntries - bothSeason.length,
    statedSeasonWithoutWeather:
      statedSeasonProfiles.length - bothSeason.length,
    bySeason,
    matrix: allCells.slice(0, MAX_MATRIX_ROWS),
    matrixOmitted: Math.max(0, allCells.length - MAX_MATRIX_ROWS),
  };

  // --- mood / energy cross-read, both declared --------------------------------------------
  const weatherAndMood = marked.filter((p) => p.moods.length > 0);
  const moodMap = new Map<string, LabelAccum>();
  for (const profile of weatherAndMood) {
    for (const mood of new Set(profile.moods)) {
      accumulateLabel(moodMap, mood, profile.dateKey);
    }
  }
  const allMoods = labelTraces(moodMap, weatherAndMood.length);
  const weatherAndEnergy = marked.filter(
    (p) => p.energyLabel !== null || p.energyRating !== null,
  );
  const energyLabelMap = new Map<string, LabelAccum>();
  const energyValues: number[] = [];
  for (const profile of weatherAndEnergy) {
    if (profile.energyLabel) {
      accumulateLabel(energyLabelMap, profile.energyLabel, profile.dateKey);
    }
    if (profile.energyRating !== null) energyValues.push(profile.energyRating);
  }
  const allEnergyLabels = labelTraces(
    energyLabelMap,
    weatherAndEnergy.length,
  );
  const moodEnergyCrossRead: WeatherMoodEnergyCrossRead = {
    weatherAndMoodEntries: weatherAndMood.length,
    weatherWithoutMoodEntries: markedEntries - weatherAndMood.length,
    moodWithoutWeatherEntries: profilesAll.filter(
      (p) => !p.isMarked && p.moods.length > 0,
    ).length,
    moods: allMoods.slice(0, maxLabels),
    moodsOmitted: Math.max(0, allMoods.length - maxLabels),
    weatherAndEnergyEntries: weatherAndEnergy.length,
    weatherWithoutEnergyEntries: markedEntries - weatherAndEnergy.length,
    energyWithoutWeatherEntries: profilesAll.filter(
      (p) =>
        !p.isMarked && (p.energyLabel !== null || p.energyRating !== null),
    ).length,
    energyLabels: allEnergyLabels.slice(0, maxLabels),
    energyLabelsOmitted: Math.max(0, allEnergyLabels.length - maxLabels),
    energyRatings: {
      entries: energyValues.length,
      mean: mean(energyValues),
      median: median(energyValues),
    },
  };

  // --- clock, shape, length ------------------------------------------------------------------
  const weekdays = WEATHER_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as WeatherWeekday,
      label,
      markedEntries: own.length,
      conditionEntries: own.filter((p) => p.conditions.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const hourBands = WEATHER_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      conditionEntries: own.filter((p) => p.conditions.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapeIds: WeatherShape[] = [
    "empty",
    "single-line",
    "paragraphs",
    "list",
    "mixed",
  ];
  const shapes = shapeIds.map((shape) => {
    const own = marked.filter((p) => p.text.shape === shape);
    return {
      shape,
      label: WEATHER_SHAPE_LABELS[shape],
      entries: own.length,
      share: shareOf(own.length, markedEntries),
    };
  });
  const lengthBands = WEATHER_LENGTH_BANDS.map((band) => {
    const own = marked.filter((p) => p.text.lengthBand === band.id);
    return {
      id: band.id,
      label: band.label,
      entries: own.length,
      share: shareOf(own.length, markedEntries),
    };
  });

  const temperature = summarizeTemperatures(marked, (p) => p.temperature);
  const feelsLike = summarizeTemperatures(marked, (p) => p.feelsLike);

  // --- label + observations ---------------------------------------------------------------------
  const plural = (count: number, one: string, many: string): string =>
    count === 1 ? one : many;
  const labelParts: string[] = [];
  if (readableEntries === 0) {
    labelParts.push("No readable entries yet");
  } else if (markedEntries === 0) {
    labelParts.push(
      `${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, none with a weather mark yet`,
    );
  } else {
    labelParts.push(
      `${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry carries", "entries carry")} a weather mark`,
    );
    if (conditionEntries > 0) {
      labelParts.push(
        `declaring ${distinctConditions} ${plural(distinctConditions, "condition", "conditions")} across ${conditionEntries} ${plural(conditionEntries, "entry", "entries")}`,
      );
    }
    labelParts.push(
      `on ${markedDayKeys.length} ${plural(markedDayKeys.length, "day", "days")}`,
    );
  }
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry has", "entries have")} an unusable date`,
    );
  }
  if (futureEntries > 0) {
    labelParts.push(
      `${futureEntries} ${plural(futureEntries, "entry is", "entries are")} dated after today`,
    );
  }
  const label = `${labelParts.join("; ")}.`;

  const observations: string[] = [];
  if (markedEntries >= WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE) {
    if (topTrace && conditionEntries >= WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `“${topTrace.condition}” is the most-declared condition: ${topTrace.entries} of ${conditionEntries} entries declaring a condition, on ${topTrace.days} ${plural(topTrace.days, "day", "days")}.`,
      );
    }
    if (distinctConditions >= 3 && breadth.breadthEquivalentConditions !== null) {
      observations.push(
        `Declarations spread across ${distinctConditions} conditions, with a breadth equivalent of ${breadth.breadthEquivalentConditions} evenly declared conditions.`,
      );
    }
    const topBand = [...temperature.bands]
      .filter((row) => row.entries > 0)
      .sort((a, b) => b.entries - a.entries)[0];
    if (
      topBand &&
      temperature.entries >= WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE &&
      WEATHER_TEMP_BAND_ORDER.includes(topBand.band as WeatherTempBand)
    ) {
      observations.push(
        `The ${topBand.band} band holds ${topBand.entries} of ${temperature.entries} declared temperatures, as declared in their own units or words.`,
      );
    }
    if (declaredDays.longestRun && declaredDays.longestRun.days >= 3) {
      const run = declaredDays.longestRun;
      observations.push(
        `The longest run of days carrying a weather mark is ${run.days} days (${run.firstDay} to ${run.lastDay}). Quiet days between marks subtract nothing.`,
      );
    }
    if (allReturns.length > 0) {
      const latest = allReturns[0];
      observations.push(
        `Coming back counts here: ${allReturns.length} ${plural(allReturns.length, "condition was", "conditions were")} declared again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${latest.condition}” on ${latest.returnedOn}. The earlier declarations stayed counted the whole time.`,
      );
    }
    if (bothSeason.length >= WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE) {
      const topSeason = [...bySeason].sort((a, b) => b.entries - a.entries)[0];
      if (topSeason && topSeason.entries > 0) {
        observations.push(
          `${bothSeason.length} entries declare weather beside a stated season; “${topSeason.season}” is the most-stated of those seasons, on ${topSeason.entries} of them. Seasons here are the ones you stated, never the calendar's.`,
        );
      }
    }
    if (
      weatherAndMood.length >= WEATHER_DEPTH_MIN_OBSERVATION_SAMPLE &&
      allMoods.length > 0
    ) {
      const topMood = allMoods[0];
      observations.push(
        `On entries declaring both weather and a mood word, “${topMood.label}” is the most-tagged mood: ${topMood.entries} of ${weatherAndMood.length} such entries. That is co-occurrence of your marks, stated with its sample size.`,
      );
    }
  }

  const profiles =
    maxProfiles === 0
      ? []
      : profilesAll.slice(Math.max(0, profilesAll.length - maxProfiles));

  return {
    disclaimer: WEATHER_DEPTH_DISCLAIMER,
    label,
    today,
    totalEntries: entries.length,
    validEntries,
    invalidEntries,
    privateExcluded,
    readableEntries,
    futureEntries,
    markedEntries,
    unmarkedEntries: readableEntries - markedEntries,
    explicitOffEntries,
    conditionEntries,
    conditionlessMarkedEntries: markedEntries - conditionEntries,
    skyEntries: marked.filter((p) => p.sky !== null || p.customSky !== null)
      .length,
    temperatureEntries: temperature.entries,
    feelsLikeEntries: feelsLike.entries,
    markedShare: shareOf(markedEntries, readableEntries),
    writingDays: writingDayKeys.length,
    markedDays: markedDayKeys.length,
    firstDay,
    lastDay,
    firstMarkedDay,
    lastMarkedDay,
    markedSpanDays:
      firstMarkedDay !== null && lastMarkedDay !== null
        ? daysBetween(firstMarkedDay, lastMarkedDay)
        : 0,
    totalWords: profilesAll.reduce((sum, p) => sum + p.text.words, 0),
    markedWords: marked.reduce((sum, p) => sum + p.text.words, 0),
    medianMarkedWords: median(marked.map((p) => p.text.words)),
    conditions,
    conditionsOmitted,
    distinctConditions,
    breadth,
    skies,
    temperature,
    feelsLike,
    markers,
    markersOmitted: Math.max(0, allMarkers.length - maxLabels),
    sequence,
    declaredDays,
    months,
    monthsOmitted: Math.max(0, allMonths.length - MAX_MONTH_ROWS),
    years,
    recentWindow,
    priorWindow,
    windowDays,
    returns,
    returnCount: allReturns.length,
    returnAfterQuietDays,
    seasonCrossRead,
    moodEnergyCrossRead,
    weekdays,
    hourBands,
    shapes,
    lengthBands,
    methods,
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraMarks,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations: observations.slice(0, 6),
  };
}

// ---------------------------------------------------------------------------
// chart + text renderings (descriptive copy only)
// ---------------------------------------------------------------------------

export interface WeatherDepthChartBar {
  condition: string;
  label: string;
  entries: number;
  days: number;
  /** entries / maxEntries, 0–1, rounded to 4 places. */
  width: number;
}

export interface WeatherDepthChart {
  label: string;
  maxEntries: number;
  bars: WeatherDepthChartBar[];
}

/** Bars for the declared conditions, most-declared first. */
export function weatherDepthChart(depth: WeatherDepth): WeatherDepthChart {
  const declared = depth.conditions.filter((trace) => trace.entries > 0);
  const maxEntries = declared.reduce(
    (max, trace) => Math.max(max, trace.entries),
    0,
  );
  return {
    label:
      depth.conditionEntries === 0
        ? "No declared conditions yet."
        : `Declared conditions across ${depth.conditionEntries} ${depth.conditionEntries === 1 ? "entry" : "entries"} declaring a condition.`,
    maxEntries,
    bars: declared.map((trace) => ({
      condition: trace.condition,
      label: trace.label,
      entries: trace.entries,
      days: trace.days,
      width: maxEntries > 0 ? round4(trace.entries / maxEntries) : 0,
    })),
  };
}

/** Plain-text rendering of the depth, disclaimer included. */
export function weatherDepthText(depth: WeatherDepth): string {
  const lines: string[] = [depth.label];
  const declared = depth.conditions.filter((trace) => trace.entries > 0);
  for (const trace of declared) {
    lines.push(
      `${trace.label} (${trace.condition}): ${trace.entries} ${trace.entries === 1 ? "entry" : "entries"} on ${trace.days} ${trace.days === 1 ? "day" : "days"}`,
    );
  }
  const bandRows = depth.temperature.bands.filter((row) => row.entries > 0);
  if (bandRows.length > 0) {
    lines.push(
      `Declared temperature bands: ${bandRows
        .map((row) => `${row.band} ${row.entries}`)
        .join(", ")} (of ${depth.temperature.entries} declared temperatures, each as stated).`,
    );
  }
  if (depth.sequence.steps > 0) {
    lines.push(
      `Primary condition in entry order: stayed on ${depth.sequence.stays} of ${depth.sequence.steps} steps, changed on ${depth.sequence.changes}.`,
    );
  }
  if (depth.declaredDays.days > 0) {
    const longest = depth.declaredDays.longestRun;
    lines.push(
      `Weather marks sit on ${depth.declaredDays.days} ${depth.declaredDays.days === 1 ? "day" : "days"}${
        longest && longest.days > 1
          ? `; the longest run of declared days is ${longest.days} days (${longest.firstDay} to ${longest.lastDay})`
          : ""
      }.`,
    );
  }
  if (depth.seasonCrossRead.bothDeclaredEntries > 0) {
    lines.push(
      `${depth.seasonCrossRead.bothDeclaredEntries} entries declare weather beside a stated season; ${depth.seasonCrossRead.weatherWithoutStatedSeason} weather-marked entries state no season and sit in no season row.`,
    );
  }
  for (const observation of depth.observations) lines.push(observation);
  lines.push(depth.disclaimer);
  return lines.join("\n");
}
