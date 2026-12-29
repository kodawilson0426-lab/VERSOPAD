// VersoPad quest depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like mysteryDepth.ts / subplotDepth.ts /
// revealDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists quest
// definitions and beats and owns undo; views render these
// derivations.
//
// A quest here is a writer-declared UNDERTAKING: someone is called
// (or chooses, or is sent) to obtain, rescue, deliver, reach,
// prove, escape, or otherwise bring about an objective, through
// stages and obstacles, with helpers, at a cost, for a reward —
// and the undertaking may be attained, partly attained, failed,
// abandoned, transformed, or deliberately left unresolved. The
// definition records the objective as stated and, separately, the
// true objective as the writer knows it (which may differ, and
// which the draft may never disclose), who seeks, who sent them,
// who guides, accompanies, opposes, or benefits, the stages,
// obstacles, helpers, and rewards the writer declares, where it
// starts and is headed, what rides on it, what it costs, how the
// writer means it to land and to whom, and who already knows the
// true objective, who does not, who is misled about it, and who
// is concealing it. Writer-tagged beats record where the
// undertaking actually moves in the draft: the call, a refusal,
// commitment, departure, guides and helpers gained, thresholds
// crossed, trials, obstacles met, setbacks, discoveries, false
// leads, the objective changing, the ordeal, partial or full
// attainment, failure, abandonment, and the return, reward, cost,
// transformation, or echo afterwards. Each beat also records, as
// the writer judges it, how visible the true objective is there
// (shown / hinted / withheld / misread / ambiguous), whom it
// reaches (reader, cast, both, nobody), which declared stages /
// obstacles / helpers / rewards it touches, completes, overcomes,
// uses, or claims, who is present, who learns the true objective,
// who is still unaware, who is misled there, and which present
// beats it touches.
//
// Nothing is inferred from manuscript text: an obstacle is an
// obstacle here because the writer declared or tagged it, not
// because a scene reads as hard; a stage is complete because the
// writer tagged it complete, not because the party moved on;
// nobody "knows" the true objective here unless the writer
// declared or tagged them as knowing; and attainment is whatever
// the writer filed as attainment, never a deduction this module
// makes from the objective's wording. Declared-but-never-placed
// stages and placed-but-never-declared obstacles are reported
// side by side, neither record overwriting the other.
//
// Deliberately distinct from its neighbours:
//   - mysteryDepth.ts tracks a QUESTION under investigation. A
//     quest may be driven by one (find who signed the order), but
//     here the undertaking, its stages, and its outcome are the
//     record, there the clues and suspects
//     (linkedMysteryIds).
//   - subplotDepth.ts tracks a secondary STORYLINE beside the
//     main plot. A quest is an undertaking that may BE the main
//     plot, or live inside a subplot, or span several
//     (linkedSubplotIds).
//   - arcDepth.ts tracks how a CHARACTER changes. A quest may
//     transform its seeker; the transformation beat here records
//     that the undertaking changed them, there the change itself
//     is tracked (linkedArcIds).
//   - revealDepth.ts tracks withheld KNOWLEDGE in general. The
//     true objective is one piece of withheld knowledge; who
//     knows it is recorded here because the undertaking turns on
//     it (linkedRevealIds).
//   - goalDepth (journal) describes goals the WRITER marked in
//     their own journal. Nothing here reads the writer's life;
//     these are quests inside the work.
//
// Descriptive, never graded, and deliberately no composite
// "quest score" and no completion verdict: a quest refused and
// never resumed, an objective attained on the page it is set, a
// helper gained and never used, an obstacle never overcome, a
// reward never claimed, a failure that stands to the end, and a
// quest deliberately left unresolved are all structures. Each
// quest gets separate, inspectable derivations — declared shape,
// beat roles, declared-versus-placed stages / obstacles /
// helpers / rewards, what is completed, overcome, used, claimed,
// and what remains, call-to-attainment and attainment-to-
// aftermath spans, attainment placement against the writer's own
// target, visibility balance, who knows the true objective and
// who learns it when, gaps and returns — and the portfolio gets
// kind/status/scope mixes, attainment spacing, segment balance,
// co-occurrence, and concentration. No undertaking pattern is
// presented as better than another; "attained", "failed", and
// "abandoned" are the writer's filing decisions, not verdicts
// this module reaches.
//
// Heuristics, stated plainly: beat roles fall into call / journey
// / ordeal / outcome / aftermath groups (see QUEST_CALL_ROLES and
// friends) and the derived state is read off which groups are
// present; attainment shape names the third of the document the
// first partial-or-full attainment falls in, with the final
// section called terminal; journey and aftermath classes use
// documented thresholds over section spans (see
// classifyQuestJourney / classifyQuestAftermath); the visibility
// class is read off the shown / hinted-like (hinted, ambiguous) /
// withheld-like (withheld, misread) beat counts; attainment
// spacing is the section distance between successive first
// attainments; segment balance splits sections into
// opening/middle/closing thirds by count; concentration is
// Shannon entropy over beat shares with the effective quest
// count exp(H) beside it; word spans are reported only when
// every section carries a word count, so a partial count never
// silently reweights the document. A beat is counted as the
// reader (or cast) being shown the true objective only when its
// declared audience includes them AND its visibility is shown;
// hinted or ambiguous beats reaching an audience are counted
// separately as hints to that audience, never upgraded to
// knowledge, and misread material is never counted as shown.
// Visibility, audience, and weight are writer judgements recorded
// per beat, never measured from the text. Section order is the
// order the caller supplies (draft order); an attainment before
// the call, a trial after the reward, and a return before the
// departure are described as exactly that, since a cold-open
// triumph, a second undertaking, and a frame narrative may all
// intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store quest data for locked private documents.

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

const sortedIds = (ids: Iterable<string>): string[] =>
  [...new Set(ids)].sort();

export interface QuestDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Quest/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface QuestVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What shape of undertaking is declared. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate
 *  declaration, not a missing one. No kind ranks above another —
 *  an escort and a pilgrimage are different instruments. */
export const QUEST_KINDS = [
  "retrieval", "rescue", "delivery", "escort", "search",
  "journey-home", "pilgrimage", "knowledge", "cure", "proof",
  "escape", "vengeance", "contest", "unspecified",
] as const;
export type QuestKind = (typeof QUEST_KINDS)[number];

export const QUEST_KIND_DEFS: readonly QuestVocabDef<QuestKind>[] = [
  { id: "retrieval", name: "Retrieval",
    description: "Go and bring something back: the object, the relic, the letter, the proof of the thing." },
  { id: "rescue", name: "Rescue",
    description: "Someone is held, lost, or in danger, and the undertaking is to reach them in time." },
  { id: "delivery", name: "Delivery",
    description: "Carry something to where it must arrive — a message, a medicine, a warning — intact." },
  { id: "escort", name: "Escort",
    description: "Get someone else there: the seeker's objective walks beside them and can refuse." },
  { id: "search", name: "Search",
    description: "Find a person, place, or thing whose whereabouts are the undertaking." },
  { id: "journey-home", name: "Journey home",
    description: "The objective is home itself, however far the draft has moved it." },
  { id: "pilgrimage", name: "Pilgrimage",
    description: "The travelling is the point as much as the arriving: a shrine, a grave, a reckoning at the end of the road." },
  { id: "knowledge", name: "Knowledge",
    description: "Learn the thing — the name, the method, the truth — whatever knowing it then costs." },
  { id: "cure", name: "Cure",
    description: "Find what heals: a remedy, a person, a place, an undoing." },
  { id: "proof", name: "Proof",
    description: "Establish that something is so, to someone who will not take the seeker's word for it." },
  { id: "escape", name: "Escape",
    description: "Get out — of the place, the debt, the marriage, the war — and stay out." },
  { id: "vengeance", name: "Vengeance",
    description: "Settle the account: the objective is a person, and what is owed them." },
  { id: "contest", name: "Contest",
    description: "Win the thing that is won against others: the race, the trial, the succession." },
  { id: "unspecified", name: "Unspecified",
    description: "An undertaking is declared, kind not recorded. It still counts." },
];

export function questKindById(id: string): QuestVocabDef<QuestKind> | null {
  return QUEST_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the undertaking. This
 *  is the writer's word, kept beside — never overwritten by — the
 *  state derived from beats; a quest declared "attained" with no
 *  attainment beat is reported as exactly that mismatch, for the
 *  writer to settle. "Deliberately unresolved" is a complete
 *  design, not an unfinished one: some quests are owed to a
 *  sequel, and some are never owed at all. */
export const QUEST_STATUSES = [
  "planned", "called", "underway", "paused", "attained",
  "failed", "abandoned", "transformed",
  "deliberately-unresolved", "deferred", "discarded",
  "unspecified",
] as const;
export type QuestStatus = (typeof QUEST_STATUSES)[number];

export const QUEST_STATUS_DEFS: readonly QuestVocabDef<QuestStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) being called in the draft." },
  { id: "called", name: "Called",
    description: "The call is on the page; the undertaking has not really begun." },
  { id: "underway", name: "Underway",
    description: "In motion: stages, trials, and obstacles are accumulating, the outcome still ahead." },
  { id: "paused", name: "Paused",
    description: "Deliberately set down for now; its silence is a decision, not dormancy." },
  { id: "attained", name: "Attained",
    description: "The writer considers the objective attained in the draft, as filed." },
  { id: "failed", name: "Failed",
    description: "The writer considers the undertaking failed in the draft, as filed." },
  { id: "abandoned", name: "Abandoned",
    description: "The seeker (or the writer) has given the undertaking up, as filed." },
  { id: "transformed", name: "Transformed",
    description: "The objective itself has changed into a different undertaking." },
  { id: "deliberately-unresolved", name: "Deliberately unresolved",
    description: "The undertaking is left open by design in this document; the openness itself is the point." },
  { id: "deferred", name: "Deferred",
    description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function questStatusById(
  id: string,
): QuestVocabDef<QuestStatus> | null {
  return QUEST_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Whose undertaking it is. A document's central retrieval and
 *  one character's private errand can share a section without
 *  being the same quest. */
export const QUEST_SCOPES = [
  "document", "storyline", "character", "party", "family",
  "world", "episode", "song", "unspecified",
] as const;
export type QuestScope = (typeof QUEST_SCOPES)[number];

export const QUEST_SCOPE_DEFS: readonly QuestVocabDef<QuestScope>[] = [
  { id: "document", name: "Document",
    description: "An undertaking behind the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "An undertaking inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One character's undertaking, wherever in the document it is pursued." },
  { id: "party", name: "Party",
    description: "A group's shared undertaking, owned by the company rather than one seeker." },
  { id: "family", name: "Family",
    description: "A household's or line's shared undertaking, inherited by everyone in it." },
  { id: "world", name: "World",
    description: "The setting's own undertaking: what this place is trying to bring about." },
  { id: "episode", name: "Episode",
    description: "The undertaking behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "The undertaking a song keeps circling: what the chorus is travelling toward." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the undertaking still counts." },
];

export function questScopeById(id: string): QuestVocabDef<QuestScope> | null {
  return QUEST_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** What sort of thing the objective is, as declared. Kept apart
 *  from kind: a rescue and a retrieval can both be after a
 *  person, and a cure can be an object, a place, or a piece of
 *  knowledge. */
export const QUEST_OBJECTIVE_KINDS = [
  "object", "person", "place", "knowledge", "cure", "proof",
  "freedom", "home", "status", "unspecified",
] as const;
export type QuestObjectiveKind = (typeof QUEST_OBJECTIVE_KINDS)[number];

export const QUEST_OBJECTIVE_KIND_DEFS:
  readonly QuestVocabDef<QuestObjectiveKind>[] = [
  { id: "object", name: "Object",
    description: "A thing to obtain, carry, or bring back." },
  { id: "person", name: "Person",
    description: "Someone to find, free, reach, or settle with." },
  { id: "place", name: "Place",
    description: "Somewhere to reach, return to, or get out of." },
  { id: "knowledge", name: "Knowledge",
    description: "Something to learn, however it is carried." },
  { id: "cure", name: "Cure",
    description: "What heals, in whatever form it takes." },
  { id: "proof", name: "Proof",
    description: "Evidence that settles a question for someone else." },
  { id: "freedom", name: "Freedom",
    description: "Release from a hold: a debt, a sentence, a claim." },
  { id: "home", name: "Home",
    description: "Home itself, as a place or as a state of affairs." },
  { id: "status", name: "Status",
    description: "A name, rank, title, or standing to win or restore." },
  { id: "unspecified", name: "Unspecified",
    description: "Objective sort not recorded; the objective still counts." },
];

export function questObjectiveKindById(
  id: string,
): QuestVocabDef<QuestObjectiveKind> | null {
  return QUEST_OBJECTIVE_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** How the writer means the undertaking to land, as declared.
 *  "Left open" and "transformed" are landings too — a quest the
 *  draft outgrows has still been ended by a decision. */
export const QUEST_INTENDED_OUTCOMES = [
  "attained", "attained-at-cost", "partial", "failed",
  "abandoned", "transformed", "left-open", "unspecified",
] as const;
export type QuestIntendedOutcome =
  (typeof QUEST_INTENDED_OUTCOMES)[number];

export const QUEST_INTENDED_OUTCOME_DEFS:
  readonly QuestVocabDef<QuestIntendedOutcome>[] = [
  { id: "attained", name: "Attained",
    description: "Meant to reach the objective whole, as filed." },
  { id: "attained-at-cost", name: "Attained at cost",
    description: "Meant to reach it, with the price paid on the page." },
  { id: "partial", name: "Partial",
    description: "Meant to reach part of it, with part held or lost." },
  { id: "failed", name: "Failed",
    description: "Meant to fail; the failure is the landing." },
  { id: "abandoned", name: "Abandoned",
    description: "Meant to be given up, by choice or by exhaustion." },
  { id: "transformed", name: "Transformed",
    description: "Meant to become a different undertaking on the way." },
  { id: "left-open", name: "Left open",
    description: "Deliberately unresolved at the end: the road continuing past the last page." },
  { id: "unspecified", name: "Unspecified",
    description: "Intended outcome not recorded." },
];

export function questIntendedOutcomeById(
  id: string,
): QuestVocabDef<QuestIntendedOutcome> | null {
  return QUEST_INTENDED_OUTCOME_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the undertaking, in canonical
 *  call-to-aftermath order (the order beats sort by inside one
 *  section). A quest need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template. */
export const QUEST_BEAT_ROLES = [
  "call", "refusal", "commitment",
  "departure", "guide-met", "helper-gained", "threshold-crossed",
  "trial", "obstacle-met", "setback", "discovery", "false-lead",
  "objective-changed",
  "ordeal",
  "partial-attainment", "attainment", "failure", "abandonment",
  "return", "reward-received", "cost-paid", "transformation",
  "echo",
  "unspecified",
] as const;
export type QuestBeatRole = (typeof QUEST_BEAT_ROLES)[number];

export const QUEST_BEAT_ROLE_DEFS:
  readonly QuestVocabDef<QuestBeatRole>[] = [
  { id: "call", name: "Call",
    description: "The undertaking is put on the page — assigned, offered, stumbled into, or left where the seeker can see it." },
  { id: "refusal", name: "Refusal",
    description: "The seeker refuses, hesitates, or tries to hand the undertaking back, as the writer files it." },
  { id: "commitment", name: "Commitment",
    description: "The seeker takes the undertaking on — a vow, a signature, a packed bag." },
  { id: "departure", name: "Departure",
    description: "The seeker leaves the ordinary ground the quest starts from." },
  { id: "guide-met", name: "Guide met",
    description: "Someone who knows the way (or claims to) enters the undertaking." },
  { id: "helper-gained", name: "Helper gained",
    description: "A helper — person, tool, animal, favour — joins the undertaking here." },
  { id: "threshold-crossed", name: "Threshold crossed",
    description: "A boundary the draft marks as one-way: the gate, the river, the point of no return." },
  { id: "trial", name: "Trial",
    description: "A test the undertaking sets the seeker, passed, failed, or endured." },
  { id: "obstacle-met", name: "Obstacle met",
    description: "A declared obstacle is encountered here, whether or not it is overcome here." },
  { id: "setback", name: "Setback",
    description: "The undertaking loses ground: a helper lost, a road closed, a price raised." },
  { id: "discovery", name: "Discovery",
    description: "Something about the objective, the road, or the true objective comes to light." },
  { id: "false-lead", name: "False lead",
    description: "The undertaking follows a trail the writer files as wrong on purpose." },
  { id: "objective-changed", name: "Objective changed",
    description: "What is being sought changes here — the stated objective, the true one, or both." },
  { id: "ordeal", name: "Ordeal",
    description: "The undertaking's hardest moment — the point where its outcome is most in doubt." },
  { id: "partial-attainment", name: "Partial attainment",
    description: "A real piece of the objective is reached, with a real piece still ahead or lost." },
  { id: "attainment", name: "Attainment",
    description: "The objective is reached whole, as the writer files it — to whomever this beat's audience names." },
  { id: "failure", name: "Failure",
    description: "The undertaking fails here, as the writer files it — the objective lost, missed, or destroyed." },
  { id: "abandonment", name: "Abandonment",
    description: "The undertaking is given up here, by choice, exhaustion, or the writer's filing." },
  { id: "return", name: "Return",
    description: "The seeker comes back — home, to the giver, to the ordinary ground — with or without the objective." },
  { id: "reward-received", name: "Reward received",
    description: "The reward is claimed or granted here, whatever it turns out to be." },
  { id: "cost-paid", name: "Cost paid",
    description: "A beat that happens because the undertaking exacted its price." },
  { id: "transformation", name: "Transformation",
    description: "The seeker (or the home they return to) is changed by the undertaking, as filed." },
  { id: "echo", name: "Echo",
    description: "The undertaking recurs later at lower volume — a callback with the road inside it." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this quest, role not recorded." },
];

export function questBeatRoleById(
  id: string,
): QuestVocabDef<QuestBeatRole> | null {
  return QUEST_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that put the undertaking itself on the page. */
export const QUEST_CALL_ROLES: readonly QuestBeatRole[] = [
  "call", "refusal", "commitment",
];
/** Roles that move the undertaking along its road. */
export const QUEST_JOURNEY_ROLES: readonly QuestBeatRole[] = [
  "departure", "guide-met", "helper-gained", "threshold-crossed",
  "trial", "obstacle-met", "setback", "discovery", "false-lead",
  "objective-changed",
];
/** The hardest moment, filed as its own group. */
export const QUEST_ORDEAL_ROLES: readonly QuestBeatRole[] = ["ordeal"];
/** Attainment short of the whole objective. */
export const QUEST_PARTIAL_ATTAINMENT_ROLES:
  readonly QuestBeatRole[] = ["partial-attainment"];
/** The whole objective, as filed. */
export const QUEST_FULL_ATTAINMENT_ROLES:
  readonly QuestBeatRole[] = ["attainment"];
/** Roles that reach the objective, in part or in whole. A failure
 *  is deliberately not one of them. */
export const QUEST_ATTAINMENT_ROLES: readonly QuestBeatRole[] = [
  "partial-attainment", "attainment",
];
export const QUEST_FAILURE_ROLES: readonly QuestBeatRole[] = ["failure"];
export const QUEST_ABANDONMENT_ROLES:
  readonly QuestBeatRole[] = ["abandonment"];
/** Roles that settle the undertaking, one way or another. */
export const QUEST_OUTCOME_ROLES: readonly QuestBeatRole[] = [
  "partial-attainment", "attainment", "failure", "abandonment",
];
/** Roles where the document lives with the outcome. */
export const QUEST_AFTERMATH_ROLES: readonly QuestBeatRole[] = [
  "return", "reward-received", "cost-paid", "transformation", "echo",
];
/** Roles that tie the quest to a present beat by their nature. */
export const QUEST_PRESENT_LINK_ROLES: readonly QuestBeatRole[] = [
  "return", "transformation",
];

/** How visible the true objective is at a beat, as the writer
 *  judges it — recorded separately from the role so a discovery
 *  can still be withheld from everyone and an attainment can be
 *  misread in plain sight. */
export const QUEST_VISIBILITIES = [
  "shown", "hinted", "withheld", "misread", "ambiguous",
  "unspecified",
] as const;
export type QuestVisibility = (typeof QUEST_VISIBILITIES)[number];

export const QUEST_VISIBILITY_DEFS:
  readonly QuestVocabDef<QuestVisibility>[] = [
  { id: "shown", name: "Shown",
    description: "The true objective itself is on the page here, available to whomever the audience names." },
  { id: "hinted", name: "Hinted",
    description: "Only the outline is given: that the objective is more (or other) than stated, not what it is." },
  { id: "withheld", name: "Withheld",
    description: "The true objective is pointedly not given here, though the beat turns on it." },
  { id: "misread", name: "Misread",
    description: "Given, but read wrongly — by the cast, the reader, or both, as the writer files it." },
  { id: "ambiguous", name: "Ambiguous",
    description: "Given in a form that supports more than one reading, and filed as doing so." },
  { id: "unspecified", name: "Unspecified",
    description: "Visibility not recorded for this beat." },
];

export function questVisibilityById(
  id: string,
): QuestVocabDef<QuestVisibility> | null {
  return QUEST_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's material reaches, as the writer judges it. The
 *  reader knowing the true objective the seeker does not (and
 *  the reverse) is a structure this axis exists to make visible. */
export const QUEST_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type QuestAudience = (typeof QUEST_AUDIENCES)[number];

export const QUEST_AUDIENCE_DEFS:
  readonly QuestVocabDef<QuestAudience>[] = [
  { id: "reader", name: "Reader",
    description: "The material reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast",
    description: "Characters get it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast",
    description: "Reader and characters receive the material together, in the same beat." },
  { id: "nobody", name: "Nobody",
    description: "The beat turns on the quest and gives its material to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified",
    description: "Audience not recorded for this beat." },
];

export function questAudienceById(
  id: string,
): QuestVocabDef<QuestAudience> | null {
  return QUEST_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the undertaking. */
export type QuestWeight = 1 | 2 | 3;
export const QUEST_WEIGHTS: readonly QuestWeight[] = [1, 2, 3];

export const QUEST_WEIGHT_DEFS: readonly {
  weight: QuestWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: the road glimpsed, an echo of the call." },
  { weight: 2, name: "Standard",
    description: "A working beat of travelling, trying, or discovering." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the quest stands or falls on — usually the ordeal or the attainment itself." },
];

export function clampQuestWeight(raw: unknown): QuestWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_QUESTS = 300;
export const MAX_QUEST_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_QUEST_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-open quest's last beat before
 *  it is described as dormant. A description threshold, not a
 *  deadline: a paused, deferred, or deliberately unresolved
 *  quest is exempt, since silence is its design. */
export const DEFAULT_QUEST_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct quests' first
 *  attainments count as clustered — undertakings resolving in
 *  one stretch of document, by design or by pile-up. */
export const DEFAULT_QUEST_ATTAINMENT_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared undertakings)                          */
/* ------------------------------------------------------------------ */

export interface QuestDefinition {
  id: string;
  /** Writer's name for the quest ("Fetch the harbour ledger",
   *  "The road to the silenced bell"). */
  name: string;
  kind: QuestKind;
  /** Writer's declared filing state; see QUEST_STATUSES. */
  status: QuestStatus;
  scope: QuestScope;
  /** Which character/storyline/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  objectiveKind: QuestObjectiveKind;
  /** The objective as stated to the seeker, in the writer's
   *  words. Empty is allowed — a named quest may be declared
   *  before its objective is phrased. */
  statedObjective: string;
  /** The true objective as the writer knows it, whether or not
   *  the draft ever discloses it. Recorded, never deduced here;
   *  when it matches the stated objective, say so in words. */
  trueObjective: string;
  /** Where the undertaking starts, in the writer's words. */
  originLabel: string;
  /** Where it is headed, in the writer's words. */
  destinationLabel: string;
  /** When it must land, in the writer's words ("before the tide
   *  turns", "never, on purpose"). */
  deadlineLabel: string;
  /** What rides on the undertaking: what failing, or refusing,
   *  costs. */
  stakes: string;
  /** What the undertaking exacts from the seeker, as declared. */
  cost: string;
  /** What attainment brings, as declared. */
  reward: string;
  /** How the writer means the undertaking to land; see
   *  QUEST_INTENDED_OUTCOMES. */
  intendedOutcome: QuestIntendedOutcome;
  /** Whom the true objective is meant to reach; see
   *  QUEST_AUDIENCES. "nobody" is a complete intention. */
  intendedAudience: QuestAudience;
  /** Free notes: why this undertaking, what must not surface
   *  early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first attainment to sit, as a
   *  0..1 position across the document's sections; null when
   *  undeclared. The placed attainment's distance from this
   *  target is described, never scored. */
  targetAttainmentPosition: number | null;
  /** Opaque ids of characters who seek the objective. */
  seekerIds: string[];
  /** Opaque ids of characters who set or assigned the quest. */
  giverIds: string[];
  /** Opaque ids of characters who travel with the seeker. */
  companionIds: string[];
  /** Opaque ids of characters who guide the undertaking. */
  guideIds: string[];
  /** Opaque ids of characters who oppose the undertaking. */
  opponentIds: string[];
  /** Opaque ids of characters who benefit if it is attained. */
  beneficiaryIds: string[];
  /** Opaque ids of stages the writer declares for this quest.
   *  Beats tag which stage they touch or complete;
   *  declared-but-unplaced and placed-but-undeclared are both
   *  reported. */
  declaredStageIds: string[];
  /** Opaque ids of obstacles the writer declares. */
  declaredObstacleIds: string[];
  /** Opaque ids of helpers the writer declares — people, tools,
   *  animals, favours; the record does not distinguish. */
  declaredHelperIds: string[];
  /** Opaque ids of rewards the writer declares. */
  declaredRewardIds: string[];
  /** Opaque ids of characters who already know the true
   *  objective when the document opens, as declared. */
  knowerIds: string[];
  /** Opaque ids of characters who do not know, as declared —
   *  the people the true objective is hidden from. */
  unawareIds: string[];
  /** Opaque ids of characters who believe a false objective, as
   *  declared. A misled seeker is a structure, not a gap. */
  misledIds: string[];
  /** Opaque ids of characters concealing the true objective. A
   *  concealer who is not a declared knower is reported: hiding
   *  what one does not know one is hiding is a structure worth
   *  seeing. */
  concealerIds: string[];
  /** Opaque ids of present-tense beats (climax beats, scene
   *  beats, board cards) this quest is declared to feed. Beats
   *  may also link present beats section by section; the union
   *  is reported, with the sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  quest concerns, beyond seekers and knowers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this undertaking
   *  drives. */
  linkedConflictIds: string[];
  /** Opaque links to revealDepth secrets the true objective
   *  carries. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks this ordeal or attainment
   *  detonates at. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this undertaking
   *  tests. */
  linkedArcIds: string[];
  /** Opaque links to mysteryDepth questions this undertaking is
   *  driven by. */
  linkedMysteryIds: string[];
  /** Opaque links to subplotDepth lines this undertaking lives
   *  inside. */
  linkedSubplotIds: string[];
  /** Opaque links to endingDepth candidates this outcome feeds. */
  linkedEndingIds: string[];
  /** Retired quests stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned quest may legitimately declare almost
 *  nothing beyond its name. */
export const QUEST_DECLARED_FIELDS = [
  "kind", "status", "scope", "objectiveKind", "statedObjective",
  "trueObjective", "origin", "destination", "deadline", "stakes",
  "cost", "reward", "intendedOutcome", "intendedAudience",
  "targetAttainmentPosition", "notes", "seekers", "givers",
  "companions", "guides", "opponents", "beneficiaries", "stages",
  "obstacles", "helpers", "rewards", "knowers", "unaware",
  "misled", "concealers", "presentBeatLinks", "links",
] as const;
export type QuestDeclaredField = (typeof QUEST_DECLARED_FIELDS)[number];

export const questNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) &&
    raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeQuestDefinition(
  raw: unknown,
): QuestDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, QUEST_KINDS, "unspecified"),
    status: pickVocab(raw.status, QUEST_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, QUEST_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    objectiveKind: pickVocab(
      raw.objectiveKind, QUEST_OBJECTIVE_KINDS, "unspecified"),
    statedObjective: cleanText(raw.statedObjective, 1000),
    trueObjective: cleanText(raw.trueObjective, 1000),
    originLabel: cleanText(raw.originLabel, 200),
    destinationLabel: cleanText(raw.destinationLabel, 200),
    deadlineLabel: cleanText(raw.deadlineLabel, 200),
    stakes: cleanText(raw.stakes, 1000),
    cost: cleanText(raw.cost, 1000),
    reward: cleanText(raw.reward, 1000),
    intendedOutcome: pickVocab(
      raw.intendedOutcome, QUEST_INTENDED_OUTCOMES, "unspecified"),
    intendedAudience: pickVocab(
      raw.intendedAudience, QUEST_AUDIENCES, "unspecified"),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetAttainmentPosition: cleanTargetPosition(
      raw.targetAttainmentPosition),
    seekerIds: cleanIdList(raw.seekerIds, MAX_QUEST_LINKS),
    giverIds: cleanIdList(raw.giverIds, MAX_QUEST_LINKS),
    companionIds: cleanIdList(raw.companionIds, MAX_QUEST_LINKS),
    guideIds: cleanIdList(raw.guideIds, MAX_QUEST_LINKS),
    opponentIds: cleanIdList(raw.opponentIds, MAX_QUEST_LINKS),
    beneficiaryIds: cleanIdList(raw.beneficiaryIds, MAX_QUEST_LINKS),
    declaredStageIds: cleanIdList(raw.declaredStageIds, MAX_QUEST_LINKS),
    declaredObstacleIds: cleanIdList(
      raw.declaredObstacleIds, MAX_QUEST_LINKS),
    declaredHelperIds: cleanIdList(
      raw.declaredHelperIds, MAX_QUEST_LINKS),
    declaredRewardIds: cleanIdList(
      raw.declaredRewardIds, MAX_QUEST_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_QUEST_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_QUEST_LINKS),
    misledIds: cleanIdList(raw.misledIds, MAX_QUEST_LINKS),
    concealerIds: cleanIdList(raw.concealerIds, MAX_QUEST_LINKS),
    linkedPresentBeatIds: cleanIdList(
      raw.linkedPresentBeatIds, MAX_QUEST_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_QUEST_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_QUEST_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_QUEST_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_QUEST_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_QUEST_LINKS),
    linkedMysteryIds: cleanIdList(raw.linkedMysteryIds, MAX_QUEST_LINKS),
    linkedSubplotIds: cleanIdList(raw.linkedSubplotIds, MAX_QUEST_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_QUEST_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_QUESTS. */
export function sanitizeQuestDefinitions(
  raw: unknown,
): QuestDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, QuestDefinition>();
  for (const item of raw) {
    const definition = sanitizeQuestDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_QUESTS);
}

export interface QuestUpsertResult {
  ok: boolean;
  definitions: QuestDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertQuestDefinition(
  definitions: readonly QuestDefinition[],
  raw: unknown,
): QuestUpsertResult {
  const definition = sanitizeQuestDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_QUESTS),
  };
}

export function removeQuestDefinition(
  definitions: readonly QuestDefinition[],
  id: string,
): QuestDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function questDefinitionById(
  definitions: readonly QuestDefinition[],
  id: string,
): QuestDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A quest is not exclusive
 *  — many undertakings can run at once — so no other definition
 *  is touched. Unknown id / invalid status: ok=false, list
 *  unchanged. */
export function setQuestStatus(
  definitions: readonly QuestDefinition[],
  id: string,
  status: QuestStatus,
): QuestUpsertResult {
  if (!(QUEST_STATUSES as readonly string[]).includes(status) ||
      !questDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; stages, obstacles,
 *  helpers, rewards, the people of the undertaking, and who
 *  knows the true objective are their own fields, since the
 *  apparatus and the knowledge are the core of the record. */
export function questDeclaredFields(
  definition: QuestDefinition,
): { declared: QuestDeclaredField[]; missing: QuestDeclaredField[] } {
  const present: Record<QuestDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    scope: definition.scope !== "unspecified",
    objectiveKind: definition.objectiveKind !== "unspecified",
    statedObjective: definition.statedObjective.length > 0,
    trueObjective: definition.trueObjective.length > 0,
    origin: definition.originLabel.length > 0,
    destination: definition.destinationLabel.length > 0,
    deadline: definition.deadlineLabel.length > 0,
    stakes: definition.stakes.length > 0,
    cost: definition.cost.length > 0,
    reward: definition.reward.length > 0,
    intendedOutcome: definition.intendedOutcome !== "unspecified",
    intendedAudience: definition.intendedAudience !== "unspecified",
    targetAttainmentPosition:
      definition.targetAttainmentPosition !== null,
    notes: definition.notes.length > 0,
    seekers: definition.seekerIds.length > 0,
    givers: definition.giverIds.length > 0,
    companions: definition.companionIds.length > 0,
    guides: definition.guideIds.length > 0,
    opponents: definition.opponentIds.length > 0,
    beneficiaries: definition.beneficiaryIds.length > 0,
    stages: definition.declaredStageIds.length > 0,
    obstacles: definition.declaredObstacleIds.length > 0,
    helpers: definition.declaredHelperIds.length > 0,
    rewards: definition.declaredRewardIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    misled: definition.misledIds.length > 0,
    concealers: definition.concealerIds.length > 0,
    presentBeatLinks: definition.linkedPresentBeatIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedRevealIds.length +
      definition.linkedClimaxIds.length +
      definition.linkedArcIds.length +
      definition.linkedMysteryIds.length +
      definition.linkedSubplotIds.length +
      definition.linkedEndingIds.length > 0,
  };
  const declared: QuestDeclaredField[] = [];
  const missing: QuestDeclaredField[] = [];
  for (const field of QUEST_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  stated and true objective, destination, and stakes. Empty
 *  query returns every definition. */
export function searchQuestDefinitions(
  definitions: readonly QuestDefinition[],
  query: string,
): QuestDefinition[] {
  const needle = questNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.statedObjective, d.trueObjective,
      d.destinationLabel, d.stakes]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface QuestSectionRef {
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

export function sanitizeQuestSection(
  raw: unknown,
): QuestSectionRef | null {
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

export interface SanitizedQuestSections {
  sections: QuestSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeQuestSections(
  raw: unknown,
): SanitizedQuestSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: QuestSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeQuestSection(item);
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
export function questSectionsFromSections(
  raw: readonly unknown[],
): QuestSectionRef[] {
  return sanitizeQuestSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged undertaking in a section)                      */
/* ------------------------------------------------------------------ */

export interface QuestBeat {
  questId: string;
  sectionId: string;
  role: QuestBeatRole;
  /** How visible the true objective is here, writer-judged. */
  visibility: QuestVisibility;
  /** Whom this beat's material reaches, writer-judged. */
  audience: QuestAudience;
  weight: QuestWeight;
  /** Opaque ids of declared (or undeclared) stages this beat
   *  touches. */
  stageIds: string[];
  /** Opaque ids of obstacles this beat touches — met, or named
   *  in the ordeal, as the role files it. */
  obstacleIds: string[];
  /** Opaque ids of helpers this beat touches. */
  helperIds: string[];
  /** Opaque ids of rewards this beat touches. */
  rewardIds: string[];
  /** Opaque ids of stages completed at this beat, whatever its
   *  role — a trial can complete a stage without being filed as
   *  a completion beat. */
  completedStageIds: string[];
  /** Opaque ids of obstacles overcome at this beat, whatever its
   *  role. */
  overcomeObstacleIds: string[];
  /** Opaque ids of helpers used at this beat, whatever its role. */
  usedHelperIds: string[];
  /** Opaque ids of rewards claimed at this beat, whatever its
   *  role. */
  claimedRewardIds: string[];
  /** Opaque ids of characters present at this beat. Empty when
   *  nobody on the page is tagged — a threshold crossed alone is
   *  a structure, not a gap. */
  presentIds: string[];
  /** Opaque ids of characters who learn the true objective (or
   *  this piece of it) at this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of characters still unaware of the true
   *  objective after this beat, as the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of characters misled about the objective at
   *  this beat, as the writer tags them. */
  misledIds: string[];
  /** Opaque ids of present-tense beats this beat touches — the
   *  present scene it interrupts or reprices. */
  presentBeatIds: string[];
  /** Writer's note on what this beat sets in motion or settles. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeQuestBeat(raw: unknown): QuestBeat | null {
  if (!isRecord(raw)) return null;
  const questId = cleanId(raw.questId);
  const sectionId = cleanId(raw.sectionId);
  if (!questId || !sectionId) return null;
  return {
    questId,
    sectionId,
    role: pickVocab(raw.role, QUEST_BEAT_ROLES, "unspecified"),
    visibility: pickVocab(raw.visibility, QUEST_VISIBILITIES, "unspecified"),
    audience: pickVocab(raw.audience, QUEST_AUDIENCES, "unspecified"),
    weight: clampQuestWeight(raw.weight) ?? 2,
    stageIds: cleanIdList(raw.stageIds, MAX_QUEST_LINKS),
    obstacleIds: cleanIdList(raw.obstacleIds, MAX_QUEST_LINKS),
    helperIds: cleanIdList(raw.helperIds, MAX_QUEST_LINKS),
    rewardIds: cleanIdList(raw.rewardIds, MAX_QUEST_LINKS),
    completedStageIds: cleanIdList(
      raw.completedStageIds, MAX_QUEST_LINKS),
    overcomeObstacleIds: cleanIdList(
      raw.overcomeObstacleIds, MAX_QUEST_LINKS),
    usedHelperIds: cleanIdList(raw.usedHelperIds, MAX_QUEST_LINKS),
    claimedRewardIds: cleanIdList(raw.claimedRewardIds, MAX_QUEST_LINKS),
    presentIds: cleanIdList(raw.presentIds, MAX_QUEST_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_QUEST_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_QUEST_LINKS),
    misledIds: cleanIdList(raw.misledIds, MAX_QUEST_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_QUEST_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const questBeatKey = (
  questId: string, sectionId: string, role: QuestBeatRole,
): string => `${questId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeQuestBeats(raw: unknown): QuestBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, QuestBeat>();
  for (const item of raw) {
    const beat = sanitizeQuestBeat(item);
    if (!beat) continue;
    const key = questBeatKey(beat.questId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface QuestBeatUpsertResult {
  ok: boolean;
  beats: QuestBeat[];
}

export function upsertQuestBeat(
  beats: readonly QuestBeat[],
  raw: unknown,
): QuestBeatUpsertResult {
  const beat = sanitizeQuestBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = questBeatKey(beat.questId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => questBeatKey(b.questId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeQuestBeat(
  beats: readonly QuestBeat[],
  questId: string,
  sectionId: string,
  role: QuestBeatRole,
): QuestBeat[] {
  const key = questBeatKey(questId, sectionId, role);
  return beats.filter(
    (b) => questBeatKey(b.questId, b.sectionId, b.role) !== key);
}

export function questBeatFor(
  beats: readonly QuestBeat[],
  questId: string,
  sectionId: string,
  role: QuestBeatRole,
): QuestBeat | null {
  return beats.find((b) => b.questId === questId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function questBeatsForQuest(
  beats: readonly QuestBeat[],
  questId: string,
): QuestBeat[] {
  return beats.filter((b) => b.questId === questId);
}

export function questBeatsForSection(
  beats: readonly QuestBeat[],
  sectionId: string,
): QuestBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedQuestBeats {
  beats: QuestBeat[];
  /** Beats dropped because their quest or section is unknown. */
  dropped: QuestBeat[];
}

/** Drop beats pointing at unknown quests/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneQuestBeats(
  beats: readonly QuestBeat[],
  definitions: readonly QuestDefinition[],
  sections: readonly QuestSectionRef[],
): PrunedQuestBeats {
  const questIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: QuestBeat[] = [];
  const dropped: QuestBeat[] = [];
  for (const beat of beats) {
    if (questIds.has(beat.questId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, attainment shape, journey, visibility, aftermath    */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never merged into it. Precedence, stated plainly: attainment
 *  (with aftermath, then without) outranks failure, which
 *  outranks abandonment, which outranks partial attainment,
 *  which outranks journey, refusal, call, and aftermath alone —
 *  so a quest that fails and is later attained reads as
 *  attained, with the failure still counted and noted beside
 *  it. */
export const QUEST_DERIVED_STATES = [
  "unplaced", "touched", "called-only", "refused", "underway",
  "partially-attained", "attained", "attained-with-aftermath",
  "failed", "abandoned", "aftermath-without-outcome",
] as const;
export type QuestDerivedState = (typeof QUEST_DERIVED_STATES)[number];

export const QUEST_DERIVED_STATE_DEFS:
  readonly QuestVocabDef<QuestDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist, but none of them call, move, settle, or follow the undertaking in a recorded role." },
  { id: "called-only", name: "Called only",
    description: "The call (or commitment) is on the page and the road has not begun in the beats." },
  { id: "refused", name: "Refused",
    description: "A refusal is marked and no journey beat follows it in the record." },
  { id: "underway", name: "Underway",
    description: "Journey or ordeal beats are marked and no outcome is." },
  { id: "partially-attained", name: "Partially attained",
    description: "Part of the objective is reached in the beats, with no fuller outcome marked." },
  { id: "attained", name: "Attained",
    description: "The objective is reached whole in the beats." },
  { id: "attained-with-aftermath", name: "Attained with aftermath",
    description: "Attained, and the document lives with it afterwards — return, reward, cost, transformation, or echo." },
  { id: "failed", name: "Failed",
    description: "A failure is marked and no attainment outranks it in the record." },
  { id: "abandoned", name: "Abandoned",
    description: "An abandonment is marked and no attainment or failure outranks it in the record." },
  { id: "aftermath-without-outcome", name: "Aftermath without outcome",
    description: "Return, reward, cost, transformation, or echo is marked with no outcome in the record. The outcome may exist unmarked, or the quest may begin already over." },
];

export function questDerivedStateById(
  id: string,
): QuestVocabDef<QuestDerivedState> | null {
  return QUEST_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export interface QuestStateInput {
  /** Call or commitment beat present. */
  hasCall: boolean;
  hasRefusal: boolean;
  /** Journey or ordeal beat present. */
  hasJourney: boolean;
  hasPartialAttainment: boolean;
  hasAttainment: boolean;
  hasFailure: boolean;
  hasAbandonment: boolean;
  hasAftermath: boolean;
  beatCount: number;
}

export function deriveQuestState(
  input: QuestStateInput,
): QuestDerivedState {
  if (input.beatCount === 0) return "unplaced";
  if (input.hasAttainment && input.hasAftermath) {
    return "attained-with-aftermath";
  }
  if (input.hasAttainment) return "attained";
  if (input.hasFailure) return "failed";
  if (input.hasAbandonment) return "abandoned";
  if (input.hasPartialAttainment) return "partially-attained";
  if (input.hasJourney) return "underway";
  if (input.hasRefusal) return "refused";
  if (input.hasCall) return "called-only";
  if (input.hasAftermath) return "aftermath-without-outcome";
  return "touched";
}

/** Where the first attainment (partial or full) sits: the third
 *  of the document it falls in, with the final section called
 *  terminal. */
export const QUEST_ATTAINMENT_SHAPES = [
  "unplaced", "unattained", "early-attainment", "mid-attainment",
  "late-attainment", "terminal-attainment",
] as const;
export type QuestAttainmentShape =
  (typeof QUEST_ATTAINMENT_SHAPES)[number];

export const QUEST_ATTAINMENT_SHAPE_DEFS:
  readonly QuestVocabDef<QuestAttainmentShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats; there is no attainment to place." },
  { id: "unattained", name: "Unattained",
    description: "Beats exist and none of them attain, in part or in whole." },
  { id: "early-attainment", name: "Early attainment",
    description: "The first attainment falls in the opening third." },
  { id: "mid-attainment", name: "Mid attainment",
    description: "The first attainment falls in the middle third." },
  { id: "late-attainment", name: "Late attainment",
    description: "The first attainment falls in the closing third, before the final section." },
  { id: "terminal-attainment", name: "Terminal attainment",
    description: "The first attainment falls in the final section." },
];

export function questAttainmentShapeById(
  id: string,
): QuestVocabDef<QuestAttainmentShape> | null {
  return QUEST_ATTAINMENT_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type QuestSegmentId = "opening" | "middle" | "closing";
export const QUEST_SEGMENTS: readonly QuestSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const questSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export function classifyQuestAttainmentShape(input: {
  sectionCount: number;
  beatCount: number;
  attainmentIndex: number | null;
}): QuestAttainmentShape {
  if (input.beatCount === 0) return "unplaced";
  if (input.attainmentIndex === null) return "unattained";
  if (input.sectionCount > 0 &&
      input.attainmentIndex >= input.sectionCount - 1) {
    return "terminal-attainment";
  }
  const segment = questSegmentOf(
    input.attainmentIndex, input.sectionCount);
  return segment === 0 ? "early-attainment"
    : segment === 1 ? "mid-attainment" : "late-attainment";
}

/** How long the road to the first attainment runs, in whole
 *  sections from the quest's start (first call, commitment, or
 *  departure) to the first attainment: no start before the
 *  attainment is immediate, a span of at most 2 sections is
 *  compact, at most 5 is extended, and longer is a long
 *  journey. Thresholds, not verdicts — an immediate attainment
 *  and a long journey are both structures. */
export const QUEST_JOURNEYS = [
  "unplaced", "unattained", "immediate", "compact", "extended",
  "long-journey",
] as const;
export type QuestJourney = (typeof QUEST_JOURNEYS)[number];

export const QUEST_JOURNEY_DEFS: readonly QuestVocabDef<QuestJourney>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats; there is no road to measure." },
  { id: "unattained", name: "Unattained",
    description: "The road is marked and no attainment ends it in the record." },
  { id: "immediate", name: "Immediate",
    description: "Attainment with no call, commitment, or departure before it — the objective reached as soon as it is set, or before." },
  { id: "compact", name: "Compact",
    description: "Start to first attainment spans at most 2 sections." },
  { id: "extended", name: "Extended",
    description: "Start to first attainment spans 3 to 5 sections." },
  { id: "long-journey", name: "Long journey",
    description: "Start to first attainment spans more than 5 sections." },
];

export function questJourneyById(
  id: string,
): QuestVocabDef<QuestJourney> | null {
  return QUEST_JOURNEY_DEFS.find((d) => d.id === id) ?? null;
}

export function classifyQuestJourney(input: {
  sectionCount: number;
  beatCount: number;
  startIndex: number | null;
  attainmentIndex: number | null;
}): QuestJourney {
  if (input.beatCount === 0) return "unplaced";
  if (input.attainmentIndex === null) return "unattained";
  if (input.startIndex === null ||
      input.startIndex >= input.attainmentIndex) {
    return "immediate";
  }
  const span = input.attainmentIndex - input.startIndex;
  return span <= 2 ? "compact" : span <= 5 ? "extended" : "long-journey";
}

/** Visibility balance over a quest's beats: which of shown,
 *  hinted-like (hinted or ambiguous), and withheld-like
 *  (withheld or misread) material is present. Misread counts
 *  with withheld-like here because the true objective does not
 *  arrive as itself; it is never counted as shown. */
export const QUEST_VISIBILITY_CLASSES = [
  "unplaced", "unrecorded", "withheld-only", "hinted-only",
  "shown-only", "hinted-and-withheld", "shown-and-hinted",
  "shown-and-withheld", "layered",
] as const;
export type QuestVisibilityClass =
  (typeof QUEST_VISIBILITY_CLASSES)[number];

export const QUEST_VISIBILITY_CLASS_DEFS:
  readonly QuestVocabDef<QuestVisibilityClass>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats; nothing is visible or withheld yet." },
  { id: "unrecorded", name: "Unrecorded",
    description: "Beats exist and none records a visibility." },
  { id: "withheld-only", name: "Withheld only",
    description: "Every recorded beat withholds or misreads the true objective." },
  { id: "hinted-only", name: "Hinted only",
    description: "Every recorded beat hints at or leaves ambiguous the true objective." },
  { id: "shown-only", name: "Shown only",
    description: "Every recorded beat shows the true objective." },
  { id: "hinted-and-withheld", name: "Hinted and withheld",
    description: "Hints and withholding, nothing shown outright." },
  { id: "shown-and-hinted", name: "Shown and hinted",
    description: "Shown material and hints, nothing withheld or misread." },
  { id: "shown-and-withheld", name: "Shown and withheld",
    description: "Shown material against withholding, with no hinting between." },
  { id: "layered", name: "Layered",
    description: "Shown, hinted-like, and withheld-like material all present." },
];

export function questVisibilityClassById(
  id: string,
): QuestVocabDef<QuestVisibilityClass> | null {
  return QUEST_VISIBILITY_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export function classifyQuestVisibility(input: {
  beatCount: number;
  shownCount: number;
  hintedCount: number;
  withheldCount: number;
}): QuestVisibilityClass {
  if (input.beatCount === 0) return "unplaced";
  const shown = input.shownCount > 0;
  const hinted = input.hintedCount > 0;
  const withheld = input.withheldCount > 0;
  if (!shown && !hinted && !withheld) return "unrecorded";
  if (shown && hinted && withheld) return "layered";
  if (shown && hinted) return "shown-and-hinted";
  if (shown && withheld) return "shown-and-withheld";
  if (hinted && withheld) return "hinted-and-withheld";
  if (shown) return "shown-only";
  if (hinted) return "hinted-only";
  return "withheld-only";
}

/** How the document lives with the first attainment afterwards:
 *  no aftermath beat is unabsorbed; an aftermath tail reaching
 *  at least 4 sections past the attainment is a long tail; a
 *  first aftermath more than 1 section after it is gradual;
 *  anything closer is immediate. */
export const QUEST_AFTERMATHS = [
  "unplaced", "unattained", "unabsorbed", "immediate", "gradual",
  "long-tail",
] as const;
export type QuestAftermath = (typeof QUEST_AFTERMATHS)[number];

export const QUEST_AFTERMATH_DEFS:
  readonly QuestVocabDef<QuestAftermath>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats; there is no attainment to absorb." },
  { id: "unattained", name: "Unattained",
    description: "No attainment in the record, so no aftermath of one." },
  { id: "unabsorbed", name: "Unabsorbed",
    description: "Attained, with no return, reward, cost, transformation, or echo marked after it." },
  { id: "immediate", name: "Immediate",
    description: "The document reckons with the attainment within a section of it." },
  { id: "gradual", name: "Gradual",
    description: "The reckoning starts more than a section after the attainment and does not run long." },
  { id: "long-tail", name: "Long tail",
    description: "Aftermath beats reach at least 4 sections past the attainment." },
];

export function questAftermathById(
  id: string,
): QuestVocabDef<QuestAftermath> | null {
  return QUEST_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export function classifyQuestAftermath(input: {
  sectionCount: number;
  beatCount: number;
  attainmentIndex: number | null;
  firstAftermathIndex: number | null;
  lastAftermathIndex: number | null;
}): QuestAftermath {
  if (input.beatCount === 0) return "unplaced";
  if (input.attainmentIndex === null) return "unattained";
  if (input.firstAftermathIndex === null ||
      input.lastAftermathIndex === null) {
    return "unabsorbed";
  }
  if (input.lastAftermathIndex - input.attainmentIndex >= 4) {
    return "long-tail";
  }
  if (input.firstAftermathIndex - input.attainmentIndex > 1) {
    return "gradual";
  }
  return "immediate";
}

/* ------------------------------------------------------------------ */
/* Tracks (one quest across the document)                              */
/* ------------------------------------------------------------------ */

export interface QuestMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): QuestMixEntry<T>[] => {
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

/** Canonical beat order: section order, then role order (call
 *  before refusal before … before echo), then quest id. */
const ROLE_RANK = new Map<QuestBeatRole, number>(
  QUEST_BEAT_ROLES.map((role, i) => [role, i]));

export interface QuestPlacedBeat extends QuestBeat {
  sectionIndex: number;
  segment: QuestSegmentId;
}

export interface QuestReturn {
  /** Index of the marked section the quest returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface QuestRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface QuestSegmentProfile {
  segment: QuestSegmentId;
  beatCount: number;
  callCount: number;
  journeyCount: number;
  attainmentCount: number;
  aftermathCount: number;
}

export type QuestDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

const directionOf = (values: readonly number[]): QuestDirection => {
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

/** One declared-or-placed apparatus entity (stage, obstacle,
 *  helper, or reward) across a quest's beats. Resolution is
 *  completed / overcome / used / claimed, as the writer tagged
 *  it; an entity touched but never resolved is described as
 *  exactly that. */
export interface QuestEntityProfile {
  entityId: string;
  declared: boolean;
  beatCount: number;
  firstTaggedIndex: number | null;
  lastTaggedIndex: number | null;
  /** Tagged in a section before the first attainment; null when
   *  never tagged or the quest never attains. */
  taggedBeforeAttainment: boolean | null;
  resolutionIndex: number | null;
  resolutionCount: number;
}

/** One person's knowledge of the true objective across a quest:
 *  declared standing beside tagged learning, never merged. */
export interface QuestKnowledgeProfile {
  personId: string;
  declaredKnower: boolean;
  declaredUnaware: boolean;
  declaredMisled: boolean;
  isSeeker: boolean;
  isGiver: boolean;
  isGuide: boolean;
  isCompanion: boolean;
  isOpponent: boolean;
  isBeneficiary: boolean;
  isConcealer: boolean;
  presentBeatCount: number;
  firstPresentIndex: number | null;
  firstLearnIndex: number | null;
  learnCount: number;
  lastStillUnawareIndex: number | null;
  firstMisledIndex: number | null;
  /** Present in a first-attainment section; null when the quest
   *  never attains. */
  presentAtAttainment: boolean | null;
}

export interface QuestVisibilityTransition {
  sectionIndex: number;
  from: QuestVisibility;
  to: QuestVisibility;
}

export interface QuestTrack {
  questId: string;
  name: string;
  kind: QuestKind;
  declaredStatus: QuestStatus;
  scope: QuestScope;
  scopeLabel: string;
  objectiveKind: QuestObjectiveKind;
  intendedOutcome: QuestIntendedOutcome;
  archived: boolean;
  declaredFields: QuestDeclaredField[];
  missingFields: QuestDeclaredField[];
  state: QuestDerivedState;
  attainmentShape: QuestAttainmentShape;
  journey: QuestJourney;
  visibilityClass: QuestVisibilityClass;
  aftermath: QuestAftermath;
  /** Declared status and beat-derived state disagree in a way
   *  the module can name (see buildTrack). Described, never
   *  corrected. */
  statusMismatch: boolean;
  beats: QuestPlacedBeat[];
  beatCount: number;
  markedSectionCount: number;
  coverage: number;
  callCount: number;
  refusalCount: number;
  commitmentCount: number;
  journeyCount: number;
  ordealCount: number;
  trialCount: number;
  setbackCount: number;
  discoveryCount: number;
  falseLeadCount: number;
  objectiveChangedCount: number;
  partialAttainmentCount: number;
  attainmentCount: number;
  failureCount: number;
  abandonmentCount: number;
  outcomeCount: number;
  aftermathCount: number;
  roleMix: QuestMixEntry<QuestBeatRole>[];
  visibilityMix: QuestMixEntry<QuestVisibility>[];
  audienceMix: QuestMixEntry<QuestAudience>[];
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  firstCallIndex: number | null;
  /** First call, commitment, or departure — where the road is
   *  first marked as begun. */
  firstStartIndex: number | null;
  firstJourneyIndex: number | null;
  firstOrdealIndex: number | null;
  /** First partial-or-full attainment. */
  firstAttainmentIndex: number | null;
  firstFullAttainmentIndex: number | null;
  firstOutcomeIndex: number | null;
  firstAftermathIndex: number | null;
  lastAftermathIndex: number | null;
  firstAttainmentPosition: number | null;
  targetAttainmentPosition: number | null;
  /** Placed minus target position; null unless both exist. */
  placementDelta: number | null;
  startToAttainmentSections: number | null;
  startToAttainmentShare: number | null;
  startToAttainmentWords: number | null;
  lastTrialBeforeAttainmentIndex: number | null;
  lastTrialToAttainmentSections: number | null;
  attainmentToAftermathSections: number | null;
  aftermathTailSections: number | null;
  sectionsAfterLastBeat: number | null;
  /** Visibility / audience of the first attainment beat. */
  attainmentVisibility: QuestVisibility | null;
  attainmentAudience: QuestAudience | null;
  shownCount: number;
  hintedCount: number;
  withheldCount: number;
  misreadCount: number;
  /** First section the reader is shown the true objective
   *  (audience includes reader AND visibility shown). */
  firstReaderShownIndex: number | null;
  firstCastShownIndex: number | null;
  /** Cast minus reader first-shown index; positive means the
   *  reader was shown first. Null unless both exist. */
  readerCastKnowledgeGap: number | null;
  readerHintCount: number;
  castHintCount: number;
  nobodyAudienceCount: number;
  finalVisibility: QuestVisibility | null;
  visibilityTransitions: QuestVisibilityTransition[];
  meanWeight: number | null;
  totalWeight: number;
  heaviestBeatIndex: number | null;
  heaviestBeatIsAttainment: boolean;
  weightDirection: QuestDirection;
  longestGap: number;
  returns: QuestReturn[];
  runs: QuestRun[];
  segments: QuestSegmentProfile[];
  /* Declared versus placed apparatus. */
  stages: QuestEntityProfile[];
  declaredStageIds: string[];
  placedStageIds: string[];
  unplacedDeclaredStageIds: string[];
  undeclaredPlacedStageIds: string[];
  completedStageIds: string[];
  incompleteStageIds: string[];
  stagePlacementShare: number | null;
  obstacles: QuestEntityProfile[];
  declaredObstacleIds: string[];
  placedObstacleIds: string[];
  unplacedDeclaredObstacleIds: string[];
  undeclaredPlacedObstacleIds: string[];
  overcomeObstacleIds: string[];
  remainingObstacleIds: string[];
  obstaclePlacementShare: number | null;
  helpers: QuestEntityProfile[];
  declaredHelperIds: string[];
  placedHelperIds: string[];
  unplacedDeclaredHelperIds: string[];
  undeclaredPlacedHelperIds: string[];
  usedHelperIds: string[];
  unusedHelperIds: string[];
  helperPlacementShare: number | null;
  rewards: QuestEntityProfile[];
  declaredRewardIds: string[];
  placedRewardIds: string[];
  unplacedDeclaredRewardIds: string[];
  undeclaredPlacedRewardIds: string[];
  claimedRewardIds: string[];
  unclaimedRewardIds: string[];
  rewardPlacementShare: number | null;
  /* Knowledge of the true objective. */
  knowledge: QuestKnowledgeProfile[];
  seekerIds: string[];
  giverIds: string[];
  companionIds: string[];
  guideIds: string[];
  opponentIds: string[];
  beneficiaryIds: string[];
  declaredKnowerIds: string[];
  declaredUnawareIds: string[];
  declaredMisledIds: string[];
  concealerIds: string[];
  concealersNotKnowersIds: string[];
  learnerIds: string[];
  unawareWhoLearnIds: string[];
  unawareNeverLearnIds: string[];
  misledWhoLearnIds: string[];
  misledNeverLearnIds: string[];
  undeclaredLearnerIds: string[];
  stillUnawareAfterAttainmentIds: string[];
  absentSeekerIds: string[];
  absentGuideIds: string[];
  /* Present-beat links and outcome order. */
  declaredPresentBeatIds: string[];
  beatPresentBeatIds: string[];
  presentBeatIds: string[];
  presentLinksBeforeAttainment: number;
  presentLinksAtAttainment: number;
  presentLinksAfterAttainment: number;
  presentLinkRoleCount: number;
  journeyAfterAttainmentCount: number;
  trialAfterAttainmentCount: number;
  failuresBeforeAttainment: number;
  failuresAfterAttainment: number;
  abandonmentsBeforeAttainment: number;
  abandonmentsAfterAttainment: number;
  notes: QuestDepthNote[];
}

export interface QuestAnalysisOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  attainmentClusterSections?: number;
}

interface ResolvedQuestOptions {
  returnAbsentSections: number;
  dormantSections: number;
  attainmentClusterSections: number;
}

const resolveOptions = (
  options: QuestAnalysisOptions | undefined,
): ResolvedQuestOptions => {
  const pick = (raw: number | undefined, fallback: number): number =>
    typeof raw === "number" && Number.isFinite(raw) && raw >= 0
      ? Math.trunc(raw) : fallback;
  return {
    returnAbsentSections: pick(
      options?.returnAbsentSections,
      DEFAULT_QUEST_RETURN_ABSENT_SECTIONS),
    dormantSections: pick(
      options?.dormantSections, DEFAULT_QUEST_DORMANT_SECTIONS),
    attainmentClusterSections: pick(
      options?.attainmentClusterSections,
      DEFAULT_QUEST_ATTAINMENT_CLUSTER_SECTIONS),
  };
};

const inRoles = (
  role: QuestBeatRole, roles: readonly QuestBeatRole[],
): boolean => roles.includes(role);

const audienceIncludesReader = (a: QuestAudience): boolean =>
  a === "reader" || a === "reader-and-cast";
const audienceIncludesCast = (a: QuestAudience): boolean =>
  a === "cast" || a === "reader-and-cast";

interface EntitySets {
  profiles: QuestEntityProfile[];
  declaredIds: string[];
  placedIds: string[];
  unplacedDeclaredIds: string[];
  undeclaredPlacedIds: string[];
  resolvedIds: string[];
  remainingIds: string[];
  placementShare: number | null;
}

const entitySets = (
  declared: readonly string[],
  beats: readonly QuestPlacedBeat[],
  touch: (beat: QuestPlacedBeat) => string[],
  resolve: (beat: QuestPlacedBeat) => string[],
  firstAttainmentIndex: number | null,
): EntitySets => {
  const declaredSet = new Set(declared);
  const placedSet = new Set<string>();
  const resolvedSet = new Set<string>();
  const stats = new Map<string, {
    beatCount: number;
    first: number | null;
    last: number | null;
    resolutionIndex: number | null;
    resolutionCount: number;
  }>();
  const statFor = (id: string) => {
    let stat = stats.get(id);
    if (!stat) {
      stat = {
        beatCount: 0, first: null, last: null,
        resolutionIndex: null, resolutionCount: 0,
      };
      stats.set(id, stat);
    }
    return stat;
  };
  for (const beat of beats) {
    const touched = new Set([...touch(beat), ...resolve(beat)]);
    for (const id of touched) {
      placedSet.add(id);
      const stat = statFor(id);
      stat.beatCount += 1;
      if (stat.first === null || beat.sectionIndex < stat.first) {
        stat.first = beat.sectionIndex;
      }
      if (stat.last === null || beat.sectionIndex > stat.last) {
        stat.last = beat.sectionIndex;
      }
    }
    for (const id of new Set(resolve(beat))) {
      resolvedSet.add(id);
      const stat = statFor(id);
      stat.resolutionCount += 1;
      if (stat.resolutionIndex === null ||
          beat.sectionIndex < stat.resolutionIndex) {
        stat.resolutionIndex = beat.sectionIndex;
      }
    }
  }
  const allIds = sortedIds([...declaredSet, ...placedSet]);
  const profiles = allIds.map((entityId) => {
    const stat = stats.get(entityId);
    return {
      entityId,
      declared: declaredSet.has(entityId),
      beatCount: stat?.beatCount ?? 0,
      firstTaggedIndex: stat?.first ?? null,
      lastTaggedIndex: stat?.last ?? null,
      taggedBeforeAttainment:
        stat?.first === null || stat?.first === undefined ||
        firstAttainmentIndex === null
          ? null : stat.first < firstAttainmentIndex,
      resolutionIndex: stat?.resolutionIndex ?? null,
      resolutionCount: stat?.resolutionCount ?? 0,
    };
  });
  const declaredIds = sortedIds(declaredSet);
  const placedIds = sortedIds(placedSet);
  return {
    profiles,
    declaredIds,
    placedIds,
    unplacedDeclaredIds: declaredIds.filter((id) => !placedSet.has(id)),
    undeclaredPlacedIds: placedIds.filter((id) => !declaredSet.has(id)),
    resolvedIds: sortedIds(resolvedSet),
    remainingIds: allIds.filter((id) => !resolvedSet.has(id)),
    placementShare: declaredIds.length === 0 ? null
      : share(
        declaredIds.filter((id) => placedSet.has(id)).length,
        declaredIds.length),
  };
};

const buildTrack = (
  definition: QuestDefinition,
  placedBeats: readonly QuestPlacedBeat[],
  sections: readonly QuestSectionRef[],
  options: ResolvedQuestOptions,
): QuestTrack => {
  const sectionCount = sections.length;
  const beats = [...placedBeats].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 0) - (ROLE_RANK.get(b.role) ?? 0) ||
    a.questId.localeCompare(b.questId));
  const countRole = (role: QuestBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const countRoles = (roles: readonly QuestBeatRole[]): number =>
    beats.filter((b) => inRoles(b.role, roles)).length;
  const firstIndexOf = (
    roles: readonly QuestBeatRole[],
  ): number | null => {
    const found = beats.filter((b) => inRoles(b.role, roles));
    return found.length === 0 ? null
      : Math.min(...found.map((b) => b.sectionIndex));
  };
  const lastIndexOf = (
    roles: readonly QuestBeatRole[],
  ): number | null => {
    const found = beats.filter((b) => inRoles(b.role, roles));
    return found.length === 0 ? null
      : Math.max(...found.map((b) => b.sectionIndex));
  };

  const markedIndices = sortedIds(
    beats.map((b) => String(b.sectionIndex)))
    .map(Number).sort((a, b) => a - b);
  const firstBeatIndex = markedIndices[0] ?? null;
  const lastBeatIndex = markedIndices[markedIndices.length - 1] ?? null;
  const firstCallIndex = firstIndexOf(["call"]);
  const firstStartIndex = firstIndexOf(
    ["call", "commitment", "departure"]);
  const firstJourneyIndex = firstIndexOf(
    [...QUEST_JOURNEY_ROLES, ...QUEST_ORDEAL_ROLES]);
  const firstOrdealIndex = firstIndexOf(QUEST_ORDEAL_ROLES);
  const firstAttainmentIndex = firstIndexOf(QUEST_ATTAINMENT_ROLES);
  const firstFullAttainmentIndex = firstIndexOf(
    QUEST_FULL_ATTAINMENT_ROLES);
  const firstOutcomeIndex = firstIndexOf(QUEST_OUTCOME_ROLES);
  const firstAftermathIndex = firstIndexOf(QUEST_AFTERMATH_ROLES);
  const lastAftermathIndex = lastIndexOf(QUEST_AFTERMATH_ROLES);

  const state = deriveQuestState({
    hasCall: countRoles(["call", "commitment"]) > 0,
    hasRefusal: countRole("refusal") > 0,
    hasJourney: countRoles(
      [...QUEST_JOURNEY_ROLES, ...QUEST_ORDEAL_ROLES]) > 0,
    hasPartialAttainment: countRoles(
      QUEST_PARTIAL_ATTAINMENT_ROLES) > 0,
    hasAttainment: countRoles(QUEST_FULL_ATTAINMENT_ROLES) > 0,
    hasFailure: countRoles(QUEST_FAILURE_ROLES) > 0,
    hasAbandonment: countRoles(QUEST_ABANDONMENT_ROLES) > 0,
    hasAftermath: countRoles(QUEST_AFTERMATH_ROLES) > 0,
    beatCount: beats.length,
  });

  /* Status mismatch: only disagreements the module can name.
   * Paused / deferred / unspecified declare no beat expectation. */
  const statusMismatch = (() => {
    switch (definition.status) {
      case "planned": return beats.length > 0;
      case "called":
        return countRoles(["call", "commitment"]) === 0;
      case "underway": return beats.length === 0;
      case "attained":
        return countRoles(QUEST_FULL_ATTAINMENT_ROLES) === 0;
      case "failed": return countRoles(QUEST_FAILURE_ROLES) === 0;
      case "abandoned":
        return countRoles(QUEST_ABANDONMENT_ROLES) === 0;
      case "transformed": return countRole("objective-changed") === 0;
      case "deliberately-unresolved":
      case "discarded":
        return countRoles(QUEST_FULL_ATTAINMENT_ROLES) > 0;
      default: return false;
    }
  })();

  const shownBeats = beats.filter((b) => b.visibility === "shown");
  const hintedLike = beats.filter(
    (b) => b.visibility === "hinted" || b.visibility === "ambiguous");
  const withheldLike = beats.filter(
    (b) => b.visibility === "withheld" || b.visibility === "misread");
  const firstShownFor = (
    includes: (a: QuestAudience) => boolean,
  ): number | null => {
    const found = shownBeats.filter((b) => includes(b.audience));
    return found.length === 0 ? null
      : Math.min(...found.map((b) => b.sectionIndex));
  };
  const firstReaderShownIndex = firstShownFor(audienceIncludesReader);
  const firstCastShownIndex = firstShownFor(audienceIncludesCast);

  const attainmentBeat = firstAttainmentIndex === null ? null
    : beats.find((b) => b.sectionIndex === firstAttainmentIndex &&
        inRoles(b.role, QUEST_ATTAINMENT_ROLES)) ?? null;

  const wordCountsComplete = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const wordsBetween = (
    from: number | null, to: number | null,
  ): number | null => {
    if (!wordCountsComplete || from === null || to === null ||
        to < from) {
      return null;
    }
    let total = 0;
    for (let i = from; i < to; i += 1) {
      total += sections[i]?.wordCount ?? 0;
    }
    return total;
  };

  const trialIndicesBefore = firstAttainmentIndex === null ? []
    : beats.filter((b) => b.role === "trial" &&
        b.sectionIndex < firstAttainmentIndex)
      .map((b) => b.sectionIndex);
  const lastTrialBeforeAttainmentIndex = trialIndicesBefore.length === 0
    ? null : Math.max(...trialIndicesBefore);

  /* Gaps, returns, runs over marked sections. */
  let longestGap = 0;
  const returns: QuestReturn[] = [];
  const runs: QuestRun[] = [];
  for (let i = 0; i < markedIndices.length; i += 1) {
    const index = markedIndices[i] as number;
    if (i === 0) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
      continue;
    }
    const previous = markedIndices[i - 1] as number;
    const absent = index - previous - 1;
    longestGap = Math.max(longestGap, absent);
    if (absent >= options.returnAbsentSections && absent > 0) {
      returns.push({
        sectionIndex: index,
        sectionId: sections[index]?.id ?? "",
        absentSections: absent,
      });
    }
    const run = runs[runs.length - 1] as QuestRun;
    if (index === previous + 1) {
      run.endIndex = index;
      run.length += 1;
    } else {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    }
  }

  const segments: QuestSegmentProfile[] = QUEST_SEGMENTS.map(
    (segment, segmentIndex) => {
      const inSegment = beats.filter(
        (b) => questSegmentOf(b.sectionIndex, sectionCount) ===
          segmentIndex);
      return {
        segment,
        beatCount: inSegment.length,
        callCount: inSegment.filter(
          (b) => inRoles(b.role, QUEST_CALL_ROLES)).length,
        journeyCount: inSegment.filter(
          (b) => inRoles(b.role, QUEST_JOURNEY_ROLES) ||
            inRoles(b.role, QUEST_ORDEAL_ROLES)).length,
        attainmentCount: inSegment.filter(
          (b) => inRoles(b.role, QUEST_ATTAINMENT_ROLES)).length,
        aftermathCount: inSegment.filter(
          (b) => inRoles(b.role, QUEST_AFTERMATH_ROLES)).length,
      };
    });

  const stages = entitySets(
    definition.declaredStageIds, beats,
    (b) => b.stageIds, (b) => b.completedStageIds,
    firstAttainmentIndex);
  const obstacles = entitySets(
    definition.declaredObstacleIds, beats,
    (b) => b.obstacleIds, (b) => b.overcomeObstacleIds,
    firstAttainmentIndex);
  const helpers = entitySets(
    definition.declaredHelperIds, beats,
    (b) => b.helperIds, (b) => b.usedHelperIds,
    firstAttainmentIndex);
  const rewards = entitySets(
    definition.declaredRewardIds, beats,
    (b) => b.rewardIds, (b) => b.claimedRewardIds,
    firstAttainmentIndex);

  /* Knowledge profiles over everyone declared or tagged. */
  const peopleIds = sortedIds([
    ...definition.seekerIds, ...definition.giverIds,
    ...definition.companionIds, ...definition.guideIds,
    ...definition.opponentIds, ...definition.beneficiaryIds,
    ...definition.knowerIds, ...definition.unawareIds,
    ...definition.misledIds, ...definition.concealerIds,
    ...beats.flatMap((b) => [
      ...b.presentIds, ...b.learnerIds, ...b.stillUnawareIds,
      ...b.misledIds,
    ]),
  ]);
  const attainmentSectionIds = new Set(
    beats.filter((b) => b.sectionIndex === firstAttainmentIndex)
      .flatMap((b) => b.presentIds));
  const knowledge: QuestKnowledgeProfile[] = peopleIds.map((personId) => {
    const present = beats.filter((b) => b.presentIds.includes(personId));
    const learns = beats.filter((b) => b.learnerIds.includes(personId));
    const still = beats.filter(
      (b) => b.stillUnawareIds.includes(personId));
    const misled = beats.filter((b) => b.misledIds.includes(personId));
    return {
      personId,
      declaredKnower: definition.knowerIds.includes(personId),
      declaredUnaware: definition.unawareIds.includes(personId),
      declaredMisled: definition.misledIds.includes(personId),
      isSeeker: definition.seekerIds.includes(personId),
      isGiver: definition.giverIds.includes(personId),
      isGuide: definition.guideIds.includes(personId),
      isCompanion: definition.companionIds.includes(personId),
      isOpponent: definition.opponentIds.includes(personId),
      isBeneficiary: definition.beneficiaryIds.includes(personId),
      isConcealer: definition.concealerIds.includes(personId),
      presentBeatCount: present.length,
      firstPresentIndex: present.length === 0 ? null
        : Math.min(...present.map((b) => b.sectionIndex)),
      firstLearnIndex: learns.length === 0 ? null
        : Math.min(...learns.map((b) => b.sectionIndex)),
      learnCount: learns.length,
      lastStillUnawareIndex: still.length === 0 ? null
        : Math.max(...still.map((b) => b.sectionIndex)),
      firstMisledIndex: misled.length === 0 ? null
        : Math.min(...misled.map((b) => b.sectionIndex)),
      presentAtAttainment: firstAttainmentIndex === null ? null
        : attainmentSectionIds.has(personId),
    };
  });
  const learnerIds = sortedIds(beats.flatMap((b) => b.learnerIds));
  const presentIds = new Set(beats.flatMap((b) => b.presentIds));
  const stillUnawareAfterAttainmentIds = firstAttainmentIndex === null
    ? [] : sortedIds(beats
      .filter((b) => b.sectionIndex > firstAttainmentIndex)
      .flatMap((b) => b.stillUnawareIds));

  const beatPresentBeatIds = sortedIds(
    beats.flatMap((b) => b.presentBeatIds));
  const presentLinkCount = (
    test: (index: number) => boolean,
  ): number => firstAttainmentIndex === null ? 0
    : beats.filter((b) => b.presentBeatIds.length > 0 &&
        test(b.sectionIndex)).length;

  const totalWeight = beats.reduce((sum, b) => sum + b.weight, 0);
  const heaviest = beats.length === 0 ? null
    : beats.reduce((best, b) => (b.weight > best.weight ? b : best),
      beats[0] as QuestPlacedBeat);

  const visibilityTransitions: QuestVisibilityTransition[] = [];
  for (let i = 1; i < beats.length; i += 1) {
    const from = (beats[i - 1] as QuestPlacedBeat).visibility;
    const to = (beats[i] as QuestPlacedBeat).visibility;
    if (from !== to) {
      visibilityTransitions.push({
        sectionIndex: (beats[i] as QuestPlacedBeat).sectionIndex,
        from, to,
      });
    }
  }

  const sectionsAfterLastBeat = lastBeatIndex === null || sectionCount === 0
    ? null : sectionCount - 1 - lastBeatIndex;

  const track: QuestTrack = {
    questId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    objectiveKind: definition.objectiveKind,
    intendedOutcome: definition.intendedOutcome,
    archived: definition.archived,
    declaredFields: questDeclaredFields(definition).declared,
    missingFields: questDeclaredFields(definition).missing,
    state,
    attainmentShape: classifyQuestAttainmentShape({
      sectionCount, beatCount: beats.length,
      attainmentIndex: firstAttainmentIndex,
    }),
    journey: classifyQuestJourney({
      sectionCount, beatCount: beats.length,
      startIndex: firstStartIndex,
      attainmentIndex: firstAttainmentIndex,
    }),
    visibilityClass: classifyQuestVisibility({
      beatCount: beats.length,
      shownCount: shownBeats.length,
      hintedCount: hintedLike.length,
      withheldCount: withheldLike.length,
    }),
    aftermath: classifyQuestAftermath({
      sectionCount, beatCount: beats.length,
      attainmentIndex: firstAttainmentIndex,
      firstAftermathIndex, lastAftermathIndex,
    }),
    statusMismatch,
    beats,
    beatCount: beats.length,
    markedSectionCount: markedIndices.length,
    coverage: share(markedIndices.length, sectionCount),
    callCount: countRole("call"),
    refusalCount: countRole("refusal"),
    commitmentCount: countRole("commitment"),
    journeyCount: countRoles(QUEST_JOURNEY_ROLES),
    ordealCount: countRoles(QUEST_ORDEAL_ROLES),
    trialCount: countRole("trial"),
    setbackCount: countRole("setback"),
    discoveryCount: countRole("discovery"),
    falseLeadCount: countRole("false-lead"),
    objectiveChangedCount: countRole("objective-changed"),
    partialAttainmentCount: countRoles(QUEST_PARTIAL_ATTAINMENT_ROLES),
    attainmentCount: countRoles(QUEST_FULL_ATTAINMENT_ROLES),
    failureCount: countRoles(QUEST_FAILURE_ROLES),
    abandonmentCount: countRoles(QUEST_ABANDONMENT_ROLES),
    outcomeCount: countRoles(QUEST_OUTCOME_ROLES),
    aftermathCount: countRoles(QUEST_AFTERMATH_ROLES),
    roleMix: mixOf(beats.map((b) => b.role), QUEST_BEAT_ROLES),
    visibilityMix: mixOf(
      beats.map((b) => b.visibility), QUEST_VISIBILITIES),
    audienceMix: mixOf(beats.map((b) => b.audience), QUEST_AUDIENCES),
    firstBeatIndex,
    lastBeatIndex,
    firstCallIndex,
    firstStartIndex,
    firstJourneyIndex,
    firstOrdealIndex,
    firstAttainmentIndex,
    firstFullAttainmentIndex,
    firstOutcomeIndex,
    firstAftermathIndex,
    lastAftermathIndex,
    firstAttainmentPosition: firstAttainmentIndex === null ? null
      : positionOf(firstAttainmentIndex, sectionCount),
    targetAttainmentPosition: definition.targetAttainmentPosition,
    placementDelta: firstAttainmentIndex === null ||
        definition.targetAttainmentPosition === null ? null
      : round2(positionOf(firstAttainmentIndex, sectionCount) -
          definition.targetAttainmentPosition),
    startToAttainmentSections:
      firstStartIndex === null || firstAttainmentIndex === null ? null
        : firstAttainmentIndex - firstStartIndex,
    startToAttainmentShare:
      firstStartIndex === null || firstAttainmentIndex === null ||
        sectionCount <= 1 ? null
        : round4((firstAttainmentIndex - firstStartIndex) /
            (sectionCount - 1)),
    startToAttainmentWords: wordsBetween(
      firstStartIndex, firstAttainmentIndex),
    lastTrialBeforeAttainmentIndex,
    lastTrialToAttainmentSections:
      lastTrialBeforeAttainmentIndex === null ||
        firstAttainmentIndex === null ? null
        : firstAttainmentIndex - lastTrialBeforeAttainmentIndex,
    attainmentToAftermathSections:
      firstAttainmentIndex === null || firstAftermathIndex === null
        ? null : firstAftermathIndex - firstAttainmentIndex,
    aftermathTailSections:
      firstAttainmentIndex === null || lastAftermathIndex === null
        ? null : lastAftermathIndex - firstAttainmentIndex,
    sectionsAfterLastBeat,
    attainmentVisibility: attainmentBeat?.visibility ?? null,
    attainmentAudience: attainmentBeat?.audience ?? null,
    shownCount: shownBeats.length,
    hintedCount: hintedLike.length,
    withheldCount: withheldLike.length,
    misreadCount: beats.filter((b) => b.visibility === "misread").length,
    firstReaderShownIndex,
    firstCastShownIndex,
    readerCastKnowledgeGap:
      firstReaderShownIndex === null || firstCastShownIndex === null
        ? null : firstCastShownIndex - firstReaderShownIndex,
    readerHintCount: hintedLike.filter(
      (b) => audienceIncludesReader(b.audience)).length,
    castHintCount: hintedLike.filter(
      (b) => audienceIncludesCast(b.audience)).length,
    nobodyAudienceCount: beats.filter(
      (b) => b.audience === "nobody").length,
    finalVisibility: beats[beats.length - 1]?.visibility ?? null,
    visibilityTransitions,
    meanWeight: beats.length === 0 ? null
      : round2(totalWeight / beats.length),
    totalWeight,
    heaviestBeatIndex: heaviest?.sectionIndex ?? null,
    heaviestBeatIsAttainment: heaviest !== null &&
      inRoles(heaviest.role, QUEST_ATTAINMENT_ROLES),
    weightDirection: directionOf(beats.map((b) => b.weight)),
    longestGap,
    returns,
    runs,
    segments,
    stages: stages.profiles,
    declaredStageIds: stages.declaredIds,
    placedStageIds: stages.placedIds,
    unplacedDeclaredStageIds: stages.unplacedDeclaredIds,
    undeclaredPlacedStageIds: stages.undeclaredPlacedIds,
    completedStageIds: stages.resolvedIds,
    incompleteStageIds: stages.remainingIds,
    stagePlacementShare: stages.placementShare,
    obstacles: obstacles.profiles,
    declaredObstacleIds: obstacles.declaredIds,
    placedObstacleIds: obstacles.placedIds,
    unplacedDeclaredObstacleIds: obstacles.unplacedDeclaredIds,
    undeclaredPlacedObstacleIds: obstacles.undeclaredPlacedIds,
    overcomeObstacleIds: obstacles.resolvedIds,
    remainingObstacleIds: obstacles.remainingIds,
    obstaclePlacementShare: obstacles.placementShare,
    helpers: helpers.profiles,
    declaredHelperIds: helpers.declaredIds,
    placedHelperIds: helpers.placedIds,
    unplacedDeclaredHelperIds: helpers.unplacedDeclaredIds,
    undeclaredPlacedHelperIds: helpers.undeclaredPlacedIds,
    usedHelperIds: helpers.resolvedIds,
    unusedHelperIds: helpers.remainingIds,
    helperPlacementShare: helpers.placementShare,
    rewards: rewards.profiles,
    declaredRewardIds: rewards.declaredIds,
    placedRewardIds: rewards.placedIds,
    unplacedDeclaredRewardIds: rewards.unplacedDeclaredIds,
    undeclaredPlacedRewardIds: rewards.undeclaredPlacedIds,
    claimedRewardIds: rewards.resolvedIds,
    unclaimedRewardIds: rewards.remainingIds,
    rewardPlacementShare: rewards.placementShare,
    knowledge,
    seekerIds: sortedIds(definition.seekerIds),
    giverIds: sortedIds(definition.giverIds),
    companionIds: sortedIds(definition.companionIds),
    guideIds: sortedIds(definition.guideIds),
    opponentIds: sortedIds(definition.opponentIds),
    beneficiaryIds: sortedIds(definition.beneficiaryIds),
    declaredKnowerIds: sortedIds(definition.knowerIds),
    declaredUnawareIds: sortedIds(definition.unawareIds),
    declaredMisledIds: sortedIds(definition.misledIds),
    concealerIds: sortedIds(definition.concealerIds),
    concealersNotKnowersIds: sortedIds(definition.concealerIds)
      .filter((id) => !definition.knowerIds.includes(id)),
    learnerIds,
    unawareWhoLearnIds: sortedIds(definition.unawareIds)
      .filter((id) => learnerIds.includes(id)),
    unawareNeverLearnIds: sortedIds(definition.unawareIds)
      .filter((id) => !learnerIds.includes(id)),
    misledWhoLearnIds: sortedIds(definition.misledIds)
      .filter((id) => learnerIds.includes(id)),
    misledNeverLearnIds: sortedIds(definition.misledIds)
      .filter((id) => !learnerIds.includes(id)),
    undeclaredLearnerIds: learnerIds.filter(
      (id) => !definition.unawareIds.includes(id) &&
        !definition.misledIds.includes(id) &&
        !definition.knowerIds.includes(id)),
    stillUnawareAfterAttainmentIds,
    absentSeekerIds: sortedIds(definition.seekerIds)
      .filter((id) => !presentIds.has(id)),
    absentGuideIds: sortedIds(definition.guideIds)
      .filter((id) => !presentIds.has(id)),
    declaredPresentBeatIds: sortedIds(definition.linkedPresentBeatIds),
    beatPresentBeatIds,
    presentBeatIds: sortedIds([
      ...definition.linkedPresentBeatIds, ...beatPresentBeatIds]),
    presentLinksBeforeAttainment: presentLinkCount(
      (index) => index < (firstAttainmentIndex as number)),
    presentLinksAtAttainment: presentLinkCount(
      (index) => index === firstAttainmentIndex),
    presentLinksAfterAttainment: presentLinkCount(
      (index) => index > (firstAttainmentIndex as number)),
    presentLinkRoleCount: countRoles(QUEST_PRESENT_LINK_ROLES),
    journeyAfterAttainmentCount: firstAttainmentIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > firstAttainmentIndex &&
          (inRoles(b.role, QUEST_JOURNEY_ROLES) ||
            inRoles(b.role, QUEST_ORDEAL_ROLES))).length,
    trialAfterAttainmentCount: firstAttainmentIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > firstAttainmentIndex &&
          b.role === "trial").length,
    failuresBeforeAttainment: firstAttainmentIndex === null
      ? countRoles(QUEST_FAILURE_ROLES)
      : beats.filter((b) => b.sectionIndex < firstAttainmentIndex &&
          inRoles(b.role, QUEST_FAILURE_ROLES)).length,
    failuresAfterAttainment: firstAttainmentIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > firstAttainmentIndex &&
          inRoles(b.role, QUEST_FAILURE_ROLES)).length,
    abandonmentsBeforeAttainment: firstAttainmentIndex === null
      ? countRoles(QUEST_ABANDONMENT_ROLES)
      : beats.filter((b) => b.sectionIndex < firstAttainmentIndex &&
          inRoles(b.role, QUEST_ABANDONMENT_ROLES)).length,
    abandonmentsAfterAttainment: firstAttainmentIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > firstAttainmentIndex &&
          inRoles(b.role, QUEST_ABANDONMENT_ROLES)).length,
    notes: [],
  };
  track.notes = questTrackNotes(definition, track, options);
  return track;
};

const questTrackNotes = (
  definition: QuestDefinition,
  track: QuestTrack,
  options: ResolvedQuestOptions,
): QuestDepthNote[] => {
  const notes: QuestDepthNote[] = [];
  const add = (
    code: string, severity: "warn" | "info", message: string,
  ): void => {
    notes.push({ code, severity, message, refId: definition.id });
  };
  if (track.statusMismatch) {
    add("status-mismatch", "info",
      `Declared "${definition.status}" beside a beat-derived state of "${track.state}"; the writer's filing stands.`);
  }
  if (definition.status === "discarded" && track.attainmentCount > 0) {
    add("discarded-but-attained", "info",
      "Discarded as declared, yet an attainment beat is marked.");
  }
  if (track.state === "called-only") {
    add("called-never-begun", "info",
      "The call is marked and no journey beat follows it in the record.");
  }
  if (track.state === "refused") {
    add("refused-never-resumed", "info",
      "A refusal is marked and no journey beat follows it in the record.");
  }
  if (track.state === "aftermath-without-outcome") {
    add("aftermath-without-outcome", "info",
      "Aftermath is marked with no outcome in the record.");
  }
  if (track.outcomeCount > 0 && track.callCount === 0 &&
      track.commitmentCount === 0) {
    add("outcome-without-call", "info",
      "An outcome is marked with no call or commitment in the record.");
  }
  const outcomeKinds = [
    track.attainmentCount > 0, track.failureCount > 0,
    track.abandonmentCount > 0,
  ].filter(Boolean).length;
  if (outcomeKinds > 1) {
    add("multiple-outcomes", "info",
      "More than one kind of outcome is marked; each stands as filed.");
  }
  if (track.firstAttainmentIndex !== null &&
      track.firstStartIndex !== null &&
      track.firstAttainmentIndex < track.firstStartIndex) {
    add("attainment-before-start", "info",
      "The first attainment is marked before the first call, commitment, or departure.");
  }
  if (track.unplacedDeclaredStageIds.length > 0) {
    add("declared-stages-unplaced", "info",
      `Declared stages never tagged: ${track.unplacedDeclaredStageIds.join(", ")}.`);
  }
  if (track.undeclaredPlacedStageIds.length > 0) {
    add("undeclared-stages-placed", "info",
      `Stages tagged but never declared: ${track.undeclaredPlacedStageIds.join(", ")}.`);
  }
  if (track.unplacedDeclaredObstacleIds.length > 0) {
    add("declared-obstacles-unplaced", "info",
      `Declared obstacles never tagged: ${track.unplacedDeclaredObstacleIds.join(", ")}.`);
  }
  if (track.undeclaredPlacedObstacleIds.length > 0) {
    add("undeclared-obstacles-placed", "info",
      `Obstacles tagged but never declared: ${track.undeclaredPlacedObstacleIds.join(", ")}.`);
  }
  if (track.firstAttainmentIndex !== null &&
      track.remainingObstacleIds.length > 0) {
    add("obstacles-remaining-at-attainment", "info",
      `Obstacles never overcome in the record: ${track.remainingObstacleIds.join(", ")}.`);
  }
  if (track.unusedHelperIds.length > 0 && track.beatCount > 0) {
    add("helpers-never-used", "info",
      `Helpers never tagged as used: ${track.unusedHelperIds.join(", ")}.`);
  }
  if (track.firstAttainmentIndex !== null &&
      track.unclaimedRewardIds.length > 0) {
    add("rewards-unclaimed", "info",
      `Rewards never claimed in the record: ${track.unclaimedRewardIds.join(", ")}.`);
  }
  if (track.concealersNotKnowersIds.length > 0) {
    add("concealer-not-knower", "info",
      `Concealing without being declared a knower: ${track.concealersNotKnowersIds.join(", ")}.`);
  }
  if (track.misledNeverLearnIds.length > 0 &&
      track.firstAttainmentIndex !== null) {
    add("misled-never-learn", "info",
      `Declared misled and never tagged as learning: ${track.misledNeverLearnIds.join(", ")}.`);
  }
  if (track.absentSeekerIds.length > 0 && track.beatCount > 0) {
    add("seeker-absent", "info",
      `Declared seekers never tagged present: ${track.absentSeekerIds.join(", ")}.`);
  }
  if (track.absentGuideIds.length > 0 && track.beatCount > 0) {
    add("guide-absent", "info",
      `Declared guides never tagged present: ${track.absentGuideIds.join(", ")}.`);
  }
  if (track.journeyAfterAttainmentCount > 0) {
    add("journey-after-attainment", "info",
      "Journey or ordeal beats are marked after the first attainment.");
  }
  if (track.failuresAfterAttainment > 0) {
    add("failure-after-attainment", "info",
      "A failure is marked after the first attainment.");
  }
  if (track.stillUnawareAfterAttainmentIds.length > 0) {
    add("still-unaware-after-attainment", "info",
      `Still unaware after the attainment: ${track.stillUnawareAfterAttainmentIds.join(", ")}.`);
  }
  if (track.firstReaderShownIndex !== null &&
      track.firstCastShownIndex === null) {
    add("reader-knows-cast-does-not", "info",
      "The reader is shown the true objective; the cast never is, in the record.");
  }
  if (track.firstCastShownIndex !== null &&
      track.firstReaderShownIndex === null) {
    add("cast-knows-reader-does-not", "info",
      "The cast is shown the true objective; the reader never is, in the record.");
  }
  if (track.readerCastKnowledgeGap !== null &&
      track.readerCastKnowledgeGap !== 0) {
    add("reader-cast-knowledge-gap", "info",
      `Reader and cast are first shown the true objective ${Math.abs(track.readerCastKnowledgeGap)} section(s) apart.`);
  }
  const dormantExempt = definition.status === "paused" ||
    definition.status === "deferred" ||
    definition.status === "deliberately-unresolved" ||
    definition.status === "discarded" ||
    definition.status === "planned";
  const openState = track.state === "called-only" ||
    track.state === "refused" || track.state === "underway" ||
    track.state === "touched" ||
    track.state === "partially-attained";
  if (!dormantExempt && openState &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= options.dormantSections) {
    add("dormant-quest", "info",
      `Still open with ${track.sectionsAfterLastBeat} section(s) after its last beat.`);
  }
  return notes;
};

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface QuestSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: QuestSegmentId;
  beatCount: number;
  questIds: string[];
  callQuestIds: string[];
  journeyQuestIds: string[];
  attainmentQuestIds: string[];
  outcomeQuestIds: string[];
  aftermathQuestIds: string[];
}

export interface QuestSegmentTotal {
  segment: QuestSegmentId;
  beatCount: number;
  callCount: number;
  journeyCount: number;
  attainmentCount: number;
  aftermathCount: number;
}

export interface QuestSpanStats {
  /** Non-negative start-to-first-attainment spans, ascending. */
  spans: number[];
  count: number;
  meanSpan: number | null;
  medianSpan: number | null;
  minSpan: number | null;
  maxSpan: number | null;
}

export interface QuestAttainmentEntry {
  questId: string;
  sectionIndex: number;
}

export interface QuestClusteredPair {
  questAId: string;
  questBId: string;
  gap: number;
}

export interface QuestAttainmentSpacing {
  /** First attainments, by section then declaration order. */
  entries: QuestAttainmentEntry[];
  attainmentIndices: number[];
  gaps: number[];
  medianGap: number | null;
  meanGap: number | null;
  clusteredPairs: QuestClusteredPair[];
  longestAttainmentFreeRun: number;
  sectionsBeforeFirstAttainment: number | null;
  sectionsAfterLastAttainment: number | null;
  attainedCount: number;
}

export interface QuestCooccurrence {
  questAId: string;
  questBId: string;
  sharedSectionIds: string[];
  sharedSectionCount: number;
  attainmentSharedSectionIds: string[];
  journeyAttainmentSharedSectionIds: string[];
  jaccard: number;
}

export interface QuestConcentration {
  entropy: number;
  effectiveQuestCount: number;
  topQuestId: string | null;
  topShare: number;
  beatenQuestCount: number;
}

/** Shannon entropy over beat shares; effective count exp(H). */
export function questConcentration(
  tracks: readonly Pick<QuestTrack, "questId" | "beatCount">[],
): QuestConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0 || beaten.length === 0) {
    return {
      entropy: 0, effectiveQuestCount: 0, topQuestId: null,
      topShare: 0, beatenQuestCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as (typeof beaten)[number];
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount) top = track;
  }
  return {
    entropy: round4(entropy),
    effectiveQuestCount: round4(Math.exp(entropy)),
    topQuestId: top.questId,
    topShare: share(top.beatCount, total),
    beatenQuestCount: beaten.length,
  };
}

const medianOf = (values: readonly number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : round2(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
};

export interface QuestAnalysis {
  questCount: number;
  activeQuestCount: number;
  archivedQuestCount: number;
  sectionCount: number;
  beatCount: number;
  danglingBeatCount: number;
  taggedSectionCount: number;
  coverage: number;
  tracks: QuestTrack[];
  kindMix: QuestMixEntry<QuestKind>[];
  statusMix: QuestMixEntry<QuestStatus>[];
  scopeMix: QuestMixEntry<QuestScope>[];
  objectiveKindMix: QuestMixEntry<QuestObjectiveKind>[];
  roleMix: QuestMixEntry<QuestBeatRole>[];
  stateMix: QuestMixEntry<QuestDerivedState>[];
  attainmentShapeMix: QuestMixEntry<QuestAttainmentShape>[];
  journeyMix: QuestMixEntry<QuestJourney>[];
  visibilityClassMix: QuestMixEntry<QuestVisibilityClass>[];
  aftermathMix: QuestMixEntry<QuestAftermath>[];
  attainedQuestIds: string[];
  partiallyAttainedQuestIds: string[];
  failedQuestIds: string[];
  abandonedQuestIds: string[];
  underwayQuestIds: string[];
  calledOnlyQuestIds: string[];
  refusedQuestIds: string[];
  unplacedQuestIds: string[];
  unattainedQuestIds: string[];
  declaredDeliberatelyUnresolvedQuestIds: string[];
  immediateQuestIds: string[];
  longJourneyQuestIds: string[];
  unabsorbedQuestIds: string[];
  readerOnlyQuestIds: string[];
  castOnlyQuestIds: string[];
  remainingObstacleQuestIds: string[];
  unusedHelperQuestIds: string[];
  unclaimedRewardQuestIds: string[];
  misledQuestIds: string[];
  firstAttainmentIndex: number | null;
  lastAttainmentIndex: number | null;
  spanStats: QuestSpanStats;
  attainmentSpacing: QuestAttainmentSpacing;
  sectionProfiles: QuestSectionProfile[];
  segmentTotals: QuestSegmentTotal[];
  finalSectionQuestIds: string[];
  cooccurrence: QuestCooccurrence[];
  concentration: QuestConcentration;
  notes: QuestDepthNote[];
}

export function analyzeQuests(
  definitions: readonly QuestDefinition[],
  beats: readonly QuestBeat[],
  sections: readonly QuestSectionRef[],
  options?: QuestAnalysisOptions,
): QuestAnalysis {
  const resolved = resolveOptions(options);
  const sectionIndexById = new Map(
    sections.map((section, index) => [section.id, index]));
  const definitionIds = new Set(definitions.map((d) => d.id));

  /* Dedupe beats by key (later wins), then split dangling. */
  const byKey = new Map<string, QuestBeat>();
  for (const beat of beats) {
    const key = questBeatKey(beat.questId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  const placed: QuestPlacedBeat[] = [];
  let danglingBeatCount = 0;
  for (const beat of byKey.values()) {
    const sectionIndex = sectionIndexById.get(beat.sectionId);
    if (!definitionIds.has(beat.questId) || sectionIndex === undefined) {
      danglingBeatCount += 1;
      continue;
    }
    placed.push({
      ...beat,
      sectionIndex,
      segment: QUEST_SEGMENTS[
        questSegmentOf(sectionIndex, sections.length)] as QuestSegmentId,
    });
  }

  const tracks = definitions.map((definition) => buildTrack(
    definition,
    placed.filter((b) => b.questId === definition.id),
    sections,
    resolved,
  ));

  const idsWhere = (
    test: (track: QuestTrack) => boolean,
  ): string[] => tracks.filter(test).map((t) => t.questId);

  const spans = tracks
    .map((t) => t.startToAttainmentSections)
    .filter((span): span is number => span !== null && span >= 0)
    .sort((a, b) => a - b);

  const attainmentEntries: QuestAttainmentEntry[] = tracks
    .filter((t) => t.firstAttainmentIndex !== null)
    .map((t) => ({
      questId: t.questId,
      sectionIndex: t.firstAttainmentIndex as number,
    }))
    .sort((a, b) => a.sectionIndex - b.sectionIndex ||
      tracks.findIndex((t) => t.questId === a.questId) -
        tracks.findIndex((t) => t.questId === b.questId));
  const attainmentIndices = attainmentEntries.map((e) => e.sectionIndex);
  const gaps: number[] = [];
  const clusteredPairs: QuestClusteredPair[] = [];
  for (let i = 1; i < attainmentEntries.length; i += 1) {
    const gap = (attainmentEntries[i] as QuestAttainmentEntry)
      .sectionIndex -
      (attainmentEntries[i - 1] as QuestAttainmentEntry).sectionIndex;
    gaps.push(gap);
    if (gap <= resolved.attainmentClusterSections) {
      clusteredPairs.push({
        questAId: (attainmentEntries[i - 1] as QuestAttainmentEntry)
          .questId,
        questBId: (attainmentEntries[i] as QuestAttainmentEntry).questId,
        gap,
      });
    }
  }
  let longestAttainmentFreeRun = 0;
  if (sections.length > 0) {
    const attainedSections = new Set(attainmentIndices);
    let run = 0;
    for (let i = 0; i < sections.length; i += 1) {
      run = attainedSections.has(i) ? 0 : run + 1;
      longestAttainmentFreeRun = Math.max(longestAttainmentFreeRun, run);
    }
  }

  const sectionProfiles: QuestSectionProfile[] = sections.map(
    (section, sectionIndex) => {
      const inSection = placed.filter(
        (b) => b.sectionIndex === sectionIndex);
      const questIdsFor = (
        roles: readonly QuestBeatRole[],
      ): string[] => tracks
        .filter((t) => inSection.some(
          (b) => b.questId === t.questId && inRoles(b.role, roles)))
        .map((t) => t.questId);
      return {
        sectionId: section.id,
        sectionIndex,
        segment: QUEST_SEGMENTS[
          questSegmentOf(sectionIndex, sections.length)] as QuestSegmentId,
        beatCount: inSection.length,
        questIds: tracks
          .filter((t) => inSection.some((b) => b.questId === t.questId))
          .map((t) => t.questId),
        callQuestIds: questIdsFor(QUEST_CALL_ROLES),
        journeyQuestIds: questIdsFor(
          [...QUEST_JOURNEY_ROLES, ...QUEST_ORDEAL_ROLES]),
        attainmentQuestIds: questIdsFor(QUEST_ATTAINMENT_ROLES),
        outcomeQuestIds: questIdsFor(QUEST_OUTCOME_ROLES),
        aftermathQuestIds: questIdsFor(QUEST_AFTERMATH_ROLES),
      };
    });

  const segmentTotals: QuestSegmentTotal[] = QUEST_SEGMENTS.map(
    (segment, segmentIndex) => {
      const inSegment = placed.filter(
        (b) => questSegmentOf(b.sectionIndex, sections.length) ===
          segmentIndex);
      const count = (roles: readonly QuestBeatRole[]): number =>
        inSegment.filter((b) => inRoles(b.role, roles)).length;
      return {
        segment,
        beatCount: inSegment.length,
        callCount: count(QUEST_CALL_ROLES),
        journeyCount: count(
          [...QUEST_JOURNEY_ROLES, ...QUEST_ORDEAL_ROLES]),
        attainmentCount: count(QUEST_ATTAINMENT_ROLES),
        aftermathCount: count(QUEST_AFTERMATH_ROLES),
      };
    });

  const cooccurrence: QuestCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as QuestTrack;
      const b = tracks[j] as QuestTrack;
      const aSections = new Set(a.beats.map((beat) => beat.sectionIndex));
      const bSections = new Set(b.beats.map((beat) => beat.sectionIndex));
      const shared = [...aSections]
        .filter((index) => bSections.has(index))
        .sort((x, y) => x - y);
      if (shared.length === 0) continue;
      const sectionIdsAt = (indices: number[]): string[] =>
        indices.map((index) => sections[index]?.id ?? "");
      const attainmentAt = (track: QuestTrack): Set<number> => new Set(
        track.beats
          .filter((beat) => inRoles(beat.role, QUEST_ATTAINMENT_ROLES))
          .map((beat) => beat.sectionIndex));
      const journeyAt = (track: QuestTrack): Set<number> => new Set(
        track.beats
          .filter((beat) => inRoles(beat.role, QUEST_JOURNEY_ROLES) ||
            inRoles(beat.role, QUEST_ORDEAL_ROLES))
          .map((beat) => beat.sectionIndex));
      const aAttainment = attainmentAt(a);
      const bAttainment = attainmentAt(b);
      const aJourney = journeyAt(a);
      const bJourney = journeyAt(b);
      const union = new Set([...aSections, ...bSections]).size;
      cooccurrence.push({
        questAId: a.questId,
        questBId: b.questId,
        sharedSectionIds: sectionIdsAt(shared),
        sharedSectionCount: shared.length,
        attainmentSharedSectionIds: sectionIdsAt(shared.filter(
          (index) => aAttainment.has(index) && bAttainment.has(index))),
        journeyAttainmentSharedSectionIds: sectionIdsAt(shared.filter(
          (index) => (aJourney.has(index) && bAttainment.has(index)) ||
            (bJourney.has(index) && aAttainment.has(index)))),
        jaccard: share(shared.length, union),
      });
    }
  }
  cooccurrence.sort((x, y) =>
    y.sharedSectionCount - x.sharedSectionCount ||
    x.questAId.localeCompare(y.questAId) ||
    x.questBId.localeCompare(y.questBId));

  const notes: QuestDepthNote[] = [];
  if (danglingBeatCount > 0) {
    notes.push({
      code: "dangling-beat",
      severity: "warn",
      message: `${danglingBeatCount} beat(s) point at an unknown quest or section and were set aside.`,
      refId: null,
    });
  }
  const nameCounts = new Map<string, number>();
  for (const definition of definitions) {
    const key = questNameKey(definition.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const definition of definitions) {
    if ((nameCounts.get(questNameKey(definition.name)) ?? 0) > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `More than one quest is named "${definition.name}".`,
        refId: definition.id,
      });
      break;
    }
  }
  for (const track of tracks) notes.push(...track.notes);

  const taggedSectionCount = new Set(
    placed.map((b) => b.sectionIndex)).size;

  return {
    questCount: definitions.length,
    activeQuestCount: definitions.filter((d) => !d.archived).length,
    archivedQuestCount: definitions.filter((d) => d.archived).length,
    sectionCount: sections.length,
    beatCount: placed.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    kindMix: mixOf(definitions.map((d) => d.kind), QUEST_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), QUEST_STATUSES),
    scopeMix: mixOf(definitions.map((d) => d.scope), QUEST_SCOPES),
    objectiveKindMix: mixOf(
      definitions.map((d) => d.objectiveKind), QUEST_OBJECTIVE_KINDS),
    roleMix: mixOf(placed.map((b) => b.role), QUEST_BEAT_ROLES),
    stateMix: mixOf(tracks.map((t) => t.state), QUEST_DERIVED_STATES),
    attainmentShapeMix: mixOf(
      tracks.map((t) => t.attainmentShape), QUEST_ATTAINMENT_SHAPES),
    journeyMix: mixOf(tracks.map((t) => t.journey), QUEST_JOURNEYS),
    visibilityClassMix: mixOf(
      tracks.map((t) => t.visibilityClass), QUEST_VISIBILITY_CLASSES),
    aftermathMix: mixOf(
      tracks.map((t) => t.aftermath), QUEST_AFTERMATHS),
    attainedQuestIds: idsWhere(
      (t) => t.state === "attained" ||
        t.state === "attained-with-aftermath"),
    partiallyAttainedQuestIds: idsWhere(
      (t) => t.state === "partially-attained"),
    failedQuestIds: idsWhere((t) => t.state === "failed"),
    abandonedQuestIds: idsWhere((t) => t.state === "abandoned"),
    underwayQuestIds: idsWhere((t) => t.state === "underway"),
    calledOnlyQuestIds: idsWhere((t) => t.state === "called-only"),
    refusedQuestIds: idsWhere((t) => t.state === "refused"),
    unplacedQuestIds: idsWhere((t) => t.state === "unplaced"),
    unattainedQuestIds: idsWhere(
      (t) => t.beatCount > 0 && t.firstAttainmentIndex === null),
    declaredDeliberatelyUnresolvedQuestIds: definitions
      .filter((d) => d.status === "deliberately-unresolved")
      .map((d) => d.id),
    immediateQuestIds: idsWhere((t) => t.journey === "immediate"),
    longJourneyQuestIds: idsWhere((t) => t.journey === "long-journey"),
    unabsorbedQuestIds: idsWhere((t) => t.aftermath === "unabsorbed"),
    readerOnlyQuestIds: idsWhere(
      (t) => t.firstReaderShownIndex !== null &&
        t.firstCastShownIndex === null),
    castOnlyQuestIds: idsWhere(
      (t) => t.firstCastShownIndex !== null &&
        t.firstReaderShownIndex === null),
    remainingObstacleQuestIds: idsWhere(
      (t) => t.firstAttainmentIndex !== null &&
        t.remainingObstacleIds.length > 0),
    unusedHelperQuestIds: idsWhere(
      (t) => t.beatCount > 0 && t.unusedHelperIds.length > 0),
    unclaimedRewardQuestIds: idsWhere(
      (t) => t.firstAttainmentIndex !== null &&
        t.unclaimedRewardIds.length > 0),
    misledQuestIds: idsWhere((t) => t.declaredMisledIds.length > 0),
    firstAttainmentIndex: attainmentIndices[0] ?? null,
    lastAttainmentIndex:
      attainmentIndices[attainmentIndices.length - 1] ?? null,
    spanStats: {
      spans,
      count: spans.length,
      meanSpan: spans.length === 0 ? null
        : round2(spans.reduce((sum, span) => sum + span, 0) /
            spans.length),
      medianSpan: medianOf(spans),
      minSpan: spans[0] ?? null,
      maxSpan: spans[spans.length - 1] ?? null,
    },
    attainmentSpacing: {
      entries: attainmentEntries,
      attainmentIndices,
      gaps,
      medianGap: medianOf(gaps),
      meanGap: gaps.length === 0 ? null
        : round2(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length),
      clusteredPairs,
      longestAttainmentFreeRun,
      sectionsBeforeFirstAttainment: attainmentIndices[0] ?? null,
      sectionsAfterLastAttainment: attainmentIndices.length === 0 ||
          sections.length === 0 ? null
        : sections.length - 1 -
          (attainmentIndices[attainmentIndices.length - 1] as number),
      attainedCount: attainmentEntries.length,
    },
    sectionProfiles,
    segmentTotals,
    finalSectionQuestIds: sections.length === 0 ? []
      : (sectionProfiles[sections.length - 1]?.questIds ?? []),
    cooccurrence,
    concentration: questConcentration(tracks),
    notes,
  };
}

export function questTrackFor(
  analysis: QuestAnalysis,
  questId: string,
): QuestTrack | null {
  return analysis.tracks.find((t) => t.questId === questId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, compare                                     */
/* ------------------------------------------------------------------ */

export type QuestGroupBy =
  "kind" | "status" | "scope" | "chapter" | "sectionKind";

export interface QuestGroupProfile {
  key: string;
  questCount: number;
  beatCount: number;
  attainedCount: number;
  partiallyAttainedCount: number;
  failedCount: number;
  abandonedCount: number;
  underwayCount: number;
  unplacedCount: number;
  deliberatelyUnresolvedCount: number;
  meanStartToAttainmentSpan: number | null;
}

/** Group profiles. For kind/status/scope, quests are grouped by
 *  declaration and counts read off their tracks. For
 *  chapter/sectionKind, beats are grouped by their section:
 *  questCount is the distinct quests with beats there, outcome
 *  counts are distinct quests with that outcome marked there,
 *  and the mean span reads off those quests' tracks. */
export function questGroupProfiles(
  definitions: readonly QuestDefinition[],
  beats: readonly QuestBeat[],
  sections: readonly QuestSectionRef[],
  groupBy: QuestGroupBy,
  options?: QuestAnalysisOptions,
): QuestGroupProfile[] {
  const analysis = analyzeQuests(definitions, beats, sections, options);
  const trackById = new Map(analysis.tracks.map((t) => [t.questId, t]));
  const meanSpan = (tracks: readonly QuestTrack[]): number | null => {
    const spans = tracks
      .map((t) => t.startToAttainmentSections)
      .filter((span): span is number => span !== null && span >= 0);
    return spans.length === 0 ? null
      : round2(spans.reduce((sum, span) => sum + span, 0) / spans.length);
  };

  if (groupBy === "kind" || groupBy === "status" || groupBy === "scope") {
    const groups = new Map<string, QuestDefinition[]>();
    for (const definition of definitions) {
      const key = definition[groupBy];
      const group = groups.get(key) ?? [];
      group.push(definition);
      groups.set(key, group);
    }
    return [...groups.entries()].map(([key, group]) => {
      const tracks = group
        .map((d) => trackById.get(d.id))
        .filter((t): t is QuestTrack => t !== undefined);
      const countState = (states: QuestDerivedState[]): number =>
        tracks.filter((t) => states.includes(t.state)).length;
      return {
        key,
        questCount: group.length,
        beatCount: tracks.reduce((sum, t) => sum + t.beatCount, 0),
        attainedCount: countState(
          ["attained", "attained-with-aftermath"]),
        partiallyAttainedCount: countState(["partially-attained"]),
        failedCount: countState(["failed"]),
        abandonedCount: countState(["abandoned"]),
        underwayCount: countState(["underway"]),
        unplacedCount: countState(["unplaced"]),
        deliberatelyUnresolvedCount: group.filter(
          (d) => d.status === "deliberately-unresolved").length,
        meanStartToAttainmentSpan: meanSpan(tracks),
      };
    }).sort((a, b) => a.key.localeCompare(b.key));
  }

  const sectionKey = (section: QuestSectionRef): string =>
    groupBy === "chapter" ? section.chapterId : section.kind;
  const groups = new Map<string, {
    beatCount: number;
    questIds: Set<string>;
    attainedIds: Set<string>;
    partialIds: Set<string>;
    failedIds: Set<string>;
    abandonedIds: Set<string>;
    underwayIds: Set<string>;
  }>();
  for (const track of analysis.tracks) {
    for (const beat of track.beats) {
      const section = sections[beat.sectionIndex];
      if (!section) continue;
      const key = sectionKey(section);
      let group = groups.get(key);
      if (!group) {
        group = {
          beatCount: 0, questIds: new Set(), attainedIds: new Set(),
          partialIds: new Set(), failedIds: new Set(),
          abandonedIds: new Set(), underwayIds: new Set(),
        };
        groups.set(key, group);
      }
      group.beatCount += 1;
      group.questIds.add(track.questId);
      if (inRoles(beat.role, QUEST_FULL_ATTAINMENT_ROLES)) {
        group.attainedIds.add(track.questId);
      }
      if (inRoles(beat.role, QUEST_PARTIAL_ATTAINMENT_ROLES)) {
        group.partialIds.add(track.questId);
      }
      if (inRoles(beat.role, QUEST_FAILURE_ROLES)) {
        group.failedIds.add(track.questId);
      }
      if (inRoles(beat.role, QUEST_ABANDONMENT_ROLES)) {
        group.abandonedIds.add(track.questId);
      }
      if (inRoles(beat.role, QUEST_JOURNEY_ROLES) ||
          inRoles(beat.role, QUEST_ORDEAL_ROLES)) {
        group.underwayIds.add(track.questId);
      }
    }
  }
  return [...groups.entries()].map(([key, group]) => {
    const tracks = [...group.questIds]
      .map((id) => trackById.get(id))
      .filter((t): t is QuestTrack => t !== undefined);
    return {
      key,
      questCount: group.questIds.size,
      beatCount: group.beatCount,
      attainedCount: group.attainedIds.size,
      partiallyAttainedCount: group.partialIds.size,
      failedCount: group.failedIds.size,
      abandonedCount: group.abandonedIds.size,
      underwayCount: group.underwayIds.size,
      unplacedCount: 0,
      deliberatelyUnresolvedCount: definitions.filter(
        (d) => group.questIds.has(d.id) &&
          d.status === "deliberately-unresolved").length,
      meanStartToAttainmentSpan: meanSpan(tracks),
    };
  }).sort((a, b) => a.key.localeCompare(b.key));
}

export interface QuestDepthReportInput {
  definitions: readonly QuestDefinition[];
  beats: readonly QuestBeat[];
  sections: readonly QuestSectionRef[];
  options?: QuestAnalysisOptions;
}

export interface QuestDepthReport {
  headline: {
    questCount: number;
    beatCount: number;
    attainedCount: number;
    partiallyAttainedCount: number;
    failedCount: number;
    abandonedCount: number;
    underwayCount: number;
    unattainedCount: number;
    declaredDeliberatelyUnresolvedCount: number;
    longJourneyCount: number;
    readerOnlyCount: number;
    castOnlyCount: number;
    remainingObstacleCount: number;
    unclaimedRewardCount: number;
    medianStartToAttainmentSpan: number | null;
    medianAttainmentGap: number | null;
    topQuestId: string | null;
  };
  analysis: QuestAnalysis;
  byKind: QuestGroupProfile[];
  byStatus: QuestGroupProfile[];
  byScope: QuestGroupProfile[];
  byChapter: QuestGroupProfile[];
  bySectionKind: QuestGroupProfile[];
  notes: QuestDepthNote[];
}

export function buildQuestDepthReport(
  input: QuestDepthReportInput,
): QuestDepthReport {
  const analysis = analyzeQuests(
    input.definitions, input.beats, input.sections, input.options);
  const groups = (groupBy: QuestGroupBy): QuestGroupProfile[] =>
    questGroupProfiles(
      input.definitions, input.beats, input.sections, groupBy,
      input.options);
  return {
    headline: {
      questCount: analysis.questCount,
      beatCount: analysis.beatCount,
      attainedCount: analysis.attainedQuestIds.length,
      partiallyAttainedCount:
        analysis.partiallyAttainedQuestIds.length,
      failedCount: analysis.failedQuestIds.length,
      abandonedCount: analysis.abandonedQuestIds.length,
      underwayCount: analysis.underwayQuestIds.length,
      unattainedCount: analysis.unattainedQuestIds.length,
      declaredDeliberatelyUnresolvedCount:
        analysis.declaredDeliberatelyUnresolvedQuestIds.length,
      longJourneyCount: analysis.longJourneyQuestIds.length,
      readerOnlyCount: analysis.readerOnlyQuestIds.length,
      castOnlyCount: analysis.castOnlyQuestIds.length,
      remainingObstacleCount:
        analysis.remainingObstacleQuestIds.length,
      unclaimedRewardCount: analysis.unclaimedRewardQuestIds.length,
      medianStartToAttainmentSpan: analysis.spanStats.medianSpan,
      medianAttainmentGap: analysis.attainmentSpacing.medianGap,
      topQuestId: analysis.concentration.topQuestId,
    },
    analysis,
    byKind: groups("kind"),
    byStatus: groups("status"),
    byScope: groups("scope"),
    byChapter: groups("chapter"),
    bySectionKind: groups("sectionKind"),
    notes: analysis.notes,
  };
}

export interface QuestTrackDelta {
  questId: string;
  stateBefore: QuestDerivedState;
  stateAfter: QuestDerivedState;
  stateChanged: boolean;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  firstAttainmentIndexBefore: number | null;
  firstAttainmentIndexAfter: number | null;
}

export interface QuestComparison {
  addedQuestIds: string[];
  removedQuestIds: string[];
  beatCountBefore: number;
  beatCountAfter: number;
  attainedCountBefore: number;
  attainedCountAfter: number;
  deltas: QuestTrackDelta[];
}

export function compareQuestAnalyses(
  before: QuestAnalysis,
  after: QuestAnalysis,
): QuestComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.questId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.questId, t]));
  const deltas: QuestTrackDelta[] = [];
  for (const trackAfter of after.tracks) {
    const trackBefore = beforeById.get(trackAfter.questId);
    if (!trackBefore) continue;
    deltas.push({
      questId: trackAfter.questId,
      stateBefore: trackBefore.state,
      stateAfter: trackAfter.state,
      stateChanged: trackBefore.state !== trackAfter.state,
      beatCountBefore: trackBefore.beatCount,
      beatCountAfter: trackAfter.beatCount,
      beatCountDelta: trackAfter.beatCount - trackBefore.beatCount,
      firstAttainmentIndexBefore: trackBefore.firstAttainmentIndex,
      firstAttainmentIndexAfter: trackAfter.firstAttainmentIndex,
    });
  }
  return {
    addedQuestIds: after.tracks
      .filter((t) => !beforeById.has(t.questId))
      .map((t) => t.questId),
    removedQuestIds: before.tracks
      .filter((t) => !afterById.has(t.questId))
      .map((t) => t.questId),
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    attainedCountBefore: before.attainedQuestIds.length,
    attainedCountAfter: after.attainedQuestIds.length,
    deltas,
  };
}
