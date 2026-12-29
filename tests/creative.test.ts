// S6 creative systems (M7) — pure-logic tests: snapshots/branching,
// line diff, creative clipboard, idea inbox, fuzzy ranking,
// presentation model, plus phase-2 panel logic + SSR smoke for the
// History/Clipboard/Inbox panels (props-driven, no DOM harness).
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import {
  CreativeError,
  autoScrollOffset,
  classifyClip,
  createClipboardStore,
  createInboxStore,
  createMemoryStore,
  createSnapshotStore,
  deriveIdeaTitle,
  diffLines,
  diffSummary,
  fuzzyMatch,
  initialPresentationState,
  insertTextFor,
  normalizeTags,
  presentationFromSections,
  presentationFromText,
  presentationProgress,
  presentationReducer,
  rankCommands,
  slideDwellMs,
  type KeyValueStore,
} from "../src/creative";
import type { SectionInfo } from "../src/contract";
import {
  clipTagCounts,
  filterClips,
  filterIdeas,
  formatPanelTime,
  groupSnapshotsByBranch,
  ideaStatusCounts,
  panelErrorMessage,
  parseTagInput,
  previewText,
  privateWarningText,
  validateBranchName,
} from "../src/creative/panelLogic";
import { HistoryPanel } from "../src/components/HistoryPanel";
import { ClipboardPanel } from "../src/components/ClipboardPanel";
import { InboxPanel } from "../src/components/InboxPanel";

/** Deterministic clock + ids for store tests. */
function harness(store: KeyValueStore = createMemoryStore()) {
  let tick = 1_000;
  let seq = 0;
  return {
    store,
    now: () => (tick += 1_000),
    idGen: () => `id-${(seq += 1)}`,
  };
}

const doc = (bodyText: string, title = "Song") => ({
  documentId: "doc-1",
  title,
  bodyJson: JSON.stringify({ type: "doc", bodyText }),
  bodyText,
});

describe("diffLines / diffSummary", () => {
  it("identical text is all-equal", () => {
    const d = diffLines("a\nb\nc", "a\nb\nc");
    expect(d).toMatchObject({ added: 0, removed: 0, unchanged: 3, approximate: false });
    expect(diffSummary("a\nb", "a\nb")).toMatchObject({
      identical: true,
      firstChangedLine: -1,
      summaryText: "No changes",
    });
  });

  it("empty to text and text to empty", () => {
    expect(diffLines("", "x\ny")).toMatchObject({ added: 2, removed: 0, unchanged: 0 });
    expect(diffLines("x\ny", "")).toMatchObject({ added: 0, removed: 2, unchanged: 0 });
    expect(diffLines("", "")).toMatchObject({ added: 0, removed: 0, unchanged: 0 });
  });

  it("a changed line reads remove-then-add with correct indices", () => {
    const d = diffLines("one\ntwo\nthree", "one\nTWO\nthree");
    expect(d.ops.map((o) => `${o.type}:${o.text}`)).toEqual([
      "equal:one",
      "remove:two",
      "add:TWO",
      "equal:three",
    ]);
    expect(d.ops[1]).toMatchObject({ aIndex: 1 });
    expect(d.ops[2]).toMatchObject({ bIndex: 1 });
  });

  it("insertion in the middle keeps surrounding lines equal", () => {
    const d = diffLines("a\nc", "a\nb\nc");
    expect(d).toMatchObject({ added: 1, removed: 0, unchanged: 2 });
    expect(diffSummary("a\nc", "a\nb\nc").firstChangedLine).toBe(1);
  });

  it("reorder produces a minimal script that transforms A into B", () => {
    const before = "alpha\nbravo\ncharlie\ndelta";
    const after = "charlie\nalpha\ndelta\nbravo";
    const d = diffLines(before, after);
    const rebuilt = d.ops.filter((o) => o.type !== "remove").map((o) => o.text);
    expect(rebuilt.join("\n")).toBe(after);
    const kept = d.ops.filter((o) => o.type !== "add").map((o) => o.text);
    expect(kept.join("\n")).toBe(before);
    expect(d.unchanged).toBeGreaterThan(0);
  });

  it("summary counts words with the contract word definition", () => {
    const s = diffSummary("write all day", "write all day everyday now");
    expect(s.wordDelta).toBe(2);
    expect(s.summaryText).toContain("+1 line");
    expect(s.summaryText).toContain("+2 words");
  });

  it("removal-only summary points at the gap", () => {
    const s = diffSummary("a\nb\nc", "a\nc");
    expect(s).toMatchObject({ addedLines: 0, removedLines: 1, firstChangedLine: 1 });
    expect(s.summaryText).toContain("−1 line");
  });

  it("trailing newline does not create a phantom line", () => {
    expect(diffLines("a\nb\n", "a\nb")).toMatchObject({ added: 0, removed: 0, unchanged: 2 });
  });

  it("huge middles fall back to an approximate block replace", () => {
    const before = Array.from({ length: 1600 }, (_, i) => `old ${i}`).join("\n");
    const after = Array.from({ length: 1600 }, (_, i) => `new ${i}`).join("\n");
    const d = diffLines(before, after);
    expect(d.approximate).toBe(true);
    expect(d).toMatchObject({ added: 1600, removed: 1600, unchanged: 0 });
    expect(diffSummary(before, after).summaryText).toContain("(approximate)");
  });
});

describe("snapshot store", () => {
  it("create/list/restore round-trips content keyed by document", () => {
    const h = harness();
    const snaps = createSnapshotStore(h);
    const s1 = snaps.create({ ...doc("line one\nline two"), label: "First draft", docType: "song" });
    expect(s1).toMatchObject({ branchName: "main", parentId: null, wordCount: 4, lineCount: 2 });

    const s2 = snaps.create(doc("line one\nline two\nline three"));
    expect(s2.parentId).toBe(s1.id); // chains onto branch head
    expect(s2.label).toBe("Snapshot 1"); // first auto-numbered (s1 was custom-labeled)

    const list = snaps.list("doc-1");
    expect(list.map((s) => s.id)).toEqual([s2.id, s1.id]); // newest first
    expect(list[0].isBranchHead).toBe(true);
    expect(list[1].isBranchHead).toBe(false);
    expect(snaps.list("other-doc")).toEqual([]);

    const payload = snaps.restore("doc-1", s1.id);
    expect(payload.bodyText).toBe("line one\nline two");
    expect(payload.docType).toBe("song");
  });

  it("persists through the injected store (new instance sees data)", () => {
    const h = harness();
    createSnapshotStore(h).create(doc("persisted"));
    const reopened = createSnapshotStore(h);
    expect(reopened.list("doc-1")).toHaveLength(1);
  });

  it("branchFrom forks a named branch without touching main", () => {
    const h = harness();
    const snaps = createSnapshotStore(h);
    const s1 = snaps.create(doc("v1"));
    snaps.create(doc("v2 main"));
    const fork = snaps.branchFrom("doc-1", s1.id, "darker-ending");
    expect(fork).toMatchObject({ branchName: "darker-ending", parentId: s1.id, bodyText: "v1" });

    const branches = snaps.listBranches("doc-1");
    expect(branches.map((b) => b.name).sort()).toEqual(["darker-ending", "main"]);
    expect(branches.find((b) => b.name === "main")?.snapshotCount).toBe(2);
    expect(snaps.list("doc-1", "darker-ending")).toHaveLength(1);

    // New work on the branch chains onto the fork.
    const next = snaps.create({ ...doc("v2 dark"), branchName: "darker-ending" });
    expect(next.parentId).toBe(fork.id);
  });

  it("rejects duplicate branch names and unknown ids", () => {
    const h = harness();
    const snaps = createSnapshotStore(h);
    const s1 = snaps.create(doc("v1"));
    snaps.branchFrom("doc-1", s1.id, "alt");
    expect(() => snaps.branchFrom("doc-1", s1.id, "alt")).toThrowError(CreativeError);
    expect(() => snaps.restore("doc-1", "nope")).toThrowError(/No snapshot/);
    expect(() => snaps.create({ ...doc("x"), parentId: "ghost" })).toThrowError(/Parent/);
  });

  it("diffAgainst and diffBetween summarize changes", () => {
    const h = harness();
    const snaps = createSnapshotStore(h);
    const s1 = snaps.create(doc("a\nb"));
    const s2 = snaps.create(doc("a\nb\nc"));
    expect(snaps.diffBetween("doc-1", s1.id, s2.id)).toMatchObject({ addedLines: 1 });
    expect(snaps.diffAgainst("doc-1", s2.id, "a")).toMatchObject({ removedLines: 2 });
  });

  it("prunes oldest beyond the cap but never a branch head", () => {
    const h = harness();
    const snaps = createSnapshotStore({ ...h, maxPerDocument: 3 });
    const s1 = snaps.create(doc("v1"));
    snaps.branchFrom("doc-1", s1.id, "keep-me");
    snaps.create(doc("v2"));
    snaps.create(doc("v3"));
    snaps.create(doc("v4"));
    const list = snaps.list("doc-1");
    expect(list.length).toBeLessThanOrEqual(4); // cap 3 + protected heads may exceed
    expect(list.some((s) => s.branchName === "keep-me")).toBe(true);
    // Numbering ignores the branch fork and survives pruning.
    expect(list[0].label).toBe("Snapshot 4");
  });

  it("remove deletes and reports honestly", () => {
    const h = harness();
    const snaps = createSnapshotStore(h);
    const s1 = snaps.create(doc("v1"));
    expect(snaps.remove("doc-1", s1.id)).toBe(true);
    expect(snaps.remove("doc-1", s1.id)).toBe(false);
    expect(snaps.list("doc-1")).toEqual([]);
  });

  it("corrupt storage reads as empty instead of throwing", () => {
    const store = createMemoryStore();
    store.setItem("versopad.creative.v1.snapshots.doc-1", "{not json");
    const snaps = createSnapshotStore({ store });
    expect(snaps.list("doc-1")).toEqual([]);
    snaps.create(doc("recovered"));
    expect(snaps.list("doc-1")).toHaveLength(1);
  });

  it("validates input", () => {
    const snaps = createSnapshotStore(harness());
    expect(() => snaps.create({ ...doc("x"), documentId: " " })).toThrowError(CreativeError);
    expect(() =>
      snaps.create({ documentId: "d", title: "t", bodyJson: "{}", bodyText: 42 as never }),
    ).toThrowError(/bodyText/);
  });
});

describe("creative clipboard", () => {
  it("classifies bars, phrases, and paragraphs", () => {
    expect(classifyClip("yeah yeah")).toBe("phrase");
    expect(classifyClip("write all day everyday till the pen breaks")).toBe("bar");
    expect(classifyClip("first line here\nsecond line here")).toBe("paragraph");
    expect(classifyClip("x".repeat(300))).toBe("paragraph");
  });

  it("add/search/use with tags and source", () => {
    const h = harness();
    const clips = createClipboardStore(h);
    const bar = clips.add({
      text: "push and push till the walls give in",
      tags: ["Hook", "#dark", "hook"],
      sourceDocumentId: "doc-1",
      sourceTitle: "Push and Push",
    });
    expect(bar.kind).toBe("bar");
    expect(bar.tags).toEqual(["hook", "dark"]);
    clips.add({ text: "soft and loud", tags: ["bridge"] });
    clips.add({ text: "a quiet paragraph\nspanning two lines", tags: ["dark"] });

    expect(clips.search("push walls").map((c) => c.id)).toEqual([bar.id]);
    expect(clips.search("", { tags: ["dark"] })).toHaveLength(2);
    expect(clips.search("dark")).toHaveLength(2); // tags are searchable
    expect(clips.search("", { kind: "paragraph" })).toHaveLength(1);
    expect(clips.search("nothing matches this")).toEqual([]);

    const inserted = clips.use(bar.id);
    expect(inserted).toBe("push and push till the walls give in");
    expect(clips.get(bar.id).useCount).toBe(1);
    expect(clips.list()[0].id).toBe(bar.id); // recently used first
    expect(clips.tagCounts()[0]).toEqual({ tag: "dark", count: 2 });
  });

  it("insertTextFor trims outer blanks and trailing spaces only", () => {
    expect(insertTextFor({ text: "\n\n  keep  lead  \nnext line\t\n\n" })).toBe(
      "  keep  lead\nnext line",
    );
  });

  it("updateTags/remove and validation", () => {
    const clips = createClipboardStore(harness());
    const clip = clips.add({ text: "a saved phrase" });
    expect(clips.updateTags(clip.id, ["New", "new"]).tags).toEqual(["new"]);
    expect(clips.remove(clip.id)).toBe(true);
    expect(clips.remove(clip.id)).toBe(false);
    expect(() => clips.add({ text: "   " })).toThrowError(CreativeError);
    expect(() => clips.use("ghost")).toThrowError(/No clip/);
  });
});

describe("idea inbox", () => {
  it("capture/list/search/archive/reopen", () => {
    const inbox = createInboxStore(harness());
    const a = inbox.capture("A song about the last train home", ["Song"]);
    inbox.capture("Chapter where the letter finally arrives", ["novel"]);
    expect(inbox.list()).toHaveLength(2);
    expect(inbox.list()[0].text).toContain("Chapter"); // newest first
    expect(inbox.search("train").map((i) => i.id)).toEqual([a.id]);
    expect(inbox.search("novel")).toHaveLength(1); // tag search

    inbox.archive(a.id);
    expect(inbox.list()).toHaveLength(1);
    expect(inbox.list("archived")).toHaveLength(1);
    inbox.reopen(a.id);
    expect(inbox.list()).toHaveLength(2);
    expect(() => inbox.capture("  ")).toThrowError(CreativeError);
  });

  it("convertToDocument builds a payload and leaves the inbox", () => {
    const inbox = createInboxStore(harness());
    const idea = inbox.capture("The night owl killer\nHe narrates, then impersonates her", [
      "horror",
    ]);
    const payload = inbox.convertToDocument(idea.id, { docType: "song" });
    expect(payload).toMatchObject({
      ideaId: idea.id,
      title: "The night owl killer",
      suggestedDocType: "song",
      tags: ["horror"],
    });
    expect(payload.bodyText).toContain("impersonates");
    expect(inbox.list()).toEqual([]);
    expect(inbox.list("converted")).toHaveLength(1);

    inbox.markConverted(idea.id, "doc-99");
    expect(inbox.get(idea.id).convertedDocumentId).toBe("doc-99");
  });

  it("deriveIdeaTitle truncates at a word boundary", () => {
    expect(deriveIdeaTitle("\n\n  Hello world  \nmore")).toBe("Hello world");
    expect(deriveIdeaTitle("")).toBe("Untitled idea");
    const long = deriveIdeaTitle("word ".repeat(30).trim());
    expect(long.length).toBeLessThanOrEqual(81);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("fuzzy matching + command ranking", () => {
  it("matches subsequences and rejects non-subsequences", () => {
    expect(fuzzyMatch("snap", "Take snapshot")).not.toBeNull();
    expect(fuzzyMatch("xyz", "Take snapshot")).toBeNull();
    expect(fuzzyMatch("", "anything")).toEqual({ score: 0, indices: [] });
    expect(fuzzyMatch("a", "")).toBeNull();
  });

  it("word starts and consecutive runs score higher", () => {
    const boundary = fuzzyMatch("snap", "Take snapshot")!;
    const scattered = fuzzyMatch("snap", "s n a p scattered")!;
    expect(boundary.score).toBeGreaterThan(scattered.score);
    const camel = fuzzyMatch("cp", "CommandPalette")!;
    expect(camel.indices).toEqual([0, 7]);
  });

  it("rankCommands orders by score, matches keywords, keeps empty-query order", () => {
    const commands = [
      { id: "present", title: "Present document", category: "View" },
      { id: "snapshot", title: "Take snapshot", keywords: ["version", "backup"] },
      { id: "palette", title: "Open command palette", category: "View" },
      { id: "inbox", title: "Capture idea", keywords: ["inbox", "quick note"] },
    ];
    expect(rankCommands(commands, "").map((r) => r.command.id)).toEqual([
      "present",
      "snapshot",
      "palette",
      "inbox",
    ]);
    expect(rankCommands(commands, "snap")[0].command.id).toBe("snapshot");
    expect(rankCommands(commands, "backup")[0].command.id).toBe("snapshot");
    expect(rankCommands(commands, "inbox")[0].command.id).toBe("inbox");
    expect(rankCommands(commands, "zzzz")).toEqual([]);
    const top = rankCommands(commands, "take")[0];
    expect(top.titleIndices).toEqual([0, 1, 2, 3]);
  });

  it("ranking is deterministic across calls", () => {
    const commands = [
      { id: "b", title: "Open board" },
      { id: "a", title: "Open binder" },
    ];
    const first = rankCommands(commands, "open").map((r) => r.command.id);
    const second = rankCommands(commands, "open").map((r) => r.command.id);
    expect(first).toEqual(second);
  });
});

describe("presentation model", () => {
  const sections: SectionInfo[] = [
    { id: "s1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 2 },
    { id: "s2", kind: "hook", label: "Hook", startLine: 3, lineCount: 1 },
  ];
  const bodyText = "line a\nline b\n\npush and push";

  it("builds slides from contract sections", () => {
    const p = presentationFromSections("Push and Push", bodyText, sections);
    expect(p.slides.map((s) => s.label)).toEqual(["Verse 1", "Hook"]);
    expect(p.slides[0].lines).toEqual(["line a", "line b"]);
    expect(p.slides[1].kind).toBe("hook");
    expect(p.totalWords).toBe(7);
  });

  it("splits long sections into parts", () => {
    const long = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join("\n");
    const p = presentationFromText("Chapter", long, { maxLinesPerSlide: 14 });
    expect(p.slides).toHaveLength(3);
    expect(p.slides.map((s) => s.part)).toEqual([1, 2, 3]);
    expect(p.slides[2].lines).toHaveLength(2);
  });

  it("blank-line blocks become slides; empty text yields one empty slide", () => {
    const p = presentationFromText("Poem", "stanza one\nstill one\n\nstanza two");
    expect(p.slides.map((s) => s.label)).toEqual(["Part 1", "Part 2"]);
    const empty = presentationFromText("Blank", "");
    expect(empty.slides).toHaveLength(1);
    expect(empty.slides[0].lines).toEqual([]);
  });

  it("navigation reducer clamps at both ends", () => {
    let state = initialPresentationState();
    state = presentationReducer(state, { type: "prev" }, 3);
    expect(state.index).toBe(0);
    state = presentationReducer(state, { type: "next" }, 3);
    state = presentationReducer(state, { type: "next" }, 3);
    state = presentationReducer(state, { type: "next" }, 3);
    expect(state.index).toBe(2);
    state = presentationReducer(state, { type: "goTo", index: 99 }, 3);
    expect(state.index).toBe(2);
    state = presentationReducer(state, { type: "first" }, 3);
    expect(state.index).toBe(0);
    state = presentationReducer(state, { type: "toggleAutoScroll" }, 3);
    expect(state.autoScroll).toBe(true);
  });

  it("progress and auto-scroll pacing are bounded", () => {
    expect(presentationProgress(0, 1)).toBe(1);
    expect(presentationProgress(1, 3)).toBe(0.5);
    expect(autoScrollOffset(0, 1000, 500)).toBe(0);
    expect(autoScrollOffset(500, 1000, 500)).toBe(250);
    expect(autoScrollOffset(5000, 1000, 500)).toBe(500);
    expect(autoScrollOffset(500, 0, 500)).toBe(0);
    const short = { id: "x", label: "Bar", lines: ["one two"], part: 1, partCount: 1 };
    expect(slideDwellMs(short)).toBe(2500); // floor
    const long = {
      ...short,
      lines: [Array.from({ length: 130 }, () => "word").join(" ")],
    };
    expect(slideDwellMs(long, 130)).toBe(60_000); // 130 words at 130wpm, capped
  });
});

describe("core helpers", () => {
  it("normalizeTags dedupes, lowercases, strips #, caps", () => {
    expect(normalizeTags([" Hook ", "#Dark", "hook", "", "  "])).toEqual(["hook", "dark"]);
    expect(normalizeTags(undefined)).toEqual([]);
  });
});

// ---------------------------------------------------------------------
// Phase 2: creative UI panels (logic + SSR smoke)
// ---------------------------------------------------------------------

const PANEL_NOW = 1_800_000_000_000; // fixed clock for relative times

function panelSnapshotFixture() {
  const h = harness();
  const snaps = createSnapshotStore(h);
  const first = snaps.create({ ...doc("line one\nline two"), label: "First draft", docType: "song" });
  const second = snaps.create(doc("line one\nline two\nline three"));
  snaps.branchFrom("doc-1", first.id, "darker-ending");
  const summaries = snaps.list("doc-1");
  const diffs = new Map(
    summaries.map((s) => [s.id, snaps.diffAgainst("doc-1", s.id, "line one\nline two\nline three\nline four")]),
  );
  return { snaps, first, second, summaries, branches: snaps.listBranches("doc-1"), diffs };
}

describe("panel logic: history grouping + branch validation", () => {
  it("groups by branch, main first, newest first inside a group", () => {
    const { summaries, branches } = panelSnapshotFixture();
    // Feed summaries oldest-first to prove grouping re-sorts.
    const groups = groupSnapshotsByBranch([...summaries].reverse(), branches);
    expect(groups.map((g) => g.name)).toEqual(["main", "darker-ending"]);
    expect(groups[0].isMain).toBe(true);
    expect(groups[0].snapshotCount).toBe(2);
    expect(groups[0].snapshots.map((s) => s.label)).toEqual(["Snapshot 1", "First draft"]);
    expect(groups[0].headId).toBe(groups[0].snapshots[0].id);
    expect(groups[1].snapshots).toHaveLength(1);
  });

  it("keeps coordinator-listed empty branches and snapshot-only branches", () => {
    const { summaries } = panelSnapshotFixture();
    const groups = groupSnapshotsByBranch(summaries, [
      { name: "empty-branch", headId: "ghost", snapshotCount: 0, updatedAt: 5 },
    ]);
    expect(groups.map((g) => g.name)).toContain("empty-branch");
    expect(groups.find((g) => g.name === "empty-branch")?.snapshots).toEqual([]);
    expect(groups.map((g) => g.name)).toContain("darker-ending");
    expect(groupSnapshotsByBranch([])).toEqual([]);
  });

  it("validateBranchName rejects empty, over-long, and duplicate (any case)", () => {
    expect(validateBranchName("  ", ["main"])).toMatch(/name/);
    expect(validateBranchName("x".repeat(61), ["main"])).toMatch(/60/);
    expect(validateBranchName("MAIN", ["main"])).toMatch(/already exists/);
    expect(validateBranchName(" darker-ending ", ["main"])).toBeNull();
  });
});

describe("panel logic: clipboard + inbox filtering", () => {
  function clipFixture() {
    const clips = createClipboardStore(harness());
    const bar = clips.add({
      text: "push and push till the walls give in",
      tags: ["hook", "dark"],
      sourceTitle: "Push and Push",
    });
    clips.add({ text: "soft and loud", tags: ["bridge"] });
    clips.add({ text: "a quiet paragraph\nspanning two lines", tags: ["dark"] });
    return { clips, bar, all: clips.list() };
  }

  it("filterClips matches query tokens, exact tag, kind, and source title", () => {
    const { all, bar } = clipFixture();
    expect(filterClips(all, { query: "push walls" }).map((c) => c.id)).toEqual([bar.id]);
    expect(filterClips(all, { query: "push and push" }).map((c) => c.id)).toEqual([bar.id]); // source title
    expect(filterClips(all, { tag: "#Dark" })).toHaveLength(2);
    expect(filterClips(all, { kind: "phrase" })).toHaveLength(1);
    expect(filterClips(all, { query: "dark", kind: "paragraph" })).toHaveLength(1);
    expect(filterClips(all, { query: "no such words" })).toEqual([]);
    expect(filterClips(all, {})).toHaveLength(3); // order preserved, nothing dropped
  });

  it("clipTagCounts orders by count then name", () => {
    const { all } = clipFixture();
    expect(clipTagCounts(all)).toEqual([
      { tag: "dark", count: 2 },
      { tag: "bridge", count: 1 },
      { tag: "hook", count: 1 },
    ]);
  });

  it("filterIdeas + ideaStatusCounts respect status and search", () => {
    const inbox = createInboxStore(harness());
    const a = inbox.capture("A song about the last train home", ["song"]);
    inbox.capture("Chapter where the letter finally arrives", ["novel"]);
    const c = inbox.capture("Old fragment to shelve", []);
    inbox.archive(c.id);
    const all = inbox.list("all");
    expect(ideaStatusCounts(all)).toEqual({ inbox: 2, converted: 0, archived: 1, all: 3 });
    expect(filterIdeas(all, {}).map((i) => i.id)).not.toContain(c.id); // default inbox
    expect(filterIdeas(all, { status: "archived" }).map((i) => i.id)).toEqual([c.id]);
    expect(filterIdeas(all, { status: "all", query: "train" }).map((i) => i.id)).toEqual([a.id]);
    expect(filterIdeas(all, { status: "all", query: "novel" })).toHaveLength(1); // tag search
  });

  it("parseTagInput splits on commas/spaces and normalizes", () => {
    expect(parseTagInput("Hook, #dark  bridge,hook")).toEqual(["hook", "dark", "bridge"]);
    expect(parseTagInput("  , ")).toEqual([]);
  });
});

describe("panel logic: formatting + warnings", () => {
  it("formatPanelTime is relative under a week, ISO date after", () => {
    expect(formatPanelTime(PANEL_NOW - 30_000, PANEL_NOW)).toBe("just now");
    expect(formatPanelTime(PANEL_NOW + 60_000, PANEL_NOW)).toBe("just now"); // clock skew
    expect(formatPanelTime(PANEL_NOW - 5 * 60_000, PANEL_NOW)).toBe("5m ago");
    expect(formatPanelTime(PANEL_NOW - 3 * 3_600_000, PANEL_NOW)).toBe("3h ago");
    expect(formatPanelTime(PANEL_NOW - 2 * 86_400_000, PANEL_NOW)).toBe("2d ago");
    expect(formatPanelTime(PANEL_NOW - 30 * 86_400_000, PANEL_NOW)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatPanelTime(0, PANEL_NOW)).toBe("");
  });

  it("previewText truncates at a word boundary and keeps line breaks", () => {
    expect(previewText("short\nlines")).toBe("short\nlines");
    const long = previewText("word ".repeat(100).trim(), 60);
    expect(long.length).toBeLessThanOrEqual(61);
    expect(long.endsWith("…")).toBe(true);
  });

  it("privateWarningText: true = fallback, string = exact, off = null", () => {
    expect(privateWarningText(true, "fallback")).toBe("fallback");
    expect(privateWarningText("custom warning", "fallback")).toBe("custom warning");
    expect(privateWarningText(false, "fallback")).toBeNull();
    expect(privateWarningText(undefined, "fallback")).toBeNull();
    expect(privateWarningText("   ", "fallback")).toBeNull();
  });

  it("panelErrorMessage prefers the real message, never empty", () => {
    expect(panelErrorMessage(new Error("Storage is full."), "fallback")).toBe("Storage is full.");
    expect(panelErrorMessage(new Error("  "), "fallback")).toBe("fallback");
    expect(panelErrorMessage(null, "fallback")).toBe("fallback");
  });
});

describe("HistoryPanel (SSR smoke)", () => {
  it("renders branches, heads, diff summaries, and actions", () => {
    const { summaries, branches, diffs } = panelSnapshotFixture();
    const html = renderToString(
      createElement(HistoryPanel, {
        snapshots: summaries,
        branches,
        diffSummaries: diffs,
        documentTitle: "Push and Push",
        activeBranchName: "main",
        onCreateSnapshot: () => {},
        onRestoreSnapshot: () => {},
        onBranchFromSnapshot: () => {},
        onDeleteSnapshot: () => {},
        now: PANEL_NOW,
      }),
    );
    expect(html).toContain("Version history");
    expect(html).toContain("Push and Push");
    expect(html).toContain("Take snapshot");
    expect(html).toContain("All branches (3)");
    expect(html).toContain("main (2)");
    expect(html).toContain("darker-ending (1)");
    expect(html).toContain("Main branch");
    expect(html).toContain("Branch head");
    expect(html).toContain("First draft");
    expect(html).toContain("Current vs this: +2 lines"); // first draft vs 4-line current
    expect(html).toContain("Restore");
    expect(html).toContain("Branch from here");
    expect(html).not.toContain("plain text"); // no private warning by default
  });

  it("private warning shows; omitted callbacks hide write actions; empty state", () => {
    const { summaries, branches } = panelSnapshotFixture();
    const readOnly = renderToString(
      createElement(HistoryPanel, {
        snapshots: summaries,
        branches,
        privateDocumentWarning: true,
        now: PANEL_NOW,
      }),
    );
    expect(readOnly).toContain("plain text");
    expect(readOnly).not.toContain("Take snapshot");
    expect(readOnly).not.toContain("Restore…");
    expect(readOnly).not.toContain("Branch from here");

    const custom = renderToString(
      createElement(HistoryPanel, {
        snapshots: [],
        privateDocumentWarning: "Journal entries stay private.",
        onCreateSnapshot: () => {},
        now: PANEL_NOW,
      }),
    );
    expect(custom).toContain("Journal entries stay private.");
    expect(custom).toContain("No snapshots yet");
    expect(custom).toContain("Take snapshot");
  });
});

describe("ClipboardPanel (SSR smoke)", () => {
  function clipPanelFixture() {
    const clips = createClipboardStore(harness());
    const bar = clips.add({
      text: "push and push till the walls give in",
      tags: ["hook", "dark"],
      sourceTitle: "Push and Push",
    });
    clips.add({ text: "soft and loud", tags: ["bridge", "dark"] });
    clips.use(bar.id);
    return clips.list();
  }

  it("renders search, kind/tag filters, clips, and use/copy/delete", () => {
    const html = renderToString(
      createElement(ClipboardPanel, {
        clips: clipPanelFixture(),
        onUseClip: () => {},
        onCopyClip: () => {},
        onDeleteClip: () => {},
        onUpdateClipTags: () => {},
        now: PANEL_NOW,
      }),
    );
    expect(html).toContain("Creative clipboard");
    expect(html).toContain("Search clips");
    expect(html).toContain("All kinds");
    expect(html).toContain("Paragraphs");
    expect(html).toContain("#dark (2)");
    expect(html).toContain("push and push till the walls give in");
    expect(html).toContain("Push and Push"); // source title
    expect(html).toContain("used 1 time");
    expect(html).toContain("Insert");
    expect(html).toContain("Copy");
    expect(html).toContain("Tags…");
    expect(html).toContain("Delete…");
    expect(html).toContain("Showing 2 of 2 clips");
  });

  it("private warning, omitted callbacks, page size, and empty state", () => {
    const readOnly = renderToString(
      createElement(ClipboardPanel, {
        clips: clipPanelFixture(),
        privateDocumentWarning: true,
        pageSize: 1,
        now: PANEL_NOW,
      }),
    );
    expect(readOnly).toContain("plain text");
    expect(readOnly).not.toContain(">Insert<");
    expect(readOnly).toContain("Showing 1 of 2 clips");
    expect(readOnly).toContain("Show more (1 remaining)");

    const empty = renderToString(
      createElement(ClipboardPanel, { clips: [], onUseClip: () => {}, now: PANEL_NOW }),
    );
    expect(empty).toContain("Nothing saved yet");
  });
});

describe("InboxPanel (SSR smoke)", () => {
  function inboxFixture() {
    const inbox = createInboxStore(harness());
    inbox.capture("The night owl killer\nHe narrates, then impersonates her", ["horror"]);
    const shelved = inbox.capture("Old fragment to shelve", []);
    inbox.archive(shelved.id);
    const done = inbox.capture("Already a document idea", []);
    inbox.convertToDocument(done.id, { docType: "song" });
    return inbox.list("all");
  }

  it("renders capture, status tabs with counts, convert/archive", () => {
    const html = renderToString(
      createElement(InboxPanel, {
        ideas: inboxFixture(),
        onCaptureIdea: () => {},
        onConvertIdea: () => {},
        onArchiveIdea: () => {},
        onReopenIdea: () => {},
        onDeleteIdea: () => {},
        now: PANEL_NOW,
      }),
    );
    expect(html).toContain("Idea inbox");
    expect(html).toContain("Capture an idea");
    expect(html).toContain("Capture idea");
    expect(html).toContain("Inbox (1)");
    expect(html).toContain("Converted (1)");
    expect(html).toContain("Archived (1)");
    expect(html).toContain("The night owl killer");
    expect(html).toContain("#horror");
    expect(html).toContain("Convert to document…");
    expect(html).toContain("Archive");
    expect(html).not.toContain("Old fragment to shelve"); // archived hidden by default
  });

  it("archived tab shows reopen; private warning; empty inbox", () => {
    const archived = renderToString(
      createElement(InboxPanel, {
        ideas: inboxFixture(),
        initialStatusFilter: "archived",
        onReopenIdea: () => {},
        privateDocumentWarning: "Ideas from your journal stay readable here.",
        now: PANEL_NOW,
      }),
    );
    expect(archived).toContain("Old fragment to shelve");
    expect(archived).toContain("Back to inbox");
    expect(archived).toContain("Ideas from your journal stay readable here.");
    expect(archived).not.toContain("Capture an idea"); // no capture callback

    const empty = renderToString(
      createElement(InboxPanel, { ideas: [], onCaptureIdea: () => {}, now: PANEL_NOW }),
    );
    expect(empty).toContain("Inbox zero");
  });
});

// ---------------------------------------------------------------------------
// K3 wave-4: word-level snapshot diff, inbox convert-to-section
// ---------------------------------------------------------------------------

import {
  deriveSectionLabel,
  diffWords,
  isSectionKind,
  pairedLineWordDiffs,
} from "../src/creative";
import { HistoryPanel as K3HistoryPanel } from "../src/components/HistoryPanel";
import { InboxPanel as K3InboxPanel } from "../src/components/InboxPanel";

describe("K3: diffWords", () => {
  it("marks changed words and reconstructs both sides exactly", () => {
    const before = "the moon over the studio tonight";
    const after = "the moon above the quiet studio";
    const d = diffWords(before, after);
    expect(d.ops.filter((o) => o.type !== "remove").map((o) => o.text).join("")).toBe(after);
    expect(d.ops.filter((o) => o.type !== "add").map((o) => o.text).join("")).toBe(before);
    expect(d.addedWords).toBe(2); // above, quiet
    expect(d.removedWords).toBe(2); // over, tonight
    expect(d.unchangedWords).toBe(4); // the, moon, the, studio
    expect(d.approximate).toBe(false);
  });

  it("identical and empty inputs", () => {
    expect(diffWords("same line", "same line")).toMatchObject({
      addedWords: 0,
      removedWords: 0,
      unchangedWords: 2,
    });
    expect(diffWords("", "new words here")).toMatchObject({ addedWords: 3, removedWords: 0 });
    expect(diffWords("gone words", "")).toMatchObject({ addedWords: 0, removedWords: 2 });
    expect(diffWords("", "")).toMatchObject({ addedWords: 0, removedWords: 0, ops: [] });
  });

  it("punctuation-only tokens do not count as words", () => {
    const d = diffWords("hello, world — again", "hello, world — once more");
    expect(d.removedWords).toBe(1); // again
    expect(d.addedWords).toBe(2); // once, more
  });

  it("huge middles fall back to an approximate block, still reconstructing", () => {
    const before = Array.from({ length: 900 }, (_, i) => `old${i}`).join(" ");
    const after = Array.from({ length: 900 }, (_, i) => `new${i}`).join(" ");
    const d = diffWords(before, after);
    expect(d.approximate).toBe(true);
    expect(d.ops.filter((o) => o.type !== "remove").map((o) => o.text).join("")).toBe(after);
  });
});

describe("K3: pairedLineWordDiffs + diffSummary word totals", () => {
  it("pairs edited lines, leaves wholly replaced lines unpaired", () => {
    const before = "keep this line\nthe moon over the studio\ncompletely different words here now\ntail";
    const after = "keep this line\nthe moon above the studio\nnothing alike whatsoever in this\ntail";
    const paired = pairedLineWordDiffs(before, after);
    expect(paired.pairs).toHaveLength(1);
    expect(paired.pairs[0]).toMatchObject({ aIndex: 1, bIndex: 1 });
    expect(paired.pairs[0].words.addedWords).toBe(1);
    expect(paired.pairs[0].words.removedWords).toBe(1);
    // Totals include the unpaired replacement line whole.
    expect(paired.addedWords).toBe(1 + 5);
    expect(paired.removedWords).toBe(1 + 5);
  });

  it("caps pairs but keeps totals complete", () => {
    const before = Array.from({ length: 10 }, (_, i) => `line ${i} stays mostly same`).join("\n");
    const after = Array.from({ length: 10 }, (_, i) => `line ${i} stays mostly changed`).join("\n");
    const paired = pairedLineWordDiffs(before, after, { maxPairs: 3 });
    expect(paired.pairs).toHaveLength(3);
    expect(paired.truncatedPairs).toBe(7);
    expect(paired.addedWords).toBe(10);
    expect(paired.removedWords).toBe(10);
  });

  it("diffSummary reports +A/−R words for a same-length rewrite", () => {
    const s = diffSummary("write all day every day", "write all night every night");
    expect(s.wordDelta).toBe(0);
    expect(s.addedWords).toBe(2);
    expect(s.removedWords).toBe(2);
    expect(s.summaryText).toContain("+2/−2 words");
    // Pure additions keep the old net phrasing.
    expect(diffSummary("write all day", "write all day everyday now").summaryText).toContain("+2 words");
  });

  it("snapshot store wordDiffAgainst matches pairedLineWordDiffs", () => {
    const store = createSnapshotStore(harness());
    const snap = store.create(doc("the moon over the studio\nsecond line"));
    const paired = store.wordDiffAgainst("doc-1", snap.id, "the moon above the studio\nsecond line");
    expect(paired.pairs).toHaveLength(1);
    expect(paired.pairs[0].words.ops.some((o) => o.type === "add" && o.text.includes("above"))).toBe(true);
    expect(() => store.wordDiffAgainst("doc-1", "nope", "x")).toThrow(CreativeError);
  });
});

describe("K3: inbox convert-to-section", () => {
  it("builds a section payload, marks converted, reopen clears it", () => {
    const store = createInboxStore(harness());
    const idea = store.capture("Midnight hook line\nsecond line of the hook", ["hook"]);
    const payload = store.convertToSection(idea.id, { kind: "hook" });
    expect(payload).toMatchObject({
      ideaId: idea.id,
      kind: "hook",
      label: "Midnight hook line",
      bodyText: "Midnight hook line\nsecond line of the hook",
      tags: ["hook"],
    });
    expect(store.list("inbox")).toEqual([]);
    const converted = store.get(idea.id);
    expect(converted).toMatchObject({
      status: "converted",
      convertedTo: "section",
      convertedSectionKind: "hook",
      convertedSectionLabel: "Midnight hook line",
    });
    expect(converted.convertedDocumentId).toBeUndefined();
    const reopened = store.reopen(idea.id);
    expect(reopened.status).toBe("inbox");
    expect(reopened.convertedTo).toBeUndefined();
    expect(reopened.convertedSectionKind).toBeUndefined();
  });

  it("defaults to notes, honors label override, rejects unknown kinds", () => {
    const store = createInboxStore(harness());
    const a = store.capture("a stray scene idea");
    expect(store.convertToSection(a.id).kind).toBe("notes");
    const b = store.capture("another fragment");
    expect(store.convertToSection(b.id, { kind: "scene", label: "  The Reveal  " }).label).toBe("The Reveal");
    const c = store.capture("third fragment");
    expect(() =>
      store.convertToSection(c.id, { kind: "bogus" as never }),
    ).toThrow(CreativeError);
    // Failed validation leaves the idea in the inbox.
    expect(store.get(c.id).status).toBe("inbox");
    expect(isSectionKind("verse")).toBe(true);
    expect(isSectionKind("bogus")).toBe(false);
    expect(deriveSectionLabel("x".repeat(200)).length).toBeLessThanOrEqual(61);
  });

  it("convertToDocument records convertedTo=document and clears section fields", () => {
    const store = createInboxStore(harness());
    const idea = store.capture("make me a document");
    store.convertToSection(idea.id, { kind: "verse" });
    store.reopen(idea.id);
    store.convertToDocument(idea.id, { docType: "song" });
    const after = store.get(idea.id);
    expect(after.convertedTo).toBe("document");
    expect(after.convertedSectionKind).toBeUndefined();
  });
});

describe("K3: panels (SSR smoke)", () => {
  it("HistoryPanel renders inline word diff runs", () => {
    const paired = pairedLineWordDiffs(
      "the moon over the studio",
      "the moon above the studio",
    );
    const html = renderToString(
      createElement(K3HistoryPanel, {
        snapshots: [
          {
            id: "s1",
            documentId: "doc-1",
            label: "Before",
            createdAt: 1_000,
            parentId: null,
            branchName: "main",
            title: "Song",
            wordCount: 5,
            lineCount: 1,
            isBranchHead: true,
          },
        ],
        wordDiffs: new Map([["s1", paired]]),
        now: 2_000,
      }),
    );
    expect(html).toContain("<del");
    expect(html).toContain("over");
    expect(html).toContain("<ins");
    expect(html).toContain("above");
  });

  it("InboxPanel shows Add-as-section only when the callback is wired", () => {
    const ideas = [
      {
        id: "i1",
        text: "a hook idea",
        tags: [],
        status: "inbox" as const,
        createdAt: 1_000,
      },
    ];
    const withSection = renderToString(
      createElement(K3InboxPanel, {
        ideas,
        onConvertIdea: () => undefined,
        onConvertIdeaToSection: () => undefined,
        now: 2_000,
      }),
    );
    expect(withSection).toContain("Add as section");
    const without = renderToString(
      createElement(K3InboxPanel, { ideas, onConvertIdea: () => undefined, now: 2_000 }),
    );
    expect(without).not.toContain("Add as section");
  });
});
