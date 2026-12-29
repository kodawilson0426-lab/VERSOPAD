/*
 * Wave 26 lane 4 tests: weather depth (weatherDepth.ts).
 * Anchors: weather exists only when the writer marked it (fields or
 * namespaced tags) — titles and body text are never scanned, a bare
 * `rain` tag is not a mark, no location or forecast is read,
 * condition / sky / temperature never imply one another, a declared
 * temperature stays in its stated unit (never converted, never
 * banded by guessing a unit), the season cross-read uses stated
 * seasons only and never the calendar, mood/energy co-occurrence
 * needs both sides declared, private entries count by existence
 * with exclusions stated, quiet stretches subtract nothing and
 * returns are counted as returns, and there is no score, ranking,
 * schedule pressure, causal claim, or health claim anywhere in the
 * result or its copy.
 */
import { describe, expect, it } from "vitest";
import {
  WEATHER_CONDITIONS,
  WEATHER_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
  WEATHER_DEPTH_DEFAULT_WINDOW_DAYS,
  WEATHER_DEPTH_DISCLAIMER,
  WEATHER_PROMPTS,
  WEATHER_SKIES,
  WEATHER_TEMP_BAND_ORDER,
  displayWeatherLabel,
  extractWeatherMarks,
  filterWeatherEntries,
  isWeatherMarkedEntry,
  normalizeWeatherCondition,
  normalizeWeatherLabel,
  normalizeWeatherSky,
  normalizeWeatherTempUnit,
  normalizeWeatherTempWord,
  parseDeclaredTemperature,
  profileWeatherEntry,
  profileWeatherText,
  weatherDepth,
  weatherDepthChart,
  weatherDepthText,
  weatherFeelsLikeTagFor,
  weatherHourBandForHour,
  weatherLocalHour,
  weatherMarkerTagFor,
  weatherPromptForDate,
  weatherSkyTagFor,
  weatherTagFor,
  weatherTempBandFor,
  weatherTempTagFor,
  weatherWeekdayOf,
  type WeatherEntry,
} from "../src/journal/weatherDepth";

const TZ = "UTC";
const TODAY = "2026-12-10";
const at = (date: string, hour = 12, minute = 0): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour, minute);
};
let seq = 0;
const entry = (
  date: string,
  hour: number,
  extra: Partial<WeatherEntry> = {},
): WeatherEntry => ({
  id: `weather-${seq++}`,
  title: "Entry",
  bodyText: "some words here",
  createdAt: at(date, hour),
  updatedAt: at(date, hour),
  ...extra,
});
const depthOf = (entries: WeatherEntry[], options = {}) =>
  weatherDepth(entries, { today: TODAY, timeZone: TZ, ...options });

const BANNED_COPY =
  /\bstreak|broken|missed|failed|failure|reset|overdue|at risk|behind schedule|lost your|should|must|works|effective|heals|improves|boosts|causes|score|ranked|best weather|worst weather|favorite weather/i;

/**
 * Ten marked readable entries (nine declaring a condition), one
 * unmarked readable entry full of weather words, and one private
 * entry carrying weather tags. Primary sequence: rain, rain, sunny,
 * rain, fog, snow, snow, clear, rain.
 */
const mainFixture = (): WeatherEntry[] => [
  entry("2026-09-01", 7, {
    weather: ["rain", "wind"],
    sky: "overcast",
    temp: "58f",
    weatherMarker: "puddles",
    mood: "quiet",
    energy: 2,
    season: "autumn",
    bodyText: "- rain\n- window",
  }),
  entry("2026-09-02", 7, {
    tags: ["weather:rain", "sky:overcast", "temp:55f", "mood:quiet"],
  }),
  entry("2026-09-03", 9, {
    weather: "sunny",
    sky: "clear",
    temp: "72f",
    mood: "hopeful",
    energy: 4,
    season: "autumn",
  }),
  entry("2026-10-05", 9, {
    weather: ["rain", "fog"],
    temp: "48f",
    weatherMarker: "wet leaves",
    mood: "quiet",
    energy: 3,
  }),
  entry("2026-10-06", 12, {
    tags: ["weather:fog", "temp:cold", "feels-like:38f"],
  }),
  entry("2026-11-02", 18, {
    weather: "snow",
    sky: "grey",
    temp: "28f",
    mood: "hushed",
    season: "winter",
  }),
  entry("2026-12-01", 7, {
    weather: "snow",
    temp: "-2c",
    weatherMarker: "first ice",
    mood: "quiet",
  }),
  entry("2026-12-02", 12, {
    weather: "clear",
    sky: "starry",
    temp: 35,
    energy: "wired",
  }),
  entry("2026-12-03", 12, {
    tags: ["weather:rain", "temp:44f", "mood:hopeful", "season:winter"],
  }),
  entry("2026-12-10", 12, { weather: true, weatherMarker: "checked sky" }),
  entry("2026-12-04", 12, {
    title: "Rain all day",
    bodyText: "rain snow storm sunny 72 degrees",
  }),
  entry("2026-12-05", 12, {
    private: true,
    weather: "secret-storm",
    tags: ["weather:secret-rain", "temp:66f", "mood:secret"],
  }),
];

// ---------------------------------------------------------------------------
// labels + vocabularies
// ---------------------------------------------------------------------------

describe("weather labels and vocabularies", () => {
  it("normalizes labels lightly and keeps the writer's words", () => {
    expect(normalizeWeatherLabel(" Sea Mist ")).toBe("sea-mist");
    expect(normalizeWeatherLabel("#the  long   rain")).toBe("the-long-rain");
    expect(normalizeWeatherLabel("")).toBeNull();
    expect(normalizeWeatherLabel("!!!")).toBeNull();
    expect(normalizeWeatherLabel("x".repeat(61))).toBeNull();
    expect(normalizeWeatherLabel(42)).toBeNull();
    // Near-miss labels are never merged on suspicion.
    expect(normalizeWeatherLabel("sea mist")).not.toBe(
      normalizeWeatherLabel("mist"),
    );
    expect(displayWeatherLabel("partly-cloudy")).toBe("Partly cloudy");
    expect(displayWeatherLabel("!!!")).toBe("");
  });

  it("folds condition and sky aliases, leaves unknown words custom", () => {
    expect(normalizeWeatherCondition("raining")).toBe("rain");
    expect(normalizeWeatherCondition("Partly Cloudy")).toBe("partly-cloudy");
    expect(normalizeWeatherCondition("sea mist")).toBeNull();
    expect(WEATHER_CONDITIONS).toContain("thunderstorm");
    expect(new Set(WEATHER_CONDITIONS).size).toBe(WEATHER_CONDITIONS.length);
    expect(normalizeWeatherSky("grey")).toBe("overcast");
    expect(normalizeWeatherSky("stars")).toBe("starry");
    expect(normalizeWeatherSky("purple")).toBeNull();
    expect(WEATHER_SKIES).toContain("moonlit");
  });

  it("bands declared figures by the stated thresholds in their unit", () => {
    expect(weatherTempBandFor(32, "f")).toBe("freezing");
    expect(weatherTempBandFor(33, "f")).toBe("cold");
    expect(weatherTempBandFor(50, "f")).toBe("cold");
    expect(weatherTempBandFor(51, "f")).toBe("cool");
    expect(weatherTempBandFor(75, "f")).toBe("mild");
    expect(weatherTempBandFor(76, "f")).toBe("warm");
    expect(weatherTempBandFor(90, "f")).toBe("hot");
    expect(weatherTempBandFor(0, "c")).toBe("freezing");
    expect(weatherTempBandFor(10, "c")).toBe("cold");
    expect(weatherTempBandFor(24, "c")).toBe("mild");
    expect(weatherTempBandFor(32, "c")).toBe("hot");
    expect(weatherTempBandFor(Number.NaN, "f")).toBeNull();
    expect(WEATHER_TEMP_BAND_ORDER).toEqual([
      "freezing",
      "cold",
      "cool",
      "mild",
      "warm",
      "hot",
    ]);
    expect(normalizeWeatherTempWord("chilly")).toBe("cool");
    expect(normalizeWeatherTempWord("balmy")).toBe("warm");
    expect(normalizeWeatherTempWord("pleasant")).toBeNull();
    expect(normalizeWeatherTempUnit("°C")).toBe("c");
    expect(normalizeWeatherTempUnit("fahrenheit")).toBe("f");
    expect(normalizeWeatherTempUnit("kelvin")).toBe("k");
    expect(normalizeWeatherTempUnit("rankine")).toBeNull();
  });

  it("parses declared temperatures exactly as stated, never converting", () => {
    expect(parseDeclaredTemperature("72f")).toMatchObject({
      value: 72,
      unit: "f",
      band: "mild",
    });
    expect(parseDeclaredTemperature("72 °F")).toMatchObject({ value: 72, unit: "f" });
    expect(parseDeclaredTemperature("-3 degrees celsius")).toMatchObject({
      value: -3,
      unit: "c",
      band: "freezing",
    });
    expect(parseDeclaredTemperature(72, "f")).toMatchObject({
      value: 72,
      unit: "f",
      band: "mild",
    });
    // A written unit wins over the hint; the figure is not converted.
    expect(parseDeclaredTemperature("20c", "f")).toMatchObject({
      value: 20,
      unit: "c",
      band: "mild",
    });
    // No stated unit: value kept, band left null rather than guessed.
    expect(parseDeclaredTemperature("72")).toMatchObject({
      value: 72,
      unit: null,
      band: null,
    });
    expect(parseDeclaredTemperature(72)).toMatchObject({ band: null });
    // A band word keeps its band and invents no figure.
    expect(parseDeclaredTemperature("cold")).toMatchObject({
      value: null,
      band: "cold",
      declaredWord: "cold",
    });
    // A stated range keeps both ends and no invented midpoint.
    expect(parseDeclaredTemperature("68-74f")).toMatchObject({
      value: null,
      low: 68,
      high: 74,
      unit: "f",
      band: "mild",
      spannedBands: [],
    });
    expect(parseDeclaredTemperature("60-80f")).toMatchObject({
      band: null,
      spannedBands: ["cool", "mild", "warm"],
    });
    expect(parseDeclaredTemperature("74-68f")).toMatchObject({
      low: 68,
      high: 74,
    });
    expect(parseDeclaredTemperature("warmish")).toBeNull();
    expect(parseDeclaredTemperature("999f")).toBeNull();
    expect(parseDeclaredTemperature("")).toBeNull();
    expect(parseDeclaredTemperature(null)).toBeNull();
  });

  it("builds tags the extractor reads back", () => {
    expect(weatherTagFor()).toBe("weather");
    expect(weatherTagFor("Raining")).toBe("weather:rain");
    expect(weatherTagFor("sea mist")).toBe("weather:sea-mist");
    expect(weatherTagFor("!!!")).toBeNull();
    expect(weatherSkyTagFor("grey")).toBe("sky:overcast");
    expect(weatherSkyTagFor("purple")).toBe("sky:purple");
    expect(weatherTempTagFor("72f")).toBe("temp:72f");
    expect(weatherTempTagFor(72)).toBe("temp:72");
    expect(weatherTempTagFor("cold")).toBe("temp:cold");
    expect(weatherTempTagFor("68-74f")).toBe("temp:68-74f");
    expect(weatherTempTagFor("warmish")).toBeNull();
    expect(weatherFeelsLikeTagFor("38f")).toBe("feels-like:38f");
    expect(weatherMarkerTagFor("first frost")).toBe("weather-marker:first-frost");

    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        tags: [
          weatherTagFor("rain") as string,
          weatherSkyTagFor("overcast") as string,
          weatherTempTagFor("48f") as string,
          weatherFeelsLikeTagFor("38f") as string,
          weatherMarkerTagFor("puddles") as string,
        ],
      }),
    );
    expect(marks.conditions).toEqual(["rain"]);
    expect(marks.sky).toBe("overcast");
    expect(marks.temperature).toMatchObject({ value: 48, unit: "f" });
    expect(marks.feelsLike).toMatchObject({ value: 38, unit: "f" });
    expect(marks.markers).toEqual(["puddles"]);
    expect(marks.source).toBe("tag");
  });
});

// ---------------------------------------------------------------------------
// mark extraction
// ---------------------------------------------------------------------------

describe("extractWeatherMarks", () => {
  it("merges fields and tags, first condition primary, duplicates folded", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        weather: ["Raining", "wind"],
        tags: ["weather:rain", "condition:fog", "weather:sea-mist"],
      }),
    );
    expect(marks.conditions).toEqual(["rain", "wind", "fog", "sea-mist"]);
    expect(marks.canonicalConditions).toEqual(["rain", "wind", "fog"]);
    expect(marks.customConditions).toEqual(["sea-mist"]);
    expect(marks.primaryCondition).toBe("rain");
    expect(marks.isMarked).toBe(true);
    expect(marks.source).toBe("field-and-tag");
  });

  it("accepts every field spelling for conditions, sky, and temperature", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        declaredWeather: "rain",
        weatherCondition: "wind",
        weatherConditions: ["fog"],
        declaredSky: "overcast",
        temperature: "48f",
        weatherFeelsLike: "38f",
        weatherMarkers: ["puddles"],
      }),
    );
    expect(marks.conditions).toEqual(["rain", "wind", "fog"]);
    expect(marks.sky).toBe("overcast");
    expect(marks.temperature).toMatchObject({ value: 48 });
    expect(marks.feelsLike).toMatchObject({ value: 38 });
    expect(marks.markers).toEqual(["puddles"]);
    expect(marks.source).toBe("field");
  });

  it("never derives condition, sky, or temperature from one another", () => {
    const sunny = extractWeatherMarks(entry("2026-12-01", 7, { weather: "sunny" }));
    expect(sunny.sky).toBeNull();
    expect(sunny.temperature).toBeNull();
    const skyOnly = extractWeatherMarks(entry("2026-12-01", 7, { sky: "clear" }));
    expect(skyOnly.conditions).toEqual([]);
    expect(skyOnly.isMarked).toBe(true);
    const tempOnly = extractWeatherMarks(
      entry("2026-12-01", 7, { temp: "28f" }),
    );
    expect(tempOnly.conditions).toEqual([]);
    expect(tempOnly.sky).toBeNull();
  });

  it("keeps custom sky words and reports extras, first wins", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        weather: "rain",
        sky: "purple",
        temp: "48f",
        tags: ["sky:overcast", "temp:72f", "feels-like:38f", "feels-like:40f"],
      }),
    );
    expect(marks.sky).toBeNull();
    expect(marks.customSky).toBe("purple");
    expect(marks.extraSkies).toEqual(["overcast"]);
    expect(marks.temperature).toMatchObject({ value: 48 });
    expect(marks.extraTemperatures).toHaveLength(1);
    expect(marks.extraTemperatures[0]).toMatchObject({ value: 72 });
    expect(marks.feelsLike).toMatchObject({ value: 38 });
    expect(marks.extraFeelsLike).toHaveLength(1);
  });

  it("applies a tempUnit hint only to figures carrying no unit", () => {
    const hinted = extractWeatherMarks(
      entry("2026-12-01", 7, { temp: 72, tempUnit: "fahrenheit" }),
    );
    expect(hinted.temperature).toMatchObject({ value: 72, unit: "f", band: "mild" });
    const written = extractWeatherMarks(
      entry("2026-12-01", 7, { temp: "20c", tempUnit: "f" }),
    );
    expect(written.temperature).toMatchObject({ value: 20, unit: "c" });
  });

  it("never scans title or body text, and a bare rain tag is not a mark", () => {
    const e = entry("2026-12-01", 7, {
      title: "Rain and snow",
      bodyText: "weather:rain sky:clear temp:72f, a downpour at 40 degrees",
      tags: ["rain", "sunny", "cold"],
    });
    expect(extractWeatherMarks(e).isMarked).toBe(false);
    expect(isWeatherMarkedEntry(e)).toBe(false);
  });

  it("ignores location and forecast fields a caller passes along", () => {
    const e = {
      ...entry("2026-12-01", 7, { weather: "rain" }),
      latitude: 40.123456,
      longitude: -73.654321,
      city: "Example Town",
      forecast: "sunny tomorrow",
    } as WeatherEntry;
    expect(extractWeatherMarks(e).conditions).toEqual(["rain"]);
    const serialized = JSON.stringify(depthOf([e]));
    expect(serialized).not.toContain("40.123456");
    expect(serialized).not.toContain("Example Town");
    expect(serialized).not.toContain("latitude");
    expect(serialized).not.toContain("forecast");
  });

  it("bare marks count as marked without declaring a condition", () => {
    expect(
      extractWeatherMarks(entry("2026-12-01", 7, { weather: true })).isMarked,
    ).toBe(true);
    const tagged = extractWeatherMarks(
      entry("2026-12-01", 7, { tags: ["weather"] }),
    );
    expect(tagged.isMarked).toBe(true);
    expect(tagged.conditions).toEqual([]);
    expect(tagged.primaryCondition).toBeNull();
  });

  it("explicit weather:false overrides every other mark", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        weather: false,
        sky: "clear",
        temp: "72f",
        tags: ["weather:rain", "weather-marker:puddles"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.source).toBe("explicit-off");
    expect(marks.conditions).toEqual([]);
    expect(marks.temperature).toBeNull();
    const depth = depthOf([
      entry("2026-12-01", 7, { weather: false, tags: ["weather:rain"] }),
    ]);
    expect(depth.explicitOffEntries).toBe(1);
    expect(depth.markedEntries).toBe(0);
  });

  it("private entries return empty marks, fields and tags unread", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        private: true,
        weather: "secret-storm",
        tags: ["weather:secret-rain"],
      }),
    );
    expect(marks.withheldPrivate).toBe(true);
    expect(marks.source).toBe("private");
    expect(marks.isMarked).toBe(false);
    expect(marks.conditions).toEqual([]);
    const locked = extractWeatherMarks(
      entry("2026-12-01", 7, { locked: true, weather: "rain" }),
    );
    expect(locked.withheldPrivate).toBe(true);
  });

  it("invalid marks are stated, and an invalid-only entry is unmarked", () => {
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, {
        tags: ["weather:!!!", "sky:", "temp:warmish"],
      }),
    );
    expect(marks.isMarked).toBe(false);
    expect(marks.invalidMarks).toEqual(["weather", "sky", "temp"]);
    expect(marks.source).toBe("tag");
  });

  it("per-entry caps truncate loudly, never silently", () => {
    const many = Array.from({ length: 10 }, (_, i) => `condition-${i}`);
    const marks = extractWeatherMarks(
      entry("2026-12-01", 7, { weather: many }),
    );
    expect(marks.conditions).toHaveLength(8);
    expect(marks.truncatedMarks).toBe(2);
    const markers = extractWeatherMarks(
      entry("2026-12-01", 7, {
        weatherMarkers: Array.from({ length: 14 }, (_, i) => `marker-${i}`),
      }),
    );
    expect(markers.markers).toHaveLength(12);
    expect(markers.truncatedMarks).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// text profile, entry profile, prompts
// ---------------------------------------------------------------------------

describe("weather text and entry profiles", () => {
  it("profiles structure by counts only", () => {
    const list = profileWeatherText("- rain\n- window");
    expect(list.shape).toBe("list");
    expect(list.words).toBe(4);
    expect(list.lengthBand).toBe("note");
    expect(profileWeatherText("").shape).toBe("empty");
    expect(profileWeatherText("one line").shape).toBe("single-line");
    expect(profileWeatherText("first para\n\nsecond para").shape).toBe(
      "paragraphs",
    );
    expect(profileWeatherText("intro\n- item\nmore text").shape).toBe("mixed");
    expect(profileWeatherText(undefined).words).toBe(0);
  });

  it("profiles clock facts in the stated time zone", () => {
    const profile = profileWeatherEntry(
      entry("2026-12-01", 7, { weather: "rain", mood: "quiet", energy: 2 }),
      { timeZone: TZ },
    );
    expect(profile?.dateKey).toBe("2026-12-01");
    expect(profile?.monthKey).toBe("2026-12");
    expect(profile?.weekday).toBe(2); // Tuesday, 2026-12-01
    expect(weatherWeekdayOf("2026-09-01")).toBe(2);
    expect(profile?.hour).toBe(7);
    expect(profile?.hourBand).toBe("early-morning");
    expect(weatherHourBandForHour(0)).toBe("overnight");
    expect(weatherHourBandForHour(23)).toBe("late-evening");
    expect(weatherHourBandForHour(25)).toBe("overnight");
    expect(weatherLocalHour(at("2026-12-10", 22), TZ)).toBe(22);
    // The same instant is the previous local day in New York.
    const zoned = profileWeatherEntry(
      {
        ...entry("2026-12-01", 2, { weather: "rain" }),
      },
      { timeZone: "America/New_York" },
    );
    expect(zoned?.dateKey).toBe("2026-11-30");
    expect(zoned?.hour).toBe(21);
  });

  it("reads the stated season only, never the calendar season", () => {
    const january = profileWeatherEntry(
      entry("2026-01-15", 12, { weather: "snow" }),
      { timeZone: TZ },
    );
    expect(january?.declaredSeasonKind).toBeNull();
    expect(january?.customDeclaredSeason).toBeNull();
    const stated = profileWeatherEntry(
      entry("2026-12-01", 12, {
        weather: "rain",
        tags: ["season:summer"],
      }),
      { timeZone: TZ },
    );
    expect(stated?.declaredSeasonKind).toBe("summer");
    const custom = profileWeatherEntry(
      entry("2026-12-01", 12, { weather: "rain", season: "the long dark" }),
      { timeZone: TZ },
    );
    expect(custom?.declaredSeasonKind).toBeNull();
    expect(custom?.customDeclaredSeason).toBe("the-long-dark");
  });

  it("returns null for private and bad-timestamp entries", () => {
    expect(
      profileWeatherEntry(
        entry("2026-12-01", 7, { private: true, weather: "rain" }),
      ),
    ).toBeNull();
    const bad = { ...entry("2026-12-01", 7), createdAt: Number.NaN };
    expect(profileWeatherEntry(bad)).toBeNull();
  });

  it("filterWeatherEntries finds a condition by any spelling", () => {
    const found = filterWeatherEntries(mainFixture(), "Raining", {
      timeZone: TZ,
    });
    expect(found.map((p) => p.dateKey)).toEqual([
      "2026-09-01",
      "2026-09-02",
      "2026-10-05",
      "2026-12-03",
    ]);
    expect(
      filterWeatherEntries(mainFixture(), "secret-rain", { timeZone: TZ }),
    ).toEqual([]);
    expect(filterWeatherEntries(mainFixture(), "!!!")).toEqual([]);
  });

  it("prompts are deterministic per day and authored once each", () => {
    expect(weatherPromptForDate("2026-12-10")).toEqual(
      weatherPromptForDate("2026-12-10"),
    );
    expect(weatherPromptForDate("not-a-date")).toBeNull();
    expect(weatherPromptForDate("2026-02-30")).toBeNull();
    expect(new Set(WEATHER_PROMPTS.map((p) => p.id)).size).toBe(
      WEATHER_PROMPTS.length,
    );
    for (const prompt of WEATHER_PROMPTS) {
      expect(prompt.text).not.toMatch(BANNED_COPY);
    }
  });
});

// ---------------------------------------------------------------------------
// aggregate: totals, traces, temperature
// ---------------------------------------------------------------------------

describe("weatherDepth totals and traces", () => {
  it("counts marked, declaring, unmarked, and private plainly", () => {
    const depth = depthOf(mainFixture());
    expect(depth.today).toBe(TODAY);
    expect(depth.totalEntries).toBe(12);
    expect(depth.validEntries).toBe(12);
    expect(depth.invalidEntries).toBe(0);
    expect(depth.privateExcluded).toBe(1);
    expect(depth.readableEntries).toBe(11);
    expect(depth.futureEntries).toBe(0);
    expect(depth.markedEntries).toBe(10);
    expect(depth.unmarkedEntries).toBe(1);
    expect(depth.conditionEntries).toBe(9);
    expect(depth.conditionlessMarkedEntries).toBe(1);
    expect(depth.skyEntries).toBe(5);
    expect(depth.temperatureEntries).toBe(9);
    expect(depth.feelsLikeEntries).toBe(1);
    expect(depth.markedShare).toBe(0.9091);
    expect(depth.distinctConditions).toBe(6);
    expect(depth.writingDays).toBe(11);
    expect(depth.markedDays).toBe(10);
    expect(depth.firstMarkedDay).toBe("2026-09-01");
    expect(depth.lastMarkedDay).toBe("2026-12-10");
    expect(depth.markedSpanDays).toBe(100);
    expect(depth.totalWords).toBe(37);
    expect(depth.markedWords).toBe(31);
    expect(depth.medianMarkedWords).toBe(3);
    expect(depth.label).toContain(
      "10 of 11 readable entries carry a weather mark",
    );
    expect(depth.label).toContain("declaring 6 conditions across 9 entries");
    expect(depth.label).toContain(
      "1 private entry is counted by existence only",
    );
    expect(depth.disclaimer).toBe(WEATHER_DEPTH_DISCLAIMER);
  });

  it("never leaks the private entry's marks into any result", () => {
    const depth = depthOf(mainFixture());
    const serialized = JSON.stringify(depth) + weatherDepthText(depth);
    expect(serialized).not.toContain("secret-storm");
    expect(serialized).not.toContain("secret-rain");
    expect(serialized).not.toContain("secret");
  });

  it("traces the most-declared condition across days, words, and clock", () => {
    const depth = depthOf(mainFixture());
    const declared = depth.conditions.filter((c) => c.entries > 0);
    expect(declared.map((c) => c.condition)).toEqual([
      "rain",
      "fog",
      "snow",
      "clear",
      "sunny",
      "wind",
    ]);
    // Canonical zero rows stay visible below the declared ones.
    expect(depth.conditions).toHaveLength(WEATHER_CONDITIONS.length);
    expect(
      depth.conditions.find((c) => c.condition === "hail")?.entries,
    ).toBe(0);
    const rain = depth.conditions[0];
    expect(rain.label).toBe("Rain");
    expect(rain.entries).toBe(4);
    expect(rain.primaryEntries).toBe(4);
    expect(rain.days).toBe(4);
    expect(rain.words).toBe(13);
    expect(rain.medianWords).toBe(3);
    expect(rain.shareOfMarked).toBe(0.4);
    expect(rain.shareOfConditionEntries).toBe(0.4444);
    expect(rain.firstDay).toBe("2026-09-01");
    expect(rain.lastDay).toBe("2026-12-03");
    expect(rain.spanDays).toBe(93);
    expect(rain.daysSinceLast).toBe(7);
    expect(rain.activeMonths).toBe(3);
    expect(rain.years).toEqual([2026]);
    expect(rain.skies).toEqual([{ label: "overcast", entries: 2 }]);
    expect(rain.tempBands).toEqual([
      { label: "cold", entries: 2 },
      { label: "cool", entries: 2 },
    ]);
    expect(rain.declaredSeasons).toEqual([
      { label: "autumn", entries: 1 },
      { label: "winter", entries: 1 },
    ]);
    expect(rain.moods).toEqual([
      { label: "quiet", entries: 3 },
      { label: "hopeful", entries: 1 },
    ]);
    expect(rain.returns).toBe(2);
    expect(rain.longestQuietDays).toBe(58);
    const wind = declared.find((c) => c.condition === "wind");
    expect(wind?.primaryEntries).toBe(0);
    expect(wind?.longestQuietDays).toBeNull();
  });

  it("describes breadth without grading it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.breadth.distinctConditions).toBe(6);
    expect(depth.breadth.mentions).toBe(11);
    expect(depth.breadth.mentionsPerConditionEntry).toBe(1.22);
    expect(depth.breadth.topCondition).toEqual({
      condition: "rain",
      entries: 4,
      shareOfMentions: 0.3636,
    });
    expect(depth.breadth.breadthEquivalentConditions).toBe(4.48);
    expect(depth.breadth.singleEntryConditions).toBe(3);
    expect(depth.breadth.multiDayConditions).toBe(3);
  });

  it("reports skies with zero rows and custom rows as written", () => {
    const depth = depthOf(mainFixture());
    const sky = Object.fromEntries(depth.skies.map((s) => [s.sky, s]));
    expect(depth.skies).toHaveLength(WEATHER_SKIES.length);
    expect(sky.overcast.entries).toBe(3);
    expect(sky.overcast.distinctConditions).toBe(3);
    expect(sky.clear.entries).toBe(1);
    expect(sky.starry.entries).toBe(1);
    expect(sky.moonlit.entries).toBe(0);
    expect(sky.moonlit.firstDay).toBeNull();

    const custom = depthOf([
      entry("2026-12-01", 7, { weather: "sea mist", sky: "purple" }),
      entry("2026-12-02", 7, { weather: "sea mist", sky: "purple" }),
    ]);
    const seaMist = custom.conditions.find((c) => c.condition === "sea-mist");
    expect(seaMist?.isCustom).toBe(true);
    expect(seaMist?.entries).toBe(2);
    expect(seaMist?.label).toBe("Sea mist");
    const purple = custom.skies.find((s) => s.sky === "purple");
    expect(purple?.isCustom).toBe(true);
    expect(purple?.entries).toBe(2);
    expect(custom.distinctConditions).toBe(1);
  });

  it("summarizes temperature as declared, per unit, bands accounted", () => {
    const depth = depthOf(mainFixture());
    const temp = depth.temperature;
    expect(temp.entries).toBe(9);
    expect(temp.wordEntries).toBe(1);
    expect(temp.rangeEntries).toBe(0);
    const band = Object.fromEntries(temp.bands.map((b) => [b.band, b]));
    expect(band.freezing.entries).toBe(2);
    expect(band.cold.entries).toBe(3);
    expect(band.cool.entries).toBe(2);
    expect(band.mild.entries).toBe(1);
    expect(band.warm.entries).toBe(0);
    expect(band.hot.entries).toBe(0);
    expect(band["unit-undeclared"].entries).toBe(1);
    expect(band["spanning-bands"].entries).toBe(0);
    expect(band.cold.share).toBe(0.3333);
    // Figures stay in their stated units; nothing is converted or mixed.
    const byUnit = Object.fromEntries(temp.byUnit.map((u) => [u.unit, u]));
    expect(byUnit.f).toMatchObject({
      figures: 6,
      min: 28,
      max: 72,
      mean: 50.83,
      median: 51.5,
    });
    expect(byUnit.c).toMatchObject({ figures: 1, min: -2, max: -2 });
    expect(byUnit.undeclared).toMatchObject({ figures: 1, min: 35, max: 35 });
    expect(byUnit.k).toBeUndefined();

    const feels = depth.feelsLike;
    expect(feels.entries).toBe(1);
    expect(feels.bands.find((b) => b.band === "cold")?.entries).toBe(1);
    expect(feels.byUnit).toEqual([
      expect.objectContaining({ unit: "f", figures: 1, median: 38 }),
    ]);
  });

  it("accounts for ranges and unit-free figures in the aggregate", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { weather: "rain", temp: "60-80f" }),
      entry("2026-12-02", 7, { weather: "rain", temp: "68-74f" }),
      entry("2026-12-03", 7, { weather: "rain", temp: "72" }),
    ]);
    const band = Object.fromEntries(
      depth.temperature.bands.map((b) => [b.band, b]),
    );
    expect(depth.temperature.rangeEntries).toBe(2);
    expect(band["spanning-bands"].entries).toBe(1);
    expect(band.mild.entries).toBe(1);
    expect(band["unit-undeclared"].entries).toBe(1);
    // Ranges contribute no figure to the per-unit summary.
    expect(depth.temperature.byUnit).toEqual([
      expect.objectContaining({ unit: "undeclared", figures: 1, median: 72 }),
    ]);
  });

  it("counts markers and methods as co-tags on marked entries", () => {
    const depth = depthOf(mainFixture());
    expect(depth.markers.map((m) => m.label).sort()).toEqual([
      "checked-sky",
      "first-ice",
      "puddles",
      "wet-leaves",
    ]);
    expect(depth.markers[0].share).toBe(0.1);
    const withMethod = depthOf([
      entry("2026-12-01", 7, { weather: "rain", methodId: "freewrite" }),
      entry("2026-12-02", 7, { tags: ["weather:rain", "method:freewrite"] }),
    ]);
    expect(withMethod.methods).toEqual([
      expect.objectContaining({ label: "freewrite", entries: 2 }),
    ]);
  });
});

// ---------------------------------------------------------------------------
// sequence, declared days, periods, windows, returns
// ---------------------------------------------------------------------------

describe("weatherDepth sequence and time", () => {
  it("follows the primary condition mark through entry order", () => {
    const depth = depthOf(mainFixture());
    const sequence = depth.sequence;
    expect(sequence.sequenceEntries).toBe(9);
    expect(sequence.steps).toBe(8);
    expect(sequence.stays).toBe(2);
    expect(sequence.changes).toBe(6);
    expect(sequence.sameDayChanges).toBe(0);
    expect(sequence.returnsAfterElsewhere).toBe(2);
    expect(sequence.distinctPrimaryConditions).toBe(5);
    expect(sequence.routes).toHaveLength(6);
    expect(sequence.routes).toContainEqual({
      from: "sunny",
      to: "rain",
      steps: 1,
      sameDaySteps: 0,
      firstDay: "2026-10-05",
      lastDay: "2026-10-05",
    });
    expect(sequence.longestRun).toEqual({
      condition: "rain",
      entries: 2,
      firstDay: "2026-09-01",
      lastDay: "2026-09-02",
    });
    expect(sequence.currentRun).toEqual({
      condition: "rain",
      entries: 1,
      firstDay: "2026-12-03",
      lastDay: "2026-12-03",
    });
  });

  it("counts conditions declared together as pairs", () => {
    const depth = depthOf(mainFixture());
    expect(depth.sequence.coDeclaredEntries).toBe(2);
    expect(depth.sequence.pairs).toEqual([
      {
        conditions: ["fog", "rain"],
        entries: 1,
        days: 1,
        firstDay: "2026-10-05",
        lastDay: "2026-10-05",
      },
      {
        conditions: ["rain", "wind"],
        entries: 1,
        days: 1,
        firstDay: "2026-09-01",
        lastDay: "2026-09-01",
      },
    ]);
  });

  it("counts same-day changes in a small sequence", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, { weather: "rain" }),
      entry("2026-12-01", 12, { weather: "clear" }),
      entry("2026-12-01", 18, { weather: "clear" }),
      entry("2026-12-02", 7, { weather: "rain" }),
    ]);
    expect(depth.sequence.steps).toBe(3);
    expect(depth.sequence.stays).toBe(1);
    expect(depth.sequence.changes).toBe(2);
    expect(depth.sequence.sameDayChanges).toBe(1);
    expect(depth.sequence.returnsAfterElsewhere).toBe(1);
    expect(depth.sequence.routes).toContainEqual(
      expect.objectContaining({ from: "rain", to: "clear", sameDaySteps: 1 }),
    );
  });

  it("lays out runs and quiet gaps of declared days", () => {
    const depth = depthOf(mainFixture());
    const days = depth.declaredDays;
    expect(days.days).toBe(10);
    expect(days.runs.map((r) => [r.firstDay, r.days])).toEqual([
      ["2026-09-01", 3],
      ["2026-10-05", 2],
      ["2026-11-02", 1],
      ["2026-12-01", 3],
      ["2026-12-10", 1],
    ]);
    expect(days.longestRun).toMatchObject({
      firstDay: "2026-09-01",
      lastDay: "2026-09-03",
      days: 3,
      entries: 3,
    });
    expect(days.latestRun).toMatchObject({ firstDay: "2026-12-10", days: 1 });
    expect(days.gaps).toBe(9);
    expect(days.nextDay).toBe(5);
    expect(days.quiet1To6).toBe(1);
    expect(days.quiet7To29).toBe(2);
    expect(days.quiet30Plus).toBe(1);
    expect(days.medianGapDays).toBe(1);
    expect(days.meanGapDays).toBe(11.11);
    expect(days.longestQuiet).toEqual({
      afterDay: "2026-09-03",
      beforeDay: "2026-10-05",
      quietDays: 31,
    });
    expect(days.daysSinceLastDeclared).toBe(0);
  });

  it("counts returns after quiet stretches, threshold honored", () => {
    const depth = depthOf(mainFixture());
    expect(depth.returnAfterQuietDays).toBe(
      WEATHER_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    );
    expect(depth.returnCount).toBe(2);
    expect(depth.returns).toEqual([
      {
        condition: "rain",
        returnedOn: "2026-12-03",
        previousDay: "2026-10-05",
        quietDays: 58,
      },
      {
        condition: "rain",
        returnedOn: "2026-10-05",
        previousDay: "2026-09-02",
        quietDays: 32,
      },
    ]);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 90 }).returnCount).toBe(0);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 58 }).returnCount).toBe(1);
    expect(depthOf(mainFixture(), { returnAfterQuietDays: 0 }).returnCount).toBe(0);
  });

  it("lays declaring across months and years with first-declared conditions", () => {
    const depth = depthOf(mainFixture());
    expect(depth.months.map((m) => m.monthKey)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
    ]);
    expect(depth.months[0]).toMatchObject({
      markedEntries: 3,
      conditionEntries: 3,
      distinctConditions: 3,
      newConditions: ["rain", "sunny", "wind"],
    });
    expect(depth.months[1].newConditions).toEqual(["fog"]);
    expect(depth.months[2].newConditions).toEqual(["snow"]);
    expect(depth.months[3]).toMatchObject({
      markedEntries: 4,
      conditionEntries: 3,
      newConditions: ["clear"],
    });
    expect(depth.years).toHaveLength(1);
    expect(depth.years[0]).toMatchObject({
      year: 2026,
      markedEntries: 10,
      conditionEntries: 9,
      distinctConditions: 6,
    });
    expect(depth.years[0].newConditions).toEqual([
      "clear",
      "fog",
      "rain",
      "snow",
      "sunny",
      "wind",
    ]);
  });

  it("compares the recent window with the window before it", () => {
    const depth = depthOf(mainFixture());
    expect(depth.windowDays).toBe(WEATHER_DEPTH_DEFAULT_WINDOW_DAYS);
    expect(depth.recentWindow).toMatchObject({
      startDay: "2026-11-11",
      endDay: "2026-12-10",
      markedEntries: 4,
      conditionEntries: 3,
      distinctConditions: 3,
      newConditions: ["clear"],
    });
    expect(depth.priorWindow).toMatchObject({
      startDay: "2026-10-12",
      endDay: "2026-11-10",
      markedEntries: 1,
      conditionEntries: 1,
      distinctConditions: 1,
      newConditions: ["snow"],
    });
    const week = depthOf(mainFixture(), { windowDays: 7 });
    expect(week.recentWindow.startDay).toBe("2026-12-04");
    expect(week.recentWindow.markedEntries).toBe(1);
    expect(week.priorWindow.startDay).toBe("2026-11-27");
    expect(week.priorWindow.markedEntries).toBe(3);
  });

  it("counts marked entries by weekday, hour band, shape, and length", () => {
    const depth = depthOf(mainFixture());
    const weekday = Object.fromEntries(depth.weekdays.map((w) => [w.label, w]));
    expect(weekday.Monday.markedEntries).toBe(2);
    expect(weekday.Tuesday.markedEntries).toBe(3);
    expect(weekday.Wednesday.markedEntries).toBe(2);
    expect(weekday.Thursday.markedEntries).toBe(3);
    expect(weekday.Friday.markedEntries).toBe(0);
    const band = Object.fromEntries(depth.hourBands.map((b) => [b.band, b]));
    expect(band["early-morning"].markedEntries).toBe(3);
    expect(band.morning.markedEntries).toBe(2);
    expect(band.midday.markedEntries).toBe(4);
    expect(band.evening.markedEntries).toBe(1);
    const shape = Object.fromEntries(depth.shapes.map((s) => [s.shape, s]));
    expect(shape.list.entries).toBe(1);
    expect(shape["single-line"].entries).toBe(9);
    const length = Object.fromEntries(depth.lengthBands.map((l) => [l.id, l]));
    expect(length.note.entries).toBe(10);
    expect(length.long.entries).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// cross-reads: stated season, mood / energy
// ---------------------------------------------------------------------------

describe("weatherDepth cross-reads", () => {
  it("cross-reads season only where the writer stated one", () => {
    const depth = depthOf(mainFixture());
    const cross = depth.seasonCrossRead;
    expect(cross.statedSeasonEntries).toBe(4);
    expect(cross.bothDeclaredEntries).toBe(4);
    expect(cross.weatherWithoutStatedSeason).toBe(6);
    expect(cross.statedSeasonWithoutWeather).toBe(0);
    const bySeason = Object.fromEntries(cross.bySeason.map((s) => [s.season, s]));
    expect(bySeason.autumn.entries).toBe(2);
    expect(bySeason.autumn.distinctConditions).toBe(3);
    expect(bySeason.winter.entries).toBe(2);
    expect(bySeason.spring.entries).toBe(0);
    expect(bySeason.summer.entries).toBe(0);
    expect(cross.matrix).toHaveLength(5);
    expect(cross.matrix).toContainEqual({
      condition: "rain",
      season: "winter",
      entries: 1,
      days: 1,
    });

    // A January snow entry stating no season joins no season row,
    // and a December entry stating summer counts as summer.
    const stated = depthOf([
      entry("2026-01-15", 12, { weather: "snow" }),
      entry("2026-12-01", 12, { weather: "rain", season: "summer" }),
      entry("2026-12-02", 12, { season: "winter" }),
    ]);
    expect(stated.seasonCrossRead.bothDeclaredEntries).toBe(1);
    expect(stated.seasonCrossRead.weatherWithoutStatedSeason).toBe(1);
    expect(stated.seasonCrossRead.statedSeasonWithoutWeather).toBe(1);
    expect(
      stated.seasonCrossRead.bySeason.find((s) => s.season === "summer")
        ?.entries,
    ).toBe(1);
    expect(
      stated.seasonCrossRead.bySeason.find((s) => s.season === "winter")
        ?.entries,
    ).toBe(0);
    expect(stated.seasonCrossRead.matrix).toEqual([
      { condition: "rain", season: "summer", entries: 1, days: 1 },
    ]);
  });

  it("keeps a custom stated season as its own cross-read row", () => {
    const depth = depthOf([
      entry("2026-12-01", 12, { weather: "rain", season: "the long dark" }),
    ]);
    const row = depth.seasonCrossRead.bySeason.find(
      (s) => s.season === "the-long-dark",
    );
    expect(row?.isCustom).toBe(true);
    expect(row?.entries).toBe(1);
    expect(row?.label).toBe("The long dark");
  });

  it("counts mood and energy only where both sides are declared", () => {
    const depth = depthOf(mainFixture());
    const cross = depth.moodEnergyCrossRead;
    expect(cross.weatherAndMoodEntries).toBe(7);
    expect(cross.weatherWithoutMoodEntries).toBe(3);
    expect(cross.moodWithoutWeatherEntries).toBe(0);
    expect(cross.moods[0]).toMatchObject({
      label: "quiet",
      entries: 4,
      share: 0.5714,
    });
    expect(cross.moods[1]).toMatchObject({ label: "hopeful", entries: 2 });
    expect(cross.weatherAndEnergyEntries).toBe(4);
    expect(cross.weatherWithoutEnergyEntries).toBe(6);
    expect(cross.energyWithoutWeatherEntries).toBe(0);
    expect(cross.energyLabels).toEqual([
      expect.objectContaining({ label: "wired", entries: 1 }),
    ]);
    expect(cross.energyRatings).toEqual({ entries: 3, mean: 3, median: 3 });

    const oneSided = depthOf([
      entry("2026-12-01", 12, { weather: "rain" }),
      entry("2026-12-02", 12, { mood: "quiet", energy: 3 }),
      entry("2026-12-03", 12, { weather: "rain", mood: "quiet" }),
    ]);
    expect(oneSided.moodEnergyCrossRead.weatherAndMoodEntries).toBe(1);
    expect(oneSided.moodEnergyCrossRead.moodWithoutWeatherEntries).toBe(1);
    expect(oneSided.moodEnergyCrossRead.energyWithoutWeatherEntries).toBe(1);
    expect(oneSided.moodEnergyCrossRead.moods[0].share).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// edges: caps, order, invalid, future, empty, copy
// ---------------------------------------------------------------------------

describe("weatherDepth edges", () => {
  it("is order-independent", () => {
    const fixture = mainFixture();
    const shuffled = [...fixture].reverse();
    expect(depthOf(shuffled)).toEqual(depthOf(fixture));
  });

  it("caps conditions, profiles, and labels with omissions stated", () => {
    const depth = depthOf(mainFixture(), {
      maxConditions: 2,
      maxProfiles: 3,
      maxLabels: 1,
    });
    expect(depth.conditions.map((c) => c.condition)).toEqual(["rain", "fog"]);
    expect(depth.conditionsOmitted).toBe(WEATHER_CONDITIONS.length - 2);
    expect(depth.profiles).toHaveLength(3);
    expect(depth.profilesOmitted).toBe(8);
    expect(depth.profiles.map((p) => p.dateKey)).toEqual([
      "2026-12-03",
      "2026-12-04",
      "2026-12-10",
    ]);
    expect(depth.markers).toHaveLength(1);
    expect(depth.markersOmitted).toBe(3);
    expect(depthOf(mainFixture(), { maxProfiles: 0 }).profiles).toEqual([]);
  });

  it("counts invalid and future entries and states them", () => {
    const bad = {
      ...entry("2026-12-01", 7, { weather: "rain" }),
      createdAt: Number.NaN,
    };
    const depth = depthOf([
      entry("2026-12-01", 7, { weather: "rain" }),
      entry("2027-01-15", 7, { weather: "rain" }),
      bad,
    ]);
    expect(depth.invalidEntries).toBe(1);
    expect(depth.futureEntries).toBe(1);
    expect(depth.readableEntries).toBe(2);
    expect(depth.conditionEntries).toBe(2);
    expect(depth.recentWindow.conditionEntries).toBe(1);
    expect(depth.label).toContain("dated after today");
    expect(depth.label).toContain("unusable date");
    const rain = depth.conditions.find((c) => c.condition === "rain");
    expect(rain?.daysSinceLast).toBeLessThan(0);
  });

  it("falls back on a bad today and a bad time zone instead of throwing", () => {
    const depth = weatherDepth(mainFixture(), {
      today: "not-a-date",
      timeZone: TZ,
    });
    expect(depth.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const zoned = weatherDepth(mainFixture(), {
      today: TODAY,
      timeZone: "Not/AZone",
    });
    expect(zoned.readableEntries).toBe(11);
    expect(zoned.today).toBe(TODAY);
  });

  it("describes empty, private-only, and unmarked-only ranges plainly", () => {
    const empty = depthOf([]);
    expect(empty.readableEntries).toBe(0);
    expect(empty.markedEntries).toBe(0);
    expect(empty.breadth.topCondition).toBeNull();
    expect(empty.breadth.breadthEquivalentConditions).toBeNull();
    expect(empty.sequence.steps).toBe(0);
    expect(empty.sequence.longestRun).toBeNull();
    expect(empty.declaredDays.longestRun).toBeNull();
    expect(empty.observations).toEqual([]);
    expect(empty.label).toContain("No readable entries");
    // Canonical zero rows are still present and plainly zero.
    expect(empty.conditions).toHaveLength(WEATHER_CONDITIONS.length);
    expect(empty.temperature.bands.every((b) => b.entries === 0)).toBe(true);

    const privateOnly = depthOf([
      entry("2026-12-01", 7, { private: true, weather: "secret-storm" }),
    ]);
    expect(privateOnly.privateExcluded).toBe(1);
    expect(privateOnly.label).toContain("counted by existence only");
    expect(JSON.stringify(privateOnly)).not.toContain("secret");

    const unmarked = depthOf([
      entry("2026-12-01", 7, { bodyText: "rain and snow all day" }),
    ]);
    expect(unmarked.markedEntries).toBe(0);
    expect(unmarked.label).toContain("none with a weather mark yet");
    expect(unmarked.observations).toEqual([]);
  });

  it("gates observations until the sample can carry them", () => {
    const thin = depthOf([
      entry("2026-12-01", 7, { weather: "rain" }),
      entry("2026-12-02", 7, { weather: "clear" }),
    ]);
    expect(thin.observations).toEqual([]);
    const depth = depthOf(mainFixture());
    expect(depth.observations.length).toBeGreaterThanOrEqual(3);
    expect(depth.observations.join(" ")).toContain("most-declared condition");
    expect(depth.observations.join(" ")).toContain("Coming back counts here");
    expect(depth.observations.join(" ")).toContain("co-occurrence");
    const oneCondition = depthOf(
      Array.from({ length: 6 }, (_, i) =>
        entry(`2026-12-0${i + 1}`, 7, { weather: "rain" }),
      ),
    );
    expect(oneCondition.breadth.breadthEquivalentConditions).toBe(1);
    expect(oneCondition.declaredDays.longestRun?.days).toBe(6);
  });

  it("aggregates invalid, truncated, and extra marks", () => {
    const depth = depthOf([
      entry("2026-12-01", 7, {
        weather: Array.from({ length: 10 }, (_, i) => `condition-${i}`),
        sky: "clear",
        tags: ["sky:overcast", "weather:!!!"],
      }),
    ]);
    expect(depth.truncatedMarks).toBe(2);
    expect(depth.extraMarks).toBe(1);
    expect(depth.invalidMarks).toEqual([{ mark: "weather", count: 1 }]);
  });

  it("renders chart and text with the disclaimer, no banned copy", () => {
    const depth = depthOf(mainFixture());
    const chart = weatherDepthChart(depth);
    expect(chart.maxEntries).toBe(4);
    expect(chart.bars[0]).toMatchObject({
      condition: "rain",
      entries: 4,
      days: 4,
      width: 1,
    });
    expect(chart.bars[1].width).toBe(0.5);
    expect(chart.label).toContain("9 entries declaring a condition");
    expect(weatherDepthChart(depthOf([])).bars).toEqual([]);

    const text = weatherDepthText(depth);
    expect(text).toContain("Rain (rain): 4 entries on 4 days");
    expect(text).toContain(
      "Primary condition in entry order: stayed on 2 of 8 steps",
    );
    expect(text).toContain(WEATHER_DEPTH_DISCLAIMER);
    expect(text).not.toMatch(BANNED_COPY);
    expect(JSON.stringify(depth)).not.toMatch(BANNED_COPY);
    expect(depth.label).not.toMatch(BANNED_COPY);
    for (const observation of depth.observations) {
      expect(observation).not.toMatch(BANNED_COPY);
    }
  });
});
