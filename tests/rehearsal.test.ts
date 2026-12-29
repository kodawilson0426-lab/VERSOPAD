// Wave 2 lane 4 — rehearsal/memory mode: chunking, progressive
// hiding, cue -> recall -> reveal flow, backward-from-performance
// spacing, and the no-penalty-queue guarantees. Pure logic, exact
// fixtures, local-calendar dates so results hold in any timezone.
import { describe, expect, it } from "vitest";
import { CreativeError } from "../src/creative/core";
import {
  buildSessionQueue,
  chunkForRehearsal,
  createRehearsalSession,
  currentPrompt,
  estimateSessionMinutes,
  initialChunkState,
  maskRehearsalText,
  nextChunkSessionAt,
  nextHidingLevel,
  nextSlot,
  planRehearsalSchedule,
  recomputeRehearsalSchedule,
  recordChunkOutcome,
  rehearsalProgress,
  rehearsalReducer,
  rehearsalScheduleSummary,
  upcomingSlots,
  type RehearsalSchedule,
} from "../src/creative/rehearsal";

/** Local date at 10:00, so calendar-day math is timezone-stable. */
const day = (month: number, date: number, hour = 10) =>
  new Date(2027, month, date, hour).getTime();
const DAY = 86_400_000;
const offsets = (s: RehearsalSchedule) =>
  s.slots.map((slot) => Math.round((slot.at - s.startAt) / DAY));

const LYRICS = [
  "[Verse 1]",
  "I was counting streetlights on the walk back home",
  "every shadow knew my name by heart",
  "pocket full of nothing but a borrowed phone",
  "and a promise I was tearing apart",
  "",
  "[Chorus]",
  "push and push till the morning breaks",
  "push and push whatever it takes",
].join("\n");

describe("chunkForRehearsal — lyrics", () => {
  it("treats bracket headers as labels, not memorized text", () => {
    const chunks = chunkForRehearsal(LYRICS);
    expect(chunks).toHaveLength(2);
    expect(chunks[0].label).toBe("Verse 1");
    expect(chunks[0].lines).toHaveLength(4);
    expect(chunks[0].text).not.toContain("[Verse");
    expect(chunks[1].label).toBe("Chorus");
    expect(chunks[1].groupIndex).toBe(1);
  });

  it("cues each chunk with the tail of the previous line", () => {
    const chunks = chunkForRehearsal(LYRICS);
    expect(chunks[0].cue).toBe("Verse 1");
    expect(chunks[1].cue).toBe("… a promise I was tearing apart");
  });

  it("packs to the line budget and splits long stanzas in order", () => {
    const text = Array.from({ length: 10 }, (_, i) => `line number ${i}`).join("\n");
    const chunks = chunkForRehearsal(text, { maxLinesPerChunk: 4 });
    expect(chunks.map((c) => c.lines.length)).toEqual([4, 4, 2]);
    expect(chunks.map((c) => c.index)).toEqual([0, 1, 2]);
    expect(chunks[2].sourceStartLine).toBe(8);
    expect(chunks[2].sourceEndLine).toBe(10);
  });

  it("packs to the word budget", () => {
    const line = "one two three four five six seven eight nine ten";
    const chunks = chunkForRehearsal(`${line}\n${line}\n${line}`, {
      maxWordsPerChunk: 25,
    });
    expect(chunks.map((c) => c.wordCount)).toEqual([20, 10]);
  });

  it("splits a single over-long line at clause boundaries", () => {
    const line =
      "I kept running through the static and the rain, " +
      "chasing every echo down a dead-end lane, " +
      "holding on to nothing but the sound of your name";
    const chunks = chunkForRehearsal(line, { maxWordsPerChunk: 10 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.wordCount).toBeLessThanOrEqual(10);
    expect(chunks.map((c) => c.text).join(" ")).toContain("dead-end lane");
  });

  it("gives deterministic ids; edited text gets a fresh id", () => {
    const a = chunkForRehearsal(LYRICS);
    const b = chunkForRehearsal(LYRICS);
    expect(a.map((c) => c.id)).toEqual(b.map((c) => c.id));
    const edited = chunkForRehearsal(LYRICS.replace("streetlights", "headlights"));
    expect(edited[0].id).not.toBe(a[0].id);
    expect(edited[1].id).toBe(a[1].id);
  });

  it("supports first-words, label, and none cue styles", () => {
    expect(chunkForRehearsal(LYRICS, { cueStyle: "first-words" })[1].cue).toBe(
      "push and …",
    );
    expect(chunkForRehearsal(LYRICS, { cueStyle: "label" })[1].cue).toBe("Chorus");
    expect(chunkForRehearsal(LYRICS, { cueStyle: "none" })[1].cue).toBe("");
  });

  it("handles empty, blank-only, and CRLF input", () => {
    expect(chunkForRehearsal("")).toEqual([]);
    expect(chunkForRehearsal("\n\n  \n")).toEqual([]);
    const chunks = chunkForRehearsal("first line\r\nsecond line\r\n");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].lines).toEqual(["first line", "second line"]);
  });

  it("recognizes bare section headers without eating lyric lines", () => {
    const chunks = chunkForRehearsal(
      "Chorus\nwe sing it loud\nChorus of angels singing low",
    );
    expect(chunks).toHaveLength(1);
    expect(chunks[0].label).toBe("Chorus");
    expect(chunks[0].lines).toEqual([
      "we sing it loud",
      "Chorus of angels singing low",
    ]);
  });
});

describe("chunkForRehearsal — monologue", () => {
  const MONOLOGUE = [
    "MARA",
    "(barely above a whisper)",
    "I counted the doors on my way out. There were nine. " +
      "I remember because I named every one of them after a year I wasted.",
    "",
    "MARA",
    "So no. I am not going back through any of them.",
  ].join("\n");

  it("treats speaker labels and stage directions as label/context", () => {
    const chunks = chunkForRehearsal(MONOLOGUE, { mode: "monologue" });
    expect(chunks[0].label).toBe("MARA");
    expect(chunks[0].context).toBe("(barely above a whisper)");
    expect(chunks[0].text).not.toContain("whisper");
    expect(chunks[0].text).not.toContain("MARA");
  });

  it("splits paragraphs into sentences and packs to the budget", () => {
    const chunks = chunkForRehearsal(MONOLOGUE, {
      mode: "monologue",
      maxWordsPerChunk: 12,
    });
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) expect(chunk.wordCount).toBeLessThanOrEqual(12);
    const all = chunks.map((c) => c.text).join(" ");
    expect(all).toContain("There were nine.");
    expect(all).toContain("not going back");
  });

  it("does not split sentences on decimals", () => {
    const chunks = chunkForRehearsal("It cost 3.5 dollars. I paid it anyway.", {
      mode: "monologue",
      maxLinesPerChunk: 1,
    });
    expect(chunks.map((c) => c.text)).toEqual([
      "It cost 3.5 dollars.",
      "I paid it anyway.",
    ]);
  });

  it("keeps a scene heading as the governing label", () => {
    const chunks = chunkForRehearsal(
      "INT. STAIRWELL - NIGHT\nThe light has been out for weeks.",
      { mode: "monologue" },
    );
    expect(chunks[0].label).toBe("INT. STAIRWELL - NIGHT");
    expect(chunks[0].lines).toEqual(["The light has been out for weeks."]);
  });
});

describe("progressive hiding", () => {
  it("masks at each level without leaking word length at cue-only", () => {
    const text = "push and push\ntill morning";
    expect(maskRehearsalText(text, "full")).toBe(text);
    expect(maskRehearsalText(text, "first-words")).toBe("push …\ntill …");
    expect(maskRehearsalText(text, "first-letters")).toBe(
      "p··· a·· p···\nt··· m······",
    );
    expect(maskRehearsalText("a extraordinary", "cue-only")).toBe("••• •••");
  });

  it("keeps sentence punctuation as phrasing while masking", () => {
    expect(maskRehearsalText("Wait. Really?", "cue-only")).toBe("•••. •••?");
  });

  it("steps hiding by outcome, clamped at both ends", () => {
    expect(nextHidingLevel("first-words", "recalled")).toBe("first-letters");
    expect(nextHidingLevel("first-words", "partial")).toBe("first-words");
    expect(nextHidingLevel("first-words", "not-yet")).toBe("full");
    expect(nextHidingLevel("cue-only", "recalled")).toBe("cue-only");
    expect(nextHidingLevel("full", "not-yet")).toBe("full");
  });
});

describe("planRehearsalSchedule — spacing rule fixtures", () => {
  it("30 days out at 15%: gap 5, sessions every 5 days, dress last", () => {
    const s = planRehearsalSchedule({ startAt: day(0, 1), performanceAt: day(0, 31) });
    expect(s.status).toBe("scheduled");
    expect(s.retentionDays).toBe(30);
    expect(s.gapDays).toBe(5);
    expect(offsets(s)).toEqual([0, 5, 10, 15, 20, 25]);
    expect(s.slots.map((slot) => slot.kind)).toEqual([
      "learn", "retrieve", "retrieve", "retrieve", "retrieve", "dress",
    ]);
    expect(s.slots[s.slots.length - 1].daysBeforePerformance).toBe(5);
    for (const slot of s.slots.slice(1)) {
      expect(slot.gapDaysFromPrevious).toBe(5);
    }
  });

  it("14 days out: gap 2; 7 days out: daily; final gap follows the rule", () => {
    const two = planRehearsalSchedule({ startAt: day(0, 1), performanceAt: day(0, 15) });
    expect(two.gapDays).toBe(2);
    expect(offsets(two)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    const one = planRehearsalSchedule({ startAt: day(0, 1), performanceAt: day(0, 8) });
    expect(one.gapDays).toBe(1);
    expect(offsets(one)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(one.slots[one.slots.length - 1].daysBeforePerformance).toBe(1);
  });

  it("clamps the ratio into the 10-20% evidence range", () => {
    const low = planRehearsalSchedule({
      startAt: day(0, 1), performanceAt: day(0, 31), gapRatio: 0.01,
    });
    expect(low.gapRatio).toBe(0.1);
    expect(low.gapDays).toBe(3);
    const high = planRehearsalSchedule({
      startAt: day(0, 1), performanceAt: day(0, 31), gapRatio: 0.9,
    });
    expect(high.gapRatio).toBe(0.2);
    expect(high.gapDays).toBe(6);
    expect(offsets(high)).toEqual([0, 6, 12, 18, 24]);
  });

  it("caps the gap at 21 days on long horizons", () => {
    const s = planRehearsalSchedule({
      startAt: day(0, 1), performanceAt: new Date(2027, 6, 1, 10).getTime(),
    });
    expect(s.gapDays).toBe(21);
    expect(s.slots.length).toBeGreaterThan(5);
    for (const slot of s.slots.slice(1)) {
      expect(slot.gapDaysFromPrevious).toBeLessThanOrEqual(21);
    }
  });

  it("suggests progressively less scaffold across the cadence", () => {
    const s = planRehearsalSchedule({ startAt: day(0, 1), performanceAt: day(0, 31) });
    expect(s.slots[0].suggestedHiding).toBe("first-words");
    expect(s.slots[s.slots.length - 1].suggestedHiding).toBe("cue-only");
  });

  it("same-day performance gets one warm-up; passed gets a neutral empty", () => {
    const sameDay = planRehearsalSchedule({
      startAt: day(0, 10, 9), performanceAt: day(0, 10, 20),
    });
    expect(sameDay.status).toBe("same-day");
    expect(sameDay.slots).toHaveLength(1);
    expect(sameDay.slots[0].kind).toBe("warm-up");

    const passed = planRehearsalSchedule({
      startAt: day(0, 10), performanceAt: day(0, 3),
    });
    expect(passed.status).toBe("performance-passed");
    expect(passed.slots).toEqual([]);
  });

  it("accepts Date and ISO-string inputs; rejects invalid dates", () => {
    const s = planRehearsalSchedule({
      startAt: new Date(day(0, 1)),
      performanceAt: new Date(day(0, 15)).toISOString(),
    });
    expect(s.retentionDays).toBe(14);
    expect(() =>
      planRehearsalSchedule({ startAt: "not a date", performanceAt: day(0, 15) }),
    ).toThrow(CreativeError);
    expect(() =>
      planRehearsalSchedule({
        startAt: day(0, 1), performanceAt: day(0, 15), gapRatio: NaN,
      }),
    ).toThrow(CreativeError);
  });

  it("summary language is neutral — no score, streak, or overdue talk", () => {
    const s = planRehearsalSchedule({ startAt: day(0, 1), performanceAt: day(0, 31) });
    const summary = rehearsalScheduleSummary(s);
    expect(summary).toContain("6 rehearsal sessions");
    expect(summary.toLowerCase()).not.toMatch(
      /overdue|penalty|score|streak|fail|behind|missed/,
    );
    const passed = planRehearsalSchedule({ startAt: day(0, 10), performanceAt: day(0, 3) });
    expect(rehearsalScheduleSummary(passed).toLowerCase()).not.toMatch(
      /overdue|penalty|score|streak|fail/,
    );
  });
});

describe("no penalty queues — missed days", () => {
  const schedule = planRehearsalSchedule({
    startAt: day(0, 1),
    performanceAt: day(0, 31),
  });

  it("upcoming slots drop past days without labelling anything overdue", () => {
    const upcoming = upcomingSlots(schedule, day(0, 12));
    expect(upcoming.map((s) => s.index)).toEqual([3, 4, 5]);
    expect(nextSlot(schedule, day(0, 12))?.at).toBe(day(0, 16));
  });

  it("a slot earlier today still counts as today's session", () => {
    expect(nextSlot(schedule, day(0, 16, 21))?.at).toBe(day(0, 16));
    expect(nextSlot(schedule, day(0, 17))?.at).toBe(day(0, 21));
  });

  it("recomputing after missed days re-applies spacing to what remains", () => {
    // Missed the Jan 6 and Jan 11 sessions; back on Jan 13.
    const recomputed = recomputeRehearsalSchedule(schedule, day(0, 13));
    expect(recomputed.status).toBe("scheduled");
    expect(recomputed.retentionDays).toBe(18);
    expect(recomputed.gapDays).toBe(3); // round(18 * 0.15)
    expect(offsets(recomputed)).toEqual([0, 3, 6, 9, 12, 15]);
    // No catch-up pile: every slot is today or later, gaps stay >= 1.
    for (const slot of recomputed.slots) expect(slot.at).toBeGreaterThanOrEqual(day(0, 13));
    for (const slot of recomputed.slots.slice(1)) {
      expect(slot.gapDaysFromPrevious).toBeGreaterThanOrEqual(1);
    }
  });

  it("recomputing before the first slot leaves the schedule unchanged", () => {
    const future = planRehearsalSchedule({
      startAt: day(0, 10),
      performanceAt: day(1, 9),
    });
    const recomputed = recomputeRehearsalSchedule(future, day(0, 5));
    expect(recomputed.slots.map((s) => s.at)).toEqual(future.slots.map((s) => s.at));
  });

  it("recomputing after the performance is a neutral empty state", () => {
    const recomputed = recomputeRehearsalSchedule(schedule, day(1, 5));
    expect(recomputed.status).toBe("performance-passed");
    expect(recomputed.slots).toEqual([]);
  });
});

describe("per-chunk state and session queue", () => {
  const schedule = planRehearsalSchedule({
    startAt: day(0, 1),
    performanceAt: day(0, 31),
  }); // slots Jan 1, 6, 11, 16, 21, 26
  const chunks = chunkForRehearsal(LYRICS);

  it("every outcome lands on the same next scheduled slot", () => {
    const base = initialChunkState(chunks[0].id, "first-letters");
    for (const outcome of ["recalled", "partial", "not-yet"] as const) {
      const next = recordChunkOutcome(base, outcome, day(0, 6), schedule);
      expect(next.nextAt).toBe(day(0, 11));
      expect(next.practiceCount).toBe(1);
      expect(next.lastOutcome).toBe(outcome);
    }
    // Only the scaffold differs: more hiding, hold, more support.
    expect(recordChunkOutcome(base, "recalled", day(0, 6), schedule).hidingLevel)
      .toBe("cue-only");
    expect(recordChunkOutcome(base, "partial", day(0, 6), schedule).hidingLevel)
      .toBe("first-letters");
    expect(recordChunkOutcome(base, "not-yet", day(0, 6), schedule).hidingLevel)
      .toBe("first-words");
  });

  it("after the last slot the performance itself is next — no extra queue", () => {
    const next = recordChunkOutcome(
      initialChunkState(chunks[0].id), "not-yet", day(0, 26), schedule,
    );
    expect(next.nextAt).toBeUndefined();
  });

  it("without a schedule, the next session is one gap out", () => {
    const next = recordChunkOutcome(
      initialChunkState(chunks[0].id), "recalled", day(0, 6),
    );
    expect(next.nextAt).toBe(day(0, 8));
  });

  it("queue: new + due chunks in performance order, capped without penalty", () => {
    const many = chunkForRehearsal(
      Array.from({ length: 30 }, (_, i) => `bar ${i} of the verse`).join("\n"),
      { maxLinesPerChunk: 1 },
    );
    const queue = buildSessionQueue(many, [], day(0, 1), { maxChunks: 10 });
    expect(queue.chunks).toHaveLength(10);
    expect(queue.totalEligible).toBe(30);
    expect(queue.deferredCount).toBe(20);
    expect(queue.chunks[0].index).toBe(0);
  });

  it("queue excludes chunks scheduled for a future session", () => {
    const states = [
      { ...initialChunkState(chunks[0].id), practiceCount: 1, nextAt: day(0, 11) },
      { ...initialChunkState(chunks[1].id), practiceCount: 1, nextAt: day(0, 6) },
    ];
    const queue = buildSessionQueue(chunks, states, day(0, 6));
    expect(queue.chunks.map((c) => c.id)).toEqual([chunks[1].id]);
    // A practiced chunk with no nextAt is done until the performance.
    const done = buildSessionQueue(
      chunks,
      [{ ...initialChunkState(chunks[0].id), practiceCount: 3 }],
      day(0, 20),
    );
    expect(done.chunks.map((c) => c.id)).toEqual([chunks[1].id]);
  });

  it("nextChunkSessionAt finds the earliest future session", () => {
    const states = [
      { ...initialChunkState("a"), practiceCount: 1, nextAt: day(0, 11) },
      { ...initialChunkState("b"), practiceCount: 1, nextAt: day(0, 6) },
      { ...initialChunkState("c"), practiceCount: 1 },
    ];
    expect(nextChunkSessionAt(states, day(0, 7))).toBe(day(0, 11));
    expect(nextChunkSessionAt(states, day(0, 12))).toBeUndefined();
  });

  it("estimates session minutes from word count", () => {
    expect(estimateSessionMinutes([])).toBe(0);
    expect(estimateSessionMinutes(chunks)).toBeGreaterThanOrEqual(1);
  });
});

describe("session flow — cue -> recall -> reveal", () => {
  const chunks = chunkForRehearsal(LYRICS);

  it("withholds the target text until reveal", () => {
    let state = createRehearsalSession(chunks, { hidingLevel: "cue-only" });
    let prompt = currentPrompt(state, chunks);
    expect(prompt?.phase).toBe("cue");
    expect(prompt?.cue).toBe("Verse 1");
    expect(prompt?.revealedText).toBeNull();
    expect(prompt?.displayText).not.toContain("streetlights");

    state = rehearsalReducer(state, { type: "beginRecall" });
    prompt = currentPrompt(state, chunks);
    expect(prompt?.phase).toBe("recall");
    expect(prompt?.revealedText).toBeNull();

    state = rehearsalReducer(state, { type: "reveal" });
    prompt = currentPrompt(state, chunks);
    expect(prompt?.phase).toBe("revealed");
    expect(prompt?.revealedText).toBe(chunks[0].text);
    expect(prompt?.displayText).toBe(chunks[0].text);
  });

  it("enforces the order: no reveal before recall, no mark before reveal", () => {
    const fresh = createRehearsalSession(chunks);
    expect(rehearsalReducer(fresh, { type: "reveal" }).phase).toBe("cue");
    expect(
      rehearsalReducer(fresh, { type: "mark", outcome: "recalled" }).outcomes,
    ).toEqual({});
    const recalling = rehearsalReducer(fresh, { type: "beginRecall" });
    expect(
      rehearsalReducer(recalling, { type: "mark", outcome: "recalled" }).outcomes,
    ).toEqual({});
  });

  it("marks outcomes, advances, and completes; skipping a mark is fine", () => {
    let state = createRehearsalSession(chunks);
    state = rehearsalReducer(state, { type: "beginRecall" });
    state = rehearsalReducer(state, { type: "reveal" });
    state = rehearsalReducer(state, { type: "mark", outcome: "partial" });
    expect(state.outcomes[chunks[0].id]).toBe("partial");
    state = rehearsalReducer(state, { type: "next" });
    expect(state).toMatchObject({ index: 1, phase: "cue" });
    // Move on without marking chunk 2 — nothing is owed.
    state = rehearsalReducer(state, { type: "next" });
    expect(state.phase).toBe("complete");
    expect(currentPrompt(state, chunks)).toBeNull();
    expect(rehearsalProgress(state)).toEqual({
      position: 2, total: 2, remaining: 0, complete: true,
    });
  });

  it("previous and restart reset to the cue phase", () => {
    let state = createRehearsalSession(chunks);
    state = rehearsalReducer(state, { type: "next" });
    state = rehearsalReducer(state, { type: "beginRecall" });
    state = rehearsalReducer(state, { type: "previous" });
    expect(state).toMatchObject({ index: 0, phase: "cue" });
    state = rehearsalReducer(state, { type: "restart" });
    expect(state).toMatchObject({ index: 0, phase: "cue", outcomes: {} });
  });

  it("empty chunk list is an immediately complete session", () => {
    const state = createRehearsalSession([]);
    expect(state.phase).toBe("complete");
    expect(currentPrompt(state, [])).toBeNull();
    expect(rehearsalProgress(state).total).toBe(0);
  });

  it("progress reports position only, never a score", () => {
    const state = createRehearsalSession(chunks);
    expect(rehearsalProgress(state)).toEqual({
      position: 1, total: 2, remaining: 1, complete: false,
    });
    expect(Object.keys(rehearsalProgress(state))).not.toContain("score");
  });
});
