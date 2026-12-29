// VersoPad wave 5, lane 5 — novel continuity depth: entity mention
// tracking, timeline consistency, descriptive POV/tense, chapter
// goal progress. Pure models only; fixtures go through the real
// sanitizers and mention indexer so shapes stay honest.
import { describe, expect, it } from "vitest";
import {
  buildNovelContinuityReport,
  canonicalTense,
  chapterGoalProgress,
  checkTimelineConsistency,
  comparableStoryTime,
  describePovTenseConsistency,
  estimateNarrativeSignals,
  trackEntityMentions,
} from "../src/story/continuity";
import {
  indexMentions, sanitizeCodexEntity, type CodexEntity,
} from "../src/story/codex";
import {
  sanitizeStoryNode, type StoryNode, type StoryTime,
} from "../src/story/tree";

let rankCounter = 0;
const node = (
  id: string,
  kind: string,
  parentId: string | null,
  extra: Partial<StoryNode> = {},
): StoryNode => sanitizeStoryNode({
  id, kind, parentId, title: id.toUpperCase(),
  rank: (rankCounter += 1024), ...extra,
}) as StoryNode;

const entity = (
  partial: Partial<CodexEntity> & { id: string; name: string },
): CodexEntity =>
  sanitizeCodexEntity({ docId: "doc1", ...partial }) as CodexEntity;

const relative = (day: number, partOfDay?: string): StoryTime =>
  ({ kind: "relative", day, ...(partOfDay ? { partOfDay } : {}) });

/** Two chapters, four scenes; s1/s2 in c1, s3/s4 in c2. */
const novelNodes = (): StoryNode[] => [
  node("c1", "chapter", null),
  node("s1", "scene", "c1", { povEntityId: "mara" }),
  node("s2", "scene", "c1"),
  node("c2", "chapter", null),
  node("s3", "scene", "c2"),
  node("s4", "scene", "c2"),
];

describe("entity mention tracking", () => {
  const entities = [
    entity({ id: "mara", name: "Mara", aliases: ["the cartographer"], linkedNodeIds: ["s1", "s2", "gone"] }),
    entity({ id: "tomas", name: "Tomas" }),
    entity({ id: "ashford", name: "Ashford", aliases: ["Ash"] }),
    entity({ id: "ashley", name: "Ashley", aliases: ["Ash"] }),
    entity({ id: "unused", name: "Unused Symbol", kind: "symbol" }),
  ];
  const texts = [
    { nodeId: "c1", text: "Mara, before the story starts." },
    { nodeId: "s1", text: "Mara met Tomas. The cartographer smiled. Ash left." },
    { nodeId: "s2", text: "Tomas waited by the gate." },
    { nodeId: "s3", text: "Mara returned with Tomas. Mara smiled." },
    { nodeId: "s4", text: "Ashford kept the ledger." },
  ];
  const index = indexMentions(entities, texts);
  const words = { s1: 100, s2: 100, s3: 100, s4: 100 };

  it("tracks forms, chapters, presence, absence, and co-occurrence", () => {
    const tracking = trackEntityMentions(entities, novelNodes(), index, {
      wordsByNode: words,
    });
    expect(tracking.sequenceNodeIds).toEqual(["s1", "s2", "s3", "s4"]);
    const mara = tracking.tracks.find((t) => t.entityId === "mara");
    expect(mara?.mentionCount).toBe(5); // chapter body + s1 x2 + s3 x2
    expect(mara?.forms).toEqual([
      { form: "Mara", count: 4, share: 0.8 },
      { form: "the cartographer", count: 1, share: 0.2 },
    ]);
    expect(mara?.chapters).toEqual([
      { chapterId: "c1", count: 3, nodeIds: ["c1", "s1"] },
      { chapterId: "c2", count: 2, nodeIds: ["s3"] },
    ]);
    expect(mara?.chapterCount).toBe(2);
    expect(mara?.firstMention).toMatchObject({ nodeId: "c1", sequenceIndex: null });
    expect(mara?.lastMention).toMatchObject({ nodeId: "s3", sequenceIndex: 2 });
    expect(mara?.presentSequenceIndexes).toEqual([0, 2]);
    expect(mara?.presenceShare).toBe(0.5);
    expect(mara?.leadingAbsenceUnits).toBe(0);
    expect(mara?.trailingAbsenceUnits).toBe(1);
    expect(mara?.longestAbsence).toEqual({
      fromNodeId: "s1", toNodeId: "s3", unitsBetween: 1,
    });
    expect(mara?.outsideSequenceNodeIds).toEqual(["c1"]);
    expect(mara?.coOccurring).toEqual([
      { entityId: "tomas", sharedNodeCount: 2, nodeIds: ["s1", "s3"] },
    ]);
    expect(mara?.mentionsPer1000Words).toBe(12.5); // 5 over 400 known words
    expect(mara?.povNodeIds).toEqual(["s1"]);
  });

  it("separates linked/mentioned/dangling and never attributes ambiguity", () => {
    const tracking = trackEntityMentions(entities, novelNodes(), index);
    const mara = tracking.tracks.find((t) => t.entityId === "mara");
    expect(mara?.linkedMentionedNodeIds).toEqual(["s1"]);
    expect(mara?.linkedUnmentionedNodeIds).toEqual(["s2"]);
    expect(mara?.mentionedUnlinkedNodeIds).toEqual(["c1", "s3"]);
    expect(mara?.danglingLinkedNodeIds).toEqual(["gone"]);
    expect(mara?.mentionsPer1000Words).toBeNull(); // no word counts given

    const ashford = tracking.tracks.find((t) => t.entityId === "ashford");
    expect(ashford?.mentionCount).toBe(1); // "Ashford" only
    expect(ashford?.ambiguousMentionCount).toBe(1); // "Ash" unattributed
    expect(tracking.totalAmbiguousMentions).toBe(1);
    expect(tracking.unmentionedEntityIds).toEqual(["ashley", "unused"]);
    expect(tracking.mostMentionedEntityIds).toEqual(["mara"]);
  });

  it("notes long absences only past the writer's threshold", () => {
    const quiet = trackEntityMentions(entities, novelNodes(), index, {
      longAbsenceUnits: 5,
    });
    expect(quiet.notes.filter((n) => n.code === "long-absence")).toEqual([]);
    const flagged = trackEntityMentions(entities, novelNodes(), index, {
      longAbsenceUnits: 1,
    });
    const absence = flagged.notes.find(
      (n) => n.code === "long-absence" && n.entityId === "mara");
    expect(absence?.severity).toBe("info");
    expect(absence?.message).toContain("not mentioned for 1 scene");
  });

  it("reports mentions of deleted entities and handles empty input", () => {
    const stale = {
      mentions: [
        ...index.mentions,
        { entityId: "ghost", nodeId: "s2", start: 0, end: 5, form: "Ghost", line: 0 },
      ],
      ambiguous: index.ambiguous,
    };
    const tracking = trackEntityMentions(entities, novelNodes(), stale);
    expect(tracking.unknownEntityMentions).toEqual([
      { entityId: "ghost", count: 1, nodeIds: ["s2"] },
    ]);
    expect(tracking.notes.some(
      (n) => n.code === "unknown-entity-mention" && n.severity === "warn",
    )).toBe(true);

    const empty = trackEntityMentions([], [], { mentions: [], ambiguous: [] });
    expect(empty.tracks).toEqual([]);
    expect(empty.mostMentionedEntityIds).toEqual([]);
    expect(empty.notes).toEqual([]);
  });
});

describe("timeline consistency", () => {
  const timedNodes = (): StoryNode[] => [
    node("c1", "chapter", null, { storyTime: relative(5) }),
    node("s1", "scene", "c1", { storyTime: relative(3, "evening") }),
    node("s2", "scene", "c1", { storyTime: relative(1) }),
    node("s3", "scene", "c1", { storyTime: relative(3, "morning") }),
    node("s4", "scene", "c1"), // unset
    node("s5", "scene", "c1", { storyTime: relative(40) }),
    node("s6", "scene", "c1", { storyTime: relative(40) }),
  ];

  it("reads backward steps, inversions, jumps, and simultaneity descriptively", () => {
    const report = checkTimelineConsistency(timedNodes());
    expect(report.timedCount).toBe(5);
    expect(report.unsetNodeIds).toEqual(["s4"]);
    expect(report.mixedScales).toBe(false);
    // Steps skip the unset scene: s1->s2 back, s2->s3 fwd, s3->s5 jump, s5->s6 same.
    expect(report.transitions.map((t) => t.direction)).toEqual(
      ["backward", "forward", "forward", "same"]);
    expect(report.backwardSteps).toHaveLength(1);
    expect(report.inversionCount).toBe(2); // s1 before s2 and s3 in draft
    expect(report.simultaneousGroups).toEqual([
      { scale: "relative", label: "Day 40", nodeIds: ["s5", "s6"] },
    ]);
    // Day 1 (midday by default) to Day 40: 39 days end to end.
    expect(report.spanDaysByScale.relative).toBe(39);
    expect(report.spanDaysByScale.absolute).toBeNull();
    expect(report.largestForwardJump?.toNodeId).toBe("s5");

    const codes = report.notes.map((n) => n.code);
    expect(codes).toContain("backward-story-time-step");
    expect(codes).toContain("large-story-time-jump");
    expect(codes).toContain("unset-story-time");
    // Scenes set before their chapter's day-5 container time.
    expect(codes).toContain("scene-before-container-time");
    expect(report.notes.every((n) => n.severity === "info")).toBe(true);
  });

  it("intentional backward steps stop noting; thresholds are the writer's", () => {
    const report = checkTimelineConsistency(timedNodes(), {
      intentionalBackwardNodeIds: ["s2"],
      largeJumpDays: 100,
    });
    expect(report.intentionalBackwardCount).toBe(1);
    expect(report.notes.map((n) => n.code)).not.toContain("backward-story-time-step");
    expect(report.notes.map((n) => n.code)).not.toContain("large-story-time-jump");
    // The step itself is still described in the data.
    expect(report.backwardSteps).toHaveLength(1);
  });

  it("never compares calendar dates against writer days", () => {
    const nodes = [
      node("s1", "scene", null, {
        storyTime: { kind: "absolute", at: Date.UTC(2026, 0, 10) },
      }),
      node("s2", "scene", null, { storyTime: relative(1) }),
      node("s3", "scene", null, {
        storyTime: { kind: "absolute", at: Date.UTC(2026, 0, 5) },
      }),
    ];
    const report = checkTimelineConsistency(nodes);
    expect(report.mixedScales).toBe(true);
    expect(report.transitions.map((t) => [t.direction, t.reason])).toEqual([
      ["unknown", "mixed-scale"],
      ["unknown", "mixed-scale"],
    ]);
    // Only the two absolute scenes can invert against each other.
    expect(report.inversionCount).toBe(1);
    expect(report.spanDaysByScale.absolute).toBe(5);
    const mixed = report.notes.find((n) => n.code === "mixed-story-time-scales");
    expect(mixed?.severity).toBe("warn");
  });

  it("flags an entity mentioned in two scenes at one story-time", () => {
    const mara = entity({ id: "mara", name: "Mara" });
    const index = indexMentions([mara], [
      { nodeId: "s5", text: "Mara signs the ledger." },
      { nodeId: "s6", text: "Mara burns the letter." },
      { nodeId: "s1", text: "Mara arrives." },
    ]);
    const report = checkTimelineConsistency(timedNodes(), {
      entities: [mara], mentionIndex: index,
    });
    const simultaneous = report.notes.find(
      (n) => n.code === "simultaneous-entity-mentions");
    expect(simultaneous?.severity).toBe("info");
    expect(simultaneous?.message).toContain("Mara is mentioned in 2 scenes");
    expect(simultaneous?.message).toContain("Day 40");
  });

  it("handles unknown parts of day and unreadable times without crashing", () => {
    expect(comparableStoryTime(relative(2, "brunch"))).toMatchObject({
      scale: "relative", days: 2.3, problem: "unknown-part-of-day",
    });
    expect(comparableStoryTime({ kind: "absolute", at: 1e20 })).toMatchObject({
      days: null, problem: "invalid",
    });
    expect(comparableStoryTime({ kind: "unset" })).toMatchObject({
      scale: "unset", days: null, label: "Unset",
    });
    const report = checkTimelineConsistency([
      node("s1", "scene", null, { storyTime: relative(2, "brunch") }),
    ]);
    expect(report.notes.map((n) => n.code)).toContain("unknown-part-of-day");
    expect(checkTimelineConsistency([]).units).toEqual([]);
  });
});

describe("POV/tense consistency (descriptive)", () => {
  const povNodes = (): StoryNode[] => [
    node("c1", "chapter", null, { povEntityId: "mara", tense: "past tense" }),
    node("s1", "scene", "c1"), // inherits Mara + past
    node("s2", "scene", "c1", { povEntityId: "tomas", tense: "present" }),
    node("s3", "scene", "c1", { povEntityId: "mara", tense: "simple past" }),
    node("s4", "scene", "c1"), // inherits Mara + past
  ];
  const cast = [
    entity({ id: "mara", name: "Mara" }),
    entity({ id: "tomas", name: "Tomas" }),
  ];

  it("inherits POV/tense, canonicalizes tense, and describes runs/islands", () => {
    const report = describePovTenseConsistency(povNodes(), { entities: cast });
    expect(report.units.map((u) => [u.povEntityId, u.tense])).toEqual([
      ["mara", "past"], ["tomas", "present"], ["mara", "past"], ["mara", "past"],
    ]);
    expect(report.units[0]).toMatchObject({
      povInherited: true, povSourceNodeId: "c1", tenseInherited: true,
    });
    expect(report.units[2].tenseInherited).toBe(false);
    expect(report.dominantPov).toMatchObject({ value: "mara", count: 3, share: 0.75 });
    expect(report.dominantTense).toMatchObject({ value: "past", count: 3 });
    expect(report.povSwitchCount).toBe(2);
    expect(report.tenseSwitchCount).toBe(2);
    expect(report.povIslands).toEqual([
      { nodeId: "s2", value: "tomas", surroundingValue: "mara" },
    ]);
    expect(report.tenseIslands).toEqual([
      { nodeId: "s2", value: "present", surroundingValue: "past" },
    ]);
    expect(report.unsetPovNodeIds).toEqual([]);
    expect(report.chapters).toEqual([{
      chapterId: "c1",
      unitNodeIds: ["s1", "s2", "s3", "s4"],
      povValues: ["mara", "tomas"],
      tenseValues: ["past", "present"],
      dominantPovEntityId: "mara",
      dominantTense: "past",
      povSwitches: 2,
      tenseSwitches: 2,
    }]);
    // No expectation stated, no notes: rotation is described, not flagged.
    expect(report.notes).toEqual([]);
  });

  it("lists deviations from a stated expectation; intentional shifts are quiet", () => {
    const report = describePovTenseConsistency(povNodes(), {
      entities: cast, expectedPovEntityId: "mara", expectedTense: "Past",
    });
    expect(report.notes.map((n) => n.code).sort()).toEqual([
      "pov-differs-from-expectation", "tense-differs-from-expectation",
    ]);
    expect(report.notes.every((n) => n.severity === "info")).toBe(true);

    const intentional = describePovTenseConsistency(povNodes(), {
      entities: cast, expectedPovEntityId: "mara", expectedTense: "past",
      intentionalNodeIds: ["s2"],
    });
    expect(intentional.notes).toEqual([]);
    expect(intentional.transitions.find((t) => t.toNodeId === "s2")?.intentional)
      .toBe(true);
  });

  it("warns on unknown POV entities and reports POV naming as evidence", () => {
    const index = indexMentions(cast, [
      { nodeId: "s1", text: "Mara opens the gate." },
    ]);
    const report = describePovTenseConsistency(povNodes(), {
      entities: cast, mentionIndex: index,
    });
    expect(report.povMentionedCount).toBe(1);
    // Tomas (s2) and Mara (s3, s4) are POV but unnamed there — evidence
    // only, since a narrator need not name themselves.
    expect(report.povUnmentionedNodeIds).toEqual(["s2", "s3", "s4"]);

    const unknown = describePovTenseConsistency(
      [node("s1", "scene", null, { povEntityId: "ghost" })],
      { entities: cast },
    );
    expect(unknown.notes).toMatchObject([
      { code: "unknown-pov-entity", severity: "warn", entityId: "ghost" },
    ]);
    expect(describePovTenseConsistency([]).dominantPov).toBeNull();
  });

  it("canonicalizes known tense spellings and carries unknown ones", () => {
    expect(canonicalTense(" Historical Present ")).toBe("present");
    expect(canonicalTense("pluperfect")).toBe("past perfect");
    expect(canonicalTense("mythic cyclic")).toBe("mythic cyclic");
    expect(canonicalTense("")).toBeNull();
    expect(canonicalTense(null)).toBeNull();
  });
});

describe("narrative signal estimate", () => {
  it("reads first-person past narration and excludes dialogue", () => {
    const signals = estimateNarrativeSignals(
      `"You are here, you are safe now," I said. ` +
      `I walked home and I knew my road was dark. We had left our coats ` +
      `behind, and my hands shook as I turned the key.`,
    );
    expect(signals.person).toBe("first");
    expect(signals.tense).toBe("past");
    expect(signals.dialogueWordCount).toBeGreaterThan(0);
    expect(signals.note).toContain("manual POV/tense fields always win");
  });

  it("reads third-person present, and stays inconclusive on thin text", () => {
    const signals = estimateNarrativeSignals(
      `She is at the gate and he looks at her. They are quiet; her ` +
      `hands are still and his coat is wet. It seems she knows.`,
    );
    expect(signals.person).toBe("third");
    expect(signals.tense).toBe("present");

    const thin = estimateNarrativeSignals("Rain. A gate.");
    expect(thin.person).toBe("inconclusive");
    expect(thin.tense).toBe("inconclusive");
    expect(thin.personConfidence).toBe(0);
  });

  it("calls balanced signals mixed rather than guessing", () => {
    const signals = estimateNarrativeSignals(
      "I saw her. She saw me. I held his hand; he held mine.",
    );
    expect(signals.person).toBe("mixed");
  });

  it("surfaces a confident signal/field disagreement as info only", () => {
    const nodes = [
      node("s1", "scene", null, { tense: "past" }),
    ];
    const report = describePovTenseConsistency(nodes, {
      textsByNode: {
        s1: "She is at the gate and he looks at her. They are quiet; " +
          "her hands are still and his coat is wet. It seems she knows.",
      },
    });
    expect(report.units[0].signals?.tense).toBe("present");
    expect(report.notes).toMatchObject([
      { code: "tense-signals-differ-from-field", severity: "info" },
    ]);
    // The manual field itself is untouched by the estimate.
    expect(report.units[0].tense).toBe("past");
  });
});

describe("chapter goal progress", () => {
  const goalNodes = (): StoryNode[] => [
    node("p1", "part", null),
    node("loose", "scene", "p1"),
    node("n1", "notes", "p1"),
    node("c1", "chapter", "p1", { wordGoal: 1000, status: "final" }),
    node("s1", "scene", "c1", { status: "final" }),
    node("s2", "scene", "c1"),
    node("c2", "chapter", "p1"),
    node("s3", "scene", "c2", { wordGoal: 500 }),
    node("s4", "scene", "c2", { wordGoal: 500 }),
    node("c3", "chapter", "p1"),
    node("s5", "scene", "c3"),
    node("c4", "chapter", "p1", { wordGoal: 300 }),
    node("c4a", "chapter", "c4", { wordGoal: 200 }),
    node("s6", "scene", "c4a"),
  ];
  const words = {
    loose: 100, n1: 999, s1: 600, s2: 300,
    s3: 550, s4: 0, s5: 900, s6: 200,
  };

  it("rolls up subtree words and resolves goal sources in order", () => {
    const report = chapterGoalProgress(goalNodes(), {
      wordsByNode: words, defaultChapterGoal: 800, dailyPaceWords: 100,
    });
    const byId = new Map(report.chapters.map((c) => [c.chapterId, c]));

    expect(byId.get("c1")).toMatchObject({
      words: 900, goal: 1000, goalSource: "chapter", state: "near-goal",
      remaining: 100, percent: 90, estimatedDaysAtPace: 1,
      sceneCount: 2, scenesWithWords: 2, averageSceneWords: 450,
    });
    expect(byId.get("c1")?.sceneStatusCounts).toEqual({ final: 1, draft: 1 });
    expect(byId.get("c2")).toMatchObject({
      words: 550, goal: 1000, goalSource: "descendant-goals",
      state: "in-progress", descendantGoalTotal: 1000,
      descendantGoalsMet: 1, descendantGoalCount: 2,
      emptySceneNodeIds: ["s4"], averageSceneWords: 275,
      estimatedDaysAtPace: 5,
    });
    expect(byId.get("c2")?.longestScene).toEqual({ nodeId: "s3", words: 550 });
    expect(byId.get("c2")?.shortestScene).toEqual({ nodeId: "s4", words: 0 });
    expect(byId.get("c3")).toMatchObject({
      words: 900, goal: 800, goalSource: "default",
      state: "over-goal", overBy: 100, estimatedDaysAtPace: 0,
    });
    // A final chapter under its goal is recorded, not scolded.
    expect(report.notes).toMatchObject([
      { code: "final-chapter-below-goal", severity: "info", nodeId: "c1" },
    ]);
  });

  it("never double-counts nested chapters; totals reconcile", () => {
    const report = chapterGoalProgress(goalNodes(), {
      wordsByNode: words, defaultChapterGoal: 800,
    });
    const nested = report.chapters.find((c) => c.chapterId === "c4a");
    expect(nested).toMatchObject({ nested: true, countedInTotals: false, words: 200 });
    expect(report.chapterCount).toBe(5);
    expect(report.topLevelChapterCount).toBe(4);
    expect(report.totalChapterWords).toBe(2550); // 900+550+900+200
    expect(report.totalGoal).toBe(3100); // 1000+1000+800+300
    expect(report.combinedProgress?.current).toBe(2550);
    expect(report.chaptersWithGoals).toBe(4);
    expect(report.chaptersMet).toBe(1); // c3 over
    expect(report.chaptersNear).toBe(1);
    expect(report.chaptersOver).toBe(1);
    expect(report.unchapteredWords).toBe(100); // loose scene; notes excluded
    expect(report.totalWords).toBe(2650);
    expect(report.totalChapterWords + report.unchapteredWords)
      .toBe(report.totalWords);
    expect(report.medianChapterWords).toBe(725);
    expect(report.longestChapter?.words).toBe(900);
    expect(report.shortestChapter).toEqual({ chapterId: "c4", words: 200 });
  });

  it("scene goals cover their beats; no-goal and bad counts stay honest", () => {
    const nodes = [
      node("c1", "chapter", null),
      node("s1", "scene", "c1", { wordGoal: 1000 }),
      node("b1", "beat", "s1", { wordGoal: 1000 }),
      node("c2", "chapter", null),
      node("s2", "scene", "c2"),
    ];
    const report = chapterGoalProgress(nodes, {
      wordsByNode: { s1: 400, b1: 600, s2: -50 },
    });
    const [c1, c2] = report.chapters;
    // The beat goal describes the same words as its scene goal.
    expect(c1).toMatchObject({
      words: 1000, goal: 1000, goalSource: "descendant-goals",
      state: "met", descendantGoalCount: 1, descendantGoalsMet: 1,
    });
    expect(c2).toMatchObject({
      words: 0, goal: null, goalSource: "none", state: "no-goal",
      ratio: null, percent: null, estimatedDaysAtPace: null,
    });
    expect(chapterGoalProgress([]).chapters).toEqual([]);
    expect(chapterGoalProgress([]).medianChapterWords).toBeNull();
  });
});

describe("combined novel continuity report", () => {
  it("indexes texts in draft order, aggregates notes warnings-first, stays pure", () => {
    const nodes = [
      node("c1", "chapter", null, { wordGoal: 100 }),
      node("s1", "scene", "c1", {
        povEntityId: "ghost", tense: "past", storyTime: relative(2),
      }),
      node("s2", "scene", "c1", { storyTime: relative(1) }),
    ];
    const entities = [entity({ id: "mara", name: "Mara" })];
    const input = {
      nodes, entities,
      // Supplied out of draft order on purpose.
      texts: [
        { nodeId: "s2", text: "Mara waits." },
        { nodeId: "s1", text: "Mara arrives. Mara smiles." },
      ],
      wordsByNode: { s1: 60, s2: 40 },
    };
    const snapshot = JSON.stringify(input);
    const report = buildNovelContinuityReport(input);
    expect(JSON.stringify(input)).toBe(snapshot);

    const mara = report.entityTracking.tracks[0];
    expect(mara.mentionCount).toBe(3);
    expect(mara.firstMention?.nodeId).toBe("s1"); // draft order, not input order
    expect(report.summary).toMatchObject({
      unitCount: 2, chapterCount: 1, entityCount: 1, mentionCount: 3,
      timedUnitCount: 2, chaptersWithGoals: 1, chaptersMet: 1, totalWords: 100,
    });
    expect(report.notes[0]).toMatchObject({
      code: "unknown-pov-entity", severity: "warn",
    });
    expect(report.summary.noteCounts.warn).toBe(1);
    expect(report.summary.noteCountsByCategory["pov-tense"]).toBe(1);
    expect(report.summary.noteCountsByCategory.timeline).toBeGreaterThan(0);
  });

  it("defaults the long-absence note to a third of a longer sequence", () => {
    const nodes = [node("c1", "chapter", null)];
    for (let i = 1; i <= 12; i++) nodes.push(node(`s${i}`, "scene", "c1"));
    const entities = [entity({ id: "mara", name: "Mara" })];
    const report = buildNovelContinuityReport({
      nodes, entities,
      texts: [
        { nodeId: "s1", text: "Mara arrives." },
        { nodeId: "s12", text: "Mara returns." },
      ],
    });
    const absence = report.notes.find((n) => n.code === "long-absence");
    expect(absence?.message).toContain("not mentioned for 10 scenes");
  });

  it("handles a completely empty document", () => {
    const report = buildNovelContinuityReport({ nodes: [] });
    expect(report.summary).toMatchObject({
      unitCount: 0, chapterCount: 0, entityCount: 0, mentionCount: 0,
      totalWords: 0,
    });
    expect(report.notes).toEqual([]);
  });
});
