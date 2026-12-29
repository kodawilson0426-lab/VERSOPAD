// Tests for src/screenplay/montageDepth.ts (wave 25 / lane 5):
// declared compressed sequences (montage / series of shots /
// intercut / split screen) opened and closed by markers or
// qualified headings, the shot beats inside them, content tags,
// mentions apart from sequences, placement and coverage.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_MONTAGE_CONTENT_TAGS,
  SCREENPLAY_MONTAGE_KINDS,
  SCREENPLAY_MONTAGE_KIND_DEFS,
  SCREENPLAY_MONTAGE_TAG_DEFS,
  SCREENPLAY_MONTAGE_TAG_PHRASES,
  buildScreenplayMontageDepthReport,
  classifyScreenplayMontageMarkerText,
  classifyScreenplayMontageMentionText,
  classifyScreenplayMontageTagText,
  extractScreenplayMontageShots,
  extractScreenplayMontages,
  renderScreenplayMontageDepthReport,
  screenplayMontageExcerpt,
} from "../src/screenplay/montageDepth";

// Hand-counted fixture: 30 elements, 6 scenes, 3 sequences
// (montage / series of shots / intercut), 8 shots, 5 markers,
// 2 mentions. Sequence spans cover 9 + 4 + 6 = 19 elements.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Light" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "transition", text: "FADE IN:" }, // 1
    { type: "scene_heading", text: "INT. GYM - DAY" }, // 2 scene 1
    { type: "action", text: "Mara stares at the bar." }, // 3
    { type: "action", text: "MONTAGE - MARA TRAINS" }, // 4 opens seq 1
    { type: "action", text: "A) Mara lifts the bar." }, // 5 shot, 4 words
    { type: "action", text: "B) Mara runs laps at dawn." }, // 6 shot, 5
    { type: "character", text: "MARA", extension: "(V.O.)" }, // 7
    { type: "dialogue", text: "Again. Again." }, // 8 attaches to shot B
    { type: "action", text: "C) Calendar pages flip as weeks pass." }, // 9 shot, 6
    { type: "transition", text: "DISSOLVE TO:" }, // 10 internal
    { type: "action", text: "D) Mara lifts the heavier bar." }, // 11 shot, 5
    { type: "action", text: "END MONTAGE" }, // 12 closes seq 1
    { type: "scene_heading", text: "EXT. TRACK - DAWN" }, // 13 scene 2
    { type: "action", text: "Wren waves. A montage of old photos plays on the screen." }, // 14 mention
    { type: "character", text: "WREN" }, // 15
    { type: "dialogue", text: "That montage again?" }, // 16 mention
    { type: "scene_heading", text: "INT. VARIOUS - DAY - SERIES OF SHOTS" }, // 17 scene 3, seq 2
    { type: "action", text: "-- A bus crosses the desert." }, // 18 shot, 5
    { type: "action", text: "-- A ferry crosses the harbor at sunrise." }, // 19 shot, 7
    { type: "lyrics", text: "Rolling home again" }, // 20 attaches to shot 19
    { type: "scene_heading", text: "EXT. HARBOR - NIGHT" }, // 21 scene 4, closes seq 2
    { type: "action", text: "Priya steers through black water." }, // 22
    { type: "centered", text: "INTERCUT WITH: LIGHTHOUSE" }, // 23 opens seq 3
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT" }, // 24 scene 5, slugline shot
    { type: "action", text: "Jon climbs the stairs." }, // 25 slugline action, 4
    { type: "scene_heading", text: "EXT. HARBOR - NIGHT" }, // 26 scene 6, slugline shot
    { type: "action", text: "Priya waves the lantern." }, // 27 slugline action, 4
    { type: "action", text: "END INTERCUT" }, // 28 closes seq 3
    { type: "transition", text: "FADE OUT." }, // 29
  ],
};

function report() {
  return buildScreenplayMontageDepthReport(SCRIPT);
}

describe("summary and sequences", () => {
  it("counts sequences, shots, coverage, and spacing", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 30,
      scenes: 6,
      sequences: 3,
      topLevelSequences: 3,
      nestedSequences: 0,
      shots: 8,
      markers: 5,
      mentions: 2,
      orphanEndMarkers: 0,
      distinctKinds: 3,
      headingStarts: 1,
      explicitStarts: 2,
      explicitEnds: 2,
      unclosedExplicit: 0,
      silentSequences: 1,
      dialogueSequences: 1,
      lyricsSequences: 1,
      voiceOverSequences: 1,
      multiSceneSequences: 1,
      multiLocationSequences: 1,
      timePassageSequences: 1,
      coveredElements: 19,
      coverageShare: 0.6333,
      sequencesPerScene: 0.5,
      sequencesPer100Elements: 10,
      shotsPerSequenceMean: 2.6667,
      shotsPerSequenceMedian: 2,
      shotsPerSequenceMin: 2,
      shotsPerSequenceMax: 4,
      // Shot action words: 4, 5, 6, 5, 5, 7, 4, 4.
      meanShotActionWords: 5,
      medianShotActionWords: 5,
      longestShotActionWords: 7,
      firstSequence: "MONTAGE - MARA TRAINS",
      firstSequenceKind: "montage",
      firstSequenceElement: 4,
      lastSequence: "INTERCUT WITH: LIGHTHOUSE",
      lastSequenceKind: "intercut",
      lastSequenceElement: 23,
      // Gaps between spans: 4 elements, then 2.
      meanGapElements: 3,
      longestGapElements: 4,
    });
    expect(result.summary.pageCount).toBeGreaterThan(0);
    expect(result.summary.sequencesPerEstimatedPage).not.toBeNull();
  });

  it("reads each sequence span, closure, and contents", () => {
    const sequences = report().sequences;
    expect(sequences.map((s) => [s.id, s.kind, s.startForm, s.closure]))
      .toEqual([
        [1, "montage", "action-label", "explicit-end"],
        [2, "series-of-shots", "heading-qualifier", "next-scene"],
        [3, "intercut", "centered-label", "explicit-end"],
      ]);
    expect(sequences[0]).toMatchObject({
      label: "MONTAGE - MARA TRAINS",
      subject: "MARA TRAINS",
      startElementIndex: 4,
      endElementIndex: 12,
      explicitStart: true,
      explicitEnd: true,
      endKind: "montage",
      endKindMismatch: false,
      depth: 1,
      parentSequenceId: null,
      startSceneIndex: 1,
      endSceneIndex: 1,
      sceneIndexes: [1],
      headings: ["INT. GYM - DAY"],
      multiScene: false,
      spanElements: 9,
      shots: 4,
      actionWords: 20,
      spokenWords: 2,
      dialogueLines: 1,
      lyricsLines: 0,
      speakers: ["MARA"],
      voiceOverSpeakers: ["MARA"],
      hasDialogue: true,
      isSilent: false,
      locations: [],
      internalTransitions: ["DISSOLVE TO:"],
      shotLabelKinds: ["letter"],
      meanShotActionWords: 5,
      longestShotActionWords: 6,
      shareOfElements: 0.3,
      third: 1,
    });
    expect(sequences[0].tags).toEqual([
      "time-passage", "training-practice",
    ]);
    expect(sequences[0].tagEvidence).toEqual([
      { tag: "time-passage", phrases: ["calendar pages", "weeks pass"] },
      { tag: "training-practice", phrases: ["trains", "runs laps"] },
    ]);
    expect(sequences[1]).toMatchObject({
      subject: null,
      startElementIndex: 17,
      endElementIndex: 20,
      explicitStart: false,
      explicitEnd: false,
      sceneIndexes: [3],
      locations: ["VARIOUS"],
      timesOfDay: ["DAY"],
      dayNightPattern: ["DAY"],
      interiorExteriorPattern: ["INT"],
      shots: 2,
      actionWords: 12,
      spokenWords: 3,
      lyricsLines: 1,
      hasLyrics: true,
      isSilent: false,
      shotLabelKinds: ["dash"],
      third: 2,
    });
    expect(sequences[1].tags).toEqual(["travel-journey"]);
    expect(sequences[2]).toMatchObject({
      subject: "LIGHTHOUSE",
      startElementIndex: 23,
      endElementIndex: 28,
      startSceneIndex: 4,
      endSceneIndex: 6,
      sceneIndexes: [4, 5, 6],
      multiScene: true,
      shots: 2,
      actionWords: 8,
      isSilent: true,
      locations: ["LIGHTHOUSE", "HARBOR"],
      locationChanges: 1,
      timesOfDay: ["NIGHT"],
      timeChanges: 0,
      dayNightPattern: ["NIGHT", "NIGHT"],
      interiorExteriorPattern: ["INT", "EXT"],
      shotLabelKinds: ["slugline"],
      third: 3,
    });
    for (const sequence of sequences) {
      expect(sequence.pageEstimateStart).not.toBeNull();
      expect(sequence.estimatedPagesSpan).not.toBeNull();
    }
    expect(extractScreenplayMontages(SCRIPT)).toEqual(sequences);
  });

  it("reads shot beats with labels, speakers, and sluglines", () => {
    const shots = report().shots;
    expect(shots.map((s) => [
      s.position, s.sequenceId, s.indexInSequence,
      s.startElementIndex, s.label, s.labelKind, s.actionWords,
    ])).toEqual([
      [1, 1, 1, 5, "A", "letter", 4],
      [2, 1, 2, 6, "B", "letter", 5],
      [3, 1, 3, 9, "C", "letter", 6],
      [4, 1, 4, 11, "D", "letter", 5],
      [5, 2, 1, 18, "--", "dash", 5],
      [6, 2, 2, 19, "--", "dash", 7],
      [7, 3, 1, 24, "INT. LIGHTHOUSE - NIGHT", "slugline", 4],
      [8, 3, 2, 26, "EXT. HARBOR - NIGHT", "slugline", 4],
    ]);
    expect(shots[1]).toMatchObject({
      excerpt: "Mara runs laps at dawn.",
      spokenWords: 2,
      dialogueLines: 1,
      speakers: ["MARA"],
      hasDialogue: true,
      hasVoiceOver: true,
      elementIndexes: [6, 8],
      tags: ["training-practice"],
    });
    expect(shots[2].tags).toEqual(["time-passage"]);
    expect(shots[5]).toMatchObject({
      lyricsLines: 1, hasLyrics: true, spokenWords: 3,
      elementIndexes: [19, 20], tags: ["travel-journey"],
    });
    expect(shots[6]).toMatchObject({
      heading: "INT. LIGHTHOUSE - NIGHT",
      location: "LIGHTHOUSE",
      timeOfDay: "NIGHT",
      dayNight: "NIGHT",
      interiorExterior: "INT",
      excerpt: "Jon climbs the stairs.",
      elementIndexes: [24, 25],
    });
    expect(extractScreenplayMontageShots(SCRIPT)).toEqual(shots);
  });

  it("rows kinds, tags, closures, forms, and shot labels", () => {
    const result = report();
    expect(result.kindRows).toHaveLength(SCREENPLAY_MONTAGE_KINDS.length);
    const kinds = new Map(result.kindRows.map((row) => [row.kind, row]));
    expect(kinds.get("montage")).toMatchObject({
      sequences: 1, shareOfSequences: 0.3333, shots: 4,
      markers: 2, mentions: 2, explicitEnds: 1, silentSequences: 0,
      firstElementIndex: 4, lastElementIndex: 12,
    });
    expect(kinds.get("series-of-shots")).toMatchObject({
      sequences: 1, shots: 2, markers: 1, mentions: 0,
      explicitEnds: 0,
    });
    expect(kinds.get("intercut")).toMatchObject({
      sequences: 1, shots: 2, markers: 2, silentSequences: 1,
    });
    expect(kinds.get("split-screen")).toMatchObject({
      sequences: 0, firstElementIndex: null, lastElementIndex: null,
    });

    const tags = new Map(result.tagRows.map((row) => [row.tag, row]));
    expect(tags.get("time-passage")).toMatchObject({
      sequences: 1, shots: 1,
      phrases: ["calendar pages", "weeks pass"],
    });
    expect(tags.get("training-practice")).toMatchObject({
      sequences: 1, shots: 1, phrases: ["trains", "runs laps"],
    });
    expect(tags.get("travel-journey")).toMatchObject({
      sequences: 1, shots: 2, phrases: ["bus", "ferry"],
    });
    expect(tags.get("memory")).toMatchObject({ sequences: 0, shots: 0 });

    const closures = new Map(
      result.closureRows.map((row) => [row.value, row.count]));
    expect(closures.get("explicit-end")).toBe(2);
    expect(closures.get("next-scene")).toBe(1);
    expect(closures.get("section")).toBe(0);
    const forms = new Map(
      result.startFormRows.map((row) => [row.value, row.count]));
    expect(forms.get("action-label")).toBe(1);
    expect(forms.get("heading-qualifier")).toBe(1);
    expect(forms.get("centered-label")).toBe(1);
    const labels = new Map(
      result.shotLabelRows.map((row) => [row.value, row.count]));
    expect(labels.get("letter")).toBe(4);
    expect(labels.get("dash")).toBe(2);
    expect(labels.get("slugline")).toBe(2);
  });

  it("places markers, mentions, gaps, and thirds", () => {
    const result = report();
    expect(result.markers.map((m) => [
      m.elementIndex, m.kind, m.role, m.sequenceId,
    ])).toEqual([
      [4, "montage", "start", 1],
      [12, "montage", "end", 1],
      [17, "series-of-shots", "heading-qualifier", 2],
      [23, "intercut", "start", 3],
      [28, "intercut", "end", 3],
    ]);
    expect(result.mentions).toHaveLength(2);
    expect(result.mentions[0]).toMatchObject({
      kind: "montage", evidence: "montage", elementIndex: 14,
      elementType: "action", sceneIndex: 2, sequenceId: null,
    });
    expect(result.mentions[1]).toMatchObject({
      kind: "montage", elementIndex: 16, elementType: "dialogue",
    });
    for (const mention of result.mentions) {
      const source = SCRIPT.elements[mention.elementIndex].text;
      expect(source.slice(mention.start, mention.end))
        .toBe(mention.evidence);
    }
    expect(result.gaps.map((gap) => [
      gap.fromSequenceId, gap.toSequenceId,
      gap.elementsBetween, gap.scenesBetween,
    ])).toEqual([
      [1, 2, 4, 1],
      [2, 3, 2, 1],
    ]);
    expect(result.thirds).toEqual([
      { third: 1, sequencesStarting: 1, shotsStarting: 3,
        markers: 1, mentions: 0, scenesStarting: 1 },
      { third: 2, sequencesStarting: 1, shotsStarting: 3,
        markers: 2, mentions: 2, scenesStarting: 2 },
      { third: 3, sequencesStarting: 1, shotsStarting: 2,
        markers: 2, mentions: 0, scenesStarting: 3 },
    ]);
    const unscanned = buildScreenplayMontageDepthReport(SCRIPT, {
      includeMentions: false,
    });
    expect(unscanned.mentions).toEqual([]);
    expect(unscanned.summary.mentions).toBe(0);
    expect(unscanned.method.join(" ")).toContain("were not scanned");
  });

  it("observes factual shapes only", () => {
    const observations = report().observations;
    expect(observations.map((o) => o.code)).toEqual([
      "all-explicit-sequences-closed",
      "silent-sequences",
      "dialogue-sequences",
      "voice-over-sequences",
      "lyrics-sequences",
      "multi-scene-sequences",
      "multi-location-sequences",
      "time-passage-language",
      "opening-third-sequence",
      "closing-third-sequence",
      "mentions",
    ]);
    expect(observations[2].names).toEqual(["MARA"]);
    expect(observations[7].names)
      .toEqual(["calendar pages", "weeks pass"]);
  });
});

describe("classifyScreenplayMontageMarkerText", () => {
  it("reads openings, closings, labels, and subjects", () => {
    const cases: Array<
      [string, string | null, string, string | null]> = [
      ["MONTAGE", "montage", "label", null],
      ["MONTAGE SEQUENCE", "montage", "label", null],
      ["MONTAGE - MARA TRAINS", "montage", "label", "MARA TRAINS"],
      ["Montage: the winter", "montage", "label", "the winter"],
      ["BEGIN MONTAGE:", "montage", "start", null],
      ["BEGIN MONTAGE: the winter passes", "montage", "start",
        "the winter passes"],
      ["START OF THE MONTAGE", "montage", "start", null],
      ["MONTAGE BEGINS", "montage", "start", null],
      ["END MONTAGE", "montage", "end", null],
      ["END OF THE MONTAGE", "montage", "end", null],
      ["MONTAGE ENDS", "montage", "end", null],
      ["BACK TO SCENE", null, "end", null],
      ["SERIES OF SHOTS - THE HARBOR", "series-of-shots", "label",
        "THE HARBOR"],
      ["BEGIN SERIES OF SHOTS:", "series-of-shots", "start", null],
      ["END SERIES OF SHOTS", "series-of-shots", "end", null],
      ["INTERCUT WITH: HARBOR", "intercut", "label", "HARBOR"],
      ["INTERCUT BETWEEN: GYM AND TRACK", "intercut", "label",
        "GYM AND TRACK"],
      ["END INTERCUT", "intercut", "end", null],
      ["SPLIT-SCREEN: MARA / JON", "split-screen", "label",
        "MARA / JON"],
      ["CUT TO: MONTAGE", "montage", "label", null],
      ["DISSOLVE TO: SERIES OF SHOTS", "series-of-shots", "label", null],
    ];
    for (const [text, kind, role, subject] of cases) {
      const classified = classifyScreenplayMontageMarkerText(text);
      expect(classified.kind, text).toBe(kind);
      expect(classified.role, text).toBe(role);
      expect(classified.subject, text).toBe(subject);
    }
    expect(classifyScreenplayMontageMarkerText("BACK TO SCENE"))
      .toMatchObject({ genericEnd: true });
  });

  it("reads heading qualifiers and sentence mentions apart", () => {
    expect(classifyScreenplayMontageMarkerText(
      "INT. GYM - DAY - MONTAGE")).toMatchObject({
      kind: "montage", role: "label", headingQualifier: true,
      subject: null,
    });
    expect(classifyScreenplayMontageMarkerText(
      "MONTAGE - INT. GYM - DAY")).toMatchObject({
      kind: "montage", role: "label", headingQualifier: true,
    });
    expect(classifyScreenplayMontageMarkerText(
      "INT. VARIOUS - DAY - SERIES OF SHOTS")).toMatchObject({
      kind: "series-of-shots", headingQualifier: true,
    });
    expect(classifyScreenplayMontageMarkerText(
      "A montage of old photos plays.")).toMatchObject({
      kind: "montage", role: "mention",
    });
    expect(classifyScreenplayMontageMarkerText(
      "The montage ends as the music stops.")).toMatchObject({
      kind: "montage", role: "mention",
    });
    expect(classifyScreenplayMontageMarkerText(
      "Montage of her childhood plays over the credits."))
      .toMatchObject({ kind: "montage", role: "mention" });
    expect(classifyScreenplayMontageMarkerText(
      "Rain on the harbor.")).toMatchObject({
      kind: null, role: "none",
    });
    expect(classifyScreenplayMontageMarkerText("")).toMatchObject({
      kind: null, role: "none", words: 0,
    });
  });

  it("reads casing and punctuation; notes do not classify", () => {
    expect(classifyScreenplayMontageMarkerText("Montage:"))
      .toMatchObject({ casing: "capitalised", punctuation: "colon" });
    expect(classifyScreenplayMontageMarkerText("begin montage"))
      .toMatchObject({
        casing: "lowercase", punctuation: "none", role: "start",
      });
    expect(classifyScreenplayMontageMarkerText("END MONTAGE."))
      .toMatchObject({ casing: "uppercase", punctuation: "period" });
    expect(classifyScreenplayMontageMarkerText(
      "**MONTAGE** [[check]]")).toMatchObject({
      kind: "montage", role: "label", canonical: "MONTAGE",
    });
    expect(screenplayMontageExcerpt("  MONTAGE -\n MARA   TRAINS "))
      .toBe("MONTAGE - MARA TRAINS");
  });

  it("classifies every taxonomy example as its kind", () => {
    for (const def of SCREENPLAY_MONTAGE_KIND_DEFS) {
      expect(def.examples.length).toBeGreaterThan(1);
      for (const example of def.examples) {
        expect(
          classifyScreenplayMontageMarkerText(example).kind, example)
          .toBe(def.kind);
      }
    }
  });
});

describe("mention and tag text classification", () => {
  it("matches mention phrases with spans, longest winning", () => {
    const text = "A montage sequence, then a split screen.";
    const matches = classifyScreenplayMontageMentionText(text);
    expect(matches.map((match) => match.kind))
      .toEqual(["montage", "split-screen"]);
    expect(matches[0].evidence).toBe("montage sequence");
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
    expect(classifyScreenplayMontageMentionText(
      "She mounts the stairs.")).toEqual([]);
  });

  it("matches content tags with evidence spans", () => {
    const text = "Weeks pass as she trains and the song plays.";
    const matches = classifyScreenplayMontageTagText(text);
    expect(matches.map((match) => match.tag)).toEqual([
      "time-passage", "training-practice", "performance-music",
    ]);
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
    // Notes and emphasis are masked without moving spans.
    const masked = "She [[check]] **trains** at dawn.";
    const maskedMatches = classifyScreenplayMontageTagText(masked);
    expect(maskedMatches).toHaveLength(1);
    expect(masked.slice(maskedMatches[0].start, maskedMatches[0].end))
      .toBe(maskedMatches[0].evidence);
  });

  it("every exported tag phrase matches its tag", () => {
    for (const entry of SCREENPLAY_MONTAGE_TAG_PHRASES) {
      for (const phrase of entry.phrases) {
        const matches = classifyScreenplayMontageTagText(
          `Then ${phrase} here.`);
        expect(matches.map((m) => m.tag), phrase).toContain(entry.tag);
      }
    }
  });
});

describe("sequence extraction edge cases", () => {
  it("nests sequences, orphans ends, and closes at sections", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" }, // 0
        { type: "action", text: "END MONTAGE" }, // 1 orphan
        { type: "action", text: "BEGIN MONTAGE:" }, // 2 seq 1
        { type: "action", text: "Mara packs a bag." }, // 3
        { type: "action", text: "BEGIN INTERCUT:" }, // 4 nested seq 2
        { type: "action", text: "Jon waits." }, // 5
        { type: "action", text: "END INTERCUT" }, // 6
        { type: "action", text: "Mara zips the bag." }, // 7
        { type: "section", text: "Act Two", depth: 1 }, // 8 closes seq 1
        { type: "scene_heading", text: "EXT. STREET - DAY" }, // 9
        { type: "action", text: "Jon crosses." }, // 10
      ],
    });
    expect(result.summary).toMatchObject({
      sequences: 2, topLevelSequences: 1, nestedSequences: 1,
      shots: 3, orphanEndMarkers: 1, unclosedExplicit: 1,
      coveredElements: 6,
    });
    expect(result.sequences[0]).toMatchObject({
      id: 1, kind: "montage", closure: "section",
      startElementIndex: 2, endElementIndex: 7,
      childSequenceIds: [2], shots: 2,
    });
    expect(result.sequences[0].tags).toEqual(["preparation-building"]);
    expect(result.sequences[1]).toMatchObject({
      id: 2, kind: "intercut", closure: "explicit-end",
      parentSequenceId: 1, depth: 2, shots: 1,
    });
    expect(result.markers.map((m) => m.role)).toEqual([
      "orphan-end", "start", "nested-start", "end",
    ]);
    const codes = result.observations.map((o) => o.code);
    expect(codes).toContain("orphan-end-markers");
    expect(codes).toContain("unclosed-explicit-sequences");
    expect(codes).toContain("nested-sequences");
  });

  it("closes an in-scene montage at the next heading", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "MONTAGE:" },
        { type: "action", text: "Mara lifts." },
        { type: "action", text: "Mara runs." },
        { type: "scene_heading", text: "EXT. TRACK - DAY" },
        { type: "action", text: "Jon waves." },
      ],
    });
    expect(result.sequences).toHaveLength(1);
    expect(result.sequences[0]).toMatchObject({
      closure: "next-scene", explicitEnd: false, shots: 2,
      endElementIndex: 3, sceneIndexes: [1],
    });
    expect(result.summary.unclosedExplicit).toBe(1);
    expect(result.shots.map((s) => s.excerpt))
      .toEqual(["Mara lifts.", "Mara runs."]);
  });

  it("a heading sequence can close explicitly inside its scene", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. GYM - DAY - MONTAGE" },
        { type: "action", text: "A) Mara lifts." },
        { type: "action", text: "END MONTAGE" },
        { type: "action", text: "Mara rests." },
        { type: "scene_heading", text: "EXT. TRACK - DAY" },
      ],
    });
    expect(result.sequences[0]).toMatchObject({
      startForm: "heading-qualifier", closure: "explicit-end",
      explicitStart: false, explicitEnd: true, shots: 1,
      endElementIndex: 2, locations: ["GYM"],
    });
    expect(result.shots).toHaveLength(1);
  });

  it("merges a start marker into a following qualified heading", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "scene_heading", text: "INT. GYM - DAY - MONTAGE" },
        { type: "action", text: "A) Mara lifts." },
        { type: "scene_heading", text: "EXT. TRACK - DAY" },
      ],
    });
    expect(result.sequences).toHaveLength(1);
    expect(result.sequences[0]).toMatchObject({
      startForm: "action-label", additionalStartMarkers: 1,
      closure: "next-scene", locations: ["GYM"], shots: 1,
    });
    expect(result.markers.map((m) => [m.role, m.sequenceId]))
      .toEqual([["start", 1], ["heading-qualifier", 1]]);
  });

  it("a long label subject carries the first beat", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action",
          text: "Montage: Mara lifts the bar again and again." },
        { type: "action", text: "END MONTAGE" },
      ],
    });
    expect(result.shots).toHaveLength(1);
    expect(result.shots[0]).toMatchObject({
      labelKind: "label-subject", actionWords: 7,
      excerpt: "Mara lifts the bar again and again",
    });
  });

  it("reads dialogue-led beats and cue extensions in text", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - NIGHT" },
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "character", text: "MARA (V.O.)" },
        { type: "dialogue", text: "She remembers the harbor." },
        { type: "action", text: "END MONTAGE" },
      ],
    });
    expect(result.shots).toHaveLength(1);
    expect(result.shots[0]).toMatchObject({
      labelKind: "dialogue-led", speakers: ["MARA"],
      hasVoiceOver: true, spokenWords: 4, tags: ["memory"],
    });
    expect(result.sequences[0].voiceOverSpeakers).toEqual(["MARA"]);
  });

  it("tracks slugline location and time changes; end kind may differ", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "centered", text: "SPLIT SCREEN: MARA / JON" },
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "Mara lifts." },
        { type: "scene_heading", text: "EXT. TRACK - NIGHT" },
        { type: "action", text: "Jon runs." },
        { type: "scene_heading", text: "INT. GYM - NIGHT" },
        { type: "action", text: "Mara rests." },
        { type: "action", text: "END OF MONTAGE" },
      ],
    });
    expect(result.sequences[0]).toMatchObject({
      kind: "split-screen", subject: "MARA / JON",
      closure: "explicit-end", endKind: "montage",
      endKindMismatch: true, multiScene: true, shots: 3,
      locations: ["GYM", "TRACK"], locationChanges: 2,
      timesOfDay: ["DAY", "NIGHT"], timeChanges: 1,
      dayNightPattern: ["DAY", "NIGHT", "NIGHT"],
      interiorExteriorPattern: ["INT", "EXT", "INT"],
    });
  });

  it("section and synopsis labels open nothing; BACK TO SCENE closes", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "section", text: "Montage", depth: 1 },
        { type: "synopsis", text: "Montage: training" },
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "action", text: "Mara lifts." },
        { type: "action", text: "BACK TO SCENE" },
        { type: "action", text: "Mara rests." },
      ],
    });
    expect(result.sequences).toHaveLength(1);
    expect(result.sequences[0]).toMatchObject({
      closure: "explicit-end", endKind: null,
      endKindMismatch: false, shots: 1,
    });
    expect(result.markers.map((m) => m.role)).toEqual([
      "section-label", "synopsis-label", "start", "end",
    ]);
    expect(result.markers[3]).toMatchObject({
      kind: null, genericEnd: true, sequenceId: 1,
    });
  });

  it("a slugline-running sequence with no end marker runs to the script end", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "Mara lifts." },
        { type: "scene_heading", text: "EXT. TRACK - DAY" },
        { type: "action", text: "Jon runs." },
      ],
    });
    expect(result.sequences[0]).toMatchObject({
      closure: "script-end", multiScene: true, shots: 2,
      endElementIndex: 4,
    });
    expect(result.summary.unclosedExplicit).toBe(1);
  });

  it("splits numbered and shot-label lines inside one action element", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "action",
          text: "1. Mara lifts.\n2. Mara runs laps.\nSHOT 3: The bar bends." },
        { type: "action",
          text: "A) Mara lifts\nthe heavy bar.\nB) Mara runs." },
        { type: "action", text: "END MONTAGE" },
      ],
    });
    expect(result.shots.map((s) => [s.label, s.labelKind, s.actionWords]))
      .toEqual([
        ["1", "number", 2],
        ["2", "number", 3],
        ["SHOT 3", "shot-label", 3],
        ["A", "letter", 5],
        ["B", "letter", 2],
      ]);
    expect(result.shots[3].excerpt).toBe("Mara lifts the heavy bar.");
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "Title: Harbor Light",
      "",
      "FADE IN:",
      "",
      "INT. GYM - DAY",
      "",
      "Montage: Mara trains through the winter.",
      "",
      "A) Mara lifts the bar.",
      "",
      "B) Mara runs laps at dawn.",
      "",
      "!END MONTAGE",
      "",
      "EXT. TRACK - DAWN",
      "",
      "Jon waves.",
      "",
    ].join("\n"));
    const result = buildScreenplayMontageDepthReport(script);
    expect(result.summary).toMatchObject({
      scenes: 2, sequences: 1, shots: 2, explicitEnds: 1,
    });
    expect(result.sequences[0]).toMatchObject({
      kind: "montage", closure: "explicit-end",
      subject: "Mara trains through the winter",
    });
    expect(result.sequences[0].tags).toContain("training-practice");
    expect(result.markers.map((m) => [m.role, m.forced]))
      .toEqual([["start", false], ["end", true]]);
  });
});

describe("empty and degenerate scripts", () => {
  it("reports zeroes without dividing by them", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, sequences: 0, shots: 0,
      coveredElements: 0, coverageShare: 0,
      sequencesPerScene: null, sequencesPer100Elements: null,
      shotsPerSequenceMean: null, meanShotActionWords: null,
      firstSequence: null, meanGapElements: null,
    });
    expect(result.sequences).toEqual([]);
    expect(result.observations.map((o) => o.code))
      .toEqual(["empty-script"]);
    const sheet = renderScreenplayMontageDepthReport(result);
    expect(sheet).toContain("Elements: 0");
    expect(sheet).toContain("No declared sequences in the script.");
    expect(sheet).toContain("No shot beats in the script.");
  });

  it("reads a script with mentions but no declared sequence", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Rain on the harbor." },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Like a montage, all of it." },
      ],
    });
    expect(result.summary).toMatchObject({
      sequences: 0, shots: 0, mentions: 1,
    });
    expect(result.observations.map((o) => o.code))
      .toEqual(["no-sequences", "mentions"]);
  });

  it("reads sequences with no scene headings", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "action", text: "Mara lifts." },
        { type: "action", text: "END MONTAGE" },
      ],
    });
    expect(result.summary).toMatchObject({
      scenes: 0, sequences: 1, shots: 1,
      sequencesPerScene: null, coveredElements: 3,
      coverageShare: 1,
    });
    expect(result.sequences[0].sceneIndexes).toEqual([]);
    expect(result.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("reads a declared sequence with no shot beats", () => {
    const result = buildScreenplayMontageDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. GYM - DAY" },
        { type: "action", text: "BEGIN MONTAGE:" },
        { type: "action", text: "END MONTAGE" },
      ],
    });
    expect(result.sequences[0]).toMatchObject({
      shots: 0, meanShotActionWords: null,
      longestShotActionWords: null,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("shotless-sequences");
  });

  it("is deterministic and does not mutate the script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    const first = buildScreenplayMontageDepthReport(SCRIPT);
    const second = buildScreenplayMontageDepthReport(SCRIPT);
    expect(first).toEqual(second);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });
});

describe("taxonomy and rendering", () => {
  it("exports a reproducible taxonomy", () => {
    expect(SCREENPLAY_MONTAGE_KINDS).toHaveLength(4);
    expect(SCREENPLAY_MONTAGE_KIND_DEFS.map((d) => d.kind))
      .toEqual([...SCREENPLAY_MONTAGE_KINDS]);
    expect(SCREENPLAY_MONTAGE_CONTENT_TAGS).toHaveLength(9);
    expect(SCREENPLAY_MONTAGE_TAG_DEFS.map((d) => d.tag))
      .toEqual([...SCREENPLAY_MONTAGE_CONTENT_TAGS]);
    expect(SCREENPLAY_MONTAGE_TAG_PHRASES.map((d) => d.tag))
      .toEqual([...SCREENPLAY_MONTAGE_CONTENT_TAGS]);
    const seen = new Set<string>();
    for (const entry of SCREENPLAY_MONTAGE_TAG_PHRASES) {
      for (const phrase of entry.phrases) {
        expect(seen.has(phrase)).toBe(false);
        seen.add(phrase);
      }
    }
  });

  it("renders a Markdown sheet with no advice", () => {
    const sheet = renderScreenplayMontageDepthReport(report());
    expect(sheet).toContain(
      "# Montage depth — compressed sequences and their shots");
    expect(sheet).toContain(
      "Elements: 30 · Scenes: 6 · Sequences: 3 · Shots: 8");
    expect(sheet).toContain("Coverage: 19 of 30 elements (63%)");
    expect(sheet).toContain("| Montage | 1 | 33% | 4 | 2 | 2 | 1 | 0 |");
    expect(sheet).toContain(
      "| 1 | 4 | MONTAGE - MARA TRAINS | montage | explicit-end | 4 |");
    expect(sheet).toContain(
      "| 2 | 1 | 6 | B | Mara runs laps at dawn. | 5 | 2 | " +
        "training-practice |");
    expect(sheet).toContain("## Content tags");
    expect(sheet).toContain("| Time passage | 1 | 1 | calendar pages, weeks pass |");
    expect(sheet).toContain("## Markers");
    expect(sheet).toContain("## Montage language mentioned");
    expect(sheet).toContain("## Placement by third");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderScreenplayMontageDepthReport(result, {
      maxSequences: 1,
      maxShots: 2,
      maxMarkers: 1,
      maxMentions: 1,
    });
    expect(capped).toContain("…and 2 more sequence(s).");
    expect(capped).toContain("…and 6 more shot(s).");
    expect(capped).toContain("…and 4 more marker(s).");
    expect(capped).toContain("…and 1 more mention(s).");
    const bare = renderScreenplayMontageDepthReport(result, {
      includeSequences: false,
      includeShots: false,
      includeMarkers: false,
      includeMentions: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Sequences");
    expect(bare).not.toContain("## Shots");
    expect(bare).not.toContain("## Markers");
    expect(bare).not.toContain("## Montage language mentioned");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Kinds");
  });
});
