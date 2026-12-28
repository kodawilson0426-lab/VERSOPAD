// VersoPad editor schema — original schema on ProseMirror core primitives
// (prosemirror-model, Tier B). No prosemirror-schema-basic, no Tiptap.
//
// M0 scope is deliberately tight: paragraph, heading (levels 1-3),
// hard_break, and the strong/em marks. Blockquote, lists, underline, etc.
// are later milestones; adding a node/mark here is a schema change and
// stored bodyJson must keep parsing, so additions must stay backward
// compatible (old docs still valid under the new schema).

import { Schema } from "prosemirror-model";
import type { Node as ProseMirrorNode } from "prosemirror-model";

function clampHeadingLevel(value: unknown): 1 | 2 | 3 {
  const level = typeof value === "number" ? Math.trunc(value) : 1;
  if (level <= 1) return 1;
  if (level >= 3) return 3;
  return 2;
}

export const versoSchema = new Schema({
  nodes: {
    doc: {
      content: "block+",
    },
    paragraph: {
      group: "block",
      content: "inline*",
      parseDOM: [{ tag: "p" }],
      toDOM: () => ["p", 0],
    },
    heading: {
      attrs: { level: { default: 1 } },
      group: "block",
      content: "inline*",
      defining: true,
      parseDOM: [
        { tag: "h1", attrs: { level: 1 } },
        { tag: "h2", attrs: { level: 2 } },
        { tag: "h3", attrs: { level: 3 } },
      ],
      // nodeFromJSON does not validate attr values, so a stored doc could
      // carry level 5 or a string; clamp instead of emitting invalid DOM.
      toDOM: (node) => [`h${clampHeadingLevel(node.attrs.level)}`, 0],
    },
    hard_break: {
      group: "inline",
      inline: true,
      selectable: false,
      parseDOM: [{ tag: "br" }],
      toDOM: () => ["br"],
    },
    text: {
      group: "inline",
    },
  },
  marks: {
    strong: {
      parseDOM: [
        { tag: "strong" },
        { tag: "b" },
      ],
      toDOM: () => ["strong", 0],
    },
    em: {
      parseDOM: [
        { tag: "em" },
        { tag: "i" },
      ],
      toDOM: () => ["em", 0],
    },
  },
});

/** A fresh document containing one empty paragraph. */
export function emptyDoc(): ProseMirrorNode {
  return versoSchema.nodes.doc.createAndFill() as ProseMirrorNode;
}

/**
 * Parse stored bodyJson into a document node. Never throws: empty string,
 * invalid JSON, a non-doc root, or content that violates the schema all
 * fall back to an empty document, so a corrupt row can never crash the
 * editor (the original stored value is untouched until the user edits).
 */
export function docFromJson(bodyJson: string): ProseMirrorNode {
  if (!bodyJson) return emptyDoc();
  try {
    const parsed: unknown = JSON.parse(bodyJson);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      (parsed as { type?: unknown }).type !== "doc"
    ) {
      return emptyDoc();
    }
    const doc = versoSchema.nodeFromJSON(parsed);
    // nodeFromJSON builds nodes without checking content expressions;
    // check() is what actually validates the tree against this schema.
    doc.check();
    return doc;
  } catch {
    return emptyDoc();
  }
}
