// VersoPad editor operations — pure EditorState -> Transaction helpers
// behind VersoEditorHandle (Editor.tsx). Kept DOM/React-free so section
// moves, kind changes, and find/replace are unit-testable headlessly.
// Every operation is a single transaction (one undo step) or null when it
// would be a no-op.

import { Fragment, Slice } from "prosemirror-model";
import type { Mark, Node as ProseMirrorNode } from "prosemirror-model";
import { Selection, TextSelection } from "prosemirror-state";
import type { EditorState, Transaction } from "prosemirror-state";

import { newSectionNode, versoSchema } from "./schema";
import {
  isAutoSectionLabel,
  isSectionKind,
  nextAutoSectionLabel,
} from "./sections";
import type { SectionKind } from "./sections";

export interface SectionRange {
  index: number;
  /** Position of the section node itself. */
  pos: number;
  /** Position just after the section node. */
  end: number;
  node: ProseMirrorNode;
}

export function sectionRanges(doc: ProseMirrorNode): SectionRange[] {
  const ranges: SectionRange[] = [];
  doc.forEach((node, offset, index) => {
    ranges.push({ index, pos: offset, end: offset + node.nodeSize, node });
  });
  return ranges;
}

export function findSection(
  doc: ProseMirrorNode,
  id: string,
): SectionRange | null {
  return sectionRanges(doc).find((r) => r.node.attrs.id === id) ?? null;
}

/** Index of the section containing the selection anchor (0 if unknown). */
export function currentSectionIndex(state: EditorState): number {
  const { $anchor } = state.selection;
  if ($anchor.depth >= 1) {
    const index = $anchor.index(0);
    if (index >= 0 && index < state.doc.childCount) return index;
  }
  return 0;
}

/**
 * Id of the section containing the selection anchor, or null for an
 * empty/sectionless document. Unlike currentSectionIndex (which falls
 * back to 0 for addSection), this never guesses: a NodeSelection of a
 * whole section reports that section, a cursor between sections
 * reports the following section (or the last one at document end).
 */
export function cursorSectionId(state: EditorState): string | null {
  const ranges = sectionRanges(state.doc);
  if (ranges.length === 0) return null;
  const { $anchor, anchor } = state.selection;
  if ($anchor.depth >= 1) {
    const index = $anchor.index(0);
    const range = ranges[index];
    if (range) {
      const id = range.node.attrs.id;
      return typeof id === "string" && id.length > 0 ? id : null;
    }
  }
  const containing =
    ranges.find((r) => anchor >= r.pos && anchor < r.end) ??
    ranges[ranges.length - 1];
  const id = containing.node.attrs.id;
  return typeof id === "string" && id.length > 0 ? id : null;
}

let fallbackIdCounter = 0;

/** Collision-free section id (uuid where available). */
export function newSectionId(doc: ProseMirrorNode): string {
  const existing = new Set(sectionRanges(doc).map((r) => r.node.attrs.id));
  const cryptoObj = globalThis.crypto;
  for (let attempt = 0; attempt < 8; attempt++) {
    const id =
      typeof cryptoObj?.randomUUID === "function"
        ? cryptoObj.randomUUID()
        : `section-${Date.now().toString(36)}-${(++fallbackIdCounter).toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
    if (!existing.has(id)) return id;
  }
  return `section-${Date.now().toString(36)}-${++fallbackIdCounter}`;
}

/**
 * Insert a new empty section of `kind` immediately after the section
 * containing the cursor, with the next free auto label ("Hook 1", …).
 * Cursor lands in the new section's first paragraph.
 */
export function addSectionTransaction(
  state: EditorState,
  kind: SectionKind,
): Transaction {
  const safeKind: SectionKind = isSectionKind(kind) ? kind : "verse";
  const ranges = sectionRanges(state.doc);
  const current = ranges[currentSectionIndex(state)] ?? ranges[ranges.length - 1];
  const label = nextAutoSectionLabel(
    safeKind,
    ranges.map((r) => String(r.node.attrs.label ?? "")),
  );
  const section = newSectionNode(newSectionId(state.doc), safeKind, label);
  const insertPos = current ? current.end : state.doc.content.size;
  const tr = state.tr.insert(insertPos, section);
  // insertPos+1 = inside section, +1 more = inside its first paragraph.
  tr.setSelection(TextSelection.create(tr.doc, insertPos + 2));
  return tr.scrollIntoView();
}

/**
 * Swap a section with its neighbour. Selection inside either swapped
 * section follows its content. Null when already at the edge / unknown id.
 */
export function moveSectionTransaction(
  state: EditorState,
  id: string,
  dir: -1 | 1,
): Transaction | null {
  const ranges = sectionRanges(state.doc);
  const from = ranges.findIndex((r) => r.node.attrs.id === id);
  const to = from + dir;
  if (from < 0 || to < 0 || to >= ranges.length) return null;

  const order = ranges.map((r) => r.node);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);

  // New start position of each original section index after the swap.
  const newPosByOldIndex = new Map<number, number>();
  {
    let pos = 0;
    const oldIndexByNode = new Map(ranges.map((r) => [r.node, r.index]));
    for (const node of order) {
      newPosByOldIndex.set(oldIndexByNode.get(node) as number, pos);
      pos += node.nodeSize;
    }
  }
  const remap = (pos: number): number => {
    for (const range of ranges) {
      if (pos >= range.pos && pos <= range.end) {
        return (newPosByOldIndex.get(range.index) as number) + (pos - range.pos);
      }
    }
    return pos;
  };

  const tr = state.tr.replace(
    0,
    state.doc.content.size,
    new Slice(Fragment.from(order), 0, 0),
  );
  const { anchor, head } = state.selection;
  try {
    tr.setSelection(
      TextSelection.create(tr.doc, remap(anchor), remap(head)),
    );
  } catch {
    tr.setSelection(Selection.near(tr.doc.resolve(remap(anchor))));
  }
  return tr.scrollIntoView();
}

/**
 * Change a section's kind. The label is regenerated only when it was an
 * auto label for the old kind; custom labels survive. Null if unknown id
 * or already that kind (with nothing to relabel).
 */
export function setSectionKindTransaction(
  state: EditorState,
  id: string,
  kind: SectionKind,
): Transaction | null {
  if (!isSectionKind(kind)) return null;
  const range = findSection(state.doc, id);
  if (!range) return null;
  const oldKind = range.node.attrs.kind as SectionKind;
  const oldLabel = String(range.node.attrs.label ?? "");
  let label = oldLabel;
  if (isAutoSectionLabel(oldLabel, oldKind)) {
    label = nextAutoSectionLabel(
      kind,
      sectionRanges(state.doc)
        .filter((r) => r.node.attrs.id !== id)
        .map((r) => String(r.node.attrs.label ?? "")),
    );
  }
  if (oldKind === kind && label === oldLabel) return null;
  return state.tr.setNodeMarkup(range.pos, undefined, {
    ...range.node.attrs,
    kind,
    label,
  });
}

/**
 * Repair duplicate/missing section ids (e.g. pasting a copied section
 * duplicates its id, which would make moveSection/scrollToSection target
 * the first copy). Returns null when ids are already unique. Wired as an
 * appendTransaction in Editor.tsx with addToHistory:false.
 */
export function repairSectionIdsTransaction(
  state: EditorState,
): Transaction | null {
  const ranges = sectionRanges(state.doc);
  const seen = new Set<string>();
  let tr: Transaction | null = null;
  for (const range of ranges) {
    const id = range.node.attrs.id;
    if (typeof id === "string" && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      continue;
    }
    tr ??= state.tr;
    // newSectionId checks the pre-repair doc; also avoid ids minted in
    // this same pass via `seen`.
    let fresh = newSectionId(state.doc);
    while (seen.has(fresh)) fresh = newSectionId(state.doc);
    seen.add(fresh);
    tr.setNodeMarkup(range.pos, undefined, { ...range.node.attrs, id: fresh });
  }
  return tr;
}

/* ---------- Find / replace ---------- */

/**
 * One inline run of a block: a text node (or a hard_break, length 1,
 * text "\n"). Find/replace maps match offsets to document positions
 * through runs instead of a per-character cell array — on a 100k-word
 * document the cell array was ~700k objects and dominated the search
 * (lane G3: miss 95-130ms before, see docs/lanes/G3-canvas.md).
 */
interface InlineRun {
  /** Character offset of this run in the block text. */
  start: number;
  /** Document position of this run's first character. */
  pos: number;
  length: number;
  marks: readonly Mark[];
}

interface BlockText {
  text: string;
  runs: InlineRun[];
}

/** Per-textblock plain text; hard_break is "\n" (a match barrier). */
function blockTexts(doc: ProseMirrorNode): BlockText[] {
  const blocks: BlockText[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    const parts: string[] = [];
    const runs: InlineRun[] = [];
    let length = 0;
    node.forEach((child, offset) => {
      const childPos = pos + 1 + offset;
      if (child.isText && child.text) {
        parts.push(child.text);
        runs.push({
          start: length,
          pos: childPos,
          length: child.text.length,
          marks: child.marks,
        });
        length += child.text.length;
      } else if (child.type === versoSchema.nodes.hard_break) {
        parts.push("\n");
        runs.push({ start: length, pos: childPos, length: 1, marks: [] });
        length += 1;
      }
    });
    blocks.push({ text: parts.length === 1 ? parts[0] : parts.join(""), runs });
    return false;
  });
  return blocks;
}

/** Document position + marks for a block-text character offset. */
function runAt(block: BlockText, offset: number): InlineRun {
  // Matches arrive in document order and blocks are small; a linear
  // scan from the end (matches cluster late in long blocks rarely)
  // would be wrong-headed — binary search the run starts.
  let low = 0;
  let high = block.runs.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (block.runs[mid].start <= offset) low = mid;
    else high = mid - 1;
  }
  return block.runs[low];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replacementFragment(
  replacement: string,
  marks: readonly Mark[],
): Fragment {
  const parts = replacement.split("\n");
  const nodes: ProseMirrorNode[] = [];
  parts.forEach((part, index) => {
    if (index > 0) nodes.push(versoSchema.nodes.hard_break.create());
    if (part.length > 0) nodes.push(versoSchema.text(part, [...marks]));
  });
  return Fragment.from(nodes);
}

export interface FindReplaceResult {
  transaction: Transaction | null;
  count: number;
}

/**
 * Plain-text find/replace across all sections. Case-insensitive (lyric
 * search should not care about sentence capitalization); matches never
 * cross a block or hard_break boundary, and a query containing "\n"
 * matches nothing. The replacement inherits the marks of the first matched
 * character (so replacing inside a bold run stays bold; a match spanning
 * differently-marked runs takes the first run's marks — documented limit).
 * "\n" in the replacement becomes a hard_break. `all=false` replaces only
 * the first match in document order. One transaction = one undo step.
 */
export function findReplaceTransaction(
  state: EditorState,
  query: string,
  replacement: string,
  all: boolean,
): FindReplaceResult {
  if (!query || query.includes("\n")) return { transaction: null, count: 0 };
  // Literal case-insensitive search. indexOf on the lowercased block
  // is far cheaper than a regex exec per block on large documents;
  // the regex path remains for inputs whose lowercase form changes
  // length (offset-shifting folds like İ), where indexOf offsets
  // would no longer map back to the original text.
  const queryLower = query.toLowerCase();
  const pattern =
    queryLower.length === query.length
      ? null
      : new RegExp(escapeRegExp(query), "gi");

  interface Match {
    from: number;
    to: number;
    marks: readonly Mark[];
  }
  const matches: Match[] = [];
  for (const block of blockTexts(state.doc)) {
    const starts: number[] = [];
    let foldShifted = false;
    if (pattern === null) {
      const haystack = block.text.toLowerCase();
      foldShifted = haystack.length !== block.text.length;
      if (!foldShifted) {
        let index = haystack.indexOf(queryLower);
        while (index !== -1) {
          starts.push(index);
          if (!all) break;
          index = haystack.indexOf(queryLower, index + queryLower.length);
        }
      }
    }
    if (pattern !== null || foldShifted) {
      const fallback = pattern ?? new RegExp(escapeRegExp(query), "gi");
      fallback.lastIndex = 0;
      let found: RegExpExecArray | null;
      while ((found = fallback.exec(block.text)) !== null) {
        if (found[0].length > 0) {
          starts.push(found.index);
          if (!all) break;
        } else {
          fallback.lastIndex++;
        }
      }
    }
    for (const start of starts) {
      const end = start + query.length;
      const firstRun = runAt(block, start);
      const lastRun = runAt(block, end - 1);
      matches.push({
        from: firstRun.pos + (start - firstRun.start),
        to: lastRun.pos + (end - 1 - lastRun.start) + 1,
        marks: firstRun.marks,
      });
    }
    if (!all && matches.length > 0) break;
  }
  if (matches.length === 0) return { transaction: null, count: 0 };

  const tr = state.tr;
  // Right-to-left so earlier positions stay valid.
  for (const match of [...matches].reverse()) {
    const fragment = replacementFragment(replacement, match.marks);
    if (fragment.size === 0) {
      tr.delete(match.from, match.to);
    } else {
      tr.replaceWith(match.from, match.to, fragment);
    }
  }
  return { transaction: tr.scrollIntoView(), count: matches.length };
}

/* ---------- Insert text at cursor ---------- */

/**
 * Replace the current selection with plain `text` as one transaction
 * (one undo step). "\n" becomes a hard_break, matching find/replace.
 * Inserted text inherits the marks at the selection start (stored
 * marks win, so a pending bold toggle applies). The cursor lands
 * immediately after the inserted text. Returns null for empty text —
 * callers must not dispatch a no-op or claim an insert happened.
 *
 * This is the proper replacement for the old DOM
 * execCommand("insertText") path: it works off ProseMirror state, so
 * the selection survives focus moving to a sheet/palette (the DOM
 * selection does not), and it is unit-testable headlessly.
 */
export function insertTextTransaction(
  state: EditorState,
  text: string,
): Transaction | null {
  if (!text) return null;
  const marks = state.storedMarks ?? state.selection.$from.marks();
  const fragment = replacementFragment(text, marks);
  if (fragment.size === 0) return null;
  const { from } = state.selection;
  const tr = state.tr.replaceSelection(new Slice(fragment, 0, 0));
  const cursor = Math.min(from + fragment.size, tr.doc.content.size);
  try {
    tr.setSelection(TextSelection.create(tr.doc, cursor));
  } catch {
    tr.setSelection(Selection.near(tr.doc.resolve(cursor)));
  }
  return tr.scrollIntoView();
}
