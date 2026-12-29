// Wave 3 lane 2 — scene/voice/performance model. Pure model only:
// scene blocks, voice/character tags, dialogue/letter/perspective-shift
// markers, performance marks, ending-state tracking. Fixtures span
// forms (stage scene, story song, spoken word, letter) to keep the
// model honest about generalising rather than fitting one genre.
import { describe, expect, it } from "vitest";
import {
  addAlternateEnding, addPerformanceMark, blocksForVoice,
  chooseAlternateEnding, clearVoiceReferences, createPerformanceMark,
  createSceneBlock, createVoiceTag, deriveBlockMarkers, dialogueTurns,
  effectiveEnding, emptySceneVoiceDocument, endingReport,
  formatPerformanceLine, letterReport, marksForBlock, marksForLine,
  mergeMarkers, moveSceneBlock, parsePerformanceMarks, performanceMarkCounts,
  perspectiveShifts, pruneOrphanAnnotations, removeAlternateEnding,
  removePerformanceMark, renumberSceneBlocks, sanitizeSceneBlock,
  sanitizeSceneVoiceDocument, sanitizeVoiceTag, sceneSummaries,
  setBlockLetter, setBlockPerspective, setBlockVoice, setEndingState,
  setLetterState, shiftPerformanceMarks, sortSceneBlocks, upsertSceneBlock,
  validateSceneVoice, voiceShare, voicesInBlocks,
  type SceneBlock, type SceneVoiceDocument,
} from "../src/story/sceneVoice";

const mara = createVoiceTag({ id: "mara", name: "Mara", kind: "character" });
const narrator = createVoiceTag({ id: "narr", name: "Narrator", kind: "narrator" });
const chorus = createVoiceTag({ id: "chorus", name: "Chorus", kind: "chorus" });

const block = (input: Parameters<typeof createSceneBlock>[0]): SceneBlock =>
  createSceneBlock(input);

/** A two-voice scene: narration, dialogue exchange, letter, chorus. */
const sceneBlocks = (): SceneBlock[] => [
  block({ id: "s1", kind: "scene", title: "Kitchen, dawn", rank: 1024,
    setting: "kitchen", timeLabel: "dawn", startLine: 0, endLine: 2 }),
  block({ id: "b1", kind: "narration", rank: 2048, voiceId: "narr",
    startLine: 2, endLine: 4,
    perspective: { person: "third", tense: "past", focalVoiceId: "mara", distance: "close" } }),
  block({ id: "b2", kind: "dialogue", rank: 3072, voiceId: "mara",
    addresseeVoiceId: "narr", startLine: 4, endLine: 5,
    perspective: { person: "first", tense: "present", focalVoiceId: "mara", distance: null } }),
  block({ id: "b3", kind: "dialogue", rank: 4096, voiceId: "mara",
    startLine: 5, endLine: 6,
    perspective: { person: "first", tense: "present", focalVoiceId: "mara", distance: null } }),
  block({ id: "b4", kind: "letter", rank: 5120, voiceId: "mara",
    startLine: 6, endLine: 10,
    letter: { addresseeVoiceId: null, addresseeLabel: "June",
      salutation: "Dear June,", signOff: "— M", state: "unsent",
      replyBlockId: null } }),
  block({ id: "b5", kind: "chorus", rank: 6144, voiceId: "chorus",
    startLine: 10, endLine: 12 }),
];

const doc = (over: Partial<SceneVoiceDocument> = {}): SceneVoiceDocument => ({
  ...emptySceneVoiceDocument(),
  voices: [mara, narrator, chorus],
  blocks: sceneBlocks(),
  ...over,
});

describe("voice tags + scene blocks (sanitize / construct)", () => {
  it("keeps open vocabulary kinds instead of gating them", () => {
    const v = createVoiceTag({ id: "v1", name: "Radio Host", kind: "broadcast voice" });
    expect(v.kind).toBe("broadcast-voice");
    const b = block({ id: "x", kind: "spoken-word break" });
    expect(b.kind).toBe("spoken-word-break");
  });

  it("rejects id-less / name-less rows, never throws on junk", () => {
    expect(sanitizeVoiceTag(null)).toBeNull();
    expect(sanitizeVoiceTag({ id: "a" })).toBeNull();
    expect(sanitizeSceneBlock({ kind: "scene" })).toBeNull();
    expect(() => createVoiceTag({ id: "", name: "X" })).toThrow(TypeError);
  });

  it("unanchors half/inverted line ranges instead of guessing", () => {
    expect(block({ id: "a", startLine: 3 }).startLine).toBeNull();
    const inverted = block({ id: "b", startLine: 5, endLine: 2 });
    expect([inverted.startLine, inverted.endLine]).toEqual([null, null]);
  });

  it("gives a letter-kind block an empty frame to fill in", () => {
    const b = block({ id: "l", kind: "letter" });
    expect(b.letter?.state).toBe("unknown");
    expect(block({ id: "d", kind: "dialogue" }).letter).toBeNull();
  });

  it("sanitizes a whole document with a repair report", () => {
    const { document, repairs } = sanitizeSceneVoiceDocument({
      voices: [{ id: "a", name: "A" }, { id: "a", name: "A2" }, { name: "no id" }],
      blocks: [{ id: "b2", rank: 2 }, { id: "b1", rank: 1 }],
      markers: [{ id: "m1", blockId: "b1", kind: "dialogue" }, { id: "m2" }],
      performanceMarks: [{ id: "p1", line: 0, kind: "breath" }, { id: "p2" }],
      ending: { current: { kind: "ambiguous" }, alternates: [], chosenAlternateId: "gone" },
    });
    expect(document.voices.map((v) => v.id)).toEqual(["a"]);
    expect(document.blocks.map((b) => b.id)).toEqual(["b1", "b2"]); // sorted
    expect(document.markers).toHaveLength(1);
    expect(document.performanceMarks).toHaveLength(1);
    expect(document.ending.chosenAlternateId).toBeNull();
    expect(repairs.map((r) => r.code)).toContain("duplicate-id");
    expect(repairs.map((r) => r.code)).toContain("dangling-choice");
    expect(sanitizeSceneVoiceDocument("junk").document).toEqual(
      emptySceneVoiceDocument());
  });
});

describe("ordering + immutable updates", () => {
  it("sorts by (rank, id), renumbers, and moves", () => {
    const blocks = [block({ id: "c", rank: 1 }), block({ id: "a", rank: 1 }),
      block({ id: "b", rank: 0 })];
    expect(sortSceneBlocks(blocks).map((b) => b.id)).toEqual(["b", "a", "c"]);
    expect(renumberSceneBlocks(blocks).map((b) => b.rank))
      .toEqual([1024, 2048, 3072]);
    expect(moveSceneBlock(blocks, "c", 0).map((b) => b.id))
      .toEqual(["c", "b", "a"]);
    expect(moveSceneBlock(blocks, "missing", 0)).toHaveLength(3);
  });

  it("tags voice/perspective/letter without mutating inputs", () => {
    const blocks = sceneBlocks();
    const tagged = setBlockVoice(blocks, "b1", "mara");
    expect(tagged.find((b) => b.id === "b1")?.voiceId).toBe("mara");
    expect(blocks.find((b) => b.id === "b1")?.voiceId).toBe("narr");

    const shifted = setBlockPerspective(blocks, "b1", { person: "first" });
    expect(shifted.find((b) => b.id === "b1")?.perspective)
      .toMatchObject({ person: "first", tense: "past" });

    const lettered = setLetterState(blocks, "b4", "sent");
    expect(lettered.find((b) => b.id === "b4")?.letter?.state).toBe("sent");
    const unlettered = setBlockLetter(blocks, "b4", null);
    expect(unlettered.find((b) => b.id === "b4")?.letter).toBeNull();
    expect(unlettered.find((b) => b.id === "b4")?.kind).toBe("letter");
  });

  it("upserts blocks in sorted order", () => {
    const next = upsertSceneBlock(sceneBlocks(),
      block({ id: "b2", kind: "dialogue", rank: 3072, voiceId: "chorus" }));
    expect(next.find((b) => b.id === "b2")?.voiceId).toBe("chorus");
    expect(next).toHaveLength(6);
  });

  it("clearVoiceReferences removes the tag and every reference", () => {
    const cleaned = clearVoiceReferences(doc({
      performanceMarks: [createPerformanceMark(
        { id: "p", line: 4, kind: "flat", voiceId: "mara" })],
      ending: { current: { kind: "final-word-event", note: "",
        finalVoiceId: "mara", finalBlockId: "b3" },
        alternates: [], chosenAlternateId: null },
    }), "mara");
    expect(cleaned.voices.map((v) => v.id)).not.toContain("mara");
    expect(cleaned.blocks.every((b) => b.voiceId !== "mara")).toBe(true);
    expect(cleaned.blocks.find((b) => b.id === "b1")?.perspective.focalVoiceId)
      .toBeNull();
    expect(cleaned.performanceMarks[0].voiceId).toBeNull();
    expect(cleaned.ending.current?.finalVoiceId).toBeNull();
    // No dangling references remain; the now-unattributed dialogue
    // blocks surface as warnings, which is the writer's to resolve.
    expect(validateSceneVoice(cleaned)
      .filter((i) => i.severity === "error")).toEqual([]);
  });

  it("prunes annotations on deleted blocks, keeps line-only marks", () => {
    const pruned = pruneOrphanAnnotations(doc({
      blocks: sceneBlocks().filter((b) => b.id !== "b2"),
      markers: [{ id: "m", kind: "dialogue", blockId: "b2", line: 4,
        fromVoiceId: null, toVoiceId: "mara", note: "", source: "writer" }],
      performanceMarks: [
        createPerformanceMark({ id: "p1", line: 4, blockId: "b2" }),
        createPerformanceMark({ id: "p2", line: 4, blockId: null }),
      ],
    }));
    expect(pruned.markers).toEqual([]);
    expect(pruned.performanceMarks.map((m) => m.id)).toEqual(["p2"]);
  });
});

describe("derived markers + perspective shifts", () => {
  it("derives scene/dialogue/letter/shift/entry/exit markers", () => {
    const markers = deriveBlockMarkers(sceneBlocks());
    const kinds = markers.map((m) => `${m.kind}@${m.blockId}`);
    expect(kinds).toContain("scene-change@s1");
    expect(kinds).toContain("dialogue@b2");
    expect(kinds).not.toContain("dialogue@b3"); // same voice continues
    expect(kinds).toContain("letter@b4");
    expect(kinds).toContain("perspective-shift@b2");
    expect(kinds).toContain("voice-entry@b1");
    expect(kinds).toContain("voice-exit@b2");
    expect(kinds).toContain("voice-entry@b5");
    expect(markers.every((m) => m.source === "derived")).toBe(true);
    // deterministic ids: re-deriving replaces, never duplicates
    expect(deriveBlockMarkers(sceneBlocks()).map((m) => m.id))
      .toEqual(markers.map((m) => m.id));
  });

  it("writer markers win over derived ones on the same block+kind", () => {
    const writer = [{ id: "w1", kind: "dialogue", blockId: "b2", line: 4,
      fromVoiceId: null, toVoiceId: "mara", note: "cold open",
      source: "writer" as const }];
    const merged = mergeMarkers(writer, deriveBlockMarkers(sceneBlocks()));
    expect(merged.filter((m) => m.kind === "dialogue" && m.blockId === "b2"))
      .toHaveLength(1);
    expect(merged[0].note).toBe("cold open");
  });

  it("reports what changed in a perspective shift", () => {
    const shifts = perspectiveShifts(sceneBlocks());
    const atB2 = shifts.find((s) => s.blockId === "b2");
    expect(atB2?.previousBlockId).toBe("b1");
    expect(atB2?.changed).toEqual(["person", "tense", "distance"]);
    expect(shifts.some((s) => s.blockId === "b3")).toBe(false);
  });
});

describe("turns, share, scenes, letters", () => {
  it("collapses consecutive same-voice blocks into turns", () => {
    const turns = dialogueTurns(sceneBlocks(), {
      b2: "I never sent it", b3: "not once",
    });
    expect(turns.map((t) => t.voiceId))
      .toEqual([null, "narr", "mara", "chorus"]);
    const maraTurn = turns.find((t) => t.voiceId === "mara");
    expect(maraTurn?.blockIds).toEqual(["b2", "b3", "b4"]);
    expect(maraTurn?.wordCount).toBe(6);
    expect(maraTurn?.lineCount).toBe(6);
  });

  it("describes speaking share neutrally, unattributed included", () => {
    const share = voiceShare(sceneBlocks(), { b2: "one two", b5: "three" });
    const maraRow = share.find((r) => r.voiceId === "mara");
    expect(maraRow).toMatchObject({ blockCount: 3, turnCount: 1 });
    expect(maraRow?.blockShare).toBeCloseTo(0.5);
    expect(maraRow?.wordShare).toBeCloseTo(2 / 3);
    expect(share.find((r) => r.voiceId === null)?.blockCount).toBe(1);
    expect(voiceShare(sceneBlocks())[0].wordShare).toBeNull();
  });

  it("groups blocks under their governing scene", () => {
    const summaries = sceneSummaries([
      block({ id: "pre", kind: "narration", rank: 1, voiceId: "narr" }),
      ...sceneBlocks(),
      block({ id: "s2", kind: "scene", rank: 7168, title: "Porch",
        setting: "porch", timeLabel: "night" }),
      block({ id: "b6", kind: "dialogue", rank: 8192, voiceId: "mara" }),
    ]);
    expect(summaries.map((s) => s.sceneId)).toEqual([null, "s1", "s2"]);
    expect(summaries[1].voiceIds).toEqual(["narr", "mara", "chorus"]);
    expect(summaries[1].lineCount).toBe(12);
    expect(summaries[2].blockIds).toEqual(["s2", "b6"]);
  });

  it("tracks letter states and awaiting replies", () => {
    let blocks = sceneBlocks();
    blocks = upsertSceneBlock(blocks, block({ id: "l2", kind: "letter",
      rank: 7168, voiceId: "narr",
      letter: { addresseeVoiceId: "mara", addresseeLabel: "", salutation: "",
        signOff: "", state: "sent", replyBlockId: null } }));
    blocks = upsertSceneBlock(blocks, block({ id: "l3", kind: "letter",
      rank: 8192, letter: { addresseeVoiceId: null, addresseeLabel: "",
        salutation: "", signOff: "", state: "draft", replyBlockId: null } }));
    const report = letterReport(blocks);
    expect(report.byState.unsent).toEqual(["b4"]);
    expect(report.awaitingReplyIds).toEqual(["l2"]);
    expect(report.missingAddresseeIds).toEqual(["l3"]); // b4 has a label
  });

  it("lists blocks/voices in first-appearance order", () => {
    expect(blocksForVoice(sceneBlocks(), "mara").map((b) => b.id))
      .toEqual(["b2", "b3", "b4"]);
    expect(voicesInBlocks(sceneBlocks())).toEqual(["narr", "mara", "chorus"]);
  });
});

describe("performance marks: parse + format", () => {
  it("parses bracket tokens and shorthand symbols into clean lines", () => {
    const { cleanLines, marks } = parsePerformanceMarks([
      "[flat] I never sent it / not once //",
      "say it [emphasis:3] louder > now _",
      "[pitch-up] rising, [whisper] falling",
    ], { blockId: "b2" });
    expect(cleanLines).toEqual([
      "I never sent it not once",
      "say it louder now",
      "rising, falling",
    ]);
    expect(marks.map((m) => m.kind)).toEqual(
      ["flat", "breath", "pause", "emphasis", "push", "hold",
       "pitch-up", "whisper"]);
    expect(marks[0]).toMatchObject({ line: 0, column: 0, wordIndex: 0, blockId: "b2" });
    expect(marks[1].column).toBe("I never sent it ".length);
    expect(marks[3].intensity).toBe(3);
    expect(marks[2].column).toBe(cleanLines[0].length); // trailing pause
  });

  it("leaves unknown brackets and escaped brackets in the text", () => {
    const { cleanLines, marks } = parsePerformanceMarks([
      "a [stage left] note and \\[breath] literal, e.g. and/or choices",
    ]);
    expect(cleanLines[0]).toBe(
      "a [stage left] note and [breath] literal, e.g. and/or choices");
    expect(marks).toEqual([]);
  });

  it("round-trips through bracket formatting (take sheet)", () => {
    const { cleanLines, marks } = parsePerformanceMarks([
      "[flat] I never sent it [breath] not once [pause]",
    ]);
    expect(formatPerformanceLine(cleanLines[0], marksForLine(marks, 0)))
      .toBe("[flat] I never sent it [breath] not once [pause]");
    expect(formatPerformanceLine(cleanLines[0], marks, "symbol"))
      .toBe("[flat] I never sent it / not once //");
  });

  it("honours startLine offsets and counts by kind", () => {
    const { marks } = parsePerformanceMarks(["one / two", "three / four"],
      { startLine: 10 });
    expect(marks.map((m) => m.line)).toEqual([10, 11]);
    expect(performanceMarkCounts(marks)).toEqual({ breath: 2 });
    expect(marksForBlock(marks, "nope")).toEqual([]);
  });

  it("add replaces same kind+anchor; shift follows line edits", () => {
    const first = createPerformanceMark(
      { id: "p1", line: 2, column: 4, kind: "breath", intensity: 1 });
    const stronger = createPerformanceMark(
      { id: "p2", line: 2, column: 4, kind: "breath", intensity: 3 });
    const marks = addPerformanceMark([first], stronger);
    expect(marks).toHaveLength(1);
    expect(marks[0].intensity).toBe(3);

    const shifted = shiftPerformanceMarks(marks, 0, 2);
    expect(shifted[0].line).toBe(4);
    expect(shiftPerformanceMarks(shifted, 5, -10)[0].line).toBe(4);
    expect(shiftPerformanceMarks(shifted, 0, -10)).toEqual([]);
    expect(removePerformanceMark(marks, "p2")).toEqual([]);
  });
});

describe("ending-state tracking", () => {
  it("tracks current + alternates; choosing never deletes", () => {
    let tracker = setEndingState(emptySceneVoiceDocument().ending,
      { kind: "ambiguous", note: "left open", finalVoiceId: "mara", finalBlockId: "b4" });
    tracker = addAlternateEnding(tracker, {
      id: "alt-resolved", title: "She sends it",
      state: { kind: "resolved", note: "", finalVoiceId: null, finalBlockId: null },
      blockIds: ["b4"], note: "",
    });
    tracker = addAlternateEnding(tracker, {
      id: "alt-cliff", title: "Knock at the door",
      state: { kind: "cliffhanger", note: "", finalVoiceId: null, finalBlockId: null },
      blockIds: [], note: "",
    });
    expect(effectiveEnding(tracker)?.kind).toBe("ambiguous");
    expect(endingReport(tracker)).toMatchObject({
      isDecided: true, alternateCount: 2, hasDifferingAlternate: true,
      stateKindsPresent: ["ambiguous", "cliffhanger", "resolved"],
    });

    const chosen = chooseAlternateEnding(tracker, "alt-resolved");
    expect(effectiveEnding(chosen)?.kind).toBe("resolved");
    expect(chosen.alternates).toHaveLength(2);
    expect(chooseAlternateEnding(chosen, "missing")).toBe(chosen);
    expect(effectiveEnding(chooseAlternateEnding(chosen, null))?.kind)
      .toBe("ambiguous");

    const removed = removeAlternateEnding(chosen, "alt-resolved");
    expect(removed.chosenAlternateId).toBeNull();
    expect(effectiveEnding(removed)?.kind).toBe("ambiguous");
  });

  it("undecided / absent endings are reported, not judged", () => {
    expect(endingReport(emptySceneVoiceDocument().ending))
      .toMatchObject({ effective: null, isDecided: false, alternateCount: 0 });
    const undecided = setEndingState(emptySceneVoiceDocument().ending,
      { kind: "undecided", note: "", finalVoiceId: null, finalBlockId: null });
    expect(endingReport(undecided).isDecided).toBe(false);
    // a custom ending kind is a decided state like any other
    const custom = setEndingState(undecided,
      { kind: "final-image", note: "", finalVoiceId: null, finalBlockId: null });
    expect(endingReport(custom).isDecided).toBe(true);
  });
});

describe("validation", () => {
  it("passes a coherent document", () => {
    expect(validateSceneVoice(doc(), { lineCount: 12 })).toEqual([]);
  });

  it("reports dangling references and structural gaps", () => {
    const broken = doc({
      blocks: [
        block({ id: "d1", kind: "dialogue", rank: 1 }), // no voice
        block({ id: "d2", kind: "dialogue", rank: 2, voiceId: "ghost",
          addresseeVoiceId: "phantom", startLine: 0, endLine: 4 }),
        block({ id: "d3", kind: "narration", rank: 3, voiceId: "narr",
          startLine: 2, endLine: 3 }), // overlaps d2
        block({ id: "l1", kind: "letter", rank: 4,
          letter: { addresseeVoiceId: null, addresseeLabel: "",
            salutation: "", signOff: "", state: "sent",
            replyBlockId: "missing" } }),
      ],
      markers: [{ id: "m", kind: "dialogue", blockId: "gone", line: null,
        fromVoiceId: "ghost", toVoiceId: null, note: "", source: "writer" }],
      performanceMarks: [createPerformanceMark(
        { id: "p", line: 99, kind: "breath", blockId: "gone", voiceId: "ghost" })],
      ending: { current: { kind: "resolved", note: "",
          finalVoiceId: "ghost", finalBlockId: "gone" },
        alternates: [{ id: "a", title: "", blockIds: ["gone"], note: "",
          state: { kind: "open", note: "", finalVoiceId: null, finalBlockId: null } }],
        chosenAlternateId: null },
    });
    const codes = validateSceneVoice(broken, { lineCount: 10 })
      .map((i) => i.code);
    expect(codes).toContain("dialogue-without-voice");
    expect(codes).toContain("unknown-voice");
    expect(codes).toContain("unknown-addressee");
    expect(codes).toContain("overlapping-line-ranges");
    expect(codes).toContain("letter-without-addressee");
    expect(codes).toContain("letter-reply-missing");
    expect(codes).toContain("marker-unknown-block");
    expect(codes).toContain("mark-unknown-block");
    expect(codes).toContain("mark-line-out-of-range");
    expect(codes).toContain("ending-unknown-final-voice");
    expect(codes).toContain("alternate-unknown-block");
  });

  it("flags duplicate ids in unsanitized input", () => {
    const dup = doc({ voices: [mara, mara] });
    expect(validateSceneVoice(dup).map((i) => i.code))
      .toContain("duplicate-voice-id");
  });
});
