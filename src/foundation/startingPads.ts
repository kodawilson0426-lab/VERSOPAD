// VersoPad genre starting pads (plan §4.10) — pure data layer.
//
// A starting pad maps (workspace/docType + genre pack) to a NATIVE
// section skeleton: section kind + title only. Zero sample prose —
// no purpose text, no example lines, no prompt sentences ride along;
// every section is deletable and renaming/deleting never touches the
// pack. Packs come from src/engine/genrePacks.ts (122 packs); their
// first structure is the default shape, alternates stay reachable by
// structureId. Journal pads reuse the journal method templates
// (templateTextForMethod) as headings where a method exists. Poem
// pads carry rhyme-scheme letters where the form has a known scheme.
//
// Unbiased by construction: options are alphabetical by label, none
// is pre-selected, ranked, or flagged recommended — the writer picks,
// or picks the neutral pad, or starts blank. Cross-workspace packs
// (mixing) keep their titles; foreign section kinds are remapped to
// the workspace's native kinds so the skeleton always opens in the
// workspace's own vocabulary (song bars/hook/bridge, novel
// parts/chapters, screenplay acts/scenes, poem stanzas, journal
// headings, general outline parts).

import type { DocumentType, SectionKind } from "../contract";
import {
  GENRE_PACKS,
  NEUTRAL_GENRE_PACK_ID,
  defaultGenrePackRegistry,
  type GenrePack,
  type GenrePackFamily,
} from "../engine/genrePacks";
import type { WorkspaceId } from "../engine/types";
import { templateTextForMethod } from "../journal/journalDepth";

/** Workspace and docType are the same six ids; either name works. */
export type StartingPadWorkspace = WorkspaceId & DocumentType;

export const STARTING_PAD_WORKSPACES: readonly StartingPadWorkspace[] = [
  "song",
  "novel",
  "screenplay",
  "poem",
  "journal",
  "general",
];

/**
 * One skeleton section: kind + title, nothing else. There is
 * deliberately no body/purpose/example field — zero sample prose is
 * structural, not a copy promise.
 */
export interface StartingPadSection {
  kind: SectionKind;
  title: string;
  /** Rhyme-scheme letters for known poem forms (e.g. "ABAB"); else absent. */
  scheme?: string;
  deletable: true;
}

export interface StartingPadSkeleton {
  workspace: StartingPadWorkspace;
  packId: string;
  packLabel: string;
  family: GenrePackFamily;
  /** Pack structure the skeleton came from ("journal-method:<id>" for journal headings). */
  structureId: string;
  structureLabel: string;
  sections: readonly StartingPadSection[];
  /** Every section is optional scaffolding; the whole pad is deletable. */
  deletable: true;
  /** Structural guarantee: titles only, no sample prose anywhere. */
  sampleProse: false;
}

/** One row of the picker: a pack offered in a workspace. No ranking fields. */
export interface StartingPadOption {
  packId: string;
  label: string;
  family: GenrePackFamily;
  /** Structure shapes available for this pack (first is the default shape). */
  structureIds: readonly string[];
  /** Section titles of the default skeleton, for a ruled preview. */
  previewTitles: readonly string[];
}

/** Nothing is pre-selected: the picker starts with no choice made. */
export const STARTING_PAD_DEFAULT_SELECTION: null = null;

// ---------------------------------------------------------- native kinds

/** Kinds each workspace speaks natively; foreign kinds remap into these. */
const NATIVE_KINDS: Record<StartingPadWorkspace, ReadonlySet<SectionKind>> = {
  song: new Set(["intro", "verse", "hook", "chorus", "bridge", "outro", "adlibs", "notes"]),
  novel: new Set(["part", "chapter", "scene", "notes"]),
  screenplay: new Set(["act", "scene", "notes"]),
  poem: new Set(["stanza", "notes"]),
  journal: new Set(["notes"]),
  general: new Set(["part", "notes"]),
};

/** Where a foreign kind lands in each workspace (title is preserved). */
const REMAP: Record<StartingPadWorkspace, Partial<Record<SectionKind, SectionKind>>> = {
  song: { chapter: "verse", scene: "verse", stanza: "verse", act: "bridge", part: "verse" },
  novel: {
    verse: "chapter", hook: "chapter", chorus: "chapter", bridge: "chapter",
    intro: "chapter", outro: "chapter", adlibs: "notes", stanza: "chapter", act: "part",
  },
  screenplay: {
    verse: "scene", hook: "scene", chorus: "scene", bridge: "scene",
    intro: "scene", outro: "scene", adlibs: "notes", chapter: "act",
    stanza: "scene", part: "act",
  },
  poem: {
    verse: "stanza", hook: "stanza", chorus: "stanza", bridge: "stanza",
    intro: "stanza", outro: "stanza", adlibs: "notes", chapter: "stanza",
    scene: "stanza", act: "stanza", part: "stanza",
  },
  journal: {
    verse: "notes", hook: "notes", chorus: "notes", bridge: "notes",
    intro: "notes", outro: "notes", adlibs: "notes", chapter: "notes",
    scene: "notes", stanza: "notes", act: "notes", part: "notes",
  },
  general: {
    verse: "part", hook: "part", chorus: "part", bridge: "part",
    intro: "part", outro: "part", adlibs: "notes", chapter: "part",
    scene: "part", stanza: "part", act: "part",
  },
};

function nativeKind(workspace: StartingPadWorkspace, kind: SectionKind): SectionKind {
  if (NATIVE_KINDS[workspace].has(kind)) return kind;
  return REMAP[workspace][kind] ?? "notes";
}

/** The blank native section a neutral pad opens with, per workspace. */
const BLANK_SECTION: Record<StartingPadWorkspace, StartingPadSection> = {
  song: { kind: "verse", title: "Verse 1", deletable: true },
  novel: { kind: "chapter", title: "Chapter 1", deletable: true },
  screenplay: { kind: "scene", title: "Scene 1", deletable: true },
  poem: { kind: "stanza", title: "Stanza 1", deletable: true },
  journal: { kind: "notes", title: "Entry", deletable: true },
  general: { kind: "part", title: "Part 1", deletable: true },
};

// ------------------------------------------------------- poem form schemes

/**
 * Rhyme-scheme letters per section for forms with a known scheme,
 * keyed by pack id, aligned to the pack's first structure. Applied
 * only when the section count matches, so an alternate structure
 * never inherits letters that do not fit it. Forms without a rhyme
 * scheme (haiku, tanka, free verse, sestina's end-words are numbers)
 * carry none or their own notation.
 */
const POEM_SCHEMES: Readonly<Record<string, readonly string[]>> = {
  "poetry-sonnet": ["ABAB", "CDCD", "EFEF", "GG"],
  "poetry-villanelle": ["A¹bA²", "abA¹ … abA²", "abA¹A²"],
  "poetry-limerick": ["AABBA"],
  "poetry-ballad": ["ABCB", "ABCB", "ABCB"],
  "poetry-couplet": ["AA", "AA", "AA", "AA"],
  "poetry-ghazal": ["AA", "xA", "xA"],
  "poetry-pantoum": ["ABAB", "BCBC → CDCD → …", "…AB"],
  "poetry-sestina": ["123456", "615243 → 364125 → …", "all six"],
};

// ------------------------------------------------------ journal method map

/** Journal pack -> journal method whose template headings form the pad. */
const JOURNAL_METHOD_BY_PACK: Readonly<Record<string, string>> = {
  "journal-daily-log": "daily-log",
  "journal-gratitude": "gratitude",
  "journal-dream": "dream-log",
  "journal-prayer-devotional": "devotional",
  "journal-travel": "travel-log",
  "journal-workout-health": "workout-log",
  "journal-bullet": "bullet-rapid-log",
  "journal-morning-pages": "morning-free-writing",
  "journal-grief-reflection": "grief-reflection",
  "journal-songwriting": "songwriting-journal",
};

function journalMethodSections(packId: string): StartingPadSection[] | null {
  const methodId = JOURNAL_METHOD_BY_PACK[packId];
  if (!methodId) return null;
  const text = templateTextForMethod(methodId);
  if (!text) return null;
  // Headings only: templateTextForMethod emits heading lines + blanks.
  const headings = text.split("\n").map((line) => line.trim()).filter(Boolean);
  if (headings.length === 0) return null;
  return headings.map((title) => ({ kind: "notes" as const, title, deletable: true as const }));
}

// ------------------------------------------------------------------- API

export class StartingPadError extends Error {}

function packOrThrow(packId: string): GenrePack {
  const pack = defaultGenrePackRegistry.get(packId);
  if (!pack) throw new StartingPadError(`unknown genre pack "${packId}"`);
  return pack;
}

/**
 * Build the native skeleton for (workspace, pack). Defaults to the
 * pack's first structure; pass structureId for an alternate shape.
 * Any pack may be used in any workspace (mixing) — kinds remap to
 * native. Journal packs with a method use its template headings
 * (unless an explicit structureId is passed). The neutral pack opens
 * as one blank native section. Throws StartingPadError on unknown
 * pack/structure. Returns fresh objects; mutating them is safe.
 */
export function startingPadSkeleton(
  workspace: StartingPadWorkspace,
  packId: string,
  structureId?: string,
): StartingPadSkeleton {
  const pack = packOrThrow(packId);
  const base = {
    workspace,
    packId: pack.id,
    packLabel: pack.label,
    family: pack.family,
    deletable: true as const,
    sampleProse: false as const,
  };

  if (pack.id === NEUTRAL_GENRE_PACK_ID && structureId === undefined) {
    return {
      ...base,
      structureId: "blank",
      structureLabel: "Blank pad",
      sections: [{ ...BLANK_SECTION[workspace] }],
    };
  }

  if (workspace === "journal" && structureId === undefined) {
    const methodSections = journalMethodSections(pack.id);
    if (methodSections) {
      return {
        ...base,
        structureId: `journal-method:${JOURNAL_METHOD_BY_PACK[pack.id]}`,
        structureLabel: pack.structures[0].label,
        sections: methodSections,
      };
    }
  }

  const structure =
    structureId === undefined
      ? pack.structures[0]
      : pack.structures.find((candidate) => candidate.id === structureId);
  if (!structure) {
    throw new StartingPadError(
      `genre pack "${packId}" has no structure "${structureId}"`,
    );
  }

  const schemes =
    workspace === "poem" && structure === pack.structures[0]
      ? POEM_SCHEMES[pack.id]
      : undefined;
  const schemeFits = schemes !== undefined && schemes.length === structure.sections.length;

  return {
    ...base,
    structureId: structure.id,
    structureLabel: structure.label,
    sections: structure.sections.map((section, index) => ({
      kind: nativeKind(workspace, section.kind),
      title: section.label,
      ...(schemeFits ? { scheme: schemes[index] } : {}),
      deletable: true as const,
    })),
  };
}

/**
 * Packs offered as starting pads in a workspace, alphabetical by
 * label — no genre pre-selected, ranked, or recommended. Includes
 * the neutral pad in every workspace. Fresh array each call.
 */
export function startingPadOptions(
  workspace: StartingPadWorkspace,
): StartingPadOption[] {
  return GENRE_PACKS.filter((pack) => pack.workspaces.includes(workspace))
    .map((pack) => ({
      packId: pack.id,
      label: pack.label,
      family: pack.family,
      structureIds: pack.structures.map((structure) => structure.id),
      previewTitles: startingPadSkeleton(workspace, pack.id).sections.map(
        (section) => section.title,
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "en", { sensitivity: "base" }));
}

/** Every (workspace, pack) pairing the picker can offer, for coverage checks. */
export function startingPadCoverage(): { workspace: StartingPadWorkspace; packCount: number }[] {
  return STARTING_PAD_WORKSPACES.map((workspace) => ({
    workspace,
    packCount: startingPadOptions(workspace).length,
  }));
}
