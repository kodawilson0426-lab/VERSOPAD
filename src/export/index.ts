// VersoPad export / import (M1 lane 6) — original code, no dependencies.
//
// Formats (docs/CONTRACT.md, M1 addendum):
// - TXT:  title line, blank line, then per section a marker line and its
//         lyric lines, sections separated by one blank line. The marker is
//         "[Label]" when the label already names the kind ("[Verse 1]",
//         "[Hook]"), otherwise "[Kind] label" ("[Chorus] Big Singalong"),
//         so kind and label both survive a round trip. Marks and heading
//         levels are not representable in TXT and flatten to plain lines.
// - MD:   "# title", then per section "## [Kind] label" and its lines.
//         Bold/italic marks are preserved (**bold**, *italic*,
//         ***both***); literal *, _, \, `, [ ] in lyrics are backslash
//         escaped. Heading blocks (levels 1-3) export as ###/####/#####
//         so they never collide with the # title or ## section headings.
// - JSON: full backup {app:"VersoPad", schemaVersion:1, exportedAt,
//         documents:[VersoDocument...]}. This is the exact-fidelity path:
//         bodyJson is preserved byte-for-byte on import.
//
// Import (parseImport) never overwrites anything: it returns brand-new
// documents (fresh document ids, fresh section ids for TXT/MD) for the
// caller to create. Malformed input throws an Error with a user-readable
// message; nothing is ever partially or silently dropped — unknown
// bracket lines like "[laughter]" stay lyric lines, unclosed emphasis
// markers stay literal text.
//
// bodyText is always re-derived from the body being imported/exported:
// lyric lines only, paragraphs joined by "\n", sections separated by one
// blank line, section labels excluded (contract M1).
//
// M0 documents (top-level paragraph/heading blocks, no sections) export
// as one {kind:"verse", label:"Verse 1"} section, matching the editor's
// migration. A corrupt bodyJson falls back to the document's bodyText as
// one verse section rather than losing the words; JSON import is stricter
// (a backup with an unparseable bodyJson is rejected, see below).

import type { DocumentType, SectionKind, VersoDocument } from "../contract";
import { cleanSectionLabel, sliceCodePoints } from "./docx";

// Format modules are imported directly (./docx, ./epub, ./pdf,
// ./fdx, ./compile, ./importers, ./compilePresets) — star-barrelling
// them here pulled every format into the entry chunk (wave 8 perf
// budget). Direct imports keep them in lazy chunks.

export type ImportKind = "txt" | "markdown" | "json";

export interface ImportedDocument {
  /** Fresh id for the new document; never the id from the source file. */
  id: string;
  title: string;
  bodyJson: string;
  bodyText: string;
}

export interface ImportResult {
  kind: ImportKind;
  documents: ImportedDocument[];
}

export interface JsonBackup {
  app: "VersoPad";
  schemaVersion: 1;
  exportedAt: string; // ISO 8601
  documents: VersoDocument[];
}

const MAX_TITLE_CHARS = 500; // contract: title trimmed, max 500 chars
const MAX_TEXT_CHARS = 2_000_000; // contract: text max 2,000,000 chars

/** Import size cap shared by every import path (TXT/MD/JSON/Fountain). */
export const MAX_IMPORT_CHARS = MAX_TEXT_CHARS;

/**
 * Deepest bodyJson nesting an import will accept. A real VersoPad body
 * nests about five levels (doc > section > block > inline); anything
 * remotely near this bound is corrupt or hostile, and creating it
 * would hand the editor a document that can stack-overflow on open.
 */
export const MAX_BODY_DEPTH = 64;

/** Iterative depth check (recursion would defeat the purpose). */
export function bodyExceedsMaxDepth(value: unknown): boolean {
  const stack: Array<{ node: unknown; depth: number }> = [
    { node: value, depth: 0 },
  ];
  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    if (depth > MAX_BODY_DEPTH) return true;
    if (Array.isArray(node)) {
      for (const child of node) stack.push({ node: child, depth: depth + 1 });
    } else if (isRecord(node)) {
      for (const child of Object.values(node)) {
        stack.push({ node: child, depth: depth + 1 });
      }
    }
  }
  return false;
}

/**
 * Shared gate for every text import path: strips a UTF-8 BOM (Windows
 * editors add one; JSON.parse and the Markdown title match both choke
 * on it), enforces the size cap, and rejects binary/wrong-encoding
 * files cleanly instead of importing NUL bytes and control characters
 * as lyrics. Returns the text to parse. Throws a user-readable Error.
 */
export function assertImportableText(name: string, text: string): string {
  const label = name.trim().slice(0, 80) || "That file";
  if (typeof text !== "string") {
    throw new Error(`“${label}” could not be read as text.`);
  }
  const stripped = text.startsWith("\uFEFF") ? text.slice(1) : text;
  if (stripped.length > MAX_TEXT_CHARS) {
    throw new Error(
      `That file is too large to import (over ${MAX_TEXT_CHARS.toLocaleString("en-US")} characters).`,
    );
  }
  if (stripped.includes("\u0000")) {
    throw new Error(
      `“${label}” looks like a binary file, not text VersoPad can import. Export it as .txt, .md, .json, or .fountain first.`,
    );
  }
  let controls = 0;
  let replacements = 0;
  for (let i = 0; i < stripped.length; i++) {
    const code = stripped.charCodeAt(i);
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a &&
         code !== 0x0c && code !== 0x0d) || code === 0x7f) {
      controls += 1;
    } else if (code === 0xfffd) {
      replacements += 1;
    }
  }
  if (controls > 20 && controls / stripped.length > 0.01) {
    throw new Error(
      `“${label}” looks like a binary file, not text VersoPad can import. Export it as .txt, .md, .json, or .fountain first.`,
    );
  }
  if (replacements > 20 && replacements / stripped.length > 0.02) {
    throw new Error(
      `“${label}” could not be decoded as UTF-8 text. Re-save it as UTF-8 and import again.`,
    );
  }
  return stripped;
}

const SECTION_KINDS: readonly SectionKind[] = [
  "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs", "notes",
  "chapter", "scene", "stanza", "act", "part",
];

const KIND_DISPLAY: Record<SectionKind, string> = {
  verse: "Verse",
  hook: "Hook",
  chorus: "Chorus",
  bridge: "Bridge",
  intro: "Intro",
  outro: "Outro",
  adlibs: "Adlibs",
  notes: "Notes",
  chapter: "Chapter",
  scene: "Scene",
  stanza: "Stanza",
  act: "Act",
  part: "Part",
};

function defaultLabel(kind: SectionKind): string {
  return kind === "verse" ? "Verse 1" : KIND_DISPLAY[kind];
}

const DOCUMENT_TYPES: readonly DocumentType[] = [
  "song", "novel", "poem", "screenplay", "journal", "general",
];

function isDocumentType(value: unknown): value is DocumentType {
  return typeof value === "string" &&
    (DOCUMENT_TYPES as readonly string[]).includes(value);
}

function isSectionKind(value: unknown): value is SectionKind {
  return typeof value === "string" &&
    (SECTION_KINDS as readonly string[]).includes(value);
}

/** Normalize a kind word from a marker: "Ad-Libs"/"ad libs" -> "adlibs". */
function kindFromWord(word: string): SectionKind | null {
  const normalized = word.toLowerCase().replace(/[\s_-]+/g, "");
  return isSectionKind(normalized) ? normalized : null;
}

/**
 * Kind named at the start of a label: "Verse 1" -> verse, "Hook" -> hook,
 * "Chorus vibes" -> chorus, "Big Singalong" -> null. The kind word must be
 * a whole word (or the whole label), so "Verses" does not count as verse.
 */
function kindFromLabel(label: string): SectionKind | null {
  const match = /^([A-Za-z]+(?:[\s-][A-Za-z]+)?)(?=$|[\s\d:.\-–—])/u.exec(label.trim());
  if (!match) return null;
  // Try the two-word form first ("ad libs"), then the first word alone.
  return kindFromWord(match[1]) ??
    kindFromWord(match[1].split(/[\s-]/)[0]);
}

function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  // Fallback for very old WebViews: RFC 4122 v4 shape from Math.random.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function cleanTitle(raw: string): string {
  const title = sliceCodePoints(
    raw.replace(/\s+/g, " ").trim(), MAX_TITLE_CHARS,
  ).trim();
  return title === "" ? "Untitled" : title;
}

function titleFromFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  return cleanTitle(base.replace(/\.[^.]*$/, ""));
}

// ---------------------------------------------------------------------------
// Internal model: a document reduced to sections of blocks of inline runs.
// ---------------------------------------------------------------------------

interface InlineRun {
  text: string;
  strong: boolean;
  em: boolean;
}

interface Block {
  headingLevel: number | null; // null = paragraph, else 1-3
  runs: InlineRun[];
}

interface Section {
  kind: SectionKind;
  label: string;
  blocks: Block[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function runsFromInline(node: unknown, out: InlineRun[]): void {
  // Iterative: corrupt/hostile bodyJson can nest wrappers arbitrarily
  // deep and export must not stack-overflow (see docx.ts twin).
  const stack: unknown[] = [node];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!isRecord(current)) continue;
    if (current.type === "text") {
      if (typeof current.text === "string" && current.text !== "") {
        const marks = Array.isArray(current.marks) ? current.marks : [];
        const has = (type: string) =>
          marks.some((m) => isRecord(m) && m.type === type);
        out.push({ text: current.text, strong: has("strong"), em: has("em") });
      }
      continue;
    }
    if (current.type === "hard_break") {
      out.push({ text: "\n", strong: false, em: false });
      continue;
    }
    // Unknown inline wrapper: keep whatever text it contains.
    if (Array.isArray(current.content)) {
      for (let i = current.content.length - 1; i >= 0; i--) {
        stack.push(current.content[i]);
      }
    }
  }
}

function blockFromNode(node: unknown): Block {
  const runs: InlineRun[] = [];
  if (isRecord(node) && Array.isArray(node.content)) {
    for (const child of node.content) runsFromInline(child, runs);
  } else if (isRecord(node)) {
    runsFromInline(node, runs);
  }
  let headingLevel: number | null = null;
  if (isRecord(node) && node.type === "heading") {
    const attrs = isRecord(node.attrs) ? node.attrs : {};
    const level = typeof attrs.level === "number" ? Math.trunc(attrs.level) : 1;
    headingLevel = Math.min(3, Math.max(1, level));
  }
  return { headingLevel, runs };
}

function sectionFromNode(node: Record<string, unknown>): Section {
  const attrs = isRecord(node.attrs) ? node.attrs : {};
  const kind = isSectionKind(attrs.kind) ? attrs.kind : "verse";
  const label = typeof attrs.label === "string" &&
      cleanSectionLabel(attrs.label) !== ""
    ? cleanSectionLabel(attrs.label)
    : defaultLabel(kind);
  const blocks = Array.isArray(node.content)
    ? node.content.map(blockFromNode)
    : [];
  return { kind, label, blocks: blocks.length > 0 ? blocks : [emptyBlock()] };
}

function emptyBlock(): Block {
  return { headingLevel: null, runs: [] };
}

function plainTextSection(text: string): Section {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  return {
    kind: "verse",
    label: defaultLabel("verse"),
    blocks: lines.map((line) => ({
      headingLevel: null,
      runs: line === "" ? [] : [{ text: line, strong: false, em: false }],
    })),
  };
}

/**
 * Reduce a stored document to sections. M1 bodyJson (doc > section+) is
 * read directly; M0 bodyJson (doc > block+) wraps in one verse section;
 * unparseable bodyJson falls back to bodyText so words are never lost.
 */
function sectionsFromDocument(doc: VersoDocument): Section[] {
  try {
    const parsed: unknown = JSON.parse(doc.bodyJson);
    if (isRecord(parsed) && parsed.type === "doc" && Array.isArray(parsed.content)) {
      const sections: Section[] = [];
      let looseBlocks: Block[] = [];
      const flushLoose = () => {
        if (looseBlocks.length > 0) {
          sections.push({
            kind: "verse",
            label: defaultLabel("verse"),
            blocks: looseBlocks,
          });
          looseBlocks = [];
        }
      };
      for (const child of parsed.content) {
        if (isRecord(child) && child.type === "section") {
          flushLoose();
          sections.push(sectionFromNode(child));
        } else {
          looseBlocks.push(blockFromNode(child));
        }
      }
      flushLoose();
      if (sections.length > 0) return sections;
    }
  } catch {
    // fall through to bodyText
  }
  return [plainTextSection(doc.bodyText ?? "")];
}

/** Plain lines of a section: one per block, hard_break splits a block. */
function sectionPlainLines(section: Section): string[] {
  const lines: string[] = [];
  for (const block of section.blocks) {
    const text = block.runs.map((r) => r.text).join("");
    lines.push(...text.split("\n"));
  }
  return lines.length > 0 ? lines : [""];
}

/** bodyText derivation (contract M1): lines only, blank line between sections. */
function bodyTextFromSections(sections: Section[]): string {
  return sections.map((s) => sectionPlainLines(s).join("\n")).join("\n\n");
}

function bodyJsonFromSections(sections: Section[]): string {
  const content = sections.map((section) => ({
    type: "section",
    attrs: {
      id: newId(), kind: section.kind,
      label: cleanSectionLabel(section.label) || defaultLabel(section.kind),
    },
    content: (section.blocks.length > 0 ? section.blocks : [emptyBlock()]).map(
      (block) => {
        const inline = block.runs
          .filter((r) => r.text !== "")
          .map((run) => {
            const marks = [
              ...(run.strong ? [{ type: "strong" }] : []),
              ...(run.em ? [{ type: "em" }] : []),
            ];
            return marks.length > 0
              ? { type: "text", text: run.text, marks }
              : { type: "text", text: run.text };
          });
        if (block.headingLevel !== null) {
          return inline.length > 0
            ? { type: "heading", attrs: { level: block.headingLevel }, content: inline }
            : { type: "heading", attrs: { level: block.headingLevel } };
        }
        return inline.length > 0
          ? { type: "paragraph", content: inline }
          : { type: "paragraph" };
      },
    ),
  }));
  return JSON.stringify({ type: "doc", content });
}

function importedFromSections(title: string, sections: Section[]): ImportedDocument {
  const safeSections = sections.length > 0 ? sections : [plainTextSection("")];
  return {
    id: newId(),
    title: cleanTitle(title),
    bodyJson: bodyJsonFromSections(safeSections),
    bodyText: bodyTextFromSections(safeSections),
  };
}

// ---------------------------------------------------------------------------
// Section markers, shared by TXT and MD.
// ---------------------------------------------------------------------------

interface Marker {
  kind: SectionKind;
  label: string;
}

/**
 * Parse a marker body (the text of a TXT marker line, or of an MD "## "
 * heading). Recognized forms:
 *   "[Verse] Verse 1"  kind + label
 *   "[Verse 1]"        label that names its kind
 *   "[Hook]"           kind, default label
 * Anything else (e.g. "[laughter]", "[Part 1] go") is not a marker and
 * returns null, so the line survives as a lyric.
 */
function parseMarker(text: string): Marker | null {
  const match = /^\[([^\]]+)\]\s*(.*)$/.exec(text.trim());
  if (!match) return null;
  const inside = match[1].trim();
  const rest = match[2].trim();
  const kind = kindFromWord(inside);
  if (kind !== null) {
    return { kind, label: rest === "" ? defaultLabel(kind) : rest };
  }
  if (rest === "") {
    const labelKind = kindFromLabel(inside);
    if (labelKind !== null) return { kind: labelKind, label: inside };
  }
  return null;
}

/** TXT marker line for a section (see format notes at the top). */
function txtMarker(section: Section): string {
  // "[Label]" form only when the label re-parses as a marker: a label
  // containing brackets ("Verse 1 [Hook]") would emit "[Verse 1
  // [Hook]]", which imports back as a lyric line, not a section.
  if (kindFromLabel(section.label) === section.kind &&
      !/[\[\]]/.test(section.label)) {
    return `[${section.label}]`;
  }
  return `[${KIND_DISPLAY[section.kind]}] ${section.label}`;
}

// ---------------------------------------------------------------------------
// Serializers
// ---------------------------------------------------------------------------

export function serializeTxt(doc: VersoDocument): string {
  const sections = sectionsFromDocument(doc);
  const title = cleanTitle(doc.title);
  const lines: string[] = [
    title.startsWith("[") ? `\\${title}` : title,
    "",
  ];
  sections.forEach((section, index) => {
    if (index > 0) lines.push("");
    lines.push(txtMarker(section));
    for (const line of sectionPlainLines(section)) {
      // A lyric line that looks like a marker is escaped so it imports
      // back as a lyric, not a section.
      lines.push(parseMarker(line) !== null ? `\\${line}` : line);
    }
  });
  return lines.join("\n") + "\n";
}

function escapeMarkdownText(text: string): string {
  return text.replace(/([\\`*_[\]])/g, "\\$1");
}

function inlineToMarkdown(runs: InlineRun[]): string {
  return runs
    .map((run) => {
      // hard_break runs carry "\n"; a block's lines are split before this
      // is called per line, so runs here contain no newlines.
      if (run.text === "") return "";
      if (!run.strong && !run.em) return escapeMarkdownText(run.text);
      // Emphasis markers hug the non-space core: "* spaced *" is not
      // emphasis in Markdown, so edge spaces stay outside the markers.
      const [, lead, core, trail] = /^(\s*)(.*?)(\s*)$/s.exec(run.text) ?? [];
      if (!core) return escapeMarkdownText(run.text);
      const delim = run.strong && run.em ? "***" : run.strong ? "**" : "*";
      return `${lead}${delim}${escapeMarkdownText(core)}${delim}${trail}`;
    })
    .join("");
}

/** Markdown lines for one block; hard_break splits into multiple lines. */
function blockToMarkdownLines(block: Block): string[] {
  // Split runs on hard_break newlines, keeping marks per segment.
  const lineRuns: InlineRun[][] = [[]];
  for (const run of block.runs) {
    const parts = run.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) lineRuns.push([]);
      if (part !== "") {
        lineRuns[lineRuns.length - 1].push({ ...run, text: part });
      }
    });
  }
  return lineRuns.map((runs, i) => {
    let line = inlineToMarkdown(runs);
    if (i === 0 && block.headingLevel !== null) {
      return `${"#".repeat(block.headingLevel + 2)} ${line}`.trimEnd();
    }
    // A lyric line starting with "#" would re-import as a heading.
    if (line.startsWith("#")) line = `\\${line}`;
    return line;
  });
}

export function serializeMarkdown(doc: VersoDocument): string {
  const sections = sectionsFromDocument(doc);
  const lines: string[] = [`# ${cleanTitle(doc.title)}`, ""];
  sections.forEach((section, index) => {
    if (index > 0) lines.push("");
    lines.push(`## [${KIND_DISPLAY[section.kind]}] ${section.label}`);
    for (const block of section.blocks) {
      lines.push(...blockToMarkdownLines(block));
    }
  });
  return lines.join("\n") + "\n";
}

export function serializeJsonBackup(docs: VersoDocument[]): string {
  const backup: JsonBackup = {
    app: "VersoPad",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    documents: docs,
  };
  return JSON.stringify(backup, null, 2) + "\n";
}

// ---------------------------------------------------------------------------
// Inline Markdown parsing (bold/italic, backslash escapes).
// Unclosed markers stay literal text — no silent loss.
// ---------------------------------------------------------------------------

const ESCAPABLE = new Set(["\\", "`", "*", "_", "[", "]", "#"]);

function mergeRuns(runs: InlineRun[]): InlineRun[] {
  const merged: InlineRun[] = [];
  for (const run of runs) {
    if (run.text === "") continue;
    const last = merged[merged.length - 1];
    if (last && last.strong === run.strong && last.em === run.em) {
      last.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function parseInlineMarkdown(
  text: string,
  strong: boolean,
  em: boolean,
): InlineRun[] {
  const runs: InlineRun[] = [];
  let literal = "";
  const flush = () => {
    if (literal !== "") {
      runs.push({ text: literal, strong, em });
      literal = "";
    }
  };
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length && ESCAPABLE.has(text[i + 1])) {
      literal += text[i + 1];
      i += 2;
      continue;
    }
    // Emphasis delimiters, longest first: *** both, **/__ strong, */_ em.
    const delimiters: Array<{ delim: string; strong: boolean; em: boolean }> = [
      { delim: "***", strong: true, em: true },
      { delim: "___", strong: true, em: true },
      { delim: "**", strong: true, em: false },
      { delim: "__", strong: true, em: false },
      { delim: "*", strong: false, em: true },
      { delim: "_", strong: false, em: true },
    ];
    let consumed = false;
    for (const { delim, strong: dStrong, em: dEm } of delimiters) {
      if (!text.startsWith(delim, i)) continue;
      // Underscore emphasis only at word boundaries, so snake_case and
      // a_b_c in foreign files stay literal.
      if (delim.startsWith("_")) {
        const before = i === 0 ? "" : text[i - 1];
        if (/[A-Za-z0-9]/.test(before)) continue;
      }
      const close = findClosingDelimiter(text, i + delim.length, delim);
      if (close === -1) continue;
      const inner = text.slice(i + delim.length, close);
      if (inner === "" || inner.trim() !== inner && delim.length === 1) {
        // Empty emphasis, or "* spaced *" (not emphasis in Markdown):
        // keep the delimiter literal and move on. Our own serializer can
        // emit "** spaced **" for a bold run with edge spaces, which the
        // multi-char delimiters above still accept.
        continue;
      }
      flush();
      runs.push(
        ...parseInlineMarkdown(inner, strong || dStrong, em || dEm),
      );
      i = close + delim.length;
      consumed = true;
      break;
    }
    if (!consumed) {
      literal += ch;
      i += 1;
    }
  }
  flush();
  return mergeRuns(runs);
}

function findClosingDelimiter(text: string, from: number, delim: string): number {
  let i = from;
  while (i < text.length) {
    if (text[i] === "\\" && i + 1 < text.length && ESCAPABLE.has(text[i + 1])) {
      i += 2;
      continue;
    }
    if (text.startsWith(delim, i)) {
      // For a single "*" closer, don't consume half of a "**" pair that
      // belongs to a nested strong span: "*a **b** c*" closes at the end.
      if (delim === "*" && text.startsWith("**", i)) {
        const strongClose = findClosingDelimiter(text, i + 2, "**");
        if (strongClose !== -1) {
          i = strongClose + 2;
          continue;
        }
      }
      if (delim.startsWith("_")) {
        const after = text[i + delim.length] ?? "";
        if (/[A-Za-z0-9]/.test(after)) {
          i += delim.length;
          continue;
        }
      }
      return i;
    }
    i += 1;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// TXT / MD import
// ---------------------------------------------------------------------------

interface RawSection {
  kind: SectionKind;
  label: string;
  lines: string[];
}

/**
 * Split lines into raw sections at marker lines. `markerOf` returns the
 * marker for a line or null. One blank line immediately before a marker is
 * the structural separator our serializers emit and is dropped; any other
 * blank lines are lyric lines and are kept. Lines before the first marker
 * form a leading verse section (only if they contain non-blank text, so a
 * file that starts with a marker gets no phantom section).
 */
function splitRawSections(
  lines: string[],
  markerOf: (line: string) => Marker | null,
): RawSection[] {
  const sections: RawSection[] = [];
  let current: RawSection | null = null;
  for (const line of lines) {
    const marker = markerOf(line);
    if (marker !== null) {
      if (current !== null && current.lines[current.lines.length - 1] === "") {
        current.lines.pop(); // structural separator blank
      }
      current = { kind: marker.kind, label: marker.label, lines: [] };
      sections.push(current);
    } else if (current !== null) {
      current.lines.push(line);
    } else {
      // Before the first marker: collect in a provisional verse section,
      // decided after the loop.
      const provisional: RawSection & { provisional?: boolean } = {
        kind: "verse",
        label: defaultLabel("verse"),
        lines: [],
        provisional: true,
      };
      sections.push(provisional);
      current = provisional;
      current.lines.push(line);
    }
  }
  const first = sections[0] as (RawSection & { provisional?: boolean }) | undefined;
  if (first?.provisional) {
    delete first.provisional;
    if (sections.length > 1) {
      // Drop a markerless lead-in that is only blank lines; keep real
      // lead-in lyrics as their own verse section.
      if (first.lines.every((l) => l.trim() === "")) {
        sections.shift();
      } else if (first.lines[first.lines.length - 1] === "") {
        first.lines.pop(); // separator blank before the first marker
      }
    }
  }
  return sections;
}

function parseTxtImport(name: string, text: string): ImportedDocument {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop(); // final newline

  // Our format: title line, blank line, marker line. Anything else is a
  // foreign file: title comes from the filename and every line is content
  // (markers still split sections).
  let title = titleFromFilename(name);
  let bodyLines = lines;
  if (
    lines.length >= 3 &&
    lines[0].trim() !== "" &&
    lines[1] === "" &&
    parseMarker(lines[2]) !== null &&
    parseMarker(lines[0]) === null
  ) {
    title = lines[0].startsWith("\\[") ? lines[0].slice(1) : lines[0];
    bodyLines = lines.slice(2);
  }

  const raw = splitRawSections(bodyLines, (line) =>
    line.startsWith("\\[") ? null : parseMarker(line),
  );
  const sections: Section[] = raw.map((s) => ({
    kind: s.kind,
    label: s.label,
    blocks: (s.lines.length > 0 ? s.lines : [""]).map((line) => ({
      headingLevel: null,
      runs:
        line === ""
          ? []
          : [{
              text: line.startsWith("\\[") ? line.slice(1) : line,
              strong: false,
              em: false,
            }],
    })),
  }));
  return importedFromSections(title, sections);
}

function parseMarkdownImport(name: string, text: string): ImportedDocument {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop(); // final newline
  while (lines.length > 0 && lines[0].trim() === "") lines.shift();

  let title = titleFromFilename(name);
  if (lines.length > 0) {
    const titleMatch = /^#\s+(.*)$/.exec(lines[0]);
    if (titleMatch) {
      title = titleMatch[1];
      lines.shift();
      if (lines[0] === "") lines.shift(); // structural blank after title
    }
  }

  const raw = splitRawSections(lines, (line) => {
    const heading = /^##\s+(.*)$/.exec(line);
    if (!heading) return null;
    const marker = parseMarker(heading[1]);
    if (marker !== null) return marker;
    // Foreign "## Some Part" heading: a section named by the heading,
    // kind inferred from the name when it names one.
    const label = heading[1].trim();
    if (label === "") return null;
    return { kind: kindFromLabel(label) ?? "verse", label };
  });

  const sections: Section[] = raw.map((s) => ({
    kind: s.kind,
    label: s.label,
    blocks: (s.lines.length > 0 ? s.lines : [""]).map((line) => {
      const heading = /^(#{3,6})\s+(.*)$/.exec(line);
      if (heading) {
        return {
          headingLevel: Math.min(3, heading[1].length - 2),
          runs: parseInlineMarkdown(heading[2], false, false),
        };
      }
      const singleHash = /^#\s+(.*)$/.exec(line);
      if (singleHash) {
        // A later "# ..." line (not the title): heading level 1.
        return {
          headingLevel: 1,
          runs: parseInlineMarkdown(singleHash[1], false, false),
        };
      }
      return {
        headingLevel: null,
        runs: line === "" ? [] : parseInlineMarkdown(line, false, false),
      };
    }),
  }));
  return importedFromSections(title, sections);
}

// ---------------------------------------------------------------------------
// JSON backup import (strict: a backup is machine-written, so any shape
// problem means the file is not a usable backup — reject it whole rather
// than importing a subset silently).
// ---------------------------------------------------------------------------

function parseJsonImport(text: string): ImportedDocument[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(
      "That file is not valid JSON, so it can't be imported as a VersoPad backup.",
    );
  }
  if (!isRecord(parsed) || parsed.app !== "VersoPad") {
    throw new Error(
      "That JSON file is not a VersoPad backup (missing \"app\": \"VersoPad\").",
    );
  }
  if (parsed.schemaVersion !== 1) {
    throw new Error(
      `Unsupported VersoPad backup version: ${JSON.stringify(parsed.schemaVersion)}. This version of VersoPad reads schemaVersion 1 backups.`,
    );
  }
  if (!Array.isArray(parsed.documents)) {
    throw new Error("That VersoPad backup has no \"documents\" list.");
  }
  if (parsed.documents.length === 0) {
    throw new Error("That VersoPad backup contains no documents.");
  }
  return parsed.documents.map((entry, index) => {
    const where = `Document ${index + 1} in that backup`;
    if (!isRecord(entry)) {
      throw new Error(`${where} is malformed (not an object).`);
    }
    if (typeof entry.title !== "string") {
      throw new Error(`${where} is malformed (missing title).`);
    }
    if (typeof entry.bodyJson !== "string") {
      throw new Error(`${where} ("${entry.title}") is malformed (missing body).`);
    }
    if (entry.bodyText !== undefined && typeof entry.bodyText !== "string") {
      throw new Error(`${where} ("${entry.title}") is malformed (bad bodyText).`);
    }
    let body: unknown;
    try {
      body = JSON.parse(entry.bodyJson);
    } catch {
      throw new Error(
        `${where} ("${entry.title}") is malformed (its body is not valid JSON).`,
      );
    }
    if (!isRecord(body) || body.type !== "doc" || !Array.isArray(body.content)) {
      throw new Error(
        `${where} ("${entry.title}") is malformed (its body is not a VersoPad document).`,
      );
    }
    if (bodyExceedsMaxDepth(body)) {
      throw new Error(
        `${where} ("${entry.title}") is malformed (its body is nested too deeply to be a VersoPad document). Nothing was imported.`,
      );
    }
    // bodyJson is preserved exactly (section ids included — they are
    // scoped to the document); the document itself gets a fresh id and
    // bodyText is re-derived so it always matches the body.
    const asDocument: VersoDocument = {
      schemaVersion: 1,
      id: typeof entry.id === "string" ? entry.id : "",
      title: entry.title,
      bodyJson: entry.bodyJson,
      bodyText: typeof entry.bodyText === "string" ? entry.bodyText : "",
      createdAt: typeof entry.createdAt === "number" ? entry.createdAt : 0,
      updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : 0,
      docType: isDocumentType(entry.docType) ? entry.docType : "song",
      metadata: isRecord(entry.metadata) ? entry.metadata : {},
    };
    return {
      id: newId(),
      title: cleanTitle(entry.title),
      bodyJson: entry.bodyJson,
      bodyText: bodyTextFromSections(sectionsFromDocument(asDocument)),
    };
  });
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function detectKind(name: string, text: string): ImportKind {
  const ext = (/\.([^.\\/]+)$/.exec(name)?.[1] ?? "").toLowerCase();
  if (ext === "json") return "json";
  if (ext === "md" || ext === "markdown") return "markdown";
  if (ext === "txt" || ext === "text") return "txt";
  const trimmed = text.trimStart();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return "json";
  if (/^#\s/m.test(text) || /^##\s+\[/m.test(text)) return "markdown";
  return "txt";
}

/**
 * Parse an imported file into new documents. Throws an Error with a
 * user-readable message on malformed input. Never overwrites: every
 * returned document has a fresh id and is meant to be created new.
 */
export function parseImport(name: string, text: string): ImportResult {
  const clean = assertImportableText(name, text);
  if (clean.trim() === "") {
    throw new Error("That file is empty, so there is nothing to import.");
  }
  const kind = detectKind(name, clean);
  if (kind === "json") {
    return { kind, documents: parseJsonImport(clean) };
  }
  const document = kind === "markdown"
    ? parseMarkdownImport(name, clean)
    : parseTxtImport(name, clean);
  return { kind, documents: [document] };
}

/* ------------------------------------------------------------------ */
/* Atomic creation of imported documents                               */
/* ------------------------------------------------------------------ */

export interface ImportCreateOps<T> {
  /** Create a new document row for the entry; resolves to its id. */
  create: (entry: T) => Promise<string>;
  /** Save the entry's fields into the created row. */
  save: (id: string, entry: T) => Promise<void>;
  /** Delete a created row (rollback). */
  remove: (id: string) => Promise<unknown>;
}

/**
 * Create every imported entry as a brand-new document, all-or-nothing:
 * if any create/save fails, every row created by this import —
 * including a half-saved placeholder — is deleted again, so a failed
 * import never leaves partial copies behind and never touches an
 * existing document. Returns the created ids in entry order.
 */
export async function createImportedDocuments<T>(
  entries: readonly T[],
  ops: ImportCreateOps<T>,
): Promise<string[]> {
  const createdIds: string[] = [];
  try {
    for (const entry of entries) {
      const id = await ops.create(entry);
      createdIds.push(id);
      await ops.save(id, entry);
    }
    return createdIds;
  } catch (error) {
    let rollbackFailures = 0;
    for (const id of [...createdIds].reverse()) {
      try {
        await ops.remove(id);
      } catch {
        rollbackFailures += 1;
      }
    }
    if (rollbackFailures > 0) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `${message} (${rollbackFailures} partially imported ` +
        `${rollbackFailures === 1 ? "document" : "documents"} could not ` +
        "be removed automatically; check the library.)",
        { cause: error },
      );
    }
    throw error;
  }
}
