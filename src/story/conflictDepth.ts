// VersoPad wave18 lane3 — conflict tracking (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like arcDepth.ts / characterDepth.ts /
// themeDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists conflict
// definitions and beats and owns undo; views render these derivations.
//
// A conflict here is a writer-declared opposition: two sides that
// cannot both fully get what they want, the stakes if either loses,
// and writer-tagged beats recording where that opposition is live in
// the document, in what phase, by what move, who holds the advantage
// afterwards, and at what intensity and cost. Nothing is inferred
// from manuscript text: an untagged section is untagged, however
// heated its dialogue reads, and intensity is the writer's number
// or absent.
//
// Deliberately distinct from its neighbours:
//   - tensionMotif.ts is writer-tagged TENSION per section — how taut
//     a scene feels. A conflict beat records a specific opposition
//     moving; a quiet scene can turn a conflict (a signature, a
//     refusal whispered) and a loud one can leave every declared
//     conflict exactly where it was.
//   - arcDepth.ts tracks how one CHARACTER changes (want versus
//     need, belief moving toward an end stance). A conflict is the
//     pressure between sides; it can resolve while a character
//     refuses to change, and a character can change while the
//     conflict that pressed them stays open. linkedArcIds names the
//     connection without merging the two.
//   - characterDepth.ts bonds record how a tie feels from one side
//     (warmth, power, hidden or not). Two characters can be warmly
//     bonded and still be the two sides of a conflict — affection
//     and opposition are different axes, recorded separately.
//   - novelDepth.ts subplot threads track PLOT obligations
//     (introduced / resolved / abandoned). A conflict beat's phase
//     is where the opposition stands, not whether a plot thread has
//     been discharged; a thread can close on a stalemate.
//   - themeDepth.ts records where an IDEA is present. A conflict may
//     embody a theme (linkedThemeIds), but presence of the idea is
//     not movement of the opposition.
//   - worldDepth.ts claim conflicts are contradictions between
//     declared world facts. Nothing here detects those; the word
//     "conflict" in this module always means story opposition.
//
// Descriptive, never graded, and deliberately no composite
// "conflict score": a single-scene quarrel, a dormant feud that
// returns once, a stalemate held to the last page, and a war that
// escalates every chapter are all structures. Each conflict gets
// separate, inspectable derivations —
//   1. Declared shape: kind, scale, status, both sides (label, want,
//      parties), stakes, the open question, cost of losing, and a
//      checklist of which of those the writer has actually declared
//      (a checklist, not a grade — an internal conflict may
//      legitimately declare one side twice, and a mystery opponent
//      may be blank on purpose).
//   2. Tagged beats per section: phase (seeded … resolved, plus
//      reopened), move (demand, refusal, bargain, …), advantage
//      afterwards (side A / side B / even / shifting), prominence,
//      intensity (0–10, optional), cost paid (0–3, optional), and
//      whether the beat is irreversible as declared.
//   3. Track derivations: presence shape and spread, gaps and
//      returns, runs, opening/middle/closing balance, phase and move
//      mixes, phase regressions and reopenings, advantage switches
//      and streaks, the intensity trajectory (shape, rises and
//      falls, largest swing, peak), climax placement, and how the
//      track ends (resolved, reopened, still open, dormant).
//   4. Cross-conflict derivations: per-section load, co-occurrence
//      (which conflicts share sections, containment between their
//      tagged sets), concentration of beats across conflicts,
//      kind/scale/status mixes, party involvement per character id,
//      and the declared parent/child nesting (roots, orphans,
//      cycles, whether a child's tagged span sits inside its
//      parent's).
//
// Heuristics, stated plainly: presence shapes use documented
// thresholds over section positions (see
// classifyConflictPresenceShape); segment balance splits sections
// into opening/middle/closing thirds by count; intensity shape and
// step counts use a documented epsilon on the 0–10 scale (default
// 1); concentration is Shannon entropy over beat shares with the
// effective conflict count exp(H) beside it; word share is reported
// only when every section carries a word count, so a partial count
// never silently reweights the document. Phase ranks order the
// catalog for regression detection only — a regression (a flashback
// to the seeding, a deliberate de-escalation) is reported as the
// shape it is, never as an error.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// conflict data for locked private documents.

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

export interface ConflictDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Conflict/section the note is about, when there is one. */
  refId: string | null;
}

export interface ConflictMixEntry<T extends string> {
  id: T;
  count: number;
  /** count / total beats (or definitions), rounded to 4 places. */
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[],
  catalog: readonly T[],
): ConflictMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return catalog
    .filter((id) => (counts.get(id) ?? 0) > 0)
    .map((id) => ({
      id,
      count: counts.get(id) as number,
      share: share(counts.get(id) as number, values.length),
    }));
};

/* ------------------------------------------------------------------ */
/* Vocabularies: kind, scale, status (descriptive catalogs)            */
/* ------------------------------------------------------------------ */

export interface ConflictVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What the two sides are. Closed vocabulary so mixes are
 *  comparable; "unspecified" is a legitimate declaration, not a
 *  missing one. No kind ranks above another. */
export const CONFLICT_KINDS = [
  "interpersonal", "internal", "societal", "environmental",
  "technological", "supernatural", "existential", "unspecified",
] as const;
export type ConflictKind = (typeof CONFLICT_KINDS)[number];

export const CONFLICT_KIND_DEFS: readonly ConflictVocabDef<ConflictKind>[] = [
  { id: "interpersonal", name: "Person versus person",
    description: "Two people (or groups led by people) want incompatible things." },
  { id: "internal", name: "Person versus self",
    description: "One character's wants oppose each other; the same party may stand on both sides." },
  { id: "societal", name: "Person versus society",
    description: "A character against a law, custom, institution, or crowd's expectation." },
  { id: "environmental", name: "Person versus environment",
    description: "Weather, terrain, disease, scarcity, or a place itself opposes the want." },
  { id: "technological", name: "Person versus technology",
    description: "A machine, system, or made thing opposes — by design, failure, or its own logic." },
  { id: "supernatural", name: "Person versus the supernatural",
    description: "A god, curse, ghost, prophecy, or fate with agency in the story's terms." },
  { id: "existential", name: "Person versus existence",
    description: "Mortality, meaning, time, or the shape of a life itself is the opposing side." },
  { id: "unspecified", name: "Unspecified",
    description: "Kind not recorded. The conflict still counts everywhere else." },
];

export function conflictKindById(
  id: string,
): ConflictVocabDef<ConflictKind> | null {
  return CONFLICT_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** How wide the opposition reaches, writer-judged. Scale is reach,
 *  not importance: an intimate conflict can carry a novel. */
export const CONFLICT_SCALES = [
  "intimate", "relational", "communal", "societal", "cosmic",
  "unspecified",
] as const;
export type ConflictScale = (typeof CONFLICT_SCALES)[number];

export const CONFLICT_SCALE_DEFS: readonly ConflictVocabDef<ConflictScale>[] = [
  { id: "intimate", name: "Intimate",
    description: "Inside one person, or between two people in private." },
  { id: "relational", name: "Relational",
    description: "A family, crew, household, or close circle is pulled in." },
  { id: "communal", name: "Communal",
    description: "A town, workplace, congregation, or community takes sides." },
  { id: "societal", name: "Societal",
    description: "A nation, class, faith, or system-wide order is at stake." },
  { id: "cosmic", name: "Cosmic",
    description: "Worlds, gods, or the terms of existence itself." },
  { id: "unspecified", name: "Unspecified",
    description: "Scale not recorded." },
];

export function conflictScaleById(
  id: string,
): ConflictVocabDef<ConflictScale> | null {
  return CONFLICT_SCALE_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared lifecycle for the conflict as a whole.
 *  Kept separate from beat phases: status is intent, beats are
 *  where the opposition actually stands on the page, and the
 *  analysis reports where the two disagree without correcting
 *  either. */
export const CONFLICT_STATUSES = [
  "planned", "active", "dormant", "resolved", "abandoned",
] as const;
export type ConflictStatus = (typeof CONFLICT_STATUSES)[number];

export const CONFLICT_STATUS_DEFS: readonly ConflictVocabDef<ConflictStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared for later; may have no beats yet, or only seeding." },
  { id: "active", name: "Active",
    description: "Live in the current draft and expected to keep moving." },
  { id: "dormant", name: "Dormant",
    description: "Deliberately set down for now; a return is still possible." },
  { id: "resolved", name: "Resolved",
    description: "The writer considers the opposition settled." },
  { id: "abandoned", name: "Abandoned",
    description: "Cut or left behind; kept on record so its beats stay legible." },
];

export function conflictStatusById(
  id: string,
): ConflictVocabDef<ConflictStatus> | null {
  return CONFLICT_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: beat phase, move, advantage                           */
/* ------------------------------------------------------------------ */

/** Where the opposition stands in a tagged section. The catalog
 *  order is a rough lifecycle for rank/regression reporting;
 *  "reopened" and "unspecified" carry no rank, because a reopening
 *  restarts the lifecycle rather than sitting inside it. */
export const CONFLICT_PHASES = [
  "seeded", "surfaced", "escalated", "stalemate", "reversal",
  "climax", "fallout", "resolved", "reopened", "unspecified",
] as const;
export type ConflictPhase = (typeof CONFLICT_PHASES)[number];

export const CONFLICT_PHASE_DEFS: readonly ConflictVocabDef<ConflictPhase>[] = [
  { id: "seeded", name: "Seeded",
    description: "The opposition is planted — a want, a slight, a rule — before it is live." },
  { id: "surfaced", name: "Surfaced",
    description: "Both sides (or the reader) can now see the opposition plainly." },
  { id: "escalated", name: "Escalated",
    description: "The opposition sharpens: higher stakes, fewer exits, harder lines." },
  { id: "stalemate", name: "Stalemate",
    description: "Neither side can move the other; the opposition holds its shape." },
  { id: "reversal", name: "Reversal",
    description: "The ground shifts — an ally, fact, or fortune flips who is winning." },
  { id: "climax", name: "Climax",
    description: "The opposition comes to its decisive confrontation." },
  { id: "fallout", name: "Fallout",
    description: "Consequences of the confrontation land; the shape afterwards is shown." },
  { id: "resolved", name: "Resolved",
    description: "The opposition settles in this section, on whatever terms." },
  { id: "reopened", name: "Reopened",
    description: "A settled or dormant opposition becomes live again." },
  { id: "unspecified", name: "Unspecified",
    description: "Present, phase not recorded. The beat still counts as presence." },
];

export function conflictPhaseById(
  id: string,
): ConflictVocabDef<ConflictPhase> | null {
  return CONFLICT_PHASE_DEFS.find((d) => d.id === id) ?? null;
}

const PHASE_RANKS: Partial<Record<ConflictPhase, number>> = {
  seeded: 0, surfaced: 1, escalated: 2, stalemate: 3, reversal: 4,
  climax: 5, fallout: 6, resolved: 7,
};

/** Lifecycle rank for regression reporting; null for reopened /
 *  unspecified, which sit outside the ordering. */
export function conflictPhaseRank(phase: ConflictPhase): number | null {
  return PHASE_RANKS[phase] ?? null;
}

/** What happens in the beat — the move one side (or circumstance)
 *  makes. Phase says where the opposition stands; move says what
 *  was done. */
export const CONFLICT_MOVES = [
  "demand", "refusal", "challenge", "counter", "bargain",
  "concession", "revelation", "betrayal", "sacrifice", "withdrawal",
  "truce", "unspecified",
] as const;
export type ConflictMove = (typeof CONFLICT_MOVES)[number];

export const CONFLICT_MOVE_DEFS: readonly ConflictVocabDef<ConflictMove>[] = [
  { id: "demand", name: "Demand",
    description: "A side states what it wants, with terms attached." },
  { id: "refusal", name: "Refusal",
    description: "A side says no — to the demand, the role, or the terms." },
  { id: "challenge", name: "Challenge",
    description: "A side contests the other's claim, standing, or right." },
  { id: "counter", name: "Counter",
    description: "A side answers a move with a move of its own." },
  { id: "bargain", name: "Bargain",
    description: "Terms are offered, traded, or renegotiated." },
  { id: "concession", name: "Concession",
    description: "A side gives ground, on purpose or under pressure." },
  { id: "revelation", name: "Revelation",
    description: "A fact lands that changes what the opposition is about." },
  { id: "betrayal", name: "Betrayal",
    description: "A side breaks faith, a pact, or an expectation it set." },
  { id: "sacrifice", name: "Sacrifice",
    description: "A side pays something real to move or end the opposition." },
  { id: "withdrawal", name: "Withdrawal",
    description: "A side leaves the field, the room, or the fight." },
  { id: "truce", name: "Truce",
    description: "Hostilities pause by agreement, settled or not." },
  { id: "unspecified", name: "Unspecified",
    description: "Present, move not recorded." },
];

export function conflictMoveById(
  id: string,
): ConflictVocabDef<ConflictMove> | null {
  return CONFLICT_MOVE_DEFS.find((d) => d.id === id) ?? null;
}

/** Who holds the advantage after the beat, as the writer judges it.
 *  "Shifting" records motion without a holder; it is not a midpoint
 *  between the sides. */
export const CONFLICT_ADVANTAGES = [
  "side-a", "side-b", "even", "shifting", "unspecified",
] as const;
export type ConflictAdvantage = (typeof CONFLICT_ADVANTAGES)[number];

export const CONFLICT_ADVANTAGE_DEFS: readonly ConflictVocabDef<ConflictAdvantage>[] = [
  { id: "side-a", name: "Side A",
    description: "Side A holds the advantage after this beat." },
  { id: "side-b", name: "Side B",
    description: "Side B holds the advantage after this beat." },
  { id: "even", name: "Even",
    description: "Neither side holds it; the beat leaves them level." },
  { id: "shifting", name: "Shifting",
    description: "The advantage is in motion and has not landed." },
  { id: "unspecified", name: "Unspecified",
    description: "Advantage not recorded." },
];

export function conflictAdvantageById(
  id: string,
): ConflictVocabDef<ConflictAdvantage> | null {
  return CONFLICT_ADVANTAGE_DEFS.find((d) => d.id === id) ?? null;
}

/** How much of the section the conflict occupies, writer-judged. */
export type ConflictProminence = 1 | 2 | 3;
export const CONFLICT_PROMINENCES: readonly ConflictProminence[] = [1, 2, 3];

export const CONFLICT_PROMINENCE_DEFS: readonly {
  value: ConflictProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Mention",
    description: "A passing touch: a line, a look, a reminder it exists." },
  { value: 2, name: "Present",
    description: "A real thread in the section, alongside others." },
  { value: 3, name: "Foreground",
    description: "The section is substantially about this opposition." },
];

export function clampConflictProminence(
  raw: unknown,
): ConflictProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(1, Math.min(3, Math.round(raw))) as ConflictProminence;
}

/** Intensity on the writer's 0–10 scale, one decimal; null when not
 *  tagged. Never inferred from phase, move, or text. */
export function clampConflictIntensity(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.round(Math.max(0, Math.min(10, raw)) * 10) / 10;
}

/** Cost paid in the beat, 0 (nothing) to 3 (something that cannot
 *  be un-paid); null when not tagged. */
export type ConflictCost = 0 | 1 | 2 | 3;
export const CONFLICT_COST_DEFS: readonly {
  value: ConflictCost;
  name: string;
  description: string;
}[] = [
  { value: 0, name: "No cost",
    description: "The beat moves the opposition without anyone paying." },
  { value: 1, name: "Small cost",
    description: "Pride, time, a minor loss — recoverable." },
  { value: 2, name: "Real cost",
    description: "A relationship, resource, or option is genuinely spent." },
  { value: 3, name: "Irrecoverable cost",
    description: "What is paid here does not come back." },
];

export function clampConflictCost(raw: unknown): ConflictCost | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(3, Math.round(raw))) as ConflictCost;
}

export const MAX_CONFLICTS = 200;
export const MAX_CONFLICT_LINKS = 50;
export const MAX_CONFLICT_PARTIES = 50;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_CONFLICT_RETURN_ABSENT_SECTIONS = 2;
/** Default intensity movement (on the 0–10 scale) below which a
 *  trajectory reads as flat / a step reads as level. */
export const DEFAULT_CONFLICT_SHAPE_EPSILON = 1;
/** Default trailing absence (in whole sections) at or beyond which
 *  an active conflict is also listed as dormant-at-end. */
export const DEFAULT_CONFLICT_DORMANT_TRAILING_SECTIONS = 3;

/* ------------------------------------------------------------------ */
/* Conflict definitions                                                */
/* ------------------------------------------------------------------ */

/** One side of the opposition. For an internal conflict the same
 *  party may appear on both sides; that is recorded, not repaired. */
export interface ConflictSide {
  /** Display label ("Mara", "the harbour council", "her pride"). */
  label: string;
  /** What this side wants, in the writer's words. */
  want: string;
  /** Opaque character ids standing on this side. */
  characterIds: string[];
}

const cleanIdList = (raw: unknown, cap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= cap) break;
  }
  return out;
};

export function sanitizeConflictSide(raw: unknown): ConflictSide {
  if (!isRecord(raw)) return { label: "", want: "", characterIds: [] };
  return {
    label: cleanText(raw.label, 160),
    want: cleanText(raw.want, 500),
    characterIds: cleanIdList(raw.characterIds, MAX_CONFLICT_PARTIES),
  };
}

/** The declared fields a conflict may carry, in checklist order.
 *  Side fields flatten sideA/sideB so the checklist reads as one
 *  list; see conflictDeclaredFields. */
export const CONFLICT_DECLARED_FIELDS = [
  "sideALabel", "sideAWant", "sideBLabel", "sideBWant",
  "stakes", "question", "costOfLosing",
] as const;
export type ConflictDeclaredField = (typeof CONFLICT_DECLARED_FIELDS)[number];

export interface StoryConflict {
  id: string;
  /** The writer's name for this opposition ("the inheritance fight"). */
  name: string;
  kind: ConflictKind;
  scale: ConflictScale;
  status: ConflictStatus;
  sideA: ConflictSide;
  sideB: ConflictSide;
  /** What is at risk while the opposition is unresolved. */
  stakes: string;
  /** The open question the opposition asks ("who keeps the house?"). */
  question: string;
  /** What losing costs, and for whom, as declared. */
  costOfLosing: string;
  /** Opaque id of a larger conflict this one nests inside; "" when
   *  top-level. Nesting is declared, never inferred from overlap. */
  parentConflictId: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque links to themeDepth themes this conflict embodies. */
  linkedThemeIds: string[];
  /** Opaque links to arcDepth arcs this conflict presses on. */
  linkedArcIds: string[];
  createdAt: number;
  updatedAt: number;
}

/** Normalized name key for duplicate detection ("The Fight" ~ " the  fight "). */
export const conflictNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanKind = (raw: unknown): ConflictKind =>
  CONFLICT_KINDS.includes(raw as ConflictKind)
    ? (raw as ConflictKind) : "unspecified";
const cleanScale = (raw: unknown): ConflictScale =>
  CONFLICT_SCALES.includes(raw as ConflictScale)
    ? (raw as ConflictScale) : "unspecified";
const cleanStatus = (raw: unknown): ConflictStatus =>
  CONFLICT_STATUSES.includes(raw as ConflictStatus)
    ? (raw as ConflictStatus) : "active";

/** Sanitize untrusted data. Null = unusable (no id, or no name and
 *  neither side labelled — nothing to show). Unknown kind/scale
 *  become "unspecified" and unknown status "active": the declaration
 *  is the writer's signal, so a partial conflict is kept, not
 *  dropped. A conflict naming itself as its own parent has the
 *  parent cleared; longer cycles are left for the analysis to
 *  report, since repairing them would guess at intent. */
export function sanitizeStoryConflict(raw: unknown): StoryConflict | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const sideA = sanitizeConflictSide(raw.sideA);
  const sideB = sanitizeConflictSide(raw.sideB);
  const name = cleanText(raw.name, 160);
  if (!id || (!name && !sideA.label && !sideB.label)) return null;
  const parentConflictId = cleanId(raw.parentConflictId);
  return {
    id,
    name: name || [sideA.label, sideB.label].filter(Boolean).join(" vs "),
    kind: cleanKind(raw.kind),
    scale: cleanScale(raw.scale),
    status: cleanStatus(raw.status),
    sideA,
    sideB,
    stakes: cleanText(raw.stakes, 500),
    question: cleanText(raw.question, 500),
    costOfLosing: cleanText(raw.costOfLosing, 500),
    parentConflictId: parentConflictId === id ? "" : parentConflictId,
    colorToken: cleanText(raw.colorToken, 40),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_CONFLICT_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_CONFLICT_LINKS),
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeStoryConflicts(raw: unknown): StoryConflict[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, StoryConflict>();
  for (const item of raw) {
    const conflict = sanitizeStoryConflict(item);
    if (conflict) byId.set(conflict.id, conflict);
  }
  return [...byId.values()].slice(0, MAX_CONFLICTS);
}

/** Insert or replace a conflict by id. Pure; invalid input is a
 *  no-op, as is adding beyond MAX_CONFLICTS. */
export function upsertStoryConflict(
  conflicts: readonly StoryConflict[],
  raw: unknown,
): { ok: boolean; conflicts: StoryConflict[] } {
  const conflict = sanitizeStoryConflict(raw);
  if (!conflict) return { ok: false, conflicts: [...conflicts] };
  const rest = conflicts.filter((c) => c.id !== conflict.id);
  if (rest.length >= MAX_CONFLICTS) {
    return { ok: false, conflicts: [...conflicts] };
  }
  return { ok: true, conflicts: [...rest, conflict] };
}

/** Remove a definition. Its beats are not touched here — prune them
 *  with pruneConflictBeats so the removal count stays visible.
 *  Children keep their parentConflictId and surface as orphans. */
export function removeStoryConflict(
  conflicts: readonly StoryConflict[],
  conflictId: string,
): StoryConflict[] {
  return conflicts.filter((c) => c.id !== conflictId);
}

export function storyConflictById(
  conflicts: readonly StoryConflict[],
  conflictId: string,
): StoryConflict | null {
  return conflicts.find((c) => c.id === conflictId) ?? null;
}

/** Character ids standing on both sides, in side-A order. Expected
 *  for internal conflicts; reported either way, never corrected. */
export function conflictSharedPartyIds(
  conflict: StoryConflict,
): string[] {
  const sideB = new Set(conflict.sideB.characterIds);
  return conflict.sideA.characterIds.filter((id) => sideB.has(id));
}

/** Which declared fields carry text, and which are still blank.
 *  A checklist for the writer's own eye — blank is allowed. */
export function conflictDeclaredFields(conflict: StoryConflict): {
  present: ConflictDeclaredField[];
  missing: ConflictDeclaredField[];
  /** present / 7, rounded to 4 places. */
  completeness: number;
} {
  const values: Record<ConflictDeclaredField, string> = {
    sideALabel: conflict.sideA.label,
    sideAWant: conflict.sideA.want,
    sideBLabel: conflict.sideB.label,
    sideBWant: conflict.sideB.want,
    stakes: conflict.stakes,
    question: conflict.question,
    costOfLosing: conflict.costOfLosing,
  };
  const present = CONFLICT_DECLARED_FIELDS.filter(
    (f) => values[f].length > 0);
  const missing = CONFLICT_DECLARED_FIELDS.filter(
    (f) => values[f].length === 0);
  return {
    present: [...present],
    missing: [...missing],
    completeness: share(present.length, CONFLICT_DECLARED_FIELDS.length),
  };
}

/** Substring search over name, sides, and the declared fields,
 *  case-insensitive. Empty query returns every conflict, in input
 *  order. */
export function searchStoryConflicts(
  conflicts: readonly StoryConflict[],
  query: string,
): StoryConflict[] {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) return [...conflicts];
  return conflicts.filter((conflict) => [
    conflict.name,
    conflict.sideA.label, conflict.sideA.want,
    conflict.sideB.label, conflict.sideB.want,
    conflict.stakes, conflict.question, conflict.costOfLosing,
  ].some((field) => field.toLowerCase().includes(q)));
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface ConflictSectionRef {
  id: string;
  title: string;
  /** Chapter/group the section belongs to; "" when ungrouped. */
  chapterId: string;
  /** Open kind vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not supplied. Word share is
   *  reported only when every section carries one. */
  wordCount: number | null;
}

export function sanitizeConflictSection(
  raw: unknown,
): ConflictSectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId),
    kind: cleanText(raw.kind, 60),
    wordCount: cleanCount(raw.wordCount, 10_000_000),
  };
}

export interface SanitizedConflictSections {
  sections: ConflictSectionRef[];
  /** Ids that appeared more than once; the first occurrence is kept,
   *  because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeConflictSections(
  raw: unknown,
): SanitizedConflictSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const sections: ConflictSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeConflictSection(item);
    if (!section) { dropped++; continue; }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) duplicateIds.push(section.id);
      continue;
    }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, duplicateIds, dropped };
}

/** Structural view of a story section, so the coordinator can pass
 *  sections straight in without this module importing tree.ts. */
export interface ConflictSectionSource {
  id: string;
  title?: string;
  chapterId?: string | null;
  kind?: string;
}

export function conflictSectionsFromSections(
  sections: readonly ConflictSectionSource[],
  wordCounts: Readonly<Record<string, number>> = {},
): ConflictSectionRef[] {
  return sanitizeConflictSections(sections.map((section) => ({
    id: section.id,
    title: section.title ?? "",
    chapterId: section.chapterId ?? "",
    kind: section.kind ?? "",
    wordCount: wordCounts[section.id] ?? null,
  }))).sections;
}

/* ------------------------------------------------------------------ */
/* Conflict beats (writer-tagged, one per conflict per section)        */
/* ------------------------------------------------------------------ */

export interface ConflictBeat {
  conflictId: string;
  sectionId: string;
  phase: ConflictPhase;
  move: ConflictMove;
  advantage: ConflictAdvantage;
  prominence: ConflictProminence;
  /** Writer-tagged intensity, 0–10. Null = not tagged. */
  intensity: number | null;
  /** Cost paid in this beat, 0–3. Null = not tagged. */
  cost: ConflictCost | null;
  /** The writer declares this beat cannot be taken back (a death, a
   *  signature, a said thing). Recorded, never inferred from move. */
  irreversible: boolean;
  /** Writer note ("she signs, then reads the clause"). */
  note: string;
  /** Optional evidence excerpt the writer pinned to the beat. Stored
   *  as given (whitespace-collapsed); never searched or scored. */
  evidence: string;
  updatedAt: number;
}

const cleanPhase = (raw: unknown): ConflictPhase =>
  CONFLICT_PHASES.includes(raw as ConflictPhase)
    ? (raw as ConflictPhase) : "unspecified";
const cleanMove = (raw: unknown): ConflictMove =>
  CONFLICT_MOVES.includes(raw as ConflictMove)
    ? (raw as ConflictMove) : "unspecified";
const cleanAdvantage = (raw: unknown): ConflictAdvantage =>
  CONFLICT_ADVANTAGES.includes(raw as ConflictAdvantage)
    ? (raw as ConflictAdvantage) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no conflict or
 *  section). Unknown vocabularies become "unspecified", a missing
 *  prominence becomes 2, and intensity/cost clamp or stay null:
 *  the beat's existence is the writer's signal, so a partial beat
 *  is kept rather than dropped. */
export function sanitizeConflictBeat(raw: unknown): ConflictBeat | null {
  if (!isRecord(raw)) return null;
  const conflictId = cleanId(raw.conflictId);
  const sectionId = cleanId(raw.sectionId);
  if (!conflictId || !sectionId) return null;
  return {
    conflictId,
    sectionId,
    phase: cleanPhase(raw.phase),
    move: cleanMove(raw.move),
    advantage: cleanAdvantage(raw.advantage),
    prominence: clampConflictProminence(raw.prominence) ?? 2,
    intensity: clampConflictIntensity(raw.intensity),
    cost: clampConflictCost(raw.cost),
    irreversible: raw.irreversible === true,
    note: cleanText(raw.note, 280),
    evidence: cleanText(raw.evidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const conflictBeatKey = (
  beat: Pick<ConflictBeat, "conflictId" | "sectionId">,
): string => `${beat.conflictId}|${beat.sectionId}`;

/** Sanitize a list; one beat per conflict+section, later record
 *  wins (it is the more recent edit). Order follows first
 *  appearance. */
export function sanitizeConflictBeats(raw: unknown): ConflictBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ConflictBeat>();
  for (const item of raw) {
    const beat = sanitizeConflictBeat(item);
    if (beat) byKey.set(conflictBeatKey(beat), beat);
  }
  return [...byKey.values()];
}

/** Insert or replace one beat. Pure; invalid input is a no-op. */
export function upsertConflictBeat(
  beats: readonly ConflictBeat[],
  raw: unknown,
): { ok: boolean; beats: ConflictBeat[] } {
  const beat = sanitizeConflictBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const rest = beats.filter((b) => conflictBeatKey(b) !== conflictBeatKey(beat));
  return { ok: true, beats: [...rest, beat] };
}

export function removeConflictBeat(
  beats: readonly ConflictBeat[],
  conflictId: string,
  sectionId: string,
): ConflictBeat[] {
  return beats.filter(
    (b) => !(b.conflictId === conflictId && b.sectionId === sectionId));
}

/** The writer's beat for one conflict in one section, or null. */
export function conflictBeatFor(
  beats: readonly ConflictBeat[],
  conflictId: string,
  sectionId: string,
): ConflictBeat | null {
  return beats.find(
    (b) => b.conflictId === conflictId && b.sectionId === sectionId) ?? null;
}

export function conflictBeatsForConflict(
  beats: readonly ConflictBeat[],
  conflictId: string,
): ConflictBeat[] {
  return beats.filter((b) => b.conflictId === conflictId);
}

export function conflictBeatsForSection(
  beats: readonly ConflictBeat[],
  sectionId: string,
): ConflictBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedConflictBeats {
  beats: ConflictBeat[];
  pruned: number;
  /** Pruned because the conflict no longer exists. */
  orphanConflictCount: number;
  /** Pruned because the section no longer exists. A beat missing
   *  both counts once, under orphanConflictCount. */
  orphanSectionCount: number;
}

/** Drop beats pointing at deleted conflicts/sections; reports counts. */
export function pruneConflictBeats(
  beats: readonly ConflictBeat[],
  conflictIds: readonly string[],
  sectionIds: readonly string[],
): PrunedConflictBeats {
  const conflicts = new Set(conflictIds);
  const sections = new Set(sectionIds);
  const kept: ConflictBeat[] = [];
  let orphanConflictCount = 0;
  let orphanSectionCount = 0;
  for (const beat of beats) {
    if (!conflicts.has(beat.conflictId)) { orphanConflictCount++; continue; }
    if (!sections.has(beat.sectionId)) { orphanSectionCount++; continue; }
    kept.push(beat);
  }
  return {
    beats: kept,
    pruned: beats.length - kept.length,
    orphanConflictCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Presence shape and intensity shape (descriptive catalogs)           */
/* ------------------------------------------------------------------ */

export type ConflictPresenceShape =
  | "absent" | "single" | "bookended" | "sustained" | "early"
  | "late" | "clustered" | "intermittent";

export const CONFLICT_PRESENCE_SHAPES:
  readonly ConflictVocabDef<ConflictPresenceShape>[] = [
  { id: "absent", name: "Absent",
    description: "Declared, but tagged in no section." },
  { id: "single", name: "Single",
    description: "Tagged in exactly one section." },
  { id: "bookended", name: "Bookended",
    description: "Present in the opening and closing thirds, absent from the middle." },
  { id: "sustained", name: "Sustained",
    description: "Tagged in at least 70% of sections." },
  { id: "early", name: "Early",
    description: "Last tagged within the opening third of the document." },
  { id: "late", name: "Late",
    description: "First tagged within the closing third of the document." },
  { id: "clustered", name: "Clustered",
    description: "A dense run covering at most half the document." },
  { id: "intermittent", name: "Intermittent",
    description: "Returns across the document with gaps between appearances." },
];

export function conflictPresenceShapeById(
  id: string,
): ConflictVocabDef<ConflictPresenceShape> | null {
  return CONFLICT_PRESENCE_SHAPES.find((d) => d.id === id) ?? null;
}

export type ConflictSegmentId = "opening" | "middle" | "closing";
export const CONFLICT_SEGMENTS: readonly ConflictSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third of the document a section index falls in, by count. */
export const conflictSegmentOf = (
  index: number,
  sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0) return 0;
  const seg = Math.floor((index / sectionCount) * 3);
  return (seg < 0 ? 0 : seg > 2 ? 2 : seg) as 0 | 1 | 2;
};

/** Classify where a conflict is tagged. Thresholds, in order:
 *  absent (none), single (one), bookended (opening+closing thirds,
 *  no middle), sustained (>= 70% of sections), early (last tag in
 *  the opening third by position), late (first tag in the closing
 *  third), clustered (density >= 75% within a span of at most half
 *  the document), otherwise intermittent. */
export function classifyConflictPresenceShape(
  presentIndexes: readonly number[],
  sectionCount: number,
): ConflictPresenceShape {
  const present = [...new Set(presentIndexes)]
    .filter((i) => i >= 0 && i < sectionCount)
    .sort((a, b) => a - b);
  if (present.length === 0 || sectionCount <= 0) return "absent";
  if (present.length === 1) return "single";
  const segments = new Set(
    present.map((i) => conflictSegmentOf(i, sectionCount)));
  if (segments.has(0) && segments.has(2) && !segments.has(1)) {
    return "bookended";
  }
  if (present.length / sectionCount >= 0.7) return "sustained";
  const firstPos = positionOf(present[0], sectionCount);
  const lastPos = positionOf(present[present.length - 1], sectionCount);
  if (lastPos <= 1 / 3) return "early";
  if (firstPos >= 2 / 3) return "late";
  const span = present[present.length - 1] - present[0] + 1;
  if (present.length / span >= 0.75 && span <= sectionCount / 2) {
    return "clustered";
  }
  return "intermittent";
}

export type ConflictIntensityShape =
  | "untracked" | "single-point" | "flat" | "escalating"
  | "de-escalating" | "peak" | "valley" | "oscillating" | "returning";

export const CONFLICT_INTENSITY_SHAPES:
  readonly ConflictVocabDef<ConflictIntensityShape>[] = [
  { id: "untracked", name: "Untracked",
    description: "No beat carries an intensity." },
  { id: "single-point", name: "Single point",
    description: "Exactly one beat carries an intensity." },
  { id: "flat", name: "Flat",
    description: "Intensity stays within the epsilon band throughout." },
  { id: "escalating", name: "Escalating",
    description: "Ends materially hotter than it began." },
  { id: "de-escalating", name: "De-escalating",
    description: "Ends materially cooler than it began." },
  { id: "peak", name: "Peak",
    description: "The hottest point is interior; both ends sit below it." },
  { id: "valley", name: "Valley",
    description: "The coolest point is interior; both ends sit above it." },
  { id: "oscillating", name: "Oscillating",
    description: "Direction reverses at least three times — heat, cool, heat, cool." },
  { id: "returning", name: "Returning",
    description: "Moves materially, then ends near where it began." },
];

export function conflictIntensityShapeById(
  id: string,
): ConflictVocabDef<ConflictIntensityShape> | null {
  return CONFLICT_INTENSITY_SHAPES.find((d) => d.id === id) ?? null;
}

/** Sign reversals between consecutive intensity steps larger than
 *  epsilon/2. Level steps neither count nor reset the direction. */
export function conflictDirectionChanges(
  intensities: readonly number[],
  epsilon: number = DEFAULT_CONFLICT_SHAPE_EPSILON,
): number {
  const eps = Number.isFinite(epsilon) && epsilon >= 0
    ? epsilon : DEFAULT_CONFLICT_SHAPE_EPSILON;
  let changes = 0;
  let lastSign = 0;
  for (let i = 1; i < intensities.length; i++) {
    const step = intensities[i] - intensities[i - 1];
    if (Math.abs(step) <= eps / 2) continue;
    const sign = step > 0 ? 1 : -1;
    if (lastSign !== 0 && sign !== lastSign) changes++;
    lastSign = sign;
  }
  return changes;
}

/** Classify an intensity trajectory (tagged beats in document
 *  order). Epsilon is the movement that counts as material. */
export function classifyConflictIntensityShape(
  intensities: readonly number[],
  epsilon: number = DEFAULT_CONFLICT_SHAPE_EPSILON,
): ConflictIntensityShape {
  const eps = Number.isFinite(epsilon) && epsilon >= 0
    ? epsilon : DEFAULT_CONFLICT_SHAPE_EPSILON;
  if (intensities.length === 0) return "untracked";
  if (intensities.length === 1) return "single-point";
  const min = Math.min(...intensities);
  const max = Math.max(...intensities);
  if (max - min <= eps) return "flat";
  if (conflictDirectionChanges(intensities, eps) >= 3) return "oscillating";
  const first = intensities[0];
  const last = intensities[intensities.length - 1];
  const interior = intensities.slice(1, -1);
  if (interior.length > 0) {
    const innerMin = Math.min(...interior);
    const innerMax = Math.max(...interior);
    if (first - innerMin > eps && last - innerMin > eps) return "valley";
    if (innerMax - first > eps && innerMax - last > eps) return "peak";
  }
  if (last - first > eps) return "escalating";
  if (first - last > eps) return "de-escalating";
  return "returning";
}

/* ------------------------------------------------------------------ */
/* Per-conflict track derivations                                      */
/* ------------------------------------------------------------------ */

export interface ConflictReturn {
  sectionId: string;
  sectionIndex: number;
  /** Whole untagged sections immediately before this return. */
  absentSections: number;
}

export interface ConflictRun {
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface ConflictSegmentProfile {
  segment: ConflictSegmentId;
  sectionCount: number;
  taggedCount: number;
  /** taggedCount / sectionCount in this segment. */
  density: number;
  meanIntensity: number | null;
  maxIntensity: number | null;
}

export interface ConflictPhaseRegression {
  sectionId: string;
  sectionIndex: number;
  fromPhase: ConflictPhase;
  toPhase: ConflictPhase;
}

export interface ConflictIntensityPoint {
  sectionId: string;
  sectionIndex: number;
  intensity: number;
}

export interface ConflictIntensityStep {
  fromSectionId: string;
  toSectionId: string;
  /** Signed change, rounded to 2 places. */
  delta: number;
}

export type ConflictEnding =
  | "untagged" | "resolved" | "reopened" | "fallout" | "open";

export interface ConflictTrack {
  conflictId: string;
  name: string;
  kind: ConflictKind;
  scale: ConflictScale;
  status: ConflictStatus;
  parentConflictId: string;
  declaredPresent: ConflictDeclaredField[];
  declaredMissing: ConflictDeclaredField[];
  declaredCompleteness: number;
  /** Character ids on both sides (see conflictSharedPartyIds). */
  sharedPartyIds: string[];
  beatCount: number;
  taggedSectionIds: string[];
  taggedIndexes: number[];
  /** beatCount / sectionCount. */
  spread: number;
  /** Share of document words in tagged sections; null unless every
   *  section carries a word count and the total is positive. */
  wordShare: number | null;
  presenceShape: ConflictPresenceShape;
  firstSectionId: string | null;
  lastSectionId: string | null;
  firstPosition: number | null;
  lastPosition: number | null;
  /** Sections before the first tag / after the last tag. */
  leadingAbsence: number;
  trailingAbsence: number;
  /** Longest stretch of untagged sections between two tags. */
  longestGap: number;
  returns: ConflictReturn[];
  runs: ConflictRun[];
  longestRun: number;
  segments: ConflictSegmentProfile[];
  phaseMix: ConflictMixEntry<ConflictPhase>[];
  moveMix: ConflictMixEntry<ConflictMove>[];
  advantageMix: ConflictMixEntry<ConflictAdvantage>[];
  prominenceMix: { value: ConflictProminence; count: number; share: number }[];
  foregroundCount: number;
  /** Highest lifecycle rank reached, and the first phase at it. */
  highestPhase: ConflictPhase | null;
  phaseRegressions: ConflictPhaseRegression[];
  climaxSectionIds: string[];
  /** Position (0..1) of the first climax beat; null when none. */
  firstClimaxPosition: number | null;
  resolvedSectionIds: string[];
  reopenedSectionIds: string[];
  /** A reopened beat appears after a resolved beat. */
  reopenedAfterResolved: boolean;
  /** A fallout or resolved beat follows the last climax. */
  settledAfterClimax: boolean;
  lastPhase: ConflictPhase | null;
  ending: ConflictEnding;
  /** Direct a<->b advantage flips in tagged order, ignoring even /
   *  shifting / unspecified beats between them. */
  advantageSwitches: number;
  /** Longest consecutive run of beats holding the same advantage
   *  (any recorded value, including even/shifting). */
  longestAdvantageStreak: number;
  /** Advantage of the last beat that records one; null when none. */
  finalAdvantage: ConflictAdvantage | null;
  intensityPoints: ConflictIntensityPoint[];
  intensityShape: ConflictIntensityShape;
  meanIntensity: number | null;
  minIntensity: number | null;
  maxIntensity: number | null;
  firstIntensity: number | null;
  lastIntensity: number | null;
  /** last - first intensity; null with fewer than two points. */
  intensityDelta: number | null;
  /** Sections tied at maxIntensity, in document order. */
  peakSectionIds: string[];
  directionChanges: number;
  /** Steps between consecutive intensity points, by epsilon. */
  rises: number;
  falls: number;
  levelSteps: number;
  largestRise: ConflictIntensityStep | null;
  largestFall: ConflictIntensityStep | null;
  irreversibleCount: number;
  costTaggedCount: number;
  totalCost: number;
  meanCost: number | null;
  maxCost: ConflictCost | null;
}

export interface AnalyzeConflictsOptions {
  returnAbsentSections?: number;
  shapeEpsilon?: number;
  dormantTrailingSections?: number;
}

const cleanOption = (
  raw: number | undefined,
  fallback: number,
  min: number,
): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= min
    ? raw : fallback;

interface TrackBeat {
  beat: ConflictBeat;
  index: number;
}

const buildTrack = (
  conflict: StoryConflict,
  beats: readonly TrackBeat[],
  sections: readonly ConflictSectionRef[],
  returnAbsent: number,
  epsilon: number,
): ConflictTrack => {
  const sectionCount = sections.length;
  const indexes = beats.map((b) => b.index);
  const declared = conflictDeclaredFields(conflict);

  const totalWords = sections.reduce(
    (sum, s) => sum + (s.wordCount ?? 0), 0);
  const wordShare = sectionCount > 0
    && sections.every((s) => s.wordCount !== null) && totalWords > 0
    ? share(
      indexes.reduce((sum, i) => sum + (sections[i].wordCount ?? 0), 0),
      totalWords)
    : null;

  const returns: ConflictReturn[] = [];
  let longestGap = 0;
  for (let i = 1; i < indexes.length; i++) {
    const absent = indexes[i] - indexes[i - 1] - 1;
    longestGap = Math.max(longestGap, absent);
    if (absent >= returnAbsent) {
      returns.push({
        sectionId: sections[indexes[i]].id,
        sectionIndex: indexes[i],
        absentSections: absent,
      });
    }
  }

  const runs: ConflictRun[] = [];
  for (const index of indexes) {
    const last = runs[runs.length - 1];
    if (last && index === last.endIndex + 1) {
      last.endIndex = index;
      last.endSectionId = sections[index].id;
      last.length++;
    } else {
      runs.push({
        startSectionId: sections[index].id,
        endSectionId: sections[index].id,
        startIndex: index,
        endIndex: index,
        length: 1,
      });
    }
  }

  const segments: ConflictSegmentProfile[] = CONFLICT_SEGMENTS.map(
    (segment, seg) => {
      const inSegment = sections.filter(
        (_, i) => conflictSegmentOf(i, sectionCount) === seg);
      const tagged = beats.filter(
        (b) => conflictSegmentOf(b.index, sectionCount) === seg);
      const intensities = tagged
        .map((b) => b.beat.intensity)
        .filter((v): v is number => v !== null);
      return {
        segment,
        sectionCount: inSegment.length,
        taggedCount: tagged.length,
        density: share(tagged.length, inSegment.length),
        meanIntensity: intensities.length
          ? round2(intensities.reduce((a, v) => a + v, 0) / intensities.length)
          : null,
        maxIntensity: intensities.length ? Math.max(...intensities) : null,
      };
    });

  let highestPhase: ConflictPhase | null = null;
  let highestRank = -1;
  const phaseRegressions: ConflictPhaseRegression[] = [];
  let baseline: { phase: ConflictPhase; rank: number } | null = null;
  for (const { beat, index } of beats) {
    if (beat.phase === "reopened") { baseline = null; continue; }
    const rank = conflictPhaseRank(beat.phase);
    if (rank === null) continue;
    if (rank > highestRank) {
      highestRank = rank;
      highestPhase = beat.phase;
    }
    if (baseline && rank < baseline.rank) {
      phaseRegressions.push({
        sectionId: beat.sectionId,
        sectionIndex: index,
        fromPhase: baseline.phase,
        toPhase: beat.phase,
      });
    }
    baseline = { phase: beat.phase, rank };
  }

  const climaxBeats = beats.filter((b) => b.beat.phase === "climax");
  const resolvedBeats = beats.filter((b) => b.beat.phase === "resolved");
  const reopenedBeats = beats.filter((b) => b.beat.phase === "reopened");
  const lastClimaxIndex = climaxBeats.length
    ? climaxBeats[climaxBeats.length - 1].index : null;
  const lastPhase = beats.length ? beats[beats.length - 1].beat.phase : null;
  const ending: ConflictEnding = beats.length === 0 ? "untagged"
    : lastPhase === "resolved" ? "resolved"
    : lastPhase === "reopened" ? "reopened"
    : lastPhase === "fallout" ? "fallout"
    : "open";

  const sideSequence = beats
    .map((b) => b.beat.advantage)
    .filter((a) => a === "side-a" || a === "side-b");
  let advantageSwitches = 0;
  for (let i = 1; i < sideSequence.length; i++) {
    if (sideSequence[i] !== sideSequence[i - 1]) advantageSwitches++;
  }
  let longestAdvantageStreak = 0;
  let streak = 0;
  let streakValue: ConflictAdvantage | null = null;
  for (const { beat } of beats) {
    if (beat.advantage === "unspecified") {
      streak = 0;
      streakValue = null;
      continue;
    }
    streak = beat.advantage === streakValue ? streak + 1 : 1;
    streakValue = beat.advantage;
    longestAdvantageStreak = Math.max(longestAdvantageStreak, streak);
  }
  const recordedAdvantages = beats
    .map((b) => b.beat.advantage)
    .filter((a) => a !== "unspecified");

  const intensityPoints: ConflictIntensityPoint[] = beats
    .filter((b) => b.beat.intensity !== null)
    .map((b) => ({
      sectionId: b.beat.sectionId,
      sectionIndex: b.index,
      intensity: b.beat.intensity as number,
    }));
  const intensities = intensityPoints.map((p) => p.intensity);
  let rises = 0;
  let falls = 0;
  let levelSteps = 0;
  let largestRise: ConflictIntensityStep | null = null;
  let largestFall: ConflictIntensityStep | null = null;
  for (let i = 1; i < intensityPoints.length; i++) {
    const delta = round2(
      intensityPoints[i].intensity - intensityPoints[i - 1].intensity);
    const step: ConflictIntensityStep = {
      fromSectionId: intensityPoints[i - 1].sectionId,
      toSectionId: intensityPoints[i].sectionId,
      delta,
    };
    if (delta > epsilon) {
      rises++;
      if (!largestRise || delta > largestRise.delta) largestRise = step;
    } else if (delta < -epsilon) {
      falls++;
      if (!largestFall || delta < largestFall.delta) largestFall = step;
    } else {
      levelSteps++;
    }
  }
  const maxIntensity = intensities.length ? Math.max(...intensities) : null;
  const costs = beats
    .map((b) => b.beat.cost)
    .filter((v): v is ConflictCost => v !== null);

  return {
    conflictId: conflict.id,
    name: conflict.name,
    kind: conflict.kind,
    scale: conflict.scale,
    status: conflict.status,
    parentConflictId: conflict.parentConflictId,
    declaredPresent: declared.present,
    declaredMissing: declared.missing,
    declaredCompleteness: declared.completeness,
    sharedPartyIds: conflictSharedPartyIds(conflict),
    beatCount: beats.length,
    taggedSectionIds: beats.map((b) => b.beat.sectionId),
    taggedIndexes: indexes,
    spread: share(beats.length, sectionCount),
    wordShare,
    presenceShape: classifyConflictPresenceShape(indexes, sectionCount),
    firstSectionId: beats.length ? beats[0].beat.sectionId : null,
    lastSectionId: beats.length
      ? beats[beats.length - 1].beat.sectionId : null,
    firstPosition: indexes.length
      ? positionOf(indexes[0], sectionCount) : null,
    lastPosition: indexes.length
      ? positionOf(indexes[indexes.length - 1], sectionCount) : null,
    leadingAbsence: indexes.length ? indexes[0] : sectionCount,
    trailingAbsence: indexes.length
      ? sectionCount - 1 - indexes[indexes.length - 1] : sectionCount,
    longestGap,
    returns,
    runs,
    longestRun: runs.reduce((m, r) => Math.max(m, r.length), 0),
    segments,
    phaseMix: mixOf(beats.map((b) => b.beat.phase), CONFLICT_PHASES),
    moveMix: mixOf(beats.map((b) => b.beat.move), CONFLICT_MOVES),
    advantageMix: mixOf(
      beats.map((b) => b.beat.advantage), CONFLICT_ADVANTAGES),
    prominenceMix: CONFLICT_PROMINENCES
      .map((value) => ({
        value,
        count: beats.filter((b) => b.beat.prominence === value).length,
        share: share(
          beats.filter((b) => b.beat.prominence === value).length,
          beats.length),
      }))
      .filter((entry) => entry.count > 0),
    foregroundCount: beats.filter((b) => b.beat.prominence === 3).length,
    highestPhase,
    phaseRegressions,
    climaxSectionIds: climaxBeats.map((b) => b.beat.sectionId),
    firstClimaxPosition: climaxBeats.length
      ? positionOf(climaxBeats[0].index, sectionCount) : null,
    resolvedSectionIds: resolvedBeats.map((b) => b.beat.sectionId),
    reopenedSectionIds: reopenedBeats.map((b) => b.beat.sectionId),
    reopenedAfterResolved: resolvedBeats.length > 0
      && reopenedBeats.some(
        (r) => resolvedBeats.some((s) => s.index < r.index)),
    settledAfterClimax: lastClimaxIndex !== null && beats.some(
      (b) => b.index > lastClimaxIndex
        && (b.beat.phase === "fallout" || b.beat.phase === "resolved")),
    lastPhase,
    ending,
    advantageSwitches,
    longestAdvantageStreak,
    finalAdvantage: recordedAdvantages.length
      ? recordedAdvantages[recordedAdvantages.length - 1] : null,
    intensityPoints,
    intensityShape: classifyConflictIntensityShape(intensities, epsilon),
    meanIntensity: intensities.length
      ? round2(intensities.reduce((a, v) => a + v, 0) / intensities.length)
      : null,
    minIntensity: intensities.length ? Math.min(...intensities) : null,
    maxIntensity,
    firstIntensity: intensities.length ? intensities[0] : null,
    lastIntensity: intensities.length
      ? intensities[intensities.length - 1] : null,
    intensityDelta: intensities.length >= 2
      ? round2(intensities[intensities.length - 1] - intensities[0])
      : null,
    peakSectionIds: maxIntensity === null ? []
      : intensityPoints
        .filter((p) => p.intensity === maxIntensity)
        .map((p) => p.sectionId),
    directionChanges: conflictDirectionChanges(intensities, epsilon),
    rises,
    falls,
    levelSteps,
    largestRise,
    largestFall,
    irreversibleCount: beats.filter((b) => b.beat.irreversible).length,
    costTaggedCount: costs.length,
    totalCost: costs.reduce<number>((a, v) => a + v, 0),
    meanCost: costs.length
      ? round2(costs.reduce<number>((a, v) => a + v, 0) / costs.length) : null,
    maxCost: costs.length ? (Math.max(...costs) as ConflictCost) : null,
  };
};

/* ------------------------------------------------------------------ */
/* Cross-conflict derivations                                          */
/* ------------------------------------------------------------------ */

export interface ConflictSectionProfile {
  sectionId: string;
  sectionIndex: number;
  title: string;
  chapterId: string;
  kind: string;
  /** Conflicts tagged here, in definition order. */
  conflictIds: string[];
  beatCount: number;
  foregroundCount: number;
  meanIntensity: number | null;
  maxIntensity: number | null;
  totalCost: number;
  irreversibleCount: number;
  phasesPresent: ConflictPhase[];
  kindsPresent: ConflictKind[];
}

export type ConflictCooccurrenceRelation =
  | "identical" | "a-contains-b" | "b-contains-a" | "overlapping";

export interface ConflictCooccurrence {
  conflictAId: string;
  conflictBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  unionCount: number;
  /** shared / union over tagged section sets. */
  jaccard: number;
  relation: ConflictCooccurrenceRelation;
  firstSharedSectionId: string;
}

export interface ConflictConcentration {
  /** Shannon entropy (nats) over beat shares; 0 when no beats. */
  entropy: number;
  /** exp(entropy): how many conflicts the beats effectively spread over. */
  effectiveConflictCount: number;
  topConflictId: string | null;
  topShare: number;
  taggedConflictCount: number;
}

export function conflictConcentration(
  tracks: readonly ConflictTrack[],
): ConflictConcentration {
  const tagged = tracks.filter((t) => t.beatCount > 0);
  const total = tagged.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveConflictCount: 0, topConflictId: null,
      topShare: 0, taggedConflictCount: 0,
    };
  }
  let entropy = 0;
  let top = tagged[0];
  for (const track of tagged) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount) top = track;
  }
  return {
    entropy: round4(entropy),
    effectiveConflictCount: round2(Math.exp(entropy)),
    topConflictId: top.conflictId,
    topShare: share(top.beatCount, total),
    taggedConflictCount: tagged.length,
  };
}

export interface ConflictPartyProfile {
  characterId: string;
  conflictIds: string[];
  sideACount: number;
  sideBCount: number;
  /** Conflicts where this party stands on both sides. */
  bothSidesConflictIds: string[];
  /** Beats across the conflicts this party is in (once per conflict). */
  beatCount: number;
}

export interface ConflictNesting {
  conflictId: string;
  parentConflictId: string;
  /** Child's tagged span lies within the parent's first..last tag;
   *  null when either side is untagged. */
  spanInsideParent: boolean | null;
  /** Share of the child's tagged sections inside the parent's span. */
  containment: number | null;
}

export interface ConflictHierarchy {
  rootIds: string[];
  /** Parent id names no declared conflict. */
  orphanIds: string[];
  /** Conflicts sitting on a parent cycle (depth is null for them
   *  and for anything hanging below them). */
  cycleIds: string[];
  childrenByParent: Record<string, string[]>;
  depthById: Record<string, number | null>;
  nesting: ConflictNesting[];
}

const buildHierarchy = (
  conflicts: readonly StoryConflict[],
  tracks: readonly ConflictTrack[],
): ConflictHierarchy => {
  const byId = new Map(conflicts.map((c) => [c.id, c]));
  const trackById = new Map(tracks.map((t) => [t.conflictId, t]));
  const childrenByParent: Record<string, string[]> = {};
  const rootIds: string[] = [];
  const orphanIds: string[] = [];
  for (const conflict of conflicts) {
    if (!conflict.parentConflictId) {
      rootIds.push(conflict.id);
    } else if (!byId.has(conflict.parentConflictId)) {
      orphanIds.push(conflict.id);
    } else {
      (childrenByParent[conflict.parentConflictId] ??= []).push(conflict.id);
    }
  }
  const cycleIds: string[] = [];
  const depthById: Record<string, number | null> = {};
  for (const conflict of conflicts) {
    const seen = new Set<string>();
    let cursor: StoryConflict | undefined = conflict;
    let depth = 0;
    let cyclic = false;
    let broken = false;
    while (cursor && cursor.parentConflictId) {
      if (seen.has(cursor.id)) { cyclic = true; break; }
      seen.add(cursor.id);
      const parent: StoryConflict | undefined =
        byId.get(cursor.parentConflictId);
      if (!parent) { broken = true; break; }
      depth++;
      cursor = parent;
      if (seen.has(cursor.id)) { cyclic = true; break; }
    }
    if (cyclic && !cycleIds.includes(conflict.id)) {
      // Only conflicts actually on the loop are cycle members; a
      // conflict merely hanging below one gets null depth without
      // being named a member. Re-walk to find the loop itself.
      const path: string[] = [];
      let node: StoryConflict | undefined = conflict;
      while (node && !path.includes(node.id)) {
        path.push(node.id);
        node = node.parentConflictId
          ? byId.get(node.parentConflictId) : undefined;
      }
      if (node) {
        for (const id of path.slice(path.indexOf(node.id))) {
          if (!cycleIds.includes(id)) cycleIds.push(id);
        }
      }
    }
    depthById[conflict.id] = cyclic || broken ? null : depth;
  }
  const nesting: ConflictNesting[] = [];
  for (const conflict of conflicts) {
    if (!conflict.parentConflictId || !byId.has(conflict.parentConflictId)) {
      continue;
    }
    const child = trackById.get(conflict.id);
    const parent = trackById.get(conflict.parentConflictId);
    if (!child || !parent || child.taggedIndexes.length === 0
      || parent.taggedIndexes.length === 0) {
      nesting.push({
        conflictId: conflict.id,
        parentConflictId: conflict.parentConflictId,
        spanInsideParent: null,
        containment: null,
      });
      continue;
    }
    const lo = parent.taggedIndexes[0];
    const hi = parent.taggedIndexes[parent.taggedIndexes.length - 1];
    const inside = child.taggedIndexes.filter(
      (i) => i >= lo && i <= hi).length;
    nesting.push({
      conflictId: conflict.id,
      parentConflictId: conflict.parentConflictId,
      spanInsideParent: inside === child.taggedIndexes.length,
      containment: share(inside, child.taggedIndexes.length),
    });
  }
  return { rootIds, orphanIds, cycleIds, childrenByParent, depthById, nesting };
};

export interface StoryConflictAnalysis {
  conflictCount: number;
  activeConflictCount: number;
  sectionCount: number;
  /** Beats kept after pruning orphans. */
  beatCount: number;
  orphanBeatCount: number;
  taggedSectionCount: number;
  /** taggedSectionCount / sectionCount. */
  coverage: number;
  tracks: ConflictTrack[];
  sectionProfiles: ConflictSectionProfile[];
  /** Pairs sharing at least one tagged section, most shared first. */
  cooccurrence: ConflictCooccurrence[];
  concentration: ConflictConcentration;
  kindMix: ConflictMixEntry<ConflictKind>[];
  scaleMix: ConflictMixEntry<ConflictScale>[];
  statusMix: ConflictMixEntry<ConflictStatus>[];
  phaseMix: ConflictMixEntry<ConflictPhase>[];
  parties: ConflictPartyProfile[];
  hierarchy: ConflictHierarchy;
  /** Tagged, not declared resolved/abandoned, and not ending
   *  resolved — still open at the document's end, as tagged. */
  openAtEndIds: string[];
  /** Active conflicts whose last tag sits at least the dormant
   *  threshold of sections before the end. */
  dormantAtEndIds: string[];
  resolvedEndingIds: string[];
  climaxConflictCount: number;
  notes: ConflictDepthNote[];
}

export function analyzeStoryConflicts(
  conflicts: readonly StoryConflict[],
  beats: readonly ConflictBeat[],
  sections: readonly ConflictSectionRef[],
  options: AnalyzeConflictsOptions = {},
): StoryConflictAnalysis {
  const cleanConflicts = sanitizeStoryConflicts(conflicts);
  const sectionResult = sanitizeConflictSections(sections);
  const cleanSections = sectionResult.sections;
  const returnAbsent = Math.trunc(cleanOption(
    options.returnAbsentSections,
    DEFAULT_CONFLICT_RETURN_ABSENT_SECTIONS, 0));
  const epsilon = cleanOption(
    options.shapeEpsilon, DEFAULT_CONFLICT_SHAPE_EPSILON, 0);
  const dormantTrailing = Math.trunc(cleanOption(
    options.dormantTrailingSections,
    DEFAULT_CONFLICT_DORMANT_TRAILING_SECTIONS, 0));

  const pruned = pruneConflictBeats(
    sanitizeConflictBeats(beats),
    cleanConflicts.map((c) => c.id),
    cleanSections.map((s) => s.id));
  const sectionIndex = new Map(cleanSections.map((s, i) => [s.id, i]));
  const beatsByConflict = new Map<string, TrackBeat[]>();
  const beatsBySection = new Map<string, ConflictBeat[]>();
  for (const beat of pruned.beats) {
    const entry = { beat, index: sectionIndex.get(beat.sectionId) as number };
    const list = beatsByConflict.get(beat.conflictId) ?? [];
    list.push(entry);
    beatsByConflict.set(beat.conflictId, list);
    const sectionList = beatsBySection.get(beat.sectionId) ?? [];
    sectionList.push(beat);
    beatsBySection.set(beat.sectionId, sectionList);
  }
  for (const list of beatsByConflict.values()) {
    list.sort((a, b) => a.index - b.index);
  }

  const tracks = cleanConflicts.map((conflict) => buildTrack(
    conflict,
    beatsByConflict.get(conflict.id) ?? [],
    cleanSections,
    returnAbsent,
    epsilon));
  const trackById = new Map(tracks.map((t) => [t.conflictId, t]));
  const conflictOrder = new Map(cleanConflicts.map((c, i) => [c.id, i]));
  const kindById = new Map(cleanConflicts.map((c) => [c.id, c.kind]));

  const sectionProfiles: ConflictSectionProfile[] = cleanSections.map(
    (section, index) => {
      const here = [...(beatsBySection.get(section.id) ?? [])].sort(
        (a, b) => (conflictOrder.get(a.conflictId) ?? 0)
          - (conflictOrder.get(b.conflictId) ?? 0));
      const intensities = here
        .map((b) => b.intensity)
        .filter((v): v is number => v !== null);
      return {
        sectionId: section.id,
        sectionIndex: index,
        title: section.title,
        chapterId: section.chapterId,
        kind: section.kind,
        conflictIds: here.map((b) => b.conflictId),
        beatCount: here.length,
        foregroundCount: here.filter((b) => b.prominence === 3).length,
        meanIntensity: intensities.length
          ? round2(
            intensities.reduce((a, v) => a + v, 0) / intensities.length)
          : null,
        maxIntensity: intensities.length
          ? Math.max(...intensities) : null,
        totalCost: here.reduce((sum, b) => sum + (b.cost ?? 0), 0),
        irreversibleCount: here.filter((b) => b.irreversible).length,
        phasesPresent: CONFLICT_PHASES.filter(
          (p) => here.some((b) => b.phase === p)),
        kindsPresent: CONFLICT_KINDS.filter(
          (k) => here.some((b) => kindById.get(b.conflictId) === k)),
      };
    });

  const cooccurrence: ConflictCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i++) {
    for (let j = i + 1; j < tracks.length; j++) {
      const a = tracks[i];
      const b = tracks[j];
      if (a.beatCount === 0 || b.beatCount === 0) continue;
      const bSet = new Set(b.taggedSectionIds);
      const shared = a.taggedSectionIds.filter((id) => bSet.has(id));
      if (shared.length === 0) continue;
      const union = a.beatCount + b.beatCount - shared.length;
      cooccurrence.push({
        conflictAId: a.conflictId,
        conflictBId: b.conflictId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        unionCount: union,
        jaccard: share(shared.length, union),
        relation: shared.length === a.beatCount
          && shared.length === b.beatCount ? "identical"
          : shared.length === b.beatCount ? "a-contains-b"
          : shared.length === a.beatCount ? "b-contains-a"
          : "overlapping",
        firstSharedSectionId: shared[0],
      });
    }
  }
  cooccurrence.sort((x, y) =>
    y.sharedCount - x.sharedCount
    || y.jaccard - x.jaccard
    || x.conflictAId.localeCompare(y.conflictAId)
    || x.conflictBId.localeCompare(y.conflictBId));

  const partyMap = new Map<string, ConflictPartyProfile>();
  for (const conflict of cleanConflicts) {
    const sides: [string[], "sideACount" | "sideBCount"][] = [
      [conflict.sideA.characterIds, "sideACount"],
      [conflict.sideB.characterIds, "sideBCount"],
    ];
    const involved = new Set<string>();
    for (const [ids, field] of sides) {
      for (const id of ids) {
        let party = partyMap.get(id);
        if (!party) {
          party = {
            characterId: id, conflictIds: [], sideACount: 0,
            sideBCount: 0, bothSidesConflictIds: [], beatCount: 0,
          };
          partyMap.set(id, party);
        }
        party[field]++;
        if (!involved.has(id)) {
          involved.add(id);
          party.conflictIds.push(conflict.id);
          party.beatCount += trackById.get(conflict.id)?.beatCount ?? 0;
        }
      }
    }
    for (const id of conflictSharedPartyIds(conflict)) {
      partyMap.get(id)?.bothSidesConflictIds.push(conflict.id);
    }
  }
  const parties = [...partyMap.values()].sort((a, b) =>
    b.conflictIds.length - a.conflictIds.length
    || b.beatCount - a.beatCount
    || a.characterId.localeCompare(b.characterId));

  const hierarchy = buildHierarchy(cleanConflicts, tracks);
  const openAtEndIds = tracks
    .filter((t) => t.beatCount > 0 && t.ending !== "resolved"
      && t.status !== "resolved" && t.status !== "abandoned")
    .map((t) => t.conflictId);
  const dormantAtEndIds = tracks
    .filter((t) => t.status === "active" && t.beatCount > 0
      && t.trailingAbsence >= dormantTrailing)
    .map((t) => t.conflictId);
  const resolvedEndingIds = tracks
    .filter((t) => t.ending === "resolved")
    .map((t) => t.conflictId);

  const notes: ConflictDepthNote[] = [];
  const push = (
    code: string,
    severity: "warn" | "info",
    message: string,
    refId: string | null,
  ) => notes.push({ code, severity, message, refId });

  if (sectionResult.duplicateIds.length > 0) {
    push("duplicate-section-ids", "warn",
      `Section ids appear more than once (first kept): ${sectionResult.duplicateIds.join(", ")}.`,
      null);
  }
  if (pruned.pruned > 0) {
    push("orphan-beats-pruned", "warn",
      `${pruned.pruned} beat(s) pointed at deleted conflicts or sections and were left out of the analysis.`,
      null);
  }
  const nameGroups = new Map<string, string[]>();
  for (const conflict of cleanConflicts) {
    const key = conflictNameKey(conflict.name);
    (nameGroups.get(key) ?? nameGroups.set(key, []).get(key) as string[])
      .push(conflict.id);
  }
  for (const [key, ids] of nameGroups) {
    if (ids.length > 1) {
      push("duplicate-conflict-name", "warn",
        `${ids.length} conflicts share the name "${key}" (${ids.join(", ")}); beats stay attached by id.`,
        ids[0]);
    }
  }
  for (const conflict of cleanConflicts) {
    const track = trackById.get(conflict.id) as ConflictTrack;
    if (track.beatCount === 0 && conflict.status !== "abandoned") {
      push("conflict-untagged", "info",
        `"${conflict.name}" is declared but tagged in no section.`,
        conflict.id);
    }
    if ((!conflict.sideA.label || !conflict.sideB.label)
      && conflict.status !== "abandoned") {
      push("conflict-side-undeclared", "info",
        `"${conflict.name}" has a side with no label; the opposition reads one-sided until it is named.`,
        conflict.id);
    }
    if (track.sharedPartyIds.length > 0) {
      push("conflict-shared-party", "info",
        `"${conflict.name}" has the same party on both sides (${track.sharedPartyIds.join(", ")}), as an internal conflict would.`,
        conflict.id);
    }
    if (conflict.status === "resolved"
      && track.resolvedSectionIds.length === 0 && track.beatCount > 0) {
      push("conflict-resolved-without-beat", "info",
        `"${conflict.name}" is declared resolved, but no beat is tagged resolved.`,
        conflict.id);
    }
    if ((conflict.status === "active" || conflict.status === "planned")
      && track.ending === "resolved") {
      push("conflict-ending-resolved-status-open", "info",
        `"${conflict.name}" ends on a resolved beat while its declared status is ${conflict.status}.`,
        conflict.id);
    }
    if (track.climaxSectionIds.length > 0 && !track.settledAfterClimax) {
      push("conflict-climax-unsettled", "info",
        `"${conflict.name}" reaches a climax with no fallout or resolved beat after it.`,
        conflict.id);
    }
    if (track.reopenedAfterResolved) {
      push("conflict-reopened-after-resolved", "info",
        `"${conflict.name}" reopens after a resolved beat.`,
        conflict.id);
    }
    if (dormantAtEndIds.includes(conflict.id)) {
      push("conflict-dormant-at-end", "info",
        `"${conflict.name}" is active but last tagged ${track.trailingAbsence} section(s) before the end.`,
        conflict.id);
    }
  }
  for (const id of hierarchy.orphanIds) {
    push("conflict-parent-missing", "warn",
      `"${trackById.get(id)?.name ?? id}" names a parent conflict that is not declared.`,
      id);
  }
  if (hierarchy.cycleIds.length > 0) {
    push("conflict-parent-cycle", "warn",
      `Parent links form a cycle (${hierarchy.cycleIds.join(", ")}); depth is left unset for those conflicts.`,
      hierarchy.cycleIds[0]);
  }

  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  return {
    conflictCount: cleanConflicts.length,
    activeConflictCount: cleanConflicts
      .filter((c) => c.status === "active").length,
    sectionCount: cleanSections.length,
    beatCount: pruned.beats.length,
    orphanBeatCount: pruned.pruned,
    taggedSectionCount,
    coverage: share(taggedSectionCount, cleanSections.length),
    tracks,
    sectionProfiles,
    cooccurrence,
    concentration: conflictConcentration(tracks),
    kindMix: mixOf(cleanConflicts.map((c) => c.kind), CONFLICT_KINDS),
    scaleMix: mixOf(cleanConflicts.map((c) => c.scale), CONFLICT_SCALES),
    statusMix: mixOf(cleanConflicts.map((c) => c.status), CONFLICT_STATUSES),
    phaseMix: mixOf(pruned.beats.map((b) => b.phase), CONFLICT_PHASES),
    parties,
    hierarchy,
    openAtEndIds,
    dormantAtEndIds,
    resolvedEndingIds,
    climaxConflictCount: tracks
      .filter((t) => t.climaxSectionIds.length > 0).length,
    notes,
  };
}

export function conflictTrackFor(
  analysis: StoryConflictAnalysis,
  conflictId: string,
): ConflictTrack | null {
  return analysis.tracks.find((t) => t.conflictId === conflictId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export interface ConflictGroupProfile {
  /** Chapter id or kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  taggedSectionCount: number;
  /** Beat count per conflict id (only conflicts beaten in this group). */
  conflictCounts: Record<string, number>;
  /** Conflicts tied for the highest count here; empty when untagged. */
  dominantConflictIds: string[];
  meanIntensity: number | null;
  maxIntensity: number | null;
}

/** Conflict presence grouped by chapter or by section kind, in
 *  first-appearance order of the groups. */
export function conflictGroupProfiles(
  conflicts: readonly StoryConflict[],
  beats: readonly ConflictBeat[],
  sections: readonly ConflictSectionRef[],
  groupBy: "chapter" | "kind",
): ConflictGroupProfile[] {
  const cleanConflicts = sanitizeStoryConflicts(conflicts);
  const conflictIds = new Set(cleanConflicts.map((c) => c.id));
  const beatsBySection = new Map<string, ConflictBeat[]>();
  for (const beat of sanitizeConflictBeats(beats)) {
    if (!conflictIds.has(beat.conflictId)) continue;
    const list = beatsBySection.get(beat.sectionId) ?? [];
    list.push(beat);
    beatsBySection.set(beat.sectionId, list);
  }
  interface GroupAcc extends ConflictGroupProfile {
    intensities: number[];
  }
  const groups = new Map<string, GroupAcc>();
  for (const section of sanitizeConflictSections(sections).sections) {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId, sectionCount: 0, taggedSectionCount: 0,
        conflictCounts: {}, dominantConflictIds: [],
        meanIntensity: null, maxIntensity: null, intensities: [],
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = beatsBySection.get(section.id) ?? [];
    if (here.length > 0) {
      group.taggedSectionCount++;
      for (const beat of here) {
        group.conflictCounts[beat.conflictId] =
          (group.conflictCounts[beat.conflictId] ?? 0) + 1;
        if (beat.intensity !== null) group.intensities.push(beat.intensity);
      }
    }
  }
  return [...groups.values()].map(({ intensities, ...group }) => {
    const counts = Object.values(group.conflictCounts);
    if (counts.length) {
      const max = Math.max(...counts);
      group.dominantConflictIds = cleanConflicts
        .map((c) => c.id)
        .filter((id) => group.conflictCounts[id] === max);
    }
    group.meanIntensity = intensities.length
      ? round2(intensities.reduce((a, v) => a + v, 0) / intensities.length)
      : null;
    group.maxIntensity = intensities.length
      ? Math.max(...intensities) : null;
    return group;
  });
}

export interface ConflictDepthInput {
  conflicts: readonly StoryConflict[];
  beats: readonly ConflictBeat[];
  sections: readonly ConflictSectionRef[];
  options?: AnalyzeConflictsOptions;
}

export interface ConflictDepthReport {
  headline: {
    conflictCount: number;
    activeConflictCount: number;
    partyCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    topConflictId: string | null;
    topShare: number;
    effectiveConflictCount: number;
    /** Conflicts ending on a resolved beat. */
    resolvedEndingCount: number;
    /** Tagged conflicts still open at the end, as declared/tagged. */
    openAtEndCount: number;
    climaxConflictCount: number;
  };
  analysis: StoryConflictAnalysis;
  byChapter: ConflictGroupProfile[];
  byKind: ConflictGroupProfile[];
  notes: ConflictDepthNote[];
}

export function buildConflictDepthReport(
  input: ConflictDepthInput,
): ConflictDepthReport {
  const analysis = analyzeStoryConflicts(
    input.conflicts, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      conflictCount: analysis.conflictCount,
      activeConflictCount: analysis.activeConflictCount,
      partyCount: analysis.parties.length,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      topConflictId: analysis.concentration.topConflictId,
      topShare: analysis.concentration.topShare,
      effectiveConflictCount:
        analysis.concentration.effectiveConflictCount,
      resolvedEndingCount: analysis.resolvedEndingIds.length,
      openAtEndCount: analysis.openAtEndIds.length,
      climaxConflictCount: analysis.climaxConflictCount,
    },
    analysis,
    byChapter: conflictGroupProfiles(
      input.conflicts, input.beats, input.sections, "chapter"),
    byKind: conflictGroupProfiles(
      input.conflicts, input.beats, input.sections, "kind"),
    notes: analysis.notes,
  };
}

export interface ConflictTrackDelta {
  conflictId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  spreadBefore: number;
  spreadAfter: number;
  presenceShapeBefore: ConflictPresenceShape;
  presenceShapeAfter: ConflictPresenceShape;
  intensityShapeBefore: ConflictIntensityShape;
  intensityShapeAfter: ConflictIntensityShape;
  shapeChanged: boolean;
  endingBefore: ConflictEnding;
  endingAfter: ConflictEnding;
  meanIntensityBefore: number | null;
  meanIntensityAfter: number | null;
}

export interface ConflictAnalysisComparison {
  /** Conflicts present in both snapshots, largest absolute beat
   *  change first. */
  deltas: ConflictTrackDelta[];
  addedConflictIds: string[];
  removedConflictIds: string[];
  /** Open at the end before, ending resolved after. */
  newlyResolvedIds: string[];
  /** Ending resolved before, no longer ending resolved after. */
  reopenedEndingIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareConflictAnalyses(
  before: StoryConflictAnalysis,
  after: StoryConflictAnalysis,
): ConflictAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.conflictId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.conflictId, t]));
  const deltas: ConflictTrackDelta[] = [];
  const newlyResolvedIds: string[] = [];
  const reopenedEndingIds: string[] = [];
  for (const [conflictId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(conflictId);
    if (!beforeTrack) continue;
    deltas.push({
      conflictId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      spreadBefore: beforeTrack.spread,
      spreadAfter: afterTrack.spread,
      presenceShapeBefore: beforeTrack.presenceShape,
      presenceShapeAfter: afterTrack.presenceShape,
      intensityShapeBefore: beforeTrack.intensityShape,
      intensityShapeAfter: afterTrack.intensityShape,
      shapeChanged:
        beforeTrack.presenceShape !== afterTrack.presenceShape
        || beforeTrack.intensityShape !== afterTrack.intensityShape,
      endingBefore: beforeTrack.ending,
      endingAfter: afterTrack.ending,
      meanIntensityBefore: beforeTrack.meanIntensity,
      meanIntensityAfter: afterTrack.meanIntensity,
    });
    if (beforeTrack.ending !== "resolved"
      && afterTrack.ending === "resolved") {
      newlyResolvedIds.push(conflictId);
    }
    if (beforeTrack.ending === "resolved"
      && afterTrack.ending !== "resolved") {
      reopenedEndingIds.push(conflictId);
    }
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta)
    || a.conflictId.localeCompare(b.conflictId));
  return {
    deltas,
    addedConflictIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedConflictIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    newlyResolvedIds: newlyResolvedIds.sort(),
    reopenedEndingIds: reopenedEndingIds.sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
  };
}
