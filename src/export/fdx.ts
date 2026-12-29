// VersoPad FDX export (wave 4, lane 1) — original, dependency-free.
//
// FDX is the XML screenplay format written by Final Draft-class tools.
// This generator is an original implementation from the format's
// observed structure (a <FinalDraft> root holding <Content> paragraphs
// with a Type attribute and <Text> runs, plus a <TitlePage>); no
// third-party code, assets, or branding, and no compatibility overclaim:
// what is carried is paragraph types, dual dialogue, scene numbers,
// page breaks, inline emphasis, and the title page. Production tags,
// locked pages, revision colors, element settings, headers/footers,
// and cast lists are not carried — Fountain export remains the
// exact-fidelity path, exactly as with the screenplay PDF.
//
// Element mapping (FDX_PARAGRAPH_TYPES below is the versioned table):
//   scene_heading -> Scene Heading (+ SceneProperties/SceneNumber)
//   action        -> Action          character -> Character
//   dialogue      -> Dialogue        parenthetical -> Parenthetical
//   transition    -> Transition      lyrics -> Lyrics
//   centered      -> Action with Alignment="Center"
//   section       -> New Act for act sections ("# Act One"), else
//                    General (section depth is not carried)
//   synopsis      -> General
//   page_break    -> StartsNewPage="Yes" on the next paragraph
//   note/boneyard -> omitted by default (writer-only material must not
//                    leak into a production copy); opt in with
//                    includeNotes (ScriptNote anchored to a paragraph)
//                    / includeBoneyard (General paragraphs, which print)
//
// Inline Fountain emphasis becomes Text Style runs (**bold**, *italic*,
// ***both***, _underline_); inline [[notes]] and /*boneyard*/ are
// stripped from printed text (and preserved as ScriptNotes / General
// paragraphs only under the same opt-ins). Multi-line elements keep
// their line breaks inside one paragraph's Text. Character extensions
// ride on the cue text ("JANE (V.O.)"); a dual-dialogue cue pairs with
// the speech block above it inside a <DualDialogue> wrapper, and an
// orphan dual cue (no speech above it) exports as a normal cue.
// Unknown/future element types export as Action so words are never
// silently dropped. Output is deterministic: no timestamps, no ids.

import {
  escapeXml,
  exportFilename,
  utf8Bytes,
  type ExportDocumentInput,
  type ExportFile,
} from "./docx";
import {
  isActSection,
  parseFountain,
  scriptTitle,
} from "../screenplay/fountain";
import type {
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
  TitlePageEntry,
} from "../screenplay/fountain";
import { fromVersoPadDocument } from "../screenplay/verso";

/** FDX is XML; there is no registered .fdx media type to claim. */
export const FDX_MIME = "application/xml";

export type FdxParagraphType =
  | "Scene Heading"
  | "Action"
  | "Character"
  | "Dialogue"
  | "Parenthetical"
  | "Transition"
  | "Lyrics"
  | "New Act"
  | "General"
  | "Title";

/**
 * Fountain element -> FDX paragraph type. `null` means the element has
 * no paragraph of its own: page_break becomes a StartsNewPage
 * attribute, and note/boneyard are omitted unless opted in. Act
 * sections are the one context-sensitive case (see
 * fdxParagraphTypeFor): they map to "New Act", other sections to the
 * "General" listed here.
 */
export const FDX_PARAGRAPH_TYPES: Record<
  ScreenplayElementType,
  FdxParagraphType | null
> = {
  scene_heading: "Scene Heading",
  action: "Action",
  character: "Character",
  dialogue: "Dialogue",
  parenthetical: "Parenthetical",
  transition: "Transition",
  centered: "Action",
  lyrics: "Lyrics",
  note: null,
  section: "General",
  synopsis: "General",
  page_break: null,
  boneyard: null,
};

/** Paragraph type an element exports as, or null when it emits none. */
export function fdxParagraphTypeFor(
  element: ScreenplayElement,
): FdxParagraphType | null {
  if (element.type === "section" && isActSection(element)) return "New Act";
  // Unknown/future types fall back to Action: preserve the words. A
  // known null (note/boneyard/page_break) stays null — no paragraph.
  const mapped = FDX_PARAGRAPH_TYPES[element.type];
  return mapped === undefined ? "Action" : mapped;
}

export interface FdxExportOptions {
  /**
   * Emit the <TitlePage> when the script has title-page entries (or a
   * title/author override). Default true; false omits it entirely.
   */
  titlePage?: boolean;
  /** Title override: replaces the Title entry, or adds one first. */
  title?: string;
  /**
   * Author override: replaces the Author / Written by entry (dropping
   * duplicates), or inserts one after the title/credit entries.
   */
  author?: string;
  /**
   * Preserve writer notes as <ScriptNote> anchors instead of omitting
   * them. Default false: notes are private working material.
   */
  includeNotes?: boolean;
  /**
   * Preserve boneyard (cut material) as General paragraphs instead of
   * omitting it. Default false; note General paragraphs print, so this
   * resurrects cut text in the exported script.
   */
  includeBoneyard?: boolean;
  /**
   * Carry Fountain sections/synopses (New Act / General paragraphs).
   * Default true, so structure survives interchange; false gives a
   * production copy with outline material removed.
   */
  includeOutline?: boolean;
}

// ---------------------------------------------------------------------------
// Inline text: notes/boneyard extraction + Fountain emphasis -> runs
// ---------------------------------------------------------------------------

interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

interface ProcessedText {
  /** Text as it prints: inline notes/boneyard removed. */
  clean: string;
  notes: string[];
  boneyard: string[];
}

const INLINE_WRITER_MARKUP = /[ \t]*(\[\[([\s\S]*?)\]\]|\/\*([\s\S]*?)\*\/)[ \t]*/g;

/**
 * Split inline [[notes]] and /*boneyard*​/ out of element text. The
 * spaces around a removed span collapse to one space mid-line and to
 * nothing at a line edge, so "Rain [[check]] falls" prints as
 * "Rain falls" without eating deliberate spacing elsewhere. Unclosed
 * markers stay literal text — nothing is silently swallowed.
 */
function processInlineMarkup(text: string): ProcessedText {
  const notes: string[] = [];
  const boneyard: string[] = [];
  const clean = text.replace(
    INLINE_WRITER_MARKUP,
    (match, _whole, note: string | undefined, cut: string | undefined,
      offset: number, source: string) => {
      if (note !== undefined) notes.push(note.trim());
      else if (cut !== undefined) boneyard.push(cut.trim());
      const before = offset > 0 ? source[offset - 1] : "";
      const after = source[offset + match.length] ?? "";
      return before !== "" && before !== "\n" &&
          after !== "" && after !== "\n"
        ? " "
        : "";
    },
  );
  return { clean, notes, boneyard };
}

interface EmphasisStyle {
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

const MAX_EMPHASIS_DEPTH = 6;

/**
 * Find the closing delimiter for an emphasis span. A closer may not be
 * preceded by whitespace (so "2 * 3 * 4" stays arithmetic), and an
 * underscore closer may not be followed by a word character (so
 * snake_case_names stay literal). A single "*" closer skips over "**"
 * pairs so "*a **b** c*" nests instead of closing early.
 */
function findEmphasisClose(
  text: string,
  from: number,
  delimiter: string,
): number {
  let at = text.indexOf(delimiter, from);
  while (at !== -1) {
    const before = text[at - 1] ?? "";
    const after = text[at + delimiter.length] ?? "";
    if (delimiter === "*" && text.startsWith("**", at) &&
        !text.startsWith("***", at)) {
      at = text.indexOf(delimiter, at + 2);
      continue;
    }
    if (before !== "" && !/\s/.test(before) &&
        (delimiter !== "_" || !/[A-Za-z0-9]/.test(after))) {
      return at;
    }
    at = text.indexOf(delimiter, at + delimiter.length);
  }
  return -1;
}

function parseEmphasis(
  text: string,
  style: EmphasisStyle,
  depth: number,
): TextRun[] {
  const runs: TextRun[] = [];
  let literal = "";
  const flush = () => {
    if (literal !== "") {
      runs.push({ text: literal, ...style });
      literal = "";
    }
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    // Backslash escapes the emphasis characters (and itself).
    if (ch === "\\" && i + 1 < text.length &&
        (text[i + 1] === "*" || text[i + 1] === "_" || text[i + 1] === "\\")) {
      literal += text[i + 1];
      i += 2;
      continue;
    }
    if (depth < MAX_EMPHASIS_DEPTH && (ch === "*" || ch === "_")) {
      const delimiter = text.startsWith("***", i)
        ? "***"
        : text.startsWith("**", i)
          ? "**"
          : ch;
      const innerStart = i + delimiter.length;
      const next = text[innerStart] ?? "";
      const prev = i > 0 ? text[i - 1] : "";
      const canOpen = next !== "" && !/\s/.test(next) &&
        (delimiter !== "_" || !/[A-Za-z0-9]/.test(prev));
      if (canOpen) {
        const close = findEmphasisClose(text, innerStart, delimiter);
        if (close > innerStart) {
          flush();
          runs.push(...parseEmphasis(text.slice(innerStart, close), {
            bold: style.bold || delimiter === "**" || delimiter === "***",
            italic: style.italic || delimiter === "*" || delimiter === "***",
            underline: style.underline || delimiter === "_",
          }, depth + 1));
          i = close + delimiter.length;
          continue;
        }
      }
    }
    literal += ch;
    i += 1;
  }
  flush();
  // Merge neighbours with identical style (nested spans can split runs).
  const merged: TextRun[] = [];
  for (const run of runs) {
    const last = merged[merged.length - 1];
    if (last && last.bold === run.bold && last.italic === run.italic &&
        last.underline === run.underline) {
      last.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

/** Text runs -> <Text> elements, Style in Bold+Italic+Underline order. */
function runsXml(text: string, baseUnderline = false): string {
  const runs = parseEmphasis(
    text,
    { bold: false, italic: false, underline: baseUnderline },
    0,
  );
  if (runs.length === 0) return "<Text/>";
  return runs.map((run) => {
    const style = [
      run.bold ? "Bold" : "",
      run.italic ? "Italic" : "",
      run.underline ? "Underline" : "",
    ].filter(Boolean).join("+");
    const attr = style === "" ? "" : ` Style="${style}"`;
    return `<Text${attr}>${escapeXml(run.text)}</Text>`;
  }).join("");
}

// ---------------------------------------------------------------------------
// Paragraphs and units (a unit is one paragraph, one speech block, or a
// dual-dialogue pair rendered inside a <DualDialogue> wrapper)
// ---------------------------------------------------------------------------

interface ParagraphSpec {
  type: FdxParagraphType;
  text: string;
  alignment?: "Center" | "Left";
  startsNewPage?: boolean;
  sceneNumber?: string;
  /** ScriptNote bodies anchored to this paragraph (includeNotes). */
  notes: string[];
  /** Title-page title lines print underlined. */
  baseUnderline?: boolean;
}

type Unit =
  | { kind: "paragraph"; spec: ParagraphSpec }
  | { kind: "speech"; specs: ParagraphSpec[] }
  | { kind: "dual"; left: ParagraphSpec[]; right: ParagraphSpec[];
      startsNewPage?: boolean };

function paragraphXml(spec: ParagraphSpec, indent: string): string {
  const attrs =
    ` Type="${spec.type}"` +
    (spec.alignment ? ` Alignment="${spec.alignment}"` : "") +
    (spec.startsNewPage ? ` StartsNewPage="Yes"` : "");
  const scene = spec.sceneNumber
    ? `<SceneProperties><SceneNumber>${escapeXml(spec.sceneNumber)}` +
      `</SceneNumber></SceneProperties>`
    : "";
  const notes = spec.notes.map((note) =>
    `<ScriptNote><Paragraph Type="General">${runsXml(note)}</Paragraph>` +
    `</ScriptNote>`,
  ).join("");
  // One line per paragraph: pretty-printing whitespace must never leak
  // into Text content, where it would become part of the script.
  return `${indent}<Paragraph${attrs}>${runsXml(spec.text, spec.baseUnderline)}` +
    `${scene}${notes}</Paragraph>`;
}

function unitXml(unit: Unit): string[] {
  switch (unit.kind) {
    case "paragraph":
      return [paragraphXml(unit.spec, "    ")];
    case "speech":
      return unit.specs.map((spec) => paragraphXml(spec, "    "));
    case "dual":
      return [
        `    <Paragraph Type="Character"` +
          `${unit.startsNewPage ? ` StartsNewPage="Yes"` : ""}>`,
        `      <DualDialogue>`,
        ...unit.left.map((spec) => paragraphXml(spec, "        ")),
        ...unit.right.map((spec) => paragraphXml(spec, "        ")),
        `      </DualDialogue>`,
        `    </Paragraph>`,
      ];
  }
}

/** Last paragraph spec in a unit — where a standalone note anchors. */
function lastSpec(unit: Unit): ParagraphSpec {
  switch (unit.kind) {
    case "paragraph":
      return unit.spec;
    case "speech":
      return unit.specs[unit.specs.length - 1];
    case "dual":
      return unit.right[unit.right.length - 1];
  }
}

function elementText(element: ScreenplayElement): string {
  return typeof element.text === "string" ? element.text : "";
}

/**
 * Build the paragraph spec for one element, splitting inline writer
 * markup out. Returns the spec plus any boneyard bodies the caller may
 * emit as General paragraphs (includeBoneyard); inline notes attach to
 * the spec itself when includeNotes is on.
 */
function specForElement(
  element: ScreenplayElement,
  options: FdxExportOptions,
): { spec: ParagraphSpec; boneyard: string[] } | null {
  const type = fdxParagraphTypeFor(element);
  if (type === null) return null;
  if ((element.type === "section" || element.type === "synopsis") &&
      options.includeOutline === false) {
    return null;
  }
  let raw = elementText(element);
  if (element.type === "character" && element.extension) {
    raw = `${raw} ${element.extension}`;
  }
  const { clean, notes, boneyard } = processInlineMarkup(raw);
  const spec: ParagraphSpec = {
    type,
    text: clean,
    notes: options.includeNotes ? notes : [],
  };
  if (element.type === "centered") spec.alignment = "Center";
  if (element.type === "scene_heading" && element.sceneNumber) {
    spec.sceneNumber = String(element.sceneNumber);
  }
  return { spec, boneyard };
}

const SPEECH_MEMBER: ReadonlySet<ScreenplayElementType> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

function contentUnits(
  elements: readonly ScreenplayElement[],
  options: FdxExportOptions,
): Unit[] {
  const units: Unit[] = [];
  let pendingPageBreak = false;
  // Notes with nothing above them yet anchor to the next paragraph.
  let pendingNotes: string[] = [];

  const takeBreak = (spec: ParagraphSpec) => {
    if (pendingPageBreak) {
      spec.startsNewPage = true;
      pendingPageBreak = false;
    }
  };
  const attachPendingNotes = (spec: ParagraphSpec) => {
    if (pendingNotes.length > 0) {
      spec.notes = [...pendingNotes, ...spec.notes];
      pendingNotes = [];
    }
  };
  const pushParagraph = (spec: ParagraphSpec) => {
    takeBreak(spec);
    attachPendingNotes(spec);
    units.push({ kind: "paragraph", spec });
  };
  const pushBoneyard = (bodies: string[]) => {
    if (!options.includeBoneyard) return;
    for (const body of bodies) {
      pushParagraph({ type: "General", text: body, notes: [] });
    }
  };

  let i = 0;
  while (i < elements.length) {
    const element = elements[i];
    if (element.type === "page_break") {
      pendingPageBreak = true;
      i += 1;
      continue;
    }
    if (element.type === "note") {
      if (options.includeNotes) {
        const body = elementText(element).trim();
        const previous = units[units.length - 1];
        if (previous) lastSpec(previous).notes.push(body);
        else pendingNotes.push(body);
      }
      i += 1;
      continue;
    }
    if (element.type === "boneyard") {
      pushBoneyard([elementText(element).trim()]);
      i += 1;
      continue;
    }
    if (element.type === "character") {
      // One speech block: cue + its dialogue/parenthetical/lyrics, with
      // notes anchored inside the block and boneyard held after it, so
      // a dual pairing wraps the whole column and nothing else.
      const specs: ParagraphSpec[] = [];
      const boneyardAfter: string[] = [];
      const cue = specForElement(element, options)!;
      specs.push(cue.spec);
      boneyardAfter.push(...cue.boneyard);
      let j = i + 1;
      while (j < elements.length && SPEECH_MEMBER.has(elements[j].type)) {
        const member = elements[j];
        if (member.type === "note") {
          if (options.includeNotes) {
            specs[specs.length - 1].notes.push(elementText(member).trim());
          }
        } else if (member.type === "boneyard") {
          boneyardAfter.push(elementText(member).trim());
        } else {
          const built = specForElement(member, options);
          if (built) {
            specs.push(built.spec);
            boneyardAfter.push(...built.boneyard);
          }
        }
        j += 1;
      }
      const previous = units[units.length - 1];
      if (element.dual && !pendingPageBreak &&
          previous?.kind === "speech") {
        // Pair with the speech above: both columns inside DualDialogue.
        // A page break before the first column belongs on the
        // wrapper paragraph, not the inner cue.
        const startsNewPage = previous.specs[0]?.startsNewPage;
        if (previous.specs[0]) previous.specs[0].startsNewPage = false;
        units[units.length - 1] = {
          kind: "dual",
          left: previous.specs,
          right: specs,
          startsNewPage,
        };
      } else {
        takeBreak(specs[0]);
        attachPendingNotes(specs[0]);
        units.push({ kind: "speech", specs });
      }
      pushBoneyard(boneyardAfter);
      i = j;
      continue;
    }
    const built = specForElement(element, options);
    if (built) {
      pushParagraph(built.spec);
      pushBoneyard(built.boneyard);
    }
    i += 1;
  }

  if (units.length === 0 || pendingPageBreak) {
    // A script needs at least one paragraph; a trailing page break
    // still starts its (blank) page rather than vanishing.
    const spec: ParagraphSpec = { type: "Action", text: "", notes: [] };
    takeBreak(spec);
    attachPendingNotes(spec);
    units.push({ kind: "paragraph", spec });
  }
  return units;
}

// ---------------------------------------------------------------------------
// Title page
// ---------------------------------------------------------------------------

const CENTERED_TITLE_KEYS = new Set([
  "title", "credit", "author", "authors", "written by", "source",
  "based on", "story by", "screenplay by",
]);
const KNOWN_TITLE_KEYS = new Set([
  ...CENTERED_TITLE_KEYS,
  "draft date", "date", "contact", "copyright", "notes", "note",
  "revision", "version",
]);

function cleanOverride(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\r\n?/g, "\n").trim();
  return cleaned ? cleaned : undefined;
}

/**
 * Title-page entries with title/author overrides applied: an override
 * replaces the first matching entry in place (duplicates drop, so the
 * page never shows two authors), or inserts when none exists.
 */
function titlePageEntries(
  script: ScreenplayScript,
  options: FdxExportOptions,
): TitlePageEntry[] {
  let entries = (Array.isArray(script.titlePage) ? script.titlePage : [])
    .filter((entry) => entry && typeof entry.key === "string")
    .map((entry) => ({
      key: entry.key.trim(),
      value: typeof entry.value === "string"
        ? entry.value.replace(/\r\n?/g, "\n")
        : "",
    }))
    .filter((entry) => entry.key !== "");

  const applyOverride = (
    keys: string[],
    value: string | undefined,
    canonicalKey: string,
    insertAt: (list: TitlePageEntry[]) => number,
  ) => {
    if (!value) return;
    const at = entries.findIndex((entry) =>
      keys.includes(entry.key.toLowerCase()));
    if (at === -1) {
      entries.splice(insertAt(entries), 0, { key: canonicalKey, value });
    } else {
      entries[at] = { key: entries[at].key, value };
      entries = entries.filter((entry, index) =>
        index === at || !keys.includes(entry.key.toLowerCase()));
    }
  };

  applyOverride(["title"], cleanOverride(options.title), "Title", () => 0);
  applyOverride(
    ["author", "authors", "written by"],
    cleanOverride(options.author),
    "Author",
    (list) => {
      // After the title/credit block, before contact/date material.
      let at = 0;
      list.forEach((entry, index) => {
        if (["title", "credit"].includes(entry.key.toLowerCase())) {
          at = index + 1;
        }
      });
      return at;
    },
  );
  return entries;
}

function titlePageXml(
  script: ScreenplayScript,
  options: FdxExportOptions,
): string[] {
  if (options.titlePage === false) return [];
  const entries = titlePageEntries(script, options);
  if (entries.length === 0) return [];
  const lines = ["  <TitlePage>", "    <Content>"];
  entries.forEach((entry, index) => {
    if (index > 0) {
      lines.push(`      <Paragraph Type="Title"><Text/></Paragraph>`);
    }
    const key = entry.key.toLowerCase();
    const alignment = CENTERED_TITLE_KEYS.has(key) ? "Center" : "Left";
    const valueLines = entry.value.split("\n");
    // Known keys print their value alone, as a title page does; an
    // unknown key keeps its label so the information is not lost. An
    // empty known value still prints its label ("Contact:").
    const printed = !KNOWN_TITLE_KEYS.has(key)
      ? valueLines.map((line, at) =>
          at === 0 ? `${entry.key}: ${line}`.trimEnd() : line)
      : entry.value.trim() === ""
        ? [`${entry.key}:`]
        : valueLines;
    for (const line of printed) {
      lines.push(paragraphXml({
        type: "Title",
        text: line,
        alignment,
        notes: [],
        baseUnderline: key === "title",
      }, "      "));
    }
  });
  lines.push("    </Content>", "  </TitlePage>");
  return lines;
}

// ---------------------------------------------------------------------------
// Public generators
// ---------------------------------------------------------------------------

/**
 * Serialize a screenplay to FDX (Final Draft XML) text. Pure and
 * deterministic; the input script is never mutated.
 */
export function generateFdx(
  script: ScreenplayScript,
  options: FdxExportOptions = {},
): string {
  const elements = Array.isArray(script?.elements) ? script.elements : [];
  const lines = [
    `<?xml version="1.0" encoding="UTF-8" standalone="no"?>`,
    `<FinalDraft DocumentType="Script" Template="No" Version="1">`,
    `  <Content>`,
    ...contentUnits(elements, options).flatMap(unitXml),
    `  </Content>`,
    ...titlePageXml(script ?? { titlePage: [], elements: [] }, options),
    `</FinalDraft>`,
  ];
  return `${lines.join("\n")}\n`;
}

/** Fountain source -> FDX text (parse, then generate). */
export function generateFdxFromFountain(
  source: string,
  options: FdxExportOptions = {},
): string {
  return generateFdx(parseFountain(source), options);
}

function scriptFromDocument(doc: ExportDocumentInput): ScreenplayScript {
  return fromVersoPadDocument({
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata as
      { screenplay?: { titlePage?: TitlePageEntry[] } } | undefined,
  });
}

/**
 * Stored screenplay document -> FDX text. The script is recovered with
 * the same mapping the Fountain/PDF exports use (title page from
 * metadata, document title as fallback). Like the other per-format
 * generators this is guard-free: private-document checks belong to the
 * caller flow that cleared the document for export.
 */
export function generateFdxFromDocument(
  doc: ExportDocumentInput,
  options: FdxExportOptions = {},
): string {
  return generateFdx(scriptFromDocument(doc), options);
}

/** FDX bytes + MIME type + filename for a script, ready to share/save. */
export function fdxFileFromScript(
  script: ScreenplayScript,
  options: FdxExportOptions = {},
): ExportFile {
  const title = cleanOverride(options.title)?.replace(/\s*\n\s*/g, " ") ??
    scriptTitle(script) ??
    "Untitled screenplay";
  return {
    bytes: utf8Bytes(generateFdx(script, options)),
    mimeType: FDX_MIME,
    filename: exportFilename(title, "fdx"),
  };
}

/** FDX bytes + MIME type + filename for a stored screenplay document. */
export function fdxFile(
  doc: ExportDocumentInput,
  options: FdxExportOptions = {},
): ExportFile {
  const script = scriptFromDocument(doc);
  const title = cleanOverride(options.title)?.replace(/\s*\n\s*/g, " ") ??
    scriptTitle(script) ??
    doc.title;
  return {
    bytes: utf8Bytes(generateFdx(script, options)),
    mimeType: FDX_MIME,
    filename: exportFilename(title, "fdx"),
  };
}
