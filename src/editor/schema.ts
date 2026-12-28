// VersoPad editor schema v2 — original schema on ProseMirror core
// primitives (prosemirror-model, Tier B). No prosemirror-schema-basic,
// no Tiptap, no external assets.
//
// M1: doc > section+ > block+ (paragraph/heading). Section attrs
// {id, kind, label}; kind is a SectionKind (see contract.ts). M0 documents
// (doc > block+) migrate in docFromJson via normalizeDocObject, which also
// repairs corrupt attrs/content — stored data can never crash the editor.

import { Schema } from "prosemirror-model";
import type { Node as ProseMirrorNode } from "prosemirror-model";

import {
  emptyDocObject,
  isSectionKind,
  normalizeDocObject,
} from "./sections";
import type { SectionKind } from "./sections";

function clampHeadingLevel(value: unknown): 1 | 2 | 3 {
  const level = typeof value === "number" ? Math.trunc(value) : 1;
  if (level <= 1) return 1;
  if (level >= 3) return 3;
  return 2;
}

function sectionAttrs(attrs: Record<string, unknown>): {
  id: string;
  kind: SectionKind;
  label: string;
} {
  return {
    id:
      typeof attrs.id === "string" && attrs.id.length > 0
        ? attrs.id
        : "section-1",
    kind: isSectionKind(attrs.kind) ? attrs.kind : "verse",
    label:
      typeof attrs.label === "string" && attrs.label.length > 0
        ? attrs.label
        : "Verse 1",
  };
}

export const versoSchema = new Schema({
  nodes: {
    doc: {
      content: "section+",
    },
    section: {
      attrs: {
        id: { default: "section-1" },
        kind: { default: "verse" },
        label: { default: "Verse 1" },
      },
      content: "block+",
      // defining: split/join operations keep blocks inside their section
      // where possible instead of silently dissolving the boundary.
      defining: true,
      selectable: false,
      parseDOM: [
        {
          tag: "section[data-kind]",
          getAttrs: (dom) => {
            const el = dom as HTMLElement;
            return sectionAttrs({
              id: el.getAttribute("data-section-id") ?? undefined,
              kind: el.getAttribute("data-kind") ?? undefined,
              label: el.getAttribute("data-label") ?? undefined,
            });
          },
        },
      ],
      // Spine color + label chip are CSS (editor.css) keyed off these
      // data attributes; the label is presentation only, never bodyText.
      toDOM: (node) => {
        const attrs = sectionAttrs(node.attrs);
        return [
          "section",
          {
            class: `vp-section vp-section--${attrs.kind}`,
            "data-kind": attrs.kind,
            "data-label": attrs.label,
            "data-section-id": attrs.id,
          },
          0,
        ];
      },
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
      parseDOM: [{ tag: "strong" }, { tag: "b" }],
      toDOM: () => ["strong", 0],
    },
    em: {
      parseDOM: [{ tag: "em" }, { tag: "i" }],
      toDOM: () => ["em", 0],
    },
  },
});

/** A fresh v2 document: one Verse 1 section with one empty paragraph. */
export function emptyDoc(): ProseMirrorNode {
  return versoSchema.nodeFromJSON(emptyDocObject());
}

/** A new empty section node (one empty paragraph). */
export function newSectionNode(
  id: string,
  kind: SectionKind,
  label: string,
): ProseMirrorNode {
  return versoSchema.nodes.section.create(
    { id, kind, label },
    versoSchema.nodes.paragraph.create(),
  );
}

/**
 * Parse stored bodyJson into a v2 document node. Never throws: empty
 * string, invalid JSON, a non-doc root, or schema-violating content all
 * fall back safely (M0 blocks wrap into one Verse 1 section; truly
 * unusable input becomes an empty document). The original stored value is
 * untouched until the user edits.
 */
export function docFromJson(bodyJson: string): ProseMirrorNode {
  if (!bodyJson) return emptyDoc();
  try {
    const normalized = normalizeDocObject(JSON.parse(bodyJson) as unknown);
    if (!normalized) return emptyDoc();
    const doc = versoSchema.nodeFromJSON(normalized);
    // nodeFromJSON builds nodes without checking content expressions;
    // check() is what actually validates the tree against this schema.
    doc.check();
    return doc;
  } catch {
    return emptyDoc();
  }
}
