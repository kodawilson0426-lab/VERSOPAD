// VersoPad wave10 lane3 — snapshot diff model (foundation).
//
// Descriptive layer over the existing line diff (creative/diff.ts):
// that module answers "what are the edit ops", this one answers the
// questions a history / restore UI actually asks, in writer-facing
// terms and without any UI, storage, or bridge calls:
//
//   - describeSnapshotDiff(before, after): line + word + character
//     counts for both sides, net and gross changes, grouped change
//     hunks with context lines and a plain-English description of
//     each hunk ("Changed lines 4–5", "Added 2 lines at the end"),
//     and a headline/detail summary a panel can render verbatim.
//   - buildSnapshotRestorePreview({ snapshot, current }): the same
//     description computed in RESTORE direction (current → snapshot,
//     i.e. what confirming the restore will do to the document on
//     screen), plus confirm copy. Direction is the whole point:
//     diffing snapshot → current and labelling it "restore" would
//     describe the exact opposite of what happens.
//
// Inputs are structural: a Snapshot from creative/snapshots.ts, a
// { title, bodyText } current-document shape, or a bare string all
// work. Word counting deliberately reuses creative/core.countWords
// so numbers here always agree with Snapshot.wordCount shown
// elsewhere, even though that counter is ASCII-letter based.
//
// Counts are always complete; only the rendered hunk list is capped
// (maxHunks / maxLinesPerHunk), with explicit omitted counts so the
// UI can say "…and 3 more changes" instead of silently truncating.
// Copy is neutral and factual: restoring "replaces" the current
// version; nothing is framed as loss, and the safety-snapshot line
// is only promised when the caller says one will be taken.

import { countWords, splitLines } from "../creative/core";
import { diffLines, diffSummary, type DiffOp } from "../creative/diff";

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

/** Structural text side: a Snapshot, a current document, or similar. */
export interface SnapshotTextSide {
  bodyText: string;
  title?: string;
  /** Writer-facing snapshot label, when this side is a snapshot. */
  label?: string;
  id?: string;
  branchName?: string;
  createdAt?: number;
}

export type SnapshotDiffInput = string | SnapshotTextSide;

interface NormalizedSide {
  bodyText: string;
  title: string | null;
  label: string | null;
  id: string | null;
  branchName: string | null;
  createdAt: number | null;
}

function normalizeSide(input: SnapshotDiffInput): NormalizedSide {
  if (typeof input === "string") {
    return {
      bodyText: input,
      title: null,
      label: null,
      id: null,
      branchName: null,
      createdAt: null,
    };
  }
  // Defensive at runtime (corrupt snapshot records reach UIs too):
  // a missing/non-string body reads as empty rather than throwing
  // inside a render; every other field degrades to null.
  const side = (input ?? {}) as Partial<SnapshotTextSide>;
  return {
    bodyText: typeof side.bodyText === "string" ? side.bodyText : "",
    title: typeof side.title === "string" ? side.title : null,
    label:
      typeof side.label === "string" && side.label.trim() !== ""
        ? side.label.trim()
        : null,
    id: typeof side.id === "string" && side.id !== "" ? side.id : null,
    branchName:
      typeof side.branchName === "string" && side.branchName.trim() !== ""
        ? side.branchName.trim()
        : null,
    createdAt:
      typeof side.createdAt === "number" && Number.isFinite(side.createdAt)
        ? side.createdAt
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Counts                                                              */
/* ------------------------------------------------------------------ */

export interface SnapshotTextCounts {
  lines: number;
  words: number;
  characters: number;
  /** Lines with any non-whitespace content. */
  nonBlankLines: number;
}

export function snapshotTextCounts(input: SnapshotDiffInput): SnapshotTextCounts {
  const { bodyText } = normalizeSide(input);
  const lines = splitLines(bodyText);
  return {
    lines: lines.length,
    words: countWords(bodyText),
    characters: bodyText.length,
    nonBlankLines: lines.filter((line) => line.trim() !== "").length,
  };
}

export interface SnapshotCountChange {
  before: number;
  after: number;
  /** Signed net change (after − before). */
  delta: number;
  /** Gross additions inside changed lines (lines: added lines). */
  added: number;
  /** Gross removals inside changed lines (lines: removed lines). */
  removed: number;
  unchanged: number;
  /** Net change as % of before, 1 decimal; null when before is 0. */
  percentChange: number | null;
}

function countChange(
  before: number,
  after: number,
  added: number,
  removed: number,
  unchanged: number,
): SnapshotCountChange {
  return {
    before,
    after,
    delta: after - before,
    added,
    removed,
    unchanged: Math.max(0, unchanged),
    percentChange:
      before === 0 ? null : Math.round(((after - before) / before) * 1000) / 10,
  };
}

/* ------------------------------------------------------------------ */
/* Hunks                                                               */
/* ------------------------------------------------------------------ */

export type SnapshotHunkKind = "added" | "removed" | "changed";

export interface SnapshotDiffLine {
  /** 1-based line number in the side this line belongs to. */
  lineNumber: number;
  text: string;
}

export interface SnapshotContextLine {
  beforeLineNumber: number;
  afterLineNumber: number;
  text: string;
}

export interface SnapshotDiffHunk {
  /** 0-based position in the full (uncapped) hunk list. */
  index: number;
  kind: SnapshotHunkKind;
  /** Plain English, e.g. "Changed lines 4–5" / "Added 2 lines at the end". */
  description: string;
  /** 1-based first removed line; null for a pure addition. */
  beforeStartLine: number | null;
  /** 1-based first added line; null for a pure removal. */
  afterStartLine: number | null;
  removedLines: SnapshotDiffLine[];
  addedLines: SnapshotDiffLine[];
  /** Lines omitted from removedLines by maxLinesPerHunk. */
  omittedRemovedLines: number;
  omittedAddedLines: number;
  contextBefore: SnapshotContextLine[];
  contextAfter: SnapshotContextLine[];
  /** First non-blank removed/added line, trimmed + truncated, or null. */
  removedPreview: string | null;
  addedPreview: string | null;
}

export interface SnapshotDiffOptions {
  /** Unchanged lines shown around each hunk. Default 2, range 0–10. */
  contextLines?: number;
  /** Hunks returned; counts stay complete. Default 20. */
  maxHunks?: number;
  /** Removed/added lines kept per hunk. Default 50. */
  maxLinesPerHunk?: number;
}

const DEFAULT_CONTEXT_LINES = 2;
const DEFAULT_MAX_HUNKS = 20;
const DEFAULT_MAX_LINES_PER_HUNK = 50;
const PREVIEW_MAX_CHARS = 80;

function clampOption(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? singular : pluralForm}`;
}

function lineRange(startLine: number, count: number): string {
  return count === 1
    ? `line ${startLine}`
    : `lines ${startLine}–${startLine + count - 1}`;
}

function previewOf(lines: SnapshotDiffLine[]): string | null {
  for (const line of lines) {
    const trimmed = line.text.trim();
    if (trimmed === "") continue;
    return trimmed.length <= PREVIEW_MAX_CHARS
      ? trimmed
      : `${trimmed.slice(0, PREVIEW_MAX_CHARS - 1)}…`;
  }
  return null;
}

interface RawHunk {
  removes: DiffOp[];
  adds: DiffOp[];
  /** Equal ops immediately before / after, for context slicing. */
  equalBefore: DiffOp[];
  equalAfter: DiffOp[];
  /** Before-side lines preceding this hunk (insertion position). */
  beforeLinesBefore: number;
}

/**
 * Group edit ops into hunks: each maximal run of non-equal ops is
 * one hunk. Nearby changes stay separate hunks (their context may
 * overlap) so a hunk description's line range always covers exactly
 * the lines it lists — never an unchanged line in between.
 */
function groupHunks(ops: DiffOp[]): RawHunk[] {
  const hunks: RawHunk[] = [];
  let equalRun: DiffOp[] = [];
  let current: RawHunk | null = null;
  let beforeSeen = 0;
  for (const op of ops) {
    if (op.type === "equal") {
      if (current) {
        current.equalAfter = [op];
        hunks.push(current);
        current = null;
        equalRun = [op];
      } else {
        equalRun.push(op);
      }
      beforeSeen += 1;
      continue;
    }
    if (!current) {
      current = {
        removes: [],
        adds: [],
        equalBefore: equalRun,
        equalAfter: [],
        beforeLinesBefore: beforeSeen,
      };
      equalRun = [];
    }
    if (op.type === "remove") {
      current.removes.push(op);
      beforeSeen += 1;
    } else {
      current.adds.push(op);
    }
  }
  if (current) hunks.push(current);
  // equalAfter needs the full following run, not just its first
  // line: second pass fills it from the next hunk's equalBefore
  // (or the trailing run for the last hunk).
  for (let i = 0; i < hunks.length; i += 1) {
    hunks[i].equalAfter =
      i + 1 < hunks.length ? hunks[i + 1].equalBefore : equalRun;
  }
  return hunks;
}

function describeHunk(
  raw: RawHunk,
  beforeTotalLines: number,
): { kind: SnapshotHunkKind; description: string } {
  const removed = raw.removes.length;
  const added = raw.adds.length;
  if (removed === 0) {
    const where =
      raw.beforeLinesBefore === 0
        ? "at the start"
        : raw.beforeLinesBefore >= beforeTotalLines
          ? "at the end"
          : `after line ${raw.beforeLinesBefore}`;
    return {
      kind: "added",
      description: `Added ${plural(added, "line", "lines")} ${where}`,
    };
  }
  const start = (raw.removes[0].aIndex ?? 0) + 1;
  if (added === 0) {
    return {
      kind: "removed",
      description: `Removed ${lineRange(start, removed)}`,
    };
  }
  const base = `Changed ${lineRange(start, removed)}`;
  return {
    kind: "changed",
    description:
      removed === added ? base : `${base} into ${plural(added, "line", "lines")}`,
  };
}

function toContext(ops: DiffOp[]): SnapshotContextLine[] {
  return ops.map((op) => ({
    beforeLineNumber: (op.aIndex ?? 0) + 1,
    afterLineNumber: (op.bIndex ?? 0) + 1,
    text: op.text,
  }));
}

/* ------------------------------------------------------------------ */
/* Descriptive diff                                                    */
/* ------------------------------------------------------------------ */

export interface SnapshotDiffDescription {
  identical: boolean;
  /** True when the underlying diff used its large-document fallback:
   *  counts/hunks are a correct block replace, not a minimal edit. */
  approximate: boolean;
  lines: SnapshotCountChange;
  words: SnapshotCountChange;
  characters: { before: number; after: number; delta: number };
  title: { before: string | null; after: string | null; changed: boolean };
  /** 1-based first changed line on each side; null when identical
   *  or when that side has no line at the change (pure add/remove
   *  reports the neighbouring position instead — see fields). */
  firstChangedBeforeLine: number | null;
  firstChangedAfterLine: number | null;
  lastChangedBeforeLine: number | null;
  lastChangedAfterLine: number | null;
  /** Changed lines (added + removed) as % of the longer side. */
  changedLinePercent: number;
  hunks: SnapshotDiffHunk[];
  /** Total hunks before the maxHunks cap. */
  totalHunks: number;
  omittedHunks: number;
  /** e.g. "2 lines added, 1 line removed · 12 words added, 3 removed". */
  headline: string;
  /** Render-ready detail lines (counts, title, approximation note). */
  detailLines: string[];
}

export function describeSnapshotDiff(
  beforeInput: SnapshotDiffInput,
  afterInput: SnapshotDiffInput,
  options: SnapshotDiffOptions = {},
): SnapshotDiffDescription {
  const before = normalizeSide(beforeInput);
  const after = normalizeSide(afterInput);
  const contextLines = clampOption(options.contextLines, DEFAULT_CONTEXT_LINES, 0, 10);
  const maxHunks = clampOption(options.maxHunks, DEFAULT_MAX_HUNKS, 0, 10_000);
  const maxLinesPerHunk = clampOption(
    options.maxLinesPerHunk,
    DEFAULT_MAX_LINES_PER_HUNK,
    0,
    100_000,
  );

  const diff = diffLines(before.bodyText, after.bodyText);
  const summary = diffSummary(before.bodyText, after.bodyText);
  const beforeCounts = snapshotTextCounts(before.bodyText);
  const afterCounts = snapshotTextCounts(after.bodyText);
  const identical = summary.identical;

  const lines = countChange(
    beforeCounts.lines,
    afterCounts.lines,
    diff.added,
    diff.removed,
    diff.unchanged,
  );
  const words = countChange(
    beforeCounts.words,
    afterCounts.words,
    summary.addedWords,
    summary.removedWords,
    beforeCounts.words - summary.removedWords,
  );

  const rawHunks = identical ? [] : groupHunks(diff.ops);
  const hunks: SnapshotDiffHunk[] = rawHunks.slice(0, maxHunks).map((raw, index) => {
    const { kind, description } = describeHunk(raw, beforeCounts.lines);
    const removedAll: SnapshotDiffLine[] = raw.removes.map((op) => ({
      lineNumber: (op.aIndex ?? 0) + 1,
      text: op.text,
    }));
    const addedAll: SnapshotDiffLine[] = raw.adds.map((op) => ({
      lineNumber: (op.bIndex ?? 0) + 1,
      text: op.text,
    }));
    return {
      index,
      kind,
      description,
      beforeStartLine: removedAll[0]?.lineNumber ?? null,
      afterStartLine: addedAll[0]?.lineNumber ?? null,
      removedLines: removedAll.slice(0, maxLinesPerHunk),
      addedLines: addedAll.slice(0, maxLinesPerHunk),
      omittedRemovedLines: Math.max(0, removedAll.length - maxLinesPerHunk),
      omittedAddedLines: Math.max(0, addedAll.length - maxLinesPerHunk),
      contextBefore: toContext(
        contextLines === 0 ? [] : raw.equalBefore.slice(-contextLines),
      ),
      contextAfter: toContext(
        contextLines === 0 ? [] : raw.equalAfter.slice(0, contextLines),
      ),
      removedPreview: previewOf(removedAll),
      addedPreview: previewOf(addedAll),
    };
  });

  const changedOps = diff.ops.filter((op) => op.type !== "equal");
  const beforeChanged = changedOps
    .filter((op) => op.aIndex !== undefined)
    .map((op) => (op.aIndex as number) + 1);
  const afterChanged = changedOps
    .filter((op) => op.bIndex !== undefined)
    .map((op) => (op.bIndex as number) + 1);

  const titleChanged =
    before.title !== null && after.title !== null && before.title !== after.title;

  let headline: string;
  const detailLines: string[] = [];
  if (identical && !titleChanged) {
    headline = "No differences";
    detailLines.push(
      `Both versions have ${plural(beforeCounts.lines, "line", "lines")} and ${plural(beforeCounts.words, "word", "words")}.`,
    );
  } else {
    const parts: string[] = [];
    if (diff.added > 0) parts.push(`${plural(diff.added, "line", "lines")} added`);
    if (diff.removed > 0) {
      parts.push(`${plural(diff.removed, "line", "lines")} removed`);
    }
    if (parts.length === 0 && titleChanged) parts.push("Title changed");
    const wordParts: string[] = [];
    if (summary.addedWords > 0) {
      wordParts.push(`${plural(summary.addedWords, "word", "words")} added`);
    }
    if (summary.removedWords > 0) {
      wordParts.push(`${plural(summary.removedWords, "word", "words")} removed`);
    }
    headline =
      wordParts.length > 0 ? `${parts.join(", ")} · ${wordParts.join(", ")}` : parts.join(", ");
    detailLines.push(
      `Lines: ${beforeCounts.lines.toLocaleString("en-US")} → ${afterCounts.lines.toLocaleString("en-US")}` +
        ` · Words: ${beforeCounts.words.toLocaleString("en-US")} → ${afterCounts.words.toLocaleString("en-US")}` +
        (words.delta !== 0
          ? ` (${words.delta > 0 ? "+" : "−"}${Math.abs(words.delta).toLocaleString("en-US")})`
          : " (same total)"),
    );
    if (titleChanged) {
      detailLines.push(`Title: “${before.title}” → “${after.title}”`);
    }
    if (diff.approximate) {
      detailLines.push(
        "This is a large change, so it is shown as whole blocks replaced rather than line-by-line edits.",
      );
    }
  }

  const longerSide = Math.max(beforeCounts.lines, afterCounts.lines);
  return {
    identical,
    approximate: diff.approximate,
    lines,
    words,
    characters: {
      before: beforeCounts.characters,
      after: afterCounts.characters,
      delta: afterCounts.characters - beforeCounts.characters,
    },
    title: { before: before.title, after: after.title, changed: titleChanged },
    firstChangedBeforeLine: beforeChanged[0] ?? null,
    firstChangedAfterLine: afterChanged[0] ?? null,
    lastChangedBeforeLine: beforeChanged[beforeChanged.length - 1] ?? null,
    lastChangedAfterLine: afterChanged[afterChanged.length - 1] ?? null,
    changedLinePercent:
      longerSide === 0
        ? 0
        : Math.round(((diff.added + diff.removed) / longerSide) * 1000) / 10,
    hunks,
    totalHunks: rawHunks.length,
    omittedHunks: Math.max(0, rawHunks.length - hunks.length),
    headline,
    detailLines,
  };
}

/* ------------------------------------------------------------------ */
/* Restore preview                                                     */
/* ------------------------------------------------------------------ */

/**
 * What the caller will do about the current version before a
 * restore replaces it. The preview only promises a safety snapshot
 * for "will-take"/"already-taken"; "none"/"unknown" copy says so
 * plainly instead of implying an undo that does not exist.
 */
export type SnapshotRestoreSafety =
  | "will-take"
  | "already-taken"
  | "none"
  | "unknown";

export interface SnapshotRestorePreviewInput {
  snapshot: SnapshotTextSide;
  current: SnapshotTextSide;
  safety?: SnapshotRestoreSafety;
  options?: SnapshotDiffOptions;
}

export interface SnapshotRestorePreview {
  snapshotId: string | null;
  snapshotLabel: string;
  branchName: string | null;
  snapshotCreatedAt: number | null;
  /** True when restoring would change nothing (same text + title). */
  isNoOp: boolean;
  /** Confirm UI should be shown whenever this is not a no-op. */
  requiresConfirmation: boolean;
  safety: SnapshotRestoreSafety;
  /**
   * The diff in restore direction: before = current document,
   * after = snapshot. `diff.lines.added` lines come back,
   * `diff.lines.removed` current lines are replaced.
   */
  diff: SnapshotDiffDescription;
  /** Lines/words the restore brings back into the document. */
  restoredLines: number;
  restoredWords: number;
  /** Current lines/words the restore replaces. */
  replacedLines: number;
  replacedWords: number;
  titleWillChange: boolean;
  /** e.g. `Restore “Before the rewrite”?` */
  headline: string;
  /** Render-ready explanation lines, safety line last. */
  bodyLines: string[];
  confirmLabel: string;
  cancelLabel: string;
}

export function buildSnapshotRestorePreview(
  input: SnapshotRestorePreviewInput,
): SnapshotRestorePreview {
  const snapshot = normalizeSide(input.snapshot);
  const current = normalizeSide(input.current);
  const safety: SnapshotRestoreSafety =
    input.safety === "will-take" ||
    input.safety === "already-taken" ||
    input.safety === "none"
      ? input.safety
      : "unknown";

  // Restore direction: current → snapshot.
  const diff = describeSnapshotDiff(
    { bodyText: current.bodyText, title: current.title ?? undefined },
    { bodyText: snapshot.bodyText, title: snapshot.title ?? undefined },
    input.options,
  );
  const isNoOp = diff.identical && !diff.title.changed;
  const label = snapshot.label ?? "this snapshot";

  const bodyLines: string[] = [];
  if (isNoOp) {
    bodyLines.push(
      `Your current version already matches “${label}”, so restoring would not change anything.`,
    );
  } else {
    bodyLines.push(
      `Restoring replaces your current version with “${label}”` +
        (snapshot.branchName ? ` from the ${snapshot.branchName} branch` : "") +
        ".",
    );
    bodyLines.push(diff.headline + ".");
    bodyLines.push(...diff.detailLines);
    if (safety === "will-take") {
      bodyLines.push(
        "Before anything is replaced, your current version is saved as a new snapshot — so you can undo this restore by restoring that one.",
      );
    } else if (safety === "already-taken") {
      bodyLines.push(
        "Your current version is already saved as a snapshot, so you can undo this restore by restoring that one.",
      );
    } else if (safety === "none") {
      bodyLines.push(
        "No safety snapshot of your current version will be taken first. Take one before restoring if you want a way back.",
      );
    } else {
      bodyLines.push(
        "Check whether a safety snapshot of your current version is taken first if you want a way back.",
      );
    }
  }

  return {
    snapshotId: snapshot.id,
    snapshotLabel: label,
    branchName: snapshot.branchName,
    snapshotCreatedAt: snapshot.createdAt,
    isNoOp,
    requiresConfirmation: !isNoOp,
    safety,
    diff,
    restoredLines: diff.lines.added,
    restoredWords: diff.words.added,
    replacedLines: diff.lines.removed,
    replacedWords: diff.words.removed,
    titleWillChange: diff.title.changed,
    headline: isNoOp ? `Already matches “${label}”` : `Restore “${label}”?`,
    bodyLines,
    confirmLabel: "Yes, restore this version",
    cancelLabel: "Keep current version",
  };
}
