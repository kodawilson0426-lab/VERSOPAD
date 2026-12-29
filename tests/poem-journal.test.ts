/*
 * M13 lane 6 tests: poem forms as descriptive lens (poemForms.ts) and
 * journal methods / cumulative progress / depth stats (journalDepth.ts).
 * Acceptance anchors from docs/detailed/B-m12-m13.md M13-02/M13-06:
 * sonnet + haiku + villanelle guides note differences on fixtures
 * without flagging free verse; streaks render as cumulative days with
 * no loss framing; private plaintext is never read by analytics.
 */
import { describe, expect, it } from "vitest";
import {
  POEM_FORMS,
  analyzePoemForm,
  estimateLineSyllables,
  estimateRhymeKey,
  parsePoem,
  poemFormById,
  scaffoldForForm,
  schemeLettersFor,
} from "../src/journal/poemForms";
import {
  JOURNAL_METHODS,
  calendarHeatmap,
  cumulativeProgress,
  journalDepthStats,
  journalMethodById,
  onThisDay,
  progressForMethod,
  searchJournalDepth,
  seasonOf,
  templateTextForMethod,
} from "../src/journal/journalDepth";
import type { JournalEntry } from "../src/journal/journal";

const TZ = "America/New_York";
const at = (date: string, hour = 12): number => {
  // Midday UTC keeps the New York calendar day equal to `date`.
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour + 5);
};
let seq = 0;
const entry = (date: string, body = "some words here", extra: Partial<JournalEntry> = {}): JournalEntry => ({
  id: `e${seq++}`,
  title: "Entry",
  bodyText: body,
  createdAt: at(date),
  updatedAt: at(date),
  ...extra,
});

// ---------------------------------------------------------------------------
// poem form data
// ---------------------------------------------------------------------------

describe("poem form catalog", () => {
  it("covers the M13 forms with unique ids and Why data", () => {
    const ids = POEM_FORMS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    // Pin: 20 M13 forms + 15 wave-11 poem/song forms.
    expect(POEM_FORMS).toHaveLength(35);
    for (const required of [
      "sonnet-shakespearean", "sonnet-petrarchan", "sonnet-spenserian",
      "haiku", "senryu", "tanka", "villanelle", "sestina", "ghazal",
      "pantoum", "limerick", "ballad", "blues-stanza", "blank-verse",
      "free-verse", "prose-poem", "spoken-word", "rap-verse", "ode", "elegy",
      // Wave 11 expansion.
      "cinquain-american", "triolet", "rondeau", "terza-rima",
      "ottava-rima", "rhyme-royal", "rubai-quatrain", "decima", "sijo",
      "cherita", "corrido", "sea-shanty", "aaba-song",
      "verse-chorus-song", "golden-shovel",
    ]) {
      expect(ids).toContain(required);
    }
    for (const form of POEM_FORMS) {
      expect(form.tradition.length).toBeGreaterThan(10);
      expect(form.why.tradition.length).toBeGreaterThan(10);
      expect(form.why.assumptions.length).toBeGreaterThan(10);
      expect(form.why.whereItMayNotApply.length).toBeGreaterThan(10);
      expect(form.variations.length).toBeGreaterThan(0);
    }
  });

  it("haiku/tanka state the mora honesty note", () => {
    expect(poemFormById("haiku")?.unitNote).toMatch(/morae/);
    expect(poemFormById("tanka")?.unitNote).toMatch(/morae/);
    // Wave-11 adaptations state their counting honesty notes too.
    expect(poemFormById("sijo")?.unitNote).toMatch(/syllable blocks/);
    expect(poemFormById("decima")?.unitNote).toMatch(/poetic syllables/);
  });

  it("copy audit: no graded or loss-framed language in form data", () => {
    const banned = /\b(score|scores|grade|graded|failed|failure|correct|incorrect|broken|wrong)\b/i;
    for (const form of POEM_FORMS) {
      const text = [
        form.name, form.tradition, form.summary, form.unitNote ?? "",
        ...form.checks, ...form.variations,
        form.why.tradition, form.why.assumptions, form.why.whereItMayNotApply,
      ].join(" ");
      expect(text, form.id).not.toMatch(banned);
    }
  });

  it("unknown form id is null, not a crash", () => {
    expect(poemFormById("nope")).toBeNull();
    expect(analyzePoemForm("a line", "nope")).toBeNull();
    expect(scaffoldForForm("nope")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// parsing + estimates
// ---------------------------------------------------------------------------

describe("poem parsing and estimates", () => {
  it("splits stanzas on blank lines and ignores outer blanks", () => {
    const parsed = parsePoem("\n\nline one\nline two\n\n  \nline three\n\n");
    expect(parsed.stanzaSizes).toEqual([2, 1]);
    expect(parsed.lines.map((l) => l.text)).toEqual(["line one", "line two", "line three"]);
    expect(parsed.lines[2].stanzaIndex).toBe(1);
    expect(parsed.lines[0].endWord).toBe("one");
  });

  it("estimates syllables and rhyme keys", () => {
    expect(estimateLineSyllables("old silent pond waits")).toBe(5);
    expect(estimateLineSyllables("a frog jumps into water")).toBe(7);
    expect(estimateRhymeKey("night")).toBe(estimateRhymeKey("light"));
    expect(estimateRhymeKey("day")).toBe(estimateRhymeKey("way"));
    expect(estimateRhymeKey("stone")).toBe(estimateRhymeKey("alone"));
    expect(estimateRhymeKey("")).toBe("");
  });

  it("derives scheme letters, with – for wordless lines", () => {
    const parsed = parsePoem("ends in day\nends in light\nends in way\n—");
    expect(schemeLettersFor(parsed.lines)).toEqual(["A", "B", "A", "–"]);
  });
});

// ---------------------------------------------------------------------------
// form guides
// ---------------------------------------------------------------------------

describe("haiku guide", () => {
  it("a 5-7-5 haiku has nothing noted", () => {
    const result = analyzePoemForm(
      "old silent pond waits\na frog jumps into water\nsplash silence again",
      "haiku",
    )!;
    expect(result.lines.map((l) => l.syllables)).toEqual([5, 7, 5]);
    expect(result.observations).toEqual([]);
    expect(result.quietChecks).toContain("syllable-count");
  });

  it("notes a syllable difference descriptively, and dismissal hides it", () => {
    const text = "old silent pond waits here\na frog jumps into water\nsplash silence again";
    const result = analyzePoemForm(text, "haiku")!;
    expect(result.observations).toHaveLength(1);
    expect(result.observations[0].kind).toBe("syllable-count");
    expect(result.observations[0].message).toMatch(/Line 1/);
    expect(result.summary).toMatch(/description, not a verdict/);

    const dismissed = analyzePoemForm(text, "haiku", {
      dismissedIds: [result.observations[0].id],
    })!;
    expect(dismissed.observations).toEqual([]);
    expect(dismissed.dismissedCount).toBe(1);
  });

  it("injected syllable counter is honored and clears the estimated flag with a rhyme key", () => {
    const result = analyzePoemForm("anything at all\nmore words here\nlast line", "haiku", {
      countWordSyllables: () => 1,
      rhymeKey: (w) => w,
    })!;
    expect(result.estimated).toBe(false);
    expect(result.lines[0].syllables).toBe(3);
  });
});

describe("free forms never flag", () => {
  it.each([
    "free-verse", "prose-poem", "spoken-word", "rap-verse", "ode", "elegy",
    // Wave-11 mode/section forms describe, never check.
    "sea-shanty", "aaba-song", "verse-chorus-song", "golden-shovel",
  ])(
    "%s produces no observations for any shape",
    (formId) => {
      const text = "one very long line that keeps going and going past any count at all\nshort\n\nanother stanza entirely, with prose rhythm.\n";
      const result = analyzePoemForm(text, formId)!;
      expect(result.observations).toEqual([]);
      expect(result.summary).toMatch(/no fixed shape/);
    },
  );

  it("empty draft is described, not noted against", () => {
    const result = analyzePoemForm("", "sonnet-shakespearean")!;
    expect(result.lines).toEqual([]);
    expect(result.observations).toEqual([]);
    expect(result.summary).toMatch(/Empty draft/);
  });
});

describe("sonnet guide", () => {
  const endings = [
    "day", "light", "way", "night", "stone", "air", "alone", "fair",
    "deep", "song", "sleep", "long", "true", "blue",
  ];
  const sonnet = endings
    .map((end, i) => `I walk the quiet road and think of ${end}${i === 3 || i === 7 || i === 11 ? "\n" : ""}`)
    .join("\n");

  it("recognizes the Shakespearean scheme with nothing noted on rhyme", () => {
    const result = analyzePoemForm(sonnet, "sonnet-shakespearean")!;
    expect(result.lines).toHaveLength(14);
    expect(result.stanzaSizes).toEqual([4, 4, 4, 2]);
    expect(result.observations.filter((o) => o.kind === "scheme")).toEqual([]);
    expect(result.quietChecks).toContain("line-count");
    expect(result.quietChecks).toContain("scheme");
  });

  it("notes a broken rhyme pairing and a short draft", () => {
    const broken = sonnet.replace("think of way", "think of stone");
    const result = analyzePoemForm(broken, "sonnet-shakespearean")!;
    const schemeNotes = result.observations.filter((o) => o.kind === "scheme");
    expect(schemeNotes.length).toBeGreaterThan(0);
    expect(schemeNotes[0].message).toMatch(/estimated from spelling/);

    const short = analyzePoemForm("one line\ntwo lines", "sonnet-shakespearean")!;
    expect(short.observations.some((o) => o.kind === "line-count")).toBe(true);
  });

  it("one unbroken block of 14 lines is presentation, not a shape note", () => {
    const block = endings.map((end) => `I walk and think of ${end}`).join("\n");
    const result = analyzePoemForm(block, "sonnet-shakespearean")!;
    expect(result.observations.filter((o) => o.kind === "stanza-shape")).toEqual([]);
  });
});

describe("villanelle guide", () => {
  const r1 = "we keep the harbor lights through the long day";
  const r2 = "and count the returning boats along the way";
  const middle = (end: string) => `the water darkens into ${end}`;
  const villanelle = [
    [r1, middle("light"), r2],
    ["the gulls complain above the gray day", middle("night"), r1],
    ["the tide rewrites the shore in its own way", middle("bright"), r2],
    ["we mend the nets and watch the fading day", middle("flight"), r1],
    ["the fog comes in and takes the bay away", middle("sight"), r2],
    ["the town goes quiet at the close of day", middle("light"), r1, r2],
  ]
    .map((stanza) => stanza.join("\n"))
    .join("\n\n");

  it("a full villanelle with returning refrains has nothing noted", () => {
    const result = analyzePoemForm(villanelle, "villanelle")!;
    expect(result.lines).toHaveLength(19);
    expect(result.observations).toEqual([]);
  });

  it("a varied refrain is noted as a difference, with the variation acknowledged", () => {
    const varied = villanelle.replace(
      "the fog comes in and takes the bay away\nthe water darkens into sight\n" + r2,
      "the fog comes in and takes the bay away\nthe water darkens into sight\nand count the missing boats along the way",
    );
    const result = analyzePoemForm(varied, "villanelle")!;
    const notes = result.observations.filter((o) => o.kind === "refrain");
    expect(notes).toHaveLength(1);
    expect(notes[0].lineIndex).toBe(14);
    expect(notes[0].message).toMatch(/recognized choice/);
  });
});

describe("sestina, ghazal, pantoum, blues guides", () => {
  it("sestina rotation and envoi check out; a swapped end-word is noted", () => {
    const words = ["stone", "river", "light", "garden", "winter", "bell"];
    const rotation = [5, 0, 4, 1, 3, 2];
    let order = [0, 1, 2, 3, 4, 5];
    const stanzas: string[][] = [order.map((i) => `the line ends with ${words[i]}`)];
    for (let s = 0; s < 5; s++) {
      order = rotation.map((i) => order[i]);
      stanzas.push(order.map((i) => `the line ends with ${words[i]}`));
    }
    stanzas.push([
      "stone and river in the fading light",
      "garden rows under early winter",
      "one bell over all of it",
    ]);
    const text = stanzas.map((st) => st.join("\n")).join("\n\n");
    const result = analyzePoemForm(text, "sestina")!;
    expect(result.lines).toHaveLength(39);
    expect(result.observations).toEqual([]);

    const broken = text.replace("the line ends with bell\nthe line ends with stone", "the line ends with stone\nthe line ends with bell");
    const brokenResult = analyzePoemForm(broken, "sestina")!;
    expect(brokenResult.observations.some((o) => o.kind === "end-word-rotation")).toBe(true);
  });

  it("ghazal radif is tracked across couplets", () => {
    const ghazal = [
      "the orchard wakes and calls your name again",
      "the river bends and does the same again",
      "I left the gate unlatched for winter",
      "and heard the hinges sigh your name again",
      "the letter stayed unopened on the table",
      "its silence learned to speak the same again",
      "we counted stars above the frozen field",
      "and every one returned the same again",
      "the road runs out beyond the last pine ridge",
      "yet still my feet repeat the same again",
    ].join("\n");
    const result = analyzePoemForm(ghazal, "ghazal")!;
    expect(result.observations).toEqual([]);

    const broken = analyzePoemForm(ghazal.replace("repeat the same again", "repeat the same refrain"), "ghazal")!;
    expect(broken.observations.some((o) => o.kind === "radif" && o.lineIndex === 9)).toBe(true);
  });

  it("pantoum interlock and blues echo are described", () => {
    const pantoum = [
      "the kitchen light is still on",
      "rain rehearses on the roof",
      "your cup waits by the window",
      "the street outside is empty",
      "",
      "rain rehearses on the roof",
      "the clock forgets to hurry",
      "the street outside is empty",
      "morning has not decided",
    ].join("\n");
    expect(analyzePoemForm(pantoum, "pantoum")!.observations).toEqual([]);

    const blues = [
      "woke up this morning with the rent due",
      "woke up this morning with the rent due",
      "and the landlord knocking like he already knew",
    ].join("\n");
    const bluesResult = analyzePoemForm(blues, "blues-stanza")!;
    expect(bluesResult.observations.filter((o) => o.kind === "refrain")).toEqual([]);
  });

  it("ballad ABCB with 8-6-8-6 sits quiet", () => {
    const ballad = [
      "the road goes winding through the pine",
      "and down toward the sea",
      "the evening settles soft and fine",
      "and brings the dark to me",
    ].join("\n");
    const result = analyzePoemForm(ballad, "ballad")!;
    expect(result.observations.filter((o) => o.kind === "scheme")).toEqual([]);
  });
});

describe("wave-11 form guides", () => {
  it("cinquain 2-4-6-8-2 sits quiet; a long first line is noted", () => {
    const cinquain = [
      "soft rain",
      "on the tin roof",
      "drumming through the long night",
      "while all the house sleeps warm and still",
      "at dawn",
    ].join("\n");
    const result = analyzePoemForm(cinquain, "cinquain-american")!;
    expect(result.lines.map((l) => l.syllables)).toEqual([2, 4, 6, 8, 2]);
    expect(result.observations).toEqual([]);

    const stretched = analyzePoemForm(
      cinquain.replace("soft rain", "soft rain falling"),
      "cinquain-american",
    )!;
    expect(stretched.observations.some((o) => o.kind === "syllable-count")).toBe(true);
  });

  it("triolet two-rhyme pattern and cherita 1-2-3 grouping sit quiet", () => {
    const triolet = [
      "we keep the harbor through the day",
      "and count the boats by fading light",
      "the gulls go crying on their way",
      "we keep the harbor through the day",
      "the tide slips out across the bay",
      "the lamps come on against the night",
      "we keep the harbor through the day",
      "and count the boats by fading light",
    ].join("\n");
    expect(analyzePoemForm(triolet, "triolet")!.observations).toEqual([]);

    const cherita = [
      "the gate was open",
      "",
      "your bicycle leaned on the fence",
      "still warm from the road",
      "",
      "I called your name once",
      "the kitchen answered with steam",
      "and you were home",
    ].join("\n");
    const cheritaResult = analyzePoemForm(cherita, "cherita")!;
    expect(cheritaResult.stanzaSizes).toEqual([1, 2, 3]);
    expect(cheritaResult.observations).toEqual([]);
  });

  it("rondeau, terza rima, ottava rima, rhyme royal, and ruba'i schemes sit quiet", () => {
    const line = (end: string) => `the harbor line ends in ${end}`;
    // Rondeau AABBAAABAAABBAA grouped 5-4-6 (A = day family, B = light family).
    const rondeauEnds = [
      "day", "way", "light", "night", "bay",
      "gray", "away", "bright", "today",
      "sway", "delay", "flight", "sight", "array", "day",
    ];
    const rondeau = [
      rondeauEnds.slice(0, 5), rondeauEnds.slice(5, 9), rondeauEnds.slice(9),
    ].map((stanza) => stanza.map(line).join("\n")).join("\n\n");
    expect(analyzePoemForm(rondeau, "rondeau")!.observations).toEqual([]);

    const terza = [
      ["day", "light", "way"],
      ["night", "stone", "bright"],
    ].map((stanza) => stanza.map(line).join("\n")).join("\n\n");
    expect(analyzePoemForm(terza, "terza-rima")!.observations).toEqual([]);

    const ottava = ["day", "light", "way", "night", "bay", "bright", "stone", "alone"]
      .map(line).join("\n");
    expect(analyzePoemForm(ottava, "ottava-rima")!.observations).toEqual([]);

    const rhymeRoyal = ["day", "light", "way", "night", "bright", "stone", "alone"]
      .map(line).join("\n");
    expect(analyzePoemForm(rhymeRoyal, "rhyme-royal")!.observations).toEqual([]);

    const rubai = ["day", "way", "light", "bay"].map(line).join("\n");
    expect(analyzePoemForm(rubai, "rubai-quatrain")!.observations).toEqual([]);
    // Extra rhyme beyond the guide is ordinary craft and is not noted.
    const rubaiRhymed = ["day", "way", "bay", "gray"].map(line).join("\n");
    expect(analyzePoemForm(rubaiRhymed, "rubai-quatrain")!.observations).toEqual([]);
  });

  it("décima, sijo, and corrido line guides sit quiet on fixtures", () => {
    const decima = [
      "I walk the harbor road by day",
      "and watch the lamps fill up with light",
      "the gulls cry out across the night",
      "the tide slips out the other way",
      "and strands the boats along the bay",
      "I count the nets hung on the stone",
      "and hear the harbor bell alone",
      "the water darkens, still and deep",
      "the town folds in its nets for sleep",
      "and dreams are ballast, flesh and bone",
    ].join("\n");
    expect(analyzePoemForm(decima, "decima")!.observations).toEqual([]);

    const sijo = [
      "the harbor stirs before the town and gulls complain above the water",
      "we mend the nets on the dock and talk of storms that took the winter fleet",
      "then your laugh cuts the cold in half and morning is a friend again",
    ].join("\n");
    const sijoResult = analyzePoemForm(sijo, "sijo")!;
    expect(sijoResult.observations).toEqual([]);
    expect(sijoResult.quietChecks).toContain("syllable-count");

    const corrido = [
      "the train came down at morning",
      "with dust on every window",
      "the driver told the story",
      "of the river and the road",
    ].join("\n");
    expect(analyzePoemForm(corrido, "corrido")!.observations).toEqual([]);
  });

  it("wave-11 scaffolds show the new shapes", () => {
    expect(scaffoldForForm("cherita")!.map((st) => st.lines.length)).toEqual([1, 2, 3]);
    expect(scaffoldForForm("cinquain-american")![0].lines.map((l) => l.hint)).toEqual([
      "about 2 syllables", "about 4 syllables", "about 6 syllables",
      "about 8 syllables", "about 2 syllables",
    ]);
    const decima = scaffoldForForm("decima")!;
    expect(decima[0].lines).toHaveLength(10);
    expect(decima[0].lines[0].hint).toMatch(/rhyme A/);
    expect(scaffoldForForm("golden-shovel")![0].lines[0].hint).toMatch(/open line/);
  });
});

describe("scaffolds", () => {
  it("villanelle scaffold shows refrain roles; haiku shows counts", () => {
    const villanelle = scaffoldForForm("villanelle")!;
    expect(villanelle.map((st) => st.lines.length)).toEqual([3, 3, 3, 3, 3, 4]);
    expect(villanelle[0].lines[0].hint).toMatch(/refrain 1/);
    expect(villanelle[5].lines[3].hint).toMatch(/refrain 2 returns/);

    const haiku = scaffoldForForm("haiku")!;
    expect(haiku[0].lines.map((l) => l.hint)).toEqual([
      "about 5 syllables", "about 7 syllables", "about 5 syllables",
    ]);

    const free = scaffoldForForm("free-verse")!;
    expect(free[0].lines[0].hint).toMatch(/open line/);
  });
});

// ---------------------------------------------------------------------------
// journal methods
// ---------------------------------------------------------------------------

describe("journal methods", () => {
  it("covers the M13-06 methods with original prompts and honest evidence", () => {
    const ids = JOURNAL_METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const required of [
      "daily-log", "gratitude", "morning-free-writing", "expressive-writing",
      "bullet-rapid-log", "dream-log", "devotional", "travel-log",
      "workout-log", "commonplace", "stoic-review", "grief-reflection",
      "songwriting-journal", "unsent-letter",
    ]) {
      expect(ids).toContain(required);
    }
    const promptIds = JOURNAL_METHODS.flatMap((m) => m.prompts.map((pr) => pr.id));
    expect(new Set(promptIds).size).toBe(promptIds.length);
    for (const method of JOURNAL_METHODS) {
      expect(method.prompts.length).toBeGreaterThanOrEqual(3);
      expect(method.template.length).toBeGreaterThanOrEqual(1);
      expect(method.evidenceNote.length).toBeGreaterThan(20);
    }
  });

  it("no therapy or medical claims; expressive writing states evidence honestly", () => {
    // Positive claims only; negated honesty copy ("not therapy",
    // "nothing here diagnoses") is required, not banned.
    const claim = /\b(cures|treats|heals|clinically proven|proven to help)\b/i;
    for (const method of JOURNAL_METHODS) {
      const text = [method.summary, method.evidenceNote, ...method.howItWorks].join(" ");
      expect(text, method.id).not.toMatch(claim);
    }
    const expressive = journalMethodById("expressive-writing")!;
    expect(expressive.sessionMinutes).toEqual({ min: 15, max: 20 });
    expect(expressive.evidenceNote).toMatch(/not therapy/);
    expect(journalMethodById("workout-log")!.evidenceNote).toMatch(/infers nothing|diagnoses/);
  });

  it("template text is plain scaffold the writer can edit", () => {
    const text = templateTextForMethod("gratitude")!;
    expect(text).toContain("One");
    expect(templateTextForMethod("nope")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// cumulative progress
// ---------------------------------------------------------------------------

describe("cumulative progress (no-guilt model)", () => {
  const entries = [
    entry("2026-12-20"), entry("2026-12-21"), entry("2026-12-21"),
    entry("2026-12-28"),
    entry("2025-06-15"),
    entry("2027-01-05"), // future-dated: allowed, not yet counted
  ];

  it("counts days cumulatively across seasons; gaps cost nothing", () => {
    const progress = cumulativeProgress(entries, { today: "2026-12-28", timeZone: TZ });
    expect(progress.totalDaysWritten).toBe(4);
    expect(progress.totalEntries).toBe(5);
    expect(progress.futureEntries).toBe(1);
    expect(progress.daysThisMonth).toBe(3);
    expect(progress.daysThisYear).toBe(3);
    expect(progress.longestRunDays).toBe(2);
    expect(progress.recentRunDays).toBe(1);
    expect(progress.lastWrittenDate).toBe("2026-12-28");
    expect(progress.milestoneReached).toBe(3);
    expect(progress.nextMilestone).toBe(7);
    expect(progress.seasons.map((sn) => sn.label)).toEqual(["Winter 2026", "Summer 2025"]);
    expect(progress.message).toMatch(/stays counted/);
  });

  it("a long gap never reduces the count and copy has no loss framing", () => {
    const later = cumulativeProgress(entries, { today: "2027-06-01", timeZone: TZ });
    // The future-dated entry has arrived by then; nothing was subtracted.
    expect(later.totalDaysWritten).toBe(5);
    expect(later.recentRunDays).toBe(0);
    const banned = /\b(broken|lost|failed|missed|behind|streak)\b/i;
    expect(later.message).not.toMatch(banned);
    expect(cumulativeProgress([], { today: "2026-12-28", timeZone: TZ }).message).not.toMatch(banned);
  });

  it("seasons follow meteorological boundaries", () => {
    expect(seasonOf("2026-12-01").label).toBe("Winter 2026");
    expect(seasonOf("2027-01-15").label).toBe("Winter 2026");
    expect(seasonOf("2027-03-01").label).toBe("Spring 2027");
    expect(seasonOf("2027-09-30").label).toBe("Autumn 2027");
  });
});

describe("per-method progress rules", () => {
  it("morning free-writing counts days reaching the word guide; private words unread", () => {
    const long = Array.from({ length: 520 }, () => "word").join(" ");
    const entries = [
      entry("2026-12-26", long),
      entry("2026-12-27", "short note"),
      entry("2026-12-28", long, { private: true, locked: false }),
    ];
    const progress = progressForMethod(entries, "morning-free-writing", {
      today: "2026-12-28", timeZone: TZ,
    })!;
    expect(progress.rule).toBe("words");
    expect(progress.wordGuidePerDay).toBe(500);
    expect(progress.qualifyingDays).toBe(1); // private day's words are never read
    expect(progress.privateEntriesWordExcluded).toBe(1);
    expect(progress.message).toMatch(/only grows|stay counted/);
  });

  it("gratitude counts days; expressive writing counts sessions", () => {
    const entries = [entry("2026-12-27"), entry("2026-12-27"), entry("2026-12-28")];
    const gratitude = progressForMethod(entries, "gratitude", { today: "2026-12-28", timeZone: TZ })!;
    expect(gratitude.qualifyingDays).toBe(2);
    const expressive = progressForMethod(entries, "expressive-writing", { today: "2026-12-28", timeZone: TZ })!;
    expect(expressive.rule).toBe("sessions");
    expect(expressive.message).toMatch(/3 sessions across 2 days/);
    expect(progressForMethod(entries, "nope")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// depth stats, heatmap, on-this-day, search
// ---------------------------------------------------------------------------

describe("journal depth stats", () => {
  it("private plaintext is never read; existence still counts", () => {
    const secret = Array.from({ length: 900 }, () => "secret").join(" ");
    const entries = [
      entry("2026-12-28", "ten words in this entry right here for counting now yes"),
      entry("2026-12-27", secret, { private: true, locked: false, tags: ["hidden-tag"] }),
      entry("2026-12-26", secret, { private: true, locked: true, title: "Private entry", bodyText: "" }),
    ];
    const stats = journalDepthStats(entries, { today: "2026-12-28", timeZone: TZ });
    expect(stats.totalEntries).toBe(3);
    expect(stats.countedEntries).toBe(1);
    expect(stats.privateEntriesExcluded).toBe(2);
    expect(stats.totalWords).toBe(11);
    expect(stats.longestEntryWords).toBe(11);
    expect(stats.writingDaysLast30).toBe(3);
    expect(stats.label).toMatch(/never read/);
    expect(stats.topTags.map((t) => t.tag)).not.toContain("hidden-tag");
    expect(stats.months).toHaveLength(12);
    expect(stats.months[11]).toEqual({ month: "2026-12", entries: 3, days: 3 });
    expect(stats.entriesByWeekday.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("heatmap intensity reflects presence; empty days are just empty", () => {
    const entries = [
      entry("2026-12-28", "a few words"),
      entry("2026-12-27", Array.from({ length: 800 }, () => "word").join(" ")),
    ];
    const heatmap = calendarHeatmap(entries, { weeks: 2, today: "2026-12-28", timeZone: TZ });
    expect(heatmap).toHaveLength(14);
    expect(heatmap[13]).toMatchObject({ dateKey: "2026-12-28", intensity: 1, isToday: true });
    expect(heatmap[12]).toMatchObject({ dateKey: "2026-12-27", intensity: 3 });
    expect(heatmap[0].intensity).toBe(0);
  });

  it("on-this-day surfaces past years and withholds private, stated", () => {
    const entries = [
      entry("2025-12-28", "last year entry"),
      entry("2024-12-28", "two years back"),
      entry("2025-12-28", "private memory", { private: true, locked: false }),
      entry("2026-12-28", "today itself"),
      entry("2025-12-27", "wrong day"),
    ];
    const result = onThisDay(entries, { today: "2026-12-28", timeZone: TZ });
    expect(result.entries.map((r) => r.yearsAgo)).toEqual([1, 2]);
    expect(result.withheldPrivate).toBe(1);
    expect(result.message).toMatch(/not shown/);
  });

  it("filtered search states locked exclusion and honors date/tag filters", () => {
    const entries = [
      entry("2026-12-28", "the harbor at dawn", { tags: ["travel"] }),
      entry("2026-12-20", "harbor lights again", { tags: ["home"] }),
      entry("2026-12-28", "harbor secret", { private: true, locked: true, title: "Private entry", bodyText: "" }),
    ];
    const all = searchJournalDepth(entries, "harbor", { timeZone: TZ });
    expect(all.results).toHaveLength(2);
    expect(all.lockedNotSearched).toBe(1);
    expect(all.message).toMatch(/not searched/);

    const tagged = searchJournalDepth(entries, "harbor", { tags: ["#Travel"], timeZone: TZ });
    expect(tagged.results).toHaveLength(1);

    const ranged = searchJournalDepth(entries, "", { from: "2026-12-25", to: "2026-12-31", timeZone: TZ });
    expect(ranged.results).toHaveLength(1);
    expect(ranged.results[0].entry.bodyText).toContain("dawn");

    const inverted = searchJournalDepth(entries, "", { from: "2026-12-31", to: "2026-12-01", timeZone: TZ });
    expect(inverted.results).toEqual([]);
    expect(inverted.message).toMatch(/starts after it ends/);
  });
});
