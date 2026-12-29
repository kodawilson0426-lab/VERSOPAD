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
        // Text after the closer on the same line is real writing, not
        // part of the note/boneyard: keep it as the continuation it is
        // (dialogue inside a dialogue block, action otherwise) instead
        // of silently dropping it.
        const trailing = end === -1 ? "" : body.slice(end + close.length).trim();
        if (trailing) {
          elements.push(
            inDialogue
              ? { type: "dialogue", text: trailing }
              : { type: "action", text: trailing, forced: false },
          );
        }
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

function elementToFountain(
  element: ScreenplayElement,
  afterDialogueBlock = false,
): string {
  switch (element.type) {
    case "scene_heading": {
      const numbered = element.sceneNumber
        ? `${element.text} #${element.sceneNumber}#`
        : element.text;
      // Contiguous after a cue/dialogue block, only the forced form
      // reparses as a heading (plain INT. would read as dialogue).
      return !afterDialogueBlock && isSceneHeadingLine(element.text)
        ? numbered
        : `.${numbered}`;
    }
    case "action": {
      const lines = element.text.split("\n");
      // Re-force only when a line would be misread. The first line is
      // judged at block start with its real neighbour (a following line
      // means an uppercase first line is a cue candidate, not lone
      // action); later lines only need forcing when they carry a hard
      // marker (~ > # = [[ /* === . ! @) that would break the block.
      return lines
        .map((line, index) => {
          if (index === 0) {
            const read = classifyLine(line, {
              previousBlank: true,
              nextBlank: lines.length === 1,
            });
            return read.type === "action" && !read.forced ? line : `!${line}`;
          }
          const read = classifyLine(line, {
            previousBlank: false,
            nextBlank: index === lines.length - 1,
            inDialogue: false,
          });
          return read.type === "action" && !read.forced ? line : `!${line}`;
        })
        .join("\n");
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
      // Same for transitions interrupting a dialogue block: the plain
      // uppercase form reads as dialogue there, "> " always transitions.
      return !afterDialogueBlock && isTransitionLine(element.text)
        ? element.text
        : `> ${element.text}`;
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

/**
 * True when no blank line belongs between elements[index - 1] and
 * elements[index]. Dialogue blocks stay contiguous through notes and
 * boneyard (a blank after an in-dialogue [[note]] would turn the next
 * dialogue line into action on reparse), and hard-marker elements
 * (transition/section/page break/centered) stay attached to a cue or
 * dialogue block they interrupt so the cue is not orphaned into action.
 */
function isContiguousAt(
  elements: readonly ScreenplayElement[],
  index: number,
): boolean {
  if (index <= 0) return false;
  const previous = elements[index - 1];
  const next = elements[index];
  if (previous.type === "section" && next.type === "synopsis") return true;
  // Is `previous` inside a dialogue block? Scan back through block
  // members and zero-print interruptions to the cue.
  const inBlock = (upto: number): boolean => {
    for (let i = upto; i >= 0; i--) {
      const type = elements[i].type;
      if (type === "character") return true;
      if (
        type !== "dialogue" && type !== "parenthetical" &&
        type !== "lyrics" && type !== "note" && type !== "boneyard"
      ) return false;
    }
    return false;
  };
  const prevInBlock = inBlock(index - 1);
  if (
    prevInBlock &&
    (next.type === "dialogue" || next.type === "parenthetical" ||
      next.type === "lyrics" || next.type === "note" ||
      next.type === "boneyard")
  ) return true;
  // Hard markers take the normal blank line, except directly after a
  // bare cue: that blank would orphan the cue into action on reparse.
  // (Cue + parenthetical/note already has a non-blank line after the
  // cue, so the blank is safe there.)
  if (
    previous.type === "character" &&
    (next.type === "transition" || next.type === "centered" ||
      next.type === "section" || next.type === "synopsis" ||
      next.type === "page_break" || next.type === "scene_heading")
  ) return true;
  return false;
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
    const text = elementToFountain(
      element,
      index > 0 && isContiguousAt(script.elements, index) &&
        (element.type === "transition" || element.type === "scene_heading"),
    );
    if (index === 0) {
      body = text;
    } else {
      const separator = isContiguousAt(script.elements, index)
        ? "\n"
        : "\n\n";
      body += separator + text;
    }
  });
  if (body !== "") chunks.push(body);

  return chunks.length === 0 ? "" : `${chunks.join("\n\n")}\n`;
}

// ---------------------------------------------------------------------------
// Pagination estimate (industry format model)
//
// This is an ESTIMATE, clearly labelled as such everywhere it surfaces:
// US Letter, Courier 12pt geometry abstracted to ~55 formatted lines per
// page and per-element column widths in characters (action/scene 60,
// dialogue 33, parenthetical 25, character cue 40, dual-dialogue columns
// ~29). Dialogue split across a page boundary reserves one line at the
// foot for "(MORE)" and one at the next page head for the repeated
// "NAME (CONT'D)" cue, both charged to the line budget. A title page is
// one unnumbered page: reported separately, never counted in script
// pages or runtime. Acts come from Fountain sections ("# Act One");
// per-act runtime is the fractional pages spanned at 1 page ~= 1 minute.
// Real pagination still varies with the rendering app's margins, font
// metrics, revision-page rules and widow control, so page counts are
// reported to the nearest eighth. Notes, boneyard, sections and
// synopses do not print (0 lines); inline [[notes]] and Fountain
// emphasis markers do not print either.
// ---------------------------------------------------------------------------

export const SCREENPLAY_LINES_PER_PAGE = 55;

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
/** Dual dialogue prints side by side in two narrow columns. */
const DUAL_WRAP_WIDTH: Partial<Record<ScreenplayElementType, number>> = {
  dialogue: 29,
  parenthetical: 22,
  lyrics: 29,
  character: 29,
};

/** Text as it prints: inline notes and emphasis markers removed. */
function printableText(element: ScreenplayElement): string {
  let text = element.text;
  if (element.type === "character" && element.extension) {
    text = `${text} ${element.extension}`;
  }
  if (element.type === "scene_heading" && element.sceneNumber) {
    text = `${text} #${element.sceneNumber}#`;
  }
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, "")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** Greedy word wrap: lines a paragraph occupies at `width` columns.
 *  Words longer than the column hard-wrap, as a typesetter would. */
function wrappedLines(text: string, width: number): number {
  let total = 0;
  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line === "") { total += 1; continue; }
    let lines = 1;
    let column = 0;
    for (const word of line.split(/\s+/)) {
      const wordLength = [...word].length;
      if (column === 0) {
        // First word on the line; hard-wrap if it alone overflows.
        const extra = Math.floor((wordLength - 1) / width);
        lines += extra;
        column = wordLength - extra * width;
      } else if (column + 1 + wordLength <= width) {
        column += 1 + wordLength;
      } else {
        lines += 1;
        const extra = Math.floor((wordLength - 1) / width);
        lines += extra;
        column = wordLength - extra * width;
      }
    }
    total += lines;
  }
  return total;
}

function elementLines(element: ScreenplayElement, dualColumn: boolean): number {
  if (
    element.type === "note" || element.type === "boneyard" ||
    element.type === "section" || element.type === "synopsis" ||
    element.type === "page_break"
  ) return 0;
  const width =
    (dualColumn ? DUAL_WRAP_WIDTH[element.type] : undefined) ??
    WRAP_WIDTH[element.type] ?? 60;
  const text = printableText(element);
  return text === "" ? 0 : wrappedLines(text, width);
}

/** Formatted lines an element occupies on the page (notes/boneyard: 0).
 *  A dual-dialogue cue is measured at its narrow column width; use
 *  paginateScreenplay for the side-by-side block height. Continuation
 *  (MORE)/(CONT'D) lines belong to the pagination, not the element, so
 *  they are not counted here. */
export function formattedLineCount(element: ScreenplayElement): number {
  return elementLines(element, element.type === "character" && !!element.dual);
}

/** Scene page-break rule: "flow" packs scenes onto shared pages (with
 *  heading widow control); "new-page" starts every scene heading on a
 *  fresh page (never a blank extra page: the first scene, a scene after
 *  an explicit break, and a scene after an exactly-full page do not
 *  gain one). */
export type ScenePageBreakRule = "flow" | "new-page";

export interface PaginationOptions {
  /** Formatted lines per page (default 55, clamped 20..80). */
  linesPerPage?: number;
  /** Reserve (MORE)/(CONT'D) lines when a speech splits across pages
   *  (default true). False reproduces the pre-K1 estimate exactly. */
  moreContd?: boolean;
  /** Scene page-break rule (default "flow"). */
  scenePageBreak?: ScenePageBreakRule;
  /** Start each act (Fountain section, see isActSection) on a fresh
   *  page (default false; the first act never gains a leading blank). */
  actPageBreak?: boolean;
  /** Title-page entries. One unnumbered page, reported separately and
   *  excluded from script pages/runtime. paginateScript fills this
   *  from the script; paginateScreenplay only sees elements, so pass
   *  it explicitly there. */
  titlePage?: readonly TitlePageEntry[];
}

export interface ElementPlacement {
  elementIndex: number;
  type: ScreenplayElementType;
  /** 1-based script page the element starts on (title page unnumbered). */
  page: number;
  /** Formatted lines already used on that page before this element. */
  lineOffset: number;
  /** Content lines this element occupies (dual blocks share the taller
   *  column; the shorter column reports its own height here).
   *  (MORE)/(CONT'D) lines are pagination overhead, not element lines. */
  formattedLines: number;
  /** True when this element's own lines split across a page boundary
   *  (a cue whose dialogue continues is not itself split). */
  splitAcrossPages: boolean;
}

/** One (MORE)/(CONT'D) pair: a speech column crossing a page boundary. */
export interface DialogueContinuation {
  /** Index of the character cue element. */
  elementIndex: number;
  speaker: string;
  fromPage: number;
  toPage: number;
  moreLabel: "(MORE)";
  /** Repeated cue at the next page head, e.g. "JANE (V.O.) (CONT'D)". */
  contdLabel: string;
  /** Lines charged to the budget: 1 for (MORE) + 1 for the cue. */
  reservedLines: 2;
}

export interface PageContinuationMarker {
  kind: "more" | "contd";
  elementIndex: number;
  speaker: string;
  label: string;
}

export interface ScreenplayPage {
  pageNumber: number;
  /** Element indexes with printed lines on this page, in order. */
  elementIndexes: number[];
  /** Printed lines incl. blank separators and (MORE)/(CONT'D) lines. */
  formattedLines: number;
  remainingLines: number;
  /** (MORE)/(CONT'D) lines charged on this page (dual columns share
   *  one line of height, so this is 0, 1, or 2). */
  continuationLines: number;
  continuationMarkers: PageContinuationMarker[];
}

export interface TitlePageEstimate {
  entryCount: number;
  /** Always 1 in this model, however long the contact block runs. */
  pages: 1;
  /** Industry practice: unnumbered, outside script pages and runtime. */
  countedInScriptPages: false;
  label: string;
}

export interface ActEstimate {
  /** "preamble" is printed material before the first act heading
   *  (e.g. a cold open), included so act runtimes sum honestly. */
  kind: "act" | "preamble";
  /** 1-based act number; 0 for the preamble. */
  index: number;
  label: string;
  /** Index of the act section element; null for the preamble. */
  elementIndex: number | null;
  /** Estimated page the act starts on (1-based, eighth precision). */
  pageEstimate: number;
  /** Fractional pages spanned, nearest eighth (blank pages excluded). */
  estimatedPages: number;
  /** 1 page ~= 1 minute, eighth precision so acts sum to the total. */
  estimatedRuntimeMinutes: number;
  runtimeLabel: string;
  scenes: number;
}

export interface ScreenplayPagination {
  /** Always true: this is a model, not a typeset proof. */
  isEstimate: true;
  /** Human label, e.g. "Estimated 12 3/8 pages · ~12 min (55 lines/page
   *  estimate) · + unnumbered title page". */
  label: string;
  linesPerPage: number;
  moreContd: boolean;
  scenePageBreak: ScenePageBreakRule;
  /** Whole script pages occupied (0 for an empty / non-printing
   *  script; the unnumbered title page is never included). */
  pageCount: number;
  /** Script length in pages to the nearest eighth (industry unit). */
  estimatedPages: number;
  /** estimatedPages + 1 when a title page is present, else the same. */
  totalPagesIncludingTitlePage: number;
  /** Rough screen time: the 1 page ~= 1 minute rule, rounded. The
   *  title page is not screen time and is never included. */
  estimatedRuntimeMinutes: number;
  /** Printed lines incl. blank separators and continuation lines. */
  totalFormattedLines: number;
  pages: ScreenplayPage[];
  placements: ElementPlacement[];
  continuations: DialogueContinuation[];
  titlePage: TitlePageEstimate | null;
  /** Per-act estimates; empty when no act sections are present. */
  acts: ActEstimate[];
}

const ACT_SECTION =
  /^act\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|i{1,3}|iv|vi{0,3}|ix|x)\b/i;
const ACT_SECTION_TITLED = /^act\s*[-–—:]\s*\S/i;

/** True for a Fountain section that heads an act ("# Act One",
 *  "# ACT 2", "## Act II - The Turn"). "Act Break" and sequence
 *  sections are not acts; centered ACT ONE lines are not detected. */
export function isActSection(element: ScreenplayElement): boolean {
  if (element.type !== "section") return false;
  const text = element.text.trim();
  return ACT_SECTION.test(text) || ACT_SECTION_TITLED.test(text);
}

interface SpeakerColumn {
  elementIndex: number;
  speaker: string;
  contdLabel: string;
  /** Line span of this speech column inside its print unit. */
  start: number;
  end: number;
}

interface PrintUnit {
  /** Element indexes in this unit (a speech block, or a dual pair). */
  indexes: number[];
  /** Printed content height in lines (dual pair: taller column).
   *  Continuation lines are added during placement, not here. */
  height: number;
  /** Per-element own heights, parallel to indexes. */
  ownHeights: number[];
  /** Per-element line span inside the unit, parallel to indexes.
   *  Dual columns both start at 0 (side by side). */
  spans: { start: number; end: number }[];
  blankBefore: boolean;
  /** Keep with the next unit's first lines (heading / cue widow control). */
  keepWithNext: boolean;
  /** Splittable prose (action/dialogue/lyrics/centered, long speeches). */
  splittable: boolean;
  pageBreak: boolean;
  kind: "speech" | "dual-speech" | "other";
  /** Speech columns in this unit (1, or 2 for dual dialogue). */
  speakers: SpeakerColumn[];
  /** Cue height a first segment must clear before dialogue lines. */
  cueHeight: number;
  isSceneHeading: boolean;
  isActSection: boolean;
}

const SPEECH_MEMBER: ReadonlySet<ScreenplayElementType> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

function cumulativeSpans(heights: readonly number[]): { start: number; end: number }[] {
  let at = 0;
  return heights.map((height) => {
    const span = { start: at, end: at + height };
    at += height;
    return span;
  });
}

function speakerColumn(
  elements: readonly ScreenplayElement[],
  cueIndex: number,
  start: number,
  end: number,
): SpeakerColumn {
  const cue = elements[cueIndex];
  const printed = printableText(cue);
  return {
    elementIndex: cueIndex,
    speaker: cue.text.trim(),
    contdLabel: /\(CONT'D\)/i.test(printed)
      ? printed
      : `${printed} (CONT'D)`,
    start,
    end,
  };
}

function buildPrintUnits(elements: readonly ScreenplayElement[]): PrintUnit[] {
  const units: PrintUnit[] = [];
  let i = 0;
  while (i < elements.length) {
    const element = elements[i];
    if (element.type === "page_break") {
      units.push({ indexes: [i], height: 0, ownHeights: [0],
        spans: [{ start: 0, end: 0 }], blankBefore: false,
        keepWithNext: false, splittable: false, pageBreak: true,
        kind: "other", speakers: [], cueHeight: 0,
        isSceneHeading: false, isActSection: false });
      i += 1;
      continue;
    }
    if (element.type === "character") {
      // One speech block: cue + its dialogue/parenthetical/lyrics/notes.
      const block = [i];
      let j = i + 1;
      while (j < elements.length && SPEECH_MEMBER.has(elements[j].type)) {
        block.push(j);
        j += 1;
      }
      const dual = !!element.dual;
      const ownHeights = block.map((index) =>
        elementLines(elements[index], dual));
      const height = ownHeights.reduce((a, b) => a + b, 0);
      const previous = units[units.length - 1];
      const previousIsSpeech =
        previous && !previous.pageBreak && previous.kind === "speech";
      if (dual && previousIsSpeech) {
        // Side by side with the previous speech: re-measure that column
        // at dual width too, then the pair is as tall as the taller side.
        const prevOwn = previous.indexes.map((index) =>
          elementLines(elements[index], true));
        const prevHeight = prevOwn.reduce((a, b) => a + b, 0);
        previous.speakers = [
          speakerColumn(elements, previous.indexes[0], 0, prevHeight),
          speakerColumn(elements, i, 0, height),
        ];
        previous.indexes = [...previous.indexes, ...block];
        previous.ownHeights = [...prevOwn, ...ownHeights];
        previous.spans = [
          ...cumulativeSpans(prevOwn),
          ...cumulativeSpans(ownHeights),
        ];
        previous.height = Math.max(prevHeight, height);
        previous.kind = "dual-speech";
        previous.cueHeight = Math.max(prevOwn[0] ?? 0, ownHeights[0] ?? 0);
        previous.splittable = false; // dual columns move together
      } else {
        units.push({ indexes: block, height, ownHeights,
          spans: cumulativeSpans(ownHeights),
          blankBefore: units.length > 0, keepWithNext: true,
          // Short speeches stay together; long ones split across pages
          // with (MORE)/(CONT'D) instead of leaving a gap.
          splittable: height >= 6, pageBreak: false, kind: "speech",
          speakers: [speakerColumn(elements, i, 0, height)],
          cueHeight: ownHeights[0] ?? 0,
          isSceneHeading: false, isActSection: false });
      }
      i = j;
      continue;
    }
    const height = elementLines(element, false);
    units.push({
      indexes: [i], height, ownHeights: [height],
      spans: [{ start: 0, end: height }],
      blankBefore: units.length > 0 && height > 0 &&
        !isContiguousAt(elements, i),
      keepWithNext: element.type === "scene_heading",
      splittable:
        element.type === "action" || element.type === "dialogue" ||
        element.type === "lyrics" || element.type === "centered",
      pageBreak: false, kind: "other", speakers: [], cueHeight: 0,
      isSceneHeading: element.type === "scene_heading",
      isActSection: isActSection(element),
    });
    i += 1;
  }
  // The first printing unit never pays a leading blank separator.
  const firstPrinting = units.find((unit) => unit.height > 0);
  if (firstPrinting) firstPrinting.blankBefore = false;
  return units;
}

function fractionLabel(pages: number): string {
  const whole = Math.floor(pages);
  const eighths = Math.round((pages - whole) * 8);
  if (eighths === 0) return `${whole}`;
  return whole === 0 ? `${eighths}/8` : `${whole} ${eighths}/8`;
}

function roundEighths(value: number): number {
  return Math.round(value * 8) / 8;
}

/**
 * Paginate a script under the industry-format estimate model.
 * Widow control: a scene heading or speech block is not left alone at a
 * page foot when it can move with what follows; long prose splits across
 * pages avoiding a single stranded line when the block allows it, and a
 * split speech charges (MORE)/(CONT'D) lines to the budget, never
 * stranding a parenthetical at a page foot when it can move with its
 * dialogue. Explicit page breaks start a new page (never a blank extra
 * page when the previous page ended exactly full, except a leading
 * break, which deliberately leaves page 1 blank). Pure; the input and
 * its Fountain round-trip are never mutated.
 */
export function paginateScreenplay(
  elements: readonly ScreenplayElement[],
  options: PaginationOptions = {},
): ScreenplayPagination {
  const linesPerPage = Math.min(80, Math.max(20,
    Math.trunc(options.linesPerPage ?? SCREENPLAY_LINES_PER_PAGE) ||
      SCREENPLAY_LINES_PER_PAGE));
  const moreContd = options.moreContd ?? true;
  const scenePageBreak = options.scenePageBreak ?? "flow";
  const actPageBreak = options.actPageBreak ?? false;
  const units = buildPrintUnits(elements);
  const pages: ScreenplayPage[] = [];
  const placements: ElementPlacement[] = elements.map((element, index) => ({
    elementIndex: index, type: element.type, page: 1, lineOffset: 0,
    formattedLines: formattedLineCount(element), splitAcrossPages: false,
  }));
  const placementSet = new Array<boolean>(elements.length).fill(false);
  const continuations: DialogueContinuation[] = [];
  let pageLines = 0;
  let totalFormattedLines = 0;
  let pendingActBreak = false;
  const ensurePage = () => {
    if (pages.length === 0) {
      pages.push({ pageNumber: 1, elementIndexes: [], formattedLines: 0,
        remainingLines: linesPerPage, continuationLines: 0,
        continuationMarkers: [] });
    }
    return pages[pages.length - 1];
  };
  const newPage = () => {
    pages.push({ pageNumber: pages.length + 1, elementIndexes: [],
      formattedLines: 0, remainingLines: linesPerPage,
      continuationLines: 0, continuationMarkers: [] });
    pageLines = 0;
  };
  const addLines = (lines: number) => {
    const page = ensurePage();
    page.formattedLines += lines;
    page.remainingLines = linesPerPage - page.formattedLines;
    pageLines += lines;
    totalFormattedLines += lines;
  };
  const isSpeech = (unit: PrintUnit) => unit.kind !== "other";
  /** Minimum content lines a segment may carry: a first speech segment
   *  needs the cue plus two dialogue lines; later segments and prose
   *  need two lines, so no single line is stranded on either side. */
  const minSegment = (unit: PrintUnit, first: boolean) =>
    first && isSpeech(unit) ? unit.cueHeight + 2 : 2;
  /** Content lines that would land in a segment starting with `room`
   *  lines free (blank separator already counted in `room`), reserving
   *  the (MORE) line and applying widow/parenthetical adjustments. */
  const segmentHere = (
    unit: PrintUnit, segStart: number, remaining: number,
    room: number, first: boolean,
  ): number => {
    const contd = !first && isSpeech(unit) && moreContd ? 1 : 0;
    const avail = room - contd;
    if (remaining <= avail) return remaining;
    let here = avail - (isSpeech(unit) && moreContd ? 1 : 0);
    if (remaining - here === 1 && here > minSegment(unit, first)) here -= 1;
    if (unit.kind === "speech") {
      // Never strand a parenthetical at the page foot (or split one):
      // move it to the next page with its dialogue when room allows.
      const boundary = segStart + here;
      unit.indexes.forEach((index, position) => {
        if (elements[index].type !== "parenthetical") return;
        const span = unit.spans[position];
        if (span.start < boundary && boundary <= span.end &&
            span.start > segStart) {
          const moved = span.start - segStart;
          if (moved >= minSegment(unit, first) && remaining - moved >= 2) {
            here = moved;
          }
        }
      });
    }
    return here;
  };
  const speakersCrossing = (unit: PrintUnit, boundary: number) =>
    unit.speakers.filter(
      (speaker) => speaker.start < boundary && boundary < speaker.end);

  units.forEach((unit, unitIndex) => {
    if (unit.pageBreak) {
      // Start a fresh page unless we are already at a fresh page top
      // with content behind us (previous page ended exactly full or a
      // break just happened): then the break is already satisfied.
      // A leading break deliberately leaves page 1 blank. An explicit
      // break also satisfies a pending act break.
      const atFreshTop = pages.length > 0 && pageLines === 0;
      if (pages.length === 0) { ensurePage(); newPage(); }
      else if (!atFreshTop) newPage();
      pendingActBreak = false;
      const placement = placements[unit.indexes[0]];
      placement.page = pages.length;
      placement.lineOffset = 0;
      placementSet[unit.indexes[0]] = true;
      return;
    }
    if (unit.height === 0) {
      const page = ensurePage();
      const placement = placements[unit.indexes[0]];
      placement.page = page.pageNumber;
      placement.lineOffset = pageLines;
      placement.formattedLines = 0;
      placementSet[unit.indexes[0]] = true;
      if (unit.isActSection && actPageBreak) pendingActBreak = true;
      return;
    }
    ensurePage();
    // Forced breaks: only off a page that already carries print, so
    // the first scene/act and post-break scenes gain no blank page.
    const pageHasPrint = pages[pages.length - 1].formattedLines > 0;
    if (pendingActBreak) {
      if (pageHasPrint) newPage();
      pendingActBreak = false;
    } else if (scenePageBreak === "new-page" && unit.isSceneHeading &&
        pageHasPrint) {
      newPage();
    }
    let blank = unit.blankBefore && pageLines > 0 ? 1 : 0;
    const next = units[unitIndex + 1];
    // Lines that must stay with this unit: its own height (capped) plus,
    // for headings, the first lines of what follows.
    let keepLines = unit.height;
    if (unit.keepWithNext && next && !next.pageBreak && next.height > 0 &&
        unit.isSceneHeading) {
      keepLines = unit.height + Math.min(2, next.height);
    }
    const fitsWhole = pageLines + blank + unit.height <= linesPerPage;
    if (!fitsWhole || (unit.keepWithNext &&
        pageLines + blank + keepLines > linesPerPage &&
        keepLines <= linesPerPage && pageLines > 0)) {
      const here = segmentHere(
        unit, 0, unit.height, linesPerPage - pageLines - blank, true);
      const canSplit = unit.splittable &&
        here >= minSegment(unit, true) && unit.height - here >= 2;
      if (!canSplit && pageLines > 0) {
        newPage();
        blank = 0;
      }
    }
    if (blank > 0) addLines(blank);
    // Place, splitting long prose/speeches across pages when needed.
    let segStart = 0;
    let remaining = unit.height;
    let firstSegment = true;
    const boundaries: number[] = [];
    while (remaining > 0) {
      const room = linesPerPage - pageLines;
      if (room <= 0) { newPage(); continue; }
      const here = segmentHere(unit, segStart, remaining, room, firstSegment);
      if (here < 1) { newPage(); continue; }
      const page = ensurePage();
      const contdSpeakers = !firstSegment && isSpeech(unit) && moreContd
        ? speakersCrossing(unit, segStart)
        : [];
      if (contdSpeakers.length > 0) {
        for (const speaker of contdSpeakers) {
          page.continuationMarkers.push({
            kind: "contd", elementIndex: speaker.elementIndex,
            speaker: speaker.speaker, label: speaker.contdLabel,
          });
        }
        page.continuationLines += 1; // dual cues share the line height
        addLines(1);
      }
      const contentOffset = pageLines;
      unit.indexes.forEach((index, position) => {
        const span = unit.spans[position];
        const placement = placements[index];
        const intersects = span.start < segStart + here && segStart < span.end;
        if (!placementSet[index] &&
            (intersects ||
              (span.start === span.end && span.start <= segStart + here))) {
          placement.page = page.pageNumber;
          placement.lineOffset = Math.min(
            contentOffset + Math.max(0, span.start - segStart),
            linesPerPage);
          placement.formattedLines = unit.ownHeights[position];
          placementSet[index] = true;
        }
        if (intersects && unit.ownHeights[position] > 0 &&
            !page.elementIndexes.includes(index)) {
          page.elementIndexes.push(index);
        }
      });
      addLines(here);
      segStart += here;
      remaining -= here;
      firstSegment = false;
      if (remaining > 0) {
        boundaries.push(segStart);
        if (isSpeech(unit) && moreContd) {
          const moreSpeakers = speakersCrossing(unit, segStart);
          for (const speaker of moreSpeakers) {
            page.continuationMarkers.push({
              kind: "more", elementIndex: speaker.elementIndex,
              speaker: speaker.speaker, label: "(MORE)",
            });
            continuations.push({
              elementIndex: speaker.elementIndex,
              speaker: speaker.speaker,
              fromPage: page.pageNumber,
              toPage: page.pageNumber + 1,
              moreLabel: "(MORE)",
              contdLabel: speaker.contdLabel,
              reservedLines: 2,
            });
          }
          if (moreSpeakers.length > 0) {
            page.continuationLines += 1;
            addLines(1);
          }
        }
        newPage();
      }
    }
    unit.indexes.forEach((index, position) => {
      const span = unit.spans[position];
      if (boundaries.some(
        (boundary) => span.start < boundary && boundary < span.end)) {
        placements[index].splitAcrossPages = true;
      }
    });
  });

  // Drop a trailing page left empty by a final page break / zero units,
  // but keep deliberately blanked leading pages (they have a successor).
  while (pages.length > 1 &&
      pages[pages.length - 1].elementIndexes.length === 0 &&
      pages[pages.length - 1].formattedLines === 0) {
    pages.pop();
  }
  const printing = pages.some((page) => page.formattedLines > 0);
  const pageCount = printing ? pages.length : 0;
  const lastPageLines = printing ? pages[pages.length - 1].formattedLines : 0;
  const fractional = pageCount === 0
    ? 0
    : (pageCount - 1) + lastPageLines / linesPerPage;
  const estimatedPages = pageCount === 0
    ? 0
    : Math.max(0.125, roundEighths(fractional));
  const estimatedRuntimeMinutes = Math.round(estimatedPages);
  const titleEntries = (options.titlePage ?? []).filter(
    (entry) => entry.key.trim() !== "" || entry.value.trim() !== "");
  const titlePage: TitlePageEstimate | null = titleEntries.length === 0
    ? null
    : {
        entryCount: titleEntries.length,
        pages: 1,
        countedInScriptPages: false,
        label: "Title page: 1 unnumbered page " +
          "(not counted in script pages or runtime)",
      };
  return {
    isEstimate: true,
    label: (pageCount === 0
      ? "Estimated 0 pages"
      : `Estimated ${fractionLabel(estimatedPages)} ` +
        `page${estimatedPages <= 1 ? "" : "s"}` +
        ` · ${estimatedRuntimeMinutes < 1 ? "under 1 min" : `~${estimatedRuntimeMinutes} min`}` +
        ` (${linesPerPage} lines/page estimate)`) +
      (titlePage ? " · + unnumbered title page" : ""),
    linesPerPage,
    moreContd,
    scenePageBreak,
    pageCount,
    estimatedPages,
    totalPagesIncludingTitlePage: estimatedPages + (titlePage ? 1 : 0),
    estimatedRuntimeMinutes,
    totalFormattedLines,
    pages: printing ? pages : [],
    placements,
    continuations,
    titlePage,
    acts: estimateActs(elements, placements, fractional, linesPerPage),
  };
}

/** Per-act page/runtime estimates from act sections. Act spans run
 *  from the first printed element after the heading to the first
 *  printed element of the next act (or script end), so blank remainder
 *  from a forced break is charged to the act before it and deliberate
 *  blank pages are not screen time. */
function estimateActs(
  elements: readonly ScreenplayElement[],
  placements: readonly ElementPlacement[],
  scriptEnd: number,
  linesPerPage: number,
): ActEstimate[] {
  const actIndexes = elements
    .map((element, index) => (isActSection(element) ? index : -1))
    .filter((index) => index >= 0);
  if (actIndexes.length === 0) return [];
  const positionOf = (elementIndex: number): number => {
    const placement = placements[elementIndex];
    return (placement.page - 1) + placement.lineOffset / linesPerPage;
  };
  const firstPrintedFrom = (from: number): number | null => {
    for (let index = from; index < elements.length; index++) {
      if (placements[index].formattedLines > 0) return index;
    }
    return null;
  };
  const starts = actIndexes.map((elementIndex) => {
    const first = firstPrintedFrom(elementIndex + 1);
    return first === null ? scriptEnd : positionOf(first);
  });
  const sceneCount = (from: number, to: number) =>
    elements.slice(from, to)
      .filter((element) => element.type === "scene_heading").length;
  const make = (
    kind: ActEstimate["kind"], index: number, label: string,
    elementIndex: number | null, start: number, end: number,
    fromElement: number, toElement: number,
  ): ActEstimate => {
    const spanned = Math.max(0, end - start);
    const estimatedPages = spanned === 0
      ? 0
      : Math.max(0.125, roundEighths(spanned));
    return {
      kind, index, label, elementIndex,
      pageEstimate: 1 + roundEighths(start),
      estimatedPages,
      estimatedRuntimeMinutes: estimatedPages,
      runtimeLabel: estimatedPages === 0
        ? "0 min"
        : `~${fractionLabel(estimatedPages)} min`,
      scenes: sceneCount(fromElement, toElement),
    };
  };
  const acts: ActEstimate[] = [];
  const firstPrinted = firstPrintedFrom(0);
  if (firstPrinted !== null && firstPrinted < actIndexes[0]) {
    acts.push(make(
      "preamble", 0, `Before ${elements[actIndexes[0]].text.trim()}`,
      null, positionOf(firstPrinted), starts[0], 0, actIndexes[0]));
  }
  actIndexes.forEach((elementIndex, position) => {
    acts.push(make(
      "act", position + 1, elements[elementIndex].text.trim(),
      elementIndex, starts[position],
      starts[position + 1] ?? scriptEnd,
      elementIndex, actIndexes[position + 1] ?? elements.length));
  });
  return acts;
}

/** Paginate a whole script: title page and acts included in the
 *  estimate (title page reported separately, never in runtime). */
export function paginateScript(
  script: ScreenplayScript,
  options: PaginationOptions = {},
): ScreenplayPagination {
  return paginateScreenplay(script.elements, {
    ...options,
    titlePage: options.titlePage ?? script.titlePage,
  });
}

/** Estimated script page count, nearest eighth (title page excluded). */
export function estimatePages(
  elements: readonly ScreenplayElement[],
  options: PaginationOptions = {},
): number {
  return paginateScreenplay(elements, options).estimatedPages;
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

export function extractScenes(
  script: ScreenplayScript,
  options: PaginationOptions = {},
): SceneInfo[] {
  const scenes: SceneInfo[] = [];
  const headingIndexes = script.elements
    .map((element, index) => (element.type === "scene_heading" ? index : -1))
    .filter((index) => index >= 0);

  // Script pages only: the unnumbered title page never shifts scenes.
  const pagination = paginateScript(script, options);
  const positionOf = (elementIndex: number): number => {
    const placement = pagination.placements[elementIndex];
    if (!placement) return 0;
    return (placement.page - 1) +
      placement.lineOffset / pagination.linesPerPage;
  };
  const scriptEnd = pagination.pageCount === 0
    ? 0
    : (pagination.pageCount - 1) +
      pagination.pages[pagination.pages.length - 1].formattedLines /
        pagination.linesPerPage;
  headingIndexes.forEach((elementIndex, position) => {
    const element = script.elements[elementIndex];
    const end = headingIndexes[position + 1] ?? script.elements.length;
    const sceneElements = script.elements.slice(elementIndex, end);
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
      pageEstimate: (() => {
        const start = positionOf(elementIndex);
        const rounded = Math.round(start * 8) / 8;
        return 1 + rounded;
      })(),
      lengthPages: Math.max(0.125, Math.round(
        ((headingIndexes[position + 1] !== undefined
          ? positionOf(headingIndexes[position + 1])
          : scriptEnd) - positionOf(elementIndex)) * 8) / 8),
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
