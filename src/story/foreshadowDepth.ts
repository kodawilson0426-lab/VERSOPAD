// VersoPad wave20 lane4 — foreshadowing depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like themeDepth.ts / arcDepth.ts /
// settingDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists foreshadow
// definitions and marks and owns undo; views render these
// derivations.
//
// A foreshadow here is a writer-declared PROMISE the document makes
// to a later moment: what is hinted, what it points at, what a
// reader might infer from it, and writer-tagged marks recording
// where the promise is planted, echoed, deepened, used to misdirect,
// paid off, subverted, or felt in aftermath. Nothing is inferred
// from manuscript text: a loaded gun on the wall is not a plant
// here until the writer tags it, and a payoff is a payoff because
// the writer says so, not because two passages resemble each other.
//
// Deliberately distinct from its neighbours:
//   - codex.ts StoryThread is the minimal plant/payoff link (one
//     plant node, one payoff node, clue/setup/red-herring kind) and
//     checkStoryThreads reports its placement state. This module is
//     the depth layer over the same idea: many marks per promise,
//     roles beyond plant/payoff, visibility, who knows what, span
//     and shape derivations, and portfolio-level balance.
//     linkedStoryThreadIds names the codex connection without
//     merging the two; neither module reads the other's records.
//   - tensionMotif.ts motifs are SURFACE elements found by matching
//     declared forms in the text. A foreshadow may ride on a motif
//     (linkedMotifIds), but recurrence of a brass key is not a
//     promise and a promise need not recur as a surface form.
//   - themeDepth.ts records where an IDEA is present. A foreshadow
//     points FORWARD at a specific later moment; a theme need not
//     resolve anywhere. linkedThemeIds records the overlap.
//   - novelDepth.ts subplots are parallel storylines with their own
//     beats and statuses. A foreshadow is a thread of expectation
//     inside whatever storyline hosts it, not a storyline itself.
//   - continuity.ts checks that story facts stay consistent. An
//     unpaid plant breaks no continuity rule here; it is described,
//     with its commitment level beside it, and left to the writer.
//
// Descriptive, never graded, and deliberately no composite
// "foreshadowing score": a prophecy paid off three hundred pages
// later, a joke planted and landed in the same scene, a red herring
// that is never resolved because misleading was its whole job, and
// a plant the writer quietly abandons are all structures. Each
// thread gets separate, inspectable derivations — declared shape,
// mark roles, plant-to-payoff span, echoes between, visibility and
// knowledge movement, gaps and dormancy — and the portfolio gets
// role/kind/state mixes, span statistics, segment balance,
// co-occurrence, and concentration. No span, mix, or shape is
// presented as better than another.
//
// Heuristics, stated plainly: span shapes use documented thresholds
// over section positions (see classifyForeshadowShape); segment
// balance splits sections into opening/middle/closing thirds by
// count; concentration is Shannon entropy over mark shares with the
// effective thread count exp(H) beside it; word spans are reported
// only when every section carries a word count, so a partial count
// never silently reweights the document. Visibility and knowledge
// are writer judgements recorded per mark, never measured from the
// text. Section order is the order the caller supplies (draft
// order); a payoff tagged before its plant is described as
// inverted, since flashback and non-linear telling may intend
// exactly that.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store foreshadow data for locked private documents.

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanText = (raw: unknown, cap: number): string =>
  typeof raw === "string" ? raw.replace(/\s+/g, " ").trim().slice(0, cap) : "";
const cleanId = (raw: unknown): string =>
  typeof raw === "string" ? raw.trim().slice(0, 200) : "";
const cleanTs = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : 0;
const cleanCount = (v: unknown, cap: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0
    ? Math.min(cap, Math.trunc(v)) : null;
const round2 = (n: number): number => Math.round(n * 100) / 100;
const round4 = (n: number): number => Math.round(n * 10000) / 10000;
const share = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;

/** Position of index i in a list of n as 0..1 (single item = 0). */
const positionOf = (index: number, count: number): number =>
  count <= 1 ? 0 : round2(index / (count - 1));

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

export interface ForeshadowDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Thread/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface ForeshadowVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** The vehicle that carries the hint. Closed vocabulary so mixes
 *  are comparable; "unspecified" is a legitimate declaration, not a
 *  missing one. No kind ranks above another — a name that turns out
 *  to be an anagram and a spoken prophecy are different instruments. */
export const FORESHADOW_KINDS = [
  "prophecy", "omen", "object", "dialogue", "dream", "symbol",
  "parallel", "name", "trait", "setting", "red-herring",
  "unspecified",
] as const;
export type ForeshadowKind = (typeof FORESHADOW_KINDS)[number];

export const FORESHADOW_KIND_DEFS:
  readonly ForeshadowVocabDef<ForeshadowKind>[] = [
  { id: "prophecy", name: "Prophecy",
    description: "A prediction spoken or written inside the story — oracle, fortune, dying words, a letter from the future." },
  { id: "omen", name: "Omen",
    description: "A sign in the world read as pointing forward: weather, animals, a crack in the bell." },
  { id: "object", name: "Object",
    description: "A thing shown early whose later use or meaning is the payoff — the gun on the wall, the unopened drawer." },
  { id: "dialogue", name: "Dialogue",
    description: "A line that lands one way when spoken and another way in hindsight." },
  { id: "dream", name: "Dream",
    description: "A dream, vision, or hallucination whose images the later story answers." },
  { id: "symbol", name: "Symbol",
    description: "An image or motif whose meaning, not its use, is what the payoff completes." },
  { id: "parallel", name: "Parallel",
    description: "An earlier scene, story-within-the-story, or generation that the later one rhymes with or repeats." },
  { id: "name", name: "Name",
    description: "A name, title, or word choice that carries the hint — anagram, meaning, a word nobody uses twice by accident." },
  { id: "trait", name: "Trait",
    description: "A character habit, skill, fear, or flaw established early because the payoff will need it." },
  { id: "setting", name: "Setting",
    description: "A place, route, or feature of the world shown early because the story will return to it changed or in earnest." },
  { id: "red-herring", name: "Red herring",
    description: "A hint planted to be believed and then set aside; misleading is its job, and it may never pay off." },
  { id: "unspecified", name: "Unspecified",
    description: "A promise is declared, vehicle not recorded. The thread still counts." },
];

export function foreshadowKindById(
  id: string,
): ForeshadowVocabDef<ForeshadowKind> | null {
  return FORESHADOW_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the promise. This is the
 *  writer's word, kept beside — never overwritten by — the state
 *  derived from marks; a thread declared "paid" with no payoff mark
 *  is reported as exactly that mismatch, for the writer to settle. */
export const FORESHADOW_STATUSES = [
  "planned", "open", "paid", "subverted", "abandoned", "unspecified",
] as const;
export type ForeshadowStatus = (typeof FORESHADOW_STATUSES)[number];

export const FORESHADOW_STATUS_DEFS:
  readonly ForeshadowVocabDef<ForeshadowStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) planting it in the draft." },
  { id: "open", name: "Open",
    description: "Planted and awaiting its payoff, in the writer's own accounting." },
  { id: "paid", name: "Paid",
    description: "The writer considers the promise kept." },
  { id: "subverted", name: "Subverted",
    description: "The writer considers the promise answered by being overturned." },
  { id: "abandoned", name: "Abandoned",
    description: "Deliberately dropped. The record stays readable; abandoning is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the marks speak for themselves." },
];

export function foreshadowStatusById(
  id: string,
): ForeshadowVocabDef<ForeshadowStatus> | null {
  return FORESHADOW_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** How firmly the writer means to keep this promise. Recorded so an
 *  unpaid exploratory plant and an unpaid committed one are not
 *  described in the same breath. */
export const FORESHADOW_COMMITMENTS = [
  "committed", "tentative", "exploratory", "unspecified",
] as const;
export type ForeshadowCommitment = (typeof FORESHADOW_COMMITMENTS)[number];

export const FORESHADOW_COMMITMENT_DEFS:
  readonly ForeshadowVocabDef<ForeshadowCommitment>[] = [
  { id: "committed", name: "Committed",
    description: "The payoff is load-bearing; the writer intends to land it." },
  { id: "tentative", name: "Tentative",
    description: "Planted with a payoff in mind, open to being cut or changed." },
  { id: "exploratory", name: "Exploratory",
    description: "Planted to see what it becomes; no payoff is owed yet, even to the writer." },
  { id: "unspecified", name: "Unspecified",
    description: "Firmness not recorded." },
];

export function foreshadowCommitmentById(
  id: string,
): ForeshadowVocabDef<ForeshadowCommitment> | null {
  return FORESHADOW_COMMITMENT_DEFS.find((d) => d.id === id) ?? null;
}

/** What kind of moment the promise points at, as declared. */
export const FORESHADOW_PAYOFF_KINDS = [
  "reveal", "reversal", "confirmation", "irony", "tragedy",
  "comic", "thematic", "unspecified",
] as const;
export type ForeshadowPayoffKind = (typeof FORESHADOW_PAYOFF_KINDS)[number];

export const FORESHADOW_PAYOFF_KIND_DEFS:
  readonly ForeshadowVocabDef<ForeshadowPayoffKind>[] = [
  { id: "reveal", name: "Reveal",
    description: "The payoff discloses what the hint concealed — identity, cause, the contents of the drawer." },
  { id: "reversal", name: "Reversal",
    description: "The payoff turns the hint's apparent meaning around." },
  { id: "confirmation", name: "Confirmation",
    description: "The payoff proves the hint right; the pleasure is in having seen it coming, or dreading it." },
  { id: "irony", name: "Irony",
    description: "The payoff lands because a character (or the reader) understood the hint exactly wrong." },
  { id: "tragedy", name: "Tragedy",
    description: "The payoff is the feared thing arriving, often by the road taken to avoid it." },
  { id: "comic", name: "Comic",
    description: "The payoff is a joke, callback, or bathos the plant set up." },
  { id: "thematic", name: "Thematic",
    description: "The payoff completes an idea rather than an event — the symbol's meaning settles." },
  { id: "unspecified", name: "Unspecified",
    description: "Payoff kind not recorded." },
];

export function foreshadowPayoffKindById(
  id: string,
): ForeshadowVocabDef<ForeshadowPayoffKind> | null {
  return FORESHADOW_PAYOFF_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** What a single mark does for the promise in its section. A section
 *  may carry several marks for one thread in different roles (a
 *  plant and its first echo in the same scene); the mark key is
 *  thread + section + role. */
export const FORESHADOW_MARK_ROLES = [
  "plant", "echo", "deepen", "misdirect", "payoff", "subvert",
  "aftermath", "unspecified",
] as const;
export type ForeshadowMarkRole = (typeof FORESHADOW_MARK_ROLES)[number];

export const FORESHADOW_MARK_ROLE_DEFS:
  readonly ForeshadowVocabDef<ForeshadowMarkRole>[] = [
  { id: "plant", name: "Plant",
    description: "The hint is placed here. A thread may plant more than once — a second seed for the same payoff." },
  { id: "echo", name: "Echo",
    description: "The hint recurs, recognisably the same, keeping the promise warm without changing it." },
  { id: "deepen", name: "Deepen",
    description: "The hint gains weight, specificity, or a new layer; what it might mean narrows or darkens." },
  { id: "misdirect", name: "Misdirect",
    description: "The mark steers the reader toward a wrong reading of the promise on purpose." },
  { id: "payoff", name: "Payoff",
    description: "The promised moment arrives and the hint is answered." },
  { id: "subvert", name: "Subvert",
    description: "The promised moment arrives and overturns the hint instead of answering it straight." },
  { id: "aftermath", name: "Aftermath",
    description: "The story looks back at the hint after its payoff — re-reading, grieving, or joking about it." },
  { id: "unspecified", name: "Unspecified",
    description: "The thread is touched here, role not recorded. The mark still counts." },
];

export function foreshadowMarkRoleById(
  id: string,
): ForeshadowVocabDef<ForeshadowMarkRole> | null {
  return FORESHADOW_MARK_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Who is in a position to read the hint at this mark, writer-judged.
 *  "Neither" is the plant only hindsight can see; "reader" without
 *  the character is dramatic irony's raw material — recorded, not
 *  scored. */
export const FORESHADOW_KNOWLEDGE = [
  "reader", "character", "both", "neither", "unspecified",
] as const;
export type ForeshadowKnowledge = (typeof FORESHADOW_KNOWLEDGE)[number];

export const FORESHADOW_KNOWLEDGE_DEFS:
  readonly ForeshadowVocabDef<ForeshadowKnowledge>[] = [
  { id: "reader", name: "Reader only",
    description: "The reader can read the hint; the characters in the scene cannot." },
  { id: "character", name: "Character only",
    description: "A character understands the hint; the reader is not yet given what they know." },
  { id: "both", name: "Both",
    description: "Reader and character are reading the same hint at the same time." },
  { id: "neither", name: "Neither",
    description: "Nobody on the page or off it can read it yet; only hindsight will." },
  { id: "unspecified", name: "Unspecified",
    description: "Knowledge not recorded for this mark." },
];

export function foreshadowKnowledgeById(
  id: string,
): ForeshadowVocabDef<ForeshadowKnowledge> | null {
  return FORESHADOW_KNOWLEDGE_DEFS.find((d) => d.id === id) ?? null;
}

/** How hard the hint presses on attention, writer-judged per mark. */
export type ForeshadowVisibility = 1 | 2 | 3;
export const FORESHADOW_VISIBILITIES: readonly ForeshadowVisibility[] =
  [1, 2, 3];

export const FORESHADOW_VISIBILITY_DEFS: readonly {
  value: ForeshadowVisibility;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Whispered",
    description: "Easy to pass over; the reread is where it shows." },
  { value: 2, name: "Noticeable",
    description: "A reader paying attention registers that something was placed." },
  { value: 3, name: "Overt",
    description: "The text points at it — a prophecy spoken aloud, a gun described twice." },
];

/** Round and clamp onto 1–3; null for non-numbers. */
export function clampForeshadowVisibility(
  raw: unknown,
): ForeshadowVisibility | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(3, Math.max(1, Math.round(raw))) as ForeshadowVisibility;
}

/* ------------------------------------------------------------------ */
/* Foreshadow definitions (writer-declared promises)                   */
/* ------------------------------------------------------------------ */

export const MAX_FORESHADOWS = 300;
export const MAX_FORESHADOW_LINKS = 50;
/** Default absence (in whole sections) before a mark after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_FORESHADOW_RETURN_ABSENT_SECTIONS = 2;
/** Sections a committed, planted, unpaid thread may sit untouched
 *  at the document's end before it is described as dormant. A
 *  description threshold, not a deadline. */
export const DEFAULT_FORESHADOW_DORMANT_SECTIONS = 3;

export interface ForeshadowDefinition {
  id: string;
  /** Writer's name for the promise ("The brass key", "Mother's
   *  warning"). */
  name: string;
  kind: ForeshadowKind;
  /** Writer's declared filing state; see FORESHADOW_STATUSES. */
  status: ForeshadowStatus;
  commitment: ForeshadowCommitment;
  payoffKind: ForeshadowPayoffKind;
  /** What is hinted, in the writer's words. */
  hint: string;
  /** What the hint points at, in the writer's words. Empty is
   *  allowed — an exploratory plant may not know yet — and is
   *  reported in the declared-fields checklist. */
  payoff: string;
  /** What a reader might reasonably infer from the plant, as the
   *  writer imagines it. Kept separate from `payoff` so the gap
   *  between inference and intent stays visible. */
  readerInference: string;
  /** Free notes: why this plant, what must not be said outright. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque links to codex entities / character records the promise
   *  concerns. */
  linkedCharacterIds: string[];
  /** Opaque links to tensionMotif motifs that carry the hint. */
  linkedMotifIds: string[];
  /** Opaque links to themeDepth themes the payoff completes. */
  linkedThemeIds: string[];
  /** Opaque links to codex StoryThread records for the same
   *  promise, when the writer keeps both. */
  linkedStoryThreadIds: string[];
  /** Retired threads stay readable and keep their marks; archiving
   *  is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not a
 *  grade — an exploratory plant may legitimately declare almost
 *  nothing beyond its name. */
export const FORESHADOW_DECLARED_FIELDS = [
  "kind", "status", "commitment", "payoffKind", "hint", "payoff",
  "readerInference", "notes", "links",
] as const;
export type ForeshadowDeclaredField =
  (typeof FORESHADOW_DECLARED_FIELDS)[number];

export const foreshadowNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const pickVocab = <T extends string>(
  raw: unknown, vocab: readonly T[], fallback: T,
): T => (typeof raw === "string" && (vocab as readonly string[]).includes(raw)
  ? (raw as T) : fallback);

export function sanitizeForeshadowDefinition(
  raw: unknown,
): ForeshadowDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, FORESHADOW_KINDS, "unspecified"),
    status: pickVocab(raw.status, FORESHADOW_STATUSES, "unspecified"),
    commitment: pickVocab(
      raw.commitment, FORESHADOW_COMMITMENTS, "unspecified"),
    payoffKind: pickVocab(
      raw.payoffKind, FORESHADOW_PAYOFF_KINDS, "unspecified"),
    hint: cleanText(raw.hint, 1000),
    payoff: cleanText(raw.payoff, 1000),
    readerInference: cleanText(raw.readerInference, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_FORESHADOW_LINKS),
    linkedMotifIds: cleanIdList(raw.linkedMotifIds, MAX_FORESHADOW_LINKS),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_FORESHADOW_LINKS),
    linkedStoryThreadIds: cleanIdList(
      raw.linkedStoryThreadIds, MAX_FORESHADOW_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_FORESHADOWS. */
export function sanitizeForeshadowDefinitions(
  raw: unknown,
): ForeshadowDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ForeshadowDefinition>();
  for (const item of raw) {
    const def = sanitizeForeshadowDefinition(item);
    if (!def) continue;
    byId.delete(def.id);
    byId.set(def.id, def);
  }
  return [...byId.values()].slice(0, MAX_FORESHADOWS);
}

export interface ForeshadowUpsertResult {
  ok: boolean;
  threads: ForeshadowDefinition[];
}

/** Pure upsert: replaces any thread with the same id (moving it to
 *  the end), appends otherwise. Invalid input is a no-op with
 *  ok=false; the input list is never mutated. */
export function upsertForeshadowDefinition(
  threads: readonly ForeshadowDefinition[],
  raw: unknown,
): ForeshadowUpsertResult {
  const def = sanitizeForeshadowDefinition(raw);
  if (!def) return { ok: false, threads: [...threads] };
  const rest = threads.filter((t) => t.id !== def.id);
  return { ok: true, threads: [...rest, def].slice(-MAX_FORESHADOWS) };
}

export function removeForeshadowDefinition(
  threads: readonly ForeshadowDefinition[],
  id: string,
): ForeshadowDefinition[] {
  return threads.filter((t) => t.id !== id);
}

export function foreshadowDefinitionById(
  threads: readonly ForeshadowDefinition[],
  id: string,
): ForeshadowDefinition | null {
  return threads.find((t) => t.id === id) ?? null;
}

/** Which declared fields carry content. `links` counts any of the
 *  four link lists being non-empty. */
export function foreshadowDeclaredFields(
  def: ForeshadowDefinition,
): { declared: ForeshadowDeclaredField[]; missing: ForeshadowDeclaredField[] } {
  const present: Record<ForeshadowDeclaredField, boolean> = {
    kind: def.kind !== "unspecified",
    status: def.status !== "unspecified",
    commitment: def.commitment !== "unspecified",
    payoffKind: def.payoffKind !== "unspecified",
    hint: def.hint.length > 0,
    payoff: def.payoff.length > 0,
    readerInference: def.readerInference.length > 0,
    notes: def.notes.length > 0,
    links: def.linkedCharacterIds.length + def.linkedMotifIds.length +
      def.linkedThemeIds.length + def.linkedStoryThreadIds.length > 0,
  };
  const declared: ForeshadowDeclaredField[] = [];
  const missing: ForeshadowDeclaredField[] = [];
  for (const field of FORESHADOW_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, hint, payoff, and
 *  reader inference. Empty query returns every thread. */
export function searchForeshadowDefinitions(
  threads: readonly ForeshadowDefinition[],
  query: string,
): ForeshadowDefinition[] {
  const needle = foreshadowNameKey(query);
  if (!needle) return [...threads];
  return threads.filter((t) =>
    [t.name, t.hint, t.payoff, t.readerInference]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface ForeshadowSectionRef {
  id: string;
  title: string;
  /** Opaque chapter/group id for group profiles; "" when none. */
  chapterId: string;
  /** Open vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not. Word spans are only
   *  derived when every section carries one. */
  wordCount: number | null;
}

export function sanitizeForeshadowSection(
  raw: unknown,
): ForeshadowSectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId),
    kind: cleanText(raw.kind, 64),
    wordCount: cleanCount(raw.wordCount, 10_000_000),
  };
}

export interface SanitizedForeshadowSections {
  sections: ForeshadowSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every mark after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeForeshadowSections(
  raw: unknown,
): SanitizedForeshadowSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: ForeshadowSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeForeshadowSection(item);
    if (!section) {
      dropped += 1;
      continue;
    }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) {
        duplicateIds.push(section.id);
      }
      continue;
    }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, duplicateIds, dropped };
}

/** Adapt generic section-like records (tree nodes, board cards) to
 *  section refs, preserving caller order. Fields read: id, title,
 *  chapterId, kind, wordCount — anything else is ignored. */
export function foreshadowSectionsFromSections(
  raw: readonly unknown[],
): ForeshadowSectionRef[] {
  return sanitizeForeshadowSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Marks (writer-tagged touches of a promise in a section)             */
/* ------------------------------------------------------------------ */

export interface ForeshadowMark {
  threadId: string;
  sectionId: string;
  role: ForeshadowMarkRole;
  visibility: ForeshadowVisibility;
  knowledge: ForeshadowKnowledge;
  /** Writer's note on what this touch does. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the touch.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeForeshadowMark(
  raw: unknown,
): ForeshadowMark | null {
  if (!isRecord(raw)) return null;
  const threadId = cleanId(raw.threadId);
  const sectionId = cleanId(raw.sectionId);
  if (!threadId || !sectionId) return null;
  return {
    threadId,
    sectionId,
    role: pickVocab(raw.role, FORESHADOW_MARK_ROLES, "unspecified"),
    visibility: clampForeshadowVisibility(raw.visibility) ?? 2,
    knowledge: pickVocab(
      raw.knowledge, FORESHADOW_KNOWLEDGE, "unspecified"),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const foreshadowMarkKey = (
  threadId: string, sectionId: string, role: ForeshadowMarkRole,
): string => `${threadId} ${sectionId} ${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeForeshadowMarks(raw: unknown): ForeshadowMark[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ForeshadowMark>();
  for (const item of raw) {
    const mark = sanitizeForeshadowMark(item);
    if (!mark) continue;
    const key = foreshadowMarkKey(mark.threadId, mark.sectionId, mark.role);
    byKey.delete(key);
    byKey.set(key, mark);
  }
  return [...byKey.values()];
}

export interface ForeshadowMarkUpsertResult {
  ok: boolean;
  marks: ForeshadowMark[];
}

export function upsertForeshadowMark(
  marks: readonly ForeshadowMark[],
  raw: unknown,
): ForeshadowMarkUpsertResult {
  const mark = sanitizeForeshadowMark(raw);
  if (!mark) return { ok: false, marks: [...marks] };
  const key = foreshadowMarkKey(mark.threadId, mark.sectionId, mark.role);
  const rest = marks.filter(
    (m) => foreshadowMarkKey(m.threadId, m.sectionId, m.role) !== key);
  return { ok: true, marks: [...rest, mark] };
}

export function removeForeshadowMark(
  marks: readonly ForeshadowMark[],
  threadId: string,
  sectionId: string,
  role: ForeshadowMarkRole,
): ForeshadowMark[] {
  const key = foreshadowMarkKey(threadId, sectionId, role);
  return marks.filter(
    (m) => foreshadowMarkKey(m.threadId, m.sectionId, m.role) !== key);
}

export function foreshadowMarkFor(
  marks: readonly ForeshadowMark[],
  threadId: string,
  sectionId: string,
  role: ForeshadowMarkRole,
): ForeshadowMark | null {
  return marks.find((m) => m.threadId === threadId &&
    m.sectionId === sectionId && m.role === role) ?? null;
}

export function foreshadowMarksForThread(
  marks: readonly ForeshadowMark[],
  threadId: string,
): ForeshadowMark[] {
  return marks.filter((m) => m.threadId === threadId);
}

export function foreshadowMarksForSection(
  marks: readonly ForeshadowMark[],
  sectionId: string,
): ForeshadowMark[] {
  return marks.filter((m) => m.sectionId === sectionId);
}

export interface PrunedForeshadowMarks {
  marks: ForeshadowMark[];
  /** Marks dropped because their thread or section is unknown. */
  dropped: ForeshadowMark[];
}

/** Drop marks pointing at unknown threads/sections, reporting what
 *  was dropped rather than silently losing it. */
export function pruneForeshadowMarks(
  marks: readonly ForeshadowMark[],
  threads: readonly ForeshadowDefinition[],
  sections: readonly ForeshadowSectionRef[],
): PrunedForeshadowMarks {
  const threadIds = new Set(threads.map((t) => t.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: ForeshadowMark[] = [];
  const dropped: ForeshadowMark[] = [];
  for (const mark of marks) {
    if (threadIds.has(mark.threadId) && sectionIds.has(mark.sectionId)) {
      kept.push(mark);
    } else {
      dropped.push(mark);
    }
  }
  return { marks: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state and span shape                                        */
/* ------------------------------------------------------------------ */

/** State derived from marks alone. The writer's declared status is
 *  reported beside it, never merged into it. */
export type ForeshadowDerivedState =
  | "unplaced"
  | "touched-unplanted"
  | "planted-open"
  | "paid"
  | "subverted"
  | "paid-and-subverted"
  | "payoff-without-plant";

export const FORESHADOW_DERIVED_STATES: readonly ForeshadowDerivedState[] = [
  "unplaced", "touched-unplanted", "planted-open", "paid",
  "subverted", "paid-and-subverted", "payoff-without-plant",
];

export const FORESHADOW_DERIVED_STATE_DEFS:
  readonly ForeshadowVocabDef<ForeshadowDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no marks anywhere yet." },
  { id: "touched-unplanted", name: "Touched, unplanted",
    description: "Echoed, deepened, or misdirected from, but no plant mark records where the hint was placed." },
  { id: "planted-open", name: "Planted, open",
    description: "Planted and not yet paid off or subverted in the marks." },
  { id: "paid", name: "Paid",
    description: "Planted and paid off in the marks." },
  { id: "subverted", name: "Subverted",
    description: "Planted and answered by overturning in the marks." },
  { id: "paid-and-subverted", name: "Paid and subverted",
    description: "Both a payoff and a subversion are marked — one promise, two landings, perhaps for two audiences." },
  { id: "payoff-without-plant", name: "Payoff without plant",
    description: "A payoff or subversion is marked with no plant before it in the record. The plant may exist unmarked, or the surprise may be the point." },
];

export function foreshadowDerivedStateById(
  id: string,
): ForeshadowVocabDef<ForeshadowDerivedState> | null {
  return FORESHADOW_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveForeshadowState(roles: {
  hasPlant: boolean;
  hasPayoff: boolean;
  hasSubvert: boolean;
  markCount: number;
}): ForeshadowDerivedState {
  if (roles.markCount === 0) return "unplaced";
  if (!roles.hasPlant && (roles.hasPayoff || roles.hasSubvert)) {
    return "payoff-without-plant";
  }
  if (roles.hasPayoff && roles.hasSubvert) return "paid-and-subverted";
  if (roles.hasPayoff) return "paid";
  if (roles.hasSubvert) return "subverted";
  if (roles.hasPlant) return "planted-open";
  return "touched-unplanted";
}

/** Plant-to-resolution span shape. Thresholds, stated plainly:
 *  resolution before plant (or with no plant at all) is its own
 *  shape, not an error; span ≤ 1 section is immediate; a plant in
 *  the first 15% of sections resolving in the last 15% is
 *  bookended; a span covering at least half the document's section
 *  range is long; anything else resolved is short. */
export type ForeshadowShape =
  | "unplaced" | "unpaid" | "unplanted" | "inverted"
  | "immediate" | "short" | "long" | "bookended";

export const FORESHADOW_SHAPE_DEFS:
  readonly ForeshadowVocabDef<ForeshadowShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Neither planted nor resolved in the marks." },
  { id: "unpaid", name: "Unpaid",
    description: "Planted, with no payoff or subversion marked yet." },
  { id: "unplanted", name: "Unplanted resolution",
    description: "Resolved in the marks with no plant recorded." },
  { id: "inverted", name: "Inverted",
    description: "The first resolution is tagged before the first plant — flashback, prolepsis, or a plant still to mark." },
  { id: "immediate", name: "Immediate",
    description: "Resolved in the plant's own section or the next one: setup and landing nearly touch." },
  { id: "short", name: "Short",
    description: "Resolved within less than half the document's section range." },
  { id: "long", name: "Long",
    description: "The span covers at least half the document's section range." },
  { id: "bookended", name: "Bookended",
    description: "Planted in the opening stretch and resolved in the closing stretch; the promise frames the document." },
];

export function foreshadowShapeById(
  id: string,
): ForeshadowVocabDef<ForeshadowShape> | null {
  return FORESHADOW_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export interface ForeshadowShapeInput {
  sectionCount: number;
  /** Section indices of plant marks, any order. */
  plantIndices: readonly number[];
  /** Section indices of payoff/subvert marks, any order. */
  resolutionIndices: readonly number[];
}

export function classifyForeshadowShape(
  input: ForeshadowShapeInput,
): ForeshadowShape {
  const { sectionCount } = input;
  const firstPlant = input.plantIndices.length
    ? Math.min(...input.plantIndices) : null;
  const firstResolution = input.resolutionIndices.length
    ? Math.min(...input.resolutionIndices) : null;
  if (firstPlant === null && firstResolution === null) return "unplaced";
  if (firstPlant === null) return "unplanted";
  if (firstResolution === null) return "unpaid";
  if (firstResolution < firstPlant) return "inverted";
  const span = firstResolution - firstPlant;
  if (span <= 1) return "immediate";
  if (sectionCount > 1 &&
      positionOf(firstPlant, sectionCount) <= 0.15 &&
      positionOf(firstResolution, sectionCount) >= 0.85) {
    return "bookended";
  }
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  return spanShare >= 0.5 ? "long" : "short";
}

export type ForeshadowSegmentId = "opening" | "middle" | "closing";
export const FORESHADOW_SEGMENTS: readonly ForeshadowSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const foreshadowSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface ForeshadowMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): ForeshadowMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return vocab
    .filter((id) => (counts.get(id) ?? 0) > 0)
    .map((id) => ({
      id,
      count: counts.get(id) as number,
      share: share(counts.get(id) as number, values.length),
    }))
    .sort((a, b) => b.count - a.count ||
      vocab.indexOf(a.id) - vocab.indexOf(b.id));
};

/** Canonical mark order: section order, then role order (plant
 *  before echo before … before payoff), then thread id. */
const ROLE_RANK = new Map<ForeshadowMarkRole, number>(
  FORESHADOW_MARK_ROLES.map((role, i) => [role, i]));

export interface ForeshadowPlacedMark extends ForeshadowMark {
  sectionIndex: number;
  segment: ForeshadowSegmentId;
}

export interface ForeshadowReturn {
  /** Index of the marked section the thread returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface ForeshadowRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface ForeshadowSegmentProfile {
  segment: ForeshadowSegmentId;
  markCount: number;
  plantCount: number;
  echoCount: number;
  payoffCount: number;
  subvertCount: number;
}

export type ForeshadowVisibilityDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

export interface ForeshadowKnowledgeTransition {
  from: ForeshadowKnowledge;
  to: ForeshadowKnowledge;
  sectionId: string;
  sectionIndex: number;
}

export interface ForeshadowThreadTrack {
  threadId: string;
  name: string;
  kind: ForeshadowKind;
  declaredStatus: ForeshadowStatus;
  commitment: ForeshadowCommitment;
  payoffKind: ForeshadowPayoffKind;
  archived: boolean;
  declaredFields: ForeshadowDeclaredField[];
  missingFields: ForeshadowDeclaredField[];
  state: ForeshadowDerivedState;
  shape: ForeshadowShape;
  /** True when declared status and derived state tell different
   *  stories (e.g. declared "paid", no payoff mark). Described for
   *  the writer to settle; neither record is corrected here. */
  statusMismatch: boolean;
  marks: ForeshadowPlacedMark[];
  markCount: number;
  /** Distinct sections carrying at least one mark. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: ForeshadowMixEntry<ForeshadowMarkRole>[];
  knowledgeMix: ForeshadowMixEntry<ForeshadowKnowledge>[];
  plantCount: number;
  echoCount: number;
  deepenCount: number;
  misdirectCount: number;
  payoffCount: number;
  subvertCount: number;
  aftermathCount: number;
  firstMarkIndex: number | null;
  lastMarkIndex: number | null;
  firstPlantIndex: number | null;
  firstPlantPosition: number | null;
  /** Earliest payoff or subvert mark, whichever comes first. */
  firstResolutionIndex: number | null;
  firstResolutionPosition: number | null;
  firstResolutionRole: "payoff" | "subvert" | null;
  /** Resolution index − plant index; null unless both exist and
   *  the resolution does not precede the plant. */
  spanSections: number | null;
  /** Span as a share of the document's section range (0..1). */
  spanShare: number | null;
  /** Words from the start of the plant section to the start of the
   *  resolution section. Null unless every section has a word
   *  count and the span is non-negative. */
  spanWords: number | null;
  /** Echo/deepen marks strictly between first plant and first
   *  resolution (or after the plant, while unpaid). */
  sustainingCount: number;
  misdirectsBeforeResolution: number;
  marksAfterResolution: number;
  /** Plant marks after the first resolution — a promise re-seeded
   *  after landing, or a second promise filed under one name. */
  plantsAfterResolution: number;
  segments: ForeshadowSegmentProfile[];
  returns: ForeshadowReturn[];
  runs: ForeshadowRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstMark: number | null;
  sectionsAfterLastMark: number | null;
  /** Planted-open, not abandoned/archived, and untouched for at
   *  least the dormant threshold at the document's end. */
  isDormant: boolean;
  meanVisibility: number | null;
  maxVisibility: ForeshadowVisibility | null;
  firstPlantVisibility: ForeshadowVisibility | null;
  resolutionVisibility: ForeshadowVisibility | null;
  visibilityDirection: ForeshadowVisibilityDirection;
  knowledgeTransitions: ForeshadowKnowledgeTransition[];
  notes: ForeshadowDepthNote[];
}

export interface AnalyzeForeshadowingOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const statusMismatchOf = (
  declared: ForeshadowStatus, state: ForeshadowDerivedState,
): boolean => {
  switch (declared) {
    case "paid": return state !== "paid" && state !== "paid-and-subverted";
    case "subverted":
      return state !== "subverted" && state !== "paid-and-subverted";
    case "open": return state !== "planted-open";
    case "planned": return state !== "unplaced";
    default: return false;
  }
};

function trackNotes(
  def: ForeshadowDefinition,
  track: Omit<ForeshadowThreadTrack, "notes">,
  sectionCount: number,
): ForeshadowDepthNote[] {
  const notes: ForeshadowDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: def.id });
  if (track.state === "unplaced" && def.status !== "planned" &&
      def.status !== "abandoned" && !def.archived) {
    push("unplaced-thread",
      `"${def.name}" is declared but has no marks; it is a plan, not yet a plant.`);
  }
  if (track.state === "payoff-without-plant") {
    push("payoff-without-plant",
      `"${def.name}" resolves in the marks with no plant recorded; the plant may be unmarked, or the surprise may be the point.`);
  }
  if (track.shape === "inverted") {
    push("inverted-span",
      `"${def.name}" is tagged resolving before its first plant; non-linear telling may intend exactly that.`);
  }
  if (track.state === "planted-open" && def.kind === "red-herring") {
    push("open-red-herring",
      `"${def.name}" is an open red herring; never resolving can be its whole job.`);
  } else if (track.state === "planted-open" &&
      def.commitment === "committed" && !def.archived &&
      def.status !== "abandoned") {
    push("open-committed",
      `"${def.name}" is committed and planted with no payoff or subversion marked yet.`);
  }
  if (track.isDormant && def.commitment === "committed") {
    push("dormant-committed",
      `"${def.name}" is committed, open, and untouched for the last ${track.sectionsAfterLastMark} sections.`);
  }
  if (track.plantsAfterResolution > 0) {
    push("replanted-after-resolution",
      `"${def.name}" plants again after resolving; a re-seeded promise, or a second promise under one name.`);
  }
  if (track.payoffCount + track.subvertCount > 1) {
    push("multiple-resolutions",
      `"${def.name}" has ${track.payoffCount + track.subvertCount} resolution marks; one promise landing more than once.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${def.name}" is declared "${def.status}" while its marks read "${track.state}"; the writer's filing and the marks disagree.`);
  }
  if (def.commitment === "committed" && def.payoff.length === 0 &&
      def.kind !== "red-herring") {
    push("committed-without-payoff-note",
      `"${def.name}" is committed but declares no payoff in words; the landing exists only in the writer's head so far.`);
  }
  if (sectionCount > 0 && track.state === "planted-open" &&
      track.firstPlantIndex !== null &&
      foreshadowSegmentOf(track.firstPlantIndex, sectionCount) === 2 &&
      def.commitment === "committed") {
    push("late-committed-plant",
      `"${def.name}" is a committed plant placed in the closing third with no resolution marked after it.`);
  }
  return notes;
}

function buildTrack(
  def: ForeshadowDefinition,
  placed: ForeshadowPlacedMark[],
  sections: readonly ForeshadowSectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): ForeshadowThreadTrack {
  const sectionCount = sections.length;
  const marks = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const byRole = (role: ForeshadowMarkRole) =>
    marks.filter((m) => m.role === role);
  const plants = byRole("plant");
  const payoffs = byRole("payoff");
  const subverts = byRole("subvert");
  const resolutions = [...payoffs, ...subverts]
    .sort((a, b) => a.sectionIndex - b.sectionIndex);
  const firstPlant = plants[0] ?? null;
  const firstResolution = resolutions[0] ?? null;
  const state = deriveForeshadowState({
    hasPlant: plants.length > 0,
    hasPayoff: payoffs.length > 0,
    hasSubvert: subverts.length > 0,
    markCount: marks.length,
  });
  const shape = classifyForeshadowShape({
    sectionCount,
    plantIndices: plants.map((m) => m.sectionIndex),
    resolutionIndices: resolutions.map((m) => m.sectionIndex),
  });
  const spanSections = firstPlant && firstResolution &&
      firstResolution.sectionIndex >= firstPlant.sectionIndex
    ? firstResolution.sectionIndex - firstPlant.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const spanWords = spanSections !== null && allCounted && firstPlant &&
      firstResolution
    ? sections
        .slice(firstPlant.sectionIndex, firstResolution.sectionIndex)
        .reduce((sum, s) => sum + (s.wordCount as number), 0)
    : null;
  const between = (m: ForeshadowPlacedMark): boolean => {
    if (!firstPlant || m.sectionIndex <= firstPlant.sectionIndex) {
      return false;
    }
    return !firstResolution ||
      m.sectionIndex < firstResolution.sectionIndex;
  };
  const distinctIndices = [...new Set(marks.map((m) => m.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: ForeshadowReturn[] = [];
  const runs: ForeshadowRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as ForeshadowRun;
      run.endIndex = index;
      run.length += 1;
    }
    if (i > 0) {
      const absent = index - (distinctIndices[i - 1] as number) - 1;
      longestGap = longestGap === null ? absent
        : Math.max(longestGap, absent);
      if (absent >= returnAbsent && absent > 0) {
        returns.push({
          sectionIndex: index,
          sectionId: sections[index]?.id ?? "",
          absentSections: absent,
        });
      }
    }
  }
  const segments: ForeshadowSegmentProfile[] = FORESHADOW_SEGMENTS.map(
    (segment) => {
      const inSegment = marks.filter((m) => m.segment === segment);
      return {
        segment,
        markCount: inSegment.length,
        plantCount: inSegment.filter((m) => m.role === "plant").length,
        echoCount: inSegment.filter(
          (m) => m.role === "echo" || m.role === "deepen").length,
        payoffCount: inSegment.filter((m) => m.role === "payoff").length,
        subvertCount: inSegment.filter((m) => m.role === "subvert").length,
      };
    });
  const firstMarkIndex = distinctIndices[0] ?? null;
  const lastMarkIndex = distinctIndices[distinctIndices.length - 1] ?? null;
  const sectionsAfterLastMark = lastMarkIndex === null ? null
    : sectionCount - 1 - lastMarkIndex;
  const visibilities = marks.map((m) => m.visibility);
  let sawRise = false;
  let sawFall = false;
  for (let i = 1; i < visibilities.length; i += 1) {
    if ((visibilities[i] as number) > (visibilities[i - 1] as number)) {
      sawRise = true;
    }
    if ((visibilities[i] as number) < (visibilities[i - 1] as number)) {
      sawFall = true;
    }
  }
  const visibilityDirection: ForeshadowVisibilityDirection =
    marks.length === 0 ? "none"
    : marks.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const knowledgeTransitions: ForeshadowKnowledgeTransition[] = [];
  for (let i = 1; i < marks.length; i += 1) {
    const prev = marks[i - 1] as ForeshadowPlacedMark;
    const curr = marks[i] as ForeshadowPlacedMark;
    if (curr.knowledge !== prev.knowledge) {
      knowledgeTransitions.push({
        from: prev.knowledge,
        to: curr.knowledge,
        sectionId: curr.sectionId,
        sectionIndex: curr.sectionIndex,
      });
    }
  }
  const { declared, missing } = foreshadowDeclaredFields(def);
  const partial: Omit<ForeshadowThreadTrack, "notes"> = {
    threadId: def.id,
    name: def.name,
    kind: def.kind,
    declaredStatus: def.status,
    commitment: def.commitment,
    payoffKind: def.payoffKind,
    archived: def.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    shape,
    statusMismatch: statusMismatchOf(def.status, state),
    marks,
    markCount: marks.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(marks.map((m) => m.role), FORESHADOW_MARK_ROLES),
    knowledgeMix: mixOf(
      marks.map((m) => m.knowledge), FORESHADOW_KNOWLEDGE),
    plantCount: plants.length,
    echoCount: byRole("echo").length,
    deepenCount: byRole("deepen").length,
    misdirectCount: byRole("misdirect").length,
    payoffCount: payoffs.length,
    subvertCount: subverts.length,
    aftermathCount: byRole("aftermath").length,
    firstMarkIndex,
    lastMarkIndex,
    firstPlantIndex: firstPlant?.sectionIndex ?? null,
    firstPlantPosition: firstPlant
      ? positionOf(firstPlant.sectionIndex, sectionCount) : null,
    firstResolutionIndex: firstResolution?.sectionIndex ?? null,
    firstResolutionPosition: firstResolution
      ? positionOf(firstResolution.sectionIndex, sectionCount) : null,
    firstResolutionRole: firstResolution
      ? (firstResolution.role as "payoff" | "subvert") : null,
    spanSections,
    spanShare: spanSections === null ? null
      : sectionCount <= 1 ? 0 : round4(spanSections / (sectionCount - 1)),
    spanWords,
    sustainingCount: marks.filter(
      (m) => (m.role === "echo" || m.role === "deepen") && between(m),
    ).length,
    misdirectsBeforeResolution: marks.filter(
      (m) => m.role === "misdirect" && between(m)).length,
    marksAfterResolution: firstResolution
      ? marks.filter(
          (m) => m.sectionIndex > firstResolution.sectionIndex).length
      : 0,
    plantsAfterResolution: firstResolution
      ? plants.filter(
          (m) => m.sectionIndex > firstResolution.sectionIndex).length
      : 0,
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstMark: firstMarkIndex,
    sectionsAfterLastMark,
    isDormant: state === "planted-open" && !def.archived &&
      def.status !== "abandoned" && sectionsAfterLastMark !== null &&
      sectionsAfterLastMark >= dormantAfter,
    meanVisibility: marks.length
      ? round2(visibilities.reduce((a, b) => a + b, 0) / marks.length)
      : null,
    maxVisibility: marks.length
      ? (Math.max(...visibilities) as ForeshadowVisibility) : null,
    firstPlantVisibility: firstPlant?.visibility ?? null,
    resolutionVisibility: firstResolution?.visibility ?? null,
    visibilityDirection,
    knowledgeTransitions,
  };
  return { ...partial, notes: trackNotes(def, partial, sectionCount) };
}

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface ForeshadowSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: ForeshadowSegmentId;
  markCount: number;
  threadIds: string[];
  plantThreadIds: string[];
  resolutionThreadIds: string[];
  roleMix: ForeshadowMixEntry<ForeshadowMarkRole>[];
  meanVisibility: number | null;
}

export type ForeshadowCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface ForeshadowCooccurrence {
  threadAId: string;
  threadBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: ForeshadowCooccurrenceRelation;
  /** Sections where one thread plants while the other resolves —
   *  a landing and a seeding sharing a scene. */
  plantResolutionSharedSectionIds: string[];
}

export interface ForeshadowConcentration {
  /** Shannon entropy (nats) over per-thread mark shares. */
  entropy: number;
  /** exp(entropy): the mark spread expressed as an equivalent
   *  number of evenly-marked threads. */
  effectiveThreadCount: number;
  topThreadId: string | null;
  topShare: number;
  markedThreadCount: number;
}

export function foreshadowConcentration(
  tracks: readonly ForeshadowThreadTrack[],
): ForeshadowConcentration {
  const marked = tracks.filter((t) => t.markCount > 0);
  const total = marked.reduce((sum, t) => sum + t.markCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveThreadCount: 0, topThreadId: null,
      topShare: 0, markedThreadCount: 0,
    };
  }
  let entropy = 0;
  let top = marked[0] as ForeshadowThreadTrack;
  for (const track of marked) {
    const p = track.markCount / total;
    entropy -= p * Math.log(p);
    if (track.markCount > top.markCount ||
        (track.markCount === top.markCount &&
          track.threadId.localeCompare(top.threadId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveThreadCount: round2(Math.exp(entropy)),
    topThreadId: top.threadId,
    topShare: share(top.markCount, total),
    markedThreadCount: marked.length,
  };
}

export interface ForeshadowSpanStats {
  /** Threads with a measurable (non-inverted) plant→resolution span. */
  resolvedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

export interface ForeshadowAnalysis {
  threadCount: number;
  activeThreadCount: number;
  archivedThreadCount: number;
  sectionCount: number;
  /** Marks that landed on a known thread and section. */
  markCount: number;
  /** Marks dropped as dangling (unknown thread or section). */
  danglingMarkCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: ForeshadowThreadTrack[];
  sectionProfiles: ForeshadowSectionProfile[];
  /** Portfolio role/kind/status/commitment/payoff-kind mixes. Kind,
   *  status, commitment, and payoff-kind mixes count threads;
   *  the role mix counts marks. */
  roleMix: ForeshadowMixEntry<ForeshadowMarkRole>[];
  kindMix: ForeshadowMixEntry<ForeshadowKind>[];
  statusMix: ForeshadowMixEntry<ForeshadowStatus>[];
  commitmentMix: ForeshadowMixEntry<ForeshadowCommitment>[];
  payoffKindMix: ForeshadowMixEntry<ForeshadowPayoffKind>[];
  stateMix: ForeshadowMixEntry<ForeshadowDerivedState>[];
  shapeMix: ForeshadowMixEntry<ForeshadowShape>[];
  /** Opening/middle/closing totals across every thread. */
  segmentTotals: ForeshadowSegmentProfile[];
  spanStats: ForeshadowSpanStats;
  concentration: ForeshadowConcentration;
  cooccurrence: ForeshadowCooccurrence[];
  /** Planted-open, not abandoned/archived — the writer's open
   *  promises, in declaration order. Red herrings included; their
   *  kind travels with the track. */
  openThreadIds: string[];
  dormantThreadIds: string[];
  /** Open and committed: the subset the writer said is load-bearing. */
  openCommittedThreadIds: string[];
  /** Sections carrying two or more plants / resolutions. */
  plantClusterSectionIds: string[];
  resolutionClusterSectionIds: string[];
  notes: ForeshadowDepthNote[];
}

export function analyzeForeshadowing(
  threads: readonly ForeshadowDefinition[],
  marks: readonly ForeshadowMark[],
  sections: readonly ForeshadowSectionRef[],
  options: AnalyzeForeshadowingOptions = {},
): ForeshadowAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_FORESHADOW_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_FORESHADOW_DORMANT_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const threadIds = new Set(threads.map((t) => t.id));
  const placedByThread = new Map<string, ForeshadowPlacedMark[]>();
  const notes: ForeshadowDepthNote[] = [];
  let danglingMarkCount = 0;
  const seenKeys = new Set<string>();
  for (const mark of marks) {
    const index = sectionIndex.get(mark.sectionId);
    if (index === undefined || !threadIds.has(mark.threadId)) {
      danglingMarkCount += 1;
      notes.push({
        code: "dangling-mark",
        severity: "warn",
        message: `A ${mark.role} mark for thread "${mark.threadId}" in section "${mark.sectionId}" points at an unknown thread or section and was not counted.`,
        refId: mark.threadId,
      });
      continue;
    }
    const key = foreshadowMarkKey(mark.threadId, mark.sectionId, mark.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: ForeshadowPlacedMark = {
      ...mark,
      sectionIndex: index,
      segment: FORESHADOW_SEGMENTS[
        foreshadowSegmentOf(index, sections.length)] as ForeshadowSegmentId,
    };
    const list = placedByThread.get(mark.threadId) ?? [];
    list.push(placed);
    placedByThread.set(mark.threadId, list);
  }
  const tracks = threads.map((def) => buildTrack(
    def, placedByThread.get(def.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allMarks = tracks.flatMap((t) => t.marks);
  const sectionProfiles: ForeshadowSectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allMarks.filter((m) => m.sectionIndex === index);
      const idsOf = (roles: ForeshadowMarkRole[]) => [...new Set(
        inSection.filter((m) => roles.includes(m.role))
          .map((m) => m.threadId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: FORESHADOW_SEGMENTS[
          foreshadowSegmentOf(index, sections.length)] as ForeshadowSegmentId,
        markCount: inSection.length,
        threadIds: [...new Set(inSection.map((m) => m.threadId))].sort(),
        plantThreadIds: idsOf(["plant"]),
        resolutionThreadIds: idsOf(["payoff", "subvert"]),
        roleMix: mixOf(inSection.map((m) => m.role), FORESHADOW_MARK_ROLES),
        meanVisibility: inSection.length
          ? round2(inSection.reduce((sum, m) => sum + m.visibility, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: ForeshadowSegmentProfile[] = FORESHADOW_SEGMENTS.map(
    (segment) => {
      const inSegment = allMarks.filter((m) => m.segment === segment);
      return {
        segment,
        markCount: inSegment.length,
        plantCount: inSegment.filter((m) => m.role === "plant").length,
        echoCount: inSegment.filter(
          (m) => m.role === "echo" || m.role === "deepen").length,
        payoffCount: inSegment.filter((m) => m.role === "payoff").length,
        subvertCount: inSegment.filter((m) => m.role === "subvert").length,
      };
    });
  const spans = tracks
    .map((t) => t.spanSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.spanShare)
    .filter((s): s is number => s !== null);
  const medianSpan = spans.length === 0 ? null
    : spans.length % 2 === 1
      ? (spans[Math.floor(spans.length / 2)] as number)
      : round2(((spans[spans.length / 2 - 1] as number) +
          (spans[spans.length / 2] as number)) / 2);
  const cooccurrence: ForeshadowCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as ForeshadowThreadTrack;
      const b = tracks[j] as ForeshadowThreadTrack;
      const aSections = new Set(a.marks.map((m) => m.sectionId));
      const bSections = new Set(b.marks.map((m) => m.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: ForeshadowCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const plantResolution = shared.filter((id) => {
        const aRoles = a.marks.filter((m) => m.sectionId === id)
          .map((m) => m.role);
        const bRoles = b.marks.filter((m) => m.sectionId === id)
          .map((m) => m.role);
        const resolves = (roles: ForeshadowMarkRole[]) =>
          roles.includes("payoff") || roles.includes("subvert");
        return (aRoles.includes("plant") && resolves(bRoles)) ||
          (bRoles.includes("plant") && resolves(aRoles));
      });
      cooccurrence.push({
        threadAId: a.threadId,
        threadBId: b.threadId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        plantResolutionSharedSectionIds: plantResolution,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.threadAId.localeCompare(y.threadAId) ||
    x.threadBId.localeCompare(y.threadBId));
  const isOpen = (t: ForeshadowThreadTrack) =>
    t.state === "planted-open" && !t.archived &&
    t.declaredStatus !== "abandoned";
  const nameCounts = new Map<string, number>();
  for (const def of threads) {
    const key = foreshadowNameKey(def.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} foreshadow threads share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  const closingResolutions = segmentTotals[2] as ForeshadowSegmentProfile;
  const totalResolutions = allMarks.filter(
    (m) => m.role === "payoff" || m.role === "subvert").length;
  if (totalResolutions >= 3 &&
      closingResolutions.payoffCount + closingResolutions.subvertCount ===
        totalResolutions) {
    notes.push({
      code: "resolutions-cluster-closing",
      severity: "info",
      message: `All ${totalResolutions} resolution marks fall in the closing third; the landings arrive together.`,
      refId: null,
    });
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.markCount > 0).length;
  return {
    threadCount: threads.length,
    activeThreadCount: threads.filter((t) => !t.archived).length,
    archivedThreadCount: threads.filter((t) => t.archived).length,
    sectionCount: sections.length,
    markCount: allMarks.length,
    danglingMarkCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allMarks.map((m) => m.role), FORESHADOW_MARK_ROLES),
    kindMix: mixOf(threads.map((t) => t.kind), FORESHADOW_KINDS),
    statusMix: mixOf(threads.map((t) => t.status), FORESHADOW_STATUSES),
    commitmentMix: mixOf(
      threads.map((t) => t.commitment), FORESHADOW_COMMITMENTS),
    payoffKindMix: mixOf(
      threads.map((t) => t.payoffKind), FORESHADOW_PAYOFF_KINDS),
    stateMix: mixOf(
      tracks.map((t) => t.state), FORESHADOW_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape),
      FORESHADOW_SHAPE_DEFS.map((d) => d.id)),
    segmentTotals,
    spanStats: {
      resolvedCount: spans.length,
      spans,
      minSpan: spans[0] ?? null,
      medianSpan,
      maxSpan: spans[spans.length - 1] ?? null,
      meanSpan: spans.length
        ? round2(spans.reduce((a, b) => a + b, 0) / spans.length) : null,
      meanSpanShare: spanShares.length
        ? round4(spanShares.reduce((a, b) => a + b, 0) / spanShares.length)
        : null,
    },
    concentration: foreshadowConcentration(tracks),
    cooccurrence,
    openThreadIds: tracks.filter(isOpen).map((t) => t.threadId),
    dormantThreadIds: tracks.filter((t) => t.isDormant)
      .map((t) => t.threadId),
    openCommittedThreadIds: tracks
      .filter((t) => isOpen(t) && t.commitment === "committed")
      .map((t) => t.threadId),
    plantClusterSectionIds: sectionProfiles
      .filter((p) => p.plantThreadIds.length >= 2)
      .map((p) => p.sectionId),
    resolutionClusterSectionIds: sectionProfiles
      .filter((p) => p.resolutionThreadIds.length >= 2)
      .map((p) => p.sectionId),
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function foreshadowTrackFor(
  analysis: ForeshadowAnalysis,
  threadId: string,
): ForeshadowThreadTrack | null {
  return analysis.tracks.find((t) => t.threadId === threadId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type ForeshadowGroupBy =
  "kind" | "status" | "commitment" | "payoffKind" | "chapter" |
  "sectionKind";

export interface ForeshadowGroupProfile {
  key: string;
  /** Threads in the group (thread-attribute groupings) or distinct
   *  threads marked in the group's sections (chapter/sectionKind). */
  threadCount: number;
  sectionCount: number;
  markCount: number;
  plantCount: number;
  payoffCount: number;
  subvertCount: number;
  openCount: number;
  resolvedCount: number;
  meanSpan: number | null;
}

export function foreshadowGroupProfiles(
  threads: readonly ForeshadowDefinition[],
  marks: readonly ForeshadowMark[],
  sections: readonly ForeshadowSectionRef[],
  by: ForeshadowGroupBy,
): ForeshadowGroupProfile[] {
  const analysis = analyzeForeshadowing(threads, marks, sections);
  const groups = new Map<string, {
    threadIds: Set<string>;
    sectionIds: Set<string>;
    marks: ForeshadowPlacedMark[];
    tracks: ForeshadowThreadTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        threadIds: new Set(), sectionIds: new Set(),
        marks: [], tracks: [],
      };
      groups.set(key, group);
    }
    return group;
  };
  if (by === "chapter" || by === "sectionKind") {
    const sectionById = new Map(sections.map((s) => [s.id, s]));
    for (const section of sections) {
      const key = (by === "chapter" ? section.chapterId : section.kind) ||
        "(none)";
      groupFor(key).sectionIds.add(section.id);
    }
    for (const track of analysis.tracks) {
      const keysTouched = new Set<string>();
      for (const mark of track.marks) {
        const section = sectionById.get(mark.sectionId);
        if (!section) continue;
        const key = (by === "chapter" ? section.chapterId : section.kind) ||
          "(none)";
        const group = groupFor(key);
        group.marks.push(mark);
        group.threadIds.add(track.threadId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (def: ForeshadowDefinition): string =>
      by === "kind" ? def.kind
      : by === "status" ? def.status
      : by === "commitment" ? def.commitment
      : def.payoffKind;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.threadId, t]));
    for (const def of threads) {
      const group = groupFor(keyOf(def));
      group.threadIds.add(def.id);
      const track = trackById.get(def.id);
      if (track) {
        group.tracks.push(track);
        group.marks.push(...track.marks);
        for (const mark of track.marks) group.sectionIds.add(mark.sectionId);
      }
    }
  }
  return [...groups.entries()]
    .map(([key, group]) => {
      const spans = group.tracks
        .map((t) => t.spanSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        threadCount: group.threadIds.size,
        sectionCount: group.sectionIds.size,
        markCount: group.marks.length,
        plantCount: group.marks.filter((m) => m.role === "plant").length,
        payoffCount: group.marks.filter((m) => m.role === "payoff").length,
        subvertCount: group.marks.filter(
          (m) => m.role === "subvert").length,
        openCount: group.tracks.filter(
          (t) => t.state === "planted-open").length,
        resolvedCount: group.tracks.filter(
          (t) => t.state === "paid" || t.state === "subverted" ||
            t.state === "paid-and-subverted").length,
        meanSpan: spans.length
          ? round2(spans.reduce((a, b) => a + b, 0) / spans.length)
          : null,
      };
    })
    .sort((a, b) => b.markCount - a.markCount ||
      a.key.localeCompare(b.key));
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

export interface ForeshadowDepthInput {
  threads: readonly ForeshadowDefinition[];
  marks: readonly ForeshadowMark[];
  sections: readonly ForeshadowSectionRef[];
  options?: AnalyzeForeshadowingOptions;
}

export interface ForeshadowDepthReport {
  headline: {
    threadCount: number;
    activeThreadCount: number;
    sectionCount: number;
    markCount: number;
    taggedSectionCount: number;
    coverage: number;
    openCount: number;
    openCommittedCount: number;
    dormantCount: number;
    resolvedCount: number;
    medianSpan: number | null;
    topThreadId: string | null;
    topShare: number;
    effectiveThreadCount: number;
  };
  analysis: ForeshadowAnalysis;
  byKind: ForeshadowGroupProfile[];
  byCommitment: ForeshadowGroupProfile[];
  byChapter: ForeshadowGroupProfile[];
  notes: ForeshadowDepthNote[];
}

export function buildForeshadowDepthReport(
  input: ForeshadowDepthInput,
): ForeshadowDepthReport {
  const analysis = analyzeForeshadowing(
    input.threads, input.marks, input.sections, input.options ?? {});
  return {
    headline: {
      threadCount: analysis.threadCount,
      activeThreadCount: analysis.activeThreadCount,
      sectionCount: analysis.sectionCount,
      markCount: analysis.markCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      openCount: analysis.openThreadIds.length,
      openCommittedCount: analysis.openCommittedThreadIds.length,
      dormantCount: analysis.dormantThreadIds.length,
      resolvedCount: analysis.spanStats.resolvedCount,
      medianSpan: analysis.spanStats.medianSpan,
      topThreadId: analysis.concentration.topThreadId,
      topShare: analysis.concentration.topShare,
      effectiveThreadCount: analysis.concentration.effectiveThreadCount,
    },
    analysis,
    byKind: foreshadowGroupProfiles(
      input.threads, input.marks, input.sections, "kind"),
    byCommitment: foreshadowGroupProfiles(
      input.threads, input.marks, input.sections, "commitment"),
    byChapter: foreshadowGroupProfiles(
      input.threads, input.marks, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface ForeshadowTrackDelta {
  threadId: string;
  name: string;
  markCountBefore: number;
  markCountAfter: number;
  markCountDelta: number;
  stateBefore: ForeshadowDerivedState;
  stateAfter: ForeshadowDerivedState;
  stateChanged: boolean;
  shapeBefore: ForeshadowShape;
  shapeAfter: ForeshadowShape;
  shapeChanged: boolean;
  spanBefore: number | null;
  spanAfter: number | null;
}

export interface ForeshadowAnalysisComparison {
  /** Threads present in both snapshots, largest absolute mark
   *  change first. */
  deltas: ForeshadowTrackDelta[];
  addedThreadIds: string[];
  removedThreadIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  markCountBefore: number;
  markCountAfter: number;
  openCountBefore: number;
  openCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareForeshadowAnalyses(
  before: ForeshadowAnalysis,
  after: ForeshadowAnalysis,
): ForeshadowAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.threadId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.threadId, t]));
  const deltas: ForeshadowTrackDelta[] = [];
  for (const [threadId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(threadId);
    if (!beforeTrack) continue;
    deltas.push({
      threadId,
      name: afterTrack.name,
      markCountBefore: beforeTrack.markCount,
      markCountAfter: afterTrack.markCount,
      markCountDelta: afterTrack.markCount - beforeTrack.markCount,
      stateBefore: beforeTrack.state,
      stateAfter: afterTrack.state,
      stateChanged: beforeTrack.state !== afterTrack.state,
      shapeBefore: beforeTrack.shape,
      shapeAfter: afterTrack.shape,
      shapeChanged: beforeTrack.shape !== afterTrack.shape,
      spanBefore: beforeTrack.spanSections,
      spanAfter: afterTrack.spanSections,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.markCountDelta) - Math.abs(a.markCountDelta) ||
    a.threadId.localeCompare(b.threadId));
  return {
    deltas,
    addedThreadIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedThreadIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    markCountBefore: before.markCount,
    markCountAfter: after.markCount,
    openCountBefore: before.openThreadIds.length,
    openCountAfter: after.openThreadIds.length,
  };
}
