// VersoPad import formats, depth lane (wave 6) — original code, no deps.
//
// src/export/index.ts parseImport is the exact round-trip path for files
// VersoPad itself exported (TXT/MD markers, JSON backup). This module is
// the foreign-file path: Markdown, plain text, and Fountain written by
// other tools (Obsidian/Hugo-style front matter, Gutenberg-style wrapped
// prose, Genius-style lyric sheets, screenplays) mapped onto the shared
// document model — doc > section+ > paragraph/heading blocks, strong/em
// marks only, because that is all the editor schema can hold.
//
// Mapping rules that keep the writer's words intact:
// - Nothing textual is silently dropped. Constructs the model cannot
//   represent (links, images, tables, code fences, HTML, footnotes,
//   wikilinks, strikethrough, …) are flattened to readable text and
//   counted in the aggregated loss report (`warnings`), so a caller can
//   show "3 links flattened to their text" before committing. The only
//   content removed outright is markup itself, HTML comments, and
//   <script>/<style> bodies (also reported).
// - VersoPad's own exported TXT/MD is detected (section markers) and
//   imported line-per-paragraph, so lyric line breaks survive exactly;
//   foreign Markdown paragraphs reflow per Markdown semantics (a hard
//   break — two trailing spaces or a trailing backslash — still breaks),
//   and foreign TXT reflows only paragraphs that look hard-wrapped.
// - Import never overwrites: results are brand-new documents with fresh
//   section ids for the caller to create, mirroring parseImport.
// - The shared import gate (assertImportableText: BOM, size cap, binary
//   rejection) runs first on every path; empty files throw a
//   user-readable Error instead of creating a blank document.
//
// Fountain goes through the screenplay engine (parseFountain +
// toVersoPadDocument), so scenes/acts become sections and the canonical
// Fountain lines stay in the body, exactly as a natively written
// screenplay is stored; title-page entries ride along in metadata.

import type { DocumentMetadata, DocumentType, SectionKind } from "../contract";
import type { BlockJson, DocJson, InlineJson } from "../editor/sections";
import { extractInlineNotes, parseFountain } from "../screenplay/fountain";
import type { ScreenplayElementType } from "../screenplay/fountain";
import { toVersoPadDocument } from "../screenplay/verso";
import { assertImportableText } from "./index";

export type ImporterFormat = "markdown" | "txt" | "fountain";

export type ImportWarningCode =
  | "frontmatter-unknown-field"
  | "frontmatter-unclosed"
  | "link-flattened"
  | "image-alt-text"
  | "wikilink-flattened"
  | "footnote-collected"
  | "table-flattened"
  | "code-block-plain"
  | "html-flattened"
  | "html-dropped"
  | "strikethrough-plain"
  | "highlight-plain"
  | "heading-depth-clamped"
  | "list-flattened"
  | "blockquote-flattened"
  | "hard-wrap-joined"
  | "scene-break"
  | "title-from-filename"
  | "fountain-note-kept"
  | "fountain-boneyard-kept"
  | "fountain-dual-dialogue"
  | "fountain-no-body";

/** One aggregated loss-report entry: a construct flattened or dropped,
 *  how many times, and where it first occurred (1-based source line). */
export interface ImportWarning {
  code: ImportWarningCode;
  message: string;
  count: number;
  firstLine: number | null;
}

export interface ImportedSectionInfo {
  id: string;
  kind: SectionKind;
  label: string;
  blockCount: number;
}

export interface ImportStats {
  sourceChars: number;
  sourceLines: number;
  sections: number;
  blocks: number;
  words: number;
}

export type ImportedMetadata = DocumentMetadata & {
  screenplay?: { titlePage: { key: string; value: string }[] };
};

/** A parsed foreign file, ready for the caller to create as a new doc. */
export interface ImportedDocModel {
  format: ImporterFormat;
  title: string;
  titleSource: "frontmatter" | "heading" | "title-page" | "filename" | "fallback";
  docType: DocumentType;
  /** Normalized v2 body (doc > section+ > block+), editor-ready. */
  bodyJson: string;
  /** Contract derivation: block lines, blank line between sections. */
  bodyText: string;
  metadata: ImportedMetadata;
  /** Front-matter / title-page fields as parsed (known and unknown),
   *  for callers that want to surface or store more than metadata maps. */
  frontMatter: Record<string, string | string[]>;
  sections: ImportedSectionInfo[];
  /** Aggregated loss report; empty when nothing was flattened. */
  warnings: ImportWarning[];
  stats: ImportStats;
  /** Fountain only: element counts by type. */
  fountainElements?: Partial<Record<ScreenplayElementType, number>>;
}

export interface ImporterOptions {
  /** Source filename: title fallback + format detection. */
  filename?: string;
  /** Force a format instead of detecting (importDocument only). */
  format?: ImporterFormat;
  /** Document type hint; beats inference and front matter. */
  docType?: DocumentType;
  /** Section kind for material with no heading of its own. */
  defaultSectionKind?: SectionKind;
  /** Keep every source line as its own paragraph (lyrics/poetry).
   *  Default: auto — on for VersoPad-exported files and song sheets,
   *  reflow for foreign prose. */
  preserveLineBreaks?: boolean;
  /** TXT only: turn *** scene breaks into new scene sections. */
  sceneBreaksAsSections?: boolean;
  /** Markdown links: "text" (default) or "text-url" to keep the URL
   *  visible after the link text. Either way the loss is reported. */
  linkStyle?: "text" | "text-url";
  /** Section id source (tests inject a deterministic factory). */
  idFactory?: () => string;
}

const MAX_TITLE_CHARS = 500; // contract
const MAX_LABEL_CHARS = 200; // editor sections
const MAX_FRONTMATTER_LINES = 200;

const WARNING_MESSAGES: Record<ImportWarningCode, string> = {
  "frontmatter-unknown-field":
    "Front-matter fields VersoPad does not map were kept in the import report only.",
  "frontmatter-unclosed":
    "Front matter was never closed, so it was imported as ordinary text.",
  "link-flattened": "Links were flattened to their link text.",
  "image-alt-text": "Images were replaced with their alt text.",
  "wikilink-flattened": "Wikilinks were flattened to their display text.",
  "footnote-collected": "Footnotes were collected into a Notes section.",
  "table-flattened": "Tables were flattened to pipe-separated lines.",
  "code-block-plain": "Code blocks were imported as plain lines (monospace lost).",
  "html-flattened": "HTML tags were stripped, keeping the text.",
  "html-dropped": "HTML comments and script/style content were dropped.",
  "strikethrough-plain": "Strikethrough was imported as plain text.",
  "highlight-plain": "Highlight markup was imported as plain text.",
  "heading-depth-clamped": "Deep headings were clamped to the editor's heading levels.",
  "list-flattened": "Lists were flattened to bulleted/numbered lines.",
  "blockquote-flattened": "Blockquotes were flattened to quoted lines.",
  "hard-wrap-joined": "Hard-wrapped lines were joined into paragraphs.",
  "scene-break": "Scene breaks were kept as * * * lines.",
  "title-from-filename": "No title was found in the file; the filename was used.",
  "fountain-note-kept": "Fountain [[notes]] were kept in the script body.",
  "fountain-boneyard-kept": "Fountain boneyard was kept in the script body.",
  "fountain-dual-dialogue": "Dual dialogue was kept; columns print side by side.",
  "fountain-no-body": "The screenplay has a title page but no script body yet.",
};

class WarningCollector {
  private entries = new Map<ImportWarningCode, ImportWarning>();

  add(code: ImportWarningCode, line: number | null = null, by = 1): void {
    const existing = this.entries.get(code);
    if (existing) {
      existing.count += by;
      if (existing.firstLine === null) existing.firstLine = line;
    } else {
      this.entries.set(code, {
        code,
        message: WARNING_MESSAGES[code],
        count: by,
        firstLine: line,
      });
    }
  }

  list(): ImportWarning[] {
    return [...this.entries.values()];
  }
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

/** Slice by code points so a surrogate pair is never split in half. */
function sliceCodePoints(text: string, max: number): string {
  if (text.length <= max) return text;
  return Array.from(text).slice(0, max).join("");
}

function cleanTitle(raw: string): string {
  return sliceCodePoints(raw.replace(/\s+/g, " ").trim(), MAX_TITLE_CHARS).trim();
}

function cleanLabel(raw: string): string {
  return sliceCodePoints(raw.replace(/\s+/g, " ").trim(), MAX_LABEL_CHARS).trim();
}

function titleFromFilename(name: string | undefined): string {
  if (!name) return "";
  const base = name.split(/[\\/]/).pop() ?? "";
  return cleanTitle(base.replace(/\.[^.]*$/, "").replace(/[-_]+/g, " "));
}

const KIND_DISPLAY: Record<SectionKind, string> = {
  verse: "Verse", hook: "Hook", chorus: "Chorus", bridge: "Bridge",
  intro: "Intro", outro: "Outro", adlibs: "Adlibs", notes: "Notes",
  chapter: "Chapter", scene: "Scene", stanza: "Stanza", act: "Act",
  part: "Part",
};

function defaultLabel(kind: SectionKind): string {
  // Same convention as parseImport, so "[Hook]" restores label "Hook".
  return kind === "verse" ? "Verse 1" : KIND_DISPLAY[kind];
}

const SECTION_KINDS: readonly SectionKind[] = [
  "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs",
  "notes", "chapter", "scene", "stanza", "act", "part",
];

function kindFromWord(word: string): SectionKind | null {
  const normalized = word.toLowerCase().replace(/[\s_-]+/g, "");
  if (normalized === "prechorus") return "chorus";
  if (normalized === "refrain") return "chorus";
  if (normalized === "interlude") return "bridge";
  if (normalized === "prologue" || normalized === "epilogue") return "chapter";
  if (normalized === "preface" || normalized === "appendix") return "notes";
  return (SECTION_KINDS as readonly string[]).includes(normalized)
    ? (normalized as SectionKind)
    : null;
}

/** Kind named at the start of a label ("Chapter 3 — Arrival" -> chapter).
 *  The kind word must be a whole word, so "Verses" is not a verse. */
function kindFromLabel(label: string): SectionKind | null {
  const match = /^([A-Za-z]+(?:[\s-][A-Za-z]+)?)(?=$|[\s\d:.\-–—])/u.exec(
    label.trim(),
  );
  if (!match) return null;
  return kindFromWord(match[1]) ?? kindFromWord(match[1].split(/[\s-]/)[0]);
}

interface Marker {
  kind: SectionKind;
  label: string;
}

/** "[Verse] Verse 1" / "[Verse 1]" / "[Hook]" — VersoPad's own marker
 *  forms. "[laughter]" is not a marker and stays a lyric line. */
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

const SONG_KINDS: ReadonlySet<SectionKind> = new Set([
  "verse", "hook", "chorus", "bridge", "intro", "outro", "adlibs",
]);

// ---------------------------------------------------------------------------
// Document builder: sections of blocks, lead-in resolved at finalize time
// (material before the first heading is a verse in a song sheet, front
// matter in a novel — only the headings that follow can say which).
// ---------------------------------------------------------------------------

interface SectionAcc {
  kind: SectionKind | null; // null = unresolved lead-in
  label: string | null;
  blocks: BlockJson[];
}

class DocBuilder {
  sections: SectionAcc[] = [];
  private current: SectionAcc | null = null;

  private ensure(): SectionAcc {
    if (this.current === null) {
      this.current = { kind: null, label: null, blocks: [] };
      this.sections.push(this.current);
    }
    return this.current;
  }

  openSection(kind: SectionKind, label: string): void {
    // One trailing empty block before a heading is the structural
    // separator our own serializers emit, not a lyric blank.
    const prev = this.current;
    if (prev && prev.blocks.length > 0) {
      const last = prev.blocks[prev.blocks.length - 1];
      if (last.type === "paragraph" && !last.content) prev.blocks.pop();
    }
    // A lead-in that collected nothing (file starts with a heading)
    // must not become a phantom section.
    if (prev && prev.kind === null && prev.blocks.length === 0) {
      this.sections.pop();
    }
    this.current = { kind, label: cleanLabel(label) || defaultLabel(kind), blocks: [] };
    this.sections.push(this.current);
  }

  addBlock(block: BlockJson): void {
    this.ensure().blocks.push(block);
  }

  addParagraph(runs: InlineJson[]): void {
    const clean = mergeRuns(runs);
    this.addBlock(
      clean.length > 0
        ? { type: "paragraph", content: clean }
        : { type: "paragraph" },
    );
  }

  addHeading(level: 1 | 2 | 3, runs: InlineJson[]): void {
    const clean = mergeRuns(runs);
    this.addBlock(
      clean.length > 0
        ? { type: "heading", attrs: { level }, content: clean }
        : { type: "heading", attrs: { level } },
    );
  }

  get hasContent(): boolean {
    return this.sections.some((s) => s.blocks.length > 0);
  }

  /** Resolve lead-in kind/label, drop trailing blank blocks, guarantee
   *  doc > section+ > block+ and unique section ids. */
  finalize(
    fallbackKind: SectionKind,
    idFactory: () => string,
  ): { doc: DocJson; infos: ImportedSectionInfo[] } {
    const laterKinds = this.sections
      .map((s) => s.kind)
      .filter((k): k is SectionKind => k !== null);
    const leadKind: SectionKind = laterKinds.some((k) => SONG_KINDS.has(k))
      ? "verse"
      : laterKinds.some((k) => k === "chapter" || k === "part" || k === "act")
        ? "notes"
        : fallbackKind;
    const leadLabel =
      leadKind === "notes" && laterKinds.length > 0
        ? "Front matter"
        : defaultLabel(leadKind);

    const usedIds = new Set<string>();
    const infos: ImportedSectionInfo[] = [];
    const content = this.sections
      .filter((s) => s.blocks.length > 0 || s.kind !== null)
      .map((section) => {
        const kind = section.kind ?? leadKind;
        const label =
          section.label ?? (section.kind === null ? leadLabel : defaultLabel(kind));
        const blocks = [...section.blocks];
        while (
          blocks.length > 1 &&
          blocks[blocks.length - 1].type === "paragraph" &&
          !blocks[blocks.length - 1].content
        ) {
          blocks.pop();
        }
        if (blocks.length === 0) blocks.push({ type: "paragraph" });
        let id = idFactory();
        if (!id || usedIds.has(id)) {
          let suffix = 2;
          const base = id || "section";
          id = `${base}-${suffix}`;
          while (usedIds.has(id)) id = `${base}-${++suffix}`;
        }
        usedIds.add(id);
        infos.push({ id, kind, label: cleanLabel(label) || defaultLabel(kind), blockCount: blocks.length });
        return {
          type: "section" as const,
          attrs: { id, kind, label: infos[infos.length - 1].label },
          content: blocks,
        };
      });
    if (content.length === 0) {
      const id = idFactory() || "section-1";
      infos.push({ id, kind: fallbackKind, label: defaultLabel(fallbackKind), blockCount: 1 });
      content.push({
        type: "section",
        attrs: { id, kind: fallbackKind, label: defaultLabel(fallbackKind) },
        content: [{ type: "paragraph" }],
      });
    }
    return { doc: { type: "doc", content }, infos };
  }
}

function mergeRuns(runs: InlineJson[]): InlineJson[] {
  const merged: InlineJson[] = [];
  for (const run of runs) {
    if (run.type === "text" && (!run.text || run.text === "")) continue;
    const last = merged[merged.length - 1];
    const sameMarks =
      last?.type === "text" &&
      run.type === "text" &&
      JSON.stringify(last.marks ?? null) === JSON.stringify(run.marks ?? null);
    if (sameMarks && last.type === "text" && run.type === "text") {
      last.text = (last.text ?? "") + (run.text ?? "");
    } else {
      merged.push(
        run.type === "text"
          ? { ...run, ...(run.marks ? { marks: [...run.marks] } : {}) }
          : { type: "hard_break" },
      );
    }
  }
  // A hard break at a block edge is layout noise, not a line.
  while (merged[0]?.type === "hard_break") merged.shift();
  while (merged[merged.length - 1]?.type === "hard_break") merged.pop();
  return merged;
}

function textRun(text: string, strong = false, em = false): InlineJson {
  const marks = [
    ...(strong ? [{ type: "strong" as const }] : []),
    ...(em ? [{ type: "em" as const }] : []),
  ];
  return marks.length > 0 ? { type: "text", text, marks } : { type: "text", text };
}

function plainRunsText(runs: InlineJson[]): string {
  return runs
    .map((r) => (r.type === "hard_break" ? "\n" : (r.text ?? "")))
    .join("");
}

function bodyTextFromDoc(doc: DocJson): string {
  return doc.content
    .map((section) =>
      section.content
        .map((block) => plainRunsText(block.content ?? []))
        .join("\n"),
    )
    .join("\n\n");
}

function inferDocType(
  sections: ImportedSectionInfo[],
  fallback: DocumentType,
): DocumentType {
  const kinds = new Set(sections.map((s) => s.kind));
  if ([...kinds].some((k) => SONG_KINDS.has(k))) return "song";
  if (kinds.has("chapter") || kinds.has("act")) return "novel";
  if (kinds.has("stanza")) return "poem";
  if (kinds.has("scene")) return "screenplay";
  return fallback;
}

function finishModel(args: {
  format: ImporterFormat;
  title: string;
  titleSource: ImportedDocModel["titleSource"];
  docType: DocumentType;
  builder: DocBuilder;
  fallbackKind: SectionKind;
  metadata: ImportedMetadata;
  frontMatter: Record<string, string | string[]>;
  warnings: WarningCollector;
  sourceText: string;
  idFactory: () => string;
}): ImportedDocModel {
  const { doc, infos } = args.builder.finalize(args.fallbackKind, args.idFactory);
  const bodyText = bodyTextFromDoc(doc);
  const blocks = infos.reduce((sum, s) => sum + s.blockCount, 0);
  return {
    format: args.format,
    title: args.title || "Untitled",
    titleSource: args.title ? args.titleSource : "fallback",
    docType: args.docType,
    bodyJson: JSON.stringify(doc),
    bodyText,
    metadata: args.metadata,
    frontMatter: args.frontMatter,
    sections: infos,
    warnings: args.warnings.list(),
    stats: {
      sourceChars: args.sourceText.length,
      sourceLines: args.sourceText === "" ? 0 : args.sourceText.split("\n").length,
      sections: infos.length,
      blocks,
      words: bodyText.trim() === "" ? 0 : bodyText.trim().split(/\s+/).length,
    },
  };
}

function gate(name: string, text: string): string {
  const clean = assertImportableText(name, text);
  if (clean.trim() === "") {
    throw new Error("That file is empty, so there is nothing to import.");
  }
  return clean.replace(/\r\n?/g, "\n");
}

// ---------------------------------------------------------------------------
// Inline Markdown: strong/em are real marks; everything else flattens to
// readable text with a loss-report entry. Unclosed markers stay literal.
// ---------------------------------------------------------------------------

interface InlineContext {
  warnings: WarningCollector;
  line: number;
  linkStyle: "text" | "text-url";
  /** Reference-link definitions, normalized label -> url. */
  refs: Map<string, string>;
  /** Footnote ids in order of first reference. */
  footnoteOrder: string[];
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  mdash: "—", ndash: "–", hellip: "…", lsquo: "‘", rsquo: "’",
  ldquo: "“", rdquo: "”", copy: "©", reg: "®", trade: "™",
  deg: "°", middot: "·", bull: "•", laquo: "«", raquo: "»",
  eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", ntilde: "ñ",
  ouml: "ö", uuml: "ü", auml: "ä", szlig: "ß",
};

function decodeEntity(body: string): string | null {
  if (body.startsWith("#x") || body.startsWith("#X")) {
    const code = Number.parseInt(body.slice(2), 16);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : null;
  }
  if (body.startsWith("#")) {
    const code = Number.parseInt(body.slice(1), 10);
    return Number.isFinite(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : null;
  }
  return NAMED_ENTITIES[body.toLowerCase()] ?? null;
}

const ESCAPABLE = new Set([..."\\`*_[]()#+-.!|~<>{}"]);

function normalizeRefLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Index of the ']' closing the '[' at `open`, honoring nesting/escapes. */
function findClosingBracket(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") { i += 1; continue; }
    if (ch === "[") depth += 1;
    else if (ch === "]") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Parse "(url \"title\")" starting at '('; returns url + end index. */
function parseLinkDestination(
  text: string,
  open: number,
): { url: string; end: number } | null {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\\") { i += 1; continue; }
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        const inner = text.slice(open + 1, i).trim();
        const angled = /^<([^>]*)>/.exec(inner);
        const url = angled
          ? angled[1]
          : (inner.split(/\s+/)[0] ?? "").replace(/\\([()])/g, "$1");
        return { url, end: i + 1 };
      }
    }
  }
  return null;
}

function findEmphasisClose(text: string, from: number, delim: string): number {
  let i = from;
  while (i < text.length) {
    if (text[i] === "\\" && i + 1 < text.length && ESCAPABLE.has(text[i + 1])) {
      i += 2;
      continue;
    }
    if (text.startsWith(delim, i)) {
      // A single "*" must not close on half of a nested "**" pair:
      // "*a **b** c*" closes at the end, not inside.
      if (delim === "*" && text.startsWith("**", i)) {
        const strongClose = findEmphasisClose(text, i + 2, "**");
        if (strongClose !== -1) { i = strongClose + 2; continue; }
      }
      if (delim.startsWith("_")) {
        const after = text[i + delim.length] ?? "";
        if (/[A-Za-z0-9]/.test(after)) { i += delim.length; continue; }
      }
      return i;
    }
    i += 1;
  }
  return -1;
}

const MAX_INLINE_DEPTH = 8;

function parseInline(
  text: string,
  ctx: InlineContext,
  strong: boolean,
  em: boolean,
  depth: number,
): InlineJson[] {
  const runs: InlineJson[] = [];
  let literal = "";
  const flush = () => {
    if (literal !== "") {
      runs.push(textRun(literal, strong, em));
      literal = "";
    }
  };
  const pushParsed = (inner: string, s: boolean, e: boolean) => {
    flush();
    runs.push(...parseInline(inner, ctx, s, e, depth + 1));
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];

    if (ch === "\\" && i + 1 < text.length && ESCAPABLE.has(text[i + 1])) {
      literal += text[i + 1];
      i += 2;
      continue;
    }

    // Code span: a run of backticks closed by an equal run.
    if (ch === "`") {
      let runEnd = i;
      while (runEnd < text.length && text[runEnd] === "`") runEnd += 1;
      const ticks = text.slice(i, runEnd);
      const close = text.indexOf(ticks, runEnd);
      if (close !== -1) {
        let code = text.slice(runEnd, close).replace(/\n/g, " ");
        if (code.length > 1 && code.startsWith(" ") && code.endsWith(" ") &&
            code.trim() !== "") {
          code = code.slice(1, -1);
        }
        literal += code;
        i = close + ticks.length;
        continue;
      }
      literal += ticks;
      i = runEnd;
      continue;
    }

    // Embed / image / wikilink / footnote / link, all bracket-led.
    const isEmbed = ch === "!" && text.startsWith("![[", i);
    const isImage = ch === "!" && text[i + 1] === "[" && !isEmbed;
    if (isEmbed || text.startsWith("[[", i)) {
      const open = isEmbed ? i + 1 : i;
      const close = text.indexOf("]]", open + 2);
      if (close !== -1) {
        const inner = text.slice(open + 2, close);
        const [target, alias] = inner.split("|").map((p) => p.trim());
        if (isEmbed) {
          ctx.warnings.add("image-alt-text", ctx.line);
          literal += `[Image: ${alias || target}]`;
        } else {
          ctx.warnings.add("wikilink-flattened", ctx.line);
          pushParsed(alias || target, strong, em);
        }
        i = close + 2;
        continue;
      }
    }
    if (isImage || ch === "[") {
      const open = isImage ? i + 1 : i;
      const close = findClosingBracket(text, open);
      if (close !== -1) {
        const label = text.slice(open + 1, close);
        // Footnote reference [^id].
        if (!isImage && label.startsWith("^") && label.length > 1) {
          const id = label.slice(1).trim();
          if (!ctx.footnoteOrder.includes(id)) ctx.footnoteOrder.push(id);
          literal += `[${ctx.footnoteOrder.indexOf(id) + 1}]`;
          i = close + 1;
          continue;
        }
        let url: string | null = null;
        let end = close + 1;
        if (text[end] === "(") {
          const dest = parseLinkDestination(text, end);
          if (dest) { url = dest.url; end = dest.end; }
        } else if (text[end] === "[") {
          const refClose = findClosingBracket(text, end);
          if (refClose !== -1) {
            const refLabel = text.slice(end + 1, refClose) || label;
            url = ctx.refs.get(normalizeRefLabel(refLabel)) ?? null;
            if (url !== null) end = refClose + 1;
          }
        } else if (!isImage) {
          url = ctx.refs.get(normalizeRefLabel(label)) ?? null;
        }
        if (url !== null) {
          if (isImage) {
            ctx.warnings.add("image-alt-text", ctx.line);
            literal += label.trim() === "" ? "[Image]" : `[Image: ${label.trim()}]`;
          } else {
            ctx.warnings.add("link-flattened", ctx.line);
            pushParsed(label, strong, em);
            if (ctx.linkStyle === "text-url" && url !== "" &&
                !label.includes(url)) {
              literal += ` (${url})`;
            }
          }
          i = end;
          continue;
        }
        // Not a link: the brackets are the writer's text (e.g. "[Hook]"
        // mid-line, stage directions). Keep them literal.
      }
    }

    // Autolink <https://…> / <mail@…>, HTML tag, or a literal "<".
    if (ch === "<") {
      const rest = text.slice(i);
      const autolink = /^<([A-Za-z][A-Za-z0-9+.-]{1,31}:[^<>\s]+|[^<>\s]+@[^<>\s]+)>/
        .exec(rest);
      if (autolink) {
        ctx.warnings.add("link-flattened", ctx.line);
        literal += autolink[1];
        i += autolink[0].length;
        continue;
      }
      if (rest.startsWith("<!--")) {
        const end = rest.indexOf("-->");
        ctx.warnings.add("html-dropped", ctx.line);
        i += end === -1 ? rest.length : end + 3;
        continue;
      }
      const tag = /^<\/?[A-Za-z][^>]*>/.exec(rest);
      if (tag) {
        ctx.warnings.add("html-flattened", ctx.line);
        if (/^<br\s*\/?>$/i.test(tag[0])) {
          flush();
          runs.push({ type: "hard_break" });
        }
        i += tag[0].length;
        continue;
      }
    }

    if (ch === "&") {
      const entity = /^&(#x[0-9A-Fa-f]+|#\d+|[A-Za-z][A-Za-z0-9]{1,31});/
        .exec(text.slice(i));
      if (entity) {
        const decoded = decodeEntity(entity[1]);
        if (decoded !== null) {
          literal += decoded;
          i += entity[0].length;
          continue;
        }
      }
    }

    // Strikethrough / highlight: no editor mark, keep the words.
    if (depth < MAX_INLINE_DEPTH &&
        (text.startsWith("~~", i) || text.startsWith("==", i))) {
      const delim = text.slice(i, i + 2);
      const close = text.indexOf(delim, i + 2);
      if (close > i + 2) {
        ctx.warnings.add(
          delim === "~~" ? "strikethrough-plain" : "highlight-plain",
          ctx.line,
        );
        pushParsed(text.slice(i + 2, close), strong, em);
        i = close + 2;
        continue;
      }
    }

    // Emphasis, longest delimiter first.
    if (depth < MAX_INLINE_DEPTH && (ch === "*" || ch === "_")) {
      const delimiters: { delim: string; strong: boolean; em: boolean }[] = [
        { delim: "***", strong: true, em: true },
        { delim: "___", strong: true, em: true },
        { delim: "**", strong: true, em: false },
        { delim: "__", strong: true, em: false },
        { delim: "*", strong: false, em: true },
        { delim: "_", strong: false, em: true },
      ];
      let consumed = false;
      for (const d of delimiters) {
        if (!text.startsWith(d.delim, i)) continue;
        if (d.delim.startsWith("_")) {
          const before = i === 0 ? "" : text[i - 1];
          if (/[A-Za-z0-9]/.test(before)) continue; // snake_case stays literal
        }
        const close = findEmphasisClose(text, i + d.delim.length, d.delim);
        if (close === -1) continue;
        const inner = text.slice(i + d.delim.length, close);
        if (inner === "" || inner.trim() === "") continue;
        // "* spaced *" is not emphasis in Markdown.
        if (d.delim.length === 1 && inner.trim() !== inner) continue;
        pushParsed(inner, strong || d.strong, em || d.em);
        i = close + d.delim.length;
        consumed = true;
        break;
      }
      if (consumed) continue;
    }

    // Literal run up to the next character that could start a construct.
    let end = i + 1;
    while (end < text.length && !"\\`![<&~=*_".includes(text[end])) end += 1;
    literal += text.slice(i, end);
    i = end;
  }
  flush();
  return mergeRuns(runs);
}

function inlineRuns(
  text: string,
  ctx: InlineContext,
): InlineJson[] {
  return parseInline(text, ctx, false, false, 0);
}

/** Plain text of an inline fragment (labels, titles): marks stripped. */
function inlinePlain(text: string, ctx: InlineContext): string {
  return plainRunsText(inlineRuns(text, ctx)).replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Front matter subset (YAML --- / TOML +++): scalar fields, inline and
// block lists. Enough for Obsidian/Hugo/Jekyll headers; anything richer
// is preserved as a string in the report rather than misparsed.
// ---------------------------------------------------------------------------

interface FrontMatterResult {
  fields: Record<string, string | string[]>;
  /** Lines consumed including both fences; 0 = no front matter. */
  consumed: number;
}

function unquote(value: string): string {
  const v = value.trim();
  if (v.length >= 2 &&
      ((v.startsWith('"') && v.endsWith('"')) ||
       (v.startsWith("'") && v.endsWith("'")))) {
    return v.slice(1, -1).replace(/\\(["'\\])/g, "$1");
  }
  return v;
}

function parseFrontMatterValue(raw: string): string | string[] {
  const v = raw.trim();
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (inner === "") return [];
    return inner.split(",").map((item) => unquote(item)).filter((s) => s !== "");
  }
  return unquote(v);
}

function parseFrontMatter(
  lines: string[],
  warnings: WarningCollector,
): FrontMatterResult {
  const fence = lines[0]?.trim();
  if (fence !== "---" && fence !== "+++") return { fields: {}, consumed: 0 };
  const isToml = fence === "+++";
  let close = -1;
  for (let i = 1; i < Math.min(lines.length, MAX_FRONTMATTER_LINES + 1); i++) {
    const t = lines[i].trim();
    if (t === fence || (!isToml && t === "...")) { close = i; break; }
  }
  if (close === -1) {
    // A lone --- at the top is a thematic break / setext underline in
    // ordinary Markdown, not necessarily broken front matter. Only call
    // it unclosed when the lines under it look like key: value fields.
    const looksLikeFields = lines
      .slice(1, 6)
      .some((l) => /^[A-Za-z][\w-]*\s*[:=]/.test(l));
    if (looksLikeFields) warnings.add("frontmatter-unclosed", 1);
    return { fields: {}, consumed: 0 };
  }
  const fields: Record<string, string | string[]> = {};
  let listKey: string | null = null;
  for (let i = 1; i < close; i++) {
    const line = lines[i];
    if (line.trim() === "" || line.trim().startsWith("#")) continue;
    const listItem = /^\s*-\s+(.*)$/.exec(line);
    if (listItem && listKey !== null && !isToml) {
      const current = fields[listKey];
      const item = unquote(listItem[1]);
      if (Array.isArray(current)) current.push(item);
      else fields[listKey] = current ? [current, item] : [item];
      continue;
    }
    const field = isToml
      ? /^([A-Za-z][\w-]*)\s*=\s*(.*)$/.exec(line)
      : /^([A-Za-z][\w-]*)\s*:\s*(.*)$/.exec(line);
    if (field) {
      const key = field[1].toLowerCase();
      const value = parseFrontMatterValue(field[2]);
      fields[key] = value;
      listKey = value === "" ? key : null;
      if (value === "") fields[key] = [];
      continue;
    }
    // Indented continuation / nested map line: keep it attached to the
    // previous field as text instead of dropping it.
    if (listKey !== null && /^\s+\S/.test(line)) {
      const current = fields[listKey];
      const extra = line.trim();
      if (Array.isArray(current)) current.push(extra);
      else fields[listKey] = current ? `${current} ${extra}` : extra;
    }
  }
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value) && value.length === 0) fields[key] = "";
  }
  return { fields, consumed: close + 1 };
}

const KNOWN_FRONTMATTER_KEYS = new Set([
  "title", "name", "author", "authors", "tags", "tag", "categories",
  "category", "type", "doctype", "doc-type", "kind", "date", "created",
  "updated", "bpm", "key", "musical-key", "folder", "aliases", "alias",
  "description", "summary", "draft", "published",
]);

function frontMatterString(
  fields: Record<string, string | string[]>,
  keys: string[],
): string {
  for (const key of keys) {
    const value = fields[key];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
    if (Array.isArray(value) && value.length > 0) return value.join(", ");
  }
  return "";
}

function metadataFromFrontMatter(
  fields: Record<string, string | string[]>,
  warnings: WarningCollector,
): ImportedMetadata {
  const metadata: ImportedMetadata = {};
  const tagValue = fields.tags ?? fields.tag ?? fields.categories;
  const tags = (Array.isArray(tagValue)
    ? tagValue
    : typeof tagValue === "string"
      ? tagValue.split(",")
      : [])
    .map((t) => t.trim().replace(/^#/, ""))
    .filter((t) => t !== "")
    .slice(0, 32);
  if (tags.length > 0) metadata.tags = tags;
  const bpm = Number(frontMatterString(fields, ["bpm"]));
  if (Number.isFinite(bpm) && bpm >= 20 && bpm <= 400) {
    metadata.bpm = Math.round(bpm);
  }
  const musicalKey = frontMatterString(fields, ["musical-key", "key"]);
  // A bare "key:" in generic front matter is usually not a musical key;
  // only map values that actually look like one.
  if (/^[A-G](#|b)?\s*(major|minor|maj|min|m)?$/i.test(musicalKey)) {
    metadata.key = musicalKey;
  }
  const folder = frontMatterString(fields, ["folder"]);
  if (folder !== "") metadata.folder = folder.slice(0, 200);
  const unknown = Object.keys(fields).filter(
    (k) => !KNOWN_FRONTMATTER_KEYS.has(k),
  );
  if (unknown.length > 0) {
    warnings.add("frontmatter-unknown-field", 1, unknown.length);
  }
  return metadata;
}

function docTypeFromFrontMatter(
  fields: Record<string, string | string[]>,
): DocumentType | null {
  const raw = frontMatterString(fields, ["doctype", "doc-type", "type", "kind"])
    .toLowerCase();
  const map: Record<string, DocumentType> = {
    song: "song", lyrics: "song", lyric: "song",
    novel: "novel", book: "novel", fiction: "novel", chapter: "novel",
    poem: "poem", poetry: "poem", verse: "poem",
    screenplay: "screenplay", script: "screenplay",
    journal: "journal", diary: "journal", entry: "journal",
    general: "general", note: "general", notes: "general", post: "general",
    article: "general", essay: "general",
  };
  return map[raw] ?? null;
}

// ---------------------------------------------------------------------------
// Markdown block parser.
// ---------------------------------------------------------------------------

const ATX_HEADING = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const BLOCKQUOTE = /^ {0,3}(>+)\s?(.*)$/;
const TABLE_SEPARATOR = /^ {0,3}\|?[\s:|-]+\|[\s:|-]*$/;
const HARD_BREAK_PLACEHOLDER = "\uE000";

function splitTableRow(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  const trimmed = line.trim().replace(/^\||\|$/g, "");
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === "\\" && trimmed[i + 1] === "|") {
      cell += "|";
      i += 1;
    } else if (trimmed[i] === "|") {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += trimmed[i];
    }
  }
  cells.push(cell.trim());
  return cells;
}

function isTableStart(lines: string[], i: number): boolean {
  if (!lines[i].includes("|") || i + 1 >= lines.length) return false;
  const separator = lines[i + 1];
  return TABLE_SEPARATOR.test(separator) &&
    separator.includes("-") &&
    splitTableRow(separator).every((c) => /^:?-{1,}:?$/.test(c));
}

/** Join wrapped source lines, parse inline once (so emphasis can span
 *  lines), then turn soft wraps into spaces and hard breaks into nodes. */
function paragraphRuns(
  sourceLines: string[],
  ctx: InlineContext,
): InlineJson[] {
  const joined = sourceLines
    .map((line, index) => {
      const hardBreak = /(?: {2,}|\\)$/.test(line) &&
        index < sourceLines.length - 1;
      const text = line.trim().replace(/(?: {2,}|(?<!\\)\\)$/, "");
      return hardBreak ? text + HARD_BREAK_PLACEHOLDER : text;
    })
    .join("\n");
  const runs = inlineRuns(joined, ctx);
  const out: InlineJson[] = [];
  for (const run of runs) {
    if (run.type !== "text" || !run.text) {
      out.push(run);
      continue;
    }
    const parts = run.text.split(HARD_BREAK_PLACEHOLDER);
    parts.forEach((rawPart, partIndex) => {
      if (partIndex > 0) out.push({ type: "hard_break" });
      const part = rawPart
        .replace(/^\n[ \t]*/, "")
        .replace(/[ \t]*\n[ \t]*$/, "");
      const softened = part.replace(/\s*\n\s*/g, " ");
      if (softened !== "") {
        out.push({
          type: "text",
          text: softened,
          ...(run.marks ? { marks: run.marks } : {}),
        });
      }
    });
  }
  return mergeRuns(out);
}

export function importMarkdown(
  text: string,
  options: ImporterOptions = {},
): ImportedDocModel {
  const name = options.filename ?? "document.md";
  const clean = gate(name, text);
  const warnings = new WarningCollector();
  const idFactory = options.idFactory ?? newId;
  const allLines = clean.split("\n");

  const frontMatter = parseFrontMatter(allLines, warnings);
  const fields = frontMatter.fields;
  const lines = allLines.slice(frontMatter.consumed);
  const lineOffset = frontMatter.consumed;
  const metadata = metadataFromFrontMatter(fields, warnings);
  const fmTitle = cleanTitle(frontMatterString(fields, ["title", "name"]));
  const fmDocType = docTypeFromFrontMatter(fields);
  const knownDocType = options.docType ?? fmDocType;

  // Pre-scan reference-link and footnote definitions (outside fences);
  // they may be used before they are defined.
  const refs = new Map<string, string>();
  const footnoteDefs = new Map<string, string>();
  const consumed = new Set<number>();
  let fenceChar = "";
  for (let i = 0; i < lines.length; i++) {
    const fence = FENCE.exec(lines[i]);
    if (fence) {
      if (fenceChar === "") fenceChar = fence[1][0];
      else if (fence[1][0] === fenceChar) fenceChar = "";
      continue;
    }
    if (fenceChar !== "") continue;
    const footnote = /^ {0,3}\[\^([^\]]+)\]:\s?(.*)$/.exec(lines[i]);
    if (footnote) {
      const body = [footnote[2]];
      consumed.add(i);
      while (i + 1 < lines.length && /^(?: {4}|\t)\S/.test(lines[i + 1])) {
        i += 1;
        consumed.add(i);
        body.push(lines[i].trim());
      }
      footnoteDefs.set(footnote[1].trim(), body.join(" ").trim());
      continue;
    }
    const ref = /^ {0,3}\[([^\]^][^\]]*)\]:\s*(\S+)(?:\s+["'(].*)?$/
      .exec(lines[i]);
    if (ref) {
      refs.set(normalizeRefLabel(ref[1]), ref[2].replace(/^<|>$/g, ""));
      consumed.add(i);
    }
  }

  const ctx: InlineContext = {
    warnings,
    line: 1,
    linkStyle: options.linkStyle ?? "text",
    refs,
    footnoteOrder: [],
  };
  const builder = new DocBuilder();
  // VersoPad's own export marks sections "## [Kind] label" and puts one
  // lyric line per paragraph; detect it so line breaks survive exactly.
  const ownFormat = lines.some((line) => {
    const heading = ATX_HEADING.exec(line);
    return heading?.[1] === "##" && parseMarker(heading[2]) !== null;
  });
  const lineMode = options.preserveLineBreaks ?? ownFormat;
  const defaultKind: SectionKind = options.defaultSectionKind ??
    (knownDocType === "song"
      ? "verse"
      : knownDocType === "novel"
        ? "chapter"
        : knownDocType === "poem"
          ? "stanza"
          : knownDocType === "screenplay"
            ? "scene"
            : "part");

  let title = fmTitle;
  let titleSource: ImportedDocModel["titleSource"] = fmTitle
    ? "frontmatter"
    : "fallback";
  let sawContent = false;

  const handleHeading = (depth: number, rawText: string, lineNo: number) => {
    ctx.line = lineNo;
    const plain = inlinePlain(rawText, ctx);
    if (plain === "") return;
    if (depth === 1 && !sawContent && builder.sections.length === 0) {
      if (title === "") {
        title = cleanTitle(plain);
        titleSource = "heading";
        return;
      }
      if (plain.toLowerCase() === title.toLowerCase()) return; // repeated title
    }
    sawContent = true;
    if (depth === 1) {
      builder.openSection(kindFromLabel(plain) ?? "part", plain);
    } else if (depth === 2) {
      const marker = parseMarker(plain);
      if (marker) builder.openSection(marker.kind, marker.label);
      else builder.openSection(kindFromLabel(plain) ?? defaultKind, plain);
    } else {
      if (depth > 5) warnings.add("heading-depth-clamped", lineNo);
      const level = Math.min(3, depth - 2) as 1 | 2 | 3;
      builder.addHeading(level, inlineRuns(rawText, ctx));
    }
  };

  let i = 0;
  let previousBlank = true;
  while (i < lines.length) {
    const line = lines[i];
    const lineNo = lineOffset + i + 1;
    ctx.line = lineNo;
    if (consumed.has(i)) { i += 1; continue; }
    if (line.trim() === "") {
      if (lineMode && sawContent) builder.addParagraph([]);
      previousBlank = true;
      i += 1;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const marker = fence[1];
      const body: string[] = [];
      i += 1;
      while (i < lines.length) {
        const close = FENCE.exec(lines[i]);
        if (close && close[1][0] === marker[0] &&
            close[1].length >= marker.length) {
          i += 1;
          break;
        }
        body.push(lines[i].replace(/\s+$/, ""));
        i += 1;
      }
      warnings.add("code-block-plain", lineNo);
      sawContent = true;
      if (body.length === 0) builder.addParagraph([]);
      for (const codeLine of body) {
        builder.addParagraph(codeLine === "" ? [] : [textRun(codeLine)]);
      }
      previousBlank = false;
      continue;
    }

    const heading = ATX_HEADING.exec(line);
    if (heading) {
      handleHeading(heading[1].length, heading[2], lineNo);
      previousBlank = false;
      i += 1;
      continue;
    }

    if (THEMATIC_BREAK.test(line)) {
      warnings.add("scene-break", lineNo);
      sawContent = true;
      builder.addParagraph([textRun("* * *")]);
      previousBlank = false;
      i += 1;
      continue;
    }

    if (isTableStart(lines, i)) {
      const rows: string[][] = [splitTableRow(line)];
      i += 2; // header + separator
      while (i < lines.length && lines[i].trim() !== "" &&
             lines[i].includes("|") && !consumed.has(i)) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      warnings.add("table-flattened", lineNo);
      sawContent = true;
      rows.forEach((cells, rowIndex) => {
        const runs: InlineJson[] = [];
        cells.forEach((cell, cellIndex) => {
          if (cellIndex > 0) runs.push(textRun(" | "));
          const cellRuns = inlineRuns(cell, ctx);
          runs.push(...(rowIndex === 0
            ? cellRuns.map((r) =>
                r.type === "text"
                  ? { ...r, marks: [{ type: "strong" as const },
                      ...(r.marks ?? []).filter((m) => m.type !== "strong")] }
                  : r)
            : cellRuns));
        });
        builder.addParagraph(runs);
      });
      previousBlank = false;
      continue;
    }

    if (BLOCKQUOTE.test(line)) {
      const inner: string[] = [];
      let depth = 1;
      while (i < lines.length) {
        const quote = BLOCKQUOTE.exec(lines[i]);
        if (!quote) break;
        depth = Math.max(depth, quote[1].length);
        inner.push(quote[2]);
        i += 1;
      }
      sawContent = true;
      let paragraph: string[] = [];
      const flushQuote = () => {
        if (paragraph.length === 0) return;
        warnings.add("blockquote-flattened", lineNo);
        builder.addParagraph([
          textRun(`${">".repeat(depth)} `),
          ...paragraphRuns(paragraph, ctx),
        ]);
        paragraph = [];
      };
      for (const innerLine of inner) {
        if (innerLine.trim() === "") flushQuote();
        else paragraph.push(innerLine.replace(/^#{1,6}\s+/, ""));
      }
      flushQuote();
      previousBlank = false;
      continue;
    }

    if (LIST_ITEM.test(line)) {
      let items = 0;
      while (i < lines.length) {
        const item = LIST_ITEM.exec(lines[i]);
        if (item) {
          items += 1;
          const indent = item[1].replace(/\t/g, "  ").length;
          const depth = Math.min(4, Math.floor(indent / 2));
          let body = item[3];
          let prefix: string;
          const task = /^\[([ xX])\]\s+(.*)$/.exec(body);
          if (task) {
            prefix = task[1].toLowerCase() === "x" ? "☑ " : "☐ ";
            body = task[2];
          } else if (/^\d/.test(item[2])) {
            prefix = `${item[2].replace(/[)]$/, ".")} `;
          } else {
            prefix = "• ";
          }
          // Continuation lines indented under the item join it.
          const parts = [body];
          i += 1;
          while (i < lines.length && lines[i].trim() !== "" &&
                 !LIST_ITEM.test(lines[i]) && /^\s{2,}\S/.test(lines[i]) &&
                 !consumed.has(i)) {
            parts.push(lines[i].trim());
            i += 1;
          }
          ctx.line = lineNo;
          builder.addParagraph([
            textRun(`${"  ".repeat(depth)}${prefix}`),
            ...paragraphRuns(parts, ctx),
          ]);
          continue;
        }
        // Blank line between items of one list.
        if (lines[i].trim() === "" && i + 1 < lines.length &&
            LIST_ITEM.test(lines[i + 1])) {
          i += 1;
          continue;
        }
        break;
      }
      warnings.add("list-flattened", lineNo, items);
      sawContent = true;
      previousBlank = false;
      continue;
    }

    if (previousBlank && /^(?: {4}|\t)\S/.test(line)) {
      const body: string[] = [];
      while (i < lines.length &&
             (/^(?: {4}|\t)/.test(lines[i]) || lines[i].trim() === "")) {
        body.push(lines[i].replace(/^(?: {4}|\t)/, "").replace(/\s+$/, ""));
        i += 1;
      }
      while (body.length > 0 && body[body.length - 1] === "") body.pop();
      warnings.add("code-block-plain", lineNo);
      sawContent = true;
      for (const codeLine of body) {
        builder.addParagraph(codeLine === "" ? [] : [textRun(codeLine)]);
      }
      previousBlank = false;
      continue;
    }

    if (/^ {0,3}<\/?[A-Za-z]/.test(line) && !/^ {0,3}<[A-Za-z][^>\s]*:[^>]*>\s*$/.test(line)) {
      const htmlLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== "") {
        htmlLines.push(lines[i]);
        i += 1;
      }
      let html = htmlLines.join("\n");
      const dropped = html.match(/<(script|style)[\s\S]*?<\/\1\s*>/gi);
      if (dropped) {
        warnings.add("html-dropped", lineNo, dropped.length);
        html = html.replace(/<(script|style)[\s\S]*?<\/\1\s*>/gi, "");
      }
      html = html
        .replace(/<br\s*\/?>/gi, HARD_BREAK_PLACEHOLDER)
        .replace(/<li[^>]*>/gi, "\n• ")
        .replace(/<\/(?:p|div|section|article|h[1-6]|li|tr|blockquote)>/gi, "\n\n");
      sawContent = true;
      for (const chunk of html.split(/\n{2,}/)) {
        const runs = paragraphRuns(chunk.split("\n"), ctx);
        if (plainRunsText(runs).trim() !== "") builder.addParagraph(runs);
      }
      previousBlank = false;
      continue;
    }

    // Ordinary paragraph (or one lyric line in line mode).
    const paragraph: string[] = [line];
    i += 1;
    if (!lineMode) {
      while (i < lines.length && lines[i].trim() !== "" && !consumed.has(i)) {
        const next = lines[i];
        if (ATX_HEADING.test(next) || FENCE.test(next) ||
            BLOCKQUOTE.test(next) || LIST_ITEM.test(next) ||
            THEMATIC_BREAK.test(next) || isTableStart(lines, i) ||
            /^ {0,3}=+\s*$/.test(next)) {
          break;
        }
        paragraph.push(next);
        i += 1;
      }
    }
    // Setext heading: one line underlined with === (H1) or --- (H2).
    if (paragraph.length === 1 && i < lines.length &&
        /^ {0,3}(=+|-+)\s*$/.test(lines[i]) && !lineMode) {
      const depth = lines[i].trim().startsWith("=") ? 1 : 2;
      i += 1;
      handleHeading(depth, paragraph[0].trim(), lineNo);
      previousBlank = false;
      continue;
    }
    sawContent = true;
    builder.addParagraph(paragraphRuns(paragraph, ctx));
    previousBlank = false;
  }

  if (footnoteDefs.size > 0) {
    const ordered = [
      ...ctx.footnoteOrder.filter((id) => footnoteDefs.has(id)),
      ...[...footnoteDefs.keys()].filter((id) => !ctx.footnoteOrder.includes(id)),
    ];
    builder.openSection("notes", "Footnotes");
    ordered.forEach((id, index) => {
      ctx.line = lines.length;
      builder.addParagraph([
        textRun(`[${index + 1}] `),
        ...inlineRuns(footnoteDefs.get(id) ?? "", ctx),
      ]);
    });
    warnings.add("footnote-collected", null, ordered.length);
  }

  if (title === "") {
    title = titleFromFilename(options.filename);
    if (title !== "") {
      titleSource = "filename";
      warnings.add("title-from-filename");
    }
  }
  const provisional = builder.sections
    .filter((s) => s.kind !== null)
    .map((s) => ({ id: "", kind: s.kind as SectionKind, label: s.label ?? "", blockCount: s.blocks.length }));
  const docType = knownDocType ?? inferDocType(provisional, "general");

  return finishModel({
    format: "markdown",
    title,
    titleSource,
    docType,
    builder,
    fallbackKind: defaultKind,
    metadata,
    frontMatter: fields,
    warnings,
    sourceText: clean,
    idFactory,
  });
}

// ---------------------------------------------------------------------------
// Plain text: VersoPad exports, lyric sheets, and wrapped prose.
// ---------------------------------------------------------------------------

const SCENE_BREAK_LINE =
  /^(?:(?:\*\s*){3,}|(?:#\s*){3,}|(?:-\s*){3,}|(?:•\s*){3,}|(?:·\s*){3,}|_{3,})$/;
const NUMBER_WORD =
  "(?:\\d+|[IVXLCDM]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|first|second|third|fourth|fifth)";
const STRUCTURAL_LINE = new RegExp(
  `^(chapter|part|act|scene|stanza|verse|hook|chorus|bridge|intro|outro|ad[- ]?libs|prologue|epilogue|preface|appendix)(?:\\s+${NUMBER_WORD})?\\s*(?:[:.\\-–—]\\s*(.+))?$`,
  "i",
);

/** Standalone structural line ("CHAPTER ONE", "Verse 2:", "Prologue").
 *  Returns null for ordinary lines that merely start with the word
 *  ("Chapter and verse, she said." has no number and trailing prose). */
function structuralMarker(line: string): Marker | null {
  const t = line.trim();
  if (t.length > 90) return null;
  const match = STRUCTURAL_LINE.exec(t);
  if (!match) return null;
  const word = match[1];
  const rest = match[2]?.trim();
  const hasNumber = new RegExp(`\\s${NUMBER_WORD}(?:\\s|[:.\\-–—]|$)`, "i")
    .test(t.slice(word.length));
  const bareKindWords = new Set([
    "prologue", "epilogue", "preface", "appendix", "hook", "chorus",
    "bridge", "intro", "outro",
  ]);
  if (!hasNumber && !rest && !bareKindWords.has(word.toLowerCase())) {
    return null; // bare "Chapter" / "Verse" is prose until proven structural
  }
  if (rest && /[.!?]$/.test(rest) && rest.split(/\s+/).length > 6) return null;
  const kind = kindFromWord(word);
  if (kind === null) return null;
  return { kind, label: cleanLabel(t.replace(/:$/, "")) };
}

function isCapsHeading(line: string): boolean {
  const t = line.trim();
  if (t.length < 3 || t.length > 70) return false;
  if (!/[A-Za-z]/.test(t) || t !== t.toUpperCase()) return false;
  if (/[.!?;,]$/.test(t)) return false;
  return t.split(/\s+/).length >= 2;
}

/** Gutenberg-style _emphasis_ only; asterisks in TXT are usually literal. */
function txtInlineRuns(text: string): InlineJson[] {
  const runs: InlineJson[] = [];
  const pattern = /(^|[\s("“])_([^_\n]{1,120})_(?=$|[\s).,;:!?"”])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const start = match.index + match[1].length;
    if (start > last) runs.push(textRun(text.slice(last, start)));
    runs.push(textRun(match[2], false, true));
    last = start + match[2].length + 2;
  }
  if (last < text.length) runs.push(textRun(text.slice(last)));
  return mergeRuns(runs.length > 0 ? runs : [textRun(text)]);
}

export function importPlainText(
  text: string,
  options: ImporterOptions = {},
): ImportedDocModel {
  const name = options.filename ?? "document.txt";
  const clean = gate(name, text);
  const warnings = new WarningCollector();
  const idFactory = options.idFactory ?? newId;
  // Form feeds are page breaks in plain-text books.
  const lines = clean.replace(/\f/g, "\n\n* * *\n\n").split("\n");

  // VersoPad's own TXT: title line, blank line, marker line.
  let title = "";
  let titleSource: ImportedDocModel["titleSource"] = "fallback";
  let start = 0;
  if (lines.length >= 3 && lines[0].trim() !== "" && lines[1] === "" &&
      parseMarker(lines[2]) !== null && parseMarker(lines[0]) === null) {
    title = cleanTitle(
      lines[0].startsWith("\\[") ? lines[0].slice(1) : lines[0],
    );
    titleSource = "heading";
    start = 2;
  }

  const hasSongMarkers = lines.some((line) => {
    const marker = parseMarker(line) ?? structuralMarker(line);
    return marker !== null && SONG_KINDS.has(marker.kind);
  });
  const lineMode = options.preserveLineBreaks ?? hasSongMarkers;
  const builder = new DocBuilder();
  const defaultKind: SectionKind = options.defaultSectionKind ??
    (options.docType === "song"
      ? "verse"
      : options.docType === "novel"
        ? "chapter"
        : options.docType === "poem"
          ? "stanza"
          : options.docType === "screenplay"
            ? "scene"
            : "part");

  let paragraph: string[] = [];
  let paragraphStartLine = 0;
  let sawContent = false;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    sawContent = true;
    if (lineMode) {
      for (const line of paragraph) {
        const unescaped = line.startsWith("\\[") ? line.slice(1) : line;
        builder.addParagraph(
          unescaped.trim() === "" ? [] : txtInlineRuns(unescaped),
        );
      }
    } else {
      const trimmed = paragraph.map((l) => l.trim());
      // Hard-wrapped prose: non-final lines run near the wrap column
      // (the final line is short by nature and proves nothing). Inside
      // a chapter/part the prose reading wins sooner; short lines
      // elsewhere are poetry/lyrics and keep their breaks. A word
      // hyphen-split across lines is conclusive either way.
      const nonFinal = trimmed.slice(0, -1);
      const averageLength = nonFinal.length === 0
        ? 0
        : nonFinal.reduce((sum, l) => sum + l.length, 0) / nonFinal.length;
      const inProseSection = builder.sections.some(
        (s) => s.kind === "chapter" || s.kind === "part" || s.kind === "act",
      );
      const hyphenSplit = trimmed.some(
        (l, idx) => /[A-Za-z]-$/.test(l) && /^[a-z]/.test(trimmed[idx + 1] ?? ""),
      );
      const wrapped = trimmed.length > 1 &&
        (hyphenSplit ||
          averageLength >= (inProseSection ? 42 : 55) ||
          trimmed.some((l) => l.length >= 78));
      if (wrapped) {
        warnings.add("hard-wrap-joined", paragraphStartLine);
        let joined = trimmed[0];
        for (const next of trimmed.slice(1)) {
          // Hyphenated word split across the wrap rejoins bare.
          joined = /[A-Za-z]-$/.test(joined) && /^[a-z]/.test(next)
            ? joined.slice(0, -1) + next
            : `${joined} ${next}`;
        }
        builder.addParagraph(txtInlineRuns(joined));
      } else {
        for (const line of trimmed) {
          builder.addParagraph(line === "" ? [] : txtInlineRuns(line));
        }
      }
    }
    paragraph = [];
  };

  for (let i = start; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    const blankBefore = i === start || lines[i - 1].trim() === "";
    const blankAfter = i + 1 >= lines.length || lines[i + 1].trim() === "";

    if (t === "") {
      flushParagraph();
      if (lineMode && sawContent) builder.addParagraph([]);
      continue;
    }

    const marker = line.startsWith("\\[")
      ? null
      : parseMarker(line) ??
        (blankBefore || paragraph.length === 0 ? structuralMarker(line) : null);
    if (marker !== null) {
      flushParagraph();
      builder.openSection(marker.kind, marker.label);
      sawContent = true;
      continue;
    }

    if (SCENE_BREAK_LINE.test(t)) {
      flushParagraph();
      sawContent = true;
      if (options.sceneBreaksAsSections) {
        builder.openSection("scene", `Scene ${builder.sections.length + 1}`);
      } else {
        warnings.add("scene-break", i + 1);
        builder.addParagraph([textRun("* * *")]);
      }
      continue;
    }

    // Underlined heading (Title\n===== or Title\n-----).
    if (paragraph.length === 0 && i + 1 < lines.length &&
        /^(=+|-{3,}|~{3,})$/.test(lines[i + 1].trim()) && t.length <= 90) {
      const level = lines[i + 1].trim().startsWith("=") ? 1 : 2;
      i += 1;
      sawContent = true;
      builder.addHeading(level as 1 | 2, txtInlineRuns(t));
      continue;
    }

    if (!lineMode && paragraph.length === 0 && blankBefore && blankAfter &&
        isCapsHeading(line)) {
      sawContent = true;
      builder.addHeading(1, txtInlineRuns(t));
      continue;
    }

    if (paragraph.length === 0) paragraphStartLine = i + 1;
    paragraph.push(line.replace(/^\t/, "    ").replace(/^ {2,8}(?=\S)/, ""));
  }
  flushParagraph();

  if (title === "") {
    title = titleFromFilename(options.filename);
    if (title !== "") {
      titleSource = "filename";
      warnings.add("title-from-filename");
    }
  }
  const provisional = builder.sections
    .filter((s) => s.kind !== null)
    .map((s) => ({ id: "", kind: s.kind as SectionKind, label: s.label ?? "", blockCount: s.blocks.length }));
  const docType = options.docType ?? inferDocType(provisional, "general");

  return finishModel({
    format: "txt",
    title,
    titleSource,
    docType,
    builder,
    fallbackKind: defaultKind,
    metadata: {},
    frontMatter: {},
    warnings,
    sourceText: clean,
    idFactory,
  });
}

/** Alias matching the format name used across the export module. */
export const importTxt = importPlainText;

// ---------------------------------------------------------------------------
// Fountain: through the screenplay engine, so the stored shape matches a
// natively written screenplay exactly (canonical lines in section bodies).
// ---------------------------------------------------------------------------

export function importFountain(
  text: string,
  options: ImporterOptions = {},
): ImportedDocModel {
  const name = options.filename ?? "screenplay.fountain";
  const clean = gate(name, text);
  const warnings = new WarningCollector();
  const idFactory = options.idFactory ?? newId;
  const script = parseFountain(clean);

  const elementCounts: Partial<Record<ScreenplayElementType, number>> = {};
  let noteCount = 0;
  script.elements.forEach((element) => {
    elementCounts[element.type] = (elementCounts[element.type] ?? 0) + 1;
    noteCount += element.type === "note"
      ? 1
      : extractInlineNotes(element.text).length;
    if (element.type === "character" && element.dual) {
      warnings.add("fountain-dual-dialogue");
    }
  });
  if (noteCount > 0) {
    const at = clean.indexOf("[[");
    warnings.add(
      "fountain-note-kept",
      at === -1 ? null : clean.slice(0, at).split("\n").length,
      noteCount,
    );
  }
  if (elementCounts.boneyard) {
    warnings.add("fountain-boneyard-kept", null, elementCounts.boneyard);
  }
  if (script.elements.length === 0) warnings.add("fountain-no-body");

  const filenameTitle = titleFromFilename(options.filename);
  const doc = toVersoPadDocument(script, {
    title: undefined,
    idFactory,
  });
  const hasTitlePageTitle = script.titlePage.some(
    (entry) => entry.key.toLowerCase() === "title" && entry.value.trim() !== "",
  );
  let title = doc.title;
  let titleSource: ImportedDocModel["titleSource"] = hasTitlePageTitle
    ? "title-page"
    : "fallback";
  if (!hasTitlePageTitle && filenameTitle !== "") {
    title = filenameTitle;
    titleSource = "filename";
    warnings.add("title-from-filename");
  }

  const frontMatter: Record<string, string | string[]> = {};
  for (const entry of script.titlePage) {
    const key = entry.key.toLowerCase();
    const existing = frontMatter[key];
    frontMatter[key] = existing === undefined
      ? entry.value
      : Array.isArray(existing)
        ? [...existing, entry.value]
        : [existing, entry.value];
  }

  const sections: ImportedSectionInfo[] = doc.sections.map((section) => ({
    id: section.id,
    kind: section.kind,
    label: section.label,
    blockCount: section.lines.length,
  }));
  const blocks = sections.reduce((sum, s) => sum + s.blockCount, 0);
  return {
    format: "fountain",
    title,
    titleSource,
    docType: "screenplay",
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata,
    frontMatter,
    sections,
    warnings: warnings.list(),
    stats: {
      sourceChars: clean.length,
      sourceLines: clean.split("\n").length,
      sections: sections.length,
      blocks,
      words: doc.bodyText.trim() === ""
        ? 0
        : doc.bodyText.trim().split(/\s+/).length,
    },
    fountainElements: elementCounts,
  };
}

// ---------------------------------------------------------------------------
// Detection + entry point.
// ---------------------------------------------------------------------------

const BINARY_EXTENSIONS = new Set([
  "docx", "doc", "pdf", "rtf", "odt", "pages", "fdx", "epub", "mobi",
  "zip", "png", "jpg", "jpeg", "gif", "mp3", "wav", "mp4",
]);

function extensionOf(name: string): string {
  return (/\.([^.\\/]+)$/.exec(name)?.[1] ?? "").toLowerCase();
}

/** Format from filename extension, else content sniffing. Null when the
 *  extension names a binary format this module cannot read as text. */
export function detectImporterFormat(
  name: string,
  text: string,
): ImporterFormat | null {
  const ext = extensionOf(name);
  if (ext === "fountain" || ext === "spmd") return "fountain";
  if (ext === "md" || ext === "markdown" || ext === "mdown" || ext === "mkd") {
    return "markdown";
  }
  if (ext === "txt" || ext === "text") return "txt";
  if (BINARY_EXTENSIONS.has(ext)) return null;

  const sample = text.replace(/^\uFEFF/, "").slice(0, 20000);
  const lines = sample.split(/\r\n?|\n/);
  const sceneHeadings = lines.filter((l) =>
    /^(INT\.|EXT\.|INT\.\/EXT\.|EST\.)\s+\S/i.test(l.trim())).length;
  const titlePage = /^(Title|Author|Credit|Draft date|Contact):/im.test(sample);
  const transitions = lines.filter((l) =>
    /^[A-Z][A-Z ]+TO:$/.test(l.trim())).length;
  if (sceneHeadings >= 2 || (sceneHeadings >= 1 && (titlePage || transitions >= 1))) {
    return "fountain";
  }
  if (/^---\n[\s\S]*?\n---/.test(sample) ||
      /^#{1,6}\s+\S/m.test(sample) ||
      /\[[^\]]+\]\([^)]+\)/.test(sample) ||
      /^\s*[-*+]\s+\[[ xX]\]/m.test(sample)) {
    return "markdown";
  }
  return "txt";
}

/**
 * Import one foreign file (Markdown / TXT / Fountain) into the document
 * model. Pure and non-overwriting: the caller previews title, sections,
 * stats, and the loss report, then creates a new document from
 * title/docType/bodyJson/bodyText/metadata. Throws a user-readable
 * Error for empty, binary, or unsupported files.
 */
export function importDocument(
  name: string,
  text: string,
  options: ImporterOptions = {},
): ImportedDocModel {
  const format = options.format ?? detectImporterFormat(name, text);
  if (format === null) {
    throw new Error(
      `“${name}” is not a format VersoPad can import yet. Export it as .md, .txt, or .fountain first.`,
    );
  }
  const withName: ImporterOptions = { ...options, filename: name };
  switch (format) {
    case "markdown":
      return importMarkdown(text, withName);
    case "fountain":
      return importFountain(text, withName);
    case "txt":
      return importPlainText(text, withName);
  }
}
