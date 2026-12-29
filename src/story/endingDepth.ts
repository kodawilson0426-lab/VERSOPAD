// VersoPad wave23 lane3 — ending depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like foreshadowDepth.ts / arcDepth.ts /
// themeDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists ending
// candidates and beats and owns undo; views render these
// derivations.
//
// An ending candidate here is a writer-declared CLOSING DESIGN: how
// the document (or a storyline, character, episode, song) might
// land — its closure kind, tone, final question, closing image,
// final line, what changes and what stays open — plus writer-tagged
// beats recording where its closing movement actually sits in the
// draft: confrontation, choice, revelation, turn, false ending,
// resolution, aftermath, coda, epilogue, final image, final line,
// stinger. Several candidates may coexist; one per scope may be
// chosen, the rest stay readable as alternates. Nothing is inferred
// from manuscript text: the last scene is not a resolution here
// until the writer tags it, and a final line is a final line
// because the writer says so, not because it sits at the end.
//
// Deliberately distinct from its neighbours:
//   - sceneVoice.ts EndingTracker is the minimal record: one current
//     ending state (resolved/ambiguous/cliffhanger/…) plus alternate
//     branches as block lists, and endingReport summarises it. This
//     module is the depth layer over the same idea: many candidates
//     with closure/tone/scope, declared closing material, beats
//     placed across sections, landing/tail derivations, trailing
//     overhang, and portfolio balance. sceneVoiceAlternateId names
//     the sceneVoice connection without merging the two; neither
//     module reads the other's records.
//   - foreshadowDepth.ts tracks promises pointing FORWARD at a
//     payoff. An ending candidate is the landing itself; a payoff
//     may be one of its beats (linkedForeshadowIds), but a promise
//     kept mid-document is not an ending and an ending need not
//     pay off any single plant.
//   - arcDepth.ts tracks a character's change across the document.
//     An ending scoped to a character records how that arc lands,
//     not the arc; linkedArcIds records the overlap.
//   - novelDepth.ts subplots are parallel storylines with their own
//     beats and statuses. An ending candidate scoped to a storyline
//     is that storyline's closing design, not the storyline.
//   - themeDepth.ts records where an IDEA is present. A closing
//     image may carry a theme (linkedThemeIds); the theme need not
//     resolve where the document ends.
//
// Descriptive, never graded, and deliberately no composite "ending
// score": a cliffhanger that stops mid-breath, a quiet coda three
// sections after the resolution, an epilogue that reopens what the
// climax closed, and a discarded tragic alternate kept for reference
// are all structures. Each candidate gets separate, inspectable
// derivations — declared shape, beat roles, turn-to-landing span,
// tail and trailing sections, presence and weight movement, gaps
// and runs — and the portfolio gets closure/tone/status/scope
// mixes, span statistics, segment balance, co-occurrence, and
// concentration. No closure kind, tone, or shape is presented as
// better than another; "chosen" is the writer's filing decision,
// not a verdict this module reaches.
//
// Heuristics, stated plainly: beat roles fall into turn / landing /
// tail groups (see ENDING_TURN_ROLES and friends) and the derived
// state is read off which groups are present; shapes use documented
// thresholds over section positions (see classifyEndingShape);
// segment balance splits sections into opening/middle/closing
// thirds by count; concentration is Shannon entropy over beat
// shares with the effective candidate count exp(H) beside it; word
// spans are reported only when every section carries a word count,
// so a partial count never silently reweights the document.
// Presence (on-page/implied/off-page/reported) and weight are
// writer judgements recorded per beat, never measured from the
// text. Section order is the order the caller supplies (draft
// order); an alternate ending drafted mid-document, or beats after
// a final line, are described as exactly that, since stingers,
// epilogues, and non-linear telling may intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store ending data for locked private documents.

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

export interface EndingDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Candidate/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface EndingVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** How the candidate closes (or refuses to). Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate declaration,
 *  not a missing one. No kind ranks above another — a cliffhanger
 *  and a closed ending are different contracts with the reader. */
export const ENDING_CLOSURE_KINDS = [
  "closed", "ambiguous", "cliffhanger", "open", "circular", "loop",
  "interrupted", "unspecified",
] as const;
export type EndingClosureKind = (typeof ENDING_CLOSURE_KINDS)[number];

export const ENDING_CLOSURE_KIND_DEFS:
  readonly EndingVocabDef<EndingClosureKind>[] = [
  { id: "closed", name: "Closed",
    description: "The closing question is answered and the account is settled." },
  { id: "ambiguous", name: "Ambiguous",
    description: "The ending is placed deliberately between readings; the text supports more than one." },
  { id: "cliffhanger", name: "Cliffhanger",
    description: "Stops mid-tension with continuation implied — a sequel, episode, or next verse owes the landing." },
  { id: "open", name: "Open",
    description: "Ends without closing, by design: life goes on past the last page and the story declines to settle it." },
  { id: "circular", name: "Circular",
    description: "Returns to the opening image, line, place, or situation, changed by everything between." },
  { id: "loop", name: "Loop",
    description: "The cycle restarts: the ending is also a beginning, literally or structurally." },
  { id: "interrupted", name: "Interrupted",
    description: "Cut off mid-gesture, mid-sentence, mid-scene; the interruption itself is the closing event." },
  { id: "unspecified", name: "Unspecified",
    description: "A candidate is declared, closure kind not recorded. It still counts." },
];

export function endingClosureKindById(
  id: string,
): EndingVocabDef<EndingClosureKind> | null {
  return ENDING_CLOSURE_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The feeling the landing is built to leave. Recorded separately
 *  from closure kind: a closed ending can be bleak, a cliffhanger
 *  comic. */
export const ENDING_TONES = [
  "triumphant", "hopeful", "bittersweet", "tragic", "bleak", "comic",
  "quiet", "unsettling", "unspecified",
] as const;
export type EndingTone = (typeof ENDING_TONES)[number];

export const ENDING_TONE_DEFS: readonly EndingVocabDef<EndingTone>[] = [
  { id: "triumphant", name: "Triumphant",
    description: "Victory, vindication, or arrival is the last note." },
  { id: "hopeful", name: "Hopeful",
    description: "Not settled, but the light is ahead rather than behind." },
  { id: "bittersweet", name: "Bittersweet",
    description: "Gain and loss land together; neither cancels the other." },
  { id: "tragic", name: "Tragic",
    description: "The loss is the landing, and it follows from who these people are." },
  { id: "bleak", name: "Bleak",
    description: "No consolation is offered; the world of the story closes over the characters." },
  { id: "comic", name: "Comic",
    description: "The last note is a laugh, a wedding, a restoration of order played for warmth." },
  { id: "quiet", name: "Quiet",
    description: "A small final gesture instead of a climax: a door closed gently, a kettle put on." },
  { id: "unsettling", name: "Unsettling",
    description: "Something is wrong in the final frame and the story leaves it wrong." },
  { id: "unspecified", name: "Unspecified",
    description: "Tone not recorded; the beats speak for themselves." },
];

export function endingToneById(
  id: string,
): EndingVocabDef<EndingTone> | null {
  return ENDING_TONE_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the candidate. This is
 *  the writer's word, kept beside — never overwritten by — the
 *  state derived from beats; a candidate declared "chosen" with no
 *  landing beat is reported as exactly that mismatch, for the
 *  writer to settle. Choosing never deletes the alternates. */
export const ENDING_CANDIDATE_STATUSES = [
  "planned", "drafting", "chosen", "alternate", "discarded",
  "unspecified",
] as const;
export type EndingCandidateStatus =
  (typeof ENDING_CANDIDATE_STATUSES)[number];

export const ENDING_CANDIDATE_STATUS_DEFS:
  readonly EndingVocabDef<EndingCandidateStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) drafting its beats." },
  { id: "drafting", name: "Drafting",
    description: "Beats are being placed; the candidate is in play." },
  { id: "chosen", name: "Chosen",
    description: "The ending the writer currently means to land, for its scope." },
  { id: "alternate", name: "Alternate",
    description: "A kept alternative: not chosen, not discarded, readable beside the chosen one." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function endingCandidateStatusById(
  id: string,
): EndingVocabDef<EndingCandidateStatus> | null {
  return ENDING_CANDIDATE_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** What the candidate is the ending OF. One chosen candidate per
 *  scope (scope kind + scope label) is the filing convention
 *  chooseEndingCandidate maintains; a document ending and a
 *  character ending can both be chosen at once. */
export const ENDING_SCOPES = [
  "document", "storyline", "character", "relationship", "episode",
  "song", "unspecified",
] as const;
export type EndingScope = (typeof ENDING_SCOPES)[number];

export const ENDING_SCOPE_DEFS: readonly EndingVocabDef<EndingScope>[] = [
  { id: "document", name: "Document",
    description: "The ending of the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "The ending of one plotline inside the piece; name it in the scope label." },
  { id: "character", name: "Character",
    description: "How one character's arc lands, wherever in the document that happens." },
  { id: "relationship", name: "Relationship",
    description: "How a pairing, rivalry, or bond settles — or refuses to." },
  { id: "episode", name: "Episode",
    description: "The ending of one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "How a song lands: final chorus, outro, last line, silence after." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the candidate still counts." },
];

export function endingScopeById(
  id: string,
): EndingVocabDef<EndingScope> | null {
  return ENDING_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the closing movement, in
 *  canonical closing order (the order beats sort by inside one
 *  section). A candidate need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template. */
export const ENDING_BEAT_ROLES = [
  "confrontation", "choice", "revelation", "turn", "false-ending",
  "resolution", "aftermath", "coda", "epilogue", "final-image",
  "final-line", "stinger", "unspecified",
] as const;
export type EndingBeatRole = (typeof ENDING_BEAT_ROLES)[number];

export const ENDING_BEAT_ROLE_DEFS:
  readonly EndingVocabDef<EndingBeatRole>[] = [
  { id: "confrontation", name: "Confrontation",
    description: "The final face-off the ending turns on: antagonist, truth, or self." },
  { id: "choice", name: "Choice",
    description: "The decision that determines how it lands; after this, the ending follows." },
  { id: "revelation", name: "Revelation",
    description: "The last piece of knowledge arrives and reframes what the ending means." },
  { id: "turn", name: "Turn",
    description: "The final reversal of fortune or understanding, not filed under a narrower role." },
  { id: "false-ending", name: "False ending",
    description: "A landing that turns out not to be one: the apparent close the story then reopens." },
  { id: "resolution", name: "Resolution",
    description: "The closing question is answered, settled, or deliberately left standing." },
  { id: "aftermath", name: "Aftermath",
    description: "Consequences are lived with on the page after the resolution." },
  { id: "coda", name: "Coda",
    description: "A short closing passage that comments on or echoes the whole, after the story proper ends." },
  { id: "epilogue", name: "Epilogue",
    description: "A later-time closing section: where they ended up, what became of the place." },
  { id: "final-image", name: "Final image",
    description: "The last picture the reader is left holding." },
  { id: "final-line", name: "Final line",
    description: "The last line, spoken or written; the words the document ends on." },
  { id: "stinger", name: "Stinger",
    description: "A beat after the apparent end — post-credits scene, last sting, sequel hook." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this ending, role not recorded." },
];

export function endingBeatRoleById(
  id: string,
): EndingVocabDef<EndingBeatRole> | null {
  return ENDING_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that turn the story toward its landing. */
export const ENDING_TURN_ROLES: readonly EndingBeatRole[] = [
  "confrontation", "choice", "revelation", "turn", "false-ending",
];
/** Roles that land it: the answer, the final picture, the last words. */
export const ENDING_LANDING_ROLES: readonly EndingBeatRole[] = [
  "resolution", "final-image", "final-line",
];
/** Roles that continue past the landing. */
export const ENDING_TAIL_ROLES: readonly EndingBeatRole[] = [
  "aftermath", "coda", "epilogue", "stinger",
];

/** How a beat reaches the reader. An ending can land off-page —
 *  the letter never opened, the wedding reported second-hand — and
 *  that is a structure, not an absence. */
export const ENDING_PRESENCES = [
  "on-page", "implied", "off-page", "reported", "unspecified",
] as const;
export type EndingPresence = (typeof ENDING_PRESENCES)[number];

export const ENDING_PRESENCE_DEFS:
  readonly EndingVocabDef<EndingPresence>[] = [
  { id: "on-page", name: "On page",
    description: "Shown directly: the scene, image, or line is in the text." },
  { id: "implied", name: "Implied",
    description: "Not shown, but the text points at it clearly enough to infer." },
  { id: "off-page", name: "Off page",
    description: "Deliberately withheld: it happens, or not, where the reader cannot see." },
  { id: "reported", name: "Reported",
    description: "Reached second-hand: a letter, a rumour, a narrator summarising later." },
  { id: "unspecified", name: "Unspecified",
    description: "Presence not recorded." },
];

export function endingPresenceById(
  id: string,
): EndingVocabDef<EndingPresence> | null {
  return ENDING_PRESENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the closing movement. */
export type EndingWeight = 1 | 2 | 3;
export const ENDING_WEIGHTS: readonly EndingWeight[] = [1, 2, 3];

export const ENDING_WEIGHT_DEFS: readonly {
  weight: EndingWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: an echo, a grace note, a small settling." },
  { weight: 2, name: "Standard",
    description: "A working beat of the closing movement." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the ending stands or falls on." },
];

export function clampEndingWeight(raw: unknown): EndingWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_ENDING_CANDIDATES = 200;
export const MAX_ENDING_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_ENDING_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a chosen candidate's last beat before
 *  the overhang is noted. A description threshold, not a deadline:
 *  epilogues and stingers live in trailing sections on purpose,
 *  but they are beats, so they close the gap themselves. */
export const DEFAULT_ENDING_TRAILING_SECTIONS = 2;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

export interface EndingCandidate {
  id: string;
  /** Writer's name for the candidate ("The harbour at dawn",
   *  "She doesn't open the letter"). */
  name: string;
  closureKind: EndingClosureKind;
  tone: EndingTone;
  /** Writer's declared filing state; see ENDING_CANDIDATE_STATUSES. */
  status: EndingCandidateStatus;
  scope: EndingScope;
  /** Which storyline/character/… the scope names; "" for the
   *  document as a whole or when unrecorded. Part of the scope
   *  identity chooseEndingCandidate demotes within. */
  scopeLabel: string;
  /** The question this ending answers, or deliberately leaves
   *  standing, in the writer's words. */
  finalQuestion: string;
  /** The closing image the writer is aiming at, in words. */
  closingImage: string;
  /** The intended final line, when one exists. Declared here,
   *  placed by a final-line beat; the two are reported beside each
   *  other, never merged. */
  finalLine: string;
  /** What is different at the end because the story happened. */
  whatChanges: string;
  /** What this ending pointedly does not settle. Empty is allowed
   *  — a closed ending may settle everything — and is reported in
   *  the declared-fields checklist either way. */
  whatRemainsOpen: string;
  /** The feeling the writer wants left behind, in their words.
   *  Kept separate from `tone` so the gap between label and intent
   *  stays visible. */
  intendedFeeling: string;
  /** Free notes: why this candidate, what must not be said outright. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque link to the voice/character with the final word. */
  finalVoiceId: string | null;
  /** Opaque link to a sceneVoice AlternateEnding for the same
   *  branch, when the writer keeps both. */
  sceneVoiceAlternateId: string | null;
  /** Opaque links to codex entities / character records the ending
   *  concerns. */
  linkedCharacterIds: string[];
  /** Opaque links to themeDepth themes the landing completes. */
  linkedThemeIds: string[];
  /** Opaque links to foreshadowDepth promises this ending pays. */
  linkedForeshadowIds: string[];
  /** Opaque links to arcDepth character arcs this ending lands. */
  linkedArcIds: string[];
  /** Retired candidates stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not a
 *  grade — a planned candidate may legitimately declare almost
 *  nothing beyond its name. */
export const ENDING_DECLARED_FIELDS = [
  "closureKind", "tone", "status", "scope", "finalQuestion",
  "closingImage", "finalLine", "whatChanges", "whatRemainsOpen",
  "intendedFeeling", "notes", "links",
] as const;
export type EndingDeclaredField = (typeof ENDING_DECLARED_FIELDS)[number];

export const endingNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/** Identity of a candidate's scope for chosen-demotion and
 *  multiple-chosen detection: scope kind + normalised label. */
export const endingScopeKey = (
  candidate: Pick<EndingCandidate, "scope" | "scopeLabel">,
): string => `${candidate.scope}\n${endingNameKey(candidate.scopeLabel)}`;

export function sanitizeEndingCandidate(
  raw: unknown,
): EndingCandidate | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    closureKind: pickVocab(
      raw.closureKind, ENDING_CLOSURE_KINDS, "unspecified"),
    tone: pickVocab(raw.tone, ENDING_TONES, "unspecified"),
    status: pickVocab(
      raw.status, ENDING_CANDIDATE_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, ENDING_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    finalQuestion: cleanText(raw.finalQuestion, 1000),
    closingImage: cleanText(raw.closingImage, 1000),
    finalLine: cleanText(raw.finalLine, 1000),
    whatChanges: cleanText(raw.whatChanges, 1000),
    whatRemainsOpen: cleanText(raw.whatRemainsOpen, 1000),
    intendedFeeling: cleanText(raw.intendedFeeling, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    finalVoiceId: cleanId(raw.finalVoiceId) || null,
    sceneVoiceAlternateId: cleanId(raw.sceneVoiceAlternateId) || null,
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_ENDING_LINKS),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_ENDING_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_ENDING_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_ENDING_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_ENDING_CANDIDATES. */
export function sanitizeEndingCandidates(
  raw: unknown,
): EndingCandidate[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, EndingCandidate>();
  for (const item of raw) {
    const candidate = sanitizeEndingCandidate(item);
    if (!candidate) continue;
    byId.delete(candidate.id);
    byId.set(candidate.id, candidate);
  }
  return [...byId.values()].slice(0, MAX_ENDING_CANDIDATES);
}

export interface EndingUpsertResult {
  ok: boolean;
  candidates: EndingCandidate[];
}

/** Pure upsert: replaces any candidate with the same id (moving it
 *  to the end), appends otherwise. Invalid input is a no-op with
 *  ok=false; the input list is never mutated. Upserting does not
 *  demote other chosen candidates — that is chooseEndingCandidate's
 *  explicit job, so an import can carry two chosen records and
 *  have the analysis describe them. */
export function upsertEndingCandidate(
  candidates: readonly EndingCandidate[],
  raw: unknown,
): EndingUpsertResult {
  const candidate = sanitizeEndingCandidate(raw);
  if (!candidate) return { ok: false, candidates: [...candidates] };
  const rest = candidates.filter((c) => c.id !== candidate.id);
  return {
    ok: true,
    candidates: [...rest, candidate].slice(-MAX_ENDING_CANDIDATES),
  };
}

export function removeEndingCandidate(
  candidates: readonly EndingCandidate[],
  id: string,
): EndingCandidate[] {
  return candidates.filter((c) => c.id !== id);
}

export function endingCandidateById(
  candidates: readonly EndingCandidate[],
  id: string,
): EndingCandidate | null {
  return candidates.find((c) => c.id === id) ?? null;
}

export interface EndingChooseResult {
  ok: boolean;
  candidates: EndingCandidate[];
  /** Previously chosen candidates in the same scope, demoted to
   *  "alternate" — kept, never deleted. */
  demotedIds: string[];
}

/** Choose a candidate for its scope: it becomes "chosen" (and
 *  un-archived, since a chosen ending filed away is a contradiction
 *  the writer just resolved), and any other chosen candidate in
 *  the same scope becomes "alternate". Chosen candidates in other
 *  scopes are untouched. Unknown id is a no-op with ok=false; the
 *  input list is never mutated. */
export function chooseEndingCandidate(
  candidates: readonly EndingCandidate[],
  id: string,
): EndingChooseResult {
  const target = endingCandidateById(candidates, id);
  if (!target) {
    return { ok: false, candidates: [...candidates], demotedIds: [] };
  }
  const key = endingScopeKey(target);
  const demotedIds: string[] = [];
  const next = candidates.map((c) => {
    if (c.id === id) {
      return { ...c, status: "chosen" as EndingCandidateStatus,
        archived: false };
    }
    if (c.status === "chosen" && endingScopeKey(c) === key) {
      demotedIds.push(c.id);
      return { ...c, status: "alternate" as EndingCandidateStatus };
    }
    return c;
  });
  return { ok: true, candidates: next, demotedIds };
}

/** Set a candidate's declared status. Setting "chosen" goes
 *  through chooseEndingCandidate, so same-scope demotion is never
 *  skipped by accident. Unknown id / invalid status: ok=false. */
export function setEndingCandidateStatus(
  candidates: readonly EndingCandidate[],
  id: string,
  status: EndingCandidateStatus,
): EndingChooseResult {
  if (!(ENDING_CANDIDATE_STATUSES as readonly string[]).includes(status)) {
    return { ok: false, candidates: [...candidates], demotedIds: [] };
  }
  if (status === "chosen") return chooseEndingCandidate(candidates, id);
  if (!endingCandidateById(candidates, id)) {
    return { ok: false, candidates: [...candidates], demotedIds: [] };
  }
  return {
    ok: true,
    candidates: candidates.map((c) =>
      c.id === id ? { ...c, status } : c),
    demotedIds: [],
  };
}

/** Which declared fields carry content. `links` counts any link
 *  list or single link being present. */
export function endingDeclaredFields(
  candidate: EndingCandidate,
): { declared: EndingDeclaredField[]; missing: EndingDeclaredField[] } {
  const present: Record<EndingDeclaredField, boolean> = {
    closureKind: candidate.closureKind !== "unspecified",
    tone: candidate.tone !== "unspecified",
    status: candidate.status !== "unspecified",
    scope: candidate.scope !== "unspecified",
    finalQuestion: candidate.finalQuestion.length > 0,
    closingImage: candidate.closingImage.length > 0,
    finalLine: candidate.finalLine.length > 0,
    whatChanges: candidate.whatChanges.length > 0,
    whatRemainsOpen: candidate.whatRemainsOpen.length > 0,
    intendedFeeling: candidate.intendedFeeling.length > 0,
    notes: candidate.notes.length > 0,
    links: candidate.linkedCharacterIds.length +
      candidate.linkedThemeIds.length +
      candidate.linkedForeshadowIds.length +
      candidate.linkedArcIds.length > 0 ||
      candidate.finalVoiceId !== null ||
      candidate.sceneVoiceAlternateId !== null,
  };
  const declared: EndingDeclaredField[] = [];
  const missing: EndingDeclaredField[] = [];
  for (const field of ENDING_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label, final
 *  question, closing image, final line, what changes / remains
 *  open, and intended feeling. Empty query returns every candidate. */
export function searchEndingCandidates(
  candidates: readonly EndingCandidate[],
  query: string,
): EndingCandidate[] {
  const needle = endingNameKey(query);
  if (!needle) return [...candidates];
  return candidates.filter((c) =>
    [c.name, c.scopeLabel, c.finalQuestion, c.closingImage,
      c.finalLine, c.whatChanges, c.whatRemainsOpen, c.intendedFeeling]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface EndingSectionRef {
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

export function sanitizeEndingSection(
  raw: unknown,
): EndingSectionRef | null {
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

export interface SanitizedEndingSections {
  sections: EndingSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeEndingSections(
  raw: unknown,
): SanitizedEndingSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: EndingSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeEndingSection(item);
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
export function endingSectionsFromSections(
  raw: readonly unknown[],
): EndingSectionRef[] {
  return sanitizeEndingSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged closing beats in a section)                    */
/* ------------------------------------------------------------------ */

export interface EndingBeat {
  candidateId: string;
  sectionId: string;
  role: EndingBeatRole;
  presence: EndingPresence;
  weight: EndingWeight;
  /** Writer's note on what this beat does. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeEndingBeat(raw: unknown): EndingBeat | null {
  if (!isRecord(raw)) return null;
  const candidateId = cleanId(raw.candidateId);
  const sectionId = cleanId(raw.sectionId);
  if (!candidateId || !sectionId) return null;
  return {
    candidateId,
    sectionId,
    role: pickVocab(raw.role, ENDING_BEAT_ROLES, "unspecified"),
    presence: pickVocab(raw.presence, ENDING_PRESENCES, "unspecified"),
    weight: clampEndingWeight(raw.weight) ?? 2,
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const endingBeatKey = (
  candidateId: string, sectionId: string, role: EndingBeatRole,
): string => `${candidateId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeEndingBeats(raw: unknown): EndingBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, EndingBeat>();
  for (const item of raw) {
    const beat = sanitizeEndingBeat(item);
    if (!beat) continue;
    const key = endingBeatKey(beat.candidateId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface EndingBeatUpsertResult {
  ok: boolean;
  beats: EndingBeat[];
}

export function upsertEndingBeat(
  beats: readonly EndingBeat[],
  raw: unknown,
): EndingBeatUpsertResult {
  const beat = sanitizeEndingBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = endingBeatKey(beat.candidateId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => endingBeatKey(b.candidateId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeEndingBeat(
  beats: readonly EndingBeat[],
  candidateId: string,
  sectionId: string,
  role: EndingBeatRole,
): EndingBeat[] {
  const key = endingBeatKey(candidateId, sectionId, role);
  return beats.filter(
    (b) => endingBeatKey(b.candidateId, b.sectionId, b.role) !== key);
}

export function endingBeatFor(
  beats: readonly EndingBeat[],
  candidateId: string,
  sectionId: string,
  role: EndingBeatRole,
): EndingBeat | null {
  return beats.find((b) => b.candidateId === candidateId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function endingBeatsForCandidate(
  beats: readonly EndingBeat[],
  candidateId: string,
): EndingBeat[] {
  return beats.filter((b) => b.candidateId === candidateId);
}

export function endingBeatsForSection(
  beats: readonly EndingBeat[],
  sectionId: string,
): EndingBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedEndingBeats {
  beats: EndingBeat[];
  /** Beats dropped because their candidate or section is unknown. */
  dropped: EndingBeat[];
}

/** Drop beats pointing at unknown candidates/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneEndingBeats(
  beats: readonly EndingBeat[],
  candidates: readonly EndingCandidate[],
  sections: readonly EndingSectionRef[],
): PrunedEndingBeats {
  const candidateIds = new Set(candidates.map((c) => c.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: EndingBeat[] = [];
  const dropped: EndingBeat[] = [];
  for (const beat of beats) {
    if (candidateIds.has(beat.candidateId) &&
        sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state and placement shape                                   */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never merged into it. */
export type EndingDerivedState =
  | "unplaced"
  | "touched"
  | "turned-unlanded"
  | "tail-without-landing"
  | "landed"
  | "landed-with-tail";

export const ENDING_DERIVED_STATES: readonly EndingDerivedState[] = [
  "unplaced", "touched", "turned-unlanded", "tail-without-landing",
  "landed", "landed-with-tail",
];

export const ENDING_DERIVED_STATE_DEFS:
  readonly EndingVocabDef<EndingDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none turn, land, or tail the ending — roles are unrecorded so far." },
  { id: "turned-unlanded", name: "Turned, unlanded",
    description: "A confrontation, choice, revelation, turn, or false ending is placed, with no landing beat after it in the record." },
  { id: "tail-without-landing", name: "Tail without landing",
    description: "Aftermath, coda, epilogue, or stinger beats exist with no resolution, final image, or final line recorded — the landing may be implied, or still to place." },
  { id: "landed", name: "Landed",
    description: "A resolution, final image, or final line is placed, with nothing tagged past it." },
  { id: "landed-with-tail", name: "Landed with tail",
    description: "Landed, and the document continues past the landing in aftermath, coda, epilogue, or stinger." },
];

export function endingDerivedStateById(
  id: string,
): EndingVocabDef<EndingDerivedState> | null {
  return ENDING_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveEndingState(roles: {
  hasTurn: boolean;
  hasLanding: boolean;
  hasTail: boolean;
  beatCount: number;
}): EndingDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasLanding && roles.hasTail) return "landed-with-tail";
  if (roles.hasLanding) return "landed";
  if (roles.hasTail) return "tail-without-landing";
  if (roles.hasTurn) return "turned-unlanded";
  return "touched";
}

/** Where a candidate's closing movement sits in the document.
 *  Thresholds, stated plainly, in precedence order: no beats is
 *  unplaced; a last beat in the final section spanning at most
 *  three sections (first-to-last ≤ 2) is terminal-compact; any
 *  other last beat in the final section is terminal; a last beat
 *  with at most two sections after it is near-terminal; a span
 *  covering at least half the document's section range is
 *  scattered; anything else is named by the third its last beat
 *  falls in. Span share is reported beside the shape, so a
 *  terminal candidate that also sprawls is still visible as such. */
export type EndingShape =
  | "unplaced" | "opening" | "mid-document" | "closing"
  | "near-terminal" | "terminal" | "terminal-compact" | "scattered";

export const ENDING_SHAPES: readonly EndingShape[] = [
  "unplaced", "opening", "mid-document", "closing", "near-terminal",
  "terminal", "terminal-compact", "scattered",
];

export const ENDING_SHAPE_DEFS: readonly EndingVocabDef<EndingShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "opening", name: "Opening",
    description: "The closing movement sits in the opening third — an early alternate, a prologue ending, or beats still to move." },
  { id: "mid-document", name: "Mid-document",
    description: "The last beat falls in the middle third, with the document continuing well past it." },
  { id: "closing", name: "Closing",
    description: "The last beat falls in the closing third, with more than two sections still after it." },
  { id: "near-terminal", name: "Near-terminal",
    description: "At most two sections follow the last beat; the ending lands just before the document does." },
  { id: "terminal", name: "Terminal",
    description: "The last beat is in the final section; the ending and the document end together." },
  { id: "terminal-compact", name: "Terminal, compact",
    description: "The whole closing movement fits in the last three sections and ends in the final one." },
  { id: "scattered", name: "Scattered",
    description: "Beats span at least half the document without reaching its end — a closing movement threaded through the piece, or one still being gathered." },
];

export function endingShapeById(
  id: string,
): EndingVocabDef<EndingShape> | null {
  return ENDING_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export interface EndingShapeInput {
  sectionCount: number;
  /** Section indices of the candidate's beats, any order. */
  beatIndices: readonly number[];
}

export function classifyEndingShape(input: EndingShapeInput): EndingShape {
  const { sectionCount } = input;
  if (input.beatIndices.length === 0 || sectionCount <= 0) {
    return "unplaced";
  }
  const first = Math.min(...input.beatIndices);
  const last = Math.max(...input.beatIndices);
  const span = last - first;
  if (last >= sectionCount - 1) {
    return span <= 2 ? "terminal-compact" : "terminal";
  }
  const trailing = sectionCount - 1 - last;
  if (trailing <= 2) return "near-terminal";
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (spanShare >= 0.5) return "scattered";
  const segment = endingSegmentOf(last, sectionCount);
  return segment === 0 ? "opening"
    : segment === 1 ? "mid-document" : "closing";
}

export type EndingSegmentId = "opening" | "middle" | "closing";
export const ENDING_SEGMENTS: readonly EndingSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const endingSegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface EndingMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): EndingMixEntry<T>[] => {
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
 *  (confrontation before choice before … before stinger). */
const ROLE_RANK = new Map<EndingBeatRole, number>(
  ENDING_BEAT_ROLES.map((role, i) => [role, i]));

export interface EndingPlacedBeat extends EndingBeat {
  sectionIndex: number;
  segment: EndingSegmentId;
}

export interface EndingReturn {
  /** Index of the marked section the candidate returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface EndingRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface EndingSegmentProfile {
  segment: EndingSegmentId;
  beatCount: number;
  turnCount: number;
  landingCount: number;
  tailCount: number;
}

export type EndingWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

export interface EndingCandidateTrack {
  candidateId: string;
  name: string;
  closureKind: EndingClosureKind;
  tone: EndingTone;
  declaredStatus: EndingCandidateStatus;
  scope: EndingScope;
  scopeLabel: string;
  archived: boolean;
  declaredFields: EndingDeclaredField[];
  missingFields: EndingDeclaredField[];
  state: EndingDerivedState;
  shape: EndingShape;
  /** True when declared status and derived state tell different
   *  stories (chosen but unlanded; planned but already landed).
   *  Described for the writer to settle; neither record is
   *  corrected here. */
  statusMismatch: boolean;
  beats: EndingPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: EndingMixEntry<EndingBeatRole>[];
  presenceMix: EndingMixEntry<EndingPresence>[];
  turnCount: number;
  landingCount: number;
  tailCount: number;
  falseEndingCount: number;
  finalLineCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: EndingBeatRole | null;
  firstTurnIndex: number | null;
  firstLandingIndex: number | null;
  firstLandingPosition: number | null;
  lastLandingIndex: number | null;
  firstTailIndex: number | null;
  /** First landing index − first turn index; null unless both
   *  exist and the landing does not precede the turn. */
  turnToLandingSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  turnToLandingShare: number | null;
  /** Words from the start of the first-turn section to the start
   *  of the first-landing section. Null unless every section has a
   *  word count and the span is non-negative. */
  turnToLandingWords: number | null;
  /** Last beat index − first landing index: how far the document
   *  runs past the landing in this candidate's own beats. Null
   *  when nothing has landed. */
  tailSections: number | null;
  /** Beats strictly after the first landing section. */
  beatsAfterLanding: number;
  /** Beats in sections after the first final-line beat — stingers
   *  and epilogues live here on purpose; anything else is worth
   *  the writer's glance. */
  beatsAfterFinalLine: number;
  /** False-ending beats at or after the first landing section. */
  falseEndingsAfterLanding: number;
  segments: EndingSegmentProfile[];
  returns: EndingReturn[];
  runs: EndingRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  /** Document sections after the last beat — the trailing overhang
   *  between this ending and the document's actual end. */
  sectionsAfterLastBeat: number | null;
  meanWeight: number | null;
  maxWeight: EndingWeight | null;
  landingWeight: EndingWeight | null;
  weightDirection: EndingWeightDirection;
  notes: EndingDepthNote[];
}

export interface AnalyzeEndingsOptions {
  returnAbsentSections?: number;
  trailingSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isLanded = (state: EndingDerivedState): boolean =>
  state === "landed" || state === "landed-with-tail";

const statusMismatchOf = (
  declared: EndingCandidateStatus, state: EndingDerivedState,
): boolean => {
  switch (declared) {
    case "chosen": return !isLanded(state);
    case "planned": return isLanded(state);
    default: return false;
  }
};

function trackNotes(
  candidate: EndingCandidate,
  track: Omit<EndingCandidateTrack, "notes">,
  trailingAfter: number,
): EndingDepthNote[] {
  const notes: EndingDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: candidate.id });
  if (track.state === "unplaced" && !candidate.archived &&
      candidate.status !== "planned" &&
      candidate.status !== "discarded") {
    push("unplaced-candidate",
      `"${candidate.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${candidate.name}" is declared "${candidate.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (candidate.status === "chosen" &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= trailingAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("chosen-trailing-sections",
      `"${candidate.name}" is chosen but its last beat sits ${track.sectionsAfterLastBeat} sections before the document ends; the trailing sections are unclaimed by this ending.`);
  }
  if (track.state === "tail-without-landing") {
    push("tail-without-landing",
      `"${candidate.name}" has aftermath/coda/epilogue/stinger beats with no landing recorded; the landing may be implied, or still to place.`);
  }
  if (track.firstTailIndex !== null &&
      track.firstLandingIndex !== null &&
      track.firstTailIndex < track.firstLandingIndex) {
    push("tail-before-landing",
      `"${candidate.name}" tails before it lands; an epilogue ahead of the resolution, or beats still to reorder.`);
  }
  if (track.beatsAfterFinalLine > 0) {
    push("beats-after-final-line",
      `"${candidate.name}" has ${track.beatsAfterFinalLine} beat(s) in sections after its final line; a stinger lives there on purpose, anything else is worth a glance.`);
  }
  if (track.falseEndingsAfterLanding > 0) {
    push("false-ending-after-landing",
      `"${candidate.name}" false-ends at or after its landing; the close reopens after it settles.`);
  }
  if (track.finalLineCount > 1) {
    push("multiple-final-lines",
      `"${candidate.name}" has ${track.finalLineCount} final-line beats; one ending, more than one last word.`);
  }
  if (candidate.finalLine.length > 0 && track.finalLineCount === 0 &&
      !candidate.archived && candidate.status !== "discarded") {
    push("final-line-declared-unplaced",
      `"${candidate.name}" declares a final line but no final-line beat places it yet.`);
  }
  if (candidate.closureKind === "cliffhanger" && track.tailCount > 0) {
    push("cliffhanger-with-tail",
      `"${candidate.name}" is filed as a cliffhanger but carries tail beats; the continuation may already be drafted.`);
  }
  if (candidate.closureKind === "closed" &&
      track.state === "turned-unlanded") {
    push("closed-without-landing",
      `"${candidate.name}" is filed as closed but its beats turn without landing yet.`);
  }
  if (candidate.status === "discarded" && isLanded(track.state)) {
    push("discarded-but-landed",
      `"${candidate.name}" is discarded but fully landed in the beats; kept readable, as discarded candidates are.`);
  }
  return notes;
}

function buildTrack(
  candidate: EndingCandidate,
  placed: EndingPlacedBeat[],
  sections: readonly EndingSectionRef[],
  returnAbsent: number,
  trailingAfter: number,
): EndingCandidateTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly EndingBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const turns = inGroup(ENDING_TURN_ROLES);
  const landings = inGroup(ENDING_LANDING_ROLES);
  const tails = inGroup(ENDING_TAIL_ROLES);
  const firstTurn = turns[0] ?? null;
  const firstLanding = landings[0] ?? null;
  const lastLanding = landings[landings.length - 1] ?? null;
  const firstTail = tails[0] ?? null;
  const finalLines = beats.filter((b) => b.role === "final-line");
  const state = deriveEndingState({
    hasTurn: turns.length > 0,
    hasLanding: landings.length > 0,
    hasTail: tails.length > 0,
    beatCount: beats.length,
  });
  const shape = classifyEndingShape({
    sectionCount,
    beatIndices: beats.map((b) => b.sectionIndex),
  });
  const turnToLandingSections = firstTurn && firstLanding &&
      firstLanding.sectionIndex >= firstTurn.sectionIndex
    ? firstLanding.sectionIndex - firstTurn.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const turnToLandingWords =
    turnToLandingSections !== null && allCounted && firstTurn &&
      firstLanding
      ? sections
          .slice(firstTurn.sectionIndex, firstLanding.sectionIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: EndingReturn[] = [];
  const runs: EndingRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as EndingRun;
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
  const segments: EndingSegmentProfile[] = ENDING_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        turnCount: inSegment.filter(
          (b) => ENDING_TURN_ROLES.includes(b.role)).length,
        landingCount: inSegment.filter(
          (b) => ENDING_LANDING_ROLES.includes(b.role)).length,
        tailCount: inSegment.filter(
          (b) => ENDING_TAIL_ROLES.includes(b.role)).length,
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
  const weightDirection: EndingWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const { declared, missing } = endingDeclaredFields(candidate);
  const partial: Omit<EndingCandidateTrack, "notes"> = {
    candidateId: candidate.id,
    name: candidate.name,
    closureKind: candidate.closureKind,
    tone: candidate.tone,
    declaredStatus: candidate.status,
    scope: candidate.scope,
    scopeLabel: candidate.scopeLabel,
    archived: candidate.archived,
    declaredFields: declared,
    missingFields: missing,
    state,
    shape,
    statusMismatch: statusMismatchOf(candidate.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: distinctIndices.length,
    coverage: share(distinctIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), ENDING_BEAT_ROLES),
    presenceMix: mixOf(beats.map((b) => b.presence), ENDING_PRESENCES),
    turnCount: turns.length,
    landingCount: landings.length,
    tailCount: tails.length,
    falseEndingCount:
      beats.filter((b) => b.role === "false-ending").length,
    finalLineCount: finalLines.length,
    firstBeatIndex,
    lastBeatIndex,
    finalBeatRole: beats[beats.length - 1]?.role ?? null,
    firstTurnIndex: firstTurn?.sectionIndex ?? null,
    firstLandingIndex: firstLanding?.sectionIndex ?? null,
    firstLandingPosition: firstLanding
      ? positionOf(firstLanding.sectionIndex, sectionCount) : null,
    lastLandingIndex: lastLanding?.sectionIndex ?? null,
    firstTailIndex: firstTail?.sectionIndex ?? null,
    turnToLandingSections,
    turnToLandingShare: turnToLandingSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(turnToLandingSections / (sectionCount - 1)),
    turnToLandingWords,
    tailSections: firstLanding && lastBeatIndex !== null
      ? lastBeatIndex - firstLanding.sectionIndex : null,
    beatsAfterLanding: firstLanding
      ? beats.filter(
          (b) => b.sectionIndex > firstLanding.sectionIndex).length
      : 0,
    beatsAfterFinalLine: finalLines.length
      ? beats.filter((b) =>
          b.sectionIndex >
            (finalLines[0] as EndingPlacedBeat).sectionIndex).length
      : 0,
    falseEndingsAfterLanding: firstLanding
      ? beats.filter((b) => b.role === "false-ending" &&
          b.sectionIndex >= firstLanding.sectionIndex).length
      : 0,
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
      ? (Math.max(...weights) as EndingWeight) : null,
    landingWeight: firstLanding?.weight ?? null,
    weightDirection,
  };
  return {
    ...partial,
    notes: trackNotes(candidate, partial, trailingAfter),
  };
}

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface EndingSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: EndingSegmentId;
  beatCount: number;
  candidateIds: string[];
  turnCandidateIds: string[];
  landingCandidateIds: string[];
  tailCandidateIds: string[];
  roleMix: EndingMixEntry<EndingBeatRole>[];
  meanWeight: number | null;
}

export type EndingCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface EndingCooccurrence {
  candidateAId: string;
  candidateBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: EndingCooccurrenceRelation;
  /** Sections where both candidates land — rival landings sharing
   *  a scene, or one landing filed under two names. */
  landingSharedSectionIds: string[];
  /** Sections where one candidate turns while the other lands. */
  turnLandingSharedSectionIds: string[];
}

export interface EndingConcentration {
  /** Shannon entropy (nats) over per-candidate beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten candidates. */
  effectiveCandidateCount: number;
  topCandidateId: string | null;
  topShare: number;
  beatenCandidateCount: number;
}

export function endingConcentration(
  tracks: readonly EndingCandidateTrack[],
): EndingConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveCandidateCount: 0, topCandidateId: null,
      topShare: 0, beatenCandidateCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as EndingCandidateTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.candidateId.localeCompare(top.candidateId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveCandidateCount: round2(Math.exp(entropy)),
    topCandidateId: top.candidateId,
    topShare: share(top.beatCount, total),
    beatenCandidateCount: beaten.length,
  };
}

export interface EndingSpanStats {
  /** Candidates with a measurable (non-inverted) turn→landing span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

export interface EndingAnalysis {
  candidateCount: number;
  activeCandidateCount: number;
  archivedCandidateCount: number;
  sectionCount: number;
  /** Beats that landed on a known candidate and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown candidate or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: EndingCandidateTrack[];
  sectionProfiles: EndingSectionProfile[];
  /** Portfolio mixes. Closure/tone/status/scope mixes count
   *  candidates; role and presence mixes count beats; state and
   *  shape mixes count tracks. */
  roleMix: EndingMixEntry<EndingBeatRole>[];
  presenceMix: EndingMixEntry<EndingPresence>[];
  closureKindMix: EndingMixEntry<EndingClosureKind>[];
  toneMix: EndingMixEntry<EndingTone>[];
  statusMix: EndingMixEntry<EndingCandidateStatus>[];
  scopeMix: EndingMixEntry<EndingScope>[];
  stateMix: EndingMixEntry<EndingDerivedState>[];
  shapeMix: EndingMixEntry<EndingShape>[];
  /** Opening/middle/closing totals across every candidate. */
  segmentTotals: EndingSegmentProfile[];
  spanStats: EndingSpanStats;
  concentration: EndingConcentration;
  cooccurrence: EndingCooccurrence[];
  /** Declared chosen, in declaration order, whatever their beats say. */
  chosenCandidateIds: string[];
  alternateCandidateIds: string[];
  /** Landed or landed-with-tail in the beats, any declared status. */
  landedCandidateIds: string[];
  /** Chosen in the filing, not landed in the beats. */
  unlandedChosenIds: string[];
  /** Shape terminal or terminal-compact: ending and document end
   *  together. */
  terminalCandidateIds: string[];
  /** Candidates with at least one beat in the final section. */
  finalSectionCandidateIds: string[];
  /** Latest landing section among chosen candidates; null when no
   *  chosen candidate has landed. */
  chosenLastLandingIndex: number | null;
  /** Document sections after that landing — the chosen ending's
   *  trailing overhang. Null alongside chosenLastLandingIndex. */
  trailingAfterChosenLanding: number | null;
  notes: EndingDepthNote[];
}

export function analyzeEndings(
  candidates: readonly EndingCandidate[],
  beats: readonly EndingBeat[],
  sections: readonly EndingSectionRef[],
  options: AnalyzeEndingsOptions = {},
): EndingAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_ENDING_RETURN_ABSENT_SECTIONS);
  const trailingAfter = cleanThreshold(
    options.trailingSections, DEFAULT_ENDING_TRAILING_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const candidateIds = new Set(candidates.map((c) => c.id));
  const placedByCandidate = new Map<string, EndingPlacedBeat[]>();
  const notes: EndingDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !candidateIds.has(beat.candidateId)) {
      danglingBeatCount += 1;
      notes.push({
        code: "dangling-beat",
        severity: "warn",
        message: `A ${beat.role} beat for candidate "${beat.candidateId}" in section "${beat.sectionId}" points at an unknown candidate or section and was not counted.`,
        refId: beat.candidateId,
      });
      continue;
    }
    const key = endingBeatKey(beat.candidateId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: EndingPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: ENDING_SEGMENTS[
        endingSegmentOf(index, sections.length)] as EndingSegmentId,
    };
    const list = placedByCandidate.get(beat.candidateId) ?? [];
    list.push(placed);
    placedByCandidate.set(beat.candidateId, list);
  }
  const tracks = candidates.map((candidate) => buildTrack(
    candidate, placedByCandidate.get(candidate.id) ?? [], sections,
    returnAbsent, trailingAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: EndingSectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly EndingBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.candidateId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: ENDING_SEGMENTS[
          endingSegmentOf(index, sections.length)] as EndingSegmentId,
        beatCount: inSection.length,
        candidateIds: [...new Set(
          inSection.map((b) => b.candidateId))].sort(),
        turnCandidateIds: idsOf(ENDING_TURN_ROLES),
        landingCandidateIds: idsOf(ENDING_LANDING_ROLES),
        tailCandidateIds: idsOf(ENDING_TAIL_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), ENDING_BEAT_ROLES),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: EndingSegmentProfile[] = ENDING_SEGMENTS.map(
    (segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        turnCount: inSegment.filter(
          (b) => ENDING_TURN_ROLES.includes(b.role)).length,
        landingCount: inSegment.filter(
          (b) => ENDING_LANDING_ROLES.includes(b.role)).length,
        tailCount: inSegment.filter(
          (b) => ENDING_TAIL_ROLES.includes(b.role)).length,
      };
    });
  const spans = tracks
    .map((t) => t.turnToLandingSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.turnToLandingShare)
    .filter((s): s is number => s !== null);
  const medianSpan = spans.length === 0 ? null
    : spans.length % 2 === 1
      ? (spans[Math.floor(spans.length / 2)] as number)
      : round2(((spans[spans.length / 2 - 1] as number) +
          (spans[spans.length / 2] as number)) / 2);
  const cooccurrence: EndingCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as EndingCandidateTrack;
      const b = tracks[j] as EndingCandidateTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: EndingCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: EndingCandidateTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const landingShared = shared.filter((id) =>
        rolesIn(a, id).some((r) => ENDING_LANDING_ROLES.includes(r)) &&
        rolesIn(b, id).some((r) => ENDING_LANDING_ROLES.includes(r)));
      const turnLandingShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const turns = (roles: EndingBeatRole[]) =>
          roles.some((r) => ENDING_TURN_ROLES.includes(r));
        const lands = (roles: EndingBeatRole[]) =>
          roles.some((r) => ENDING_LANDING_ROLES.includes(r));
        return (turns(aRoles) && lands(bRoles)) ||
          (turns(bRoles) && lands(aRoles));
      });
      cooccurrence.push({
        candidateAId: a.candidateId,
        candidateBId: b.candidateId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        landingSharedSectionIds: landingShared,
        turnLandingSharedSectionIds: turnLandingShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.candidateAId.localeCompare(y.candidateAId) ||
    x.candidateBId.localeCompare(y.candidateBId));
  const nameCounts = new Map<string, number>();
  for (const candidate of candidates) {
    const key = endingNameKey(candidate.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} ending candidates share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  const chosenByScope = new Map<string, string[]>();
  for (const candidate of candidates) {
    if (candidate.status !== "chosen") continue;
    const key = endingScopeKey(candidate);
    const list = chosenByScope.get(key) ?? [];
    list.push(candidate.id);
    chosenByScope.set(key, list);
  }
  for (const [key, ids] of chosenByScope) {
    if (ids.length > 1) {
      const [scope, label] = key.split("\n");
      notes.push({
        code: "multiple-chosen-same-scope",
        severity: "info",
        message: `${ids.length} candidates are chosen for the same scope (${scope}${label ? ` "${label}"` : ""}): ${ids.join(", ")}. chooseEndingCandidate would demote all but one to alternate.`,
        refId: null,
      });
    }
  }
  const active = candidates.filter((c) => !c.archived);
  if (active.length > 0 &&
      !active.some((c) => c.status === "chosen")) {
    notes.push({
      code: "no-chosen-candidate",
      severity: "info",
      message: `${active.length} active ending candidate(s), none chosen yet; the landing is still an open decision.`,
      refId: null,
    });
  }
  const finalProfile = sectionProfiles[sectionProfiles.length - 1];
  if (finalProfile && finalProfile.landingCandidateIds.length >= 3) {
    notes.push({
      code: "landings-cluster-final-section",
      severity: "info",
      message: `${finalProfile.landingCandidateIds.length} candidates land in the final section; rival landings share the last scene.`,
      refId: finalProfile.sectionId,
    });
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const chosenTracks = tracks.filter(
    (t) => t.declaredStatus === "chosen");
  const chosenLandings = chosenTracks
    .map((t) => t.lastLandingIndex)
    .filter((i): i is number => i !== null);
  const chosenLastLandingIndex = chosenLandings.length
    ? Math.max(...chosenLandings) : null;
  return {
    candidateCount: candidates.length,
    activeCandidateCount: active.length,
    archivedCandidateCount: candidates.length - active.length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount,
    coverage: share(taggedSectionCount, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), ENDING_BEAT_ROLES),
    presenceMix: mixOf(allBeats.map((b) => b.presence), ENDING_PRESENCES),
    closureKindMix: mixOf(
      candidates.map((c) => c.closureKind), ENDING_CLOSURE_KINDS),
    toneMix: mixOf(candidates.map((c) => c.tone), ENDING_TONES),
    statusMix: mixOf(
      candidates.map((c) => c.status), ENDING_CANDIDATE_STATUSES),
    scopeMix: mixOf(candidates.map((c) => c.scope), ENDING_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), ENDING_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape), ENDING_SHAPES),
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
    concentration: endingConcentration(tracks),
    cooccurrence,
    chosenCandidateIds: chosenTracks.map((t) => t.candidateId),
    alternateCandidateIds: tracks
      .filter((t) => t.declaredStatus === "alternate")
      .map((t) => t.candidateId),
    landedCandidateIds: tracks
      .filter((t) => isLanded(t.state)).map((t) => t.candidateId),
    unlandedChosenIds: chosenTracks
      .filter((t) => !isLanded(t.state)).map((t) => t.candidateId),
    terminalCandidateIds: tracks
      .filter((t) => t.shape === "terminal" ||
        t.shape === "terminal-compact")
      .map((t) => t.candidateId),
    finalSectionCandidateIds: finalProfile
      ? [...finalProfile.candidateIds] : [],
    chosenLastLandingIndex,
    trailingAfterChosenLanding: chosenLastLandingIndex === null ? null
      : sections.length - 1 - chosenLastLandingIndex,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function endingTrackFor(
  analysis: EndingAnalysis,
  candidateId: string,
): EndingCandidateTrack | null {
  return analysis.tracks.find((t) => t.candidateId === candidateId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type EndingGroupBy =
  "closureKind" | "tone" | "status" | "scope" | "chapter" |
  "sectionKind";

export interface EndingGroupProfile {
  key: string;
  /** Candidates in the group (candidate-attribute groupings) or
   *  distinct candidates beaten in the group's sections
   *  (chapter/sectionKind). */
  candidateCount: number;
  sectionCount: number;
  beatCount: number;
  turnCount: number;
  landingCount: number;
  tailCount: number;
  landedCount: number;
  chosenCount: number;
  meanTurnToLandingSpan: number | null;
}

export function endingGroupProfiles(
  candidates: readonly EndingCandidate[],
  beats: readonly EndingBeat[],
  sections: readonly EndingSectionRef[],
  by: EndingGroupBy,
): EndingGroupProfile[] {
  const analysis = analyzeEndings(candidates, beats, sections);
  const groups = new Map<string, {
    candidateIds: Set<string>;
    sectionIds: Set<string>;
    beats: EndingPlacedBeat[];
    tracks: EndingCandidateTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        candidateIds: new Set(), sectionIds: new Set(),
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
        group.candidateIds.add(track.candidateId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (candidate: EndingCandidate): string =>
      by === "closureKind" ? candidate.closureKind
      : by === "tone" ? candidate.tone
      : by === "status" ? candidate.status
      : candidate.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.candidateId, t]));
    for (const candidate of candidates) {
      const group = groupFor(keyOf(candidate));
      group.candidateIds.add(candidate.id);
      const track = trackById.get(candidate.id);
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
        .map((t) => t.turnToLandingSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        candidateCount: group.candidateIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        turnCount: group.beats.filter(
          (b) => ENDING_TURN_ROLES.includes(b.role)).length,
        landingCount: group.beats.filter(
          (b) => ENDING_LANDING_ROLES.includes(b.role)).length,
        tailCount: group.beats.filter(
          (b) => ENDING_TAIL_ROLES.includes(b.role)).length,
        landedCount: group.tracks.filter(
          (t) => isLanded(t.state)).length,
        chosenCount: group.tracks.filter(
          (t) => t.declaredStatus === "chosen").length,
        meanTurnToLandingSpan: spans.length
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

export interface EndingDepthInput {
  candidates: readonly EndingCandidate[];
  beats: readonly EndingBeat[];
  sections: readonly EndingSectionRef[];
  options?: AnalyzeEndingsOptions;
}

export interface EndingDepthReport {
  headline: {
    candidateCount: number;
    activeCandidateCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    chosenCount: number;
    landedCount: number;
    unlandedChosenCount: number;
    terminalCount: number;
    medianTurnToLandingSpan: number | null;
    trailingAfterChosenLanding: number | null;
    topCandidateId: string | null;
    topShare: number;
    effectiveCandidateCount: number;
  };
  analysis: EndingAnalysis;
  byClosureKind: EndingGroupProfile[];
  byStatus: EndingGroupProfile[];
  byChapter: EndingGroupProfile[];
  notes: EndingDepthNote[];
}

export function buildEndingDepthReport(
  input: EndingDepthInput,
): EndingDepthReport {
  const analysis = analyzeEndings(
    input.candidates, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      candidateCount: analysis.candidateCount,
      activeCandidateCount: analysis.activeCandidateCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      chosenCount: analysis.chosenCandidateIds.length,
      landedCount: analysis.landedCandidateIds.length,
      unlandedChosenCount: analysis.unlandedChosenIds.length,
      terminalCount: analysis.terminalCandidateIds.length,
      medianTurnToLandingSpan: analysis.spanStats.medianSpan,
      trailingAfterChosenLanding: analysis.trailingAfterChosenLanding,
      topCandidateId: analysis.concentration.topCandidateId,
      topShare: analysis.concentration.topShare,
      effectiveCandidateCount:
        analysis.concentration.effectiveCandidateCount,
    },
    analysis,
    byClosureKind: endingGroupProfiles(
      input.candidates, input.beats, input.sections, "closureKind"),
    byStatus: endingGroupProfiles(
      input.candidates, input.beats, input.sections, "status"),
    byChapter: endingGroupProfiles(
      input.candidates, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface EndingTrackDelta {
  candidateId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: EndingDerivedState;
  stateAfter: EndingDerivedState;
  stateChanged: boolean;
  shapeBefore: EndingShape;
  shapeAfter: EndingShape;
  shapeChanged: boolean;
  statusBefore: EndingCandidateStatus;
  statusAfter: EndingCandidateStatus;
  statusChanged: boolean;
  turnToLandingBefore: number | null;
  turnToLandingAfter: number | null;
}

export interface EndingAnalysisComparison {
  /** Candidates present in both snapshots, largest absolute beat
   *  change first. */
  deltas: EndingTrackDelta[];
  addedCandidateIds: string[];
  removedCandidateIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  chosenCountBefore: number;
  chosenCountAfter: number;
  landedCountBefore: number;
  landedCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or the
 *  draft where the alternate was chosen instead). Pure arithmetic
 *  on the derivations; neither snapshot is the standard. */
export function compareEndingAnalyses(
  before: EndingAnalysis,
  after: EndingAnalysis,
): EndingAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.candidateId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.candidateId, t]));
  const deltas: EndingTrackDelta[] = [];
  for (const [candidateId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(candidateId);
    if (!beforeTrack) continue;
    deltas.push({
      candidateId,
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
      statusBefore: beforeTrack.declaredStatus,
      statusAfter: afterTrack.declaredStatus,
      statusChanged:
        beforeTrack.declaredStatus !== afterTrack.declaredStatus,
      turnToLandingBefore: beforeTrack.turnToLandingSections,
      turnToLandingAfter: afterTrack.turnToLandingSections,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.candidateId.localeCompare(b.candidateId));
  return {
    deltas,
    addedCandidateIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedCandidateIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    chosenCountBefore: before.chosenCandidateIds.length,
    chosenCountAfter: after.chosenCandidateIds.length,
    landedCountBefore: before.landedCandidateIds.length,
    landedCountAfter: after.landedCandidateIds.length,
  };
}
