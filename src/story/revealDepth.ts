// VersoPad wave24 lane3 — reveal depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like foreshadowDepth.ts / endingDepth.ts /
// arcDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists reveal
// definitions and beats and owns undo; views render these
// derivations.
//
// A reveal here is a writer-declared piece of WITHHELD KNOWLEDGE:
// something true in the story that somebody — the audience, a
// character, or both — does not know yet. The definition records
// the truth, the cover story that stands in its place, the question
// the reader is carrying, who holds the secret and who it is about.
// Writer-tagged beats record where knowledge actually moves in the
// draft: concealment, hint, clue, misdirection, near-discovery,
// partial reveal, disclosure, confirmation, fallout, echo. Each
// beat also records, as the writer judges it, what the audience
// knows after that beat and which characters learn there, so
// dramatic irony (audience ahead), mystery (audience behind), and
// the twist (audience misled) are described from the writer's own
// tags. Nothing is inferred from manuscript text: a secret is
// revealed here because the writer tagged a disclosure, not because
// a sentence looks confessional.
//
// Deliberately distinct from its neighbours:
//   - foreshadowDepth.ts tracks promises pointing FORWARD at a
//     payoff; its payoff kind may be "reveal", but a plant is about
//     the hint, not about who knows what. A reveal definition is
//     about the knowledge itself — truth versus cover story, holder
//     versus learner, audience state over time. The two link
//     (linkedForeshadowIds) without merging: one disclosure may pay
//     off several plants, and a plant may pay off in a reversal
//     that reveals nothing.
//   - endingDepth.ts tracks how a piece LANDS; a revelation may be
//     one of its closing beats. Most reveals land mid-document and
//     their fallout is the story, not the tail of it.
//   - arcDepth.ts tracks a character's change. A reveal about a
//     character (subjectIds) may cause that change; the change and
//     the disclosure are different records.
//   - conflictDepth.ts / subplotDepth.ts track opposition and
//     parallel lines. A secret can fuel both without being either.
//
// Descriptive, never graded, and deliberately no composite "reveal
// score": a disclosure with no setup (the sudden twist), a secret
// seeded and deliberately never disclosed, a partial reveal that
// satisfies nobody, and an audience that knows from page one while
// the hero walks into it are all structures. Each reveal gets
// separate, inspectable derivations — declared shape, beat roles,
// setup-to-disclosure span, build and placement shape, audience
// knowledge movement, learners, gaps and runs — and the portfolio
// gets kind/status/stance mixes, span statistics, segment balance,
// co-occurrence, and concentration. No kind, stance, or build is
// presented as better than another; "revealed" and "withheld" are
// the writer's filing decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into setup /
// disclosure / aftermath groups (see REVEAL_SETUP_ROLES and
// friends) and the derived state is read off which groups — and
// which disclosure roles — are present; placement shape names the
// third of the document the first full disclosure falls in, with
// the final section called terminal; build class uses documented
// thresholds over the setup-to-disclosure span (see
// classifyRevealBuild); segment balance splits sections into
// opening/middle/closing thirds by count; concentration is Shannon
// entropy over beat shares with the effective reveal count exp(H)
// beside it; word spans are reported only when every section
// carries a word count, so a partial count never silently
// reweights the document. Audience state and weight are writer
// judgements recorded per beat, never measured from the text.
// Section order is the order the caller supplies (draft order);
// clues planted after a disclosure, fallout before any disclosure,
// and a second full disclosure are described as exactly that, since
// recontextualisation, non-linear telling, and telling the same
// truth to a second audience may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store reveal data for locked private documents. Reveal
// definitions hold the truth in plain words by design; that is the
// point of the record and exactly why it must not be computed for
// a locked document.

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

export interface RevealDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Reveal/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface RevealVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What kind of truth is being withheld. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate declaration,
 *  not a missing one. No kind ranks above another — a withheld
 *  motive and a withheld identity are different engines. */
export const REVEAL_KINDS = [
  "identity", "past", "motive", "relationship", "betrayal",
  "culprit", "world-rule", "ability", "fate", "object-location",
  "unspecified",
] as const;
export type RevealKind = (typeof REVEAL_KINDS)[number];

export const REVEAL_KIND_DEFS: readonly RevealVocabDef<RevealKind>[] = [
  { id: "identity", name: "Identity",
    description: "Who someone really is: parentage, a former name, the stranger who is not a stranger." },
  { id: "past", name: "Past",
    description: "What happened before the story opened, withheld until the present needs it — or is broken by it." },
  { id: "motive", name: "Motive",
    description: "Why someone is really doing this; the stated reason is a cover for the true one." },
  { id: "relationship", name: "Relationship",
    description: "How two people are actually connected: kin, lovers, debtor and creditor, maker and made." },
  { id: "betrayal", name: "Betrayal",
    description: "A loyalty that is not what it appears: the ally working for the other side, the promise already broken." },
  { id: "culprit", name: "Culprit",
    description: "Who did it — the crime, the theft, the cut rope — and how the doing was hidden." },
  { id: "world-rule", name: "World rule",
    description: "How the world actually works: the island is a ship, the magic has a price, the dead can hear." },
  { id: "ability", name: "Ability",
    description: "What someone can do that they have hidden, denied, or not known about themselves." },
  { id: "fate", name: "Fate",
    description: "What is coming for someone: a prophecy's real meaning, a diagnosis, a date already set." },
  { id: "object-location", name: "Object or place",
    description: "Where the thing is, what the thing is, or what the place has been all along." },
  { id: "unspecified", name: "Unspecified",
    description: "A secret is declared, kind not recorded. It still counts." },
];

export function revealKindById(
  id: string,
): RevealVocabDef<RevealKind> | null {
  return REVEAL_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the secret. This is the
 *  writer's word, kept beside — never overwritten by — the state
 *  derived from beats; a reveal declared "revealed" with no
 *  disclosure beat is reported as exactly that mismatch, for the
 *  writer to settle. "Withheld" is a complete design, not an
 *  unfinished one: some truths are for the writer's eyes and the
 *  story is built around never saying them. */
export const REVEAL_STATUSES = [
  "planned", "active", "revealed", "withheld", "discarded",
  "unspecified",
] as const;
export type RevealStatus = (typeof REVEAL_STATUSES)[number];

export const REVEAL_STATUS_DEFS:
  readonly RevealVocabDef<RevealStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) seeding it in the draft." },
  { id: "active", name: "Active",
    description: "In play: seeded, pressured, or partially out, with the disclosure still ahead or undecided." },
  { id: "revealed", name: "Revealed",
    description: "The writer considers the truth disclosed in the draft." },
  { id: "withheld", name: "Withheld",
    description: "Deliberately never fully disclosed; the withholding itself is the design." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function revealStatusById(
  id: string,
): RevealVocabDef<RevealStatus> | null {
  return REVEAL_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the audience is meant to stand relative to the characters
 *  while the secret is live. Declared intent, recorded separately
 *  from the per-beat audience states that show where the draft
 *  actually puts them; the gap between the two is the writer's to
 *  read. No stance ranks above another — dramatic irony and the
 *  fair-play mystery are different contracts. */
export const REVEAL_AUDIENCE_STANCES = [
  "audience-ahead", "audience-with", "audience-behind",
  "audience-misled", "mixed", "unspecified",
] as const;
export type RevealAudienceStance =
  (typeof REVEAL_AUDIENCE_STANCES)[number];

export const REVEAL_AUDIENCE_STANCE_DEFS:
  readonly RevealVocabDef<RevealAudienceStance>[] = [
  { id: "audience-ahead", name: "Audience ahead",
    description: "The audience knows before the characters do; every scene is read twice — dramatic irony." },
  { id: "audience-with", name: "Audience with",
    description: "Audience and character discover together, at the same moment, from the same evidence." },
  { id: "audience-behind", name: "Audience behind",
    description: "Characters (or the narrator) know more than the audience; the gap is the mystery." },
  { id: "audience-misled", name: "Audience misled",
    description: "The audience is led to believe the cover story so the disclosure overturns it — the twist contract." },
  { id: "mixed", name: "Mixed",
    description: "The stance shifts by design: ahead of one character, behind another, misled about a third thing." },
  { id: "unspecified", name: "Unspecified",
    description: "Stance not recorded; the beat tags speak for themselves." },
];

export function revealAudienceStanceById(
  id: string,
): RevealVocabDef<RevealAudienceStance> | null {
  return REVEAL_AUDIENCE_STANCE_DEFS.find((d) => d.id === id) ?? null;
}

/** What the secret belongs to. A document secret and a storyline
 *  secret can disclose in the same scene without being the same
 *  reveal. */
export const REVEAL_SCOPES = [
  "document", "storyline", "character", "relationship", "episode",
  "song", "unspecified",
] as const;
export type RevealScope = (typeof REVEAL_SCOPES)[number];

export const REVEAL_SCOPE_DEFS: readonly RevealVocabDef<RevealScope>[] = [
  { id: "document", name: "Document",
    description: "A secret of the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "A secret inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One character's secret, wherever in the document it moves." },
  { id: "relationship", name: "Relationship",
    description: "A secret between two people: kept by one from the other, or by both from everyone else." },
  { id: "episode", name: "Episode",
    description: "A secret of one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "A secret a song withholds and lands: the last verse reframes the first." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the reveal still counts." },
];

export function revealScopeById(
  id: string,
): RevealVocabDef<RevealScope> | null {
  return REVEAL_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the life of the secret, in
 *  canonical knowledge order (the order beats sort by inside one
 *  section). A reveal need not use every role, or use them in this
 *  order across sections — order here is a sorting convention, not
 *  a template. */
export const REVEAL_BEAT_ROLES = [
  "concealment", "hint", "clue", "misdirection", "near-discovery",
  "partial-reveal", "disclosure", "confirmation", "fallout", "echo",
  "unspecified",
] as const;
export type RevealBeatRole = (typeof REVEAL_BEAT_ROLES)[number];

export const REVEAL_BEAT_ROLE_DEFS:
  readonly RevealVocabDef<RevealBeatRole>[] = [
  { id: "concealment", name: "Concealment",
    description: "The secret is actively kept here: a lie told, a letter burned, a subject changed." },
  { id: "hint", name: "Hint",
    description: "The text brushes the truth without pointing at it; hindsight is where it shows." },
  { id: "clue", name: "Clue",
    description: "Evidence placed where it can be read: the muddy boot, the second key, the wrong date." },
  { id: "misdirection", name: "Misdirection",
    description: "The beat strengthens the cover story or aims suspicion at the wrong answer, on purpose." },
  { id: "near-discovery", name: "Near discovery",
    description: "Someone almost learns: the door opens on the wrong person, the question is asked and deflected." },
  { id: "partial-reveal", name: "Partial reveal",
    description: "Part of the truth comes out — enough to change the question, not enough to close it." },
  { id: "disclosure", name: "Disclosure",
    description: "The truth itself is out: said, shown, or proved where it cannot be taken back." },
  { id: "confirmation", name: "Confirmation",
    description: "What was disclosed (or suspected) is proved beyond argument — the test, the witness, the body." },
  { id: "fallout", name: "Fallout",
    description: "Consequences of knowing: the relationship repriced, the plan rebuilt, the grief begun." },
  { id: "echo", name: "Echo",
    description: "The revealed truth recurs later, re-read in its new light — a callback with the secret inside it." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this reveal, role not recorded." },
];

export function revealBeatRoleById(
  id: string,
): RevealVocabDef<RevealBeatRole> | null {
  return REVEAL_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that keep or seed the secret before it moves. */
export const REVEAL_SETUP_ROLES: readonly RevealBeatRole[] = [
  "concealment", "hint", "clue", "misdirection", "near-discovery",
];
/** Roles that move knowledge out: part of the truth, or all of it. */
export const REVEAL_DISCLOSURE_ROLES: readonly RevealBeatRole[] = [
  "partial-reveal", "disclosure",
];
/** Roles that live with the truth after it moves. */
export const REVEAL_AFTERMATH_ROLES: readonly RevealBeatRole[] = [
  "confirmation", "fallout", "echo",
];

/** How knowledge travels in a beat. A disclosure by deduction and
 *  a disclosure by confession land differently even in the same
 *  section; the channel records which instrument the writer used. */
export const REVEAL_CHANNELS = [
  "confession", "dialogue", "discovery", "document", "deduction",
  "overheard", "narration", "visual", "unspecified",
] as const;
export type RevealChannel = (typeof REVEAL_CHANNELS)[number];

export const REVEAL_CHANNEL_DEFS:
  readonly RevealVocabDef<RevealChannel>[] = [
  { id: "confession", name: "Confession",
    description: "The holder tells it themselves, willingly or under pressure." },
  { id: "dialogue", name: "Dialogue",
    description: "It comes out in talk: an accusation answered, a slip, a name said in the wrong room." },
  { id: "discovery", name: "Discovery",
    description: "Someone finds it in the world: the opened drawer, the unlocked door, the face recognised." },
  { id: "document", name: "Document",
    description: "A letter, record, photograph, or message carries the truth." },
  { id: "deduction", name: "Deduction",
    description: "The truth is assembled from evidence on the page; the reasoning is the reveal." },
  { id: "overheard", name: "Overheard",
    description: "Learned by listening where the speaker did not intend an audience." },
  { id: "narration", name: "Narration",
    description: "The narrator tells the audience directly, whatever the characters know." },
  { id: "visual", name: "Visual",
    description: "Shown without words: the scar, the matching key, the empty chair at the table." },
  { id: "unspecified", name: "Unspecified",
    description: "Channel not recorded." },
];

export function revealChannelById(
  id: string,
): RevealVocabDef<RevealChannel> | null {
  return REVEAL_CHANNEL_DEFS.find((d) => d.id === id) ?? null;
}

/** What the audience knows after a beat, as the writer judges it.
 *  Recorded per beat so the audience's path — unaware, suspecting,
 *  misled, knowing — can be read beside the characters' path
 *  (learnerIds). "Misled" is a state, not a failure: the twist
 *  contract requires it. */
export const REVEAL_AUDIENCE_STATES = [
  "unaware", "suspects", "misled", "knows", "unspecified",
] as const;
export type RevealAudienceState =
  (typeof REVEAL_AUDIENCE_STATES)[number];

export const REVEAL_AUDIENCE_STATE_DEFS:
  readonly RevealVocabDef<RevealAudienceState>[] = [
  { id: "unaware", name: "Unaware",
    description: "The audience does not know there is a secret here yet." },
  { id: "suspects", name: "Suspects",
    description: "The audience knows something is withheld and is guessing at its shape." },
  { id: "misled", name: "Misled",
    description: "The audience believes the cover story; the disclosure will have something to overturn." },
  { id: "knows", name: "Knows",
    description: "The audience holds the truth, whenever the characters catch up." },
  { id: "unspecified", name: "Unspecified",
    description: "Audience state not recorded for this beat." },
];

export function revealAudienceStateById(
  id: string,
): RevealVocabDef<RevealAudienceState> | null {
  return REVEAL_AUDIENCE_STATE_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the life of the secret. */
export type RevealWeight = 1 | 2 | 3;
export const REVEAL_WEIGHTS: readonly RevealWeight[] = [1, 2, 3];

export const REVEAL_WEIGHT_DEFS: readonly {
  weight: RevealWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: a brushed hint, a small deflection, an echo." },
  { weight: 2, name: "Standard",
    description: "A working beat of the secret's life." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the reveal stands or falls on — usually the disclosure itself." },
];

export function clampRevealWeight(raw: unknown): RevealWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_REVEALS = 300;
export const MAX_REVEAL_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_REVEAL_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after an active, undisclosed reveal's last
 *  beat before it is described as dormant. A description
 *  threshold, not a deadline: a withheld secret is exempt, since
 *  silence is its design, and a dormant one may be gathering. */
export const DEFAULT_REVEAL_DORMANT_SECTIONS = 3;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared secrets)                               */
/* ------------------------------------------------------------------ */

export interface RevealDefinition {
  id: string;
  /** Writer's name for the secret ("Mara's parentage", "The unsent
   *  letter"). Naming it here does not disclose it in the draft. */
  name: string;
  kind: RevealKind;
  /** Writer's declared filing state; see REVEAL_STATUSES. */
  status: RevealStatus;
  /** Declared audience stance; see REVEAL_AUDIENCE_STANCES. */
  audienceStance: RevealAudienceStance;
  scope: RevealScope;
  /** Which storyline/character/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** The truth itself, in the writer's words. Empty is allowed —
   *  a planned secret may not know its own answer yet — and is
   *  reported in the declared-fields checklist either way. */
  truth: string;
  /** The story that stands in the truth's place: what the audience
   *  or the characters are meant to believe meanwhile. Kept
   *  separate from `truth` so the gap the disclosure must cross
   *  stays visible. */
  coverStory: string;
  /** The question the reader is carrying while the secret is live,
   *  in the writer's words. */
  readerQuestion: string;
  /** What rides on the secret staying kept — or coming out. */
  stakes: string;
  /** What disclosure will cost, and whom. */
  costOfReveal: string;
  /** Free notes: why this secret, what must not be said outright. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque ids of characters who hold the truth from the start.
   *  A holder who also appears as a beat learner is reported, since
   *  re-learning a held secret usually means one of the two records
   *  is filed under the wrong name. */
  holderIds: string[];
  /** Opaque ids of characters/entities the secret is about. The
   *  subject may be the last to know. */
  subjectIds: string[];
  /** Opaque links to codex entities / character records the secret
   *  concerns, beyond holders and subjects. */
  linkedCharacterIds: string[];
  /** Opaque links to foreshadowDepth promises this disclosure pays. */
  linkedForeshadowIds: string[];
  /** Opaque links to themeDepth themes the disclosure completes. */
  linkedThemeIds: string[];
  /** Opaque links to arcDepth character arcs the disclosure turns. */
  linkedArcIds: string[];
  /** Retired secrets stay readable and keep their beats; archiving
   *  is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not a
 *  grade — a planned secret may legitimately declare almost
 *  nothing beyond its name. */
export const REVEAL_DECLARED_FIELDS = [
  "kind", "status", "audienceStance", "scope", "truth", "coverStory",
  "readerQuestion", "stakes", "costOfReveal", "notes", "holders",
  "subjects", "links",
] as const;
export type RevealDeclaredField =
  (typeof REVEAL_DECLARED_FIELDS)[number];

export const revealNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

export function sanitizeRevealDefinition(
  raw: unknown,
): RevealDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, REVEAL_KINDS, "unspecified"),
    status: pickVocab(raw.status, REVEAL_STATUSES, "unspecified"),
    audienceStance: pickVocab(
      raw.audienceStance, REVEAL_AUDIENCE_STANCES, "unspecified"),
    scope: pickVocab(raw.scope, REVEAL_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    truth: cleanText(raw.truth, 1000),
    coverStory: cleanText(raw.coverStory, 1000),
    readerQuestion: cleanText(raw.readerQuestion, 1000),
    stakes: cleanText(raw.stakes, 1000),
    costOfReveal: cleanText(raw.costOfReveal, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    holderIds: cleanIdList(raw.holderIds, MAX_REVEAL_LINKS),
    subjectIds: cleanIdList(raw.subjectIds, MAX_REVEAL_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_REVEAL_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_REVEAL_LINKS),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_REVEAL_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_REVEAL_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_REVEALS. */
export function sanitizeRevealDefinitions(
  raw: unknown,
): RevealDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, RevealDefinition>();
  for (const item of raw) {
    const definition = sanitizeRevealDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_REVEALS);
}

export interface RevealUpsertResult {
  ok: boolean;
  definitions: RevealDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op with
 *  ok=false; the input list is never mutated. */
export function upsertRevealDefinition(
  definitions: readonly RevealDefinition[],
  raw: unknown,
): RevealUpsertResult {
  const definition = sanitizeRevealDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_REVEALS),
  };
}

export function removeRevealDefinition(
  definitions: readonly RevealDefinition[],
  id: string,
): RevealDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function revealDefinitionById(
  definitions: readonly RevealDefinition[],
  id: string,
): RevealDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. Unlike an ending candidate,
 *  a reveal is not exclusive — many secrets can be revealed at
 *  once — so no other definition is touched. Unknown id / invalid
 *  status: ok=false, list unchanged. */
export function setRevealStatus(
  definitions: readonly RevealDefinition[],
  id: string,
  status: RevealStatus,
): RevealUpsertResult {
  if (!(REVEAL_STATUSES as readonly string[]).includes(status) ||
      !revealDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any linked-*
 *  list being present; holders and subjects are their own fields,
 *  since who knows and who it is about are the core of the record. */
export function revealDeclaredFields(
  definition: RevealDefinition,
): { declared: RevealDeclaredField[]; missing: RevealDeclaredField[] } {
  const present: Record<RevealDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    audienceStance: definition.audienceStance !== "unspecified",
    scope: definition.scope !== "unspecified",
    truth: definition.truth.length > 0,
    coverStory: definition.coverStory.length > 0,
    readerQuestion: definition.readerQuestion.length > 0,
    stakes: definition.stakes.length > 0,
    costOfReveal: definition.costOfReveal.length > 0,
    notes: definition.notes.length > 0,
    holders: definition.holderIds.length > 0,
    subjects: definition.subjectIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedForeshadowIds.length +
      definition.linkedThemeIds.length +
      definition.linkedArcIds.length > 0,
  };
  const declared: RevealDeclaredField[] = [];
  const missing: RevealDeclaredField[] = [];
  for (const field of REVEAL_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label, truth,
 *  cover story, reader question, and stakes. Empty query returns
 *  every definition. */
export function searchRevealDefinitions(
  definitions: readonly RevealDefinition[],
  query: string,
): RevealDefinition[] {
  const needle = revealNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.truth, d.coverStory, d.readerQuestion,
      d.stakes]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface RevealSectionRef {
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

export function sanitizeRevealSection(
  raw: unknown,
): RevealSectionRef | null {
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

export interface SanitizedRevealSections {
  sections: RevealSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeRevealSections(
  raw: unknown,
): SanitizedRevealSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: RevealSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeRevealSection(item);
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
export function revealSectionsFromSections(
  raw: readonly unknown[],
): RevealSectionRef[] {
  return sanitizeRevealSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged knowledge movement in a section)               */
/* ------------------------------------------------------------------ */

export interface RevealBeat {
  revealId: string;
  sectionId: string;
  role: RevealBeatRole;
  channel: RevealChannel;
  /** What the audience knows after this beat, writer-judged. */
  audienceState: RevealAudienceState;
  weight: RevealWeight;
  /** Opaque ids of characters who learn the truth (or part of it)
   *  at this beat. Empty when nobody on the page learns — an
   *  audience-only disclosure is a structure, not a gap. */
  learnerIds: string[];
  /** Writer's note on what this beat does. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeRevealBeat(raw: unknown): RevealBeat | null {
  if (!isRecord(raw)) return null;
  const revealId = cleanId(raw.revealId);
  const sectionId = cleanId(raw.sectionId);
  if (!revealId || !sectionId) return null;
  return {
    revealId,
    sectionId,
    role: pickVocab(raw.role, REVEAL_BEAT_ROLES, "unspecified"),
    channel: pickVocab(raw.channel, REVEAL_CHANNELS, "unspecified"),
    audienceState: pickVocab(
      raw.audienceState, REVEAL_AUDIENCE_STATES, "unspecified"),
    weight: clampRevealWeight(raw.weight) ?? 2,
    learnerIds: cleanIdList(raw.learnerIds, MAX_REVEAL_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const revealBeatKey = (
  revealId: string, sectionId: string, role: RevealBeatRole,
): string => `${revealId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeRevealBeats(raw: unknown): RevealBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, RevealBeat>();
  for (const item of raw) {
    const beat = sanitizeRevealBeat(item);
    if (!beat) continue;
    const key = revealBeatKey(beat.revealId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface RevealBeatUpsertResult {
  ok: boolean;
  beats: RevealBeat[];
}

export function upsertRevealBeat(
  beats: readonly RevealBeat[],
  raw: unknown,
): RevealBeatUpsertResult {
  const beat = sanitizeRevealBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = revealBeatKey(beat.revealId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => revealBeatKey(b.revealId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeRevealBeat(
  beats: readonly RevealBeat[],
  revealId: string,
  sectionId: string,
  role: RevealBeatRole,
): RevealBeat[] {
  const key = revealBeatKey(revealId, sectionId, role);
  return beats.filter(
    (b) => revealBeatKey(b.revealId, b.sectionId, b.role) !== key);
}

export function revealBeatFor(
  beats: readonly RevealBeat[],
  revealId: string,
  sectionId: string,
  role: RevealBeatRole,
): RevealBeat | null {
  return beats.find((b) => b.revealId === revealId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function revealBeatsForReveal(
  beats: readonly RevealBeat[],
  revealId: string,
): RevealBeat[] {
  return beats.filter((b) => b.revealId === revealId);
}

export function revealBeatsForSection(
  beats: readonly RevealBeat[],
  sectionId: string,
): RevealBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedRevealBeats {
  beats: RevealBeat[];
  /** Beats dropped because their reveal or section is unknown. */
  dropped: RevealBeat[];
}

/** Drop beats pointing at unknown reveals/sections, reporting what
 *  was dropped rather than silently losing it. */
export function pruneRevealBeats(
  beats: readonly RevealBeat[],
  definitions: readonly RevealDefinition[],
  sections: readonly RevealSectionRef[],
): PrunedRevealBeats {
  const revealIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: RevealBeat[] = [];
  const dropped: RevealBeat[] = [];
  for (const beat of beats) {
    if (revealIds.has(beat.revealId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, placement shape, and build class                     */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups — and
 *  which disclosure roles — are present. The writer's declared
 *  status is reported beside it, never merged into it. Precedence,
 *  stated plainly: a full disclosure outranks everything (with
 *  aftermath beats it is revealed-with-fallout); a partial reveal
 *  without a full one is partially-revealed even if fallout beats
 *  already follow it; aftermath with no disclosure at all is
 *  fallout-without-reveal; setup alone is seeded. */
export type RevealDerivedState =
  | "unplaced"
  | "touched"
  | "seeded"
  | "partially-revealed"
  | "fallout-without-reveal"
  | "revealed"
  | "revealed-with-fallout";

export const REVEAL_DERIVED_STATES: readonly RevealDerivedState[] = [
  "unplaced", "touched", "seeded", "partially-revealed",
  "fallout-without-reveal", "revealed", "revealed-with-fallout",
];

export const REVEAL_DERIVED_STATE_DEFS:
  readonly RevealVocabDef<RevealDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none seed, disclose, or follow the secret — roles are unrecorded so far." },
  { id: "seeded", name: "Seeded",
    description: "Concealment, hints, clues, misdirection, or near-discovery are placed, with nothing disclosed yet." },
  { id: "partially-revealed", name: "Partially revealed",
    description: "Part of the truth is out and no full disclosure is recorded; the question has changed, not closed." },
  { id: "fallout-without-reveal", name: "Fallout without reveal",
    description: "Confirmation, fallout, or echo beats exist with no disclosure recorded — the truth may move off-page, or the disclosure is still to place." },
  { id: "revealed", name: "Revealed",
    description: "A full disclosure is placed, with nothing tagged after it." },
  { id: "revealed-with-fallout", name: "Revealed with fallout",
    description: "Disclosed, and the document lives with it afterwards in confirmation, fallout, or echo." },
];

export function revealDerivedStateById(
  id: string,
): RevealVocabDef<RevealDerivedState> | null {
  return REVEAL_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveRevealState(roles: {
  hasSetup: boolean;
  hasPartial: boolean;
  hasDisclosure: boolean;
  hasAftermath: boolean;
  beatCount: number;
}): RevealDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasDisclosure && roles.hasAftermath) {
    return "revealed-with-fallout";
  }
  if (roles.hasDisclosure) return "revealed";
  if (roles.hasPartial) return "partially-revealed";
  if (roles.hasAftermath) return "fallout-without-reveal";
  if (roles.hasSetup) return "seeded";
  return "touched";
}

/** Where the first full disclosure sits in the document.
 *  Thresholds, stated plainly, in precedence order: no beats is
 *  unplaced; beats with no full disclosure is unrevealed (a
 *  withheld secret lives here on purpose); a disclosure in the
 *  final section is terminal; otherwise the shape names the third
 *  of the document, by section count, that the disclosure falls
 *  in. How long the secret was building is the build class, kept
 *  separate so an early slow burn and a late sudden twist are not
 *  forced into one label. */
export type RevealShape =
  | "unplaced" | "unrevealed" | "early-reveal" | "mid-reveal"
  | "late-reveal" | "terminal-reveal";

export const REVEAL_SHAPES: readonly RevealShape[] = [
  "unplaced", "unrevealed", "early-reveal", "mid-reveal",
  "late-reveal", "terminal-reveal",
];

export const REVEAL_SHAPE_DEFS: readonly RevealVocabDef<RevealShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrevealed", name: "Unrevealed",
    description: "Beats are placed but no full disclosure is recorded — still live, or withheld by design." },
  { id: "early-reveal", name: "Early reveal",
    description: "The disclosure falls in the opening third; the rest of the document lives with the truth." },
  { id: "mid-reveal", name: "Mid reveal",
    description: "The disclosure falls in the middle third, turning the document at its centre." },
  { id: "late-reveal", name: "Late reveal",
    description: "The disclosure falls in the closing third, with document still after it for the fallout." },
  { id: "terminal-reveal", name: "Terminal reveal",
    description: "The disclosure is in the final section; the truth and the document end together." },
];

export function revealShapeById(
  id: string,
): RevealVocabDef<RevealShape> | null {
  return REVEAL_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type RevealSegmentId = "opening" | "middle" | "closing";
export const REVEAL_SEGMENTS: readonly RevealSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const revealSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface RevealShapeInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first full disclosure; null when none. */
  disclosureIndex: number | null;
}

export function classifyRevealShape(
  input: RevealShapeInput,
): RevealShape {
  const { sectionCount, disclosureIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (disclosureIndex === null) return "unrevealed";
  if (disclosureIndex >= sectionCount - 1) return "terminal-reveal";
  const segment = revealSegmentOf(disclosureIndex, sectionCount);
  return segment === 0 ? "early-reveal"
    : segment === 1 ? "mid-reveal" : "late-reveal";
}

/** How the disclosure was built, from the setup-to-disclosure
 *  span. Thresholds, stated plainly, in precedence order: no beats
 *  is unplaced; no full disclosure is unrevealed; a disclosure
 *  with no setup beat at or before it is sudden; a span covering
 *  at least half the document's section range (and more than two
 *  sections, so a tiny document is not all slow burn) is
 *  slow-burn; a span of at most two sections is compact; anything
 *  else is extended. Setup planted only after the disclosure does
 *  not build it — that is recontextualisation, counted separately
 *  on the track. */
export type RevealBuild =
  | "unplaced" | "unrevealed" | "sudden" | "compact" | "extended"
  | "slow-burn";

export const REVEAL_BUILDS: readonly RevealBuild[] = [
  "unplaced", "unrevealed", "sudden", "compact", "extended",
  "slow-burn",
];

export const REVEAL_BUILD_DEFS: readonly RevealVocabDef<RevealBuild>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "unrevealed", name: "Unrevealed",
    description: "No full disclosure recorded, so there is no build to measure yet." },
  { id: "sudden", name: "Sudden",
    description: "The disclosure arrives with no setup beat at or before it — the twist from nowhere, intended or not." },
  { id: "compact", name: "Compact",
    description: "Setup and disclosure sit within two sections of each other; the secret is raised and landed together." },
  { id: "extended", name: "Extended",
    description: "Setup precedes disclosure by more than two sections but less than half the document." },
  { id: "slow-burn", name: "Slow burn",
    description: "The setup-to-disclosure span covers at least half the document; the secret has been live most of the way." },
];

export function revealBuildById(
  id: string,
): RevealVocabDef<RevealBuild> | null {
  return REVEAL_BUILD_DEFS.find((d) => d.id === id) ?? null;
}

export interface RevealBuildInput {
  sectionCount: number;
  beatCount: number;
  /** Section index of the first setup beat; null when none. Setup
   *  after the disclosure does not count as build. */
  firstSetupIndex: number | null;
  /** Section index of the first full disclosure; null when none. */
  disclosureIndex: number | null;
}

export function classifyRevealBuild(
  input: RevealBuildInput,
): RevealBuild {
  const { sectionCount, firstSetupIndex, disclosureIndex } = input;
  if (input.beatCount === 0 || sectionCount <= 0) return "unplaced";
  if (disclosureIndex === null) return "unrevealed";
  if (firstSetupIndex === null || firstSetupIndex > disclosureIndex) {
    return "sudden";
  }
  const span = disclosureIndex - firstSetupIndex;
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (span > 2 && spanShare >= 0.5) return "slow-burn";
  if (span <= 2) return "compact";
  return "extended";
}

export interface RevealMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): RevealMixEntry<T>[] => {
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
 *  (concealment before hint before … before echo). */
const ROLE_RANK = new Map<RevealBeatRole, number>(
  REVEAL_BEAT_ROLES.map((role, i) => [role, i]));

export interface RevealPlacedBeat extends RevealBeat {
  sectionIndex: number;
  segment: RevealSegmentId;
}

export interface RevealReturn {
  /** Index of the marked section the secret returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface RevealRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface RevealSegmentProfile {
  segment: RevealSegmentId;
  beatCount: number;
  setupCount: number;
  /** Partial reveals and full disclosures together. */
  disclosureCount: number;
  aftermathCount: number;
}

export type RevealWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One character's path into the truth, from beat learner tags. */
export interface RevealLearnerTrack {
  learnerId: string;
  /** First section index where this character is tagged learning. */
  firstLearnIndex: number;
  /** Beats tagging this character as a learner. */
  beatCount: number;
  /** True when the character is also a declared holder. */
  isHolder: boolean;
  /** True when the character is also a declared subject. */
  isSubject: boolean;
}

/** A change in the recorded audience state, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface RevealAudienceTransition {
  sectionIndex: number;
  sectionId: string;
  from: RevealAudienceState;
  to: RevealAudienceState;
}

export interface RevealTrack {
  revealId: string;
  name: string;
  kind: RevealKind;
  declaredStatus: RevealStatus;
  audienceStance: RevealAudienceStance;
  scope: RevealScope;
  scopeLabel: string;
  archived: boolean;
  declaredFields: RevealDeclaredField[];
  missingFields: RevealDeclaredField[];
  state: RevealDerivedState;
  shape: RevealShape;
  build: RevealBuild;
  /** True when declared status and derived state tell different
   *  stories (revealed but undisclosed; planned or withheld but
   *  already disclosed). Described for the writer to settle;
   *  neither record is corrected here. */
  statusMismatch: boolean;
  beats: RevealPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: RevealMixEntry<RevealBeatRole>[];
  channelMix: RevealMixEntry<RevealChannel>[];
  audienceStateMix: RevealMixEntry<RevealAudienceState>[];
  setupCount: number;
  /** Partial reveals and full disclosures together. */
  disclosureGroupCount: number;
  aftermathCount: number;
  concealmentCount: number;
  clueCount: number;
  misdirectionCount: number;
  nearDiscoveryCount: number;
  partialCount: number;
  /** Full disclosures only. */
  disclosureCount: number;
  confirmationCount: number;
  falloutCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: RevealBeatRole | null;
  firstSetupIndex: number | null;
  firstPartialIndex: number | null;
  firstDisclosureIndex: number | null;
  firstDisclosurePosition: number | null;
  lastDisclosureIndex: number | null;
  firstAftermathIndex: number | null;
  /** Channel and weight of the first full disclosure. */
  disclosureChannel: RevealChannel | null;
  disclosureWeight: RevealWeight | null;
  /** First disclosure index − first setup index; null unless a
   *  setup sits at or before the disclosure. */
  setupToDisclosureSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  setupToDisclosureShare: number | null;
  /** Words from the start of the first-setup section to the start
   *  of the first-disclosure section. Null unless every section
   *  has a word count and the span is measurable. */
  setupToDisclosureWords: number | null;
  /** Last beat index − first disclosure index: how far the
   *  document runs past the disclosure in this secret's own beats.
   *  Null when nothing has been disclosed. */
  falloutSections: number | null;
  setupBeforeDisclosureCount: number;
  /** Setup beats in sections after the first disclosure —
   *  recontextualisation, or seeding for a second audience. */
  setupAfterDisclosureCount: number;
  partialBeforeDisclosureCount: number;
  beatsAfterDisclosure: number;
  /** First section where the audience is tagged as knowing. */
  audienceKnowsIndex: number | null;
  /** Disclosure index − audience-knows index, floored at 0; null
   *  unless both exist. Positive is dramatic irony measured in
   *  sections: the audience holding the truth while the document
   *  has not yet disclosed it on the page. */
  audienceLeadSections: number | null;
  audienceAhead: boolean;
  /** Last recorded non-unspecified audience state. */
  finalAudienceState: RevealAudienceState;
  audienceTransitions: RevealAudienceTransition[];
  learners: RevealLearnerTrack[];
  learnerCount: number;
  firstLearnerIndex: number | null;
  /** True when the audience is tagged knowing before any character
   *  is tagged learning; null unless both are recorded. */
  audienceKnowsBeforeFirstLearner: boolean | null;
  /** Declared holders who also appear as beat learners. */
  holderLearnerIds: string[];
  /** Declared subjects who are tagged learning their own secret. */
  subjectLearnerIds: string[];
  segments: RevealSegmentProfile[];
  returns: RevealReturn[];
  runs: RevealRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  meanWeight: number | null;
  maxWeight: RevealWeight | null;
  weightDirection: RevealWeightDirection;
  notes: RevealDepthNote[];
}

export interface AnalyzeRevealsOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isRevealed = (state: RevealDerivedState): boolean =>
  state === "revealed" || state === "revealed-with-fallout";

const statusMismatchOf = (
  declared: RevealStatus, state: RevealDerivedState,
): boolean => {
  switch (declared) {
    case "revealed": return !isRevealed(state);
    case "planned": return isRevealed(state);
    case "withheld": return isRevealed(state);
    default: return false;
  }
};

function trackNotes(
  definition: RevealDefinition,
  track: Omit<RevealTrack, "notes">,
  dormantAfter: number,
): RevealDepthNote[] {
  const notes: RevealDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: definition.id });
  if (track.state === "unplaced" && !definition.archived &&
      definition.status !== "planned" &&
      definition.status !== "discarded") {
    push("unplaced-reveal",
      `"${definition.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${definition.name}" is declared "${definition.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (track.build === "sudden" && !definition.archived &&
      definition.status !== "discarded") {
    push("disclosure-without-setup",
      `"${definition.name}" discloses with no setup beat at or before it; a sudden twist lives here on purpose, anything else is worth a glance.`);
  }
  if (track.state === "partially-revealed" &&
      definition.status !== "withheld" &&
      definition.status !== "discarded" && !definition.archived) {
    push("partial-without-disclosure",
      `"${definition.name}" is partially out with no full disclosure recorded; the rest of the truth is still owed, or deliberately kept.`);
  }
  if (track.state === "fallout-without-reveal") {
    push("fallout-without-reveal",
      `"${definition.name}" has confirmation/fallout/echo beats with no disclosure recorded; the truth may move off-page, or the disclosure is still to place.`);
  }
  if (track.setupAfterDisclosureCount > 0) {
    push("setup-after-disclosure",
      `"${definition.name}" seeds ${track.setupAfterDisclosureCount} setup beat(s) after its disclosure; recontextualisation, or a second audience being prepared.`);
  }
  if (track.disclosureCount > 1) {
    push("multiple-disclosures",
      `"${definition.name}" has ${track.disclosureCount} full disclosure beats; the same truth told more than once, to more than one audience.`);
  }
  if (track.audienceAhead && track.audienceLeadSections !== null) {
    push("audience-ahead-of-disclosure",
      `The audience holds "${definition.name}" ${track.audienceLeadSections} section(s) before its on-page disclosure; dramatic irony, measured.`);
  }
  if (track.disclosureCount > 0 && track.audienceKnowsIndex === null &&
      !definition.archived && definition.status !== "discarded") {
    push("disclosed-audience-unrecorded",
      `"${definition.name}" discloses on the page but no beat records the audience knowing; the audience's path is untagged.`);
  }
  if (track.audienceKnowsIndex !== null &&
      track.disclosureCount === 0 &&
      definition.status !== "withheld" &&
      definition.status !== "discarded" && !definition.archived) {
    push("audience-knows-undisclosed",
      `The audience already holds "${definition.name}" with no on-page disclosure recorded; the characters may never catch up.`);
  }
  if (definition.status === "active" && track.disclosureCount === 0 &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= dormantAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("dormant-reveal",
      `"${definition.name}" is active and undisclosed but untouched for the last ${track.sectionsAfterLastBeat} section(s); gathering, or gone quiet.`);
  }
  if (track.holderLearnerIds.length > 0) {
    push("holder-learns-again",
      `"${definition.name}" tags declared holder(s) ${track.holderLearnerIds.join(", ")} as learning it; one of the two records may be filed under the wrong name.`);
  }
  if (definition.status === "discarded" && isRevealed(track.state)) {
    push("discarded-but-revealed",
      `"${definition.name}" is discarded but fully disclosed in the beats; kept readable, as discarded secrets are.`);
  }
  return notes;
}

function buildTrack(
  definition: RevealDefinition,
  placed: RevealPlacedBeat[],
  sections: readonly RevealSectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): RevealTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly RevealBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const setups = inGroup(REVEAL_SETUP_ROLES);
  const disclosureGroup = inGroup(REVEAL_DISCLOSURE_ROLES);
  const aftermaths = inGroup(REVEAL_AFTERMATH_ROLES);
  const partials = beats.filter((b) => b.role === "partial-reveal");
  const disclosures = beats.filter((b) => b.role === "disclosure");
  const firstSetup = setups[0] ?? null;
  const firstPartial = partials[0] ?? null;
  const firstDisclosure = disclosures[0] ?? null;
  const lastDisclosure = disclosures[disclosures.length - 1] ?? null;
  const firstAftermath = aftermaths[0] ?? null;
  const state = deriveRevealState({
    hasSetup: setups.length > 0,
    hasPartial: partials.length > 0,
    hasDisclosure: disclosures.length > 0,
    hasAftermath: aftermaths.length > 0,
    beatCount: beats.length,
  });
  const shape = classifyRevealShape({
    sectionCount,
    beatCount: beats.length,
    disclosureIndex: firstDisclosure?.sectionIndex ?? null,
  });
  const build = classifyRevealBuild({
    sectionCount,
    beatCount: beats.length,
    firstSetupIndex: firstSetup?.sectionIndex ?? null,
    disclosureIndex: firstDisclosure?.sectionIndex ?? null,
  });
  const setupToDisclosureSections = firstSetup && firstDisclosure &&
      firstSetup.sectionIndex <= firstDisclosure.sectionIndex
    ? firstDisclosure.sectionIndex - firstSetup.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const setupToDisclosureWords =
    setupToDisclosureSections !== null && allCounted && firstSetup &&
      firstDisclosure
      ? sections
          .slice(firstSetup.sectionIndex, firstDisclosure.sectionIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: RevealReturn[] = [];
  const runs: RevealRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as RevealRun;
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
  const segments: RevealSegmentProfile[] = REVEAL_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        setupCount: inSegment.filter(
          (b) => REVEAL_SETUP_ROLES.includes(b.role)).length,
        disclosureCount: inSegment.filter(
          (b) => REVEAL_DISCLOSURE_ROLES.includes(b.role)).length,
        aftermathCount: inSegment.filter(
          (b) => REVEAL_AFTERMATH_ROLES.includes(b.role)).length,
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
  const weightDirection: RevealWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const audienceKnows = beats.find((b) => b.audienceState === "knows");
  const audienceKnowsIndex = audienceKnows?.sectionIndex ?? null;
  const audienceLeadSections =
    audienceKnowsIndex !== null && firstDisclosure
      ? Math.max(0, firstDisclosure.sectionIndex - audienceKnowsIndex)
      : null;
  const audienceTransitions: RevealAudienceTransition[] = [];
  let lastAudienceState: RevealAudienceState = "unspecified";
  for (const beat of beats) {
    if (beat.audienceState === "unspecified") continue;
    if (lastAudienceState !== "unspecified" &&
        beat.audienceState !== lastAudienceState) {
      audienceTransitions.push({
        sectionIndex: beat.sectionIndex,
        sectionId: beat.sectionId,
        from: lastAudienceState,
        to: beat.audienceState,
      });
    }
    lastAudienceState = beat.audienceState;
  }
  const holderSet = new Set(definition.holderIds);
  const subjectSet = new Set(definition.subjectIds);
  const learnerMap = new Map<string, RevealLearnerTrack>();
  for (const beat of beats) {
    for (const learnerId of beat.learnerIds) {
      const existing = learnerMap.get(learnerId);
      if (existing) {
        existing.beatCount += 1;
        existing.firstLearnIndex = Math.min(
          existing.firstLearnIndex, beat.sectionIndex);
      } else {
        learnerMap.set(learnerId, {
          learnerId,
          firstLearnIndex: beat.sectionIndex,
          beatCount: 1,
          isHolder: holderSet.has(learnerId),
          isSubject: subjectSet.has(learnerId),
        });
      }
    }
  }
  const learners = [...learnerMap.values()].sort((a, b) =>
    a.firstLearnIndex - b.firstLearnIndex ||
    a.learnerId.localeCompare(b.learnerId));
  const firstLearnerIndex = learners[0]?.firstLearnIndex ?? null;
  const { declared, missing } = revealDeclaredFields(definition);
  const countRole = (role: RevealBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const partial: Omit<RevealTrack, "notes"> = {
    revealId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    audienceStance: definition.audienceStance,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    archived: definition.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    shape,
    build,
    statusMismatch: statusMismatchOf(definition.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), REVEAL_BEAT_ROLES),
    channelMix: mixOf(beats.map((b) => b.channel), REVEAL_CHANNELS),
    audienceStateMix: mixOf(
      beats.map((b) => b.audienceState), REVEAL_AUDIENCE_STATES),
    setupCount: setups.length,
    disclosureGroupCount: disclosureGroup.length,
    aftermathCount: aftermaths.length,
    concealmentCount: countRole("concealment"),
    clueCount: countRole("clue"),
    misdirectionCount: countRole("misdirection"),
    nearDiscoveryCount: countRole("near-discovery"),
    partialCount: partials.length,
    disclosureCount: disclosures.length,
    confirmationCount: countRole("confirmation"),
    falloutCount: countRole("fallout"),
    firstBeatIndex,
    lastBeatIndex,
    finalBeatRole: beats[beats.length - 1]?.role ?? null,
    firstSetupIndex: firstSetup?.sectionIndex ?? null,
    firstPartialIndex: firstPartial?.sectionIndex ?? null,
    firstDisclosureIndex: firstDisclosure?.sectionIndex ?? null,
    firstDisclosurePosition: firstDisclosure
      ? positionOf(firstDisclosure.sectionIndex, sectionCount) : null,
    lastDisclosureIndex: lastDisclosure?.sectionIndex ?? null,
    firstAftermathIndex: firstAftermath?.sectionIndex ?? null,
    disclosureChannel: firstDisclosure?.channel ?? null,
    disclosureWeight: firstDisclosure?.weight ?? null,
    setupToDisclosureSections,
    setupToDisclosureShare: setupToDisclosureSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(setupToDisclosureSections / (sectionCount - 1)),
    setupToDisclosureWords,
    falloutSections: firstDisclosure && lastBeatIndex !== null
      ? lastBeatIndex - firstDisclosure.sectionIndex : null,
    setupBeforeDisclosureCount: firstDisclosure
      ? setups.filter(
          (b) => b.sectionIndex <= firstDisclosure.sectionIndex).length
      : 0,
    setupAfterDisclosureCount: firstDisclosure
      ? setups.filter(
          (b) => b.sectionIndex > firstDisclosure.sectionIndex).length
      : 0,
    partialBeforeDisclosureCount: firstDisclosure
      ? partials.filter(
          (b) => b.sectionIndex < firstDisclosure.sectionIndex).length
      : partials.length,
    beatsAfterDisclosure: firstDisclosure
      ? beats.filter(
          (b) => b.sectionIndex > firstDisclosure.sectionIndex).length
      : 0,
    audienceKnowsIndex,
    audienceLeadSections,
    audienceAhead: audienceLeadSections !== null &&
      audienceLeadSections > 0,
    finalAudienceState: lastAudienceState,
    audienceTransitions,
    learners,
    learnerCount: learners.length,
    firstLearnerIndex,
    audienceKnowsBeforeFirstLearner:
      audienceKnowsIndex !== null && firstLearnerIndex !== null
        ? audienceKnowsIndex < firstLearnerIndex : null,
    holderLearnerIds: learners
      .filter((l) => l.isHolder).map((l) => l.learnerId),
    subjectLearnerIds: learners
      .filter((l) => l.isSubject).map((l) => l.learnerId),
    segments,
    returns,
    runs,
    longestGap,
    sectionsBeforeFirstBeat: firstBeatIndex,
    sectionsAfterLastBeat: lastBeatIndex === null ? null
      : sectionCount - 1 - lastBeatIndex,
    meanWeight: beats.length
      ? round2(weights.reduce((a, b) => a + b, 0) / beats.length)
      : null,
    maxWeight: beats.length
      ? (Math.max(...weights) as RevealWeight) : null,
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

export interface RevealSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: RevealSegmentId;
  beatCount: number;
  revealIds: string[];
  setupRevealIds: string[];
  /** Reveals partially or fully disclosing in this section. */
  disclosureRevealIds: string[];
  /** Reveals with a full disclosure in this section. */
  fullDisclosureRevealIds: string[];
  aftermathRevealIds: string[];
  roleMix: RevealMixEntry<RevealBeatRole>[];
  channelMix: RevealMixEntry<RevealChannel>[];
  meanWeight: number | null;
}

export type RevealCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface RevealCooccurrence {
  revealAId: string;
  revealBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: RevealCooccurrenceRelation;
  /** Sections where both secrets fully disclose — a double reveal
   *  sharing a scene, or one truth filed under two names. */
  disclosureSharedSectionIds: string[];
  /** Sections where one secret is seeded while the other
   *  discloses — the old mystery handing over to the new one. */
  setupDisclosureSharedSectionIds: string[];
}

export interface RevealConcentration {
  /** Shannon entropy (nats) over per-reveal beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten reveals. */
  effectiveRevealCount: number;
  topRevealId: string | null;
  topShare: number;
  beatenRevealCount: number;
}

export function revealConcentration(
  tracks: readonly RevealTrack[],
): RevealConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveRevealCount: 0, topRevealId: null,
      topShare: 0, beatenRevealCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as RevealTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.revealId.localeCompare(top.revealId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveRevealCount: round2(Math.exp(entropy)),
    topRevealId: top.revealId,
    topShare: share(top.beatCount, total),
    beatenRevealCount: beaten.length,
  };
}

export interface RevealSpanStats {
  /** Reveals with a measurable setup-to-disclosure span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

export interface RevealAnalysis {
  revealCount: number;
  activeRevealCount: number;
  archivedRevealCount: number;
  sectionCount: number;
  /** Beats that landed on a known reveal and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown reveal or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: RevealTrack[];
  sectionProfiles: RevealSectionProfile[];
  /** Portfolio mixes. Kind/status/stance/scope mixes count
   *  definitions; role, channel, and audience-state mixes count
   *  beats; state, shape, and build mixes count tracks. */
  roleMix: RevealMixEntry<RevealBeatRole>[];
  channelMix: RevealMixEntry<RevealChannel>[];
  audienceStateMix: RevealMixEntry<RevealAudienceState>[];
  kindMix: RevealMixEntry<RevealKind>[];
  statusMix: RevealMixEntry<RevealStatus>[];
  audienceStanceMix: RevealMixEntry<RevealAudienceStance>[];
  scopeMix: RevealMixEntry<RevealScope>[];
  stateMix: RevealMixEntry<RevealDerivedState>[];
  shapeMix: RevealMixEntry<RevealShape>[];
  buildMix: RevealMixEntry<RevealBuild>[];
  /** Opening/middle/closing totals across every reveal. */
  segmentTotals: RevealSegmentProfile[];
  spanStats: RevealSpanStats;
  concentration: RevealConcentration;
  cooccurrence: RevealCooccurrence[];
  /** Fully disclosed in the beats, any declared status. */
  revealedRevealIds: string[];
  partiallyRevealedRevealIds: string[];
  seededRevealIds: string[];
  /** Beaten but with no full disclosure recorded. */
  unrevealedRevealIds: string[];
  /** Declared withheld, whatever their beats say. */
  withheldRevealIds: string[];
  suddenRevealIds: string[];
  slowBurnRevealIds: string[];
  /** Disclosure in the final section. */
  terminalRevealIds: string[];
  /** Audience tagged knowing before the on-page disclosure. */
  audienceAheadRevealIds: string[];
  /** Reveals with at least one beat in the final section. */
  finalSectionRevealIds: string[];
  /** Earliest / latest first-disclosure section across the
   *  portfolio; null when nothing has disclosed. */
  firstDisclosureIndex: number | null;
  lastDisclosureIndex: number | null;
  /** Document sections after that latest disclosure. */
  sectionsAfterLastDisclosure: number | null;
  notes: RevealDepthNote[];
}

export function analyzeReveals(
  definitions: readonly RevealDefinition[],
  beats: readonly RevealBeat[],
  sections: readonly RevealSectionRef[],
  options: AnalyzeRevealsOptions = {},
): RevealAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_REVEAL_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_REVEAL_DORMANT_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const revealIds = new Set(definitions.map((d) => d.id));
  const placedByReveal = new Map<string, RevealPlacedBeat[]>();
  const notes: RevealDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !revealIds.has(beat.revealId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for reveal "${beat.revealId}" in section "${beat.sectionId}" points at an unknown reveal or section and was not counted.`,
        refId: beat.revealId,
      });
      continue;
    }
    const key = revealBeatKey(beat.revealId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: RevealPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: REVEAL_SEGMENTS[
        revealSegmentOf(index, sections.length)] as RevealSegmentId,
    };
    const list = placedByReveal.get(beat.revealId) ?? [];
    list.push(placed);
    placedByReveal.set(beat.revealId, list);
  }
  const tracks = definitions.map((definition) => buildTrack(
    definition, placedByReveal.get(definition.id) ?? [], sections,
    returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: RevealSectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly RevealBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.revealId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: REVEAL_SEGMENTS[
          revealSegmentOf(index, sections.length)] as RevealSegmentId,
        beatCount: inSection.length,
        revealIds: [...new Set(
          inSection.map((b) => b.revealId))].sort(),
        setupRevealIds: idsOf(REVEAL_SETUP_ROLES),
        disclosureRevealIds: idsOf(REVEAL_DISCLOSURE_ROLES),
        fullDisclosureRevealIds: [...new Set(
          inSection.filter((b) => b.role === "disclosure")
            .map((b) => b.revealId))].sort(),
        aftermathRevealIds: idsOf(REVEAL_AFTERMATH_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), REVEAL_BEAT_ROLES),
        channelMix: mixOf(
          inSection.map((b) => b.channel), REVEAL_CHANNELS),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: RevealSegmentProfile[] = REVEAL_SEGMENTS.map(
    (segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        setupCount: inSegment.filter(
          (b) => REVEAL_SETUP_ROLES.includes(b.role)).length,
        disclosureCount: inSegment.filter(
          (b) => REVEAL_DISCLOSURE_ROLES.includes(b.role)).length,
        aftermathCount: inSegment.filter(
          (b) => REVEAL_AFTERMATH_ROLES.includes(b.role)).length,
      };
    });
  const spans = tracks
    .map((t) => t.setupToDisclosureSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.setupToDisclosureShare)
    .filter((s): s is number => s !== null);
  const medianSpan = spans.length === 0 ? null
    : spans.length % 2 === 1
      ? (spans[Math.floor(spans.length / 2)] as number)
      : round2(((spans[spans.length / 2 - 1] as number) +
          (spans[spans.length / 2] as number)) / 2);
  const cooccurrence: RevealCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as RevealTrack;
      const b = tracks[j] as RevealTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: RevealCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: RevealTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const disclosureShared = shared.filter((id) =>
        rolesIn(a, id).includes("disclosure") &&
        rolesIn(b, id).includes("disclosure"));
      const setupDisclosureShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const seeds = (roles: RevealBeatRole[]) =>
          roles.some((r) => REVEAL_SETUP_ROLES.includes(r));
        const discloses = (roles: RevealBeatRole[]) =>
          roles.some((r) => REVEAL_DISCLOSURE_ROLES.includes(r));
        return (seeds(aRoles) && discloses(bRoles)) ||
          (seeds(bRoles) && discloses(aRoles));
      });
      cooccurrence.push({
        revealAId: a.revealId,
        revealBId: b.revealId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        disclosureSharedSectionIds: disclosureShared,
        setupDisclosureSharedSectionIds: setupDisclosureShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.revealAId.localeCompare(y.revealAId) ||
    x.revealBId.localeCompare(y.revealBId));
  const nameCounts = new Map<string, number>();
  for (const definition of definitions) {
    const key = revealNameKey(definition.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} reveals share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  for (const profile of sectionProfiles) {
    if (profile.fullDisclosureRevealIds.length >= 3) {
      notes.push({
        code: "disclosures-cluster",
        severity: "info",
        message: `${profile.fullDisclosureRevealIds.length} secrets fully disclose in section "${profile.sectionId}"; a pile-up of truths sharing one scene.`,
        refId: profile.sectionId,
      });
    }
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const finalProfile = sectionProfiles[sectionProfiles.length - 1];
  const disclosureIndices = tracks
    .map((t) => t.firstDisclosureIndex)
    .filter((i): i is number => i !== null);
  const firstDisclosureIndex = disclosureIndices.length
    ? Math.min(...disclosureIndices) : null;
  const lastDisclosureIndex = disclosureIndices.length
    ? Math.max(...disclosureIndices) : null;
  const active = definitions.filter((d) => !d.archived);
  return {
    revealCount: definitions.length,
    activeRevealCount: active.length,
    archivedRevealCount: definitions.length - active.length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), REVEAL_BEAT_ROLES),
    channelMix: mixOf(allBeats.map((b) => b.channel), REVEAL_CHANNELS),
    audienceStateMix: mixOf(
      allBeats.map((b) => b.audienceState), REVEAL_AUDIENCE_STATES),
    kindMix: mixOf(definitions.map((d) => d.kind), REVEAL_KINDS),
    statusMix: mixOf(
      definitions.map((d) => d.status), REVEAL_STATUSES),
    audienceStanceMix: mixOf(
      definitions.map((d) => d.audienceStance),
      REVEAL_AUDIENCE_STANCES),
    scopeMix: mixOf(definitions.map((d) => d.scope), REVEAL_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), REVEAL_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape), REVEAL_SHAPES),
    buildMix: mixOf(tracks.map((t) => t.build), REVEAL_BUILDS),
    segmentTotals,
    spanStats: {
      spannedCount: spans.length,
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
    concentration: revealConcentration(tracks),
    cooccurrence,
    revealedRevealIds: tracks
      .filter((t) => isRevealed(t.state)).map((t) => t.revealId),
    partiallyRevealedRevealIds: tracks
      .filter((t) => t.state === "partially-revealed")
      .map((t) => t.revealId),
    seededRevealIds: tracks
      .filter((t) => t.state === "seeded").map((t) => t.revealId),
    unrevealedRevealIds: tracks
      .filter((t) => t.beatCount > 0 && t.disclosureCount === 0)
      .map((t) => t.revealId),
    withheldRevealIds: tracks
      .filter((t) => t.declaredStatus === "withheld")
      .map((t) => t.revealId),
    suddenRevealIds: tracks
      .filter((t) => t.build === "sudden").map((t) => t.revealId),
    slowBurnRevealIds: tracks
      .filter((t) => t.build === "slow-burn").map((t) => t.revealId),
    terminalRevealIds: tracks
      .filter((t) => t.shape === "terminal-reveal")
      .map((t) => t.revealId),
    audienceAheadRevealIds: tracks
      .filter((t) => t.audienceAhead).map((t) => t.revealId),
    finalSectionRevealIds: finalProfile
      ? [...finalProfile.revealIds] : [],
    firstDisclosureIndex,
    lastDisclosureIndex,
    sectionsAfterLastDisclosure: lastDisclosureIndex === null ? null
      : sections.length - 1 - lastDisclosureIndex,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function revealTrackFor(
  analysis: RevealAnalysis,
  revealId: string,
): RevealTrack | null {
  return analysis.tracks.find((t) => t.revealId === revealId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type RevealGroupBy =
  "kind" | "status" | "audienceStance" | "scope" | "chapter" |
  "sectionKind";

export interface RevealGroupProfile {
  key: string;
  /** Reveals in the group (definition-attribute groupings) or
   *  distinct reveals beaten in the group's sections
   *  (chapter/sectionKind). */
  revealCount: number;
  sectionCount: number;
  beatCount: number;
  setupCount: number;
  /** Partial reveals and full disclosures together. */
  disclosureCount: number;
  aftermathCount: number;
  revealedCount: number;
  withheldCount: number;
  meanSetupToDisclosureSpan: number | null;
}

export function revealGroupProfiles(
  definitions: readonly RevealDefinition[],
  beats: readonly RevealBeat[],
  sections: readonly RevealSectionRef[],
  by: RevealGroupBy,
): RevealGroupProfile[] {
  const analysis = analyzeReveals(definitions, beats, sections);
  const groups = new Map<string, {
    revealIds: Set<string>;
    sectionIds: Set<string>;
    beats: RevealPlacedBeat[];
    tracks: RevealTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        revealIds: new Set(), sectionIds: new Set(),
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
        group.revealIds.add(track.revealId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (definition: RevealDefinition): string =>
      by === "kind" ? definition.kind
      : by === "status" ? definition.status
      : by === "audienceStance" ? definition.audienceStance
      : definition.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.revealId, t]));
    for (const definition of definitions) {
      const group = groupFor(keyOf(definition));
      group.revealIds.add(definition.id);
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
        .map((t) => t.setupToDisclosureSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        revealCount: group.revealIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        setupCount: group.beats.filter(
          (b) => REVEAL_SETUP_ROLES.includes(b.role)).length,
        disclosureCount: group.beats.filter(
          (b) => REVEAL_DISCLOSURE_ROLES.includes(b.role)).length,
        aftermathCount: group.beats.filter(
          (b) => REVEAL_AFTERMATH_ROLES.includes(b.role)).length,
        revealedCount: group.tracks.filter(
          (t) => isRevealed(t.state)).length,
        withheldCount: group.tracks.filter(
          (t) => t.declaredStatus === "withheld").length,
        meanSetupToDisclosureSpan: spans.length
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

export interface RevealDepthInput {
  definitions: readonly RevealDefinition[];
  beats: readonly RevealBeat[];
  sections: readonly RevealSectionRef[];
  options?: AnalyzeRevealsOptions;
}

export interface RevealDepthReport {
  headline: {
    revealCount: number;
    activeRevealCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    revealedCount: number;
    partiallyRevealedCount: number;
    unrevealedCount: number;
    withheldCount: number;
    suddenCount: number;
    slowBurnCount: number;
    terminalCount: number;
    audienceAheadCount: number;
    medianSetupToDisclosureSpan: number | null;
    sectionsAfterLastDisclosure: number | null;
    topRevealId: string | null;
    topShare: number;
    effectiveRevealCount: number;
  };
  analysis: RevealAnalysis;
  byKind: RevealGroupProfile[];
  byStatus: RevealGroupProfile[];
  byChapter: RevealGroupProfile[];
  notes: RevealDepthNote[];
}

export function buildRevealDepthReport(
  input: RevealDepthInput,
): RevealDepthReport {
  const analysis = analyzeReveals(
    input.definitions, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      revealCount: analysis.revealCount,
      activeRevealCount: analysis.activeRevealCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      revealedCount: analysis.revealedRevealIds.length,
      partiallyRevealedCount:
        analysis.partiallyRevealedRevealIds.length,
      unrevealedCount: analysis.unrevealedRevealIds.length,
      withheldCount: analysis.withheldRevealIds.length,
      suddenCount: analysis.suddenRevealIds.length,
      slowBurnCount: analysis.slowBurnRevealIds.length,
      terminalCount: analysis.terminalRevealIds.length,
      audienceAheadCount: analysis.audienceAheadRevealIds.length,
      medianSetupToDisclosureSpan: analysis.spanStats.medianSpan,
      sectionsAfterLastDisclosure:
        analysis.sectionsAfterLastDisclosure,
      topRevealId: analysis.concentration.topRevealId,
      topShare: analysis.concentration.topShare,
      effectiveRevealCount:
        analysis.concentration.effectiveRevealCount,
    },
    analysis,
    byKind: revealGroupProfiles(
      input.definitions, input.beats, input.sections, "kind"),
    byStatus: revealGroupProfiles(
      input.definitions, input.beats, input.sections, "status"),
    byChapter: revealGroupProfiles(
      input.definitions, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface RevealTrackDelta {
  revealId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: RevealDerivedState;
  stateAfter: RevealDerivedState;
  stateChanged: boolean;
  shapeBefore: RevealShape;
  shapeAfter: RevealShape;
  shapeChanged: boolean;
  buildBefore: RevealBuild;
  buildAfter: RevealBuild;
  buildChanged: boolean;
  statusBefore: RevealStatus;
  statusAfter: RevealStatus;
  statusChanged: boolean;
  setupToDisclosureBefore: number | null;
  setupToDisclosureAfter: number | null;
}

export interface RevealAnalysisComparison {
  /** Reveals present in both snapshots, largest absolute beat
   *  change first. */
  deltas: RevealTrackDelta[];
  addedRevealIds: string[];
  removedRevealIds: string[];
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

/** Compare two analyses (e.g. before/after a revision pass, or the
 *  draft where the secret was withheld instead). Pure arithmetic on
 *  the derivations; neither snapshot is the standard. */
export function compareRevealAnalyses(
  before: RevealAnalysis,
  after: RevealAnalysis,
): RevealAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.revealId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.revealId, t]));
  const deltas: RevealTrackDelta[] = [];
  for (const [revealId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(revealId);
    if (!beforeTrack) continue;
    deltas.push({
      revealId,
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
      statusBefore: beforeTrack.declaredStatus,
      statusAfter: afterTrack.declaredStatus,
      statusChanged:
        beforeTrack.declaredStatus !== afterTrack.declaredStatus,
      setupToDisclosureBefore: beforeTrack.setupToDisclosureSections,
      setupToDisclosureAfter: afterTrack.setupToDisclosureSections,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.revealId.localeCompare(b.revealId));
  return {
    deltas,
    addedRevealIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedRevealIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    revealedCountBefore: before.revealedRevealIds.length,
    revealedCountAfter: after.revealedRevealIds.length,
    unrevealedCountBefore: before.unrevealedRevealIds.length,
    unrevealedCountAfter: after.unrevealedRevealIds.length,
  };
}
