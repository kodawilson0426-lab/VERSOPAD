// VersoPad wave 30 lane 7 — time-word depth (descriptive).
// src/wordlab/timeDepth.ts: authored catalog of unit /
// daypart / calendar / season / relative / frequency / span /
// era time wording with original glosses, forms in a passage
// (phrases, quantity phrases, clock and date dress,
// abbreviations, derived and candidate forms, bare year and
// decade candidates), ambiguity with cue-word and
// construction leans (spring the season beside spring the
// coil, May the month beside may the modal), register,
// profiles, comparison, and segments. The stance under test
// throughout: counted surface texture with caveats — never a
// quality verdict, never a suggested swap, ambiguous
// candidates counted open rather than guessed.
import { describe, expect, it } from "vitest";
import {
  TIME_ANCHORS,
  TIME_ANCHOR_INFO,
  TIME_CATALOG,
  TIME_EXACTNESS_VALUES,
  TIME_FORM_STYLES,
  TIME_KIND_INFO,
  TIME_KINDS,
  TIME_ORIENTATIONS,
  TIME_ORIENTATION_INFO,
  TIME_PRECISIONS,
  TIME_PRECISION_INFO,
  TIME_REGISTERS,
  TIME_REGISTER_INFO,
  TIME_ROLES,
  TIME_SCALES,
  TIME_SCALE_INFO,
  TIME_SCALE_RANK,
  TIME_TABLES_REVIEW_DUE,
  TIME_TABLES_VERSION,
  ambiguousTimes,
  analyzeTimeProfile,
  analyzeTimeSegments,
  classifyTimeSurface,
  compareTimeTexts,
  describeTimeEntry,
  describeTimeOccurrence,
  findTimeForms,
  normalizeTimeForm,
  parseTimeSurface,
  phrasesWith,
  sanitizeTimeLexicon,
  sanitizeTimeSegments,
  timeAmbiguities,
  timeCatalogEntry,
  timesAtLeastScale,
  timesByAnchor,
  timesByKind,
  timesByOrientation,
  timesByPrecision,
  timesByRegister,
  timesByScale,
  tokenizeTimeText,
} from "../src/wordlab/timeDepth";

const surfacesOf = (text: string) =>
  findTimeForms(text).map((o) => o.surface);
const bySurface = (text: string, surface: string) =>
  findTimeForms(text).find((o) => o.surface === surface);

describe("the catalog", () => {
  it("is well-formed, review-dated, and covers all eight kinds", () => {
    expect(TIME_TABLES_VERSION).toBe("time-depth-1");
    expect(TIME_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(TIME_CATALOG.length).toBeGreaterThanOrEqual(220);
    const ids = new Set<string>();
    for (const item of TIME_CATALOG) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(TIME_KINDS).toContain(item.kind);
      expect(TIME_ORIENTATIONS).toContain(item.orientation);
      expect(TIME_SCALES).toContain(item.scale);
      expect(TIME_PRECISIONS).toContain(item.precision);
      expect(TIME_ANCHORS).toContain(item.anchor);
      expect(TIME_REGISTERS).toContain(item.register);
      expect(item.senses.length).toBeGreaterThanOrEqual(1);
      expect(item.senses[0].temporal, item.id).toBe(true);
      expect(item.gloss.length, item.id).toBeGreaterThan(25);
      expect(item.note.length, item.id).toBeGreaterThan(40);
      for (const itemSense of item.senses) {
        expect(itemSense.gloss.length, item.id).toBeGreaterThan(15);
      }
      if (item.senses.length > 1) {
        expect(item.ambiguityNote, item.id).toBeTruthy();
      }
    }
    for (const kind of TIME_KINDS) {
      expect(timesByKind(kind).length, kind).toBeGreaterThanOrEqual(10);
    }
  });

  it("has info rows for every kind and axis", () => {
    expect(TIME_KIND_INFO.map((k) => k.kind).sort())
      .toEqual([...TIME_KINDS].sort());
    expect(TIME_ORIENTATION_INFO.map((o) => o.orientation).sort())
      .toEqual([...TIME_ORIENTATIONS].sort());
    expect(TIME_SCALE_INFO.map((s) => s.scale).sort())
      .toEqual([...TIME_SCALES].sort());
    expect(TIME_PRECISION_INFO.map((p) => p.precision).sort())
      .toEqual([...TIME_PRECISIONS].sort());
    expect(TIME_ANCHOR_INFO.map((a) => a.anchor).sort())
      .toEqual([...TIME_ANCHORS].sort());
    expect(TIME_REGISTER_INFO.map((r) => r.register).sort())
      .toEqual([...TIME_REGISTERS].sort());
    for (const info of [...TIME_KIND_INFO, ...TIME_REGISTER_INFO]) {
      expect(info.description.length).toBeGreaterThan(60);
    }
    expect(TIME_FORM_STYLES).toContain("quantity-phrase");
    expect(TIME_FORM_STYLES).toContain("year-candidate");
    expect(TIME_ROLES).toContain("prepositional-phrase");
    expect(TIME_EXACTNESS_VALUES).toContain("approximate-marked");
    expect(TIME_SCALE_RANK.instant).toBeLessThan(TIME_SCALE_RANK.day);
    expect(TIME_SCALE_RANK.day).toBeLessThan(TIME_SCALE_RANK.year);
    expect(TIME_SCALE_RANK.year).toBeLessThan(TIME_SCALE_RANK.deep);
    expect(TIME_SCALE_RANK.deep).toBeLessThan(TIME_SCALE_RANK.unbounded);
    expect(TIME_SCALE_RANK.unspecified).toBe(-1);
  });

  it("keeps kinds, orientations, scales, and registers browsable", () => {
    expect(timesByKind("unit").map((e) => e.display))
      .toContain("fortnight");
    expect(timesByKind("daypart").map((e) => e.display))
      .toContain("twilight");
    expect(timesByOrientation("future").map((e) => e.display))
      .toContain("tomorrow");
    expect(timesByOrientation("cyclical").map((e) => e.display))
      .toContain("monday");
    expect(timesByScale("deep").map((e) => e.display)).toContain("eon");
    expect(timesByRegister("technical").map((e) => e.display))
      .toContain("millisecond");
    expect(timesByRegister("archaic").map((e) => e.display))
      .toContain("thrice");
    expect(timesByPrecision("habitual").map((e) => e.display))
      .toContain("daily");
    expect(timesByAnchor("sun").map((e) => e.display)).toContain("dawn");
    expect(timesByAnchor("speaker-now").map((e) => e.display))
      .toContain("ago");
  });

  it("looks entries up by display, variant, and possessive", () => {
    expect(timeCatalogEntry("Fortnight")?.kind).toBe("unit");
    expect(timeCatalogEntry("aeon")?.id).toBe("eon");
    expect(timeCatalogEntry("afterwards")?.id).toBe("afterward");
    expect(timeCatalogEntry("Mondays")?.id).toBe("monday");
    expect(timeCatalogEntry("Jan")?.id).toBe("january");
    expect(timeCatalogEntry("yesterday's")?.id).toBe("yesterday");
    expect(timeCatalogEntry("last-night")?.id).toBe("last-night");
    expect(timeCatalogEntry("early morning")).toBeNull();
    expect(timeCatalogEntry("banana")).toBeNull();
    expect(normalizeTimeForm("Last-Night")).toBe("last night");
  });

  it("lists phrases by head and entries at larger scales", () => {
    expect(phrasesWith("night").map((e) => e.display))
      .toContain("last night");
    expect(phrasesWith("season").map((e) => e.display))
      .toContain("rainy season");
    expect(phrasesWith("age").map((e) => e.display))
      .toContain("stone age");
    const large = timesAtLeastScale("multi-year")
      .map((e) => e.display);
    expect(large).toContain("century");
    expect(large).toContain("eon");
    expect(large).not.toContain("day");
    expect(timeCatalogEntry("fortnight")?.approxSeconds).toBe(1209600);
    expect(timeCatalogEntry("month")?.durationLabel)
      .toContain("28 to 31");
    expect(timeCatalogEntry("morning")?.approxSeconds).toBeNull();
  });

  it("keeps ambiguous spellings browsable with their readings", () => {
    const ambiguous = ambiguousTimes().map((e) => e.display);
    for (const display of ["spring", "fall", "may", "march",
      "august", "second", "minute", "date", "present",
      "biweekly", "period", "age", "season"]) {
      expect(ambiguous, display).toContain(display);
    }
    expect(timeCatalogEntry("spring")?.senses.map((s) => s.id))
      .toEqual(["season", "coil", "water-source", "verb-leap"]);
    const biweekly = timeCatalogEntry("biweekly")!;
    expect(biweekly.senses.map((s) => s.id))
      .toEqual(["every-two-weeks", "twice-a-week"]);
    expect(biweekly.senses.every((s) => s.temporal)).toBe(true);
    expect(timeCatalogEntry("may")?.senses.map((s) => s.id))
      .toContain("modal");
  });
});

describe("surface classification", () => {
  it("reads plain, phrase, quantity, clock, and date dress", () => {
    expect(classifyTimeSurface("fortnight").formStyle).toBe("plain-word");
    expect(classifyTimeSurface("Mondays")).toMatchObject({
      formStyle: "plural", isPlural: true,
    });
    expect(classifyTimeSurface("yesterday's")).toMatchObject({
      formStyle: "possessive", isPossessive: true,
    });
    expect(classifyTimeSurface("last night").formStyle)
      .toBe("spaced-phrase");
    expect(classifyTimeSurface("day-long")).toMatchObject({
      formStyle: "hyphenated-compound", pieceCount: 2,
      isHyphenated: true,
    });
    expect(classifyTimeSurface("three days ago").formStyle)
      .toBe("quantity-phrase");
    expect(classifyTimeSurface("9:30").formStyle).toBe("clock");
    expect(classifyTimeSurface("half past nine").formStyle).toBe("clock");
    expect(classifyTimeSurface("January 5").formStyle).toBe("date");
    expect(classifyTimeSurface("5 January").formStyle).toBe("date");
    expect(classifyTimeSurface("12/05").formStyle).toBe("date");
    expect(classifyTimeSurface("Jan")).toMatchObject({
      formStyle: "abbreviation", abbreviation: "Jan",
    });
    expect(classifyTimeSurface("seasonally").formStyle).toBe("derived");
    expect(classifyTimeSurface("2026").formStyle).toBe("year-candidate");
    expect(classifyTimeSurface("1990s").formStyle)
      .toBe("decade-candidate");
  });

  it("tokenizes clock, date, and hyphenated dress whole", () => {
    const text = "At 9:30 a.m., day-long rain, 12/05 circled.";
    const tokens = tokenizeTimeText(text);
    expect(tokens.map((t) => t.text)).toContain("9:30");
    expect(tokens.map((t) => t.text)).toContain("a.m.");
    expect(tokens.map((t) => t.text)).toContain("day-long");
    expect(tokens.map((t) => t.text)).toContain("12/05");
    expect(tokens.find((t) => t.text === "day-long")?.pieces)
      .toEqual(["day", "long"]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
  });
});

describe("forms in a passage", () => {
  it("reads dayparts, calendar, seasons, relatives, spans, and eras", () => {
    const forms = findTimeForms(
      "At dawn on Monday in spring, tomorrow felt brief and ancient.");
    expect(forms.map((o) => [o.surface, o.kind])).toEqual([
      ["dawn", "daypart"],
      ["Monday", "calendar"],
      ["spring", "season"],
      ["tomorrow", "relative"],
      ["brief", "span"],
      ["ancient", "era"],
    ]);
    const spring = forms[2];
    expect(spring.ambiguous).toBe(true);
    expect(spring.lean).toMatchObject({
      leaningSenseId: "season", source: "construction",
    });
    expect(forms[3].orientation).toBe("future");
    expect(forms[0].role).toBe("prepositional-phrase");
  });

  it("reads settled phrases and every day beside everyday", () => {
    expect(surfacesOf("Last night, once upon a time, day after day."))
      .toEqual(["Last night", "once upon a time", "day after day"]);
    expect(bySurface("In the meantime, she waited.", "In the meantime")
      ?.kind).toBe("relative");
    const forms = findTimeForms(
      "Every day she wore everyday clothes.");
    expect(forms.map((o) => o.surface)).toEqual(["Every day", "everyday"]);
    expect(forms[0].kind).toBe("frequency");
    expect(forms[1].lean?.leaningSenseId).toBe("ordinary");
  });

  it("reads quantity phrases with values and durations", () => {
    const ago = bySurface("Three days ago, she left.", "Three days ago");
    expect(ago).toMatchObject({
      quantityValue: 3, quantityUnit: "day", orientation: "past",
      approxDurationSeconds: 259200, durationCertainty: "approximate",
      anchor: "speaker-now",
    });
    const about = bySurface("About two hours passed.", "About two hours");
    expect(about).toMatchObject({
      quantityValue: 2, exactness: "approximate-marked",
      exactnessMarker: "about", approxDurationSeconds: 7200,
      durationCertainty: "settled",
    });
    expect(bySurface("Every three weeks, rent came due.",
      "Every three weeks")).toMatchObject({
        kind: "frequency", quantityValue: 3, quantityUnit: "week",
      });
    expect(bySurface("Twice a day, the bell rang.", "Twice a day"))
      .toMatchObject({ kind: "frequency", quantityValue: 2 });
    expect(bySurface("Half an hour remained.", "Half an hour"))
      .toMatchObject({ quantityValue: 0.5, approxDurationSeconds: 1800 });
    expect(bySurface("A fortnight passed.", "A fortnight"))
      .toMatchObject({ quantityValue: 1, approxDurationSeconds: 1209600 });
    expect(bySurface("The three years old gate creaked.",
      "three years old")?.quantityValue).toBe(3);
    expect(bySurface("Twenty-one days remained.", "Twenty-one days")
      ?.quantityValue).toBe(21);
    expect(bySurface("3 days or so remained.", "3 days or so"))
      .toMatchObject({ exactness: "approximate-marked" });
    expect(bySurface("At least five minutes remained.",
      "At least five minutes")).toMatchObject({
        exactness: "lower-bound", quantityValue: 5,
      });
  });

  it("reads clock forms, settled and meridiem-open", () => {
    expect(bySurface("The train left at 9:30 a.m.", "9:30 a.m."))
      .toMatchObject({
        formStyle: "clock", clockHour: 9, clockMinute: 30,
        meridiem: "am", minutesSinceMidnight: 570, ambiguous: false,
      });
    expect(bySurface("The train left at 21:45.", "21:45"))
      .toMatchObject({ minutesSinceMidnight: 1305, ambiguous: false });
    const open = bySurface("The train left at 9:30.", "9:30");
    expect(open?.ambiguous).toBe(true);
    expect(open?.minutesSinceMidnight).toBeNull();
    expect(open?.senses.map((s) => s.id))
      .toEqual(["clock-time", "meridiem-open"]);
    expect(bySurface("Half past nine, the bell rang.", "Half past nine"))
      .toMatchObject({ clockHour: 9, clockMinute: 30 });
    expect(bySurface("Quarter to five, she left.", "Quarter to five"))
      .toMatchObject({ clockHour: 4, clockMinute: 45 });
    expect(bySurface("Ten o'clock struck.", "Ten o'clock"))
      .toMatchObject({ clockHour: 10, clockMinute: 0 });
    expect(bySurface("The shop shut at 9 pm.", "9 pm"))
      .toMatchObject({ meridiem: "pm", minutesSinceMidnight: 1260 });
  });

  it("reads date forms in both orders and month-year dress", () => {
    expect(bySurface("On January 5, 2026, she left.",
      "January 5, 2026")).toMatchObject({
        formStyle: "date", dateMonth: 1, dateDay: 5, dateYear: 2026,
      });
    expect(bySurface("On 5 January 2026, she left.", "5 January 2026"))
      .toMatchObject({ dateMonth: 1, dateDay: 5, dateYear: 2026 });
    expect(bySurface("On May 1st, she left.", "May 1st"))
      .toMatchObject({ dateMonth: 5, dateDay: 1 });
    expect(bySurface("On the first of May, she left.", "first of May"))
      .toMatchObject({ dateMonth: 5, dateDay: 1 });
    expect(bySurface("In January 2026, she left.", "January 2026"))
      .toMatchObject({ dateMonth: 1, dateDay: null, scale: "month" });
    expect(bySurface("On Jan 5, she left.", "Jan 5"))
      .toMatchObject({ dateMonth: 1, dateDay: 5 });
  });

  it("keeps slash-date order open unless the figures settle it", () => {
    const open = bySurface("The form read 12/05 in ink.", "12/05");
    expect(open).toMatchObject({
      formStyle: "date", dateOrderAmbiguous: true,
      dateMonth: null, dateDay: null, known: false,
    });
    expect(open?.candidateReason).toContain("candidate date");
    expect(bySurface("The form read 13/05 in ink.", "13/05"))
      .toMatchObject({
        dateOrderAmbiguous: false, dateDay: 13, dateMonth: 5,
        known: true,
      });
    expect(bySurface("The form read 05/13 in ink.", "05/13"))
      .toMatchObject({
        dateOrderAmbiguous: false, dateMonth: 5, dateDay: 13,
      });
  });

  it("reads determiner and modifier phrases", () => {
    expect(bySurface("Next spring, the orchard blooms.", "Next spring"))
      .toMatchObject({ orientation: "future", headForm: "spring" });
    expect(bySurface("Next spring, the orchard blooms.", "Next spring")
      ?.lean?.leaningSenseId).toBe("season");
    expect(bySurface("Last Monday, she left.", "Last Monday"))
      .toMatchObject({ orientation: "past", kind: "calendar" });
    expect(bySurface("This year, the orchard blooms.", "This year"))
      .toMatchObject({ orientation: "present", kind: "unit" });
    expect(bySurface("Every Monday, the bell rang.", "Every Monday"))
      .toMatchObject({ kind: "frequency", orientation: "cyclical" });
    expect(bySurface("Rent came per day in the ledger.", "per day"))
      .toMatchObject({ kind: "frequency", headForm: "day" });
    expect(bySurface("Early morning light filled the room.",
      "Early morning")).toMatchObject({
        formStyle: "modifier-phrase", modifiers: ["early"],
        headForm: "morning",
      });
    expect(bySurface("A late-night train arrived.", "late-night"))
      .toMatchObject({ formStyle: "modifier-phrase", headForm: "night" });
  });

  it("reads hyphenated spans and candidate compounds", () => {
    expect(bySurface("A day-long rain settled in.", "day-long"))
      .toMatchObject({ kind: "span", headForm: "day", known: true });
    expect(bySurface("A three-year-old gate creaked.", "three-year-old"))
      .toMatchObject({ quantityValue: 3, quantityUnit: "year" });
    expect(bySurface("Year-round work filled the harbor.", "Year-round"))
      .toMatchObject({ kind: "span", orientation: "cyclical" });
    expect(bySurface("An all-night vigil kept the room.", "all-night"))
      .toMatchObject({ kind: "span", headForm: "night" });
    const candidate = bySurface("An ember-night settled in.", "ember-night");
    expect(candidate?.known).toBe(false);
    expect(candidate?.formStyle).toBe("candidate-compound");
    expect(candidate?.headForm).toBe("night");
    expect(candidate?.candidateReason).toContain("candidate");
    expect(findTimeForms("An ember-night settled in.", {
      includeCandidates: false,
    }).map((o) => o.surface)).toEqual(["night"]);
  });

  it("reads plurals, possessives, abbreviations, and derived forms", () => {
    expect(bySurface("Mondays came slowly.", "Mondays"))
      .toMatchObject({ formStyle: "plural", display: "monday" });
    expect(bySurface("Yesterday's rain lingered.", "Yesterday's"))
      .toMatchObject({ formStyle: "possessive", display: "yesterday" });
    expect(bySurface("Jan came cold that year.", "Jan"))
      .toMatchObject({ formStyle: "abbreviation", abbreviation: "Jan" });
    expect(bySurface("The crew worked seasonally.", "seasonally"))
      .toMatchObject({ formStyle: "derived", display: "seasonal" });
    expect(bySurface("She paused momentarily.", "momentarily"))
      .toMatchObject({ formStyle: "derived", display: "momentary" });
  });

  it("flags bare years and decades as candidates", () => {
    const year = bySurface("In 2026, the harbor changed.", "2026");
    expect(year).toMatchObject({
      formStyle: "year-candidate", yearValue: 2026, known: false,
    });
    expect(year?.lean).toMatchObject({
      leaningSenseId: "year", source: "construction",
    });
    expect(bySurface("2026 people arrived by boat.", "2026")
      ?.lean?.leaningSenseId).toBe("quantity");
    expect(bySurface("The 1990s echoed in the music.", "1990s"))
      .toMatchObject({
        formStyle: "decade-candidate", yearValue: 1990, known: false,
      });
    expect(bySurface("The '90s echoed in the music.", "'90s"))
      .toMatchObject({ formStyle: "decade-candidate", yearValue: null });
    expect(surfacesOf("In 2026, she left.")).toContain("2026");
    expect(findTimeForms("In 2026, she left.", {
      includeCandidates: false,
    })).toEqual([]);
  });

  it("does not count tense or light words alone", () => {
    expect(surfacesOf("She walked brightly through cold rooms."))
      .toEqual([]);
    expect(surfacesOf("A well-known harbor at rest.")).toEqual([]);
  });
});

describe("ambiguity", () => {
  it("leans spring toward season, coil, source, or verb", () => {
    expect(timeAmbiguities("She drank spring water at the cabin.")[0]
      .leaningSenseId).toBe("water-source");
    expect(timeAmbiguities("In spring, flowers opened.")[0]
      .leaningSenseId).toBe("season");
    expect(timeAmbiguities("The spring coil bounced twice.")
      .find((a) => a.key === "spring")?.leaningSenseId).toBe("coil");
    expect(timeAmbiguities("She watched him spring from the chair.")
      .find((a) => a.key === "spring")?.leaningSenseId).toBe("verb-leap");
    const open = timeAmbiguities("The spring sat there.");
    expect(open[0].leaningSenseId).toBeNull();
    expect(open[0].source).toBe("open");
  });

  it("leans fall toward season or verb", () => {
    expect(timeAmbiguities("Fall leaves covered the path.")[0]
      .leaningSenseId).toBe("season");
    expect(timeAmbiguities("Watch him fall from the ladder.")
      .find((a) => a.key === "fall")?.leaningSenseId).toBe("verb-drop");
  });

  it("separates May, march, and august by case and construction", () => {
    expect(timeAmbiguities("It may rain tomorrow.")
      .find((a) => a.key === "may")?.leaningSenseId).toBe("modal");
    expect(timeAmbiguities("In May, the orchard blooms.")
      .find((a) => a.key === "may")?.leaningSenseId).toBe("month");
    const name = bySurface("Then May arrived and smiled.", "May");
    expect(name?.properNameCandidate).toBe(true);
    expect(name?.lean?.leaningSenseId).toBe("given-name");
    expect(name?.senses.map((s) => s.id)).toEqual(["month", "given-name"]);
    expect(timeAmbiguities("March to the door, soldiers.")
      .find((a) => a.key === "march")?.leaningSenseId).toBe("walk");
    expect(timeAmbiguities("They march to the door.")
      .find((a) => a.key === "march")?.leaningSenseId).toBe("walk");
    expect(timeAmbiguities("In March, the orchard wakes.")
      .find((a) => a.key === "march")?.leaningSenseId).toBe("month");
    expect(timeAmbiguities("An august assembly gathered.")
      .find((a) => a.key === "august")?.leaningSenseId).toBe("majestic");
    expect(timeAmbiguities("In August, the orchard ripens.")
      .find((a) => a.key === "august")?.leaningSenseId).toBe("month");
  });

  it("separates second and minute units from their other rooms", () => {
    expect(bySurface("A second chance came quietly.", "A second")
      ?.lean?.leaningSenseId).toBe("position");
    expect(bySurface("Wait a second, she said.", "a second")
      ?.lean?.leaningSenseId).toBe("unit");
    expect(bySurface("Three seconds passed.", "Three seconds")
      ?.lean).toMatchObject({
        leaningSenseId: "unit", source: "construction",
      });
    expect(bySurface("A minute detail changed the plan.", "A minute")
      ?.lean?.leaningSenseId).toBe("tiny");
    expect(bySurface("Wait a minute, she said.", "a minute")
      ?.lean?.leaningSenseId).toBe("unit");
  });

  it("separates date, present, and biweekly readings", () => {
    expect(timeAmbiguities("A date night with dinner followed.")
      .find((a) => a.key === "date")?.leaningSenseId).toBe("outing");
    expect(timeAmbiguities("The date palm dropped sweet fruit.")
      .find((a) => a.key === "date")?.leaningSenseId).toBe("fruit");
    expect(timeAmbiguities("The due date is Friday.")
      .find((a) => a.key === "date")?.leaningSenseId)
      .toBe("calendar-day");
    expect(timeAmbiguities("A present wrapped in paper waited.")
      .find((a) => a.key === "present")?.leaningSenseId).toBe("gift");
    expect(timeAmbiguities("At present, the harbor rests.")
      .find((a) => a.key === "present")?.leaningSenseId)
      .toBe("present-time");
    expect(timeAmbiguities("The present tense carries the scene.")
      .find((a) => a.key === "present")?.leaningSenseId).toBe("grammar");
    expect(timeAmbiguities("Biweekly sessions met on Tuesdays.")
      .find((a) => a.key === "biweekly")?.leaningSenseId)
      .toBe("twice-a-week");
    const open = timeAmbiguities("Biweekly payroll ran quietly.");
    expect(open.find((a) => a.key === "biweekly")?.leaningSenseId)
      .toBeNull();
  });

  it("activates gated senses only inside their contexts", () => {
    expect(bySurface("The late mayor was remembered.", "late")
      ?.lean?.leaningSenseId).toBe("deceased");
    expect(bySurface("A late evening settled in.", "late evening")
      ?.display).toBe("late evening");
    expect(bySurface("The train was running late.", "late")
      ?.lean?.leaningSenseId).toBe("behind-point");
    expect(bySurface("The daily newspaper arrived.", "daily")
      ?.lean?.leaningSenseId).toBe("newspaper");
    const walk = bySurface("A daily walk cleared her head.", "daily");
    expect(walk?.ambiguous).toBe(false);
    expect(walk?.senses.map((s) => s.id)).toEqual(["every-day"]);
  });

  it("leans connectives and small relatives by their neighbors", () => {
    expect(timeAmbiguities("Since morning, rain had fallen.")
      .find((a) => a.key === "since")?.leaningSenseId).toBe("from-point");
    expect(timeAmbiguities("Since you asked, here is the story.")
      .find((a) => a.key === "since")?.leaningSenseId).toBe("reason");
    expect(bySurface("Wait a while, she said.", "a while")
      ?.lean).toMatchObject({
        leaningSenseId: "duration", source: "construction",
      });
    expect(timeAmbiguities("While she cooked, he waited.")
      .find((a) => a.key === "while")?.leaningSenseId)
      .toBe("conjunction");
    expect(timeAmbiguities("Still water held the sky.")
      .find((a) => a.key === "still")?.leaningSenseId).toBe("motionless");
    expect(timeAmbiguities("She was still waiting at the gate.")
      .find((a) => a.key === "still")?.leaningSenseId)
      .toBe("continuing");
  });

  it("flags capitalized spellings as given-name candidates", () => {
    const dawn = bySurface("Then Dawn arrived and smiled.", "Dawn");
    expect(dawn?.properNameCandidate).toBe(true);
    expect(dawn?.lean?.leaningSenseId).toBe("given-name");
    const lower = bySurface("At dawn, she left.", "dawn");
    expect(lower?.properNameCandidate).toBe(false);
    expect(lower?.senses.map((s) => s.id)).not.toContain("given-name");
    const initial = bySurface("Dawn light filled the room.", "Dawn");
    expect(initial?.sentenceInitial).toBe(true);
    expect(initial?.properNameCandidate).toBe(false);
  });

  it("lets caller knowledge lean, recorded as the caller's", () => {
    const ambiguities = timeAmbiguities("The spring sat there.", {
      knownSenses: { spring: "coil" },
    });
    expect(ambiguities[0].leaningSenseId).toBe("coil");
    expect(ambiguities[0].source).toBe("caller-knowledge");
  });

  it("can leave ambiguous candidates out when the caller asks", () => {
    const forms = findTimeForms(
      "Spring water in spring, three days later, it may rain.",
      { includeAmbiguousCandidates: false },
    );
    expect(forms.map((o) => o.display))
      .toEqual(["spring", "three days later"]);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted rows and drops malformed ones", () => {
    const clean = sanitizeTimeLexicon([
      { form: "moonspan", kind: "unit", orientation: "duration",
        scale: "month" },
      { form: "", kind: "unit" },
      { form: "moonspan", kind: "era" },
      "junk",
      { form: "tide-count", kind: "bogus", orientation: "bogus",
        scale: "bogus", register: "bogus" },
    ]);
    expect(clean.map((e) => e.form)).toEqual(["moonspan", "tide-count"]);
    expect(clean[1].kind).toBe("relative");
    expect(clean[1].orientation).toBe("neutral");
    expect(clean[1].scale).toBe("unspecified");
    expect(clean[1].register).toBe("neutral");
    expect(sanitizeTimeLexicon("nope")).toEqual([]);
    expect(sanitizeTimeLexicon(null)).toEqual([]);
  });

  it("wins over the catalog form for form", () => {
    const forms = findTimeForms("A moonspan passed over spring water.", {
      lexicon: [
        { form: "moonspan", kind: "unit", orientation: "duration",
          scale: "month", register: "literary",
          note: "one full turn of the harbor moon" },
        { form: "spring", kind: "era", orientation: "past",
          scale: "multi-year", register: "formal" },
      ],
    });
    const moonspan = forms.find((o) => o.surface === "moonspan");
    expect(moonspan).toMatchObject({
      kind: "unit", scale: "month", register: "literary",
    });
    expect(moonspan?.gloss).toContain("harbor moon");
    const spring = forms.find((o) => o.surface === "spring");
    expect(spring).toMatchObject({ kind: "era", orientation: "past" });
    expect(spring?.ambiguous).toBe(false);
  });
});

describe("passage profile", () => {
  it("counts kinds, orientations, and density", () => {
    const profile = analyzeTimeProfile(
      "Yesterday at dawn, tomorrow at noon, every Monday in spring.");
    expect(profile.totalOccurrences).toBe(6);
    const kind = (v: string) =>
      profile.byKind.find((r) => r.value === v)?.count;
    expect(kind("relative")).toBe(2);
    expect(kind("daypart")).toBe(2);
    expect(kind("frequency")).toBe(1);
    expect(kind("season")).toBe(1);
    expect(profile.kindsPresent)
      .toEqual(["daypart", "frequency", "relative", "season"]
        .sort((a, b) =>
          ["unit", "daypart", "calendar", "season", "relative",
            "frequency", "span", "era"].indexOf(a) -
          ["unit", "daypart", "calendar", "season", "relative",
            "frequency", "span", "era"].indexOf(b)));
    expect(profile.pastShare).toBeCloseTo(1 / 6);
    expect(profile.futureShare).toBeCloseTo(1 / 6);
    expect(profile.cyclicalShare).toBeCloseTo(4 / 6);
    expect(profile.presentShare).toBe(0);
    expect(profile.densityPer100Words).toBeCloseTo(
      (6 / profile.totalWords) * 100, 5);
    expect(profile.smallSample).toBe(true);
    expect(profile.notes.some((n) => n.includes("Small sample")))
      .toBe(true);
    expect(profile.notes.some((n) => n.includes("both ways"))).toBe(true);
  });

  it("counts clock, date, quantity, and phrase texture", () => {
    const profile = analyzeTimeProfile(
      "At 9:30 a.m. on January 5, three days ago felt near.");
    expect(profile.clockOccurrences).toBe(1);
    expect(profile.dateOccurrences).toBe(1);
    expect(profile.quantityOccurrences).toBe(1);
    expect(profile.phraseOccurrences).toBe(3);
    expect(profile.notes.some((n) =>
      n.includes("Clock dress and calendar dress"))).toBe(true);
  });

  it("counts ambiguity, candidates, and name candidates apart", () => {
    const profile = analyzeTimeProfile(
      "Spring water, an ember-night, then Dawn arrived in 2026.");
    expect(profile.ambiguousForms).toContain("spring");
    expect(profile.candidateOccurrences).toBe(2);
    expect(profile.properNameCandidates).toBe(1);
    expect(profile.yearCandidates).toBe(1);
    expect(profile.settledOccurrences)
      .toBeLessThan(profile.totalOccurrences);
    expect(profile.notes.some((n) => n.includes("candidate form")))
      .toBe(true);
  });

  it("handles empty and time-free passages honestly", () => {
    const empty = analyzeTimeProfile("");
    expect(empty.totalWords).toBe(0);
    expect(empty.densityPer100Words).toBeNull();
    expect(empty.pastShare).toBeNull();
    expect(empty.dominantKind).toBeNull();
    const plain = analyzeTimeProfile(
      "The quiet harbor held its breath while gulls circled over still water and nobody hurried anywhere at all that morning.");
    // while, still, and morning are time wording; a truly
    // time-free passage names none of them.
    expect(plain.totalOccurrences).toBeGreaterThan(0);
    const free = analyzeTimeProfile(
      "The quiet harbor held a wooden boat beside stone steps.");
    expect(free.totalOccurrences).toBe(0);
    expect(free.notes.some((n) => n.includes("No time forms"))).toBe(true);
  });

  it("caps evidence and words, reporting truncation", () => {
    const text = Array.from({ length: 30 }, () => "tomorrow").join(" ");
    const capped = analyzeTimeProfile(text, { maxEvidence: 5 });
    expect(capped.evidence).toHaveLength(5);
    expect(capped.totalOccurrences).toBe(30);
    const truncated = analyzeTimeProfile(text, { maxWords: 10 });
    expect(truncated.truncated).toBe(true);
    expect(truncated.totalWords).toBe(10);
    expect(truncated.totalOccurrences).toBe(10);
    expect(truncated.notes.some((n) => n.includes("capped"))).toBe(true);
  });
});

describe("comparison and segments", () => {
  it("compares two textures without grading either", () => {
    const comparison = compareTimeTexts(
      "Yesterday at dawn, last Monday in winter.",
      "Tomorrow at noon, next Monday in spring.",
    );
    expect(comparison.formsInBoth).toEqual([]);
    expect(comparison.formsOnlyInA).toContain("yesterday");
    expect(comparison.formsOnlyInB).toContain("tomorrow");
    expect(comparison.pastShareDelta).toBeLessThan(0);
    expect(comparison.futureShareDelta).toBeGreaterThan(0);
    expect(comparison.kindDeltas.length).toBeGreaterThan(0);
    expect(comparison.orientationDeltas.length).toBeGreaterThan(0);
    expect(comparison.scaleDeltas.length).toBeGreaterThan(0);
  });

  it("tracks form arrivals and departures across segments", () => {
    const result = analyzeTimeSegments([
      { label: "ch1", text: "Yesterday at dawn, she left." },
      { label: "ch2", text: "Tomorrow at noon, she returns." },
      { label: "ch3", text: "The harbor was quiet and wooden." },
    ]);
    expect(result.segments.map((s) => s.label))
      .toEqual(["ch1", "ch2", "ch3"]);
    expect(result.shifts).toHaveLength(2);
    expect(result.shifts[0].newForms).toContain("tomorrow");
    expect(result.shifts[0].droppedForms).toContain("yesterday");
    expect(result.shifts[0].futureShareDelta).toBeGreaterThan(0);
    expect(result.shifts[1].droppedForms).toContain("tomorrow");
  });

  it("sanitizes segment input", () => {
    expect(sanitizeTimeSegments([
      { label: " a ", text: "tomorrow" },
      { label: "", text: "x" },
      { text: "no label" },
      42,
    ])).toEqual([{ label: "a", text: "tomorrow" }]);
    expect(sanitizeTimeSegments("nope")).toEqual([]);
  });
});

describe("descriptions stay descriptive", () => {
  it("describes an entry with readings and note", () => {
    const spring = describeTimeEntry(timeCatalogEntry("spring")!);
    expect(spring).toContain("season");
    expect(spring).toContain("coil");
    const fortnight = describeTimeEntry(timeCatalogEntry("fortnight")!);
    expect(fortnight).toContain("unit");
    expect(fortnight).toContain("fourteen days");
  });

  it("describes occurrences, candidates, and open ambiguity", () => {
    const [spring] = findTimeForms("The spring sat there.");
    expect(describeTimeOccurrence(spring))
      .toContain("candidates stay open");
    const [candidate] = findTimeForms("An ember-night settled in.");
    expect(describeTimeOccurrence(candidate)).toContain("candidate");
    const [clock] = findTimeForms("The train left at 9:30.");
    expect(describeTimeOccurrence(clock))
      .toContain("morning or evening open");
    const [slash] = findTimeForms("The form read 12/05 in ink.");
    expect(describeTimeOccurrence(slash)).toContain("order open");
    const [quantity] = findTimeForms("Three days ago, she left.");
    expect(describeTimeOccurrence(quantity)).toContain("259200 seconds");
    expect(parseTimeSurface("three days ago")?.quantityValue).toBe(3);
    expect(parseTimeSurface("last night")?.kind).toBe("relative");
    expect(parseTimeSurface("9:30 a.m.")?.formStyle).toBe("clock");
    expect(parseTimeSurface("morning coffee")).toBeNull();
    expect(parseTimeSurface("banana")).toBeNull();
  });

  it("produces no verdict or replacement language in notes", () => {
    const profile = analyzeTimeProfile(
      "Spring water, an ember-night, then Dawn arrived in 2026 at 9:30.");
    const banned = /\b(should|must|avoid|too many|unprofessional|incorrect|wrong|better|replace|instead use)\b/i;
    for (const note of profile.notes) {
      expect(note, note).not.toMatch(banned);
    }
    for (const item of TIME_CATALOG) {
      expect(item.note, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
      expect(item.gloss, item.id).not.toMatch(
        /\b(should|avoid|too many|unprofessional)\b/i);
    }
  });
});
