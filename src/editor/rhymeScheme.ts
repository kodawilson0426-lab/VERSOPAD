// VersoPad rhyme scheme overlay model (wave 9 lane 4).
//
// Pure functions only: no DOM, no React, no ProseMirror. This is the
// per-line gutter model that sits on top of rhymeColor.ts families:
// rhymeColor decides what a family looks like (slot, pattern, letter,
// intensity); this module decides what each *line* shows in the scheme
// gutter — one entry per line, blank lines included, so the overlay
// aligns 1:1 with the document without the integrator re-deriving
// stanza boundaries, slant marks, or singleton/unmatched states.
//
// Semantics (deliberate, and tested):
//  - The scheme letter comes from the line's END rhyme only. Internal
//    rhymes never consume a scheme letter and never override the end
//    letter; they are exposed separately per line (`internal`) for a
//    secondary marker row.
//  - Slant is marked per line, not per family: a family that lands
//    perfect on line 1 and slant on line 3 renders "A" then "A′"
//    (prime, U+2032). Slant kinds are slant/assonance/consonance.
//    "near" (voicing pair) is its own quality and is unmarked by
//    default; `nearAsSlant` opts it into the prime. The plain scheme
//    string never carries primes, so form classification and scheme
//    comparison stay structural; `displayScheme` carries them.
//  - Stanza reset is the default (traditional scheme notation, and
//    rhymeColor §2.5 resets per section): letters restart at A in
//    every stanza, the same family may take a different letter in a
//    later stanza, and different families in different stanzas may
//    share a letter. `reset: "continuous"` keeps one letter sequence
//    across the whole document (sonnet/poem setting): a family keeps
//    its letter wherever it returns.
//  - When the caller passes rhymeColor `assignments`, slot/pattern/
//    dimmed are taken from them verbatim in both modes (color stays
//    consistent with the legend), and in continuous mode the letter
//    is too. In stanza-reset mode the letter is stanza-local by
//    definition, so it is re-derived per stanza while color is not.
//    Without assignments, families are derived from the end spans
//    only (assignFamilies over end spans), so scheme letters are
//    compact — an internal-only family gets no letter/slot until the
//    caller passes full assignments.
//  - Unmatched end lines show "–" (ABCB must stay visible, §2.5).
//    Identical-word endings and eye rhymes are not rhymes: they get
//    no letter ("–"), with `status` distinguishing "identical" from
//    plain "unmatched" so the UI can chip the repeated word. A family
//    that occurs once in scope still gets its letter (ABCB
//    convention) but its status is "singleton" and it does not count
//    as a rhymed line.
//  - Blank lines are gutter rows too: display "", status "blank",
//    excluded from scheme strings. Blank lines also imply stanza
//    breaks (first content line after a blank run starts a stanza),
//    unless that would create a leading empty stanza.

import {
  KIND_INTENSITY,
  RHYME_PATTERNS,
  assignFamilies,
  classifyScheme,
  schemeLetter,
  type FamilyAssignment,
  type RhymeMatchKind,
  type RhymeSpanInput,
  type UnderlinePattern,
} from "./rhymeColor";

/** Prime appended to a slant line's letter in display strings. */
export const DEFAULT_SLANT_MARKER = "′";
/** Gutter mark for a line with no end rhyme (matches rhymeColor). */
export const UNMATCHED_MARKER = "–";

/** Kinds rendered as slant (prime-marked) in the scheme gutter. */
export const SLANT_KINDS: readonly RhymeMatchKind[] = [
  "slant",
  "assonance",
  "consonance",
];

export function isSlantKind(kind: RhymeMatchKind): boolean {
  return kind === "slant" || kind === "assonance" || kind === "consonance";
}

/** How exact a line's end rhyme is, for marker/label decisions. */
export type SchemeQuality = "exact" | "near" | "slant" | "none";

export function qualityForKind(kind: RhymeMatchKind): SchemeQuality {
  switch (kind) {
    case "perfect":
    case "multisyllabic":
      return "exact";
    case "near":
      return "near";
    case "slant":
    case "assonance":
    case "consonance":
      return "slant";
    case "identical":
    case "eye":
      return "none";
  }
}

/**
 * "stanza" (default): letters restart at A every stanza.
 * "continuous": one letter sequence for the whole document; a family
 * keeps its letter across stanzas.
 */
export type SchemeResetMode = "stanza" | "continuous";

export type SchemeLineStatus =
  | "rhymed" // end family occurs ≥2 times in scope
  | "singleton" // lettered, but the family occurs once in scope
  | "identical" // end word repeated verbatim — chip, not a rhyme
  | "unmatched" // no end rhyme (including eye rhyme)
  | "blank"; // blank separator line

export interface RhymeSchemeOptions {
  /**
   * Total gutter rows. Defaults to one past the last span line.
   * Pad this to the document's line count so trailing unmatched
   * lines still get rows.
   */
  lineCount?: number;
  /**
   * Lines that begin a new stanza (line 0 always begins stanza 0).
   * Unsorted/duplicate/out-of-range entries are ignored.
   */
  stanzaStarts?: readonly number[];
  /**
   * Blank separator lines. They render as empty gutter rows and
   * imply a stanza break before the next content line.
   */
  blankLines?: readonly number[];
  /** Letter reset behavior. Default "stanza". */
  reset?: SchemeResetMode;
  /**
   * rhymeColor family assignments for slot/pattern/dimmed (both
   * modes) and letters (continuous mode). Pass the editor's live
   * assignment so gutter, legend, and underlines agree.
   */
  assignments?: readonly FamilyAssignment[];
  /** Append the slant prime in display strings. Default true. */
  markSlant?: boolean;
  /** Marker appended to slant lines. Default "′". */
  slantMarker?: string;
  /** Also prime-mark "near" lines. Default false. */
  nearAsSlant?: boolean;
  /** Gutter mark for unmatched/identical lines. Default "–". */
  unmatchedMarker?: string;
  /** Collect internal-rhyme marks per line. Default true. */
  includeInternal?: boolean;
}

/** One internal rhyme on a line — secondary marker, never the letter. */
export interface SchemeInternalMark {
  familyId: string;
  /** Scheme letter when the family is lettered in scope, else null. */
  letter: string | null;
  /** Letter + slant prime when marked; "" when unlettered. */
  display: string;
  kind: RhymeMatchKind;
  slant: boolean;
  quality: SchemeQuality;
  slot: number | null;
  pattern: UnderlinePattern | null;
  startChar: number;
  endChar: number;
  word: string | null;
}

export interface SchemeLine {
  line: number;
  stanzaIndex: number;
  /** 0-based index among the stanza's non-blank lines; null if blank. */
  lineInStanza: number | null;
  status: SchemeLineStatus;
  /** Scheme letter, or null for blank/unmatched/identical lines. */
  letter: string | null;
  /** Gutter text: "A", "A′", "–", or "" for blank lines. */
  display: string;
  familyId: string | null;
  /** Kind of the chosen end span, or null when there is none. */
  kind: RhymeMatchKind | null;
  quality: SchemeQuality;
  slant: boolean;
  /** Palette slot from the family assignment; null when dimmed/none. */
  slot: number | null;
  pattern: UnderlinePattern | null;
  dimmed: boolean;
  word: string | null;
  /**
   * All lines in scope sharing this line's family, ascending,
   * including this line. The same array instance is shared by every
   * line of the group (treat as read-only) so a long monorhyme does
   * not materialize a quadratic copy per line. Empty when unlettered.
   */
  rhymeGroup: readonly number[];
  /** 1-based occurrence of the family in scope; 0 when unlettered. */
  occurrence: number;
  isFirstOccurrence: boolean;
  internal: SchemeInternalMark[];
}

export interface SchemeStanza {
  index: number;
  /** First line of the stanza range (may be a blank separator). */
  startLine: number;
  /** Exclusive end of the stanza range. */
  endLine: number;
  /** Non-blank lines in the stanza. */
  lineCount: number;
  /** Plain scheme, e.g. "ABAB" / "ABCB" ("–" = unmatched). */
  scheme: string;
  /** Scheme with slant primes, e.g. "AB′AB′". */
  displayScheme: string;
  /** Recognized form ("alternating rhyme (ABAB)", …) or null. */
  form: string | null;
  /** Distinct end families lettered in this stanza. */
  familyCount: number;
  rhymedLines: number;
  slantLines: number;
  unmatchedLines: number;
}

export interface RhymeSchemeOverlay {
  /** One entry per line, 0..lineCount-1 — the gutter rows. */
  lines: SchemeLine[];
  stanzas: SchemeStanza[];
  reset: SchemeResetMode;
  /** Plain scheme; stanzas joined with " / ", e.g. "ABAB / AABB". */
  scheme: string;
  /** Display scheme with slant primes, stanzas joined with " / ". */
  displayScheme: string;
  /**
   * Whole-document form. Only meaningful for a single stanza or in
   * continuous mode; null for multi-stanza reset overlays (read each
   * stanza's `form` instead).
   */
  form: string | null;
  /**
   * Lettered families in scope: distinct families in continuous
   * mode; per-stanza families summed in reset mode (the same family
   * lettered in two stanzas counts twice, as it holds two letters).
   */
  familyCount: number;
  /** Distinct end familyIds across the document, regardless of scope. */
  distinctFamilies: number;
  rhymedLines: number;
  slantLines: number;
  nearLines: number;
  /** Non-blank lines with no letter (includes identical endings). */
  unmatchedLines: number;
  identicalLines: number;
}

/** Indexes of blank (empty/whitespace-only) lines. */
export function blankLineIndexes(lines: readonly string[]): number[] {
  const blanks: number[] = [];
  lines.forEach((text, index) => {
    if (text.trim() === "") blanks.push(index);
  });
  return blanks;
}

/**
 * Stanza-start lines implied by blank separators: the first content
 * line after a blank run, excluding the document's first content
 * line (leading blanks do not create an empty first stanza).
 */
export function stanzaStartsFromBlankLines(
  lines: readonly string[],
): number[] {
  const starts: number[] = [];
  let seenContent = false;
  let afterBlank = false;
  lines.forEach((text, index) => {
    if (text.trim() === "") {
      afterBlank = true;
      return;
    }
    if (seenContent && afterBlank) starts.push(index);
    seenContent = true;
    afterBlank = false;
  });
  return starts;
}

function sanitizeLineIndexes(
  values: readonly number[] | undefined,
  lineCount: number,
): Set<number> {
  const out = new Set<number>();
  for (const value of values ?? []) {
    if (Number.isInteger(value) && value >= 0 && value < lineCount) {
      out.add(value);
    }
  }
  return out;
}

function spanStrength(span: RhymeSpanInput): number {
  if (span.strength !== undefined && Number.isFinite(span.strength)) {
    return Math.min(1, Math.max(0, span.strength));
  }
  return KIND_INTENSITY[span.kind];
}

function isRhymeSpan(span: RhymeSpanInput): boolean {
  return (
    span.familyId !== null &&
    span.familyId !== undefined &&
    span.kind !== "identical" &&
    span.kind !== "eye"
  );
}

/** Inverse of rhymeColor.schemeLetter: "A"→0, "Z"→25, "AA"→26. */
function letterIndexOf(letter: string): number {
  let index = 0;
  for (const ch of letter) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

/**
 * Build the scheme overlay for a document's rhyme spans.
 *
 * Spans outside `lineCount` (or with non-integer lines) are ignored —
 * a stale analyzer result must not shift the gutter. The end span
 * chosen per line is the strongest end rhyme; ties go to the
 * endmost span (largest endChar, then startChar), because the scheme
 * describes how the line *ends*.
 */
export function buildRhymeSchemeOverlay(
  spans: readonly RhymeSpanInput[],
  options: RhymeSchemeOptions = {},
): RhymeSchemeOverlay {
  const reset = options.reset ?? "stanza";
  if (reset !== "stanza" && reset !== "continuous") {
    throw new Error(`unknown scheme reset mode: ${String(reset)}`);
  }
  const markSlant = options.markSlant ?? true;
  const slantMarker = options.slantMarker ?? DEFAULT_SLANT_MARKER;
  const nearAsSlant = options.nearAsSlant ?? false;
  const unmatchedMarker = options.unmatchedMarker ?? UNMATCHED_MARKER;
  const includeInternal = options.includeInternal ?? true;

  let lineCount: number;
  if (options.lineCount !== undefined) {
    if (!Number.isInteger(options.lineCount) || options.lineCount < 0) {
      throw new RangeError(
        `lineCount must be a non-negative integer: ${options.lineCount}`,
      );
    }
    lineCount = options.lineCount;
  } else {
    lineCount = 0;
    for (const span of spans) {
      if (Number.isInteger(span.line) && span.line >= 0) {
        lineCount = Math.max(lineCount, span.line + 1);
      }
    }
  }

  const blankSet = sanitizeLineIndexes(options.blankLines, lineCount);
  const startSet = sanitizeLineIndexes(options.stanzaStarts, lineCount);
  startSet.delete(0);
  // Blank separators imply a break before the next content line,
  // unless no content precedes it (leading blanks, first stanza).
  let seenContent = false;
  let afterBlank = false;
  for (let line = 0; line < lineCount; line++) {
    if (blankSet.has(line)) {
      afterBlank = true;
      continue;
    }
    if (seenContent && afterBlank) startSet.add(line);
    seenContent = true;
    afterBlank = false;
  }
  const stanzaStarts = [...startSet].sort((a, b) => a - b);
  // Precomputed per line: a starts-scan per line is O(lines × stanzas).
  const stanzaIndexByLine = new Array<number>(lineCount).fill(0);
  {
    let index = 0;
    let nextStart = 0;
    for (let line = 0; line < lineCount; line++) {
      while (
        nextStart < stanzaStarts.length &&
        stanzaStarts[nextStart] <= line
      ) {
        index++;
        nextStart++;
      }
      stanzaIndexByLine[line] = index;
    }
  }
  const stanzaIndexOf = (line: number): number => stanzaIndexByLine[line];

  // --- pick end span per line; collect identical + internal --------
  const valid = spans.filter(
    (span) =>
      Number.isInteger(span.line) && span.line >= 0 && span.line < lineCount,
  );
  const endByLine = new Map<number, RhymeSpanInput>();
  const identicalByLine = new Map<number, RhymeSpanInput>();
  const internalByLine = new Map<number, RhymeSpanInput[]>();
  for (const span of valid) {
    const position = span.position ?? "end";
    if (position === "internal") {
      if (!includeInternal || !isRhymeSpan(span)) continue;
      const list = internalByLine.get(span.line) ?? [];
      const duplicate = list.some(
        (s) =>
          String(s.familyId) === String(span.familyId) &&
          s.startChar === span.startChar &&
          s.endChar === span.endChar &&
          s.kind === span.kind,
      );
      if (!duplicate) list.push(span);
      internalByLine.set(span.line, list);
      continue;
    }
    if (span.kind === "identical") {
      if (!identicalByLine.has(span.line)) identicalByLine.set(span.line, span);
      continue;
    }
    if (!isRhymeSpan(span)) continue;
    const existing = endByLine.get(span.line);
    if (
      !existing ||
      spanStrength(span) > spanStrength(existing) ||
      (spanStrength(span) === spanStrength(existing) &&
        (span.endChar > existing.endChar ||
          (span.endChar === existing.endChar &&
            span.startChar > existing.startChar)))
    ) {
      endByLine.set(span.line, span);
    }
  }
  for (const list of internalByLine.values()) {
    list.sort((a, b) => a.startChar - b.startChar || a.endChar - b.endChar);
  }

  // --- family assignments (slot/pattern/dimmed, continuous letter) -
  const endSpans = [...endByLine.values()];
  const assignmentList =
    options.assignments ?? assignFamilies(endSpans);
  const assignmentByFamily = new Map(
    assignmentList.map((a) => [a.familyId, a]),
  );

  // --- letters ------------------------------------------------------
  // letterByScopeFamily: key is familyId (continuous) or
  // `${stanzaIndex}:${familyId}` (reset). Allocated in line order so
  // letters follow first end-appearance within their scope.
  const letterByScopeFamily = new Map<string, string>();
  const usedContinuousLetters = new Set(
    assignmentList.map((a) => a.letter),
  );
  let nextContinuousIndex = 0;
  const letterCountByStanza = new Map<number, number>();
  const scopeKey = (stanzaIndex: number, familyId: string): string =>
    reset === "continuous" ? familyId : `${stanzaIndex}:${familyId}`;

  const letterFor = (stanzaIndex: number, familyId: string): string => {
    const key = scopeKey(stanzaIndex, familyId);
    const existing = letterByScopeFamily.get(key);
    if (existing) return existing;
    let letter: string;
    if (reset === "continuous") {
      const assigned = assignmentByFamily.get(familyId)?.letter;
      if (assigned) {
        letter = assigned;
      } else {
        // Family missing from supplied assignments (stale): take the
        // lowest never-used letter rather than stealing a live one.
        while (usedContinuousLetters.has(schemeLetter(nextContinuousIndex))) {
          nextContinuousIndex++;
        }
        letter = schemeLetter(nextContinuousIndex);
        usedContinuousLetters.add(letter);
        nextContinuousIndex++;
      }
    } else {
      const inStanza = letterCountByStanza.get(stanzaIndex) ?? 0;
      letterCountByStanza.set(stanzaIndex, inStanza + 1);
      letter = schemeLetter(inStanza);
    }
    letterByScopeFamily.set(key, letter);
    return letter;
  };

  // First pass in line order allocates letters; also group lines by
  // scope-family for rhymeGroup / singleton / occurrence.
  const groupByScopeFamily = new Map<string, number[]>();
  const letterByLine = new Map<number, string>();
  for (let line = 0; line < lineCount; line++) {
    if (blankSet.has(line)) continue;
    const end = endByLine.get(line);
    if (!end) continue;
    const familyId = String(end.familyId);
    const stanzaIndex = stanzaIndexOf(line);
    letterByLine.set(line, letterFor(stanzaIndex, familyId));
    const key = scopeKey(stanzaIndex, familyId);
    const group = groupByScopeFamily.get(key) ?? [];
    group.push(line);
    groupByScopeFamily.set(key, group);
  }

  const displayFor = (
    letter: string,
    kind: RhymeMatchKind,
  ): string => {
    const marked =
      markSlant &&
      (isSlantKind(kind) || (nearAsSlant && kind === "near"));
    return marked ? `${letter}${slantMarker}` : letter;
  };

  // --- per-line rows -------------------------------------------------
  const lines: SchemeLine[] = [];
  const lineInStanzaCounters = new Map<number, number>();
  const occurrenceCounters = new Map<string, number>();
  let rhymedLines = 0;
  let slantLines = 0;
  let nearLines = 0;
  let unmatchedLines = 0;
  let identicalLines = 0;

  for (let line = 0; line < lineCount; line++) {
    const stanzaIndex = stanzaIndexOf(line);
    const blank = blankSet.has(line);
    let lineInStanza: number | null = null;
    if (!blank) {
      lineInStanza = lineInStanzaCounters.get(stanzaIndex) ?? 0;
      lineInStanzaCounters.set(stanzaIndex, lineInStanza + 1);
    }

    const internal: SchemeInternalMark[] = (
      internalByLine.get(line) ?? []
    ).map((span) => {
      const familyId = String(span.familyId);
      // Internal letter only when the family is lettered in scope:
      // reset mode looks in this stanza's end letters; continuous
      // mode may use the assignment letter for internal-only families.
      let letter: string | null = null;
      if (reset === "continuous") {
        letter =
          letterByScopeFamily.get(familyId) ??
          assignmentByFamily.get(familyId)?.letter ??
          null;
      } else {
        letter =
          letterByScopeFamily.get(`${stanzaIndex}:${familyId}`) ?? null;
      }
      const assignment = assignmentByFamily.get(familyId);
      return {
        familyId,
        letter,
        display: letter ? displayFor(letter, span.kind) : "",
        kind: span.kind,
        slant: isSlantKind(span.kind),
        quality: qualityForKind(span.kind),
        slot: assignment?.slot ?? null,
        pattern: assignment?.pattern ?? null,
        startChar: span.startChar,
        endChar: span.endChar,
        word: span.word ?? null,
      };
    });

    if (blank) {
      lines.push({
        line,
        stanzaIndex,
        lineInStanza,
        status: "blank",
        letter: null,
        display: "",
        familyId: null,
        kind: null,
        quality: "none",
        slant: false,
        slot: null,
        pattern: null,
        dimmed: false,
        word: null,
        rhymeGroup: [],
        occurrence: 0,
        isFirstOccurrence: false,
        internal: [],
      });
      continue;
    }

    const end = endByLine.get(line);
    if (!end) {
      const identical = identicalByLine.get(line);
      unmatchedLines++;
      if (identical) identicalLines++;
      lines.push({
        line,
        stanzaIndex,
        lineInStanza,
        status: identical ? "identical" : "unmatched",
        letter: null,
        display: unmatchedMarker,
        familyId: identical?.familyId != null ? String(identical.familyId) : null,
        kind: identical ? "identical" : null,
        quality: "none",
        slant: false,
        slot: null,
        pattern: null,
        dimmed: false,
        word: identical?.word ?? null,
        rhymeGroup: [],
        occurrence: 0,
        isFirstOccurrence: false,
        internal,
      });
      continue;
    }

    const familyId = String(end.familyId);
    const letter = letterByLine.get(line) as string;
    const key = scopeKey(stanzaIndex, familyId);
    const group = groupByScopeFamily.get(key) ?? [line];
    const occurrence = (occurrenceCounters.get(key) ?? 0) + 1;
    occurrenceCounters.set(key, occurrence);
    const assignment = assignmentByFamily.get(familyId);
    const slant = isSlantKind(end.kind);
    if (group.length > 1) rhymedLines++;
    if (slant) slantLines++;
    if (end.kind === "near") nearLines++;
    lines.push({
      line,
      stanzaIndex,
      lineInStanza,
      status: group.length > 1 ? "rhymed" : "singleton",
      letter,
      display: displayFor(letter, end.kind),
      familyId,
      kind: end.kind,
      quality: qualityForKind(end.kind),
      slant,
      slot: assignment?.slot ?? null,
      pattern:
        assignment?.pattern ??
        RHYME_PATTERNS[letterIndexOf(letter) % RHYME_PATTERNS.length],
      dimmed: assignment?.dimmed ?? false,
      word: end.word ?? null,
      rhymeGroup: group,
      occurrence,
      isFirstOccurrence: occurrence === 1,
      internal,
    });
  }

  // --- stanza summaries ----------------------------------------------
  const boundaries = [0, ...stanzaStarts, lineCount];
  const stanzas: SchemeStanza[] = [];
  for (let index = 0; index + 1 < boundaries.length; index++) {
    const startLine = boundaries[index];
    const endLine = boundaries[index + 1];
    if (lineCount === 0) break;
    const rows = lines
      .slice(startLine, endLine)
      .filter((row) => row.status !== "blank");
    const plainLetters = rows.map((row) => row.letter ?? UNMATCHED_MARKER);
    stanzas.push({
      index,
      startLine,
      endLine,
      lineCount: rows.length,
      scheme: plainLetters.join(""),
      displayScheme: rows.map((row) => row.display).join(""),
      form: classifyScheme(plainLetters),
      familyCount: new Set(
        rows.map((row) => row.familyId).filter((id) => id !== null),
      ).size,
      rhymedLines: rows.filter((row) => row.status === "rhymed").length,
      slantLines: rows.filter((row) => row.slant).length,
      unmatchedLines: rows.filter((row) => row.letter === null).length,
    });
  }

  const nonEmptyStanzas = stanzas.filter((s) => s.lineCount > 0);
  const plainAll = lines
    .filter((row) => row.status !== "blank")
    .map((row) => row.letter ?? UNMATCHED_MARKER);

  return {
    lines,
    stanzas,
    reset,
    scheme: nonEmptyStanzas.map((s) => s.scheme).join(" / "),
    displayScheme: nonEmptyStanzas.map((s) => s.displayScheme).join(" / "),
    form:
      reset === "continuous" || nonEmptyStanzas.length <= 1
        ? classifyScheme(plainAll)
        : null,
    familyCount: groupByScopeFamily.size,
    distinctFamilies: new Set(endSpans.map((s) => String(s.familyId))).size,
    rhymedLines,
    slantLines,
    nearLines,
    unmatchedLines,
    identicalLines,
  };
}

/**
 * Overlay for document lines + spans: lineCount and blank separators
 * are derived from the text (explicit options still win/merge —
 * `blankLines` in options replaces the derived set, `stanzaStarts`
 * unions with blank-implied breaks inside the builder).
 */
export function buildRhymeSchemeOverlayForLines(
  documentLines: readonly string[],
  spans: readonly RhymeSpanInput[],
  options: RhymeSchemeOptions = {},
): RhymeSchemeOverlay {
  return buildRhymeSchemeOverlay(spans, {
    ...options,
    lineCount: options.lineCount ?? documentLines.length,
    blankLines: options.blankLines ?? blankLineIndexes(documentLines),
  });
}

/** Gutter display strings in line order ("A", "A′", "–", ""). */
export function gutterLetters(overlay: RhymeSchemeOverlay): string[] {
  return overlay.lines.map((row) => row.display);
}

/**
 * One-line summary chip, e.g. "ABAB / A′B′A′B′ · 2 stanzas · 2 slant".
 * Empty documents read "– · 0 families" rather than blank.
 */
export function rhymeSchemeChip(overlay: RhymeSchemeOverlay): string {
  const parts = [overlay.displayScheme || UNMATCHED_MARKER];
  const stanzaCount = overlay.stanzas.filter((s) => s.lineCount > 0).length;
  if (stanzaCount > 1) parts.push(`${stanzaCount} stanzas`);
  parts.push(
    `${overlay.familyCount} ${overlay.familyCount === 1 ? "family" : "families"}`,
  );
  if (overlay.slantLines > 0) {
    parts.push(`${overlay.slantLines} slant`);
  }
  if (overlay.form) parts.push(overlay.form);
  return parts.join(" · ");
}
