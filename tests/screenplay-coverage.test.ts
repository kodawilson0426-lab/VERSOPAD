// Tests for src/screenplay/coverage.ts (wave 13 / lane 4): descriptive
// coverage report — header, scene breakdown, character roster,
// structure, observations, and Markdown rendering. No verdict, grade,
// or recommendation anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  buildCoverageReport,
  renderCoverageReport,
} from "../src/screenplay/coverage";

const SCRIPT = `Title: The Long Platform
Credit: Written by
Author: Jane Example
Draft date: 2026-12-29
Source: Original
Contact: On file

FADE IN:

# Act One

= Mara misses the last train.

INT. TRAIN STATION - NIGHT #1#

MARA stands alone under the clock.

MARA (V.O.)
I should have run faster tonight.

CONDUCTOR
Last train left an hour ago.

EXT. PLATFORM - CONTINUOUS #2#

Rain hammers the empty platform while MARA watches the tracks.

# Act Two

## The Wait

INT. WAITING ROOM - LATER THAT NIGHT #3#

MARA
We wait for morning then.

TOM ^
We wait together now.

TOM (O.S.)
Still here.

GHOST
(beat)

The clock ticks above the bench.

[[check the timetable]]

> THE END <

CUT TO BLACK.
`;

function report() {
  return buildCoverageReport(parseFountain(SCRIPT));
}

describe("buildCoverageReport header and at-a-glance", () => {
  it("reads the title page into the header", () => {
    const { header } = report();
    expect(header).toMatchObject({
      title: "The Long Platform",
      authors: ["Jane Example"],
      credit: "Written by",
      draft: "2026-12-29",
      source: "Original",
      contactPresent: true,
      copyrightPresent: false,
    });
    expect(header.entries.length).toBeGreaterThanOrEqual(6);
  });

  it("measures length, cast, and word balance", () => {
    const coverage = report();
    expect(coverage.descriptiveOnly).toBe(true);
    expect(coverage.atAGlance).toMatchObject({
      scenes: 3,
      uniqueLocations: 3,
      speakers: 4,
      cues: 6,
      spokenWords: 23,
      actionWords: 22,
      dialogueShareOfWords: 0.5111,
      actCount: 2,
      hasActSections: true,
      hasTitlePage: true,
    });
    expect(coverage.atAGlance.estimatedPages).toBeGreaterThan(0);
    expect(coverage.atAGlance.pageRange.lowPages)
      .toBeLessThanOrEqual(coverage.atAGlance.estimatedPages);
    expect(coverage.atAGlance.pageRange.highPages)
      .toBeGreaterThanOrEqual(coverage.atAGlance.estimatedPages);
    expect(coverage.atAGlance.estimatedPagesLabel).toMatch(/^\d/);
  });

  it("captures opening, closing, and prelude material", () => {
    const coverage = report();
    expect(coverage.openingClosing.firstSceneHeading)
      .toBe("INT. TRAIN STATION - NIGHT");
    expect(coverage.openingClosing.lastSceneHeading)
      .toBe("INT. WAITING ROOM - LATER THAT NIGHT");
    expect(coverage.openingClosing.firstSpokenLine).toMatchObject({
      speaker: "MARA",
      excerpt: "I should have run faster tonight.",
      sceneIndex: 1,
    });
    expect(coverage.openingClosing.lastSpokenLine).toMatchObject({
      speaker: "TOM",
      excerpt: "Still here.",
      sceneIndex: 3,
    });
    expect(coverage.openingClosing.closingMarker).toBe("THE END");
    expect(coverage.prelude).toMatchObject({
      transitions: ["FADE IN:"],
      speakers: [],
      actionWords: 0,
    });
  });
});

describe("scene breakdown", () => {
  it("attributes author synopses and labels excerpts as excerpts", () => {
    const coverage = report();
    const [first, second, third] = coverage.scenes;
    expect(first).toMatchObject({
      index: 1,
      number: "1",
      explicitNumber: "1",
      canonicalHeading: "INT. TRAIN STATION - NIGHT #1#",
      location: "TRAIN STATION",
      timeOfDay: "NIGHT",
      dayNight: "NIGHT",
      actLabel: "Act One",
      sectionLabel: null,
      authorSynopses: ["Mara misses the last train."],
      firstActionExcerpt: "MARA stands alone under the clock.",
      dialogueFree: false,
      singleSpeaker: false,
    });
    expect(first.characters).toEqual([
      { name: "MARA", cues: 1, spokenWords: 6 },
      { name: "CONDUCTOR", cues: 1, spokenWords: 6 },
    ]);
    // Scene 2 has no synopsis: quoted action, nobody cued, MARA named.
    expect(second).toMatchObject({
      authorSynopses: [],
      firstActionExcerpt:
        "Rain hammers the empty platform while MARA watches the tracks.",
      characters: [],
      actionMentionedCharacters: [{ name: "MARA", mentions: 1 }],
      dialogueFree: true,
      timeOfDay: "CONTINUOUS",
      dayNight: null,
    });
    expect(third).toMatchObject({
      actLabel: "Act Two",
      sectionLabel: "The Wait",
      timeOfDay: "LATER THAT NIGHT",
      dayNight: "NIGHT",
      noteCount: 1,
      transitions: ["CUT TO BLACK."],
    });
    expect(third.lengthLabel).toMatch(/pp\.$/);
    expect(third.pageEstimate).toBeGreaterThanOrEqual(first.pageEstimate);
  });

  it("counts synopses inside a scene for that scene", () => {
    const coverage = buildCoverageReport(parseFountain(
      "INT. ROOM - DAY\n\n= Inside the scene.\n\nA chair.\n\n" +
      "INT. HALL - DAY\n\nA door.\n",
    ));
    expect(coverage.scenes[0].authorSynopses).toEqual(["Inside the scene."]);
    expect(coverage.scenes[1].authorSynopses).toEqual([]);
    expect(coverage.sourceMaterial).toMatchObject({
      scenesWithAuthorSynopsis: 1,
      authorSynopsisShare: 0.5,
      synopsisCount: 1,
    });
  });
});

describe("character roster", () => {
  it("ranks speakers and tracks presence, mentions, and partners", () => {
    const coverage = report();
    expect(coverage.characters.map((c) => c.name))
      .toEqual(["MARA", "TOM", "CONDUCTOR", "GHOST"]);
    const mara = coverage.characters[0];
    expect(mara).toMatchObject({
      rank: 1,
      cues: 2,
      speeches: 2,
      spokenWords: 11,
      voiceOverCues: 1,
      scenes: [1, 3],
      sceneCount: 2,
      sceneShare: 0.6667,
      firstScene: 1,
      lastScene: 3,
      presenceSpanScenes: 3,
      actionMentions: 2,
      scenesMentionedInAction: [1, 2],
    });
    expect(mara.topScenePartners.map((p) => p.name))
      .toEqual(["CONDUCTOR", "GHOST", "TOM"]);
    const tom = coverage.characters[1];
    expect(tom).toMatchObject({
      cues: 2,
      spokenWords: 6,
      dualCues: 1,
      offScreenCues: 1,
      sceneCount: 1,
    });
    expect(coverage.characters[3]).toMatchObject({
      name: "GHOST",
      cues: 1,
      speeches: 0,
      emptyCues: 1,
      spokenWords: 0,
    });
  });

  it("passes dialogue options through (monologue threshold)", () => {
    const coverage = buildCoverageReport(parseFountain(SCRIPT), {
      monologueWordThreshold: 5,
    });
    expect(coverage.characters[0].monologueCount).toBe(2);
    expect(coverage.dialogueProfile.monologueCount).toBe(3);
    expect(report().dialogueProfile.monologueCount).toBe(0);
  });
});

describe("structure and dialogue profile", () => {
  it("describes acts, outline, locations, and tallies", () => {
    const coverage = report();
    expect(coverage.structure.hasActSections).toBe(true);
    expect(coverage.structure.actCount).toBe(2);
    const acts = coverage.structure.segments.filter((s) => s.kind === "act");
    expect(acts.map((s) => s.label)).toEqual(["Act One", "Act Two"]);
    expect(acts[0].sceneIndexes).toEqual([1, 2]);
    expect(acts[1].sceneIndexes).toEqual([3]);
    expect(acts[1].newCharacters).toContain("TOM");

    const outline = coverage.structure.outline;
    expect(outline.map((o) => o.label))
      .toEqual(["Act One", "Act Two", "The Wait"]);
    expect(outline[0]).toMatchObject({ isAct: true, actNumber: 1, nextSceneIndex: 1 });
    expect(outline[2]).toMatchObject({ isAct: false, nextSceneIndex: 3 });
    expect(outline[2].pageEstimate).not.toBeNull();

    expect(coverage.structure.locations.map((l) => l.location).sort())
      .toEqual(["PLATFORM", "TRAIN STATION", "WAITING ROOM"]);
    for (const location of coverage.structure.locations) {
      expect(location.estimatedPages).toBeGreaterThan(0);
      expect(location.sceneCount).toBe(1);
    }
    expect(coverage.structure.byDayNight).toContainEqual(
      expect.objectContaining({ value: "NIGHT", count: 2 }));
    expect(coverage.structure.transitions.map((t) => t.value).sort())
      .toEqual(["CUT TO BLACK.", "FADE IN:"]);
    expect(coverage.structure.centeredLines).toEqual(["THE END"]);
    expect(coverage.structure.longestScene?.index).toBeGreaterThanOrEqual(1);
    expect(coverage.structure.sceneLengthPages.count).toBe(3);
  });

  it("profiles dialogue distribution across scenes", () => {
    const profile = report().dialogueProfile;
    expect(profile).toMatchObject({
      speakers: 4,
      topSpeaker: "MARA",
      dialogueFreeScenes: [2],
      singleSpeakerScenes: [],
      multiSpeakerScenes: [1, 3],
      voiceOverCues: 1,
      offScreenCues: 1,
      dualCues: 1,
      orphanSpokenBlocks: 0,
    });
    expect(profile.averageSpeakersPerScene).toBe(1.67);
    expect(profile.concentrationIndex).toBeGreaterThan(0);
  });
});

describe("observations", () => {
  it("states measured facts with evidence, nothing prescriptive", () => {
    const coverage = report();
    const byCode = new Map(coverage.observations.map((o) => [o.code, o]));
    expect(byCode.get("empty-cues")?.characters).toEqual(["GHOST"]);
    expect(byCode.get("dialogue-free-scenes")?.sceneIndexes).toEqual([2]);
    expect(byCode.get("single-scene-speakers")?.characters)
      .toEqual(["TOM", "CONDUCTOR", "GHOST"]);
    expect(byCode.has("partial-author-synopses")).toBe(true);
    expect(byCode.has("notes-present")).toBe(true);
    expect(byCode.has("missing-scene-time")).toBe(false);
    for (const observation of coverage.observations) {
      expect(observation.message).not.toMatch(
        /should|recommend|consider|weak|strong/i);
    }
  });

  it("flags duplicate and decreasing explicit scene numbers", () => {
    const coverage = buildCoverageReport(parseFountain(
      "INT. A - DAY #2#\n\nOne.\n\nINT. B - DAY #2#\n\nTwo.\n\n" +
      "INT. C - DAY #1#\n\nThree.\n",
    ));
    const byCode = new Map(coverage.observations.map((o) => [o.code, o]));
    expect(byCode.get("duplicate-scene-numbers")?.sceneIndexes).toEqual([1, 2]);
    expect(byCode.get("scene-numbers-out-of-order")?.sceneIndexes).toEqual([3]);
  });

  it("flags headings without prefix or time", () => {
    const coverage = buildCoverageReport(parseFountain(
      ".ROOFTOP SOMEWHERE\n\nWind.\n",
    ));
    const codes = coverage.observations.map((o) => o.code);
    expect(codes).toContain("missing-scene-prefix");
    expect(codes).toContain("missing-scene-time");
    expect(coverage.scenes[0].interiorExterior).toBeNull();
  });
});

describe("edge cases", () => {
  it("handles an empty script without inventing material", () => {
    const coverage = buildCoverageReport(parseFountain(""));
    expect(coverage.header.title).toBeNull();
    expect(coverage.atAGlance).toMatchObject({
      scenes: 0,
      speakers: 0,
      spokenWords: 0,
      estimatedPages: 0,
    });
    expect(coverage.scenes).toEqual([]);
    expect(coverage.characters).toEqual([]);
    expect(coverage.prelude).toBeNull();
    expect(coverage.openingClosing.firstSpokenLine).toBeNull();
    const codes = coverage.observations.map((o) => o.code);
    expect(codes).toEqual(expect.arrayContaining(
      ["no-title", "no-scenes", "no-dialogue", "no-action"]));
    expect(renderCoverageReport(coverage)).toContain("# Coverage — Untitled");
  });

  it("reports orphan dialogue in a heading-less script", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "A bare stage." },
        { type: "dialogue", text: "Words with no cue." },
      ],
    };
    const coverage = buildCoverageReport(script);
    expect(coverage.dialogueProfile.orphanSpokenBlocks).toBe(1);
    expect(coverage.observations.map((o) => o.code))
      .toContain("orphan-dialogue");
    expect(coverage.prelude?.firstActionExcerpt).toBe("A bare stage.");
  });

  it("clamps excerpt length and stays deterministic and pure", () => {
    const long = `INT. ROOM - DAY\n\n${"word ".repeat(60).trim()}.\n`;
    const script = parseFountain(long);
    const snapshot = JSON.stringify(script);
    const first = buildCoverageReport(script, { excerptChars: 5 });
    const second = buildCoverageReport(script, { excerptChars: 5 });
    expect(first).toEqual(second);
    expect(JSON.stringify(script)).toBe(snapshot);
    const excerptText = first.scenes[0].firstActionExcerpt ?? "";
    expect(excerptText.length).toBeLessThanOrEqual(41);
    expect(excerptText.endsWith("…")).toBe(true);
  });
});

describe("renderCoverageReport", () => {
  it("renders a Markdown sheet with labelled synopses and excerpts", () => {
    const sheet = renderCoverageReport(report());
    expect(sheet).toContain("# Coverage — The Long Platform");
    expect(sheet).toContain("Written by: Jane Example");
    expect(sheet).toContain("## At a glance");
    expect(sheet).toContain("| 1 | MARA | 2 | 11 |");
    expect(sheet).toContain("Synopsis (author): Mara misses the last train.");
    expect(sheet).toContain("Opens (excerpt): Rain hammers");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/verdict|recommend|grade:|score:/i);
  });

  it("honours render caps and section switches", () => {
    const coverage = report();
    const capped = renderCoverageReport(coverage, {
      maxScenes: 1,
      maxCharacters: 2,
    });
    expect(capped).toContain("…and 2 more scene(s).");
    expect(capped).toContain("…and 2 more speaker(s).");
    const bare = renderCoverageReport(coverage, {
      includeSceneBreakdown: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Scene breakdown");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Characters");
  });
});
