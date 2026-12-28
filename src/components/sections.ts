/* Section kind metadata + a defensive bodyJson section reader (lane 3). */

import type { SectionInfo, SectionKind } from "../contract";

export const SECTION_KINDS: { kind: SectionKind; label: string }[] = [
  { kind: "verse", label: "Verse" },
  { kind: "hook", label: "Hook" },
  { kind: "chorus", label: "Chorus" },
  { kind: "bridge", label: "Bridge" },
  { kind: "intro", label: "Intro" },
  { kind: "outro", label: "Outro" },
  { kind: "adlibs", label: "Ad-libs" },
  { kind: "notes", label: "Notes" },
];

export function sectionKindLabel(kind: SectionKind): string {
  return SECTION_KINDS.find((entry) => entry.kind === kind)?.label ?? kind;
}

function isSectionKind(value: unknown): value is SectionKind {
  return SECTION_KINDS.some((entry) => entry.kind === value);
}

/**
 * Fallback section reader used only if the editor's getSections is
 * unavailable or throws (lanes land in parallel). Reads section nodes
 * straight from stored bodyJson; an M0 document (top-level blocks)
 * reads as one Verse section, matching the contract migration.
 * Never throws.
 */
export function sectionsFromBodyJson(bodyJson: string): SectionInfo[] {
  try {
    const doc: unknown = JSON.parse(bodyJson);
    if (typeof doc !== "object" || doc === null) return [];
    const content = (doc as { content?: unknown }).content;
    if (!Array.isArray(content) || content.length === 0) {
      return [
        { id: "section-1", kind: "verse", label: "Verse 1", startLine: 0, lineCount: 1 },
      ];
    }
    const sections: SectionInfo[] = [];
    let startLine = 0;
    for (const node of content) {
      if (typeof node !== "object" || node === null) continue;
      const record = node as {
        type?: unknown;
        attrs?: Record<string, unknown>;
        content?: unknown;
      };
      if (record.type !== "section") continue;
      const attrs = record.attrs ?? {};
      const blocks = Array.isArray(record.content) ? record.content.length : 0;
      const lineCount = Math.max(blocks, 1);
      const kind = isSectionKind(attrs.kind) ? attrs.kind : "verse";
      sections.push({
        id: typeof attrs.id === "string" && attrs.id ? attrs.id : `section-${sections.length + 1}`,
        kind,
        label:
          typeof attrs.label === "string" && attrs.label.trim()
            ? attrs.label
            : `${sectionKindLabel(kind)} ${sections.length + 1}`,
        startLine,
        lineCount,
      });
      startLine += lineCount + 1; // blank line separator in bodyText
    }
    if (sections.length > 0) return sections;
    return [
      {
        id: "section-1",
        kind: "verse",
        label: "Verse 1",
        startLine: 0,
        lineCount: Math.max(content.length, 1),
      },
    ];
  } catch {
    return [];
  }
}
