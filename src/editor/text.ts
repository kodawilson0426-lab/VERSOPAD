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

import { emptyDocObject, normalizeDocObject } from "./sections";
import type { BlockJson, DocJson } from "./sections";

export { getSections, sectionsFromDocObject } from "./sections";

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

/**
 * Extract plain text from an already-parsed doc object (e.g. the result of
 * `state.doc.toJSON()` in the editor, avoiding a stringify/parse round
 * trip). M0 and v2 shapes both work; unknown wrappers still contribute
 * their text rather than dropping user words.
 */
export function docObjectToText(doc: unknown): string {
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
