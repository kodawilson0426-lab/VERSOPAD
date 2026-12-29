// VersoPad sections — pure JSON layer (no ProseMirror import).
//
// M1 document bodyJson is v2: doc > section+ > block+ (paragraph/heading).
// Section attrs: {id, kind, label}. M0 documents (doc > block+) migrate by
// wrapping their blocks in one {kind:"verse", label:"Verse 1"} section.
//
// Everything here is defensive: stored data is untrusted, so normalization
// never throws and preserves user words wherever they are found (unknown
// wrappers are flattened, unknown marks dropped, bad attrs repaired).
// Deterministic fallback ids/labels mean getSections(bodyJson) and the
// editor's migrated doc agree on section identity for the same input.

import type { SectionInfo, SectionKind } from "../contract";

export type { SectionInfo, SectionKind };

export const SECTION_KINDS: readonly SectionKind[] = [
  "verse",
  "hook",
  "chorus",
  "bridge",
  "intro",
  "outro",
  "adlibs",
  "notes",
  // v3 universal kinds (novel/poem/screenplay/general).
  "chapter",
  "scene",
  "stanza",
  "act",
  "part",
];

export const SECTION_KIND_LABELS: Record<SectionKind, string> = {
  verse: "Verse",
  hook: "Hook",
  chorus: "Chorus",
  bridge: "Bridge",
  intro: "Intro",
  outro: "Outro",
  adlibs: "Ad-libs",
  notes: "Notes",
  chapter: "Chapter",
  scene: "Scene",
  stanza: "Stanza",
  act: "Act",
  part: "Part",
};

export function isSectionKind(value: unknown): value is SectionKind {
  return (
    typeof value === "string" &&
    (SECTION_KINDS as readonly string[]).includes(value)
  );
}

/** "Hook 1" style auto label. */
export function autoSectionLabel(kind: SectionKind, n: number): string {
  return `${SECTION_KIND_LABELS[kind]} ${n}`;
}

/**
 * True when `label` looks auto-generated for `kind` ("Hook", "Hook 2", …),
 * so setSectionKind may relabel it. A custom label ("Final hook!!") is not
 * auto and is preserved across kind changes.
 */
export function isAutoSectionLabel(label: string, kind: SectionKind): boolean {
  const base = SECTION_KIND_LABELS[kind].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${base}( \\d+)?$`, "i").test(label.trim());
}

/**
 * Smallest unused auto label for `kind` given the labels already present
 * (case-insensitive). Fills gaps: Hook 1 + Hook 3 present -> "Hook 2".
 */
export function nextAutoSectionLabel(
  kind: SectionKind,
  existingLabels: Iterable<string>,
): string {
  const taken = new Set<string>();
  for (const label of existingLabels) taken.add(label.trim().toLowerCase());
  for (let n = 1; ; n++) {
    const candidate = autoSectionLabel(kind, n);
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/* ---------- Normalized JSON shapes (schema v2) ---------- */

export interface InlineJson {
  type: "text" | "hard_break";
  text?: string;
  marks?: { type: "strong" | "em" }[];
}

export interface BlockJson {
  type: "paragraph" | "heading";
  attrs?: { level: 1 | 2 | 3 };
  content?: InlineJson[];
}

export interface SectionJson {
  type: "section";
  attrs: { id: string; kind: SectionKind; label: string };
  content: BlockJson[];
}

export interface DocJson {
  type: "doc";
  content: SectionJson[];
}

const MAX_LABEL_LENGTH = 200;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampHeadingLevel(value: unknown): 1 | 2 | 3 {
  const level = typeof value === "number" ? Math.trunc(value) : 1;
  if (level <= 1) return 1;
  if (level >= 3) return 3;
  return 2;
}

function sanitizeMarks(value: unknown): InlineJson["marks"] {
  if (!Array.isArray(value)) return undefined;
  const marks: { type: "strong" | "em" }[] = [];
  for (const mark of value) {
    if (!isRecord(mark)) continue;
    if (
      (mark.type === "strong" || mark.type === "em") &&
      !marks.some((m) => m.type === mark.type)
    ) {
      marks.push({ type: mark.type });
    }
  }
  return marks.length > 0 ? marks : undefined;
}

/** Flatten arbitrary inline content to text/hard_break nodes. */
function sanitizeInline(content: unknown, out: InlineJson[]): void {
  if (!Array.isArray(content)) return;
  for (const child of content) {
    if (!isRecord(child)) continue;
    if (child.type === "text") {
      if (typeof child.text === "string" && child.text.length > 0) {
        const marks = sanitizeMarks(child.marks);
        out.push(
          marks
            ? { type: "text", text: child.text, marks }
            : { type: "text", text: child.text },
        );
      }
    } else if (child.type === "hard_break") {
      out.push({ type: "hard_break" });
    } else if (Array.isArray(child.content)) {
      // Unknown inline wrapper: keep the words inside it.
      sanitizeInline(child.content, out);
    }
  }
}

function sanitizeBlock(node: Record<string, unknown>): BlockJson {
  const inline: InlineJson[] = [];
  sanitizeInline(node.content, inline);
  const block: BlockJson =
    node.type === "heading"
      ? {
          type: "heading",
          attrs: {
            level: clampHeadingLevel(
              isRecord(node.attrs) ? node.attrs.level : undefined,
            ),
          },
        }
      : { type: "paragraph" };
  if (inline.length > 0) block.content = inline;
  return block;
}

/**
 * Flatten arbitrary block-level content to paragraph/heading blocks.
 * Unknown containers (blockquote, nested section, …) contribute their
 * descendant blocks; stray inline/text becomes a paragraph.
 */
function sanitizeBlocks(content: unknown, out: BlockJson[]): void {
  if (!Array.isArray(content)) return;
  for (const child of content) {
    if (!isRecord(child)) continue;
    if (child.type === "paragraph" || child.type === "heading") {
      out.push(sanitizeBlock(child));
    } else if (
      child.type === "text" ||
      child.type === "hard_break" ||
      !Array.isArray(child.content)
    ) {
      const inline: InlineJson[] = [];
      sanitizeInline([child], inline);
      if (inline.length > 0) out.push({ type: "paragraph", content: inline });
    } else {
      // Container: recurse; if it held only inline content, the recursion
      // above turns each stray inline node into its own paragraph — merge
      // is unnecessary for corrupt-data recovery.
      const before = out.length;
      sanitizeBlocks(child.content, out);
      if (out.length === before) {
        const inline: InlineJson[] = [];
        sanitizeInline(child.content, inline);
        if (inline.length > 0) out.push({ type: "paragraph", content: inline });
      }
    }
  }
}

interface RawSection {
  id: string | null;
  kind: SectionKind;
  label: string | null;
  blocks: BlockJson[];
}

function rawSection(node: Record<string, unknown>): RawSection {
  const attrs = isRecord(node.attrs) ? node.attrs : {};
  const blocks: BlockJson[] = [];
  sanitizeBlocks(node.content, blocks);
  const label =
    typeof attrs.label === "string" && attrs.label.trim().length > 0
      ? attrs.label.trim().slice(0, MAX_LABEL_LENGTH)
      : null;
  return {
    id:
      typeof attrs.id === "string" && attrs.id.trim().length > 0
        ? attrs.id
        : null,
    kind: isSectionKind(attrs.kind) ? attrs.kind : "verse",
    label,
    blocks: blocks.length > 0 ? blocks : [{ type: "paragraph" }],
  };
}

/**
 * Normalize a parsed doc object to schema v2, or return null when the value
 * is not a doc at all (non-object, wrong type, content not an array).
 * M0 docs (no section children) wrap into one Verse 1 section; mixed docs
 * wrap each run of stray top-level blocks into a verse section.
 */
export function normalizeDocObject(doc: unknown): DocJson | null {
  if (!isRecord(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) {
    return null;
  }

  const raw: RawSection[] = [];
  let stray: BlockJson[] = [];
  const flushStray = () => {
    if (stray.length === 0) return;
    raw.push({ id: null, kind: "verse", label: null, blocks: stray });
    stray = [];
  };
  for (const child of doc.content) {
    if (isRecord(child) && child.type === "section") {
      flushStray();
      raw.push(rawSection(child));
    } else {
      sanitizeBlocks([child], stray);
    }
  }
  flushStray();
  if (raw.length === 0) {
    raw.push({
      id: null,
      kind: "verse",
      label: null,
      blocks: [{ type: "paragraph" }],
    });
  }

  // Deterministic ids: keep valid unique ids; repair missing/duplicate ones
  // from position so repeated calls on the same input agree.
  const usedIds = new Set<string>();
  for (const section of raw) {
    if (section.id !== null && !usedIds.has(section.id)) {
      usedIds.add(section.id);
    } else {
      section.id = null;
    }
  }
  raw.forEach((section, index) => {
    if (section.id !== null) return;
    let candidate = `section-${index + 1}`;
    for (let suffix = 2; usedIds.has(candidate); suffix++) {
      candidate = `section-${index + 1}-${suffix}`;
    }
    section.id = candidate;
    usedIds.add(candidate);
  });

  // Auto labels for sections that lack one (incl. the M0 migration wrap,
  // which lands on "Verse 1" when no other label collides).
  // One shared taken-set: nextAutoSectionLabel per section would rebuild
  // it every time, making a many-section unlabeled document O(s^2).
  const takenLabels = new Set<string>();
  for (const section of raw) {
    if (section.label !== null) {
      takenLabels.add(section.label.trim().toLowerCase());
    }
  }
  for (const section of raw) {
    if (section.label === null) {
      for (let n = 1; ; n++) {
        const candidate = autoSectionLabel(section.kind, n);
        if (!takenLabels.has(candidate.toLowerCase())) {
          section.label = candidate;
          takenLabels.add(candidate.toLowerCase());
          break;
        }
      }
    }
  }

  return {
    type: "doc",
    content: raw.map((section) => ({
      type: "section" as const,
      attrs: {
        id: section.id as string,
        kind: section.kind,
        label: section.label as string,
      },
      content: section.blocks,
    })),
  };
}

/**
 * True when `doc` is already in exact normalized v2 form — the shape
 * ProseMirror's toJSON() produces for a live editor document — so
 * normalizeDocObject would return an equivalent copy and read-only
 * consumers (text extraction, section indexing, the per-keystroke
 * onChange path) can skip the deep sanitize/copy of a large document.
 * The check is deliberately strict: anything normalization would
 * repair (missing/duplicate ids, untrimmed or over-long labels,
 * unknown kinds/wrappers/inline nodes, bad heading levels, empty
 * text nodes, malformed marks) returns false and the caller falls
 * back to the full defensive normalize. Never mutates the input.
 */
export function isNormalizedDocObject(doc: unknown): doc is DocJson {
  if (!isRecord(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) {
    return false;
  }
  if (doc.content.length === 0) return false;
  const seenIds = new Set<string>();
  for (const section of doc.content) {
    if (!isRecord(section) || section.type !== "section") return false;
    if (!isRecord(section.attrs)) return false;
    const { id, kind, label } = section.attrs;
    if (typeof id !== "string" || id.trim().length === 0) return false;
    if (seenIds.has(id)) return false;
    seenIds.add(id);
    if (!isSectionKind(kind)) return false;
    if (
      typeof label !== "string" ||
      label.length === 0 ||
      label.length > MAX_LABEL_LENGTH ||
      label !== label.trim()
    ) {
      return false;
    }
    if (!Array.isArray(section.content) || section.content.length === 0) {
      return false;
    }
    for (const block of section.content) {
      if (!isRecord(block)) return false;
      if (block.type === "heading") {
        const level = isRecord(block.attrs) ? block.attrs.level : undefined;
        if (level !== 1 && level !== 2 && level !== 3) return false;
      } else if (block.type !== "paragraph") {
        return false;
      }
      if (block.content === undefined) continue;
      if (!Array.isArray(block.content)) return false;
      for (const inline of block.content) {
        if (!isRecord(inline)) return false;
        if (inline.type === "hard_break") continue;
        if (inline.type !== "text") return false;
        if (typeof inline.text !== "string" || inline.text.length === 0) {
          return false;
        }
        if (inline.marks !== undefined) {
          if (!Array.isArray(inline.marks)) return false;
          const seenMarks = new Set<unknown>();
          for (const mark of inline.marks) {
            if (!isRecord(mark)) return false;
            if (mark.type !== "strong" && mark.type !== "em") return false;
            if (seenMarks.has(mark.type)) return false;
            seenMarks.add(mark.type);
          }
        }
      }
    }
  }
  return true;
}

/** Normalized empty v2 doc: one Verse 1 section, one empty paragraph. */
export function emptyDocObject(): DocJson {
  return {
    type: "doc",
    content: [
      {
        type: "section",
        attrs: { id: "section-1", kind: "verse", label: "Verse 1" },
        content: [{ type: "paragraph" }],
      },
    ],
  };
}

/** Lines a block contributes to bodyText (hard_break splits a line). */
export function blockLineCount(block: BlockJson): number {
  let lines = 1;
  for (const inline of block.content ?? []) {
    if (inline.type === "hard_break") lines++;
  }
  return lines;
}

export function sectionsFromNormalized(doc: DocJson): SectionInfo[] {
  const infos: SectionInfo[] = [];
  let startLine = 0;
  doc.content.forEach((section, index) => {
    if (index > 0) startLine += 1; // blank separator line between sections
    const lineCount = section.content.reduce(
      (sum, block) => sum + blockLineCount(block),
      0,
    );
    infos.push({
      id: section.attrs.id,
      kind: section.attrs.kind,
      label: section.attrs.label,
      startLine,
      lineCount,
    });
    startLine += lineCount;
  });
  return infos;
}

/**
 * Section list for a parsed doc object. Invalid input yields the single
 * empty Verse 1 section the editor would open, so callers always have at
 * least one section and ids match docFromJson's migration.
 */
export function sectionsFromDocObject(doc: unknown): SectionInfo[] {
  if (isNormalizedDocObject(doc)) return sectionsFromNormalized(doc);
  return sectionsFromNormalized(normalizeDocObject(doc) ?? emptyDocObject());
}

/**
 * Contract export: sections of a stored bodyJson (v2 or M0), with
 * startLine/lineCount indexing into bodyText (labels excluded, one blank
 * separator line between sections). Never throws.
 */
export function getSections(bodyJson: string): SectionInfo[] {
  if (!bodyJson) return sectionsFromNormalized(emptyDocObject());
  try {
    return sectionsFromDocObject(JSON.parse(bodyJson) as unknown);
  } catch {
    return sectionsFromNormalized(emptyDocObject());
  }
}
