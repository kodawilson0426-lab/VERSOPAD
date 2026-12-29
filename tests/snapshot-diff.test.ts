// Wave10 lane3 tests: foundation snapshot diff model — descriptive
// line diff, word counts, restore preview (direction, safety copy,
// caps, no-op). Pure model over creative/diff.

import { describe, expect, it } from "vitest";
import {
  buildSnapshotRestorePreview,
  describeSnapshotDiff,
  snapshotTextCounts,
} from "../src/foundation/snapshotDiff";
import { createSnapshotStore } from "../src/creative/snapshots";
import { createMemoryStore } from "../src/creative/core";

const BEFORE = ["opening line", "second line here", "third line", "closing"].join("\n");
const AFTER = ["opening line", "second line changed", "third line", "closing", "new ending"].join("\n");

describe("snapshotTextCounts", () => {
  it("counts lines, words, characters, non-blank lines", () => {
    expect(snapshotTextCounts("one two\n\nthree\n")).toEqual({
      lines: 3,
      words: 3,
      characters: 15,
      nonBlankLines: 2,
    });
    expect(snapshotTextCounts("")).toEqual({
      lines: 0,
      words: 0,
      characters: 0,
      nonBlankLines: 0,
    });
    expect(snapshotTextCounts({ bodyText: "a b c", title: "T" }).words).toBe(3);
  });

  it("agrees with Snapshot.wordCount from the snapshot store", () => {
    const store = createSnapshotStore({ store: createMemoryStore(), now: () => 1 });
    const snap = store.create({
      documentId: "doc-1",
      title: "Song",
      bodyJson: "{}",
      bodyText: BEFORE,
    });
    expect(snapshotTextCounts(snap).words).toBe(snap.wordCount);
    expect(snapshotTextCounts(snap).lines).toBe(snap.lineCount);
  });
});

describe("describeSnapshotDiff", () => {
  it("identical texts: no hunks, no changed lines, honest headline", () => {
    const d = describeSnapshotDiff(BEFORE, BEFORE);
    expect(d.identical).toBe(true);
    expect(d.hunks).toEqual([]);
    expect(d.totalHunks).toBe(0);
    expect(d.firstChangedBeforeLine).toBeNull();
    expect(d.firstChangedAfterLine).toBeNull();
    expect(d.headline).toBe("No differences");
    expect(d.words.delta).toBe(0);
    expect(d.changedLinePercent).toBe(0);
  });

  it("changed + added lines: counts, hunks, descriptions, positions", () => {
    const d = describeSnapshotDiff(BEFORE, AFTER);
    expect(d.identical).toBe(false);
    expect(d.lines).toMatchObject({ before: 4, after: 5, delta: 1, added: 2, removed: 1, unchanged: 3 });
    // "here" -> "changed" is 1 word out / 1 in; "new ending" adds 2.
    expect(d.words).toMatchObject({ before: 8, after: 10, delta: 2, added: 3, removed: 1, unchanged: 7 });
    expect(d.words.percentChange).toBe(25);
    expect(d.firstChangedBeforeLine).toBe(2);
    expect(d.firstChangedAfterLine).toBe(2);
    expect(d.lastChangedAfterLine).toBe(5);
    expect(d.headline).toContain("2 lines added");
    expect(d.headline).toContain("1 line removed");
    expect(d.detailLines[0]).toContain("Words: 8 → 10 (+2)");

    expect(d.totalHunks).toBe(2);
    const [changed, added] = d.hunks;
    expect(changed.kind).toBe("changed");
    expect(changed.description).toBe("Changed line 2");
    expect(changed.removedLines).toEqual([{ lineNumber: 2, text: "second line here" }]);
    expect(changed.addedLines).toEqual([{ lineNumber: 2, text: "second line changed" }]);
    expect(changed.removedPreview).toBe("second line here");
    expect(changed.addedPreview).toBe("second line changed");
    expect(changed.contextBefore.map((c) => c.text)).toEqual(["opening line"]);
    expect(changed.contextAfter.map((c) => c.text)).toEqual(["third line", "closing"]);

    expect(added.kind).toBe("added");
    expect(added.description).toBe("Added 1 line at the end");
    expect(added.beforeStartLine).toBeNull();
    expect(added.afterStartLine).toBe(5);
  });

  it("pure removal and addition-at-start descriptions", () => {
    const removed = describeSnapshotDiff("a\nb\nc\nd", "a\nd");
    expect(removed.hunks).toHaveLength(1);
    expect(removed.hunks[0].kind).toBe("removed");
    expect(removed.hunks[0].description).toBe("Removed lines 2–3");
    expect(removed.hunks[0].afterStartLine).toBeNull();
    expect(removed.words).toMatchObject({ before: 4, after: 2, delta: -2, removed: 2, added: 0 });

    const prepended = describeSnapshotDiff("b\nc", "a\nb\nc");
    expect(prepended.hunks[0].description).toBe("Added 1 line at the start");

    const inserted = describeSnapshotDiff("a\nc", "a\nb\nc");
    expect(inserted.hunks[0].description).toBe("Added 1 line after line 1");
  });

  it("changed range into a different line count", () => {
    const d = describeSnapshotDiff("a\nb\nc", "a\nx\ny\nz\nc");
    expect(d.hunks[0].description).toBe("Changed line 2 into 3 lines");
  });

  it("empty sides: percentChange null, counts still exact", () => {
    const grown = describeSnapshotDiff("", "one two\nthree");
    expect(grown.words).toMatchObject({ before: 0, after: 3, delta: 3, percentChange: null });
    expect(grown.lines).toMatchObject({ before: 0, after: 2, added: 2 });
    expect(grown.hunks[0].description).toBe("Added 2 lines at the start");

    const emptied = describeSnapshotDiff("one two", "");
    expect(emptied.words.percentChange).toBe(-100);
    expect(emptied.hunks[0].description).toBe("Removed line 1");

    expect(describeSnapshotDiff("", "").identical).toBe(true);
  });

  it("same word total rewrite still reports gross word movement", () => {
    const d = describeSnapshotDiff("the cat sat", "the dog sat");
    expect(d.words.delta).toBe(0);
    expect(d.words.added).toBe(1);
    expect(d.words.removed).toBe(1);
    expect(d.detailLines[0]).toContain("(same total)");
  });

  it("title change is reported even with identical body", () => {
    const d = describeSnapshotDiff(
      { bodyText: "same", title: "Old title" },
      { bodyText: "same", title: "New title" },
    );
    expect(d.identical).toBe(true); // body-identical
    expect(d.title).toEqual({ before: "Old title", after: "New title", changed: true });
    expect(d.headline).toBe("Title changed");
    expect(d.detailLines.join(" ")).toContain("“Old title” → “New title”");
  });

  it("caps hunks and per-hunk lines while counts stay complete", () => {
    const before = Array.from({ length: 30 }, (_, i) => `keep ${i}\nold ${i}`).join("\n");
    const after = Array.from({ length: 30 }, (_, i) => `keep ${i}\nnew ${i}`).join("\n");
    const d = describeSnapshotDiff(before, after, { maxHunks: 5, contextLines: 0 });
    expect(d.totalHunks).toBe(30);
    expect(d.hunks).toHaveLength(5);
    expect(d.omittedHunks).toBe(25);
    expect(d.lines.added).toBe(30);
    expect(d.hunks[0].contextBefore).toEqual([]);

    const big = describeSnapshotDiff(
      Array.from({ length: 10 }, (_, i) => `old ${i}`).join("\n"),
      Array.from({ length: 12 }, (_, i) => `new ${i}`).join("\n"),
      { maxLinesPerHunk: 3 },
    );
    expect(big.hunks[0].removedLines).toHaveLength(3);
    expect(big.hunks[0].omittedRemovedLines).toBe(7);
    expect(big.hunks[0].omittedAddedLines).toBe(9);
    expect(big.lines).toMatchObject({ added: 12, removed: 10 });
  });

  it("invalid options fall back to defaults; corrupt input degrades", () => {
    const d = describeSnapshotDiff(BEFORE, AFTER, {
      contextLines: Number.NaN,
      maxHunks: -1,
    });
    // NaN context falls back to the default; a negative cap clamps
    // to 0 hunks shown, with the omission still reported.
    expect(d.hunks).toHaveLength(0);
    expect(d.omittedHunks).toBe(d.totalHunks);
    expect(d.totalHunks).toBeGreaterThan(0);
    const corrupt = describeSnapshotDiff(
      { bodyText: undefined as unknown as string },
      "hello",
    );
    expect(corrupt.lines.before).toBe(0);
    expect(corrupt.words.after).toBe(1);
  });

  it("previews skip blank lines and truncate long lines", () => {
    const long = "word ".repeat(40).trim();
    const d = describeSnapshotDiff(`\n${long}`, "\nshort");
    expect(d.hunks[0].removedPreview).toHaveLength(80);
    expect(d.hunks[0].removedPreview?.endsWith("…")).toBe(true);
    expect(d.hunks[0].addedPreview).toBe("short");
  });
});

describe("buildSnapshotRestorePreview", () => {
  const snapshot = {
    id: "snap-1",
    label: "Before the rewrite",
    branchName: "main",
    createdAt: 123,
    title: "Song",
    bodyText: BEFORE,
  };
  const current = { title: "Song (new)", bodyText: AFTER };

  it("diffs in restore direction: current → snapshot", () => {
    const p = buildSnapshotRestorePreview({ snapshot, current, safety: "will-take" });
    expect(p.isNoOp).toBe(false);
    expect(p.requiresConfirmation).toBe(true);
    expect(p.snapshotId).toBe("snap-1");
    expect(p.snapshotLabel).toBe("Before the rewrite");
    expect(p.headline).toBe("Restore “Before the rewrite”?");
    // Restoring brings back "second line here" (1 line / 1 word
    // changed back) and replaces the added ending: net lines 5 -> 4.
    expect(p.diff.lines).toMatchObject({ before: 5, after: 4, delta: -1 });
    expect(p.restoredLines).toBe(1);
    expect(p.replacedLines).toBe(2);
    expect(p.restoredWords).toBe(1);
    expect(p.replacedWords).toBe(3);
    expect(p.titleWillChange).toBe(true);
    expect(p.confirmLabel).toBe("Yes, restore this version");
    expect(p.bodyLines[0]).toContain("replaces your current version");
    expect(p.bodyLines.at(-1)).toContain("saved as a new snapshot");
    expect(p.bodyLines.at(-1)).toContain("undo this restore");
  });

  it("safety copy never promises an undo that does not exist", () => {
    const none = buildSnapshotRestorePreview({ snapshot, current, safety: "none" });
    expect(none.bodyLines.at(-1)).toContain("No safety snapshot");
    expect(none.bodyLines.join(" ")).not.toContain("you can undo");

    const unknown = buildSnapshotRestorePreview({ snapshot, current });
    expect(unknown.safety).toBe("unknown");
    expect(unknown.bodyLines.at(-1)).toContain("Check whether");
    expect(unknown.bodyLines.join(" ")).not.toContain("you can undo");

    const taken = buildSnapshotRestorePreview({
      snapshot,
      current,
      safety: "already-taken",
    });
    expect(taken.bodyLines.at(-1)).toContain("already saved");
  });

  it("identical current version is a no-op needing no confirmation", () => {
    const p = buildSnapshotRestorePreview({
      snapshot,
      current: { title: "Song", bodyText: BEFORE },
      safety: "will-take",
    });
    expect(p.isNoOp).toBe(true);
    expect(p.requiresConfirmation).toBe(false);
    expect(p.headline).toContain("Already matches");
    expect(p.bodyLines).toHaveLength(1);
    expect(p.restoredLines).toBe(0);
    expect(p.replacedLines).toBe(0);
  });

  it("title-only difference is not a no-op", () => {
    const p = buildSnapshotRestorePreview({
      snapshot,
      current: { title: "Renamed", bodyText: BEFORE },
    });
    expect(p.isNoOp).toBe(false);
    expect(p.titleWillChange).toBe(true);
    expect(p.diff.headline).toBe("Title changed");
  });

  it("unlabelled snapshot and missing branch degrade gracefully", () => {
    const p = buildSnapshotRestorePreview({
      snapshot: { bodyText: "old words" },
      current: { bodyText: "new words here" },
    });
    expect(p.snapshotLabel).toBe("this snapshot");
    expect(p.snapshotId).toBeNull();
    expect(p.headline).toBe("Restore “this snapshot”?");
    expect(p.bodyLines[0]).not.toContain("branch");
  });

  it("works directly with a real Snapshot from the store", () => {
    const store = createSnapshotStore({ store: createMemoryStore(), now: () => 42 });
    const snap = store.create({
      documentId: "doc-9",
      title: "Hook",
      bodyJson: "{}",
      bodyText: "first draft line",
      label: "Draft 1",
    });
    const p = buildSnapshotRestorePreview({
      snapshot: snap,
      current: { title: "Hook", bodyText: "first draft line\nsecond line" },
      safety: "will-take",
    });
    expect(p.snapshotId).toBe(snap.id);
    expect(p.snapshotCreatedAt).toBe(42);
    expect(p.branchName).toBe("main");
    expect(p.replacedLines).toBe(1);
    expect(p.restoredLines).toBe(0);
  });

  it("copy audit: no loss/guilt framing anywhere", () => {
    for (const safety of ["will-take", "already-taken", "none", "unknown"] as const) {
      const p = buildSnapshotRestorePreview({ snapshot, current, safety });
      const copy = [p.headline, ...p.bodyLines, p.confirmLabel, p.cancelLabel]
        .join(" ")
        .toLowerCase();
      for (const banned of ["lose", "lost", "destroy", "permanent", "warning", "are you sure"]) {
        expect(copy).not.toContain(banned);
      }
    }
  });
});
