// VersoPad song structure (wave 16, lane 6).
//
// Descriptive reading of a song's sections as written: the sequence
// of kinds and labels, the letter form each of those sequences
// traces (ABAB, AABA, and the like), runs and transitions, where
// each kind first arrives and how it returns, repeated section
// patterns, symmetry between the halves, section lengths in bars,
// beats, seconds, lines, and words where those are stated, a stated
// intensity arc where one was written down, and which named forms
// the sequence matches exactly, all of them, with none declared
// the form.
//
// Nothing here ranks a structure. A song with no chorus, a bridge in
// the first minute, one kind from start to end, and a label that
// never returns are all ordinary shapes with traditions behind
// them; this module names the shape and the counts and leaves the
// writing to the writer. There is no target length, no required
// section, and no verdict on where a chorus falls.
//
// Honesty rules (same contract as music/beatGrid.ts,
// music/chordVoicing.ts, music/melodyDepth.ts, and
// music/rhythmDepth.ts):
//   - Labels are read as written and kept verbatim. A kind is
//     recognized only from a stated kind or from the alias table
//     below; anything else is a custom label, kept distinct from
//     every other custom label in the letter form rather than
//     merged into a guessed kind. Hook, chorus, and refrain are
//     three kinds here because writers use the words differently;
//     none is folded into another.
//   - "Verse 1" and "Verse 2" share a kind and differ as labels,
//     so both letter forms are reported: the label form (numbered
//     verses differ) and the kind form (they match). Which one a
//     tradition would draw is the writer's call, not this module's.
//   - Lengths are read only where stated. A total that would need
//     an unstated length is null, with the known part and the count
//     of sections stating it reported separately; no default section
//     length is assumed. Shares of known bars are labeled as shares
//     of the known part.
//   - Repeat counts state total plays ("Chorus x2" is the chorus
//     played twice). The written sequence is the reading's subject;
//     the expanded sequence is available from expandStructure and
//     its length is counted, never silently substituted.
//   - Intensity is read only where stated, on whatever scale the
//     writer used; the arc describes the stated numbers in order
//     and invents no values for sections that carry none.
//   - Named-form matches are exact sequence matches under the
//     stated operational definitions. A match says the sequence
//     has that shape; it does not say the song belongs to a genre
//     or a tradition, and every match is listed.
//   - Navigation marks (D.S., D.C., segno, coda jumps) are not
//     modeled; a "coda" label is read as a section kind only.

/** Sections read in one structure; more are counted, not read. */
export const MAX_STRUCTURE_SECTIONS = 2048;
/** Sections an expansion lists; the expanded count stays exact. */
export const MAX_EXPANDED_SECTIONS = 8192;
/** Repeated patterns listed in one reading; the count stays exact. */
export const MAX_PATTERNS_LISTED = 64;
/** Transitions listed in one reading; the count stays exact. */
export const MAX_TRANSITIONS_LISTED = 128;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/* ------------------------------------------------------------------ */
/* Section kinds                                                       */
/* ------------------------------------------------------------------ */

export type SectionKindName =
  | "intro" | "verse" | "pre-chorus" | "chorus" | "post-chorus"
  | "hook" | "refrain" | "bridge" | "breakdown" | "build" | "drop"
  | "interlude" | "instrumental" | "solo" | "vamp" | "chant"
  | "ad-libs" | "head" | "turnaround" | "tag" | "coda" | "outro"
  | "custom" | "unlabeled";

/**
 * Alias table, keyed by the label with case, spaces, hyphens, and
 * apostrophes removed. Only these spellings are recognized; a label
 * outside the table is custom, however familiar it looks.
 */
const KIND_ALIASES: Readonly<Record<string, SectionKindName>> = {
  intro: "intro", introduction: "intro", opening: "intro",
  verse: "verse", v: "verse",
  prechorus: "pre-chorus", pre: "pre-chorus", lift: "pre-chorus",
  chorus: "chorus", cho: "chorus",
  postchorus: "post-chorus", post: "post-chorus",
  hook: "hook",
  refrain: "refrain", ref: "refrain",
  bridge: "bridge", middle8: "bridge", middleeight: "bridge",
  breakdown: "breakdown", break: "breakdown",
  build: "build", buildup: "build", riser: "build",
  drop: "drop",
  interlude: "interlude", inter: "interlude",
  instrumental: "instrumental", inst: "instrumental",
  solo: "solo",
  vamp: "vamp",
  chant: "chant",
  adlibs: "ad-libs", adlib: "ad-libs", ad: "ad-libs",
  head: "head",
  turnaround: "turnaround", turn: "turnaround",
  tag: "tag",
  coda: "coda",
  outro: "outro", ending: "outro", finale: "outro",
  custom: "custom", unlabeled: "unlabeled",
};

/** Leading words that qualify a section without changing its kind. */
const MODIFIERS: ReadonlySet<string> = new Set([
  "final", "last", "double", "half", "big", "quiet", "soft", "loud",
  "stripped", "acoustic", "full", "short", "long",
]);

function squash(text: string): string {
  return text.toLowerCase().replace(/[\s\-'’_]+/g, "");
}

export interface SectionClassification {
  kind: SectionKindName;
  /** Trailing number as written ("Verse 2" → 2), else null. */
  variant: number | null;
  /** Label with variant and modifiers set aside, as written. */
  baseLabel: string;
}

/**
 * Classify one label: strip a trailing variant number and leading
 * qualifier words, then look the rest up in the alias table.
 * "Final Chorus" is a chorus; "Verse 2" is a verse, variant 2;
 * "Rain Room" is custom, base label kept whole.
 */
export function classifySectionLabel(label: string): SectionClassification {
  const trimmed = label.trim().replace(/\s+/g, " ");
  let rest = trimmed.replace(/\s*\([^)]*\)\s*$/, "").trim();
  // Whole-label aliases first, so "Middle 8" is a bridge rather
  // than a custom "Middle" carrying variant 8.
  const whole = KIND_ALIASES[squash(rest)];
  if (whole !== undefined) {
    return { kind: whole, variant: null, baseLabel: rest };
  }
  let variant: number | null = null;
  const numbered = rest.match(/^(.*?)[\s#]*(\d+)$/);
  if (numbered && numbered[1].trim() !== "") {
    variant = Number(numbered[2]);
    rest = numbered[1].trim();
  }
  const words = rest.split(" ").filter((w) => w !== "");
  while (words.length > 1 && MODIFIERS.has(words[0].toLowerCase())) {
    words.shift();
  }
  const baseLabel = words.join(" ");
  const kind = KIND_ALIASES[squash(baseLabel)] ?? "custom";
  return { kind, variant, baseLabel: baseLabel === "" ? trimmed : baseLabel };
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface SectionObjectInput {
  /** Label as written, e.g. "Verse 2", "Final Chorus", "Rain Room". */
  label?: string;
  /** Stated kind; wins over the label's classification when given. */
  kind?: string;
  /** Stated length in bars; absent means unstated, never assumed. */
  bars?: number;
  /** Stated length in beats. */
  beats?: number;
  /** Stated length in seconds. */
  durationSeconds?: number;
  /** Stated lyric lines in the section (0 is a stated count). */
  lines?: number;
  /** Stated lyric words in the section (0 is a stated count). */
  words?: number;
  /** Total plays as written ("x2" → 2). Default 1. */
  repeatCount?: number;
  /** Stated intensity, on the writer's own scale. */
  intensity?: number;
}

/**
 * One section: a label string ("Verse", "Chorus:8", "Bridge x2"),
 * or an object. A bare number states no label and is listed unread.
 */
export type SectionInput = string | number | SectionObjectInput;

export interface StructureOptions {
  /** Tempo in beats per minute, for deriving seconds from bars. */
  bpm?: number;
  /** Beats in one bar, for deriving seconds from bars. */
  beatsPerBar?: number;
  /** Time signature text, e.g. "4/4"; its numerator is beatsPerBar. */
  timeSignature?: string;
  /**
   * Pattern lengths in sections to look for repeats of. Default
   * [2, 3, 4]; values outside 2–12 are set aside and named.
   */
  patternSectionLengths?: readonly number[];
}

/**
 * Parse one section chunk: a label with an optional bar count
 * ("Verse:16", "Chorus (8 bars)", "Bridge 8 bars") and an optional
 * repeat ("Chorus x2", "Verse:16x2"). Returns null for empty text.
 */
export function parseSectionChunk(chunk: string): SectionObjectInput | null {
  let text = chunk.trim().replace(/^\[(.*)\]$/, "$1").trim();
  if (text === "") return null;
  const object: SectionObjectInput = {};
  const repeat = text.match(/^(.*?)[\s]*[x×]\s*(\d+)$/i);
  if (repeat && repeat[1].trim() !== "") {
    object.repeatCount = Number(repeat[2]);
    text = repeat[1].trim();
  }
  const bars =
    text.match(/^(.*?)\s*:\s*(\d+(?:\.\d+)?)$/) ??
    text.match(/^(.*?)\s*\(\s*(\d+(?:\.\d+)?)\s*(?:bars?|b)?\s*\)$/i) ??
    text.match(/^(.*?)\s+(\d+(?:\.\d+)?)\s*bars?$/i);
  if (bars && bars[1].trim() !== "") {
    object.bars = Number(bars[2]);
    text = bars[1].trim();
  }
  if (text === "") return null;
  object.label = text;
  return object;
}

const MERGE_HEADS: ReadonlySet<string> = new Set([
  "pre", "post", "ad", ...MODIFIERS,
]);

/**
 * Parse structure text into section inputs. Bracketed labels
 * ("[Verse 1] [Chorus]") are taken as the sections. Otherwise
 * commas, semicolons, newlines, and arrows separate sections
 * ("Intro, Verse:16, Chorus x2"); with no separators, whitespace
 * separates, and known two-word labels ("Pre Chorus", "Final
 * Chorus"), variant numbers ("Verse 2"), bar counts, and repeats
 * stay attached to their section.
 */
export function parseStructureText(text: string): SectionObjectInput[] {
  const bracketed = [...text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
  const chunks =
    bracketed.length > 0
      ? bracketed
      : /[,;\n]|->|→/.test(text)
        ? text.split(/[,;\n]+|->|→/)
        : whitespaceChunks(text);
  const inputs: SectionObjectInput[] = [];
  for (const chunk of chunks) {
    const parsed = parseSectionChunk(chunk);
    if (parsed) inputs.push(parsed);
  }
  return inputs;
}

function whitespaceChunks(text: string): string[] {
  const chunks: string[] = [];
  for (const token of text.split(/\s+/).filter((t) => t !== "")) {
    const last = chunks[chunks.length - 1];
    const attaches =
      last !== undefined &&
      (/^\d+$/.test(token) ||
        /^[x×]\d+$/i.test(token) ||
        /^:\d+(?:\.\d+)?$/.test(token) ||
        /^\(\d+(?:\.\d+)?(?:bars?|b)?\)$/i.test(token) ||
        /^bars?$/i.test(token) ||
        (MERGE_HEADS.has(last.toLowerCase()) &&
          classifySectionLabel(`${last} ${token}`).kind !== "custom"));
    if (attaches) chunks[chunks.length - 1] = `${last} ${token}`;
    else chunks.push(token);
  }
  return chunks;
}

/**
 * Read sections out of a lyric document: header lines — "[Verse 1]",
 * "# Chorus", "**Bridge**", a known label with a colon ("Verse 2:"),
 * or a bare known label in capitals ("CHORUS") — start sections, and
 * the non-blank lines and words under each are counted as stated
 * lines/words. Non-blank text before the first header is one
 * unlabeled opening section; a document with no headers is one
 * unlabeled section. The lyric text itself is not kept.
 */
export function parseDocumentSections(text: string): SectionObjectInput[] {
  const sections: SectionObjectInput[] = [];
  let current: SectionObjectInput | null = null;
  const ensure = (): SectionObjectInput => {
    if (current === null) {
      current = { label: "(unlabeled opening)", kind: "unlabeled", lines: 0, words: 0 };
      sections.push(current);
    }
    return current;
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const header = documentHeader(line);
    if (header !== null) {
      current = { label: header, lines: 0, words: 0 };
      sections.push(current);
      continue;
    }
    if (line === "") continue;
    const section = ensure();
    section.lines = (section.lines ?? 0) + 1;
    section.words = (section.words ?? 0) + line.split(/\s+/).length;
  }
  return sections;
}

function documentHeader(line: string): string | null {
  const bracket = line.match(/^\[([^\]]+)\]$/);
  if (bracket) return bracket[1].trim();
  const hash = line.match(/^#{1,6}\s+(.+)$/);
  if (hash) return hash[1].trim();
  const bold = line.match(/^\*\*(.+?)\*\*:?$/);
  if (bold) return bold[1].trim();
  const colon = line.match(/^([A-Za-z][A-Za-z' -]*\d*):$/);
  if (colon && classifySectionLabel(colon[1]).kind !== "custom") {
    return colon[1].trim();
  }
  if (
    line.length <= 40 &&
    line === line.toUpperCase() &&
    /[A-Z]/.test(line) &&
    classifySectionLabel(line).kind !== "custom"
  ) {
    return line;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Normalized sections                                                 */
/* ------------------------------------------------------------------ */

export interface StructureSection {
  /** Position in the input, counting unread input too. */
  index: number;
  /** Label verbatim as written. */
  label: string;
  /** Normalized label; identity for the label letter form. */
  labelKey: string;
  kind: SectionKindName;
  kindSource: "stated" | "label";
  variant: number | null;
  bars: number | null;
  beats: number | null;
  durationSeconds: number | null;
  lines: number | null;
  words: number | null;
  /** Total plays as written; 1 when no repeat was stated. */
  repeatCount: number;
  intensity: number | null;
}

export interface UnreadSectionInput {
  index: number;
  given: string;
  reason: string;
}

interface Normalized {
  sections: StructureSection[];
  unread: UnreadSectionInput[];
  assumptions: string[];
  truncated: boolean;
  requestedSections: number;
}

function labelKeyOf(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ").replace(/[:.]+$/, "");
}

/** Identity key for kind-level sequence work; customs stay distinct. */
function kindKeyOf(section: StructureSection): string {
  return section.kind === "custom" || section.kind === "unlabeled"
    ? `${section.kind}:${section.labelKey}`
    : section.kind;
}

function renderGiven(input: SectionInput): string {
  if (typeof input === "string") return input;
  if (typeof input === "number") return String(input);
  return input.label ?? input.kind ?? "(empty object)";
}

function normalize(
  input: readonly SectionInput[] | string,
): Normalized {
  const given: readonly SectionInput[] =
    typeof input === "string" ? parseStructureText(input) : input;
  const requestedSections = given.length;
  const truncated = requestedSections > MAX_STRUCTURE_SECTIONS;
  const read = truncated ? given.slice(0, MAX_STRUCTURE_SECTIONS) : given;
  const sections: StructureSection[] = [];
  const unread: UnreadSectionInput[] = [];
  const assumptions: string[] = [];
  if (truncated) {
    assumptions.push(
      `Input past ${MAX_STRUCTURE_SECTIONS} sections was counted, not read; ` +
        "the reading is capped there.",
    );
  }
  const unusable = new Map<string, number>();
  const noteUnusable = (field: string) => {
    unusable.set(field, (unusable.get(field) ?? 0) + 1);
  };
  const positive = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value > 0) return value;
    noteUnusable(field);
    return null;
  };
  const counted = (
    value: number | undefined,
    field: string,
  ): number | null => {
    if (value === undefined) return null;
    if (Number.isFinite(value) && value >= 0) return value;
    noteUnusable(field);
    return null;
  };

  read.forEach((entry, index) => {
    let object: SectionObjectInput | null;
    if (typeof entry === "string") {
      object = parseSectionChunk(entry);
      if (object === null) {
        unread.push({ index, given: entry, reason: "an empty label states no section" });
        return;
      }
    } else if (typeof entry === "number") {
      unread.push({
        index,
        given: String(entry),
        reason: "a bare number states no section label",
      });
      return;
    } else {
      object = entry;
    }
    const label = (object.label ?? object.kind ?? "").trim();
    if (label === "") {
      unread.push({
        index,
        given: renderGiven(entry),
        reason: "no label or kind was stated for this section",
      });
      return;
    }
    const classified = classifySectionLabel(label);
    let kind = classified.kind;
    let kindSource: StructureSection["kindSource"] = "label";
    if (object.kind !== undefined) {
      kind = KIND_ALIASES[squash(object.kind)] ?? "custom";
      kindSource = "stated";
    }
    let repeatCount = 1;
    if (object.repeatCount !== undefined) {
      if (
        Number.isInteger(object.repeatCount) &&
        object.repeatCount >= 1 &&
        object.repeatCount <= MAX_EXPANDED_SECTIONS
      ) {
        repeatCount = object.repeatCount;
      } else {
        noteUnusable("repeatCount (read as one play)");
      }
    }
    let intensity: number | null = null;
    if (object.intensity !== undefined) {
      if (Number.isFinite(object.intensity)) intensity = object.intensity;
      else noteUnusable("intensity");
    }
    sections.push({
      index,
      label,
      labelKey: labelKeyOf(label),
      kind,
      kindSource,
      variant: classified.variant,
      bars: positive(object.bars, "bars"),
      beats: positive(object.beats, "beats"),
      durationSeconds: positive(object.durationSeconds, "durationSeconds"),
      lines: counted(object.lines, "lines"),
      words: counted(object.words, "words"),
      repeatCount,
      intensity,
    });
  });

  for (const [field, count] of unusable) {
    assumptions.push(
      `${count} stated ${field} value${count === 1 ? " was" : "s were"} ` +
        "not usable as a length or count and read as unstated.",
    );
  }
  return { sections, unread, assumptions, truncated, requestedSections };
}

/* ------------------------------------------------------------------ */
/* Letter forms                                                        */
/* ------------------------------------------------------------------ */

/** Spreadsheet-style letter for the nth distinct identity: A…Z, AA… */
export function letterFor(n: number): string {
  let out = "";
  let rest = n;
  do {
    out = String.fromCharCode(65 + (rest % 26)) + out;
    rest = Math.floor(rest / 26) - 1;
  } while (rest >= 0);
  return out;
}

/**
 * Letter form of an identity sequence: the first distinct identity
 * is A, the next B, and a return takes its first letter again.
 * ["verse","chorus","verse","chorus"] traces "ABAB".
 */
export function letterFormOf(identities: readonly string[]): string {
  const letters = new Map<string, string>();
  return identities
    .map((identity) => {
      let letter = letters.get(identity);
      if (letter === undefined) {
        letter = letterFor(letters.size);
        letters.set(identity, letter);
      }
      return letter;
    })
    .join("");
}

export interface SequenceReading {
  /** Kinds in order; custom and unlabeled sections keep their kind. */
  kinds: SectionKindName[];
  /** Labels verbatim, in order. */
  labels: string[];
  /** Letter form over labels: "Verse 1" and "Verse 2" differ. */
  labelForm: string;
  /** Letter form over kinds: numbered verses match, customs differ. */
  kindForm: string;
  openingKind: SectionKindName | null;
  closingKind: SectionKindName | null;
  openingLabel: string | null;
  closingLabel: string | null;
  /** True when the opening kind returns as the closing kind. */
  framedBySameKind: boolean;
  framedBySameLabel: boolean;
}

function buildSequence(sections: readonly StructureSection[]): SequenceReading {
  const first = sections[0];
  const last = sections[sections.length - 1];
  return {
    kinds: sections.map((s) => s.kind),
    labels: sections.map((s) => s.label),
    labelForm: letterFormOf(sections.map((s) => s.labelKey)),
    kindForm: letterFormOf(sections.map(kindKeyOf)),
    openingKind: first?.kind ?? null,
    closingKind: last?.kind ?? null,
    openingLabel: first?.label ?? null,
    closingLabel: last?.label ?? null,
    framedBySameKind:
      sections.length >= 2 && first !== undefined && last !== undefined &&
      kindKeyOf(first) === kindKeyOf(last),
    framedBySameLabel:
      sections.length >= 2 && first !== undefined && last !== undefined &&
      first.labelKey === last.labelKey,
  };
}

/* ------------------------------------------------------------------ */
/* Kind and label use                                                  */
/* ------------------------------------------------------------------ */

export interface SectionReturn {
  from: number;
  to: number;
  /** Sections standing between the two occurrences. */
  sectionsBetween: number;
  /**
   * Bars from the start of one occurrence to the start of the
   * next, when every section in between states its bars; else null.
   */
  barsToNextStart: number | null;
}

export interface KindUse {
  kind: SectionKindName;
  count: number;
  /** Share of all sections, by count. */
  share: number;
  positions: number[];
  firstIndex: number;
  lastIndex: number;
  /** First arrival as a share of the section count (0 = opening). */
  firstArrivalShare: number;
  /** Bars stated for this kind, summed over sections stating them. */
  barsKnown: number;
  sectionsStatingBars: number;
  /** Share of the known bars; null when no bars are stated at all. */
  shareOfKnownBars: number | null;
  returns: SectionReturn[];
}

export interface LabelUse {
  label: string;
  labelKey: string;
  kind: SectionKindName;
  count: number;
  share: number;
  positions: number[];
}

function returnsOf(
  sections: readonly StructureSection[],
  positions: readonly number[],
): SectionReturn[] {
  const out: SectionReturn[] = [];
  for (let i = 0; i + 1 < positions.length; i++) {
    const from = positions[i];
    const to = positions[i + 1];
    let bars: number | null = 0;
    for (let j = from; j < to; j++) {
      const stated = sections[j].bars;
      if (stated === null) {
        bars = null;
        break;
      }
      bars += stated;
    }
    out.push({
      from,
      to,
      sectionsBetween: to - from - 1,
      barsToNextStart: bars === null ? null : round4(bars),
    });
  }
  return out;
}

function buildKindUses(sections: readonly StructureSection[]): KindUse[] {
  const totalKnownBars = sections.reduce(
    (sum, s) => sum + (s.bars ?? 0),
    0,
  );
  const byKind = new Map<SectionKindName, number[]>();
  sections.forEach((section, i) => {
    const positions = byKind.get(section.kind) ?? [];
    positions.push(i);
    byKind.set(section.kind, positions);
  });
  return [...byKind.entries()]
    .map(([kind, positions]) => {
      const stating = positions.filter((i) => sections[i].bars !== null);
      const barsKnown = stating.reduce(
        (sum, i) => sum + (sections[i].bars ?? 0),
        0,
      );
      return {
        kind,
        count: positions.length,
        share: round4(positions.length / sections.length),
        positions,
        firstIndex: positions[0],
        lastIndex: positions[positions.length - 1],
        firstArrivalShare: round4(positions[0] / sections.length),
        barsKnown: round4(barsKnown),
        sectionsStatingBars: stating.length,
        shareOfKnownBars:
          totalKnownBars > 0 ? round4(barsKnown / totalKnownBars) : null,
        returns: returnsOf(sections, positions),
      };
    })
    .sort((a, b) => a.firstIndex - b.firstIndex);
}

function buildLabelUses(sections: readonly StructureSection[]): LabelUse[] {
  const byLabel = new Map<string, LabelUse>();
  sections.forEach((section, i) => {
    const use = byLabel.get(section.labelKey) ?? {
      label: section.label,
      labelKey: section.labelKey,
      kind: section.kind,
      count: 0,
      share: 0,
      positions: [],
    };
    use.count += 1;
    use.positions.push(i);
    byLabel.set(section.labelKey, use);
  });
  return [...byLabel.values()]
    .map((use) => ({ ...use, share: round4(use.count / sections.length) }))
    .sort((a, b) => a.positions[0] - b.positions[0]);
}

/* ------------------------------------------------------------------ */
/* Runs and transitions                                                */
/* ------------------------------------------------------------------ */

export interface SectionRun {
  kind: SectionKindName;
  label: string;
  startIndex: number;
  /** Consecutive sections of this kind identity. */
  length: number;
}

function buildRuns(sections: readonly StructureSection[]): SectionRun[] {
  const runs: SectionRun[] = [];
  sections.forEach((section, i) => {
    const last = runs[runs.length - 1];
    if (last && kindKeyOf(sections[i - 1]) === kindKeyOf(section)) {
      last.length += 1;
    } else {
      runs.push({
        kind: section.kind,
        label: section.label,
        startIndex: i,
        length: 1,
      });
    }
  });
  return runs;
}

export interface SectionTransition {
  fromKind: SectionKindName;
  toKind: SectionKindName;
  /** Display names; custom sections show their label. */
  from: string;
  to: string;
  count: number;
  /** Positions of the section the transition leaves from. */
  positions: number[];
}

export interface TransitionsReading {
  /** Adjacent pairs in the written sequence. */
  total: number;
  distinct: number;
  /** Pairs where a kind follows itself. */
  selfTransitions: number;
  /** Listed by count, then first position; capped, count exact. */
  listed: SectionTransition[];
  listedTruncated: boolean;
}

function displayOf(section: StructureSection): string {
  return section.kind === "custom" || section.kind === "unlabeled"
    ? section.label
    : section.kind;
}

function buildTransitions(
  sections: readonly StructureSection[],
): TransitionsReading {
  const byPair = new Map<string, SectionTransition>();
  let selfTransitions = 0;
  for (let i = 0; i + 1 < sections.length; i++) {
    const from = sections[i];
    const to = sections[i + 1];
    if (kindKeyOf(from) === kindKeyOf(to)) selfTransitions += 1;
    const key = `${kindKeyOf(from)}>${kindKeyOf(to)}`;
    const entry = byPair.get(key) ?? {
      fromKind: from.kind,
      toKind: to.kind,
      from: displayOf(from),
      to: displayOf(to),
      count: 0,
      positions: [],
    };
    entry.count += 1;
    entry.positions.push(i);
    byPair.set(key, entry);
  }
  const all = [...byPair.values()].sort(
    (a, b) => b.count - a.count || a.positions[0] - b.positions[0],
  );
  return {
    total: Math.max(0, sections.length - 1),
    distinct: all.length,
    selfTransitions,
    listed: all.slice(0, MAX_TRANSITIONS_LISTED),
    listedTruncated: all.length > MAX_TRANSITIONS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Totals and length statistics                                        */
/* ------------------------------------------------------------------ */

export interface MeasureTotal {
  /** Sum over sections stating the measure. */
  known: number;
  /** The full total when every section states it; else null. */
  total: number | null;
  complete: boolean;
  sectionsStating: number;
  sectionsMissing: number;
}

export interface StructureTotals {
  bars: MeasureTotal;
  beats: MeasureTotal;
  durationSeconds: MeasureTotal;
  lines: MeasureTotal;
  words: MeasureTotal;
}

function measureTotal(
  sections: readonly StructureSection[],
  pick: (s: StructureSection) => number | null,
): MeasureTotal {
  let known = 0;
  let stating = 0;
  for (const section of sections) {
    const value = pick(section);
    if (value !== null) {
      known += value;
      stating += 1;
    }
  }
  const complete = sections.length > 0 && stating === sections.length;
  return {
    known: round4(known),
    total: complete ? round4(known) : null,
    complete,
    sectionsStating: stating,
    sectionsMissing: sections.length - stating,
  };
}

export interface LengthStats {
  /** Sections stating the measure. */
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  /** Population standard deviation of the stated lengths. */
  stdev: number | null;
  /** Index of a longest stated section; first one wins ties. */
  longestIndex: number | null;
  shortestIndex: number | null;
}

function lengthStats(
  sections: readonly StructureSection[],
  pick: (s: StructureSection) => number | null,
): LengthStats {
  const stated: { index: number; value: number }[] = [];
  sections.forEach((section, index) => {
    const value = pick(section);
    if (value !== null) stated.push({ index, value });
  });
  if (stated.length === 0) {
    return {
      count: 0, mean: null, median: null, min: null, max: null,
      stdev: null, longestIndex: null, shortestIndex: null,
    };
  }
  const values = stated.map((s) => s.value).sort((a, b) => a - b);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 1
      ? values[mid]
      : (values[mid - 1] + values[mid]) / 2;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  let longest = stated[0];
  let shortest = stated[0];
  for (const entry of stated) {
    if (entry.value > longest.value) longest = entry;
    if (entry.value < shortest.value) shortest = entry;
  }
  return {
    count: stated.length,
    mean: round4(mean),
    median: round4(median),
    min: values[0],
    max: values[values.length - 1],
    stdev: round4(Math.sqrt(variance)),
    longestIndex: longest.index,
    shortestIndex: shortest.index,
  };
}

/* ------------------------------------------------------------------ */
/* Placement, landmarks, symmetry                                      */
/* ------------------------------------------------------------------ */

export interface PlacementReading {
  /** Section holding the middle of the count, by position. */
  midpointBySections: { index: number; kind: SectionKindName; label: string } | null;
  /**
   * Section holding the middle bar, when every section states its
   * bars; offsetBars is how far into that section the middle falls.
   */
  midpointByBars: {
    index: number;
    kind: SectionKindName;
    label: string;
    offsetBars: number;
  } | null;
  /** Bars before the first chorus or hook; null unless fully stated. */
  barsBeforeFirstChorusOrHook: number | null;
}

function buildPlacement(
  sections: readonly StructureSection[],
  totals: StructureTotals,
): PlacementReading {
  const n = sections.length;
  const mid = n === 0 ? null : sections[Math.floor(n / 2)];
  let midpointByBars: PlacementReading["midpointByBars"] = null;
  if (totals.bars.total !== null && totals.bars.total > 0) {
    const half = totals.bars.total / 2;
    let elapsed = 0;
    for (let i = 0; i < n; i++) {
      const bars = sections[i].bars ?? 0;
      if (elapsed + bars > half) {
        midpointByBars = {
          index: i,
          kind: sections[i].kind,
          label: sections[i].label,
          offsetBars: round4(half - elapsed),
        };
        break;
      }
      elapsed += bars;
    }
  }
  let barsBefore: number | null = null;
  const arrival = sections.findIndex(
    (s) => s.kind === "chorus" || s.kind === "hook",
  );
  if (arrival >= 0 && sections.slice(0, arrival).every((s) => s.bars !== null)) {
    barsBefore = round4(
      sections.slice(0, arrival).reduce((sum, s) => sum + (s.bars ?? 0), 0),
    );
  }
  return {
    midpointBySections: mid
      ? { index: Math.floor(n / 2), kind: mid.kind, label: mid.label }
      : null,
    midpointByBars,
    barsBeforeFirstChorusOrHook: barsBefore,
  };
}

export interface Landmarks {
  firstVerse: number | null;
  firstPreChorus: number | null;
  firstChorus: number | null;
  firstHook: number | null;
  firstBridge: number | null;
  lastChorus: number | null;
  lastHook: number | null;
  bridgeIndices: number[];
  introIndices: number[];
  outroIndices: number[];
}

function buildLandmarks(sections: readonly StructureSection[]): Landmarks {
  const positionsOf = (kind: SectionKindName) =>
    sections.flatMap((s, i) => (s.kind === kind ? [i] : []));
  const first = (kind: SectionKindName) => positionsOf(kind)[0] ?? null;
  const last = (kind: SectionKindName) => {
    const positions = positionsOf(kind);
    return positions[positions.length - 1] ?? null;
  };
  return {
    firstVerse: first("verse"),
    firstPreChorus: first("pre-chorus"),
    firstChorus: first("chorus"),
    firstHook: first("hook"),
    firstBridge: first("bridge"),
    lastChorus: last("chorus"),
    lastHook: last("hook"),
    bridgeIndices: positionsOf("bridge"),
    introIndices: positionsOf("intro"),
    outroIndices: positionsOf("outro"),
  };
}

export interface SymmetryReading {
  /** Letter form reads the same backwards, over labels / kinds. */
  labelPalindrome: boolean;
  kindPalindrome: boolean;
  /** Mirrored kind pairs that match, over all mirrored pairs. */
  mirrorAgreement: { compared: number; agreed: number; share: number | null };
  halves: {
    /** Sections in each half; an odd middle section sits out. */
    halfLength: number;
    middleIndex: number | null;
    identicalKinds: boolean;
    identicalLabels: boolean;
  };
}

function isPalindrome(text: string): boolean {
  return text.length >= 2 && text === [...text].reverse().join("");
}

function buildSymmetry(
  sections: readonly StructureSection[],
  sequence: SequenceReading,
): SymmetryReading {
  const keys = sections.map(kindKeyOf);
  let compared = 0;
  let agreed = 0;
  for (let i = 0; i < Math.floor(keys.length / 2); i++) {
    compared += 1;
    if (keys[i] === keys[keys.length - 1 - i]) agreed += 1;
  }
  const halfLength = Math.floor(sections.length / 2);
  const firstHalf = sections.slice(0, halfLength);
  const secondHalf = sections.slice(sections.length - halfLength);
  return {
    labelPalindrome: isPalindrome(sequence.labelForm),
    kindPalindrome: isPalindrome(sequence.kindForm),
    mirrorAgreement: {
      compared,
      agreed,
      share: compared === 0 ? null : round4(agreed / compared),
    },
    halves: {
      halfLength,
      middleIndex: sections.length % 2 === 1 ? halfLength : null,
      identicalKinds:
        halfLength > 0 &&
        firstHalf.every((s, i) => kindKeyOf(s) === kindKeyOf(secondHalf[i])),
      identicalLabels:
        halfLength > 0 &&
        firstHalf.every((s, i) => s.labelKey === secondHalf[i].labelKey),
    },
  };
}

/* ------------------------------------------------------------------ */
/* Repeated patterns                                                   */
/* ------------------------------------------------------------------ */

export interface RepeatedSectionPattern {
  /** Kind identities in order; customs show their label. */
  sequence: string[];
  length: number;
  count: number;
  /** Start positions; overlapping occurrences are counted. */
  positions: number[];
}

export interface PatternsReading {
  searchedLengths: number[];
  patternCount: number;
  listed: RepeatedSectionPattern[];
  listedTruncated: boolean;
}

function buildPatterns(
  sections: readonly StructureSection[],
  requested: readonly number[],
): PatternsReading {
  const searchedLengths = [
    ...new Set(requested.filter((n) => Number.isInteger(n) && n >= 2 && n <= 12)),
  ].sort((a, b) => a - b);
  const keys = sections.map(kindKeyOf);
  const found: RepeatedSectionPattern[] = [];
  for (const length of searchedLengths) {
    const bySequence = new Map<string, number[]>();
    for (let i = 0; i + length <= keys.length; i++) {
      const key = keys.slice(i, i + length).join(">");
      const positions = bySequence.get(key) ?? [];
      positions.push(i);
      bySequence.set(key, positions);
    }
    for (const positions of bySequence.values()) {
      if (positions.length < 2) continue;
      found.push({
        sequence: sections
          .slice(positions[0], positions[0] + length)
          .map(displayOf),
        length,
        count: positions.length,
        positions,
      });
    }
  }
  found.sort(
    (a, b) =>
      b.length - a.length || b.count - a.count || a.positions[0] - b.positions[0],
  );
  return {
    searchedLengths,
    patternCount: found.length,
    listed: found.slice(0, MAX_PATTERNS_LISTED),
    listedTruncated: found.length > MAX_PATTERNS_LISTED,
  };
}

/* ------------------------------------------------------------------ */
/* Named forms                                                         */
/* ------------------------------------------------------------------ */

export interface NamedStructureForm {
  id: string;
  name: string;
  /** Which sequence the definition reads. */
  basis: "kind" | "label";
  /** The operational definition a match satisfies, in plain words. */
  description: string;
}

/**
 * Named forms this module can recognize, each by an exact sequence
 * definition. A match names a shape the sequence has; traditions
 * draw these boundaries differently, and every match is listed.
 */
export const NAMED_STRUCTURE_FORMS: readonly NamedStructureForm[] = [
  { id: "one-kind-throughout", name: "one kind throughout", basis: "kind",
    description: "every section carries the same kind identity" },
  { id: "no-label-returns", name: "no label returns", basis: "label",
    description: "every label is distinct; no section identity comes back" },
  { id: "binary-ab", name: "binary AB letter form", basis: "label",
    description: "two sections with distinct labels" },
  { id: "ternary-aba", name: "ternary ABA letter form", basis: "label",
    description: "a label, a different label, then the first label again" },
  { id: "aaba", name: "AABA letter form", basis: "label",
    description: "the opening label three times around one contrasting label, in AABA order" },
  { id: "abab", name: "ABAB letter form", basis: "label",
    description: "two labels alternating, each twice" },
  { id: "abba", name: "ABBA letter form", basis: "label",
    description: "two labels in mirrored order" },
  { id: "abcb", name: "ABCB letter form", basis: "label",
    description: "the second label returns after a contrasting third label, in ABCB order" },
  { id: "rondo-letters", name: "rondo letter pattern", basis: "label",
    description: "the opening label returns between episodes: A at every even position, other labels between" },
  { id: "arch-letters", name: "arch (palindromic) letter form", basis: "label",
    description: "the label letter form reads the same backwards" },
  { id: "verse-chorus-alternation", name: "verse–chorus alternation", basis: "kind",
    description: "verse and chorus kinds alternating for the whole sequence" },
  { id: "verse-hook-alternation", name: "verse–hook alternation", basis: "kind",
    description: "verse and hook kinds alternating for the whole sequence" },
  { id: "verse-to-chorus-pairing", name: "repeated verse-to-chorus pairing", basis: "kind",
    description: "a verse stands directly before a chorus at least twice" },
  { id: "verse-prechorus-chorus-cycle", name: "verse–pre-chorus–chorus cycle", basis: "kind",
    description: "the verse, pre-chorus, chorus order occurs at least twice" },
  { id: "intro-outro-frame", name: "intro–outro frame", basis: "kind",
    description: "an intro opens the sequence and an outro closes it" },
];

function occurrencesOf(
  kinds: readonly SectionKindName[],
  pattern: readonly SectionKindName[],
): number {
  let count = 0;
  for (let i = 0; i + pattern.length <= kinds.length; i++) {
    if (pattern.every((kind, j) => kinds[i + j] === kind)) {
      count += 1;
      i += pattern.length - 1;
    }
  }
  return count;
}

function alternates(
  kinds: readonly SectionKindName[],
  a: SectionKindName,
  b: SectionKindName,
): boolean {
  return (
    kinds.length >= 4 &&
    kinds.every((kind) => kind === a || kind === b) &&
    kinds.every((kind, i) => i === 0 || kind !== kinds[i - 1])
  );
}

function buildNamedForms(
  sections: readonly StructureSection[],
  sequence: SequenceReading,
): NamedStructureForm[] {
  const n = sections.length;
  if (n < 2) return [];
  const kinds = sequence.kinds;
  const keys = sections.map(kindKeyOf);
  const labelForm = sequence.labelForm;
  const matches = new Set<string>();
  if (keys.every((key) => key === keys[0])) matches.add("one-kind-throughout");
  if (new Set(sections.map((s) => s.labelKey)).size === n) {
    matches.add("no-label-returns");
  }
  if (labelForm === "AB") matches.add("binary-ab");
  if (labelForm === "ABA") matches.add("ternary-aba");
  if (labelForm === "AABA") matches.add("aaba");
  if (labelForm === "ABAB") matches.add("abab");
  if (labelForm === "ABBA") matches.add("abba");
  if (labelForm === "ABCB") matches.add("abcb");
  if (
    n >= 5 &&
    sections.every(
      (s, i) =>
        i % 2 === 1 || s.labelKey === sections[0].labelKey,
    ) &&
    sections.some((s, i) => i % 2 === 1 && s.labelKey !== sections[0].labelKey)
  ) {
    matches.add("rondo-letters");
  }
  if (
    n >= 3 &&
    new Set(sections.map((s) => s.labelKey)).size >= 2 &&
    isPalindrome(labelForm)
  ) {
    matches.add("arch-letters");
  }
  if (alternates(kinds, "verse", "chorus")) {
    matches.add("verse-chorus-alternation");
  }
  if (alternates(kinds, "verse", "hook")) {
    matches.add("verse-hook-alternation");
  }
  if (occurrencesOf(kinds, ["verse", "chorus"]) >= 2) {
    matches.add("verse-to-chorus-pairing");
  }
  if (occurrencesOf(kinds, ["verse", "pre-chorus", "chorus"]) >= 2) {
    matches.add("verse-prechorus-chorus-cycle");
  }
  if (kinds[0] === "intro" && kinds[n - 1] === "outro") {
    matches.add("intro-outro-frame");
  }
  return NAMED_STRUCTURE_FORMS.filter((form) => matches.has(form.id));
}

/* ------------------------------------------------------------------ */
/* Stated intensity arc                                                */
/* ------------------------------------------------------------------ */

export type IntensityShape =
  | "none" | "single" | "static" | "rising" | "falling"
  | "arch" | "valley" | "undulating";

export interface IntensityReading {
  /** Sections stating an intensity. */
  stated: number;
  complete: boolean;
  /** Stated values in section order; null where unstated. */
  values: (number | null)[];
  min: number | null;
  max: number | null;
  /** Index of a highest stated section; first one wins ties. */
  peakIndex: number | null;
  /** Direction counts between consecutive stated values. */
  directions: { rising: number; falling: number; same: number };
  /** Shape of the stated values in order, repeats set aside. */
  shape: IntensityShape;
}

function buildIntensity(
  sections: readonly StructureSection[],
): IntensityReading {
  const values = sections.map((s) => s.intensity);
  const stated = sections.flatMap((s, i) =>
    s.intensity === null ? [] : [{ index: i, value: s.intensity }],
  );
  const directions = { rising: 0, falling: 0, same: 0 };
  const moves: ("rising" | "falling")[] = [];
  for (let i = 0; i + 1 < stated.length; i++) {
    const delta = stated[i + 1].value - stated[i].value;
    if (delta > 0) {
      directions.rising += 1;
      moves.push("rising");
    } else if (delta < 0) {
      directions.falling += 1;
      moves.push("falling");
    } else {
      directions.same += 1;
    }
  }
  let shape: IntensityShape;
  if (stated.length === 0) shape = "none";
  else if (stated.length === 1) shape = "single";
  else if (moves.length === 0) shape = "static";
  else if (moves.every((m) => m === "rising")) shape = "rising";
  else if (moves.every((m) => m === "falling")) shape = "falling";
  else {
    const turns = moves.filter((m, i) => i > 0 && m !== moves[i - 1]).length;
    shape =
      turns === 1 && moves[0] === "rising"
        ? "arch"
        : turns === 1
          ? "valley"
          : "undulating";
  }
  let peak: { index: number; value: number } | null = null;
  for (const entry of stated) {
    if (peak === null || entry.value > peak.value) peak = entry;
  }
  return {
    stated: stated.length,
    complete: sections.length > 0 && stated.length === sections.length,
    values,
    min: stated.length ? Math.min(...stated.map((s) => s.value)) : null,
    max: stated.length ? Math.max(...stated.map((s) => s.value)) : null,
    peakIndex: peak?.index ?? null,
    directions,
    shape,
  };
}

/* ------------------------------------------------------------------ */
/* Tempo-derived duration                                              */
/* ------------------------------------------------------------------ */

export interface TempoReading {
  bpm: number | null;
  beatsPerBar: number | null;
  secondsPerBar: number | null;
  /**
   * Seconds derived from the full bar total at the stated tempo;
   * null unless bars are complete and bpm and beatsPerBar are stated.
   */
  derivedTotalSeconds: number | null;
}

interface ResolvedTempo {
  tempo: Omit<TempoReading, "derivedTotalSeconds">;
  assumptions: string[];
}

function resolveTempo(options: StructureOptions): ResolvedTempo {
  const assumptions: string[] = [];
  let bpm: number | null = null;
  if (options.bpm !== undefined) {
    if (Number.isFinite(options.bpm) && options.bpm > 0) bpm = options.bpm;
    else assumptions.push("The stated bpm was not a positive number and was set aside.");
  }
  let beatsPerBar: number | null = null;
  if (options.beatsPerBar !== undefined) {
    if (Number.isFinite(options.beatsPerBar) && options.beatsPerBar > 0) {
      beatsPerBar = options.beatsPerBar;
    } else {
      assumptions.push("The stated beatsPerBar was not a positive number and was set aside.");
    }
  }
  if (options.timeSignature !== undefined) {
    const parsed = options.timeSignature.trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (parsed === null) {
      assumptions.push(
        `The time signature "${options.timeSignature}" was not read as ` +
          "numerator/denominator and was set aside.",
      );
    } else if (beatsPerBar === null) {
      beatsPerBar = Number(parsed[1]);
      assumptions.push(
        `Beats per bar read as ${beatsPerBar} from the time signature ` +
          `${options.timeSignature.trim()}; bpm counts those beats.`,
      );
    } else if (beatsPerBar !== Number(parsed[1])) {
      assumptions.push(
        "Both beatsPerBar and a time signature were stated and differ; " +
          "beatsPerBar was used.",
      );
    }
  }
  return {
    tempo: {
      bpm,
      beatsPerBar,
      secondsPerBar:
        bpm !== null && beatsPerBar !== null
          ? round4((beatsPerBar * 60) / bpm)
          : null,
    },
    assumptions,
  };
}

/* ------------------------------------------------------------------ */
/* The reading                                                         */
/* ------------------------------------------------------------------ */

export interface StructureReading {
  /** Sections the caller supplied, before any cap. */
  requestedSections: number;
  truncated: boolean;
  sections: StructureSection[];
  unread: UnreadSectionInput[];
  sectionCount: number;
  /** Sections as played when stated repeats are expanded. */
  expandedSectionCount: number;
  distinctKinds: number;
  distinctLabels: number;
  sequence: SequenceReading;
  kindUses: KindUse[];
  labelUses: LabelUse[];
  runs: SectionRun[];
  transitions: TransitionsReading;
  totals: StructureTotals;
  barLengths: LengthStats;
  lineLengths: LengthStats;
  placement: PlacementReading;
  landmarks: Landmarks;
  symmetry: SymmetryReading;
  patterns: PatternsReading;
  /** Named forms matched exactly, all of them. */
  namedForms: NamedStructureForm[];
  intensity: IntensityReading;
  tempo: TempoReading;
  assumptions: string[];
  /** One descriptive sentence; names counts and matches, no verdict. */
  label: string;
}

export function describeStructure(
  input: readonly SectionInput[] | string,
  options: StructureOptions = {},
): StructureReading {
  const { sections, unread, assumptions, truncated, requestedSections } =
    normalize(input);
  const resolved = resolveTempo(options);
  const allAssumptions = [...resolved.assumptions, ...assumptions];
  const sequence = buildSequence(sections);
  const totals: StructureTotals = {
    bars: measureTotal(sections, (s) => s.bars),
    beats: measureTotal(sections, (s) => s.beats),
    durationSeconds: measureTotal(sections, (s) => s.durationSeconds),
    lines: measureTotal(sections, (s) => s.lines),
    words: measureTotal(sections, (s) => s.words),
  };
  const requestedLengths = options.patternSectionLengths ?? [2, 3, 4];
  const patterns = buildPatterns(sections, requestedLengths);
  const setAside = requestedLengths.filter(
    (n) => !patterns.searchedLengths.includes(n),
  );
  if (setAside.length > 0) {
    allAssumptions.push(
      `Pattern lengths ${setAside.join(", ")} sit outside 2–12 sections ` +
        "and were set aside.",
    );
  }
  if (sections.some((s) => s.kind === "custom")) {
    allAssumptions.push(
      "Custom labels keep their own identity in the kind letter form; " +
        "no kind was guessed for them.",
    );
  }
  const intensity = buildIntensity(sections);
  if (intensity.stated > 0 && !intensity.complete) {
    allAssumptions.push(
      "Intensity is stated for some sections only; the arc reads the " +
        "stated values in order and fills in none of the rest.",
    );
  }
  const namedForms = buildNamedForms(sections, sequence);
  const expandedSectionCount = sections.reduce(
    (sum, s) => sum + s.repeatCount,
    0,
  );
  const { bpm, beatsPerBar, secondsPerBar } = resolved.tempo;
  const derivedTotalSeconds =
    bpm !== null && beatsPerBar !== null && totals.bars.total !== null
      ? round4((totals.bars.total * beatsPerBar * 60) / bpm)
      : null;

  const kindList =
    sequence.kinds.length <= 8
      ? sequence.kinds.join(", ")
      : `${sequence.kinds.slice(0, 8).join(", ")}, …`;
  const label =
    sections.length === 0
      ? "No sections to read; unread input is counted as given."
      : `${sections.length} ${sections.length === 1 ? "section" : "sections"} ` +
        `(${kindList}) tracing label form ${sequence.labelForm} and kind ` +
        `form ${sequence.kindForm}` +
        (totals.bars.total !== null
          ? ` over ${totals.bars.total} stated bars`
          : totals.bars.sectionsStating > 0
            ? ` with ${totals.bars.known} bars stated for ` +
              `${totals.bars.sectionsStating} of ${sections.length} sections`
            : "") +
        (namedForms.length > 0
          ? `; the sequence matches ${namedForms.map((f) => f.name).join(", ")}`
          : "") +
        "; the structure is described, not graded.";

  return {
    requestedSections,
    truncated,
    sections,
    unread,
    sectionCount: sections.length,
    expandedSectionCount,
    distinctKinds: new Set(sections.map((s) => s.kind)).size,
    distinctLabels: new Set(sections.map((s) => s.labelKey)).size,
    sequence,
    kindUses: buildKindUses(sections),
    labelUses: buildLabelUses(sections),
    runs: buildRuns(sections),
    transitions: buildTransitions(sections),
    totals,
    barLengths: lengthStats(sections, (s) => s.bars),
    lineLengths: lengthStats(sections, (s) => s.lines),
    placement: buildPlacement(sections, totals),
    landmarks: buildLandmarks(sections),
    symmetry: buildSymmetry(sections, sequence),
    patterns,
    namedForms,
    intensity,
    tempo: { bpm, beatsPerBar, secondsPerBar, derivedTotalSeconds },
    assumptions: allAssumptions,
    label,
  };
}

/** Shorter name for describeStructure. */
export const describeSongStructure = describeStructure;

/* ------------------------------------------------------------------ */
/* Transforms and comparison                                           */
/* ------------------------------------------------------------------ */

export interface TransformedStructure {
  sections: SectionObjectInput[];
  unread: UnreadSectionInput[];
  /** True when an expansion listed fewer sections than it counted. */
  truncated: boolean;
  /** What was done, in plain words. */
  description: string;
}

function toObject(section: StructureSection): SectionObjectInput {
  const object: SectionObjectInput = { label: section.label };
  if (section.kindSource === "stated") object.kind = section.kind;
  if (section.bars !== null) object.bars = section.bars;
  if (section.beats !== null) object.beats = section.beats;
  if (section.durationSeconds !== null) {
    object.durationSeconds = section.durationSeconds;
  }
  if (section.lines !== null) object.lines = section.lines;
  if (section.words !== null) object.words = section.words;
  if (section.repeatCount !== 1) object.repeatCount = section.repeatCount;
  if (section.intensity !== null) object.intensity = section.intensity;
  return object;
}

/**
 * Expand stated repeats into the played sequence: "Chorus x2"
 * becomes two chorus sections, each without a repeat of its own.
 * Listing is capped; the description carries the exact count.
 */
export function expandStructure(
  input: readonly SectionInput[] | string,
): TransformedStructure {
  const reading = describeStructure(input);
  const sections: SectionObjectInput[] = [];
  for (const section of reading.sections) {
    for (let play = 0; play < section.repeatCount; play++) {
      if (sections.length >= MAX_EXPANDED_SECTIONS) break;
      const object = toObject(section);
      delete object.repeatCount;
      sections.push(object);
    }
    if (sections.length >= MAX_EXPANDED_SECTIONS) break;
  }
  const truncated = reading.expandedSectionCount > sections.length;
  return {
    sections,
    unread: reading.unread,
    truncated,
    description:
      `${reading.sectionCount} written sections expand to ` +
      `${reading.expandedSectionCount} played sections` +
      (truncated ? `; the first ${sections.length} are listed.` : "."),
  };
}

/** Reverse the written order; repeats and lengths travel along. */
export function reverseStructure(
  input: readonly SectionInput[] | string,
): TransformedStructure {
  const reading = describeStructure(input);
  return {
    sections: [...reading.sections].reverse().map(toObject),
    unread: reading.unread,
    truncated: false,
    description: "Sections in reverse written order.",
  };
}

/**
 * Rotate the written order by a whole number of sections (negative
 * rotates the other way), as when a form is entered at a later
 * section. A rotation that is not a whole number changes nothing
 * and says so.
 */
export function rotateStructure(
  input: readonly SectionInput[] | string,
  by: number,
): TransformedStructure {
  if (!Number.isInteger(by)) {
    return {
      sections: [],
      unread: [{
        index: -1,
        given: String(by),
        reason: "a rotation states a whole number of sections",
      }],
      truncated: false,
      description: "No whole-number rotation was stated; nothing was rotated.",
    };
  }
  const reading = describeStructure(input);
  const n = reading.sections.length;
  const shift = n === 0 ? 0 : ((by % n) + n) % n;
  const rotated = [
    ...reading.sections.slice(shift),
    ...reading.sections.slice(0, shift),
  ];
  return {
    sections: rotated.map(toObject),
    unread: reading.unread,
    truncated: false,
    description:
      n === 0
        ? "No sections to rotate."
        : `Written order rotated by ${shift} ${shift === 1 ? "section" : "sections"}.`,
  };
}

export interface StructureComparison {
  sectionCounts: [number, number];
  sameSectionCount: boolean;
  sameKindSequence: boolean;
  sameLabelSequence: boolean;
  sameKindForm: boolean;
  sameLabelForm: boolean;
  /** First position where the kind identities differ; null if none. */
  firstKindDivergence: number | null;
  /** Transition identities present in both / only one sequence. */
  transitions: { shared: string[]; onlyFirst: string[]; onlySecond: string[] };
  /** Full bar totals where both are complete; difference second − first. */
  bars: { first: number | null; second: number | null; difference: number | null };
  label: string;
}

function transitionKeys(sections: readonly StructureSection[]): Set<string> {
  const keys = new Set<string>();
  for (let i = 0; i + 1 < sections.length; i++) {
    keys.add(`${displayOf(sections[i])} → ${displayOf(sections[i + 1])}`);
  }
  return keys;
}

export function compareStructures(
  first: readonly SectionInput[] | string,
  second: readonly SectionInput[] | string,
): StructureComparison {
  const a = describeStructure(first);
  const b = describeStructure(second);
  const aKeys = a.sections.map(kindKeyOf);
  const bKeys = b.sections.map(kindKeyOf);
  let divergence: number | null = null;
  for (let i = 0; i < Math.min(aKeys.length, bKeys.length); i++) {
    if (aKeys[i] !== bKeys[i]) {
      divergence = i;
      break;
    }
  }
  const aTransitions = transitionKeys(a.sections);
  const bTransitions = transitionKeys(b.sections);
  const barsFirst = a.totals.bars.total;
  const barsSecond = b.totals.bars.total;
  const sameKindSequence =
    aKeys.length === bKeys.length && aKeys.every((key, i) => key === bKeys[i]);
  const label =
    a.sectionCount === 0 || b.sectionCount === 0
      ? "One side states no sections; the other is counted as given."
      : sameKindSequence
        ? `Both sequences trace kind form ${a.sequence.kindForm} in the same ` +
          "kind order; lengths and labels are compared, not graded."
        : `Kind forms ${a.sequence.kindForm} and ${b.sequence.kindForm}` +
          (divergence !== null
            ? ` first differ at section ${divergence + 1}`
            : "; one sequence continues past the other") +
          "; the shapes are compared, not graded.";
  return {
    sectionCounts: [a.sectionCount, b.sectionCount],
    sameSectionCount: a.sectionCount === b.sectionCount,
    sameKindSequence,
    sameLabelSequence:
      a.sections.length === b.sections.length &&
      a.sections.every((s, i) => s.labelKey === b.sections[i].labelKey),
    sameKindForm: a.sequence.kindForm === b.sequence.kindForm,
    sameLabelForm: a.sequence.labelForm === b.sequence.labelForm,
    firstKindDivergence: divergence,
    transitions: {
      shared: [...aTransitions].filter((t) => bTransitions.has(t)).sort(),
      onlyFirst: [...aTransitions].filter((t) => !bTransitions.has(t)).sort(),
      onlySecond: [...bTransitions].filter((t) => !aTransitions.has(t)).sort(),
    },
    bars: {
      first: barsFirst,
      second: barsSecond,
      difference:
        barsFirst !== null && barsSecond !== null
          ? round4(barsSecond - barsFirst)
          : null,
    },
    label,
  };
}
