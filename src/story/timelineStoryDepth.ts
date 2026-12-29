// VersoPad wave22 lane3 — story timeline depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like foreshadowDepth.ts / arcDepth.ts, so the
// coordinator can barrel it into src/story/index.ts later). The
// coordinator persists strands, eras, and entries and owns undo;
// views render these derivations. Every export is prefixed
// TimelineStory / timelineStory so it cannot collide with the
// journal timeline (src/journal/timelineDepth.ts) or novelDepth's
// TimelineEvent when barrelled.
//
// A timeline entry here is a writer-declared happening placed (or
// not yet placed) in a section: which strand of time it belongs to,
// which era the writer filed it under, the story-day interval it
// occupies on the writer's own day scale, how it is presented
// (scene, summary, memory, prophecy, …), what caused it, and how old
// named entities are when it happens. Nothing is inferred from
// manuscript text: a scene full of "ten years earlier" is undated
// here until the writer records a day, and a flashback is a backward
// step in recorded days, not a tense the module detected.
//
// Deliberately distinct from its neighbours:
//   - continuity.ts checkTimelineConsistency reads StoryNode
//     storyTime stamps and reports draft-vs-story transitions,
//     inversions, and simultaneous scenes. This module is the depth
//     layer over a declared chronology: strands and eras as records
//     in their own right, interval coverage, anachrony excursions,
//     discourse dilation (story days against words spent), causal
//     chains, and entity ages checked against the day scale.
//   - novelDepth.ts TimelineEvent is a standalone happening with
//     overlaps, gaps, and display lanes. Entries here additionally
//     carry strand/era filing, presentation, causal predecessors,
//     and ages, and are read against draft order — the same event
//     can be early in the chronology and late in the telling, and
//     that displacement is the point of the module.
//   - grid.ts sortByStoryTime orders nodes. This module never
//     reorders the draft; it describes the order the writer chose.
//   - pacingDepth.ts measures how fast the telling moves. Dilation
//     here is the narrower chronology fact: how many story days an
//     entry covers against the words the writer recorded for it.
//
// Descriptive, never graded, and deliberately no composite
// "timeline score": a strictly linear chronology, a frame narrative
// that spends half the book in one backward excursion, braided
// parallel strands, and a recursive structure that keeps returning
// to the same week are all structures. Each gets separate,
// inspectable derivations; no shape, span, or mix is presented as
// better than another, and a backward step the writer marked
// intentional is counted as exactly that.
//
// Heuristics, stated plainly: days are the writer's scale (negative
// days are backstory; fractions are parts of a day) and are only
// comparable inside one document. An interval that merely touches
// another counts as overlapping it, as in novelDepth. Ellipsis and
// coverage-gap thresholds, the days-per-year used for ages, and the
// chronology-shape thresholds are documented options/constants, not
// findings. Discourse words are only read when the writer (or the
// coordinator) recorded them per entry, so a shared section's words
// are never silently double-counted across its entries. Ages are
// writer-recorded numbers; the implied-birth-day spread is
// arithmetic on those numbers, and integer ages legitimately spread
// by up to a year, which the default tolerance allows.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store timeline data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanNullableId = (raw: unknown): string | null => cleanId(raw) || null;
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;

const cleanDay = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) ? round4(raw) : null;

const cleanIdList = (raw: unknown, cap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const id = cleanId(item);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= cap) break;
  }
  return out;
};

const median = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : round4(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
};

const mean = (values: readonly number[]): number | null =>
  values.length === 0
    ? null
    : round4(values.reduce((sum, n) => sum + n, 0) / values.length);

export interface TimelineStoryNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Entry/strand/era the note is about, when there is one. */
  refId: string | null;
}

export const TIMELINE_STORY_DISCLAIMER =
  "These patterns only describe the chronology you recorded — strands, " +
  "eras, story days, and where each entry sits in the telling. They do " +
  "not judge non-linear telling, rank eras or strands, or infer dates " +
  "from the manuscript text.";

/** Default story-day gap after which a forward step reads as ellipsis. */
export const DEFAULT_TIMELINE_STORY_ELLIPSIS_DAYS = 30;
/** Default uncovered stretch reported as a coverage gap. */
export const DEFAULT_TIMELINE_STORY_GAP_DAYS = 30;
/** Default days per year for age arithmetic (fictional calendars override). */
export const DEFAULT_TIMELINE_STORY_DAYS_PER_YEAR = 365.25;
export const DEFAULT_TIMELINE_STORY_MAX_PAIRS = 50;
export const DEFAULT_TIMELINE_STORY_MAX_NOTES = 100;
export const DEFAULT_TIMELINE_STORY_MAX_ENTITY_PROFILES = 50;
export const MAX_TIMELINE_STORY_LINKS = 200;

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface TimelineStoryVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What sort of line of time a strand is. Closed vocabulary so mixes
 *  are comparable; "unspecified" is a legitimate declaration. */
export const TIMELINE_STORY_STRAND_KINDS = [
  "primary", "parallel", "frame", "flashback-line", "flashforward-line",
  "historical", "alternate", "unspecified",
] as const;
export type TimelineStoryStrandKind =
  (typeof TIMELINE_STORY_STRAND_KINDS)[number];

export const TIMELINE_STORY_STRAND_KIND_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryStrandKind>[] = [
  { id: "primary", name: "Primary",
    description: "The main line of time the telling mostly follows." },
  { id: "parallel", name: "Parallel",
    description: "A concurrent line — another place or cast living through the same stretch." },
  { id: "frame", name: "Frame",
    description: "The outer telling situation that contains or interrupts another line." },
  { id: "flashback-line", name: "Flashback line",
    description: "A sustained earlier line returned to across the telling, not a single backward step." },
  { id: "flashforward-line", name: "Flashforward line",
    description: "A sustained later line the telling visits before the primary line arrives there." },
  { id: "historical", name: "Historical",
    description: "A line set well before the primary action — ancestors, founding events, deep backstory." },
  { id: "alternate", name: "Alternate",
    description: "A branch, what-if, or divergent version of events kept beside the primary line." },
  { id: "unspecified", name: "Unspecified",
    description: "A strand is declared, its kind not recorded. It still counts." },
];

export function timelineStoryStrandKindById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryStrandKind> | null {
  return TIMELINE_STORY_STRAND_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's filing state for a strand or era. Kept beside — never
 *  overwritten by — anything derived from entries. */
export const TIMELINE_STORY_STATUSES = [
  "planned", "active", "paused", "complete", "archived", "unspecified",
] as const;
export type TimelineStoryStatus = (typeof TIMELINE_STORY_STATUSES)[number];

export const TIMELINE_STORY_STATUS_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before its entries are placed in the draft." },
  { id: "active", name: "Active",
    description: "Being written or still open in the writer's accounting." },
  { id: "paused", name: "Paused",
    description: "Set aside for now; its entries stay readable." },
  { id: "complete", name: "Complete",
    description: "The writer considers this line finished." },
  { id: "archived", name: "Archived",
    description: "Deliberately retired. Archiving is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the entries speak for themselves." },
];

export function timelineStoryStatusById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryStatus> | null {
  return TIMELINE_STORY_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** How firmly the recorded day is meant. An approximate day still
 *  orders the chronology; the precision travels with every derived
 *  number so a reader knows which spans are soft. */
export const TIMELINE_STORY_PRECISIONS = [
  "exact", "approximate", "relative", "unknown",
] as const;
export type TimelineStoryPrecision =
  (typeof TIMELINE_STORY_PRECISIONS)[number];

export const TIMELINE_STORY_PRECISION_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryPrecision>[] = [
  { id: "exact", name: "Exact",
    description: "The day is fixed in the writer's chronology." },
  { id: "approximate", name: "Approximate",
    description: "The day is placed within a stretch — a season, a year, 'around then'." },
  { id: "relative", name: "Relative",
    description: "Placed by relation to another entry ('three days after the fire') rather than absolutely." },
  { id: "unknown", name: "Unknown",
    description: "No day recorded, or none meant. The entry still counts for filing and causality." },
];

export function timelineStoryPrecisionById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryPrecision> | null {
  return TIMELINE_STORY_PRECISION_DEFS.find((d) => d.id === id) ?? null;
}

/** How the entry reaches the reader. Presentation is the writer's
 *  tag, never measured from the text: a memory presented as a full
 *  scene is tagged as the writer means it to be read. */
export const TIMELINE_STORY_PRESENTATIONS = [
  "scene", "summary", "ellipsis", "reference", "memory", "dream",
  "prophecy", "document", "offstage", "unspecified",
] as const;
export type TimelineStoryPresentation =
  (typeof TIMELINE_STORY_PRESENTATIONS)[number];

export const TIMELINE_STORY_PRESENTATION_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryPresentation>[] = [
  { id: "scene", name: "Scene",
    description: "Shown in dramatized present action, whatever its story day." },
  { id: "summary", name: "Summary",
    description: "Compressed telling — days or years covered in narration rather than scene." },
  { id: "ellipsis", name: "Ellipsis",
    description: "A marked skip: the telling jumps and the gap itself is the entry." },
  { id: "reference", name: "Reference",
    description: "Mentioned or alluded to without being shown — a name, a scar, a date on a stone." },
  { id: "memory", name: "Memory",
    description: "Reached through a character remembering, with the remembering part of the telling." },
  { id: "dream", name: "Dream",
    description: "Reached through dream, vision, or hallucination; its day may be the dreamed day." },
  { id: "prophecy", name: "Prophecy",
    description: "A future entry as foretold, promised, or feared before it happens." },
  { id: "document", name: "Document",
    description: "Reached through a letter, record, recording, or other artifact inside the story." },
  { id: "offstage", name: "Offstage",
    description: "Happens in the chronology but is never directly told; other entries feel its effects." },
  { id: "unspecified", name: "Unspecified",
    description: "Presentation not recorded. The entry still counts." },
];

export function timelineStoryPresentationById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryPresentation> | null {
  return TIMELINE_STORY_PRESENTATION_DEFS.find((d) => d.id === id) ?? null;
}

/** The entry's job in the chronology, as the writer files it. */
export const TIMELINE_STORY_ROLES = [
  "anchor", "origin", "turning-point", "consequence", "convergence",
  "divergence", "echo", "unspecified",
] as const;
export type TimelineStoryRole = (typeof TIMELINE_STORY_ROLES)[number];

export const TIMELINE_STORY_ROLE_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryRole>[] = [
  { id: "anchor", name: "Anchor",
    description: "A fixed point other entries are dated or oriented against." },
  { id: "origin", name: "Origin",
    description: "Where a line of cause begins — the first domino the writer means to count." },
  { id: "turning-point", name: "Turning point",
    description: "After this entry the chronology runs differently than before it." },
  { id: "consequence", name: "Consequence",
    description: "Filed mainly as the result of earlier entries." },
  { id: "convergence", name: "Convergence",
    description: "Where strands, casts, or lines of cause meet." },
  { id: "divergence", name: "Divergence",
    description: "Where one line splits into strands or possibilities." },
  { id: "echo", name: "Echo",
    description: "A later (or earlier) entry meant to rhyme with another across time." },
  { id: "unspecified", name: "Unspecified",
    description: "Role not recorded. The entry still counts." },
];

export function timelineStoryRoleById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryRole> | null {
  return TIMELINE_STORY_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Whole-chronology shapes. A shape is a description of the recorded
 *  structure under documented thresholds (see
 *  classifyTimelineStoryShape), never a grade: "fragmented" may be
 *  exactly the book being written. */
export const TIMELINE_STORY_SHAPES = [
  "linear", "mostly-linear", "braided", "framed", "recursive",
  "nonlinear", "fragmented", "sparse", "undated",
] as const;
export type TimelineStoryShape = (typeof TIMELINE_STORY_SHAPES)[number];

export const TIMELINE_STORY_SHAPE_DEFS:
  readonly TimelineStoryVocabDef<TimelineStoryShape>[] = [
  { id: "linear", name: "Linear",
    description: "Dated entries are told in chronological order, with no discordant pair." },
  { id: "mostly-linear", name: "Mostly linear",
    description: "Chronology and telling largely agree, with local backward or forward moves." },
  { id: "braided", name: "Braided",
    description: "Two or more substantial strands interleave while each broadly moves forward." },
  { id: "framed", name: "Framed",
    description: "One long closed backward excursion carries much of the telling between frame entries." },
  { id: "recursive", name: "Recursive",
    description: "The telling repeatedly returns to earlier story time — many excursions or backward steps." },
  { id: "nonlinear", name: "Nonlinear",
    description: "Telling order and chronology diverge substantially without one dominant excursion." },
  { id: "fragmented", name: "Fragmented",
    description: "Telling order carries almost no chronological signal among dated entries." },
  { id: "sparse", name: "Sparse",
    description: "Too few dated, placed entries to describe a shape; the counts are the description." },
  { id: "undated", name: "Undated",
    description: "No dated, placed entries yet; draft order is the only order recorded." },
];

export function timelineStoryShapeById(
  id: string,
): TimelineStoryVocabDef<TimelineStoryShape> | null {
  return TIMELINE_STORY_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export const TIMELINE_STORY_SEGMENTS = [
  "opening", "middle", "closing",
] as const;
export type TimelineStorySegment =
  (typeof TIMELINE_STORY_SEGMENTS)[number];

/** Segment (opening/middle/closing third by section count) of an index. */
export const timelineStorySegmentOf = (
  index: number,
  count: number,
): TimelineStorySegment => {
  if (count <= 0) return "opening";
  const third = Math.min(2, Math.floor((index / count) * 3));
  return TIMELINE_STORY_SEGMENTS[third] as TimelineStorySegment;
};

/* ------------------------------------------------------------------ */
/* Records: strands, eras, entries, sections                           */
/* ------------------------------------------------------------------ */

export interface TimelineStoryStrand {
  id: string;
  name: string;
  kind: TimelineStoryStrandKind;
  status: TimelineStoryStatus;
  description: string;
  /** Display token chosen by the writer/coordinator; opaque here. */
  colorToken: string;
  /** Strands this one is declared to converge with or branch from. */
  linkedStrandIds: string[];
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TimelineStoryEra {
  id: string;
  name: string;
  status: TimelineStoryStatus;
  description: string;
  /** Writer day scale; null = open at that end. */
  startDay: number | null;
  endDay: number | null;
  /** Strand the era belongs to, when it is one strand's era. */
  strandId: string | null;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TimelineStoryAge {
  entityId: string;
  /** Writer-recorded age in years at the entry; fractions allowed. */
  ageYears: number;
}

export interface TimelineStoryEntry {
  id: string;
  title: string;
  summary: string;
  strandId: string | null;
  eraId: string | null;
  /** Section where the entry is told; null = declared, not yet placed. */
  sectionId: string | null;
  /** Writer day scale; null = undated. Fractions are parts of a day. */
  startDay: number | null;
  /** Null = an instant on startDay (or undated when startDay is null). */
  endDay: number | null;
  precision: TimelineStoryPrecision;
  presentation: TimelineStoryPresentation;
  role: TimelineStoryRole;
  entityIds: string[];
  locationIds: string[];
  /** Entries the writer declares this one follows from. */
  causalPredecessorIds: string[];
  ages: TimelineStoryAge[];
  /** Words spent telling this entry, when recorded per entry. */
  discourseWords: number | null;
  /** Writer's mark that a backward step into this entry is intended. */
  intentionalAnachrony: boolean;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TimelineStorySectionRef {
  id: string;
  title: string;
  chapterId: string | null;
  kind: string;
  wordCount: number | null;
}

const cleanVocab = <T extends string>(
  raw: unknown,
  vocab: readonly T[],
  fallback: T,
): T => (vocab.includes(raw as T) ? (raw as T) : fallback);

/** Sanitize one untrusted strand. Null = no usable id. Never throws. */
export function sanitizeTimelineStoryStrand(
  raw: unknown,
): TimelineStoryStrand | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    name: cleanText(raw.name, 200) || id,
    kind: cleanVocab(raw.kind, TIMELINE_STORY_STRAND_KINDS, "unspecified"),
    status: cleanVocab(raw.status, TIMELINE_STORY_STATUSES, "unspecified"),
    description: typeof raw.description === "string"
      ? raw.description.slice(0, 4000) : "",
    colorToken: cleanText(raw.colorToken, 60) || "neutral",
    linkedStrandIds: cleanIdList(raw.linkedStrandIds, MAX_TIMELINE_STORY_LINKS)
      .filter((linked) => linked !== id),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export function sanitizeTimelineStoryStrands(
  raw: readonly unknown[],
): { strands: TimelineStoryStrand[]; dropped: number } {
  const strands: TimelineStoryStrand[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const strand = sanitizeTimelineStoryStrand(item);
    if (!strand || seen.has(strand.id)) { dropped += 1; continue; }
    seen.add(strand.id);
    strands.push(strand);
  }
  return { strands, dropped };
}

/** Sanitize one untrusted era. An end before the start is clamped to
 *  the start (analysis still flags hand-built inverted eras). */
export function sanitizeTimelineStoryEra(
  raw: unknown,
): TimelineStoryEra | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  const startDay = cleanDay(raw.startDay);
  let endDay = cleanDay(raw.endDay);
  if (startDay !== null && endDay !== null && endDay < startDay) {
    endDay = startDay;
  }
  return {
    id,
    name: cleanText(raw.name, 200) || id,
    status: cleanVocab(raw.status, TIMELINE_STORY_STATUSES, "unspecified"),
    description: typeof raw.description === "string"
      ? raw.description.slice(0, 4000) : "",
    startDay,
    endDay,
    strandId: cleanNullableId(raw.strandId),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export function sanitizeTimelineStoryEras(
  raw: readonly unknown[],
): { eras: TimelineStoryEra[]; dropped: number } {
  const eras: TimelineStoryEra[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const era = sanitizeTimelineStoryEra(item);
    if (!era || seen.has(era.id)) { dropped += 1; continue; }
    seen.add(era.id);
    eras.push(era);
  }
  return { eras, dropped };
}

const sanitizeAges = (raw: unknown): TimelineStoryAge[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TimelineStoryAge[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const entityId = cleanId(item.entityId);
    if (!entityId || seen.has(entityId)) continue;
    if (typeof item.ageYears !== "number" ||
        !Number.isFinite(item.ageYears) || item.ageYears < 0) continue;
    seen.add(entityId);
    out.push({
      entityId,
      ageYears: round2(Math.min(10000, item.ageYears)),
    });
    if (out.length >= MAX_TIMELINE_STORY_LINKS) break;
  }
  return out;
};

/** Sanitize one untrusted entry. Null = no usable id. An end day
 *  without a start day is dropped (it cannot place the entry), an
 *  end before the start clamps to an instant, an undated entry's
 *  precision reads "unknown", and a self-causal link is dropped —
 *  analysis still flags each of these on hand-built entries. */
export function sanitizeTimelineStoryEntry(
  raw: unknown,
): TimelineStoryEntry | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  const startDay = cleanDay(raw.startDay);
  let endDay = startDay === null ? null : cleanDay(raw.endDay);
  if (startDay !== null && endDay !== null && endDay < startDay) {
    endDay = startDay;
  }
  const precision = startDay === null
    ? "unknown"
    : cleanVocab(raw.precision, TIMELINE_STORY_PRECISIONS, "unknown");
  return {
    id,
    title: cleanText(raw.title, 300) || id,
    summary: typeof raw.summary === "string" ? raw.summary.slice(0, 4000) : "",
    strandId: cleanNullableId(raw.strandId),
    eraId: cleanNullableId(raw.eraId),
    sectionId: cleanNullableId(raw.sectionId),
    startDay,
    endDay,
    precision,
    presentation: cleanVocab(
      raw.presentation, TIMELINE_STORY_PRESENTATIONS, "unspecified"),
    role: cleanVocab(raw.role, TIMELINE_STORY_ROLES, "unspecified"),
    entityIds: cleanIdList(raw.entityIds, MAX_TIMELINE_STORY_LINKS),
    locationIds: cleanIdList(raw.locationIds, MAX_TIMELINE_STORY_LINKS),
    causalPredecessorIds: cleanIdList(
      raw.causalPredecessorIds, MAX_TIMELINE_STORY_LINKS)
      .filter((pred) => pred !== id),
    ages: sanitizeAges(raw.ages),
    discourseWords: typeof raw.discourseWords === "number" &&
        Number.isFinite(raw.discourseWords) && raw.discourseWords >= 0
      ? Math.min(10_000_000, Math.trunc(raw.discourseWords)) : null,
    intentionalAnachrony: raw.intentionalAnachrony === true,
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export function sanitizeTimelineStoryEntries(
  raw: readonly unknown[],
): { entries: TimelineStoryEntry[]; dropped: number } {
  const entries: TimelineStoryEntry[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const entry = sanitizeTimelineStoryEntry(item);
    if (!entry || seen.has(entry.id)) { dropped += 1; continue; }
    seen.add(entry.id);
    entries.push(entry);
  }
  return { entries, dropped };
}

export function sanitizeTimelineStorySection(
  raw: unknown,
): TimelineStorySectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 300) || id,
    chapterId: cleanNullableId(raw.chapterId),
    kind: cleanText(raw.kind, 40).toLowerCase() || "scene",
    wordCount: typeof raw.wordCount === "number" &&
        Number.isFinite(raw.wordCount) && raw.wordCount >= 0
      ? Math.trunc(raw.wordCount) : null,
  };
}

export function sanitizeTimelineStorySections(
  raw: readonly unknown[],
): { sections: TimelineStorySectionRef[]; dropped: number } {
  const sections: TimelineStorySectionRef[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeTimelineStorySection(item);
    if (!section || seen.has(section.id)) { dropped += 1; continue; }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, dropped };
}

/** Adapt generic section-shaped rows (id/title/chapterId/kind and a
 *  word count under wordCount or words) in caller order = draft order. */
export function timelineStorySectionsFromSections(
  raw: readonly unknown[],
): TimelineStorySectionRef[] {
  const adapted = raw.map((item) => {
    if (!isRecord(item)) return item;
    return {
      ...item,
      wordCount: item.wordCount ?? item.words,
    };
  });
  return sanitizeTimelineStorySections(adapted).sections;
}

/* ------------------------------------------------------------------ */
/* Record upkeep: upsert / remove / search / prune                     */
/* ------------------------------------------------------------------ */

export interface TimelineStoryUpsertResult<T> {
  records: T[];
  /** True when an existing record was replaced, false when appended. */
  replaced: boolean;
}

const upsertById = <T extends { id: string }>(
  records: readonly T[],
  record: T,
): TimelineStoryUpsertResult<T> => {
  const index = records.findIndex((r) => r.id === record.id);
  if (index < 0) return { records: [...records, record], replaced: false };
  const next = [...records];
  next[index] = record;
  return { records: next, replaced: true };
};

const removeById = <T extends { id: string }>(
  records: readonly T[],
  id: string,
): { records: T[]; removed: boolean } => {
  const next = records.filter((r) => r.id !== id);
  return { records: next, removed: next.length !== records.length };
};

export const upsertTimelineStoryStrand = (
  strands: readonly TimelineStoryStrand[],
  strand: TimelineStoryStrand,
): TimelineStoryUpsertResult<TimelineStoryStrand> =>
  upsertById(strands, strand);
export const removeTimelineStoryStrand = (
  strands: readonly TimelineStoryStrand[],
  id: string,
): { records: TimelineStoryStrand[]; removed: boolean } =>
  removeById(strands, id);
export const upsertTimelineStoryEra = (
  eras: readonly TimelineStoryEra[],
  era: TimelineStoryEra,
): TimelineStoryUpsertResult<TimelineStoryEra> => upsertById(eras, era);
export const removeTimelineStoryEra = (
  eras: readonly TimelineStoryEra[],
  id: string,
): { records: TimelineStoryEra[]; removed: boolean } =>
  removeById(eras, id);
export const upsertTimelineStoryEntry = (
  entries: readonly TimelineStoryEntry[],
  entry: TimelineStoryEntry,
): TimelineStoryUpsertResult<TimelineStoryEntry> =>
  upsertById(entries, entry);
export const removeTimelineStoryEntry = (
  entries: readonly TimelineStoryEntry[],
  id: string,
): { records: TimelineStoryEntry[]; removed: boolean } =>
  removeById(entries, id);

/** Normalized lookup key for a writer name (case/space-insensitive). */
export const timelineStoryNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const searchByText = <T>(
  records: readonly T[],
  query: string,
  textOf: (record: T) => string,
): T[] => {
  const needle = timelineStoryNameKey(query);
  if (!needle) return [...records];
  return records.filter((r) =>
    timelineStoryNameKey(textOf(r)).includes(needle));
};

export const searchTimelineStoryStrands = (
  strands: readonly TimelineStoryStrand[],
  query: string,
): TimelineStoryStrand[] =>
  searchByText(strands, query, (s) => `${s.name} ${s.description} ${s.kind}`);
export const searchTimelineStoryEras = (
  eras: readonly TimelineStoryEra[],
  query: string,
): TimelineStoryEra[] =>
  searchByText(eras, query, (e) => `${e.name} ${e.description}`);
export const searchTimelineStoryEntries = (
  entries: readonly TimelineStoryEntry[],
  query: string,
): TimelineStoryEntry[] =>
  searchByText(entries, query, (e) =>
    `${e.title} ${e.summary} ${e.presentation} ${e.role}`);

export interface TimelineStoryPrunedEntries {
  entries: TimelineStoryEntry[];
  /** References cleared because their target no longer exists. */
  clearedSectionRefs: number;
  clearedStrandRefs: number;
  clearedEraRefs: number;
  clearedCausalRefs: number;
}

/** Clear references to sections/strands/eras/entries that no longer
 *  exist, returning copies. Analysis itself never prunes — it reports
 *  dangling references — so pruning stays an explicit writer action. */
export function pruneTimelineStoryEntries(
  entries: readonly TimelineStoryEntry[],
  known: {
    sectionIds?: Iterable<string>;
    strandIds?: Iterable<string>;
    eraIds?: Iterable<string>;
  } = {},
): TimelineStoryPrunedEntries {
  const entryIds = new Set(entries.map((e) => e.id));
  const sectionIds = known.sectionIds ? new Set(known.sectionIds) : null;
  const strandIds = known.strandIds ? new Set(known.strandIds) : null;
  const eraIds = known.eraIds ? new Set(known.eraIds) : null;
  let clearedSectionRefs = 0;
  let clearedStrandRefs = 0;
  let clearedEraRefs = 0;
  let clearedCausalRefs = 0;
  const pruned = entries.map((entry) => {
    let { sectionId, strandId, eraId } = entry;
    if (sectionIds && sectionId !== null && !sectionIds.has(sectionId)) {
      sectionId = null;
      clearedSectionRefs += 1;
    }
    if (strandIds && strandId !== null && !strandIds.has(strandId)) {
      strandId = null;
      clearedStrandRefs += 1;
    }
    if (eraIds && eraId !== null && !eraIds.has(eraId)) {
      eraId = null;
      clearedEraRefs += 1;
    }
    const causalPredecessorIds = entry.causalPredecessorIds.filter((pred) => {
      const keep = entryIds.has(pred) && pred !== entry.id;
      if (!keep) clearedCausalRefs += 1;
      return keep;
    });
    return { ...entry, sectionId, strandId, eraId, causalPredecessorIds };
  });
  return {
    entries: pruned,
    clearedSectionRefs,
    clearedStrandRefs,
    clearedEraRefs,
    clearedCausalRefs,
  };
}

/* ------------------------------------------------------------------ */
/* Interval arithmetic on the writer day scale                         */
/* ------------------------------------------------------------------ */

/** Effective end of an entry: endDay, else its start instant, else
 *  null when undated. A hand-built end before the start reads as an
 *  instant at the start (analysis flags the inversion). */
export function timelineStoryEntryEndDay(
  entry: Pick<TimelineStoryEntry, "startDay" | "endDay">,
): number | null {
  if (entry.startDay === null || !Number.isFinite(entry.startDay)) return null;
  if (entry.endDay === null || !Number.isFinite(entry.endDay)) {
    return entry.startDay;
  }
  return Math.max(entry.startDay, entry.endDay);
}

/** Duration in story days; an instant is 0, undated is null. */
export function timelineStoryEntryDurationDays(
  entry: Pick<TimelineStoryEntry, "startDay" | "endDay">,
): number | null {
  const end = timelineStoryEntryEndDay(entry);
  if (end === null || entry.startDay === null) return null;
  return round4(end - entry.startDay);
}

export interface TimelineStoryIntervalRelation {
  /** Shared span in days; 0 when intervals only touch, null when
   *  either entry is undated. Negative never occurs: disjoint
   *  intervals report 0 here and their separation in gapDays. */
  overlapDays: number | null;
  /** Separation in days when disjoint; 0 when touching/overlapping. */
  gapDays: number | null;
  /** True when intervals intersect or touch (overlapDays >= 0 and
   *  gapDays === 0), matching novelDepth's touching-counts rule. */
  intersects: boolean;
}

export function timelineStoryIntervalRelation(
  a: Pick<TimelineStoryEntry, "startDay" | "endDay">,
  b: Pick<TimelineStoryEntry, "startDay" | "endDay">,
): TimelineStoryIntervalRelation {
  const aEnd = timelineStoryEntryEndDay(a);
  const bEnd = timelineStoryEntryEndDay(b);
  if (a.startDay === null || b.startDay === null ||
      aEnd === null || bEnd === null) {
    return { overlapDays: null, gapDays: null, intersects: false };
  }
  const overlap = Math.min(aEnd, bEnd) - Math.max(a.startDay, b.startDay);
  if (overlap >= 0) {
    return { overlapDays: round4(overlap), gapDays: 0, intersects: true };
  }
  return { overlapDays: 0, gapDays: round4(-overlap), intersects: false };
}

/** Dated entries intersecting [fromDay, toDay], chronological. With
 *  `startsWithin`, only entries whose start falls in the range.
 *  Archived entries are excluded unless asked for. */
export function timelineStoryEntriesInDayRange(
  entries: readonly TimelineStoryEntry[],
  fromDay: number,
  toDay: number,
  options: { startsWithin?: boolean; includeArchived?: boolean } = {},
): TimelineStoryEntry[] {
  const from = Math.min(fromDay, toDay);
  const to = Math.max(fromDay, toDay);
  return entries
    .filter((entry) => {
      if (entry.archived && !options.includeArchived) return false;
      if (entry.startDay === null) return false;
      const end = timelineStoryEntryEndDay(entry) as number;
      return options.startsWithin
        ? entry.startDay >= from && entry.startDay <= to
        : entry.startDay <= to && end >= from;
    })
    .sort(compareChronological);
}

const compareChronological = (
  a: TimelineStoryEntry,
  b: TimelineStoryEntry,
): number => {
  const aStart = a.startDay ?? Number.POSITIVE_INFINITY;
  const bStart = b.startDay ?? Number.POSITIVE_INFINITY;
  const aEnd = timelineStoryEntryEndDay(a) ?? Number.POSITIVE_INFINITY;
  const bEnd = timelineStoryEntryEndDay(b) ?? Number.POSITIVE_INFINITY;
  return aStart - bStart || aEnd - bEnd ||
    a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
};

/** Active dated entries in chronological order (start, end, title,
 *  id — deterministic even for same-day instants). */
export function timelineStoryChronologicalEntries(
  entries: readonly TimelineStoryEntry[],
  options: { includeArchived?: boolean; includeUndated?: boolean } = {},
): TimelineStoryEntry[] {
  return entries
    .filter((e) =>
      (options.includeArchived || !e.archived) &&
      (options.includeUndated || e.startDay !== null))
    .sort(compareChronological);
}

/** Eras containing a story day, narrowest declared span first (open
 *  ends count as unbounded), then latest start, name, id. Archived
 *  eras are excluded unless asked for. */
export function timelineStoryErasForDay(
  eras: readonly TimelineStoryEra[],
  day: number,
  options: { includeArchived?: boolean } = {},
): TimelineStoryEra[] {
  const spanOf = (era: TimelineStoryEra): number =>
    era.startDay === null || era.endDay === null
      ? Number.POSITIVE_INFINITY
      : Math.max(0, era.endDay - era.startDay);
  return eras
    .filter((era) =>
      (options.includeArchived || !era.archived) &&
      (era.startDay === null || day >= era.startDay) &&
      (era.endDay === null || day <= era.endDay))
    .sort((a, b) =>
      spanOf(a) - spanOf(b) ||
      (b.startDay ?? Number.NEGATIVE_INFINITY) -
        (a.startDay ?? Number.NEGATIVE_INFINITY) ||
      a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/* ------------------------------------------------------------------ */
/* Transitions and chronology shape                                    */
/* ------------------------------------------------------------------ */

export const TIMELINE_STORY_TRANSITION_KINDS = [
  "continuation", "ellipsis", "overlap", "simultaneous", "backward",
  "unknown",
] as const;
export type TimelineStoryTransitionKind =
  (typeof TIMELINE_STORY_TRANSITION_KINDS)[number];

export interface TimelineStoryTransition {
  fromEntryId: string;
  toEntryId: string;
  kind: TimelineStoryTransitionKind;
  /** to.startDay - from.startDay; null when either is undated. */
  deltaStartDays: number | null;
  /** to.startDay - from effective end; negative = starts inside the
   *  previous entry's interval. Null when either is undated. */
  intervalGapDays: number | null;
  /** Writer marked the step into the later-told entry intentional. */
  intentional: boolean;
}

/** Classify one step in telling order. Precedence: unknown (undated)
 *  > backward (starts earlier) > simultaneous (same start) > overlap
 *  (starts inside the previous interval) > ellipsis (interval gap
 *  beyond the threshold) > continuation. */
export function classifyTimelineStoryTransition(
  from: TimelineStoryEntry,
  to: TimelineStoryEntry,
  ellipsisThresholdDays: number = DEFAULT_TIMELINE_STORY_ELLIPSIS_DAYS,
): TimelineStoryTransition {
  const base = {
    fromEntryId: from.id,
    toEntryId: to.id,
    intentional: to.intentionalAnachrony,
  };
  const fromEnd = timelineStoryEntryEndDay(from);
  if (from.startDay === null || to.startDay === null || fromEnd === null) {
    return {
      ...base, kind: "unknown", deltaStartDays: null, intervalGapDays: null,
    };
  }
  const deltaStartDays = round4(to.startDay - from.startDay);
  const intervalGapDays = round4(to.startDay - fromEnd);
  const threshold = Number.isFinite(ellipsisThresholdDays) &&
      ellipsisThresholdDays >= 0
    ? ellipsisThresholdDays
    : DEFAULT_TIMELINE_STORY_ELLIPSIS_DAYS;
  const kind: TimelineStoryTransitionKind =
    deltaStartDays < 0 ? "backward"
    : deltaStartDays === 0 ? "simultaneous"
    : intervalGapDays < 0 ? "overlap"
    : intervalGapDays > threshold ? "ellipsis"
    : "continuation";
  return { ...base, kind, deltaStartDays, intervalGapDays };
}

export interface TimelineStoryShapeMetrics {
  datedPlacedCount: number;
  /** (concordant - discordant) / (concordant + discordant), -1..1;
   *  null when no comparable pair exists. */
  concordance: number | null;
  discordantPairs: number;
  /** Backward transitions / dated transitions, 0..1. */
  backwardShare: number;
  /** Strands holding at least 20% of dated placed entries. */
  substantialStrandCount: number;
  excursionCount: number;
  /** Entries in the longest closed backward excursion / dated placed. */
  longestClosedExcursionShare: number;
  prolepticSpikeCount: number;
}

/** Describe the whole chronology under fixed, documented thresholds.
 *  Precedence: undated (none dated+placed) > sparse (<3) > framed
 *  (one closed excursion carries >=40% and there are at most 2) >
 *  braided (>=2 substantial strands, concordance >=0.5) > recursive
 *  (>=3 excursions or backward share >=0.35) > linear (no discordant
 *  pair) > mostly-linear (concordance >=0.8) > fragmented
 *  (concordance <0.2) > nonlinear. */
export function classifyTimelineStoryShape(
  metrics: TimelineStoryShapeMetrics,
): TimelineStoryShape {
  if (metrics.datedPlacedCount === 0) return "undated";
  if (metrics.datedPlacedCount < 3) return "sparse";
  if (metrics.longestClosedExcursionShare >= 0.4 &&
      metrics.excursionCount >= 1 && metrics.excursionCount <= 2) {
    return "framed";
  }
  const concordance = metrics.concordance ?? 0;
  if (metrics.substantialStrandCount >= 2 && concordance >= 0.5) {
    return "braided";
  }
  if (metrics.excursionCount >= 3 || metrics.backwardShare >= 0.35) {
    return "recursive";
  }
  if (metrics.discordantPairs === 0) return "linear";
  if (concordance >= 0.8) return "mostly-linear";
  if (concordance < 0.2) return "fragmented";
  return "nonlinear";
}

/* ------------------------------------------------------------------ */
/* Analysis                                                            */
/* ------------------------------------------------------------------ */

export interface AnalyzeTimelineStoryOptions {
  ellipsisThresholdDays?: number;
  /** Uncovered stretches longer than this are reported. Default 30. */
  gapThresholdDays?: number;
  /** Forward spike height that reads as proleptic. Defaults to the
   *  ellipsis threshold. */
  prolepticSpikeDays?: number;
  daysPerYear?: number;
  /** Implied-birth-day spread allowed before ages read inconsistent.
   *  Defaults to one year on the configured scale. */
  ageToleranceDays?: number;
  maxPairs?: number;
  maxNotes?: number;
  maxEntityProfiles?: number;
}

export interface TimelineStoryMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

export interface TimelineStoryPlacedEntry extends TimelineStoryEntry {
  sectionIndex: number;
  segment: TimelineStorySegment;
  /** Position among placed active entries in telling order. */
  draftIndex: number;
  /** Position among dated placed entries chronologically; null undated. */
  chronoRank: number | null;
  durationDays: number | null;
  /** Draft percentile minus chrono percentile among dated placed
   *  entries (-1..1): positive = told later than its chronology
   *  (delayed), negative = told earlier (anticipated). Null undated. */
  displacement: number | null;
}

export interface TimelineStoryExcursion {
  /** Entry where telling first steps below the frontier. */
  startEntryId: string;
  entryIds: string[];
  /** Furthest story day reached before the excursion began. */
  frontierDay: number;
  earliestDay: number;
  /** frontierDay - earliestDay: how far back the excursion reaches. */
  depthDays: number;
  /** Entry that returns telling to at/above the frontier, if any. */
  returnEntryId: string | null;
  closed: boolean;
  /** Every entry in the excursion was marked intentional. */
  allIntentional: boolean;
}

export interface TimelineStoryProlepticSpike {
  entryId: string;
  previousEntryId: string;
  nextEntryId: string;
  /** Days ahead of the previous dated entry. */
  reachDays: number;
  /** Days the following entry drops back below the spike. */
  returnDropDays: number;
}

export interface TimelineStoryDirectionRun {
  direction: "forward" | "backward" | "same";
  entryIds: string[];
  /** Signed start-day change across the run. */
  netDeltaDays: number;
}

export interface TimelineStoryCoverageGap {
  afterEntryId: string;
  beforeEntryId: string;
  startDay: number;
  endDay: number;
  days: number;
}

export interface TimelineStoryDurationBand {
  id: string;
  label: string;
  count: number;
  share: number;
}

export const TIMELINE_STORY_DURATION_BANDS: ReadonlyArray<{
  id: string; label: string; min: number; max: number;
}> = Object.freeze([
  { id: "instant", label: "Instant", min: 0, max: 0 },
  { id: "part-day", label: "Part of a day", min: 0, max: 1 },
  { id: "1-7-days", label: "1–7 days", min: 1, max: 7 },
  { id: "8-30-days", label: "8–30 days", min: 8, max: 30 },
  { id: "31-365-days", label: "31–365 days", min: 31, max: 365 },
  { id: "366-plus-days", label: "366+ days", min: 366,
    max: Number.POSITIVE_INFINITY },
]);

export interface TimelineStoryDilation {
  /** Ranged entries with recorded discourse words. */
  measuredEntries: number;
  totalDiscourseWords: number;
  totalStoryDays: number;
  /** Aggregate words / aggregate story days over measured entries. */
  aggregateWordsPerStoryDay: number | null;
  medianWordsPerStoryDay: number | null;
  minWordsPerStoryDay: number | null;
  maxWordsPerStoryDay: number | null;
  /** Instant entries with recorded words (no per-day rate exists). */
  instantEntriesWithWords: number;
  instantDiscourseWords: number;
  /** Undated entries with recorded words. */
  undatedEntriesWithWords: number;
  bands: TimelineStoryDurationBand[];
  byPresentation: Array<{
    presentation: TimelineStoryPresentation;
    measuredEntries: number;
    medianWordsPerStoryDay: number | null;
  }>;
}

export interface TimelineStoryStrandTrack {
  strandId: string;
  name: string;
  kind: TimelineStoryStrandKind;
  status: TimelineStoryStatus;
  archived: boolean;
  entryCount: number;
  /** Share of active entries. */
  share: number;
  placedCount: number;
  datedCount: number;
  spanStartDay: number | null;
  spanEndDay: number | null;
  spanDays: number | null;
  coveredDays: number;
  coverageGapCount: number;
  largestCoverageGapDays: number | null;
  backwardSteps: number;
  intentionalBackwardSteps: number;
  firstDraftSectionIndex: number | null;
  lastDraftSectionIndex: number | null;
  eraIds: string[];
  entityIds: string[];
  convergenceEntryIds: string[];
  /** Overlapping pairs with entries of other strands (exact). */
  parallelOverlapPairs: number;
  entryIds: string[];
}

export interface TimelineStoryEraProfile {
  eraId: string;
  name: string;
  status: TimelineStoryStatus;
  archived: boolean;
  startDay: number | null;
  endDay: number | null;
  /** Declared span; null when either end is open. */
  spanDays: number | null;
  strandId: string | null;
  /** Active entries the writer filed under this era. */
  declaredEntryIds: string[];
  /** Dated active entries whose start falls inside the era range. */
  inRangeEntryIds: string[];
  /** Declared entries dated outside the era range. */
  declaredOutsideEntryIds: string[];
  /** In-range entries not declared under this era. */
  insideUndeclaredEntryIds: string[];
  firstDraftSectionIndex: number | null;
}

export interface TimelineStoryEraRelation {
  firstEraId: string;
  secondEraId: string;
  relation: "overlap" | "nested" | "adjacent" | "disjoint";
  /** Shared days; null when the overlap is unbounded (open ends). */
  overlapDays: number | null;
  /** Separation when disjoint; 0 otherwise. */
  gapDays: number;
}

export interface TimelineStoryCausalPair {
  predecessorId: string;
  entryId: string;
  /** entry.startDay - predecessor.startDay; null when either undated. */
  spanDays: number | null;
  timing: "before" | "overlapping" | "after" | "unknown";
}

export interface TimelineStoryCausalReport {
  declaredLinks: number;
  resolvedLinks: number;
  danglingLinks: number;
  selfLinks: number;
  pairs: TimelineStoryCausalPair[];
  truncatedPairs: number;
  causeStartsAfterEffectPairs: number;
  causeOverlapsEffectPairs: number;
  medianSpanDays: number | null;
  maxSpanDays: number | null;
  rootEntryIds: string[];
  leafEntryIds: string[];
  /** Longest resolved causal chain in entries; null when a cycle
   *  leaves part of the graph unresolved. */
  longestChainLength: number | null;
  longestChainEntryIds: string[];
  /** Entries Kahn removal could not resolve (in, or downstream of,
   *  a causal cycle). Empty for a DAG. */
  unresolvedCycleEntryIds: string[];
}

export interface TimelineStoryAgeTrack {
  entityId: string;
  observations: Array<{
    entryId: string;
    startDay: number;
    ageYears: number;
    impliedBirthDay: number;
  }>;
  /** Max minus min implied birth day across observations. */
  impliedBirthSpreadDays: number;
  medianImpliedBirthDay: number;
  /** Spread beyond the configured tolerance. */
  inconsistent: boolean;
  /** Consecutive observations where age fell as story day rose. */
  ageRegressions: number;
  firstAgeYears: number;
  lastAgeYears: number;
}

export interface TimelineStoryEntityTrack {
  entityId: string;
  entryCount: number;
  placedCount: number;
  datedCount: number;
  strandIds: string[];
  eraIds: string[];
  firstStoryDay: number | null;
  lastStoryDay: number | null;
  storySpanDays: number | null;
  /** Largest story-day gap between consecutive dated appearances. */
  longestAbsenceDays: number | null;
  firstDraftSectionIndex: number | null;
  lastDraftSectionIndex: number | null;
  entryIds: string[];
}

export interface TimelineStorySectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: TimelineStorySegment;
  entryIds: string[];
  strandIds: string[];
  datedCount: number;
  earliestDay: number | null;
  latestDay: number | null;
  /** Latest minus earliest start day inside the section. */
  internalSpanDays: number | null;
  /** Entries in this section told after an entry set later. */
  backwardArrivals: number;
}

export interface TimelineStorySegmentProfile {
  segment: TimelineStorySegment;
  sectionCount: number;
  placedEntries: number;
  datedEntries: number;
  meanStoryDay: number | null;
  backwardArrivals: number;
  strandIds: string[];
  presentationMix: TimelineStoryMixEntry<TimelineStoryPresentation>[];
}

export interface TimelineStoryConcentration {
  /** Shannon entropy (nats) over strand shares of assigned entries. */
  entropy: number;
  /** exp(entropy): the effective number of strands. */
  effectiveStrandCount: number;
  topStrandId: string | null;
  topShare: number;
}

export interface TimelineStoryParallelOverlap {
  firstEntryId: string;
  secondEntryId: string;
  firstStrandId: string;
  secondStrandId: string;
  overlapDays: number;
}

export interface TimelineStoryAnalysis {
  strandCount: number;
  eraCount: number;
  sectionCount: number;
  /** Active (non-archived, deduplicated) entries analysed. */
  entryCount: number;
  archivedEntryCount: number;
  duplicateRecordsIgnored: number;
  placedCount: number;
  unplacedCount: number;
  danglingSectionCount: number;
  datedCount: number;
  undatedCount: number;
  datedPlacedCount: number;
  strandAssignedCount: number;
  strandUnassignedCount: number;
  danglingStrandCount: number;
  eraDeclaredCount: number;
  eraUndeclaredCount: number;
  danglingEraCount: number;
  placedShare: number;
  datedShare: number;
  shape: TimelineStoryShape;
  shapeMetrics: TimelineStoryShapeMetrics;
  /** Placed active entries in telling order. */
  placedEntries: TimelineStoryPlacedEntry[];
  draftOrderEntryIds: string[];
  chronologicalEntryIds: string[];
  concordantPairs: number;
  discordantPairs: number;
  tiedPairs: number;
  concordance: number | null;
  inversionSamples: Array<{ earlierEntryId: string; laterEntryId: string }>;
  inversionSamplesTruncated: boolean;
  transitions: TimelineStoryTransition[];
  transitionMix: TimelineStoryMixEntry<TimelineStoryTransitionKind>[];
  backwardSteps: number;
  intentionalBackwardSteps: number;
  largestForwardJumpDays: number | null;
  largestBackwardJumpDays: number | null;
  excursions: TimelineStoryExcursion[];
  prolepticSpikes: TimelineStoryProlepticSpike[];
  directionRuns: TimelineStoryDirectionRun[];
  spanStartDay: number | null;
  spanEndDay: number | null;
  spanDays: number | null;
  coveredDays: number;
  coverageShare: number | null;
  coverageGaps: TimelineStoryCoverageGap[];
  largestCoverageGapDays: number | null;
  /** Dated entries per 30 story days of span; null without a span. */
  entriesPer30StoryDays: number | null;
  durationBands: TimelineStoryDurationBand[];
  medianDurationDays: number | null;
  meanDurationDays: number | null;
  maxDurationDays: number | null;
  /** Sum of entry durations; overlaps are counted per entry. */
  totalEntryDays: number;
  dilation: TimelineStoryDilation;
  precisionMix: TimelineStoryMixEntry<TimelineStoryPrecision>[];
  presentationMix: TimelineStoryMixEntry<TimelineStoryPresentation>[];
  roleMix: TimelineStoryMixEntry<TimelineStoryRole>[];
  strandKindMix: TimelineStoryMixEntry<TimelineStoryStrandKind>[];
  strandTracks: TimelineStoryStrandTrack[];
  eraProfiles: TimelineStoryEraProfile[];
  eraRelations: TimelineStoryEraRelation[];
  truncatedEraRelations: number;
  causal: TimelineStoryCausalReport;
  ageTracks: TimelineStoryAgeTrack[];
  truncatedAgeTracks: number;
  inconsistentAgeEntityIds: string[];
  entityTracks: TimelineStoryEntityTrack[];
  truncatedEntityTracks: number;
  sectionProfiles: TimelineStorySectionProfile[];
  sectionsWithEntries: number;
  sectionCoverage: number;
  multiStrandSectionIds: string[];
  segmentProfiles: TimelineStorySegmentProfile[];
  concentration: TimelineStoryConcentration;
  parallelOverlapCount: number;
  parallelOverlaps: TimelineStoryParallelOverlap[];
  simultaneousGroups: Array<{ startDay: number; entryIds: string[] }>;
  truncatedSimultaneousGroups: number;
  notes: TimelineStoryNote[];
  truncatedNotes: number;
}

const cleanOption = (
  raw: number | undefined,
  fallback: number,
  min: number,
): number =>
  raw !== undefined && Number.isFinite(raw) && raw >= min ? raw : fallback;
const cleanCap = (raw: number | undefined, fallback: number): number =>
  raw !== undefined && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const dedupeById = <T extends { id: string }>(
  records: readonly T[],
): { records: T[]; duplicates: number } => {
  const seen = new Set<string>();
  const out: T[] = [];
  let duplicates = 0;
  for (const record of records) {
    if (seen.has(record.id)) { duplicates += 1; continue; }
    seen.add(record.id);
    out.push(record);
  }
  return { records: out, duplicates };
};

const mixOf = <T extends string>(
  values: readonly T[],
  vocab: readonly T[],
): TimelineStoryMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return vocab
    .filter((id) => counts.has(id))
    .map((id) => ({
      id,
      count: counts.get(id) as number,
      share: share(counts.get(id) as number, values.length),
    }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
};

interface MergedCoverage {
  coveredDays: number;
  gaps: TimelineStoryCoverageGap[];
  spanStartDay: number | null;
  spanEndDay: number | null;
}

/** Merge dated intervals (touching merges) and report uncovered
 *  stretches longer than the threshold. Input need not be sorted. */
const mergedCoverage = (
  dated: readonly TimelineStoryEntry[],
  gapThresholdDays: number,
): MergedCoverage => {
  const sorted = [...dated].sort(compareChronological);
  if (sorted.length === 0) {
    return { coveredDays: 0, gaps: [], spanStartDay: null, spanEndDay: null };
  }
  const gaps: TimelineStoryCoverageGap[] = [];
  let coveredDays = 0;
  let coverStart = sorted[0]?.startDay as number;
  let coverEnd = timelineStoryEntryEndDay(sorted[0] as TimelineStoryEntry) as number;
  let coverEndEntryId = (sorted[0] as TimelineStoryEntry).id;
  const spanStartDay = coverStart;
  let spanEndDay = coverEnd;
  for (const entry of sorted.slice(1)) {
    const start = entry.startDay as number;
    const end = timelineStoryEntryEndDay(entry) as number;
    spanEndDay = Math.max(spanEndDay, end);
    if (start <= coverEnd) {
      if (end > coverEnd) { coverEnd = end; coverEndEntryId = entry.id; }
    } else {
      coveredDays += coverEnd - coverStart;
      const days = round4(start - coverEnd);
      if (days > gapThresholdDays) {
        gaps.push({
          afterEntryId: coverEndEntryId,
          beforeEntryId: entry.id,
          startDay: round4(coverEnd),
          endDay: start,
          days,
        });
      }
      coverStart = start;
      coverEnd = end;
      coverEndEntryId = entry.id;
    }
  }
  coveredDays += coverEnd - coverStart;
  return {
    coveredDays: round4(coveredDays),
    gaps,
    spanStartDay,
    spanEndDay: round4(spanEndDay),
  };
};

/** Discordant pairs (i<j but start_i > start_j) by merge sort, so a
 *  long chronology never pays the quadratic pair scan for the count. */
const countDiscordant = (values: readonly number[]): number => {
  const work = [...values];
  const buffer = new Array<number>(work.length);
  let discordant = 0;
  const sortRange = (lo: number, hi: number): void => {
    if (hi - lo < 2) return;
    const mid = Math.floor((lo + hi) / 2);
    sortRange(lo, mid);
    sortRange(mid, hi);
    let i = lo;
    let j = mid;
    let k = lo;
    while (i < mid && j < hi) {
      if ((work[i] as number) <= (work[j] as number)) {
        buffer[k] = work[i] as number; i += 1;
      } else {
        buffer[k] = work[j] as number; j += 1;
        discordant += mid - i;
      }
      k += 1;
    }
    while (i < mid) { buffer[k] = work[i] as number; i += 1; k += 1; }
    while (j < hi) { buffer[k] = work[j] as number; j += 1; k += 1; }
    for (let t = lo; t < hi; t += 1) work[t] = buffer[t] as number;
  };
  sortRange(0, work.length);
  return discordant;
};

const percentile = (rank: number, count: number): number =>
  count <= 1 ? 0 : rank / (count - 1);

/**
 * Analyse a declared chronology against draft order. Archived
 * entries are counted and excluded from every derivation; duplicate
 * ids keep their first record. Span/coverage/duration/causal/age/
 * entity derivations cover all active dated entries (placed or
 * not); transitions, excursions, concordance, and displacement
 * cover dated placed entries, because only those have a telling
 * position. Deterministic for a given input order; totals always
 * cover every active entry even when samples are capped.
 */
export function analyzeTimelineStory(
  strandsInput: readonly TimelineStoryStrand[],
  erasInput: readonly TimelineStoryEra[],
  entriesInput: readonly TimelineStoryEntry[],
  sectionsInput: readonly TimelineStorySectionRef[],
  options: AnalyzeTimelineStoryOptions = {},
): TimelineStoryAnalysis {
  const ellipsisThreshold = cleanOption(
    options.ellipsisThresholdDays,
    DEFAULT_TIMELINE_STORY_ELLIPSIS_DAYS, 0);
  const gapThreshold = cleanOption(
    options.gapThresholdDays, DEFAULT_TIMELINE_STORY_GAP_DAYS, 0);
  const spikeThreshold = cleanOption(
    options.prolepticSpikeDays, ellipsisThreshold, 0);
  const daysPerYear = cleanOption(
    options.daysPerYear, DEFAULT_TIMELINE_STORY_DAYS_PER_YEAR, 1);
  const ageTolerance = cleanOption(
    options.ageToleranceDays, daysPerYear, 0);
  const maxPairs = cleanCap(options.maxPairs, DEFAULT_TIMELINE_STORY_MAX_PAIRS);
  const maxNotes = cleanCap(options.maxNotes, DEFAULT_TIMELINE_STORY_MAX_NOTES);
  const maxEntityProfiles = cleanCap(
    options.maxEntityProfiles, DEFAULT_TIMELINE_STORY_MAX_ENTITY_PROFILES);

  const strandsDedup = dedupeById(strandsInput);
  const erasDedup = dedupeById(erasInput);
  const entriesDedup = dedupeById(entriesInput);
  const sectionsDedup = dedupeById(sectionsInput);
  const strands = strandsDedup.records;
  const eras = erasDedup.records;
  const sections = sectionsDedup.records;
  const duplicateRecordsIgnored = strandsDedup.duplicates +
    erasDedup.duplicates + entriesDedup.duplicates +
    sectionsDedup.duplicates;

  const archivedEntryCount =
    entriesDedup.records.filter((e) => e.archived).length;
  const entries = entriesDedup.records.filter((e) => !e.archived);
  const entryById = new Map(entries.map((e) => [e.id, e]));
  const strandById = new Map(strands.map((s) => [s.id, s]));
  const eraById = new Map(eras.map((e) => [e.id, e]));
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));

  const notes: TimelineStoryNote[] = [];
  let truncatedNotes = 0;
  const pushNote = (
    code: string,
    severity: "warn" | "info",
    message: string,
    refId: string | null,
  ): void => {
    if (notes.length >= maxNotes) { truncatedNotes += 1; return; }
    notes.push({ code, severity, message, refId });
  };

  /* ---- filing counts and per-entry problems ---------------------- */
  let placedCount = 0;
  let unplacedCount = 0;
  let danglingSectionCount = 0;
  let strandAssignedCount = 0;
  let strandUnassignedCount = 0;
  let danglingStrandCount = 0;
  let eraDeclaredCount = 0;
  let eraUndeclaredCount = 0;
  let danglingEraCount = 0;
  for (const entry of entries) {
    if (entry.sectionId === null) unplacedCount += 1;
    else if (sectionIndex.has(entry.sectionId)) placedCount += 1;
    else {
      danglingSectionCount += 1;
      pushNote("dangling-section", "warn",
        `"${entry.title}" is placed in unknown section ` +
        `"${entry.sectionId}" and has no telling position.`, entry.id);
    }
    if (entry.strandId === null) strandUnassignedCount += 1;
    else if (strandById.has(entry.strandId)) strandAssignedCount += 1;
    else {
      danglingStrandCount += 1;
      pushNote("dangling-strand", "warn",
        `"${entry.title}" belongs to unknown strand "${entry.strandId}".`,
        entry.id);
    }
    if (entry.eraId === null) eraUndeclaredCount += 1;
    else if (eraById.has(entry.eraId)) eraDeclaredCount += 1;
    else {
      danglingEraCount += 1;
      pushNote("dangling-era", "warn",
        `"${entry.title}" is filed under unknown era "${entry.eraId}".`,
        entry.id);
    }
    if (entry.startDay !== null && entry.endDay !== null &&
        entry.endDay < entry.startDay) {
      pushNote("inverted-entry-range", "warn",
        `"${entry.title}" ends (day ${entry.endDay}) before it starts ` +
        `(day ${entry.startDay}); treated as an instant at its start.`,
        entry.id);
    }
    if (entry.startDay === null && entry.endDay !== null) {
      pushNote("end-without-start", "warn",
        `"${entry.title}" has an end day but no start day; it reads as undated.`,
        entry.id);
    }
  }
  for (const era of eras) {
    if (era.startDay !== null && era.endDay !== null &&
        era.endDay < era.startDay) {
      pushNote("inverted-era-range", "warn",
        `Era "${era.name}" ends (day ${era.endDay}) before it starts ` +
        `(day ${era.startDay}).`, era.id);
    }
    if (era.strandId !== null && !strandById.has(era.strandId)) {
      pushNote("dangling-era-strand", "warn",
        `Era "${era.name}" belongs to unknown strand "${era.strandId}".`,
        era.id);
    }
  }
  for (const strand of strands) {
    for (const linked of strand.linkedStrandIds) {
      if (!strandById.has(linked)) {
        pushNote("dangling-linked-strand", "warn",
          `Strand "${strand.name}" links unknown strand "${linked}".`,
          strand.id);
      }
    }
  }

  const dated = entries.filter((e) => e.startDay !== null);
  const datedCount = dated.length;

  /* ---- telling order, chrono ranks, displacement ----------------- */
  const inputOrder = new Map(entries.map((e, i) => [e.id, i]));
  const placedSorted = entries
    .filter((e) => e.sectionId !== null && sectionIndex.has(e.sectionId))
    .sort((a, b) =>
      (sectionIndex.get(a.sectionId as string) as number) -
        (sectionIndex.get(b.sectionId as string) as number) ||
      (inputOrder.get(a.id) as number) - (inputOrder.get(b.id) as number));
  const datedPlaced = placedSorted.filter((e) => e.startDay !== null);
  const chronoPlaced = [...datedPlaced].sort(compareChronological);
  const chronoRank = new Map(chronoPlaced.map((e, i) => [e.id, i]));
  const draftRankAmongDated = new Map(datedPlaced.map((e, i) => [e.id, i]));
  const placedEntries: TimelineStoryPlacedEntry[] = placedSorted.map(
    (entry, draftIndex) => {
      const sectionIdx = sectionIndex.get(entry.sectionId as string) as number;
      const rank = chronoRank.get(entry.id) ?? null;
      return {
        ...entry,
        sectionIndex: sectionIdx,
        segment: timelineStorySegmentOf(sectionIdx, sections.length),
        draftIndex,
        chronoRank: rank,
        durationDays: timelineStoryEntryDurationDays(entry),
        displacement: rank === null ? null : round4(
          percentile(draftRankAmongDated.get(entry.id) as number,
            datedPlaced.length) -
          percentile(rank, datedPlaced.length)),
      };
    });

  /* ---- concordance ------------------------------------------------ */
  const draftStartDays = datedPlaced.map((e) => e.startDay as number);
  const discordantPairs = countDiscordant(draftStartDays);
  const dayFrequencies = new Map<number, number>();
  for (const day of draftStartDays) {
    dayFrequencies.set(day, (dayFrequencies.get(day) ?? 0) + 1);
  }
  let tiedPairs = 0;
  for (const count of dayFrequencies.values()) {
    tiedPairs += (count * (count - 1)) / 2;
  }
  const totalPairs = (datedPlaced.length * (datedPlaced.length - 1)) / 2;
  const concordantPairs = totalPairs - tiedPairs - discordantPairs;
  const concordance = concordantPairs + discordantPairs === 0
    ? null
    : round4((concordantPairs - discordantPairs) /
        (concordantPairs + discordantPairs));
  const inversionSamples: TimelineStoryAnalysis["inversionSamples"] = [];
  let inversionSamplesTruncated = false;
  if (datedPlaced.length <= 1500) {
    outer: for (let i = 0; i < datedPlaced.length; i += 1) {
      for (let j = i + 1; j < datedPlaced.length; j += 1) {
        const earlier = datedPlaced[i] as TimelineStoryEntry;
        const later = datedPlaced[j] as TimelineStoryEntry;
        if ((earlier.startDay as number) > (later.startDay as number)) {
          if (inversionSamples.length >= maxPairs) {
            inversionSamplesTruncated = true;
            break outer;
          }
          inversionSamples.push({
            earlierEntryId: earlier.id, laterEntryId: later.id,
          });
        }
      }
    }
    if (inversionSamples.length < discordantPairs) {
      inversionSamplesTruncated = true;
    }
  } else {
    inversionSamplesTruncated = discordantPairs > 0;
  }

  /* ---- transitions, excursions, spikes, runs ---------------------- */
  const transitions: TimelineStoryTransition[] = [];
  for (let i = 1; i < placedSorted.length; i += 1) {
    transitions.push(classifyTimelineStoryTransition(
      placedSorted[i - 1] as TimelineStoryEntry,
      placedSorted[i] as TimelineStoryEntry,
      ellipsisThreshold));
  }
  const datedTransitions = transitions.filter((t) => t.kind !== "unknown");
  const backwardTransitions =
    datedTransitions.filter((t) => t.kind === "backward");
  const forwardDeltas = datedTransitions
    .map((t) => t.deltaStartDays as number).filter((d) => d > 0);
  const backwardDeltas = backwardTransitions
    .map((t) => Math.abs(t.deltaStartDays as number));

  const excursions: TimelineStoryExcursion[] = [];
  {
    let frontier = Number.NEGATIVE_INFINITY;
    let open: {
      frontierDay: number;
      entries: TimelineStoryEntry[];
      earliestDay: number;
    } | null = null;
    const close = (returnEntryId: string | null): void => {
      if (!open) return;
      excursions.push({
        startEntryId: (open.entries[0] as TimelineStoryEntry).id,
        entryIds: open.entries.map((e) => e.id),
        frontierDay: open.frontierDay,
        earliestDay: open.earliestDay,
        depthDays: round4(open.frontierDay - open.earliestDay),
        returnEntryId,
        closed: returnEntryId !== null,
        allIntentional: open.entries.every((e) => e.intentionalAnachrony),
      });
      open = null;
    };
    for (const entry of datedPlaced) {
      const day = entry.startDay as number;
      if (open && day >= open.frontierDay) close(entry.id);
      if (!open && day < frontier) {
        open = { frontierDay: frontier, entries: [], earliestDay: day };
      }
      if (open) {
        open.entries.push(entry);
        open.earliestDay = Math.min(open.earliestDay, day);
      }
      frontier = Math.max(frontier, day);
    }
    close(null);
  }

  const prolepticSpikes: TimelineStoryProlepticSpike[] = [];
  for (let i = 1; i + 1 < datedPlaced.length; i += 1) {
    const prev = datedPlaced[i - 1] as TimelineStoryEntry;
    const entry = datedPlaced[i] as TimelineStoryEntry;
    const next = datedPlaced[i + 1] as TimelineStoryEntry;
    const reach = (entry.startDay as number) - (prev.startDay as number);
    const drop = (entry.startDay as number) - (next.startDay as number);
    if (reach > spikeThreshold && drop > spikeThreshold) {
      prolepticSpikes.push({
        entryId: entry.id,
        previousEntryId: prev.id,
        nextEntryId: next.id,
        reachDays: round4(reach),
        returnDropDays: round4(drop),
      });
    }
  }

  const directionRuns: TimelineStoryDirectionRun[] = [];
  for (let i = 1; i < datedPlaced.length; i += 1) {
    const from = datedPlaced[i - 1] as TimelineStoryEntry;
    const to = datedPlaced[i] as TimelineStoryEntry;
    const delta = (to.startDay as number) - (from.startDay as number);
    const direction = delta > 0 ? "forward" : delta < 0 ? "backward" : "same";
    const last = directionRuns[directionRuns.length - 1];
    if (last && last.direction === direction &&
        last.entryIds[last.entryIds.length - 1] === from.id) {
      last.entryIds.push(to.id);
      last.netDeltaDays = round4(last.netDeltaDays + delta);
    } else {
      directionRuns.push({
        direction, entryIds: [from.id, to.id], netDeltaDays: round4(delta),
      });
    }
  }

  /* ---- span, coverage, durations, dilation ------------------------ */
  const coverage = mergedCoverage(dated, gapThreshold);
  const spanDays = coverage.spanStartDay === null ||
      coverage.spanEndDay === null
    ? null
    : round4(coverage.spanEndDay - coverage.spanStartDay);
  const durations = dated
    .map((e) => timelineStoryEntryDurationDays(e) as number);
  const durationBands: TimelineStoryDurationBand[] =
    TIMELINE_STORY_DURATION_BANDS.map((band) => {
      const count = durations.filter((d) =>
        band.id === "instant" ? d === 0
        : band.id === "part-day" ? d > 0 && d < 1
        : d >= band.min && d <= band.max).length;
      return {
        id: band.id, label: band.label, count,
        share: share(count, datedCount),
      };
    });

  const dilationMeasured = dated.filter((e) =>
    e.discourseWords !== null &&
    (timelineStoryEntryDurationDays(e) as number) > 0);
  const wordsPerDay = dilationMeasured.map((e) =>
    round4((e.discourseWords as number) /
      (timelineStoryEntryDurationDays(e) as number)));
  const dilationWords = dilationMeasured.reduce(
    (sum, e) => sum + (e.discourseWords as number), 0);
  const dilationDays = dilationMeasured.reduce(
    (sum, e) => sum + (timelineStoryEntryDurationDays(e) as number), 0);
  const instantWithWords = dated.filter((e) =>
    e.discourseWords !== null &&
    timelineStoryEntryDurationDays(e) === 0);
  const dilationBandDefs = [
    { id: "under-10", label: "Under 10 words/story day", min: 0, max: 10 },
    { id: "10-99", label: "10–99 words/story day", min: 10, max: 100 },
    { id: "100-999", label: "100–999 words/story day", min: 100, max: 1000 },
    { id: "1000-plus", label: "1000+ words/story day", min: 1000,
      max: Number.POSITIVE_INFINITY },
  ];
  const dilation: TimelineStoryDilation = {
    measuredEntries: dilationMeasured.length,
    totalDiscourseWords: dilationWords,
    totalStoryDays: round4(dilationDays),
    aggregateWordsPerStoryDay: dilationDays > 0
      ? round4(dilationWords / dilationDays) : null,
    medianWordsPerStoryDay: median(wordsPerDay),
    minWordsPerStoryDay: wordsPerDay.length
      ? Math.min(...wordsPerDay) : null,
    maxWordsPerStoryDay: wordsPerDay.length
      ? Math.max(...wordsPerDay) : null,
    instantEntriesWithWords: instantWithWords.length,
    instantDiscourseWords: instantWithWords.reduce(
      (sum, e) => sum + (e.discourseWords as number), 0),
    undatedEntriesWithWords: entries.filter((e) =>
      e.startDay === null && e.discourseWords !== null).length,
    bands: dilationBandDefs.map((band) => {
      const count = wordsPerDay.filter(
        (w) => w >= band.min && w < band.max).length;
      return {
        id: band.id, label: band.label, count,
        share: share(count, wordsPerDay.length),
      };
    }),
    byPresentation: TIMELINE_STORY_PRESENTATIONS
      .map((presentation) => {
        const measured = dilationMeasured.filter(
          (e) => e.presentation === presentation);
        return {
          presentation,
          measuredEntries: measured.length,
          medianWordsPerStoryDay: median(measured.map((e) =>
            round4((e.discourseWords as number) /
              (timelineStoryEntryDurationDays(e) as number)))),
        };
      })
      .filter((row) => row.measuredEntries > 0),
  };

  /* ---- parallel overlaps across strands (exact sweep count) ------- */
  const parallelOverlaps: TimelineStoryParallelOverlap[] = [];
  const parallelPairsByStrand = new Map<string, number>();
  let parallelOverlapCount = 0;
  {
    const sorted = [...dated].sort(compareChronological);
    const byEnd = [...sorted].sort((a, b) =>
      (timelineStoryEntryEndDay(a) as number) -
        (timelineStoryEntryEndDay(b) as number) ||
      a.id.localeCompare(b.id));
    let expireIndex = 0;
    let activeTotal = 0;
    let activeUnassigned = 0;
    const activeByStrand = new Map<string, number>();
    const activeSample: TimelineStoryEntry[] = [];
    const adjust = (entry: TimelineStoryEntry, delta: number): void => {
      activeTotal += delta;
      if (entry.strandId === null || !strandById.has(entry.strandId)) {
        activeUnassigned += delta;
      } else {
        activeByStrand.set(entry.strandId,
          (activeByStrand.get(entry.strandId) ?? 0) + delta);
      }
    };
    for (const entry of sorted) {
      const start = entry.startDay as number;
      while (expireIndex < byEnd.length &&
          (timelineStoryEntryEndDay(
            byEnd[expireIndex] as TimelineStoryEntry) as number) < start) {
        adjust(byEnd[expireIndex] as TimelineStoryEntry, -1);
        expireIndex += 1;
      }
      const assigned = entry.strandId !== null &&
        strandById.has(entry.strandId);
      if (assigned) {
        const sameStrand = activeByStrand.get(entry.strandId as string) ?? 0;
        const pairs = activeTotal - activeUnassigned - sameStrand;
        parallelOverlapCount += pairs;
        if (pairs > 0) {
          parallelPairsByStrand.set(entry.strandId as string,
            (parallelPairsByStrand.get(entry.strandId as string) ?? 0) +
            pairs);
          // Attribute the same pairs to the other strands exactly:
          // every active assigned entry of another strand pairs once.
          for (const [strandId, count] of activeByStrand) {
            if (strandId === entry.strandId || count <= 0) continue;
            parallelPairsByStrand.set(strandId,
              (parallelPairsByStrand.get(strandId) ?? 0) + count);
          }
        }
        if (parallelOverlaps.length < maxPairs) {
          for (let i = activeSample.length - 1; i >= 0; i -= 1) {
            const other = activeSample[i] as TimelineStoryEntry;
            if ((timelineStoryEntryEndDay(other) as number) < start) {
              activeSample.splice(i, 1);
            }
          }
          for (const other of activeSample) {
            if (parallelOverlaps.length >= maxPairs) break;
            if (other.strandId === null ||
                !strandById.has(other.strandId) ||
                other.strandId === entry.strandId) continue;
            parallelOverlaps.push({
              firstEntryId: other.id,
              secondEntryId: entry.id,
              firstStrandId: other.strandId,
              secondStrandId: entry.strandId as string,
              overlapDays: timelineStoryIntervalRelation(other, entry)
                .overlapDays as number,
            });
          }
        }
      }
      adjust(entry, 1);
      if (parallelOverlaps.length < maxPairs) activeSample.push(entry);
    }
  }

  const simultaneousAll: TimelineStoryAnalysis["simultaneousGroups"] = [];
  {
    const byDay = new Map<number, TimelineStoryEntry[]>();
    for (const entry of dated) {
      const list = byDay.get(entry.startDay as number) ?? [];
      list.push(entry);
      byDay.set(entry.startDay as number, list);
    }
    for (const [startDay, group] of byDay) {
      if (group.length < 2) continue;
      simultaneousAll.push({
        startDay,
        entryIds: [...group].sort(compareChronological).map((e) => e.id),
      });
    }
    simultaneousAll.sort((a, b) =>
      b.entryIds.length - a.entryIds.length || a.startDay - b.startDay);
  }

  /* ---- strand tracks ---------------------------------------------- */
  const placedById = new Map(placedEntries.map((e) => [e.id, e]));
  const strandTracks: TimelineStoryStrandTrack[] = strands.map((strand) => {
    const own = entries.filter((e) => e.strandId === strand.id);
    const ownDated = own.filter((e) => e.startDay !== null);
    const ownCoverage = mergedCoverage(ownDated, gapThreshold);
    const ownDatedPlaced = datedPlaced.filter(
      (e) => e.strandId === strand.id);
    let backwardSteps = 0;
    let intentionalBackwardSteps = 0;
    for (let i = 1; i < ownDatedPlaced.length; i += 1) {
      const step = classifyTimelineStoryTransition(
        ownDatedPlaced[i - 1] as TimelineStoryEntry,
        ownDatedPlaced[i] as TimelineStoryEntry,
        ellipsisThreshold);
      if (step.kind === "backward") {
        backwardSteps += 1;
        if (step.intentional) intentionalBackwardSteps += 1;
      }
    }
    const draftIndexes = own
      .map((e) => placedById.get(e.id)?.sectionIndex)
      .filter((v): v is number => v !== undefined);
    return {
      strandId: strand.id,
      name: strand.name,
      kind: strand.kind,
      status: strand.status,
      archived: strand.archived,
      entryCount: own.length,
      share: share(own.length, entries.length),
      placedCount: own.filter((e) => placedById.has(e.id)).length,
      datedCount: ownDated.length,
      spanStartDay: ownCoverage.spanStartDay,
      spanEndDay: ownCoverage.spanEndDay,
      spanDays: ownCoverage.spanStartDay === null ||
          ownCoverage.spanEndDay === null
        ? null
        : round4(ownCoverage.spanEndDay - ownCoverage.spanStartDay),
      coveredDays: ownCoverage.coveredDays,
      coverageGapCount: ownCoverage.gaps.length,
      largestCoverageGapDays: ownCoverage.gaps.length
        ? Math.max(...ownCoverage.gaps.map((g) => g.days)) : null,
      backwardSteps,
      intentionalBackwardSteps,
      firstDraftSectionIndex: draftIndexes.length
        ? Math.min(...draftIndexes) : null,
      lastDraftSectionIndex: draftIndexes.length
        ? Math.max(...draftIndexes) : null,
      eraIds: [...new Set(own.map((e) => e.eraId)
        .filter((id): id is string => id !== null && eraById.has(id)))].sort(),
      entityIds: [...new Set(own.flatMap((e) => e.entityIds))].sort(),
      convergenceEntryIds: own.filter((e) => e.role === "convergence")
        .map((e) => e.id),
      parallelOverlapPairs: parallelPairsByStrand.get(strand.id) ?? 0,
      entryIds: own.map((e) => e.id),
    };
  });

  const concentration: TimelineStoryConcentration = (() => {
    const assigned = strandTracks.filter((t) => t.entryCount > 0);
    const total = assigned.reduce((sum, t) => sum + t.entryCount, 0);
    if (total === 0) {
      return {
        entropy: 0, effectiveStrandCount: 0, topStrandId: null, topShare: 0,
      };
    }
    let entropy = 0;
    for (const track of assigned) {
      const p = track.entryCount / total;
      entropy -= p * Math.log(p);
    }
    const top = [...assigned].sort((a, b) =>
      b.entryCount - a.entryCount ||
      a.strandId.localeCompare(b.strandId))[0] as TimelineStoryStrandTrack;
    return {
      entropy: round4(entropy),
      effectiveStrandCount: round4(Math.exp(entropy)),
      topStrandId: top.strandId,
      topShare: share(top.entryCount, total),
    };
  })();

  /* ---- era profiles and relations --------------------------------- */
  const eraProfiles: TimelineStoryEraProfile[] = eras.map((era) => {
    const declared = entries.filter((e) => e.eraId === era.id);
    const inRange = dated.filter((e) =>
      (era.startDay === null || (e.startDay as number) >= era.startDay) &&
      (era.endDay === null || (e.startDay as number) <= era.endDay));
    const declaredIds = new Set(declared.map((e) => e.id));
    const inRangeIds = new Set(inRange.map((e) => e.id));
    const declaredOutside = declared.filter((e) =>
      e.startDay !== null && !inRangeIds.has(e.id));
    for (const entry of declaredOutside) {
      pushNote("era-day-outside-range", "info",
        `"${entry.title}" is filed under era "${era.name}" but dated ` +
        `day ${entry.startDay}, outside the era's recorded range.`,
        entry.id);
    }
    const draftIndexes = declared
      .map((e) => placedById.get(e.id)?.sectionIndex)
      .filter((v): v is number => v !== undefined);
    return {
      eraId: era.id,
      name: era.name,
      status: era.status,
      archived: era.archived,
      startDay: era.startDay,
      endDay: era.endDay,
      spanDays: era.startDay === null || era.endDay === null
        ? null : round4(Math.max(0, era.endDay - era.startDay)),
      strandId: era.strandId,
      declaredEntryIds: declared.map((e) => e.id),
      inRangeEntryIds: [...inRange].sort(compareChronological)
        .map((e) => e.id),
      declaredOutsideEntryIds: declaredOutside.map((e) => e.id),
      insideUndeclaredEntryIds: inRange
        .filter((e) => !declaredIds.has(e.id)).map((e) => e.id),
      firstDraftSectionIndex: draftIndexes.length
        ? Math.min(...draftIndexes) : null,
    };
  });

  const eraRelationsAll: TimelineStoryEraRelation[] = [];
  for (let i = 0; i < eras.length; i += 1) {
    for (let j = i + 1; j < eras.length; j += 1) {
      const a = eras[i] as TimelineStoryEra;
      const b = eras[j] as TimelineStoryEra;
      const aStart = a.startDay ?? Number.NEGATIVE_INFINITY;
      const aEnd = a.endDay ?? Number.POSITIVE_INFINITY;
      const bStart = b.startDay ?? Number.NEGATIVE_INFINITY;
      const bEnd = b.endDay ?? Number.POSITIVE_INFINITY;
      const overlapStart = Math.max(aStart, bStart);
      const overlapEnd = Math.min(aEnd, bEnd);
      let relation: TimelineStoryEraRelation;
      if (overlapStart > overlapEnd) {
        relation = {
          firstEraId: a.id, secondEraId: b.id, relation: "disjoint",
          overlapDays: 0,
          gapDays: round4(overlapStart - overlapEnd),
        };
      } else if (overlapStart === overlapEnd &&
          Number.isFinite(overlapStart)) {
        relation = {
          firstEraId: a.id, secondEraId: b.id, relation: "adjacent",
          overlapDays: 0, gapDays: 0,
        };
      } else {
        const nested =
          (aStart <= bStart && bEnd <= aEnd) ||
          (bStart <= aStart && aEnd <= bEnd);
        relation = {
          firstEraId: a.id, secondEraId: b.id,
          relation: nested ? "nested" : "overlap",
          overlapDays: Number.isFinite(overlapStart) &&
              Number.isFinite(overlapEnd)
            ? round4(overlapEnd - overlapStart) : null,
          gapDays: 0,
        };
      }
      eraRelationsAll.push(relation);
    }
  }

  /* ---- causal graph ------------------------------------------------ */
  const causal: TimelineStoryCausalReport = (() => {
    let declaredLinks = 0;
    let danglingLinks = 0;
    let selfLinks = 0;
    const pairsAll: TimelineStoryCausalPair[] = [];
    const successors = new Map<string, string[]>();
    const indegree = new Map<string, number>(
      entries.map((e) => [e.id, 0]));
    const resolvedPredecessors = new Map<string, string[]>();
    for (const entry of entries) {
      const resolved: string[] = [];
      for (const predId of entry.causalPredecessorIds) {
        declaredLinks += 1;
        if (predId === entry.id) {
          selfLinks += 1;
          pushNote("causal-self-link", "warn",
            `"${entry.title}" declares itself as its own cause.`, entry.id);
          continue;
        }
        const pred = entryById.get(predId);
        if (!pred) {
          danglingLinks += 1;
          pushNote("dangling-causal-link", "warn",
            `"${entry.title}" follows from unknown entry "${predId}".`,
            entry.id);
          continue;
        }
        resolved.push(predId);
        const list = successors.get(predId) ?? [];
        list.push(entry.id);
        successors.set(predId, list);
        indegree.set(entry.id, (indegree.get(entry.id) ?? 0) + 1);
        let timing: TimelineStoryCausalPair["timing"] = "unknown";
        let spanDays: number | null = null;
        if (pred.startDay !== null && entry.startDay !== null) {
          spanDays = round4(entry.startDay - pred.startDay);
          const predEnd = timelineStoryEntryEndDay(pred) as number;
          timing = pred.startDay > entry.startDay ? "after"
            : predEnd > entry.startDay ? "overlapping" : "before";
          if (timing === "after") {
            pushNote("cause-starts-after-effect", "info",
              `"${pred.title}" (day ${pred.startDay}) is declared a cause ` +
              `of "${entry.title}" (day ${entry.startDay}) but starts ` +
              `after it; a prophecy, a misattribution, or a day to fix.`,
              entry.id);
          }
        }
        pairsAll.push({
          predecessorId: predId, entryId: entry.id, spanDays, timing,
        });
      }
      resolvedPredecessors.set(entry.id, resolved);
    }
    // Kahn removal: what remains is in, or downstream of, a cycle.
    const remainingIndegree = new Map(indegree);
    const queue = entries
      .filter((e) => (remainingIndegree.get(e.id) ?? 0) === 0)
      .map((e) => e.id).sort();
    const topoOrder: string[] = [];
    const longestTo = new Map<string, number>();
    const longestVia = new Map<string, string | null>();
    while (queue.length > 0) {
      const id = queue.shift() as string;
      topoOrder.push(id);
      const preds = resolvedPredecessors.get(id) ?? [];
      let best = 1;
      let via: string | null = null;
      for (const predId of [...preds].sort()) {
        const candidate = (longestTo.get(predId) ?? 1) + 1;
        if (candidate > best) { best = candidate; via = predId; }
      }
      longestTo.set(id, best);
      longestVia.set(id, via);
      for (const next of [...(successors.get(id) ?? [])].sort()) {
        const left = (remainingIndegree.get(next) ?? 0) - 1;
        remainingIndegree.set(next, left);
        if (left === 0) {
          const at = queue.findIndex((q) => q.localeCompare(next) > 0);
          if (at < 0) queue.push(next);
          else queue.splice(at, 0, next);
        }
      }
    }
    const resolvedSet = new Set(topoOrder);
    const unresolvedCycleEntryIds = entries
      .map((e) => e.id).filter((id) => !resolvedSet.has(id)).sort();
    if (unresolvedCycleEntryIds.length > 0) {
      pushNote("causal-cycle", "warn",
        `${unresolvedCycleEntryIds.length} ` +
        `${unresolvedCycleEntryIds.length === 1 ? "entry is" : "entries are"} ` +
        `in, or downstream of, a causal cycle; no longest chain is ` +
        `reported until the cycle is settled.`,
        unresolvedCycleEntryIds[0] as string);
    }
    let longestChainLength: number | null = null;
    let longestChainEntryIds: string[] = [];
    if (unresolvedCycleEntryIds.length === 0 && entries.length > 0) {
      let endId = entries[0]?.id as string;
      for (const entry of entries) {
        if ((longestTo.get(entry.id) ?? 0) >
            (longestTo.get(endId) ?? 0)) {
          endId = entry.id;
        }
      }
      longestChainLength = longestTo.get(endId) ?? 1;
      const chain: string[] = [];
      let cursor: string | null = endId;
      while (cursor !== null) {
        chain.unshift(cursor);
        cursor = longestVia.get(cursor) ?? null;
      }
      longestChainEntryIds = chain;
    }
    const spans = pairsAll
      .map((p) => p.spanDays)
      .filter((v): v is number => v !== null);
    return {
      declaredLinks,
      resolvedLinks: pairsAll.length,
      danglingLinks,
      selfLinks,
      pairs: pairsAll.slice(0, maxPairs),
      truncatedPairs: Math.max(0, pairsAll.length - maxPairs),
      causeStartsAfterEffectPairs:
        pairsAll.filter((p) => p.timing === "after").length,
      causeOverlapsEffectPairs:
        pairsAll.filter((p) => p.timing === "overlapping").length,
      medianSpanDays: median(spans),
      maxSpanDays: spans.length ? Math.max(...spans) : null,
      rootEntryIds: entries
        .filter((e) => (resolvedPredecessors.get(e.id) ?? []).length === 0 &&
          declaredLinks > 0)
        .map((e) => e.id),
      leafEntryIds: entries
        .filter((e) => !(successors.get(e.id)?.length) &&
          declaredLinks > 0)
        .map((e) => e.id),
      longestChainLength,
      longestChainEntryIds,
      unresolvedCycleEntryIds,
    };
  })();

  /* ---- ages -------------------------------------------------------- */
  const ageTracksAll: TimelineStoryAgeTrack[] = (() => {
    const byEntity = new Map<string, TimelineStoryAgeTrack["observations"]>();
    for (const entry of dated) {
      for (const age of entry.ages) {
        const list = byEntity.get(age.entityId) ?? [];
        list.push({
          entryId: entry.id,
          startDay: entry.startDay as number,
          ageYears: age.ageYears,
          impliedBirthDay: round4(
            (entry.startDay as number) - age.ageYears * daysPerYear),
        });
        byEntity.set(age.entityId, list);
      }
    }
    const tracks: TimelineStoryAgeTrack[] = [];
    for (const [entityId, observations] of byEntity) {
      const sorted = [...observations].sort((a, b) =>
        a.startDay - b.startDay || a.entryId.localeCompare(b.entryId));
      const births = sorted.map((o) => o.impliedBirthDay);
      const spread = round4(Math.max(...births) - Math.min(...births));
      let ageRegressions = 0;
      for (let i = 1; i < sorted.length; i += 1) {
        const prev = sorted[i - 1] as TimelineStoryAgeTrack["observations"][number];
        const cur = sorted[i] as TimelineStoryAgeTrack["observations"][number];
        if (cur.startDay > prev.startDay && cur.ageYears < prev.ageYears) {
          ageRegressions += 1;
        }
      }
      const inconsistent = spread > ageTolerance;
      if (inconsistent) {
        pushNote("age-spread", "info",
          `Recorded ages for "${entityId}" imply birth days ${spread} ` +
          `days apart, beyond the ${round4(ageTolerance)}-day tolerance; ` +
          `a different calendar, a deliberate impossibility, or an age ` +
          `to fix.`, entityId);
      }
      tracks.push({
        entityId,
        observations: sorted,
        impliedBirthSpreadDays: spread,
        medianImpliedBirthDay: median(births) as number,
        inconsistent,
        ageRegressions,
        firstAgeYears: (sorted[0] as TimelineStoryAgeTrack["observations"][number]).ageYears,
        lastAgeYears: (sorted[sorted.length - 1] as TimelineStoryAgeTrack["observations"][number]).ageYears,
      });
    }
    return tracks.sort((a, b) =>
      b.observations.length - a.observations.length ||
      a.entityId.localeCompare(b.entityId));
  })();

  /* ---- entity tracks ----------------------------------------------- */
  const entityTracksAll: TimelineStoryEntityTrack[] = (() => {
    const byEntity = new Map<string, TimelineStoryEntry[]>();
    for (const entry of entries) {
      for (const entityId of entry.entityIds) {
        const list = byEntity.get(entityId) ?? [];
        list.push(entry);
        byEntity.set(entityId, list);
      }
    }
    const tracks: TimelineStoryEntityTrack[] = [];
    for (const [entityId, own] of byEntity) {
      const ownDated = own.filter((e) => e.startDay !== null)
        .sort(compareChronological);
      let longestAbsenceDays: number | null = null;
      for (let i = 1; i < ownDated.length; i += 1) {
        const prevEnd = timelineStoryEntryEndDay(
          ownDated[i - 1] as TimelineStoryEntry) as number;
        const gap = round4(
          ((ownDated[i] as TimelineStoryEntry).startDay as number) - prevEnd);
        longestAbsenceDays = longestAbsenceDays === null
          ? gap : Math.max(longestAbsenceDays, gap);
      }
      const draftIndexes = own
        .map((e) => placedById.get(e.id)?.sectionIndex)
        .filter((v): v is number => v !== undefined);
      const firstDay = ownDated[0]?.startDay ?? null;
      const lastDay = ownDated.length
        ? timelineStoryEntryEndDay(
            ownDated[ownDated.length - 1] as TimelineStoryEntry)
        : null;
      tracks.push({
        entityId,
        entryCount: own.length,
        placedCount: own.filter((e) => placedById.has(e.id)).length,
        datedCount: ownDated.length,
        strandIds: [...new Set(own.map((e) => e.strandId)
          .filter((id): id is string =>
            id !== null && strandById.has(id)))].sort(),
        eraIds: [...new Set(own.map((e) => e.eraId)
          .filter((id): id is string =>
            id !== null && eraById.has(id)))].sort(),
        firstStoryDay: firstDay,
        lastStoryDay: lastDay,
        storySpanDays: firstDay === null || lastDay === null
          ? null : round4(lastDay - firstDay),
        longestAbsenceDays,
        firstDraftSectionIndex: draftIndexes.length
          ? Math.min(...draftIndexes) : null,
        lastDraftSectionIndex: draftIndexes.length
          ? Math.max(...draftIndexes) : null,
        entryIds: own.map((e) => e.id),
      });
    }
    return tracks.sort((a, b) =>
      b.entryCount - a.entryCount || a.entityId.localeCompare(b.entityId));
  })();

  /* ---- sections and segments --------------------------------------- */
  const backwardArrivalIds = new Set(
    backwardTransitions.map((t) => t.toEntryId));
  const sectionProfiles: TimelineStorySectionProfile[] = sections.map(
    (section, sectionIndexValue) => {
      const own = placedEntries.filter(
        (e) => e.sectionIndex === sectionIndexValue);
      const ownDated = own.filter((e) => e.startDay !== null);
      const days = ownDated.map((e) => e.startDay as number);
      return {
        sectionId: section.id,
        sectionIndex: sectionIndexValue,
        segment: timelineStorySegmentOf(sectionIndexValue, sections.length),
        entryIds: own.map((e) => e.id),
        strandIds: [...new Set(own.map((e) => e.strandId)
          .filter((id): id is string =>
            id !== null && strandById.has(id)))].sort(),
        datedCount: ownDated.length,
        earliestDay: days.length ? Math.min(...days) : null,
        latestDay: days.length ? Math.max(...days) : null,
        internalSpanDays: days.length
          ? round4(Math.max(...days) - Math.min(...days)) : null,
        backwardArrivals: own.filter((e) => backwardArrivalIds.has(e.id))
          .length,
      };
    });
  const segmentProfiles: TimelineStorySegmentProfile[] =
    TIMELINE_STORY_SEGMENTS.map((segment) => {
      const ownSections = sectionProfiles.filter(
        (s) => s.segment === segment);
      const own = placedEntries.filter((e) => e.segment === segment);
      const ownDated = own.filter((e) => e.startDay !== null);
      return {
        segment,
        sectionCount: ownSections.length,
        placedEntries: own.length,
        datedEntries: ownDated.length,
        meanStoryDay: mean(ownDated.map((e) => e.startDay as number)),
        backwardArrivals: own.filter((e) => backwardArrivalIds.has(e.id))
          .length,
        strandIds: [...new Set(own.map((e) => e.strandId)
          .filter((id): id is string =>
            id !== null && strandById.has(id)))].sort(),
        presentationMix: mixOf(
          own.map((e) => e.presentation), TIMELINE_STORY_PRESENTATIONS),
      };
    });

  /* ---- shape -------------------------------------------------------- */
  const datedPlacedByStrand = new Map<string, number>();
  for (const entry of datedPlaced) {
    if (entry.strandId !== null && strandById.has(entry.strandId)) {
      datedPlacedByStrand.set(entry.strandId,
        (datedPlacedByStrand.get(entry.strandId) ?? 0) + 1);
    }
  }
  const shapeMetrics: TimelineStoryShapeMetrics = {
    datedPlacedCount: datedPlaced.length,
    concordance,
    discordantPairs,
    backwardShare: datedTransitions.length
      ? round4(backwardTransitions.length / datedTransitions.length) : 0,
    substantialStrandCount: [...datedPlacedByStrand.values()]
      .filter((count) => datedPlaced.length > 0 &&
        count / datedPlaced.length >= 0.2).length,
    excursionCount: excursions.length,
    longestClosedExcursionShare: datedPlaced.length
      ? round4(Math.max(0, ...excursions
          .filter((e) => e.closed)
          .map((e) => e.entryIds.length)) / datedPlaced.length)
      : 0,
    prolepticSpikeCount: prolepticSpikes.length,
  };

  if (entries.length > 0 && datedCount === 0) {
    pushNote("no-dated-entries", "info",
      "No entry carries a story day yet, so draft order is the only " +
      "order recorded.", null);
  } else if (entries.length > 0 && unplacedCount + danglingSectionCount > 0) {
    pushNote("unplaced-entries", "info",
      `${unplacedCount + danglingSectionCount} of ${entries.length} ` +
      `entries have no telling position; they count for chronology ` +
      `but not for telling-order derivations.`, null);
  }
  const unintentionalBackward = backwardTransitions.filter(
    (t) => !t.intentional);
  if (unintentionalBackward.length > 0) {
    pushNote("backward-steps", "info",
      `Story time steps backward ${unintentionalBackward.length} ` +
      `${unintentionalBackward.length === 1 ? "time" : "times"} in ` +
      `telling order without an intentional mark; flashback structure ` +
      `reads this way, and marking it intentional records the choice.`,
      unintentionalBackward[0]?.toEntryId ?? null);
  }

  return {
    strandCount: strands.length,
    eraCount: eras.length,
    sectionCount: sections.length,
    entryCount: entries.length,
    archivedEntryCount,
    duplicateRecordsIgnored,
    placedCount,
    unplacedCount,
    danglingSectionCount,
    datedCount,
    undatedCount: entries.length - datedCount,
    datedPlacedCount: datedPlaced.length,
    strandAssignedCount,
    strandUnassignedCount,
    danglingStrandCount,
    eraDeclaredCount,
    eraUndeclaredCount,
    danglingEraCount,
    placedShare: share(placedCount, entries.length),
    datedShare: share(datedCount, entries.length),
    shape: classifyTimelineStoryShape(shapeMetrics),
    shapeMetrics,
    placedEntries,
    draftOrderEntryIds: placedSorted.map((e) => e.id),
    chronologicalEntryIds: [...dated].sort(compareChronological)
      .map((e) => e.id),
    concordantPairs,
    discordantPairs,
    tiedPairs,
    concordance,
    inversionSamples,
    inversionSamplesTruncated,
    transitions,
    transitionMix: mixOf(
      transitions.map((t) => t.kind), TIMELINE_STORY_TRANSITION_KINDS),
    backwardSteps: backwardTransitions.length,
    intentionalBackwardSteps: backwardTransitions.filter(
      (t) => t.intentional).length,
    largestForwardJumpDays: forwardDeltas.length
      ? round4(Math.max(...forwardDeltas)) : null,
    largestBackwardJumpDays: backwardDeltas.length
      ? round4(Math.max(...backwardDeltas)) : null,
    excursions,
    prolepticSpikes,
    directionRuns,
    spanStartDay: coverage.spanStartDay,
    spanEndDay: coverage.spanEndDay,
    spanDays,
    coveredDays: coverage.coveredDays,
    coverageShare: spanDays !== null && spanDays > 0
      ? round4(coverage.coveredDays / spanDays) : null,
    coverageGaps: coverage.gaps,
    largestCoverageGapDays: coverage.gaps.length
      ? Math.max(...coverage.gaps.map((g) => g.days)) : null,
    entriesPer30StoryDays: spanDays !== null && spanDays > 0
      ? round4((datedCount / spanDays) * 30) : null,
    durationBands,
    medianDurationDays: median(durations),
    meanDurationDays: mean(durations),
    maxDurationDays: durations.length ? Math.max(...durations) : null,
    totalEntryDays: round4(durations.reduce((sum, d) => sum + d, 0)),
    dilation,
    precisionMix: mixOf(
      entries.map((e) => e.precision), TIMELINE_STORY_PRECISIONS),
    presentationMix: mixOf(
      entries.map((e) => e.presentation), TIMELINE_STORY_PRESENTATIONS),
    roleMix: mixOf(entries.map((e) => e.role), TIMELINE_STORY_ROLES),
    strandKindMix: mixOf(
      strands.map((s) => s.kind), TIMELINE_STORY_STRAND_KINDS),
    strandTracks,
    eraProfiles,
    eraRelations: eraRelationsAll.slice(0, maxPairs),
    truncatedEraRelations: Math.max(0, eraRelationsAll.length - maxPairs),
    causal,
    ageTracks: ageTracksAll.slice(0, maxEntityProfiles),
    truncatedAgeTracks: Math.max(0, ageTracksAll.length - maxEntityProfiles),
    inconsistentAgeEntityIds: ageTracksAll
      .filter((t) => t.inconsistent).map((t) => t.entityId),
    entityTracks: entityTracksAll.slice(0, maxEntityProfiles),
    truncatedEntityTracks: Math.max(
      0, entityTracksAll.length - maxEntityProfiles),
    sectionProfiles,
    sectionsWithEntries: sectionProfiles.filter(
      (s) => s.entryIds.length > 0).length,
    sectionCoverage: share(
      sectionProfiles.filter((s) => s.entryIds.length > 0).length,
      sections.length),
    multiStrandSectionIds: sectionProfiles
      .filter((s) => s.strandIds.length >= 2).map((s) => s.sectionId),
    segmentProfiles,
    concentration,
    parallelOverlapCount,
    parallelOverlaps,
    simultaneousGroups: simultaneousAll.slice(0, maxPairs),
    truncatedSimultaneousGroups: Math.max(
      0, simultaneousAll.length - maxPairs),
    notes,
    truncatedNotes,
  };
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export type TimelineStoryGroupBy =
  | "strand" | "era" | "presentation" | "precision" | "role" | "chapter";

export interface TimelineStoryGroupProfile {
  key: string;
  label: string;
  entryCount: number;
  share: number;
  placedCount: number;
  datedCount: number;
  spanStartDay: number | null;
  spanEndDay: number | null;
  spanDays: number | null;
  medianDurationDays: number | null;
  entryIds: string[];
}

/** Active entries grouped by one filing dimension. Unassigned and
 *  dangling references group under "unassigned" / their raw id so no
 *  entry silently disappears from the grouping. */
export function timelineStoryGroupProfiles(
  strands: readonly TimelineStoryStrand[],
  eras: readonly TimelineStoryEra[],
  entriesInput: readonly TimelineStoryEntry[],
  sections: readonly TimelineStorySectionRef[],
  groupBy: TimelineStoryGroupBy,
): TimelineStoryGroupProfile[] {
  const entries = dedupeById(entriesInput).records.filter((e) => !e.archived);
  const strandName = new Map(strands.map((s) => [s.id, s.name]));
  const eraName = new Map(eras.map((e) => [e.id, e.name]));
  const chapterOf = new Map(sections.map((s) => [s.id, s.chapterId]));
  const sectionIds = new Set(sections.map((s) => s.id));
  const keyOf = (entry: TimelineStoryEntry): { key: string; label: string } => {
    switch (groupBy) {
      case "strand":
        return entry.strandId === null
          ? { key: "unassigned", label: "Unassigned" }
          : { key: entry.strandId,
              label: strandName.get(entry.strandId) ?? entry.strandId };
      case "era":
        return entry.eraId === null
          ? { key: "unassigned", label: "Unassigned" }
          : { key: entry.eraId,
              label: eraName.get(entry.eraId) ?? entry.eraId };
      case "presentation":
        return { key: entry.presentation,
          label: timelineStoryPresentationById(entry.presentation)?.name ??
            entry.presentation };
      case "precision":
        return { key: entry.precision,
          label: timelineStoryPrecisionById(entry.precision)?.name ??
            entry.precision };
      case "role":
        return { key: entry.role,
          label: timelineStoryRoleById(entry.role)?.name ?? entry.role };
      case "chapter": {
        if (entry.sectionId === null || !sectionIds.has(entry.sectionId)) {
          return { key: "unplaced", label: "Unplaced" };
        }
        const chapterId = chapterOf.get(entry.sectionId) ?? null;
        return chapterId === null
          ? { key: "no-chapter", label: "No chapter" }
          : { key: chapterId, label: chapterId };
      }
    }
  };
  const groups = new Map<string, {
    label: string; entries: TimelineStoryEntry[];
  }>();
  for (const entry of entries) {
    const { key, label } = keyOf(entry);
    const group = groups.get(key) ?? { label, entries: [] };
    group.entries.push(entry);
    groups.set(key, group);
  }
  return [...groups.entries()]
    .map(([key, group]) => {
      const datedOwn = group.entries.filter((e) => e.startDay !== null);
      const coverage = mergedCoverage(datedOwn, Number.POSITIVE_INFINITY);
      return {
        key,
        label: group.label,
        entryCount: group.entries.length,
        share: share(group.entries.length, entries.length),
        placedCount: group.entries.filter((e) =>
          e.sectionId !== null && sectionIds.has(e.sectionId)).length,
        datedCount: datedOwn.length,
        spanStartDay: coverage.spanStartDay,
        spanEndDay: coverage.spanEndDay,
        spanDays: coverage.spanStartDay === null ||
            coverage.spanEndDay === null
          ? null
          : round4(coverage.spanEndDay - coverage.spanStartDay),
        medianDurationDays: median(datedOwn.map((e) =>
          timelineStoryEntryDurationDays(e) as number)),
        entryIds: group.entries.map((e) => e.id),
      };
    })
    .sort((a, b) =>
      b.entryCount - a.entryCount || a.key.localeCompare(b.key));
}

export function timelineStoryStrandTrackFor(
  analysis: TimelineStoryAnalysis,
  strandId: string,
): TimelineStoryStrandTrack | null {
  return analysis.strandTracks.find((t) => t.strandId === strandId) ?? null;
}

export function timelineStoryEraProfileFor(
  analysis: TimelineStoryAnalysis,
  eraId: string,
): TimelineStoryEraProfile | null {
  return analysis.eraProfiles.find((p) => p.eraId === eraId) ?? null;
}

export interface TimelineStoryDepthInput {
  strands: readonly TimelineStoryStrand[];
  eras: readonly TimelineStoryEra[];
  entries: readonly TimelineStoryEntry[];
  sections: readonly TimelineStorySectionRef[];
  options?: AnalyzeTimelineStoryOptions;
}

export interface TimelineStoryDepthReport {
  headline: {
    entryCount: number;
    datedPlacedCount: number;
    sectionCount: number;
    sectionCoverage: number;
    shape: TimelineStoryShape;
    concordance: number | null;
    spanDays: number | null;
    backwardSteps: number;
    excursionCount: number;
    topStrandId: string | null;
    topStrandShare: number;
    effectiveStrandCount: number;
  };
  analysis: TimelineStoryAnalysis;
  byStrand: TimelineStoryGroupProfile[];
  byEra: TimelineStoryGroupProfile[];
  byPresentation: TimelineStoryGroupProfile[];
  byChapter: TimelineStoryGroupProfile[];
  /** Sample-size-gated plain-language observations; empty when the
   *  chronology is too small to describe as a pattern. */
  observations: string[];
  label: string;
  disclaimer: string;
}

export function buildTimelineStoryDepthReport(
  input: TimelineStoryDepthInput,
): TimelineStoryDepthReport {
  const analysis = analyzeTimelineStory(
    input.strands, input.eras, input.entries, input.sections,
    input.options ?? {});
  const observations: string[] = [];
  if (analysis.datedPlacedCount >= 5) {
    const shapeName = timelineStoryShapeById(analysis.shape)?.name ??
      analysis.shape;
    observations.push(
      `Across ${analysis.datedPlacedCount} dated, placed entries the ` +
      `chronology reads as ${shapeName.toLowerCase()}` +
      (analysis.concordance !== null
        ? ` (telling/chronology concordance ${analysis.concordance}).`
        : "."));
    if (analysis.excursions.length > 0) {
      const deepest = [...analysis.excursions].sort((a, b) =>
        b.depthDays - a.depthDays)[0] as TimelineStoryExcursion;
      observations.push(
        `${analysis.excursions.length} backward ` +
        `${analysis.excursions.length === 1 ? "excursion" : "excursions"} ` +
        `in telling order; the deepest reaches ${deepest.depthDays} ` +
        `story days behind its frontier` +
        (deepest.closed ? " and returns." : " and does not return."));
    }
    if (analysis.spanDays !== null && analysis.spanDays > 0) {
      observations.push(
        `Dated entries span ${analysis.spanDays} story days` +
        (analysis.coverageShare !== null
          ? `, with entry intervals covering ` +
            `${round2(analysis.coverageShare * 100)}% of that span.`
          : "."));
    }
    if (analysis.dilation.measuredEntries >= 3 &&
        analysis.dilation.medianWordsPerStoryDay !== null) {
      observations.push(
        `Where words were recorded per entry, the median entry spends ` +
        `${analysis.dilation.medianWordsPerStoryDay} words per story day ` +
        `it covers (${analysis.dilation.measuredEntries} entries measured).`);
    }
  }
  const label = analysis.entryCount === 0
    ? "No timeline entries recorded yet."
    : `${analysis.entryCount} timeline ` +
      `${analysis.entryCount === 1 ? "entry" : "entries"}, ` +
      `${analysis.datedPlacedCount} dated and placed, ` +
      `shape: ${timelineStoryShapeById(analysis.shape)?.name ??
        analysis.shape}.`;
  return {
    headline: {
      entryCount: analysis.entryCount,
      datedPlacedCount: analysis.datedPlacedCount,
      sectionCount: analysis.sectionCount,
      sectionCoverage: analysis.sectionCoverage,
      shape: analysis.shape,
      concordance: analysis.concordance,
      spanDays: analysis.spanDays,
      backwardSteps: analysis.backwardSteps,
      excursionCount: analysis.excursions.length,
      topStrandId: analysis.concentration.topStrandId,
      topStrandShare: analysis.concentration.topShare,
      effectiveStrandCount: analysis.concentration.effectiveStrandCount,
    },
    analysis,
    byStrand: timelineStoryGroupProfiles(
      input.strands, input.eras, input.entries, input.sections, "strand"),
    byEra: timelineStoryGroupProfiles(
      input.strands, input.eras, input.entries, input.sections, "era"),
    byPresentation: timelineStoryGroupProfiles(
      input.strands, input.eras, input.entries, input.sections,
      "presentation"),
    byChapter: timelineStoryGroupProfiles(
      input.strands, input.eras, input.entries, input.sections, "chapter"),
    observations,
    label,
    disclaimer: TIMELINE_STORY_DISCLAIMER,
  };
}

export interface TimelineStoryStrandDelta {
  strandId: string;
  name: string;
  entryCountBefore: number;
  entryCountAfter: number;
  entryCountDelta: number;
  spanDaysBefore: number | null;
  spanDaysAfter: number | null;
  backwardStepsBefore: number;
  backwardStepsAfter: number;
}

export interface TimelineStoryAnalysisComparison {
  /** Strands present in both snapshots, largest entry change first. */
  strandDeltas: TimelineStoryStrandDelta[];
  addedStrandIds: string[];
  removedStrandIds: string[];
  entryCountBefore: number;
  entryCountAfter: number;
  datedPlacedBefore: number;
  datedPlacedAfter: number;
  shapeBefore: TimelineStoryShape;
  shapeAfter: TimelineStoryShape;
  shapeChanged: boolean;
  concordanceBefore: number | null;
  concordanceAfter: number | null;
  spanDaysBefore: number | null;
  spanDaysAfter: number | null;
  backwardStepsBefore: number;
  backwardStepsAfter: number;
  excursionCountBefore: number;
  excursionCountAfter: number;
  sectionCoverageBefore: number;
  sectionCoverageAfter: number;
}

/** Compare two analyses (e.g. before/after a restructuring pass).
 *  Pure arithmetic on the derivations; neither snapshot is the
 *  standard the other is graded against. */
export function compareTimelineStoryAnalyses(
  before: TimelineStoryAnalysis,
  after: TimelineStoryAnalysis,
): TimelineStoryAnalysisComparison {
  const beforeById = new Map(
    before.strandTracks.map((t) => [t.strandId, t]));
  const afterById = new Map(after.strandTracks.map((t) => [t.strandId, t]));
  const strandDeltas: TimelineStoryStrandDelta[] = [];
  for (const [strandId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(strandId);
    if (!beforeTrack) continue;
    strandDeltas.push({
      strandId,
      name: afterTrack.name,
      entryCountBefore: beforeTrack.entryCount,
      entryCountAfter: afterTrack.entryCount,
      entryCountDelta: afterTrack.entryCount - beforeTrack.entryCount,
      spanDaysBefore: beforeTrack.spanDays,
      spanDaysAfter: afterTrack.spanDays,
      backwardStepsBefore: beforeTrack.backwardSteps,
      backwardStepsAfter: afterTrack.backwardSteps,
    });
  }
  strandDeltas.sort((a, b) =>
    Math.abs(b.entryCountDelta) - Math.abs(a.entryCountDelta) ||
    a.strandId.localeCompare(b.strandId));
  return {
    strandDeltas,
    addedStrandIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedStrandIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    entryCountBefore: before.entryCount,
    entryCountAfter: after.entryCount,
    datedPlacedBefore: before.datedPlacedCount,
    datedPlacedAfter: after.datedPlacedCount,
    shapeBefore: before.shape,
    shapeAfter: after.shape,
    shapeChanged: before.shape !== after.shape,
    concordanceBefore: before.concordance,
    concordanceAfter: after.concordance,
    spanDaysBefore: before.spanDays,
    spanDaysAfter: after.spanDays,
    backwardStepsBefore: before.backwardSteps,
    backwardStepsAfter: after.backwardSteps,
    excursionCountBefore: before.excursions.length,
    excursionCountAfter: after.excursions.length,
    sectionCoverageBefore: before.sectionCoverage,
    sectionCoverageAfter: after.sectionCoverage,
  };
}
