// VersoPad wave26 lane3 — climax / turning-point depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like revealDepth.ts / endingDepth.ts /
// arcDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists climax
// definitions and beats and owns undo; views render these
// derivations.
//
// A climax here is a writer-declared PEAK: the confrontation,
// choice, reversal, or quiet turn the surrounding material builds
// toward and releases from. The definition records what is at
// stake, the choice the peak forces, what it costs and whom, the
// reversal it turns on, where the writer means it to sit
// (targetPosition), and which threads are still unresolved when it
// arrives. Writer-tagged beats record where pressure actually
// moves in the draft: escalation, complication, point of no
// return, confrontation, choice, reversal, false peak, peak,
// release, fallout, quiet aftermath, echo. Each beat also records,
// as the writer judges it, the pressure after the beat, the state
// of any choice there, whether a cost is threatened / paid /
// deferred / avoided, who is present, and which threads are open
// in that section — so the threads still unresolved AT the peak
// are read off the peak beats' own tags. Nothing is inferred from
// manuscript text: a scene is a peak here because the writer
// tagged it, not because it is loud, long, or late.
//
// Deliberately distinct from its neighbours:
//   - endingDepth.ts tracks how a piece LANDS; a climax may be one
//     of its closing beats, but most peaks are turning points the
//     story continues past, and a release is not a resolution.
//   - revealDepth.ts tracks withheld KNOWLEDGE. A revelation may
//     detonate a peak (linkedRevealIds); the knowledge and the
//     pressure are different records.
//   - conflictDepth.ts tracks opposition over time. A climax is
//     where an opposition crests, not the opposition itself
//     (linkedConflictIds records the overlap).
//   - pacingDepth.ts / tensionMotif.ts describe rhythm and
//     recurring tension across sections. This module describes
//     declared peaks: their build, spacing, and release.
//   - arcDepth.ts tracks a character's change. A turning point
//     scoped to a character records where that change crests, not
//     the arc (linkedArcIds).
//
// Descriptive, never graded, and deliberately no composite
// "climax score": a sudden peak with no build, a false peak that
// collapses into a quieter real one, an anti-climax played for
// bathos, two peaks sharing one section, and a peak deferred past
// the end of the document are all structures. Each climax gets
// separate, inspectable derivations — declared shape, beat roles,
// build-to-peak and peak-to-release spans, placement against the
// writer's own target, choice / cost / reversal placement around
// the peak, unresolved threads at the peak and carried past it,
// gaps and runs — and the portfolio gets kind/status/stakes/scope
// mixes, peak spacing, segment balance, co-occurrence, and
// concentration. No kind, placement, or build is presented as
// better than another; "peaked" and "deferred" are the writer's
// filing decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into build / turn /
// peak / release groups (see CLIMAX_BUILD_ROLES and friends) and
// the derived state is read off which groups are present;
// placement shape names the third of the document the first peak
// falls in, with the final section called terminal; build and
// release classes use documented thresholds over section spans
// (see classifyClimaxBuild / classifyClimaxRelease); peak spacing
// is the section distance between successive first peaks;
// segment balance splits sections into opening/middle/closing
// thirds by count; concentration is Shannon entropy over beat
// shares with the effective climax count exp(H) beside it; word
// spans are reported only when every section carries a word
// count, so a partial count never silently reweights the
// document. Pressure, choice state, cost state, and weight are
// writer judgements recorded per beat, never measured from the
// text. Section order is the order the caller supplies (draft
// order); release before the peak, a second peak after the
// release, and escalation after the fallout are described as
// exactly that, since non-linear telling, aftershock structure,
// and a peak in two movements may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store climax data for locked private documents.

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

const pickVocab = <T extends string>(
  raw: unknown, vocab: readonly T[], fallback: T,
): T => (typeof raw === "string" && (vocab as readonly string[]).includes(raw)
  ? (raw as T) : fallback);

export interface ClimaxDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Climax/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface ClimaxVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What kind of peak is declared. Closed vocabulary so mixes are
 *  comparable; "unspecified" is a legitimate declaration, not a
 *  missing one. No kind ranks above another — an anti-climax and a
 *  main climax are different instruments. */
export const CLIMAX_KINDS = [
  "main-climax", "subplot-climax", "turning-point", "midpoint-turn",
  "false-peak", "anti-climax", "catharsis", "quiet-turn",
  "unspecified",
] as const;
export type ClimaxKind = (typeof CLIMAX_KINDS)[number];

export const CLIMAX_KIND_DEFS: readonly ClimaxVocabDef<ClimaxKind>[] = [
  { id: "main-climax", name: "Main climax",
    description: "The peak the whole piece builds toward; the central question is forced here." },
  { id: "subplot-climax", name: "Subplot climax",
    description: "One storyline crests on its own schedule, inside or beside the main build." },
  { id: "turning-point", name: "Turning point",
    description: "After this, the story runs on different rails: a decision, discovery, or reversal that re-aims everything after it." },
  { id: "midpoint-turn", name: "Midpoint turn",
    description: "The turn near the centre that raises the stakes or changes what winning means." },
  { id: "false-peak", name: "False peak",
    description: "An apparent crest that collapses, is interrupted, or turns out to be the foothill of the real one." },
  { id: "anti-climax", name: "Anti-climax",
    description: "The build deliberately discharges into something small, mundane, or withheld; the deflation is the point." },
  { id: "catharsis", name: "Catharsis",
    description: "The peak is emotional discharge rather than plot resolution: the grief, confession, or recognition finally let out." },
  { id: "quiet-turn", name: "Quiet turn",
    description: "A small scene that turns everything: a sentence, a refusal, a door not opened. Low volume, full weight." },
  { id: "unspecified", name: "Unspecified",
    description: "A peak is declared, kind not recorded. It still counts." },
];

export function climaxKindById(
  id: string,
): ClimaxVocabDef<ClimaxKind> | null {
  return CLIMAX_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the peak. This is the
 *  writer's word, kept beside — never overwritten by — the state
 *  derived from beats; a climax declared "peaked" with no peak
 *  beat is reported as exactly that mismatch, for the writer to
 *  settle. "Deferred" is a complete design, not an unfinished
 *  one: some peaks are owed to a sequel, a later verse, or a
 *  document that ends still holding its breath. */
export const CLIMAX_STATUSES = [
  "planned", "building", "peaked", "deferred", "discarded",
  "unspecified",
] as const;
export type ClimaxStatus = (typeof CLIMAX_STATUSES)[number];

export const CLIMAX_STATUS_DEFS:
  readonly ClimaxVocabDef<ClimaxStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) building toward it in the draft." },
  { id: "building", name: "Building",
    description: "In play: pressure is being laid in, with the peak still ahead or undecided." },
  { id: "peaked", name: "Peaked",
    description: "The writer considers the peak placed in the draft." },
  { id: "deferred", name: "Deferred",
    description: "Deliberately pushed past this document or instalment; the deferral itself is the design." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function climaxStatusById(
  id: string,
): ClimaxVocabDef<ClimaxStatus> | null {
  return CLIMAX_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** What is at stake at the peak — the domain the cost lands in.
 *  Recorded separately from the stakes text so mixes stay
 *  comparable; a peak can threaten a life in order to test a
 *  belief, and the writer files the one the peak is about. */
export const CLIMAX_STAKES_KINDS = [
  "life", "freedom", "relationship", "identity", "home",
  "livelihood", "reputation", "belief", "world", "unspecified",
] as const;
export type ClimaxStakesKind = (typeof CLIMAX_STAKES_KINDS)[number];

export const CLIMAX_STAKES_KIND_DEFS:
  readonly ClimaxVocabDef<ClimaxStakesKind>[] = [
  { id: "life", name: "Life",
    description: "Someone may die, be maimed, or be lost past recovery." },
  { id: "freedom", name: "Freedom",
    description: "Captivity, exile, a contract, a cell — literal or otherwise — is what the peak decides." },
  { id: "relationship", name: "Relationship",
    description: "A bond is won, broken, or repriced past going back." },
  { id: "identity", name: "Identity",
    description: "Who someone is — to themselves or to the world — is what cannot survive unchanged." },
  { id: "home", name: "Home",
    description: "A place, a household, a harbour: keeping it, leaving it, or losing it." },
  { id: "livelihood", name: "Livelihood",
    description: "Work, money, the licence, the shop: how these people eat is on the table." },
  { id: "reputation", name: "Reputation",
    description: "Standing, name, honour — what the world will say afterwards." },
  { id: "belief", name: "Belief",
    description: "A faith, a principle, a story someone lives by is what the peak puts under load." },
  { id: "world", name: "World",
    description: "The stakes are larger than any one character: the town, the kingdom, the rules themselves." },
  { id: "unspecified", name: "Unspecified",
    description: "Stakes domain not recorded; the stakes text speaks for itself." },
];

export function climaxStakesKindById(
  id: string,
): ClimaxVocabDef<ClimaxStakesKind> | null {
  return CLIMAX_STAKES_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** What the peak belongs to. A document climax and a character
 *  turning point can crest in the same section without being the
 *  same peak. */
export const CLIMAX_SCOPES = [
  "document", "storyline", "character", "relationship", "episode",
  "song", "unspecified",
] as const;
export type ClimaxScope = (typeof CLIMAX_SCOPES)[number];

export const CLIMAX_SCOPE_DEFS: readonly ClimaxVocabDef<ClimaxScope>[] = [
  { id: "document", name: "Document",
    description: "A peak of the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "A peak inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One character's turning point, wherever in the document it crests." },
  { id: "relationship", name: "Relationship",
    description: "Where a pairing, rivalry, or bond crests — the fight, the confession, the leaving." },
  { id: "episode", name: "Episode",
    description: "The peak of one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "Where a song crests: the bridge, the final chorus, the line everything was walking toward." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the peak still counts." },
];

export function climaxScopeById(
  id: string,
): ClimaxVocabDef<ClimaxScope> | null {
  return CLIMAX_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays around the peak, in canonical
 *  build-to-release order (the order beats sort by inside one
 *  section). A climax need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template. */
export const CLIMAX_BEAT_ROLES = [
  "escalation", "complication", "point-of-no-return",
  "confrontation", "choice", "reversal", "false-peak", "peak",
  "release", "fallout", "quiet-aftermath", "echo", "unspecified",
] as const;
export type ClimaxBeatRole = (typeof CLIMAX_BEAT_ROLES)[number];

export const CLIMAX_BEAT_ROLE_DEFS:
  readonly ClimaxVocabDef<ClimaxBeatRole>[] = [
  { id: "escalation", name: "Escalation",
    description: "Pressure is deliberately raised: the deadline shortens, the threat closes in, the price goes up." },
  { id: "complication", name: "Complication",
    description: "The path to the peak gets harder or costlier: an ally lost, a plan broken, a second front opened." },
  { id: "point-of-no-return", name: "Point of no return",
    description: "After this beat the peak cannot be avoided, only met: the bridge burned, the letter sent, the door locked from inside." },
  { id: "confrontation", name: "Confrontation",
    description: "The opposing forces meet — antagonist, truth, or self — on the way into the crest." },
  { id: "choice", name: "Choice",
    description: "A decision the peak forces or turns on; the options and their prices are on the table here." },
  { id: "reversal", name: "Reversal",
    description: "Fortune or understanding flips: the rescuer is the culprit, the victory is the trap, the loss is the door." },
  { id: "false-peak", name: "False peak",
    description: "An apparent crest that collapses or is interrupted; the real peak is still ahead, or pointedly never comes." },
  { id: "peak", name: "Peak",
    description: "The crest itself, as the writer files it: the moment of maximum pressure, decision, or discharge." },
  { id: "release", name: "Release",
    description: "Pressure comes off: the held breath let out, the verdict given, the storm breaking or passing." },
  { id: "fallout", name: "Fallout",
    description: "Consequences of the peak are lived with on the page — who pays, what is repriced, what cannot be undone." },
  { id: "quiet-aftermath", name: "Quiet aftermath",
    description: "A low-volume scene after the crest that lets the change register: the kettle, the empty chair, the road home." },
  { id: "echo", name: "Echo",
    description: "The peak recurs later at lower volume — a callback with the crest inside it." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this climax, role not recorded." },
];

export function climaxBeatRoleById(
  id: string,
): ClimaxVocabDef<ClimaxBeatRole> | null {
  return CLIMAX_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that build pressure toward the crest. */
export const CLIMAX_BUILD_ROLES: readonly ClimaxBeatRole[] = [
  "escalation", "complication", "point-of-no-return", "confrontation",
];
/** Roles that turn the story at or near the crest. */
export const CLIMAX_TURN_ROLES: readonly ClimaxBeatRole[] = [
  "choice", "reversal", "false-peak",
];
/** The crest itself. */
export const CLIMAX_PEAK_ROLES: readonly ClimaxBeatRole[] = ["peak"];
/** Roles that let pressure off and live with the peak. */
export const CLIMAX_RELEASE_ROLES: readonly ClimaxBeatRole[] = [
  "release", "fallout", "quiet-aftermath", "echo",
];

/** Pressure after a beat, as the writer judges it. Recorded per
 *  beat so the build/release curve — rising, held, breaking,
 *  released — can be read beside the role tags; a peak tagged
 *  "held" is a held breath, not a filing error. */
export const CLIMAX_PRESSURES = [
  "rising", "held", "breaking", "released", "unspecified",
] as const;
export type ClimaxPressure = (typeof CLIMAX_PRESSURES)[number];

export const CLIMAX_PRESSURE_DEFS:
  readonly ClimaxVocabDef<ClimaxPressure>[] = [
  { id: "rising", name: "Rising",
    description: "After this beat the pressure is higher than before it." },
  { id: "held", name: "Held",
    description: "Pressure is sustained without discharge: the standoff, the unsaid thing, the held note." },
  { id: "breaking", name: "Breaking",
    description: "The pressure breaks here — in the character, the plan, or the world — whatever comes next." },
  { id: "released", name: "Released",
    description: "After this beat the pressure is off, wholly or for now." },
  { id: "unspecified", name: "Unspecified",
    description: "Pressure not recorded for this beat." },
];

export function climaxPressureById(
  id: string,
): ClimaxVocabDef<ClimaxPressure> | null {
  return CLIMAX_PRESSURE_DEFS.find((d) => d.id === id) ?? null;
}

/** State of the choice at a beat, as the writer judges it. A
 *  choice refused or deferred at the peak is a structure, not a
 *  missing decision. */
export const CLIMAX_CHOICE_STATES = [
  "open", "forced", "made", "refused", "deferred", "unspecified",
] as const;
export type ClimaxChoiceState = (typeof CLIMAX_CHOICE_STATES)[number];

export const CLIMAX_CHOICE_STATE_DEFS:
  readonly ClimaxVocabDef<ClimaxChoiceState>[] = [
  { id: "open", name: "Open",
    description: "The options are on the table and still genuinely available." },
  { id: "forced", name: "Forced",
    description: "The choice is made under duress, or the options have narrowed to one survivable door." },
  { id: "made", name: "Made",
    description: "The decision is taken here and the story runs on it." },
  { id: "refused", name: "Refused",
    description: "The character declines the choice itself — will not pick, will not play, walks away from the table." },
  { id: "deferred", name: "Deferred",
    description: "The decision is postponed past this beat, at whatever price postponement charges." },
  { id: "unspecified", name: "Unspecified",
    description: "Choice state not recorded for this beat." },
];

export function climaxChoiceStateById(
  id: string,
): ClimaxVocabDef<ClimaxChoiceState> | null {
  return CLIMAX_CHOICE_STATE_DEFS.find((d) => d.id === id) ?? null;
}

/** State of the cost at a beat, as the writer judges it. A cost
 *  avoided at the peak and a cost paid in full are both endings
 *  of the same question, filed differently. */
export const CLIMAX_COST_STATES = [
  "threatened", "paid", "deferred", "avoided", "unspecified",
] as const;
export type ClimaxCostState = (typeof CLIMAX_COST_STATES)[number];

export const CLIMAX_COST_STATE_DEFS:
  readonly ClimaxVocabDef<ClimaxCostState>[] = [
  { id: "threatened", name: "Threatened",
    description: "The price is named or looming here, not yet collected." },
  { id: "paid", name: "Paid",
    description: "The cost is actually borne at this beat, by whoever bears it." },
  { id: "deferred", name: "Deferred",
    description: "Payment is pushed later — a debt the document, or a sequel, still owes." },
  { id: "avoided", name: "Avoided",
    description: "The price is escaped, refused, or paid by someone else instead." },
  { id: "unspecified", name: "Unspecified",
    description: "Cost state not recorded for this beat." },
];

export function climaxCostStateById(
  id: string,
): ClimaxVocabDef<ClimaxCostState> | null {
  return CLIMAX_COST_STATE_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat around the peak. */
export type ClimaxWeight = 1 | 2 | 3;
export const CLIMAX_WEIGHTS: readonly ClimaxWeight[] = [1, 2, 3];

export const CLIMAX_WEIGHT_DEFS: readonly {
  weight: ClimaxWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: a small escalation, an echo, a grace note after the crest." },
  { weight: 2, name: "Standard",
    description: "A working beat of the build, turn, or release." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the peak stands or falls on — usually the crest itself." },
];

export function clampClimaxWeight(raw: unknown): ClimaxWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_CLIMAXES = 300;
export const MAX_CLIMAX_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_CLIMAX_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-building climax's last beat
 *  before it is described as dormant. A description threshold,
 *  not a deadline: a deferred peak is exempt, since silence is
 *  its design, and a dormant one may be gathering. */
export const DEFAULT_CLIMAX_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct climaxes'
 *  first peaks count as clustered — crests sharing a stretch of
 *  document, by design or by pile-up. */
export const DEFAULT_CLIMAX_PEAK_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared peaks)                                 */
/* ------------------------------------------------------------------ */

export interface ClimaxDefinition {
  id: string;
  /** Writer's name for the peak ("The harbour confrontation",
   *  "She burns the letter"). */
  name: string;
  kind: ClimaxKind;
  /** Writer's declared filing state; see CLIMAX_STATUSES. */
  status: ClimaxStatus;
  /** Domain the stakes land in; see CLIMAX_STAKES_KINDS. */
  stakesKind: ClimaxStakesKind;
  scope: ClimaxScope;
  /** Which storyline/character/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** The question the peak forces, in the writer's words. */
  centralQuestion: string;
  /** What is at stake, in the writer's words. Kept separate from
   *  stakesKind so the label and the specifics stay visible
   *  beside each other. */
  stakes: string;
  /** The choice the peak forces: the options as the writer sees
   *  them. Empty is allowed — some peaks happen TO a character —
   *  and is reported in the declared-fields checklist either way. */
  choicePoint: string;
  /** What the peak costs, and the shape of the payment. */
  cost: string;
  /** The reversal the peak turns on, when there is one: what
   *  flips, and from what to what. */
  reversal: string;
  /** How the peak comes out, as declared. Reported beside the
   *  beats, never merged into them. */
  outcome: string;
  /** What is different after the peak because it happened. */
  whatChanges: string;
  /** Free notes: why this peak, what must not be resolved early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the peak to sit, as a 0..1 position
   *  across the document's sections; null when undeclared. The
   *  placed peak's distance from this target is described, never
   *  scored — peaks drift as drafts grow, and the drift is the
   *  writer's to read. */
  targetPosition: number | null;
  /** Opaque ids of characters present at / party to the peak. */
  participantIds: string[];
  /** Opaque ids of characters who bear the cost. A bearer who is
   *  not a participant is reported: the price landing on someone
   *  who was not in the room is a structure worth seeing. */
  costBearerIds: string[];
  /** Opaque ids of threads the writer declares unresolved when
   *  the peak arrives. Read beside the peak beats' own open-
   *  thread tags; neither record overwrites the other. */
  unresolvedThreadIds: string[];
  /** Opaque links to codex entities / character records the peak
   *  concerns, beyond participants and cost bearers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this peak crests. */
  linkedConflictIds: string[];
  /** Opaque links to revealDepth secrets that detonate here. */
  linkedRevealIds: string[];
  /** Opaque links to endingDepth candidates this peak feeds. */
  linkedEndingIds: string[];
  /** Opaque links to arcDepth character arcs this peak turns. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises this peak pays. */
  linkedForeshadowIds: string[];
  /** Retired peaks stay readable and keep their beats; archiving
   *  is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned peak may legitimately declare almost
 *  nothing beyond its name. */
export const CLIMAX_DECLARED_FIELDS = [
  "kind", "status", "stakesKind", "scope", "centralQuestion",
  "stakes", "choicePoint", "cost", "reversal", "outcome",
  "whatChanges", "targetPosition", "notes", "participants",
  "costBearers", "unresolvedThreads", "links",
] as const;
export type ClimaxDeclaredField =
  (typeof CLIMAX_DECLARED_FIELDS)[number];

export const climaxNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) &&
    raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeClimaxDefinition(
  raw: unknown,
): ClimaxDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, CLIMAX_KINDS, "unspecified"),
    status: pickVocab(raw.status, CLIMAX_STATUSES, "unspecified"),
    stakesKind: pickVocab(
      raw.stakesKind, CLIMAX_STAKES_KINDS, "unspecified"),
    scope: pickVocab(raw.scope, CLIMAX_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    centralQuestion: cleanText(raw.centralQuestion, 1000),
    stakes: cleanText(raw.stakes, 1000),
    choicePoint: cleanText(raw.choicePoint, 1000),
    cost: cleanText(raw.cost, 1000),
    reversal: cleanText(raw.reversal, 1000),
    outcome: cleanText(raw.outcome, 1000),
    whatChanges: cleanText(raw.whatChanges, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetPosition: cleanTargetPosition(raw.targetPosition),
    participantIds: cleanIdList(raw.participantIds, MAX_CLIMAX_LINKS),
    costBearerIds: cleanIdList(raw.costBearerIds, MAX_CLIMAX_LINKS),
    unresolvedThreadIds: cleanIdList(
      raw.unresolvedThreadIds, MAX_CLIMAX_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_CLIMAX_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_CLIMAX_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_CLIMAX_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_CLIMAX_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_CLIMAX_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_CLIMAX_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_CLIMAXES. */
export function sanitizeClimaxDefinitions(
  raw: unknown,
): ClimaxDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ClimaxDefinition>();
  for (const item of raw) {
    const definition = sanitizeClimaxDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_CLIMAXES);
}

export interface ClimaxUpsertResult {
  ok: boolean;
  definitions: ClimaxDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertClimaxDefinition(
  definitions: readonly ClimaxDefinition[],
  raw: unknown,
): ClimaxUpsertResult {
  const definition = sanitizeClimaxDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_CLIMAXES),
  };
}

export function removeClimaxDefinition(
  definitions: readonly ClimaxDefinition[],
  id: string,
): ClimaxDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function climaxDefinitionById(
  definitions: readonly ClimaxDefinition[],
  id: string,
): ClimaxDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. Unlike an ending
 *  candidate, a climax is not exclusive — many peaks can crest
 *  at once — so no other definition is touched. Unknown id /
 *  invalid status: ok=false, list unchanged. */
export function setClimaxStatus(
  definitions: readonly ClimaxDefinition[],
  id: string,
  status: ClimaxStatus,
): ClimaxUpsertResult {
  if (!(CLIMAX_STATUSES as readonly string[]).includes(status) ||
      !climaxDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* list being present; participants, cost bearers, and
 *  unresolved threads are their own fields, since who is in the
 *  room, who pays, and what is still open are the core of the
 *  record. */
export function climaxDeclaredFields(
  definition: ClimaxDefinition,
): { declared: ClimaxDeclaredField[]; missing: ClimaxDeclaredField[] } {
  const present: Record<ClimaxDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    stakesKind: definition.stakesKind !== "unspecified",
    scope: definition.scope !== "unspecified",
    centralQuestion: definition.centralQuestion.length > 0,
    stakes: definition.stakes.length > 0,
    choicePoint: definition.choicePoint.length > 0,
    cost: definition.cost.length > 0,
    reversal: definition.reversal.length > 0,
    outcome: definition.outcome.length > 0,
    whatChanges: definition.whatChanges.length > 0,
    targetPosition: definition.targetPosition !== null,
    notes: definition.notes.length > 0,
    participants: definition.participantIds.length > 0,
    costBearers: definition.costBearerIds.length > 0,
    unresolvedThreads: definition.unresolvedThreadIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedRevealIds.length +
      definition.linkedEndingIds.length +
      definition.linkedArcIds.length +
      definition.linkedForeshadowIds.length > 0,
  };
  const declared: ClimaxDeclaredField[] = [];
  const missing: ClimaxDeclaredField[] = [];
  for (const field of CLIMAX_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  central question, stakes, choice point, cost, and reversal.
 *  Empty query returns every definition. */
export function searchClimaxDefinitions(
  definitions: readonly ClimaxDefinition[],
  query: string,
): ClimaxDefinition[] {
  const needle = climaxNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.centralQuestion, d.stakes,
      d.choicePoint, d.cost, d.reversal]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface ClimaxSectionRef {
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

export function sanitizeClimaxSection(
  raw: unknown,
): ClimaxSectionRef | null {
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

export interface SanitizedClimaxSections {
  sections: ClimaxSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeClimaxSections(
  raw: unknown,
): SanitizedClimaxSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: ClimaxSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeClimaxSection(item);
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
export function climaxSectionsFromSections(
  raw: readonly unknown[],
): ClimaxSectionRef[] {
  return sanitizeClimaxSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged pressure movement in a section)                */
/* ------------------------------------------------------------------ */

export interface ClimaxBeat {
  climaxId: string;
  sectionId: string;
  role: ClimaxBeatRole;
  /** Pressure after this beat, writer-judged. */
  pressure: ClimaxPressure;
  /** State of any choice at this beat, writer-judged. */
  choiceState: ClimaxChoiceState;
  /** State of the cost at this beat, writer-judged. */
  costState: ClimaxCostState;
  weight: ClimaxWeight;
  /** Opaque ids of characters present at this beat. Empty when
   *  nobody on the page is tagged — an off-page crest is a
   *  structure, not a gap. */
  participantIds: string[];
  /** Opaque ids of threads still open in this section, as the
   *  writer tags them. On a peak beat these are the unresolved
   *  threads AT the peak; on release/fallout beats, the threads
   *  carried past it. */
  openThreadIds: string[];
  /** Writer's note on what this beat does. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeClimaxBeat(raw: unknown): ClimaxBeat | null {
  if (!isRecord(raw)) return null;
  const climaxId = cleanId(raw.climaxId);
  const sectionId = cleanId(raw.sectionId);
  if (!climaxId || !sectionId) return null;
  return {
    climaxId,
    sectionId,
    role: pickVocab(raw.role, CLIMAX_BEAT_ROLES, "unspecified"),
    pressure: pickVocab(raw.pressure, CLIMAX_PRESSURES, "unspecified"),
    choiceState: pickVocab(
      raw.choiceState, CLIMAX_CHOICE_STATES, "unspecified"),
    costState: pickVocab(raw.costState, CLIMAX_COST_STATES, "unspecified"),
    weight: clampClimaxWeight(raw.weight) ?? 2,
    participantIds: cleanIdList(raw.participantIds, MAX_CLIMAX_LINKS),
    openThreadIds: cleanIdList(raw.openThreadIds, MAX_CLIMAX_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const climaxBeatKey = (
  climaxId: string, sectionId: string, role: ClimaxBeatRole,
): string => `${climaxId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeClimaxBeats(raw: unknown): ClimaxBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ClimaxBeat>();
  for (const item of raw) {
    const beat = sanitizeClimaxBeat(item);
    if (!beat) continue;
    const key = climaxBeatKey(beat.climaxId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface ClimaxBeatUpsertResult {
  ok: boolean;
  beats: ClimaxBeat[];
}

export function upsertClimaxBeat(
  beats: readonly ClimaxBeat[],
  raw: unknown,
): ClimaxBeatUpsertResult {
  const beat = sanitizeClimaxBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = climaxBeatKey(beat.climaxId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => climaxBeatKey(b.climaxId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeClimaxBeat(
  beats: readonly ClimaxBeat[],
  climaxId: string,
  sectionId: string,
  role: ClimaxBeatRole,
): ClimaxBeat[] {
  const key = climaxBeatKey(climaxId, sectionId, role);
  return beats.filter(
    (b) => climaxBeatKey(b.climaxId, b.sectionId, b.role) !== key);
}

export function climaxBeatFor(
  beats: readonly ClimaxBeat[],
  climaxId: string,
  sectionId: string,
  role: ClimaxBeatRole,
): ClimaxBeat | null {
  return beats.find((b) => b.climaxId === climaxId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function climaxBeatsForClimax(
  beats: readonly ClimaxBeat[],
  climaxId: string,
): ClimaxBeat[] {
  return beats.filter((b) => b.climaxId === climaxId);
}

export function climaxBeatsForSection(
  beats: readonly ClimaxBeat[],
  sectionId: string,
): ClimaxBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedClimaxBeats {
  beats: ClimaxBeat[];
  /** Beats dropped because their climax or section is unknown. */
  dropped: ClimaxBeat[];
}

/** Drop beats pointing at unknown climaxes/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneClimaxBeats(
  beats: readonly ClimaxBeat[],
  definitions: readonly ClimaxDefinition[],
  sections: readonly ClimaxSectionRef[],
): PrunedClimaxBeats {
  const climaxIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: ClimaxBeat[] = [];
  const dropped: ClimaxBeat[] = [];
  for (const beat of beats) {
    if (climaxIds.has(beat.climaxId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, placement shape, build and release classes           */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never merged into it. Precedence, stated plainly: a peak
 *  outranks everything (with release beats it is
 *  peaked-with-release); a choice, reversal, or false peak
 *  without a peak is turned-unpeaked even if release beats
 *  already follow it; release with no peak at all is
 *  release-without-peak; build alone is building. */
export type ClimaxDerivedState =
  | "unplaced"
  | "touched"
  | "building"
  | "turned-unpeaked"
  | "release-without-peak"
  | "peaked"
  | "peaked-with-release";

export const CLIMAX_DERIVED_STATES: readonly ClimaxDerivedState[] = [
  "unplaced", "touched", "building", "turned-unpeaked",
  "release-without-peak", "peaked", "peaked-with-release",
];

export const CLIMAX_DERIVED_STATE_DEFS:
  readonly ClimaxVocabDef<ClimaxDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none build, turn, peak, or release — roles are unrecorded so far." },
  { id: "building", name: "Building",
    description: "Escalation, complication, point of no return, or confrontation is placed, with no turn or peak yet." },
  { id: "turned-unpeaked", name: "Turned, unpeaked",
    description: "A choice, reversal, or false peak is placed, with no peak recorded — the crest may be ahead, deferred, or deliberately withheld." },
  { id: "release-without-peak", name: "Release without peak",
    description: "Release, fallout, quiet aftermath, or echo beats exist with no peak recorded — the crest may happen off-page, or still be to place." },
  { id: "peaked", name: "Peaked",
    description: "A peak is placed, with nothing tagged releasing it." },
  { id: "peaked-with-release", name: "Peaked with release",
    description: "Peaked, and the document lets the pressure off afterwards in release, fallout, quiet aftermath, or echo." },
];

export function climaxDerivedStateById(
  id: string,
): ClimaxVocabDef<ClimaxDerivedState> | null {
  return CLIMAX_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveClimaxState(roles: {
  hasBuild: boolean;
  hasTurn: boolean;
  hasPeak: boolean;
  hasRelease: boolean;
  beatCount: number;
}): ClimaxDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasPeak && roles.hasRelease) return "peaked-with-release";
  if (roles.hasPeak) return "peaked";
  if (roles.hasTurn) return "turned-unpeaked";
  if (roles.hasRelease) return "release-without-peak";
  if (roles.hasBuild) return "building";
  return "touched";
}

/** Where the first peak sits in the document. Thresholds, stated
 *  plainly, in precedence order: no beats is unplaced; beats with
 *  no peak is unpeaked (a deferred peak lives here on purpose); a
 *  peak in the final section is terminal; otherwise the shape
 *  names the third of the document, by section count, that the
 *  peak falls in. How long the pressure was building is the
 *  build class, kept separate so an early slow build and a late
 *  sudden crest are not forced into one label. */
export type ClimaxShape =
  | "unplaced" | "unpeaked" | "early-peak" | "mid-peak"
  | "late-peak" | "terminal-peak";

export const CLIMAX_SHAPES: readonly ClimaxShape[] = [
  "unplaced", "unpeaked", "early-peak", "mid-peak", "late-peak",
  "terminal-peak",
];

export const CLIMAX_SHAPE_DEFS: readonly ClimaxVocabDef<ClimaxShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unpeaked", name: "Unpeaked",
    description: "Beats are placed but no peak is recorded — still building, or deferred by design." },
  { id: "early-peak", name: "Early peak",
    description: "The peak falls in the opening third; the rest of the document lives with what it turned." },
  { id: "mid-peak", name: "Mid peak",
    description: "The peak falls in the middle third, turning the document at its centre." },
  { id: "late-peak", name: "Late peak",
    description: "The peak falls in the closing third, with document still after it for the release." },
  { id: "terminal-peak", name: "Terminal peak",
    description: "The peak is in the final section; the crest and the document end together." },
];

export function climaxShapeById(
  id: string,
): ClimaxVocabDef<ClimaxShape> | null {
  return CLIMAX_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type ClimaxSegmentId = "opening" | "middle" | "closing";
export const CLIMAX_SEGMENTS: readonly ClimaxSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const climaxSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface ClimaxShapeInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first peak; null when none. */
  peakIndex: number | null;
}

export function classifyClimaxShape(
  input: ClimaxShapeInput,
): ClimaxShape {
  const { sectionCount, peakIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (peakIndex === null) return "unpeaked";
  if (peakIndex >= sectionCount - 1) return "terminal-peak";
  const segment = climaxSegmentOf(peakIndex, sectionCount);
  return segment === 0 ? "early-peak"
    : segment === 1 ? "mid-peak" : "late-peak";
}

/** How the peak was built, from the build-to-peak span.
 *  Thresholds, stated plainly, in precedence order: no beats is
 *  unplaced; no peak is unpeaked; a peak with no build or turn
 *  beat at or before it is sudden; a span covering at least half
 *  the document's section range (and more than two sections, so
 *  a tiny document is not all slow build) is slow-build; a span
 *  of at most two sections is compact; anything else is
 *  extended. Build laid in only after the peak does not build
 *  it — that is aftershock or a second movement, counted
 *  separately on the track. */
export type ClimaxBuild =
  | "unplaced" | "unpeaked" | "sudden" | "compact" | "extended"
  | "slow-build";

export const CLIMAX_BUILDS: readonly ClimaxBuild[] = [
  "unplaced", "unpeaked", "sudden", "compact", "extended",
  "slow-build",
];

export const CLIMAX_BUILD_DEFS: readonly ClimaxVocabDef<ClimaxBuild>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unpeaked", name: "Unpeaked",
    description: "No peak recorded, so there is no build to measure yet." },
  { id: "sudden", name: "Sudden",
    description: "The peak arrives with no build or turn beat at or before it — the crest from nowhere, intended or not." },
  { id: "compact", name: "Compact",
    description: "Build and peak sit within two sections of each other; the pressure is raised and crested together." },
  { id: "extended", name: "Extended",
    description: "Build precedes the peak by more than two sections but less than half the document." },
  { id: "slow-build", name: "Slow build",
    description: "The build-to-peak span covers at least half the document; the pressure has been rising most of the way." },
];

export function climaxBuildById(
  id: string,
): ClimaxVocabDef<ClimaxBuild> | null {
  return CLIMAX_BUILD_DEFS.find((d) => d.id === id) ?? null;
}

export interface ClimaxBuildInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first build-or-turn beat; null when
   *  none. Build after the peak does not count as build. */
  firstBuildIndex: number | null;
  /** Section index of the first peak; null when none. */
  peakIndex: number | null;
}

export function classifyClimaxBuild(
  input: ClimaxBuildInput,
): ClimaxBuild {
  const { sectionCount, firstBuildIndex, peakIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (peakIndex === null) return "unpeaked";
  if (firstBuildIndex === null || firstBuildIndex > peakIndex) {
    return "sudden";
  }
  const span = peakIndex - firstBuildIndex;
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (span > 2 && spanShare >= 0.5) return "slow-build";
  if (span <= 2) return "compact";
  return "extended";
}

/** How the peak is released, from the peak-to-release span.
 *  Thresholds, stated plainly, in precedence order: no beats is
 *  unplaced; no peak is unpeaked; a peak with no release beat at
 *  or after it is held (the document ends, or continues, still
 *  holding its breath); a first release in the peak's own
 *  section or the next is abrupt; a release tail — last release
 *  minus peak — covering at least half the document's section
 *  range (and more than two sections) is long-tail; anything
 *  else is gradual. Release placed only before the peak does not
 *  release it — that is a false calm, counted separately. */
export type ClimaxRelease =
  | "unplaced" | "unpeaked" | "held" | "abrupt" | "gradual"
  | "long-tail";

export const CLIMAX_RELEASES: readonly ClimaxRelease[] = [
  "unplaced", "unpeaked", "held", "abrupt", "gradual", "long-tail",
];

export const CLIMAX_RELEASE_DEFS:
  readonly ClimaxVocabDef<ClimaxRelease>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unpeaked", name: "Unpeaked",
    description: "No peak recorded, so there is no release to measure yet." },
  { id: "held", name: "Held",
    description: "No release beat at or after the peak; the pressure is left on, past the crest and possibly past the document." },
  { id: "abrupt", name: "Abrupt",
    description: "The first release lands in the peak's own section or the next; the breath comes out at once." },
  { id: "gradual", name: "Gradual",
    description: "Release begins more than a section after the peak and the tail runs less than half the document." },
  { id: "long-tail", name: "Long tail",
    description: "Release and fallout run at least half the document past the peak; living with the crest is most of the piece." },
];

export function climaxReleaseById(
  id: string,
): ClimaxVocabDef<ClimaxRelease> | null {
  return CLIMAX_RELEASE_DEFS.find((d) => d.id === id) ?? null;
}

export interface ClimaxReleaseInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first peak; null when none. */
  peakIndex: number | null;
  /** Section index of the first release beat at or after the
   *  peak; null when none. */
  firstReleaseIndex: number | null;
  /** Section index of the last release beat at or after the peak;
   *  null when none. */
  lastReleaseIndex: number | null;
}

export function classifyClimaxRelease(
  input: ClimaxReleaseInput,
): ClimaxRelease {
  const { sectionCount, peakIndex, firstReleaseIndex, lastReleaseIndex } =
    input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (peakIndex === null) return "unpeaked";
  if (firstReleaseIndex === null || lastReleaseIndex === null) {
    return "held";
  }
  if (firstReleaseIndex - peakIndex <= 1) return "abrupt";
  const tail = lastReleaseIndex - peakIndex;
  const tailShare = sectionCount <= 1 ? 0 : tail / (sectionCount - 1);
  if (tail > 2 && tailShare >= 0.5) return "long-tail";
  return "gradual";
}

export interface ClimaxMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): ClimaxMixEntry<T>[] => {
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

/** Canonical beat order: section order, then role order
 *  (escalation before complication before … before echo). */
const ROLE_RANK = new Map<ClimaxBeatRole, number>(
  CLIMAX_BEAT_ROLES.map((role, i) => [role, i]));

export interface ClimaxPlacedBeat extends ClimaxBeat {
  sectionIndex: number;
  segment: ClimaxSegmentId;
}

export interface ClimaxReturn {
  /** Index of the marked section the climax returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface ClimaxRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface ClimaxSegmentProfile {
  segment: ClimaxSegmentId;
  beatCount: number;
  buildCount: number;
  turnCount: number;
  peakCount: number;
  releaseCount: number;
}

export type ClimaxWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One thread's path around the peak, from beat open-thread
 *  tags. A thread open at the peak and still open in the release
 *  is carried past the crest unresolved, as tagged. */
export interface ClimaxThreadTrack {
  threadId: string;
  /** First section index where this thread is tagged open. */
  firstOpenIndex: number;
  lastOpenIndex: number;
  /** Beats tagging this thread open. */
  beatCount: number;
  /** True when tagged open on a peak beat. */
  openAtPeak: boolean;
  /** True when tagged open in a section after the first peak. */
  openAfterPeak: boolean;
  /** True when the writer also declared it unresolved at the
   *  peak on the definition. */
  declaredUnresolved: boolean;
}

/** One character's presence around the peak, from beat
 *  participant tags. */
export interface ClimaxParticipantTrack {
  participantId: string;
  firstIndex: number;
  /** Beats tagging this character present. */
  beatCount: number;
  /** True when tagged present on a peak beat. */
  presentAtPeak: boolean;
  /** True when also declared a participant on the definition. */
  declaredParticipant: boolean;
  /** True when declared a cost bearer on the definition. */
  isCostBearer: boolean;
}

/** A change in the recorded pressure, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface ClimaxPressureTransition {
  sectionIndex: number;
  sectionId: string;
  from: ClimaxPressure;
  to: ClimaxPressure;
}

export interface ClimaxTrack {
  climaxId: string;
  name: string;
  kind: ClimaxKind;
  declaredStatus: ClimaxStatus;
  stakesKind: ClimaxStakesKind;
  scope: ClimaxScope;
  scopeLabel: string;
  archived: boolean;
  declaredFields: ClimaxDeclaredField[];
  missingFields: ClimaxDeclaredField[];
  state: ClimaxDerivedState;
  shape: ClimaxShape;
  build: ClimaxBuild;
  release: ClimaxRelease;
  /** True when declared status and derived state tell different
   *  stories (peaked but unpeaked in the beats; planned or
   *  deferred but already peaked). Described for the writer to
   *  settle; neither record is corrected here. */
  statusMismatch: boolean;
  beats: ClimaxPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: ClimaxMixEntry<ClimaxBeatRole>[];
  pressureMix: ClimaxMixEntry<ClimaxPressure>[];
  choiceStateMix: ClimaxMixEntry<ClimaxChoiceState>[];
  costStateMix: ClimaxMixEntry<ClimaxCostState>[];
  buildCount: number;
  turnCount: number;
  peakCount: number;
  releaseCount: number;
  escalationCount: number;
  confrontationCount: number;
  choiceCount: number;
  reversalCount: number;
  falsePeakCount: number;
  falloutCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: ClimaxBeatRole | null;
  firstBuildIndex: number | null;
  firstTurnIndex: number | null;
  firstChoiceIndex: number | null;
  firstReversalIndex: number | null;
  firstFalsePeakIndex: number | null;
  firstPeakIndex: number | null;
  firstPeakPosition: number | null;
  lastPeakIndex: number | null;
  firstReleaseIndex: number | null;
  /** Pressure, choice state, cost state, and weight of the first
   *  peak beat, as tagged there. */
  peakPressure: ClimaxPressure | null;
  peakChoiceState: ClimaxChoiceState | null;
  peakCostState: ClimaxCostState | null;
  peakWeight: ClimaxWeight | null;
  /** Declared target position beside the placed one; the delta
   *  is placed − target (positive = peak sits later than
   *  declared). Null unless both exist. Described, never scored. */
  targetPosition: number | null;
  placementDelta: number | null;
  /** First peak index − first build-or-turn index; null unless a
   *  build/turn beat sits at or before the peak. */
  buildToPeakSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  buildToPeakShare: number | null;
  /** Words from the start of the first build/turn section to the
   *  start of the first-peak section. Null unless every section
   *  has a word count and the span is measurable. */
  buildToPeakWords: number | null;
  /** First release at/after the peak − peak index; null when the
   *  peak is held or absent. */
  peakToReleaseSections: number | null;
  /** Last beat index − first peak index: how far the document
   *  runs past the crest in this climax's own beats. Null when
   *  nothing has peaked. */
  releaseTailSections: number | null;
  buildBeforePeakCount: number;
  /** Build beats in sections after the first peak — aftershock,
   *  a second movement, or pressure for the next peak. */
  buildAfterPeakCount: number;
  turnBeforePeakCount: number;
  /** Choice beats before / in / after the first peak's section. */
  choicesBeforePeak: number;
  choicesAtPeak: number;
  choicesAfterPeak: number;
  /** Beats (any role) whose choice state is "made". */
  choicesMadeCount: number;
  firstChoiceMadeIndex: number | null;
  /** Peak index − first choice index; null unless a choice sits
   *  at or before the peak. */
  choiceToPeakSections: number | null;
  reversalsBeforePeak: number;
  reversalsAtPeak: number;
  reversalsAfterPeak: number;
  falsePeaksBeforePeak: number;
  falsePeaksAfterPeak: number;
  /** Beats (any role) whose cost state is "paid", and where the
   *  first payment lands relative to the peak. */
  costPaidCount: number;
  firstCostPaidIndex: number | null;
  costPaidAtOrBeforePeak: boolean | null;
  costDeferredCount: number;
  costAvoidedCount: number;
  releaseBeforePeakCount: number;
  beatsBeforePeak: number;
  beatsAfterPeak: number;
  /** Threads tagged open on a peak beat — unresolved at the
   *  peak, as tagged there. Sorted. */
  unresolvedAtPeakThreadIds: string[];
  /** Of those, the ones still tagged open after the peak. */
  threadsCarriedPastPeakIds: string[];
  /** Declared unresolved threads no peak beat tags open. */
  declaredThreadsAbsentAtPeakIds: string[];
  /** Threads tagged open at the peak the definition did not
   *  declare unresolved. */
  undeclaredThreadsAtPeakIds: string[];
  threads: ClimaxThreadTrack[];
  threadCount: number;
  participants: ClimaxParticipantTrack[];
  participantCount: number;
  /** Declared cost bearers who are not declared participants —
   *  the price landing outside the room. */
  costBearersOutsideRoomIds: string[];
  /** Last recorded non-unspecified pressure. */
  finalPressure: ClimaxPressure;
  pressureTransitions: ClimaxPressureTransition[];
  segments: ClimaxSegmentProfile[];
  returns: ClimaxReturn[];
  runs: ClimaxRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  /** Document sections after the first peak. */
  sectionsAfterPeak: number | null;
  meanWeight: number | null;
  maxWeight: ClimaxWeight | null;
  /** Section of the canonically first heaviest beat; beside
   *  firstPeakIndex it shows whether the heaviest tagged beat
   *  is the crest. Null when unplaced. */
  heaviestBeatIndex: number | null;
  heaviestBeatIsPeak: boolean | null;
  /** Mean weight of beats before / after the peak section — the
   *  build/release weight movement, as tagged. Null when a side
   *  is empty or nothing has peaked. */
  meanWeightBeforePeak: number | null;
  meanWeightAfterPeak: number | null;
  weightDirection: ClimaxWeightDirection;
  notes: ClimaxDepthNote[];
}

export interface AnalyzeClimaxesOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  peakClusterSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isPeaked = (state: ClimaxDerivedState): boolean =>
  state === "peaked" || state === "peaked-with-release";

const statusMismatchOf = (
  declared: ClimaxStatus, state: ClimaxDerivedState,
): boolean => {
  switch (declared) {
    case "peaked": return !isPeaked(state);
    case "planned": return isPeaked(state);
    case "deferred": return isPeaked(state);
    default: return false;
  }
};

function trackNotes(
  definition: ClimaxDefinition,
  track: Omit<ClimaxTrack, "notes">,
  dormantAfter: number,
): ClimaxDepthNote[] {
  const notes: ClimaxDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: definition.id });
  const live = !definition.archived && definition.status !== "discarded";
  if (track.state === "unplaced" && live &&
      definition.status !== "planned") {
    push("unplaced-climax",
      `"${definition.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${definition.name}" is declared "${definition.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (track.build === "sudden" && live) {
    push("peak-without-build",
      `"${definition.name}" peaks with no build or turn beat at or before it; a sudden crest lives here on purpose, anything else is worth a glance.`);
  }
  if (track.peakCount > 0 && track.choiceCount === 0 &&
      definition.choicePoint.length > 0 && live) {
    push("choice-declared-unplaced",
      `"${definition.name}" declares a choice point but no choice beat places it; the peak may happen to the character instead.`);
  }
  if (track.peakCount > 0 && track.costPaidCount === 0 &&
      definition.cost.length > 0 && live) {
    push("cost-declared-unpaid",
      `"${definition.name}" declares a cost but no beat records it paid; deferred, avoided, or still to place.`);
  }
  if (track.state === "turned-unpeaked" &&
      definition.status !== "deferred" && live) {
    push("turned-without-peak",
      `"${definition.name}" turns — choice, reversal, or false peak placed — with no peak recorded; the crest is still owed, or deliberately withheld.`);
  }
  if (track.state === "release-without-peak") {
    push("release-without-peak",
      `"${definition.name}" releases with no peak recorded; the crest may happen off-page, or still be to place.`);
  }
  if (track.release === "held" && live &&
      definition.status !== "deferred") {
    push("peak-held-unreleased",
      `"${definition.name}" peaks with no release beat at or after it; the pressure is left on past the crest.`);
  }
  if (track.peakCount > 1) {
    push("multiple-peaks",
      `"${definition.name}" has ${track.peakCount} peak beats; a crest in movements, or two peaks filed as one.`);
  }
  if (track.falsePeaksAfterPeak > 0) {
    push("false-peak-after-peak",
      `"${definition.name}" false-peaks after its peak; an aftershock crest, or the real peak still ahead of the filed one.`);
  }
  if (track.buildAfterPeakCount > 0) {
    push("build-after-peak",
      `"${definition.name}" lays in ${track.buildAfterPeakCount} build beat(s) after its peak; aftershock, a second movement, or pressure handed to the next peak.`);
  }
  if (track.releaseBeforePeakCount > 0) {
    push("release-before-peak",
      `"${definition.name}" releases ${track.releaseBeforePeakCount} beat(s) before its peak; a false calm ahead of the crest, or beats still to reorder.`);
  }
  if (track.threadsCarriedPastPeakIds.length > 0) {
    push("threads-carried-past-peak",
      `"${definition.name}" carries ${track.threadsCarriedPastPeakIds.length} thread(s) unresolved through its peak and past it: ${track.threadsCarriedPastPeakIds.join(", ")}.`);
  }
  if (track.declaredThreadsAbsentAtPeakIds.length > 0 &&
      track.peakCount > 0) {
    push("declared-threads-absent-at-peak",
      `"${definition.name}" declares thread(s) ${track.declaredThreadsAbsentAtPeakIds.join(", ")} unresolved at the peak, but no peak beat tags them open.`);
  }
  if (track.costBearersOutsideRoomIds.length > 0) {
    push("cost-bearer-outside-room",
      `"${definition.name}" lands its cost on ${track.costBearersOutsideRoomIds.join(", ")}, not declared among its participants; the price falls outside the room.`);
  }
  if (track.placementDelta !== null &&
      Math.abs(track.placementDelta) >= 0.25 && live) {
    push("peak-drifted-from-target",
      `"${definition.name}" peaks at ${track.firstPeakPosition} of the document against a declared target of ${track.targetPosition}; the crest has drifted as the draft grew, or the target is stale.`);
  }
  if (definition.status === "building" && track.peakCount === 0 &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= dormantAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("dormant-climax",
      `"${definition.name}" is building but untouched for the last ${track.sectionsAfterLastBeat} section(s); gathering, or gone quiet.`);
  }
  if (definition.status === "discarded" && isPeaked(track.state)) {
    push("discarded-but-peaked",
      `"${definition.name}" is discarded but fully peaked in the beats; kept readable, as discarded peaks are.`);
  }
  return notes;
}

function buildTrack(
  definition: ClimaxDefinition,
  placed: ClimaxPlacedBeat[],
  sections: readonly ClimaxSectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): ClimaxTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly ClimaxBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const builds = inGroup(CLIMAX_BUILD_ROLES);
  const turns = inGroup(CLIMAX_TURN_ROLES);
  const peaks = inGroup(CLIMAX_PEAK_ROLES);
  const releases = inGroup(CLIMAX_RELEASE_ROLES);
  const choices = beats.filter((b) => b.role === "choice");
  const reversals = beats.filter((b) => b.role === "reversal");
  const falsePeaks = beats.filter((b) => b.role === "false-peak");
  const firstPeak = peaks[0] ?? null;
  const lastPeak = peaks[peaks.length - 1] ?? null;
  const peakIndex = firstPeak?.sectionIndex ?? null;
  const buildOrTurn = [...builds, ...turns].sort((a, b) =>
    a.sectionIndex - b.sectionIndex);
  const firstBuildOrTurn = buildOrTurn[0] ?? null;
  const releasesAtOrAfterPeak = peakIndex === null ? []
    : releases.filter((b) => b.sectionIndex >= peakIndex);
  const state = deriveClimaxState({
    hasBuild: builds.length > 0,
    hasTurn: turns.length > 0,
    hasPeak: peaks.length > 0,
    hasRelease: releases.length > 0,
    beatCount: beats.length,
  });
  const shape = classifyClimaxShape({
    sectionCount, beatCount: beats.length, peakIndex,
  });
  const build = classifyClimaxBuild({
    sectionCount,
    beatCount: beats.length,
    firstBuildIndex: firstBuildOrTurn?.sectionIndex ?? null,
    peakIndex,
  });
  const release = classifyClimaxRelease({
    sectionCount,
    beatCount: beats.length,
    peakIndex,
    firstReleaseIndex: releasesAtOrAfterPeak[0]?.sectionIndex ?? null,
    lastReleaseIndex:
      releasesAtOrAfterPeak[releasesAtOrAfterPeak.length - 1]
        ?.sectionIndex ?? null,
  });
  const buildToPeakSections = firstBuildOrTurn && peakIndex !== null &&
      firstBuildOrTurn.sectionIndex <= peakIndex
    ? peakIndex - firstBuildOrTurn.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const buildToPeakWords =
    buildToPeakSections !== null && allCounted && firstBuildOrTurn &&
      peakIndex !== null
      ? sections
          .slice(firstBuildOrTurn.sectionIndex, peakIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: ClimaxReturn[] = [];
  const runs: ClimaxRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as ClimaxRun;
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
  const segments: ClimaxSegmentProfile[] = CLIMAX_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        buildCount: inSegment.filter(
          (b) => CLIMAX_BUILD_ROLES.includes(b.role)).length,
        turnCount: inSegment.filter(
          (b) => CLIMAX_TURN_ROLES.includes(b.role)).length,
        peakCount: inSegment.filter(
          (b) => CLIMAX_PEAK_ROLES.includes(b.role)).length,
        releaseCount: inSegment.filter(
          (b) => CLIMAX_RELEASE_ROLES.includes(b.role)).length,
      };
    });
  const firstBeatIndex = distinctIndices[0] ?? null;
  const lastBeatIndex =
    distinctIndices[distinctIndices.length - 1] ?? null;
  const weights = beats.map((b) => b.weight);
  let sawRise = false;
  let sawFall = false;
  for (let i = 1; i < weights.length; i += 1) {
    if ((weights[i] as number) > (weights[i - 1] as number)) {
      sawRise = true;
    }
    if ((weights[i] as number) < (weights[i - 1] as number)) {
      sawFall = true;
    }
  }
  const weightDirection: ClimaxWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const aroundPeak = (list: ClimaxPlacedBeat[]) => ({
    before: peakIndex === null ? 0
      : list.filter((b) => b.sectionIndex < peakIndex).length,
    at: peakIndex === null ? 0
      : list.filter((b) => b.sectionIndex === peakIndex).length,
    after: peakIndex === null ? 0
      : list.filter((b) => b.sectionIndex > peakIndex).length,
  });
  const choiceAround = aroundPeak(choices);
  const reversalAround = aroundPeak(reversals);
  const falsePeakAround = aroundPeak(falsePeaks);
  const firstChoice = choices[0] ?? null;
  const choicesMade = beats.filter((b) => b.choiceState === "made");
  const costPaid = beats.filter((b) => b.costState === "paid");
  const firstCostPaid = costPaid[0] ?? null;
  const pressureTransitions: ClimaxPressureTransition[] = [];
  let lastPressure: ClimaxPressure = "unspecified";
  for (const beat of beats) {
    if (beat.pressure === "unspecified") continue;
    if (lastPressure !== "unspecified" &&
        beat.pressure !== lastPressure) {
      pressureTransitions.push({
        sectionIndex: beat.sectionIndex,
        sectionId: beat.sectionId,
        from: lastPressure,
        to: beat.pressure,
      });
    }
    lastPressure = beat.pressure;
  }
  const declaredThreadSet = new Set(definition.unresolvedThreadIds);
  const threadMap = new Map<string, ClimaxThreadTrack>();
  for (const beat of beats) {
    for (const threadId of beat.openThreadIds) {
      const existing = threadMap.get(threadId);
      if (existing) {
        existing.beatCount += 1;
        existing.firstOpenIndex = Math.min(
          existing.firstOpenIndex, beat.sectionIndex);
        existing.lastOpenIndex = Math.max(
          existing.lastOpenIndex, beat.sectionIndex);
        existing.openAtPeak = existing.openAtPeak ||
          beat.role === "peak";
        existing.openAfterPeak = existing.openAfterPeak ||
          (peakIndex !== null && beat.sectionIndex > peakIndex);
      } else {
        threadMap.set(threadId, {
          threadId,
          firstOpenIndex: beat.sectionIndex,
          lastOpenIndex: beat.sectionIndex,
          beatCount: 1,
          openAtPeak: beat.role === "peak",
          openAfterPeak: peakIndex !== null &&
            beat.sectionIndex > peakIndex,
          declaredUnresolved: declaredThreadSet.has(threadId),
        });
      }
    }
  }
  const threads = [...threadMap.values()].sort((a, b) =>
    a.firstOpenIndex - b.firstOpenIndex ||
    a.threadId.localeCompare(b.threadId));
  const unresolvedAtPeakThreadIds = threads
    .filter((t) => t.openAtPeak).map((t) => t.threadId).sort();
  const atPeakSet = new Set(unresolvedAtPeakThreadIds);
  const declaredParticipantSet = new Set(definition.participantIds);
  const costBearerSet = new Set(definition.costBearerIds);
  const participantMap = new Map<string, ClimaxParticipantTrack>();
  for (const beat of beats) {
    for (const participantId of beat.participantIds) {
      const existing = participantMap.get(participantId);
      if (existing) {
        existing.beatCount += 1;
        existing.firstIndex = Math.min(
          existing.firstIndex, beat.sectionIndex);
        existing.presentAtPeak = existing.presentAtPeak ||
          beat.role === "peak";
      } else {
        participantMap.set(participantId, {
          participantId,
          firstIndex: beat.sectionIndex,
          beatCount: 1,
          presentAtPeak: beat.role === "peak",
          declaredParticipant: declaredParticipantSet.has(participantId),
          isCostBearer: costBearerSet.has(participantId),
        });
      }
    }
  }
  const participants = [...participantMap.values()].sort((a, b) =>
    a.firstIndex - b.firstIndex ||
    a.participantId.localeCompare(b.participantId));
  const heaviest = beats.length
    ? beats.reduce((best, b) => (b.weight > best.weight ? b : best))
    : null;
  const meanOf = (list: ClimaxPlacedBeat[]): number | null =>
    list.length
      ? round2(list.reduce((sum, b) => sum + b.weight, 0) / list.length)
      : null;
  const firstPeakPosition = peakIndex === null ? null
    : positionOf(peakIndex, sectionCount);
  const { declared, missing } = climaxDeclaredFields(definition);
  const countRole = (role: ClimaxBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const partial: Omit<ClimaxTrack, "notes"> = {
    climaxId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    stakesKind: definition.stakesKind,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    archived: definition.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    shape,
    build,
    release,
    statusMismatch: statusMismatchOf(definition.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), CLIMAX_BEAT_ROLES),
    pressureMix: mixOf(beats.map((b) => b.pressure), CLIMAX_PRESSURES),
    choiceStateMix: mixOf(
      beats.map((b) => b.choiceState), CLIMAX_CHOICE_STATES),
    costStateMix: mixOf(beats.map((b) => b.costState), CLIMAX_COST_STATES),
    buildCount: builds.length,
    turnCount: turns.length,
    peakCount: peaks.length,
    releaseCount: releases.length,
    escalationCount: countRole("escalation"),
    confrontationCount: countRole("confrontation"),
    choiceCount: choices.length,
    reversalCount: reversals.length,
    falsePeakCount: falsePeaks.length,
    falloutCount: countRole("fallout"),
    firstBeatIndex,
    lastBeatIndex,
    finalBeatRole: beats[beats.length - 1]?.role ?? null,
    firstBuildIndex: builds[0]?.sectionIndex ?? null,
    firstTurnIndex: turns[0]?.sectionIndex ?? null,
    firstChoiceIndex: firstChoice?.sectionIndex ?? null,
    firstReversalIndex: reversals[0]?.sectionIndex ?? null,
    firstFalsePeakIndex: falsePeaks[0]?.sectionIndex ?? null,
    firstPeakIndex: peakIndex,
    firstPeakPosition,
    lastPeakIndex: lastPeak?.sectionIndex ?? null,
    firstReleaseIndex: releases[0]?.sectionIndex ?? null,
    peakPressure: firstPeak?.pressure ?? null,
    peakChoiceState: firstPeak?.choiceState ?? null,
    peakCostState: firstPeak?.costState ?? null,
    peakWeight: firstPeak?.weight ?? null,
    targetPosition: definition.targetPosition,
    placementDelta: firstPeakPosition !== null &&
        definition.targetPosition !== null
      ? round2(firstPeakPosition - definition.targetPosition) : null,
    buildToPeakSections,
    buildToPeakShare: buildToPeakSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(buildToPeakSections / (sectionCount - 1)),
    buildToPeakWords,
    peakToReleaseSections: peakIndex !== null &&
        releasesAtOrAfterPeak[0]
      ? releasesAtOrAfterPeak[0].sectionIndex - peakIndex : null,
    releaseTailSections: peakIndex !== null && lastBeatIndex !== null
      ? lastBeatIndex - peakIndex : null,
    buildBeforePeakCount: peakIndex === null ? 0
      : builds.filter((b) => b.sectionIndex <= peakIndex).length,
    buildAfterPeakCount: peakIndex === null ? 0
      : builds.filter((b) => b.sectionIndex > peakIndex).length,
    turnBeforePeakCount: peakIndex === null ? 0
      : turns.filter((b) => b.sectionIndex <= peakIndex).length,
    choicesBeforePeak: choiceAround.before,
    choicesAtPeak: choiceAround.at,
    choicesAfterPeak: choiceAround.after,
    choicesMadeCount: choicesMade.length,
    firstChoiceMadeIndex: choicesMade[0]?.sectionIndex ?? null,
    choiceToPeakSections: firstChoice && peakIndex !== null &&
        firstChoice.sectionIndex <= peakIndex
      ? peakIndex - firstChoice.sectionIndex : null,
    reversalsBeforePeak: reversalAround.before,
    reversalsAtPeak: reversalAround.at,
    reversalsAfterPeak: reversalAround.after,
    falsePeaksBeforePeak: falsePeakAround.before,
    falsePeaksAfterPeak: falsePeakAround.after,
    costPaidCount: costPaid.length,
    firstCostPaidIndex: firstCostPaid?.sectionIndex ?? null,
    costPaidAtOrBeforePeak: firstCostPaid && peakIndex !== null
      ? firstCostPaid.sectionIndex <= peakIndex : null,
    costDeferredCount: beats.filter(
      (b) => b.costState === "deferred").length,
    costAvoidedCount: beats.filter(
      (b) => b.costState === "avoided").length,
    releaseBeforePeakCount: peakIndex === null ? 0
      : releases.filter((b) => b.sectionIndex < peakIndex).length,
    beatsBeforePeak: peakIndex === null ? 0
      : beats.filter((b) => b.sectionIndex < peakIndex).length,
    beatsAfterPeak: peakIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > peakIndex).length,
    unresolvedAtPeakThreadIds,
    threadsCarriedPastPeakIds: threads
      .filter((t) => t.openAtPeak && t.openAfterPeak)
      .map((t) => t.threadId).sort(),
    declaredThreadsAbsentAtPeakIds: definition.unresolvedThreadIds
      .filter((id) => !atPeakSet.has(id)).sort(),
    undeclaredThreadsAtPeakIds: unresolvedAtPeakThreadIds
      .filter((id) => !declaredThreadSet.has(id)),
    threads,
    threadCount: threads.length,
    participants,
    participantCount: participants.length,
    costBearersOutsideRoomIds: definition.costBearerIds
      .filter((id) => !declaredParticipantSet.has(id)).sort(),
    finalPressure: lastPressure,
    pressureTransitions,
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstBeat: firstBeatIndex,
    sectionsAfterLastBeat: lastBeatIndex === null ? null
      : sectionCount - 1 - lastBeatIndex,
    sectionsAfterPeak: peakIndex === null ? null
      : sectionCount - 1 - peakIndex,
    meanWeight: meanOf(beats),
    maxWeight: beats.length
      ? (Math.max(...weights) as ClimaxWeight) : null,
    heaviestBeatIndex: heaviest?.sectionIndex ?? null,
    heaviestBeatIsPeak: heaviest && peakIndex !== null
      ? heaviest.role === "peak" : null,
    meanWeightBeforePeak: peakIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex < peakIndex)),
    meanWeightAfterPeak: peakIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex > peakIndex)),
    weightDirection,
  };
  return {
    ...partial,
    notes: trackNotes(definition, partial, dormantAfter),
  };
}

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface ClimaxSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: ClimaxSegmentId;
  beatCount: number;
  climaxIds: string[];
  buildClimaxIds: string[];
  turnClimaxIds: string[];
  /** Climaxes peaking in this section. */
  peakClimaxIds: string[];
  releaseClimaxIds: string[];
  roleMix: ClimaxMixEntry<ClimaxBeatRole>[];
  pressureMix: ClimaxMixEntry<ClimaxPressure>[];
  meanWeight: number | null;
}

export type ClimaxCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface ClimaxCooccurrence {
  climaxAId: string;
  climaxBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: ClimaxCooccurrenceRelation;
  /** Sections where both climaxes peak — two crests sharing a
   *  scene, or one crest filed under two names. */
  peakSharedSectionIds: string[];
  /** Sections where one climax is building or turning while the
   *  other peaks — one crest handing pressure to the next. */
  buildPeakSharedSectionIds: string[];
}

export interface ClimaxConcentration {
  /** Shannon entropy (nats) over per-climax beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten climaxes. */
  effectiveClimaxCount: number;
  topClimaxId: string | null;
  topShare: number;
  beatenClimaxCount: number;
}

export function climaxConcentration(
  tracks: readonly ClimaxTrack[],
): ClimaxConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveClimaxCount: 0, topClimaxId: null,
      topShare: 0, beatenClimaxCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as ClimaxTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.climaxId.localeCompare(top.climaxId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveClimaxCount: round2(Math.exp(entropy)),
    topClimaxId: top.climaxId,
    topShare: share(top.beatCount, total),
    beatenClimaxCount: beaten.length,
  };
}

export interface ClimaxSpanStats {
  /** Climaxes with a measurable build-to-peak span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

/** Spacing of first peaks across the document. Gaps are section
 *  distances between successive first peaks (0 = two climaxes
 *  cresting in one section); the peak-free runs include the
 *  stretches before the first peak and after the last. */
export interface ClimaxPeakSpacing {
  /** Climaxes with a placed peak. */
  peakedCount: number;
  /** First-peak section indices, ascending. */
  peakIndices: number[];
  /** Distances between successive first peaks, in order. */
  gaps: number[];
  minGap: number | null;
  medianGap: number | null;
  maxGap: number | null;
  meanGap: number | null;
  /** Pairs of climaxes whose first peaks sit within the cluster
   *  threshold of each other. */
  clusteredPairs: { climaxAId: string; climaxBId: string; gap: number }[];
  /** Longest stretch of sections carrying no peak, counting the
   *  run before the first peak and after the last; the whole
   *  document when nothing has peaked. */
  longestPeakFreeRun: number;
  sectionsBeforeFirstPeak: number | null;
  sectionsAfterLastPeak: number | null;
}

const medianOf = (sorted: readonly number[]): number | null =>
  sorted.length === 0 ? null
  : sorted.length % 2 === 1
    ? (sorted[Math.floor(sorted.length / 2)] as number)
    : round2(((sorted[sorted.length / 2 - 1] as number) +
        (sorted[sorted.length / 2] as number)) / 2);

export interface ClimaxAnalysis {
  climaxCount: number;
  activeClimaxCount: number;
  archivedClimaxCount: number;
  sectionCount: number;
  /** Beats that landed on a known climax and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown climax or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: ClimaxTrack[];
  sectionProfiles: ClimaxSectionProfile[];
  /** Portfolio mixes. Kind/status/stakes/scope mixes count
   *  definitions; role, pressure, choice-state, and cost-state
   *  mixes count beats; state, shape, build, and release mixes
   *  count tracks. */
  roleMix: ClimaxMixEntry<ClimaxBeatRole>[];
  pressureMix: ClimaxMixEntry<ClimaxPressure>[];
  choiceStateMix: ClimaxMixEntry<ClimaxChoiceState>[];
  costStateMix: ClimaxMixEntry<ClimaxCostState>[];
  kindMix: ClimaxMixEntry<ClimaxKind>[];
  statusMix: ClimaxMixEntry<ClimaxStatus>[];
  stakesKindMix: ClimaxMixEntry<ClimaxStakesKind>[];
  scopeMix: ClimaxMixEntry<ClimaxScope>[];
  stateMix: ClimaxMixEntry<ClimaxDerivedState>[];
  shapeMix: ClimaxMixEntry<ClimaxShape>[];
  buildMix: ClimaxMixEntry<ClimaxBuild>[];
  releaseMix: ClimaxMixEntry<ClimaxRelease>[];
  /** Opening/middle/closing totals across every climax. */
  segmentTotals: ClimaxSegmentProfile[];
  spanStats: ClimaxSpanStats;
  peakSpacing: ClimaxPeakSpacing;
  concentration: ClimaxConcentration;
  cooccurrence: ClimaxCooccurrence[];
  /** Peaked in the beats, any declared status. */
  peakedClimaxIds: string[];
  turnedUnpeakedClimaxIds: string[];
  buildingClimaxIds: string[];
  /** Beaten but with no peak recorded. */
  unpeakedClimaxIds: string[];
  /** Declared deferred, whatever their beats say. */
  deferredClimaxIds: string[];
  suddenClimaxIds: string[];
  slowBuildClimaxIds: string[];
  /** Peak in the final section. */
  terminalClimaxIds: string[];
  /** Peaked with no release at or after the crest. */
  heldClimaxIds: string[];
  /** A choice beat in the first peak's own section. */
  choiceAtPeakClimaxIds: string[];
  /** A reversal beat in the first peak's own section. */
  reversalAtPeakClimaxIds: string[];
  /** At least one thread unresolved at the peak, as tagged. */
  unresolvedAtPeakClimaxIds: string[];
  /** Climaxes with at least one beat in the final section. */
  finalSectionClimaxIds: string[];
  /** Earliest / latest first-peak section across the portfolio;
   *  null when nothing has peaked. */
  firstPeakIndex: number | null;
  lastPeakIndex: number | null;
  notes: ClimaxDepthNote[];
}

export function analyzeClimaxes(
  definitions: readonly ClimaxDefinition[],
  beats: readonly ClimaxBeat[],
  sections: readonly ClimaxSectionRef[],
  options: AnalyzeClimaxesOptions = {},
): ClimaxAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_CLIMAX_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_CLIMAX_DORMANT_SECTIONS);
  const clusterWithin = cleanThreshold(
    options.peakClusterSections, DEFAULT_CLIMAX_PEAK_CLUSTER_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const climaxIds = new Set(definitions.map((d) => d.id));
  const placedByClimax = new Map<string, ClimaxPlacedBeat[]>();
  const notes: ClimaxDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !climaxIds.has(beat.climaxId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for climax "${beat.climaxId}" in section "${beat.sectionId}" points at an unknown climax or section and was not counted.`,
        refId: beat.climaxId,
      });
      continue;
    }
    const key = climaxBeatKey(beat.climaxId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: ClimaxPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: CLIMAX_SEGMENTS[
        climaxSegmentOf(index, sections.length)] as ClimaxSegmentId,
    };
    const list = placedByClimax.get(beat.climaxId) ?? [];
    list.push(placed);
    placedByClimax.set(beat.climaxId, list);
  }
  const tracks = definitions.map((definition) => buildTrack(
    definition, placedByClimax.get(definition.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: ClimaxSectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly ClimaxBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.climaxId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: CLIMAX_SEGMENTS[
          climaxSegmentOf(index, sections.length)] as ClimaxSegmentId,
        beatCount: inSection.length,
        climaxIds: [...new Set(
          inSection.map((b) => b.climaxId))].sort(),
        buildClimaxIds: idsOf(CLIMAX_BUILD_ROLES),
        turnClimaxIds: idsOf(CLIMAX_TURN_ROLES),
        peakClimaxIds: idsOf(CLIMAX_PEAK_ROLES),
        releaseClimaxIds: idsOf(CLIMAX_RELEASE_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), CLIMAX_BEAT_ROLES),
        pressureMix: mixOf(
          inSection.map((b) => b.pressure), CLIMAX_PRESSURES),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: ClimaxSegmentProfile[] = CLIMAX_SEGMENTS.map(
    (segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        buildCount: inSegment.filter(
          (b) => CLIMAX_BUILD_ROLES.includes(b.role)).length,
        turnCount: inSegment.filter(
          (b) => CLIMAX_TURN_ROLES.includes(b.role)).length,
        peakCount: inSegment.filter(
          (b) => CLIMAX_PEAK_ROLES.includes(b.role)).length,
        releaseCount: inSegment.filter(
          (b) => CLIMAX_RELEASE_ROLES.includes(b.role)).length,
      };
    });
  const spans = tracks
    .map((t) => t.buildToPeakSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.buildToPeakShare)
    .filter((s): s is number => s !== null);
  const peakedTracks = tracks
    .filter((t) => t.firstPeakIndex !== null)
    .sort((a, b) => (a.firstPeakIndex as number) -
      (b.firstPeakIndex as number) ||
      a.climaxId.localeCompare(b.climaxId));
  const peakIndices = peakedTracks
    .map((t) => t.firstPeakIndex as number);
  const gaps: number[] = [];
  for (let i = 1; i < peakIndices.length; i += 1) {
    gaps.push((peakIndices[i] as number) - (peakIndices[i - 1] as number));
  }
  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const clusteredPairs: ClimaxPeakSpacing["clusteredPairs"] = [];
  for (let i = 0; i < peakedTracks.length; i += 1) {
    for (let j = i + 1; j < peakedTracks.length; j += 1) {
      const a = peakedTracks[i] as ClimaxTrack;
      const b = peakedTracks[j] as ClimaxTrack;
      const gap = (b.firstPeakIndex as number) -
        (a.firstPeakIndex as number);
      if (gap <= clusterWithin) {
        clusteredPairs.push({
          climaxAId: a.climaxId, climaxBId: b.climaxId, gap,
        });
      }
    }
  }
  const distinctPeakIndices = [...new Set(peakIndices)];
  let longestPeakFreeRun = sections.length;
  if (distinctPeakIndices.length > 0) {
    longestPeakFreeRun = Math.max(
      distinctPeakIndices[0] as number,
      sections.length - 1 -
        (distinctPeakIndices[distinctPeakIndices.length - 1] as number));
    for (let i = 1; i < distinctPeakIndices.length; i += 1) {
      longestPeakFreeRun = Math.max(longestPeakFreeRun,
        (distinctPeakIndices[i] as number) -
          (distinctPeakIndices[i - 1] as number) - 1);
    }
  }
  const cooccurrence: ClimaxCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as ClimaxTrack;
      const b = tracks[j] as ClimaxTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: ClimaxCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: ClimaxTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const peakShared = shared.filter((id) =>
        rolesIn(a, id).includes("peak") &&
        rolesIn(b, id).includes("peak"));
      const buildPeakShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const builds = (roles: ClimaxBeatRole[]) =>
          roles.some((r) => CLIMAX_BUILD_ROLES.includes(r) ||
            CLIMAX_TURN_ROLES.includes(r));
        return (builds(aRoles) && bRoles.includes("peak")) ||
          (builds(bRoles) && aRoles.includes("peak"));
      });
      cooccurrence.push({
        climaxAId: a.climaxId,
        climaxBId: b.climaxId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        peakSharedSectionIds: peakShared,
        buildPeakSharedSectionIds: buildPeakShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.climaxAId.localeCompare(y.climaxAId) ||
    x.climaxBId.localeCompare(y.climaxBId));
  const nameCounts = new Map<string, number>();
  for (const definition of definitions) {
    const key = climaxNameKey(definition.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} climaxes share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  for (const profile of sectionProfiles) {
    if (profile.peakClimaxIds.length >= 3) {
      notes.push({
        code: "peaks-cluster",
        severity: "info",
        message: `${profile.peakClimaxIds.length} climaxes peak in section "${profile.sectionId}"; a pile-up of crests sharing one scene.`,
        refId: profile.sectionId,
      });
    }
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const finalProfile = sectionProfiles[sectionProfiles.length - 1];
  const active = definitions.filter((d) => !d.archived);
  return {
    climaxCount: definitions.length,
    activeClimaxCount: active.length,
    archivedClimaxCount: definitions.length - active.length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), CLIMAX_BEAT_ROLES),
    pressureMix: mixOf(allBeats.map((b) => b.pressure), CLIMAX_PRESSURES),
    choiceStateMix: mixOf(
      allBeats.map((b) => b.choiceState), CLIMAX_CHOICE_STATES),
    costStateMix: mixOf(
      allBeats.map((b) => b.costState), CLIMAX_COST_STATES),
    kindMix: mixOf(definitions.map((d) => d.kind), CLIMAX_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), CLIMAX_STATUSES),
    stakesKindMix: mixOf(
      definitions.map((d) => d.stakesKind), CLIMAX_STAKES_KINDS),
    scopeMix: mixOf(definitions.map((d) => d.scope), CLIMAX_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), CLIMAX_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape), CLIMAX_SHAPES),
    buildMix: mixOf(tracks.map((t) => t.build), CLIMAX_BUILDS),
    releaseMix: mixOf(tracks.map((t) => t.release), CLIMAX_RELEASES),
    segmentTotals,
    spanStats: {
      spannedCount: spans.length,
      spans,
      minSpan: spans[0] ?? null,
      medianSpan: medianOf(spans),
      maxSpan: spans[spans.length - 1] ?? null,
      meanSpan: spans.length
        ? round2(spans.reduce((a, b) => a + b, 0) / spans.length) : null,
      meanSpanShare: spanShares.length
        ? round4(spanShares.reduce((a, b) => a + b, 0) / spanShares.length)
        : null,
    },
    peakSpacing: {
      peakedCount: peakedTracks.length,
      peakIndices,
      gaps,
      minGap: sortedGaps[0] ?? null,
      medianGap: medianOf(sortedGaps),
      maxGap: sortedGaps[sortedGaps.length - 1] ?? null,
      meanGap: gaps.length
        ? round2(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
      clusteredPairs,
      longestPeakFreeRun,
      sectionsBeforeFirstPeak: peakIndices[0] ?? null,
      sectionsAfterLastPeak: peakIndices.length
        ? sections.length - 1 -
          (peakIndices[peakIndices.length - 1] as number)
        : null,
    },
    concentration: climaxConcentration(tracks),
    cooccurrence,
    peakedClimaxIds: tracks
      .filter((t) => isPeaked(t.state)).map((t) => t.climaxId),
    turnedUnpeakedClimaxIds: tracks
      .filter((t) => t.state === "turned-unpeaked")
      .map((t) => t.climaxId),
    buildingClimaxIds: tracks
      .filter((t) => t.state === "building").map((t) => t.climaxId),
    unpeakedClimaxIds: tracks
      .filter((t) => t.beatCount > 0 && t.peakCount === 0)
      .map((t) => t.climaxId),
    deferredClimaxIds: tracks
      .filter((t) => t.declaredStatus === "deferred")
      .map((t) => t.climaxId),
    suddenClimaxIds: tracks
      .filter((t) => t.build === "sudden").map((t) => t.climaxId),
    slowBuildClimaxIds: tracks
      .filter((t) => t.build === "slow-build").map((t) => t.climaxId),
    terminalClimaxIds: tracks
      .filter((t) => t.shape === "terminal-peak")
      .map((t) => t.climaxId),
    heldClimaxIds: tracks
      .filter((t) => t.release === "held").map((t) => t.climaxId),
    choiceAtPeakClimaxIds: tracks
      .filter((t) => t.choicesAtPeak > 0).map((t) => t.climaxId),
    reversalAtPeakClimaxIds: tracks
      .filter((t) => t.reversalsAtPeak > 0).map((t) => t.climaxId),
    unresolvedAtPeakClimaxIds: tracks
      .filter((t) => t.unresolvedAtPeakThreadIds.length > 0)
      .map((t) => t.climaxId),
    finalSectionClimaxIds: finalProfile
      ? [...finalProfile.climaxIds] : [],
    firstPeakIndex: peakIndices[0] ?? null,
    lastPeakIndex: peakIndices.length
      ? (peakIndices[peakIndices.length - 1] as number) : null,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function climaxTrackFor(
  analysis: ClimaxAnalysis,
  climaxId: string,
): ClimaxTrack | null {
  return analysis.tracks.find((t) => t.climaxId === climaxId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type ClimaxGroupBy =
  "kind" | "status" | "stakesKind" | "scope" | "chapter" |
  "sectionKind";

export interface ClimaxGroupProfile {
  key: string;
  /** Climaxes in the group (definition-attribute groupings) or
   *  distinct climaxes beaten in the group's sections
   *  (chapter/sectionKind). */
  climaxCount: number;
  sectionCount: number;
  beatCount: number;
  buildCount: number;
  turnCount: number;
  peakCount: number;
  releaseCount: number;
  peakedCount: number;
  deferredCount: number;
  meanBuildToPeakSpan: number | null;
}

export function climaxGroupProfiles(
  definitions: readonly ClimaxDefinition[],
  beats: readonly ClimaxBeat[],
  sections: readonly ClimaxSectionRef[],
  by: ClimaxGroupBy,
): ClimaxGroupProfile[] {
  const analysis = analyzeClimaxes(definitions, beats, sections);
  const groups = new Map<string, {
    climaxIds: Set<string>;
    sectionIds: Set<string>;
    beats: ClimaxPlacedBeat[];
    tracks: ClimaxTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        climaxIds: new Set(), sectionIds: new Set(),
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
        group.climaxIds.add(track.climaxId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (definition: ClimaxDefinition): string =>
      by === "kind" ? definition.kind
      : by === "status" ? definition.status
      : by === "stakesKind" ? definition.stakesKind
      : definition.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.climaxId, t]));
    for (const definition of definitions) {
      const group = groupFor(keyOf(definition));
      group.climaxIds.add(definition.id);
      const track = trackById.get(definition.id);
      if (track) {
        group.tracks.push(track);
        group.beats.push(...track.beats);
        for (const beat of track.beats) group.sectionIds.add(beat.sectionId);
      }
    }
  }
  return [...groups.entries()]
    .map(([key, group]) => {
      const spans = group.tracks
        .map((t) => t.buildToPeakSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        climaxCount: group.climaxIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        buildCount: group.beats.filter(
          (b) => CLIMAX_BUILD_ROLES.includes(b.role)).length,
        turnCount: group.beats.filter(
          (b) => CLIMAX_TURN_ROLES.includes(b.role)).length,
        peakCount: group.beats.filter(
          (b) => CLIMAX_PEAK_ROLES.includes(b.role)).length,
        releaseCount: group.beats.filter(
          (b) => CLIMAX_RELEASE_ROLES.includes(b.role)).length,
        peakedCount: group.tracks.filter(
          (t) => isPeaked(t.state)).length,
        deferredCount: group.tracks.filter(
          (t) => t.declaredStatus === "deferred").length,
        meanBuildToPeakSpan: spans.length
          ? round2(spans.reduce((a, b) => a + b, 0) / spans.length)
          : null,
      };
    })
    .sort((a, b) => b.beatCount - a.beatCount ||
      a.key.localeCompare(b.key));
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

export interface ClimaxDepthInput {
  definitions: readonly ClimaxDefinition[];
  beats: readonly ClimaxBeat[];
  sections: readonly ClimaxSectionRef[];
  options?: AnalyzeClimaxesOptions;
}

export interface ClimaxDepthReport {
  headline: {
    climaxCount: number;
    activeClimaxCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    peakedCount: number;
    unpeakedCount: number;
    deferredCount: number;
    suddenCount: number;
    slowBuildCount: number;
    terminalCount: number;
    heldCount: number;
    unresolvedAtPeakCount: number;
    medianBuildToPeakSpan: number | null;
    medianPeakGap: number | null;
    longestPeakFreeRun: number;
    sectionsAfterLastPeak: number | null;
    topClimaxId: string | null;
    topShare: number;
    effectiveClimaxCount: number;
  };
  analysis: ClimaxAnalysis;
  byKind: ClimaxGroupProfile[];
  byStatus: ClimaxGroupProfile[];
  byChapter: ClimaxGroupProfile[];
  notes: ClimaxDepthNote[];
}

export function buildClimaxDepthReport(
  input: ClimaxDepthInput,
): ClimaxDepthReport {
  const analysis = analyzeClimaxes(
    input.definitions, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      climaxCount: analysis.climaxCount,
      activeClimaxCount: analysis.activeClimaxCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      peakedCount: analysis.peakedClimaxIds.length,
      unpeakedCount: analysis.unpeakedClimaxIds.length,
      deferredCount: analysis.deferredClimaxIds.length,
      suddenCount: analysis.suddenClimaxIds.length,
      slowBuildCount: analysis.slowBuildClimaxIds.length,
      terminalCount: analysis.terminalClimaxIds.length,
      heldCount: analysis.heldClimaxIds.length,
      unresolvedAtPeakCount:
        analysis.unresolvedAtPeakClimaxIds.length,
      medianBuildToPeakSpan: analysis.spanStats.medianSpan,
      medianPeakGap: analysis.peakSpacing.medianGap,
      longestPeakFreeRun: analysis.peakSpacing.longestPeakFreeRun,
      sectionsAfterLastPeak:
        analysis.peakSpacing.sectionsAfterLastPeak,
      topClimaxId: analysis.concentration.topClimaxId,
      topShare: analysis.concentration.topShare,
      effectiveClimaxCount:
        analysis.concentration.effectiveClimaxCount,
    },
    analysis,
    byKind: climaxGroupProfiles(
      input.definitions, input.beats, input.sections, "kind"),
    byStatus: climaxGroupProfiles(
      input.definitions, input.beats, input.sections, "status"),
    byChapter: climaxGroupProfiles(
      input.definitions, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface ClimaxTrackDelta {
  climaxId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: ClimaxDerivedState;
  stateAfter: ClimaxDerivedState;
  stateChanged: boolean;
  shapeBefore: ClimaxShape;
  shapeAfter: ClimaxShape;
  shapeChanged: boolean;
  buildBefore: ClimaxBuild;
  buildAfter: ClimaxBuild;
  buildChanged: boolean;
  releaseBefore: ClimaxRelease;
  releaseAfter: ClimaxRelease;
  releaseChanged: boolean;
  statusBefore: ClimaxStatus;
  statusAfter: ClimaxStatus;
  statusChanged: boolean;
  buildToPeakBefore: number | null;
  buildToPeakAfter: number | null;
  firstPeakBefore: number | null;
  firstPeakAfter: number | null;
}

export interface ClimaxAnalysisComparison {
  /** Climaxes present in both snapshots, largest absolute beat
   *  change first. */
  deltas: ClimaxTrackDelta[];
  addedClimaxIds: string[];
  removedClimaxIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  peakedCountBefore: number;
  peakedCountAfter: number;
  unpeakedCountBefore: number;
  unpeakedCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or
 *  the draft where the peak was deferred instead). Pure
 *  arithmetic on the derivations; neither snapshot is the
 *  standard. */
export function compareClimaxAnalyses(
  before: ClimaxAnalysis,
  after: ClimaxAnalysis,
): ClimaxAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.climaxId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.climaxId, t]));
  const deltas: ClimaxTrackDelta[] = [];
  for (const [climaxId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(climaxId);
    if (!beforeTrack) continue;
    deltas.push({
      climaxId,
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
      buildBefore: beforeTrack.build,
      buildAfter: afterTrack.build,
      buildChanged: beforeTrack.build !== afterTrack.build,
      releaseBefore: beforeTrack.release,
      releaseAfter: afterTrack.release,
      releaseChanged: beforeTrack.release !== afterTrack.release,
      statusBefore: beforeTrack.declaredStatus,
      statusAfter: afterTrack.declaredStatus,
      statusChanged:
        beforeTrack.declaredStatus !== afterTrack.declaredStatus,
      buildToPeakBefore: beforeTrack.buildToPeakSections,
      buildToPeakAfter: afterTrack.buildToPeakSections,
      firstPeakBefore: beforeTrack.firstPeakIndex,
      firstPeakAfter: afterTrack.firstPeakIndex,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.climaxId.localeCompare(b.climaxId));
  return {
    deltas,
    addedClimaxIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedClimaxIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    peakedCountBefore: before.peakedClimaxIds.length,
    peakedCountAfter: after.peakedClimaxIds.length,
    unpeakedCountBefore: before.unpeakedClimaxIds.length,
    unpeakedCountAfter: after.unpeakedClimaxIds.length,
  };
}
