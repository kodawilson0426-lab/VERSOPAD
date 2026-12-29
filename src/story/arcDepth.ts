// VersoPad wave16 lane3 — character arcs (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like themeDepth.ts / pacingDepth.ts /
// tensionMotif.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists arc
// definitions and beats and owns undo; views render these
// derivations.
//
// Deliberately distinct from its neighbours:
//   - tensionMotif.ts is writer-tagged TENSION per section (how taut
//     the scene feels). An arc beat here records where one CHARACTER
//     stands inside their own change — position toward their
//     declared end stance, and the internal pressure on them — which
//     can move opposite to scene tension (a quiet scene can be the
//     turn; a loud one can leave them exactly where they were).
//   - novelDepth.ts subplot threads track PLOT obligations
//     (introduced / resolved / abandoned). An arc here is a person:
//     want versus need, wound, flaw, starting and ending belief.
//     A subplot can resolve while its character does not change.
//   - themeDepth.ts records where an IDEA is present. An arc may
//     embody a theme (linkedThemeIds), but presence of the idea is
//     not movement of the person, so the two are never merged.
//   - lenses.ts structure beats place sections against a template.
//     Arc stages here are the writer's own tagging of this
//     character's journey; a stage appearing "late", twice, or out
//     of catalog order (a flashback, an echo) is reported as the
//     shape it is, never as an error against a template.
//
// Descriptive, never graded, and deliberately no composite "arc
// score": a flat arc that holds its ground, a fall, and a redemption
// are all structures, and no axis here ranks one above another.
// Each arc gets separate, inspectable derivations —
//   1. Declared shape: kind, status, and which of want / need /
//      wound / flaw / starting belief / ending belief / stakes the
//      writer has actually declared (a checklist, not a grade —
//      an arc declared in two lines may be fully intended).
//   2. Tagged beats per section: stage, movement, agency,
//      prominence, position (0 = the starting stance as introduced,
//      10 = fully at the declared end stance, whatever its moral
//      valence — a corruption arc rises toward its end exactly as a
//      redemption does), and internal pressure (0–10, optional).
//      Position and pressure are writer-tagged or absent; neither
//      is ever inferred from text, stage, or movement.
//   3. Trajectory derivations over the positioned beats in document
//      order: shape (flat / rising / falling / valley / peak /
//      oscillating / returning), net change, range, steps,
//      direction changes, turning points, distance still to the
//      declared end — beside spread, gaps, returns, runs, segment
//      balance, and stage / movement / agency mixes.
// Cross-arc derivations report co-occurrence (arcs sharing
// sections, with Jaccard overlap), per-character groupings (one
// person may carry several arcs), kind/status tables, and how
// concentrated tagging is across arcs (Shannon entropy).
//
// Heuristics, stated plainly: shape thresholds are documented in
// classifyArcShape and take an epsilon; segment balance splits
// sections into opening/middle/closing thirds by count; word share
// is reported only when every section carries a word count, so a
// partial count never silently reweights the document; stage
// "regressions" compare against the catalog order in ARC_STAGE_DEFS
// and exist to make flashbacks and echoes visible, not to fault
// them. English labels only; no text is read at all.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// arc data for locked private documents.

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

export interface ArcDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Arc/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: kind, status, stage, movement, agency                 */
/* ------------------------------------------------------------------ */

/** The broad shape of change the writer declares. Closed vocabulary
 *  so tables are comparable; "unspecified" is a legitimate arc, not
 *  a missing one. No kind ranks above another — a fall and a
 *  redemption are different instruments. */
export const ARC_KINDS = [
  "positive-change", "flat", "negative-change", "redemption",
  "corruption", "disillusionment", "maturation", "cyclical",
  "unspecified",
] as const;
export type ArcKind = (typeof ARC_KINDS)[number];

export interface ArcVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

export const ARC_KIND_DEFS: readonly ArcVocabDef<ArcKind>[] = [
  { id: "positive-change", name: "Positive change",
    description: "The character ends holding a truer or healthier stance than the one they started with." },
  { id: "flat", name: "Flat / steadfast",
    description: "The character's stance holds; the world or the people around them are what change." },
  { id: "negative-change", name: "Negative change",
    description: "The character ends worse off in stance than they started — a fall, broadly." },
  { id: "redemption", name: "Redemption",
    description: "The character moves from a damaging stance toward repair, at some cost." },
  { id: "corruption", name: "Corruption",
    description: "The character trades their starting stance away piece by piece, usually for the want." },
  { id: "disillusionment", name: "Disillusionment",
    description: "A believed-in stance collapses; what replaces it may be clearer, bleaker, or both." },
  { id: "maturation", name: "Maturation",
    description: "Growth in capacity and judgment rather than a reversal of belief — coming of age in any decade." },
  { id: "cyclical", name: "Cyclical",
    description: "The character returns near where they started, knowingly or not; the loop is the shape." },
  { id: "unspecified", name: "Unspecified",
    description: "The writer has not named the kind of change; beats still track normally." },
];

export function arcKindById(id: string): ArcVocabDef<ArcKind> | null {
  return ARC_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the arc stands as a piece of work. A filing state, not a
 *  judgment: "abandoned" arcs keep their beats and stay readable. */
export const ARC_STATUSES = [
  "planned", "active", "completed", "paused", "abandoned",
] as const;
export type ArcStatus = (typeof ARC_STATUSES)[number];

export const ARC_STATUS_DEFS: readonly ArcVocabDef<ArcStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared ahead of the drafting; beats may be sparse or absent." },
  { id: "active", name: "Active",
    description: "In play in the current draft." },
  { id: "completed", name: "Completed",
    description: "The writer considers the arc landed in this draft." },
  { id: "paused", name: "Paused",
    description: "Deliberately set aside for now; beats stay as tagged." },
  { id: "abandoned", name: "Abandoned",
    description: "Retired. Kept readable so its beats are not silently lost." },
];

export function arcStatusById(id: string): ArcVocabDef<ArcStatus> | null {
  return ARC_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Journey stage of one beat. The catalog order is a ruler for
 *  making sequence visible (see stage regressions), not a template
 *  an arc must follow: stages may repeat, skip, or return. */
export const ARC_STAGES = [
  "setup", "disruption", "resistance", "exploration", "midpoint",
  "crisis", "choice", "consequence", "resolution", "aftermath",
  "unspecified",
] as const;
export type ArcStage = (typeof ARC_STAGES)[number];

export const ARC_STAGE_DEFS: readonly ArcVocabDef<ArcStage>[] = [
  { id: "setup", name: "Setup",
    description: "The starting stance in its ordinary world — who they are before pressure." },
  { id: "disruption", name: "Disruption",
    description: "Something breaks the ordinary arrangement and the stance is put in play." },
  { id: "resistance", name: "Resistance",
    description: "The character defends the starting stance against the pressure to change." },
  { id: "exploration", name: "Exploration",
    description: "Trying on other ways of being, usually incompletely or at arm's length." },
  { id: "midpoint", name: "Midpoint",
    description: "A turn in understanding or commitment after which retreat gets harder." },
  { id: "crisis", name: "Crisis",
    description: "The stance fails under load; want and need can no longer both be served." },
  { id: "choice", name: "Choice",
    description: "The character actively chooses — the beat the arc has been bending toward." },
  { id: "consequence", name: "Consequence",
    description: "Living with what the choice cost or bought; the new stance is tested by results." },
  { id: "resolution", name: "Resolution",
    description: "The end stance is demonstrated under pressure, not merely declared." },
  { id: "aftermath", name: "Aftermath",
    description: "The settled shape of life after the change — or after refusing it." },
  { id: "unspecified", name: "Unspecified",
    description: "A beat the writer has not staged; it still counts for spread and position." },
];

export function arcStageById(id: string): ArcVocabDef<ArcStage> | null {
  return ARC_STAGE_DEFS.find((d) => d.id === id) ?? null;
}

/** Catalog rank of a stage (setup 0 … aftermath 9); null for
 *  "unspecified", which sits outside the order by design. */
export function arcStageRank(stage: ArcStage): number | null {
  return stage === "unspecified" ? null : ARC_STAGES.indexOf(stage);
}

/** What this beat does to the character's stance. Distinct from
 *  stage: a crisis-stage beat can still be a retreat, and a setup
 *  beat can already carry a cost. */
export const ARC_MOVEMENTS = [
  "advance", "retreat", "reversal", "test", "realization", "choice",
  "cost", "echo", "stasis", "unspecified",
] as const;
export type ArcMovement = (typeof ARC_MOVEMENTS)[number];

export const ARC_MOVEMENT_DEFS: readonly ArcVocabDef<ArcMovement>[] = [
  { id: "advance", name: "Advance",
    description: "Moves toward the end stance, however small the step." },
  { id: "retreat", name: "Retreat",
    description: "Falls back toward the starting stance under pressure." },
  { id: "reversal", name: "Reversal",
    description: "Direction flips: what looked settled comes undone, or the opposite." },
  { id: "test", name: "Test",
    description: "The current stance is put under load; the beat shows whether it holds." },
  { id: "realization", name: "Realization",
    description: "Understanding moves before behaviour does — seeing the wound, the lie, the need." },
  { id: "choice", name: "Choice",
    description: "A decision that commits the character; agency is the point of the beat." },
  { id: "cost", name: "Cost",
    description: "The price of the stance, old or new, is paid or made visible." },
  { id: "echo", name: "Echo",
    description: "An earlier moment rhymes with this one, showing distance travelled or its absence." },
  { id: "stasis", name: "Stasis",
    description: "Deliberately unchanged — the character holds, refuses, or is held in place." },
  { id: "unspecified", name: "Unspecified",
    description: "The writer has not named what the beat does." },
];

export function arcMovementById(
  id: string,
): ArcVocabDef<ArcMovement> | null {
  return ARC_MOVEMENT_DEFS.find((d) => d.id === id) ?? null;
}

/** How much the character drives this beat, as tagged. A passive
 *  beat is not a lesser beat — being acted upon is often the arc. */
export const ARC_AGENCIES = [
  "passive", "reactive", "proactive", "unspecified",
] as const;
export type ArcAgency = (typeof ARC_AGENCIES)[number];

export const ARC_AGENCY_DEFS: readonly ArcVocabDef<ArcAgency>[] = [
  { id: "passive", name: "Passive",
    description: "Things happen to the character; their stance is revealed by enduring." },
  { id: "reactive", name: "Reactive",
    description: "The character responds to pressure others or events applied." },
  { id: "proactive", name: "Proactive",
    description: "The character initiates; the beat happens because they chose it." },
  { id: "unspecified", name: "Unspecified",
    description: "Agency not tagged for this beat." },
];

export function arcAgencyById(id: string): ArcVocabDef<ArcAgency> | null {
  return ARC_AGENCY_DEFS.find((d) => d.id === id) ?? null;
}

export type ArcProminence = 1 | 2 | 3;
export const ARC_PROMINENCES: readonly ArcProminence[] = [1, 2, 3];

export const ARC_PROMINENCE_DEFS: readonly {
  prominence: ArcProminence; name: string; description: string;
}[] = [
  { prominence: 1, name: "Touch",
    description: "The arc is touched in passing — a glance, a habit, a line." },
  { prominence: 2, name: "Present",
    description: "The arc is visibly in play in this section." },
  { prominence: 3, name: "Foreground",
    description: "The section turns on this character's change." },
];

export function clampArcProminence(raw: unknown): ArcProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.round(raw);
  return n <= 1 ? 1 : n >= 3 ? 3 : 2;
}

/** Writer-tagged 0–10 scale shared by position and pressure.
 *  One decimal kept; null = not tagged (never read as zero). */
export function clampArcScale(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.round(Math.max(0, Math.min(10, raw)) * 10) / 10;
}

export const MAX_CHARACTER_ARCS = 200;
export const MAX_ARC_LINKS = 50;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_ARC_RETURN_ABSENT_SECTIONS = 2;
/** Default position movement (on the 0–10 scale) below which a
 *  trajectory reads as flat / a step reads as level. */
export const DEFAULT_ARC_SHAPE_EPSILON = 1;

/* ------------------------------------------------------------------ */
/* Arc definitions                                                     */
/* ------------------------------------------------------------------ */

/** The declared fields an arc may carry, in checklist order. */
export const ARC_DECLARED_FIELDS = [
  "want", "need", "wound", "flaw", "startingBelief", "endingBelief",
  "stakes",
] as const;
export type ArcDeclaredField = (typeof ARC_DECLARED_FIELDS)[number];

export interface CharacterArc {
  id: string;
  /** Opaque link to a codex/character record; "" when unlinked. */
  characterId: string;
  /** Display name of the character, as the writer writes it. */
  characterName: string;
  /** The writer's name for this arc ("Mara learns to stay"). */
  name: string;
  kind: ArcKind;
  status: ArcStatus;
  /** What the character consciously pursues. */
  want: string;
  /** What would actually repair or complete them, as declared. */
  need: string;
  /** The originating hurt the stance protects. */
  wound: string;
  /** The trait that keeps the starting stance in place. */
  flaw: string;
  /** The stance as introduced (position 0). */
  startingBelief: string;
  /** The stance the arc bends toward (position 10). For a flat arc
   *  this is the held stance demonstrated, not a different belief. */
  endingBelief: string;
  /** What is lost if the arc fails or is refused. */
  stakes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque links to themeDepth themes this arc embodies. */
  linkedThemeIds: string[];
  /** Opaque links to other character records bound up in the arc. */
  linkedCharacterIds: string[];
  createdAt: number;
  updatedAt: number;
}

const cleanIdList = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= MAX_ARC_LINKS) break;
  }
  return out;
};

/** Normalized name key for duplicate detection ("Mara" ~ " mara "). */
export const arcNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanKind = (raw: unknown): ArcKind =>
  ARC_KINDS.includes(raw as ArcKind) ? (raw as ArcKind) : "unspecified";
const cleanStatus = (raw: unknown): ArcStatus =>
  ARC_STATUSES.includes(raw as ArcStatus) ? (raw as ArcStatus) : "active";

/** Sanitize untrusted data. Null = unusable (no id, or neither an
 *  arc name nor a character name to show). Unknown kind becomes
 *  "unspecified" and unknown status "active": the declaration is
 *  the writer's signal, so a partial arc is kept, not dropped. */
export function sanitizeCharacterArc(raw: unknown): CharacterArc | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 160);
  const characterName = cleanText(raw.characterName, 120);
  if (!id || (!name && !characterName)) return null;
  return {
    id,
    characterId: cleanId(raw.characterId),
    characterName,
    name: name || characterName,
    kind: cleanKind(raw.kind),
    status: cleanStatus(raw.status),
    want: cleanText(raw.want, 500),
    need: cleanText(raw.need, 500),
    wound: cleanText(raw.wound, 500),
    flaw: cleanText(raw.flaw, 500),
    startingBelief: cleanText(raw.startingBelief, 500),
    endingBelief: cleanText(raw.endingBelief, 500),
    stakes: cleanText(raw.stakes, 500),
    colorToken: cleanText(raw.colorToken, 40),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds),
    linkedCharacterIds: cleanIdList(raw.linkedCharacterIds),
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeCharacterArcs(raw: unknown): CharacterArc[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, CharacterArc>();
  for (const item of raw) {
    const arc = sanitizeCharacterArc(item);
    if (arc) byId.set(arc.id, arc);
  }
  return [...byId.values()].slice(0, MAX_CHARACTER_ARCS);
}

/** Insert or replace an arc by id. Pure; invalid input is a no-op. */
export function upsertCharacterArc(
  arcs: readonly CharacterArc[],
  raw: unknown,
): { ok: boolean; arcs: CharacterArc[] } {
  const arc = sanitizeCharacterArc(raw);
  if (!arc) return { ok: false, arcs: [...arcs] };
  const rest = arcs.filter((a) => a.id !== arc.id);
  if (rest.length >= MAX_CHARACTER_ARCS) return { ok: false, arcs: [...arcs] };
  return { ok: true, arcs: [...rest, arc] };
}

/** Remove a definition. Its beats are not touched here — prune them
 *  with pruneArcBeats so the removal count stays visible. */
export function removeCharacterArc(
  arcs: readonly CharacterArc[],
  arcId: string,
): CharacterArc[] {
  return arcs.filter((a) => a.id !== arcId);
}

export function characterArcById(
  arcs: readonly CharacterArc[],
  arcId: string,
): CharacterArc | null {
  return arcs.find((a) => a.id === arcId) ?? null;
}

/** Which declared fields carry text, and which are still blank.
 *  A checklist for the writer's own eye — blank is allowed. */
export function arcDeclaredFields(arc: CharacterArc): {
  present: ArcDeclaredField[];
  missing: ArcDeclaredField[];
  /** present / 7, rounded to 4 places. */
  completeness: number;
} {
  const present = ARC_DECLARED_FIELDS.filter((f) => arc[f].length > 0);
  const missing = ARC_DECLARED_FIELDS.filter((f) => arc[f].length === 0);
  return {
    present: [...present],
    missing: [...missing],
    completeness: share(present.length, ARC_DECLARED_FIELDS.length),
  };
}

/** Substring search over name, character, and the declared fields,
 *  case-insensitive. Empty query returns every arc, in input order. */
export function searchCharacterArcs(
  arcs: readonly CharacterArc[],
  query: string,
): CharacterArc[] {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) return [...arcs];
  return arcs.filter((arc) => [
    arc.name, arc.characterName, arc.want, arc.need, arc.wound,
    arc.flaw, arc.startingBelief, arc.endingBelief, arc.stakes,
  ].some((field) => field.toLowerCase().includes(q)));
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface ArcSectionRef {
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

export function sanitizeArcSection(raw: unknown): ArcSectionRef | null {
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

export interface SanitizedArcSections {
  sections: ArcSectionRef[];
  /** Ids that appeared more than once; the first occurrence is kept,
   *  because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeArcSections(raw: unknown): SanitizedArcSections {
  if (!Array.isArray(raw)) return { sections: [], duplicateIds: [], dropped: 0 };
  const sections: ArcSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeArcSection(item);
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
export interface ArcSectionSource {
  id: string;
  title?: string;
  chapterId?: string | null;
  kind?: string;
}

export function arcSectionsFromSections(
  sections: readonly ArcSectionSource[],
  wordCounts: Readonly<Record<string, number>> = {},
): ArcSectionRef[] {
  return sanitizeArcSections(sections.map((section) => ({
    id: section.id,
    title: section.title ?? "",
    chapterId: section.chapterId ?? "",
    kind: section.kind ?? "",
    wordCount: wordCounts[section.id] ?? null,
  }))).sections;
}

/* ------------------------------------------------------------------ */
/* Arc beats (writer-tagged, one per arc per section)                  */
/* ------------------------------------------------------------------ */

export interface ArcBeat {
  arcId: string;
  sectionId: string;
  stage: ArcStage;
  movement: ArcMovement;
  agency: ArcAgency;
  prominence: ArcProminence;
  /** Where the character stands, 0 (starting stance) to 10 (fully
   *  at the declared end stance). Null = not positioned. */
  position: number | null;
  /** Internal pressure on the character, 0–10. Null = not tagged.
   *  Distinct from scene tension: pressure is on the stance. */
  pressure: number | null;
  /** Writer note ("she stays for the first time"). */
  note: string;
  /** Optional evidence excerpt the writer pinned to the beat. Stored
   *  as given (whitespace-collapsed); never searched or scored. */
  evidence: string;
  updatedAt: number;
}

const cleanStage = (raw: unknown): ArcStage =>
  ARC_STAGES.includes(raw as ArcStage) ? (raw as ArcStage) : "unspecified";
const cleanMovement = (raw: unknown): ArcMovement =>
  ARC_MOVEMENTS.includes(raw as ArcMovement)
    ? (raw as ArcMovement) : "unspecified";
const cleanAgency = (raw: unknown): ArcAgency =>
  ARC_AGENCIES.includes(raw as ArcAgency) ? (raw as ArcAgency) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no arc or section).
 *  Unknown vocabularies become "unspecified", a missing prominence
 *  becomes 2, and position/pressure clamp to 0–10 or stay null:
 *  the beat's existence is the writer's signal, so a partial beat
 *  is kept rather than dropped. */
export function sanitizeArcBeat(raw: unknown): ArcBeat | null {
  if (!isRecord(raw)) return null;
  const arcId = cleanId(raw.arcId);
  const sectionId = cleanId(raw.sectionId);
  if (!arcId || !sectionId) return null;
  return {
    arcId,
    sectionId,
    stage: cleanStage(raw.stage),
    movement: cleanMovement(raw.movement),
    agency: cleanAgency(raw.agency),
    prominence: clampArcProminence(raw.prominence) ?? 2,
    position: clampArcScale(raw.position),
    pressure: clampArcScale(raw.pressure),
    note: cleanText(raw.note, 280),
    evidence: cleanText(raw.evidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const arcBeatKey = (
  beat: Pick<ArcBeat, "arcId" | "sectionId">,
): string => `${beat.arcId}|${beat.sectionId}`;

/** Sanitize a list; one beat per arc+section, later record wins
 *  (it is the more recent edit). Order follows first appearance. */
export function sanitizeArcBeats(raw: unknown): ArcBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ArcBeat>();
  for (const item of raw) {
    const beat = sanitizeArcBeat(item);
    if (beat) byKey.set(arcBeatKey(beat), beat);
  }
  return [...byKey.values()];
}

/** Insert or replace one beat. Pure; invalid input is a no-op. */
export function upsertArcBeat(
  beats: readonly ArcBeat[],
  raw: unknown,
): { ok: boolean; beats: ArcBeat[] } {
  const beat = sanitizeArcBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const rest = beats.filter((b) => arcBeatKey(b) !== arcBeatKey(beat));
  return { ok: true, beats: [...rest, beat] };
}

export function removeArcBeat(
  beats: readonly ArcBeat[],
  arcId: string,
  sectionId: string,
): ArcBeat[] {
  return beats.filter(
    (b) => !(b.arcId === arcId && b.sectionId === sectionId));
}

/** The writer's beat for one arc in one section, or null. */
export function arcBeatFor(
  beats: readonly ArcBeat[],
  arcId: string,
  sectionId: string,
): ArcBeat | null {
  return beats.find(
    (b) => b.arcId === arcId && b.sectionId === sectionId) ?? null;
}

export function arcBeatsForArc(
  beats: readonly ArcBeat[],
  arcId: string,
): ArcBeat[] {
  return beats.filter((b) => b.arcId === arcId);
}

export function arcBeatsForSection(
  beats: readonly ArcBeat[],
  sectionId: string,
): ArcBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedArcBeats {
  beats: ArcBeat[];
  pruned: number;
  /** Pruned because the arc no longer exists. */
  orphanArcCount: number;
  /** Pruned because the section no longer exists. A beat missing
   *  both counts once, under orphanArcCount. */
  orphanSectionCount: number;
}

/** Drop beats pointing at deleted arcs/sections; reports counts. */
export function pruneArcBeats(
  beats: readonly ArcBeat[],
  arcIds: readonly string[],
  sectionIds: readonly string[],
): PrunedArcBeats {
  const arcs = new Set(arcIds);
  const sections = new Set(sectionIds);
  const kept: ArcBeat[] = [];
  let orphanArcCount = 0;
  let orphanSectionCount = 0;
  for (const beat of beats) {
    if (!arcs.has(beat.arcId)) { orphanArcCount++; continue; }
    if (!sections.has(beat.sectionId)) { orphanSectionCount++; continue; }
    kept.push(beat);
  }
  return {
    beats: kept,
    pruned: beats.length - kept.length,
    orphanArcCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Trajectory shape (descriptive catalog)                              */
/* ------------------------------------------------------------------ */

export type ArcShape =
  | "untracked" | "single-point" | "flat" | "rising" | "falling"
  | "valley" | "peak" | "oscillating" | "returning";

export const ARC_SHAPE_DEFS: readonly ArcVocabDef<ArcShape>[] = [
  { id: "untracked", name: "Untracked",
    description: "No positioned beats yet, so there is no trajectory to describe." },
  { id: "single-point", name: "Single point",
    description: "One positioned beat — a stance recorded once, movement not yet visible." },
  { id: "flat", name: "Flat",
    description: "Position stays within the epsilon band across every positioned beat." },
  { id: "rising", name: "Rising",
    description: "Ends materially nearer the declared end stance than it started, without a major reversal." },
  { id: "falling", name: "Falling",
    description: "Ends materially farther from the declared end stance than it started, without a major reversal." },
  { id: "valley", name: "Valley",
    description: "Drops away from the end stance, then climbs back past the drop — the dark-night shape." },
  { id: "peak", name: "Peak",
    description: "Climbs toward the end stance, then falls back — a height not held." },
  { id: "oscillating", name: "Oscillating",
    description: "Direction changes at least three times at material size — advance and retreat in alternation. One or two turns is a journey with setbacks, not oscillation." },
  { id: "returning", name: "Returning",
    description: "Excursions happen, but the character ends near where they started." },
];

export function arcShapeById(id: string): ArcVocabDef<ArcShape> | null {
  return ARC_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

/** Direction changes among material steps (|step| > epsilon / 2, so
 *  jitter inside the flat band does not manufacture turns). */
export function arcDirectionChanges(
  positions: readonly number[],
  epsilon: number = DEFAULT_ARC_SHAPE_EPSILON,
): number {
  let changes = 0;
  let lastSign = 0;
  for (let i = 1; i < positions.length; i++) {
    const step = positions[i] - positions[i - 1];
    if (Math.abs(step) <= epsilon / 2) continue;
    const sign = step > 0 ? 1 : -1;
    if (lastSign !== 0 && sign !== lastSign) changes++;
    lastSign = sign;
  }
  return changes;
}

/** Classify a position series (document order) into a shape.
 *  Thresholds, in order: 0 points untracked, 1 single-point;
 *  range within epsilon flat; three or more material direction
 *  changes oscillating; an interior low more than epsilon below
 *  both ends valley, an interior high more than epsilon above both
 *  ends peak; net movement beyond epsilon rising/falling; anything
 *  left — excursions that end near the start — returning. */
export function classifyArcShape(
  positions: readonly number[],
  epsilon: number = DEFAULT_ARC_SHAPE_EPSILON,
): ArcShape {
  const eps = Number.isFinite(epsilon) && epsilon >= 0
    ? epsilon : DEFAULT_ARC_SHAPE_EPSILON;
  if (positions.length === 0) return "untracked";
  if (positions.length === 1) return "single-point";
  const min = Math.min(...positions);
  const max = Math.max(...positions);
  if (max - min <= eps) return "flat";
  if (arcDirectionChanges(positions, eps) >= 3) return "oscillating";
  const first = positions[0];
  const last = positions[positions.length - 1];
  const interior = positions.slice(1, -1);
  if (interior.length > 0) {
    const innerMin = Math.min(...interior);
    const innerMax = Math.max(...interior);
    if (first - innerMin > eps && last - innerMin > eps) return "valley";
    if (innerMax - first > eps && innerMax - last > eps) return "peak";
  }
  if (last - first > eps) return "rising";
  if (first - last > eps) return "falling";
  return "returning";
}

export type ArcSegmentId = "opening" | "middle" | "closing";
export const ARC_SEGMENTS: readonly ArcSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third of the document a section index falls in, by count. */
export const arcSegmentOf = (index: number, sectionCount: number): 0 | 1 | 2 =>
  sectionCount <= 0 ? 0
    : Math.min(2, Math.floor((index / sectionCount) * 3)) as 0 | 1 | 2;

/* ------------------------------------------------------------------ */
/* Per-arc track                                                       */
/* ------------------------------------------------------------------ */

export interface ArcReturn {
  /** Section the arc reappears in. */
  sectionId: string;
  index: number;
  /** Whole sections with no beat before this reappearance. */
  absentSections: number;
}

export interface ArcRun {
  startIndex: number;
  endIndex: number;
  sectionIds: string[];
  length: number;
}

export interface ArcSegmentProfile {
  segment: ArcSegmentId;
  beatCount: number;
  /** Mean tagged position in this third; null when none positioned. */
  meanPosition: number | null;
  meanPressure: number | null;
}

export interface ArcTurningPoint {
  sectionId: string;
  index: number;
  position: number;
  kind: "peak" | "valley";
}

export interface ArcStageRegression {
  sectionId: string;
  index: number;
  stage: ArcStage;
  /** Furthest stage already seen before this beat. */
  afterStage: ArcStage;
}

export interface ArcPositionPoint {
  sectionId: string;
  index: number;
  /** Index / (sectionCount - 1), 0..1; 0 for a lone section. */
  documentPosition: number;
  position: number;
  pressure: number | null;
  stage: ArcStage;
  movement: ArcMovement;
}

export interface ArcMixEntry<T extends string> {
  id: T;
  beats: number;
  share: number;
}

export interface CharacterArcTrack {
  arcId: string;
  name: string;
  characterId: string;
  characterName: string;
  kind: ArcKind;
  status: ArcStatus;
  declaredPresent: ArcDeclaredField[];
  declaredMissing: ArcDeclaredField[];
  declaredCompleteness: number;
  beatCount: number;
  /** Beats / all valid beats in the document. */
  beatShare: number;
  /** Sections carrying a beat, in document order. */
  sectionIds: string[];
  /** beatCount / sectionCount. */
  spread: number;
  /** Share of document words in beat sections; null unless every
   *  section carries a word count. */
  wordShare: number | null;
  firstIndex: number | null;
  lastIndex: number | null;
  firstSectionId: string | null;
  lastSectionId: string | null;
  /** (lastIndex - firstIndex + 1) / sectionCount; 0 with no beats. */
  spanShare: number;
  /** Longest stretch of beatless sections between two beats. */
  longestGap: number;
  returns: ArcReturn[];
  runs: ArcRun[];
  longestRun: number;
  segments: ArcSegmentProfile[];
  stageMix: Array<ArcMixEntry<ArcStage>>;
  movementMix: Array<ArcMixEntry<ArcMovement>>;
  agencyMix: Array<ArcMixEntry<ArcAgency>>;
  /** Specified stages present, in catalog order. */
  presentStages: ArcStage[];
  /** Specified stages with no beat, in catalog order. Absence is
   *  reported, not faulted — many arcs skip stages on purpose. */
  absentStages: ArcStage[];
  stageCoverage: number;
  firstStage: ArcStage | null;
  lastStage: ArcStage | null;
  stageRegressions: ArcStageRegression[];
  /** A resolution or aftermath beat exists. */
  reachedResolution: boolean;
  prominenceCounts: Record<ArcProminence, number>;
  meanProminence: number | null;
  /** Positioned beats in document order (the trajectory). */
  points: ArcPositionPoint[];
  positionedBeats: number;
  unpositionedBeats: number;
  shape: ArcShape;
  firstPosition: number | null;
  lastPosition: number | null;
  /** last - first position; null with fewer than two points. */
  netChange: number | null;
  minPosition: number | null;
  maxPosition: number | null;
  positionRange: number | null;
  meanPosition: number | null;
  /** 10 - lastPosition: distance still to the declared end stance.
   *  Descriptive — an arc may intend to stop short, or refuse. */
  distanceToDeclaredEnd: number | null;
  stepsUp: number;
  stepsDown: number;
  stepsLevel: number;
  meanAbsStep: number | null;
  largestStep: {
    fromSectionId: string; toSectionId: string; delta: number;
  } | null;
  directionChanges: number;
  turningPoints: ArcTurningPoint[];
  pressureBeats: number;
  meanPressure: number | null;
  peakPressure: number | null;
  peakPressureSectionId: string | null;
  firstPressure: number | null;
  lastPressure: number | null;
  /** last - first pressure; null with fewer than two tagged. */
  pressureNetChange: number | null;
}

export interface AnalyzeArcsOptions {
  /** Absence (whole sections) that makes a reappearance a return. */
  returnAbsentSections?: number;
  /** Flat-band width for shape/step classification (0–10 scale). */
  shapeEpsilon?: number;
}

const mixOf = <T extends string>(
  values: readonly T[],
  catalog: readonly T[],
): Array<ArcMixEntry<T>> =>
  catalog
    .map((id) => ({
      id,
      beats: values.filter((v) => v === id).length,
      share: share(values.filter((v) => v === id).length, values.length),
    }))
    .filter((entry) => entry.beats > 0);

const meanOrNull = (values: readonly number[]): number | null =>
  values.length > 0
    ? round2(values.reduce((s, v) => s + v, 0) / values.length) : null;

/* ------------------------------------------------------------------ */
/* Whole-document analysis                                             */
/* ------------------------------------------------------------------ */

export interface ArcSectionProfile {
  sectionId: string;
  index: number;
  title: string;
  chapterId: string;
  kind: string;
  /** Arcs with a beat here, in arc-definition order. */
  arcIds: string[];
  beatCount: number;
  /** Mean tagged position across arcs here; null when none. */
  meanPosition: number | null;
  maxProminence: ArcProminence | null;
}

export interface ArcCooccurrence {
  arcIdA: string;
  arcIdB: string;
  sharedSections: number;
  sharedSectionIds: string[];
  /** shared / union of beat sections, 0..1. */
  jaccard: number;
}

export interface ArcConcentration {
  /** Shannon entropy (nats) over beat shares; 0 when untagged. */
  entropy: number;
  /** exp(entropy): the effective number of equally-tagged arcs. */
  effectiveArcCount: number;
  topArcId: string | null;
  topShare: number;
}

export function arcConcentration(
  tracks: readonly CharacterArcTrack[],
): ArcConcentration {
  const tagged = tracks.filter((t) => t.beatCount > 0);
  if (tagged.length === 0) {
    return { entropy: 0, effectiveArcCount: 0, topArcId: null, topShare: 0 };
  }
  const totalBeats = tagged.reduce((sum, t) => sum + t.beatCount, 0);
  let entropy = 0;
  for (const track of tagged) {
    // Exact share, not the rounded beatShare, so entropy is stable.
    const exact = track.beatCount / totalBeats;
    if (exact > 0) entropy -= exact * Math.log(exact);
  }
  const top = tagged.reduce((a, b) => (b.beatShare > a.beatShare ? b : a));
  return {
    entropy: round4(entropy),
    effectiveArcCount: round2(Math.exp(entropy)),
    topArcId: top.arcId,
    topShare: top.beatShare,
  };
}

export interface ArcCharacterProfile {
  /** characterId when linked, else the normalized character name. */
  characterKey: string;
  characterId: string;
  characterName: string;
  arcIds: string[];
  arcCount: number;
  beatCount: number;
  kinds: ArcKind[];
  statuses: ArcStatus[];
}

export interface CharacterArcAnalysis {
  arcCount: number;
  activeArcCount: number;
  sectionCount: number;
  /** Valid beats (known arc + known section). */
  beatCount: number;
  /** Beats dropped as dangling (unknown arc and/or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** taggedSectionCount / sectionCount. */
  coverage: number;
  untaggedSectionIds: string[];
  tracks: CharacterArcTrack[];
  sectionProfiles: ArcSectionProfile[];
  cooccurrences: ArcCooccurrence[];
  concentration: ArcConcentration;
  characters: ArcCharacterProfile[];
  byKind: Array<{ kind: ArcKind; arcs: number; beats: number }>;
  byStatus: Array<{ status: ArcStatus; arcs: number; beats: number }>;
  byShape: Array<{ shape: ArcShape; arcs: number }>;
  observations: string[];
  notes: ArcDepthNote[];
}

/** Analyze every arc against the sections in document order.
 *  Inputs are re-sanitized defensively; beats pointing at unknown
 *  arcs/sections are counted as dangling and excluded, never
 *  silently re-homed. Every derivation is descriptive. */
export function analyzeCharacterArcs(
  arcs: readonly CharacterArc[],
  beats: readonly ArcBeat[],
  sections: readonly ArcSectionRef[],
  options: AnalyzeArcsOptions = {},
): CharacterArcAnalysis {
  const cleanArcs = sanitizeCharacterArcs(arcs);
  const { sections: cleanSections, duplicateIds } =
    sanitizeArcSections(sections);
  const cleanBeats = sanitizeArcBeats(beats);
  const returnAbsent = Math.max(0, Math.trunc(
    options.returnAbsentSections ?? DEFAULT_ARC_RETURN_ABSENT_SECTIONS));
  const epsilon = Number.isFinite(options.shapeEpsilon) &&
      (options.shapeEpsilon as number) >= 0
    ? (options.shapeEpsilon as number) : DEFAULT_ARC_SHAPE_EPSILON;

  const arcIds = new Set(cleanArcs.map((a) => a.id));
  const sectionIndex = new Map(cleanSections.map((s, i) => [s.id, i]));
  const validBeats = cleanBeats.filter(
    (b) => arcIds.has(b.arcId) && sectionIndex.has(b.sectionId));
  const danglingBeatCount = cleanBeats.length - validBeats.length;
  const beatsByArc = new Map<string, ArcBeat[]>();
  for (const beat of validBeats) {
    const list = beatsByArc.get(beat.arcId) ?? [];
    list.push(beat);
    beatsByArc.set(beat.arcId, list);
  }
  for (const list of beatsByArc.values()) {
    list.sort((a, b) =>
      (sectionIndex.get(a.sectionId) as number) -
      (sectionIndex.get(b.sectionId) as number));
  }

  const allWordsKnown = cleanSections.length > 0 &&
    cleanSections.every((s) => s.wordCount !== null);
  const totalWords = allWordsKnown
    ? cleanSections.reduce((sum, s) => sum + (s.wordCount ?? 0), 0) : 0;

  const tracks: CharacterArcTrack[] = cleanArcs.map((arc) => {
    const arcBeats = beatsByArc.get(arc.id) ?? [];
    const indices = arcBeats.map(
      (b) => sectionIndex.get(b.sectionId) as number);
    const declared = arcDeclaredFields(arc);

    const returns: ArcReturn[] = [];
    let longestGap = 0;
    for (let i = 1; i < indices.length; i++) {
      const absent = indices[i] - indices[i - 1] - 1;
      longestGap = Math.max(longestGap, absent);
      if (absent >= returnAbsent && absent > 0) {
        returns.push({
          sectionId: arcBeats[i].sectionId,
          index: indices[i],
          absentSections: absent,
        });
      }
    }
    const runs: ArcRun[] = [];
    arcBeats.forEach((beat, i) => {
      const last = runs[runs.length - 1];
      if (last && indices[i] === last.endIndex + 1) {
        last.endIndex = indices[i];
        last.sectionIds.push(beat.sectionId);
        last.length += 1;
      } else {
        runs.push({
          startIndex: indices[i], endIndex: indices[i],
          sectionIds: [beat.sectionId], length: 1,
        });
      }
    });

    const segments: ArcSegmentProfile[] = ARC_SEGMENTS.map(
      (segment, seg) => {
        const here = arcBeats.filter(
          (_, i) => arcSegmentOf(indices[i], cleanSections.length) === seg);
        return {
          segment,
          beatCount: here.length,
          meanPosition: meanOrNull(here
            .map((b) => b.position)
            .filter((p): p is number => p !== null)),
          meanPressure: meanOrNull(here
            .map((b) => b.pressure)
            .filter((p): p is number => p !== null)),
        };
      });

    const specifiedStages = ARC_STAGES.filter((s) => s !== "unspecified");
    const presentStages = specifiedStages.filter(
      (s) => arcBeats.some((b) => b.stage === s));
    const stageRegressions: ArcStageRegression[] = [];
    let furthestRank = -1;
    let furthestStage: ArcStage | null = null;
    arcBeats.forEach((beat, i) => {
      const rank = arcStageRank(beat.stage);
      if (rank === null) return;
      if (rank < furthestRank && furthestStage !== null) {
        stageRegressions.push({
          sectionId: beat.sectionId, index: indices[i],
          stage: beat.stage, afterStage: furthestStage,
        });
      } else if (rank > furthestRank) {
        furthestRank = rank;
        furthestStage = beat.stage;
      }
    });

    const points: ArcPositionPoint[] = [];
    arcBeats.forEach((beat, i) => {
      if (beat.position === null) return;
      points.push({
        sectionId: beat.sectionId,
        index: indices[i],
        documentPosition: positionOf(indices[i], cleanSections.length),
        position: beat.position,
        pressure: beat.pressure,
        stage: beat.stage,
        movement: beat.movement,
      });
    });
    const positions = points.map((p) => p.position);
    let stepsUp = 0;
    let stepsDown = 0;
    let stepsLevel = 0;
    let largestStep: CharacterArcTrack["largestStep"] = null;
    const absSteps: number[] = [];
    for (let i = 1; i < points.length; i++) {
      const delta = round2(points[i].position - points[i - 1].position);
      absSteps.push(Math.abs(delta));
      if (delta > epsilon / 2) stepsUp++;
      else if (delta < -epsilon / 2) stepsDown++;
      else stepsLevel++;
      if (!largestStep || Math.abs(delta) > Math.abs(largestStep.delta)) {
        largestStep = {
          fromSectionId: points[i - 1].sectionId,
          toSectionId: points[i].sectionId,
          delta,
        };
      }
    }
    const turningPoints: ArcTurningPoint[] = [];
    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1].position;
      const here = points[i].position;
      const next = points[i + 1].position;
      if (here > prev && here > next) {
        turningPoints.push({
          sectionId: points[i].sectionId, index: points[i].index,
          position: here, kind: "peak",
        });
      } else if (here < prev && here < next) {
        turningPoints.push({
          sectionId: points[i].sectionId, index: points[i].index,
          position: here, kind: "valley",
        });
      }
    }

    const pressureBeats = arcBeats.filter((b) => b.pressure !== null);
    const peakBeat = pressureBeats.length > 0
      ? pressureBeats.reduce((a, b) =>
          ((b.pressure as number) > (a.pressure as number) ? b : a))
      : null;
    const prominenceCounts: Record<ArcProminence, number> = {
      1: 0, 2: 0, 3: 0,
    };
    for (const beat of arcBeats) prominenceCounts[beat.prominence]++;

    return {
      arcId: arc.id,
      name: arc.name,
      characterId: arc.characterId,
      characterName: arc.characterName,
      kind: arc.kind,
      status: arc.status,
      declaredPresent: declared.present,
      declaredMissing: declared.missing,
      declaredCompleteness: declared.completeness,
      beatCount: arcBeats.length,
      beatShare: share(arcBeats.length, validBeats.length),
      sectionIds: arcBeats.map((b) => b.sectionId),
      spread: share(arcBeats.length, cleanSections.length),
      wordShare: allWordsKnown && totalWords > 0
        ? share(indices.reduce(
            (sum, i) => sum + (cleanSections[i].wordCount ?? 0), 0),
            totalWords)
        : null,
      firstIndex: indices.length > 0 ? indices[0] : null,
      lastIndex: indices.length > 0 ? indices[indices.length - 1] : null,
      firstSectionId: arcBeats.length > 0 ? arcBeats[0].sectionId : null,
      lastSectionId: arcBeats.length > 0
        ? arcBeats[arcBeats.length - 1].sectionId : null,
      spanShare: indices.length > 0
        ? share(indices[indices.length - 1] - indices[0] + 1,
            cleanSections.length)
        : 0,
      longestGap,
      returns,
      runs,
      longestRun: runs.reduce((m, r) => Math.max(m, r.length), 0),
      segments,
      stageMix: mixOf(arcBeats.map((b) => b.stage), ARC_STAGES),
      movementMix: mixOf(arcBeats.map((b) => b.movement), ARC_MOVEMENTS),
      agencyMix: mixOf(arcBeats.map((b) => b.agency), ARC_AGENCIES),
      presentStages,
      absentStages: specifiedStages.filter(
        (s) => !presentStages.includes(s)),
      stageCoverage: share(presentStages.length, specifiedStages.length),
      firstStage: arcBeats.length > 0 ? arcBeats[0].stage : null,
      lastStage: arcBeats.length > 0
        ? arcBeats[arcBeats.length - 1].stage : null,
      stageRegressions,
      reachedResolution: arcBeats.some(
        (b) => b.stage === "resolution" || b.stage === "aftermath"),
      prominenceCounts,
      meanProminence: meanOrNull(arcBeats.map((b) => b.prominence)),
      points,
      positionedBeats: points.length,
      unpositionedBeats: arcBeats.length - points.length,
      shape: classifyArcShape(positions, epsilon),
      firstPosition: positions.length > 0 ? positions[0] : null,
      lastPosition: positions.length > 0
        ? positions[positions.length - 1] : null,
      netChange: positions.length >= 2
        ? round2(positions[positions.length - 1] - positions[0]) : null,
      minPosition: positions.length > 0 ? Math.min(...positions) : null,
      maxPosition: positions.length > 0 ? Math.max(...positions) : null,
      positionRange: positions.length > 0
        ? round2(Math.max(...positions) - Math.min(...positions)) : null,
      meanPosition: meanOrNull(positions),
      distanceToDeclaredEnd: positions.length > 0
        ? round2(10 - positions[positions.length - 1]) : null,
      stepsUp,
      stepsDown,
      stepsLevel,
      meanAbsStep: meanOrNull(absSteps),
      largestStep,
      directionChanges: arcDirectionChanges(positions, epsilon),
      turningPoints,
      pressureBeats: pressureBeats.length,
      meanPressure: meanOrNull(
        pressureBeats.map((b) => b.pressure as number)),
      peakPressure: peakBeat ? peakBeat.pressure : null,
      peakPressureSectionId: peakBeat ? peakBeat.sectionId : null,
      firstPressure: pressureBeats.length > 0
        ? pressureBeats[0].pressure : null,
      lastPressure: pressureBeats.length > 0
        ? pressureBeats[pressureBeats.length - 1].pressure : null,
      pressureNetChange: pressureBeats.length >= 2
        ? round2((pressureBeats[pressureBeats.length - 1].pressure as number) -
            (pressureBeats[0].pressure as number))
        : null,
    };
  });

  const sectionProfiles: ArcSectionProfile[] = cleanSections.map(
    (section, index) => {
      const here = validBeats.filter((b) => b.sectionId === section.id);
      const arcOrder = new Map(cleanArcs.map((a, i) => [a.id, i]));
      const arcIdsHere = [...new Set(here.map((b) => b.arcId))]
        .sort((a, b) => (arcOrder.get(a) as number) - (arcOrder.get(b) as number));
      return {
        sectionId: section.id,
        index,
        title: section.title,
        chapterId: section.chapterId,
        kind: section.kind,
        arcIds: arcIdsHere,
        beatCount: here.length,
        meanPosition: meanOrNull(here
          .map((b) => b.position)
          .filter((p): p is number => p !== null)),
        maxProminence: here.length > 0
          ? (Math.max(...here.map((b) => b.prominence)) as ArcProminence)
          : null,
      };
    });

  const cooccurrences: ArcCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i++) {
    for (let j = i + 1; j < tracks.length; j++) {
      const a = new Set(tracks[i].sectionIds);
      const b = new Set(tracks[j].sectionIds);
      const shared = tracks[i].sectionIds.filter((id) => b.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...a, ...b]).size;
      cooccurrences.push({
        arcIdA: tracks[i].arcId,
        arcIdB: tracks[j].arcId,
        sharedSections: shared.length,
        sharedSectionIds: shared,
        jaccard: share(shared.length, union),
      });
    }
  }
  cooccurrences.sort((x, y) =>
    y.sharedSections - x.sharedSections ||
    x.arcIdA.localeCompare(y.arcIdA) || x.arcIdB.localeCompare(y.arcIdB));

  const characterMap = new Map<string, ArcCharacterProfile>();
  for (const arc of cleanArcs) {
    const key = arc.characterId ||
      `name:${arcNameKey(arc.characterName || arc.name)}`;
    let profile = characterMap.get(key);
    if (!profile) {
      profile = {
        characterKey: key,
        characterId: arc.characterId,
        characterName: arc.characterName || arc.name,
        arcIds: [], arcCount: 0, beatCount: 0, kinds: [], statuses: [],
      };
      characterMap.set(key, profile);
    }
    profile.arcIds.push(arc.id);
    profile.arcCount += 1;
    profile.beatCount += tracks.find((t) => t.arcId === arc.id)?.beatCount ?? 0;
    if (!profile.kinds.includes(arc.kind)) profile.kinds.push(arc.kind);
    if (!profile.statuses.includes(arc.status)) {
      profile.statuses.push(arc.status);
    }
  }

  const tally = <T extends string>(
    catalog: readonly T[],
    keyOf: (arc: CharacterArc) => T,
  ): Array<{ id: T; arcs: number; beats: number }> =>
    catalog
      .map((id) => ({
        id,
        arcs: cleanArcs.filter((a) => keyOf(a) === id).length,
        beats: tracks
          .filter((t) => cleanArcs.find((a) => a.id === t.arcId) &&
            keyOf(cleanArcs.find((a) => a.id === t.arcId) as CharacterArc) === id)
          .reduce((sum, t) => sum + t.beatCount, 0),
      }))
      .filter((entry) => entry.arcs > 0);

  const notes: ArcDepthNote[] = [];
  const observations: string[] = [];
  if (duplicateIds.length > 0) {
    notes.push({
      code: "arc-duplicate-section-ids", severity: "warn", refId: null,
      message: `Section id(s) ${duplicateIds.join(", ")} appeared more than once; the first occurrence was kept.`,
    });
  }
  if (danglingBeatCount > 0) {
    notes.push({
      code: "arc-dangling-beats", severity: "warn", refId: null,
      message: `${danglingBeatCount} beat(s) point at an unknown arc or section and were excluded; pruneArcBeats removes them visibly.`,
    });
  }
  for (const track of tracks) {
    if (track.beatCount === 0) {
      notes.push({
        code: "arc-no-beats", severity: "info", refId: track.arcId,
        message: `“${track.name}” is declared (${track.status}) with no tagged beats yet.`,
      });
    }
    if (track.status === "completed" && track.beatCount > 0 &&
        !track.reachedResolution) {
      notes.push({
        code: "arc-completed-without-resolution", severity: "info",
        refId: track.arcId,
        message: `“${track.name}” is marked completed but has no resolution or aftermath beat; the landing may be untagged rather than unwritten.`,
      });
    }
    if (track.stageRegressions.length > 0) {
      notes.push({
        code: "arc-stage-regressions", severity: "info",
        refId: track.arcId,
        message: `“${track.name}” returns to an earlier stage ${track.stageRegressions.length} time(s) — flashback, echo, or a second pass through the journey.`,
      });
    }
    if (track.unpositionedBeats > 0 && track.positionedBeats > 0) {
      notes.push({
        code: "arc-partial-positions", severity: "info",
        refId: track.arcId,
        message: `“${track.name}” has ${track.unpositionedBeats} beat(s) without a tagged position; its trajectory rests on the ${track.positionedBeats} positioned one(s).`,
      });
    }
  }
  const taggedSectionCount = sectionProfiles.filter(
    (p) => p.beatCount > 0).length;
  if (cleanArcs.length === 0) {
    observations.push(
      "No character arcs are declared yet, so there is no change to track.");
  } else if (cleanSections.length === 0) {
    observations.push(
      `${cleanArcs.length} arc(s) declared, but no sections were supplied to tag beats against.`);
  } else {
    observations.push(
      `${cleanArcs.length} arc(s) across ${cleanSections.length} section(s); ` +
      `${validBeats.length} beat(s) tagged, covering ${taggedSectionCount} section(s).`);
    const shaped = tracks.filter((t) => t.positionedBeats >= 2);
    if (shaped.length > 0) {
      observations.push(
        "Trajectories: " + shaped.map((t) =>
          `“${t.name}” ${t.shape} (${t.firstPosition} → ${t.lastPosition})`,
        ).join("; ") + ".");
    }
    const widest = tracks.reduce<CharacterArcTrack | null>(
      (best, t) => (t.spread > (best?.spread ?? -1) ? t : best), null);
    if (widest && widest.beatCount > 0) {
      observations.push(
        `Widest spread is “${widest.name}”, beaten in ${widest.beatCount} of ` +
        `${cleanSections.length} sections.`);
    }
  }

  return {
    arcCount: cleanArcs.length,
    activeArcCount: cleanArcs.filter((a) => a.status === "active").length,
    sectionCount: cleanSections.length,
    beatCount: validBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, cleanSections.length),
    untaggedSectionIds: sectionProfiles
      .filter((p) => p.beatCount === 0).map((p) => p.sectionId),
    tracks,
    sectionProfiles,
    cooccurrences,
    concentration: arcConcentration(tracks),
    characters: [...characterMap.values()],
    byKind: tally(ARC_KINDS, (a) => a.kind)
      .map((e) => ({ kind: e.id, arcs: e.arcs, beats: e.beats })),
    byStatus: tally(ARC_STATUSES, (a) => a.status)
      .map((e) => ({ status: e.id, arcs: e.arcs, beats: e.beats })),
    byShape: ARC_SHAPE_DEFS
      .map((def) => ({
        shape: def.id,
        arcs: tracks.filter((t) => t.shape === def.id).length,
      }))
      .filter((entry) => entry.arcs > 0),
    observations,
    notes,
  };
}

export function characterArcTrackFor(
  analysis: CharacterArcAnalysis,
  arcId: string,
): CharacterArcTrack | null {
  return analysis.tracks.find((t) => t.arcId === arcId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, combined report, comparison                         */
/* ------------------------------------------------------------------ */

export interface ArcGroupProfile {
  /** Chapter id or kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  taggedSectionCount: number;
  /** Beat count per arc id (only arcs beaten in this group). */
  arcCounts: Record<string, number>;
  /** Arcs tied for the highest count here; empty when untagged. */
  dominantArcIds: string[];
}

/** Arc presence grouped by chapter or by section kind, in
 *  first-appearance order of the groups. */
export function arcGroupProfiles(
  arcs: readonly CharacterArc[],
  beats: readonly ArcBeat[],
  sections: readonly ArcSectionRef[],
  groupBy: "chapter" | "kind",
): ArcGroupProfile[] {
  const cleanArcs = sanitizeCharacterArcs(arcs);
  const arcIds = new Set(cleanArcs.map((a) => a.id));
  const beatsBySection = new Map<string, Set<string>>();
  for (const beat of sanitizeArcBeats(beats)) {
    if (!arcIds.has(beat.arcId)) continue;
    let set = beatsBySection.get(beat.sectionId);
    if (!set) { set = new Set(); beatsBySection.set(beat.sectionId, set); }
    set.add(beat.arcId);
  }
  const groups = new Map<string, ArcGroupProfile>();
  for (const section of sanitizeArcSections(sections).sections) {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId, sectionCount: 0, taggedSectionCount: 0,
        arcCounts: {}, dominantArcIds: [],
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = beatsBySection.get(section.id);
    if (here && here.size > 0) {
      group.taggedSectionCount++;
      for (const arcId of here) {
        group.arcCounts[arcId] = (group.arcCounts[arcId] ?? 0) + 1;
      }
    }
  }
  for (const group of groups.values()) {
    const counts = Object.values(group.arcCounts);
    if (counts.length) {
      const max = Math.max(...counts);
      group.dominantArcIds = cleanArcs
        .map((a) => a.id)
        .filter((id) => group.arcCounts[id] === max);
    }
  }
  return [...groups.values()];
}

export interface ArcDepthInput {
  arcs: readonly CharacterArc[];
  beats: readonly ArcBeat[];
  sections: readonly ArcSectionRef[];
  options?: AnalyzeArcsOptions;
}

export interface ArcDepthReport {
  headline: {
    arcCount: number;
    activeArcCount: number;
    characterCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    topArcId: string | null;
    topShare: number;
    effectiveArcCount: number;
    /** Arcs with a resolution/aftermath beat. */
    landedArcCount: number;
  };
  analysis: CharacterArcAnalysis;
  byChapter: ArcGroupProfile[];
  byKind: ArcGroupProfile[];
  notes: ArcDepthNote[];
}

export function buildArcDepthReport(input: ArcDepthInput): ArcDepthReport {
  const analysis = analyzeCharacterArcs(
    input.arcs, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      arcCount: analysis.arcCount,
      activeArcCount: analysis.activeArcCount,
      characterCount: analysis.characters.length,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      topArcId: analysis.concentration.topArcId,
      topShare: analysis.concentration.topShare,
      effectiveArcCount: analysis.concentration.effectiveArcCount,
      landedArcCount: analysis.tracks.filter(
        (t) => t.reachedResolution).length,
    },
    analysis,
    byChapter: arcGroupProfiles(
      input.arcs, input.beats, input.sections, "chapter"),
    byKind: arcGroupProfiles(input.arcs, input.beats, input.sections, "kind"),
    notes: analysis.notes,
  };
}

export interface ArcTrackDelta {
  arcId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  spreadBefore: number;
  spreadAfter: number;
  shapeBefore: ArcShape;
  shapeAfter: ArcShape;
  shapeChanged: boolean;
  lastPositionBefore: number | null;
  lastPositionAfter: number | null;
}

export interface ArcAnalysisComparison {
  /** Arcs present in both snapshots, largest absolute change first. */
  deltas: ArcTrackDelta[];
  addedArcIds: string[];
  removedArcIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareArcAnalyses(
  before: CharacterArcAnalysis,
  after: CharacterArcAnalysis,
): ArcAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.arcId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.arcId, t]));
  const deltas: ArcTrackDelta[] = [];
  for (const [arcId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(arcId);
    if (!beforeTrack) continue;
    deltas.push({
      arcId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      spreadBefore: beforeTrack.spread,
      spreadAfter: afterTrack.spread,
      shapeBefore: beforeTrack.shape,
      shapeAfter: afterTrack.shape,
      shapeChanged: beforeTrack.shape !== afterTrack.shape,
      lastPositionBefore: beforeTrack.lastPosition,
      lastPositionAfter: afterTrack.lastPosition,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.arcId.localeCompare(b.arcId));
  return {
    deltas,
    addedArcIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedArcIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
  };
}
