// VersoPad wave25 lane3 — opening story depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like endingDepth.ts / foreshadowDepth.ts /
// arcDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists opening
// candidates and beats and owns undo; views render these
// derivations.
//
// An opening candidate here is a writer-declared ENTRY DESIGN: how
// the document (or a storyline, character, episode, song) might
// begin — its entry kind, tone, opening question, opening image,
// first line, the ordinary world it starts from, what disrupts it,
// and the promise it makes the reader — plus writer-tagged beats
// recording where its opening movement actually sits in the draft:
// first line/image, protagonist/world/relationship/antagonist
// introductions, ordinary world, disruption, inciting incident,
// question raised, stakes, promise planted, threshold crossing,
// first choice, chapter hook. Several candidates may coexist; one
// per scope may be chosen, the rest stay readable as alternates.
// Nothing is inferred from manuscript text: the first scene is not
// an inciting incident here until the writer tags it, and a first
// line is a first line because the writer says so, not because it
// sits at the top.
//
// Deliberately distinct from its neighbours:
//   - screenplay/openingDepth.ts MEASURES a parsed script's opening
//     window (elements, speakers, marker matches in the text). This
//     module never reads text: it records the writer's declared
//     entry designs for any document kind and where the writer
//     tagged their beats. A screenplay opening can be filed here
//     too, but nothing is extracted from the script to file it.
//   - endingDepth.ts is the mirror at the other end: closing
//     designs, landing beats, trailing overhang. An opening
//     candidate may link the ending it sets up (linkedEndingIds —
//     a circular opening/closing pair is one such link), but the
//     two modules keep separate records and neither reads the
//     other's.
//   - foreshadowDepth.ts tracks promises pointing FORWARD at a
//     payoff. A promise-planted beat here is where the opening
//     makes its contract; the promise's later life is
//     foreshadowDepth's (linkedForeshadowIds records the overlap).
//   - arcDepth.ts tracks a character's change across the document.
//     An opening scoped to a character records how that arc is
//     entered, not the arc; linkedArcIds records the overlap.
//   - novelDepth.ts subplots are parallel storylines with their
//     own beats and statuses. An opening candidate scoped to a
//     storyline is that storyline's entry design, not the
//     storyline.
//
// Descriptive, never graded, and deliberately no composite
// "opening score" or "hook strength": a slow ordinary-world
// opening that ignites three sections in, a cold open that ignites
// before anyone is grounded, a prologue whose beats sit ahead of
// chapter one, and a discarded flashforward kept for reference are
// all structures. Each candidate gets separate, inspectable
// derivations — declared shape, beat roles, grounding-to-ignition
// span, lead-in sections before its first beat, presence and
// weight movement, gaps and runs — and the portfolio gets
// entry-kind/tone/status/scope mixes, span statistics, segment
// balance, co-occurrence, and concentration. No entry kind, tone,
// or shape is presented as better than another; "chosen" is the
// writer's filing decision, not a verdict this module reaches.
//
// Heuristics, stated plainly: beat roles fall into entry /
// grounding / ignition groups (see OPENING_STORY_ENTRY_ROLES and
// friends) and the derived state is read off which groups are
// present; shapes use documented thresholds over section positions
// (see classifyOpeningStoryShape); segment balance splits sections
// into opening/middle/closing thirds by count; concentration is
// Shannon entropy over beat shares with the effective candidate
// count exp(H) beside it; word spans are reported only when every
// section carries a word count, so a partial count never silently
// reweights the document. Presence (on-page/implied/off-page/
// reported) and weight are writer judgements recorded per beat,
// never measured from the text. Section order is the order the
// caller supplies (draft order); an alternate opening drafted
// mid-document, or beats before a first line, are described as
// exactly that, since prologues, frames, and non-linear telling
// may intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store opening data for locked private documents.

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

export interface OpeningStoryDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Candidate/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface OpeningStoryVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** How the candidate enters the story. Closed vocabulary so mixes
 *  are comparable; "unspecified" is a legitimate declaration, not a
 *  missing one. No kind ranks above another — a cold open and a
 *  slow ordinary-world entry are different contracts with the
 *  reader. */
export const OPENING_STORY_ENTRY_KINDS = [
  "in-medias-res", "cold-open", "prologue", "frame", "flashforward",
  "flashback", "ordinary-world", "direct-address", "ensemble",
  "unspecified",
] as const;
export type OpeningStoryEntryKind =
  (typeof OPENING_STORY_ENTRY_KINDS)[number];

export const OPENING_STORY_ENTRY_KIND_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryEntryKind>[] = [
  { id: "in-medias-res", name: "In medias res",
    description: "Opens mid-action or mid-crisis; the grounding is owed to the reader afterwards." },
  { id: "cold-open", name: "Cold open",
    description: "A self-contained opening scene before the main entry — the teaser before the title." },
  { id: "prologue", name: "Prologue",
    description: "A separated front section, set apart in time, place, or voice from chapter one." },
  { id: "frame", name: "Frame",
    description: "An outer telling situation opens first; the story proper is nested inside it." },
  { id: "flashforward", name: "Flashforward",
    description: "Opens at a later point — the end, the aftermath — then returns to the start." },
  { id: "flashback", name: "Flashback",
    description: "Opens in an earlier time than the main line; the past is the doorway in." },
  { id: "ordinary-world", name: "Ordinary world",
    description: "Opens in the protagonist's normal life, before anything disrupts it." },
  { id: "direct-address", name: "Direct address",
    description: "A voice speaks to the reader first — confession, warning, invitation, boast." },
  { id: "ensemble", name: "Ensemble",
    description: "Several threads or people are introduced in turn before any one line takes over." },
  { id: "unspecified", name: "Unspecified",
    description: "A candidate is declared, entry kind not recorded. It still counts." },
];

export function openingStoryEntryKindById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryEntryKind> | null {
  return OPENING_STORY_ENTRY_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The feeling the entry is built to strike first. Recorded
 *  separately from entry kind: a prologue can be comic, a cold
 *  open quiet. */
export const OPENING_STORY_TONES = [
  "urgent", "ominous", "wondrous", "intimate", "comic", "epic",
  "quiet", "unsettling", "bleak", "unspecified",
] as const;
export type OpeningStoryTone = (typeof OPENING_STORY_TONES)[number];

export const OPENING_STORY_TONE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryTone>[] = [
  { id: "urgent", name: "Urgent",
    description: "Something is already happening and cannot wait; the first note is pressure." },
  { id: "ominous", name: "Ominous",
    description: "A threat is felt before it is named; dread arrives ahead of its cause." },
  { id: "wondrous", name: "Wondrous",
    description: "The world's strangeness or beauty is the first thing offered." },
  { id: "intimate", name: "Intimate",
    description: "Close to one person's interior life from the first lines." },
  { id: "comic", name: "Comic",
    description: "The first note is a laugh, a voice with its tongue in its cheek." },
  { id: "epic", name: "Epic",
    description: "Scale first: a world, an age, a war, a lineage in wide shot." },
  { id: "quiet", name: "Quiet",
    description: "A small opening gesture instead of a bang: a kettle, a road, a routine." },
  { id: "unsettling", name: "Unsettling",
    description: "Something is wrong in the first frame and the story lets it stay wrong." },
  { id: "bleak", name: "Bleak",
    description: "No consolation in the first frame; the world closes over the characters early." },
  { id: "unspecified", name: "Unspecified",
    description: "Tone not recorded; the beats speak for themselves." },
];

export function openingStoryToneById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryTone> | null {
  return OPENING_STORY_TONE_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the candidate. This is
 *  the writer's word, kept beside — never overwritten by — the
 *  state derived from beats; a candidate declared "chosen" with no
 *  ignition beat is reported as exactly that mismatch, for the
 *  writer to settle. Choosing never deletes the alternates. */
export const OPENING_STORY_CANDIDATE_STATUSES = [
  "planned", "drafting", "chosen", "alternate", "discarded",
  "unspecified",
] as const;
export type OpeningStoryCandidateStatus =
  (typeof OPENING_STORY_CANDIDATE_STATUSES)[number];

export const OPENING_STORY_CANDIDATE_STATUS_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryCandidateStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) drafting its beats." },
  { id: "drafting", name: "Drafting",
    description: "Beats are being placed; the candidate is in play." },
  { id: "chosen", name: "Chosen",
    description: "The opening the writer currently means to enter with, for its scope." },
  { id: "alternate", name: "Alternate",
    description: "A kept alternative: not chosen, not discarded, readable beside the chosen one." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function openingStoryCandidateStatusById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryCandidateStatus> | null {
  return OPENING_STORY_CANDIDATE_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** What the candidate is the opening OF. One chosen candidate per
 *  scope (scope kind + scope label) is the filing convention
 *  chooseOpeningStoryCandidate maintains; a document opening and a
 *  character opening can both be chosen at once. */
export const OPENING_STORY_SCOPES = [
  "document", "storyline", "character", "relationship", "episode",
  "song", "unspecified",
] as const;
export type OpeningStoryScope = (typeof OPENING_STORY_SCOPES)[number];

export const OPENING_STORY_SCOPE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryScope>[] = [
  { id: "document", name: "Document",
    description: "The opening of the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "The entry of one plotline inside the piece; name it in the scope label." },
  { id: "character", name: "Character",
    description: "How one character is first met, wherever in the document that happens." },
  { id: "relationship", name: "Relationship",
    description: "How a pairing, rivalry, or bond is first established." },
  { id: "episode", name: "Episode",
    description: "The opening of one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "How a song enters: first line, intro, first image, silence before." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the candidate still counts." },
];

export function openingStoryScopeById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryScope> | null {
  return OPENING_STORY_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the opening movement, in
 *  canonical entry order (the order beats sort by inside one
 *  section). A candidate need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template. */
export const OPENING_STORY_BEAT_ROLES = [
  "first-line", "first-image", "protagonist-introduction",
  "world-establishment", "ordinary-world", "relationship-introduction",
  "antagonist-introduction", "disruption", "inciting-incident",
  "question-raised", "stakes-established", "promise-planted",
  "threshold-crossing", "first-choice", "chapter-hook", "unspecified",
] as const;
export type OpeningStoryBeatRole =
  (typeof OPENING_STORY_BEAT_ROLES)[number];

export const OPENING_STORY_BEAT_ROLE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryBeatRole>[] = [
  { id: "first-line", name: "First line",
    description: "The first line, spoken or written; the words the document opens on." },
  { id: "first-image", name: "First image",
    description: "The first picture the reader is given to hold." },
  { id: "protagonist-introduction", name: "Protagonist introduction",
    description: "The central figure is met — in action, in voice, or in others' eyes." },
  { id: "world-establishment", name: "World establishment",
    description: "Place, period, rules, or weather of the story's world are set down." },
  { id: "ordinary-world", name: "Ordinary world",
    description: "Normal life as it runs before the disruption: routine, work, home." },
  { id: "relationship-introduction", name: "Relationship introduction",
    description: "A bond, rivalry, or debt between people is first established." },
  { id: "antagonist-introduction", name: "Antagonist introduction",
    description: "The opposing force is met, named, or first felt." },
  { id: "disruption", name: "Disruption",
    description: "Something breaks the ordinary run of things, before it becomes the story's engine." },
  { id: "inciting-incident", name: "Inciting incident",
    description: "The event the story proper starts from; after this, going back is not an option." },
  { id: "question-raised", name: "Question raised",
    description: "The opening question is posed, in the text or in the reader's mind by design." },
  { id: "stakes-established", name: "Stakes established",
    description: "What can be lost, and why it matters, is put on the table." },
  { id: "promise-planted", name: "Promise planted",
    description: "The contract is made: a plant, a genre signal, a mystery owed an answer." },
  { id: "threshold-crossing", name: "Threshold crossing",
    description: "The protagonist leaves the ordinary world, literally or by decision." },
  { id: "first-choice", name: "First choice",
    description: "The first decision that commits the protagonist to the story's direction." },
  { id: "chapter-hook", name: "Chapter hook",
    description: "The opening movement ends on a turn that pulls into what follows." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this opening, role not recorded." },
];

export function openingStoryBeatRoleById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryBeatRole> | null {
  return OPENING_STORY_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that are the entry itself: the first words, the first
 *  picture. */
export const OPENING_STORY_ENTRY_ROLES: readonly OpeningStoryBeatRole[] = [
  "first-line", "first-image",
];
/** Roles that ground the reader: who, where, what normal looks
 *  like, who stands against whom. */
export const OPENING_STORY_GROUNDING_ROLES:
  readonly OpeningStoryBeatRole[] = [
    "protagonist-introduction", "world-establishment",
    "ordinary-world", "relationship-introduction",
    "antagonist-introduction",
  ];
/** Roles that ignite the story: the break, the question, the
 *  stakes, the crossing, the hook. */
export const OPENING_STORY_IGNITION_ROLES:
  readonly OpeningStoryBeatRole[] = [
    "disruption", "inciting-incident", "question-raised",
    "stakes-established", "promise-planted", "threshold-crossing",
    "first-choice", "chapter-hook",
  ];

/** How a beat reaches the reader. An opening can ignite off-page —
 *  the letter already read, the town already burned — and that is
 *  a structure, not an absence. */
export const OPENING_STORY_PRESENCES = [
  "on-page", "implied", "off-page", "reported", "unspecified",
] as const;
export type OpeningStoryPresence =
  (typeof OPENING_STORY_PRESENCES)[number];

export const OPENING_STORY_PRESENCE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryPresence>[] = [
  { id: "on-page", name: "On page",
    description: "Shown directly: the scene, image, or line is in the text." },
  { id: "implied", name: "Implied",
    description: "Not shown, but the text points at it clearly enough to infer." },
  { id: "off-page", name: "Off page",
    description: "Deliberately withheld: it happened, or not, where the reader cannot see." },
  { id: "reported", name: "Reported",
    description: "Reached second-hand: a letter, a rumour, a narrator summarising earlier." },
  { id: "unspecified", name: "Unspecified",
    description: "Presence not recorded." },
];

export function openingStoryPresenceById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryPresence> | null {
  return OPENING_STORY_PRESENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the opening movement. */
export type OpeningStoryWeight = 1 | 2 | 3;
export const OPENING_STORY_WEIGHTS: readonly OpeningStoryWeight[] = [1, 2, 3];

export const OPENING_STORY_WEIGHT_DEFS: readonly {
  weight: OpeningStoryWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: an echo, a grace note, a small establishing detail." },
  { weight: 2, name: "Standard",
    description: "A working beat of the opening movement." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the opening stands or falls on." },
];

export function clampOpeningStoryWeight(
  raw: unknown,
): OpeningStoryWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_OPENING_STORY_CANDIDATES = 200;
export const MAX_OPENING_STORY_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_OPENING_STORY_RETURN_ABSENT_SECTIONS = 2;
/** Lead-in sections before a chosen candidate's first beat before
 *  the lead-in is noted. A description threshold, not a deadline:
 *  prologues and frames live in lead-in sections on purpose, but
 *  they are beats, so they close the gap themselves. */
export const DEFAULT_OPENING_STORY_LEAD_IN_SECTIONS = 2;

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

export interface OpeningStoryCandidate {
  id: string;
  /** Writer's name for the candidate ("The harbour bell, already
   *  ringing", "She reads the letter first"). */
  name: string;
  entryKind: OpeningStoryEntryKind;
  tone: OpeningStoryTone;
  /** Writer's declared filing state; see
   *  OPENING_STORY_CANDIDATE_STATUSES. */
  status: OpeningStoryCandidateStatus;
  scope: OpeningStoryScope;
  /** Which storyline/character/… the scope names; "" for the
   *  document as a whole or when unrecorded. Part of the scope
   *  identity chooseOpeningStoryCandidate demotes within. */
  scopeLabel: string;
  /** The question this opening raises, in the writer's words. */
  openingQuestion: string;
  /** The opening image the writer is aiming at, in words. */
  openingImage: string;
  /** The intended first line, when one exists. Declared here,
   *  placed by a first-line beat; the two are reported beside each
   *  other, never merged. */
  firstLine: string;
  /** Normal life as the opening finds it, before the break. */
  ordinaryWorld: string;
  /** What breaks the ordinary run of things. */
  whatDisrupts: string;
  /** The contract this opening makes with the reader, in the
   *  writer's words — the promise the rest of the piece owes. */
  promiseToReader: string;
  /** The feeling the writer wants struck first, in their words.
   *  Kept separate from `tone` so the gap between label and intent
   *  stays visible. */
  intendedFeeling: string;
  /** Free notes: why this candidate, what must not be said outright. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque link to the voice/character with the first word. */
  firstVoiceId: string | null;
  /** Opaque links to codex entities / character records the
   *  opening introduces or concerns. */
  linkedCharacterIds: string[];
  /** Opaque links to themeDepth themes the opening first sounds. */
  linkedThemeIds: string[];
  /** Opaque links to foreshadowDepth promises this opening plants. */
  linkedForeshadowIds: string[];
  /** Opaque links to arcDepth character arcs this opening enters. */
  linkedArcIds: string[];
  /** Opaque links to endingDepth candidates this opening sets up
   *  (a circular pair links its closing counterpart here). */
  linkedEndingIds: string[];
  /** Retired candidates stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not a
 *  grade — a planned candidate may legitimately declare almost
 *  nothing beyond its name. */
export const OPENING_STORY_DECLARED_FIELDS = [
  "entryKind", "tone", "status", "scope", "openingQuestion",
  "openingImage", "firstLine", "ordinaryWorld", "whatDisrupts",
  "promiseToReader", "intendedFeeling", "notes", "links",
] as const;
export type OpeningStoryDeclaredField =
  (typeof OPENING_STORY_DECLARED_FIELDS)[number];

export const openingStoryNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/** Identity of a candidate's scope for chosen-demotion and
 *  multiple-chosen detection: scope kind + normalised label. */
export const openingStoryScopeKey = (
  candidate: Pick<OpeningStoryCandidate, "scope" | "scopeLabel">,
): string =>
  `${candidate.scope}\n${openingStoryNameKey(candidate.scopeLabel)}`;

export function sanitizeOpeningStoryCandidate(
  raw: unknown,
): OpeningStoryCandidate | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    entryKind: pickVocab(
      raw.entryKind, OPENING_STORY_ENTRY_KINDS, "unspecified"),
    tone: pickVocab(raw.tone, OPENING_STORY_TONES, "unspecified"),
    status: pickVocab(
      raw.status, OPENING_STORY_CANDIDATE_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, OPENING_STORY_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    openingQuestion: cleanText(raw.openingQuestion, 1000),
    openingImage: cleanText(raw.openingImage, 1000),
    firstLine: cleanText(raw.firstLine, 1000),
    ordinaryWorld: cleanText(raw.ordinaryWorld, 1000),
    whatDisrupts: cleanText(raw.whatDisrupts, 1000),
    promiseToReader: cleanText(raw.promiseToReader, 1000),
    intendedFeeling: cleanText(raw.intendedFeeling, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    firstVoiceId: cleanId(raw.firstVoiceId) || null,
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_OPENING_STORY_LINKS),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_OPENING_STORY_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_OPENING_STORY_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_OPENING_STORY_LINKS),
    linkedEndingIds: cleanIdList(
      raw.linkedEndingIds, MAX_OPENING_STORY_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at
 *  MAX_OPENING_STORY_CANDIDATES. */
export function sanitizeOpeningStoryCandidates(
  raw: unknown,
): OpeningStoryCandidate[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, OpeningStoryCandidate>();
  for (const item of raw) {
    const candidate = sanitizeOpeningStoryCandidate(item);
    if (!candidate) continue;
    byId.delete(candidate.id);
    byId.set(candidate.id, candidate);
  }
  return [...byId.values()].slice(0, MAX_OPENING_STORY_CANDIDATES);
}

export interface OpeningStoryUpsertResult {
  ok: boolean;
  candidates: OpeningStoryCandidate[];
}

/** Pure upsert: replaces any candidate with the same id (moving it
 *  to the end), appends otherwise. Invalid input is a no-op with
 *  ok=false; the input list is never mutated. Upserting does not
 *  demote other chosen candidates — that is
 *  chooseOpeningStoryCandidate's explicit job, so an import can
 *  carry two chosen records and have the analysis describe them. */
export function upsertOpeningStoryCandidate(
  candidates: readonly OpeningStoryCandidate[],
  raw: unknown,
): OpeningStoryUpsertResult {
  const candidate = sanitizeOpeningStoryCandidate(raw);
  if (!candidate) return { ok: false, candidates: [...candidates] };
  const rest = candidates.filter((c) => c.id !== candidate.id);
  return {
    ok: true,
    candidates: [...rest, candidate].slice(-MAX_OPENING_STORY_CANDIDATES),
  };
}

export function removeOpeningStoryCandidate(
  candidates: readonly OpeningStoryCandidate[],
  id: string,
): OpeningStoryCandidate[] {
  return candidates.filter((c) => c.id !== id);
}

export function openingStoryCandidateById(
  candidates: readonly OpeningStoryCandidate[],
  id: string,
): OpeningStoryCandidate | null {
  return candidates.find((c) => c.id === id) ?? null;
}

export interface OpeningStoryChooseResult {
  ok: boolean;
  candidates: OpeningStoryCandidate[];
  /** Previously chosen candidates in the same scope, demoted to
   *  "alternate" — kept, never deleted. */
  demotedIds: string[];
}

/** Choose a candidate for its scope: it becomes "chosen" (and
 *  un-archived, since a chosen opening filed away is a
 *  contradiction the writer just resolved), and any other chosen
 *  candidate in the same scope becomes "alternate". Chosen
 *  candidates in other scopes are untouched. Unknown id is a no-op
 *  with ok=false; the input list is never mutated. */
export function chooseOpeningStoryCandidate(
  candidates: readonly OpeningStoryCandidate[],
  id: string,
): OpeningStoryChooseResult {
  const target = openingStoryCandidateById(candidates, id);
  if (!target) {
    return { ok: false, candidates: [...candidates], demotedIds: [] };
  }
  const key = openingStoryScopeKey(target);
  const demotedIds: string[] = [];
  const next = candidates.map((c) => {
    if (c.id === id) {
      return { ...c, status: "chosen" as OpeningStoryCandidateStatus,
        archived: false };
    }
    if (c.status === "chosen" && openingStoryScopeKey(c) === key) {
      demotedIds.push(c.id);
      return { ...c, status: "alternate" as OpeningStoryCandidateStatus };
    }
    return c;
  });
  return { ok: true, candidates: next, demotedIds };
}

/** Set a candidate's declared status. Setting "chosen" goes
 *  through chooseOpeningStoryCandidate, so same-scope demotion is
 *  never skipped by accident. Unknown id / invalid status:
 *  ok=false. */
export function setOpeningStoryCandidateStatus(
  candidates: readonly OpeningStoryCandidate[],
  id: string,
  status: OpeningStoryCandidateStatus,
): OpeningStoryChooseResult {
  if (!(OPENING_STORY_CANDIDATE_STATUSES as readonly string[])
    .includes(status)) {
    return { ok: false, candidates: [...candidates], demotedIds: [] };
  }
  if (status === "chosen") return chooseOpeningStoryCandidate(candidates, id);
  if (!openingStoryCandidateById(candidates, id)) {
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
 *  list or the first-voice link being present. */
export function openingStoryDeclaredFields(
  candidate: OpeningStoryCandidate,
): {
  declared: OpeningStoryDeclaredField[];
  missing: OpeningStoryDeclaredField[];
} {
  const present: Record<OpeningStoryDeclaredField, boolean> = {
    entryKind: candidate.entryKind !== "unspecified",
    tone: candidate.tone !== "unspecified",
    status: candidate.status !== "unspecified",
    scope: candidate.scope !== "unspecified",
    openingQuestion: candidate.openingQuestion.length > 0,
    openingImage: candidate.openingImage.length > 0,
    firstLine: candidate.firstLine.length > 0,
    ordinaryWorld: candidate.ordinaryWorld.length > 0,
    whatDisrupts: candidate.whatDisrupts.length > 0,
    promiseToReader: candidate.promiseToReader.length > 0,
    intendedFeeling: candidate.intendedFeeling.length > 0,
    notes: candidate.notes.length > 0,
    links: candidate.linkedCharacterIds.length +
      candidate.linkedThemeIds.length +
      candidate.linkedForeshadowIds.length +
      candidate.linkedArcIds.length +
      candidate.linkedEndingIds.length > 0 ||
      candidate.firstVoiceId !== null,
  };
  const declared: OpeningStoryDeclaredField[] = [];
  const missing: OpeningStoryDeclaredField[] = [];
  for (const field of OPENING_STORY_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  opening question/image, first line, ordinary world, what
 *  disrupts, promise, and intended feeling. Empty query returns
 *  every candidate. */
export function searchOpeningStoryCandidates(
  candidates: readonly OpeningStoryCandidate[],
  query: string,
): OpeningStoryCandidate[] {
  const needle = openingStoryNameKey(query);
  if (!needle) return [...candidates];
  return candidates.filter((c) =>
    [c.name, c.scopeLabel, c.openingQuestion, c.openingImage,
      c.firstLine, c.ordinaryWorld, c.whatDisrupts, c.promiseToReader,
      c.intendedFeeling]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface OpeningStorySectionRef {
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

export function sanitizeOpeningStorySection(
  raw: unknown,
): OpeningStorySectionRef | null {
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

export interface SanitizedOpeningStorySections {
  sections: OpeningStorySectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeOpeningStorySections(
  raw: unknown,
): SanitizedOpeningStorySections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: OpeningStorySectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeOpeningStorySection(item);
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
export function openingStorySectionsFromSections(
  raw: readonly unknown[],
): OpeningStorySectionRef[] {
  return sanitizeOpeningStorySections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged opening beats in a section)                    */
/* ------------------------------------------------------------------ */

export interface OpeningStoryBeat {
  candidateId: string;
  sectionId: string;
  role: OpeningStoryBeatRole;
  presence: OpeningStoryPresence;
  weight: OpeningStoryWeight;
  /** Writer's note on what this beat does. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeOpeningStoryBeat(
  raw: unknown,
): OpeningStoryBeat | null {
  if (!isRecord(raw)) return null;
  const candidateId = cleanId(raw.candidateId);
  const sectionId = cleanId(raw.sectionId);
  if (!candidateId || !sectionId) return null;
  return {
    candidateId,
    sectionId,
    role: pickVocab(raw.role, OPENING_STORY_BEAT_ROLES, "unspecified"),
    presence: pickVocab(
      raw.presence, OPENING_STORY_PRESENCES, "unspecified"),
    weight: clampOpeningStoryWeight(raw.weight) ?? 2,
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const openingStoryBeatKey = (
  candidateId: string, sectionId: string, role: OpeningStoryBeatRole,
): string => `${candidateId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeOpeningStoryBeats(raw: unknown): OpeningStoryBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, OpeningStoryBeat>();
  for (const item of raw) {
    const beat = sanitizeOpeningStoryBeat(item);
    if (!beat) continue;
    const key = openingStoryBeatKey(
      beat.candidateId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface OpeningStoryBeatUpsertResult {
  ok: boolean;
  beats: OpeningStoryBeat[];
}

export function upsertOpeningStoryBeat(
  beats: readonly OpeningStoryBeat[],
  raw: unknown,
): OpeningStoryBeatUpsertResult {
  const beat = sanitizeOpeningStoryBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = openingStoryBeatKey(beat.candidateId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => openingStoryBeatKey(b.candidateId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeOpeningStoryBeat(
  beats: readonly OpeningStoryBeat[],
  candidateId: string,
  sectionId: string,
  role: OpeningStoryBeatRole,
): OpeningStoryBeat[] {
  const key = openingStoryBeatKey(candidateId, sectionId, role);
  return beats.filter(
    (b) => openingStoryBeatKey(b.candidateId, b.sectionId, b.role) !== key);
}

export function openingStoryBeatFor(
  beats: readonly OpeningStoryBeat[],
  candidateId: string,
  sectionId: string,
  role: OpeningStoryBeatRole,
): OpeningStoryBeat | null {
  return beats.find((b) => b.candidateId === candidateId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function openingStoryBeatsForCandidate(
  beats: readonly OpeningStoryBeat[],
  candidateId: string,
): OpeningStoryBeat[] {
  return beats.filter((b) => b.candidateId === candidateId);
}

export function openingStoryBeatsForSection(
  beats: readonly OpeningStoryBeat[],
  sectionId: string,
): OpeningStoryBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedOpeningStoryBeats {
  beats: OpeningStoryBeat[];
  /** Beats dropped because their candidate or section is unknown. */
  dropped: OpeningStoryBeat[];
}

/** Drop beats pointing at unknown candidates/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneOpeningStoryBeats(
  beats: readonly OpeningStoryBeat[],
  candidates: readonly OpeningStoryCandidate[],
  sections: readonly OpeningStorySectionRef[],
): PrunedOpeningStoryBeats {
  const candidateIds = new Set(candidates.map((c) => c.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: OpeningStoryBeat[] = [];
  const dropped: OpeningStoryBeat[] = [];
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
 *  never merged into it. "Launched" needs grounding AND ignition;
 *  an entry beat alone, or ignition with nobody grounded yet, are
 *  their own states, not failed launches. */
export type OpeningStoryDerivedState =
  | "unplaced"
  | "touched"
  | "entered-only"
  | "grounded-unignited"
  | "ignited-ungrounded"
  | "launched";

export const OPENING_STORY_DERIVED_STATES:
  readonly OpeningStoryDerivedState[] = [
    "unplaced", "touched", "entered-only", "grounded-unignited",
    "ignited-ungrounded", "launched",
  ];

export const OPENING_STORY_DERIVED_STATE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats anywhere yet." },
  { id: "touched", name: "Touched",
    description: "Beats exist but none enter, ground, or ignite the opening — roles are unrecorded so far." },
  { id: "entered-only", name: "Entered only",
    description: "A first line or first image is placed, with no grounding or ignition recorded yet." },
  { id: "grounded-unignited", name: "Grounded, unignited",
    description: "Who, where, or what normal looks like is placed, with no disruption, question, or crossing recorded — the ordinary world still stands." },
  { id: "ignited-ungrounded", name: "Ignited, ungrounded",
    description: "Disruption, inciting incident, question, stakes, promise, crossing, choice, or hook is placed with no grounding recorded — a cold open may intend exactly this." },
  { id: "launched", name: "Launched",
    description: "Grounding and ignition are both placed; the opening movement is complete in the record, wherever its entry beats sit." },
];

export function openingStoryDerivedStateById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryDerivedState> | null {
  return OPENING_STORY_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveOpeningStoryState(roles: {
  hasEntry: boolean;
  hasGrounding: boolean;
  hasIgnition: boolean;
  beatCount: number;
}): OpeningStoryDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasGrounding && roles.hasIgnition) return "launched";
  if (roles.hasIgnition) return "ignited-ungrounded";
  if (roles.hasGrounding) return "grounded-unignited";
  if (roles.hasEntry) return "entered-only";
  return "touched";
}

/** Where a candidate's opening movement sits in the document.
 *  Thresholds, stated plainly, in precedence order: no beats is
 *  unplaced; a first beat in the opening section spanning at most
 *  three sections (first-to-last ≤ 2) is initial-compact; any
 *  other first beat in the opening section is initial; a first
 *  beat within the first three sections is near-initial; a span
 *  covering at least half the document's section range is
 *  scattered; anything else is named by the third its first beat
 *  falls in. Span share is reported beside the shape, so an
 *  initial candidate that also sprawls is still visible as such. */
export type OpeningStoryShape =
  | "unplaced" | "initial-compact" | "initial" | "near-initial"
  | "opening" | "mid-document" | "closing" | "scattered";

export const OPENING_STORY_SHAPES: readonly OpeningStoryShape[] = [
  "unplaced", "initial-compact", "initial", "near-initial",
  "opening", "mid-document", "closing", "scattered",
];

export const OPENING_STORY_SHAPE_DEFS:
  readonly OpeningStoryVocabDef<OpeningStoryShape>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats placed anywhere yet." },
  { id: "initial-compact", name: "Initial, compact",
    description: "The whole opening movement fits in the first three sections and starts in the first one." },
  { id: "initial", name: "Initial",
    description: "The first beat is in the opening section; the opening and the document begin together." },
  { id: "near-initial", name: "Near-initial",
    description: "The first beat falls within the first three sections; a short lead-in precedes the opening movement." },
  { id: "opening", name: "Opening",
    description: "The first beat falls in the opening third, after the near-initial window." },
  { id: "mid-document", name: "Mid-document",
    description: "The first beat falls in the middle third — a late entry, a nested tale, or beats still to move." },
  { id: "closing", name: "Closing",
    description: "The opening movement sits in the closing third — a flashback entry drafted at the end, or an alternate kept there." },
  { id: "scattered", name: "Scattered",
    description: "Beats span at least half the document without starting at its head — an opening threaded through the piece, or one still being gathered." },
];

export function openingStoryShapeById(
  id: string,
): OpeningStoryVocabDef<OpeningStoryShape> | null {
  return OPENING_STORY_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export interface OpeningStoryShapeInput {
  sectionCount: number;
  /** Section indices of the candidate's beats, any order. */
  beatIndices: readonly number[];
}

export function classifyOpeningStoryShape(
  input: OpeningStoryShapeInput,
): OpeningStoryShape {
  const { sectionCount } = input;
  if (input.beatIndices.length === 0 || sectionCount <= 0) {
    return "unplaced";
  }
  const first = Math.min(...input.beatIndices);
  const last = Math.max(...input.beatIndices);
  const span = last - first;
  if (first <= 0) {
    return span <= 2 ? "initial-compact" : "initial";
  }
  if (first <= 2) return "near-initial";
  const spanShare = sectionCount <= 1 ? 0 : span / (sectionCount - 1);
  if (spanShare >= 0.5) return "scattered";
  const segment = openingStorySegmentOf(first, sectionCount);
  return segment === 0 ? "opening"
    : segment === 1 ? "mid-document" : "closing";
}

export type OpeningStorySegmentId = "opening" | "middle" | "closing";
export const OPENING_STORY_SEGMENTS: readonly OpeningStorySegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third (by section count) an index falls in. */
export const openingStorySegmentOf = (
  index: number, sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0 || index <= 0) return 0;
  return Math.min(2, Math.floor((index * 3) / sectionCount)) as 0 | 1 | 2;
};

export interface OpeningStoryMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): OpeningStoryMixEntry<T>[] => {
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
 *  (first-line before first-image before … before chapter-hook). */
const ROLE_RANK = new Map<OpeningStoryBeatRole, number>(
  OPENING_STORY_BEAT_ROLES.map((role, i) => [role, i]));

export interface OpeningStoryPlacedBeat extends OpeningStoryBeat {
  sectionIndex: number;
  segment: OpeningStorySegmentId;
}

export interface OpeningStoryReturn {
  /** Index of the marked section the candidate returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface OpeningStoryRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface OpeningStorySegmentProfile {
  segment: OpeningStorySegmentId;
  beatCount: number;
  entryCount: number;
  groundingCount: number;
  ignitionCount: number;
}

export type OpeningStoryWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

export interface OpeningStoryCandidateTrack {
  candidateId: string;
  name: string;
  entryKind: OpeningStoryEntryKind;
  tone: OpeningStoryTone;
  declaredStatus: OpeningStoryCandidateStatus;
  scope: OpeningStoryScope;
  scopeLabel: string;
  archived: boolean;
  declaredFields: OpeningStoryDeclaredField[];
  missingFields: OpeningStoryDeclaredField[];
  state: OpeningStoryDerivedState;
  shape: OpeningStoryShape;
  /** True when declared status and derived state tell different
   *  stories (chosen but unlaunched; planned but already
   *  launched). Described for the writer to settle; neither record
   *  is corrected here. */
  statusMismatch: boolean;
  beats: OpeningStoryPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: OpeningStoryMixEntry<OpeningStoryBeatRole>[];
  presenceMix: OpeningStoryMixEntry<OpeningStoryPresence>[];
  entryCount: number;
  groundingCount: number;
  ignitionCount: number;
  firstLineCount: number;
  incitingIncidentCount: number;
  questionRaisedCount: number;
  promisePlantedCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically first beat (earliest section, then
   *  role order); null when unplaced. */
  firstBeatRole: OpeningStoryBeatRole | null;
  firstEntryIndex: number | null;
  firstGroundingIndex: number | null;
  firstIgnitionIndex: number | null;
  firstIgnitionPosition: number | null;
  lastIgnitionIndex: number | null;
  /** First ignition index − first grounding index; null unless
   *  both exist and the ignition does not precede the grounding. */
  groundingToIgnitionSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  groundingToIgnitionShare: number | null;
  /** Words from the start of the first-grounding section to the
   *  start of the first-ignition section. Null unless every
   *  section has a word count and the span is non-negative. */
  groundingToIgnitionWords: number | null;
  /** First ignition index − first beat index: how far into its
   *  own opening movement the candidate runs before it ignites.
   *  Null when nothing has ignited. */
  launchSections: number | null;
  /** Beats in sections before the first grounding section —
   *  entry and ignition that arrive ahead of who/where/normal. */
  beatsBeforeGrounding: number;
  /** Beats in sections before the first first-line beat — a
   *  prologue image or frame may live here on purpose. */
  beatsBeforeFirstLine: number;
  /** Ignition beats in sections before the first grounding
   *  section. */
  ignitionsBeforeGrounding: number;
  /** Entry beats in sections after the first ignition section —
   *  a first line that arrives once the story is already moving. */
  entriesAfterIgnition: number;
  segments: OpeningStorySegmentProfile[];
  returns: OpeningStoryReturn[];
  runs: OpeningStoryRun[];
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  /** Document sections before the first beat — the lead-in
   *  between the document's actual start and this opening. */
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  meanWeight: number | null;
  maxWeight: OpeningStoryWeight | null;
  ignitionWeight: OpeningStoryWeight | null;
  weightDirection: OpeningStoryWeightDirection;
  notes: OpeningStoryDepthNote[];
}

export interface AnalyzeOpeningStoriesOptions {
  returnAbsentSections?: number;
  leadInSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isLaunched = (state: OpeningStoryDerivedState): boolean =>
  state === "launched";

const statusMismatchOf = (
  declared: OpeningStoryCandidateStatus,
  state: OpeningStoryDerivedState,
): boolean => {
  switch (declared) {
    case "chosen": return !isLaunched(state);
    case "planned": return isLaunched(state);
    default: return false;
  }
};

function trackNotes(
  candidate: OpeningStoryCandidate,
  track: Omit<OpeningStoryCandidateTrack, "notes">,
  leadInAfter: number,
): OpeningStoryDepthNote[] {
  const notes: OpeningStoryDepthNote[] = [];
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
      track.sectionsBeforeFirstBeat !== null &&
      track.sectionsBeforeFirstBeat >= leadInAfter &&
      track.sectionsBeforeFirstBeat > 0) {
    push("chosen-lead-in-sections",
      `"${candidate.name}" is chosen but its first beat sits ${track.sectionsBeforeFirstBeat} sections after the document starts; the lead-in sections are unclaimed by this opening.`);
  }
  if (track.state === "ignited-ungrounded") {
    push("ignited-ungrounded",
      `"${candidate.name}" ignites with no grounding recorded; a cold open may intend exactly that, or the grounding is still to place.`);
  }
  if (track.state === "grounded-unignited") {
    push("grounded-unignited",
      `"${candidate.name}" grounds who/where/normal with no ignition recorded; the ordinary world still stands in the beats.`);
  }
  if (track.ignitionsBeforeGrounding > 0) {
    push("ignition-before-grounding",
      `"${candidate.name}" has ${track.ignitionsBeforeGrounding} ignition beat(s) in sections before its first grounding; the break arrives ahead of who and where.`);
  }
  if (track.beatsBeforeFirstLine > 0) {
    push("beats-before-first-line",
      `"${candidate.name}" has ${track.beatsBeforeFirstLine} beat(s) in sections before its first line; a prologue image or frame lives there on purpose, anything else is worth a glance.`);
  }
  if (track.entriesAfterIgnition > 0) {
    push("entry-after-ignition",
      `"${candidate.name}" places ${track.entriesAfterIgnition} entry beat(s) after its first ignition; a first line or image arrives once the story is already moving.`);
  }
  if (track.firstLineCount > 1) {
    push("multiple-first-lines",
      `"${candidate.name}" has ${track.firstLineCount} first-line beats; one opening, more than one first word.`);
  }
  if (candidate.firstLine.length > 0 && track.firstLineCount === 0 &&
      !candidate.archived && candidate.status !== "discarded") {
    push("first-line-declared-unplaced",
      `"${candidate.name}" declares a first line but no first-line beat places it yet.`);
  }
  if (candidate.entryKind === "ordinary-world" &&
      track.firstIgnitionIndex !== null &&
      track.firstIgnitionIndex === track.firstBeatIndex) {
    push("ordinary-world-immediate-ignition",
      `"${candidate.name}" is filed as an ordinary-world entry but ignites in its first beaten section; the normal may be implied rather than shown.`);
  }
  if ((candidate.entryKind === "in-medias-res" ||
        candidate.entryKind === "cold-open") &&
      track.state === "grounded-unignited") {
    push("cold-entry-without-ignition",
      `"${candidate.name}" is filed as ${candidate.entryKind} but its beats ground without igniting yet.`);
  }
  if (candidate.status === "discarded" && isLaunched(track.state)) {
    push("discarded-but-launched",
      `"${candidate.name}" is discarded but fully launched in the beats; kept readable, as discarded candidates are.`);
  }
  return notes;
}

function buildTrack(
  candidate: OpeningStoryCandidate,
  placed: OpeningStoryPlacedBeat[],
  sections: readonly OpeningStorySectionRef[],
  returnAbsent: number,
  leadInAfter: number,
): OpeningStoryCandidateTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly OpeningStoryBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const entries = inGroup(OPENING_STORY_ENTRY_ROLES);
  const groundings = inGroup(OPENING_STORY_GROUNDING_ROLES);
  const ignitions = inGroup(OPENING_STORY_IGNITION_ROLES);
  const firstEntry = entries[0] ?? null;
  const firstGrounding = groundings[0] ?? null;
  const firstIgnition = ignitions[0] ?? null;
  const lastIgnition = ignitions[ignitions.length - 1] ?? null;
  const firstLines = beats.filter((b) => b.role === "first-line");
  const state = deriveOpeningStoryState({
    hasEntry: entries.length > 0,
    hasGrounding: groundings.length > 0,
    hasIgnition: ignitions.length > 0,
    beatCount: beats.length,
  });
  const shape = classifyOpeningStoryShape({
    sectionCount,
    beatIndices: beats.map((b) => b.sectionIndex),
  });
  const groundingToIgnitionSections =
    firstGrounding && firstIgnition &&
      firstIgnition.sectionIndex >= firstGrounding.sectionIndex
      ? firstIgnition.sectionIndex - firstGrounding.sectionIndex : null;
  const allCounted = sectionCount > 0 &&
    sections.every((s) => s.wordCount !== null);
  const groundingToIgnitionWords =
    groundingToIgnitionSections !== null && allCounted &&
      firstGrounding && firstIgnition
      ? sections
          .slice(firstGrounding.sectionIndex, firstIgnition.sectionIndex)
          .reduce((sum, s) => sum + (s.wordCount as number), 0)
      : null;
  const distinctIndices = [...new Set(beats.map((b) => b.sectionIndex))]
    .sort((a, b) => a - b);
  const returns: OpeningStoryReturn[] = [];
  const runs: OpeningStoryRun[] = [];
  let longestGap: number | null = null;
  for (let i = 0; i < distinctIndices.length; i += 1) {
    const index = distinctIndices[i] as number;
    if (i === 0 || index > (distinctIndices[i - 1] as number) + 1) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
    } else {
      const run = runs[runs.length - 1] as OpeningStoryRun;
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
  const segments: OpeningStorySegmentProfile[] = OPENING_STORY_SEGMENTS.map(
    (segment) => {
      const inSegment = beats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        entryCount: inSegment.filter(
          (b) => OPENING_STORY_ENTRY_ROLES.includes(b.role)).length,
        groundingCount: inSegment.filter(
          (b) => OPENING_STORY_GROUNDING_ROLES.includes(b.role)).length,
        ignitionCount: inSegment.filter(
          (b) => OPENING_STORY_IGNITION_ROLES.includes(b.role)).length,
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
  const weightDirection: OpeningStoryWeightDirection =
    beats.length === 0 ? "none"
    : beats.length === 1 ? "single"
    : sawRise && sawFall ? "mixed"
    : sawRise ? "rising"
    : sawFall ? "falling"
    : "flat";
  const { declared, missing } = openingStoryDeclaredFields(candidate);
  const partial: Omit<OpeningStoryCandidateTrack, "notes"> = {
    candidateId: candidate.id,
    name: candidate.name,
    entryKind: candidate.entryKind,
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
    roleMix: mixOf(beats.map((b) => b.role), OPENING_STORY_BEAT_ROLES),
    presenceMix: mixOf(beats.map((b) => b.presence), OPENING_STORY_PRESENCES),
    entryCount: entries.length,
    groundingCount: groundings.length,
    ignitionCount: ignitions.length,
    firstLineCount: firstLines.length,
    incitingIncidentCount:
      beats.filter((b) => b.role === "inciting-incident").length,
    questionRaisedCount:
      beats.filter((b) => b.role === "question-raised").length,
    promisePlantedCount:
      beats.filter((b) => b.role === "promise-planted").length,
    firstBeatIndex,
    lastBeatIndex,
    firstBeatRole: beats[0]?.role ?? null,
    firstEntryIndex: firstEntry?.sectionIndex ?? null,
    firstGroundingIndex: firstGrounding?.sectionIndex ?? null,
    firstIgnitionIndex: firstIgnition?.sectionIndex ?? null,
    firstIgnitionPosition: firstIgnition
      ? positionOf(firstIgnition.sectionIndex, sectionCount) : null,
    lastIgnitionIndex: lastIgnition?.sectionIndex ?? null,
    groundingToIgnitionSections,
    groundingToIgnitionShare: groundingToIgnitionSections === null ? null
      : sectionCount <= 1 ? 0
      : round4(groundingToIgnitionSections / (sectionCount - 1)),
    groundingToIgnitionWords,
    launchSections: firstIgnition && firstBeatIndex !== null
      ? firstIgnition.sectionIndex - firstBeatIndex : null,
    beatsBeforeGrounding: firstGrounding
      ? beats.filter(
          (b) => b.sectionIndex < firstGrounding.sectionIndex).length
      : 0,
    beatsBeforeFirstLine: firstLines.length
      ? beats.filter((b) =>
          b.sectionIndex <
            (firstLines[0] as OpeningStoryPlacedBeat).sectionIndex).length
      : 0,
    ignitionsBeforeGrounding: firstGrounding
      ? ignitions.filter(
          (b) => b.sectionIndex < firstGrounding.sectionIndex).length
      : 0,
    entriesAfterIgnition: firstIgnition
      ? entries.filter(
          (b) => b.sectionIndex > firstIgnition.sectionIndex).length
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
      ? (Math.max(...weights) as OpeningStoryWeight) : null,
    ignitionWeight: firstIgnition?.weight ?? null,
    weightDirection,
  };
  return {
    ...partial,
    notes: trackNotes(candidate, partial, leadInAfter),
  };
}

/* ------------------------------------------------------------------ */
/* Portfolio analysis                                                  */
/* ------------------------------------------------------------------ */

export interface OpeningStorySectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: OpeningStorySegmentId;
  beatCount: number;
  candidateIds: string[];
  entryCandidateIds: string[];
  groundingCandidateIds: string[];
  ignitionCandidateIds: string[];
  roleMix: OpeningStoryMixEntry<OpeningStoryBeatRole>[];
  meanWeight: number | null;
}

export type OpeningStoryCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface OpeningStoryCooccurrence {
  candidateAId: string;
  candidateBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: OpeningStoryCooccurrenceRelation;
  /** Sections where both candidates ignite — rival ignitions
   *  sharing a scene, or one ignition filed under two names. */
  ignitionSharedSectionIds: string[];
  /** Sections where one candidate grounds while the other ignites. */
  groundingIgnitionSharedSectionIds: string[];
}

export interface OpeningStoryConcentration {
  /** Shannon entropy (nats) over per-candidate beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten candidates. */
  effectiveCandidateCount: number;
  topCandidateId: string | null;
  topShare: number;
  beatenCandidateCount: number;
}

export function openingStoryConcentration(
  tracks: readonly OpeningStoryCandidateTrack[],
): OpeningStoryConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveCandidateCount: 0, topCandidateId: null,
      topShare: 0, beatenCandidateCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as OpeningStoryCandidateTrack;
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

export interface OpeningStorySpanStats {
  /** Candidates with a measurable (non-inverted)
   *  grounding→ignition span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

export interface OpeningStoryAnalysis {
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
  tracks: OpeningStoryCandidateTrack[];
  sectionProfiles: OpeningStorySectionProfile[];
  /** Portfolio mixes. Entry-kind/tone/status/scope mixes count
   *  candidates; role and presence mixes count beats; state and
   *  shape mixes count tracks. */
  roleMix: OpeningStoryMixEntry<OpeningStoryBeatRole>[];
  presenceMix: OpeningStoryMixEntry<OpeningStoryPresence>[];
  entryKindMix: OpeningStoryMixEntry<OpeningStoryEntryKind>[];
  toneMix: OpeningStoryMixEntry<OpeningStoryTone>[];
  statusMix: OpeningStoryMixEntry<OpeningStoryCandidateStatus>[];
  scopeMix: OpeningStoryMixEntry<OpeningStoryScope>[];
  stateMix: OpeningStoryMixEntry<OpeningStoryDerivedState>[];
  shapeMix: OpeningStoryMixEntry<OpeningStoryShape>[];
  /** Opening/middle/closing totals across every candidate. */
  segmentTotals: OpeningStorySegmentProfile[];
  spanStats: OpeningStorySpanStats;
  concentration: OpeningStoryConcentration;
  cooccurrence: OpeningStoryCooccurrence[];
  /** Declared chosen, in declaration order, whatever their beats say. */
  chosenCandidateIds: string[];
  alternateCandidateIds: string[];
  /** Launched in the beats, any declared status. */
  launchedCandidateIds: string[];
  /** Chosen in the filing, not launched in the beats. */
  unlaunchedChosenIds: string[];
  /** Shape initial or initial-compact: opening and document begin
   *  together. */
  initialCandidateIds: string[];
  /** Candidates with at least one beat in the opening section. */
  firstSectionCandidateIds: string[];
  /** Earliest ignition section among chosen candidates; null when
   *  no chosen candidate has ignited. */
  chosenFirstIgnitionIndex: number | null;
  /** Document sections before that ignition — the chosen
   *  opening's lead-in to ignition. Null alongside
   *  chosenFirstIgnitionIndex. */
  leadInBeforeChosenIgnition: number | null;
  notes: OpeningStoryDepthNote[];
}

export function analyzeOpeningStories(
  candidates: readonly OpeningStoryCandidate[],
  beats: readonly OpeningStoryBeat[],
  sections: readonly OpeningStorySectionRef[],
  options: AnalyzeOpeningStoriesOptions = {},
): OpeningStoryAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_OPENING_STORY_RETURN_ABSENT_SECTIONS);
  const leadInAfter = cleanThreshold(
    options.leadInSections, DEFAULT_OPENING_STORY_LEAD_IN_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const candidateIds = new Set(candidates.map((c) => c.id));
  const placedByCandidate = new Map<string, OpeningStoryPlacedBeat[]>();
  const notes: OpeningStoryDepthNote[] = [];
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
    const key = openingStoryBeatKey(
      beat.candidateId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const placed: OpeningStoryPlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: (OPENING_STORY_SEGMENTS[
        openingStorySegmentOf(index, sections.length)] as OpeningStorySegmentId),
    };
    const list = placedByCandidate.get(beat.candidateId) ?? [];
    list.push(placed);
    placedByCandidate.set(beat.candidateId, list);
  }
  const tracks = candidates.map((candidate) => buildTrack(
    candidate, placedByCandidate.get(candidate.id) ?? [], sections,
    returnAbsent, leadInAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const sectionProfiles: OpeningStorySectionProfile[] = sections.map(
    (section, index) => {
      const inSection = allBeats.filter((b) => b.sectionIndex === index);
      const idsOf = (group: readonly OpeningStoryBeatRole[]) => [...new Set(
        inSection.filter((b) => group.includes(b.role))
          .map((b) => b.candidateId))].sort();
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: (OPENING_STORY_SEGMENTS[
          openingStorySegmentOf(index, sections.length)] as OpeningStorySegmentId),
        beatCount: inSection.length,
        candidateIds: [...new Set(
          inSection.map((b) => b.candidateId))].sort(),
        entryCandidateIds: idsOf(OPENING_STORY_ENTRY_ROLES),
        groundingCandidateIds: idsOf(OPENING_STORY_GROUNDING_ROLES),
        ignitionCandidateIds: idsOf(OPENING_STORY_IGNITION_ROLES),
        roleMix: mixOf(inSection.map((b) => b.role), OPENING_STORY_BEAT_ROLES),
        meanWeight: inSection.length
          ? round2(inSection.reduce((sum, b) => sum + b.weight, 0) /
              inSection.length)
          : null,
      };
    });
  const segmentTotals: OpeningStorySegmentProfile[] =
    OPENING_STORY_SEGMENTS.map((segment) => {
      const inSegment = allBeats.filter((b) => b.segment === segment);
      return {
        segment,
        beatCount: inSegment.length,
        entryCount: inSegment.filter(
          (b) => OPENING_STORY_ENTRY_ROLES.includes(b.role)).length,
        groundingCount: inSegment.filter(
          (b) => OPENING_STORY_GROUNDING_ROLES.includes(b.role)).length,
        ignitionCount: inSegment.filter(
          (b) => OPENING_STORY_IGNITION_ROLES.includes(b.role)).length,
      };
    });
  const spans = tracks
    .map((t) => t.groundingToIgnitionSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.groundingToIgnitionShare)
    .filter((s): s is number => s !== null);
  const medianSpan = spans.length === 0 ? null
    : spans.length % 2 === 1
      ? (spans[Math.floor(spans.length / 2)] as number)
      : round2(((spans[spans.length / 2 - 1] as number) +
          (spans[spans.length / 2] as number)) / 2);
  const cooccurrence: OpeningStoryCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as OpeningStoryCandidateTrack;
      const b = tracks[j] as OpeningStoryCandidateTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionId));
      const bSections = new Set(b.beats.map((x) => x.sectionId));
      const shared = sections
        .map((s) => s.id)
        .filter((id) => aSections.has(id) && bSections.has(id));
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]).size;
      const relation: OpeningStoryCooccurrenceRelation =
        aSections.size === bSections.size && shared.length === aSections.size
          ? "identical"
          : shared.length === aSections.size ? "subset"
          : shared.length === bSections.size ? "superset"
          : "overlap";
      const rolesIn = (track: OpeningStoryCandidateTrack, id: string) =>
        track.beats.filter((x) => x.sectionId === id).map((x) => x.role);
      const ignitionShared = shared.filter((id) =>
        rolesIn(a, id).some((r) => OPENING_STORY_IGNITION_ROLES.includes(r)) &&
        rolesIn(b, id).some((r) => OPENING_STORY_IGNITION_ROLES.includes(r)));
      const groundingIgnitionShared = shared.filter((id) => {
        const aRoles = rolesIn(a, id);
        const bRoles = rolesIn(b, id);
        const grounds = (roles: OpeningStoryBeatRole[]) =>
          roles.some((r) => OPENING_STORY_GROUNDING_ROLES.includes(r));
        const ignites = (roles: OpeningStoryBeatRole[]) =>
          roles.some((r) => OPENING_STORY_IGNITION_ROLES.includes(r));
        return (grounds(aRoles) && ignites(bRoles)) ||
          (grounds(bRoles) && ignites(aRoles));
      });
      cooccurrence.push({
        candidateAId: a.candidateId,
        candidateBId: b.candidateId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        jaccard: share(shared.length, union),
        relation,
        ignitionSharedSectionIds: ignitionShared,
        groundingIgnitionSharedSectionIds: groundingIgnitionShared,
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.candidateAId.localeCompare(y.candidateAId) ||
    x.candidateBId.localeCompare(y.candidateBId));
  const nameCounts = new Map<string, number>();
  for (const candidate of candidates) {
    const key = openingStoryNameKey(candidate.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  for (const [key, count] of nameCounts) {
    if (count > 1) {
      notes.push({
        code: "duplicate-name",
        severity: "info",
        message: `${count} opening candidates share the name "${key}"; they are tracked separately by id.`,
        refId: null,
      });
    }
  }
  const chosenByScope = new Map<string, string[]>();
  for (const candidate of candidates) {
    if (candidate.status !== "chosen") continue;
    const key = openingStoryScopeKey(candidate);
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
        message: `${ids.length} candidates are chosen for the same scope (${scope}${label ? ` "${label}"` : ""}): ${ids.join(", ")}. chooseOpeningStoryCandidate would demote all but one to alternate.`,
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
      message: `${active.length} active opening candidate(s), none chosen yet; the entry is still an open decision.`,
      refId: null,
    });
  }
  const firstProfile = sectionProfiles[0];
  if (firstProfile && firstProfile.ignitionCandidateIds.length >= 3) {
    notes.push({
      code: "ignitions-cluster-first-section",
      severity: "info",
      message: `${firstProfile.ignitionCandidateIds.length} candidates ignite in the opening section; rival ignitions share the first scene.`,
      refId: firstProfile.sectionId,
    });
  }
  const taggedSectionCount = sectionProfiles
    .filter((p) => p.beatCount > 0).length;
  const chosenTracks = tracks.filter(
    (t) => t.declaredStatus === "chosen");
  const chosenIgnitions = chosenTracks
    .map((t) => t.firstIgnitionIndex)
    .filter((i): i is number => i !== null);
  const chosenFirstIgnitionIndex = chosenIgnitions.length
    ? Math.min(...chosenIgnitions) : null;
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
    roleMix: mixOf(allBeats.map((b) => b.role), OPENING_STORY_BEAT_ROLES),
    presenceMix: mixOf(
      allBeats.map((b) => b.presence), OPENING_STORY_PRESENCES),
    entryKindMix: mixOf(
      candidates.map((c) => c.entryKind), OPENING_STORY_ENTRY_KINDS),
    toneMix: mixOf(candidates.map((c) => c.tone), OPENING_STORY_TONES),
    statusMix: mixOf(
      candidates.map((c) => c.status), OPENING_STORY_CANDIDATE_STATUSES),
    scopeMix: mixOf(candidates.map((c) => c.scope), OPENING_STORY_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), OPENING_STORY_DERIVED_STATES),
    shapeMix: mixOf(tracks.map((t) => t.shape), OPENING_STORY_SHAPES),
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
    concentration: openingStoryConcentration(tracks),
    cooccurrence,
    chosenCandidateIds: chosenTracks.map((t) => t.candidateId),
    alternateCandidateIds: tracks
      .filter((t) => t.declaredStatus === "alternate")
      .map((t) => t.candidateId),
    launchedCandidateIds: tracks
      .filter((t) => isLaunched(t.state)).map((t) => t.candidateId),
    unlaunchedChosenIds: chosenTracks
      .filter((t) => !isLaunched(t.state)).map((t) => t.candidateId),
    initialCandidateIds: tracks
      .filter((t) => t.shape === "initial" ||
        t.shape === "initial-compact")
      .map((t) => t.candidateId),
    firstSectionCandidateIds: firstProfile
      ? [...firstProfile.candidateIds] : [],
    chosenFirstIgnitionIndex,
    leadInBeforeChosenIgnition: chosenFirstIgnitionIndex,
    notes: [...notes, ...tracks.flatMap((t) => t.notes)],
  };
}

export function openingStoryTrackFor(
  analysis: OpeningStoryAnalysis,
  candidateId: string,
): OpeningStoryCandidateTrack | null {
  return analysis.tracks.find((t) => t.candidateId === candidateId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles                                                      */
/* ------------------------------------------------------------------ */

export type OpeningStoryGroupBy =
  "entryKind" | "tone" | "status" | "scope" | "chapter" |
  "sectionKind";

export interface OpeningStoryGroupProfile {
  key: string;
  /** Candidates in the group (candidate-attribute groupings) or
   *  distinct candidates beaten in the group's sections
   *  (chapter/sectionKind). */
  candidateCount: number;
  sectionCount: number;
  beatCount: number;
  entryCount: number;
  groundingCount: number;
  ignitionCount: number;
  launchedCount: number;
  chosenCount: number;
  meanGroundingToIgnitionSpan: number | null;
}

export function openingStoryGroupProfiles(
  candidates: readonly OpeningStoryCandidate[],
  beats: readonly OpeningStoryBeat[],
  sections: readonly OpeningStorySectionRef[],
  by: OpeningStoryGroupBy,
): OpeningStoryGroupProfile[] {
  const analysis = analyzeOpeningStories(candidates, beats, sections);
  const groups = new Map<string, {
    candidateIds: Set<string>;
    sectionIds: Set<string>;
    beats: OpeningStoryPlacedBeat[];
    tracks: OpeningStoryCandidateTrack[];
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
    const keyOf = (candidate: OpeningStoryCandidate): string =>
      by === "entryKind" ? candidate.entryKind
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
        .map((t) => t.groundingToIgnitionSections)
        .filter((s): s is number => s !== null);
      return {
        key,
        candidateCount: group.candidateIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        entryCount: group.beats.filter(
          (b) => OPENING_STORY_ENTRY_ROLES.includes(b.role)).length,
        groundingCount: group.beats.filter(
          (b) => OPENING_STORY_GROUNDING_ROLES.includes(b.role)).length,
        ignitionCount: group.beats.filter(
          (b) => OPENING_STORY_IGNITION_ROLES.includes(b.role)).length,
        launchedCount: group.tracks.filter(
          (t) => isLaunched(t.state)).length,
        chosenCount: group.tracks.filter(
          (t) => t.declaredStatus === "chosen").length,
        meanGroundingToIgnitionSpan: spans.length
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

export interface OpeningStoryDepthInput {
  candidates: readonly OpeningStoryCandidate[];
  beats: readonly OpeningStoryBeat[];
  sections: readonly OpeningStorySectionRef[];
  options?: AnalyzeOpeningStoriesOptions;
}

export interface OpeningStoryDepthReport {
  headline: {
    candidateCount: number;
    activeCandidateCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    chosenCount: number;
    launchedCount: number;
    unlaunchedChosenCount: number;
    initialCount: number;
    medianGroundingToIgnitionSpan: number | null;
    leadInBeforeChosenIgnition: number | null;
    topCandidateId: string | null;
    topShare: number;
    effectiveCandidateCount: number;
  };
  analysis: OpeningStoryAnalysis;
  byEntryKind: OpeningStoryGroupProfile[];
  byStatus: OpeningStoryGroupProfile[];
  byChapter: OpeningStoryGroupProfile[];
  notes: OpeningStoryDepthNote[];
}

export function buildOpeningStoryDepthReport(
  input: OpeningStoryDepthInput,
): OpeningStoryDepthReport {
  const analysis = analyzeOpeningStories(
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
      launchedCount: analysis.launchedCandidateIds.length,
      unlaunchedChosenCount: analysis.unlaunchedChosenIds.length,
      initialCount: analysis.initialCandidateIds.length,
      medianGroundingToIgnitionSpan: analysis.spanStats.medianSpan,
      leadInBeforeChosenIgnition: analysis.leadInBeforeChosenIgnition,
      topCandidateId: analysis.concentration.topCandidateId,
      topShare: analysis.concentration.topShare,
      effectiveCandidateCount:
        analysis.concentration.effectiveCandidateCount,
    },
    analysis,
    byEntryKind: openingStoryGroupProfiles(
      input.candidates, input.beats, input.sections, "entryKind"),
    byStatus: openingStoryGroupProfiles(
      input.candidates, input.beats, input.sections, "status"),
    byChapter: openingStoryGroupProfiles(
      input.candidates, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface OpeningStoryTrackDelta {
  candidateId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: OpeningStoryDerivedState;
  stateAfter: OpeningStoryDerivedState;
  stateChanged: boolean;
  shapeBefore: OpeningStoryShape;
  shapeAfter: OpeningStoryShape;
  shapeChanged: boolean;
  statusBefore: OpeningStoryCandidateStatus;
  statusAfter: OpeningStoryCandidateStatus;
  statusChanged: boolean;
  groundingToIgnitionBefore: number | null;
  groundingToIgnitionAfter: number | null;
}

export interface OpeningStoryAnalysisComparison {
  /** Candidates present in both snapshots, largest absolute beat
   *  change first. */
  deltas: OpeningStoryTrackDelta[];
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
  launchedCountBefore: number;
  launchedCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or the
 *  draft where the alternate was chosen instead). Pure arithmetic
 *  on the derivations; neither snapshot is the standard. */
export function compareOpeningStoryAnalyses(
  before: OpeningStoryAnalysis,
  after: OpeningStoryAnalysis,
): OpeningStoryAnalysisComparison {
  const beforeById = new Map(
    before.tracks.map((t) => [t.candidateId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.candidateId, t]));
  const deltas: OpeningStoryTrackDelta[] = [];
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
      groundingToIgnitionBefore: beforeTrack.groundingToIgnitionSections,
      groundingToIgnitionAfter: afterTrack.groundingToIgnitionSections,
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
    launchedCountBefore: before.launchedCandidateIds.length,
    launchedCountAfter: after.launchedCandidateIds.length,
  };
}
