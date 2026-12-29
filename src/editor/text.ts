// Plain-text conversion for VersoPad documents (contract: bodyText is
// derived from bodyJson on save and is the analysis/search source).
//
// Pure functions over the serialized JSON shape — no ProseMirror import —
// so they are trivially unit-testable and safe to call anywhere.
//
// M1 semantics (schema v2 sections; M0 docs migrate on read):
// - bodyText is lyric lines only: section labels are NOT included.
// - Blocks (paragraph, heading) inside a section are joined by "\n";
//   hard_break inside a block also becomes "\n".
// - Sections are separated by exactly one blank line ("\n\n" join).
// - Marks (strong/em) contribute no characters.
// - An empty document (one empty section/paragraph) is "".
// - A trailing empty paragraph yields a trailing "\n" (round-trips with
//   textToDocJson; the analysis contract ignores a trailing newline).
// - Invalid JSON / non-doc root -> "" (never throws).
// getSections() startLine/lineCount index into this exact text.
//
// Performance (lane G3, 100k-word fixture in tests/text.test.ts): the
// editor's per-keystroke onChange path uses docObjectToTextAndSections,
// one traversal of an already-normalized doc object (the shape
// ProseMirror toJSON produces) with no sanitize/copy. Anything not in
// exact normalized form falls back to normalizeDocObject, so corrupt
// or legacy input keeps the defensive semantics above.

import {
  emptyDocObject,
  isNormalizedDocObject,
  normalizeDocObject,
} from "./sections";
import type { BlockJson, DocJson, SectionInfo } from "./sections";

export { getSections, sectionsFromDocObject } from "./sections";
export type { SectionInfo };

/** Serialized empty v2 document: one Verse 1 section, one empty paragraph. */
export function emptyDocJson(): string {
  return JSON.stringify(emptyDocObject());
}

/**
 * Build a v2 document from plain text: one Verse 1 section, each
 * "\n"-separated line a paragraph. CRLF/CR normalize to "\n". Empty text
 * -> empty document. Plain text carries no section/mark information, so
 * this is for imports/seeding, not round-tripping formatted docs (store
 * bodyJson for that). docJsonToText(textToDocJson(text)) === text.
 */
export function textToDocJson(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const doc: DocJson = {
    type: "doc",
    content: [
      {
        type: "section",
        attrs: { id: "section-1", kind: "verse", label: "Verse 1" },
        content: lines.map((line) =>
          line === ""
            ? { type: "paragraph" as const }
            : {
                type: "paragraph" as const,
                content: [{ type: "text" as const, text: line }],
              },
        ),
      },
    ],
  };
  return JSON.stringify(doc);
}

function blockText(block: BlockJson): string {
  return (block.content ?? [])
    .map((inline) => (inline.type === "hard_break" ? "\n" : (inline.text ?? "")))
    .join("");
}

export interface TextStats {
  /** Words: [A-Za-z']+ runs containing a letter (board countWords parity). */
  wordCount: number;
  /** Lines with non-whitespace content. */
  nonEmptyLineCount: number;
}

/**
 * Word/line counts in one allocation-free scan. The canvas stats bar
 * used to split/match the whole bodyText on every render (100k-word
 * doc: 10k line strings + 100k match strings per keystroke render).
 */
export function countTextStats(text: string): TextStats {
  let wordCount = 0;
  let nonEmptyLineCount = 0;
  let inWord = false;
  let wordHasLetter = false;
  let lineHasContent = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isLetter =
      (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    if (isLetter || code === 39 /* ' */) {
      if (!inWord) {
        inWord = true;
        wordHasLetter = false;
      }
      if (isLetter) wordHasLetter = true;
      lineHasContent = true;
    } else {
      if (inWord && wordHasLetter) wordCount++;
      inWord = false;
      if (code === 10 /* \n */) {
        if (lineHasContent) nonEmptyLineCount++;
        lineHasContent = false;
      } else if (
        code !== 32 &&
        code !== 9 &&
        code !== 13 &&
        // Unicode whitespace (NBSP etc.) trims like String.trim does.
        !(code > 127 && /\s/.test(text[i]))
      ) {
        lineHasContent = true;
      }
    }
  }
  if (inWord && wordHasLetter) wordCount++;
  if (lineHasContent) nonEmptyLineCount++;
  return { wordCount, nonEmptyLineCount };
}

export interface ExtractedDoc {
  text: string;
  sections: SectionInfo[];
  stats: TextStats;
}

/**
 * Text + section index + stats from an already-parsed doc object in a
 * single traversal. This is the editor onChange hot path: previously
 * docObjectToText and sectionsFromDocObject each deep-normalized the
 * whole document per keystroke.
 */
export function docObjectToTextAndSections(doc: unknown): ExtractedDoc {
  const normalized = isNormalizedDocObject(doc)
    ? doc
    : (normalizeDocObject(doc) ?? emptyDocObject());
  const parts: string[] = [];
  const sections: SectionInfo[] = [];
  let startLine = 0;
  normalized.content.forEach((section, sectionIndex) => {
    if (sectionIndex > 0) {
      parts.push("\n\n");
      startLine += 1; // blank separator line
    }
    let lineCount = 0;
    section.content.forEach((block, blockIndex) => {
      if (blockIndex > 0) parts.push("\n");
      lineCount += 1;
      for (const inline of block.content ?? []) {
        if (inline.type === "hard_break") {
          parts.push("\n");
          lineCount += 1;
        } else if (inline.text) {
          parts.push(inline.text);
        }
      }
    });
    sections.push({
      id: section.attrs.id,
      kind: section.attrs.kind,
      label: section.attrs.label,
      startLine,
      lineCount,
    });
    startLine += lineCount;
  });
  const text = parts.join("");
  return { text, sections, stats: countTextStats(text) };
}

/**
 * Extract plain text from an already-parsed doc object (e.g. the result of
 * `state.doc.toJSON()` in the editor, avoiding a stringify/parse round
 * trip). M0 and v2 shapes both work; unknown wrappers still contribute
 * their text rather than dropping user words.
 */
export function docObjectToText(doc: unknown): string {
  if (isNormalizedDocObject(doc)) {
    return doc.content
      .map((section) => section.content.map(blockText).join("\n"))
      .join("\n\n");
  }
  const normalized = normalizeDocObject(doc);
  if (!normalized) return "";
  return normalized.content
    .map((section) => section.content.map(blockText).join("\n"))
    .join("\n\n");
}

/** Extract plain text (bodyText) from serialized bodyJson. Never throws. */
export function docJsonToText(bodyJson: string): string {
  if (!bodyJson) return "";
  try {
    return docObjectToText(JSON.parse(bodyJson) as unknown);
  } catch {
    return "";
  }
}

