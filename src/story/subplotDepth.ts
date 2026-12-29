// VersoPad wave21 lane3 — subplot depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like foreshadowDepth.ts / arcDepth.ts /
// conflictDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists subplot-line
// definitions and beats and owns undo; views render these
// derivations. Every export is SubplotDepth-prefixed so it can sit
// in the barrel beside novelDepth.ts without colliding with that
// module's SubplotThread vocabulary.
//
// A subplot line here is a writer-declared SECONDARY STORYLINE: what
// it is (romance, rivalry, mystery, comic relief, …), how it stands
// to the main plot (parallel, intersecting, converging, nested,
// counterpoint, deliberately independent, …), who owns it, what its
// people want, what stands in the way, what is at stake inside the
// line itself, what it says beside the main plot (its thematic
// echo), how the writer means it to land, roughly what share of the
// book it is meant to occupy, and where it sits in a hierarchy of
// lines (a subplot inside a subplot, a line that depends on another
// landing first). Writer-tagged beats then record where the line is
// live in the document, in what role, how hard it presses on
// attention (prominence), and — the axis this module exists for —
// how each beat stands to the MAIN plot: separate, echoing it,
// touching it, colliding with it, or merging into it. Nothing is
// inferred from manuscript text: a secondary storyline is not
// detected, a crossover is a crossover because the writer tagged
// the contact, and prominence is the writer's judgement or absent.
//
// Deliberately distinct from its neighbours:
//   - novelDepth.ts SubplotThread is the planning LIFECYCLE of a
//     subplot (seeded → active → dormant → resolved/abandoned,
//     ordered beats, a target resolve node). This module is the
//     depth layer over the same storylines: function, relation to
//     the main plot, contact-by-contact weaving, thematic echo,
//     intended share, and line hierarchy. linkedNovelThreadIds
//     names the connection without merging the records; neither
//     module reads the other's data, and a line can be "resolved"
//     in the lifecycle while its weaving here reads as never having
//     touched the main plot at all.
//   - arcDepth.ts tracks how one CHARACTER changes. A subplot line
//     is a storyline, usually owned by characters but not identical
//     to any one person's change: the romance can land while both
//     people refuse to grow. linkedArcIds / ownerCharacterIds name
//     the overlap.
//   - conflictDepth.ts is a declared OPPOSITION between sides. A
//     subplot may host several conflicts, or none worth declaring
//     (a friendship line, a comic line). linkedConflictIds records
//     the hosting.
//   - themeDepth.ts records where an IDEA is present. A subplot's
//     thematicEcho is what the line says beside the main plot, in
//     the writer's words; presence of the idea elsewhere is theme
//     depth's business. linkedThemeIds records the overlap.
//   - foreshadowDepth.ts is a PROMISE pointing at a later moment.
//     A subplot is a storyline with its own present tense; it may
//     plant and pay off promises along the way
//     (linkedForeshadowIds) without being one.
//   - grid.ts plotlines are membership rows (which scenes belong to
//     which line). Beats here carry role and main-plot contact, so
//     two lines sharing a section can still be read as merely
//     co-present, echoing, or actually colliding.
//
// Descriptive, never graded, and deliberately no composite "subplot
// score": a comic line that never touches the main plot, a B-story
// that swallows the book, a romance left deliberately open, and a
// mystery line that merges into the climax are all structures. Each
// line gets separate, inspectable derivations — declared shape,
// beat roles, main-plot contact and its movement, launch-to-landing
// span, weaving shape, segment balance, gaps and returns, intended
// share beside measured word share, hierarchy position — and the
// portfolio gets kind/relation/status mixes, span statistics,
// concentration, co-occurrence, crossover sections, and hierarchy
// summary. No shape, mix, or contact level is presented as better
// than another; an independent line that starts colliding is
// described as exactly that, for the writer to settle.
//
// Heuristics, stated plainly: weaving shapes use documented
// thresholds over marked-section coverage and segment spread (see
// classifySubplotDepthShape); segment balance splits sections into
// opening/middle/closing thirds by count; concentration is Shannon
// entropy over beat shares with the effective line count exp(H)
// beside it; word share and word spans are reported only when every
// section carries a word count, so a partial count never silently
// reweights the document, and word share counts a section's words
// for every line marked in it (shared sections are counted for each
// line, so shares can sum past 100% — that overlap is the weaving,
// not an error). Contact and prominence are writer judgements
// recorded per beat, never measured from the text. Section order is
// the order the caller supplies (draft order); a landing tagged
// before its launch is described as inverted, since non-linear
// telling may intend exactly that.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store subplot-depth data for locked private documents.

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

export interface SubplotDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Line/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface SubplotDepthVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What kind of secondary storyline this is. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate declaration,
 *  not a missing one. No kind ranks above another — a comic line
 *  and a moral-test line are different instruments. */
export const SUBPLOT_DEPTH_KINDS = [
  "romance", "family", "friendship", "rivalry", "mystery", "quest",
  "survival", "comic", "thematic", "world", "revelation",
  "moral-test", "unspecified",
] as const;
export type SubplotDepthKind = (typeof SUBPLOT_DEPTH_KINDS)[number];

export const SUBPLOT_DEPTH_KIND_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthKind>[] = [
  { id: "romance", name: "Romance",
    description: "A love story running beside the main plot, whether or not it ever changes it." },
  { id: "family", name: "Family",
    description: "Parents, siblings, children, the household — the line where home is the arena." },
  { id: "friendship", name: "Friendship",
    description: "A bond being built, tested, or lost alongside the main action." },
  { id: "rivalry", name: "Rivalry",
    description: "A competitor, nemesis, or mirror opponent with their own storyline, not just their entrances." },
  { id: "mystery", name: "Mystery",
    description: "A secondary question — a disappearance, a secret, an unexplained thing — investigated beside the main plot." },
  { id: "quest", name: "Quest",
    description: "A smaller journey with its own goal: the errand, the search, the delivery that keeps going wrong." },
  { id: "survival", name: "Survival",
    description: "Someone enduring something — illness, exile, a siege, a winter — while the main plot moves elsewhere." },
  { id: "comic", name: "Comic",
    description: "A line whose job is relief, absurdity, or a lower-stakes mirror of the main plot's concerns." },
  { id: "thematic", name: "Thematic",
    description: "A line that exists chiefly to say something beside the main plot — a parallel life, a cautionary twin." },
  { id: "world", name: "World",
    description: "A line that widens the setting: another place, faction, generation, or corner of the world living its own story." },
  { id: "revelation", name: "Revelation",
    description: "A line built around something coming to light — a past, an identity, a buried fact surfacing slowly." },
  { id: "moral-test", name: "Moral test",
    description: "A line that puts a character's values under a pressure the main plot does not apply." },
  { id: "unspecified", name: "Unspecified",
    description: "A line is declared, kind not recorded. The line still counts." },
];

export function subplotDepthKindById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthKind> | null {
  return SUBPLOT_DEPTH_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** How the line stands to the main plot, as declared. This is the
 *  writer's intent, kept beside — never overwritten by — the contact
 *  actually tagged beat by beat; a line declared "independent" whose
 *  beats keep colliding is reported as exactly that mismatch. */
export const SUBPLOT_DEPTH_RELATIONS = [
  "parallel", "intersecting", "converging", "diverging", "nested",
  "framing", "counterpoint", "independent", "unspecified",
] as const;
export type SubplotDepthRelation =
  (typeof SUBPLOT_DEPTH_RELATIONS)[number];

export const SUBPLOT_DEPTH_RELATION_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthRelation>[] = [
  { id: "parallel", name: "Parallel",
    description: "Runs alongside the main plot in the same world and time, rhyming with it more than touching it." },
  { id: "intersecting", name: "Intersecting",
    description: "Crosses the main plot at chosen points — a shared character, a handed-over object, a collision scene — then separates again." },
  { id: "converging", name: "Converging",
    description: "Starts apart and moves toward the main plot, meant to meet it, often at or near the climax." },
  { id: "diverging", name: "Diverging",
    description: "Starts inside or beside the main plot and moves away from it, toward its own separate ending." },
  { id: "nested", name: "Nested",
    description: "Lives inside another line (see parentLineId) — a subplot of a subplot, a story told within the B-story." },
  { id: "framing", name: "Framing",
    description: "Wraps the main plot: the telling, the trial, the older self looking back — present at the edges, holding the middle." },
  { id: "counterpoint", name: "Counterpoint",
    description: "Deliberately set against the main plot in tone, outcome, or argument; the contrast is the point." },
  { id: "independent", name: "Independent",
    description: "Meant to stand apart from the main plot entirely; its connection is thematic or none." },
  { id: "unspecified", name: "Unspecified",
    description: "Relation to the main plot not recorded." },
];

export function subplotDepthRelationById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthRelation> | null {
  return SUBPLOT_DEPTH_RELATION_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the line. Kept beside the
 *  state derived from beats; "merged" is its own state because a
 *  line can end by becoming part of the main plot rather than by
 *  resolving on its own terms. */
export const SUBPLOT_DEPTH_STATUSES = [
  "planned", "active", "paused", "resolved", "merged", "abandoned",
  "unspecified",
] as const;
export type SubplotDepthStatus = (typeof SUBPLOT_DEPTH_STATUSES)[number];

export const SUBPLOT_DEPTH_STATUS_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) launching it in the draft." },
  { id: "active", name: "Active",
    description: "Live in the draft, in the writer's own accounting." },
  { id: "paused", name: "Paused",
    description: "Deliberately set down for now; its silence is a decision, not dormancy." },
  { id: "resolved", name: "Resolved",
    description: "The writer considers the line landed on its own terms." },
  { id: "merged", name: "Merged",
    description: "The writer considers the line ended by joining the main plot." },
  { id: "abandoned", name: "Abandoned",
    description: "Deliberately dropped. The record stays readable; abandoning is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function subplotDepthStatusById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthStatus> | null {
  return SUBPLOT_DEPTH_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** How much weight the writer means the line to carry. Recorded so
 *  a dormant texture line and a dormant core line are not described
 *  in the same breath. */
export const SUBPLOT_DEPTH_IMPORTANCES = [
  "core", "supporting", "texture", "unspecified",
] as const;
export type SubplotDepthImportance =
  (typeof SUBPLOT_DEPTH_IMPORTANCES)[number];

export const SUBPLOT_DEPTH_IMPORTANCE_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthImportance>[] = [
  { id: "core", name: "Core",
    description: "Load-bearing: the book would be a different book without this line." },
  { id: "supporting", name: "Supporting",
    description: "Carries real weight — a character, a theme, a stretch of the middle — without being structural." },
  { id: "texture", name: "Texture",
    description: "Colour and life at the edges; it may appear, glow, and go without owing an ending." },
  { id: "unspecified", name: "Unspecified",
    description: "Weight not recorded." },
];

export function subplotDepthImportanceById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthImportance> | null {
  return SUBPLOT_DEPTH_IMPORTANCE_DEFS.find((d) => d.id === id) ?? null;
}

/** How the line is meant to land, as declared. "Left open" and
 *  "eclipsed" are landings too — a line the main plot outgrows has
 *  still been ended by a decision. */
export const SUBPLOT_DEPTH_LANDING_KINDS = [
  "resolved", "merged", "left-open", "eclipsed", "tragic", "comic",
  "thematic", "unspecified",
] as const;
export type SubplotDepthLandingKind =
  (typeof SUBPLOT_DEPTH_LANDING_KINDS)[number];

export const SUBPLOT_DEPTH_LANDING_KIND_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthLandingKind>[] = [
  { id: "resolved", name: "Resolved",
    description: "The line's own question is answered inside the line." },
  { id: "merged", name: "Merged",
    description: "The line joins the main plot and ends as part of it — the B-story becomes the climax's fuel." },
  { id: "left-open", name: "Left open",
    description: "Deliberately unresolved at the end: life continuing past the last page, or a sequel's seed." },
  { id: "eclipsed", name: "Eclipsed",
    description: "The main plot outgrows or overtakes the line; it fades because the book's centre moved." },
  { id: "tragic", name: "Tragic",
    description: "The line lands in loss, whatever the main plot's ending does." },
  { id: "comic", name: "Comic",
    description: "The line lands in release, reunion, or a joke finally paid off." },
  { id: "thematic", name: "Thematic",
    description: "The line lands by completing an idea rather than an event — the parallel life makes its point." },
  { id: "unspecified", name: "Unspecified",
    description: "Intended landing not recorded." },
];

export function subplotDepthLandingKindById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthLandingKind> | null {
  return SUBPLOT_DEPTH_LANDING_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** What a single beat does for the line in its section. A section
 *  may carry several beats for one line in different roles (a launch
 *  that immediately crosses the main plot); the beat key is
 *  line + section + role. */
export const SUBPLOT_DEPTH_BEAT_ROLES = [
  "launch", "develop", "complicate", "cross-main", "turn", "crisis",
  "resolve", "merge", "aftermath", "unspecified",
] as const;
export type SubplotDepthBeatRole =
  (typeof SUBPLOT_DEPTH_BEAT_ROLES)[number];

export const SUBPLOT_DEPTH_BEAT_ROLE_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthBeatRole>[] = [
  { id: "launch", name: "Launch",
    description: "The line starts here — its people, question, or situation first stand on their own." },
  { id: "develop", name: "Develop",
    description: "The line moves on its own terms: a step toward or away from what its people want." },
  { id: "complicate", name: "Complicate",
    description: "The line's obstacle grows, its cost rises, or its question changes shape." },
  { id: "cross-main", name: "Cross main",
    description: "The line crosses the main plot here — a meeting, a handover, a consequence passing between them." },
  { id: "turn", name: "Turn",
    description: "The line changes direction: a revelation, a decision, a reversal inside the line." },
  { id: "crisis", name: "Crisis",
    description: "The line's hardest moment — the point where its landing is most in doubt." },
  { id: "resolve", name: "Resolve",
    description: "The line lands on its own terms here." },
  { id: "merge", name: "Merge",
    description: "The line joins the main plot here and stops being separate." },
  { id: "aftermath", name: "Aftermath",
    description: "The story looks at the line after its landing — consequences, echoes, a last quiet scene." },
  { id: "unspecified", name: "Unspecified",
    description: "The line is touched here, role not recorded. The beat still counts." },
];

export function subplotDepthBeatRoleById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthBeatRole> | null {
  return SUBPLOT_DEPTH_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** How this beat stands to the MAIN plot, writer-judged. This is
 *  the weaving axis: "echoing" is contact of meaning without contact
 *  of event, "touching" passes something small between the lines,
 *  "colliding" changes both, "merging" ends the separation. Ranks
 *  (separate 0 … merging 4) exist only so movement can be described
 *  as rising or falling contact; no level ranks above another. */
export const SUBPLOT_DEPTH_CONTACTS = [
  "separate", "echoing", "touching", "colliding", "merging",
  "unspecified",
] as const;
export type SubplotDepthContact = (typeof SUBPLOT_DEPTH_CONTACTS)[number];

export const SUBPLOT_DEPTH_CONTACT_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthContact>[] = [
  { id: "separate", name: "Separate",
    description: "No contact with the main plot in this beat; the line stands entirely on its own." },
  { id: "echoing", name: "Echoing",
    description: "No shared event, but the beat rhymes with the main plot — same choice, same image, opposite outcome." },
  { id: "touching", name: "Touching",
    description: "Something small passes between the lines: a message, a sighting, a minor consequence." },
  { id: "colliding", name: "Colliding",
    description: "The lines meet with force and both are changed — a confrontation, a rescue, a betrayal across the seam." },
  { id: "merging", name: "Merging",
    description: "The separation ends here; from this beat the line is part of the main plot." },
  { id: "unspecified", name: "Unspecified",
    description: "Contact not recorded for this beat." },
];

export function subplotDepthContactById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthContact> | null {
  return SUBPLOT_DEPTH_CONTACT_DEFS.find((d) => d.id === id) ?? null;
}

/** Contact rank for movement descriptions; null when unspecified. */
export const SUBPLOT_DEPTH_CONTACT_RANKS:
  Readonly<Record<SubplotDepthContact, number | null>> = {
  separate: 0, echoing: 1, touching: 2, colliding: 3, merging: 4,
  unspecified: null,
};

/** How hard the line presses on attention in this beat,
 *  writer-judged. A background beat can still be a collision, and a
 *  foreground beat can be entirely separate — prominence and
 *  contact are different axes. */
export type SubplotDepthProminence = 1 | 2 | 3;
export const SUBPLOT_DEPTH_PROMINENCES:
  readonly SubplotDepthProminence[] = [1, 2, 3];

export const SUBPLOT_DEPTH_PROMINENCE_DEFS: readonly {
  value: SubplotDepthProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Background",
    description: "The line is present at the edges — a mention, a glimpse, a scene mostly about something else." },
  { value: 2, name: "Supporting",
    description: "The line shares the section; a reader registers it moving." },
  { value: 3, name: "Foreground",
    description: "The section belongs to this line, whatever the main plot is doing elsewhere." },
];

/** Round and clamp onto 1–3; null for non-numbers. */
export function clampSubplotDepthProminence(
  raw: unknown,
): SubplotDepthProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(3, Math.max(1, Math.round(raw))) as
    SubplotDepthProminence;
}

/** Clamp an intended share of the book onto 0–100 percent, kept to
 *  two decimals; null for non-numbers (no share declared). */
export function clampSubplotDepthSharePercent(
  raw: unknown,
): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return round2(Math.min(100, Math.max(0, raw)));
}

/* ------------------------------------------------------------------ */
/* Line definitions (writer-declared secondary storylines)             */
/* ------------------------------------------------------------------ */

export const MAX_SUBPLOT_DEPTH_LINES = 200;
export const MAX_SUBPLOT_DEPTH_LINKS = 50;
/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_SUBPLOT_DEPTH_RETURN_ABSENT_SECTIONS = 2;
/** Sections a launched, open line may sit untouched at the
 *  document's end before it is described as dormant. Paused lines
 *  are exempt — their silence is declared. A description
 *  threshold, not a deadline. */
export const DEFAULT_SUBPLOT_DEPTH_DORMANT_SECTIONS = 3;

export interface SubplotDepthLine {
  id: string;
  /** Writer's name for the line ("Mara and the ferryman", "The
   *  brother's debt"). */
  name: string;
  kind: SubplotDepthKind;
  /** Declared relation to the main plot; see
   *  SUBPLOT_DEPTH_RELATIONS. */
  relation: SubplotDepthRelation;
  /** Writer's declared filing state; see SUBPLOT_DEPTH_STATUSES. */
  status: SubplotDepthStatus;
  importance: SubplotDepthImportance;
  landingKind: SubplotDepthLandingKind;
  /** The line in one breath, in the writer's words. */
  premise: string;
  /** What the line's people want, inside the line. */
  goal: string;
  /** What stands in the way, inside the line. */
  obstacle: string;
  /** What is at stake if the line goes badly — its own stakes, not
   *  the main plot's. */
  stakes: string;
  /** What the line says beside the main plot: the rhyme, the
   *  contrast, the argument it makes by existing. */
  thematicEcho: string;
  /** How the line touches (or deliberately never touches) the main
   *  plot, in the writer's words. */
  mainPlotLink: string;
  /** How the writer means the line to land, in words. Empty is
   *  allowed — a texture line may owe no landing — and is reported
   *  in the declared-fields checklist. */
  intendedLanding: string;
  /** Free notes: why this line, what must stay separate, what the
   *  reader should feel when it returns. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Roughly what share of the book the writer means this line to
   *  occupy, 0–100 percent; null = not declared. Compared
   *  descriptively against measured word share, never graded. */
  intendedSharePercent: number | null;
  /** The line this one is nested inside, when it is a subplot of a
   *  subplot; null = top-level. Cycles and dangling parents are
   *  described, not repaired. */
  parentLineId: string | null;
  /** Lines that must land (or launch) before this one can — the
   *  writer's declared dependencies, by line id. */
  dependsOnLineIds: string[];
  /** Opaque links to the characters who own the line. */
  ownerCharacterIds: string[];
  /** Opaque links to themeDepth themes the line carries. */
  linkedThemeIds: string[];
  /** Opaque links to arcDepth arcs living inside the line. */
  linkedArcIds: string[];
  /** Opaque links to conflictDepth conflicts the line hosts. */
  linkedConflictIds: string[];
  /** Opaque links to foreshadowDepth promises planted or paid
   *  inside the line. */
  linkedForeshadowIds: string[];
  /** Opaque links to novelDepth SubplotThread records for the same
   *  storyline, when the writer keeps both layers. */
  linkedNovelThreadIds: string[];
  /** Retired lines stay readable and keep their beats; archiving is
   *  a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not a
 *  grade — a texture line may legitimately declare almost nothing
 *  beyond its name. */
export const SUBPLOT_DEPTH_DECLARED_FIELDS = [
  "kind", "relation", "status", "importance", "landingKind",
  "premise", "goal", "obstacle", "stakes", "thematicEcho",
  "mainPlotLink", "intendedLanding", "intendedShare", "hierarchy",
  "links",
] as const;
export type SubplotDepthDeclaredField =
  (typeof SUBPLOT_DEPTH_DECLARED_FIELDS)[number];

export const subplotDepthNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const pickVocab = <T extends string>(
  raw: unknown, vocab: readonly T[], fallback: T,
): T => (typeof raw === "string" && (vocab as readonly string[]).includes(raw)
  ? (raw as T) : fallback);

export function sanitizeSubplotDepthLine(
  raw: unknown,
): SubplotDepthLine | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, SUBPLOT_DEPTH_KINDS, "unspecified"),
    relation: pickVocab(
      raw.relation, SUBPLOT_DEPTH_RELATIONS, "unspecified"),
    status: pickVocab(raw.status, SUBPLOT_DEPTH_STATUSES, "unspecified"),
    importance: pickVocab(
      raw.importance, SUBPLOT_DEPTH_IMPORTANCES, "unspecified"),
    landingKind: pickVocab(
      raw.landingKind, SUBPLOT_DEPTH_LANDING_KINDS, "unspecified"),
    premise: cleanText(raw.premise, 1000),
    goal: cleanText(raw.goal, 1000),
    obstacle: cleanText(raw.obstacle, 1000),
    stakes: cleanText(raw.stakes, 1000),
    thematicEcho: cleanText(raw.thematicEcho, 1000),
    mainPlotLink: cleanText(raw.mainPlotLink, 1000),
    intendedLanding: cleanText(raw.intendedLanding, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    intendedSharePercent: clampSubplotDepthSharePercent(
      raw.intendedSharePercent),
    parentLineId: cleanId(raw.parentLineId) || null,
    dependsOnLineIds: cleanIdList(
      raw.dependsOnLineIds, MAX_SUBPLOT_DEPTH_LINKS),
    ownerCharacterIds: cleanIdList(
      raw.ownerCharacterIds, MAX_SUBPLOT_DEPTH_LINKS),
    linkedThemeIds: cleanIdList(
      raw.linkedThemeIds, MAX_SUBPLOT_DEPTH_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_SUBPLOT_DEPTH_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_SUBPLOT_DEPTH_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_SUBPLOT_DEPTH_LINKS),
    linkedNovelThreadIds: cleanIdList(
      raw.linkedNovelThreadIds, MAX_SUBPLOT_DEPTH_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_SUBPLOT_DEPTH_LINES. */
export function sanitizeSubplotDepthLines(
  raw: unknown,
): SubplotDepthLine[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, SubplotDepthLine>();
  for (const item of raw) {
    const line = sanitizeSubplotDepthLine(item);
    if (!line) continue;
    byId.delete(line.id);
    byId.set(line.id, line);
  }
  return [...byId.values()].slice(0, MAX_SUBPLOT_DEPTH_LINES);
}

export interface SubplotDepthUpsertResult {
  ok: boolean;
  lines: SubplotDepthLine[];
}

/** Pure upsert: replaces any line with the same id (moving it to
 *  the end), appends otherwise. Invalid input is a no-op with
 *  ok=false; the input list is never mutated. */
export function upsertSubplotDepthLine(
  lines: readonly SubplotDepthLine[],
  raw: unknown,
): SubplotDepthUpsertResult {
  const line = sanitizeSubplotDepthLine(raw);
  if (!line) return { ok: false, lines: [...lines] };
  const rest = lines.filter((l) => l.id !== line.id);
  return { ok: true, lines: [...rest, line].slice(-MAX_SUBPLOT_DEPTH_LINES) };
}

export function removeSubplotDepthLine(
  lines: readonly SubplotDepthLine[],
  id: string,
): SubplotDepthLine[] {
  return lines.filter((l) => l.id !== id);
}

export function subplotDepthLineById(
  lines: readonly SubplotDepthLine[],
  id: string,
): SubplotDepthLine | null {
  return lines.find((l) => l.id === id) ?? null;
}

/** Which declared fields carry content. `hierarchy` counts a parent
 *  or any dependency; `links` counts owners or any linked record. */
export function subplotDepthDeclaredFields(
  line: SubplotDepthLine,
): {
  declared: SubplotDepthDeclaredField[];
  missing: SubplotDepthDeclaredField[];
} {
  const present: Record<SubplotDepthDeclaredField, boolean> = {
    kind: line.kind !== "unspecified",
    relation: line.relation !== "unspecified",
    status: line.status !== "unspecified",
    importance: line.importance !== "unspecified",
    landingKind: line.landingKind !== "unspecified",
    premise: line.premise.length > 0,
    goal: line.goal.length > 0,
    obstacle: line.obstacle.length > 0,
    stakes: line.stakes.length > 0,
    thematicEcho: line.thematicEcho.length > 0,
    mainPlotLink: line.mainPlotLink.length > 0,
    intendedLanding: line.intendedLanding.length > 0,
    intendedShare: line.intendedSharePercent !== null,
    hierarchy: line.parentLineId !== null ||
      line.dependsOnLineIds.length > 0,
    links: line.ownerCharacterIds.length + line.linkedThemeIds.length +
      line.linkedArcIds.length + line.linkedConflictIds.length +
      line.linkedForeshadowIds.length +
      line.linkedNovelThreadIds.length > 0,
  };
  const declared: SubplotDepthDeclaredField[] = [];
  const missing: SubplotDepthDeclaredField[] = [];
  for (const field of SUBPLOT_DEPTH_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, premise, goal,
 *  thematic echo, and main-plot link. Empty query returns every
 *  line. */
export function searchSubplotDepthLines(
  lines: readonly SubplotDepthLine[],
  query: string,
): SubplotDepthLine[] {
  const needle = subplotDepthNameKey(query);
  if (!needle) return [...lines];
  return lines.filter((l) =>
    [l.name, l.premise, l.goal, l.thematicEcho, l.mainPlotLink]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface SubplotDepthSectionRef {
  id: string;
  title: string;
  /** Opaque chapter/group id for group profiles; "" when none. */
  chapterId: string;
  /** Open vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not. Word shares and spans
   *  are only derived when every section carries one. */
  wordCount: number | null;
}

export function sanitizeSubplotDepthSection(
  raw: unknown,
): SubplotDepthSectionRef | null {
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

export interface SanitizedSubplotDepthSections {
  sections: SubplotDepthSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeSubplotDepthSections(
  raw: unknown,
): SanitizedSubplotDepthSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: SubplotDepthSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeSubplotDepthSection(item);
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
export function subplotDepthSectionsFromSections(
  raw: readonly unknown[],
): SubplotDepthSectionRef[] {
  return sanitizeSubplotDepthSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged touches of a line in a section)                */
/* ------------------------------------------------------------------ */

export interface SubplotDepthBeat {
  lineId: string;
  sectionId: string;
  role: SubplotDepthBeatRole;
  /** How this beat stands to the main plot; see
   *  SUBPLOT_DEPTH_CONTACTS. */
  contact: SubplotDepthContact;
  prominence: SubplotDepthProminence;
  /** Opaque character ids the writer tagged as present in this
   *  beat. Presence is declared, never scanned from text. */
  characterIds: string[];
  /** Writer's note on what this beat does for the line. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeSubplotDepthBeat(
  raw: unknown,
): SubplotDepthBeat | null {
  if (!isRecord(raw)) return null;
  const lineId = cleanId(raw.lineId);
  const sectionId = cleanId(raw.sectionId);
  if (!lineId || !sectionId) return null;
  return {
    lineId,
    sectionId,
    role: pickVocab(raw.role, SUBPLOT_DEPTH_BEAT_ROLES, "unspecified"),
    contact: pickVocab(raw.contact, SUBPLOT_DEPTH_CONTACTS, "unspecified"),
    prominence: clampSubplotDepthProminence(raw.prominence) ?? 2,
    characterIds: cleanIdList(raw.characterIds, MAX_SUBPLOT_DEPTH_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const subplotDepthBeatKey = (
  lineId: string, sectionId: string, role: SubplotDepthBeatRole,
): string => `${lineId} ${sectionId} ${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeSubplotDepthBeats(
  raw: unknown,
): SubplotDepthBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, SubplotDepthBeat>();
  for (const item of raw) {
    const beat = sanitizeSubplotDepthBeat(item);
    if (!beat) continue;
    const key = subplotDepthBeatKey(beat.lineId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface SubplotDepthBeatUpsertResult {
  ok: boolean;
  beats: SubplotDepthBeat[];
}

export function upsertSubplotDepthBeat(
  beats: readonly SubplotDepthBeat[],
  raw: unknown,
): SubplotDepthBeatUpsertResult {
  const beat = sanitizeSubplotDepthBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = subplotDepthBeatKey(beat.lineId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => subplotDepthBeatKey(b.lineId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeSubplotDepthBeat(
  beats: readonly SubplotDepthBeat[],
  lineId: string,
  sectionId: string,
  role: SubplotDepthBeatRole,
): SubplotDepthBeat[] {
  const key = subplotDepthBeatKey(lineId, sectionId, role);
  return beats.filter(
    (b) => subplotDepthBeatKey(b.lineId, b.sectionId, b.role) !== key);
}

export function subplotDepthBeatFor(
  beats: readonly SubplotDepthBeat[],
  lineId: string,
  sectionId: string,
  role: SubplotDepthBeatRole,
): SubplotDepthBeat | null {
  return beats.find((b) => b.lineId === lineId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function subplotDepthBeatsForLine(
  beats: readonly SubplotDepthBeat[],
  lineId: string,
): SubplotDepthBeat[] {
  return beats.filter((b) => b.lineId === lineId);
}

export function subplotDepthBeatsForSection(
  beats: readonly SubplotDepthBeat[],
  sectionId: string,
): SubplotDepthBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedSubplotDepthBeats {
  beats: SubplotDepthBeat[];
  /** Beats dropped because their line or section is unknown. */
  dropped: SubplotDepthBeat[];
}

/** Drop beats pointing at unknown lines/sections, reporting what
 *  was dropped rather than silently losing it. */
export function pruneSubplotDepthBeats(
  beats: readonly SubplotDepthBeat[],
  lines: readonly SubplotDepthLine[],
  sections: readonly SubplotDepthSectionRef[],
): PrunedSubplotDepthBeats {
  const lineIds = new Set(lines.map((l) => l.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: SubplotDepthBeat[] = [];
  const dropped: SubplotDepthBeat[] = [];
  for (const beat of beats) {
    if (lineIds.has(beat.lineId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state and weaving shape                                     */
/* ------------------------------------------------------------------ */

/** State derived from beats alone. The writer's declared status is
 *  reported beside it, never merged into it. */
export type SubplotDepthDerivedState =
  | "unplaced"
  | "touched-unlaunched"
  | "launched-open"
  | "resolved"
  | "merged"
  | "resolved-and-merged"
  | "landing-without-launch";

export const SUBPLOT_DEPTH_DERIVED_STATES:
  readonly SubplotDepthDerivedState[] = [
  "unplaced", "touched-unlaunched", "launched-open", "resolved",
  "merged", "resolved-and-merged", "landing-without-launch",
];

export const SUBPLOT_DEPTH_DERIVED_STATE_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched-unlaunched", name: "Touched, unlaunched",
    description: "Developed, complicated, or crossed from, but no launch beat records where the line began." },
  { id: "launched-open", name: "Launched, open",
    description: "Launched and not yet resolved or merged in the beats." },
  { id: "resolved", name: "Resolved",
    description: "Launched and landed on its own terms in the beats." },
  { id: "merged", name: "Merged",
    description: "Launched and ended by joining the main plot in the beats." },
  { id: "resolved-and-merged", name: "Resolved and merged",
    description: "Both a resolve and a merge are marked — the line lands, and also joins the main plot, perhaps in that order." },
  { id: "landing-without-launch", name: "Landing without launch",
    description: "A resolve or merge is marked with no launch in the record. The launch may exist unmarked, or the line may begin already ending." },
];

export function subplotDepthDerivedStateById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthDerivedState> | null {
  return SUBPLOT_DEPTH_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveSubplotDepthState(roles: {
  hasLaunch: boolean;
  hasResolve: boolean;
  hasMerge: boolean;
  beatCount: number;
}): SubplotDepthDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (!roles.hasLaunch && (roles.hasResolve || roles.hasMerge)) {
    return "landing-without-launch";
  }
  if (roles.hasResolve && roles.hasMerge) return "resolved-and-merged";
  if (roles.hasResolve) return "resolved";
  if (roles.hasMerge) return "merged";
  if (roles.hasLaunch) return "launched-open";
  return "touched-unlaunched";
}

/** Weaving shape: how the line's marked sections are spread through
 *  the document. Thresholds, stated plainly, over DISTINCT marked
 *  sections: none is unplaced, one is single-touch; coverage (marked
 *  / all sections) at or above 0.6 is continuous; otherwise a line
 *  present in all three thirds with coverage at or above 0.3 is
 *  woven; otherwise a line whose first mark sits in the first 15%
 *  of positions and last mark in the last 15% is bookended;
 *  otherwise at least two-thirds of marked sections in the opening
 *  third is front-loaded, the same in the closing third is
 *  back-loaded, and anything else is episodic. The order matters:
 *  a dense line is continuous before it is woven, and a sparse
 *  frame is bookended before it is episodic. */
export type SubplotDepthShape =
  | "unplaced" | "single-touch" | "continuous" | "woven"
  | "bookended" | "front-loaded" | "back-loaded" | "episodic";

export const SUBPLOT_DEPTH_SHAPES: readonly SubplotDepthShape[] = [
  "unplaced", "single-touch", "continuous", "woven", "bookended",
  "front-loaded", "back-loaded", "episodic",
];

export const SUBPLOT_DEPTH_SHAPE_DEFS:
  readonly SubplotDepthVocabDef<SubplotDepthShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No marked sections; the line exists only as a declaration." },
  { id: "single-touch", name: "Single touch",
    description: "Marked in exactly one section — a cameo line, a seed, or a whole story told in one scene." },
  { id: "continuous", name: "Continuous",
    description: "Marked in at least 60% of sections; the line is a near-constant presence beside the main plot." },
  { id: "woven", name: "Woven",
    description: "Present in all three thirds with at least 30% coverage; the line threads through the whole document." },
  { id: "bookended", name: "Bookended",
    description: "Sparse, but present near the opening and near the close; the line frames the document." },
  { id: "front-loaded", name: "Front-loaded",
    description: "At least two-thirds of its marked sections fall in the opening third; the line does its work early." },
  { id: "back-loaded", name: "Back-loaded",
    description: "At least two-thirds of its marked sections fall in the closing third; the line arrives late and concentrates." },
  { id: "episodic", name: "Episodic",
    description: "Marked in bursts that fit none of the other spreads — visits rather than a thread." },
];

export function subplotDepthShapeById(
  id: string,
): SubplotDepthVocabDef<SubplotDepthShape> | null {
  return SUBPLOT_DEPTH_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type SubplotDepthSegmentId = "opening" | "middle" | "closing";
export const SUBPLOT_DEPTH_SEGMENTS:
  readonly SubplotDepthSegmentId[] = ["opening", "middle", "closing"];

/** Which third (by section count) an index falls in. */
export const subplotDepthSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface SubplotDepthShapeInput {
  sectionCount: number;
  /** Section indices carrying at least one beat, any order,
   *  duplicates allowed. */
  markedIndices: readonly number[];
}

export function classifySubplotDepthShape(
  input: SubplotDepthShapeInput,
): SubplotDepthShape {
  const distinct = [...new Set(input.markedIndices)]
    .filter((i) => i >= 0 && i < input.sectionCount)
    .sort((a, b) => a - b);
  if (distinct.length === 0) return "unplaced";
  if (distinct.length === 1) return "single-touch";
  const coverage = distinct.length / input.sectionCount;
  if (coverage >= 0.6) return "continuous";
  const perSegment = [0, 0, 0];
  for (const index of distinct) {
    perSegment[subplotDepthSegmentOf(index, input.sectionCount)] += 1;
  }
  if (coverage >= 0.3 && perSegment.every((n) => n > 0)) return "woven";
  const first = distinct[0] as number;
  const last = distinct[distinct.length - 1] as number;
  if (positionOf(first, input.sectionCount) <= 0.15 &&
      positionOf(last, input.sectionCount) >= 0.85) {
    return "bookended";
  }
  if ((perSegment[0] as number) / distinct.length >= 2 / 3) {
    return "front-loaded";
  }
  if ((perSegment[2] as number) / distinct.length >= 2 / 3) {
    return "back-loaded";
  }
  return "episodic";
}

export interface SubplotDepthMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): SubplotDepthMixEntry<T>[] => {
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

/** Canonical beat order: section order, then role order (launch
 *  before develop before … before aftermath), then line id. */
const ROLE_RANK = new Map<SubplotDepthBeatRole, number>(
  SUBPLOT_DEPTH_BEAT_ROLES.map((role, i) => [role, i]));

export interface SubplotDepthPlacedBeat extends SubplotDepthBeat {
  sectionIndex: number;
  segment: SubplotDepthSegmentId;
}

export interface SubplotDepthReturn {
  /** Index of the marked section the line returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface SubplotDepthRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface SubplotDepthSegmentProfile {
  segment: SubplotDepthSegmentId;
  beatCount: number;
  launchCount: number;
  crossMainCount: number;
  /** Resolve + merge beats in the segment. */
  landingCount: number;
  /** Beats touching, colliding with, or merging into the main
   *  plot in the segment. */
  contactCount: number;
}

export type SubplotDepthDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

const directionOf = (values: readonly number[]): SubplotDepthDirection => {
  if (values.length === 0) return "none";
  if (values.length === 1) return "single";
  let sawRise = false;
  let sawFall = false;
  for (let i = 1; i < values.length; i += 1) {
    if ((values[i] as number) > (values[i - 1] as number)) sawRise = true;
    if ((values[i] as number) < (values[i - 1] as number)) sawFall = true;
  }
  return sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
};

/* ------------------------------------------------------------------ */
/* Hierarchy (parent lines and dependencies)                           */
/* ------------------------------------------------------------------ */

export interface SubplotDepthHierarchy {
  lineId: string;
  parentLineId: string | null;
  /** Parent id naming no known line, when there is one. */
  danglingParentId: string | null;
  /** Direct children, in declaration order. */
  childLineIds: string[];
  /** Known ancestors, root first, parent last. Empty for a root;
   *  truncated at a cycle or a dangling parent. */
  ancestorLineIds: string[];
  descendantCount: number;
  /** 0 for a top-level line. Null when the ancestor chain cycles
   *  or dangles, so no honest depth exists. */
  depth: number | null;
  /** True when following parent links from this line loops. */
  inCycle: boolean;
  /** Declared dependencies naming known other lines. */
  dependencyLineIds: string[];
  /** Declared dependencies naming no known line. */
  danglingDependencyIds: string[];
  /** True when the line declares a dependency on itself. */
  selfDependency: boolean;
  /** Known lines declaring a dependency on this one. */
  dependentLineIds: string[];
}

/** Parent/dependency graph derivations for every line. Pure graph
 *  arithmetic over declarations; cycles and dangling references are
 *  reported in place, never repaired or followed forever. */
export function subplotDepthHierarchy(
  lines: readonly SubplotDepthLine[],
): SubplotDepthHierarchy[] {
  const byId = new Map(lines.map((l) => [l.id, l]));
  const children = new Map<string, string[]>();
  const dependents = new Map<string, string[]>();
  for (const line of lines) {
    if (line.parentLineId !== null && byId.has(line.parentLineId)) {
      const list = children.get(line.parentLineId) ?? [];
      list.push(line.id);
      children.set(line.parentLineId, list);
    }
    for (const dep of line.dependsOnLineIds) {
      if (dep !== line.id && byId.has(dep)) {
        const list = dependents.get(dep) ?? [];
        list.push(line.id);
        dependents.set(dep, list);
      }
    }
  }
  const descendantCountOf = (id: string): number => {
    const seen = new Set<string>();
    const stack = [...(children.get(id) ?? [])];
    while (stack.length > 0) {
      const current = stack.pop() as string;
      if (seen.has(current)) continue;
      seen.add(current);
      stack.push(...(children.get(current) ?? []));
    }
    seen.delete(id);
    return seen.size;
  };
  return lines.map((line) => {
    const ancestors: string[] = [];
    const seen = new Set<string>([line.id]);
    let inCycle = false;
    let danglingParentId: string | null = null;
    let cursor: SubplotDepthLine | undefined = line;
    while (cursor && cursor.parentLineId !== null) {
      const parentId = cursor.parentLineId;
      if (seen.has(parentId)) {
        inCycle = true;
        break;
      }
      const parent = byId.get(parentId);
      if (!parent) {
        danglingParentId = parentId;
        break;
      }
      seen.add(parentId);
      ancestors.push(parentId);
      cursor = parent;
    }
    ancestors.reverse();
    const dependencyLineIds = line.dependsOnLineIds
      .filter((dep) => dep !== line.id && byId.has(dep));
    return {
      lineId: line.id,
      parentLineId: line.parentLineId,
      danglingParentId,
      childLineIds: children.get(line.id) ?? [],
      ancestorLineIds: ancestors,
      descendantCount: descendantCountOf(line.id),
      depth: inCycle || danglingParentId !== null
        ? null : ancestors.length,
      inCycle,
      dependencyLineIds,
      danglingDependencyIds: line.dependsOnLineIds
        .filter((dep) => dep !== line.id && !byId.has(dep)),
      selfDependency: line.dependsOnLineIds.includes(line.id),
      dependentLineIds: dependents.get(line.id) ?? [],
    };
  });
}

/* ------------------------------------------------------------------ */
/* Per-line track                                                      */
/* ------------------------------------------------------------------ */

export interface SubplotDepthLineTrack {
  lineId: string;
  name: string;
  kind: SubplotDepthKind;
  relation: SubplotDepthRelation;
  declaredStatus: SubplotDepthStatus;
  importance: SubplotDepthImportance;
  landingKind: SubplotDepthLandingKind;
  archived: boolean;
  declaredFields: SubplotDepthDeclaredField[];
  missingFields: SubplotDepthDeclaredField[];
  state: SubplotDepthDerivedState;
  shape: SubplotDepthShape;
  /** True when declared status and derived state tell different
   *  stories (e.g. declared "merged", no merge beat). Described for
   *  the writer to settle; neither record is corrected here.
   *  "paused", "abandoned", and "unspecified" never mismatch. */
  statusMismatch: boolean;
  hierarchy: SubplotDepthHierarchy;
  beats: SubplotDepthPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: SubplotDepthMixEntry<SubplotDepthBeatRole>[];
  contactMix: SubplotDepthMixEntry<SubplotDepthContact>[];
  launchCount: number;
  developCount: number;
  complicateCount: number;
  crossMainCount: number;
  turnCount: number;
  crisisCount: number;
  resolveCount: number;
  mergeCount: number;
  aftermathCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  firstLaunchIndex: number | null;
  firstLaunchPosition: number | null;
  /** Earliest resolve or merge beat, whichever comes first. */
  firstLandingIndex: number | null;
  firstLandingPosition: number | null;
  firstLandingRole: "resolve" | "merge" | null;
  /** Landing index − launch index; null unless both exist and the
   *  landing does not precede the launch. */
  spanSections: number | null;
  /** Span as a share of the document's section range (0..1). */
  spanShare: number | null;
  /** Words from the start of the launch section to the start of
   *  the landing section. Null unless every section has a word
   *  count and the span is non-negative. */
  spanWords: number | null;
  /** Develop/complicate/turn/crisis beats strictly between first
   *  launch and first landing (or after the launch, while open). */
  middleBeatCount: number;
  beatsAfterLanding: number;
  /** Launch beats after the first landing — a line relaunched, or
   *  a second line filed under one name. */
  launchesAfterLanding: number;
  /** Beats whose contact is touching, colliding, or merging. */
  mainContactBeatCount: number;
  echoBeatCount: number;
  separateBeatCount: number;
  unspecifiedContactCount: number;
  /** Main-contact beats / all beats. A description of weaving, not
   *  a grade: 0 is a fully independent line, 1 a line that only
   *  exists where it touches the main plot. */
  integrationShare: number;
  /** Separate beats / all beats. */
  standaloneShare: number;
  firstContactIndex: number | null;
  firstCollisionIndex: number | null;
  firstMergeContactIndex: number | null;
  /** Strongest specified contact across beats; null when every
   *  beat's contact is unspecified (or there are no beats). */
  strongestContact: SubplotDepthContact | null;
  /** Movement of specified contact ranks in beat order. */
  contactDirection: SubplotDepthDirection;
  segments: SubplotDepthSegmentProfile[];
  returns: SubplotDepthReturn[];
  runs: SubplotDepthRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  /** Launched-open, not archived/abandoned/paused, and untouched
   *  for at least the dormant threshold at the document's end. */
  isDormant: boolean;
  meanProminence: number | null;
  maxProminence: SubplotDepthProminence | null;
  firstLaunchProminence: SubplotDepthProminence | null;
  landingProminence: SubplotDepthProminence | null;
  prominenceDirection: SubplotDepthDirection;
  ownerCharacterIds: string[];
  /** Union of character ids tagged on beats, in first-tagged
   *  order. */
  beatCharacterIds: string[];
  /** Beats tagging at least one declared owner. */
  ownerPresentBeatCount: number;
  /** Owner-present beats / all beats; null when no owners are
   *  declared or there are no beats. */
  ownerPresenceShare: number | null;
  intendedSharePercent: number | null;
  /** Marked sections' words / all words; null unless every section
   *  has a word count. Shared sections count for each line in
   *  them. */
  wordShare: number | null;
  /** wordShare as percent minus intendedSharePercent; null unless
   *  both exist. Positive = the line occupies more of the book
   *  than declared, negative = less. */
  shareDeltaPercent: number | null;
  notes: SubplotDepthNote[];
}

export interface AnalyzeSubplotDepthOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const statusMismatchOf = (
  declared: SubplotDepthStatus, state: SubplotDepthDerivedState,
): boolean => {
  switch (declared) {
    case "resolved":
      return state !== "resolved" && state !== "resolved-and-merged";
    case "merged":
      return state !== "merged" && state !== "resolved-and-merged";
    case "active":
      return state !== "launched-open" && state !== "touched-unlaunched";
    case "planned": return state !== "unplaced";
    default: return false;
  }
};

const isMainContact = (contact: SubplotDepthContact): boolean =>
  contact === "touching" || contact === "colliding" ||
  contact === "merging";

function trackNotes(
  line: SubplotDepthLine,
  track: Omit<SubplotDepthLineTrack, "notes">,
  sectionCount: number,
): SubplotDepthNote[] {
  const notes: SubplotDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: line.id });
  if (track.state === "unplaced" && line.status !== "planned" &&
      line.status !== "abandoned" && !line.archived) {
    push("unplaced-line",
      `"${line.name}" is declared but has no beats; it is a plan, not yet a storyline in the draft.`);
  }
  if (track.state === "landing-without-launch") {
    push("landing-without-launch",
      `"${line.name}" lands in the beats with no launch recorded; the launch may be unmarked, or the line may begin already ending.`);
  }
  if (track.firstLaunchIndex !== null &&
      track.firstLandingIndex !== null &&
      track.firstLandingIndex < track.firstLaunchIndex) {
    push("inverted-span",
      `"${line.name}" is tagged landing before its first launch; non-linear telling may intend exactly that.`);
  }
  if (track.state === "launched-open" && line.importance === "core" &&
      !line.archived && line.status !== "abandoned" &&
      line.status !== "paused") {
    push("open-core-line",
      `"${line.name}" is a core line, launched with no resolve or merge marked yet.`);
  }
  if (track.isDormant && line.importance === "core") {
    push("dormant-core-line",
      `"${line.name}" is core, open, and untouched for the last ${track.sectionsAfterLastBeat} sections.`);
  }
  if (line.relation === "independent" &&
      track.mainContactBeatCount > 0) {
    push("independent-but-contacting",
      `"${line.name}" is declared independent of the main plot, but ${track.mainContactBeatCount} beat(s) touch, collide with, or merge into it.`);
  }
  if ((line.relation === "intersecting" ||
        line.relation === "converging") &&
      track.beatCount > 0 && track.mainContactBeatCount === 0 &&
      line.status !== "planned") {
    push("converging-without-contact",
      `"${line.name}" is declared ${line.relation} with the main plot, but no beat is tagged touching, colliding, or merging yet.`);
  }
  if (line.status === "merged" && track.mergeCount === 0 &&
      track.beatCount > 0) {
    push("merged-without-merge-beat",
      `"${line.name}" is declared merged, but no merge beat records where it joined the main plot.`);
  }
  if (line.status === "resolved" && track.resolveCount === 0 &&
      track.beatCount > 0) {
    push("resolved-without-resolve-beat",
      `"${line.name}" is declared resolved, but no resolve beat records its landing.`);
  }
  if (track.launchesAfterLanding > 0) {
    push("relaunched-after-landing",
      `"${line.name}" launches again after landing; a relaunched line, or a second line under one name.`);
  }
  if (track.resolveCount + track.mergeCount > 1) {
    push("multiple-landings",
      `"${line.name}" has ${track.resolveCount + track.mergeCount} landing beats; one line landing more than once.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${line.name}" is declared "${line.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (line.importance === "core" && line.mainPlotLink.length === 0 &&
      line.relation !== "independent") {
    push("core-without-main-link",
      `"${line.name}" is a core line but declares no main-plot link in words; how it touches the main plot exists only in the writer's head so far.`);
  }
  if (track.shareDeltaPercent !== null &&
      Math.abs(track.shareDeltaPercent) >= 20) {
    push("share-delta-large",
      `"${line.name}" was meant to occupy about ${line.intendedSharePercent}% of the book; its marked sections hold ${round2((track.wordShare as number) * 100)}% of the words.`);
  }
  if (sectionCount > 0 && track.state === "launched-open" &&
      track.firstLaunchIndex !== null &&
      subplotDepthSegmentOf(track.firstLaunchIndex, sectionCount) === 2 &&
      line.importance === "core") {
    push("late-core-launch",
      `"${line.name}" is a core line launched in the closing third with no landing marked after it.`);
  }
  if (line.ownerCharacterIds.length > 0 &&
      track.beatCharacterIds.length > 0 &&
      track.ownerPresentBeatCount === 0) {
    push("owner-never-tagged",
      `"${line.name}" declares owners (${line.ownerCharacterIds.join(", ")}), but no beat tags any of them present.`);
  }
  if (line.relation === "nested" && line.parentLineId === null) {
    push("nested-without-parent",
      `"${line.name}" is declared nested but names no parent line.`);
  }
  if (track.hierarchy.inCycle) {
    push("parent-cycle",
      `"${line.name}" sits in a parent cycle; following parent links from it loops, so it has no honest depth.`);
  }
  if (track.hierarchy.danglingParentId !== null) {
    push("dangling-parent",
      `"${line.name}" names parent line "${track.hierarchy.danglingParentId}", which is not a known line.`);
  }
  if (track.hierarchy.danglingDependencyIds.length > 0) {
    push("dangling-dependency",
      `"${line.name}" depends on unknown line(s): ${track.hierarchy.danglingDependencyIds.join(", ")}.`);
  }
  if (track.hierarchy.selfDependency) {
    push("self-dependency",
      `"${line.name}" declares a dependency on itself.`);
  }
  return notes;
}

function buildTrack(
  line: SubplotDepthLine,
  hierarchy: SubplotDepthHierarchy,
  placed: SubplotDepthPlacedBeat[],
  sections: readonly SubplotDepthSectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): SubplotDepthLineTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const byRole = (role: SubplotDepthBeatRole) =>
    beats.filter((b) => b.role === role);
  const launches = byRole("launch");
  const resolves = byRole("resolve");
  const merges = byRole("merge");
  const landings = [...resolves, ...merges]
    .sort((a, b) => a.sectionIndex - b.sectionIndex);
  const firstLaunch = launches[0] ?? null;
  const firstLanding = landings[0] ?? null;
  const state = deriveSubplotDepthState({
    hasLaunch: launches.length > 0,
    hasResolve: resolves.length > 0,
    hasMerge: merges.length > 0,
    beatCount: beats.length,
  });
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const spanSections = firstLaunch && firstLanding &&
      firstLanding.sectionIndex >= firstLaunch.sectionIndex
    ? firstLanding.sectionIndex - firstLaunch.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const totalWords = allCounted
    ? sections.reduce((sum, s) => sum + (s.wordCount as number), 0) : 0;
  const spanWords = spanSections !== null && allCounted && firstLaunch &&
      firstLanding
    ? sections
        .slice(firstLaunch.sectionIndex, firstLanding.sectionIndex)
        .reduce((sum, s) => sum + (s.wordCount as number), 0)
    : null;
  const wordShare = allCounted && totalWords > 0
    ? round4(distinctIndices.reduce(
        (sum, i) => sum + (sections[i]?.wordCount as number), 0) /
        totalWords)
    : null;
  const between = (b: SubplotDepthPlacedBeat): boolean => {
    if (!firstLaunch || b.sectionIndex <= firstLaunch.sectionIndex) {
      return false;
    }
    return !firstLanding || b.sectionIndex < firstLanding.sectionIndex;
  };
  const returns: SubplotDepthReturn[] = [];
  const runs: SubplotDepthRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as SubplotDepthRun;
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
  const segments: SubplotDepthSegmentProfile[] = SUBPLOT_DEPTH_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        launchCount: inSegment.filter((b) => b.role === "launch").length,
        crossMainCount: inSegment
          .filter((b) => b.role === "cross-main").length,
        landingCount: inSegment.filter(
          (b) => b.role === "resolve" || b.role === "merge").length,
        contactCount: inSegment
          .filter((b) => isMainContact(b.contact)).length,
      };
    });
  const firstBeatIndex = distinctIndices[0] ?? null;
  const lastBeatIndex = distinctIndices[distinctIndices.length - 1] ?? null;
  const sectionsAfterLastBeat = lastBeatIndex === null ? null
    : sectionCount - 1 - lastBeatIndex;
  const prominences = beats.map((b) => b.prominence);
  const contactRanks = beats
    .map((b) => SUBPLOT_DEPTH_CONTACT_RANKS[b.contact])
    .filter((r): r is number => r !== null);
  const strongestRank = contactRanks.length
    ? Math.max(...contactRanks) : null;
  const strongestContact = strongestRank === null ? null
    : (SUBPLOT_DEPTH_CONTACTS.find(
        (c) => SUBPLOT_DEPTH_CONTACT_RANKS[c] === strongestRank) ??
      null);
  const firstIndexWhere = (
    pred: (b: SubplotDepthPlacedBeat) => boolean,
  ): number | null => beats.find(pred)?.sectionIndex ?? null;
  const beatCharacterIds: string[] = [];
  for (const beat of beats) {
    for (const id of beat.characterIds) {
      if (!beatCharacterIds.includes(id)) beatCharacterIds.push(id);
    }
  }
  const ownerSet = new Set(line.ownerCharacterIds);
  const ownerPresentBeatCount = beats.filter(
    (b) => b.characterIds.some((id) => ownerSet.has(id))).length;
  const { declared, missing } = subplotDepthDeclaredFields(line);
  const mainContactBeatCount = beats
    .filter((b) => isMainContact(b.contact)).length;
  const partial: Omit<SubplotDepthLineTrack, "notes"> = {
    lineId: line.id,
    name: line.name,
    kind: line.kind,
    relation: line.relation,
    declaredStatus: line.status,
    importance: line.importance,
    landingKind: line.landingKind,
    archived: line.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    shape: classifySubplotDepthShape({
      sectionCount, markedIndices: distinctIndices,
    }),
    statusMismatch: statusMismatchOf(line.status, state),
    hierarchy,
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), SUBPLOT_DEPTH_BEAT_ROLES),
    contactMix: mixOf(beats.map((b) => b.contact), SUBPLOT_DEPTH_CONTACTS),
    launchCount: launches.length,
    developCount: byRole("develop").length,
    complicateCount: byRole("complicate").length,
    crossMainCount: byRole("cross-main").length,
    turnCount: byRole("turn").length,
    crisisCount: byRole("crisis").length,
    resolveCount: resolves.length,
    mergeCount: merges.length,
    aftermathCount: byRole("aftermath").length,
    firstBeatIndex,
    lastBeatIndex,
    firstLaunchIndex: firstLaunch?.sectionIndex ?? null,
    firstLaunchPosition: firstLaunch
      ? positionOf(firstLaunch.sectionIndex, sectionCount) : null,
    firstLandingIndex: firstLanding?.sectionIndex ?? null,
    firstLandingPosition: firstLanding
      ? positionOf(firstLanding.sectionIndex, sectionCount) : null,
    firstLandingRole: firstLanding
      ? (firstLanding.role as "resolve" | "merge") : null,
    spanSections,
    spanShare: spanSections === null ? null
      : sectionCount <= 1 ? 0 : round4(spanSections / (sectionCount - 1)),
    spanWords,
    middleBeatCount: beats.filter(
      (b) => (b.role === "develop" || b.role === "complicate" ||
        b.role === "turn" || b.role === "crisis") && between(b),
    ).length,
    beatsAfterLanding: firstLanding
      ? beats.filter(
          (b) => b.sectionIndex > firstLanding.sectionIndex).length
      : 0,
    launchesAfterLanding: firstLanding
      ? launches.filter(
          (b) => b.sectionIndex > firstLanding.sectionIndex).length
      : 0,
    mainContactBeatCount,
    echoBeatCount: beats.filter((b) => b.contact === "echoing").length,
    separateBeatCount: beats
      .filter((b) => b.contact === "separate").length,
    unspecifiedContactCount: beats
      .filter((b) => b.contact === "unspecified").length,
    integrationShare: share(mainContactBeatCount, beats.length),
    standaloneShare: share(
      beats.filter((b) => b.contact === "separate").length, beats.length),
    firstContactIndex: firstIndexWhere((b) => isMainContact(b.contact)),
    firstCollisionIndex: firstIndexWhere(
      (b) => b.contact === "colliding"),
    firstMergeContactIndex: firstIndexWhere(
      (b) => b.contact === "merging"),
    strongestContact,
    contactDirection: directionOf(contactRanks),
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstBeat: firstBeatIndex,
    sectionsAfterLastBeat,
    isDormant: state === "launched-open" && !line.archived &&
      line.status !== "abandoned" && line.status !== "paused" &&
      sectionsAfterLastBeat !== null &&
      sectionsAfterLastBeat >= dormantAfter,
    meanProminence: beats.length
      ? round2(prominences.reduce((a, b) => a + b, 0) / beats.length)
      : null,
    maxProminence: beats.length
      ? (Math.max(...prominences) as SubplotDepthProminence) : null,
    firstLaunchProminence: firstLaunch?.prominence ?? null,
    landingProminence: firstLanding?.prominence ?? null,
    prominenceDirection: directionOf(prominences),
    ownerCharacterIds: [...line.ownerCharacterIds],
    beatCharacterIds,
    ownerPresentBeatCount,
    ownerPresenceShare: line.ownerCharacterIds.length > 0 &&
        beats.length > 0
      ? share(ownerPresentBeatCount, beats.length) : null,
    intendedSharePercent: line.intendedSharePercent,
    wordShare,
    shareDeltaPercent: wordShare !== null &&
        line.intendedSharePercent !== null
      ? round2(wordShare * 100 - line.intendedSharePercent) : null,
  };
  return { ...partial, notes: trackNotes(line, partial, sectionCount) };
}

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface SubplotDepthSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: SubplotDepthSegmentId;
  beatCount: number;
  lineIds: string[];
  launchLineIds: string[];
  landingLineIds: string[];
  crossMainLineIds: string[];
  /** Lines with a touching/colliding/merging beat here. */
  contactLineIds: string[];
  roleMix: SubplotDepthMixEntry<SubplotDepthBeatRole>[];
  contactMix: SubplotDepthMixEntry<SubplotDepthContact>[];
  meanProminence: number | null;
}

export type SubplotDepthCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface SubplotDepthCooccurrence {
  lineAId: string;
  lineBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: SubplotDepthCooccurrenceRelation;
  /** Characters both lines claim (owners or beat-tagged). */
  sharedCharacterIds: string[];
  /** Shared sections where BOTH lines touch, collide with, or
   *  merge into the main plot — two lines crossing the main plot
   *  in the same place. */
  bothContactSharedSectionIds: string[];
  /** Shared sections where one line launches while the other
   *  lands — an ending and a beginning sharing a scene. */
  launchLandingSharedSectionIds: string[];
}

export interface SubplotDepthConcentration {
  /** Shannon entropy (nats) over per-line beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten lines. */
  effectiveLineCount: number;
  topLineId: string | null;
  topShare: number;
  markedLineCount: number;
}

export function subplotDepthConcentration(
  tracks: readonly SubplotDepthLineTrack[],
): SubplotDepthConcentration {
  const marked = tracks.filter((t) => t.beatCount > 0);
  const total = marked.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveLineCount: 0, topLineId: null,
      topShare: 0, markedLineCount: 0,
    };
  }
  let entropy = 0;
  let top = marked[0] as SubplotDepthLineTrack;
  for (const track of marked) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.lineId.localeCompare(top.lineId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveLineCount: round2(Math.exp(entropy)),
    topLineId: top.lineId,
    topShare: share(top.beatCount, total),
    markedLineCount: marked.length,
  };
}

export interface SubplotDepthSpanStats {
  /** Lines with a measurable (non-inverted) launch→landing span. */
  landedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

/** How lines share the document's sections — the weaving at
 *  portfolio level. A crossover section is one where at least two
 *  lines are marked and at least one of them crosses or contacts
 *  the main plot there; mere co-presence is a shared section. */
export interface SubplotDepthWeaving {
  /** Sections marked by exactly one line. */
  soloSectionIds: string[];
  /** Sections marked by two or more lines. */
  sharedSectionIds: string[];
  crossoverSectionIds: string[];
  unmarkedSectionIds: string[];
  maxLinesInSection: number;
  /** Mean distinct lines per tagged section; null when nothing is
   *  tagged. */
  meanLinesPerTaggedSection: number | null;
}

export interface SubplotDepthHierarchySummary {
  /** Lines with no parent and not in a cycle, declaration order. */
  rootLineIds: string[];
  /** Lines with no known children, declaration order. */
  leafLineIds: string[];
  /** Deepest honest depth; null when no line has one. */
  maxDepth: number | null;
  cycleLineIds: string[];
  danglingParentLineIds: string[];
  /** Known, non-self dependency edges. */
  dependencyEdgeCount: number;
  linesWithDependencies: number;
}

export interface SubplotDepthAnalysis {
  lineCount: number;
  activeLineCount: number;
  archivedLineCount: number;
  sectionCount: number;
  /** Beats that landed on a known line and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown line or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: SubplotDepthLineTrack[];
  sectionProfiles: SubplotDepthSectionProfile[];
  /** Portfolio mixes. Kind, relation, status, importance, and
   *  landing-kind mixes count lines; role and contact mixes count
   *  beats; state and shape mixes count lines. */
  roleMix: SubplotDepthMixEntry<SubplotDepthBeatRole>[];
  contactMix: SubplotDepthMixEntry<SubplotDepthContact>[];
  kindMix: SubplotDepthMixEntry<SubplotDepthKind>[];
  relationMix: SubplotDepthMixEntry<SubplotDepthRelation>[];
  statusMix: SubplotDepthMixEntry<SubplotDepthStatus>[];
  importanceMix: SubplotDepthMixEntry<SubplotDepthImportance>[];
  landingKindMix: SubplotDepthMixEntry<SubplotDepthLandingKind>[];
  stateMix: SubplotDepthMixEntry<SubplotDepthDerivedState>[];
  shapeMix: SubplotDepthMixEntry<SubplotDepthShape>[];
  /** Opening/middle/closing totals across every line. */
  segmentTotals: SubplotDepthSegmentProfile[];
  spanStats: SubplotDepthSpanStats;
  concentration: SubplotDepthConcentration;
  cooccurrence: SubplotDepthCooccurrence[];
  weaving: SubplotDepthWeaving;
  hierarchy: SubplotDepthHierarchySummary;
  /** Launched-open, not archived/abandoned/paused — the writer's
   *  open lines, in declaration order. */
  openLineIds: string[];
  pausedLineIds: string[];
  dormantLineIds: string[];
  /** Open and core: the subset the writer said is load-bearing. */
  openCoreLineIds: string[];
  /** Landed in the beats (resolved, merged, or both), not
   *  archived. */
  landedLineIds: string[];
  mergedLineIds: string[];
  unplacedLineIds: string[];
  /** Declared independent, yet contacting the main plot in beats. */
  independentContactingLineIds: string[];
  /** Declared intersecting/converging, with beats but no main-plot
   *  contact tagged yet. */
  convergingWithoutContactLineIds: string[];
  /** Sections carrying two or more launches / landings. */
  launchClusterSectionIds: string[];
  landingClusterSectionIds: string[];
  notes: SubplotDepthNote[];
}

export function analyzeSubplotDepth(
  lines: readonly SubplotDepthLine[],
  beats: readonly SubplotDepthBeat[],
  sections: readonly SubplotDepthSectionRef[],
  options: AnalyzeSubplotDepthOptions = {},
): SubplotDepthAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_SUBPLOT_DEPTH_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_SUBPLOT_DEPTH_DORMANT_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const lineIds = new Set(lines.map((l) => l.id));
  const placedByLine = new Map<string, SubplotDepthPlacedBeat[]>();
  const notes: SubplotDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !lineIds.has(beat.lineId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for line "${beat.lineId}" in section "${beat.sectionId}" points at an unknown line or section and was not counted.`,
        refId: beat.lineId,
      });
      continue;
    }
    const key = subplotDepthBeatKey(beat.lineId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: SubplotDepthPlacedBeat = {
      ...beat,
      characterIds: [...beat.characterIds],
      sectionIndex: index,
      segment: SUBPLOT_DEPTH_SEGMENTS[
        subplotDepthSegmentOf(index, sections.length)] as
        SubplotDepthSegmentId,
    };
    const list = placedByLine.get(beat.lineId) ?? [];
    list.push(placed);
    placedByLine.set(beat.lineId, list);
  }
  const hierarchies = subplotDepthHierarchy(lines);
  const hierarchyById = new Map(hierarchies.map((h) => [h.lineId, h]));
  const tracks = lines.map((line) => buildTrack(
    line,
    hierarchyById.get(line.id) as SubplotDepthHierarchy,
    placedByLine.get(line.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: SubplotDepthSectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (pred: (b: SubplotDepthPlacedBeat) => boolean) =>
        [...new Set(inSection.filter(pred).map((b) => b.lineId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: SUBPLOT_DEPTH_SEGMENTS[
          subplotDepthSegmentOf(index, sections.length)] as
          SubplotDepthSegmentId,
        beatCount: inSection.length,
        lineIds: [...new Set(inSection.map((b) => b.lineId))].sort(),
        launchLineIds: idsOf((b) => b.role === "launch"),
        landingLineIds: idsOf(
          (b) => b.role === "resolve" || b.role === "merge"),
        crossMainLineIds: idsOf((b) => b.role === "cross-main"),
        contactLineIds: idsOf((b) => isMainContact(b.contact)),
        roleMix: mixOf(
          inSection.map((b) => b.role), SUBPLOT_DEPTH_BEAT_ROLES),
        contactMix: mixOf(
          inSection.map((b) => b.contact), SUBPLOT_DEPTH_CONTACTS),
        meanProminence: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.prominence, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: SubplotDepthSegmentProfile[] =
    SUBPLOT_DEPTH_SEGMENTS.map((segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        launchCount: inSegment.filter((b) => b.role === "launch").length,
        crossMainCount: inSegment
          .filter((b) => b.role === "cross-main").length,
        landingCount: inSegment.filter(
          (b) => b.role === "resolve" || b.role === "merge").length,
        contactCount: inSegment
          .filter((b) => isMainContact(b.contact)).length,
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
  const charactersOf = (track: SubplotDepthLineTrack): Set<string> =>
    new Set([...track.ownerCharacterIds, ...track.beatCharacterIds]);
  const cooccurrence: SubplotDepthCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as SubplotDepthLineTrack;
      const b = tracks[j] as SubplotDepthLineTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: SubplotDepthCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const aChars = charactersOf(a);
      const sharedCharacterIds = [...charactersOf(b)]
        .filter((id) => aChars.has(id)).sort();
      const beatsIn = (track: SubplotDepthLineTrack, sectionId: string) =>
        track.beats.filter((x) => x.sectionId === sectionId);
      const bothContact = shared.filter((id) =>
        beatsIn(a, id).some((x) => isMainContact(x.contact)) &&
        beatsIn(b, id).some((x) => isMainContact(x.contact)));
      const launchLanding = shared.filter((id) => {
        const aRoles = beatsIn(a, id).map((x) => x.role);
        const bRoles = beatsIn(b, id).map((x) => x.role);
        const lands = (roles: SubplotDepthBeatRole[]) =>
          roles.includes("resolve") || roles.includes("merge");
        return (aRoles.includes("launch") && lands(bRoles)) ||
          (bRoles.includes("launch") && lands(aRoles));
      });
      cooccurrence.push({
        lineAId: a.lineId,
        lineBId: b.lineId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        sharedCharacterIds,
        bothContactSharedSectionIds: bothContact,
        launchLandingSharedSectionIds: launchLanding,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.lineAId.localeCompare(y.lineAId) ||
    x.lineBId.localeCompare(y.lineBId));
  const isOpen = (t: SubplotDepthLineTrack) =>
    t.state === "launched-open" && !t.archived &&
    t.declaredStatus !== "abandoned" && t.declaredStatus !== "paused";
  const nameCounts = new Map<string, number>();
  for (const line of lines) {
    const key = subplotDepthNameKey(line.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} subplot lines share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  const closing = segmentTotals[2] as SubplotDepthSegmentProfile;
  const opening = segmentTotals[0] as SubplotDepthSegmentProfile;
  const totalLandings = allBeats.filter(
    (b) => b.role === "resolve" || b.role === "merge").length;
  if (totalLandings >= 3 && closing.landingCount === totalLandings) {
    notes.push({
      code: "landings-cluster-closing",
      severity: "info",
      message: `All ${totalLandings} landing beats fall in the closing third; the lines end together.`,
      refId: null,
    });
  }
  const totalLaunches = allBeats
    .filter((b) => b.role === "launch").length;
  if (totalLaunches >= 3 && opening.launchCount === totalLaunches) {
    notes.push({
      code: "launches-cluster-opening",
      severity: "info",
      message: `All ${totalLaunches} launch beats fall in the opening third; every line starts early.`,
      refId: null,
    });
  }
  const markedTracks = tracks.filter((t) => t.beatCount > 0);
  const sharedSectionIds = sectionProfiles
    .filter((p) => p.lineIds.length >= 2).map((p) => p.sectionId);
  if (markedTracks.length >= 2 && sharedSectionIds.length === 0) {
    notes.push({
      code: "no-shared-sections",
      severity: "info",
      message: `${markedTracks.length} lines are marked, but no two share a section; the lines never occupy the same scene.`,
      refId: null,
    });
  }
  const maxLinesInSection = sectionProfiles.reduce(
    (max, p) => Math.max(max, p.lineIds.length), 0);
  if (maxLinesInSection >= 4) {
    const crowded = sectionProfiles
      .find((p) => p.lineIds.length === maxLinesInSection);
    notes.push({
      code: "crowded-section",
      severity: "info",
      message: `Section "${crowded?.sectionId}" carries ${maxLinesInSection} subplot lines at once, the most in the document.`,
      refId: crowded?.sectionId ?? null,
    });
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const depths = hierarchies
    .map((h) => h.depth).filter((d): d is number => d !== null);
  return {
    lineCount: lines.length,
    activeLineCount: lines.filter((l) => !l.archived).length,
    archivedLineCount: lines.filter((l) => l.archived).length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), SUBPLOT_DEPTH_BEAT_ROLES),
    contactMix: mixOf(
      allBeats.map((b) => b.contact), SUBPLOT_DEPTH_CONTACTS),
    kindMix: mixOf(lines.map((l) => l.kind), SUBPLOT_DEPTH_KINDS),
    relationMix: mixOf(
      lines.map((l) => l.relation), SUBPLOT_DEPTH_RELATIONS),
    statusMix: mixOf(lines.map((l) => l.status), SUBPLOT_DEPTH_STATUSES),
    importanceMix: mixOf(
      lines.map((l) => l.importance), SUBPLOT_DEPTH_IMPORTANCES),
    landingKindMix: mixOf(
      lines.map((l) => l.landingKind), SUBPLOT_DEPTH_LANDING_KINDS),
    stateMix: mixOf(tracks.map((t) => t.state), SUBPLOT_DEPTH_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape), SUBPLOT_DEPTH_SHAPES),
    segmentTotals,
    spanStats: {
      landedCount: spans.length,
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
    concentration: subplotDepthConcentration(tracks),
    cooccurrence,
    weaving: {
      soloSectionIds: sectionProfiles
        .filter((p) => p.lineIds.length === 1).map((p) => p.sectionId),
      sharedSectionIds,
      crossoverSectionIds: sectionProfiles
        .filter((p) => p.lineIds.length >= 2 &&
          (p.crossMainLineIds.length > 0 || p.contactLineIds.length > 0))
        .map((p) => p.sectionId),
      unmarkedSectionIds: sectionProfiles
        .filter((p) => p.lineIds.length === 0).map((p) => p.sectionId),
      maxLinesInSection,
      meanLinesPerTaggedSection: taggedSectionCount > 0
        ? round2(sectionProfiles.reduce(
            (sum, p) => sum + p.lineIds.length, 0) / taggedSectionCount)
        : null,
    },
    hierarchy: {
      rootLineIds: hierarchies
        .filter((h) => h.parentLineId === null && !h.inCycle)
        .map((h) => h.lineId),
      leafLineIds: hierarchies
        .filter((h) => h.childLineIds.length === 0).map((h) => h.lineId),
      maxDepth: depths.length ? Math.max(...depths) : null,
      cycleLineIds: hierarchies.filter((h) => h.inCycle)
        .map((h) => h.lineId),
      danglingParentLineIds: hierarchies
        .filter((h) => h.danglingParentId !== null).map((h) => h.lineId),
      dependencyEdgeCount: hierarchies.reduce(
        (sum, h) => sum + h.dependencyLineIds.length, 0),
      linesWithDependencies: hierarchies
        .filter((h) => h.dependencyLineIds.length > 0).length,
    },
    openLineIds: tracks.filter(isOpen).map((t) => t.lineId),
    pausedLineIds: tracks
      .filter((t) => t.declaredStatus === "paused" && !t.archived)
      .map((t) => t.lineId),
    dormantLineIds: tracks.filter((t) => t.isDormant)
      .map((t) => t.lineId),
    openCoreLineIds: tracks
      .filter((t) => isOpen(t) && t.importance === "core")
      .map((t) => t.lineId),
    landedLineIds: tracks
      .filter((t) => !t.archived && (t.state === "resolved" ||
        t.state === "merged" || t.state === "resolved-and-merged"))
      .map((t) => t.lineId),
    mergedLineIds: tracks
      .filter((t) => !t.archived && (t.state === "merged" ||
        t.state === "resolved-and-merged"))
      .map((t) => t.lineId),
    unplacedLineIds: tracks.filter((t) => t.state === "unplaced")
      .map((t) => t.lineId),
    independentContactingLineIds: tracks
      .filter((t) => t.relation === "independent" &&
        t.mainContactBeatCount > 0)
      .map((t) => t.lineId),
    convergingWithoutContactLineIds: tracks
      .filter((t) => (t.relation === "intersecting" ||
          t.relation === "converging") &&
        t.beatCount > 0 && t.mainContactBeatCount === 0 &&
        t.declaredStatus !== "planned")
      .map((t) => t.lineId),
    launchClusterSectionIds: sectionProfiles
      .filter((p) => p.launchLineIds.length >= 2).map((p) => p.sectionId),
    landingClusterSectionIds: sectionProfiles
      .filter((p) => p.landingLineIds.length >= 2).map((p) => p.sectionId),
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function subplotDepthTrackFor(
  analysis: SubplotDepthAnalysis,
  lineId: string,
): SubplotDepthLineTrack | null {
  return analysis.tracks.find((t) => t.lineId === lineId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type SubplotDepthGroupBy =
  "kind" | "relation" | "status" | "importance" | "landingKind" |
  "chapter" | "sectionKind" | "ownerCharacter";

export interface SubplotDepthGroupProfile {
  key: string;
  /** Lines in the group (line-attribute and owner groupings; a line
   *  with two owners counts in both) or distinct lines marked in
   *  the group's sections (chapter/sectionKind). */
  lineCount: number;
  sectionCount: number;
  beatCount: number;
  launchCount: number;
  crossMainCount: number;
  landingCount: number;
  openCount: number;
  landedCount: number;
  meanSpan: number | null;
  /** Main-contact beats / beats in the group; null with no beats. */
  integrationShare: number | null;
}

export function subplotDepthGroupProfiles(
  lines: readonly SubplotDepthLine[],
  beats: readonly SubplotDepthBeat[],
  sections: readonly SubplotDepthSectionRef[],
  by: SubplotDepthGroupBy,
): SubplotDepthGroupProfile[] {
  const analysis = analyzeSubplotDepth(lines, beats, sections);
  const groups = new Map<string, {
    lineIds: Set<string>;
    sectionIds: Set<string>;
    beats: SubplotDepthPlacedBeat[];
    tracks: SubplotDepthLineTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        lineIds: new Set(), sectionIds: new Set(),
        beats: [], tracks: [],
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
      for (const beat of track.beats) {
        const section = sectionById.get(beat.sectionId);
        if (!section) continue;
        const key = (by === "chapter" ? section.chapterId : section.kind) ||
          "(none)";
        const group = groupFor(key);
        group.beats.push(beat);
        group.lineIds.add(track.lineId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keysOf = (line: SubplotDepthLine): string[] => {
      switch (by) {
        case "kind": return [line.kind];
        case "relation": return [line.relation];
        case "status": return [line.status];
        case "importance": return [line.importance];
        case "landingKind": return [line.landingKind];
        case "ownerCharacter":
          return line.ownerCharacterIds.length > 0
            ? line.ownerCharacterIds : ["(none)"];
        default: return ["(none)"];
      }
    };
    const trackById = new Map(
      analysis.tracks.map((t) => [t.lineId, t]));
    for (const line of lines) {
      const track = trackById.get(line.id);
      for (const key of keysOf(line)) {
        const group = groupFor(key);
        group.lineIds.add(line.id);
        if (track) {
          group.tracks.push(track);
          group.beats.push(...track.beats);
          for (const beat of track.beats) {
            group.sectionIds.add(beat.sectionId);
          }
        }
      }
    }
  }
  return [...groups.entries()]
    .map(([key, group]) => {
      const spans = group.tracks
        .map((t) => t.spanSections)
        .filter((s): s is number => s !== null);
      const contactBeats = group.beats
        .filter((b) => isMainContact(b.contact)).length;
      return {
        key,
        lineCount: group.lineIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        launchCount: group.beats
          .filter((b) => b.role === "launch").length,
        crossMainCount: group.beats
          .filter((b) => b.role === "cross-main").length,
        landingCount: group.beats.filter(
          (b) => b.role === "resolve" || b.role === "merge").length,
        openCount: group.tracks.filter(
          (t) => t.state === "launched-open").length,
        landedCount: group.tracks.filter(
          (t) => t.state === "resolved" || t.state === "merged" ||
            t.state === "resolved-and-merged").length,
        meanSpan: spans.length
          ? round2(spans.reduce((a, b) => a + b, 0) / spans.length)
          : null,
        integrationShare: group.beats.length > 0
          ? share(contactBeats, group.beats.length) : null,
      };
    })
    .sort((a, b) => b.beatCount - a.beatCount ||
      a.key.localeCompare(b.key));
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

export interface SubplotDepthInput {
  lines: readonly SubplotDepthLine[];
  beats: readonly SubplotDepthBeat[];
  sections: readonly SubplotDepthSectionRef[];
  options?: AnalyzeSubplotDepthOptions;
}

export interface SubplotDepthReport {
  headline: {
    lineCount: number;
    activeLineCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    openCount: number;
    openCoreCount: number;
    dormantCount: number;
    landedCount: number;
    mergedCount: number;
    crossoverSectionCount: number;
    maxLinesInSection: number;
    medianSpan: number | null;
    topLineId: string | null;
    topShare: number;
    effectiveLineCount: number;
  };
  analysis: SubplotDepthAnalysis;
  byKind: SubplotDepthGroupProfile[];
  byRelation: SubplotDepthGroupProfile[];
  byImportance: SubplotDepthGroupProfile[];
  byChapter: SubplotDepthGroupProfile[];
  notes: SubplotDepthNote[];
}

export function buildSubplotDepthReport(
  input: SubplotDepthInput,
): SubplotDepthReport {
  const analysis = analyzeSubplotDepth(
    input.lines, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      lineCount: analysis.lineCount,
      activeLineCount: analysis.activeLineCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      openCount: analysis.openLineIds.length,
      openCoreCount: analysis.openCoreLineIds.length,
      dormantCount: analysis.dormantLineIds.length,
      landedCount: analysis.landedLineIds.length,
      mergedCount: analysis.mergedLineIds.length,
      crossoverSectionCount: analysis.weaving.crossoverSectionIds.length,
      maxLinesInSection: analysis.weaving.maxLinesInSection,
      medianSpan: analysis.spanStats.medianSpan,
      topLineId: analysis.concentration.topLineId,
      topShare: analysis.concentration.topShare,
      effectiveLineCount: analysis.concentration.effectiveLineCount,
    },
    analysis,
    byKind: subplotDepthGroupProfiles(
      input.lines, input.beats, input.sections, "kind"),
    byRelation: subplotDepthGroupProfiles(
      input.lines, input.beats, input.sections, "relation"),
    byImportance: subplotDepthGroupProfiles(
      input.lines, input.beats, input.sections, "importance"),
    byChapter: subplotDepthGroupProfiles(
      input.lines, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface SubplotDepthTrackDelta {
  lineId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: SubplotDepthDerivedState;
  stateAfter: SubplotDepthDerivedState;
  stateChanged: boolean;
  shapeBefore: SubplotDepthShape;
  shapeAfter: SubplotDepthShape;
  shapeChanged: boolean;
  spanBefore: number | null;
  spanAfter: number | null;
  integrationShareBefore: number;
  integrationShareAfter: number;
}

export interface SubplotDepthAnalysisComparison {
  /** Lines present in both snapshots, largest absolute beat change
   *  first. */
  deltas: SubplotDepthTrackDelta[];
  addedLineIds: string[];
  removedLineIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  openCountBefore: number;
  openCountAfter: number;
  crossoverCountBefore: number;
  crossoverCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareSubplotDepthAnalyses(
  before: SubplotDepthAnalysis,
  after: SubplotDepthAnalysis,
): SubplotDepthAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.lineId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.lineId, t]));
  const deltas: SubplotDepthTrackDelta[] = [];
  for (const [lineId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(lineId);
    if (!beforeTrack) continue;
    deltas.push({
      lineId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      stateBefore: beforeTrack.state,
      stateAfter: afterTrack.state,
      stateChanged: beforeTrack.state !== afterTrack.state,
      shapeBefore: beforeTrack.shape,
      shapeAfter: afterTrack.shape,
      shapeChanged: beforeTrack.shape !== afterTrack.shape,
      spanBefore: beforeTrack.spanSections,
      spanAfter: afterTrack.spanSections,
      integrationShareBefore: beforeTrack.integrationShare,
      integrationShareAfter: afterTrack.integrationShare,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.lineId.localeCompare(b.lineId));
  return {
    deltas,
    addedLineIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedLineIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    openCountBefore: before.openLineIds.length,
    openCountAfter: after.openLineIds.length,
    crossoverCountBefore: before.weaving.crossoverSectionIds.length,
    crossoverCountAfter: after.weaving.crossoverSectionIds.length,
  };
}
