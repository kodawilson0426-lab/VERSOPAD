// Screenplay <-> VersoPad shared document model (contract v3 universal).
//
// A screenplay document is docType "screenplay" on the same section
// engine as every other type: each scene heading opens a {kind:"scene"}
// section labelled with the heading, a depth-1 Fountain section (#)
// becomes {kind:"act"}, deeper sections {kind:"part"}, and material
// before the first scene/act lands in a {kind:"notes"} "Front matter"
// section. SectionKindV3 in src/contract.ts already names scene/act/part;
// the editor schema lane must accept those kinds for editing (until then
// the stored bodyJson is still valid v3 data — see docs/lanes/S4).
//
// Section bodies hold canonical Fountain lines, one paragraph per line
// (scene heading included as the first line so bodyText search/analysis
// sees locations; the label duplicates it for the structure rail).
// bodyText follows contract M1: lines joined "\n", sections separated by
// one blank line, labels excluded. That makes the mapping reversible:
// fromVersoPadDocument re-parses the Fountain lines and recovers the
// exact elements. Title-page entries other than Title ride along in
// metadata.screenplay.titlePage (additive metadata JSON; coordinators
// may drop it, in which case only the title survives — elements never
// depend on it).

import type { DocumentMetadata, DocumentType, SectionKindV3 } from "../contract";
import {
  generateFountain,
  parseFountain,
  scriptTitle,
} from "./fountain";
import type { ScreenplayElement, ScreenplayScript, TitlePageEntry } from "./fountain";

export interface ScreenplaySection {
  id: string;
  kind: Extract<SectionKindV3, "scene" | "act" | "part" | "notes">;
  label: string;
  /** Canonical Fountain lines for this section (heading line first). */
  lines: string[];
  elements: ScreenplayElement[];
}

export interface ScreenplayDocument {
  docType: Extract<DocumentType, "screenplay">;
  title: string;
  bodyJson: string;
  bodyText: string;
  metadata: DocumentMetadata & {
    screenplay?: { titlePage: TitlePageEntry[] };
  };
  sections: ScreenplaySection[];
}

function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Canonical Fountain lines for a run of elements (no title page). */
function fountainLines(elements: ScreenplayElement[]): string[] {
  const text = generateFountain({ titlePage: [], elements });
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}

export function screenplayToSections(
  script: ScreenplayScript,
  options: { idFactory?: () => string } = {},
): ScreenplaySection[] {
  const idFactory = options.idFactory ?? newId;
  const sections: ScreenplaySection[] = [];
  let current: { section: ScreenplaySection } | null = null;

  const open = (
    kind: ScreenplaySection["kind"],
    label: string,
  ): ScreenplaySection => {
    const section: ScreenplaySection = {
      id: idFactory(),
      kind,
      label,
      lines: [],
      elements: [],
    };
    sections.push(section);
    current = { section };
    return section;
  };

  for (const element of script.elements) {
    if (element.type === "scene_heading") {
      open("scene", element.text).elements.push(element);
    } else if (element.type === "section") {
      open(element.depth === 1 ? "act" : "part", element.text).elements.push(element);
    } else {
      if (current === null) open("notes", "Front matter");
      current!.section.elements.push(element);
    }
  }

  if (sections.length === 0) {
    open("scene", "Scene 1");
  }
  for (const section of sections) {
    section.lines = fountainLines(section.elements);
    if (section.lines.length === 0) section.lines = [""];
  }
  return sections;
}

function bodyJsonFromSections(sections: ScreenplaySection[]): string {
  return JSON.stringify({
    type: "doc",
    content: sections.map((section) => ({
      type: "section",
      attrs: { id: section.id, kind: section.kind, label: section.label },
      content: section.lines.map((line) =>
        line === ""
          ? { type: "paragraph" }
          : { type: "paragraph", content: [{ type: "text", text: line }] },
      ),
    })),
  });
}

export function toVersoPadDocument(
  script: ScreenplayScript,
  options: { title?: string; idFactory?: () => string } = {},
): ScreenplayDocument {
  const sections = screenplayToSections(script, options);
  const title = (options.title ?? scriptTitle(script) ?? "Untitled screenplay")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500) || "Untitled screenplay";
  return {
    docType: "screenplay",
    title,
    bodyJson: bodyJsonFromSections(sections),
    bodyText: sections.map((section) => section.lines.join("\n")).join("\n\n"),
    metadata:
      script.titlePage.length > 0
        ? { screenplay: { titlePage: script.titlePage } }
        : {},
    sections,
  };
}

interface StoredSection {
  kind: string;
  label: string;
  lines: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textOfNode(node: unknown): string {
  if (!isRecord(node)) return "";
  if (node.type === "text") return typeof node.text === "string" ? node.text : "";
  if (node.type === "hard_break") return "\n";
  if (Array.isArray(node.content)) return node.content.map(textOfNode).join("");
  return "";
}

/** Read sections out of a stored bodyJson; null when unusable. Never throws. */
function sectionsFromBodyJson(bodyJson: string): StoredSection[] | null {
  try {
    const parsed: unknown = JSON.parse(bodyJson);
    if (!isRecord(parsed) || parsed.type !== "doc" || !Array.isArray(parsed.content)) {
      return null;
    }
    const sections: StoredSection[] = [];
    for (const child of parsed.content) {
      if (!isRecord(child)) continue;
      if (child.type === "section") {
        const attrs = isRecord(child.attrs) ? child.attrs : {};
        const blocks = Array.isArray(child.content) ? child.content : [];
        sections.push({
          kind: typeof attrs.kind === "string" ? attrs.kind : "scene",
          label: typeof attrs.label === "string" ? attrs.label : "",
          lines: blocks.flatMap((block) => textOfNode(block).split("\n")),
        });
      } else {
        // Loose M0-style block: keep it as front matter text.
        const lines = textOfNode(child).split("\n");
        const last = sections[sections.length - 1];
        if (last && last.kind === "notes") last.lines.push(...lines);
        else sections.push({ kind: "notes", label: "Front matter", lines });
      }
    }
    return sections.length > 0 ? sections : null;
  } catch {
    return null;
  }
}

/**
 * Rebuild a script from a stored screenplay document. Accepts the
 * ScreenplayDocument shape or any {title, bodyJson, bodyText, metadata?}
 * record (e.g. a VersoDocument plus docType/metadata from storage).
 * Corrupt bodyJson falls back to bodyText; both empty => empty script.
 */
export function fromVersoPadDocument(doc: {
  title?: string;
  bodyJson?: string;
  bodyText?: string;
  metadata?: DocumentMetadata & { screenplay?: { titlePage?: TitlePageEntry[] } };
}): ScreenplayScript {
  const stored = doc.bodyJson ? sectionsFromBodyJson(doc.bodyJson) : null;
  let fountainText: string;
  if (stored) {
    fountainText = stored
      .map((section) => {
        const lines = [...section.lines];
        // If the heading line was edited away, the section label still
        // knows it: restore scene/act/part openers from the label.
        const first = lines.find((line) => line.trim() !== "")?.trim() ?? "";
        const firstHeading = first.replace(/\s+#[^#\s]+#\s*$/, "");
        if (section.kind === "scene" && section.label && firstHeading !== section.label) {
          lines.unshift(section.label, "");
        } else if (
          (section.kind === "act" || section.kind === "part") &&
          section.label &&
          !first.startsWith("#")
        ) {
          lines.unshift(`${section.kind === "act" ? "#" : "##"} ${section.label}`, "");
        }
        return lines.join("\n");
      })
      .join("\n\n");
  } else {
    fountainText = doc.bodyText ?? "";
  }

  const script = parseFountain(fountainText);
  const savedTitlePage = doc.metadata?.screenplay?.titlePage;
  if (Array.isArray(savedTitlePage) && savedTitlePage.length > 0) {
    script.titlePage = savedTitlePage.filter(
      (entry) =>
        isRecord(entry) &&
        typeof entry.key === "string" &&
        typeof entry.value === "string",
    ) as TitlePageEntry[];
  } else if (script.titlePage.length === 0 && doc.title?.trim()) {
    script.titlePage = [{ key: "Title", value: doc.title.trim() }];
  }
  return script;
}
