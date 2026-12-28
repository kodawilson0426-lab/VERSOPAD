// Original line-level diff for snapshot comparison.
//
// Algorithm: common prefix/suffix trim, then a classic longest-common-
// subsequence dynamic program over the remaining middle (backtracked
// into equal/add/remove ops). Deterministic: on ties the backtrack
// prefers removals before additions, so a changed line reads as
// "- old / + new" in that order.
//
// Size guard: the DP table is (m+1)*(n+1) cells. Above MAX_DP_CELLS
// (very large documents) we skip the DP and report the whole trimmed
// middle as removed-then-added. That is still a correct edit script
// (applying it transforms A into B), just not a minimal one; the
// result is flagged `approximate: true` so UI can label it honestly.

import { countWords, splitLines } from "./core";

export type DiffOpType = "equal" | "add" | "remove";

export interface DiffOp {
  type: DiffOpType;
  text: string;
  /** Line index in the left (older) text; present for equal/remove. */
  aIndex?: number;
  /** Line index in the right (newer) text; present for equal/add. */
  bIndex?: number;
}

export interface LineDiff {
  ops: DiffOp[];
  added: number;
  removed: number;
  unchanged: number;
  /** True when the size guard replaced the minimal diff with a block replace. */
  approximate: boolean;
}

export interface DiffSummary {
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  /** Signed word-count change (newer minus older). */
  wordDelta: number;
  /** 0-based line index in the newer text of the first change, -1 if none. */
  firstChangedLine: number;
  approximate: boolean;
  identical: boolean;
  /** Human line, e.g. "+3 lines, −1 line, +12 words" or "No changes". */
  summaryText: string;
}

const MAX_DP_CELLS = 2_000_000;

export function diffLines(before: string, after: string): LineDiff {
  const a = splitLines(before);
  const b = splitLines(after);
  const ops: DiffOp[] = [];

  // Trim common prefix/suffix so the DP only sees the changed middle.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let aEnd = a.length;
  let bEnd = b.length;
  while (aEnd > start && bEnd > start && a[aEnd - 1] === b[bEnd - 1]) {
    aEnd -= 1;
    bEnd -= 1;
  }
  for (let i = 0; i < start; i += 1) {
    ops.push({ type: "equal", text: a[i], aIndex: i, bIndex: i });
  }

  const aMid = a.slice(start, aEnd);
  const bMid = b.slice(start, bEnd);
  let approximate = false;

  if (aMid.length === 0 || bMid.length === 0) {
    for (let i = 0; i < aMid.length; i += 1) {
      ops.push({ type: "remove", text: aMid[i], aIndex: start + i });
    }
    for (let j = 0; j < bMid.length; j += 1) {
      ops.push({ type: "add", text: bMid[j], bIndex: start + j });
    }
  } else if ((aMid.length + 1) * (bMid.length + 1) > MAX_DP_CELLS) {
    approximate = true;
    for (let i = 0; i < aMid.length; i += 1) {
      ops.push({ type: "remove", text: aMid[i], aIndex: start + i });
    }
    for (let j = 0; j < bMid.length; j += 1) {
      ops.push({ type: "add", text: bMid[j], bIndex: start + j });
    }
  } else {
    ops.push(...lcsOps(aMid, bMid, start));
  }

  for (let i = aEnd, j = bEnd; i < a.length; i += 1, j += 1) {
    ops.push({ type: "equal", text: a[i], aIndex: i, bIndex: j });
  }

  let added = 0;
  let removed = 0;
  let unchanged = 0;
  for (const op of ops) {
    if (op.type === "add") added += 1;
    else if (op.type === "remove") removed += 1;
    else unchanged += 1;
  }
  return { ops, added, removed, unchanged, approximate };
}

/** LCS dynamic program over the trimmed middle; `offset` shifts indices. */
function lcsOps(a: string[], b: string[], offset: number): DiffOp[] {
  const m = a.length;
  const n = b.length;
  const width = n + 1;
  const table = new Uint32Array((m + 1) * width);
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      table[i * width + j] =
        a[i] === b[j]
          ? table[(i + 1) * width + (j + 1)] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + (j + 1)]);
    }
  }
  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ type: "equal", text: a[i], aIndex: offset + i, bIndex: offset + j });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + (j + 1)]) {
      // Tie -> remove first, so edits read "- old" then "+ new".
      ops.push({ type: "remove", text: a[i], aIndex: offset + i });
      i += 1;
    } else {
      ops.push({ type: "add", text: b[j], bIndex: offset + j });
      j += 1;
    }
  }
  while (i < m) {
    ops.push({ type: "remove", text: a[i], aIndex: offset + i });
    i += 1;
  }
  while (j < n) {
    ops.push({ type: "add", text: b[j], bIndex: offset + j });
    j += 1;
  }
  return ops;
}

function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function diffSummary(before: string, after: string): DiffSummary {
  const diff = diffLines(before, after);
  const wordDelta = countWords(after) - countWords(before);
  const identical = diff.added === 0 && diff.removed === 0;

  let firstChangedLine = -1;
  let newerLinesSeen = 0;
  for (const op of diff.ops) {
    if (op.type !== "equal") {
      // For a removal, the change sits where the line used to be: the
      // count of newer-text lines emitted before it.
      firstChangedLine = op.type === "add" ? (op.bIndex ?? newerLinesSeen) : newerLinesSeen;
      break;
    }
    newerLinesSeen += 1;
  }

  let summaryText: string;
  if (identical) {
    summaryText = "No changes";
  } else {
    const parts: string[] = [];
    if (diff.added > 0) parts.push(`+${plural(diff.added, "line", "lines")}`);
    if (diff.removed > 0) parts.push(`−${plural(diff.removed, "line", "lines")}`);
    if (wordDelta !== 0) {
      const sign = wordDelta > 0 ? "+" : "−";
      parts.push(`${sign}${plural(Math.abs(wordDelta), "word", "words")}`);
    }
    summaryText = parts.join(", ");
    if (diff.approximate) summaryText += " (approximate)";
  }

  return {
    addedLines: diff.added,
    removedLines: diff.removed,
    unchangedLines: diff.unchanged,
    wordDelta,
    firstChangedLine,
    approximate: diff.approximate,
    identical,
    summaryText,
  };
}
