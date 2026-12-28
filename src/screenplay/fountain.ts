// VersoPad screenplay engine (M5 / stream S4) — original implementation
// of the Fountain plain-text screenplay format (fountain.io syntax, an
// open format; no third-party code or assets). Pure functions, no deps.
//
// Model: a ScreenplayScript is an ordered title page plus typed elements.
// parseFountain -> generateFountain is canonicalizing: blank-line layout,
// forced-element markers that are no longer needed, and trailing spaces
// are normalized, but element types and text round-trip exactly for every
// construct this module emits (see tests/screenplay.test.ts).
//
// Known Fountain ambiguities (inherent to the format, not bugs):
// - A lone uppercase action line followed by text reads as a character.
//   Force it with "!" in the source; the generator re-adds "!" when an
//   action element would otherwise be misread.
// - A dialogue line that is entirely "(parenthesized)" reads as a
//   parenthetical; a dialogue line starting with "~", ">", "#", "=" or
//   "[[" reads as lyrics/centered/section/synopsis/note.

export type ScreenplayElementType =
  | "scene_heading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition"
  | "centered"
  | "lyrics"
  | "note"
  | "section"
  | "synopsis"
  | "page_break"
  | "boneyard";

export interface ScreenplayElement {
  type: ScreenplayElementType;
  /** Element text. Multi-line elements join lines with "\n".
   *  Character: base name only (extension/dual are separate fields).
   *  Note/boneyard: inner text without [[ ]] / /* *​/. */
  text: string;
  /** Scene heading only: the #number# suffix, when present. */
  sceneNumber?: string;
  /** Character only: "(V.O.)" style extension, parentheses included. */
  extension?: string;
  /** Character only: dual-dialogue caret was present. */
  dual?: boolean;
  /** Section only: heading depth (1 = #, 2 = ##, ...). */
  depth?: number;
  /** True when the source used a forcing marker (. ! @ >). The generator
   *  re-emits a marker only when the element would be misread without it,
   *  so this flag is informational after a round trip. */
  forced?: boolean;
}

export interface TitlePageEntry {
  key: string;
  value: string; // may contain "\n" for continuation lines
}

export interface ScreenplayScript {
  titlePage: TitlePageEntry[];
  elements: ScreenplayElement[];
}

// ---------------------------------------------------------------------------
// Shared line-shape predicates (parser + classifier + generator agree here,
// which is what makes the round trip hold).
// ---------------------------------------------------------------------------

const SCENE_PREFIX =
  /^(INT\.?\/EXT\.?|INT\/EXT|I\/E|INT|EXT|EST)(?:[.\s]|$)/i;
const TRANSITION_KNOWN =
  /^(FADE (?:IN|OUT|TO BLACK)|CUT TO BLACK|SMASH CUT|MATCH CUT|DISSOLVE|WIPE)[.:]?$/;
const TITLE_KEYS = new Set([
  "title", "credit", "author", "authors", "written by", "source",
  "draft date", "date", "contact", "copyright", "notes", "note",
  "revision", "version", "based on", "story by", "screenplay by",
]);

function isUppercaseLine(text: string): boolean {
  return /[A-Za-z]/.test(text) && text === text.toUpperCase();
}

export function isSceneHeadingLine(text: string): boolean {
  const t = text.trim();
  // "INT." alone (still being typed) counts; "INT" alone does not, so a
  // character named INT is not swallowed. A prefix needs a location after
  // it unless the line is exactly a dotted prefix.
  if (/^(INT\.|EXT\.|EST\.|INT\.\/EXT\.|I\/E\.)$/i.test(t)) return true;
  const match = SCENE_PREFIX.exec(t);
  if (!match) return false;
  const rest = t.slice(match[0].length).trim();
  return rest.length > 0;
}

export function isTransitionLine(text: string): boolean {
  const t = text.trim();
  return isUppercaseLine(t) && (t.endsWith("TO:") || TRANSITION_KNOWN.test(t));
}

/** Split a character line into base name / extension / dual flag. */
export function parseCharacterLine(text: string): {
  name: string;
  extension?: string;
  dual?: boolean;
} {
  let t = text.trim();
  let dual: boolean | undefined;
  if (t.endsWith("^")) {
    dual = true;
    t = t.slice(0, -1).trim();
  }
  const ext = /\s*(\([^()]*\))\s*$/.exec(t);
  if (ext && t.length > ext[0].length) {
    return { name: t.slice(0, t.length - ext[0].length).trim(), extension: ext[1], dual };
  }
  return { name: t, dual };
}

function looksLikeCharacter(text: string): boolean {
  const t = text.trim();
  if (t.length === 0 || t.length > 60) return false;
  const { name } = parseCharacterLine(t);
  if (!isUppercaseLine(name)) return false;
  // Sentence punctuation ends action, not a name ("THE DOOR SLAMS.").
  // Abbreviations inside the name ("DR. EVIL") are fine.
  if (/[.!?;:,]$/.test(name)) return false;
  if (isSceneHeadingLine(t) || isTransitionLine(t)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// classifyLine — element auto-detection for typing surfaces.
// ---------------------------------------------------------------------------

export interface ClassifyContext {
  /** Type of the element above the caret, if any. */
  previousType?: ScreenplayElementType | null;
  /** A blank line separates this line from the previous element. */
  previousBlank?: boolean;
  /** The following line is blank (or unknown while typing: leave unset). */
  nextBlank?: boolean;
  /** Caret is inside a character/dialogue block (no blank since character). */
  inDialogue?: boolean;
  /** Names already used in the script; boosts character confidence. */
  knownCharacters?: readonly string[];
}

export interface LineClassification {
  type: ScreenplayElementType | "blank";
  confidence: "high" | "medium" | "low";
  reason: string;
  forced: boolean;
}

export function classifyLine(
  line: string,
  context: ClassifyContext = {},
): LineClassification {
  const t = line.trim();
  // Structural elements (section/synopsis/page break) act like a blank
  // line: a scene heading or character may follow them directly.
  const prevBlank =
    context.previousBlank ??
    (context.previousType == null ||
      context.previousType === "section" ||
      context.previousType === "synopsis" ||
      context.previousType === "page_break");
  const inDialogue =
    context.inDialogue ??
    (context.previousType === "character" ||
      context.previousType === "dialogue" ||
      context.previousType === "parenthetical");

  if (t === "") {
    return { type: "blank", confidence: "high", reason: "Empty line.", forced: false };
  }
  if (/^={3,}$/.test(t)) {
    return { type: "page_break", confidence: "high", reason: "=== page break.", forced: false };
  }
  const section = /^(#{1,6})\s+\S/.exec(t);
  if (section) {
    return { type: "section", confidence: "high", reason: `${section[1]} section heading.`, forced: false };
  }
  if (/^=\s+\S/.test(t)) {
    return { type: "synopsis", confidence: "high", reason: "= synopsis line.", forced: false };
  }
  if (/^>\s*.+<\s*$/.test(t)) {
    return { type: "centered", confidence: "high", reason: "> text < centered.", forced: true };
  }
  if (t.startsWith(">")) {
    return { type: "transition", confidence: "high", reason: "> forced transition.", forced: true };
  }
  if (t.startsWith("~")) {
    return { type: "lyrics", confidence: "high", reason: "~ lyrics line.", forced: true };
  }
  if (t.startsWith("[[") ) {
    return { type: "note", confidence: "high", reason: "[[ note ]].", forced: false };
  }
  if (t.startsWith("/*")) {
    return { type: "boneyard", confidence: "high", reason: "/* boneyard */.", forced: false };
  }
  if (/^\.(?!\.)\s*\S/.test(t)) {
    return { type: "scene_heading", confidence: "high", reason: ". forced scene heading.", forced: true };
  }
  if (t.startsWith("!")) {
    return { type: "action", confidence: "high", reason: "! forced action.", forced: true };
  }
  if (t.startsWith("@")) {
    return { type: "character", confidence: "high", reason: "@ forced character.", forced: true };
  }
  if (inDialogue && /^\(.*\)$/.test(t)) {
    return { type: "parenthetical", confidence: "high", reason: "(...) inside dialogue.", forced: false };
  }
  if (!inDialogue && prevBlank && isSceneHeadingLine(t)) {
    return { type: "scene_heading", confidence: "high", reason: "INT./EXT. scene heading.", forced: false };
  }
  if (!inDialogue && prevBlank && isTransitionLine(t)) {
    return {
      type: "transition",
      confidence: context.nextBlank === false ? "medium" : "high",
      reason: "Uppercase transition ending TO: (or FADE/CUT).",
      forced: false,
    };
  }
  if (inDialogue) {
    return { type: "dialogue", confidence: "high", reason: "Line inside a dialogue block.", forced: false };
  }
  if (prevBlank && looksLikeCharacter(t)) {
    const known = context.knownCharacters?.some(
      (name) => name.toUpperCase() === parseCharacterLine(t).name.toUpperCase(),
    );
    if (context.nextBlank === true) {
      return { type: "action", confidence: "medium", reason: "Uppercase line with no dialogue after it reads as action.", forced: false };
    }
    return {
      type: "character",
      confidence: known ? "high" : "medium",
      reason: known
        ? "Known character name."
        : "Uppercase line before dialogue; could be shouted action (force with !).",
      forced: false,
    };
  }
  return { type: "action", confidence: "high", reason: "Default element.", forced: false };
}

/** Element a typing surface should offer after Enter on `previous`. */
export function suggestNextElement(
  previous: ScreenplayElementType | null,
): ScreenplayElementType {
  switch (previous) {
    case "character":
    case "parenthetical":
      return "dialogue";
    case "transition":
    case "section":
    case "synopsis":
      return "scene_heading";
    case "scene_heading":
    case "dialogue":
    case "lyrics":
    case "centered":
    case "action":
    case "note":
    case "page_break":
    case "boneyard":
    case null:
      return "action";
  }
}

const CYCLE_ORDER: readonly ScreenplayElementType[] = [
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics", "note", "section",
];

/** Tab / Shift-Tab cycling through the typable element types. */
export function cycleElementType(
  current: ScreenplayElementType,
  direction: 1 | -1 = 1,
): ScreenplayElementType {
  const index = CYCLE_ORDER.indexOf(current);
  if (index === -1) return "action";
  return CYCLE_ORDER[(index + direction + CYCLE_ORDER.length) % CYCLE_ORDER.length];
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

function parseTitlePage(lines: string[]): { entries: TitlePageEntry[]; consumed: number } {
  const entries: TitlePageEntry[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") break;
    const match = /^([A-Za-z][A-Za-z0-9 _-]*):\s?(.*)$/.exec(line);
    if (!match || !TITLE_KEYS.has(match[1].trim().toLowerCase())) break;
    const valueLines: string[] = [];
    if (match[2].trim() !== "") valueLines.push(match[2].trim());
    i += 1;
    // Continuation lines are indented (3+ spaces or a tab in the source,
    // already expanded to 4 spaces by the caller).
    while (i < lines.length && /^ {3,}\S/.test(lines[i])) {
      valueLines.push(lines[i].trim());
      i += 1;
    }
    entries.push({ key: match[1].trim(), value: valueLines.join("\n") });
  }
  // A title page must be terminated by a blank line (or EOF); if body text
  // starts immediately, those "keys" were really the first lines of action.
  if (entries.length > 0 && i < lines.length && lines[i].trim() !== "") {
    return { entries: [], consumed: 0 };
  }
  return { entries, consumed: i };
}

function sceneElement(rawText: string, forced: boolean): ScreenplayElement {
  let text = rawText.trim();
  let sceneNumber: string | undefined;
  const number = /\s+#([^#\s]+)#\s*$/.exec(text);
  if (number) {
    sceneNumber = number[1];
    text = text.slice(0, number.index).trim();
  }
  return sceneNumber
    ? { type: "scene_heading", text, sceneNumber, forced }
    : { type: "scene_heading", text, forced };
}

export function parseFountain(source: string): ScreenplayScript {
  const normalized = source
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/[ ]+$/gm, "");
  const lines = normalized.split("\n");

  const { entries: titlePage, consumed } = parseTitlePage(lines);
  const elements: ScreenplayElement[] = [];

  let i = consumed;
  let previousBlank = true; // start of body behaves like a blank line
  let previousType: ScreenplayElementType | null = null;
  let inDialogue = false;

  const nextNonBlankExists = (from: number): boolean =>
    from < lines.length && lines[from].trim() !== "";

  while (i < lines.length) {
    const raw = lines[i];
    const t = raw.trim();
    if (t === "") {
      previousBlank = true;
      inDialogue = false;
      i += 1;
      continue;
    }

    const nextBlank = !nextNonBlankExists(i + 1);
    const structural =
      previousType === "section" ||
      previousType === "synopsis" ||
      previousType === "page_break";
    const classification = classifyLine(t, {
      previousType,
      previousBlank: previousBlank || structural,
      nextBlank,
      inDialogue,
    });

    switch (classification.type) {
      case "page_break":
        elements.push({ type: "page_break", text: "" });
        inDialogue = false;
        i += 1;
        break;
      case "section": {
        const match = /^(#{1,6})\s+(.*)$/.exec(t)!;
        elements.push({ type: "section", text: match[2].trim(), depth: match[1].length });
        inDialogue = false;
        i += 1;
        break;
      }
      case "synopsis":
        elements.push({ type: "synopsis", text: t.replace(/^=\s+/, "").trim() });
        inDialogue = false;
        i += 1;
        break;
      case "centered":
        elements.push({
          type: "centered",
          text: t.replace(/^>\s*/, "").replace(/\s*<$/, "").trim(),
          forced: true,
        });
        inDialogue = false;
        i += 1;
        break;
      case "transition":
        elements.push({
          type: "transition",
          text: classification.forced ? t.replace(/^>\s*/, "").trim() : t,
          forced: classification.forced,
        });
        inDialogue = false;
        i += 1;
        break;
      case "scene_heading":
        elements.push(
          sceneElement(
            classification.forced ? t.replace(/^\.\s*/, "") : t,
            classification.forced,
          ),
        );
        inDialogue = false;
        i += 1;
        break;
      case "character": {
        const rawName = classification.forced ? t.slice(1).trim() : t;
        const { name, extension, dual } = parseCharacterLine(rawName);
        const element: ScreenplayElement = { type: "character", text: name };
        if (extension) element.extension = extension;
        if (dual) element.dual = true;
        if (classification.forced) element.forced = true;
        elements.push(element);
        inDialogue = true;
        i += 1;
        break;
      }
      case "parenthetical":
        elements.push({ type: "parenthetical", text: t });
        i += 1; // still in dialogue
        break;
      case "lyrics": {
        const lyricLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith("~")) {
          lyricLines.push(lines[i].trim().slice(1).trim());
          i += 1;
        }
        elements.push({ type: "lyrics", text: lyricLines.join("\n"), forced: true });
        // Lyrics after a character keep the dialogue block open; standalone
        // lyrics (inDialogue false) stay standalone.
        break;
      }
      case "note":
      case "boneyard": {
        const isNote = classification.type === "note";
        const open = isNote ? "[[" : "/*";
        const close = isNote ? "]]" : "*/";
        let body = t.slice(open.length);
        i += 1;
        while (!body.includes(close) && i < lines.length) {
          body += `\n${lines[i].trim()}`;
          i += 1;
        }
        const end = body.indexOf(close);
        const inner = (end === -1 ? body : body.slice(0, end)).trim();
        elements.push({ type: classification.type, text: inner });
        // A note inside a dialogue block does not end the block; a
        // standalone note/boneyard leaves inDialogue as it was (false
        // unless we are mid-dialogue).
        break;
      }
      case "dialogue": {
        const dialogueLines: string[] = [];
        while (i < lines.length) {
          const line = lines[i].trim();
          if (line === "") break;
          const inner = classifyLine(line, { previousBlank: false, inDialogue: true });
          if (inner.type !== "dialogue") break;
          dialogueLines.push(line);
          i += 1;
        }
        elements.push({ type: "dialogue", text: dialogueLines.join("\n") });
        break;
      }
      case "action":
      case "blank": {
        const forced = classification.forced;
        const actionLines: string[] = [
          forced ? t.replace(/^!\s?/, "") : t,
        ];
        i += 1;
        // Merge following plain lines into this action paragraph. A line
        // that would start a new element only does so after a blank line
        // (Fountain block rule), except hard markers (~, >, #, =, [[, /*,
        // ===, forced . ! @) which always break.
        while (i < lines.length) {
          const line = lines[i].trim();
          if (line === "") break;
          const inner = classifyLine(line, {
            previousBlank: false,
            nextBlank: !nextNonBlankExists(i + 1),
            inDialogue: false,
          });
          if (inner.type !== "action") break;
          actionLines.push(inner.forced ? line.replace(/^!\s?/, "") : line);
          i += 1;
        }
        elements.push({ type: "action", text: actionLines.join("\n"), forced });
        inDialogue = false;
        break;
      }
    }
    previousBlank = false;
    previousType = elements[elements.length - 1]?.type ?? previousType;
  }

  return { titlePage, elements };
}

/** Inline [[notes]] inside an element's text (standalone notes are elements). */
export function extractInlineNotes(text: string): string[] {
  const notes: string[] = [];
  const pattern = /\[\[([\s\S]*?)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    notes.push(match[1].trim());
  }
  return notes;
}

// ---------------------------------------------------------------------------
// Generator (canonical Fountain)
// ---------------------------------------------------------------------------

function elementToFountain(element: ScreenplayElement): string {
  switch (element.type) {
    case "scene_heading": {
      const numbered = element.sceneNumber
        ? `${element.text} #${element.sceneNumber}#`
        : element.text;
      return isSceneHeadingLine(element.text) ? numbered : `.${numbered}`;
    }
    case "action": {
      const firstLine = element.text.split("\n")[0] ?? "";
      // Re-force only when the first line would be misread at block start.
      const read = classifyLine(firstLine, { previousBlank: true, nextBlank: true });
      return read.type === "action" && !read.forced
        ? element.text
        : `!${element.text}`;
    }
    case "character": {
      const full =
        element.text +
        (element.extension ? ` ${element.extension}` : "") +
        (element.dual ? " ^" : "");
      return looksLikeCharacter(full) ? full : `@${full}`;
    }
    case "dialogue":
    case "parenthetical":
      return element.text;
    case "transition":
      return isTransitionLine(element.text) ? element.text : `> ${element.text}`;
    case "centered":
      return `> ${element.text} <`;
    case "lyrics":
      return element.text.split("\n").map((line) => `~${line}`).join("\n");
    case "note":
      return `[[${element.text}]]`;
    case "boneyard":
      return `/* ${element.text} */`;
    case "section":
      return `${"#".repeat(Math.min(6, Math.max(1, element.depth ?? 1)))} ${element.text}`;
    case "synopsis":
      return `= ${element.text}`;
    case "page_break":
      return "===";
  }
}

/** True when no blank line belongs between these two elements. */
function isContiguous(
  previous: ScreenplayElement,
  next: ScreenplayElement,
): boolean {
  if (previous.type === "section" && next.type === "synopsis") return true;
  const dialogueBlock: ScreenplayElementType[] = [
    "character", "dialogue", "parenthetical", "lyrics", "note",
  ];
  if (!dialogueBlock.includes(previous.type)) return false;
  if (previous.type === "note") return false;
  return (
    next.type === "dialogue" ||
    next.type === "parenthetical" ||
    next.type === "lyrics" ||
    next.type === "note"
  );
}

export function generateFountain(script: ScreenplayScript): string {
  const chunks: string[] = [];

  if (script.titlePage.length > 0) {
    const titleLines = script.titlePage.map((entry) => {
      const valueLines = entry.value.split("\n");
      const [first, ...rest] = valueLines;
      const head = first ? `${entry.key}: ${first}` : `${entry.key}:`;
      return [head, ...rest.map((line) => `   ${line}`)].join("\n");
    });
    chunks.push(titleLines.join("\n"));
  }

  let body = "";
  script.elements.forEach((element, index) => {
    const text = elementToFountain(element);
    if (index === 0) {
      body = text;
    } else {
      const separator = isContiguous(script.elements[index - 1], element)
        ? "\n"
        : "\n\n";
      body += separator + text;
    }
  });
  if (body !== "") chunks.push(body);

  return chunks.length === 0 ? "" : `${chunks.join("\n\n")}\n`;
}

// ---------------------------------------------------------------------------
// Page estimation (industry format: ~55 formatted lines per page)
// ---------------------------------------------------------------------------

const LINES_PER_PAGE = 55;
const WRAP_WIDTH: Partial<Record<ScreenplayElementType, number>> = {
  action: 60,
  dialogue: 33,
  parenthetical: 25,
  centered: 60,
  lyrics: 33,
  scene_heading: 60,
  transition: 60,
  character: 40,
};

function wrappedLines(text: string, width: number): number {
  let total = 0;
  for (const line of text.split("\n")) {
    total += Math.max(1, Math.ceil(line.length / width));
  }
  return total;
}

/** Formatted lines an element occupies on the page (notes/boneyard: 0). */
export function formattedLineCount(element: ScreenplayElement): number {
  if (element.type === "note" || element.type === "boneyard") return 0;
  if (element.type === "section" || element.type === "synopsis") return 0;
  if (element.type === "page_break") return 0;
  const width = WRAP_WIDTH[element.type] ?? 60;
  return wrappedLines(element.text, width);
}

function totalFormattedLines(elements: readonly ScreenplayElement[]): number {
  let total = 0;
  elements.forEach((element, index) => {
    if (element.type === "page_break") {
      // Round up to the next whole page.
      total = Math.ceil((total + 1) / LINES_PER_PAGE) * LINES_PER_PAGE;
      return;
    }
    if (index > 0 && !isContiguous(elements[index - 1], element)) {
      if (formattedLineCount(element) > 0) total += 1; // blank separator
    }
    total += formattedLineCount(element);
  });
  return total;
}

/** Estimated page count, rounded to the nearest eighth (industry unit). */
export function estimatePages(elements: readonly ScreenplayElement[]): number {
  const lines = totalFormattedLines(elements);
  if (lines === 0) return 0;
  return Math.max(0.125, Math.round((lines / LINES_PER_PAGE) * 8) / 8);
}

// ---------------------------------------------------------------------------
// Scene list + character list
// ---------------------------------------------------------------------------

export interface SceneInfo {
  /** 1-based position in the script. */
  index: number;
  /** Explicit #number# when present, else the 1-based position as string. */
  number: string;
  heading: string;
  /** Index into script.elements of the scene heading. */
  elementIndex: number;
  interiorExterior: "INT" | "EXT" | "INT/EXT" | "EST" | null;
  location: string;
  timeOfDay: string | null;
  /** Estimated page the scene starts on (1-based, eighth precision). */
  pageEstimate: number;
  /** Estimated scene length in pages (eighth precision, min 1/8). */
  lengthPages: number;
  dialogueBlocks: number;
  characters: string[];
}

export function parseSceneHeading(heading: string): {
  interiorExterior: SceneInfo["interiorExterior"];
  location: string;
  timeOfDay: string | null;
} {
  const match = /^(INT\.?\/EXT\.?|INT\/EXT|I\/E|INT|EXT|EST)[.\s]\s*(.*)$/i.exec(
    heading.trim(),
  );
  if (!match) {
    return { interiorExterior: null, location: heading.trim(), timeOfDay: null };
  }
  const prefix = match[1].toUpperCase().replace(/\./g, "");
  const interiorExterior =
    prefix === "INT/EXT" || prefix === "I/E"
      ? "INT/EXT"
      : (prefix as "INT" | "EXT" | "EST");
  const rest = match[2].trim();
  const dash = rest.lastIndexOf(" - ");
  if (dash === -1) {
    return { interiorExterior, location: rest, timeOfDay: null };
  }
  return {
    interiorExterior,
    location: rest.slice(0, dash).trim(),
    timeOfDay: rest.slice(dash + 3).trim() || null,
  };
}

export function extractScenes(script: ScreenplayScript): SceneInfo[] {
  const scenes: SceneInfo[] = [];
  const headingIndexes = script.elements
    .map((element, index) => (element.type === "scene_heading" ? index : -1))
    .filter((index) => index >= 0);

  headingIndexes.forEach((elementIndex, position) => {
    const element = script.elements[elementIndex];
    const end = headingIndexes[position + 1] ?? script.elements.length;
    const sceneElements = script.elements.slice(elementIndex, end);
    const beforeLines = totalFormattedLines(script.elements.slice(0, elementIndex));
    const parsed = parseSceneHeading(element.text);
    const characters: string[] = [];
    let dialogueBlocks = 0;
    for (const item of sceneElements) {
      if (item.type === "character" && !characters.includes(item.text)) {
        characters.push(item.text);
      }
      if (item.type === "dialogue") dialogueBlocks += 1;
    }
    scenes.push({
      index: position + 1,
      number: element.sceneNumber ?? String(position + 1),
      heading: element.text,
      elementIndex,
      ...parsed,
      pageEstimate:
        1 + Math.round((beforeLines / LINES_PER_PAGE) * 8) / 8,
      lengthPages: estimatePages(sceneElements),
      dialogueBlocks,
      characters,
    });
  });
  return scenes;
}

export interface CharacterInfo {
  name: string;
  /** Number of character cues (speeches started). */
  cues: number;
  /** Dialogue elements spoken. */
  dialogueBlocks: number;
  dialogueLines: number;
  dialogueWords: number;
  extensions: string[];
  /** 1-based scene index of first cue, or null before any scene heading. */
  firstScene: number | null;
  scenes: number[];
}

export function extractCharacters(script: ScreenplayScript): CharacterInfo[] {
  const byName = new Map<string, CharacterInfo>();
  let currentScene = 0;
  let speaker: CharacterInfo | null = null;

  const ensure = (name: string): CharacterInfo => {
    let info = byName.get(name);
    if (!info) {
      info = {
        name,
        cues: 0,
        dialogueBlocks: 0,
        dialogueLines: 0,
        dialogueWords: 0,
        extensions: [],
        firstScene: null,
        scenes: [],
      };
      byName.set(name, info);
    }
    return info;
  };

  for (const element of script.elements) {
    if (element.type === "scene_heading") {
      currentScene += 1;
      speaker = null;
    } else if (element.type === "character") {
      speaker = ensure(element.text);
      speaker.cues += 1;
      if (element.extension && !speaker.extensions.includes(element.extension)) {
        speaker.extensions.push(element.extension);
      }
      if (currentScene > 0) {
        if (speaker.firstScene === null) speaker.firstScene = currentScene;
        if (!speaker.scenes.includes(currentScene)) speaker.scenes.push(currentScene);
      }
    } else if (element.type === "dialogue" && speaker) {
      speaker.dialogueBlocks += 1;
      speaker.dialogueLines += element.text.split("\n").length;
      speaker.dialogueWords += element.text.split(/\s+/).filter(Boolean).length;
    } else if (element.type !== "parenthetical" && element.type !== "note") {
      speaker = null;
    }
  }

  return [...byName.values()].sort(
    (a, b) => b.dialogueWords - a.dialogueWords || a.name.localeCompare(b.name),
  );
}

/** Title from the title page ("Title:" entry), or null. */
export function scriptTitle(script: ScreenplayScript): string | null {
  const entry = script.titlePage.find(
    (item) => item.key.toLowerCase() === "title",
  );
  const value = entry?.value.replace(/\s*\n\s*/g, " ").trim();
  return value ? value : null;
}
