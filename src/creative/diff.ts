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
  /** Words added inside changed lines (word-level, not just net). */
  addedWords: number;
  /** Words removed inside changed lines. */
  removedWords: number;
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
  // Word-level totals over changed lines only (capped pairs, complete
  // totals) so a same-length rewrite still reports +A/−R words.
  const paired = pairedFromLineDiff(diff, 0);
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
    if (paired.addedWords > 0 && paired.removedWords > 0) {
      parts.push(`+${paired.addedWords}/−${paired.removedWords} words`);
    } else if (wordDelta !== 0) {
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
    addedWords: paired.addedWords,
    removedWords: paired.removedWords,
    firstChangedLine,
    approximate: diff.approximate,
    identical,
    summaryText,
  };
}

// ---------------------------------------------------------------------------
// word-level diff (snapshot polish: what changed inside a changed line)
// ---------------------------------------------------------------------------

export interface WordDiffOp {
  type: DiffOpType;
  /** Token text; whitespace runs are tokens too, so concatenating the
   * equal+add ops reconstructs `after` exactly (equal+remove: before). */
  text: string;
}

export interface WordDiff {
  ops: WordDiffOp[];
  addedWords: number;
  removedWords: number;
  unchangedWords: number;
  /** True when the size guard replaced the minimal diff with a block. */
  approximate: boolean;
}

const MAX_WORD_DP_CELLS = 400_000;

/** Tokens: word runs and the whitespace between them, in order. */
export function tokenizeWords(text: string): string[] {
  return text.match(/\s+|\S+/g) ?? [];
}

const isWordToken = (token: string): boolean => /[\p{L}\p{N}]/u.test(token);

/**
 * Word-level diff of two texts (typically one changed line pair).
 * Same trim + LCS approach as diffLines, over word/whitespace
 * tokens. Deterministic; ties prefer removals before additions.
 */
export function diffWords(before: string, after: string): WordDiff {
  const a = tokenizeWords(before);
  const b = tokenizeWords(after);
  const ops: WordDiffOp[] = [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let aEnd = a.length;
  let bEnd = b.length;
  while (aEnd > start && bEnd > start && a[aEnd - 1] === b[bEnd - 1]) {
    aEnd -= 1;
    bEnd -= 1;
  }
  for (let i = 0; i < start; i += 1) ops.push({ type: "equal", text: a[i] });
  const aMid = a.slice(start, aEnd);
  const bMid = b.slice(start, bEnd);
  let approximate = false;
  if (
    aMid.length === 0 ||
    bMid.length === 0 ||
    (aMid.length + 1) * (bMid.length + 1) > MAX_WORD_DP_CELLS
  ) {
    approximate =
      aMid.length > 0 &&
      bMid.length > 0 &&
      (aMid.length + 1) * (bMid.length + 1) > MAX_WORD_DP_CELLS;
    for (const token of aMid) ops.push({ type: "remove", text: token });
    for (const token of bMid) ops.push({ type: "add", text: token });
  } else {
    const m = aMid.length;
    const n = bMid.length;
    const width = n + 1;
    // Weighted LCS: a matched word scores 2, matched whitespace 1,
    // so alignment never sacrifices a word to match extra spaces.
    const table = new Uint32Array((m + 1) * width);
    for (let i = m - 1; i >= 0; i -= 1) {
      for (let j = n - 1; j >= 0; j -= 1) {
        table[i * width + j] =
          aMid[i] === bMid[j]
            ? table[(i + 1) * width + (j + 1)] + (isWordToken(aMid[i]) ? 2 : 1)
            : Math.max(table[(i + 1) * width + j], table[i * width + (j + 1)]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (aMid[i] === bMid[j]) {
        ops.push({ type: "equal", text: aMid[i] });
        i += 1;
        j += 1;
      } else if (table[(i + 1) * width + j] >= table[i * width + (j + 1)]) {
        ops.push({ type: "remove", text: aMid[i] });
        i += 1;
      } else {
        ops.push({ type: "add", text: bMid[j] });
        j += 1;
      }
    }
    while (i < m) ops.push({ type: "remove", text: aMid[i++] });
    while (j < n) ops.push({ type: "add", text: bMid[j++] });
  }
  for (let i = aEnd; i < a.length; i += 1) ops.push({ type: "equal", text: a[i] });

  // Merge adjacent same-type ops so rendering gets runs, not confetti.
  const merged: WordDiffOp[] = [];
  for (const op of ops) {
    const last = merged[merged.length - 1];
    if (last && last.type === op.type) last.text += op.text;
    else merged.push({ ...op });
  }
  let addedWords = 0;
  let removedWords = 0;
  let unchangedWords = 0;
  for (const op of ops) {
    if (!isWordToken(op.text)) continue;
    if (op.type === "add") addedWords += 1;
    else if (op.type === "remove") removedWords += 1;
    else unchangedWords += 1;
  }
  return { ops: merged, addedWords, removedWords, unchangedWords, approximate };
}

export interface ChangedLinePair {
  aIndex: number;
  bIndex: number;
  before: string;
  after: string;
  words: WordDiff;
}

export interface PairedLineDiffs {
  pairs: ChangedLinePair[];
  /** Changed-line pairs beyond the cap that were not word-diffed. */
  truncatedPairs: number;
  /** Word totals across ALL changed lines (paired via word diff,
   * unpaired lines counted whole), so summary numbers stay complete
   * even when `pairs` is capped. */
  addedWords: number;
  removedWords: number;
  approximate: boolean;
}

/**
 * Pair each removed line with the added line that replaced it
 * (consecutive remove block followed by add block, index-wise) and
 * word-diff the pairs that are recognizably the same line edited —
 * at least a quarter of the longer line's words unchanged, or both
 * lines short. Wholly replaced lines stay unpaired (a word diff of
 * unrelated lines is noise) but still count toward the word totals.
 */
export function pairedLineWordDiffs(
  before: string,
  after: string,
  options: { maxPairs?: number } = {},
): PairedLineDiffs {
  const maxPairs = Number.isFinite(options.maxPairs)
    ? Math.max(0, Math.trunc(options.maxPairs as number))
    : 50;
  return pairedFromLineDiff(diffLines(before, after), maxPairs);
}

function pairedFromLineDiff(diff: LineDiff, maxPairs: number): PairedLineDiffs {
  const pairs: ChangedLinePair[] = [];
  let truncatedPairs = 0;
  let addedWords = 0;
  let removedWords = 0;
  let approximate = diff.approximate;

  let i = 0;
  while (i < diff.ops.length) {
    if (diff.ops[i].type === "equal") {
      i += 1;
      continue;
    }
    const removes: DiffOp[] = [];
    const adds: DiffOp[] = [];
    while (i < diff.ops.length && diff.ops[i].type === "remove") removes.push(diff.ops[i++]);
    while (i < diff.ops.length && diff.ops[i].type === "add") adds.push(diff.ops[i++]);
    const pairCount = Math.min(removes.length, adds.length);
    for (let k = 0; k < pairCount; k += 1) {
      const words = diffWords(removes[k].text, adds[k].text);
      if (words.approximate) approximate = true;
      addedWords += words.addedWords;
      removedWords += words.removedWords;
      const longer = Math.max(
        words.unchangedWords + words.removedWords,
        words.unchangedWords + words.addedWords,
      );
      const recognizablySame =
        longer <= 3 || words.unchangedWords / longer >= 0.25;
      if (!recognizablySame) continue;
      if (pairs.length < maxPairs) {
        pairs.push({
          aIndex: removes[k].aIndex ?? -1,
          bIndex: adds[k].bIndex ?? -1,
          before: removes[k].text,
          after: adds[k].text,
          words,
        });
      } else {
        truncatedPairs += 1;
      }
    }
    for (let k = pairCount; k < removes.length; k += 1) {
      removedWords += countWords(removes[k].text);
    }
    for (let k = pairCount; k < adds.length; k += 1) {
      addedWords += countWords(adds[k].text);
    }
  }
  return { pairs, truncatedPairs, addedWords, removedWords, approximate };
}
