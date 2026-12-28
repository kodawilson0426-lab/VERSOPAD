// Plain-text conversion for VersoPad documents (contract: bodyText is
// derived from bodyJson on save and is the analysis/search source).
//
// Pure functions over the serialized JSON shape — no ProseMirror import —
// so they are trivially unit-testable and safe to call anywhere.
//
// Semantics:
// - Blocks (paragraph, heading) are joined by "\n".
// - hard_break inside a block becomes "\n".
// - Marks (strong/em) contribute no characters.
// - An empty document (one empty paragraph) is "".
// - A trailing empty paragraph yields a trailing "\n" (round-trips with
//   textToDocJson; the analysis contract ignores a trailing newline).
// - Invalid JSON / non-doc root -> "" (never throws).

interface JsonNode {
  type?: unknown;
  text?: unknown;
  content?: unknown;
}

function isRecord(value: unknown): value is JsonNode {
  return typeof value === "object" && value !== null;
}

/** Serialized empty document: one empty paragraph. */
export function emptyDocJson(): string {
  return JSON.stringify({ type: "doc", content: [{ type: "paragraph" }] });
}

/**
 * Build a document from plain text: each "\n"-separated line becomes a
 * paragraph. CRLF/CR are normalized to "\n". Empty text -> empty document.
 * Note plain text carries no heading/mark information, so this always
 * produces paragraphs; it is for imports/seeding, not for round-tripping
 * formatted docs (store bodyJson for that).
 */
export function textToDocJson(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const content = lines.map((line) =>
    line === ""
      ? { type: "paragraph" }
      : { type: "paragraph", content: [{ type: "text", text: line }] },
  );
  return JSON.stringify({ type: "doc", content });
}

function inlineText(node: JsonNode): string {
  if (node.type === "text") {
    return typeof node.text === "string" ? node.text : "";
  }
  if (node.type === "hard_break") {
    return "\n";
  }
  // Unknown inline wrapper: extract whatever text it contains rather than
  // dropping user words on the floor.
  if (Array.isArray(node.content)) {
    return node.content
      .map((child) => (isRecord(child) ? inlineText(child) : ""))
      .join("");
  }
  return "";
}

/**
 * Extract plain text from an already-parsed doc object (e.g. the result of
 * `state.doc.toJSON()` in the editor, avoiding a stringify/parse round
 * trip). Unknown block types still contribute their inline text.
 */
export function docObjectToText(doc: unknown): string {
  if (!isRecord(doc) || doc.type !== "doc" || !Array.isArray(doc.content)) {
    return "";
  }
  return doc.content
    .map((block) => (isRecord(block) ? inlineText(block) : ""))
    .join("\n");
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
