// VersoPad wave28 lane3 — mystery depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like backstoryDepth.ts / revealDepth.ts /
// foreshadowDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists mystery
// definitions and beats and owns undo; views render these
// derivations.
//
// A mystery here is a writer-declared QUESTION under
// investigation: something the draft asks — who, how, why,
// where, what really happened — together with the apparatus the
// writer declares around it. The definition records the central
// question and any sub-questions, the answer as the writer knows
// it (which the draft may never give), the clues, suspects,
// possibilities, and red herrings the writer declares, which
// suspect or possibility the writer files as the true answer,
// who already knows the answer, who does not, who is
// investigating, who is concealing it, how and to whom the
// writer means the answer to arrive, and where in the document
// they mean it to land. Writer-tagged beats record where the
// apparatus actually appears in the draft: the question posed,
// clues planted / noticed / interpreted, suspects introduced,
// suspicion raised or cleared, possibilities raised or
// eliminated, red herrings planted / pursued / exposed,
// investigation, a false answer, a partial or full answer, and
// the consequence or echo afterwards. Each beat also records,
// as the writer judges it, how visible the material is there
// (shown / hinted / withheld / misread / ambiguous), whom it
// reaches (reader, cast, both, nobody), how reliable it is,
// which declared clues / suspects / possibilities / red
// herrings it touches, who is present, who learns the answer,
// who is still unaware, which sub-questions are still open in
// that section, and which present beats it touches.
//
// Nothing is inferred from manuscript text: a clue is a clue
// here because the writer declared or tagged it, not because an
// object looks significant; a suspect is cleared because the
// writer tagged them cleared, not because an alibi reads
// solid; nobody "knows" the answer here unless the writer
// declared or tagged them as knowing; and the true answer is
// whatever the writer filed, never a deduction this module
// makes from the clues. Declared-but-never-placed clues and
// placed-but-never-declared suspects are reported side by side,
// neither record overwriting the other.
//
// Deliberately distinct from its neighbours:
//   - revealDepth.ts tracks withheld KNOWLEDGE in general. A
//     mystery is a question with an investigative apparatus;
//     its answer is one way withheld knowledge can land, and a
//     question can be answered to the cast while the reader is
//     left outside (linkedRevealIds records the overlap).
//   - foreshadowDepth.ts tracks promises planted for payoff. A
//     clue may also be a plant; here it is filed by what it
//     evidences, there by what it promises
//     (linkedForeshadowIds).
//   - backstoryDepth.ts tracks a past EVENT and its disclosure.
//     A mystery's answer often is a past event; here the
//     question, clues, and suspects are the record, there the
//     event and who is told it (linkedBackstoryIds).
//   - climaxDepth.ts tracks declared peaks. An answer may
//     detonate at one; the question and the peak are different
//     records (linkedClimaxIds).
//
// Descriptive, never graded, and deliberately no composite
// "mystery score" and no fairness verdict: a question answered
// on the page it is posed, a clue shown once and never
// interpreted, a suspect never cleared, a red herring never
// exposed, a false answer that stands to the end, and a
// question deliberately left unanswered are all structures.
// Each mystery gets separate, inspectable derivations —
// declared shape, beat roles, declared-versus-placed clues /
// suspects / possibilities / red herrings, who is cleared or
// eliminated and who is still standing, question-to-answer and
// answer-to-aftermath spans, answer placement against the
// writer's own target, visibility balance, who knows and who
// learns when, sub-questions open at the answer and carried
// past it, gaps and runs — and the portfolio gets
// kind/status/scope mixes, answer spacing, segment balance,
// co-occurrence, and concentration. No investigative pattern
// is presented as better than another; "answered" and
// "unanswered" are the writer's filing decisions, not verdicts
// this module reaches.
//
// Heuristics, stated plainly: beat roles fall into question /
// clue / suspect / possibility / red-herring / investigation /
// false-answer / answer / aftermath groups (see
// MYSTERY_QUESTION_ROLES and friends) and the derived state is
// read off which groups are present; answer shape names the
// third of the document the first partial-or-full answer falls
// in, with the final section called terminal; investigation
// and aftermath classes use documented thresholds over section
// spans (see classifyMysteryInvestigation /
// classifyMysteryAftermath); the visibility class is read off
// the shown / hinted-like / withheld-like beat counts; answer
// spacing is the section distance between successive first
// answers; segment balance splits sections into
// opening/middle/closing thirds by count; concentration is
// Shannon entropy over beat shares with the effective mystery
// count exp(H) beside it; word spans are reported only when
// every section carries a word count, so a partial count never
// silently reweights the document. A beat is counted as the
// reader (or cast) being shown material only when its declared
// audience includes them AND its visibility is shown; hinted or
// ambiguous beats reaching an audience are counted separately
// as hints to that audience, never upgraded to knowledge, and
// misread material is never counted as shown. Visibility,
// audience, reliability, and weight are writer judgements
// recorded per beat, never measured from the text. Section
// order is the order the caller supplies (draft order); an
// answer before the question is posed, a clue planted after
// the answer, and a suspect cleared before they are introduced
// are described as exactly that, since a cold-open answer, a
// second layer, and an elimination the reader is trusted to
// file may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store mystery data for locked private documents.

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

export interface MysteryDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Mystery/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface MysteryVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What shape of question is declared. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate
 *  declaration, not a missing one. No kind ranks above another —
 *  a whydunit and a locked room are different instruments. */
export const MYSTERY_KINDS = [
  "whodunit", "howdunit", "whydunit", "identity",
  "disappearance", "theft-or-loss", "locked-room", "secret",
  "conspiracy", "supernatural", "puzzle", "unspecified",
] as const;
export type MysteryKind = (typeof MYSTERY_KINDS)[number];

export const MYSTERY_KIND_DEFS:
  readonly MysteryVocabDef<MysteryKind>[] = [
  { id: "whodunit", name: "Whodunit",
    description: "Who did it: the question is a person, and the suspects are the apparatus." },
  { id: "howdunit", name: "Howdunit",
    description: "How it was done: the method is the question, whoever used it." },
  { id: "whydunit", name: "Whydunit",
    description: "Why it was done: the motive is the question, and the answer reprices the act." },
  { id: "identity", name: "Identity",
    description: "Who someone is — or was: a name, a past, a double, a stranger who is not one." },
  { id: "disappearance", name: "Disappearance",
    description: "Where someone or something went, and whether they mean to come back." },
  { id: "theft-or-loss", name: "Theft or loss",
    description: "Something taken, missing, or mislaid whose absence sets the question running." },
  { id: "locked-room", name: "Locked room",
    description: "An apparently impossible circumstance: the question is how the world allowed it." },
  { id: "secret", name: "Secret",
    description: "What is being kept, and by whom; the keeping itself may be the only visible clue." },
  { id: "conspiracy", name: "Conspiracy",
    description: "How far it goes and who is inside it: the question widens as it is investigated." },
  { id: "supernatural", name: "Supernatural",
    description: "Whether the strange thing is real, and what rules it keeps if it is." },
  { id: "puzzle", name: "Puzzle",
    description: "A riddle, code, pattern, or mechanism whose solution is the question." },
  { id: "unspecified", name: "Unspecified",
    description: "A question is declared, kind not recorded. It still counts." },
];

export function mysteryKindById(
  id: string,
): MysteryVocabDef<MysteryKind> | null {
  return MYSTERY_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the question. This
 *  is the writer's word, kept beside — never overwritten by —
 *  the state derived from beats; a mystery declared "answered"
 *  with no answer beat is reported as exactly that mismatch,
 *  for the writer to settle. "Deliberately unanswered" is a
 *  complete design, not an unfinished one: some questions are
 *  owed to a sequel, and some are never owed at all. */
export const MYSTERY_STATUSES = [
  "planned", "posed", "investigating", "partially-answered",
  "answered", "deliberately-unanswered", "deferred",
  "discarded", "unspecified",
] as const;
export type MysteryStatus = (typeof MYSTERY_STATUSES)[number];

export const MYSTERY_STATUS_DEFS:
  readonly MysteryVocabDef<MysteryStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) being posed in the draft." },
  { id: "posed", name: "Posed",
    description: "The question is on the page; the investigation has not really begun." },
  { id: "investigating", name: "Investigating",
    description: "In play: clues, suspects, and possibilities are accumulating, the answer still ahead or withheld." },
  { id: "partially-answered", name: "Partially answered",
    description: "Part of the answer is given in the draft, with part still held." },
  { id: "answered", name: "Answered",
    description: "The writer considers the question answered in the draft, to whomever it was meant for." },
  { id: "deliberately-unanswered", name: "Deliberately unanswered",
    description: "The question is left open by design in this document; the openness itself is the point." },
  { id: "deferred", name: "Deferred",
    description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function mysteryStatusById(
  id: string,
): MysteryVocabDef<MysteryStatus> | null {
  return MYSTERY_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Whose question it is. A document's central whodunit and one
 *  character's private secret can be investigated in the same
 *  section without being the same mystery. */
export const MYSTERY_SCOPES = [
  "document", "storyline", "character", "relationship", "family",
  "world", "episode", "song", "unspecified",
] as const;
export type MysteryScope = (typeof MYSTERY_SCOPES)[number];

export const MYSTERY_SCOPE_DEFS:
  readonly MysteryVocabDef<MysteryScope>[] = [
  { id: "document", name: "Document",
    description: "A question behind the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "A question inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One character's question, wherever in the document it is pursued." },
  { id: "relationship", name: "Relationship",
    description: "What is unknown between these people, and what asking would cost." },
  { id: "family", name: "Family",
    description: "A household's or line's shared question, inherited by everyone in it." },
  { id: "world", name: "World",
    description: "The setting's own question: what happened here, what the rules really are." },
  { id: "episode", name: "Episode",
    description: "The question behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "The question a song keeps circling: what the chorus is asking the verse." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the question still counts." },
];

export function mysteryScopeById(
  id: string,
): MysteryVocabDef<MysteryScope> | null {
  return MYSTERY_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the investigation, in
 *  canonical question-to-aftermath order (the order beats sort
 *  by inside one section). A mystery need not use every role,
 *  or use them in this order across sections — order here is a
 *  sorting convention, not a template. */
export const MYSTERY_BEAT_ROLES = [
  "question-posed",
  "clue-planted", "clue-noticed", "clue-interpreted",
  "suspect-introduced", "suspicion-raised", "suspect-cleared",
  "possibility-raised", "possibility-eliminated",
  "red-herring-planted", "red-herring-pursued",
  "red-herring-exposed",
  "investigation",
  "false-answer", "partial-answer", "full-answer",
  "answer-consequence", "echo",
  "unspecified",
] as const;
export type MysteryBeatRole = (typeof MYSTERY_BEAT_ROLES)[number];

export const MYSTERY_BEAT_ROLE_DEFS:
  readonly MysteryVocabDef<MysteryBeatRole>[] = [
  { id: "question-posed", name: "Question posed",
    description: "The question is put on the page — asked aloud, stumbled over, or left hanging where the reader can see it." },
  { id: "clue-planted", name: "Clue planted",
    description: "Evidence is placed where it could be found, whether or not anyone finds it here." },
  { id: "clue-noticed", name: "Clue noticed",
    description: "Someone registers the clue — picks it up, remarks on it, files it away — without yet reading it." },
  { id: "clue-interpreted", name: "Clue interpreted",
    description: "The clue is read: what it means, or what someone takes it to mean, is stated or acted on." },
  { id: "suspect-introduced", name: "Suspect introduced",
    description: "A person enters the frame of the question, as the writer files them." },
  { id: "suspicion-raised", name: "Suspicion raised",
    description: "Suspicion lands on someone here: motive, opportunity, a look held a beat too long." },
  { id: "suspect-cleared", name: "Suspect cleared",
    description: "A suspect is taken out of the frame, by alibi, evidence, or the writer's filing." },
  { id: "possibility-raised", name: "Possibility raised",
    description: "An explanation, theory, or account of events is put on the table." },
  { id: "possibility-eliminated", name: "Possibility eliminated",
    description: "An explanation is ruled out, by evidence or by the writer's filing." },
  { id: "red-herring-planted", name: "Red herring planted",
    description: "A false trail is laid: material the writer files as pointing the wrong way on purpose." },
  { id: "red-herring-pursued", name: "Red herring pursued",
    description: "Someone follows the false trail here, at whatever cost the following charges." },
  { id: "red-herring-exposed", name: "Red herring exposed",
    description: "The false trail is shown to be one — to whomever this beat's audience names." },
  { id: "investigation", name: "Investigation",
    description: "The work of asking: interviews, searches, tests, legwork that is not itself a clue or an answer." },
  { id: "false-answer", name: "False answer",
    description: "An answer is given or settled on that the writer files as wrong." },
  { id: "partial-answer", name: "Partial answer",
    description: "A real piece of the answer is given, with a real piece still held." },
  { id: "full-answer", name: "Full answer",
    description: "The question is answered whole, as the writer files it — to whomever this beat's audience names." },
  { id: "answer-consequence", name: "Answer consequence",
    description: "A beat that happens because the answer is known (or believed): the arrest, the leaving, the repricing." },
  { id: "echo", name: "Echo",
    description: "The question or its answer recurs later at lower volume — a callback with the mystery inside it." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this mystery, role not recorded." },
];

export function mysteryBeatRoleById(
  id: string,
): MysteryVocabDef<MysteryBeatRole> | null {
  return MYSTERY_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that put the question itself on the page. */
export const MYSTERY_QUESTION_ROLES: readonly MysteryBeatRole[] = [
  "question-posed",
];
/** Roles that place or process declared evidence. */
export const MYSTERY_CLUE_ROLES: readonly MysteryBeatRole[] = [
  "clue-planted", "clue-noticed", "clue-interpreted",
];
/** Roles that move people in and out of the frame. */
export const MYSTERY_SUSPECT_ROLES: readonly MysteryBeatRole[] = [
  "suspect-introduced", "suspicion-raised", "suspect-cleared",
];
/** Roles that put explanations on the table or take them off. */
export const MYSTERY_POSSIBILITY_ROLES: readonly MysteryBeatRole[] = [
  "possibility-raised", "possibility-eliminated",
];
/** Roles that lay, follow, or expose a false trail. */
export const MYSTERY_RED_HERRING_ROLES: readonly MysteryBeatRole[] = [
  "red-herring-planted", "red-herring-pursued", "red-herring-exposed",
];
/** Roles that do the work of asking. */
export const MYSTERY_INVESTIGATION_ROLES: readonly MysteryBeatRole[] = [
  "investigation",
];
/** Roles that work the question without answering it. */
export const MYSTERY_INQUIRY_ROLES: readonly MysteryBeatRole[] = [
  ...MYSTERY_CLUE_ROLES, ...MYSTERY_SUSPECT_ROLES,
  ...MYSTERY_POSSIBILITY_ROLES, ...MYSTERY_RED_HERRING_ROLES,
  ...MYSTERY_INVESTIGATION_ROLES,
];
/** An answer the writer files as wrong. */
export const MYSTERY_FALSE_ANSWER_ROLES: readonly MysteryBeatRole[] = [
  "false-answer",
];
/** Answer roles short of the whole answer. */
export const MYSTERY_PARTIAL_ANSWER_ROLES: readonly MysteryBeatRole[] = [
  "partial-answer",
];
/** The whole answer, as filed. */
export const MYSTERY_FULL_ANSWER_ROLES: readonly MysteryBeatRole[] = [
  "full-answer",
];
/** Roles that answer the question, in part or in whole. A false
 *  answer is deliberately not one of them. */
export const MYSTERY_ANSWER_ROLES: readonly MysteryBeatRole[] = [
  "partial-answer", "full-answer",
];
/** Roles where the document lives with the answer. */
export const MYSTERY_AFTERMATH_ROLES: readonly MysteryBeatRole[] = [
  "answer-consequence", "echo",
];
/** Roles that tie the mystery to a present beat by their nature. */
export const MYSTERY_PRESENT_LINK_ROLES: readonly MysteryBeatRole[] = [
  "answer-consequence",
];

/** How visible the material is at a beat, as the writer judges
 *  it — recorded separately from the role so a planted clue can
 *  still be withheld from everyone and a noticed clue can be
 *  misread in plain sight. */
export const MYSTERY_VISIBILITIES = [
  "shown", "hinted", "withheld", "misread", "ambiguous",
  "unspecified",
] as const;
export type MysteryVisibility = (typeof MYSTERY_VISIBILITIES)[number];

export const MYSTERY_VISIBILITY_DEFS:
  readonly MysteryVocabDef<MysteryVisibility>[] = [
  { id: "shown", name: "Shown",
    description: "The material itself is on the page here, available to whomever the audience names." },
  { id: "hinted", name: "Hinted",
    description: "Only the outline is given: that something is there, not what it means." },
  { id: "withheld", name: "Withheld",
    description: "The material is pointedly not given here, though the beat turns on it." },
  { id: "misread", name: "Misread",
    description: "Given, but read wrongly — by the cast, the reader, or both, as the writer files it." },
  { id: "ambiguous", name: "Ambiguous",
    description: "Given in a form that supports more than one reading, and filed as doing so." },
  { id: "unspecified", name: "Unspecified",
    description: "Visibility not recorded for this beat." },
];

export function mysteryVisibilityById(
  id: string,
): MysteryVocabDef<MysteryVisibility> | null {
  return MYSTERY_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's material reaches, as the writer judges it.
 *  The reader knowing what the cast does not (and the reverse)
 *  is a structure this axis exists to make visible. */
export const MYSTERY_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type MysteryAudience = (typeof MYSTERY_AUDIENCES)[number];

export const MYSTERY_AUDIENCE_DEFS:
  readonly MysteryVocabDef<MysteryAudience>[] = [
  { id: "reader", name: "Reader",
    description: "The material reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast",
    description: "Characters get it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast",
    description: "Reader and characters receive the material together, in the same beat." },
  { id: "nobody", name: "Nobody",
    description: "The beat turns on the mystery and gives its material to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified",
    description: "Audience not recorded for this beat." },
];

export function mysteryAudienceById(
  id: string,
): MysteryVocabDef<MysteryAudience> | null {
  return MYSTERY_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Reliability of the material on the page at a beat, as the
 *  writer judges it. An unreliable clue is a structure, not a
 *  filing error — and a red herring may be perfectly reliable
 *  evidence of the wrong thing. */
export const MYSTERY_RELIABILITIES = [
  "corroborated", "unchallenged", "partial", "contested",
  "unreliable", "unspecified",
] as const;
export type MysteryReliability = (typeof MYSTERY_RELIABILITIES)[number];

export const MYSTERY_RELIABILITY_DEFS:
  readonly MysteryVocabDef<MysteryReliability>[] = [
  { id: "corroborated", name: "Corroborated",
    description: "Another source on record backs this material." },
  { id: "unchallenged", name: "Unchallenged",
    description: "Given once, neither backed nor disputed so far." },
  { id: "partial", name: "Partial",
    description: "True as far as it goes, with the rest still off the page." },
  { id: "contested", name: "Contested",
    description: "Another account on record disagrees with this one." },
  { id: "unreliable", name: "Unreliable",
    description: "The source or reading is filed as not to be trusted here." },
  { id: "unspecified", name: "Unspecified",
    description: "Reliability not recorded for this beat." },
];

export function mysteryReliabilityById(
  id: string,
): MysteryVocabDef<MysteryReliability> | null {
  return MYSTERY_RELIABILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the investigation. */
export type MysteryWeight = 1 | 2 | 3;
export const MYSTERY_WEIGHTS: readonly MysteryWeight[] = [1, 2, 3];

export const MYSTERY_WEIGHT_DEFS: readonly {
  weight: MysteryWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: a clue glimpsed, an echo of the question." },
  { weight: 2, name: "Standard",
    description: "A working beat of clueing, suspecting, or investigating." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the mystery stands or falls on — usually the answer itself." },
];

export function clampMysteryWeight(raw: unknown): MysteryWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_MYSTERIES = 300;
export const MAX_MYSTERY_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_MYSTERY_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-posed/investigating
 *  mystery's last beat before it is described as dormant. A
 *  description threshold, not a deadline: a deliberately
 *  unanswered or deferred question is exempt, since silence is
 *  its design. */
export const DEFAULT_MYSTERY_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct mysteries'
 *  first answers count as clustered — questions resolving in
 *  one stretch of document, by design or by pile-up. */
export const DEFAULT_MYSTERY_ANSWER_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared questions)                             */
/* ------------------------------------------------------------------ */

export interface MysteryDefinition {
  id: string;
  /** Writer's name for the mystery ("Who signed the crossing
   *  order", "The silenced bell"). */
  name: string;
  kind: MysteryKind;
  /** Writer's declared filing state; see MYSTERY_STATUSES. */
  status: MysteryStatus;
  scope: MysteryScope;
  /** Which character/storyline/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** The central question, in the writer's words. Empty is
   *  allowed — a named mystery may be declared before its
   *  question is phrased. */
  centralQuestion: string;
  /** The answer as the writer knows it, whether or not the
   *  draft ever gives it. Recorded, never deduced here. */
  answer: string;
  /** When the answer is meant to land, in the writer's words
   *  ("the harbour confrontation", "never, on purpose"). */
  answerTimingLabel: string;
  /** How the writer means the answer to arrive, in their words. */
  intendedAnswer: string;
  /** Whom the answer is meant to reach; see MYSTERY_AUDIENCES.
   *  "nobody" is a complete intention. */
  intendedAudience: MysteryAudience;
  /** What rides on the question: what asking, or answering,
   *  costs. */
  stakes: string;
  /** What changes when the answer is known — for the cast, the
   *  reader, or both, as declared. */
  whatChangesWhenKnown: string;
  /** Free notes: why this question, what must not surface early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first answer to sit, as a 0..1
   *  position across the document's sections; null when
   *  undeclared. The placed answer's distance from this target
   *  is described, never scored. */
  targetAnswerPosition: number | null;
  /** Opaque ids of sub-questions the writer declares under the
   *  central one. Beats tag which are still open section by
   *  section; the ones open at the answer are read off the
   *  answer beats' own tags. */
  subQuestionIds: string[];
  /** Opaque ids of clues the writer declares for this mystery.
   *  Beats tag which clue they touch; declared-but-unplaced
   *  and placed-but-undeclared are both reported. */
  declaredClueIds: string[];
  /** Opaque ids of suspects the writer declares. A suspect id
   *  may also be a character id; the roles are kept apart. */
  declaredSuspectIds: string[];
  /** Opaque ids of possibilities — explanations, theories,
   *  accounts — the writer declares. */
  declaredPossibilityIds: string[];
  /** Opaque ids of red herrings the writer declares: false
   *  trails laid on purpose, as filed. */
  declaredRedHerringIds: string[];
  /** Opaque suspect ids the writer files as the true answer
   *  (the culprit, the person it really was). Empty when the
   *  answer is not a person, or not yet decided. */
  trueAnswerSuspectIds: string[];
  /** Opaque possibility ids the writer files as the true
   *  explanation. */
  trueAnswerPossibilityIds: string[];
  /** Opaque ids of characters who already know the answer when
   *  the document opens, as declared. */
  knowerIds: string[];
  /** Opaque ids of characters who do not know, as declared —
   *  the people the question is open for. */
  unawareIds: string[];
  /** Opaque ids of characters investigating the question. */
  investigatorIds: string[];
  /** Opaque ids of characters concealing the answer. A
   *  concealer who is not a declared knower is reported:
   *  hiding what one does not know one is hiding is a
   *  structure worth seeing. */
  concealerIds: string[];
  /** Opaque ids of present-tense beats (climax beats, scene
   *  beats, board cards) this mystery is declared to feed.
   *  Beats may also link present beats section by section;
   *  the union is reported, with the sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  mystery concerns, beyond suspects and knowers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this question
   *  drives. */
  linkedConflictIds: string[];
  /** Opaque links to revealDepth secrets this answer carries. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks this answer detonates at. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this question
   *  tests. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises these clues pay. */
  linkedForeshadowIds: string[];
  /** Opaque links to backstoryDepth past events this answer
   *  discloses. */
  linkedBackstoryIds: string[];
  /** Opaque links to endingDepth candidates this answer feeds. */
  linkedEndingIds: string[];
  /** Retired mysteries stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned mystery may legitimately declare almost
 *  nothing beyond its name. */
export const MYSTERY_DECLARED_FIELDS = [
  "kind", "status", "scope", "centralQuestion", "answer",
  "answerTimingLabel", "intendedAnswer", "intendedAudience",
  "stakes", "whatChangesWhenKnown", "targetAnswerPosition",
  "notes", "subQuestions", "clues", "suspects", "possibilities",
  "redHerrings", "trueAnswer", "knowers", "unaware",
  "investigators", "concealers", "presentBeatLinks", "links",
] as const;
export type MysteryDeclaredField =
  (typeof MYSTERY_DECLARED_FIELDS)[number];

export const mysteryNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) &&
    raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeMysteryDefinition(
  raw: unknown,
): MysteryDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, MYSTERY_KINDS, "unspecified"),
    status: pickVocab(raw.status, MYSTERY_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, MYSTERY_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    centralQuestion: cleanText(raw.centralQuestion, 1000),
    answer: cleanText(raw.answer, 1000),
    answerTimingLabel: cleanText(raw.answerTimingLabel, 200),
    intendedAnswer: cleanText(raw.intendedAnswer, 1000),
    intendedAudience: pickVocab(
      raw.intendedAudience, MYSTERY_AUDIENCES, "unspecified"),
    stakes: cleanText(raw.stakes, 1000),
    whatChangesWhenKnown: cleanText(raw.whatChangesWhenKnown, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetAnswerPosition: cleanTargetPosition(raw.targetAnswerPosition),
    subQuestionIds: cleanIdList(raw.subQuestionIds, MAX_MYSTERY_LINKS),
    declaredClueIds: cleanIdList(raw.declaredClueIds, MAX_MYSTERY_LINKS),
    declaredSuspectIds: cleanIdList(
      raw.declaredSuspectIds, MAX_MYSTERY_LINKS),
    declaredPossibilityIds: cleanIdList(
      raw.declaredPossibilityIds, MAX_MYSTERY_LINKS),
    declaredRedHerringIds: cleanIdList(
      raw.declaredRedHerringIds, MAX_MYSTERY_LINKS),
    trueAnswerSuspectIds: cleanIdList(
      raw.trueAnswerSuspectIds, MAX_MYSTERY_LINKS),
    trueAnswerPossibilityIds: cleanIdList(
      raw.trueAnswerPossibilityIds, MAX_MYSTERY_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_MYSTERY_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_MYSTERY_LINKS),
    investigatorIds: cleanIdList(raw.investigatorIds, MAX_MYSTERY_LINKS),
    concealerIds: cleanIdList(raw.concealerIds, MAX_MYSTERY_LINKS),
    linkedPresentBeatIds: cleanIdList(
      raw.linkedPresentBeatIds, MAX_MYSTERY_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_MYSTERY_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_MYSTERY_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_MYSTERY_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_MYSTERY_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_MYSTERY_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_MYSTERY_LINKS),
    linkedBackstoryIds: cleanIdList(
      raw.linkedBackstoryIds, MAX_MYSTERY_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_MYSTERY_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_MYSTERIES. */
export function sanitizeMysteryDefinitions(
  raw: unknown,
): MysteryDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, MysteryDefinition>();
  for (const item of raw) {
    const definition = sanitizeMysteryDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_MYSTERIES);
}

export interface MysteryUpsertResult {
  ok: boolean;
  definitions: MysteryDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertMysteryDefinition(
  definitions: readonly MysteryDefinition[],
  raw: unknown,
): MysteryUpsertResult {
  const definition = sanitizeMysteryDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_MYSTERIES),
  };
}

export function removeMysteryDefinition(
  definitions: readonly MysteryDefinition[],
  id: string,
): MysteryDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function mysteryDefinitionById(
  definitions: readonly MysteryDefinition[],
  id: string,
): MysteryDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A mystery is not
 *  exclusive — many questions can be investigated at once — so
 *  no other definition is touched. Unknown id / invalid
 *  status: ok=false, list unchanged. */
export function setMysteryStatus(
  definitions: readonly MysteryDefinition[],
  id: string,
  status: MysteryStatus,
): MysteryUpsertResult {
  if (!(MYSTERY_STATUSES as readonly string[]).includes(status) ||
      !mysteryDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; clues, suspects,
 *  possibilities, red herrings, the true answer, and who knows
 *  are their own fields, since the apparatus and the knowledge
 *  are the core of the record. */
export function mysteryDeclaredFields(
  definition: MysteryDefinition,
): { declared: MysteryDeclaredField[]; missing: MysteryDeclaredField[] } {
  const present: Record<MysteryDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    scope: definition.scope !== "unspecified",
    centralQuestion: definition.centralQuestion.length > 0,
    answer: definition.answer.length > 0,
    answerTimingLabel: definition.answerTimingLabel.length > 0,
    intendedAnswer: definition.intendedAnswer.length > 0,
    intendedAudience: definition.intendedAudience !== "unspecified",
    stakes: definition.stakes.length > 0,
    whatChangesWhenKnown: definition.whatChangesWhenKnown.length > 0,
    targetAnswerPosition: definition.targetAnswerPosition !== null,
    notes: definition.notes.length > 0,
    subQuestions: definition.subQuestionIds.length > 0,
    clues: definition.declaredClueIds.length > 0,
    suspects: definition.declaredSuspectIds.length > 0,
    possibilities: definition.declaredPossibilityIds.length > 0,
    redHerrings: definition.declaredRedHerringIds.length > 0,
    trueAnswer: definition.trueAnswerSuspectIds.length +
      definition.trueAnswerPossibilityIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    investigators: definition.investigatorIds.length > 0,
    concealers: definition.concealerIds.length > 0,
    presentBeatLinks: definition.linkedPresentBeatIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedRevealIds.length +
      definition.linkedClimaxIds.length +
      definition.linkedArcIds.length +
      definition.linkedForeshadowIds.length +
      definition.linkedBackstoryIds.length +
      definition.linkedEndingIds.length > 0,
  };
  const declared: MysteryDeclaredField[] = [];
  const missing: MysteryDeclaredField[] = [];
  for (const field of MYSTERY_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  central question, answer, answer timing, and stakes. Empty
 *  query returns every definition. */
export function searchMysteryDefinitions(
  definitions: readonly MysteryDefinition[],
  query: string,
): MysteryDefinition[] {
  const needle = mysteryNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.centralQuestion, d.answer,
      d.answerTimingLabel, d.stakes]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface MysterySectionRef {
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

export function sanitizeMysterySection(
  raw: unknown,
): MysterySectionRef | null {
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

export interface SanitizedMysterySections {
  sections: MysterySectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeMysterySections(
  raw: unknown,
): SanitizedMysterySections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: MysterySectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeMysterySection(item);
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
export function mysterySectionsFromSections(
  raw: readonly unknown[],
): MysterySectionRef[] {
  return sanitizeMysterySections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged investigation in a section)                    */
/* ------------------------------------------------------------------ */

export interface MysteryBeat {
  mysteryId: string;
  sectionId: string;
  role: MysteryBeatRole;
  /** How visible the material is here, writer-judged. */
  visibility: MysteryVisibility;
  /** Whom this beat's material reaches, writer-judged. */
  audience: MysteryAudience;
  /** Reliability of the material on the page, writer-judged. */
  reliability: MysteryReliability;
  weight: MysteryWeight;
  /** Opaque ids of declared (or undeclared) clues this beat
   *  touches. */
  clueIds: string[];
  /** Opaque ids of suspects this beat touches — introduced,
   *  suspected, or named in the answer, as the role files it. */
  suspectIds: string[];
  /** Opaque ids of possibilities this beat touches. */
  possibilityIds: string[];
  /** Opaque ids of red herrings this beat touches. */
  redHerringIds: string[];
  /** Opaque ids of suspects cleared at this beat, whatever its
   *  role — a clue can clear someone without being filed as a
   *  clearing beat. */
  clearedSuspectIds: string[];
  /** Opaque ids of possibilities eliminated at this beat,
   *  whatever its role. */
  eliminatedPossibilityIds: string[];
  /** Opaque ids of characters present at this beat. Empty when
   *  nobody on the page is tagged — a clue planted for no one
   *  yet is a structure, not a gap. */
  presentIds: string[];
  /** Opaque ids of characters who learn the answer (or this
   *  piece of it) at this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of characters still unaware of the answer
   *  after this beat, as the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of sub-questions still open in this section, as
   *  the writer tags them. On an answer beat these are the
   *  sub-questions open AT the answer; on aftermath beats, the
   *  ones carried past it. */
  openSubQuestionIds: string[];
  /** Opaque ids of present-tense beats this beat touches — the
   *  present scene it interrupts or reprices. */
  presentBeatIds: string[];
  /** Writer's note on what this beat plants or answers. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeMysteryBeat(raw: unknown): MysteryBeat | null {
  if (!isRecord(raw)) return null;
  const mysteryId = cleanId(raw.mysteryId);
  const sectionId = cleanId(raw.sectionId);
  if (!mysteryId || !sectionId) return null;
  return {
    mysteryId,
    sectionId,
    role: pickVocab(raw.role, MYSTERY_BEAT_ROLES, "unspecified"),
    visibility: pickVocab(
      raw.visibility, MYSTERY_VISIBILITIES, "unspecified"),
    audience: pickVocab(raw.audience, MYSTERY_AUDIENCES, "unspecified"),
    reliability: pickVocab(
      raw.reliability, MYSTERY_RELIABILITIES, "unspecified"),
    weight: clampMysteryWeight(raw.weight) ?? 2,
    clueIds: cleanIdList(raw.clueIds, MAX_MYSTERY_LINKS),
    suspectIds: cleanIdList(raw.suspectIds, MAX_MYSTERY_LINKS),
    possibilityIds: cleanIdList(raw.possibilityIds, MAX_MYSTERY_LINKS),
    redHerringIds: cleanIdList(raw.redHerringIds, MAX_MYSTERY_LINKS),
    clearedSuspectIds: cleanIdList(
      raw.clearedSuspectIds, MAX_MYSTERY_LINKS),
    eliminatedPossibilityIds: cleanIdList(
      raw.eliminatedPossibilityIds, MAX_MYSTERY_LINKS),
    presentIds: cleanIdList(raw.presentIds, MAX_MYSTERY_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_MYSTERY_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_MYSTERY_LINKS),
    openSubQuestionIds: cleanIdList(
      raw.openSubQuestionIds, MAX_MYSTERY_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_MYSTERY_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const mysteryBeatKey = (
  mysteryId: string, sectionId: string, role: MysteryBeatRole,
): string => `${mysteryId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeMysteryBeats(raw: unknown): MysteryBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, MysteryBeat>();
  for (const item of raw) {
    const beat = sanitizeMysteryBeat(item);
    if (!beat) continue;
    const key = mysteryBeatKey(beat.mysteryId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface MysteryBeatUpsertResult {
  ok: boolean;
  beats: MysteryBeat[];
}

export function upsertMysteryBeat(
  beats: readonly MysteryBeat[],
  raw: unknown,
): MysteryBeatUpsertResult {
  const beat = sanitizeMysteryBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = mysteryBeatKey(beat.mysteryId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => mysteryBeatKey(b.mysteryId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeMysteryBeat(
  beats: readonly MysteryBeat[],
  mysteryId: string,
  sectionId: string,
  role: MysteryBeatRole,
): MysteryBeat[] {
  const key = mysteryBeatKey(mysteryId, sectionId, role);
  return beats.filter(
    (b) => mysteryBeatKey(b.mysteryId, b.sectionId, b.role) !== key);
}

export function mysteryBeatFor(
  beats: readonly MysteryBeat[],
  mysteryId: string,
  sectionId: string,
  role: MysteryBeatRole,
): MysteryBeat | null {
  return beats.find((b) => b.mysteryId === mysteryId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function mysteryBeatsForMystery(
  beats: readonly MysteryBeat[],
  mysteryId: string,
): MysteryBeat[] {
  return beats.filter((b) => b.mysteryId === mysteryId);
}

export function mysteryBeatsForSection(
  beats: readonly MysteryBeat[],
  sectionId: string,
): MysteryBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedMysteryBeats {
  beats: MysteryBeat[];
  /** Beats dropped because their mystery or section is unknown. */
  dropped: MysteryBeat[];
}

/** Drop beats pointing at unknown mysteries/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneMysteryBeats(
  beats: readonly MysteryBeat[],
  definitions: readonly MysteryDefinition[],
  sections: readonly MysterySectionRef[],
): PrunedMysteryBeats {
  const mysteryIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: MysteryBeat[] = [];
  const dropped: MysteryBeat[] = [];
  for (const beat of beats) {
    if (mysteryIds.has(beat.mysteryId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, answer shape, investigation, visibility, aftermath  */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never merged into it. Precedence, stated plainly: a full
 *  answer outranks everything (with aftermath beats it is
 *  answered-with-aftermath); a partial answer without a full
 *  one is partially-answered even if a false answer also
 *  stands; a false answer with no partial or full answer is
 *  false-answer-standing; any clue, suspect, possibility,
 *  red-herring, or investigation beat without an answer is
 *  investigating, whether or not the question was ever posed
 *  on the page; aftermath with no inquiry and no answer is
 *  consequence-without-answer; the question posed alone is
 *  posed-only. */
export type MysteryDerivedState =
  | "unplaced"
  | "touched"
  | "posed-only"
  | "consequence-without-answer"
  | "investigating"
  | "false-answer-standing"
  | "partially-answered"
  | "answered"
  | "answered-with-aftermath";

export const MYSTERY_DERIVED_STATES:
  readonly MysteryDerivedState[] = [
  "unplaced", "touched", "posed-only",
  "consequence-without-answer", "investigating",
  "false-answer-standing", "partially-answered", "answered",
  "answered-with-aftermath",
];

export const MYSTERY_DERIVED_STATE_DEFS:
  readonly MysteryVocabDef<MysteryDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none pose, investigate, answer, or follow from the question — roles are unrecorded so far." },
  { id: "posed-only", name: "Posed only",
    description: "The question is on the page, with no clue, suspect, investigation, or answer recorded — a question hanging in the air." },
  { id: "consequence-without-answer", name: "Consequence without answer",
    description: "Consequence or echo beats exist with nothing posing, investigating, or answering the question behind them." },
  { id: "investigating", name: "Investigating",
    description: "Clues, suspects, possibilities, red herrings, or investigation are in play, with no answer recorded — the question is being worked." },
  { id: "false-answer-standing", name: "False answer standing",
    description: "A false answer is given or settled on, with no partial or full answer recorded against it — the wrong account holds the floor." },
  { id: "partially-answered", name: "Partially answered",
    description: "A partial answer gives a piece of it, with no full answer recorded — more may still be held." },
  { id: "answered", name: "Answered",
    description: "A full answer is placed, with nothing tagged living with it afterwards." },
  { id: "answered-with-aftermath", name: "Answered with aftermath",
    description: "Fully answered, and the document lives with the answer afterwards in consequence or echo." },
];

export function mysteryDerivedStateById(
  id: string,
): MysteryVocabDef<MysteryDerivedState> | null {
  return MYSTERY_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveMysteryState(roles: {
  hasQuestion: boolean;
  hasInquiry: boolean;
  hasFalseAnswer: boolean;
  hasPartialAnswer: boolean;
  hasFullAnswer: boolean;
  hasAftermath: boolean;
  beatCount: number;
}): MysteryDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasFullAnswer && roles.hasAftermath) {
    return "answered-with-aftermath";
  }
  if (roles.hasFullAnswer) return "answered";
  if (roles.hasPartialAnswer) return "partially-answered";
  if (roles.hasFalseAnswer) return "false-answer-standing";
  if (roles.hasInquiry) return "investigating";
  if (roles.hasAftermath) return "consequence-without-answer";
  if (roles.hasQuestion) return "posed-only";
  return "touched";
}

/** Where the first answer (partial or full; a false answer does
 *  not count) sits in the document. Thresholds, stated plainly,
 *  in precedence order: no beats is unplaced; beats with no
 *  answer is unanswered (a deliberately open question lives
 *  here on purpose); an answer in the final section is
 *  terminal; otherwise the shape names the third of the
 *  document, by section count, that the answer falls in. How
 *  long the question was worked before it is the investigation
 *  class, kept separate so an early slow investigation and a
 *  late sudden answer are not forced into one label. */
export type MysteryAnswerShape =
  | "unplaced" | "unanswered" | "early-answer" | "mid-answer"
  | "late-answer" | "terminal-answer";

export const MYSTERY_ANSWER_SHAPES:
  readonly MysteryAnswerShape[] = [
  "unplaced", "unanswered", "early-answer", "mid-answer",
  "late-answer", "terminal-answer",
];

export const MYSTERY_ANSWER_SHAPE_DEFS:
  readonly MysteryVocabDef<MysteryAnswerShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unanswered", name: "Unanswered",
    description: "Beats are placed but no partial or full answer is recorded — still investigating, falsely answered, or open by design." },
  { id: "early-answer", name: "Early answer",
    description: "The answer falls in the opening third; the rest of the document lives with it, or with what it opens." },
  { id: "mid-answer", name: "Mid answer",
    description: "The answer falls in the middle third, repricing the document at its centre." },
  { id: "late-answer", name: "Late answer",
    description: "The answer falls in the closing third, with document still after it for the aftermath." },
  { id: "terminal-answer", name: "Terminal answer",
    description: "The answer is in the final section; the solution and the document end together." },
];

export function mysteryAnswerShapeById(
  id: string,
): MysteryVocabDef<MysteryAnswerShape> | null {
  return MYSTERY_ANSWER_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type MysterySegmentId = "opening" | "middle" | "closing";
export const MYSTERY_SEGMENTS: readonly MysterySegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const mysterySegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface MysteryAnswerShapeInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first partial-or-full answer; null
   *  when none. */
  answerIndex: number | null;
}

export function classifyMysteryAnswerShape(
  input: MysteryAnswerShapeInput,
): MysteryAnswerShape {
  const { sectionCount, answerIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (answerIndex === null) return "unanswered";
  if (answerIndex >= sectionCount - 1) return "terminal-answer";
  const segment = mysterySegmentOf(answerIndex, sectionCount);
  return segment === 0 ? "early-answer"
    : segment === 1 ? "mid-answer" : "late-answer";
}

/** How long the question was worked before its first answer,
 *  from the span between the first question-or-inquiry beat and
 *  the answer. Thresholds, stated plainly, in precedence
 *  order: no beats is unplaced; no answer is unanswered; an
 *  answer with no question or inquiry beat at or before it is
 *  immediate; a span covering at least half the document's
 *  section range (and more than two sections, so a tiny
 *  document is not all long investigation) is
 *  long-investigation; a span of at most two sections is
 *  compact; anything else is extended. Inquiry laid in only
 *  after the answer does not investigate toward it — that is a
 *  second layer, counted separately on the track. */
export type MysteryInvestigation =
  | "unplaced" | "unanswered" | "immediate" | "compact"
  | "extended" | "long-investigation";

export const MYSTERY_INVESTIGATIONS:
  readonly MysteryInvestigation[] = [
  "unplaced", "unanswered", "immediate", "compact", "extended",
  "long-investigation",
];

export const MYSTERY_INVESTIGATION_DEFS:
  readonly MysteryVocabDef<MysteryInvestigation>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unanswered", name: "Unanswered",
    description: "No answer recorded, so there is no investigation span to measure yet." },
  { id: "immediate", name: "Immediate",
    description: "The answer arrives with no question or inquiry beat at or before it — answered outright, intended or not." },
  { id: "compact", name: "Compact",
    description: "Question and answer sit within two sections of each other; the mystery is raised and resolved together." },
  { id: "extended", name: "Extended",
    description: "The question precedes the answer by more than two sections but less than half the document." },
  { id: "long-investigation", name: "Long investigation",
    description: "The question-to-answer span covers at least half the document; the mystery has been worked most of the way." },
];

export function mysteryInvestigationById(
  id: string,
): MysteryVocabDef<MysteryInvestigation> | null {
  return MYSTERY_INVESTIGATION_DEFS.find((d) => d.id === id) ?? null;
}

export interface MysteryInvestigationInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first question-or-inquiry beat; null
   *  when none. Inquiry after the answer does not count. */
  firstInquiryIndex: number | null;
  /** Section index of the first partial-or-full answer; null
   *  when none. */
  answerIndex: number | null;
}

export function classifyMysteryInvestigation(
  input: MysteryInvestigationInput,
): MysteryInvestigation {
  const { sectionCount, firstInquiryIndex, answerIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (answerIndex === null) return "unanswered";
  if (firstInquiryIndex === null || firstInquiryIndex > answerIndex) {
    return "immediate";
  }
  const span = answerIndex - firstInquiryIndex;
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (span > 2 && spanShare >= 0.5) return "long-investigation";
  if (span <= 2) return "compact";
  return "extended";
}

/** The visibility balance, read off beat visibility counts:
 *  shown is shown, hinted-like is hinted+ambiguous,
 *  withheld-like is withheld+misread (material kept back, or
 *  given in a form filed as read wrongly). Unspecified
 *  visibilities count toward none of the three; a mystery
 *  whose beats all leave visibility unrecorded is unrecorded,
 *  which is a filing state, not a balance. */
export type MysteryVisibilityClass =
  | "unplaced" | "unrecorded" | "withheld-only" | "hinted-only"
  | "shown-only" | "hinted-and-withheld" | "shown-and-hinted"
  | "shown-and-withheld" | "layered";

export const MYSTERY_VISIBILITY_CLASSES:
  readonly MysteryVisibilityClass[] = [
  "unplaced", "unrecorded", "withheld-only", "hinted-only",
  "shown-only", "hinted-and-withheld", "shown-and-hinted",
  "shown-and-withheld", "layered",
];

export const MYSTERY_VISIBILITY_CLASS_DEFS:
  readonly MysteryVocabDef<MysteryVisibilityClass>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrecorded", name: "Unrecorded",
    description: "Beats exist but none records a visibility; the balance is unfiled, not absent." },
  { id: "withheld-only", name: "Withheld only",
    description: "Every recorded visibility withholds or misreads; the mystery is present as what is not given straight." },
  { id: "hinted-only", name: "Hinted only",
    description: "Every recorded visibility hints or stays ambiguous; the outline is given, the material is not." },
  { id: "shown-only", name: "Shown only",
    description: "Every recorded visibility shows; nothing is filed as held back or misread." },
  { id: "hinted-and-withheld", name: "Hinted and withheld",
    description: "Hints and withholding, with nothing shown outright." },
  { id: "shown-and-hinted", name: "Shown and hinted",
    description: "Shown in places, hinted or ambiguous in others, nothing filed as withheld or misread." },
  { id: "shown-and-withheld", name: "Shown and withheld",
    description: "Shown in places and withheld or misread in others — one layer given, another kept or bent." },
  { id: "layered", name: "Layered",
    description: "Shown, hinted, and withheld-or-misread visibilities all present; the mystery surfaces at several depths." },
];

export function mysteryVisibilityClassById(
  id: string,
): MysteryVocabDef<MysteryVisibilityClass> | null {
  return MYSTERY_VISIBILITY_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface MysteryVisibilityClassInput {
  beatCount: number;
  /** Beats filed shown. */
  shownCount: number;
  /** Beats filed hinted or ambiguous. */
  hintedCount: number;
  /** Beats filed withheld or misread. */
  withheldCount: number;
}

export function classifyMysteryVisibility(
  input: MysteryVisibilityClassInput,
): MysteryVisibilityClass {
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

/** How the document lives with the answer after it first
 *  lands, from the answer-to-aftermath span. Thresholds,
 *  stated plainly, in precedence order: no beats is unplaced;
 *  no answer is unanswered; an answer with no aftermath beat
 *  at or after it is unabsorbed (the answer lands and the
 *  document moves on, or ends); a first aftermath in the
 *  answer's own section or the next is immediate; an aftermath
 *  tail — last aftermath minus answer — covering at least
 *  half the document's section range (and more than two
 *  sections) is long-tail; anything else is gradual.
 *  Aftermath placed only before the answer does not absorb it
 *  — the question was already costing something before it was
 *  answered, counted separately. */
export type MysteryAftermath =
  | "unplaced" | "unanswered" | "unabsorbed" | "immediate"
  | "gradual" | "long-tail";

export const MYSTERY_AFTERMATHS: readonly MysteryAftermath[] = [
  "unplaced", "unanswered", "unabsorbed", "immediate", "gradual",
  "long-tail",
];

export const MYSTERY_AFTERMATH_DEFS:
  readonly MysteryVocabDef<MysteryAftermath>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unanswered", name: "Unanswered",
    description: "No answer recorded, so there is no aftermath to measure yet." },
  { id: "unabsorbed", name: "Unabsorbed",
    description: "The answer lands with no consequence or echo at or after it; the solution is left where it fell." },
  { id: "immediate", name: "Immediate",
    description: "The document answers the answer in its own section or the next." },
  { id: "gradual", name: "Gradual",
    description: "Aftermath follows the answer at a distance, inside half the document." },
  { id: "long-tail", name: "Long tail",
    description: "The aftermath tail covers at least half the document; the answer keeps costing or echoing most of the way home." },
];

export function mysteryAftermathById(
  id: string,
): MysteryVocabDef<MysteryAftermath> | null {
  return MYSTERY_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export interface MysteryAftermathInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first partial-or-full answer; null
   *  when none. */
  answerIndex: number | null;
  /** First aftermath at/after the answer; null when none. */
  firstAftermathIndex: number | null;
  /** Last aftermath at/after the answer; null when none. */
  lastAftermathIndex: number | null;
}

export function classifyMysteryAftermath(
  input: MysteryAftermathInput,
): MysteryAftermath {
  const { sectionCount, answerIndex, firstAftermathIndex,
    lastAftermathIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (answerIndex === null) return "unanswered";
  if (firstAftermathIndex === null || lastAftermathIndex === null) {
    return "unabsorbed";
  }
  if (firstAftermathIndex - answerIndex <= 1) return "immediate";
  const tail = lastAftermathIndex - answerIndex;
  const tailShare = sectionCount <= 1 ? 0 : tail / (sectionCount - 1);
  if (tail > 2 && tailShare >= 0.5) return "long-tail";
  return "gradual";
}

export interface MysteryMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): MysteryMixEntry<T>[] => {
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
 *  (question before clue before … before echo). */
const ROLE_RANK = new Map<MysteryBeatRole, number>(
  MYSTERY_BEAT_ROLES.map((role, i) => [role, i]));

export interface MysteryPlacedBeat extends MysteryBeat {
  sectionIndex: number;
  segment: MysterySegmentId;
}

export interface MysteryReturn {
  /** Index of the marked section the mystery returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface MysteryRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface MysterySegmentProfile {
  segment: MysterySegmentId;
  beatCount: number;
  questionCount: number;
  clueCount: number;
  suspectCount: number;
  possibilityCount: number;
  redHerringCount: number;
  investigationCount: number;
  answerCount: number;
  aftermathCount: number;
}

export type MysteryWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One declared-or-placed apparatus item's path through the
 *  beats: a clue, suspect, possibility, or red herring. The
 *  resolution fields mean cleared for a suspect, eliminated
 *  for a possibility, exposed for a red herring, and are
 *  always empty for a clue, which is placed and read but not
 *  resolved. An item the writer declared but no beat tags has
 *  beatCount 0 and null indices — declared, not yet placed. */
export interface MysteryEntityTrack {
  entityId: string;
  /** True when the writer declared this item on the definition. */
  declared: boolean;
  /** First / last section where a beat tags this item. */
  firstTaggedIndex: number | null;
  lastTaggedIndex: number | null;
  /** Beats tagging this item, in any of its tag lists. */
  beatCount: number;
  /** Tagged in a section before / at / after the first answer. */
  taggedBeforeAnswer: boolean;
  taggedAtAnswer: boolean;
  taggedAfterAnswer: boolean;
  /** First section where this item is cleared / eliminated /
   *  exposed, as tagged; null when never. */
  resolutionIndex: number | null;
  /** Beats clearing / eliminating / exposing this item. */
  resolutionCount: number;
}

/** One sub-question's path around the answer, from beat
 *  open-sub-question tags. A sub-question open at the answer
 *  and still open in the aftermath is carried past the answer
 *  unresolved, as tagged. */
export interface MysterySubQuestionTrack {
  subQuestionId: string;
  /** First section index where this sub-question is tagged open. */
  firstOpenIndex: number;
  lastOpenIndex: number;
  /** Beats tagging this sub-question open. */
  beatCount: number;
  /** True when tagged open on an answer beat. */
  openAtAnswer: boolean;
  /** True when tagged open in a section after the first answer. */
  openAfterAnswer: boolean;
  /** True when the writer also declared it on the definition. */
  declared: boolean;
}

/** One person's knowledge of the answer, from the definition's
 *  declared knowers / unaware / investigators / concealers and
 *  the beats' present / learner / still-unaware tags. Nobody
 *  here knows anything the writer did not declare or tag.
 *  Suspect ids are tracked separately as apparatus; a person
 *  can be both, and the records are kept apart. */
export interface MysteryKnowledgeTrack {
  personId: string;
  /** Declared to know the answer before the document opens. */
  declaredKnower: boolean;
  /** Declared not to know when the document opens. */
  declaredUnaware: boolean;
  /** Declared to be investigating the question. */
  isInvestigator: boolean;
  /** Declared to be concealing the answer. */
  isConcealer: boolean;
  /** First section where a beat tags this person learning;
   *  null when never tagged learning. */
  firstLearnIndex: number | null;
  /** Beats tagging this person learning. */
  learnCount: number;
  /** Beats tagging this person present. */
  presentCount: number;
  /** First section where a beat tags this person present. */
  firstPresentIndex: number | null;
  /** True when tagged present on an answer beat. */
  presentAtAnswer: boolean;
  /** Beats tagging this person still unaware. */
  stillUnawareCount: number;
  /** Last section tagging this person still unaware. */
  lastStillUnawareIndex: number | null;
}

/** A change in the recorded visibility, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface MysteryVisibilityTransition {
  sectionIndex: number;
  sectionId: string;
  from: MysteryVisibility;
  to: MysteryVisibility;
}

export interface MysteryTrack {
  mysteryId: string;
  name: string;
  kind: MysteryKind;
  declaredStatus: MysteryStatus;
  scope: MysteryScope;
  scopeLabel: string;
  intendedAudience: MysteryAudience;
  archived: boolean;
  declaredFields: MysteryDeclaredField[];
  missingFields: MysteryDeclaredField[];
  state: MysteryDerivedState;
  answerShape: MysteryAnswerShape;
  investigation: MysteryInvestigation;
  visibilityClass: MysteryVisibilityClass;
  aftermath: MysteryAftermath;
  /** True when declared status and derived state tell different
   *  stories (answered but no full answer in the beats;
   *  deliberately unanswered, deferred, or planned but already
   *  fully answered). Described for the writer to settle;
   *  neither record is corrected here. */
  statusMismatch: boolean;
  beats: MysteryPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: MysteryMixEntry<MysteryBeatRole>[];
  visibilityMix: MysteryMixEntry<MysteryVisibility>[];
  audienceMix: MysteryMixEntry<MysteryAudience>[];
  reliabilityMix: MysteryMixEntry<MysteryReliability>[];
  questionCount: number;
  clueCount: number;
  suspectCount: number;
  possibilityCount: number;
  redHerringCount: number;
  investigationCount: number;
  inquiryCount: number;
  falseAnswerCount: number;
  answerCount: number;
  partialAnswerCount: number;
  fullAnswerCount: number;
  aftermathCount: number;
  cluePlantedCount: number;
  clueNoticedCount: number;
  clueInterpretedCount: number;
  suspectIntroducedCount: number;
  suspicionRaisedCount: number;
  suspectClearedCount: number;
  possibilityRaisedCount: number;
  possibilityEliminatedCount: number;
  redHerringPlantedCount: number;
  redHerringPursuedCount: number;
  redHerringExposedCount: number;
  consequenceCount: number;
  /** Beats filed shown / hinted-or-ambiguous /
   *  withheld-or-misread — the visibility-class inputs. */
  shownVisibilityCount: number;
  hintedVisibilityCount: number;
  withheldVisibilityCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: MysteryBeatRole | null;
  firstQuestionIndex: number | null;
  firstClueIndex: number | null;
  firstSuspectIndex: number | null;
  firstPossibilityIndex: number | null;
  firstRedHerringIndex: number | null;
  firstInvestigationIndex: number | null;
  /** First question-or-inquiry beat — the investigation span's
   *  start. */
  firstInquiryIndex: number | null;
  firstFalseAnswerIndex: number | null;
  firstAnswerIndex: number | null;
  firstAnswerPosition: number | null;
  lastAnswerIndex: number | null;
  firstFullAnswerIndex: number | null;
  firstAftermathIndex: number | null;
  /** Visibility, audience, reliability, and weight of the first
   *  answer beat, as tagged there. */
  answerVisibility: MysteryVisibility | null;
  answerAudience: MysteryAudience | null;
  answerReliability: MysteryReliability | null;
  answerWeight: MysteryWeight | null;
  /** Declared target answer position beside the placed one; the
   *  delta is placed − target (positive = answer sits later
   *  than declared). Null unless both exist. Described, never
   *  scored. */
  targetAnswerPosition: number | null;
  placementDelta: number | null;
  /** First answer index − first question-or-inquiry index; null
   *  unless such a beat sits at or before the answer. */
  questionToAnswerSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  questionToAnswerShare: number | null;
  /** Words from the start of the first question-or-inquiry
   *  section to the start of the first-answer section. Null
   *  unless every section has a word count and the span is
   *  measurable. */
  questionToAnswerWords: number | null;
  /** First clue index to first answer, when the clue sits at or
   *  before the answer; and the last clue beat before the
   *  answer to the answer — how fresh the evidence is when it
   *  lands, as tagged. */
  firstClueToAnswerSections: number | null;
  lastClueBeforeAnswerIndex: number | null;
  lastClueToAnswerSections: number | null;
  /** First aftermath at/after the answer − answer index; null
   *  when the answer is unabsorbed or absent. */
  answerToAftermathSections: number | null;
  /** Last beat index − first answer index: how far the document
   *  runs past the answer in this mystery's own beats. Null
   *  when nothing has been answered. */
  aftermathTailSections: number | null;
  inquiryBeforeAnswerCount: number;
  /** Question-or-inquiry beats after the first answer — a
   *  second layer still being worked, or inquiry for a deeper
   *  answer. */
  inquiryAfterAnswerCount: number;
  clueBeforeAnswerCount: number;
  clueAfterAnswerCount: number;
  falseAnswersBeforeAnswer: number;
  falseAnswersAfterAnswer: number;
  beatsBeforeAnswer: number;
  beatsAfterAnswer: number;
  /* Declared-versus-placed apparatus. Placed ids are the union
   * of the relevant beat tag lists (for suspects, suspectIds
   * plus clearedSuspectIds; for possibilities, possibilityIds
   * plus eliminatedPossibilityIds). All id lists sorted. */
  declaredClueIds: string[];
  placedClueIds: string[];
  unplacedDeclaredClueIds: string[];
  undeclaredPlacedClueIds: string[];
  /** Declared clues placed / declared clues; 0 when none
   *  declared. A placement share, not a grade. */
  cluePlacementShare: number;
  clues: MysteryEntityTrack[];
  declaredSuspectIds: string[];
  placedSuspectIds: string[];
  unplacedDeclaredSuspectIds: string[];
  undeclaredPlacedSuspectIds: string[];
  suspectPlacementShare: number;
  suspects: MysteryEntityTrack[];
  /** Suspects tagged introduced / suspected, as tagged. */
  introducedSuspectIds: string[];
  suspectedIds: string[];
  /** Suspects cleared anywhere, and declared-or-placed
   *  suspects never cleared — still standing in the frame. */
  clearedSuspectIds: string[];
  unclearedSuspectIds: string[];
  declaredPossibilityIds: string[];
  placedPossibilityIds: string[];
  unplacedDeclaredPossibilityIds: string[];
  undeclaredPlacedPossibilityIds: string[];
  possibilityPlacementShare: number;
  possibilities: MysteryEntityTrack[];
  raisedPossibilityIds: string[];
  eliminatedPossibilityIds: string[];
  /** Declared-or-placed possibilities never eliminated. */
  remainingPossibilityIds: string[];
  declaredRedHerringIds: string[];
  placedRedHerringIds: string[];
  unplacedDeclaredRedHerringIds: string[];
  undeclaredPlacedRedHerringIds: string[];
  redHerringPlacementShare: number;
  redHerrings: MysteryEntityTrack[];
  plantedRedHerringIds: string[];
  pursuedRedHerringIds: string[];
  exposedRedHerringIds: string[];
  /** Declared-or-placed red herrings never exposed. */
  unexposedRedHerringIds: string[];
  /** The writer's filed true answer, beside where the beats
   *  put it: tagged on a full-answer beat, cleared/eliminated
   *  anywhere, or never placed at all. */
  trueAnswerSuspectIds: string[];
  trueAnswerPossibilityIds: string[];
  trueSuspectsAtFullAnswerIds: string[];
  truePossibilitiesAtFullAnswerIds: string[];
  trueSuspectsClearedIds: string[];
  truePossibilitiesEliminatedIds: string[];
  /** First beat whose audience includes the reader and whose
   *  visibility is shown — where the reader is given the
   *  material. Null when the reader is never given it
   *  outright. Misread material never counts as shown. */
  firstReaderShownIndex: number | null;
  /** First beat hinting or leaving ambiguous material to the
   *  reader. */
  firstReaderHintIndex: number | null;
  /** First beat whose audience includes the cast and whose
   *  visibility is shown. */
  firstCastShownIndex: number | null;
  /** First beat hinting or leaving ambiguous material to the
   *  cast. */
  firstCastHintIndex: number | null;
  /** Cast-shown index − reader-shown index: positive means the
   *  reader was given the material before the cast, negative
   *  the reverse. Null unless both exist. */
  readerCastKnowledgeGap: number | null;
  readerShownBeatCount: number;
  castShownBeatCount: number;
  /** Beats giving their material to nobody — pure withholding
   *  beats. */
  nobodyAudienceCount: number;
  /** Knowledge tracks for everyone declared or tagged. Sorted by
   *  first learn/present index, then id. */
  knowledge: MysteryKnowledgeTrack[];
  /** Distinct people declared or tagged in any knowledge role. */
  personCount: number;
  /** Declared knowers / unaware / investigators / concealers,
   *  as declared. Sorted. */
  declaredKnowerIds: string[];
  declaredUnawareIds: string[];
  investigatorIds: string[];
  concealerIds: string[];
  /** Concealers not declared among the knowers. Sorted. */
  concealersNotKnowersIds: string[];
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
  /** Investigators never tagged present or learning — declared
   *  on the case, absent from its beats. Sorted. */
  absentInvestigatorIds: string[];
  /** People tagged still unaware in a section after the first
   *  answer — the answer passed them by, as tagged. Sorted. */
  stillUnawareAfterAnswerIds: string[];
  /** Present-beat links declared on the definition. Sorted. */
  declaredPresentBeatIds: string[];
  /** Present-beat links tagged on beats. Sorted. */
  beatPresentBeatIds: string[];
  /** Union of declared and beat-tagged present-beat links. */
  presentBeatIds: string[];
  presentBeatLinkCount: number;
  /** Beats carrying at least one present-beat link, and beats
   *  whose role ties the mystery to the present
   *  (answer-consequence) whether or not a link id is
   *  recorded. */
  presentLinkedBeatCount: number;
  presentLinkRoleCount: number;
  /** Present-linked beats before / in / after the first
   *  answer's section. */
  presentLinksBeforeAnswer: number;
  presentLinksAtAnswer: number;
  presentLinksAfterAnswer: number;
  /** Sub-questions tagged open on an answer beat — open at the
   *  answer, as tagged there. Sorted. */
  openAtAnswerSubQuestionIds: string[];
  /** Of those, the ones still tagged open after the answer. */
  subQuestionsCarriedPastAnswerIds: string[];
  /** Declared sub-questions no answer beat tags open. */
  declaredSubQuestionsAbsentAtAnswerIds: string[];
  /** Sub-questions tagged open at the answer the definition
   *  did not declare. */
  undeclaredSubQuestionsAtAnswerIds: string[];
  subQuestions: MysterySubQuestionTrack[];
  subQuestionCount: number;
  /** Last recorded non-unspecified visibility. */
  finalVisibility: MysteryVisibility;
  visibilityTransitions: MysteryVisibilityTransition[];
  segments: MysterySegmentProfile[];
  returns: MysteryReturn[];
  runs: MysteryRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  /** Document sections after the first answer. */
  sectionsAfterAnswer: number | null;
  meanWeight: number | null;
  maxWeight: MysteryWeight | null;
  /** Section of the canonically first heaviest beat; beside
   *  firstAnswerIndex it shows whether the heaviest tagged
   *  beat is the answer. Null when unplaced. */
  heaviestBeatIndex: number | null;
  heaviestBeatIsAnswer: boolean | null;
  /** Mean weight of beats before / after the answer section.
   *  Null when a side is empty or nothing has been answered. */
  meanWeightBeforeAnswer: number | null;
  meanWeightAfterAnswer: number | null;
  weightDirection: MysteryWeightDirection;
  notes: MysteryDepthNote[];
}

export interface AnalyzeMysteriesOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  answerClusterSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isAnswered = (state: MysteryDerivedState): boolean =>
  state === "answered" || state === "answered-with-aftermath";

const statusMismatchOf = (
  declared: MysteryStatus, state: MysteryDerivedState,
): boolean => {
  switch (declared) {
    case "answered": return !isAnswered(state);
    case "planned": return isAnswered(state);
    case "deliberately-unanswered": return isAnswered(state);
    case "deferred": return isAnswered(state);
    default: return false;
  }
};

function trackNotes(
  definition: MysteryDefinition,
  track: Omit<MysteryTrack, "notes">,
  dormantAfter: number,
): MysteryDepthNote[] {
  const notes: MysteryDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: definition.id });
  const live = !definition.archived && definition.status !== "discarded";
  if (track.state === "unplaced" && live &&
      definition.status !== "planned") {
    push("unplaced-mystery",
      `"${definition.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${definition.name}" is declared "${definition.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (track.investigation === "immediate" && live) {
    push("answer-without-inquiry",
      `"${definition.name}" is answered with no question or inquiry beat at or before it; an outright answer lives here on purpose, anything else is worth a glance.`);
  }
  if (track.state === "posed-only" && live &&
      definition.status !== "deliberately-unanswered" &&
      definition.status !== "deferred") {
    push("posed-never-investigated",
      `"${definition.name}" is posed but never investigated or answered; a question hanging in the air, or an investigation still to place.`);
  }
  if (track.state === "investigating" && live &&
      definition.status !== "deliberately-unanswered" &&
      definition.status !== "deferred") {
    push("investigating-unanswered",
      `"${definition.name}" is being investigated with no answer recorded; the question is open, by design or by draft state.`);
  }
  if (track.state === "false-answer-standing") {
    push("false-answer-standing",
      `"${definition.name}" rests on a false answer with no partial or full answer recorded against it; the wrong account holds the floor.`);
  }
  if (track.state === "consequence-without-answer") {
    push("consequence-without-answer",
      `"${definition.name}" has consequence or echo beats with nothing posing, investigating, or answering the question behind them; the cost is on the page, its question is not.`);
  }
  if (track.aftermath === "unabsorbed" && live &&
      definition.status !== "deferred") {
    push("answer-unabsorbed",
      `"${definition.name}" is answered with no aftermath beat at or after it; the solution lands and the document moves on.`);
  }
  if (track.fullAnswerCount > 1) {
    push("multiple-full-answers",
      `"${definition.name}" has ${track.fullAnswerCount} full-answer beats; an answer in movements, to different audiences, or two questions filed as one.`);
  }
  if (track.inquiryAfterAnswerCount > 0) {
    push("inquiry-after-answer",
      `"${definition.name}" poses or investigates ${track.inquiryAfterAnswerCount} beat(s) after its answer; a second layer still being worked, or inquiry for a deeper answer.`);
  }
  if (track.clueAfterAnswerCount > 0) {
    push("clue-after-answer",
      `"${definition.name}" places or processes clues after its answer; evidence arriving after the solution, for someone.`);
  }
  if (track.falseAnswersAfterAnswer > 0) {
    push("false-answer-after-answer",
      `"${definition.name}" gives a false answer after its answer; the wrong account outlives the solution, for someone.`);
  }
  if (track.unplacedDeclaredClueIds.length > 0 && live) {
    push("declared-clues-unplaced",
      `"${definition.name}" declares clue(s) ${track.unplacedDeclaredClueIds.join(", ")} that no beat tags; declared evidence not yet on the page.`);
  }
  if (track.undeclaredPlacedClueIds.length > 0) {
    push("undeclared-clues-placed",
      `"${definition.name}" tags clue(s) ${track.undeclaredPlacedClueIds.join(", ")} the definition does not declare; the draft's evidence has outgrown the record, or the record is stale.`);
  }
  if (track.unplacedDeclaredSuspectIds.length > 0 && live) {
    push("declared-suspects-unplaced",
      `"${definition.name}" declares suspect(s) ${track.unplacedDeclaredSuspectIds.join(", ")} that no beat tags; declared in the frame, not yet in the draft.`);
  }
  if (track.unclearedSuspectIds.length > 0 &&
      track.fullAnswerCount > 0) {
    push("suspects-uncleared-at-answer",
      `"${definition.name}" is fully answered while suspect(s) ${track.unclearedSuspectIds.join(", ")} were never cleared; they are still standing in the frame, as tagged.`);
  }
  if (track.remainingPossibilityIds.length > 0 &&
      track.fullAnswerCount > 0) {
    push("possibilities-remaining-at-answer",
      `"${definition.name}" is fully answered while possibility(ies) ${track.remainingPossibilityIds.join(", ")} were never eliminated; the other explanations are still on the table, as tagged.`);
  }
  if (track.unexposedRedHerringIds.length > 0 &&
      track.placedRedHerringIds.length > 0) {
    push("red-herrings-unexposed",
      `"${definition.name}" leaves red herring(s) ${track.unexposedRedHerringIds.join(", ")} unexposed; the false trail is never shown to be one, as tagged.`);
  }
  if (track.trueSuspectsClearedIds.length > 0) {
    push("true-suspect-cleared",
      `"${definition.name}" clears ${track.trueSuspectsClearedIds.join(", ")}, filed as the true answer; a clearing that is itself part of the design, or the records disagree.`);
  }
  if (track.truePossibilitiesEliminatedIds.length > 0) {
    push("true-possibility-eliminated",
      `"${definition.name}" eliminates ${track.truePossibilitiesEliminatedIds.join(", ")}, filed as the true explanation; an elimination that is itself part of the design, or the records disagree.`);
  }
  if (track.readerCastKnowledgeGap !== null &&
      track.readerCastKnowledgeGap !== 0) {
    push("reader-cast-knowledge-gap",
      track.readerCastKnowledgeGap > 0
        ? `"${definition.name}" is shown to the reader ${track.readerCastKnowledgeGap} section(s) before the cast is shown it.`
        : `"${definition.name}" is shown to the cast ${-track.readerCastKnowledgeGap} section(s) before the reader is shown it.`);
  }
  if (track.firstReaderShownIndex !== null &&
      track.firstCastShownIndex === null && track.beatCount > 0) {
    push("reader-knows-cast-does-not",
      `"${definition.name}" is shown to the reader with no beat showing it to the cast; the cast is living beside a question only the reader holds material on.`);
  }
  if (track.firstCastShownIndex !== null &&
      track.firstReaderShownIndex === null && track.beatCount > 0) {
    push("cast-knows-reader-does-not",
      `"${definition.name}" is shown to the cast with no beat showing it to the reader; the telling happens off the reader's page.`);
  }
  if (track.subQuestionsCarriedPastAnswerIds.length > 0) {
    push("sub-questions-carried-past-answer",
      `"${definition.name}" carries ${track.subQuestionsCarriedPastAnswerIds.length} sub-question(s) open through its answer and past it: ${track.subQuestionsCarriedPastAnswerIds.join(", ")}.`);
  }
  if (track.declaredSubQuestionsAbsentAtAnswerIds.length > 0 &&
      track.answerCount > 0) {
    push("declared-sub-questions-absent-at-answer",
      `"${definition.name}" declares sub-question(s) ${track.declaredSubQuestionsAbsentAtAnswerIds.join(", ")}, but no answer beat tags them open.`);
  }
  if (track.concealersNotKnowersIds.length > 0) {
    push("concealer-not-knower",
      `"${definition.name}" is concealed by ${track.concealersNotKnowersIds.join(", ")}, not declared among its knowers; they may be guarding a door they have never opened.`);
  }
  if (track.knowerUnawareOverlapIds.length > 0) {
    push("knower-also-unaware",
      `"${definition.name}" declares ${track.knowerUnawareOverlapIds.join(", ")} as both knower and unaware; the two records disagree.`);
  }
  if (track.absentInvestigatorIds.length > 0 && track.beatCount > 0) {
    push("investigator-absent",
      `"${definition.name}" declares investigator(s) ${track.absentInvestigatorIds.join(", ")} whom no beat tags present or learning; on the case, absent from its beats.`);
  }
  if (track.stillUnawareAfterAnswerIds.length > 0) {
    push("still-unaware-after-answer",
      `"${definition.name}" is answered while ${track.stillUnawareAfterAnswerIds.join(", ")} is still tagged unaware after it; the answer passed them by.`);
  }
  if (track.beatCount > 0 && track.presentBeatLinkCount === 0 &&
      track.presentLinkRoleCount === 0 && live) {
    push("no-present-beat-link",
      `"${definition.name}" is worked with no present-beat link and no answer-consequence beat; the question is on the page, its present-tense touch is unrecorded.`);
  }
  if (track.placementDelta !== null &&
      Math.abs(track.placementDelta) >= 0.25 && live) {
    push("answer-drifted-from-target",
      `"${definition.name}" is answered at ${track.firstAnswerPosition} of the document against a declared target of ${track.targetAnswerPosition}; the answer has drifted as the draft grew, or the target is stale.`);
  }
  if ((definition.status === "posed" ||
        definition.status === "investigating") &&
      track.fullAnswerCount === 0 &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= dormantAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("dormant-mystery",
      `"${definition.name}" is ${definition.status} but untouched for the last ${track.sectionsAfterLastBeat} section(s); gathering, or gone quiet.`);
  }
  if (definition.status === "discarded" && isAnswered(track.state)) {
    push("discarded-but-answered",
      `"${definition.name}" is discarded but fully answered in the beats; kept readable, as discarded questions are.`);
  }
  return notes;
}

function buildTrack(
  definition: MysteryDefinition,
  placed: MysteryPlacedBeat[],
  sections: readonly MysterySectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): MysteryTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly MysteryBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const questions = inGroup(MYSTERY_QUESTION_ROLES);
  const clues = inGroup(MYSTERY_CLUE_ROLES);
  const suspects = inGroup(MYSTERY_SUSPECT_ROLES);
  const possibilities = inGroup(MYSTERY_POSSIBILITY_ROLES);
  const redHerrings = inGroup(MYSTERY_RED_HERRING_ROLES);
  const investigations = inGroup(MYSTERY_INVESTIGATION_ROLES);
  const inquiry = inGroup(MYSTERY_INQUIRY_ROLES);
  const falseAnswers = inGroup(MYSTERY_FALSE_ANSWER_ROLES);
  const answers = inGroup(MYSTERY_ANSWER_ROLES);
  const partialAnswers = inGroup(MYSTERY_PARTIAL_ANSWER_ROLES);
  const fullAnswers = inGroup(MYSTERY_FULL_ANSWER_ROLES);
  const aftermaths = inGroup(MYSTERY_AFTERMATH_ROLES);
  const firstAnswer = answers[0] ?? null;
  const lastAnswer = answers[answers.length - 1] ?? null;
  const answerIndex = firstAnswer?.sectionIndex ?? null;
  const questionOrInquiry = [...questions, ...inquiry].sort((a, b) =>
    a.sectionIndex - b.sectionIndex);
  const firstInquiryLike = questionOrInquiry[0] ?? null;
  const aftermathsAtOrAfterAnswer = answerIndex === null ? []
    : aftermaths.filter((b) => b.sectionIndex >= answerIndex);
  const shownVisibility = beats.filter((b) => b.visibility === "shown");
  const hintedVisibility = beats.filter(
    (b) => b.visibility === "hinted" || b.visibility === "ambiguous");
  const withheldVisibility = beats.filter(
    (b) => b.visibility === "withheld" || b.visibility === "misread");
  const state = deriveMysteryState({
    hasQuestion: questions.length > 0,
    hasInquiry: inquiry.length > 0,
    hasFalseAnswer: falseAnswers.length > 0,
    hasPartialAnswer: partialAnswers.length > 0,
    hasFullAnswer: fullAnswers.length > 0,
    hasAftermath: aftermaths.length > 0,
    beatCount: beats.length,
  });
  const answerShape = classifyMysteryAnswerShape({
    sectionCount, beatCount: beats.length, answerIndex,
  });
  const investigation = classifyMysteryInvestigation({
    sectionCount,
    beatCount: beats.length,
    firstInquiryIndex: firstInquiryLike?.sectionIndex ?? null,
    answerIndex,
  });
  const visibilityClass = classifyMysteryVisibility({
    beatCount: beats.length,
    shownCount: shownVisibility.length,
    hintedCount: hintedVisibility.length,
    withheldCount: withheldVisibility.length,
  });
  const aftermath = classifyMysteryAftermath({
    sectionCount,
    beatCount: beats.length,
    answerIndex,
    firstAftermathIndex:
      aftermathsAtOrAfterAnswer[0]?.sectionIndex ?? null,
    lastAftermathIndex:
      aftermathsAtOrAfterAnswer[aftermathsAtOrAfterAnswer.length - 1]
        ?.sectionIndex ?? null,
  });
  const questionToAnswerSections = firstInquiryLike &&
      answerIndex !== null &&
      firstInquiryLike.sectionIndex <= answerIndex
    ? answerIndex - firstInquiryLike.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const questionToAnswerWords =
    questionToAnswerSections !== null && allCounted && firstInquiryLike &&
      answerIndex !== null
      ? sections
          .slice(firstInquiryLike.sectionIndex, answerIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const cluesBeforeAnswer = answerIndex === null ? []
    : clues.filter((b) => b.sectionIndex < answerIndex);
  const lastClueBeforeAnswer =
    cluesBeforeAnswer[cluesBeforeAnswer.length - 1] ?? null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: MysteryReturn[] = [];
  const runs: MysteryRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as MysteryRun;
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
  const segments: MysterySegmentProfile[] = MYSTERY_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      const countIn = (group: readonly MysteryBeatRole[]) =>
        inSegment.filter((b) => group.includes(b.role)).length;
      return {
        segment,
        beatCount: inSegment.length,
        questionCount: countIn(MYSTERY_QUESTION_ROLES),
        clueCount: countIn(MYSTERY_CLUE_ROLES),
        suspectCount: countIn(MYSTERY_SUSPECT_ROLES),
        possibilityCount: countIn(MYSTERY_POSSIBILITY_ROLES),
        redHerringCount: countIn(MYSTERY_RED_HERRING_ROLES),
        investigationCount: countIn(MYSTERY_INVESTIGATION_ROLES),
        answerCount: countIn(MYSTERY_ANSWER_ROLES),
        aftermathCount: countIn(MYSTERY_AFTERMATH_ROLES),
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
  const weightDirection: MysteryWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const aroundAnswer = (list: MysteryPlacedBeat[]) => ({
    before: answerIndex === null ? 0
      : list.filter((b) => b.sectionIndex < answerIndex).length,
    at: answerIndex === null ? 0
      : list.filter((b) => b.sectionIndex === answerIndex).length,
    after: answerIndex === null ? 0
      : list.filter((b) => b.sectionIndex > answerIndex).length,
  });
  const falseAnswerAround = aroundAnswer(falseAnswers);
  const reachesReader = (b: MysteryPlacedBeat): boolean =>
    b.audience === "reader" || b.audience === "reader-and-cast";
  const reachesCast = (b: MysteryPlacedBeat): boolean =>
    b.audience === "cast" || b.audience === "reader-and-cast";
  const isShown = (b: MysteryPlacedBeat): boolean =>
    b.visibility === "shown";
  const isHintedLike = (b: MysteryPlacedBeat): boolean =>
    b.visibility === "hinted" || b.visibility === "ambiguous";
  const readerShown = beats.filter(
    (b) => reachesReader(b) && isShown(b));
  const castShown = beats.filter((b) => reachesCast(b) && isShown(b));
  const firstReaderShownIndex = readerShown[0]?.sectionIndex ?? null;
  const firstCastShownIndex = castShown[0]?.sectionIndex ?? null;
  const visibilityTransitions: MysteryVisibilityTransition[] = [];
  let lastVisibility: MysteryVisibility = "unspecified";
  for (const beat of beats) {
    if (beat.visibility === "unspecified") continue;
    if (lastVisibility !== "unspecified" &&
        beat.visibility !== lastVisibility) {
      visibilityTransitions.push({
        sectionIndex: beat.sectionIndex,
        sectionId: beat.sectionId,
        from: lastVisibility,
        to: beat.visibility,
      });
    }
    lastVisibility = beat.visibility;
  }
  /* Apparatus: declared versus placed, per category. */
  const entityTracks = (
    declaredIds: readonly string[],
    taggedOf: (beat: MysteryPlacedBeat) => string[],
    resolutionOf: (beat: MysteryPlacedBeat) => string[],
  ): MysteryEntityTrack[] => {
    const declaredSet = new Set(declaredIds);
    const map = new Map<string, MysteryEntityTrack>();
    const trackFor = (entityId: string): MysteryEntityTrack => {
      let track = map.get(entityId);
      if (!track) {
        track = {
          entityId,
          declared: declaredSet.has(entityId),
          firstTaggedIndex: null,
          lastTaggedIndex: null,
          beatCount: 0,
          taggedBeforeAnswer: false,
          taggedAtAnswer: false,
          taggedAfterAnswer: false,
          resolutionIndex: null,
          resolutionCount: 0,
        };
        map.set(entityId, track);
      }
      return track;
    };
    for (const entityId of declaredIds) trackFor(entityId);
    for (const beat of beats) {
      const tagged = new Set([
        ...taggedOf(beat), ...resolutionOf(beat)]);
      for (const entityId of tagged) {
        const track = trackFor(entityId);
        track.beatCount += 1;
        track.firstTaggedIndex = track.firstTaggedIndex === null
          ? beat.sectionIndex
          : Math.min(track.firstTaggedIndex, beat.sectionIndex);
        track.lastTaggedIndex = track.lastTaggedIndex === null
          ? beat.sectionIndex
          : Math.max(track.lastTaggedIndex, beat.sectionIndex);
        if (answerIndex !== null) {
          if (beat.sectionIndex < answerIndex) {
            track.taggedBeforeAnswer = true;
          } else if (beat.sectionIndex === answerIndex) {
            track.taggedAtAnswer = true;
          } else {
            track.taggedAfterAnswer = true;
          }
        }
      }
      for (const entityId of new Set(resolutionOf(beat))) {
        const track = trackFor(entityId);
        track.resolutionCount += 1;
        track.resolutionIndex = track.resolutionIndex === null
          ? beat.sectionIndex
          : Math.min(track.resolutionIndex, beat.sectionIndex);
      }
    }
    return [...map.values()].sort((a, b) => {
      const aIndex = a.firstTaggedIndex ?? Number.MAX_SAFE_INTEGER;
      const bIndex = b.firstTaggedIndex ?? Number.MAX_SAFE_INTEGER;
      return aIndex - bIndex || a.entityId.localeCompare(b.entityId);
    });
  };
  const apparatus = (
    declaredIds: readonly string[],
    tracks: MysteryEntityTrack[],
  ) => {
    const declared = [...declaredIds].sort();
    const placedIds = tracks
      .filter((t) => t.beatCount > 0).map((t) => t.entityId).sort();
    const placedSet = new Set(placedIds);
    const declaredSet = new Set(declared);
    return {
      declared,
      placedIds,
      unplacedDeclaredIds: declared
        .filter((id) => !placedSet.has(id)),
      undeclaredPlacedIds: placedIds
        .filter((id) => !declaredSet.has(id)),
      placementShare: share(
        declared.filter((id) => placedSet.has(id)).length,
        declared.length),
    };
  };
  const idsForRole = (
    role: MysteryBeatRole,
    pick: (beat: MysteryPlacedBeat) => string[],
  ): string[] => [...new Set(
    beats.filter((b) => b.role === role).flatMap(pick))].sort();
  const clueTracks = entityTracks(
    definition.declaredClueIds, (b) => b.clueIds, () => []);
  const suspectTracks = entityTracks(
    definition.declaredSuspectIds, (b) => b.suspectIds,
    (b) => [
      ...b.clearedSuspectIds,
      ...(b.role === "suspect-cleared" ? b.suspectIds : []),
    ]);
  const possibilityTracks = entityTracks(
    definition.declaredPossibilityIds, (b) => b.possibilityIds,
    (b) => [
      ...b.eliminatedPossibilityIds,
      ...(b.role === "possibility-eliminated" ? b.possibilityIds : []),
    ]);
  const redHerringTracks = entityTracks(
    definition.declaredRedHerringIds, (b) => b.redHerringIds,
    (b) => (b.role === "red-herring-exposed" ? b.redHerringIds : []));
  const clueApp = apparatus(definition.declaredClueIds, clueTracks);
  const suspectApp = apparatus(
    definition.declaredSuspectIds, suspectTracks);
  const possibilityApp = apparatus(
    definition.declaredPossibilityIds, possibilityTracks);
  const redHerringApp = apparatus(
    definition.declaredRedHerringIds, redHerringTracks);
  const resolvedIds = (tracks: MysteryEntityTrack[]): string[] =>
    tracks.filter((t) => t.resolutionCount > 0)
      .map((t) => t.entityId).sort();
  const unresolvedIds = (tracks: MysteryEntityTrack[]): string[] =>
    tracks.filter((t) => t.resolutionCount === 0)
      .map((t) => t.entityId).sort();
  const clearedSuspectIds = resolvedIds(suspectTracks);
  const eliminatedPossibilityIds = resolvedIds(possibilityTracks);
  const exposedRedHerringIds = resolvedIds(redHerringTracks);
  const atFullAnswer = (
    pick: (beat: MysteryPlacedBeat) => string[],
  ): Set<string> => new Set(fullAnswers.flatMap(pick));
  const suspectsAtFullAnswer = atFullAnswer((b) => b.suspectIds);
  const possibilitiesAtFullAnswer =
    atFullAnswer((b) => b.possibilityIds);
  const clearedSet = new Set(clearedSuspectIds);
  const eliminatedSet = new Set(eliminatedPossibilityIds);
  const declaredSubQuestionSet = new Set(definition.subQuestionIds);
  const subQuestionMap = new Map<string, MysterySubQuestionTrack>();
  for (const beat of beats) {
    for (const subQuestionId of beat.openSubQuestionIds) {
      const existing = subQuestionMap.get(subQuestionId);
      if (existing) {
        existing.beatCount += 1;
        existing.firstOpenIndex = Math.min(
          existing.firstOpenIndex, beat.sectionIndex);
        existing.lastOpenIndex = Math.max(
          existing.lastOpenIndex, beat.sectionIndex);
        existing.openAtAnswer = existing.openAtAnswer ||
          MYSTERY_ANSWER_ROLES.includes(beat.role);
        existing.openAfterAnswer = existing.openAfterAnswer ||
          (answerIndex !== null && beat.sectionIndex > answerIndex);
      } else {
        subQuestionMap.set(subQuestionId, {
          subQuestionId,
          firstOpenIndex: beat.sectionIndex,
          lastOpenIndex: beat.sectionIndex,
          beatCount: 1,
          openAtAnswer: MYSTERY_ANSWER_ROLES.includes(beat.role),
          openAfterAnswer: answerIndex !== null &&
            beat.sectionIndex > answerIndex,
          declared: declaredSubQuestionSet.has(subQuestionId),
        });
      }
    }
  }
  const subQuestions = [...subQuestionMap.values()].sort((a, b) =>
    a.firstOpenIndex - b.firstOpenIndex ||
    a.subQuestionId.localeCompare(b.subQuestionId));
  const openAtAnswerSubQuestionIds = subQuestions
    .filter((t) => t.openAtAnswer).map((t) => t.subQuestionId).sort();
  const atAnswerSet = new Set(openAtAnswerSubQuestionIds);
  const knowerSet = new Set(definition.knowerIds);
  const unawareSet = new Set(definition.unawareIds);
  const investigatorSet = new Set(definition.investigatorIds);
  const concealerSet = new Set(definition.concealerIds);
  const knowledgeMap = new Map<string, MysteryKnowledgeTrack>();
  const knowledgeFor = (personId: string): MysteryKnowledgeTrack => {
    let track = knowledgeMap.get(personId);
    if (!track) {
      track = {
        personId,
        declaredKnower: knowerSet.has(personId),
        declaredUnaware: unawareSet.has(personId),
        isInvestigator: investigatorSet.has(personId),
        isConcealer: concealerSet.has(personId),
        firstLearnIndex: null,
        learnCount: 0,
        presentCount: 0,
        firstPresentIndex: null,
        presentAtAnswer: false,
        stillUnawareCount: 0,
        lastStillUnawareIndex: null,
      };
      knowledgeMap.set(personId, track);
    }
    return track;
  };
  for (const personId of [
    ...definition.knowerIds, ...definition.unawareIds,
    ...definition.investigatorIds, ...definition.concealerIds,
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
      track.presentAtAnswer = track.presentAtAnswer ||
        MYSTERY_ANSWER_ROLES.includes(beat.role);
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
  const presentLinkAround = aroundAnswer(presentLinkedBeats);
  const heaviest = beats.length
    ? beats.reduce((best, b) => (b.weight > best.weight ? b : best))
    : null;
  const meanOf = (list: MysteryPlacedBeat[]): number | null =>
    list.length
      ? round2(list.reduce((sum, b) => sum + b.weight, 0) / list.length)
      : null;
  const firstAnswerPosition = answerIndex === null ? null
    : positionOf(answerIndex, sectionCount);
  const { declared, missing } = mysteryDeclaredFields(definition);
  const countRole = (role: MysteryBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const partial: Omit<MysteryTrack, "notes"> = {
    mysteryId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    intendedAudience: definition.intendedAudience,
    archived: definition.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    answerShape,
    investigation,
    visibilityClass,
    aftermath,
    statusMismatch: statusMismatchOf(definition.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), MYSTERY_BEAT_ROLES),
    visibilityMix: mixOf(
      beats.map((b) => b.visibility), MYSTERY_VISIBILITIES),
    audienceMix: mixOf(beats.map((b) => b.audience), MYSTERY_AUDIENCES),
    reliabilityMix: mixOf(
      beats.map((b) => b.reliability), MYSTERY_RELIABILITIES),
    questionCount: questions.length,
    clueCount: clues.length,
    suspectCount: suspects.length,
    possibilityCount: possibilities.length,
    redHerringCount: redHerrings.length,
    investigationCount: investigations.length,
    inquiryCount: inquiry.length,
    falseAnswerCount: falseAnswers.length,
    answerCount: answers.length,
    partialAnswerCount: partialAnswers.length,
    fullAnswerCount: fullAnswers.length,
    aftermathCount: aftermaths.length,
    cluePlantedCount: countRole("clue-planted"),
    clueNoticedCount: countRole("clue-noticed"),
    clueInterpretedCount: countRole("clue-interpreted"),
    suspectIntroducedCount: countRole("suspect-introduced"),
    suspicionRaisedCount: countRole("suspicion-raised"),
    suspectClearedCount: countRole("suspect-cleared"),
    possibilityRaisedCount: countRole("possibility-raised"),
    possibilityEliminatedCount: countRole("possibility-eliminated"),
    redHerringPlantedCount: countRole("red-herring-planted"),
    redHerringPursuedCount: countRole("red-herring-pursued"),
    redHerringExposedCount: countRole("red-herring-exposed"),
    consequenceCount: countRole("answer-consequence"),
    shownVisibilityCount: shownVisibility.length,
    hintedVisibilityCount: hintedVisibility.length,
    withheldVisibilityCount: withheldVisibility.length,
    firstBeatIndex,
    lastBeatIndex,
    finalBeatRole: beats[beats.length - 1]?.role ?? null,
    firstQuestionIndex: questions[0]?.sectionIndex ?? null,
    firstClueIndex: clues[0]?.sectionIndex ?? null,
    firstSuspectIndex: suspects[0]?.sectionIndex ?? null,
    firstPossibilityIndex: possibilities[0]?.sectionIndex ?? null,
    firstRedHerringIndex: redHerrings[0]?.sectionIndex ?? null,
    firstInvestigationIndex: investigations[0]?.sectionIndex ?? null,
    firstInquiryIndex: firstInquiryLike?.sectionIndex ?? null,
    firstFalseAnswerIndex: falseAnswers[0]?.sectionIndex ?? null,
    firstAnswerIndex: answerIndex,
    firstAnswerPosition,
    lastAnswerIndex: lastAnswer?.sectionIndex ?? null,
    firstFullAnswerIndex: fullAnswers[0]?.sectionIndex ?? null,
    firstAftermathIndex: aftermaths[0]?.sectionIndex ?? null,
    answerVisibility: firstAnswer?.visibility ?? null,
    answerAudience: firstAnswer?.audience ?? null,
    answerReliability: firstAnswer?.reliability ?? null,
    answerWeight: firstAnswer?.weight ?? null,
    targetAnswerPosition: definition.targetAnswerPosition,
    placementDelta: firstAnswerPosition !== null &&
        definition.targetAnswerPosition !== null
      ? round2(firstAnswerPosition - definition.targetAnswerPosition)
      : null,
    questionToAnswerSections,
    questionToAnswerShare: questionToAnswerSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(questionToAnswerSections / (sectionCount - 1)),
    questionToAnswerWords,
    firstClueToAnswerSections: clues[0] && answerIndex !== null &&
        clues[0].sectionIndex <= answerIndex
      ? answerIndex - clues[0].sectionIndex : null,
    lastClueBeforeAnswerIndex:
      lastClueBeforeAnswer?.sectionIndex ?? null,
    lastClueToAnswerSections: lastClueBeforeAnswer &&
        answerIndex !== null
      ? answerIndex - lastClueBeforeAnswer.sectionIndex : null,
    answerToAftermathSections: answerIndex !== null &&
        aftermathsAtOrAfterAnswer[0]
      ? aftermathsAtOrAfterAnswer[0].sectionIndex - answerIndex : null,
    aftermathTailSections: answerIndex !== null && lastBeatIndex !== null
      ? lastBeatIndex - answerIndex : null,
    inquiryBeforeAnswerCount: answerIndex === null ? 0
      : questionOrInquiry.filter(
          (b) => b.sectionIndex <= answerIndex).length,
    inquiryAfterAnswerCount: answerIndex === null ? 0
      : questionOrInquiry.filter(
          (b) => b.sectionIndex > answerIndex).length,
    clueBeforeAnswerCount: answerIndex === null ? 0
      : clues.filter((b) => b.sectionIndex <= answerIndex).length,
    clueAfterAnswerCount: answerIndex === null ? 0
      : clues.filter((b) => b.sectionIndex > answerIndex).length,
    falseAnswersBeforeAnswer: falseAnswerAround.before +
      falseAnswerAround.at,
    falseAnswersAfterAnswer: falseAnswerAround.after,
    beatsBeforeAnswer: answerIndex === null ? 0
      : beats.filter((b) => b.sectionIndex < answerIndex).length,
    beatsAfterAnswer: answerIndex === null ? 0
      : beats.filter((b) => b.sectionIndex > answerIndex).length,
    declaredClueIds: clueApp.declared,
    placedClueIds: clueApp.placedIds,
    unplacedDeclaredClueIds: clueApp.unplacedDeclaredIds,
    undeclaredPlacedClueIds: clueApp.undeclaredPlacedIds,
    cluePlacementShare: clueApp.placementShare,
    clues: clueTracks,
    declaredSuspectIds: suspectApp.declared,
    placedSuspectIds: suspectApp.placedIds,
    unplacedDeclaredSuspectIds: suspectApp.unplacedDeclaredIds,
    undeclaredPlacedSuspectIds: suspectApp.undeclaredPlacedIds,
    suspectPlacementShare: suspectApp.placementShare,
    suspects: suspectTracks,
    introducedSuspectIds: idsForRole(
      "suspect-introduced", (b) => b.suspectIds),
    suspectedIds: idsForRole("suspicion-raised", (b) => b.suspectIds),
    clearedSuspectIds,
    unclearedSuspectIds: unresolvedIds(suspectTracks),
    declaredPossibilityIds: possibilityApp.declared,
    placedPossibilityIds: possibilityApp.placedIds,
    unplacedDeclaredPossibilityIds: possibilityApp.unplacedDeclaredIds,
    undeclaredPlacedPossibilityIds: possibilityApp.undeclaredPlacedIds,
    possibilityPlacementShare: possibilityApp.placementShare,
    possibilities: possibilityTracks,
    raisedPossibilityIds: idsForRole(
      "possibility-raised", (b) => b.possibilityIds),
    eliminatedPossibilityIds,
    remainingPossibilityIds: unresolvedIds(possibilityTracks),
    declaredRedHerringIds: redHerringApp.declared,
    placedRedHerringIds: redHerringApp.placedIds,
    unplacedDeclaredRedHerringIds: redHerringApp.unplacedDeclaredIds,
    undeclaredPlacedRedHerringIds: redHerringApp.undeclaredPlacedIds,
    redHerringPlacementShare: redHerringApp.placementShare,
    redHerrings: redHerringTracks,
    plantedRedHerringIds: idsForRole(
      "red-herring-planted", (b) => b.redHerringIds),
    pursuedRedHerringIds: idsForRole(
      "red-herring-pursued", (b) => b.redHerringIds),
    exposedRedHerringIds,
    unexposedRedHerringIds: unresolvedIds(redHerringTracks),
    trueAnswerSuspectIds: [...definition.trueAnswerSuspectIds].sort(),
    trueAnswerPossibilityIds:
      [...definition.trueAnswerPossibilityIds].sort(),
    trueSuspectsAtFullAnswerIds: definition.trueAnswerSuspectIds
      .filter((id) => suspectsAtFullAnswer.has(id)).sort(),
    truePossibilitiesAtFullAnswerIds:
      definition.trueAnswerPossibilityIds
        .filter((id) => possibilitiesAtFullAnswer.has(id)).sort(),
    trueSuspectsClearedIds: definition.trueAnswerSuspectIds
      .filter((id) => clearedSet.has(id)).sort(),
    truePossibilitiesEliminatedIds:
      definition.trueAnswerPossibilityIds
        .filter((id) => eliminatedSet.has(id)).sort(),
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
    investigatorIds: [...definition.investigatorIds].sort(),
    concealerIds: [...definition.concealerIds].sort(),
    concealersNotKnowersIds: definition.concealerIds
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
    absentInvestigatorIds: knowledge
      .filter((k) => k.isInvestigator && k.presentCount === 0 &&
        k.learnCount === 0)
      .map((k) => k.personId).sort(),
    stillUnawareAfterAnswerIds: answerIndex === null ? []
      : knowledge
          .filter((k) => k.lastStillUnawareIndex !== null &&
            k.lastStillUnawareIndex > answerIndex)
          .map((k) => k.personId).sort(),
    declaredPresentBeatIds,
    beatPresentBeatIds,
    presentBeatIds,
    presentBeatLinkCount: presentBeatIds.length,
    presentLinkedBeatCount: presentLinkedBeats.length,
    presentLinkRoleCount: inGroup(MYSTERY_PRESENT_LINK_ROLES).length,
    presentLinksBeforeAnswer: presentLinkAround.before,
    presentLinksAtAnswer: presentLinkAround.at,
    presentLinksAfterAnswer: presentLinkAround.after,
    openAtAnswerSubQuestionIds,
    subQuestionsCarriedPastAnswerIds: subQuestions
      .filter((t) => t.openAtAnswer && t.openAfterAnswer)
      .map((t) => t.subQuestionId).sort(),
    declaredSubQuestionsAbsentAtAnswerIds: definition.subQuestionIds
      .filter((id) => !atAnswerSet.has(id)).sort(),
    undeclaredSubQuestionsAtAnswerIds: openAtAnswerSubQuestionIds
      .filter((id) => !declaredSubQuestionSet.has(id)),
    subQuestions,
    subQuestionCount: subQuestions.length,
    finalVisibility: lastVisibility,
    visibilityTransitions,
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstBeat: firstBeatIndex,
    sectionsAfterLastBeat: lastBeatIndex === null ? null
      : sectionCount - 1 - lastBeatIndex,
    sectionsAfterAnswer: answerIndex === null ? null
      : sectionCount - 1 - answerIndex,
    meanWeight: meanOf(beats),
    maxWeight: beats.length
      ? (Math.max(...weights) as MysteryWeight) : null,
    heaviestBeatIndex: heaviest?.sectionIndex ?? null,
    heaviestBeatIsAnswer: heaviest && answerIndex !== null
      ? MYSTERY_ANSWER_ROLES.includes(heaviest.role) : null,
    meanWeightBeforeAnswer: answerIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex < answerIndex)),
    meanWeightAfterAnswer: answerIndex === null ? null
      : meanOf(beats.filter((b) => b.sectionIndex > answerIndex)),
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

export interface MysterySectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: MysterySegmentId;
  beatCount: number;
  mysteryIds: string[];
  questionMysteryIds: string[];
  clueMysteryIds: string[];
  suspectMysteryIds: string[];
  possibilityMysteryIds: string[];
  redHerringMysteryIds: string[];
  investigationMysteryIds: string[];
  /** Mysteries answered (partially or fully) in this section. */
  answerMysteryIds: string[];
  aftermathMysteryIds: string[];
  roleMix: MysteryMixEntry<MysteryBeatRole>[];
  visibilityMix: MysteryMixEntry<MysteryVisibility>[];
  audienceMix: MysteryMixEntry<MysteryAudience>[];
  meanWeight: number | null;
}

export type MysteryCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface MysteryCooccurrence {
  mysteryAId: string;
  mysteryBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: MysteryCooccurrenceRelation;
  /** Sections where both mysteries are answered — two
   *  questions resolving in one scene, or one question filed
   *  under two names. */
  answerSharedSectionIds: string[];
  /** Sections where one mystery is being investigated while
   *  the other is answered — one question worked in the light
   *  of another's solution. */
  inquiryAnswerSharedSectionIds: string[];
}

export interface MysteryConcentration {
  /** Shannon entropy (nats) over per-mystery beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten mysteries. */
  effectiveMysteryCount: number;
  topMysteryId: string | null;
  topShare: number;
  beatenMysteryCount: number;
}

export function mysteryConcentration(
  tracks: readonly MysteryTrack[],
): MysteryConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveMysteryCount: 0, topMysteryId: null,
      topShare: 0, beatenMysteryCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as MysteryTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.mysteryId.localeCompare(top.mysteryId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveMysteryCount: round2(Math.exp(entropy)),
    topMysteryId: top.mysteryId,
    topShare: share(top.beatCount, total),
    beatenMysteryCount: beaten.length,
  };
}

export interface MysterySpanStats {
  /** Mysteries with a measurable question-to-answer span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

/** Spacing of first answers across the document. Gaps are
 *  section distances between successive first answers (0 = two
 *  mysteries answered in one section); the answer-free runs
 *  include the stretches before the first answer and after the
 *  last. */
export interface MysteryAnswerSpacing {
  /** Mysteries with a placed partial-or-full answer. */
  answeredCount: number;
  /** First-answer section indices, ascending. */
  answerIndices: number[];
  /** Distances between successive first answers, in order. */
  gaps: number[];
  minGap: number | null;
  medianGap: number | null;
  maxGap: number | null;
  meanGap: number | null;
  /** Pairs of mysteries whose first answers sit within the
   *  cluster threshold of each other. */
  clusteredPairs: {
    mysteryAId: string; mysteryBId: string; gap: number;
  }[];
  /** Longest stretch of sections carrying no answer, counting
   *  the run before the first answer and after the last; the
   *  whole document when nothing has been answered. */
  longestAnswerFreeRun: number;
  sectionsBeforeFirstAnswer: number | null;
  sectionsAfterLastAnswer: number | null;
}

const medianOf = (sorted: readonly number[]): number | null =>
  sorted.length === 0 ? null
  : sorted.length % 2 === 1
    ? (sorted[Math.floor(sorted.length / 2)] as number)
    : round2(((sorted[sorted.length / 2 - 1] as number) +
        (sorted[sorted.length / 2] as number)) / 2);

export interface MysteryAnalysis {
  mysteryCount: number;
  activeMysteryCount: number;
  archivedMysteryCount: number;
  sectionCount: number;
  /** Beats that landed on a known mystery and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown mystery or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: MysteryTrack[];
  sectionProfiles: MysterySectionProfile[];
  /** Portfolio mixes. Kind/status/scope mixes count
   *  definitions; role, visibility, audience, and reliability
   *  mixes count beats; state, answer-shape, investigation,
   *  visibility-class, and aftermath mixes count tracks. */
  roleMix: MysteryMixEntry<MysteryBeatRole>[];
  visibilityMix: MysteryMixEntry<MysteryVisibility>[];
  audienceMix: MysteryMixEntry<MysteryAudience>[];
  reliabilityMix: MysteryMixEntry<MysteryReliability>[];
  kindMix: MysteryMixEntry<MysteryKind>[];
  statusMix: MysteryMixEntry<MysteryStatus>[];
  scopeMix: MysteryMixEntry<MysteryScope>[];
  stateMix: MysteryMixEntry<MysteryDerivedState>[];
  answerShapeMix: MysteryMixEntry<MysteryAnswerShape>[];
  investigationMix: MysteryMixEntry<MysteryInvestigation>[];
  visibilityClassMix: MysteryMixEntry<MysteryVisibilityClass>[];
  aftermathMix: MysteryMixEntry<MysteryAftermath>[];
  /** Opening/middle/closing totals across every mystery. */
  segmentTotals: MysterySegmentProfile[];
  spanStats: MysterySpanStats;
  answerSpacing: MysteryAnswerSpacing;
  concentration: MysteryConcentration;
  cooccurrence: MysteryCooccurrence[];
  /** Fully answered in the beats, any declared status. */
  answeredMysteryIds: string[];
  partiallyAnsweredMysteryIds: string[];
  falseAnswerStandingMysteryIds: string[];
  investigatingMysteryIds: string[];
  posedOnlyMysteryIds: string[];
  /** Beaten but with no partial-or-full answer recorded. */
  unansweredMysteryIds: string[];
  /** Declared deliberately unanswered, whatever their beats say. */
  declaredDeliberatelyUnansweredMysteryIds: string[];
  immediateMysteryIds: string[];
  longInvestigationMysteryIds: string[];
  /** Answer in the final section. */
  terminalMysteryIds: string[];
  /** Answered with no aftermath at or after the answer. */
  unabsorbedMysteryIds: string[];
  /** Shown to the reader, never shown to the cast. */
  readerOnlyMysteryIds: string[];
  /** Shown to the cast, never shown to the reader. */
  castOnlyMysteryIds: string[];
  /** At least one placed red herring. */
  redHerringMysteryIds: string[];
  /** At least one red herring never exposed. */
  unexposedRedHerringMysteryIds: string[];
  /** At least one suspect cleared. */
  clearedSuspectMysteryIds: string[];
  /** At least one sub-question open at the answer, as tagged. */
  openSubQuestionAtAnswerMysteryIds: string[];
  /** No present-beat link and no answer-consequence beat. */
  noPresentLinkMysteryIds: string[];
  /** Mysteries with at least one beat in the final section. */
  finalSectionMysteryIds: string[];
  /** Earliest / latest first-answer section across the
   *  portfolio; null when nothing has been answered. */
  firstAnswerIndex: number | null;
  lastAnswerIndex: number | null;
  notes: MysteryDepthNote[];
}

export function analyzeMysteries(
  definitions: readonly MysteryDefinition[],
  beats: readonly MysteryBeat[],
  sections: readonly MysterySectionRef[],
  options: AnalyzeMysteriesOptions = {},
): MysteryAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_MYSTERY_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_MYSTERY_DORMANT_SECTIONS);
  const clusterWithin = cleanThreshold(
    options.answerClusterSections,
    DEFAULT_MYSTERY_ANSWER_CLUSTER_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const mysteryIds = new Set(definitions.map((d) => d.id));
  const placedByMystery = new Map<string, MysteryPlacedBeat[]>();
  const notes: MysteryDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !mysteryIds.has(beat.mysteryId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for mystery "${beat.mysteryId}" in section "${beat.sectionId}" points at an unknown mystery or section and was not counted.`,
        refId: beat.mysteryId,
      });
      continue;
    }
    const key = mysteryBeatKey(beat.mysteryId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: MysteryPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: MYSTERY_SEGMENTS[
        mysterySegmentOf(index, sections.length)] as MysterySegmentId,
    };
    const list = placedByMystery.get(beat.mysteryId) ?? [];
    list.push(placed);
    placedByMystery.set(beat.mysteryId, list);
  }
  const tracks = definitions.map((definition) => buildTrack(
    definition, placedByMystery.get(definition.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: MysterySectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly MysteryBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.mysteryId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: MYSTERY_SEGMENTS[
          mysterySegmentOf(index, sections.length)] as MysterySegmentId,
        beatCount: inSection.length,
        mysteryIds: [...new Set(
          inSection.map((b) => b.mysteryId))].sort(),
        questionMysteryIds: idsOf(MYSTERY_QUESTION_ROLES),
        clueMysteryIds: idsOf(MYSTERY_CLUE_ROLES),
        suspectMysteryIds: idsOf(MYSTERY_SUSPECT_ROLES),
        possibilityMysteryIds: idsOf(MYSTERY_POSSIBILITY_ROLES),
        redHerringMysteryIds: idsOf(MYSTERY_RED_HERRING_ROLES),
        investigationMysteryIds: idsOf(MYSTERY_INVESTIGATION_ROLES),
        answerMysteryIds: idsOf(MYSTERY_ANSWER_ROLES),
        aftermathMysteryIds: idsOf(MYSTERY_AFTERMATH_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), MYSTERY_BEAT_ROLES),
        visibilityMix: mixOf(
          inSection.map((b) => b.visibility), MYSTERY_VISIBILITIES),
        audienceMix: mixOf(
          inSection.map((b) => b.audience), MYSTERY_AUDIENCES),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: MysterySegmentProfile[] = MYSTERY_SEGMENTS.map(
    (segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      const countIn = (group: readonly MysteryBeatRole[]) =>
        inSegment.filter((b) => group.includes(b.role)).length;
      return {
        segment,
        beatCount: inSegment.length,
        questionCount: countIn(MYSTERY_QUESTION_ROLES),
        clueCount: countIn(MYSTERY_CLUE_ROLES),
        suspectCount: countIn(MYSTERY_SUSPECT_ROLES),
        possibilityCount: countIn(MYSTERY_POSSIBILITY_ROLES),
        redHerringCount: countIn(MYSTERY_RED_HERRING_ROLES),
        investigationCount: countIn(MYSTERY_INVESTIGATION_ROLES),
        answerCount: countIn(MYSTERY_ANSWER_ROLES),
        aftermathCount: countIn(MYSTERY_AFTERMATH_ROLES),
      };
    });
  const spans = tracks
    .map((t) => t.questionToAnswerSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.questionToAnswerShare)
    .filter((s): s is number => s !== null);
  const answeredTracks = tracks
    .filter((t) => t.firstAnswerIndex !== null)
    .sort((a, b) => (a.firstAnswerIndex as number) -
      (b.firstAnswerIndex as number) ||
      a.mysteryId.localeCompare(b.mysteryId));
  const answerIndices = answeredTracks
    .map((t) => t.firstAnswerIndex as number);
  const gaps: number[] = [];
  for (let i = 1; i < answerIndices.length; i += 1) {
    gaps.push((answerIndices[i] as number) - (answerIndices[i - 1] as number));
  }
  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const clusteredPairs: MysteryAnswerSpacing["clusteredPairs"] = [];
  for (let i = 0; i < answeredTracks.length; i += 1) {
    for (let j = i + 1; j < answeredTracks.length; j += 1) {
      const a = answeredTracks[i] as MysteryTrack;
      const b = answeredTracks[j] as MysteryTrack;
      const gap = (b.firstAnswerIndex as number) -
        (a.firstAnswerIndex as number);
      if (gap <= clusterWithin) {
        clusteredPairs.push({
          mysteryAId: a.mysteryId, mysteryBId: b.mysteryId, gap,
        });
      }
    }
  }
  const distinctAnswerIndices = [...new Set(answerIndices)];
  let longestAnswerFreeRun = sections.length;
  if (distinctAnswerIndices.length > 0) {
    longestAnswerFreeRun = Math.max(
      distinctAnswerIndices[0] as number,
      sections.length - 1 -
        (distinctAnswerIndices[distinctAnswerIndices.length - 1] as number));
    for (let i = 1; i < distinctAnswerIndices.length; i += 1) {
      longestAnswerFreeRun = Math.max(longestAnswerFreeRun,
        (distinctAnswerIndices[i] as number) -
          (distinctAnswerIndices[i - 1] as number) - 1);
    }
  }
  const cooccurrence: MysteryCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as MysteryTrack;
      const b = tracks[j] as MysteryTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: MysteryCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: MysteryTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const answerShared = shared.filter((id) =>
        rolesIn(a, id).some((r) => MYSTERY_ANSWER_ROLES.includes(r)) &&
        rolesIn(b, id).some((r) => MYSTERY_ANSWER_ROLES.includes(r)));
      const inquiryAnswerShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const inquires = (roles: MysteryBeatRole[]) =>
          roles.some((r) => MYSTERY_QUESTION_ROLES.includes(r) ||
            MYSTERY_INQUIRY_ROLES.includes(r));
        const answers = (roles: MysteryBeatRole[]) =>
          roles.some((r) => MYSTERY_ANSWER_ROLES.includes(r));
        return (inquires(aRoles) && answers(bRoles)) ||
          (inquires(bRoles) && answers(aRoles));
      });
      cooccurrence.push({
        mysteryAId: a.mysteryId,
        mysteryBId: b.mysteryId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        answerSharedSectionIds: answerShared,
        inquiryAnswerSharedSectionIds: inquiryAnswerShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.mysteryAId.localeCompare(y.mysteryAId) ||
    x.mysteryBId.localeCompare(y.mysteryBId));
  const nameCounts = new Map<string, number>();
  for (const definition of definitions) {
    const key = mysteryNameKey(definition.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} mysteries share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  for (const profile of sectionProfiles) {
    if (profile.answerMysteryIds.length >= 3) {
      notes.push({
        code: "answers-cluster",
        severity: "info",
        message: `${profile.answerMysteryIds.length} mysteries are answered in section "${profile.sectionId}"; a pile-up of solutions sharing one scene.`,
        refId: profile.sectionId,
      });
    }
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const finalProfile = sectionProfiles[sectionProfiles.length - 1];
  const active = definitions.filter((d) => !d.archived);
  return {
    mysteryCount: definitions.length,
    activeMysteryCount: active.length,
    archivedMysteryCount: definitions.length - active.length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), MYSTERY_BEAT_ROLES),
    visibilityMix: mixOf(
      allBeats.map((b) => b.visibility), MYSTERY_VISIBILITIES),
    audienceMix: mixOf(
      allBeats.map((b) => b.audience), MYSTERY_AUDIENCES),
    reliabilityMix: mixOf(
      allBeats.map((b) => b.reliability), MYSTERY_RELIABILITIES),
    kindMix: mixOf(definitions.map((d) => d.kind), MYSTERY_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), MYSTERY_STATUSES),
    scopeMix: mixOf(definitions.map((d) => d.scope), MYSTERY_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), MYSTERY_DERIVED_STATES),
    answerShapeMix: mixOf(
      tracks.map((t) => t.answerShape), MYSTERY_ANSWER_SHAPES),
    investigationMix: mixOf(
      tracks.map((t) => t.investigation), MYSTERY_INVESTIGATIONS),
    visibilityClassMix: mixOf(
      tracks.map((t) => t.visibilityClass),
      MYSTERY_VISIBILITY_CLASSES),
    aftermathMix: mixOf(
      tracks.map((t) => t.aftermath), MYSTERY_AFTERMATHS),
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
    answerSpacing: {
      answeredCount: answeredTracks.length,
      answerIndices,
      gaps,
      minGap: sortedGaps[0] ?? null,
      medianGap: medianOf(sortedGaps),
      maxGap: sortedGaps[sortedGaps.length - 1] ?? null,
      meanGap: gaps.length
        ? round2(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
      clusteredPairs,
      longestAnswerFreeRun,
      sectionsBeforeFirstAnswer: answerIndices[0] ?? null,
      sectionsAfterLastAnswer: answerIndices.length
        ? sections.length - 1 -
          (answerIndices[answerIndices.length - 1] as number)
        : null,
    },
    concentration: mysteryConcentration(tracks),
    cooccurrence,
    answeredMysteryIds: tracks
      .filter((t) => isAnswered(t.state)).map((t) => t.mysteryId),
    partiallyAnsweredMysteryIds: tracks
      .filter((t) => t.state === "partially-answered")
      .map((t) => t.mysteryId),
    falseAnswerStandingMysteryIds: tracks
      .filter((t) => t.state === "false-answer-standing")
      .map((t) => t.mysteryId),
    investigatingMysteryIds: tracks
      .filter((t) => t.state === "investigating")
      .map((t) => t.mysteryId),
    posedOnlyMysteryIds: tracks
      .filter((t) => t.state === "posed-only").map((t) => t.mysteryId),
    unansweredMysteryIds: tracks
      .filter((t) => t.beatCount > 0 && t.answerCount === 0)
      .map((t) => t.mysteryId),
    declaredDeliberatelyUnansweredMysteryIds: tracks
      .filter((t) => t.declaredStatus === "deliberately-unanswered")
      .map((t) => t.mysteryId),
    immediateMysteryIds: tracks
      .filter((t) => t.investigation === "immediate")
      .map((t) => t.mysteryId),
    longInvestigationMysteryIds: tracks
      .filter((t) => t.investigation === "long-investigation")
      .map((t) => t.mysteryId),
    terminalMysteryIds: tracks
      .filter((t) => t.answerShape === "terminal-answer")
      .map((t) => t.mysteryId),
    unabsorbedMysteryIds: tracks
      .filter((t) => t.aftermath === "unabsorbed")
      .map((t) => t.mysteryId),
    readerOnlyMysteryIds: tracks
      .filter((t) => t.firstReaderShownIndex !== null &&
        t.firstCastShownIndex === null)
      .map((t) => t.mysteryId),
    castOnlyMysteryIds: tracks
      .filter((t) => t.firstCastShownIndex !== null &&
        t.firstReaderShownIndex === null)
      .map((t) => t.mysteryId),
    redHerringMysteryIds: tracks
      .filter((t) => t.placedRedHerringIds.length > 0)
      .map((t) => t.mysteryId),
    unexposedRedHerringMysteryIds: tracks
      .filter((t) => t.unexposedRedHerringIds.length > 0 &&
        t.placedRedHerringIds.length > 0)
      .map((t) => t.mysteryId),
    clearedSuspectMysteryIds: tracks
      .filter((t) => t.clearedSuspectIds.length > 0)
      .map((t) => t.mysteryId),
    openSubQuestionAtAnswerMysteryIds: tracks
      .filter((t) => t.openAtAnswerSubQuestionIds.length > 0)
      .map((t) => t.mysteryId),
    noPresentLinkMysteryIds: tracks
      .filter((t) => t.beatCount > 0 &&
        t.presentBeatLinkCount === 0 && t.presentLinkRoleCount === 0)
      .map((t) => t.mysteryId),
    finalSectionMysteryIds: finalProfile
      ? [...finalProfile.mysteryIds] : [],
    firstAnswerIndex: answerIndices[0] ?? null,
    lastAnswerIndex: answerIndices.length
      ? (answerIndices[answerIndices.length - 1] as number) : null,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function mysteryTrackFor(
  analysis: MysteryAnalysis,
  mysteryId: string,
): MysteryTrack | null {
  return analysis.tracks.find((t) => t.mysteryId === mysteryId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type MysteryGroupBy =
  "kind" | "status" | "scope" | "chapter" | "sectionKind";

export interface MysteryGroupProfile {
  key: string;
  /** Mysteries in the group (definition-attribute groupings)
   *  or distinct mysteries beaten in the group's sections
   *  (chapter/sectionKind). */
  mysteryCount: number;
  sectionCount: number;
  beatCount: number;
  questionCount: number;
  clueCount: number;
  suspectCount: number;
  possibilityCount: number;
  redHerringCount: number;
  investigationCount: number;
  answerCount: number;
  aftermathCount: number;
  answeredCount: number;
  deliberatelyUnansweredCount: number;
  meanQuestionToAnswerSpan: number | null;
}

export function mysteryGroupProfiles(
  definitions: readonly MysteryDefinition[],
  beats: readonly MysteryBeat[],
  sections: readonly MysterySectionRef[],
  by: MysteryGroupBy,
): MysteryGroupProfile[] {
  const analysis = analyzeMysteries(definitions, beats, sections);
  const groups = new Map<string, {
    mysteryIds: Set<string>;
    sectionIds: Set<string>;
    beats: MysteryPlacedBeat[];
    tracks: MysteryTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        mysteryIds: new Set(), sectionIds: new Set(),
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
        group.mysteryIds.add(track.mysteryId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (definition: MysteryDefinition): string =>
      by === "kind" ? definition.kind
      : by === "status" ? definition.status
      : definition.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.mysteryId, t]));
    for (const definition of definitions) {
      const group = groupFor(keyOf(definition));
      group.mysteryIds.add(definition.id);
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
        .map((t) => t.questionToAnswerSections)
        .filter((s): s is number => s !== null);
      const countIn = (roles: readonly MysteryBeatRole[]) =>
        group.beats.filter((b) => roles.includes(b.role)).length;
      return {
        key,
        mysteryCount: group.mysteryIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        questionCount: countIn(MYSTERY_QUESTION_ROLES),
        clueCount: countIn(MYSTERY_CLUE_ROLES),
        suspectCount: countIn(MYSTERY_SUSPECT_ROLES),
        possibilityCount: countIn(MYSTERY_POSSIBILITY_ROLES),
        redHerringCount: countIn(MYSTERY_RED_HERRING_ROLES),
        investigationCount: countIn(MYSTERY_INVESTIGATION_ROLES),
        answerCount: countIn(MYSTERY_ANSWER_ROLES),
        aftermathCount: countIn(MYSTERY_AFTERMATH_ROLES),
        answeredCount: group.tracks.filter(
          (t) => isAnswered(t.state)).length,
        deliberatelyUnansweredCount: group.tracks.filter(
          (t) => t.declaredStatus === "deliberately-unanswered").length,
        meanQuestionToAnswerSpan: spans.length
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

export interface MysteryDepthInput {
  definitions: readonly MysteryDefinition[];
  beats: readonly MysteryBeat[];
  sections: readonly MysterySectionRef[];
  options?: AnalyzeMysteriesOptions;
}

export interface MysteryDepthReport {
  headline: {
    mysteryCount: number;
    activeMysteryCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    answeredCount: number;
    partiallyAnsweredCount: number;
    falseAnswerStandingCount: number;
    unansweredCount: number;
    declaredDeliberatelyUnansweredCount: number;
    immediateCount: number;
    longInvestigationCount: number;
    terminalCount: number;
    unabsorbedCount: number;
    readerOnlyCount: number;
    castOnlyCount: number;
    redHerringCount: number;
    unexposedRedHerringCount: number;
    openSubQuestionAtAnswerCount: number;
    medianQuestionToAnswerSpan: number | null;
    medianAnswerGap: number | null;
    longestAnswerFreeRun: number;
    sectionsAfterLastAnswer: number | null;
    topMysteryId: string | null;
    topShare: number;
    effectiveMysteryCount: number;
  };
  analysis: MysteryAnalysis;
  byKind: MysteryGroupProfile[];
  byStatus: MysteryGroupProfile[];
  byChapter: MysteryGroupProfile[];
  notes: MysteryDepthNote[];
}

export function buildMysteryDepthReport(
  input: MysteryDepthInput,
): MysteryDepthReport {
  const analysis = analyzeMysteries(
    input.definitions, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      mysteryCount: analysis.mysteryCount,
      activeMysteryCount: analysis.activeMysteryCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      answeredCount: analysis.answeredMysteryIds.length,
      partiallyAnsweredCount:
        analysis.partiallyAnsweredMysteryIds.length,
      falseAnswerStandingCount:
        analysis.falseAnswerStandingMysteryIds.length,
      unansweredCount: analysis.unansweredMysteryIds.length,
      declaredDeliberatelyUnansweredCount:
        analysis.declaredDeliberatelyUnansweredMysteryIds.length,
      immediateCount: analysis.immediateMysteryIds.length,
      longInvestigationCount:
        analysis.longInvestigationMysteryIds.length,
      terminalCount: analysis.terminalMysteryIds.length,
      unabsorbedCount: analysis.unabsorbedMysteryIds.length,
      readerOnlyCount: analysis.readerOnlyMysteryIds.length,
      castOnlyCount: analysis.castOnlyMysteryIds.length,
      redHerringCount: analysis.redHerringMysteryIds.length,
      unexposedRedHerringCount:
        analysis.unexposedRedHerringMysteryIds.length,
      openSubQuestionAtAnswerCount:
        analysis.openSubQuestionAtAnswerMysteryIds.length,
      medianQuestionToAnswerSpan: analysis.spanStats.medianSpan,
      medianAnswerGap: analysis.answerSpacing.medianGap,
      longestAnswerFreeRun: analysis.answerSpacing.longestAnswerFreeRun,
      sectionsAfterLastAnswer:
        analysis.answerSpacing.sectionsAfterLastAnswer,
      topMysteryId: analysis.concentration.topMysteryId,
      topShare: analysis.concentration.topShare,
      effectiveMysteryCount:
        analysis.concentration.effectiveMysteryCount,
    },
    analysis,
    byKind: mysteryGroupProfiles(
      input.definitions, input.beats, input.sections, "kind"),
    byStatus: mysteryGroupProfiles(
      input.definitions, input.beats, input.sections, "status"),
    byChapter: mysteryGroupProfiles(
      input.definitions, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface MysteryTrackDelta {
  mysteryId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: MysteryDerivedState;
  stateAfter: MysteryDerivedState;
  stateChanged: boolean;
  answerShapeBefore: MysteryAnswerShape;
  answerShapeAfter: MysteryAnswerShape;
  answerShapeChanged: boolean;
  investigationBefore: MysteryInvestigation;
  investigationAfter: MysteryInvestigation;
  investigationChanged: boolean;
  visibilityClassBefore: MysteryVisibilityClass;
  visibilityClassAfter: MysteryVisibilityClass;
  visibilityClassChanged: boolean;
  aftermathBefore: MysteryAftermath;
  aftermathAfter: MysteryAftermath;
  aftermathChanged: boolean;
  statusBefore: MysteryStatus;
  statusAfter: MysteryStatus;
  statusChanged: boolean;
  questionToAnswerBefore: number | null;
  questionToAnswerAfter: number | null;
  firstAnswerBefore: number | null;
  firstAnswerAfter: number | null;
}

export interface MysteryAnalysisComparison {
  /** Mysteries present in both snapshots, largest absolute
   *  beat change first. */
  deltas: MysteryTrackDelta[];
  addedMysteryIds: string[];
  removedMysteryIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  answeredCountBefore: number;
  answeredCountAfter: number;
  unansweredCountBefore: number;
  unansweredCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or
 *  the draft where the question was left open instead). Pure
 *  arithmetic on the derivations; neither snapshot is the
 *  standard. */
export function compareMysteryAnalyses(
  before: MysteryAnalysis,
  after: MysteryAnalysis,
): MysteryAnalysisComparison {
  const beforeById = new Map(
    before.tracks.map((t) => [t.mysteryId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.mysteryId, t]));
  const deltas: MysteryTrackDelta[] = [];
  for (const [mysteryId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(mysteryId);
    if (!beforeTrack) continue;
    deltas.push({
      mysteryId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      stateBefore: beforeTrack.state,
      stateAfter: afterTrack.state,
      stateChanged: beforeTrack.state !== afterTrack.state,
      answerShapeBefore: beforeTrack.answerShape,
      answerShapeAfter: afterTrack.answerShape,
      answerShapeChanged:
        beforeTrack.answerShape !== afterTrack.answerShape,
      investigationBefore: beforeTrack.investigation,
      investigationAfter: afterTrack.investigation,
      investigationChanged:
        beforeTrack.investigation !== afterTrack.investigation,
      visibilityClassBefore: beforeTrack.visibilityClass,
      visibilityClassAfter: afterTrack.visibilityClass,
      visibilityClassChanged:
        beforeTrack.visibilityClass !== afterTrack.visibilityClass,
      aftermathBefore: beforeTrack.aftermath,
      aftermathAfter: afterTrack.aftermath,
      aftermathChanged: beforeTrack.aftermath !== afterTrack.aftermath,
      statusBefore: beforeTrack.declaredStatus,
      statusAfter: afterTrack.declaredStatus,
      statusChanged:
        beforeTrack.declaredStatus !== afterTrack.declaredStatus,
      questionToAnswerBefore: beforeTrack.questionToAnswerSections,
      questionToAnswerAfter: afterTrack.questionToAnswerSections,
      firstAnswerBefore: beforeTrack.firstAnswerIndex,
      firstAnswerAfter: afterTrack.firstAnswerIndex,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.mysteryId.localeCompare(b.mysteryId));
  return {
    deltas,
    addedMysteryIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedMysteryIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    answeredCountBefore: before.answeredMysteryIds.length,
    answeredCountAfter: after.answeredMysteryIds.length,
    unansweredCountBefore: before.unansweredMysteryIds.length,
    unansweredCountAfter: after.unansweredMysteryIds.length,
  };
}
