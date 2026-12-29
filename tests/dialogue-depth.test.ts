// VersoPad wave12 lane4 — dialogue depth: subtext surface markers
// (descriptive evidence with spans, never an inferred meaning or a
// grade), writer-tagged subtext coverage, and beat/action balance.
// Pure model; fixtures are hand-counted so the arithmetic is checked,
// not just the shapes.
import { describe, expect, it } from "vitest";
import {
  SUBTEXT_MARKER_CATEGORIES,
  beatActionBalance,
  buildDialogueDepthReport,
  classifyExchangeKind,
  exchangeUnitsFromBlocks,
  isDialogueQuestion,
  removeSubtextTag,
  sanitizeExchangeUnit,
  sanitizeExchangeUnits,
  sanitizeSubtextTag,
  sanitizeSubtextTags,
  splitProseExchange,
  subtextMarkers,
  subtextTagCoverage,
  upsertSubtextTag,
  type ExchangeUnit,
  type SubtextTag,
} from "../src/story/dialogueDepth";

const unit = (
  id: string | null,
  kind: string,
  characterId: string | null,
  text: string,
  sectionId: string | null = null,
): ExchangeUnit => ({
  id, kind, characterId,
  characterName: characterId
    ? characterId[0].toUpperCase() + characterId.slice(1) : "",
  text, sectionId,
});
const line = (
  characterId: string | null, text: string, id: string | null = null,
): ExchangeUnit => unit(id, "dialogue", characterId, text);

/** Eight lines, 49 dialogue words, hand-counted markers (see below). */
const subtextScene = (): ExchangeUnit[] => [
  line("mara", "Did you read the letter I left on the kitchen table?", "l1"),
  line("tomas", "The letter?", "l2"),
  line("mara", "Forget it. It doesn't matter.", "l3"),
  line("tomas", "I'm not angry. I'm just... tired, I guess.", "l4"),
  line("mara", "I am afraid and I am lonely.", "l5"),
  line("tomas", "Afraid of the lonely house, Mara?", "l6"),
  line("mara", "No. No. No—", "l7"),
  line("tomas", "(beat) If only we would have stayed.", "l8"),
];
const ROSTER = { mara: ["Mara"], tomas: ["Tomas"] };

describe("exchange units: sanitize, classify, adapters", () => {
  it("sanitizes units: blank dropped, punctuation kept, kinds open", () => {
    expect(sanitizeExchangeUnit({ text: "  " })).toBeNull();
    expect(sanitizeExchangeUnit("junk")).toBeNull();
    expect(sanitizeExchangeUnit({ text: "..." })).toMatchObject({
      id: null, kind: "dialogue", characterId: null, text: "...",
    });
    expect(sanitizeExchangeUnit({
      id: " u1 ", kind: "Aside", characterId: " mara ", text: " Hi. ",
      sectionId: "s1",
    })).toMatchObject({
      id: "u1", kind: "aside", characterId: "mara", sectionId: "s1",
    });
    expect(sanitizeExchangeUnits([
      { text: "One." }, { text: "" }, null, { text: "Two.", kind: "weird" },
    ]).map((u) => [u.kind, u.text])).toEqual([
      ["dialogue", "One."], ["weird", "Two."],
    ]);
    expect(sanitizeExchangeUnits("nope")).toEqual([]);
  });

  it("classifies kinds, with caller sets replacing the defaults", () => {
    expect(classifyExchangeKind("dialogue")).toBe("dialogue");
    expect(classifyExchangeKind("stage-direction")).toBe("action");
    expect(classifyExchangeKind("beat")).toBe("action");
    expect(classifyExchangeKind("narration")).toBe("narration");
    expect(classifyExchangeKind("heading")).toBe("other");
    // A supplied set replaces (not extends) the default vocabulary.
    expect(classifyExchangeKind("dialogue", { dialogueKinds: ["line"] }))
      .toBe("other");
    expect(classifyExchangeKind("line", { dialogueKinds: ["line"] }))
      .toBe("dialogue");
  });

  it("builds units from blocks: beats kept, headings excluded, sorted", () => {
    const units = exchangeUnitsFromBlocks([
      { id: "b2", voiceId: "mara", kind: "dialogue", rank: 2048 },
      { id: "b1", voiceId: null, kind: "scene", rank: 0 },
      { id: "b3", voiceId: "mara", kind: "stage-direction", rank: 3072 },
      { id: "b4", voiceId: null, kind: "narration", rank: 4096 },
      { id: "b5", voiceId: "tomas", kind: "dialogue", rank: 5120 },
    ], {
      b1: "Cafe, night", b2: "You came.", b3: "She folds the letter.",
      b4: "Rain on the awning.",
      // b5 has no text: skipped, never guessed.
    }, { voiceNames: { mara: "Mara" } });
    expect(units.map((u) => [u.id, u.kind, u.characterId])).toEqual([
      ["b2", "dialogue", "mara"],
      ["b3", "stage-direction", "mara"],
      ["b4", "narration", null],
    ]);
    expect(units[0].characterName).toBe("Mara");
  });

  it("splits prose into quoted dialogue and narration, no guessed speaker", () => {
    const units = splitProseExchange(
      "Rain fell.\n\n" +
      "\"You came,\" Mara said. \"I waited.\"\n\n" +
      "(beat)\n\n" +
      "\"Traffic—\" Tomas stopped. She turned away",
    );
    expect(units.map((u) => [u.kind, u.text])).toEqual([
      ["narration", "Rain fell."],
      ["dialogue", "You came,"],
      ["narration", "Mara said."],
      ["dialogue", "I waited."],
      ["beat", "(beat)"],
      ["dialogue", "Traffic—"],
      ["narration", "Tomas stopped. She turned away"],
    ]);
    expect(units.every((u) => u.characterId === null)).toBe(true);
  });

  it("handles curly quotes, unclosed quotes, and punctuation fragments", () => {
    expect(splitProseExchange("“Stay,” she said.\n\n“Then I will")
      .map((u) => [u.kind, u.text])).toEqual([
      ["dialogue", "Stay,"],
      ["narration", "she said."],
      ["dialogue", "Then I will"],
    ]);
    expect(splitProseExchange("\"Yes.\" \"No.\"")
      .map((u) => [u.kind, u.text])).toEqual([
      ["dialogue", "Yes."], ["dialogue", "No."],
    ]);
    // Punctuation-only dialogue is a line, and survives the split.
    expect(splitProseExchange("\"...\" she said.")
      .map((u) => [u.kind, u.text])).toEqual([
      ["dialogue", "..."], ["narration", "she said."],
    ]);
  });

  it("single-quote and em-dash dialogue are opt-in", () => {
    const single = "‘Stay,’ she said.";
    expect(splitProseExchange(single).map((u) => u.kind))
      .toEqual(["narration"]);
    expect(splitProseExchange(single, { singleQuotes: true })
      .map((u) => [u.kind, u.text])).toEqual([
      ["dialogue", "Stay,"], ["narration", "she said."],
    ]);
    const dash = "—I never said that.";
    expect(splitProseExchange(dash).map((u) => u.kind)).toEqual(["narration"]);
    expect(splitProseExchange(dash, { emDashDialogue: true })
      .map((u) => [u.kind, u.text]))
      .toEqual([["dialogue", "I never said that."]]);
  });

  it("recognises question lines", () => {
    expect(isDialogueQuestion("You knew?")).toBe(true);
    expect(isDialogueQuestion("You knew?\"")).toBe(true);
    expect(isDialogueQuestion("You knew? Really.")).toBe(false);
    expect(isDialogueQuestion("")).toBe(false);
  });
});

describe("subtext markers", () => {
  it("reports lexicon and structural markers with exact spans", () => {
    const report = subtextMarkers(subtextScene(), { characterNames: ROSTER });
    expect(report.dialogueLines).toBe(8);
    expect(report.dialogueWords).toBe(49);
    expect(report.markerCount).toBe(19);
    expect(report.linesWithAnyMarker).toBe(7);
    expect(report.linesWithAnyMarkerShare).toBe(0.875);
    expect(report.plainLines).toBe(1);
    expect(report.statedFeelingLines).toBe(2);
    expect(report.indirectOnlyLines).toBe(5);
    expect(report.notes).toEqual([]);

    const byId = new Map(report.lines.map((l) => [l.unitId, l]));
    expect(byId.get("l1")?.categories).toEqual([]);
    // Question returned + brief reply; one shared content word ("letter")
    // is under the echo threshold.
    expect(byId.get("l2")?.categories)
      .toEqual(["question-return", "brief-reply"]);
    // Longest phrase wins: "it doesn't matter" is one marker, not two.
    const l3 = byId.get("l3");
    expect(l3?.markers.map((m) => [m.category, m.text, m.start, m.end]))
      .toEqual([
        ["deflection", "Forget it", 0, 9],
        ["deflection", "It doesn't matter", 11, 28],
      ]);
    // "I'm not angry" is denial; the consumed "angry" does not also
    // count as stated feeling.
    expect(byId.get("l4")?.categories)
      .toEqual(["denial", "hedge", "minimizer", "trailing-off"]);
    expect(byId.get("l4")?.hasStatedFeeling).toBe(false);
    expect(byId.get("l5")?.categories).toEqual(["stated-feeling"]);
    expect(byId.get("l5")?.markerCount).toBe(2); // afraid, lonely
    // Echo + name address; the echoed words are emotion words, so
    // they also count as stated feeling on this line.
    const l6 = byId.get("l6");
    expect(l6?.categories)
      .toEqual(["stated-feeling", "echo", "name-address"]);
    expect(l6?.markerCount).toBe(4);
    const echo = l6?.markers.find((m) => m.category === "echo");
    expect(echo).toMatchObject({ text: "Afraid of the lonely", start: 0, end: 20 });
    expect(echo?.detail).toContain('"afraid"');
    expect(echo?.detail).toContain('"lonely"');
    // Repetition + cut-off. The prior question is 6 words, under the
    // brief-reply question threshold, so no brief-reply here.
    const l7 = byId.get("l7");
    expect(l7?.categories).toEqual(["cut-off", "repetition"]);
    expect(l7?.markers.find((m) => m.category === "repetition")?.detail)
      .toBe('"no" said 3 times in the line');
    // "if only" consumes "only": conditional, not also minimizer.
    expect(byId.get("l8")?.categories).toEqual(["conditional", "pause"]);
    expect(byId.get("l8")?.markerCount).toBe(3);
  });

  it("totals by category, character, and co-occurrence", () => {
    const report = subtextMarkers(subtextScene(), { characterNames: ROSTER });
    const totals = new Map(report.byCategory.map((r) => [r.category, r]));
    expect(report.byCategory.map((r) => r.category))
      .toEqual([...SUBTEXT_MARKER_CATEGORIES]);
    expect(totals.get("deflection")).toMatchObject({
      count: 2, linesWith: 1, per100DialogueWords: 4.08,
    });
    expect(totals.get("stated-feeling")).toMatchObject({ count: 4, linesWith: 2 });
    expect(totals.get("conditional")?.count).toBe(2);
    expect(report.byCategory.reduce((s, r) => s + r.count, 0)).toBe(19);

    const mara = report.byCharacter.find((r) => r.characterId === "mara");
    expect(mara).toMatchObject({
      lines: 4, words: 26, markers: 6, markersPer100Words: 23.08,
      linesWithAnyMarker: 3, linesWithAnyMarkerShare: 0.75,
      statedFeelingLines: 1, indirectOnlyLines: 2, plainLines: 1,
    });
    const tomas = report.byCharacter.find((r) => r.characterId === "tomas");
    expect(tomas).toMatchObject({
      lines: 4, words: 23, markers: 13, markersPer100Words: 56.52,
      plainLines: 0,
    });
    expect(tomas?.byCategory).toMatchObject({
      denial: 1, hedge: 1, echo: 1, "name-address": 1,
      "stated-feeling": 2,
    });

    // 1 (l2) + 6 (l4's four categories) + 3 (l6) + 1 (l7) + 1 (l8).
    expect(report.coOccurrence).toHaveLength(12);
    expect(report.coOccurrence).toContainEqual(
      { a: "denial", b: "hedge", lines: 1 });
    expect(report.coOccurrence).toContainEqual(
      { a: "question-return", b: "brief-reply", lines: 1 });
  });

  it("is deterministic and ignores non-dialogue units", () => {
    const units = [
      unit("a1", "action", "mara", "Anyway, she folded the letter..."),
      ...subtextScene(),
      unit("n1", "narration", null, "Forget it, the rain said."),
    ];
    const first = subtextMarkers(units, { characterNames: ROSTER });
    const second = subtextMarkers(units, { characterNames: ROSTER });
    expect(first).toEqual(second);
    expect(first.dialogueLines).toBe(8);
    expect(first.markerCount).toBe(19);
    // Line indices point back into the supplied units array.
    expect(first.lines[0].unitIndex).toBe(1);
  });

  it("sequence markers need two attributed, different speakers", () => {
    const unattributed = subtextMarkers([
      line(null, "Did you read the letter I left on the kitchen table?"),
      line(null, "The letter?"),
    ]);
    expect(unattributed.lines[1].categories).toEqual([]);
    const sameSpeaker = subtextMarkers([
      line("mara", "Did you read the letter I left on the kitchen table?"),
      line("mara", "The letter?"),
    ]);
    expect(sameSpeaker.lines[1].categories).toEqual([]);
    // Lexicon markers still fire without attribution.
    const prose = subtextMarkers(splitProseExchange(
      "\"Anyway, I'm fine,\" she said. \"Forget it.\""));
    expect(prose.lines[0].categories).toEqual(["deflection", "denial"]);
    expect(prose.lines[1].categories).toEqual(["deflection"]);
  });

  it("honours extra phrases, disabled categories, and thresholds", () => {
    const extra = subtextMarkers(
      [line("mara", "Honestly, the soup is cold.")],
      { extraPhrases: { deflection: ["honestly"] } },
    );
    expect(extra.lines[0].categories).toEqual(["deflection"]);
    const disabled = subtextMarkers(
      [line("mara", "Anyway, forget it.")],
      { disabledCategories: ["deflection"] },
    );
    expect(disabled.lines[0].markerCount).toBe(0);
    // Extras for structural categories are ignored, not matched.
    const structuralExtra = subtextMarkers(
      [line("mara", "The soup is cold.")],
      { extraPhrases: { echo: ["soup"] } },
    );
    expect(structuralExtra.lines[0].markerCount).toBe(0);
    // Raising the echo threshold drops the l6 echo, keeps name-address.
    const strict = subtextMarkers(subtextScene(), {
      characterNames: ROSTER, minEchoWords: 3,
    });
    expect(strict.lines[5].categories)
      .toEqual(["stated-feeling", "name-address"]);
    // "a little bit" is one minimizer marker, not "a little" + "a bit".
    const minimizer = subtextMarkers([line("mara", "Just a little bit.")]);
    expect(minimizer.lines[0].markers.map((m) => m.text))
      .toEqual(["Just", "a little bit"]);
  });

  it("shape markers: leading dash, pause variants, ellipsis forms", () => {
    const report = subtextMarkers([
      line("mara", "—and another thing"),
      line("tomas", "[silence] Say it."),
      line("mara", "(long pause) Fine…"),
      line("tomas", "I was going to—\""),
    ]);
    expect(report.lines[0].markers).toMatchObject([
      { category: "cut-off", detail: "line opens on a dash" },
    ]);
    expect(report.lines[1].categories).toEqual(["pause"]);
    expect(report.lines[2].categories).toEqual(["trailing-off", "pause"]);
    expect(report.lines[3].markers).toMatchObject([
      { category: "cut-off", detail: "line ends on a dash" },
    ]);
  });

  it("name-address needs a roster and does not count self-naming", () => {
    const noRoster = subtextMarkers(subtextScene());
    expect(noRoster.lines[5].categories)
      .toEqual(["stated-feeling", "echo"]);
    const self = subtextMarkers(
      [line("mara", "Mara is tired of this.")],
      { characterNames: ROSTER },
    );
    expect(self.lines[0].categories).toEqual([]);
  });

  it("notes empty and small samples instead of dressing up rates", () => {
    const empty = subtextMarkers([
      unit("a1", "action", null, "Rain fell."),
    ]);
    expect(empty.dialogueLines).toBe(0);
    expect(empty.notes.map((n) => n.code)).toEqual(["subtext-no-dialogue"]);
    const small = subtextMarkers([line("mara", "Anyway.")]);
    expect(small.notes.map((n) => n.code)).toEqual(["subtext-small-sample"]);
    expect(small.bySection).toHaveLength(1);
    expect(small.bySection[0]).toMatchObject({ sectionId: null, lines: 1 });
  });
});

describe("writer-tagged subtext", () => {
  const tag = (
    partial: Partial<SubtextTag> & { id: string; unitId: string },
  ): SubtextTag => sanitizeSubtextTag(
    { kind: "want", note: "", ...partial }) as SubtextTag;

  const taggedUnits = (): ExchangeUnit[] => [
    line("mara", "Anyway, forget it.", "a1"),
    line("tomas", "The train leaves at nine.", "a2"),
    line("mara", "I'm fine.", "a3"),
    unit("b1", "action", "tomas", "He turned the key over."),
    line(null, "Hello there."),
  ];

  it("sanitizes tags and dedupes by id", () => {
    const { tags, dropped } = sanitizeSubtextTags([
      { id: "t1", unitId: "a1", kind: "Lie", note: "  she read it  " },
      { id: "t1", unitId: "a2" },
      { id: "t2" },
      "junk",
    ]);
    expect(dropped).toBe(3);
    expect(tags).toEqual([{
      id: "t1", unitId: "a1", characterId: null, kind: "lie",
      note: "she read it", createdAt: 0, updatedAt: 0,
    }]);
    expect(sanitizeSubtextTags("nope")).toEqual({ tags: [], dropped: 0 });
  });

  it("pure upsert/remove edits keep originals untouched", () => {
    const base = [tag({ id: "t1", unitId: "a1", createdAt: 100 })];
    const added = upsertSubtextTag(
      base, tag({ id: "t2", unitId: "a2" }), 5000);
    expect(added.ok).toBe(true);
    if (added.ok) {
      expect(added.tags.map((t) => t.id)).toEqual(["t1", "t2"]);
      expect(added.tags[1]).toMatchObject({ createdAt: 5000, updatedAt: 5000 });
    }
    const replaced = upsertSubtextTag(
      base, tag({ id: "t1", unitId: "a3", kind: "fear" }), 9000);
    expect(replaced.ok && replaced.tags[0]).toMatchObject({
      unitId: "a3", kind: "fear", createdAt: 100, updatedAt: 9000,
    });
    expect(upsertSubtextTag(base, { ...base[0], id: "" })).toMatchObject({
      ok: false, reason: "invalid-tag",
    });
    expect(removeSubtextTag(base, "nope")).toMatchObject({
      ok: false, reason: "unknown-tag",
    });
    expect(removeSubtextTag(base, "t1")).toEqual({ ok: true, tags: [] });
    expect(base).toHaveLength(1);
  });

  it("coverage cross-tabulates writer tags against surface markers", () => {
    const coverage = subtextTagCoverage([
      tag({ id: "t1", unitId: "a1", kind: "lie" }),
      tag({ id: "t2", unitId: "a2", kind: "withheld" }),
      tag({ id: "t3", unitId: "b1", kind: "want" }),
      tag({ id: "t4", unitId: "gone", kind: "fear" }),
    ], taggedUnits());
    expect(coverage).toMatchObject({
      totalTags: 4, dialogueLines: 4, taggedDialogueLines: 2,
      taggedShare: 0.5, untaggableDialogueLines: 1,
      danglingTagIds: ["t4"], nonDialogueTagIds: ["t3"],
      duplicateUnitIds: [],
      crossTab: {
        taggedWithMarkers: 1,      // a1: tagged, deflection markers
        taggedWithoutMarkers: 1,   // a2: tagged, plain surface
        untaggedWithMarkers: 1,    // a3: denial marker, no tag
        untaggedWithoutMarkers: 1, // unattributed plain line
      },
    });
    expect(coverage.byKind).toEqual([
      { kind: "fear", count: 1 }, { kind: "lie", count: 1 },
      { kind: "want", count: 1 }, { kind: "withheld", count: 1 },
    ]);
    // Tag character falls back to the unit's speaker (t3 -> tomas).
    expect(coverage.byCharacter).toEqual([
      { characterId: "tomas", count: 2 },
      { characterId: "mara", count: 1 },
      { characterId: null, count: 1 },
    ]);
    expect(coverage.notes.map((n) => n.code)).toEqual([
      "subtext-tag-dangling", "subtext-tag-on-beat",
    ]);
  });

  it("flags duplicate unit ids; tags pin to every copy", () => {
    const units = [
      line("mara", "Anyway.", "dup"),
      line("mara", "The train leaves at nine.", "dup"),
    ];
    const coverage = subtextTagCoverage(
      [tag({ id: "t1", unitId: "dup" })], units);
    expect(coverage.duplicateUnitIds).toEqual(["dup"]);
    expect(coverage.taggedDialogueLines).toBe(2);
    expect(coverage.notes.map((n) => n.code))
      .toContain("subtext-duplicate-unit-ids");
  });
});

describe("beat/action balance", () => {
  /** 12 units, 45 words: dialogue 26, action 12, narration 7. */
  const balanceScene = (): ExchangeUnit[] => [
    unit("u0", "action", null, "Rain hammered the awning.", "s1"),
    unit("u1", "dialogue", "mara", "You came back.", "s1"),
    unit("u2", "dialogue", "mara", "I waited an hour.", "s1"),
    unit("u3", "action", "mara", "She folded the letter.", "s1"),
    unit("u4", "dialogue", "mara", "Sit down, please.", "s1"),
    unit("u5", "dialogue", "tomas", "I can't stay long tonight.", "s1"),
    unit("u6", "narration", null,
      "The clock ticked somewhere behind them both.", "s1"),
    unit("u7", "dialogue", "tomas", "The train leaves at nine.", "s2"),
    unit("u8", "dialogue", "mara", "Then go.", "s2"),
    unit("u9", "dialogue", "tomas", "Mara, wait.", "s2"),
    unit("u10", "dialogue", "mara", "Goodbye, Tomas.", "s2"),
    unit("u11", "action", "tomas", "He left the key.", "s2"),
  ];

  it("counts classes, shares, and ratios", () => {
    const balance = beatActionBalance(balanceScene());
    expect(balance).toMatchObject({
      totalUnits: 12, totalWords: 45,
      dialogueLines: 8, dialogueWords: 26,
      actionUnits: 3, actionWords: 12, narrationWords: 7,
      dialogueWordShare: 0.5778, actionWordShare: 0.2667,
      dialoguePerActionWord: 2.1667,
      actionUnitsPerDialogueLine: 0.375,
      dialogueLinesPerActionUnit: 2.6667,
      notes: [],
    });
    expect(balance.byClass.map((r) => [r.class, r.units, r.words])).toEqual([
      ["dialogue", 8, 26], ["action", 3, 12],
      ["narration", 1, 7], ["other", 0, 0],
    ]);
  });

  it("turns break on beats and narration; runs compress by class", () => {
    const balance = beatActionBalance(balanceScene());
    // mara(1-2), mara(4), tomas(5), tomas(7), mara(8), tomas(9), mara(10)
    expect(balance.turnCount).toBe(7);
    expect(balance.averageTurnWords).toBe(3.71);
    expect(balance.longestTurn).toEqual({
      characterId: "mara", lines: 2, words: 7, startIndex: 1,
    });
    expect(balance.runs.map((r) => [r.class, r.unitCount])).toEqual([
      ["action", 1], ["dialogue", 2], ["action", 1], ["dialogue", 2],
      ["narration", 1], ["dialogue", 4], ["action", 1],
    ]);
    expect(balance.longestDialogueRun).toMatchObject({
      startIndex: 7, endIndex: 10, unitCount: 4, wordCount: 11,
    });
    expect(balance.longestNonDialogueRun).toMatchObject({
      class: "narration", wordCount: 7,
    });
    expect(balance.extendedDialogueRuns).toEqual([]);
    const strict = beatActionBalance(balanceScene(), {
      extendedDialogueRunLines: 4,
    });
    expect(strict.extendedDialogueRuns).toHaveLength(1);
    expect(strict.notes.map((n) => n.code))
      .toEqual(["balance-extended-dialogue-run"]);
  });

  it("places beats and measures dialogue between them", () => {
    const balance = beatActionBalance(balanceScene());
    const placement = new Map(
      balance.beatPlacement.map((r) => [r.placement, r]));
    expect(placement.get("opening")).toMatchObject({ units: 1, words: 4 });
    expect(placement.get("within-turn")).toMatchObject({ units: 1, words: 4 });
    expect(placement.get("closing")).toMatchObject({ units: 1, words: 4 });
    expect(placement.get("between-turns")?.units).toBe(0);
    // Segments split by action: [], [u1,u2], [u4,u5,u7..u10], [].
    // Narration (u6) does not reset the between-beats count.
    expect(balance.betweenBeats).toEqual({
      segments: 4, maxDialogueLines: 6, meanDialogueLines: 2,
      maxDialogueWords: 19, meanDialogueWords: 6.5,
    });
  });

  it("per-character and per-section tables", () => {
    const balance = beatActionBalance(balanceScene());
    const mara = balance.byCharacter.find((r) => r.characterId === "mara");
    expect(mara).toMatchObject({
      dialogueLines: 5, dialogueWords: 14, dialogueWordShare: 0.5385,
      turns: 4, actionUnits: 1, actionWords: 4, actionPerLine: 0.2,
    });
    const tomas = balance.byCharacter.find((r) => r.characterId === "tomas");
    expect(tomas).toMatchObject({
      dialogueLines: 3, dialogueWords: 12, turns: 3,
      actionUnits: 1, actionPerLine: 0.3333,
    });
    expect(balance.bySection).toEqual([
      {
        sectionId: "s1", units: 7, words: 30, dialogueUnits: 4,
        dialogueWords: 15, actionUnits: 2, actionWords: 8,
        narrationWords: 7, dialogueWordShare: 0.5,
        dialoguePerActionWord: 1.875,
      },
      {
        sectionId: "s2", units: 5, words: 15, dialogueUnits: 4,
        dialogueWords: 11, actionUnits: 1, actionWords: 4,
        narrationWords: 0, dialogueWordShare: 0.7333,
        dialoguePerActionWord: 2.75,
      },
    ]);
  });

  it("between-turns and beside-other placements", () => {
    const balance = beatActionBalance([
      line("mara", "Stay."),
      unit("b1", "action", null, "The door shut."),
      line("tomas", "I can't."),
      unit("n1", "narration", null, "Rain again."),
      unit("b2", "action", null, "She turned."),
      line("mara", "Then go."),
    ]);
    const placement = new Map(
      balance.beatPlacement.map((r) => [r.placement, r.units]));
    expect(placement.get("between-turns")).toBe(1);
    expect(placement.get("beside-other")).toBe(1);
  });

  it("extended unbroken dialogue is reported, not faulted", () => {
    const units = Array.from({ length: 6 }, (_, i) =>
      line(i % 2 === 0 ? "mara" : "tomas", `Line number ${i} here.`));
    const balance = beatActionBalance(units);
    expect(balance.longestDialogueRun?.unitCount).toBe(6);
    expect(balance.extendedDialogueRuns).toHaveLength(1);
    expect(balance.dialoguePerActionWord).toBeNull();
    expect(balance.notes.map((n) => n.code)).toEqual([
      "balance-no-action-beats", "balance-extended-dialogue-run",
    ]);
    expect(balance.notes.every((n) => n.severity === "info")).toBe(true);
  });

  it("survives no-dialogue and empty input", () => {
    const noDialogue = beatActionBalance([
      unit("a1", "action", null, "Rain fell hard."),
      unit("n1", "narration", null, "The street emptied."),
    ]);
    expect(noDialogue).toMatchObject({
      dialogueLines: 0, turnCount: 0, averageTurnWords: null,
      longestTurn: null, actionUnitsPerDialogueLine: null,
      dialoguePerActionWord: 0,
    });
    expect(noDialogue.beatPlacement.find(
      (r) => r.placement === "standalone")?.units).toBe(1);
    expect(noDialogue.notes.map((n) => n.code))
      .toEqual(["balance-no-dialogue"]);

    const empty = beatActionBalance([]);
    expect(empty).toMatchObject({
      totalUnits: 0, totalWords: 0, dialogueWordShare: 0,
      longestDialogueRun: null, longestNonDialogueRun: null, runs: [],
      byCharacter: [], bySection: [],
    });
    expect(empty.betweenBeats).toEqual({
      segments: 1, maxDialogueLines: 0, meanDialogueLines: 0,
      maxDialogueWords: 0, meanDialogueWords: 0,
    });
  });
});

describe("buildDialogueDepthReport", () => {
  it("aggregates balance, markers, and tag coverage with a headline", () => {
    const units = [
      unit("b0", "action", null, "Rain hammered the awning."),
      ...subtextScene(),
    ];
    const report = buildDialogueDepthReport({
      units,
      tags: [sanitizeSubtextTag({
        id: "t1", unitId: "l3", kind: "lie", note: "she read it twice",
      }) as SubtextTag],
      options: { characterNames: ROSTER },
    });
    expect(report.headline).toMatchObject({
      totalUnits: 9, dialogueLines: 8, dialogueWords: 49,
      actionUnits: 1, longestDialogueRunLines: 8,
      extendedDialogueRuns: 1, markerCount: 19,
      linesWithAnyMarker: 7, statedFeelingLines: 2,
      indirectOnlyLines: 5, taggedDialogueLines: 1,
    });
    expect(report.tagCoverage?.crossTab.taggedWithMarkers).toBe(1);
    expect(report.notes.map((n) => n.code))
      .toContain("balance-extended-dialogue-run");
  });

  it("tags are optional; headline says so with null", () => {
    const report = buildDialogueDepthReport({ units: subtextScene() });
    expect(report.tagCoverage).toBeNull();
    expect(report.headline.taggedDialogueLines).toBeNull();
    expect(report.headline.actionUnits).toBe(0);
    expect(report.headline.dialoguePerActionWord).toBeNull();
  });
});
