// VersoPad wave27 lane3 — backstory depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like climaxDepth.ts / revealDepth.ts /
// endingDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists backstory
// definitions and beats and owns undo; views render these
// derivations.
//
// A backstory here is a writer-declared PAST EVENT: something that
// happened before (or behind) the present action, whose pressure,
// disclosure, and withholding the writer is tracking. The
// definition records what happened, when and where it sits
// relative to the present, whose past it is, who already knows,
// who does not, who keeps it back, what question it leaves open,
// how the writer means it to surface (intended audience and
// target reveal position), which present beats it is linked to,
// and which past threads are still unresolved. Writer-tagged
// beats record where the past actually surfaces in the draft:
// hint, trace, memory, flashback, withholding, false version,
// confession, testimony, partial reveal, full reveal,
// confrontation, consequence, echo. Each beat also records, as
// the writer judges it, whether the past is shown / told / hinted
// / withheld / implied / contradicted there, whom that disclosure
// reaches (reader, cast, both, nobody), how reliable the version
// on the page is, who is present, who learns, who is still
// unaware, which present beats it touches, and which past threads
// are still open in that section — so the threads unresolved AT
// the reveal are read off the reveal beats' own tags. Nothing is
// inferred from manuscript text: a flashback is a flashback here
// because the writer tagged it, not because the tense changed,
// and nobody "knows" anything here unless the writer declared or
// tagged them as knowing.
//
// Deliberately distinct from its neighbours:
//   - revealDepth.ts tracks withheld KNOWLEDGE in general. A
//     backstory is a past event; its reveal is one way the event
//     surfaces, and a past can be fully shown to the reader while
//     staying withheld from the cast (linkedRevealIds records
//     the overlap when both records exist).
//   - timelineStoryDepth.ts orders events in story time. This
//     module describes disclosure order in draft order: when the
//     reader and the cast are let in, which may run against the
//     past's own chronology.
//   - arcDepth.ts tracks a character's change. A wound or origin
//     scoped to a character records the past behind that change,
//     not the change itself (linkedArcIds).
//   - climaxDepth.ts tracks declared peaks. A confrontation with
//     the past may crest there; the past event and the peak are
//     different records (linkedClimaxIds).
//   - foreshadowDepth.ts tracks promises planted for payoff. A
//     hint of the past may also be a plant; here it is filed by
//     what it discloses, there by what it promises
//     (linkedForeshadowIds).
//
// Descriptive, never graded, and deliberately no composite
// "backstory score": a past shown in full on page one, a past
// hinted at and never confirmed, a past the reader knows and the
// cast never learns, a false version that outlives the true one,
// and a past withheld past the end of the document are all
// structures. Each backstory gets separate, inspectable
// derivations — declared shape, beat roles, seed-to-reveal and
// reveal-to-aftermath spans, reveal placement against the
// writer's own target, shown-versus-withheld balance, who knows
// and who learns when, present-beat links around the reveal,
// unresolved past threads at the reveal and carried past it,
// gaps and runs — and the portfolio gets kind/status/temporal/
// scope mixes, reveal spacing, segment balance, co-occurrence,
// and concentration. No disclosure pattern is presented as
// better than another; "revealed" and "withheld" are the
// writer's filing decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into seed / show /
// withhold / reveal / aftermath groups (see BACKSTORY_SEED_ROLES
// and friends) and the derived state is read off which groups
// are present; reveal shape names the third of the document the
// first reveal falls in, with the final section called terminal;
// drip and aftermath classes use documented thresholds over
// section spans (see classifyBackstoryDrip /
// classifyBackstoryAftermath); the disclosure class is read off
// the shown / hinted / withheld beat counts; reveal spacing is
// the section distance between successive first reveals; segment
// balance splits sections into opening/middle/closing thirds by
// count; concentration is Shannon entropy over beat shares with
// the effective backstory count exp(H) beside it; word spans are
// reported only when every section carries a word count, so a
// partial count never silently reweights the document. A beat is
// counted as the reader (or cast) being shown the past only when
// its declared audience includes them AND its disclosure is
// shown or told; hinted/implied beats reaching an audience are
// counted separately as hints to that audience, never upgraded
// to knowledge. Disclosure, audience, reliability, and weight
// are writer judgements recorded per beat, never measured from
// the text. Section order is the order the caller supplies
// (draft order); a full reveal before any hint, withholding
// after the reveal, and a flashback after the consequence are
// described as exactly that, since prologue-first telling,
// a second layer still held back, and memory arriving late may
// all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store backstory data for locked private documents.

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

export interface BackstoryDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Backstory/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface BackstoryVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What kind of past event is declared. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate
 *  declaration, not a missing one. No kind ranks above another —
 *  an achievement and a wound are different instruments. */
export const BACKSTORY_KINDS = [
  "origin", "formative-event", "wound", "relationship", "loss",
  "betrayal", "transgression", "achievement", "family-history",
  "world-event", "unspecified",
] as const;
export type BackstoryKind = (typeof BACKSTORY_KINDS)[number];

export const BACKSTORY_KIND_DEFS:
  readonly BackstoryVocabDef<BackstoryKind>[] = [
  { id: "origin", name: "Origin",
    description: "Where someone or something came from: the beginning the present is still answering to." },
  { id: "formative-event", name: "Formative event",
    description: "The experience that made a character's habits, skills, or reflexes what they are." },
  { id: "wound", name: "Wound",
    description: "A hurt that never finished: the injury, shame, or fear the present keeps touching." },
  { id: "relationship", name: "Relationship",
    description: "A past bond — lovers, rivals, mentor and student, estranged kin — still repricing the present one." },
  { id: "loss", name: "Loss",
    description: "Someone or something gone before the story opens, whose absence is a presence in it." },
  { id: "betrayal", name: "Betrayal",
    description: "Trust broken in the past, by or against the subject; who did it may itself be the withheld part." },
  { id: "transgression", name: "Transgression",
    description: "Something the subject did that cannot be undone: the crime, the lie, the door they closed." },
  { id: "achievement", name: "Achievement",
    description: "A past triumph, reputation, or former glory the present measures itself against." },
  { id: "family-history", name: "Family history",
    description: "What the family, house, or line did before this generation inherited it." },
  { id: "world-event", name: "World event",
    description: "A war, disaster, founding, or fall that predates the cast and shapes their world." },
  { id: "unspecified", name: "Unspecified",
    description: "A past event is declared, kind not recorded. It still counts." },
];

export function backstoryKindById(
  id: string,
): BackstoryVocabDef<BackstoryKind> | null {
  return BACKSTORY_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the past event. This
 *  is the writer's word, kept beside — never overwritten by —
 *  the state derived from beats; a backstory declared "revealed"
 *  with no reveal beat is reported as exactly that mismatch, for
 *  the writer to settle. "Withheld" is a complete design, not an
 *  unfinished one: some pasts are owed to a sequel, and some are
 *  never owed at all. */
export const BACKSTORY_STATUSES = [
  "planned", "seeding", "revealing", "revealed", "withheld",
  "deferred", "discarded", "unspecified",
] as const;
export type BackstoryStatus = (typeof BACKSTORY_STATUSES)[number];

export const BACKSTORY_STATUS_DEFS:
  readonly BackstoryVocabDef<BackstoryStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) surfacing in the draft." },
  { id: "seeding", name: "Seeding",
    description: "Hints and traces are being laid in, with the past itself still behind them." },
  { id: "revealing", name: "Revealing",
    description: "In play: the past is coming out in pieces, with more still held." },
  { id: "revealed", name: "Revealed",
    description: "The writer considers the past disclosed in the draft, to whomever it was meant for." },
  { id: "withheld", name: "Withheld",
    description: "Deliberately kept back in this document; the withholding itself is the design." },
  { id: "deferred", name: "Deferred",
    description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function backstoryStatusById(
  id: string,
): BackstoryVocabDef<BackstoryStatus> | null {
  return BACKSTORY_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** How far behind the present action the event sits, as the
 *  writer files it. Recorded separately from the when-label so
 *  mixes stay comparable; a childhood event can be last year in
 *  a young cast, and the writer files the distance that matters. */
export const BACKSTORY_TEMPORAL_DISTANCES = [
  "recent-past", "years-ago", "childhood", "generation-ago",
  "deep-past", "before-memory", "unspecified",
] as const;
export type BackstoryTemporalDistance =
  (typeof BACKSTORY_TEMPORAL_DISTANCES)[number];

export const BACKSTORY_TEMPORAL_DISTANCE_DEFS:
  readonly BackstoryVocabDef<BackstoryTemporalDistance>[] = [
  { id: "recent-past", name: "Recent past",
    description: "Just before the story opens: last season, last week, the night before." },
  { id: "years-ago", name: "Years ago",
    description: "Within living adult memory: far enough to have settled, near enough to be remembered firsthand." },
  { id: "childhood", name: "Childhood",
    description: "The subject was young; the memory may be partial, sensory, or retold to them since." },
  { id: "generation-ago", name: "A generation ago",
    description: "Parents', mentors', or predecessors' time: inherited more than remembered." },
  { id: "deep-past", name: "Deep past",
    description: "Beyond any living witness: history, legend, or record is all that carries it." },
  { id: "before-memory", name: "Before memory",
    description: "The subject was there but cannot recall it, or was not yet born into its consequences." },
  { id: "unspecified", name: "Unspecified",
    description: "Temporal distance not recorded; the when-label speaks for itself." },
];

export function backstoryTemporalDistanceById(
  id: string,
): BackstoryVocabDef<BackstoryTemporalDistance> | null {
  return BACKSTORY_TEMPORAL_DISTANCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Whose past it is. A world's founding and one character's
 *  childhood can surface in the same section without being the
 *  same backstory. */
export const BACKSTORY_SCOPES = [
  "document", "storyline", "character", "relationship", "family",
  "world", "episode", "song", "unspecified",
] as const;
export type BackstoryScope = (typeof BACKSTORY_SCOPES)[number];

export const BACKSTORY_SCOPE_DEFS:
  readonly BackstoryVocabDef<BackstoryScope>[] = [
  { id: "document", name: "Document",
    description: "A past behind the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "A past inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One character's past, wherever in the document it surfaces." },
  { id: "relationship", name: "Relationship",
    description: "What happened between these people before the present scenes began." },
  { id: "family", name: "Family",
    description: "A household's or line's shared past, inherited by everyone in it." },
  { id: "world", name: "World",
    description: "The setting's own history: the war, the founding, the thing under the town." },
  { id: "episode", name: "Episode",
    description: "The past behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "The past a song keeps circling: the verse behind the chorus." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the past still counts." },
];

export function backstoryScopeById(
  id: string,
): BackstoryVocabDef<BackstoryScope> | null {
  return BACKSTORY_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in surfacing the past, in
 *  canonical seed-to-aftermath order (the order beats sort by
 *  inside one section). A backstory need not use every role, or
 *  use them in this order across sections — order here is a
 *  sorting convention, not a template. */
export const BACKSTORY_BEAT_ROLES = [
  "hint", "trace", "memory", "flashback", "withholding",
  "false-version", "confession", "testimony", "partial-reveal",
  "full-reveal", "confrontation", "consequence", "echo",
  "unspecified",
] as const;
export type BackstoryBeatRole = (typeof BACKSTORY_BEAT_ROLES)[number];

export const BACKSTORY_BEAT_ROLE_DEFS:
  readonly BackstoryVocabDef<BackstoryBeatRole>[] = [
  { id: "hint", name: "Hint",
    description: "A gesture toward the past without its content: the flinch, the name nobody says, the locked drawer." },
  { id: "trace", name: "Trace",
    description: "Physical or documentary residue of the past on the page: the photograph, the scar, the old letter, the ruin." },
  { id: "memory", name: "Memory",
    description: "The past recalled inside a present scene, in the rememberer's own version of it." },
  { id: "flashback", name: "Flashback",
    description: "The past shown as its own scene, in its own time, as the writer files it." },
  { id: "withholding", name: "Withholding",
    description: "Someone actively keeps the past back here: the subject changed, the question deflected, the door closed." },
  { id: "false-version", name: "False version",
    description: "A version of the past is given that is wrong, edited, or believed wrongly — by the teller or the hearer." },
  { id: "confession", name: "Confession",
    description: "The subject (or keeper) tells the past themselves, at whatever cost telling charges." },
  { id: "testimony", name: "Testimony",
    description: "Someone else recounts the past: a witness, a record read aloud, the other side of it." },
  { id: "partial-reveal", name: "Partial reveal",
    description: "A real piece of the past is disclosed, with a real piece still held." },
  { id: "full-reveal", name: "Full reveal",
    description: "The past is disclosed whole, as the writer files it — to whomever this beat's audience names." },
  { id: "confrontation", name: "Confrontation",
    description: "The present meets the past head-on: the person returns, the place is revisited, the question is finally asked." },
  { id: "consequence", name: "Consequence",
    description: "A present beat that happens because the past happened: the debt collected, the pattern repeated or broken." },
  { id: "echo", name: "Echo",
    description: "The past recurs later at lower volume — a callback with the old event inside it." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this backstory, role not recorded." },
];

export function backstoryBeatRoleById(
  id: string,
): BackstoryVocabDef<BackstoryBeatRole> | null {
  return BACKSTORY_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that gesture at the past without disclosing it. */
export const BACKSTORY_SEED_ROLES: readonly BackstoryBeatRole[] = [
  "hint", "trace",
];
/** Roles that put the past itself on the page. */
export const BACKSTORY_SHOW_ROLES: readonly BackstoryBeatRole[] = [
  "memory", "flashback",
];
/** Roles that keep the past back or substitute for it. */
export const BACKSTORY_WITHHOLD_ROLES: readonly BackstoryBeatRole[] = [
  "withholding", "false-version",
];
/** Roles that disclose the past, in part or in whole. */
export const BACKSTORY_REVEAL_ROLES: readonly BackstoryBeatRole[] = [
  "confession", "testimony", "partial-reveal", "full-reveal",
];
/** Reveal roles short of the whole past. */
export const BACKSTORY_PARTIAL_REVEAL_ROLES:
  readonly BackstoryBeatRole[] = [
  "confession", "testimony", "partial-reveal",
];
/** The whole past, as filed. */
export const BACKSTORY_FULL_REVEAL_ROLES:
  readonly BackstoryBeatRole[] = ["full-reveal"];
/** Roles where the present lives with the past. */
export const BACKSTORY_AFTERMATH_ROLES: readonly BackstoryBeatRole[] = [
  "confrontation", "consequence", "echo",
];
/** Roles that tie the past to a present beat by their nature. */
export const BACKSTORY_PRESENT_LINK_ROLES:
  readonly BackstoryBeatRole[] = ["confrontation", "consequence"];

/** How the past is handled at a beat, as the writer judges it —
 *  the withheld-versus-shown axis, recorded separately from the
 *  role so a flashback can still withhold its centre and a hint
 *  can show more than it says. */
export const BACKSTORY_DISCLOSURES = [
  "shown", "told", "hinted", "withheld", "implied",
  "contradicted", "unspecified",
] as const;
export type BackstoryDisclosure = (typeof BACKSTORY_DISCLOSURES)[number];

export const BACKSTORY_DISCLOSURE_DEFS:
  readonly BackstoryVocabDef<BackstoryDisclosure>[] = [
  { id: "shown", name: "Shown",
    description: "The past event itself is on the page here, in scene or memory." },
  { id: "told", name: "Told",
    description: "The past is recounted in words here — confession, testimony, exposition the writer files as telling." },
  { id: "hinted", name: "Hinted",
    description: "Only the outline is given: that something happened, not what." },
  { id: "withheld", name: "Withheld",
    description: "The past is pointedly not given here, though the beat turns on it." },
  { id: "implied", name: "Implied",
    description: "Nothing is stated, but the beat is written so the past can be read off it." },
  { id: "contradicted", name: "Contradicted",
    description: "What is given here conflicts with another version of the past on record." },
  { id: "unspecified", name: "Unspecified",
    description: "Disclosure not recorded for this beat." },
];

export function backstoryDisclosureById(
  id: string,
): BackstoryVocabDef<BackstoryDisclosure> | null {
  return BACKSTORY_DISCLOSURE_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's disclosure reaches, as the writer judges it.
 *  The reader knowing what the cast does not (and the reverse)
 *  is a structure this axis exists to make visible. */
export const BACKSTORY_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type BackstoryAudience = (typeof BACKSTORY_AUDIENCES)[number];

export const BACKSTORY_AUDIENCE_DEFS:
  readonly BackstoryVocabDef<BackstoryAudience>[] = [
  { id: "reader", name: "Reader",
    description: "The disclosure reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast",
    description: "Characters learn it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast",
    description: "Reader and characters receive the past together, in the same beat." },
  { id: "nobody", name: "Nobody",
    description: "The beat turns on the past and discloses it to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified",
    description: "Audience not recorded for this beat." },
];

export function backstoryAudienceById(
  id: string,
): BackstoryVocabDef<BackstoryAudience> | null {
  return BACKSTORY_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Reliability of the version of the past on the page at a
 *  beat, as the writer judges it. An unreliable version is a
 *  structure, not a filing error. */
export const BACKSTORY_RELIABILITIES = [
  "corroborated", "unchallenged", "partial", "contested",
  "unreliable", "unspecified",
] as const;
export type BackstoryReliability =
  (typeof BACKSTORY_RELIABILITIES)[number];

export const BACKSTORY_RELIABILITY_DEFS:
  readonly BackstoryVocabDef<BackstoryReliability>[] = [
  { id: "corroborated", name: "Corroborated",
    description: "Another source on record backs this version." },
  { id: "unchallenged", name: "Unchallenged",
    description: "Given once, neither backed nor disputed so far." },
  { id: "partial", name: "Partial",
    description: "True as far as it goes, with the rest still off the page." },
  { id: "contested", name: "Contested",
    description: "Another version on record disagrees with this one." },
  { id: "unreliable", name: "Unreliable",
    description: "The teller or memory is filed as not to be trusted here." },
  { id: "unspecified", name: "Unspecified",
    description: "Reliability not recorded for this beat." },
];

export function backstoryReliabilityById(
  id: string,
): BackstoryVocabDef<BackstoryReliability> | null {
  return BACKSTORY_RELIABILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat surfacing the past. */
export type BackstoryWeight = 1 | 2 | 3;
export const BACKSTORY_WEIGHTS: readonly BackstoryWeight[] = [1, 2, 3];

export const BACKSTORY_WEIGHT_DEFS: readonly {
  weight: BackstoryWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: a hint, a trace, an echo of the past." },
  { weight: 2, name: "Standard",
    description: "A working beat of seeding, showing, or withholding." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the past stands or falls on — usually the reveal itself." },
];

export function clampBackstoryWeight(raw: unknown): BackstoryWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_BACKSTORIES = 300;
export const MAX_BACKSTORY_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_BACKSTORY_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-seeding/revealing backstory's
 *  last beat before it is described as dormant. A description
 *  threshold, not a deadline: a withheld or deferred past is
 *  exempt, since silence is its design. */
export const DEFAULT_BACKSTORY_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct backstories'
 *  first reveals count as clustered — pasts surfacing in one
 *  stretch of document, by design or by pile-up. */
export const DEFAULT_BACKSTORY_REVEAL_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared past events)                           */
/* ------------------------------------------------------------------ */

export interface BackstoryDefinition {
  id: string;
  /** Writer's name for the past event ("The night the ferry
   *  sank", "What Mara did in the war"). */
  name: string;
  kind: BackstoryKind;
  /** Writer's declared filing state; see BACKSTORY_STATUSES. */
  status: BackstoryStatus;
  /** How far behind the present the event sits. */
  temporalDistance: BackstoryTemporalDistance;
  scope: BackstoryScope;
  /** Which character/relationship/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** What happened, in the writer's words — the full past as the
   *  writer knows it, whether or not the draft ever gives it. */
  pastEvent: string;
  /** When it happened, in the writer's words ("the winter she
   *  was nine", "twenty years before the harbour fire"). */
  whenLabel: string;
  /** Where it happened, in the writer's words. */
  whereLabel: string;
  /** How the past presses on the present: the habit, debt, fear,
   *  or claim it leaves running. */
  presentPressure: string;
  /** What the past left behind that the present lives with —
   *  wound, legacy, reputation, inheritance. */
  legacy: string;
  /** The question the past leaves open, in the writer's words.
   *  Empty is allowed — some pasts are fully known and only
   *  their weight is in play. */
  openQuestion: string;
  /** How the writer means the past to surface, in their words. */
  intendedReveal: string;
  /** Whom the disclosure is meant to reach; see
   *  BACKSTORY_AUDIENCES. "nobody" is a complete intention. */
  intendedAudience: BackstoryAudience;
  /** What changes when the past is known — for the cast, the
   *  reader, or both, as declared. */
  whatChangesWhenKnown: string;
  /** Free notes: why this past, what must not surface early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first reveal to sit, as a 0..1
   *  position across the document's sections; null when
   *  undeclared. The placed reveal's distance from this target
   *  is described, never scored. */
  targetRevealPosition: number | null;
  /** Opaque ids of characters the past happened to / belongs to. */
  subjectIds: string[];
  /** Opaque ids of characters who already know the past when the
   *  document opens, as declared. */
  knowerIds: string[];
  /** Opaque ids of characters who do not know, as declared —
   *  the people the withholding is from. */
  unawareIds: string[];
  /** Opaque ids of characters who keep the past back. A keeper
   *  who is not a declared knower is reported: keeping back what
   *  one does not know one is keeping is a structure worth
   *  seeing. */
  keeperIds: string[];
  /** Opaque ids of past threads the writer declares unresolved
   *  when the reveal arrives. Read beside the reveal beats' own
   *  open-thread tags; neither record overwrites the other. */
  unresolvedThreadIds: string[];
  /** Opaque ids of present-tense beats (climax beats, scene
   *  beats, board cards) this past is declared to feed. Beats
   *  may also link present beats section by section; the union
   *  is reported, with the sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  past concerns, beyond subjects and knowers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions rooted in this past. */
  linkedConflictIds: string[];
  /** Opaque links to revealDepth secrets this past carries. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks this past detonates at. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this past explains. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises this past pays. */
  linkedForeshadowIds: string[];
  /** Opaque links to endingDepth candidates this past feeds. */
  linkedEndingIds: string[];
  /** Retired pasts stay readable and keep their beats; archiving
   *  is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned past may legitimately declare almost
 *  nothing beyond its name. */
export const BACKSTORY_DECLARED_FIELDS = [
  "kind", "status", "temporalDistance", "scope", "pastEvent",
  "whenLabel", "whereLabel", "presentPressure", "legacy",
  "openQuestion", "intendedReveal", "intendedAudience",
  "whatChangesWhenKnown", "targetRevealPosition", "notes",
  "subjects", "knowers", "unaware", "keepers",
  "unresolvedThreads", "presentBeatLinks", "links",
] as const;
export type BackstoryDeclaredField =
  (typeof BACKSTORY_DECLARED_FIELDS)[number];

export const backstoryNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) &&
    raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeBackstoryDefinition(
  raw: unknown,
): BackstoryDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, BACKSTORY_KINDS, "unspecified"),
    status: pickVocab(raw.status, BACKSTORY_STATUSES, "unspecified"),
    temporalDistance: pickVocab(
      raw.temporalDistance, BACKSTORY_TEMPORAL_DISTANCES, "unspecified"),
    scope: pickVocab(raw.scope, BACKSTORY_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    pastEvent: cleanText(raw.pastEvent, 1000),
    whenLabel: cleanText(raw.whenLabel, 200),
    whereLabel: cleanText(raw.whereLabel, 200),
    presentPressure: cleanText(raw.presentPressure, 1000),
    legacy: cleanText(raw.legacy, 1000),
    openQuestion: cleanText(raw.openQuestion, 1000),
    intendedReveal: cleanText(raw.intendedReveal, 1000),
    intendedAudience: pickVocab(
      raw.intendedAudience, BACKSTORY_AUDIENCES, "unspecified"),
    whatChangesWhenKnown: cleanText(raw.whatChangesWhenKnown, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetRevealPosition: cleanTargetPosition(raw.targetRevealPosition),
    subjectIds: cleanIdList(raw.subjectIds, MAX_BACKSTORY_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_BACKSTORY_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_BACKSTORY_LINKS),
    keeperIds: cleanIdList(raw.keeperIds, MAX_BACKSTORY_LINKS),
    unresolvedThreadIds: cleanIdList(
      raw.unresolvedThreadIds, MAX_BACKSTORY_LINKS),
    linkedPresentBeatIds: cleanIdList(
      raw.linkedPresentBeatIds, MAX_BACKSTORY_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_BACKSTORY_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_BACKSTORY_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_BACKSTORY_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_BACKSTORY_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_BACKSTORY_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_BACKSTORY_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_BACKSTORY_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_BACKSTORIES. */
export function sanitizeBackstoryDefinitions(
  raw: unknown,
): BackstoryDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, BackstoryDefinition>();
  for (const item of raw) {
    const definition = sanitizeBackstoryDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_BACKSTORIES);
}

export interface BackstoryUpsertResult {
  ok: boolean;
  definitions: BackstoryDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertBackstoryDefinition(
  definitions: readonly BackstoryDefinition[],
  raw: unknown,
): BackstoryUpsertResult {
  const definition = sanitizeBackstoryDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_BACKSTORIES),
  };
}

export function removeBackstoryDefinition(
  definitions: readonly BackstoryDefinition[],
  id: string,
): BackstoryDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function backstoryDefinitionById(
  definitions: readonly BackstoryDefinition[],
  id: string,
): BackstoryDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A backstory is not
 *  exclusive — many pasts can surface at once — so no other
 *  definition is touched. Unknown id / invalid status:
 *  ok=false, list unchanged. */
export function setBackstoryStatus(
  definitions: readonly BackstoryDefinition[],
  id: string,
  status: BackstoryStatus,
): BackstoryUpsertResult {
  if (!(BACKSTORY_STATUSES as readonly string[]).includes(status) ||
      !backstoryDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; subjects, knowers,
 *  unaware, keepers, unresolved threads, and present-beat links
 *  are their own fields, since whose past it is, who knows, and
 *  what present beat it feeds are the core of the record. */
export function backstoryDeclaredFields(
  definition: BackstoryDefinition,
): { declared: BackstoryDeclaredField[]; missing: BackstoryDeclaredField[] } {
  const present: Record<BackstoryDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    temporalDistance: definition.temporalDistance !== "unspecified",
    scope: definition.scope !== "unspecified",
    pastEvent: definition.pastEvent.length > 0,
    whenLabel: definition.whenLabel.length > 0,
    whereLabel: definition.whereLabel.length > 0,
    presentPressure: definition.presentPressure.length > 0,
    legacy: definition.legacy.length > 0,
    openQuestion: definition.openQuestion.length > 0,
    intendedReveal: definition.intendedReveal.length > 0,
    intendedAudience: definition.intendedAudience !== "unspecified",
    whatChangesWhenKnown: definition.whatChangesWhenKnown.length > 0,
    targetRevealPosition: definition.targetRevealPosition !== null,
    notes: definition.notes.length > 0,
    subjects: definition.subjectIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    keepers: definition.keeperIds.length > 0,
    unresolvedThreads: definition.unresolvedThreadIds.length > 0,
    presentBeatLinks: definition.linkedPresentBeatIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedRevealIds.length +
      definition.linkedClimaxIds.length +
      definition.linkedArcIds.length +
      definition.linkedForeshadowIds.length +
      definition.linkedEndingIds.length > 0,
  };
  const declared: BackstoryDeclaredField[] = [];
  const missing: BackstoryDeclaredField[] = [];
  for (const field of BACKSTORY_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  past event, when/where labels, present pressure, and open
 *  question. Empty query returns every definition. */
export function searchBackstoryDefinitions(
  definitions: readonly BackstoryDefinition[],
  query: string,
): BackstoryDefinition[] {
  const needle = backstoryNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.pastEvent, d.whenLabel, d.whereLabel,
      d.presentPressure, d.openQuestion]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface BackstorySectionRef {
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

export function sanitizeBackstorySection(
  raw: unknown,
): BackstorySectionRef | null {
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

export interface SanitizedBackstorySections {
  sections: BackstorySectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeBackstorySections(
  raw: unknown,
): SanitizedBackstorySections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: BackstorySectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeBackstorySection(item);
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
export function backstorySectionsFromSections(
  raw: readonly unknown[],
): BackstorySectionRef[] {
  return sanitizeBackstorySections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged surfacing of the past in a section)            */
/* ------------------------------------------------------------------ */

export interface BackstoryBeat {
  backstoryId: string;
  sectionId: string;
  role: BackstoryBeatRole;
  /** Withheld versus shown at this beat, writer-judged. */
  disclosure: BackstoryDisclosure;
  /** Whom this beat's disclosure reaches, writer-judged. */
  audience: BackstoryAudience;
  /** Reliability of the version on the page, writer-judged. */
  reliability: BackstoryReliability;
  weight: BackstoryWeight;
  /** Opaque ids of characters present at this beat. Empty when
   *  nobody on the page is tagged — a trace found by no one yet
   *  is a structure, not a gap. */
  presentIds: string[];
  /** Opaque ids of characters who learn the past (or this piece
   *  of it) at this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of characters still unaware after this beat, as
   *  the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of present-tense beats this surfacing touches —
   *  the present scene it explains, interrupts, or reprices. */
  presentBeatIds: string[];
  /** Opaque ids of past threads still open in this section, as
   *  the writer tags them. On a reveal beat these are the
   *  unresolved past threads AT the reveal; on aftermath beats,
   *  the threads carried past it. */
  openThreadIds: string[];
  /** Writer's note on what this beat discloses or withholds. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeBackstoryBeat(raw: unknown): BackstoryBeat | null {
  if (!isRecord(raw)) return null;
  const backstoryId = cleanId(raw.backstoryId);
  const sectionId = cleanId(raw.sectionId);
  if (!backstoryId || !sectionId) return null;
  return {
    backstoryId,
    sectionId,
    role: pickVocab(raw.role, BACKSTORY_BEAT_ROLES, "unspecified"),
    disclosure: pickVocab(
      raw.disclosure, BACKSTORY_DISCLOSURES, "unspecified"),
    audience: pickVocab(raw.audience, BACKSTORY_AUDIENCES, "unspecified"),
    reliability: pickVocab(
      raw.reliability, BACKSTORY_RELIABILITIES, "unspecified"),
    weight: clampBackstoryWeight(raw.weight) ?? 2,
    presentIds: cleanIdList(raw.presentIds, MAX_BACKSTORY_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_BACKSTORY_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_BACKSTORY_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_BACKSTORY_LINKS),
    openThreadIds: cleanIdList(raw.openThreadIds, MAX_BACKSTORY_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const backstoryBeatKey = (
  backstoryId: string, sectionId: string, role: BackstoryBeatRole,
): string => `${backstoryId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeBackstoryBeats(raw: unknown): BackstoryBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, BackstoryBeat>();
  for (const item of raw) {
    const beat = sanitizeBackstoryBeat(item);
    if (!beat) continue;
    const key = backstoryBeatKey(beat.backstoryId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface BackstoryBeatUpsertResult {
  ok: boolean;
  beats: BackstoryBeat[];
}

export function upsertBackstoryBeat(
  beats: readonly BackstoryBeat[],
  raw: unknown,
): BackstoryBeatUpsertResult {
  const beat = sanitizeBackstoryBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = backstoryBeatKey(beat.backstoryId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => backstoryBeatKey(b.backstoryId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeBackstoryBeat(
  beats: readonly BackstoryBeat[],
  backstoryId: string,
  sectionId: string,
  role: BackstoryBeatRole,
): BackstoryBeat[] {
  const key = backstoryBeatKey(backstoryId, sectionId, role);
  return beats.filter(
    (b) => backstoryBeatKey(b.backstoryId, b.sectionId, b.role) !== key);
}

export function backstoryBeatFor(
  beats: readonly BackstoryBeat[],
  backstoryId: string,
  sectionId: string,
  role: BackstoryBeatRole,
): BackstoryBeat | null {
  return beats.find((b) => b.backstoryId === backstoryId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function backstoryBeatsForBackstory(
  beats: readonly BackstoryBeat[],
  backstoryId: string,
): BackstoryBeat[] {
  return beats.filter((b) => b.backstoryId === backstoryId);
}

export function backstoryBeatsForSection(
  beats: readonly BackstoryBeat[],
  sectionId: string,
): BackstoryBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedBackstoryBeats {
  beats: BackstoryBeat[];
  /** Beats dropped because their backstory or section is unknown. */
  dropped: BackstoryBeat[];
}

/** Drop beats pointing at unknown backstories/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneBackstoryBeats(
  beats: readonly BackstoryBeat[],
  definitions: readonly BackstoryDefinition[],
  sections: readonly BackstorySectionRef[],
): PrunedBackstoryBeats {
  const backstoryIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: BackstoryBeat[] = [];
  const dropped: BackstoryBeat[] = [];
  for (const beat of beats) {
    if (backstoryIds.has(beat.backstoryId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, reveal shape, drip, disclosure, aftermath classes    */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never merged into it. Precedence, stated plainly: a full
 *  reveal outranks everything (with aftermath beats it is
 *  revealed-with-aftermath); a confession, testimony, or partial
 *  reveal without a full reveal is partially-revealed even if
 *  the past has also been shown in flashback; memory/flashback
 *  with no reveal role is shown-unrevealed (the reader may have
 *  seen it while nobody in the cast has been told); seed alone
 *  is hinted-only; withholding or a false version alone is
 *  withheld-only; aftermath with no seed, show, withhold, or
 *  reveal is consequence-without-source. */
export type BackstoryDerivedState =
  | "unplaced"
  | "touched"
  | "hinted-only"
  | "withheld-only"
  | "consequence-without-source"
  | "shown-unrevealed"
  | "partially-revealed"
  | "revealed"
  | "revealed-with-aftermath";

export const BACKSTORY_DERIVED_STATES:
  readonly BackstoryDerivedState[] = [
  "unplaced", "touched", "hinted-only", "withheld-only",
  "consequence-without-source", "shown-unrevealed",
  "partially-revealed", "revealed", "revealed-with-aftermath",
];

export const BACKSTORY_DERIVED_STATE_DEFS:
  readonly BackstoryVocabDef<BackstoryDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none seed, show, withhold, reveal, or follow from the past — roles are unrecorded so far." },
  { id: "hinted-only", name: "Hinted only",
    description: "Hints or traces are placed, with nothing shown, withheld outright, or revealed — the past exists as outline." },
  { id: "withheld-only", name: "Withheld only",
    description: "Withholding or a false version is placed, with no seed, show, or reveal — the past is present as an absence or a substitute." },
  { id: "consequence-without-source", name: "Consequence without source",
    description: "Confrontation, consequence, or echo beats exist with nothing seeding, showing, or revealing the past behind them." },
  { id: "shown-unrevealed", name: "Shown, unrevealed",
    description: "Memory or flashback puts the past on the page, with no confession, testimony, or reveal beat — seen, but not yet told to anyone in the cast as filed." },
  { id: "partially-revealed", name: "Partially revealed",
    description: "A confession, testimony, or partial reveal discloses a piece of the past, with no full reveal recorded — more may still be held." },
  { id: "revealed", name: "Revealed",
    description: "A full reveal is placed, with nothing tagged living with it afterwards." },
  { id: "revealed-with-aftermath", name: "Revealed with aftermath",
    description: "Fully revealed, and the document lives with the knowledge afterwards in confrontation, consequence, or echo." },
];

export function backstoryDerivedStateById(
  id: string,
): BackstoryVocabDef<BackstoryDerivedState> | null {
  return BACKSTORY_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveBackstoryState(roles: {
  hasSeed: boolean;
  hasShow: boolean;
  hasWithhold: boolean;
  hasPartialReveal: boolean;
  hasFullReveal: boolean;
  hasAftermath: boolean;
  beatCount: number;
}): BackstoryDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasFullReveal && roles.hasAftermath) {
    return "revealed-with-aftermath";
  }
  if (roles.hasFullReveal) return "revealed";
  if (roles.hasPartialReveal) return "partially-revealed";
  if (roles.hasShow) return "shown-unrevealed";
  if (roles.hasSeed) return "hinted-only";
  if (roles.hasWithhold) return "withheld-only";
  if (roles.hasAftermath) return "consequence-without-source";
  return "touched";
}

/** Where the first reveal (any reveal role) sits in the
 *  document. Thresholds, stated plainly, in precedence order:
 *  no beats is unplaced; beats with no reveal is unrevealed (a
 *  withheld past lives here on purpose); a reveal in the final
 *  section is terminal; otherwise the shape names the third of
 *  the document, by section count, that the reveal falls in.
 *  How long the past was seeded before it is the drip class,
 *  kept separate so an early slow drip and a late sudden
 *  confession are not forced into one label. */
export type BackstoryRevealShape =
  | "unplaced" | "unrevealed" | "early-reveal" | "mid-reveal"
  | "late-reveal" | "terminal-reveal";

export const BACKSTORY_REVEAL_SHAPES:
  readonly BackstoryRevealShape[] = [
  "unplaced", "unrevealed", "early-reveal", "mid-reveal",
  "late-reveal", "terminal-reveal",
];

export const BACKSTORY_REVEAL_SHAPE_DEFS:
  readonly BackstoryVocabDef<BackstoryRevealShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrevealed", name: "Unrevealed",
    description: "Beats are placed but no reveal is recorded — still seeding, shown only to the reader, or withheld by design." },
  { id: "early-reveal", name: "Early reveal",
    description: "The reveal falls in the opening third; the rest of the document lives with the knowledge." },
  { id: "mid-reveal", name: "Mid reveal",
    description: "The reveal falls in the middle third, repricing the document at its centre." },
  { id: "late-reveal", name: "Late reveal",
    description: "The reveal falls in the closing third, with document still after it for the aftermath." },
  { id: "terminal-reveal", name: "Terminal reveal",
    description: "The reveal is in the final section; the disclosure and the document end together." },
];

export function backstoryRevealShapeById(
  id: string,
): BackstoryVocabDef<BackstoryRevealShape> | null {
  return BACKSTORY_REVEAL_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type BackstorySegmentId = "opening" | "middle" | "closing";
export const BACKSTORY_SEGMENTS: readonly BackstorySegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const backstorySegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface BackstoryRevealShapeInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first reveal; null when none. */
  revealIndex: number | null;
}

export function classifyBackstoryRevealShape(
  input: BackstoryRevealShapeInput,
): BackstoryRevealShape {
  const { sectionCount, revealIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (revealIndex === null) return "unrevealed";
  if (revealIndex >= sectionCount - 1) return "terminal-reveal";
  const segment = backstorySegmentOf(revealIndex, sectionCount);
  return segment === 0 ? "early-reveal"
    : segment === 1 ? "mid-reveal" : "late-reveal";
}

/** How the past was dripped out before its first reveal, from
 *  the seed-to-reveal span. Thresholds, stated plainly, in
 *  precedence order: no beats is unplaced; no reveal is
 *  unrevealed; a reveal with no seed, show, or withhold beat at
 *  or before it is immediate; a span covering at least half the
 *  document's section range (and more than two sections, so a
 *  tiny document is not all long drip) is long-drip; a span of
 *  at most two sections is compact; anything else is extended.
 *  Seeding laid in only after the reveal does not drip toward
 *  it — that is a second layer, counted separately on the
 *  track. */
export type BackstoryDrip =
  | "unplaced" | "unrevealed" | "immediate" | "compact"
  | "extended" | "long-drip";

export const BACKSTORY_DRIPS: readonly BackstoryDrip[] = [
  "unplaced", "unrevealed", "immediate", "compact", "extended",
  "long-drip",
];

export const BACKSTORY_DRIP_DEFS:
  readonly BackstoryVocabDef<BackstoryDrip>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrevealed", name: "Unrevealed",
    description: "No reveal recorded, so there is no drip to measure yet." },
  { id: "immediate", name: "Immediate",
    description: "The reveal arrives with no seed, show, or withhold beat at or before it — the past told outright, intended or not." },
  { id: "compact", name: "Compact",
    description: "Seeding and reveal sit within two sections of each other; the past is raised and disclosed together." },
  { id: "extended", name: "Extended",
    description: "Seeding precedes the reveal by more than two sections but less than half the document." },
  { id: "long-drip", name: "Long drip",
    description: "The seed-to-reveal span covers at least half the document; the past has been surfacing most of the way." },
];

export function backstoryDripById(
  id: string,
): BackstoryVocabDef<BackstoryDrip> | null {
  return BACKSTORY_DRIP_DEFS.find((d) => d.id === id) ?? null;
}

export interface BackstoryDripInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first seed/show/withhold beat; null
   *  when none. Seeding after the reveal does not count. */
  firstSeedIndex: number | null;
  /** Section index of the first reveal; null when none. */
  revealIndex: number | null;
}

export function classifyBackstoryDrip(
  input: BackstoryDripInput,
): BackstoryDrip {
  const { sectionCount, firstSeedIndex, revealIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (revealIndex === null) return "unrevealed";
  if (firstSeedIndex === null || firstSeedIndex > revealIndex) {
    return "immediate";
  }
  const span = revealIndex - firstSeedIndex;
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (span > 2 && spanShare >= 0.5) return "long-drip";
  if (span <= 2) return "compact";
  return "extended";
}

/** The withheld-versus-shown balance, read off beat disclosure
 *  counts: shown-like is shown+told, hinted-like is
 *  hinted+implied, withheld-like is withheld+contradicted.
 *  Unspecified disclosures count toward none of the three; a
 *  backstory whose beats all leave disclosure unrecorded is
 *  unrecorded, which is a filing state, not a balance. */
export type BackstoryDisclosureClass =
  | "unplaced" | "unrecorded" | "withheld-only" | "hinted-only"
  | "shown-only" | "hinted-and-withheld" | "shown-and-hinted"
  | "shown-and-withheld" | "layered";

export const BACKSTORY_DISCLOSURE_CLASSES:
  readonly BackstoryDisclosureClass[] = [
  "unplaced", "unrecorded", "withheld-only", "hinted-only",
  "shown-only", "hinted-and-withheld", "shown-and-hinted",
  "shown-and-withheld", "layered",
];

export const BACKSTORY_DISCLOSURE_CLASS_DEFS:
  readonly BackstoryVocabDef<BackstoryDisclosureClass>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrecorded", name: "Unrecorded",
    description: "Beats exist but none records a disclosure; the balance is unfiled, not absent." },
  { id: "withheld-only", name: "Withheld only",
    description: "Every recorded disclosure withholds or contradicts; the past is present as what is not given." },
  { id: "hinted-only", name: "Hinted only",
    description: "Every recorded disclosure hints or implies; the outline is given, the event is not." },
  { id: "shown-only", name: "Shown only",
    description: "Every recorded disclosure shows or tells; nothing is filed as held back." },
  { id: "hinted-and-withheld", name: "Hinted and withheld",
    description: "Hints and withholding, with nothing shown or told outright." },
  { id: "shown-and-hinted", name: "Shown and hinted",
    description: "Shown or told in places, hinted or implied in others, nothing filed as withheld." },
  { id: "shown-and-withheld", name: "Shown and withheld",
    description: "Shown or told in places and withheld or contradicted in others — one layer given, another kept." },
  { id: "layered", name: "Layered",
    description: "Shown, hinted, and withheld disclosures all present; the past surfaces at several depths." },
];

export function backstoryDisclosureClassById(
  id: string,
): BackstoryVocabDef<BackstoryDisclosureClass> | null {
  return BACKSTORY_DISCLOSURE_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface BackstoryDisclosureClassInput {
  beatCount: number;
  /** Beats disclosed shown or told. */
  shownCount: number;
  /** Beats disclosed hinted or implied. */
  hintedCount: number;
  /** Beats disclosed withheld or contradicted. */
  withheldCount: number;
}

export function classifyBackstoryDisclosure(
  input: BackstoryDisclosureClassInput,
): BackstoryDisclosureClass {
  if (input.beatCount === 0) return "unplaced";
  const shown = input.shownCount > 0;
  const hinted = input.hintedCount > 0;
  const withheld = input.withheldCount > 0;
  if (!shown && !hinted && !withheld) return "unrecorded";
  if (shown && hinted && withheld) return "layered";
  if (shown && withheld) return "shown-and-withheld";
  if (shown && hinted) return "shown-and-hinted";
  if (hinted && withheld) return "hinted-and-withheld";
  if (shown) return "shown-only";
  if (hinted) return "hinted-only";
  return "withheld-only";
}

/** How the document lives with the past after its first reveal,
 *  from the reveal-to-aftermath span. Thresholds, stated
 *  plainly, in precedence order: no beats is unplaced; no
 *  reveal is unrevealed; a reveal with no aftermath beat at or
 *  after it is unabsorbed (the knowledge lands and the document
 *  moves on, or ends); a first aftermath in the reveal's own
 *  section or the next is immediate; an aftermath tail — last
 *  aftermath minus reveal — covering at least half the
 *  document's section range (and more than two sections) is
 *  long-tail; anything else is gradual. Aftermath placed only
 *  before the reveal does not absorb it — the past was already
 *  costing something before it was known, counted separately. */
export type BackstoryAftermath =
  | "unplaced" | "unrevealed" | "unabsorbed" | "immediate"
  | "gradual" | "long-tail";

export const BACKSTORY_AFTERMATHS: readonly BackstoryAftermath[] = [
  "unplaced", "unrevealed", "unabsorbed", "immediate", "gradual",
  "long-tail",
];

export const BACKSTORY_AFTERMATH_DEFS:
  readonly BackstoryVocabDef<BackstoryAftermath>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrevealed", name: "Unrevealed",
    description: "No reveal recorded, so there is no aftermath to measure yet." },
  { id: "unabsorbed", name: "Unabsorbed",
    description: "The reveal lands with no confrontation, consequence, or echo at or after it; the knowledge is left where it fell." },
  { id: "immediate", name: "Immediate",
    description: "The present answers the reveal in its own section or the next." },
  { id: "gradual", name: "Gradual",
    description: "Aftermath follows the reveal at a distance, inside half the document." },
  { id: "long-tail", name: "Long tail",
    description: "The aftermath tail covers at least half the document; the past keeps costing or echoing most of the way home." },
];

export function backstoryAftermathById(
  id: string,
): BackstoryVocabDef<BackstoryAftermath> | null {
  return BACKSTORY_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export interface BackstoryAftermathInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first reveal; null when none. */
  revealIndex: number | null;
  /** First aftermath at/after the reveal; null when none. */
  firstAftermathIndex: number | null;
  /** Last aftermath at/after the reveal; null when none. */
  lastAftermathIndex: number | null;
}

export function classifyBackstoryAftermath(
  input: BackstoryAftermathInput,
): BackstoryAftermath {
  const { sectionCount, revealIndex, firstAftermathIndex,
    lastAftermathIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (revealIndex === null) return "unrevealed";
  if (firstAftermathIndex === null || lastAftermathIndex === null) {
    return "unabsorbed";
  }
  if (firstAftermathIndex - revealIndex <= 1) return "immediate";
  const tail = lastAftermathIndex - revealIndex;
  const tailShare = sectionCount <= 1 ? 0 : tail / (sectionCount - 1);
  if (tail > 2 && tailShare >= 0.5) return "long-tail";
  return "gradual";
}

export interface BackstoryMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): BackstoryMixEntry<T>[] => {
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
 *  (hint before trace before … before echo). */
const ROLE_RANK = new Map<BackstoryBeatRole, number>(
  BACKSTORY_BEAT_ROLES.map((role, i) => [role, i]));

export interface BackstoryPlacedBeat extends BackstoryBeat {
  sectionIndex: number;
  segment: BackstorySegmentId;
}

export interface BackstoryReturn {
  /** Index of the marked section the past returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface BackstoryRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface BackstorySegmentProfile {
  segment: BackstorySegmentId;
  beatCount: number;
  seedCount: number;
  showCount: number;
  withholdCount: number;
  revealCount: number;
  aftermathCount: number;
}

export type BackstoryWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One past thread's path around the reveal, from beat
 *  open-thread tags. A thread open at the reveal and still open
 *  in the aftermath is carried past the disclosure unresolved,
 *  as tagged. */
export interface BackstoryThreadTrack {
  threadId: string;
  /** First section index where this thread is tagged open. */
  firstOpenIndex: number;
  lastOpenIndex: number;
  /** Beats tagging this thread open. */
  beatCount: number;
  /** True when tagged open on a reveal beat. */
  openAtReveal: boolean;
  /** True when tagged open in a section after the first reveal. */
  openAfterReveal: boolean;
  /** True when the writer also declared it unresolved at the
   *  reveal on the definition. */
  declaredUnresolved: boolean;
}

/** One person's knowledge of the past, from the definition's
 *  declared knowers/unaware/keepers and the beats' present /
 *  learner / still-unaware tags. Nobody here knows anything the
 *  writer did not declare or tag. */
export interface BackstoryKnowledgeTrack {
  personId: string;
  /** Declared a subject of the past event. */
  isSubject: boolean;
  /** Declared to know before the document opens. */
  declaredKnower: boolean;
  /** Declared not to know when the document opens. */
  declaredUnaware: boolean;
  /** Declared a keeper of the past. */
  isKeeper: boolean;
  /** First section where a beat tags this person learning;
   *  null when never tagged learning. */
  firstLearnIndex: number | null;
  /** Beats tagging this person learning. */
  learnCount: number;
  /** Beats tagging this person present. */
  presentCount: number;
  /** First section where a beat tags this person present. */
  firstPresentIndex: number | null;
  /** True when tagged present on a reveal beat. */
  presentAtReveal: boolean;
  /** Beats tagging this person still unaware. */
  stillUnawareCount: number;
  /** Last section tagging this person still unaware. */
  lastStillUnawareIndex: number | null;
}

/** A change in the recorded disclosure, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface BackstoryDisclosureTransition {
  sectionIndex: number;
  sectionId: string;
  from: BackstoryDisclosure;
  to: BackstoryDisclosure;
}

export interface BackstoryTrack {
  backstoryId: string;
  name: string;
  kind: BackstoryKind;
  declaredStatus: BackstoryStatus;
  temporalDistance: BackstoryTemporalDistance;
  scope: BackstoryScope;
  scopeLabel: string;
  intendedAudience: BackstoryAudience;
  archived: boolean;
  declaredFields: BackstoryDeclaredField[];
  missingFields: BackstoryDeclaredField[];
  state: BackstoryDerivedState;
  revealShape: BackstoryRevealShape;
  drip: BackstoryDrip;
  disclosureClass: BackstoryDisclosureClass;
  aftermath: BackstoryAftermath;
  /** True when declared status and derived state tell different
   *  stories (revealed but unrevealed in the beats; withheld or
   *  deferred but already fully revealed). Described for the
   *  writer to settle; neither record is corrected here. */
  statusMismatch: boolean;
  beats: BackstoryPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: BackstoryMixEntry<BackstoryBeatRole>[];
  disclosureMix: BackstoryMixEntry<BackstoryDisclosure>[];
  audienceMix: BackstoryMixEntry<BackstoryAudience>[];
  reliabilityMix: BackstoryMixEntry<BackstoryReliability>[];
  seedCount: number;
  showCount: number;
  withholdCount: number;
  revealCount: number;
  partialRevealCount: number;
  fullRevealCount: number;
  aftermathCount: number;
  hintCount: number;
  flashbackCount: number;
  falseVersionCount: number;
  confessionCount: number;
  consequenceCount: number;
  /** Beats disclosed shown or told / hinted or implied /
   *  withheld or contradicted — the disclosure-class inputs. */
  shownDisclosureCount: number;
  hintedDisclosureCount: number;
  withheldDisclosureCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: BackstoryBeatRole | null;
  firstSeedIndex: number | null;
  firstShowIndex: number | null;
  firstWithholdIndex: number | null;
  firstRevealIndex: number | null;
  firstRevealPosition: number | null;
  lastRevealIndex: number | null;
  firstFullRevealIndex: number | null;
  firstAftermathIndex: number | null;
  /** Disclosure, audience, reliability, and weight of the first
   *  reveal beat, as tagged there. */
  revealDisclosure: BackstoryDisclosure | null;
  revealAudience: BackstoryAudience | null;
  revealReliability: BackstoryReliability | null;
  revealWeight: BackstoryWeight | null;
  /** Declared target reveal position beside the placed one; the
   *  delta is placed − target (positive = reveal sits later than
   *  declared). Null unless both exist. Described, never scored. */
  targetRevealPosition: number | null;
  placementDelta: number | null;
  /** First reveal index − first seed/show/withhold index; null
   *  unless such a beat sits at or before the reveal. */
  seedToRevealSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  seedToRevealShare: number | null;
  /** Words from the start of the first seed/show/withhold
   *  section to the start of the first-reveal section. Null
   *  unless every section has a word count and the span is
   *  measurable. */
  seedToRevealWords: number | null;
  /** First aftermath at/after the reveal − reveal index; null
   *  when the reveal is unabsorbed or absent. */
  revealToAftermathSections: number | null;
  /** Last beat index − first reveal index: how far the document
   *  runs past the disclosure in this backstory's own beats.
   *  Null when nothing has been revealed. */
  aftermathTailSections: number | null;
  seedBeforeRevealCount: number;
  /** Seed/show/withhold beats after the first reveal — a second
   *  layer still surfacing, or seeding for a deeper reveal. */
  seedAfterRevealCount: number;
  showBeforeRevealCount: number;
  withholdBeforeRevealCount: number;
  /** Withholding/false-version beats after the first reveal —
   *  something is still being kept back past the disclosure. */
  withholdAfterRevealCount: number;
  falseVersionsBeforeReveal: number;
  falseVersionsAfterReveal: number;
  beatsBeforeReveal: number;
  beatsAfterReveal: number;
  /** First beat whose audience includes the reader and whose
   *  disclosure is shown/told — where the reader is given the
   *  past. Null when the reader is never given it outright. */
  firstReaderShownIndex: number | null;
  /** First beat hinting/implying the past to the reader. */
  firstReaderHintIndex: number | null;
  /** First beat whose audience includes the cast and whose
   *  disclosure is shown/told. */
  firstCastShownIndex: number | null;
  /** First beat hinting/implying the past to the cast. */
  firstCastHintIndex: number | null;
  /** Cast-shown index − reader-shown index: positive means the
   *  reader was given the past before the cast, negative the
   *  reverse. Null unless both exist. */
  readerCastKnowledgeGap: number | null;
  readerShownBeatCount: number;
  castShownBeatCount: number;
  /** Beats disclosing to nobody — pure withholding beats. */
  nobodyAudienceCount: number;
  /** Knowledge tracks for everyone declared or tagged. Sorted by
   *  first learn/present index, then id. */
  knowledge: BackstoryKnowledgeTrack[];
  /** Distinct people declared or tagged in any knowledge role. */
  personCount: number;
  /** Declared knowers / unaware / keepers, as declared. Sorted. */
  declaredKnowerIds: string[];
  declaredUnawareIds: string[];
  keeperIds: string[];
  /** Keepers not declared among the knowers. Sorted. */
  keepersNotKnowersIds: string[];
  /** People declared both knower and unaware — the two records
   *  disagree, reported for the writer to settle. Sorted. */
  knowerUnawareOverlapIds: string[];
  /** Declared-unaware people a beat tags learning. Sorted. */
  unawareWhoLearnIds: string[];
  /** Declared-unaware people never tagged learning. Sorted. */
  unawareNeverLearnIds: string[];
  /** People tagged learning who were declared neither knower
   *  nor unaware. Sorted. */
  undeclaredLearnerIds: string[];
  /** Declared knowers a beat also tags learning — they may be
   *  learning a deeper layer, or the records disagree. Sorted. */
  knowersWhoLearnIds: string[];
  /** People tagged still unaware in a section after the first
   *  reveal — the disclosure passed them by, as tagged. Sorted. */
  stillUnawareAfterRevealIds: string[];
  /** Present-beat links declared on the definition. Sorted. */
  declaredPresentBeatIds: string[];
  /** Present-beat links tagged on beats. Sorted. */
  beatPresentBeatIds: string[];
  /** Union of declared and beat-tagged present-beat links. */
  presentBeatIds: string[];
  presentBeatLinkCount: number;
  /** Beats carrying at least one present-beat link, and beats
   *  whose role ties the past to the present (confrontation /
   *  consequence) whether or not a link id is recorded. */
  presentLinkedBeatCount: number;
  presentLinkRoleCount: number;
  /** Present-linked beats before / in / after the first reveal's
   *  section. */
  presentLinksBeforeReveal: number;
  presentLinksAtReveal: number;
  presentLinksAfterReveal: number;
  /** Threads tagged open on a reveal beat — unresolved at the
   *  reveal, as tagged there. Sorted. */
  unresolvedAtRevealThreadIds: string[];
  /** Of those, the ones still tagged open after the reveal. */
  threadsCarriedPastRevealIds: string[];
  /** Declared unresolved threads no reveal beat tags open. */
  declaredThreadsAbsentAtRevealIds: string[];
  /** Threads tagged open at the reveal the definition did not
   *  declare unresolved. */
  undeclaredThreadsAtRevealIds: string[];
  threads: BackstoryThreadTrack[];
  threadCount: number;
  /** Last recorded non-unspecified disclosure. */
  finalDisclosure: BackstoryDisclosure;
  disclosureTransitions: BackstoryDisclosureTransition[];
  segments: BackstorySegmentProfile[];
  returns: BackstoryReturn[];
  runs: BackstoryRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  /** Document sections after the first reveal. */
  sectionsAfterReveal: number | null;
  meanWeight: number | null;
  maxWeight: BackstoryWeight | null;
  /** Section of the canonically first heaviest beat; beside
   *  firstRevealIndex it shows whether the heaviest tagged beat
   *  is the reveal. Null when unplaced. */
  heaviestBeatIndex: number | null;
  heaviestBeatIsReveal: boolean | null;
  /** Mean weight of beats before / after the reveal section.
   *  Null when a side is empty or nothing has been revealed. */
  meanWeightBeforeReveal: number | null;
  meanWeightAfterReveal: number | null;
  weightDirection: BackstoryWeightDirection;
  notes: BackstoryDepthNote[];
}

export interface AnalyzeBackstoriesOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  revealClusterSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isRevealed = (state: BackstoryDerivedState): boolean =>
  state === "revealed" || state === "revealed-with-aftermath";

const statusMismatchOf = (
  declared: BackstoryStatus, state: BackstoryDerivedState,
): boolean => {
  switch (declared) {
    case "revealed": return !isRevealed(state);
    case "planned": return isRevealed(state);
    case "withheld": return isRevealed(state);
    case "deferred": return isRevealed(state);
    default: return false;
  }
};

function trackNotes(
  definition: BackstoryDefinition,
  track: Omit<BackstoryTrack, "notes">,
  dormantAfter: number,
): BackstoryDepthNote[] {
  const notes: BackstoryDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: definition.id });
  const live = !definition.archived && definition.status !== "discarded";
  if (track.state === "unplaced" && live &&
      definition.status !== "planned") {
    push("unplaced-backstory",
      `"${definition.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${definition.name}" is declared "${definition.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (track.drip === "immediate" && live) {
    push("reveal-without-seeding",
      `"${definition.name}" is revealed with no seed, show, or withhold beat at or before it; an outright telling lives here on purpose, anything else is worth a glance.`);
  }
  if (track.state === "hinted-only" && live &&
      definition.status !== "withheld" &&
      definition.status !== "deferred") {
    push("hinted-never-revealed",
      `"${definition.name}" is hinted at but never shown or revealed; an outline-only past, or a reveal still to place.`);
  }
  if (track.state === "shown-unrevealed") {
    push("shown-never-told",
      `"${definition.name}" is shown in memory or flashback with no reveal beat; the reader may know what nobody in the cast has been told.`);
  }
  if (track.state === "consequence-without-source") {
    push("consequence-without-source",
      `"${definition.name}" has confrontation, consequence, or echo beats with nothing seeding or revealing the past behind them; the cost is on the page, its source is not.`);
  }
  if (track.aftermath === "unabsorbed" && live &&
      definition.status !== "deferred") {
    push("reveal-unabsorbed",
      `"${definition.name}" is revealed with no aftermath beat at or after it; the knowledge lands and the document moves on.`);
  }
  if (track.fullRevealCount > 1) {
    push("multiple-full-reveals",
      `"${definition.name}" has ${track.fullRevealCount} full-reveal beats; a disclosure in movements, to different audiences, or two pasts filed as one.`);
  }
  if (track.withholdAfterRevealCount > 0) {
    push("withholding-after-reveal",
      `"${definition.name}" withholds or substitutes ${track.withholdAfterRevealCount} beat(s) after its reveal; a deeper layer is still being kept back past the disclosure.`);
  }
  if (track.seedAfterRevealCount > 0) {
    push("seeding-after-reveal",
      `"${definition.name}" seeds, shows, or withholds ${track.seedAfterRevealCount} beat(s) after its reveal; a second layer surfacing, or seeding for a deeper reveal.`);
  }
  if (track.falseVersionsAfterReveal > 0) {
    push("false-version-after-reveal",
      `"${definition.name}" gives a false version after its reveal; the substitute outlives the disclosure, for someone.`);
  }
  if (track.readerCastKnowledgeGap !== null &&
      track.readerCastKnowledgeGap !== 0) {
    push("reader-cast-knowledge-gap",
      track.readerCastKnowledgeGap > 0
        ? `"${definition.name}" is given to the reader ${track.readerCastKnowledgeGap} section(s) before the cast is given it.`
        : `"${definition.name}" is given to the cast ${-track.readerCastKnowledgeGap} section(s) before the reader is given it.`);
  }
  if (track.firstReaderShownIndex !== null &&
      track.firstCastShownIndex === null && track.beatCount > 0) {
    push("reader-knows-cast-does-not",
      `"${definition.name}" is shown or told to the reader with no beat giving it to the cast; the cast is living beside a past only the reader holds.`);
  }
  if (track.firstCastShownIndex !== null &&
      track.firstReaderShownIndex === null && track.beatCount > 0) {
    push("cast-knows-reader-does-not",
      `"${definition.name}" is shown or told to the cast with no beat giving it to the reader; the telling happens off the reader's page.`);
  }
  if (track.threadsCarriedPastRevealIds.length > 0) {
    push("threads-carried-past-reveal",
      `"${definition.name}" carries ${track.threadsCarriedPastRevealIds.length} past thread(s) unresolved through its reveal and past it: ${track.threadsCarriedPastRevealIds.join(", ")}.`);
  }
  if (track.declaredThreadsAbsentAtRevealIds.length > 0 &&
      track.revealCount > 0) {
    push("declared-threads-absent-at-reveal",
      `"${definition.name}" declares thread(s) ${track.declaredThreadsAbsentAtRevealIds.join(", ")} unresolved at the reveal, but no reveal beat tags them open.`);
  }
  if (track.keepersNotKnowersIds.length > 0) {
    push("keeper-not-knower",
      `"${definition.name}" is kept back by ${track.keepersNotKnowersIds.join(", ")}, not declared among its knowers; they may be guarding a door they have never opened.`);
  }
  if (track.knowerUnawareOverlapIds.length > 0) {
    push("knower-also-unaware",
      `"${definition.name}" declares ${track.knowerUnawareOverlapIds.join(", ")} as both knower and unaware; the two records disagree.`);
  }
  if (track.stillUnawareAfterRevealIds.length > 0) {
    push("still-unaware-after-reveal",
      `"${definition.name}" is revealed while ${track.stillUnawareAfterRevealIds.join(", ")} is still tagged unaware after it; the disclosure passed them by.`);
  }
  if (track.beatCount > 0 && track.presentBeatLinkCount === 0 &&
      track.presentLinkRoleCount === 0 && live) {
    push("no-present-beat-link",
      `"${definition.name}" surfaces with no present-beat link and no confrontation or consequence beat; the past is on the page, its present-tense touch is unrecorded.`);
  }
  if (track.placementDelta !== null &&
      Math.abs(track.placementDelta) >= 0.25 && live) {
    push("reveal-drifted-from-target",
      `"${definition.name}" is revealed at ${track.firstRevealPosition} of the document against a declared target of ${track.targetRevealPosition}; the disclosure has drifted as the draft grew, or the target is stale.`);
  }
  if ((definition.status === "seeding" ||
        definition.status === "revealing") &&
      track.fullRevealCount === 0 &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= dormantAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("dormant-backstory",
      `"${definition.name}" is ${definition.status} but untouched for the last ${track.sectionsAfterLastBeat} section(s); gathering, or gone quiet.`);
  }
  if (definition.status === "discarded" && isRevealed(track.state)) {
    push("discarded-but-revealed",
      `"${definition.name}" is discarded but fully revealed in the beats; kept readable, as discarded pasts are.`);
  }
  return notes;
}

function buildTrack(
  definition: BackstoryDefinition,
  placed: BackstoryPlacedBeat[],
  sections: readonly BackstorySectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): BackstoryTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly BackstoryBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const seeds = inGroup(BACKSTORY_SEED_ROLES);
  const shows = inGroup(BACKSTORY_SHOW_ROLES);
  const withholds = inGroup(BACKSTORY_WITHHOLD_ROLES);
  const reveals = inGroup(BACKSTORY_REVEAL_ROLES);
  const partialReveals = inGroup(BACKSTORY_PARTIAL_REVEAL_ROLES);
  const fullReveals = inGroup(BACKSTORY_FULL_REVEAL_ROLES);
  const aftermaths = inGroup(BACKSTORY_AFTERMATH_ROLES);
  const falseVersions = beats.filter((b) => b.role === "false-version");
  const firstReveal = reveals[0] ?? null;
  const lastReveal = reveals[reveals.length - 1] ?? null;
  const revealIndex = firstReveal?.sectionIndex ?? null;
  const seedLike = [...seeds, ...shows, ...withholds].sort((a, b) =>
    a.sectionIndex - b.sectionIndex);
  const firstSeedLike = seedLike[0] ?? null;
  const aftermathsAtOrAfterReveal = revealIndex === null ? []
    : aftermaths.filter((b) => b.sectionIndex >= revealIndex);
  const shownDisclosure = beats.filter(
    (b) => b.disclosure === "shown" || b.disclosure === "told");
  const hintedDisclosure = beats.filter(
    (b) => b.disclosure === "hinted" || b.disclosure === "implied");
  const withheldDisclosure = beats.filter(
    (b) => b.disclosure === "withheld" ||
      b.disclosure === "contradicted");
  const state = deriveBackstoryState({
    hasSeed: seeds.length > 0,
    hasShow: shows.length > 0,
    hasWithhold: withholds.length > 0,
    hasPartialReveal: partialReveals.length > 0,
    hasFullReveal: fullReveals.length > 0,
    hasAftermath: aftermaths.length > 0,
    beatCount: beats.length,
  });
  const revealShape = classifyBackstoryRevealShape({
    sectionCount, beatCount: beats.length, revealIndex,
  });
  const drip = classifyBackstoryDrip({
    sectionCount,
    beatCount: beats.length,
    firstSeedIndex: firstSeedLike?.sectionIndex ?? null,
    revealIndex,
  });
  const disclosureClass = classifyBackstoryDisclosure({
    beatCount: beats.length,
    shownCount: shownDisclosure.length,
    hintedCount: hintedDisclosure.length,
    withheldCount: withheldDisclosure.length,
  });
  const aftermath = classifyBackstoryAftermath({
    sectionCount,
    beatCount: beats.length,
    revealIndex,
    firstAftermathIndex:
      aftermathsAtOrAfterReveal[0]?.sectionIndex ?? null,
    lastAftermathIndex:
      aftermathsAtOrAfterReveal[aftermathsAtOrAfterReveal.length - 1]
        ?.sectionIndex ?? null,
  });
  const seedToRevealSections = firstSeedLike && revealIndex !== null &&
      firstSeedLike.sectionIndex <= revealIndex
    ? revealIndex - firstSeedLike.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const seedToRevealWords =
    seedToRevealSections !== null && allCounted && firstSeedLike &&
      revealIndex !== null
      ? sections
          .slice(firstSeedLike.sectionIndex, revealIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: BackstoryReturn[] = [];
  const runs: BackstoryRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as BackstoryRun;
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
  const segments: BackstorySegmentProfile[] = BACKSTORY_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        seedCount: inSegment.filter(
          (b) => BACKSTORY_SEED_ROLES.includes(b.role)).length,
        showCount: inSegment.filter(
          (b) => BACKSTORY_SHOW_ROLES.includes(b.role)).length,
        withholdCount: inSegment.filter(
          (b) => BACKSTORY_WITHHOLD_ROLES.includes(b.role)).length,
        revealCount: inSegment.filter(
          (b) => BACKSTORY_REVEAL_ROLES.includes(b.role)).length,
        aftermathCount: inSegment.filter(
          (b) => BACKSTORY_AFTERMATH_ROLES.includes(b.role)).length,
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
  const weightDirection: BackstoryWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const aroundReveal = (list: BackstoryPlacedBeat[]) => ({
    before: revealIndex === null ? 0
      : list.filter((b) => b.sectionIndex < revealIndex).length,
    at: revealIndex === null ? 0
      : list.filter((b) => b.sectionIndex === revealIndex).length,
    after: revealIndex === null ? 0
      : list.filter((b) => b.sectionIndex > revealIndex).length,
  });
  const falseVersionAround = aroundReveal(falseVersions);
  const reachesReader = (b: BackstoryPlacedBeat): boolean =>
    b.audience === "reader" || b.audience === "reader-and-cast";
  const reachesCast = (b: BackstoryPlacedBeat): boolean =>
    b.audience === "cast" || b.audience === "reader-and-cast";
  const isShownLike = (b: BackstoryPlacedBeat): boolean =>
    b.disclosure === "shown" || b.disclosure === "told";
  const isHintedLike = (b: BackstoryPlacedBeat): boolean =>
    b.disclosure === "hinted" || b.disclosure === "implied";
  const readerShown = beats.filter(
    (b) => reachesReader(b) && isShownLike(b));
  const castShown = beats.filter((b) => reachesCast(b) && isShownLike(b));
  const firstReaderShownIndex = readerShown[0]?.sectionIndex ?? null;
  const firstCastShownIndex = castShown[0]?.sectionIndex ?? null;
  const disclosureTransitions: BackstoryDisclosureTransition[] = [];
  let lastDisclosure: BackstoryDisclosure = "unspecified";
  for (const beat of beats) {
    if (beat.disclosure === "unspecified") continue;
    if (lastDisclosure !== "unspecified" &&
        beat.disclosure !== lastDisclosure) {
      disclosureTransitions.push({
        sectionIndex: beat.sectionIndex,
        sectionId: beat.sectionId,
        from: lastDisclosure,
        to: beat.disclosure,
      });
    }
    lastDisclosure = beat.disclosure;
  }
  const declaredThreadSet = new Set(definition.unresolvedThreadIds);
  const threadMap = new Map<string, BackstoryThreadTrack>();
  for (const beat of beats) {
    for (const threadId of beat.openThreadIds) {
      const existing = threadMap.get(threadId);
      if (existing) {
        existing.beatCount += 1;
        existing.firstOpenIndex = Math.min(
          existing.firstOpenIndex, beat.sectionIndex);
        existing.lastOpenIndex = Math.max(
          existing.lastOpenIndex, beat.sectionIndex);
        existing.openAtReveal = existing.openAtReveal ||
          BACKSTORY_REVEAL_ROLES.includes(beat.role);
        existing.openAfterReveal = existing.openAfterReveal ||
          (revealIndex !== null && beat.sectionIndex > revealIndex);
      } else {
        threadMap.set(threadId, {
          threadId,
          firstOpenIndex: beat.sectionIndex,
          lastOpenIndex: beat.sectionIndex,
          beatCount: 1,
          openAtReveal: BACKSTORY_REVEAL_ROLES.includes(beat.role),
          openAfterReveal: revealIndex !== null &&
            beat.sectionIndex > revealIndex,
          declaredUnresolved: declaredThreadSet.has(threadId),
        });
      }
    }
  }
  const threads = [...threadMap.values()].sort((a, b) =>
    a.firstOpenIndex - b.firstOpenIndex ||
    a.threadId.localeCompare(b.threadId));
  const unresolvedAtRevealThreadIds = threads
    .filter((t) => t.openAtReveal).map((t) => t.threadId).sort();
  const atRevealSet = new Set(unresolvedAtRevealThreadIds);
  const subjectSet = new Set(definition.subjectIds);
  const knowerSet = new Set(definition.knowerIds);
  const unawareSet = new Set(definition.unawareIds);
  const keeperSet = new Set(definition.keeperIds);
  const knowledgeMap = new Map<string, BackstoryKnowledgeTrack>();
  const knowledgeFor = (personId: string): BackstoryKnowledgeTrack => {
    let track = knowledgeMap.get(personId);
    if (!track) {
      track = {
        personId,
        isSubject: subjectSet.has(personId),
        declaredKnower: knowerSet.has(personId),
        declaredUnaware: unawareSet.has(personId),
        isKeeper: keeperSet.has(personId),
        firstLearnIndex: null,
        learnCount: 0,
        presentCount: 0,
        firstPresentIndex: null,
        presentAtReveal: false,
        stillUnawareCount: 0,
        lastStillUnawareIndex: null,
      };
      knowledgeMap.set(personId, track);
    }
    return track;
  };
  for (const personId of [
    ...definition.subjectIds, ...definition.knowerIds,
    ...definition.unawareIds, ...definition.keeperIds,
  ]) {
    knowledgeFor(personId);
  }
  for (const beat of beats) {
    for (const personId of beat.presentIds) {
      const track = knowledgeFor(personId);
      track.presentCount += 1;
      track.firstPresentIndex = track.firstPresentIndex === null
        ? beat.sectionIndex
        : Math.min(track.firstPresentIndex, beat.sectionIndex);
      track.presentAtReveal = track.presentAtReveal ||
        BACKSTORY_REVEAL_ROLES.includes(beat.role);
    }
    for (const personId of beat.learnerIds) {
      const track = knowledgeFor(personId);
      track.learnCount += 1;
      track.firstLearnIndex = track.firstLearnIndex === null
        ? beat.sectionIndex
        : Math.min(track.firstLearnIndex, beat.sectionIndex);
    }
    for (const personId of beat.stillUnawareIds) {
      const track = knowledgeFor(personId);
      track.stillUnawareCount += 1;
      track.lastStillUnawareIndex =
        track.lastStillUnawareIndex === null
          ? beat.sectionIndex
          : Math.max(track.lastStillUnawareIndex, beat.sectionIndex);
    }
  }
  const knowledge = [...knowledgeMap.values()].sort((a, b) => {
    const aIndex = a.firstLearnIndex ?? a.firstPresentIndex ??
      Number.MAX_SAFE_INTEGER;
    const bIndex = b.firstLearnIndex ?? b.firstPresentIndex ??
      Number.MAX_SAFE_INTEGER;
    return aIndex - bIndex || a.personId.localeCompare(b.personId);
  });
  const declaredPresentBeatIds =
    [...definition.linkedPresentBeatIds].sort();
  const beatPresentBeatIds = [...new Set(
    beats.flatMap((b) => b.presentBeatIds))].sort();
  const presentBeatIds = [...new Set([
    ...declaredPresentBeatIds, ...beatPresentBeatIds])].sort();
  const presentLinkedBeats = beats.filter(
    (b) => b.presentBeatIds.length > 0);
  const presentLinkAround = aroundReveal(presentLinkedBeats);
  const heaviest = beats.length
    ? beats.reduce((best, b) => (b.weight > best.weight ? b : best))
    : null;
  const meanOf = (list: BackstoryPlacedBeat[]): number | null =>
    list.length
      ? round2(list.reduce((sum, b) => sum + b.weight, 0) / list.length)
      : null;
  const firstRevealPosition = revealIndex === null ? null
    : positionOf(revealIndex, sectionCount);
  const { declared, missing } = backstoryDeclaredFields(definition);
  const countRole = (role: BackstoryBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const partial: Omit<BackstoryTrack, "notes"> = {
    backstoryId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    temporalDistance: definition.temporalDistance,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    intendedAudience: definition.intendedAudience,
    archived: definition.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    revealShape,
    drip,
    disclosureClass,
    aftermath,
    statusMismatch: statusMismatchOf(definition.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), BACKSTORY_BEAT_ROLES),
    disclosureMix: mixOf(
      beats.map((b) => b.disclosure), BACKSTORY_DISCLOSURES),
    audienceMix: mixOf(beats.map((b) => b.audience), BACKSTORY_AUDIENCES),
    reliabilityMix: mixOf(
      beats.map((b) => b.reliability), BACKSTORY_RELIABILITIES),
    seedCount: seeds.length,
    showCount: shows.length,
    withholdCount: withholds.length,
    revealCount: reveals.length,
    partialRevealCount: partialReveals.length,
    fullRevealCount: fullReveals.length,
    aftermathCount: aftermaths.length,
    hintCount: countRole("hint"),
    flashbackCount: countRole("flashback"),
    falseVersionCount: falseVersions.length,
    confessionCount: countRole("confession"),
    consequenceCount: countRole("consequence"),
    shownDisclosureCount: shownDisclosure.length,
    hintedDisclosureCount: hintedDisclosure.length,
    withheldDisclosureCount: withheldDisclosure.length,
    firstBeatIndex,
    lastBeatIndex,
    finalBeatRole: beats[beats.length - 1]?.role ?? null,
    firstSeedIndex: seeds[0]?.sectionIndex ?? null,
    firstShowIndex: shows[0]?.sectionIndex ?? null,
    firstWithholdIndex: withholds[0]?.sectionIndex ?? null,
    firstRevealIndex: revealIndex,
    firstRevealPosition,
    lastRevealIndex: lastReveal?.sectionIndex ?? null,
    firstFullRevealIndex: fullReveals[0]?.sectionIndex ?? null,
    firstAftermathIndex: aftermaths[0]?.sectionIndex ?? null,
    revealDisclosure: firstReveal?.disclosure ?? null,
    revealAudience: firstReveal?.audience ?? null,
    revealReliability: firstReveal?.reliability ?? null,
    revealWeight: firstReveal?.weight ?? null,
    targetRevealPosition: definition.targetRevealPosition,
    placementDelta: firstRevealPosition !== null &&
        definition.targetRevealPosition !== null
      ? round2(firstRevealPosition - definition.targetRevealPosition)
      : null,
    seedToRevealSections,
    seedToRevealShare: seedToRevealSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(seedToRevealSections / (sectionCount - 1)),
    seedToRevealWords,
    revealToAftermathSections: revealIndex !== null &&
        aftermathsAtOrAfterReveal[0]
      ? aftermathsAtOrAfterReveal[0].sectionIndex - revealIndex : null,
    aftermathTailSections: revealIndex !== null && lastBeatIndex !== null
      ? lastBeatIndex - revealIndex : null,
    seedBeforeRevealCount: revealIndex === null ? 0
      : seedLike.filter((b) => b.sectionIndex <= revealIndex).length,
    seedAfterRevealCount: revealIndex === null ? 0
      : seedLike.filter((b) => b.sectionIndex > revealIndex).length,
    showBeforeRevealCount: revealIndex === null ? 0
      : shows.filter((b) => b.sectionIndex <= revealIndex).length,
    withholdBeforeRevealCount: revealIndex === null ? 0
      : withholds.filter((b) => b.sectionIndex <= revealIndex).length,
    withholdAfterRevealCount: revealIndex === null ? 0
      : withholds.filter((b) => b.sectionIndex > revealIndex).length,
    falseVersionsBeforeReveal: falseVersionAround.before +
      falseVersionAround.at,
    falseVersionsAfterReveal: falseVersionAround.after,
    beatsBeforeReveal: revealIndex === null ? 0
      : beats.filter((b) => b.sectionIndex < revealIndex).length,
    beatsAfterReveal: revealIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > revealIndex).length,
    firstReaderShownIndex,
    firstReaderHintIndex: beats.find(
      (b) => reachesReader(b) && isHintedLike(b))?.sectionIndex ?? null,
    firstCastShownIndex,
    firstCastHintIndex: beats.find(
      (b) => reachesCast(b) && isHintedLike(b))?.sectionIndex ?? null,
    readerCastKnowledgeGap: firstReaderShownIndex !== null &&
        firstCastShownIndex !== null
      ? firstCastShownIndex - firstReaderShownIndex : null,
    readerShownBeatCount: readerShown.length,
    castShownBeatCount: castShown.length,
    nobodyAudienceCount: beats.filter(
      (b) => b.audience === "nobody").length,
    knowledge,
    personCount: knowledge.length,
    declaredKnowerIds: [...definition.knowerIds].sort(),
    declaredUnawareIds: [...definition.unawareIds].sort(),
    keeperIds: [...definition.keeperIds].sort(),
    keepersNotKnowersIds: definition.keeperIds
      .filter((id) => !knowerSet.has(id)).sort(),
    knowerUnawareOverlapIds: definition.knowerIds
      .filter((id) => unawareSet.has(id)).sort(),
    unawareWhoLearnIds: knowledge
      .filter((k) => k.declaredUnaware && k.learnCount > 0)
      .map((k) => k.personId).sort(),
    unawareNeverLearnIds: knowledge
      .filter((k) => k.declaredUnaware && k.learnCount === 0)
      .map((k) => k.personId).sort(),
    undeclaredLearnerIds: knowledge
      .filter((k) => k.learnCount > 0 && !k.declaredKnower &&
        !k.declaredUnaware)
      .map((k) => k.personId).sort(),
    knowersWhoLearnIds: knowledge
      .filter((k) => k.declaredKnower && k.learnCount > 0)
      .map((k) => k.personId).sort(),
    stillUnawareAfterRevealIds: revealIndex === null ? []
      : knowledge
          .filter((k) => k.lastStillUnawareIndex !== null &&
            k.lastStillUnawareIndex > revealIndex)
          .map((k) => k.personId).sort(),
    declaredPresentBeatIds,
    beatPresentBeatIds,
    presentBeatIds,
    presentBeatLinkCount: presentBeatIds.length,
    presentLinkedBeatCount: presentLinkedBeats.length,
    presentLinkRoleCount: inGroup(BACKSTORY_PRESENT_LINK_ROLES).length,
    presentLinksBeforeReveal: presentLinkAround.before,
    presentLinksAtReveal: presentLinkAround.at,
    presentLinksAfterReveal: presentLinkAround.after,
    unresolvedAtRevealThreadIds,
    threadsCarriedPastRevealIds: threads
      .filter((t) => t.openAtReveal && t.openAfterReveal)
      .map((t) => t.threadId).sort(),
    declaredThreadsAbsentAtRevealIds: definition.unresolvedThreadIds
      .filter((id) => !atRevealSet.has(id)).sort(),
    undeclaredThreadsAtRevealIds: unresolvedAtRevealThreadIds
      .filter((id) => !declaredThreadSet.has(id)),
    threads,
    threadCount: threads.length,
    finalDisclosure: lastDisclosure,
    disclosureTransitions,
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstBeat: firstBeatIndex,
    sectionsAfterLastBeat: lastBeatIndex === null ? null
      : sectionCount - 1 - lastBeatIndex,
    sectionsAfterReveal: revealIndex === null ? null
      : sectionCount - 1 - revealIndex,
    meanWeight: meanOf(beats),
    maxWeight: beats.length
      ? (Math.max(...weights) as BackstoryWeight) : null,
    heaviestBeatIndex: heaviest?.sectionIndex ?? null,
    heaviestBeatIsReveal: heaviest && revealIndex !== null
      ? BACKSTORY_REVEAL_ROLES.includes(heaviest.role) : null,
    meanWeightBeforeReveal: revealIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex < revealIndex)),
    meanWeightAfterReveal: revealIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex > revealIndex)),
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

export interface BackstorySectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: BackstorySegmentId;
  beatCount: number;
  backstoryIds: string[];
  seedBackstoryIds: string[];
  showBackstoryIds: string[];
  withholdBackstoryIds: string[];
  /** Backstories revealed in this section. */
  revealBackstoryIds: string[];
  aftermathBackstoryIds: string[];
  roleMix: BackstoryMixEntry<BackstoryBeatRole>[];
  disclosureMix: BackstoryMixEntry<BackstoryDisclosure>[];
  audienceMix: BackstoryMixEntry<BackstoryAudience>[];
  meanWeight: number | null;
}

export type BackstoryCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface BackstoryCooccurrence {
  backstoryAId: string;
  backstoryBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: BackstoryCooccurrenceRelation;
  /** Sections where both backstories are revealed — two pasts
   *  surfacing in one scene, or one past filed under two names. */
  revealSharedSectionIds: string[];
  /** Sections where one backstory is seeding/showing/withholding
   *  while the other is revealed — one past surfacing in the
   *  light of another. */
  seedRevealSharedSectionIds: string[];
}

export interface BackstoryConcentration {
  /** Shannon entropy (nats) over per-backstory beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten backstories. */
  effectiveBackstoryCount: number;
  topBackstoryId: string | null;
  topShare: number;
  beatenBackstoryCount: number;
}

export function backstoryConcentration(
  tracks: readonly BackstoryTrack[],
): BackstoryConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveBackstoryCount: 0, topBackstoryId: null,
      topShare: 0, beatenBackstoryCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as BackstoryTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.backstoryId.localeCompare(top.backstoryId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveBackstoryCount: round2(Math.exp(entropy)),
    topBackstoryId: top.backstoryId,
    topShare: share(top.beatCount, total),
    beatenBackstoryCount: beaten.length,
  };
}

export interface BackstorySpanStats {
  /** Backstories with a measurable seed-to-reveal span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

/** Spacing of first reveals across the document. Gaps are
 *  section distances between successive first reveals (0 = two
 *  backstories revealed in one section); the reveal-free runs
 *  include the stretches before the first reveal and after the
 *  last. */
export interface BackstoryRevealSpacing {
  /** Backstories with a placed reveal. */
  revealedCount: number;
  /** First-reveal section indices, ascending. */
  revealIndices: number[];
  /** Distances between successive first reveals, in order. */
  gaps: number[];
  minGap: number | null;
  medianGap: number | null;
  maxGap: number | null;
  meanGap: number | null;
  /** Pairs of backstories whose first reveals sit within the
   *  cluster threshold of each other. */
  clusteredPairs: {
    backstoryAId: string; backstoryBId: string; gap: number;
  }[];
  /** Longest stretch of sections carrying no reveal, counting
   *  the run before the first reveal and after the last; the
   *  whole document when nothing has been revealed. */
  longestRevealFreeRun: number;
  sectionsBeforeFirstReveal: number | null;
  sectionsAfterLastReveal: number | null;
}

const medianOf = (sorted: readonly number[]): number | null =>
  sorted.length === 0 ? null
  : sorted.length % 2 === 1
    ? (sorted[Math.floor(sorted.length / 2)] as number)
    : round2(((sorted[sorted.length / 2 - 1] as number) +
        (sorted[sorted.length / 2] as number)) / 2);

export interface BackstoryAnalysis {
  backstoryCount: number;
  activeBackstoryCount: number;
  archivedBackstoryCount: number;
  sectionCount: number;
  /** Beats that landed on a known backstory and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown backstory or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: BackstoryTrack[];
  sectionProfiles: BackstorySectionProfile[];
  /** Portfolio mixes. Kind/status/temporal/scope mixes count
   *  definitions; role, disclosure, audience, and reliability
   *  mixes count beats; state, reveal-shape, drip, disclosure-
   *  class, and aftermath mixes count tracks. */
  roleMix: BackstoryMixEntry<BackstoryBeatRole>[];
  disclosureMix: BackstoryMixEntry<BackstoryDisclosure>[];
  audienceMix: BackstoryMixEntry<BackstoryAudience>[];
  reliabilityMix: BackstoryMixEntry<BackstoryReliability>[];
  kindMix: BackstoryMixEntry<BackstoryKind>[];
  statusMix: BackstoryMixEntry<BackstoryStatus>[];
  temporalDistanceMix: BackstoryMixEntry<BackstoryTemporalDistance>[];
  scopeMix: BackstoryMixEntry<BackstoryScope>[];
  stateMix: BackstoryMixEntry<BackstoryDerivedState>[];
  revealShapeMix: BackstoryMixEntry<BackstoryRevealShape>[];
  dripMix: BackstoryMixEntry<BackstoryDrip>[];
  disclosureClassMix: BackstoryMixEntry<BackstoryDisclosureClass>[];
  aftermathMix: BackstoryMixEntry<BackstoryAftermath>[];
  /** Opening/middle/closing totals across every backstory. */
  segmentTotals: BackstorySegmentProfile[];
  spanStats: BackstorySpanStats;
  revealSpacing: BackstoryRevealSpacing;
  concentration: BackstoryConcentration;
  cooccurrence: BackstoryCooccurrence[];
  /** Fully revealed in the beats, any declared status. */
  revealedBackstoryIds: string[];
  partiallyRevealedBackstoryIds: string[];
  shownUnrevealedBackstoryIds: string[];
  hintedOnlyBackstoryIds: string[];
  withheldOnlyBackstoryIds: string[];
  /** Beaten but with no reveal recorded. */
  unrevealedBackstoryIds: string[];
  /** Declared withheld, whatever their beats say. */
  declaredWithheldBackstoryIds: string[];
  immediateBackstoryIds: string[];
  longDripBackstoryIds: string[];
  /** Reveal in the final section. */
  terminalBackstoryIds: string[];
  /** Revealed with no aftermath at or after the disclosure. */
  unabsorbedBackstoryIds: string[];
  /** Shown/told to the reader, never given to the cast. */
  readerOnlyBackstoryIds: string[];
  /** Shown/told to the cast, never given to the reader. */
  castOnlyBackstoryIds: string[];
  /** At least one past thread unresolved at the reveal, as tagged. */
  unresolvedAtRevealBackstoryIds: string[];
  /** No present-beat link and no confrontation/consequence beat. */
  noPresentLinkBackstoryIds: string[];
  /** Backstories with at least one beat in the final section. */
  finalSectionBackstoryIds: string[];
  /** Earliest / latest first-reveal section across the
   *  portfolio; null when nothing has been revealed. */
  firstRevealIndex: number | null;
  lastRevealIndex: number | null;
  notes: BackstoryDepthNote[];
}

export function analyzeBackstories(
  definitions: readonly BackstoryDefinition[],
  beats: readonly BackstoryBeat[],
  sections: readonly BackstorySectionRef[],
  options: AnalyzeBackstoriesOptions = {},
): BackstoryAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_BACKSTORY_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_BACKSTORY_DORMANT_SECTIONS);
  const clusterWithin = cleanThreshold(
    options.revealClusterSections,
    DEFAULT_BACKSTORY_REVEAL_CLUSTER_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const backstoryIds = new Set(definitions.map((d) => d.id));
  const placedByBackstory = new Map<string, BackstoryPlacedBeat[]>();
  const notes: BackstoryDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !backstoryIds.has(beat.backstoryId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for backstory "${beat.backstoryId}" in section "${beat.sectionId}" points at an unknown backstory or section and was not counted.`,
        refId: beat.backstoryId,
      });
      continue;
    }
    const key = backstoryBeatKey(
      beat.backstoryId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: BackstoryPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: BACKSTORY_SEGMENTS[
        backstorySegmentOf(index, sections.length)] as BackstorySegmentId,
    };
    const list = placedByBackstory.get(beat.backstoryId) ?? [];
    list.push(placed);
    placedByBackstory.set(beat.backstoryId, list);
  }
  const tracks = definitions.map((definition) => buildTrack(
    definition, placedByBackstory.get(definition.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: BackstorySectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly BackstoryBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.backstoryId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: BACKSTORY_SEGMENTS[
          backstorySegmentOf(index, sections.length)] as BackstorySegmentId,
        beatCount: inSection.length,
        backstoryIds: [...new Set(
          inSection.map((b) => b.backstoryId))].sort(),
        seedBackstoryIds: idsOf(BACKSTORY_SEED_ROLES),
        showBackstoryIds: idsOf(BACKSTORY_SHOW_ROLES),
        withholdBackstoryIds: idsOf(BACKSTORY_WITHHOLD_ROLES),
        revealBackstoryIds: idsOf(BACKSTORY_REVEAL_ROLES),
        aftermathBackstoryIds: idsOf(BACKSTORY_AFTERMATH_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), BACKSTORY_BEAT_ROLES),
        disclosureMix: mixOf(
          inSection.map((b) => b.disclosure), BACKSTORY_DISCLOSURES),
        audienceMix: mixOf(
          inSection.map((b) => b.audience), BACKSTORY_AUDIENCES),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: BackstorySegmentProfile[] = BACKSTORY_SEGMENTS.map(
    (segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        seedCount: inSegment.filter(
          (b) => BACKSTORY_SEED_ROLES.includes(b.role)).length,
        showCount: inSegment.filter(
          (b) => BACKSTORY_SHOW_ROLES.includes(b.role)).length,
        withholdCount: inSegment.filter(
          (b) => BACKSTORY_WITHHOLD_ROLES.includes(b.role)).length,
        revealCount: inSegment.filter(
          (b) => BACKSTORY_REVEAL_ROLES.includes(b.role)).length,
        aftermathCount: inSegment.filter(
          (b) => BACKSTORY_AFTERMATH_ROLES.includes(b.role)).length,
      };
    });
  const spans = tracks
    .map((t) => t.seedToRevealSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.seedToRevealShare)
    .filter((s): s is number => s !== null);
  const revealedTracks = tracks
    .filter((t) => t.firstRevealIndex !== null)
    .sort((a, b) => (a.firstRevealIndex as number) -
      (b.firstRevealIndex as number) ||
      a.backstoryId.localeCompare(b.backstoryId));
  const revealIndices = revealedTracks
    .map((t) => t.firstRevealIndex as number);
  const gaps: number[] = [];
  for (let i = 1; i < revealIndices.length; i += 1) {
    gaps.push((revealIndices[i] as number) - (revealIndices[i - 1] as number));
  }
  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const clusteredPairs: BackstoryRevealSpacing["clusteredPairs"] = [];
  for (let i = 0; i < revealedTracks.length; i += 1) {
    for (let j = i + 1; j < revealedTracks.length; j += 1) {
      const a = revealedTracks[i] as BackstoryTrack;
      const b = revealedTracks[j] as BackstoryTrack;
      const gap = (b.firstRevealIndex as number) -
        (a.firstRevealIndex as number);
      if (gap <= clusterWithin) {
        clusteredPairs.push({
          backstoryAId: a.backstoryId, backstoryBId: b.backstoryId, gap,
        });
      }
    }
  }
  const distinctRevealIndices = [...new Set(revealIndices)];
  let longestRevealFreeRun = sections.length;
  if (distinctRevealIndices.length > 0) {
    longestRevealFreeRun = Math.max(
      distinctRevealIndices[0] as number,
      sections.length - 1 -
        (distinctRevealIndices[distinctRevealIndices.length - 1] as number));
    for (let i = 1; i < distinctRevealIndices.length; i += 1) {
      longestRevealFreeRun = Math.max(longestRevealFreeRun,
        (distinctRevealIndices[i] as number) -
          (distinctRevealIndices[i - 1] as number) - 1);
    }
  }
  const cooccurrence: BackstoryCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as BackstoryTrack;
      const b = tracks[j] as BackstoryTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: BackstoryCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: BackstoryTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const revealShared = shared.filter((id) =>
        rolesIn(a, id).some((r) => BACKSTORY_REVEAL_ROLES.includes(r)) &&
        rolesIn(b, id).some((r) => BACKSTORY_REVEAL_ROLES.includes(r)));
      const seedRevealShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const seeds = (roles: BackstoryBeatRole[]) =>
          roles.some((r) => BACKSTORY_SEED_ROLES.includes(r) ||
            BACKSTORY_SHOW_ROLES.includes(r) ||
            BACKSTORY_WITHHOLD_ROLES.includes(r));
        const reveals = (roles: BackstoryBeatRole[]) =>
          roles.some((r) => BACKSTORY_REVEAL_ROLES.includes(r));
        return (seeds(aRoles) && reveals(bRoles)) ||
          (seeds(bRoles) && reveals(aRoles));
      });
      cooccurrence.push({
        backstoryAId: a.backstoryId,
        backstoryBId: b.backstoryId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        revealSharedSectionIds: revealShared,
        seedRevealSharedSectionIds: seedRevealShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.backstoryAId.localeCompare(y.backstoryAId) ||
    x.backstoryBId.localeCompare(y.backstoryBId));
  const nameCounts = new Map<string, number>();
  for (const definition of definitions) {
    const key = backstoryNameKey(definition.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} backstories share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  for (const profile of sectionProfiles) {
    if (profile.revealBackstoryIds.length >= 3) {
      notes.push({
        code: "reveals-cluster",
        severity: "info",
        message: `${profile.revealBackstoryIds.length} backstories are revealed in section "${profile.sectionId}"; a pile-up of disclosures sharing one scene.`,
        refId: profile.sectionId,
      });
    }
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const finalProfile = sectionProfiles[sectionProfiles.length - 1];
  const active = definitions.filter((d) => !d.archived);
  return {
    backstoryCount: definitions.length,
    activeBackstoryCount: active.length,
    archivedBackstoryCount: definitions.length - active.length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), BACKSTORY_BEAT_ROLES),
    disclosureMix: mixOf(
      allBeats.map((b) => b.disclosure), BACKSTORY_DISCLOSURES),
    audienceMix: mixOf(
      allBeats.map((b) => b.audience), BACKSTORY_AUDIENCES),
    reliabilityMix: mixOf(
      allBeats.map((b) => b.reliability), BACKSTORY_RELIABILITIES),
    kindMix: mixOf(definitions.map((d) => d.kind), BACKSTORY_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), BACKSTORY_STATUSES),
    temporalDistanceMix: mixOf(
      definitions.map((d) => d.temporalDistance),
      BACKSTORY_TEMPORAL_DISTANCES),
    scopeMix: mixOf(definitions.map((d) => d.scope), BACKSTORY_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), BACKSTORY_DERIVED_STATES),
    revealShapeMix: mixOf(
      tracks.map((t) => t.revealShape), BACKSTORY_REVEAL_SHAPES),
    dripMix: mixOf(tracks.map((t) => t.drip), BACKSTORY_DRIPS),
    disclosureClassMix: mixOf(
      tracks.map((t) => t.disclosureClass),
      BACKSTORY_DISCLOSURE_CLASSES),
    aftermathMix: mixOf(
      tracks.map((t) => t.aftermath), BACKSTORY_AFTERMATHS),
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
    revealSpacing: {
      revealedCount: revealedTracks.length,
      revealIndices,
      gaps,
      minGap: sortedGaps[0] ?? null,
      medianGap: medianOf(sortedGaps),
      maxGap: sortedGaps[sortedGaps.length - 1] ?? null,
      meanGap: gaps.length
        ? round2(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
      clusteredPairs,
      longestRevealFreeRun,
      sectionsBeforeFirstReveal: revealIndices[0] ?? null,
      sectionsAfterLastReveal: revealIndices.length
        ? sections.length - 1 -
          (revealIndices[revealIndices.length - 1] as number)
        : null,
    },
    concentration: backstoryConcentration(tracks),
    cooccurrence,
    revealedBackstoryIds: tracks
      .filter((t) => isRevealed(t.state)).map((t) => t.backstoryId),
    partiallyRevealedBackstoryIds: tracks
      .filter((t) => t.state === "partially-revealed")
      .map((t) => t.backstoryId),
    shownUnrevealedBackstoryIds: tracks
      .filter((t) => t.state === "shown-unrevealed")
      .map((t) => t.backstoryId),
    hintedOnlyBackstoryIds: tracks
      .filter((t) => t.state === "hinted-only")
      .map((t) => t.backstoryId),
    withheldOnlyBackstoryIds: tracks
      .filter((t) => t.state === "withheld-only")
      .map((t) => t.backstoryId),
    unrevealedBackstoryIds: tracks
      .filter((t) => t.beatCount > 0 && t.revealCount === 0)
      .map((t) => t.backstoryId),
    declaredWithheldBackstoryIds: tracks
      .filter((t) => t.declaredStatus === "withheld")
      .map((t) => t.backstoryId),
    immediateBackstoryIds: tracks
      .filter((t) => t.drip === "immediate").map((t) => t.backstoryId),
    longDripBackstoryIds: tracks
      .filter((t) => t.drip === "long-drip").map((t) => t.backstoryId),
    terminalBackstoryIds: tracks
      .filter((t) => t.revealShape === "terminal-reveal")
      .map((t) => t.backstoryId),
    unabsorbedBackstoryIds: tracks
      .filter((t) => t.aftermath === "unabsorbed")
      .map((t) => t.backstoryId),
    readerOnlyBackstoryIds: tracks
      .filter((t) => t.firstReaderShownIndex !== null &&
        t.firstCastShownIndex === null)
      .map((t) => t.backstoryId),
    castOnlyBackstoryIds: tracks
      .filter((t) => t.firstCastShownIndex !== null &&
        t.firstReaderShownIndex === null)
      .map((t) => t.backstoryId),
    unresolvedAtRevealBackstoryIds: tracks
      .filter((t) => t.unresolvedAtRevealThreadIds.length > 0)
      .map((t) => t.backstoryId),
    noPresentLinkBackstoryIds: tracks
      .filter((t) => t.beatCount > 0 &&
        t.presentBeatLinkCount === 0 && t.presentLinkRoleCount === 0)
      .map((t) => t.backstoryId),
    finalSectionBackstoryIds: finalProfile
      ? [...finalProfile.backstoryIds] : [],
    firstRevealIndex: revealIndices[0] ?? null,
    lastRevealIndex: revealIndices.length
      ? (revealIndices[revealIndices.length - 1] as number) : null,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function backstoryTrackFor(
  analysis: BackstoryAnalysis,
  backstoryId: string,
): BackstoryTrack | null {
  return analysis.tracks.find((t) => t.backstoryId === backstoryId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type BackstoryGroupBy =
  "kind" | "status" | "temporalDistance" | "scope" | "chapter" |
  "sectionKind";

export interface BackstoryGroupProfile {
  key: string;
  /** Backstories in the group (definition-attribute groupings)
   *  or distinct backstories beaten in the group's sections
   *  (chapter/sectionKind). */
  backstoryCount: number;
  sectionCount: number;
  beatCount: number;
  seedCount: number;
  showCount: number;
  withholdCount: number;
  revealCount: number;
  aftermathCount: number;
  revealedCount: number;
  withheldCount: number;
  meanSeedToRevealSpan: number | null;
}

export function backstoryGroupProfiles(
  definitions: readonly BackstoryDefinition[],
  beats: readonly BackstoryBeat[],
  sections: readonly BackstorySectionRef[],
  by: BackstoryGroupBy,
): BackstoryGroupProfile[] {
  const analysis = analyzeBackstories(definitions, beats, sections);
  const groups = new Map<string, {
    backstoryIds: Set<string>;
    sectionIds: Set<string>;
    beats: BackstoryPlacedBeat[];
    tracks: BackstoryTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        backstoryIds: new Set(), sectionIds: new Set(),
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
        group.backstoryIds.add(track.backstoryId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (definition: BackstoryDefinition): string =>
      by === "kind" ? definition.kind
      : by === "status" ? definition.status
      : by === "temporalDistance" ? definition.temporalDistance
      : definition.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.backstoryId, t]));
    for (const definition of definitions) {
      const group = groupFor(keyOf(definition));
      group.backstoryIds.add(definition.id);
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
        .map((t) => t.seedToRevealSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        backstoryCount: group.backstoryIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        seedCount: group.beats.filter(
          (b) => BACKSTORY_SEED_ROLES.includes(b.role)).length,
        showCount: group.beats.filter(
          (b) => BACKSTORY_SHOW_ROLES.includes(b.role)).length,
        withholdCount: group.beats.filter(
          (b) => BACKSTORY_WITHHOLD_ROLES.includes(b.role)).length,
        revealCount: group.beats.filter(
          (b) => BACKSTORY_REVEAL_ROLES.includes(b.role)).length,
        aftermathCount: group.beats.filter(
          (b) => BACKSTORY_AFTERMATH_ROLES.includes(b.role)).length,
        revealedCount: group.tracks.filter(
          (t) => isRevealed(t.state)).length,
        withheldCount: group.tracks.filter(
          (t) => t.declaredStatus === "withheld").length,
        meanSeedToRevealSpan: spans.length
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

export interface BackstoryDepthInput {
  definitions: readonly BackstoryDefinition[];
  beats: readonly BackstoryBeat[];
  sections: readonly BackstorySectionRef[];
  options?: AnalyzeBackstoriesOptions;
}

export interface BackstoryDepthReport {
  headline: {
    backstoryCount: number;
    activeBackstoryCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    revealedCount: number;
    partiallyRevealedCount: number;
    unrevealedCount: number;
    declaredWithheldCount: number;
    immediateCount: number;
    longDripCount: number;
    terminalCount: number;
    unabsorbedCount: number;
    readerOnlyCount: number;
    castOnlyCount: number;
    unresolvedAtRevealCount: number;
    medianSeedToRevealSpan: number | null;
    medianRevealGap: number | null;
    longestRevealFreeRun: number;
    sectionsAfterLastReveal: number | null;
    topBackstoryId: string | null;
    topShare: number;
    effectiveBackstoryCount: number;
  };
  analysis: BackstoryAnalysis;
  byKind: BackstoryGroupProfile[];
  byStatus: BackstoryGroupProfile[];
  byChapter: BackstoryGroupProfile[];
  notes: BackstoryDepthNote[];
}

export function buildBackstoryDepthReport(
  input: BackstoryDepthInput,
): BackstoryDepthReport {
  const analysis = analyzeBackstories(
    input.definitions, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      backstoryCount: analysis.backstoryCount,
      activeBackstoryCount: analysis.activeBackstoryCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      revealedCount: analysis.revealedBackstoryIds.length,
      partiallyRevealedCount:
        analysis.partiallyRevealedBackstoryIds.length,
      unrevealedCount: analysis.unrevealedBackstoryIds.length,
      declaredWithheldCount:
        analysis.declaredWithheldBackstoryIds.length,
      immediateCount: analysis.immediateBackstoryIds.length,
      longDripCount: analysis.longDripBackstoryIds.length,
      terminalCount: analysis.terminalBackstoryIds.length,
      unabsorbedCount: analysis.unabsorbedBackstoryIds.length,
      readerOnlyCount: analysis.readerOnlyBackstoryIds.length,
      castOnlyCount: analysis.castOnlyBackstoryIds.length,
      unresolvedAtRevealCount:
        analysis.unresolvedAtRevealBackstoryIds.length,
      medianSeedToRevealSpan: analysis.spanStats.medianSpan,
      medianRevealGap: analysis.revealSpacing.medianGap,
      longestRevealFreeRun: analysis.revealSpacing.longestRevealFreeRun,
      sectionsAfterLastReveal:
        analysis.revealSpacing.sectionsAfterLastReveal,
      topBackstoryId: analysis.concentration.topBackstoryId,
      topShare: analysis.concentration.topShare,
      effectiveBackstoryCount:
        analysis.concentration.effectiveBackstoryCount,
    },
    analysis,
    byKind: backstoryGroupProfiles(
      input.definitions, input.beats, input.sections, "kind"),
    byStatus: backstoryGroupProfiles(
      input.definitions, input.beats, input.sections, "status"),
    byChapter: backstoryGroupProfiles(
      input.definitions, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface BackstoryTrackDelta {
  backstoryId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: BackstoryDerivedState;
  stateAfter: BackstoryDerivedState;
  stateChanged: boolean;
  revealShapeBefore: BackstoryRevealShape;
  revealShapeAfter: BackstoryRevealShape;
  revealShapeChanged: boolean;
  dripBefore: BackstoryDrip;
  dripAfter: BackstoryDrip;
  dripChanged: boolean;
  disclosureClassBefore: BackstoryDisclosureClass;
  disclosureClassAfter: BackstoryDisclosureClass;
  disclosureClassChanged: boolean;
  aftermathBefore: BackstoryAftermath;
  aftermathAfter: BackstoryAftermath;
  aftermathChanged: boolean;
  statusBefore: BackstoryStatus;
  statusAfter: BackstoryStatus;
  statusChanged: boolean;
  seedToRevealBefore: number | null;
  seedToRevealAfter: number | null;
  firstRevealBefore: number | null;
  firstRevealAfter: number | null;
}

export interface BackstoryAnalysisComparison {
  /** Backstories present in both snapshots, largest absolute
   *  beat change first. */
  deltas: BackstoryTrackDelta[];
  addedBackstoryIds: string[];
  removedBackstoryIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  revealedCountBefore: number;
  revealedCountAfter: number;
  unrevealedCountBefore: number;
  unrevealedCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or
 *  the draft where the past was withheld instead). Pure
 *  arithmetic on the derivations; neither snapshot is the
 *  standard. */
export function compareBackstoryAnalyses(
  before: BackstoryAnalysis,
  after: BackstoryAnalysis,
): BackstoryAnalysisComparison {
  const beforeById = new Map(
    before.tracks.map((t) => [t.backstoryId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.backstoryId, t]));
  const deltas: BackstoryTrackDelta[] = [];
  for (const [backstoryId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(backstoryId);
    if (!beforeTrack) continue;
    deltas.push({
      backstoryId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      stateBefore: beforeTrack.state,
      stateAfter: afterTrack.state,
      stateChanged: beforeTrack.state !== afterTrack.state,
      revealShapeBefore: beforeTrack.revealShape,
      revealShapeAfter: afterTrack.revealShape,
      revealShapeChanged:
        beforeTrack.revealShape !== afterTrack.revealShape,
      dripBefore: beforeTrack.drip,
      dripAfter: afterTrack.drip,
      dripChanged: beforeTrack.drip !== afterTrack.drip,
      disclosureClassBefore: beforeTrack.disclosureClass,
      disclosureClassAfter: afterTrack.disclosureClass,
      disclosureClassChanged:
        beforeTrack.disclosureClass !== afterTrack.disclosureClass,
      aftermathBefore: beforeTrack.aftermath,
      aftermathAfter: afterTrack.aftermath,
      aftermathChanged: beforeTrack.aftermath !== afterTrack.aftermath,
      statusBefore: beforeTrack.declaredStatus,
      statusAfter: afterTrack.declaredStatus,
      statusChanged:
        beforeTrack.declaredStatus !== afterTrack.declaredStatus,
      seedToRevealBefore: beforeTrack.seedToRevealSections,
      seedToRevealAfter: afterTrack.seedToRevealSections,
      firstRevealBefore: beforeTrack.firstRevealIndex,
      firstRevealAfter: afterTrack.firstRevealIndex,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.backstoryId.localeCompare(b.backstoryId));
  return {
    deltas,
    addedBackstoryIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedBackstoryIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    revealedCountBefore: before.revealedBackstoryIds.length,
    revealedCountAfter: after.revealedBackstoryIds.length,
    unrevealedCountBefore: before.unrevealedBackstoryIds.length,
    unrevealedCountAfter: after.unrevealedBackstoryIds.length,
  };
}
