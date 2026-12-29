// Wave8 lane4 tests: dictation capture model — descriptive
// cleanup proposals, correction-first segment queue, confidence
// flags from reported figures only, no fake ASR, overwrite-
// impossible commit, named errors, private-plaintext guard.
// Pure model, injected clocks, in-memory store.

import { describe, expect, it } from "vitest";
import {
  acceptDictationSegment,
  analyzeDictationCleanup,
  appendDictationSegment,
  applyDictationCleanup,
  applyDictationError,
  beginDictationProcessing,
  buildDictationCommit,
  chooseDictationAlternate,
  cleanConfidence,
  createDictationSession,
  describeDictationAvailability,
  dictationCorrectionQueue,
  dictationConfidenceLevel,
  dictationErrorCopy,
  dictationSegmentFlags,
  dictationStoreKey,
  dictationSummary,
  DictationPrivacyError,
  DictationSessionStore,
  discardDictationSession,
  editDictationSegment,
  finishDictationCapture,
  isDictationSegmentFlagged,
  keepRawDictationSegment,
  markDictationCommitted,
  normalizeDictationSession,
  parseDictationSession,
  redictateDictationSegment,
  removeDictationSegment,
  serializeDictationSession,
  startDictationListening,
  DICTATION_COPY,
  type DictationSegmentInput,
  type DictationSession,
} from "../src/foundation/dictation";
import { createMemoryFoundationStore } from "../src/foundation/migrations";

const T0 = Date.UTC(2026, 11, 28, 17);

function session(overrides: Partial<DictationSession> = {}): DictationSession {
  return {
    ...createDictationSession(
      { id: "d-1", documentId: "doc-1", source: "platform-speech" },
      T0,
    ),
    ...overrides,
  };
}

function captured(
  segments: DictationSegmentInput[],
  overrides: Partial<DictationSession> = {},
): DictationSession {
  let state = startDictationListening(session(overrides), T0);
  segments.forEach((segment, index) => {
    state = appendDictationSegment(state, segment, T0 + index * 1000);
  });
  return finishDictationCapture(state, T0 + 60_000);
}

/* ---------------- capture lifecycle, no fake ASR ---------------- */

describe("capture lifecycle", () => {
  it("idle -> listening -> processing -> reviewing, raw kept verbatim", () => {
    let state = session();
    expect(state.status).toBe("idle");
    state = startDictationListening(state, T0);
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "  we run the harbor lights  ", confidence: 0.92 },
      T0,
    );
    state = beginDictationProcessing(state, T0);
    expect(state.status).toBe("processing");
    state = finishDictationCapture(state, T0);
    expect(state.status).toBe("reviewing");
    // Raw is verbatim, spaces and all; working text starts equal.
    expect(state.segments[0].rawText).toBe("  we run the harbor lights  ");
    expect(state.segments[0].text).toBe(state.segments[0].rawText);
    expect(state.segments[0].review).toBe("unreviewed");
    expect(state.segments[0].sequence).toBe(0);
  });

  it("finishing with nothing captured is the named no-speech error", () => {
    const state = finishDictationCapture(startDictationListening(session(), T0), T0);
    expect(state.status).toBe("error");
    expect(state.error?.kind).toBe("no-speech");
  });

  it("interim partials update in place; the final settles; duplicate finals refuse", () => {
    let state = startDictationListening(session(), T0);
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "we run the", status: "interim" },
      T0,
    );
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "we run the harbor", status: "interim" },
      T0 + 1,
    );
    expect(state.segments).toHaveLength(1);
    expect(state.segments[0].rawText).toBe("we run the harbor");
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "we run the harbor lights", confidence: 0.9 },
      T0 + 2,
    );
    expect(state.segments[0].status).toBe("final");
    const replay = appendDictationSegment(
      state,
      { id: "s1", rawText: "something else entirely" },
      T0 + 3,
    );
    expect(replay).toBe(state); // replayed callback cannot double-capture
  });

  it("a writer correction on interim words survives later partials", () => {
    let state = startDictationListening(session(), T0);
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "their coming home", status: "interim" },
      T0,
    );
    state = editDictationSegment(state, "s1", "they're coming home", T0 + 1);
    state = appendDictationSegment(
      state,
      { id: "s1", rawText: "their coming home tonight", status: "interim" },
      T0 + 2,
    );
    expect(state.segments[0].text).toBe("they're coming home");
    expect(state.segments[0].rawText).toBe("their coming home tonight");
  });

  it("manual entry is a first-class source with unknown confidence", () => {
    const state = captured(
      [{ id: "s1", rawText: "typed line, no service involved" }],
      { source: "manual-entry" },
    );
    expect(state.segments[0].source).toBe("manual-entry");
    expect(state.segments[0].confidence).toBeNull();
    expect(dictationConfidenceLevel(state.segments[0].confidence)).toBe("unknown");
  });

  it("committed and discarded sessions are terminal history", () => {
    const reviewed = captured([{ id: "s1", rawText: "a line", confidence: 0.95 }]);
    const committed = markDictationCommitted(reviewed, T0);
    expect(committed.status).toBe("committed");
    expect(startDictationListening(committed, T0)).toBe(committed);
    expect(appendDictationSegment(committed, { id: "s2", rawText: "late" }, T0)).toBe(
      committed,
    );
    expect(editDictationSegment(committed, "s1", "changed", T0)).toBe(committed);
    const discarded = discardDictationSession(reviewed, T0);
    expect(discardDictationSession(discarded, T0)).toBe(discarded);
    expect(markDictationCommitted(discarded, T0)).toBe(discarded);
  });

  it("removing a segment re-sequences spoken order", () => {
    let state = captured([
      { id: "a", rawText: "one", confidence: 0.9 },
      { id: "b", rawText: "two", confidence: 0.9 },
      { id: "c", rawText: "three", confidence: 0.9 },
    ]);
    state = removeDictationSegment(state, "b", T0);
    expect(state.segments.map((s) => [s.id, s.sequence])).toEqual([
      ["a", 0],
      ["c", 1],
    ]);
    expect(removeDictationSegment(state, "missing", T0)).toBe(state);
  });
});

/* ---------------- confidence flags: reported only ---------------- */

describe("confidence flags", () => {
  it("levels come from the reported figure; missing is unknown, never guessed", () => {
    expect(dictationConfidenceLevel(0.95)).toBe("high");
    expect(dictationConfidenceLevel(0.85)).toBe("high");
    expect(dictationConfidenceLevel(0.7)).toBe("medium");
    expect(dictationConfidenceLevel(0.6)).toBe("medium");
    expect(dictationConfidenceLevel(0.59)).toBe("low");
    expect(dictationConfidenceLevel(0)).toBe("low");
    expect(dictationConfidenceLevel(null)).toBe("unknown");
    // A percentage or junk is not reinterpreted into a claim.
    expect(cleanConfidence(92)).toBeNull();
    expect(cleanConfidence(Number.NaN)).toBeNull();
    expect(cleanConfidence("0.9")).toBeNull();
    expect(cleanConfidence(0.9)).toBe(0.9);
  });

  it("custom thresholds apply; invalid ones fall back to defaults", () => {
    expect(dictationConfidenceLevel(0.7, { lowBelow: 0.75 })).toBe("low");
    expect(dictationConfidenceLevel(0.7, { lowBelow: 2 })).toBe("medium");
    expect(dictationConfidenceLevel(0.9, { highAtOrAbove: 0.95 })).toBe("medium");
  });

  it("flags describe what to look at; flagged means low, unknown, or interim", () => {
    const state = captured([
      { id: "low", rawText: "harbor nights", confidence: 0.4, alternates: ["harbor lights"] },
      { id: "mid", rawText: "steady line", confidence: 0.7 },
      { id: "none", rawText: "no figure given" },
      { id: "part", rawText: "half a tho", status: "interim", confidence: 0.99 },
    ]);
    const byId = new Map(state.segments.map((s) => [s.id, s]));
    const kinds = (id: string) =>
      dictationSegmentFlags(byId.get(id)!).map((flag) => flag.kind);
    expect(kinds("low")).toContain("low-confidence");
    expect(kinds("low")).toContain("has-alternates");
    expect(kinds("mid")).toContain("medium-confidence");
    expect(kinds("none")).toContain("unknown-confidence");
    expect(kinds("part")).toContain("interim");
    expect(isDictationSegmentFlagged(byId.get("low")!)).toBe(true);
    expect(isDictationSegmentFlagged(byId.get("none")!)).toBe(true);
    expect(isDictationSegmentFlagged(byId.get("part")!)).toBe(true);
    expect(isDictationSegmentFlagged(byId.get("mid")!)).toBe(false);
  });

  it("summary averages only reported confidences and reports coverage", () => {
    const state = captured([
      { id: "a", rawText: "one two", confidence: 0.9 },
      { id: "b", rawText: "three", confidence: 0.5 },
      { id: "c", rawText: "four five six" },
    ]);
    const summary = dictationSummary(state);
    expect(summary.segmentCount).toBe(3);
    expect(summary.knownConfidenceCount).toBe(2);
    expect(summary.unknownConfidenceCount).toBe(1);
    expect(summary.lowConfidenceCount).toBe(1);
    expect(summary.meanReportedConfidence).toBe(0.7);
    expect(summary.confidenceCoverage).toBeCloseTo(2 / 3);
    expect(summary.flaggedUnreviewedCount).toBe(2); // low + unknown
    expect(summary.wordCount).toBe(6);
    expect(summary.label).toMatch(/flagged for your review first/);
    const empty = dictationSummary(session());
    expect(empty.meanReportedConfidence).toBeNull();
    expect(empty.confidenceCoverage).toBe(0);
  });
});

/* ---------------- correction-first queue ---------------- */

describe("correction-first queue", () => {
  it("unreviewed interim/low/unknown first, spoken order within tiers, document order untouched", () => {
    let state = captured([
      { id: "confident", rawText: "settled words", confidence: 0.97 },
      { id: "unknown", rawText: "no figure" },
      { id: "low", rawText: "unsure words", confidence: 0.3 },
      { id: "mid", rawText: "middling words", confidence: 0.72 },
      { id: "part", rawText: "half", status: "interim", confidence: 0.99 },
    ]);
    state = acceptDictationSegment(state, "confident", T0);
    const queue = dictationCorrectionQueue(state);
    expect(queue.map((entry) => entry.segment.id)).toEqual([
      "part",
      "low",
      "unknown",
      "mid",
      "confident", // reviewed goes last even though spoken first
    ]);
    // The queue is a view: segment order is still spoken order.
    expect(state.segments.map((s) => s.id)).toEqual([
      "confident",
      "unknown",
      "low",
      "mid",
      "part",
    ]);
  });

  it("alternates nudge a segment earlier within its tier", () => {
    const state = captured([
      { id: "plain-low", rawText: "aaa", confidence: 0.4 },
      { id: "alt-low", rawText: "bbb", confidence: 0.4, alternates: ["ccc"] },
    ]);
    expect(dictationCorrectionQueue(state).map((e) => e.segment.id)).toEqual([
      "alt-low",
      "plain-low",
    ]);
  });
});

/* ---------------- descriptive cleanup ---------------- */

describe("descriptive cleanup proposals", () => {
  it("describes mechanics without touching voice: slang, dialect, contractions stand", () => {
    const text = "Y'all ain't tryna hear it, cuz we been running";
    const proposals = analyzeDictationCleanup(text, { terminalPunctuation: false });
    expect(proposals).toEqual([]);
  });

  it("proposes whitespace, capitalization, and terminal punctuation as spans", () => {
    const text = "  we run  the harbor lights";
    const proposals = analyzeDictationCleanup(text);
    const kinds = proposals.map((p) => p.kind);
    expect(kinds).toContain("whitespace");
    expect(kinds).toContain("capitalization");
    expect(kinds).toContain("terminal-punctuation");
    for (const proposal of proposals) {
      expect(text.slice(proposal.start, proposal.end)).toBe(proposal.before);
      expect(proposal.description.length).toBeGreaterThan(10);
    }
    // Analysis alone changed nothing.
    expect(text).toBe("  we run  the harbor lights");
  });

  it("repeated words and fillers are proposals with the keep-it caveat", () => {
    const proposals = analyzeDictationCleanup("um the the lights uh stay on", {
      terminalPunctuation: false,
      capitalization: false,
    });
    const repeated = proposals.find((p) => p.kind === "repeated-word");
    expect(repeated?.after).toBe("the");
    expect(repeated?.description).toMatch(/rhythm/);
    const fillers = proposals.filter((p) => p.kind === "filler");
    expect(fillers.map((p) => p.before.trim())).toEqual(["um", "uh"]);
    // "like" is voice, never a filler proposal.
    expect(
      analyzeDictationCleanup("like we never left, you know", {
        terminalPunctuation: false,
        capitalization: false,
      }).filter((p) => p.kind === "filler"),
    ).toEqual([]);
  });

  it("spoken punctuation commands only when opted in", () => {
    const text = "we run comma then rest new line second bar";
    expect(
      analyzeDictationCleanup(text).some(
        (p) => p.kind === "spoken-punctuation-command",
      ),
    ).toBe(false);
    const opted = analyzeDictationCleanup(text, {
      spokenPunctuationCommands: true,
      terminalPunctuation: false,
    }).filter((p) => p.kind === "spoken-punctuation-command");
    expect(opted.map((p) => p.after)).toEqual([",", "\n"]);
    expect(opted[0].description).toMatch(/only if you said it as a command/);
  });

  it("space before punctuation and missing space after are described", () => {
    const proposals = analyzeDictationCleanup("lights stay on .Next bar", {
      terminalPunctuation: false,
    });
    expect(proposals.map((p) => p.kind)).toContain("space-before-punctuation");
    expect(proposals.map((p) => p.kind)).toContain(
      "missing-space-after-punctuation",
    );
  });

  it("applying accepts only chosen proposals, records it, raw untouched", () => {
    const state = captured([
      { id: "s1", rawText: "  we run the harbor lights", confidence: 0.95 },
    ]);
    const proposals = analyzeDictationCleanup(state.segments[0].text);
    const whitespace = proposals.filter((p) => p.kind === "whitespace");
    const result = applyDictationCleanup(
      state,
      "s1",
      whitespace.map((p) => p.id),
      {},
      T0,
    );
    const segment = result.session.segments[0];
    expect(segment.text).toBe("we run the harbor lights");
    expect(segment.rawText).toBe("  we run the harbor lights");
    expect(segment.review).toBe("corrected");
    expect(segment.corrections.at(-1)?.kind).toBe("cleanup");
    // Capitalization/period were not chosen, so they were not done:
    // punctuation is never silently committed.
    expect(segment.text.endsWith(".")).toBe(false);
    expect(segment.text[0]).toBe("w");
  });

  it("stale and overlapping proposal ids are reported skipped, not dropped", () => {
    const state = captured([
      { id: "s1", rawText: "um we run", confidence: 0.95 },
    ]);
    const proposals = analyzeDictationCleanup(state.segments[0].text, {
      terminalPunctuation: false,
    });
    const filler = proposals.find((p) => p.kind === "filler")!;
    const capital = proposals.find((p) => p.kind === "capitalization")!;
    // Filler span covers "um "; capitalization targets the "u":
    // they overlap, first in reading order wins.
    const result = applyDictationCleanup(
      state,
      "s1",
      [filler.id, capital.id, "whitespace:99:100"],
      { terminalPunctuation: false },
      T0,
    );
    expect(result.applied.map((p) => p.id)).toEqual([filler.id]);
    expect(result.skippedIds).toContain(capital.id);
    expect(result.skippedIds).toContain("whitespace:99:100");
    expect(result.session.segments[0].text).toBe("we run");
  });
});

/* ---------------- writer corrections ---------------- */

describe("writer corrections", () => {
  it("one-tap alternate swaps hearings and reverses", () => {
    let state = captured([
      {
        id: "s1",
        rawText: "harbor nights",
        confidence: 0.4,
        alternates: [{ text: "harbor lights", confidence: 0.35 }],
      },
    ]);
    state = chooseDictationAlternate(state, "s1", 0, T0);
    const segment = state.segments[0];
    expect(segment.text).toBe("harbor lights");
    expect(segment.confidence).toBe(0.35);
    expect(segment.rawText).toBe("harbor nights");
    expect(segment.review).toBe("corrected");
    expect(segment.alternates.map((a) => a.text)).toEqual(["harbor nights"]);
    expect(segment.corrections.at(-1)).toMatchObject({
      kind: "alternate",
      before: "harbor nights",
      after: "harbor lights",
    });
    expect(chooseDictationAlternate(state, "s1", 9, T0)).toBe(state);
  });

  it("manual edit, keep-raw revert, and accept settle review honestly", () => {
    let state = captured([{ id: "s1", rawText: "their coming", confidence: 0.5 }]);
    state = editDictationSegment(state, "s1", "they're coming", T0);
    expect(state.segments[0].review).toBe("corrected");
    state = keepRawDictationSegment(state, "s1", T0);
    expect(state.segments[0].text).toBe("their coming");
    expect(state.segments[0].review).toBe("kept-raw");
    expect(state.segments[0].corrections.map((c) => c.kind)).toEqual([
      "manual-edit",
      "revert-to-raw",
    ]);
    // Accepting an interim segment settles it as final, recorded.
    let interim = captured([
      { id: "p", rawText: "salvage words", status: "interim" },
    ]);
    interim = acceptDictationSegment(interim, "p", T0);
    expect(interim.segments[0].status).toBe("final");
    expect(interim.segments[0].review).toBe("accepted");
    expect(interim.segments[0].corrections.at(-1)?.kind).toBe("accept-interim");
  });

  it("re-dictating a line resets review and keeps the old raw in history", () => {
    let state = captured([
      { id: "s1", rawText: "garbled first try", confidence: 0.3 },
      { id: "s2", rawText: "second line", confidence: 0.95 },
    ]);
    state = acceptDictationSegment(state, "s1", T0);
    state = redictateDictationSegment(
      state,
      "s1",
      { rawText: "clear second try", confidence: 0.88 },
      T0,
    );
    const segment = state.segments[0];
    expect(segment.rawText).toBe("clear second try");
    expect(segment.review).toBe("unreviewed");
    expect(segment.corrections.at(-1)).toMatchObject({
      kind: "re-dictation",
      before: "garbled first try",
      after: "clear second try",
    });
    expect(state.segments[1].rawText).toBe("second line");
  });
});

/* ---------------- commit: overwrite-impossible ---------------- */

describe("commit", () => {
  const reviewed = () => {
    let state = captured([
      { id: "a", rawText: "we run the harbor lights", confidence: 0.95 },
      { id: "b", rawText: "till the morning", confidence: 0.93 },
    ]);
    state = acceptDictationSegment(state, "a", T0);
    state = acceptDictationSegment(state, "b", T0);
    return state;
  };

  it("insert and append only add text, in spoken order, cleanup not folded in", () => {
    const state = reviewed();
    const insert = buildDictationCommit(state, {
      mode: "insert",
      documentText: "before after",
      cursorOffset: 7,
    });
    expect(insert.ok).toBe(true);
    if (insert.ok) {
      expect(insert.insertText).toBe(
        "we run the harbor lights till the morning",
      );
      expect(insert.resultingText).toBe(
        "before we run the harbor lights till the morningafter",
      );
      // No silent capitalization or terminal period was added.
      expect(insert.insertText.endsWith(".")).toBe(false);
      expect(insert.warnings.join(" ")).toMatch(/cleanup suggestion/);
    }
    const append = buildDictationCommit(state, {
      mode: "append",
      documentText: "hook:",
      separator: "\n",
    });
    expect(append.ok).toBe(true);
    if (append.ok) {
      expect(append.resultingText).toBe(
        "hook:\nwe run the harbor lights\ntill the morning",
      );
    }
  });

  it("replace-selection needs explicit accept and the exact seen text", () => {
    const state = reviewed();
    const documentText = "old placeholder line";
    const noAccept = buildDictationCommit(state, {
      mode: "replace-selection",
      documentText,
      selectionStart: 4,
      selectionEnd: 15,
      expectedSelectionText: "placeholder",
    });
    expect(noAccept.ok).toBe(false);
    if (!noAccept.ok) expect(noAccept.errors.join(" ")).toMatch(/explicit accept/);

    const stale = buildDictationCommit(state, {
      mode: "replace-selection",
      documentText,
      selectionStart: 4,
      selectionEnd: 15,
      expectedSelectionText: "something else",
      acceptReplace: true,
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.errors.join(" ")).toMatch(/changed since/);

    const accepted = buildDictationCommit(state, {
      mode: "replace-selection",
      documentText,
      selectionStart: 4,
      selectionEnd: 15,
      expectedSelectionText: "placeholder",
      acceptReplace: true,
    });
    expect(accepted.ok).toBe(true);
    if (accepted.ok) {
      expect(accepted.resultingText).toBe(
        "old we run the harbor lights till the morning line",
      );
    }
  });

  it("flagged unreviewed segments block commit until reviewed or explicitly accepted", () => {
    const state = captured([
      { id: "a", rawText: "unsure words", confidence: 0.3 },
      { id: "b", rawText: "no figure at all" },
      { id: "c", rawText: "middling", confidence: 0.7 },
    ]);
    const blocked = buildDictationCommit(state, { mode: "append" });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.errors.join(" ")).toMatch(/2 flagged segments/);
      expect(blocked.warnings.join(" ")).toMatch(/middling/);
    }
    const overridden = buildDictationCommit(state, {
      mode: "append",
      acceptFlaggedUnreviewed: true,
    });
    expect(overridden.ok).toBe(true);
    if (overridden.ok) {
      expect(overridden.warnings.join(" ")).toMatch(/at your direction/);
    }
    // Reviewing the flagged pair unblocks without any override.
    let fixed = acceptDictationSegment(state, "a", T0);
    fixed = keepRawDictationSegment(fixed, "b", T0);
    expect(buildDictationCommit(fixed, { mode: "append" }).ok).toBe(true);
  });

  it("interim blocks commit; explicit exclusion leaves it uncommitted", () => {
    const state = captured([
      { id: "a", rawText: "finished line", confidence: 0.95 },
      { id: "p", rawText: "half a tho", status: "interim", confidence: 0.9 },
    ]);
    const accepted = acceptDictationSegment(state, "a", T0);
    expect(buildDictationCommit(accepted, { mode: "append" }).ok).toBe(false);
    const excluded = buildDictationCommit(accepted, {
      mode: "append",
      excludeInterim: true,
    });
    expect(excluded.ok).toBe(true);
    if (excluded.ok) {
      expect(excluded.insertText).toBe("finished line");
      expect(excluded.excludedInterimIds).toEqual(["p"]);
    }
  });

  it("empty sessions and bad caret positions refuse plainly", () => {
    expect(buildDictationCommit(session(), { mode: "append" }).ok).toBe(false);
    const badCaret = buildDictationCommit(reviewed(), {
      mode: "insert",
      documentText: "short",
      cursorOffset: 99,
    });
    expect(badCaret.ok).toBe(false);
  });
});

/* ---------------- errors + availability honesty ---------------- */

describe("named errors and availability", () => {
  it("every error is named, preserves captured text, and says what next", () => {
    const kinds = [
      "no-speech",
      "permission-denied",
      "service-unavailable-offline",
      "service-error",
      "interrupted",
      "cancelled",
    ] as const;
    for (const kind of kinds) {
      const copy = dictationErrorCopy(kind);
      expect(copy.title.length).toBeGreaterThan(3);
      expect(copy.body).toMatch(/kept|works/);
      expect(copy.preservesCapturedText).toBe(true);
    }
    expect(dictationErrorCopy("permission-denied").retryable).toBe(false);
    expect(dictationErrorCopy("no-speech").retryable).toBe(true);

    const state = captured([{ id: "a", rawText: "kept words", confidence: 0.9 }]);
    const errored = applyDictationError(state, "interrupted", T0);
    expect(errored.status).toBe("error");
    expect(errored.segments).toEqual(state.segments);
    // Listening can resume from an error, segments intact.
    const resumed = startDictationListening(errored, T0);
    expect(resumed.status).toBe("listening");
    expect(resumed.error).toBeNull();
    expect(resumed.segments).toHaveLength(1);
  });

  it("availability never upgrades unknown into a promise; manual entry always works", () => {
    const unknown = describeDictationAvailability({
      platformSpeech: "unknown",
      permission: "granted",
    });
    expect(unknown.status).toBe("unknown");
    expect(unknown.canDictate).toBe(false);
    expect(unknown.canEnterTranscriptManually).toBe(true);

    expect(
      describeDictationAvailability({
        platformSpeech: "unavailable",
        permission: "granted",
      }).status,
    ).toBe("unavailable");
    expect(
      describeDictationAvailability({
        platformSpeech: "available",
        permission: "denied",
      }).status,
    ).toBe("permission-denied");
    expect(
      describeDictationAvailability({
        platformSpeech: "available",
        permission: "granted",
        requiresNetwork: true,
        online: false,
      }).status,
    ).toBe("offline");
    expect(
      describeDictationAvailability({
        platformSpeech: "available",
        permission: "not-requested",
      }).status,
    ).toBe("needs-permission");
    const ready = describeDictationAvailability({
      platformSpeech: "available",
      permission: "granted",
      requiresNetwork: true,
      online: true,
    });
    expect(ready.status).toBe("ready");
    expect(ready.canDictate).toBe(true);
    expect(ready.detail).toMatch(/device's speech service/);
  });

  it("copy makes no accuracy claims and names the real source", () => {
    const copy = [
      DICTATION_COPY.title,
      DICTATION_COPY.body,
      DICTATION_COPY.manualEntryLabel,
      DICTATION_COPY.confidenceNote,
      ...(
        [
          "no-speech",
          "permission-denied",
          "service-unavailable-offline",
          "service-error",
          "interrupted",
          "cancelled",
        ] as const
      ).flatMap((kind) => {
        const entry = dictationErrorCopy(kind);
        return [entry.title, entry.body];
      }),
    ];
    for (const line of copy) {
      expect(line, line).not.toMatch(
        /\b(accurate|accuracy|perfect|flawless|error-free)\b/i,
      );
      expect(line, line).not.toMatch(/\d+\s*%/);
    }
    expect(DICTATION_COPY.body).toMatch(/does not transcribe audio/);
  });
});

/* ---------------- normalization, store, privacy ---------------- */

describe("normalization + persistence", () => {
  it("corrupt input degrades without throwing; no id means no session", () => {
    expect(normalizeDictationSession(null)).toBeNull();
    expect(normalizeDictationSession({ segments: [] })).toBeNull();
    expect(parseDictationSession("{not json").session).toBeNull();
    expect(parseDictationSession(null).session).toBeNull();
    const recovered = normalizeDictationSession({
      id: "d-9",
      status: "bogus",
      source: "carrier-pigeon",
      segments: [
        { id: "a", rawText: "kept", confidence: 42, startMs: 500, endMs: 100 },
        { id: "a", rawText: "duplicate" },
        { rawText: "no id" },
        "junk",
      ],
    });
    expect(recovered?.status).toBe("reviewing");
    expect(recovered?.source).toBe("manual-entry");
    expect(recovered?.segments).toHaveLength(1);
    expect(recovered?.segments[0].confidence).toBeNull(); // 42 is not a figure
    expect(recovered?.segments[0].startMs).toBeNull(); // impossible timing dropped
    expect(recovered?.segments[0].rawText).toBe("kept");
  });

  it("alternates dedupe against the hearing and cap; timing kept when sane", () => {
    const state = captured([
      {
        id: "a",
        rawText: "harbor lights",
        confidence: 0.8,
        alternates: ["harbor lights", "harbor nights", "harbor nights", ""],
        startMs: 1000,
        endMs: 2400,
      },
    ]);
    expect(state.segments[0].alternates.map((a) => a.text)).toEqual([
      "harbor nights",
    ]);
    expect(state.segments[0].startMs).toBe(1000);
    expect(state.segments[0].endMs).toBe(2400);
  });

  it("unknown fields from a newer build survive a store round-trip", () => {
    const store = createMemoryFoundationStore({
      [dictationStoreKey("d-1")]: JSON.stringify({
        ...session(),
        futureField: { kept: true },
      }),
    });
    const sessions = new DictationSessionStore(store);
    const loaded = sessions.load("d-1");
    expect(loaded?.id).toBe("d-1");
    sessions.save(loaded!);
    const raw = JSON.parse(store.snapshot()[dictationStoreKey("d-1")]) as Record<
      string,
      unknown
    >;
    expect(raw.futureField).toEqual({ kept: true });
    sessions.clear("d-1");
    expect(sessions.load("d-1")).toBeNull();
  });

  it("plaintext refuses private sessions; envelope accepts; load will not leak", () => {
    const state = captured(
      [{ id: "a", rawText: "a private dictated line", confidence: 0.9 }],
      { isPrivate: true },
    );
    expect(() => serializeDictationSession(state, "plaintext")).toThrow(
      DictationPrivacyError,
    );
    expect(serializeDictationSession(state, "private-envelope")).toContain(
      "a private dictated line",
    );
    const plaintext = new DictationSessionStore(createMemoryFoundationStore());
    expect(() => plaintext.save(state)).toThrow(DictationPrivacyError);

    const backing = createMemoryFoundationStore({
      [dictationStoreKey(state.id)]: serializeDictationSession(
        state,
        "private-envelope",
      ),
    });
    expect(new DictationSessionStore(backing).load(state.id)).toBeNull();
    const envelope = new DictationSessionStore(backing, "private-envelope");
    expect(envelope.load(state.id)?.segments[0].rawText).toBe(
      "a private dictated line",
    );
  });
});
